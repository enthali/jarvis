// Implementation: SPEC_ACTOR_MAIL, SPEC_ENG_ACTORCONTEXTTAG
// Requirements: REQ_ACTOR_MAIL, REQ_ENG_ACTORCONTEXTTAG

import * as vscode from 'vscode';
import type { JarvisCoreApi } from 'jarvis-core';

export const QUICK_SEND_UNREAD_SETTING = 'jarvis.pim.mail.quickSendUnreadText';
export const QUICK_SEND_FLAGGED_SETTING = 'jarvis.pim.mail.quickSendFlaggedText';
export const DEFAULT_QUICK_SEND_UNREAD_TEXT = 'new emails';
export const DEFAULT_QUICK_SEND_FLAGGED_TEXT = 'new emails with Flags';
export const SEND_ACTOR_MAIL_UNREAD_COMMAND = 'jarvis.sendActorMailUnread';
export const SEND_ACTOR_MAIL_FLAGGED_COMMAND = 'jarvis.sendActorMailFlagged';

export type MailQuickSendKind = 'flag' | 'mail';

export interface QuickSendLog {
    warn(message: string): void;
}

/**
 * Sibling of ActorMailStatus (keeps ActorMailStatus.ts on its 3 pinned Core API members).
 * Manages `mailFlagged` / `mailUnread` context-value sub-tags via `api.tagActorContext`.
 */
export class ActorMailQuickSend implements vscode.Disposable {
    private readonly _held = new Map<string, { kind: MailQuickSendKind; tag: vscode.Disposable }>();
    private readonly _canTag: boolean;

    constructor(
        private readonly _api: JarvisCoreApi,
        private readonly _log: QuickSendLog,
    ) {
        this._canTag = typeof _api.tagActorContext === 'function';
        if (!this._canTag) {
            this._log.warn('[Mail] Jarvis core lacks tagActorContext; inline mail quick-send buttons are off');
        }
    }

    update(desired: ReadonlyMap<string, MailQuickSendKind>): void {
        if (!this._canTag) { return; }
        for (const [id, held] of [...this._held]) {
            if (desired.get(id) === held.kind) { continue; }
            held.tag.dispose();
            this._held.delete(id);
        }
        for (const [id, kind] of desired) {
            if (this._held.has(id)) { continue; }
            const tagName = kind === 'flag' ? 'mailFlagged' : 'mailUnread';
            const tag = this._api.tagActorContext(id, tagName);
            this._held.set(id, { kind, tag });
        }
    }

    dispose(): void {
        for (const { tag } of this._held.values()) { tag.dispose(); }
        this._held.clear();
    }
}

export interface FocusAndSendDeps {
    api: Pick<JarvisCoreApi, 'listActors' | 'sendMessage'>;
    getText: (kind: MailQuickSendKind) => string | undefined;
    openSession: (actorId: string) => Promise<void>;
    warn: (message: string) => void;
    error: (message: string) => void;
}

/** Shared handler for `jarvis.sendActorMailUnread` and `jarvis.sendActorMailFlagged`. */
export async function focusAndSendActorMail(
    kind: MailQuickSendKind,
    node: { id?: string } | undefined,
    deps: FocusAndSendDeps,
): Promise<boolean> {
    if (!node?.id) { return false; }
    const actor = deps.api.listActors().find(a => a.id === node.id);
    if (!actor) {
        deps.warn('Could not find the selected Actor.');
        return false;
    }
    const text = (deps.getText(kind) ?? '').trim();
    if (!text) {
        const setting = kind === 'flag' ? QUICK_SEND_FLAGGED_SETTING : QUICK_SEND_UNREAD_SETTING;
        deps.warn(`Quick-send message is empty (${setting}); nothing sent.`);
        return false;
    }
    try {
        await deps.openSession(actor.id);
        deps.api.sendMessage(actor.address || actor.name, 'Mail', text);
        return true;
    } catch (err) {
        deps.error(err instanceof Error ? err.message : 'Failed to send mail notification.');
        return false;
    }
}
