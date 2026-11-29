// Implementation: SPEC_ACTOR_WHOAMI, SPEC_COM_INJECT (agent description)
// Requirements: REQ_ACTOR_WHOAMI, REQ_COM_CHATNAME AC-5

import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { discoverAgentModes } from '../sessions/agentDiscovery';
import { getWorkspaceRoot } from '../core/configPaths';
import { actorWorkingFolder } from './actorWorktree';

export type EnsureAgentResult =
    | { status: 'ready'; mode: string }
    | { status: 'skipped'; reason: 'nameMismatch' | 'duplicateAgent' | 'noWorkspace' | 'noWorkingFolder' | 'writeFailed' };

const LINE1_PREFIX = 'You act as Actor ';
const LINE2_PREFIX = 'Your context memory is ';

let _log: vscode.LogOutputChannel | undefined;

export function setActorAgentLogger(log: vscode.LogOutputChannel): void {
    _log = log;
}

// AC-9: serialize concurrent calls per canonical Actor address.
const _locks = new Map<string, Promise<unknown>>();

// AC-6: a given warning (file + reason) is shown at most once per window session.
const _warnedOnce = new Set<string>();

function yamlString(value: string): string {
    return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

function toWorkspaceRelative(absPath: string, root: string): string {
    return path.relative(root, absPath).split(path.sep).join('/');
}

async function isDirectory(folder: string): Promise<boolean> {
    try {
        return (await fs.promises.stat(folder)).isDirectory();
    } catch {
        return false;
    }
}

async function pathExists(filePath: string): Promise<boolean> {
    try {
        await fs.promises.access(filePath);
        return true;
    } catch {
        return false;
    }
}

function warnOnce(key: string, message: string): void {
    if (_warnedOnce.has(key)) { return; }
    _warnedOnce.add(key);
    void vscode.window.showWarningMessage(message);
}

/** The summary of the Actor on one line; the agent host lists an agent file only when its description is not empty. */
function descriptionOf(actor: { name: string; summary?: string }): string {
    const oneLine = (actor.summary ?? '').replace(/\s+/g, ' ').trim();
    return oneLine || actor.name;
}

/** Adds `description` to the front matter when it has none or an empty one (REQ_COM_CHATNAME AC-5); everything else stays. */
function ensureDescription(content: string, description: string): string {
    const eol = content.includes('\r\n') ? '\r\n' : '\n';
    const line = `description: ${yamlString(description)}`;
    const lines = content.split(eol);
    const closeIdx = lines[0] === '---' ? lines.indexOf('---', 1) : -1;
    if (closeIdx === -1) { return ['---', line, '---', ...lines].join(eol); }

    const existing = lines.findIndex((l, i) => i > 0 && i < closeIdx && /^description:/.test(l));
    if (existing !== -1) {
        const value = lines[existing].slice('description:'.length).trim().replace(/^(["'])(.*)\1$/, '$2').trim();
        if (value) { return content; }
        lines[existing] = line;
        return lines.join(eol);
    }
    const nameIdx = lines.findIndex((l, i) => i > 0 && i < closeIdx && /^name:/.test(l));
    lines.splice(nameIdx === -1 ? closeIdx : nameIdx + 1, 0, line);
    return lines.join(eol);
}

/** Replaces or inserts the two Jarvis lines directly after the front matter, keeping everything else. */
function restoreLines(content: string, line1: string, line2: string): string {
    const eol = content.includes('\r\n') ? '\r\n' : '\n';
    const lines = content.split(eol);
    let bodyStart = 0;
    if (lines[0] === '---') {
        const closeIdx = lines.indexOf('---', 1);
        if (closeIdx !== -1) { bodyStart = closeIdx + 1; }
    }
    const head = lines.slice(0, bodyStart);
    const rest = lines.slice(bodyStart);
    let idx = 0;
    const body: string[] = [];
    body.push(line1);
    if (rest[idx]?.startsWith(LINE1_PREFIX)) { idx++; }
    body.push(line2);
    if (rest[idx]?.startsWith(LINE2_PREFIX)) { idx++; }
    body.push(...rest.slice(idx));
    return [...head, ...body].join(eol);
}

/**
 * `actor.name` is the canonical name (`name@worktree` for a worktree Actor); it
 * names the agent file, its front matter and its first line.
 * Precondition: actor.name resolved to exactly one Actor, or the Actor was
 * just created. The summary of the Actor becomes the description of its agent
 * file, or the Actor name when it is empty. `model` is written into a new file
 * only; it comes from the two creation callers, and no catalog is queried here.
 * Never throws; a failure is logged and returned.
 */
export async function ensureActorAgent(
    actor: { name: string; folder: string; worktree?: string; summary?: string; model?: string }
): Promise<EnsureAgentResult> {
    const key = actor.folder;
    const prior = _locks.get(key) ?? Promise.resolve();
    const run = prior.catch(() => { /* a prior failure does not block this call */ }).then(() => _ensureActorAgent(actor));
    _locks.set(key, run);
    try {
        return await run;
    } finally {
        if (_locks.get(key) === run) { _locks.delete(key); }
    }
}

async function _ensureActorAgent(
    actor: { name: string; folder: string; worktree?: string; summary?: string; model?: string }
): Promise<EnsureAgentResult> {
    const root = getWorkspaceRoot();
    if (!root) { return { status: 'skipped', reason: 'noWorkspace' }; }

    // A worktree Actor works in its worktree: the agent file lives there (SPEC_ACTOR_WORKTREE).
    const workingFolder = actorWorkingFolder(root, actor);
    if (actor.worktree && !(await isDirectory(workingFolder))) { return { status: 'skipped', reason: 'noWorkingFolder' }; }

    const modes = await discoverAgentModes(actor.worktree ? workingFolder : undefined);
    const candidates = modes.filter(m => m.name === actor.name);

    if (candidates.length > 1) {
        const files = candidates.map(c => c.filePath).join(', ');
        warnOnce(`duplicateAgent:${actor.name}:${files}`,
            `Jarvis: Several agents are named "${actor.name}": ${files}; the Actor opens without its own agent.`);
        return { status: 'skipped', reason: 'duplicateAgent' };
    }

    // context.md of a worktree Actor lies outside its working folder, so its agent gets the absolute path.
    const contextFile = path.join(actor.folder, 'context.md');
    const contextRel = actor.worktree ? contextFile.split(path.sep).join('/') : toWorkspaceRelative(contextFile, root);
    const line1 = `${LINE1_PREFIX}${actor.name}`;
    const line2 = `${LINE2_PREFIX}${contextRel}. Read it and the files it links if you did not do that already or after a compaction.`;

    if (candidates.length === 1) {
        const match = candidates[0];
        const targetPath = path.isAbsolute(match.filePath) ? match.filePath : path.join(workingFolder, match.filePath);
        try {
            const current = await fs.promises.readFile(targetPath, 'utf8');
            const restored = restoreLines(ensureDescription(current, descriptionOf(actor)), line1, line2);
            if (restored !== current) {
                await fs.promises.writeFile(targetPath, restored, 'utf8');
            }
        } catch (err) {
            _log?.warn(`[ACTOR] ensureActorAgent: failed to restore lines in "${targetPath}" for "${actor.name}": ${err}`);
            return { status: 'skipped', reason: 'writeFailed' };
        }
        return { status: 'ready', mode: actor.name };
    }

    // No candidate from discovery: target is <Actor name>.agent.md.
    const agentsDir = path.join(workingFolder, '.github', 'agents');
    const targetPath = path.join(agentsDir, `${actor.name}.agent.md`);
    if (await pathExists(targetPath)) {
        warnOnce(`nameMismatch:${targetPath}`,
            `Jarvis: ${toWorkspaceRelative(targetPath, workingFolder)} exists but is not the agent of Actor "${actor.name}"; the Actor opens without its own agent.`);
        return { status: 'skipped', reason: 'nameMismatch' };
    }

    try {
        await fs.promises.mkdir(agentsDir, { recursive: true });
        const front = ['---', `name: ${yamlString(actor.name)}`, `description: ${yamlString(descriptionOf(actor))}`];
        if (actor.model) { front.push(`model: ${yamlString(actor.model)}`); }
        const content = [...front, '---', line1, line2, ''].join('\n');
        await fs.promises.writeFile(targetPath, content, 'utf8');
    } catch (err) {
        _log?.warn(`[ACTOR] ensureActorAgent: failed to create "${targetPath}" for "${actor.name}": ${err}`);
        return { status: 'skipped', reason: 'writeFailed' };
    }

    return { status: 'ready', mode: actor.name };
}
