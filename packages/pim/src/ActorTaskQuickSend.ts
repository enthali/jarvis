// Implementation: SPEC_ACTOR_MAIL, SPEC_ENG_ACTORCONTEXTTAG
// Requirements: REQ_ACTOR_MAIL, REQ_ENG_ACTORCONTEXTTAG

import * as vscode from 'vscode';
import type { JarvisCoreApi } from 'jarvis-core';
import type { TaskStateKind } from './ActorTaskStatus';

export const QUICK_SEND_TASK_URGENT_SETTING = 'jarvis.pim.tasks.quickSendUrgentText';
export const QUICK_SEND_TASK_SOON_SETTING = 'jarvis.pim.tasks.quickSendSoonText';
export const DEFAULT_QUICK_SEND_TASK_URGENT_TEXT = 'please check overdue or due tasks';
export const DEFAULT_QUICK_SEND_TASK_SOON_TEXT = 'please check upcoming tasks';
export const SEND_ACTOR_TASK_URGENT_COMMAND = 'jarvis.sendActorTaskUrgent';
export const SEND_ACTOR_TASK_SOON_COMMAND = 'jarvis.sendActorTaskSoon';

export interface TaskQuickSendLog {
    warn(message: string): void;
}

/**
 * Sibling of ActorTaskStatus (mirrors ActorMailQuickSend).
 * Manages `taskUrgent` / `taskSoon` context-value sub-tags via `api.tagActorContext`.
 */
export class ActorTaskQuickSend implements vscode.Disposable {
    private readonly _held = new Map<string, { kind: TaskStateKind; tag: vscode.Disposable }>();
    private readonly _canTag: boolean;

    constructor(
        private readonly _api: JarvisCoreApi,
        private readonly _log: TaskQuickSendLog,
    ) {
        this._canTag = typeof _api.tagActorContext === 'function';
        if (!this._canTag) {
            this._log.warn('[Tasks] Jarvis core lacks tagActorContext; inline task quick-send buttons are off');
        }
    }

    update(desired: ReadonlyMap<string, TaskStateKind>): void {
        if (!this._canTag) { return; }
        for (const [id, held] of [...this._held]) {
            if (desired.get(id) === held.kind) { continue; }
            held.tag.dispose();
            this._held.delete(id);
        }
        for (const [id, kind] of desired) {
            if (this._held.has(id)) { continue; }
            const tagName = kind === 'urgent' ? 'taskUrgent' : 'taskSoon';
            const tag = this._api.tagActorContext(id, tagName);
            this._held.set(id, { kind, tag });
        }
    }

    dispose(): void {
        for (const { tag } of this._held.values()) { tag.dispose(); }
        this._held.clear();
    }
}

export interface FocusAndSendTaskDeps {
    api: Pick<JarvisCoreApi, 'listActors' | 'sendMessage'>;
    getText: (kind: TaskStateKind) => string | undefined;
    openSession: (actorId: string) => Promise<void>;
    warn: (message: string) => void;
    error: (message: string) => void;
}

/** Shared handler for `jarvis.sendActorTaskUrgent` and `jarvis.sendActorTaskSoon`. */
export async function focusAndSendActorTask(
    kind: TaskStateKind,
    node: { id?: string } | undefined,
    deps: FocusAndSendTaskDeps,
): Promise<boolean> {
    if (!node?.id) { return false; }
    const actor = deps.api.listActors().find(a => a.id === node.id);
    if (!actor) {
        deps.warn('Could not find the selected Actor.');
        return false;
    }
    const text = (deps.getText(kind) ?? '').trim();
    if (!text) {
        const setting = kind === 'urgent' ? QUICK_SEND_TASK_URGENT_SETTING : QUICK_SEND_TASK_SOON_SETTING;
        deps.warn(`Quick-send message is empty (${setting}); nothing sent.`);
        return false;
    }
    try {
        await deps.openSession(actor.id);
        deps.api.sendMessage(actor.address || actor.name, 'Tasks', text);
        return true;
    } catch (err) {
        deps.error(err instanceof Error ? err.message : 'Failed to send task notification.');
        return false;
    }
}
