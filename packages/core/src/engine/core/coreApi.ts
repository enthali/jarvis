// Implementation: SPEC_ENG_API, SPEC_ENG_REGISTER_TOOL, SPEC_ENG_ACTORLIST, SPEC_ENG_ACTORMARK, SPEC_ENG_ACTORINDICATOR
// Requirements: REQ_ENG_CONTRACT, REQ_ENG_TOOLNS, REQ_ENG_ACTORLIST, REQ_ENG_ACTORMARK, REQ_ENG_ACTORINDICATOR

import * as vscode from 'vscode';
import type { JarvisActor, JarvisCoreApi, ModuleAssetConfig, ToolDescriptor, ToolHandler } from './types';
import type { HeartbeatJob } from './types';
import type { HeartbeatScheduler } from '../../apps/session/heartbeat';
import type { ActorScanner } from '../actors/actorScanner';
import { ambiguousActorMessage } from '../actors/actorScanner';
import { appendMessage } from '../sessions/messageQueue';
import { actorWorkingFolder, folderComparisonKey } from '../actors/actorWorktree';
import { getWorkspaceRoot } from './configPaths';

/**
 * Real implementation of the JarvisCoreApi contract.
 * Constructed at core activation; returned from activate().
 */
export class JarvisEngine implements JarvisCoreApi {
    readonly version = 2 as const;

    private readonly _tools = new Map<string, { description: string; handler: ToolHandler; disposable: vscode.Disposable }>();
    private readonly _subscriptions: vscode.Disposable[] = [];
    private _scheduler: HeartbeatScheduler | undefined;
    private _resolveMessagesPath: (() => string) | undefined;
    private _onMessageQueued: (() => void) | undefined;
    private _marker: ((actorId: string, icon: vscode.ThemeIcon, priority?: number) => vscode.Disposable) | undefined;
    private _indicator: ((actorId: string, icon: vscode.ThemeIcon, priority?: number) => vscode.Disposable) | undefined;

    private readonly _provisioned = new Map<string, { ctx: vscode.ExtensionContext; config: ModuleAssetConfig }>();
    private _initialScanDone = false;
    private _log: { warn(message: string): void } | undefined;

    constructor(private readonly _actorScanner: ActorScanner) {
        // Trigger 1 (SPEC_MOD_SKILL_PROVISION): the first completed scan provisions each discovered worktree once per registered module.
        const scanned = this._actorScanner.onDidScan?.(() => {
            if (this._initialScanDone) { return; }
            this._initialScanDone = true;
            void this._provisionWorktrees([...this._provisioned.values()], this._discoveredWorktreeFolders());
        });
        if (scanned) { this._subscriptions.push(scanned); }
    }

    setLogger(log: { warn(message: string): void }): void {
        this._log = log;
    }

    /** Wire the heartbeat scheduler (called from activation after scheduler creation). */
    setScheduler(scheduler: HeartbeatScheduler): void {
        this._scheduler = scheduler;
    }

    /** Wire the message queue path resolver + reload callback (SPEC_ENG_API AC-8). */
    setMessaging(resolveMessagesPath: () => string, onMessageQueued: () => void): void {
        this._resolveMessagesPath = resolveMessagesPath;
        this._onMessageQueued = onMessageQueued;
    }

    registerTool(name: string, description: string, handler: ToolHandler): vscode.Disposable {
        if (!name.startsWith('jarvis_')) {
            throw new Error(`Tool name must start with 'jarvis_', got: '${name}'`);
        }
        if (this._tools.has(name)) {
            throw new Error(`Tool '${name}' is already registered`);
        }

        const lmDisposable = vscode.lm.registerTool(name, { invoke: handler });
        this._tools.set(name, { description, handler, disposable: lmDisposable });

        return {
            dispose: () => {
                const entry = this._tools.get(name);
                if (entry) {
                    entry.disposable.dispose();
                    this._tools.delete(name);
                }
            }
        };
    }

    // --- Actor listing API (SPEC_ENG_ACTORLIST) ---

    listActors(): JarvisActor[] {
        return this._actorScanner.actors.map(a => ({
            name: a.name, summary: a.summary, agent: a.name, folder: a.folder, id: a.id,
            address: a.address ?? '', ...(a.worktree !== undefined ? { worktree: a.worktree } : {}),
        }));
    }

    // --- Actor node mark API (SPEC_ENG_ACTORMARK) ---

    /** Wire the tree provider's mark function (called from activation). */
    setMarker(marker: (actorId: string, icon: vscode.ThemeIcon, priority?: number) => vscode.Disposable): void {
        this._marker = marker;
    }

    markActor(actorId: string, icon: vscode.ThemeIcon, priority?: number): vscode.Disposable {
        if (!this._marker) {
            throw new Error('Actor tree is not available');
        }
        return this._marker(actorId, icon, priority);
    }

    // --- Actor node indicator API (SPEC_ENG_ACTORINDICATOR) ---

    /** Wire the tree provider's indicator function (called from activation). */
    setIndicator(indicator: (actorId: string, icon: vscode.ThemeIcon, priority?: number) => vscode.Disposable): void {
        this._indicator = indicator;
    }

    indicateActor(actorId: string, icon: vscode.ThemeIcon, priority?: number): vscode.Disposable {
        if (!this._indicator) {
            throw new Error('Actor tree is not available');
        }
        return this._indicator(actorId, icon, priority);
    }

    get onDidScanActors(): vscode.Event<void> {
        return this._actorScanner.onDidScan;
    }

    // --- Heartbeat job API (SPEC_ENG_HEARTBEAT_JOBAPI) ---

    async registerJob(job: HeartbeatJob): Promise<void> {
        if (!this._scheduler) {
            throw new Error('Heartbeat scheduler is not available');
        }
        await this._scheduler.registerJob(job);
    }

    async unregisterJob(name: string): Promise<void> {
        if (!this._scheduler) {
            throw new Error('Heartbeat scheduler is not available');
        }
        await this._scheduler.unregisterJob(name);
    }

    listJobs(): HeartbeatJob[] {
        if (!this._scheduler) {
            return [];
        }
        return this._scheduler.currentJobs;
    }

    // --- Tool registry API (SPEC_ENG_TOOLREGISTRY) ---

    getRegisteredTools(): ToolDescriptor[] {
        const result: ToolDescriptor[] = [];
        for (const [name, entry] of this._tools) {
            result.push({ name, description: entry.description });
        }
        return result;
    }

    invokeTool(name: string, options: vscode.LanguageModelToolInvocationOptions<unknown>, token: vscode.CancellationToken): Promise<vscode.LanguageModelToolResult> {
        const entry = this._tools.get(name);
        if (!entry) {
            throw new Error(`Tool '${name}' is not registered`);
        }
        return entry.handler(options, token);
    }

    // --- Cross-actor messaging API (SPEC_ENG_API AC-8) ---

    sendMessage(destination: string, sender: string, text: string): void {
        if (!this._resolveMessagesPath) {
            throw new Error('Messaging is not available');
        }
        // Sender-name validation is skipped (module-internal senders need not
        // be Actors). Destination ambiguity is still refused with a
        // user-visible notification, per REQ_ACTOR_SCHEMA AC-7.
        // The destination resolves from the workspace root; a found Actor is queued under its canonical address.
        const lookup = this._actorScanner.resolveAddress(destination);
        if (lookup.status === 'ambiguous') {
            const msg = ambiguousActorMessage(destination, lookup.matches);
            void vscode.window.showErrorMessage(`Jarvis: ${msg}`);
            throw new Error(msg);
        }
        const queued = lookup.status === 'found' && lookup.actor.address ? lookup.actor.address : destination;
        appendMessage(this._resolveMessagesPath(), queued, sender, text);
        this._onMessageQueued?.();
    }

    // --- Module asset provisioning (SPEC_MOD_SKILL_PROVISION) ---

    async provisionModuleAssets(ctx: vscode.ExtensionContext, config: ModuleAssetConfig): Promise<void> {
        const { provisionModuleAssets: provision } = await import('./assetProvisioning');
        this._provisioned.set(config.namespace, { ctx, config });
        await provision(ctx, config);
        if (this._initialScanDone) {
            await this._provisionWorktrees([{ ctx, config }], this._discoveredWorktreeFolders());
        }
    }

    /** Provisions every registered module into `workingFolder` before a Worktree Actor session starts; failures are logged, never thrown. */
    async provisionWorktree(workingFolder: string): Promise<void> {
        await this._provisionWorktrees([...this._provisioned.values()], [workingFolder]);
    }

    /** Distinct working folders of the discovered Worktree Actors, deduplicated by comparison key. */
    private _discoveredWorktreeFolders(): string[] {
        const root = getWorkspaceRoot();
        if (!root) { return []; }
        const folders = new Map<string, string>();
        for (const actor of this._actorScanner.actors) {
            if (!actor.worktree) { continue; }
            const folder = actorWorkingFolder(root, actor);
            folders.set(folderComparisonKey(folder), folder);
        }
        return [...folders.values()];
    }

    private async _provisionWorktrees(modules: { ctx: vscode.ExtensionContext; config: ModuleAssetConfig }[], folders: string[]): Promise<void> {
        const { provisionModuleAssets: provision } = await import('./assetProvisioning');
        for (const folder of folders) {
            for (const { ctx, config } of modules) {
                try {
                    await provision(ctx, config, folder);
                } catch (err) {
                    this._log?.warn(`[AssetProvisioning] Provisioning "${config.namespace}" into ${folder} failed: ${err instanceof Error ? err.message : err}`);
                }
            }
        }
    }

    dispose(): void {
        for (const [, entry] of this._tools) {
            entry.disposable.dispose();
        }
        this._tools.clear();
        for (const sub of this._subscriptions) {
            sub.dispose();
        }
        this._actorScanner.dispose();
    }
}

