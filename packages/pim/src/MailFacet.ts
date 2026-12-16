// Implementation: SPEC_PIM_IMAILPROVIDER
// Requirements: REQ_PIM_MAILPROVIDER

import type { CallOptions, ItemRef } from './api';

/** Reserved scope of the main inbox; every other scope is an Actor name. */
export const INBOX_SCOPE = '@Inbox';

export interface MailAddress {
    name: string;
    address: string;      // '' when unresolved
}

export interface MailQuery {
    account?: string;     // omitted: every account of the provider
    scope?: string;       // INBOX_SCOPE or an Actor name; omitted: the whole account
    unread?: boolean;     // unread and openFlag combine as OR; neither set: every mail
    openFlag?: boolean;
    since?: string;       // ISO-8601; only mails received at or after it
    limit: number;        // already bounded by the caller to 1..200
}

export interface MailSummary {
    ref: ItemRef;
    accountName: string;
    subject: string;
    from: MailAddress;
    to: MailAddress[];
    cc: MailAddress[];
    recipientsTruncated: boolean;  // true when list cut the to or cc list (get returns all recipients)
    received: string;     // ISO-8601 with offset
    unread: boolean;
    flag: 'none' | 'open' | 'complete';
    dueDate: string | null;  // ISO date
    preview: string;      // plain text, at most 300 characters
    status: 'ok' | 'needsUserInteraction';
}

export interface MailMessage extends MailSummary {
    body: string;         // full plain text
}

export interface MailScopeInfo {
    account: string;
    scope: string;
}

export interface ScopeStatus {
    account: string;      // the default account
    scope: string;        // exact scope name as passed in
    unread: number;
    flagged: boolean;     // at least one open follow-up flag; false when not looked up
    checked: boolean;     // false when the flag lookup was skipped or failed
}

export interface MailFacet {
    listMessages(query: MailQuery, options?: CallOptions): Promise<MailSummary[]>;
    getMessage(ref: ItemRef, options?: CallOptions): Promise<MailMessage>;
    listScopes(account: string, options?: CallOptions): Promise<MailScopeInfo[]>;
    getScopeStatus(scopes: string[], options?: CallOptions): Promise<ScopeStatus[]>;
}
