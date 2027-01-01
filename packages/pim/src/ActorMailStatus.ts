// Implementation: DES_ACTOR_MAIL
// Requirements: REQ_ACTOR_MAIL, REQ_PIM_MAILPROVIDER

import * as vscode from 'vscode';
import type { JarvisCoreApi } from 'jarvis-core';
import type { PimProvider } from './api';

type Kind = 'flag' | 'mail';
interface ProviderState { unread: number; flagged: boolean }
export interface MailStatusLog { warn(message: string): void; debug?(message: string): void; }

export class ActorMailStatus implements vscode.Disposable {
    private readonly _held = new Map<string, { kind: Kind; indicator: vscode.Disposable }>();
    private readonly _providers: PimProvider[] = [];
    // Last successful result of each provider by Actor name; a failed read reuses it.
    private readonly _last = new Map<PimProvider, Map<string, ProviderState>>();
    private readonly _subscription: vscode.Disposable | undefined;
    private readonly _api: JarvisCoreApi | undefined;
    private _running = false;
    private _pending = false;
    private _disposed = false;
    private _generation = 0;

    constructor(
        api: JarvisCoreApi,
        private readonly _log: MailStatusLog,
        initialRead = true,
        private readonly _onStateChanged?: (desired: ReadonlyMap<string, Kind>) => void,
    ) {
        if (typeof api.indicateActor !== 'function' || typeof api.onDidScanActors !== 'function') {
            this._log.warn('[Mail] Jarvis core lacks indicateActor/onDidScanActors; mail indicators are off');
            return;
        }
        this._api = api;
        this._subscription = api.onDidScanActors(() => { void this._read(); });
        if (initialRead) { void this._read(); }
    }

    addProvider(provider: PimProvider): void {
        if (!provider.mail) { return; }
        this._providers.push(provider);
        this.requestRead();
    }

    removeProvider(provider: PimProvider): boolean {
        const index = this._providers.indexOf(provider);
        if (index < 0) { return false; }
        this._providers.splice(index, 1);
        this._last.delete(provider);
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
        let providerScopes = 0;
        let checkedMissing = false;
        const started = Date.now();
        for (const provider of [...this._providers]) {
            const mail = provider.mail;
            if (!mail) { continue; }
            const previous = this._last.get(provider);
            let current: Map<string, ProviderState> | undefined;
            try {
                const statuses = await mail.getScopeStatus(candidates.map(actor => actor.name), { background: true });
                const aggregated = new Map<string, { unread: number; flagged: boolean; unchecked: boolean }>();
                for (const status of statuses) {
                    providerScopes++;
                    if (!status.checked) { checkedMissing = true; }
                    const acc = aggregated.get(status.scope) ?? { unread: 0, flagged: false, unchecked: false };
                    acc.unread += status.unread;
                    if (status.flagged) { acc.flagged = true; }
                    if (!status.checked) { acc.unchecked = true; }
                    aggregated.set(status.scope, acc);
                }
                current = new Map();
                for (const [scope, acc] of aggregated) {
                    // A skipped or failed flag lookup preserves the last known flag when no other store reported true.
                    const flagged = acc.flagged || (acc.unchecked && (previous?.get(scope)?.flagged ?? false));
                    current.set(scope, { unread: acc.unread, flagged });
                }
            } catch (err) {
                const reason = err instanceof Error ? err.message : String(err);
                this._log.warn(`[Mail] ${provider.id} read failed: ${reason}`);
            }
            if (generation === this._generation && current && this._providers.includes(provider)) {
                this._last.set(provider, current);
            }
            const state = current ?? previous;
            if (!state) { continue; }
            for (const actor of candidates) {
                const entry = state.get(actor.name);
                if (!entry) { continue; }
                matched.add(actor.id);
                if (entry.flagged) { desired.set(actor.id, 'flag'); }
                else if (entry.unread > 0 && desired.get(actor.id) !== 'flag') { desired.set(actor.id, 'mail'); }
            }
        }
        if (this._disposed || generation !== this._generation) { return; }
        if (checkedMissing) {
            this._log.warn('[Mail] flag lookup skipped or failed for at least one folder; unread still shown');
        }
        this._debug(`[Mail] read: candidates=${candidates.length} scopes=${providerScopes} matched=${matched.size} indicators=${desired.size} (flag=${[...desired.values()].filter(kind => kind === 'flag').length}) elapsed=${Date.now() - started} ms`);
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
            const indicator = api.indicateActor(id, new vscode.ThemeIcon(kind), kind === 'flag' ? 4 : 2);
            this._held.set(id, { kind, indicator });
        }
        try { this._onStateChanged?.(desired); } catch { /* listener errors must not break indicator reconciliation */ }
    }
}
