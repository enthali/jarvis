// Implementation: SPEC_ACTOR_MAIL
// Requirements: REQ_ACTOR_MAIL, REQ_PIM_MAILPROVIDER

import * as vscode from 'vscode';
import type { JarvisCoreApi } from 'jarvis-core';
import type { IMailProvider } from './IMailProvider';

type Kind = 'flag' | 'mail';
export interface MailStatusLog { warn(message: string): void; debug?(message: string): void; }

export class ActorMailStatus implements vscode.Disposable {
    private readonly _held = new Map<string, { kind: Kind; indicator: vscode.Disposable }>();
    private readonly _providers: IMailProvider[] = [];
    private readonly _subscription: vscode.Disposable | undefined;
    private readonly _api: JarvisCoreApi | undefined;
    private _running = false;
    private _pending = false;
    private _disposed = false;
    private _generation = 0;

    constructor(api: JarvisCoreApi, private readonly _log: MailStatusLog, initialRead = true) {
        if (typeof api.indicateActor !== 'function' || typeof api.onDidScanActors !== 'function') {
            this._log.warn('[Mail] Jarvis core lacks indicateActor/onDidScanActors; mail indicators are off');
            return;
        }
        this._api = api;
        this._subscription = api.onDidScanActors(() => { void this._read(); });
        if (initialRead) { void this._read(); }
    }

    addProvider(provider: IMailProvider): void {
        this._providers.push(provider);
        this.requestRead();
    }

    removeProvider(provider: IMailProvider): boolean {
        const index = this._providers.indexOf(provider);
        if (index < 0) { return false; }
        this._providers.splice(index, 1);
        this._generation++;
        if (this._providers.length === 0 && this._api) {
            this._reconcile(this._api, new Map());
        }
        this.requestRead();
        return true;
    }

    hasProviders(): boolean {
        return this._providers.length > 0;
    }

    requestRead(): void {
        void this._read();
    }

    dispose(): void {
        this._disposed = true;
        this._subscription?.dispose();
        for (const { indicator } of this._held.values()) { indicator.dispose(); }
        this._held.clear();
    }

    private async _read(): Promise<void> {
        if (!this._api || this._disposed) { return; }
        if (this._running) { this._pending = true; return; }
        this._running = true;
        try {
            await this._readOnce(this._api);
        } finally {
            this._running = false;
        }
        if (this._pending) {
            this._pending = false;
            void this._read();
        }
    }

    private async _readOnce(api: JarvisCoreApi): Promise<void> {
        const generation = this._generation;
        const counts = new Map<string, number>();
        for (const actor of api.listActors()) { counts.set(actor.name, (counts.get(actor.name) ?? 0) + 1); }
        const candidates = api.listActors().filter(actor => counts.get(actor.name) === 1);
        if (this._providers.length === 0) {
            this._reconcile(api, new Map());
            return;
        }
        if (candidates.length === 0) {
            this._reconcile(api, new Map());
            return;
        }

        const desired = new Map<string, Kind>();
        const matched = new Set<string>();
        let providerFolders = 0;
        let checkedMissing = false;
        const started = Date.now();
        for (const provider of this._providers) {
            let folders;
            try {
                folders = await provider.readActorMail(candidates.map(actor => actor.name));
            } catch (err) {
                const reason = err instanceof Error ? err.message : String(err);
                this._log.warn(`[Mail] ${provider.source} read failed: ${reason}`);
                continue;
            }
            providerFolders += folders.length;
            checkedMissing ||= folders.some(folder => !folder.checked);
            for (const actor of candidates) {
                const folder = folders.find(candidate => candidate.name === actor.name);
                if (!folder) { continue; }
                matched.add(actor.id);
                if (folder.flagged) { desired.set(actor.id, 'flag'); }
                else if (folder.unread > 0 && desired.get(actor.id) !== 'flag') { desired.set(actor.id, 'mail'); }
            }
        }
        if (this._disposed || generation !== this._generation) { return; }
        if (checkedMissing) {
            this._log.warn('[Mail] flag lookup skipped or failed for at least one folder; unread still shown');
        }
        this._debug(`[Mail] read: candidates=${candidates.length} inboxFolders=${providerFolders} matched=${matched.size} indicators=${desired.size} (flag=${[...desired.values()].filter(kind => kind === 'flag').length}) elapsed=${Date.now() - started} ms`);
        this._reconcile(api, desired);
    }

    private _debug(line: string): void {
        this._log.debug?.(line);
    }

    private _reconcile(api: JarvisCoreApi, desired: Map<string, Kind>): void {
        for (const [id, held] of [...this._held]) {
            if (desired.get(id) === held.kind) { continue; }
            held.indicator.dispose();
            this._held.delete(id);
        }
        for (const [id, kind] of desired) {
            if (this._held.has(id)) { continue; }
            const indicator = api.indicateActor(id, new vscode.ThemeIcon(kind), kind === 'flag' ? 2 : 1);
            this._held.set(id, { kind, indicator });
        }
    }
}
