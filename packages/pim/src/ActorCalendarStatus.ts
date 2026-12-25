// Implementation: SPEC_PIM_CALENDAR
// Requirements: REQ_PIM_CALENDAR, REQ_ENG_ACTORMARK

import * as vscode from 'vscode';
import type { JarvisCoreApi } from 'jarvis-core';
import type { CalendarWaitingStore } from './CalendarWaitingStore';

/**
 * Mark-tier priority for Actors with waiting calendar items (ADR-3):
 * sits in the `mark` tier below error/waiting/working and above mail/task indicators.
 */
export const CALENDAR_WAITING_MARK_PRIORITY = 10;
export const CALENDAR_WAITING_CONTEXT_TAG = 'calendarWaiting';

export interface CalendarStatusLog {
    warn(message: string): void;
}

/**
 * Marks Actors that have waiting calendar proposals/changes/cancellations using `markActor`
 * (red `calendar` ThemeIcon) and tags their contextValue for the inline `inline@0` jump button.
 */
export class ActorCalendarStatus implements vscode.Disposable {
    private readonly _marks = new Map<string, vscode.Disposable>();
    private readonly _tags = new Map<string, vscode.Disposable>();
    private readonly _subscriptions: vscode.Disposable[] = [];
    private _disposed = false;

    constructor(
        private readonly _api: JarvisCoreApi,
        private readonly _store: CalendarWaitingStore,
        private readonly _log: CalendarStatusLog,
    ) {
        if (typeof _api.markActor !== 'function') {
            this._log.warn('[PIM] Jarvis core lacks markActor; calendar waiting marks are off');
        }
        if (typeof _api.onDidScanActors === 'function') {
            this._subscriptions.push(_api.onDidScanActors(() => { this.update(); }));
        }
        this._subscriptions.push(_store.onDidChange(() => { this.update(); }));
        this.update();
    }

    update(): void {
        if (this._disposed) { return; }
        const waitingScopes = new Set<string>();
        for (const item of this._store.list()) {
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
                const icon = new vscode.ThemeIcon('calendar', new vscode.ThemeColor('charts.red'));
                this._marks.set(id, this._api.markActor(id, icon, CALENDAR_WAITING_MARK_PRIORITY));
            }
            if (canTag && !this._tags.has(id)) {
                this._tags.set(id, this._api.tagActorContext(id, CALENDAR_WAITING_CONTEXT_TAG));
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
