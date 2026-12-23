// Implementation: SPEC_ACTOR_MAIL, SPEC_PIM_TASKEDITOR
// Requirements: REQ_ACTOR_MAIL, REQ_PIM_TASKEDITOR

import * as vscode from 'vscode';
import type { JarvisCoreApi } from 'jarvis-core';
import type { Task } from './ITaskProvider';
import type { TaskService } from './TaskService';

export const TASK_URGENT_PRIORITY = 3; // overdue or due today (beats mail unread: 2, below mail flag: 4)
export const TASK_SOON_PRIORITY = 1;   // due within next 3 days (below mail unread: 2)

export interface TaskStatusLog {
    warn(message: string): void;
    debug?(message: string): void;
}

function localDayString(date: Date): string {
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function addDaysLocal(day: string, delta: number): string {
    const [y, m, d] = day.split('-').map(Number);
    const dt = new Date(y, m - 1, d + delta);
    return localDayString(dt);
}

/**
 * Returns the Actor tree indicator priority for a set of tasks:
 * - 3 when at least one incomplete task is overdue or due today
 * - 1 when at least one incomplete task is due in 1..3 days
 * - undefined otherwise
 */
export function computeTaskIndicatorPriority(tasks: readonly Task[], today: string): 3 | 1 | undefined {
    const soonLimit = addDaysLocal(today, 3);
    let sawSoon = false;
    for (const task of tasks) {
        if (task.isComplete || task.status === 'completed' || !task.dueDate) { continue; }
        const due = task.dueDate.slice(0, 10);
        if (due <= today) { return TASK_URGENT_PRIORITY; }
        if (due <= soonLimit) { sawSoon = true; }
    }
    return sawSoon ? TASK_SOON_PRIORITY : undefined;
}

/**
 * Sibling of ActorMailStatus: contributes `bell-dot` (`charts.orange`, priority 3) and `bell` (priority 1)
 * indicators to Actors using the 4-tier priority ranking (`flag: 4 > task overdue/today: 3 > mail unread: 2 > task due<=3d: 1`).
 */
export type TaskStateKind = 'urgent' | 'soon';

export class ActorTaskStatus implements vscode.Disposable {
    private readonly _held = new Map<string, { priority: number; indicator: vscode.Disposable }>();
    private readonly _subscriptions: vscode.Disposable[] = [];
    private _disposed = false;
    private _running = false;
    private _pending = false;

    constructor(
        private readonly _api: JarvisCoreApi,
        private readonly _taskService: TaskService,
        private readonly _log: TaskStatusLog,
        private readonly _now: () => Date = () => new Date(),
        private readonly _onStateChanged?: (states: ReadonlyMap<string, TaskStateKind>) => void,
    ) {
        if (typeof _api.indicateActor !== 'function') {
            this._log.warn('[Tasks] Jarvis core lacks indicateActor; task indicators are off');
            return;
        }
        if (typeof _api.onDidScanActors === 'function') {
            this._subscriptions.push(_api.onDidScanActors(() => { void this.update(); }));
        }
        this._subscriptions.push(_taskService.onDidUpdate(() => { void this.update(); }));
    }

    async update(): Promise<void> {
        if (this._disposed) { return; }
        if (this._running) { this._pending = true; return; }
        this._running = true;
        try {
            await this._updateOnce();
        } finally {
            this._running = false;
        }
        if (this._pending && !this._disposed) {
            this._pending = false;
            void this.update();
        }
    }

    private async _updateOnce(): Promise<void> {
        if (!this._taskService.hasProviders()) {
            this._reconcile(new Map());
            return;
        }
        let tasks: Task[];
        try {
            tasks = await this._taskService.getTasks();
        } catch (err) {
            this._log.warn(`[Tasks] indicator read failed: ${err instanceof Error ? err.message : String(err)}`);
            return;
        }
        if (this._disposed) { return; }
        const today = localDayString(this._now());
        const byScope = new Map<string, Task[]>();
        for (const task of tasks) {
            if (!task.scope) { continue; }
            const list = byScope.get(task.scope);
            if (list) { list.push(task); }
            else { byScope.set(task.scope, [task]); }
        }
        const desired = new Map<string, number>();
        for (const actor of this._api.listActors()) {
            const scoped = byScope.get(actor.name);
            if (!scoped) { continue; }
            const prio = computeTaskIndicatorPriority(scoped, today);
            if (prio !== undefined) { desired.set(actor.id, prio); }
        }
        this._reconcile(desired);
    }

    private _reconcile(desired: Map<string, number>): void {
        for (const [id, held] of [...this._held]) {
            if (desired.get(id) === held.priority) { continue; }
            held.indicator.dispose();
            this._held.delete(id);
        }
        for (const [id, priority] of desired) {
            if (this._held.has(id)) { continue; }
            const icon = priority === TASK_URGENT_PRIORITY
                ? new vscode.ThemeIcon('bell-dot', new vscode.ThemeColor('charts.orange'))
                : new vscode.ThemeIcon('bell');
            const indicator = this._api.indicateActor(id, icon, priority);
            this._held.set(id, { priority, indicator });
        }
        if (this._onStateChanged) {
            const states = new Map<string, TaskStateKind>();
            for (const [id, priority] of desired) {
                states.set(id, priority === TASK_URGENT_PRIORITY ? 'urgent' : 'soon');
            }
            try { this._onStateChanged(states); } catch { /* listener errors must not break indicator reconciliation */ }
        }
    }

    dispose(): void {
        this._disposed = true;
        for (const sub of this._subscriptions.splice(0)) { sub.dispose(); }
        for (const { indicator } of this._held.values()) { indicator.dispose(); }
        this._held.clear();
    }
}
