// Implementation: SPEC_ACTOR_CREATETOOL
// Requirements: REQ_ACTOR_CREATETOOL

import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { ActorScanner } from './actorScanner';
import { existingActorFolder, validateActorName, validateActorSummary, validateModel, validateWorktreeName, writeActorFiles, type ModelChoice } from './actorCreation';
import { createGitWorktree, folderComparisonKey, listGitWorktrees, worktreeFolder } from './actorWorktree';
import { canonicalAddress } from './actorScanner';
import { ensureActorAgent } from './actorAgent';
import { getWorkspaceRoot } from '../core/configPaths';

/** Workspace-relative, forward-slash path (REQ_ACTOR_CREATETOOL AC-2/AC-7). Absolute when no workspace root is resolvable. */
function toWorkspaceRelative(absPath: string): string {
    const root = getWorkspaceRoot();
    if (!root) { return absPath; }
    return path.relative(root, absPath).split(path.sep).join('/');
}

export interface CreateActorHandlerDependencies {
    resolveActorsFolder(): string | undefined;
    /** `actorAddress` is the canonical address of the receiving Actor. */
    appendMessage(actorAddress: string, sender: string, text: string): void;
    reloadMessages(): void;
    actorScanner: ActorScanner;
    /** Opens the session for a freshly created Actor; failures are non-fatal. */
    openActorSession(actorAddress: string): Promise<void>;
    /** Whether jarvis.actors.openSessionOnCreate is enabled. */
    openSessionOnCreate(): boolean;
    /** The language models available now (SPEC_AUT_LISTMODELS); called only when a model is given. */
    listModels(): Promise<ModelChoice[]>;
    log: Pick<vscode.LogOutputChannel, 'info' | 'warn'>;
}

/** SPEC_ACTOR_CREATETOOL: shared with `jarvis.newActor` via actorCreation.ts. */
export function createActorHandler(
    deps: CreateActorHandlerDependencies,
): (options: vscode.LanguageModelToolInvocationOptions<unknown>, token: vscode.CancellationToken) => Promise<vscode.LanguageModelToolResult> {
    return async (options) => {
        const { name, summary, model, initialMessage, worktree: worktreeInput, createWorktree } = options.input as {
            name: string; summary: string; model?: string; initialMessage?: string; worktree?: string; createWorktree?: boolean;
        };
        const worktree = worktreeInput || undefined;
        const address = canonicalAddress(name, worktree) ?? name;

        validateActorName(name);
        validateActorSummary(summary);
        if (createWorktree === true && !worktree) { throw new Error('invalid worktree: createWorktree needs a worktree'); }

        const actorsFolder = deps.resolveActorsFolder();
        if (!actorsFolder) { throw new Error('jarvis_createActor: no workspace open'); }
        if (worktree) { await validateWorktreeName(worktree, actorsFolder); }
        await fs.promises.mkdir(actorsFolder, { recursive: true });

        const root = getWorkspaceRoot();
        let folderOfWorktree: string | undefined;
        let worktreeExists = false;
        if (worktree && root) {
            folderOfWorktree = worktreeFolder(root, worktree);
            const known = folderComparisonKey(folderOfWorktree);
            worktreeExists = (await listGitWorktrees(root)).some(entry => folderComparisonKey(entry) === known);
        }

        // REQ_ACTOR_CREATETOOL AC-7: rescan and refuse a name already carried by any Actor,
        // not only an existing target folder (REQ_ACTOR_SCHEMA AC-7).
        const blockingFolder = await existingActorFolder(actorsFolder, name, deps.actorScanner, worktree);
        if (blockingFolder) {
            deps.log.info(`[ACTOR] createActor: idempotent skip for "${address}"`);
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(JSON.stringify({
                    created: false,
                    reason: `actor "${address}" already exists; no action taken`,
                    path: toWorkspaceRelative(blockingFolder),
                }))
            ]);
        }

        // Thrown only after the "already exists" answer above, so a repeated call stays idempotent.
        if (worktree && !worktreeExists && createWorktree !== true) {
            throw new Error(`worktree not found: ${folderOfWorktree ?? worktree}`);
        }

        if (model) { await validateModel(model, deps.listModels); }

        // The only place that runs git worktree add: every check that can refuse the call is behind us.
        if (worktree && !worktreeExists && root && folderOfWorktree) { await createGitWorktree(root, folderOfWorktree); }

        const targetPath = await writeActorFiles(actorsFolder, { name, summary, worktree });
        await ensureActorAgent({ name: address, folder: targetPath, summary, model: model || undefined, worktree });

        if (initialMessage) {
            deps.appendMessage(address, 'jarvis_createActor', initialMessage);
            deps.reloadMessages();
        }

        await deps.actorScanner.rescan();

        if (deps.openSessionOnCreate()) {
            try {
                await deps.openActorSession(address);
            } catch (err) {
                deps.log.warn(`[ACTOR] createActor: auto-open failed for "${address}": ${err}`);
            }
        }

        deps.log.info(`[ACTOR] createActor: created "${address}" at ${targetPath}`);
        return new vscode.LanguageModelToolResult([
            new vscode.LanguageModelTextPart(JSON.stringify({ created: true, path: toWorkspaceRelative(targetPath) }))
        ]);
    };
}
