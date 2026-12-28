// Implementation: DES_PIM_MAILREPLY
// Requirements: REQ_PIM_MAILREPLY

import { createHash } from 'crypto';
import * as vscode from 'vscode';
import { PimError, type ItemRef } from './api';
import type { MailAddress } from './MailFacet';
import type { MementoLike } from './CalendarWaitingStore';

export const MAIL_REPLY_STORAGE_KEY = 'jarvis.pim.mail.replyProposals';

/** A reply an Actor proposed, held only in Jarvis; never the body of the original mail. */
export interface MailReplyProposal {
    id: string;
    scope: string;            // Actor name
    originalRef: ItemRef;
    originalSubject: string;
    originalFrom: MailAddress;
    replyAll: boolean;
    cc: string[];
    draftText: string;
    createdAt: string;
    updatedAt: string;
}

export type MailReplyInput = Pick<MailReplyProposal,
    'scope' | 'originalRef' | 'originalSubject' | 'originalFrom' | 'replyAll' | 'cc' | 'draftText'>;

/** Concurrency token of a proposal (REQ_ENG_OPTIMISTIC): a hash of everything a write replaces. */
export function replyProposalVersion(proposal: Pick<MailReplyProposal, 'draftText' | 'replyAll' | 'cc'>): string {
    const content = JSON.stringify([proposal.draftText, proposal.replyAll, proposal.cc]);
    return createHash('sha256').update(content, 'utf8').digest('hex').slice(0, 16);
}

/** An update without `expectedVersion`: a wrong call, not a provider failure. */
export class MissingReplyVersionError extends Error {
    constructor() {
        super('expectedVersion is required to update the waiting reply proposal: get the mail and pass replyProposal.version');
    }
}

let idCounter = 0;

export class MailReplyStore implements vscode.Disposable {
    private readonly _onDidChange = new vscode.EventEmitter<void>();
    readonly onDidChange = this._onDidChange.event;
    private readonly _onDidReplace = new vscode.EventEmitter<string>();
    /** Fires with the id of a proposal whose content an Actor replaced. */
    readonly onDidReplace = this._onDidReplace.event;
    private _tail: Promise<unknown> = Promise.resolve();

    constructor(
        private readonly _storage: MementoLike,
        private readonly _now: () => Date = () => new Date(),
    ) {}

    list(): MailReplyProposal[] {
        const raw = this._storage.get<unknown>(MAIL_REPLY_STORAGE_KEY);
        if (!Array.isArray(raw)) { return []; }
        return (raw as MailReplyProposal[]).filter(
            item => item && typeof item.id === 'string' && typeof item.scope === 'string' && typeof item.originalRef?.id === 'string',
        );
    }

    get(id: string): MailReplyProposal | undefined {
        return this.list().find(item => item.id === id);
    }

    findForOriginal(ref: ItemRef): MailReplyProposal | undefined {
        return this.list().find(item => item.originalRef.provider === ref.provider
            && item.originalRef.account === ref.account && item.originalRef.id === ref.id);
    }

    /** One proposal per original mail; a waiting one is replaced only against the version the caller has read. */
    upsertForOriginal(input: MailReplyInput, expectedVersion?: string): Promise<MailReplyProposal> {
        return this.serialized(async () => {
            const now = this._now();
            const existing = this.findForOriginal(input.originalRef);
            if (existing && expectedVersion === undefined) { throw new MissingReplyVersionError(); }
            if (expectedVersion !== undefined && (!existing || replyProposalVersion(existing) !== expectedVersion)) {
                throw new PimError('staleRef', 'the reply proposal changed or is gone since it was read; get the mail again');
            }
            const proposal: MailReplyProposal = {
                ...input,
                id: existing?.id ?? `mr-${now.getTime().toString(36)}-${(++idCounter).toString(36)}`,
                createdAt: existing?.createdAt ?? now.toISOString(),
                updatedAt: now.toISOString(),
            };
            const items = this.list();
            const index = items.findIndex(item => item.id === proposal.id);
            if (index < 0) { items.push(proposal); } else { items[index] = proposal; }
            await this.save(items);
            if (existing && replyProposalVersion(existing) !== replyProposalVersion(proposal)) {
                this._onDidReplace.fire(proposal.id);
            }
            return proposal;
        });
    }

    /** Stores the User's own text. */
    setDraftText(id: string, text: string): Promise<void> {
        return this.serialized(async () => {
            const items = this.list();
            const index = items.findIndex(item => item.id === id);
            if (index < 0 || items[index].draftText === text) { return; }
            items[index] = { ...items[index], draftText: text, updatedAt: this._now().toISOString() };
            await this.save(items);
        });
    }

    remove(id: string): Promise<void> {
        return this.serialized(async () => {
            const items = this.list();
            const rest = items.filter(item => item.id !== id);
            if (rest.length !== items.length) { await this.save(rest); }
        });
    }

    /** Every write replaces the whole list, so one read-modify-write finishes before the next one reads. */
    private serialized<T>(change: () => Promise<T>): Promise<T> {
        const result = this._tail.then(change);
        this._tail = result.catch(() => undefined);
        return result;
    }

    private async save(items: MailReplyProposal[]): Promise<void> {
        await this._storage.update(MAIL_REPLY_STORAGE_KEY, items);
        this._onDidChange.fire();
    }

    dispose(): void {
        this._onDidChange.dispose();
        this._onDidReplace.dispose();
    }
}
