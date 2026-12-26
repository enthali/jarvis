// Implementation: DES_PIM_CALENDAR, DES_PIM_MAILREPLY
// Requirements: REQ_ENG_ACTORMARK

import * as vscode from 'vscode';
import type { JarvisCoreApi } from 'jarvis-core';

export interface WaitingMarkLog {
    warn(message: string): void;
}

export interface WaitingMarkSource {
    list(): readonly { scope?: string | null }[];
    onDidChange: vscode.Event<void>;
}

export interface WaitingMarkStyle {
    icon: string;          // ThemeIcon id, shown in red
    priority: number;
    contextTag: string;    // contextValue sub-tag for the inline row button
    name: string;          // used in the warning of an outdated core
}

/** Marks and tags every Actor that is the scope of a waiting item of its source. */
export class ActorWaitingMark implements vscode.Disposable {
    private readonly _marks = new Map<string, vscode.Disposable>();
    private readonly _tags = new Map<string, vscode.Disposable>();
    private readonly _subscriptions: vscode.Disposable[] = [];
    private _disposed = false;

    constructor(
        private readonly _api: JarvisCoreApi,
        private readonly _source: WaitingMarkSource,
        log: WaitingMarkLog,
        private readonly _style: WaitingMarkStyle,
    ) {
        if (typeof _api.markActor !== 'function') {
            log.warn(`[PIM] Jarvis core lacks markActor; ${_style.name} waiting marks are off`);
        }
        if (typeof _api.onDidScanActors === 'function') {
            this._subscriptions.push(_api.onDidScanActors(() => { this.update(); }));
        }
        this._subscriptions.push(_source.onDidChange(() => { this.update(); }));
        this.update();
    }

    update(): void {
        if (this._disposed) { return; }
        const waitingScopes = new Set<string>();
        for (const item of this._source.list()) {
            if (item.scope) {
                waitingScopes.add(item.scope);
            }
        }
        const desiredIds = new Set<string>();
        if (waitingScopes.size > 0 && typeof this._api.listActors === 'function') {
            for (const actor of this._api.listActors()) {
                if (waitingScopes.has(actor.name)) {
                    desiredIds.add(actor.id);
                }
            }
        }
        this._reconcile(desiredIds);
    }

    private _reconcile(desiredIds: ReadonlySet<string>): void {
        for (const [id, mark] of [...this._marks]) {
            if (!desiredIds.has(id)) {
                mark.dispose();
                this._marks.delete(id);
            }
        }
        for (const [id, tag] of [...this._tags]) {
            if (!desiredIds.has(id)) {
                tag.dispose();
                this._tags.delete(id);
            }
        }
        const canMark = typeof this._api.markActor === 'function';
        const canTag = typeof this._api.tagActorContext === 'function';
        for (const id of desiredIds) {
            if (canMark && !this._marks.has(id)) {
                const icon = new vscode.ThemeIcon(this._style.icon, new vscode.ThemeColor('charts.red'));
                this._marks.set(id, this._api.markActor(id, icon, this._style.priority));
            }
            if (canTag && !this._tags.has(id)) {
                this._tags.set(id, this._api.tagActorContext(id, this._style.contextTag));
            }
        }
    }

    dispose(): void {
        this._disposed = true;
        for (const sub of this._subscriptions.splice(0)) { sub.dispose(); }
        for (const mark of this._marks.values()) { mark.dispose(); }
        this._marks.clear();
        for (const tag of this._tags.values()) { tag.dispose(); }
        this._tags.clear();
    }
}
