// Implementation: SPEC_ENG_API, SPEC_ENG_REGISTER_TOOL, SPEC_ENG_ACTORLIST, SPEC_ENG_ACTORMARK, SPEC_ENG_ACTORINDICATOR
// Requirements: REQ_ENG_CONTRACT, REQ_ENG_TOOLNS, REQ_ENG_ACTORLIST, REQ_ENG_ACTORMARK, REQ_ENG_ACTORINDICATOR

import * as vscode from 'vscode';
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import type { ActorChildProvider, JarvisActor, JarvisCoreApi, ModuleAssetConfig, ToolDescriptor, ToolHandler } from './types';
import type { HeartbeatJob } from './types';
import type { ActorScanner } from '../actors/actorScanner';
import { ambiguousActorMessage } from '../actors/actorScanner';
import { appendMessage } from '../sessions/messageQueue';
import { actorWorkingFolder, folderComparisonKey } from '../actors/actorWorktree';
import { getWorkspaceRoot } from './configPaths';
import { warnUnownedAssets } from './assetProvisioning';

/**
 * Real implementation of the JarvisCoreApi contract.
 * Constructed at core activation; returned from activate().
 */
export class JarvisEngine implements JarvisCoreApi {
    readonly version = 2 as const;

    private readonly _tools = new Map<string, { description: string; handler: ToolHandler; disposable: vscode.Disposable }>();
    private readonly _subscriptions: vscode.Disposable[] = [];
    private _resolveMessagesPath: (() => string) | undefined;
    private _onMessageQueued: (() => void) | undefined;
    private _marker: ((actorId: string, icon: vscode.ThemeIcon, priority?: number) => vscode.Disposable) | undefined;
    private _indicator: ((actorId: string, icon: vscode.ThemeIcon, priority?: number) => vscode.Disposable) | undefined;
    private _actorChildrenRegistrar: ((provider: ActorChildProvider) => vscode.Disposable) | undefined;
    private _contextTagger: ((actorId: string, tag: string) => vscode.Disposable) | undefined;

    private readonly _provisioned = new Map<string, { ctx: vscode.ExtensionContext; config: ModuleAssetConfig }>();
    private _initialScanDone = false;
    private _log: { warn(message: string): void } | undefined;

    constructor(private readonly _actorScanner: ActorScanner) {
        // Trigger 1 (SPEC_MOD_SKILL_PROVISION): the first completed scan provisions each discovered worktree once per registered module.
        const scanned = this._actorScanner.onDidScan?.(() => {
            if (this._initialScanDone) { return; }
            this._initialScanDone = true;
            void this._provisionWorktrees([...this._provisioned.keys()], this._discoveredWorktreeFolders());
        });
        if (scanned) { this._subscriptions.push(scanned); }
    }

    setLogger(log: { warn(message: string): void }): void {
        this._log = log;
    }

    /** Wire the message queue path resolver + reload callback (SPEC_ENG_API AC-8). */
    setMessaging(resolveMessagesPath: () => string, onMessageQueued: () => void): void {
        this._resolveMessagesPath = resolveMessagesPath;
        this._onMessageQueued = onMessageQueued;
    }

    resolveWorkspaceRoot(folderPath?: string): string | undefined {
        const folder = folderPath ?? vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
        if (!folder) { return undefined; }
        const normalized = path.normalize(path.resolve(folder));
        try {
            if (!fs.statSync(normalized).isDirectory()) { return normalized; }
            const dotGit = path.join(normalized, '.git');
            const stat = fs.statSync(dotGit);
            if (!stat.isFile()) { return normalized; }
            const match = fs.readFileSync(dotGit, 'utf8').match(/^gitdir:\s*(.+?)\s*$/m);
            if (!match) { return normalized; }
            const gitDir = path.normalize(path.resolve(normalized, match[1]));
            if (!fs.statSync(gitDir).isDirectory()) { return normalized; }
            let commonDir = path.resolve(gitDir, '..', '..');
            try {
                const commonText = fs.readFileSync(path.join(gitDir, 'commondir'), 'utf8');
                const commonValue = commonText.trim();
                if (!commonValue) { return normalized; }
                commonDir = path.normalize(path.resolve(gitDir, commonValue));
            } catch (err) {
                if ((err as NodeJS.ErrnoException).code !== 'ENOENT') { return normalized; }
            }
            const worktreeParent = path.dirname(gitDir);
            if (path.basename(commonDir) !== '.git'
                || folderComparisonKey(worktreeParent) !== folderComparisonKey(path.join(commonDir, 'worktrees'))) {
                return normalized;
            }
            const mainRoot = path.dirname(commonDir);
            if (!fs.statSync(commonDir).isDirectory() || !fs.statSync(mainRoot).isDirectory()) { return normalized; }
            const configPath = path.join(commonDir, 'config');
            try {
                if (!fs.statSync(configPath).isFile()) { return normalized; }
                try {
                    const bareOutput = execFileSync(
                        'git',
                        ['config', '--file', configPath, '--type=bool', '--get', 'core.bare'],
                        { encoding: 'utf8', windowsHide: true, timeout: 3000, stdio: ['ignore', 'pipe', 'pipe'] }
                    ).trim();
                    if (bareOutput === 'false') { return path.normalize(mainRoot); }
                    return normalized;
                } catch (err) {
                    if (err instanceof Error
                        && 'status' in err && err.status === 1
                        && 'stdout' in err && typeof err.stdout === 'string' && !err.stdout.trim()
                        && 'stderr' in err && typeof err.stderr === 'string' && !err.stderr.trim()) {
                        return path.normalize(mainRoot);
                    }
                    return normalized;
                }
            } catch (err) {
                if ((err as NodeJS.ErrnoException).code !== 'ENOENT') { return normalized; }
            }
            return path.normalize(mainRoot);
        } catch {
            return normalized;
        }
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

    // --- Actor tree child-folder extension API (SPEC_ENG_ACTORCHILDREN) ---

    setActorChildrenRegistrar(registrar: (provider: ActorChildProvider) => vscode.Disposable): void {
        this._actorChildrenRegistrar = registrar;
    }

    registerActorChildren(provider: ActorChildProvider): vscode.Disposable {
        if (!this._actorChildrenRegistrar) {
            throw new Error('Actor tree is not available');
        }
        return this._actorChildrenRegistrar(provider);
    }

    // --- Actor tree context-value tagging API (SPEC_ENG_ACTORCONTEXTTAG) ---

    setContextTagger(tagger: (actorId: string, tag: string) => vscode.Disposable): void {
        this._contextTagger = tagger;
    }

    tagActorContext(actorId: string, tag: string): vscode.Disposable {
        if (!this._contextTagger) {
            throw new Error('Actor tree is not available');
        }
        return this._contextTagger(actorId, tag);
    }

    // --- Heartbeat job API (SPEC_ENG_HEARTBEAT_JOBAPI) ---

    async registerJob(job: HeartbeatJob): Promise<void> {
        void job;
        throw new Error('Heartbeat job registration is retired; use jarvis_registerJob for AHP automations');
    }

    async unregisterJob(name: string): Promise<void> {
        void name;
    }

    listJobs(): HeartbeatJob[] {
        return [];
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
        const { notifyUnownedAssets, ...registeredConfig } = config;
        this._provisioned.set(config.namespace, { ctx, config: registeredConfig });
        const collisions = new Set<string>();
        try {
            await this._provisionRegistered(config.namespace, undefined, notifyUnownedAssets, collisions);
            if (this._initialScanDone) {
                await this._provisionWorktrees([config.namespace], this._discoveredWorktreeFolders(), notifyUnownedAssets, collisions);
            }
        } finally {
            warnUnownedAssets(collisions);
        }
    }

    /** Provisions every registered module into `workingFolder` before a Worktree Actor session starts; failures are logged, never thrown. */
    async provisionWorktree(workingFolder: string): Promise<void> {
        await this._provisionWorktrees([...this._provisioned.keys()], [workingFolder]);
    }

    /** Reapply registered module assets after central provisioning settings change. */
    async reprovisionAll(notifyUnownedAssets?: readonly string[]): Promise<void> {
        const namespaces = [...this._provisioned.keys()];
        const collisions = new Set<string>();
        for (const namespace of namespaces) {
            try {
                await this._provisionRegistered(namespace, undefined, notifyUnownedAssets, collisions);
            } catch (err) {
                this._log?.warn(`[AssetProvisioning] Provisioning "${namespace}" into the workspace failed: ${err instanceof Error ? err.message : err}`);
            }
        }
        await this._provisionWorktrees(namespaces, this._discoveredWorktreeFolders(), notifyUnownedAssets, collisions);
        warnUnownedAssets(collisions);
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

    private async _provisionRegistered(
        namespace: string,
        folder?: string,
        notifyUnownedAssets?: readonly string[],
        collisions?: Set<string>,
    ): Promise<void> {
        const { provisionModuleAssets: provision } = await import('./assetProvisioning');
        while (true) {
            const entry = this._provisioned.get(namespace);
            if (!entry) { return; }
            await provision(entry.ctx, { ...entry.config, notifyUnownedAssets }, folder, collisions);
            // A newer registration may have arrived while this target was being written.
            if (this._provisioned.get(namespace) === entry) { return; }
        }
    }

    private async _provisionWorktrees(
        namespaces: string[],
        folders: string[],
        notifyUnownedAssets?: readonly string[],
        collisions?: Set<string>,
    ): Promise<void> {
        for (const folder of folders) {
            for (const namespace of namespaces) {
                try {
                    await this._provisionRegistered(namespace, folder, notifyUnownedAssets, collisions);
                } catch (err) {
                    this._log?.warn(`[AssetProvisioning] Provisioning "${namespace}" into ${folder} failed: ${err instanceof Error ? err.message : err}`);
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

