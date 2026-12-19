// Implementation: SPEC_PIM_IMAILPROVIDER, SPEC_PIM_MAILWRITE, SPEC_PIM_MAILDISCOVER
// Requirements: REQ_PIM_MAILPROVIDER, REQ_PIM_MAILWRITE, REQ_PIM_MAILDISCOVER

import type { CallOptions, ItemRef } from './api';

/** Reserved scope of the main inbox; every other scope is an Actor name. */
export const INBOX_SCOPE = '@Inbox';
/** Reserved read-only scope of the sent items (SPEC_PIM_MAILDISCOVER). */
export const SENT_SCOPE = '@Sent';

export interface MailAddress {
    name: string;
    address: string;      // '' when unresolved
}

export interface MailQuery {
    account?: string;     // omitted: every account of the provider
    scope?: string;       // INBOX_SCOPE, SENT_SCOPE or an Actor name; omitted: Inbox and Actor folders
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
    received: string;     // ISO-8601 with offset; for a mail in SENT_SCOPE the time it was sent
    unread: boolean;
    flag: 'none' | 'open' | 'complete';
    dueDate: string | null;  // ISO date
    preview: string;      // plain text, at most 300 characters
    status: 'ok' | 'needsUserInteraction';
    conversationId?: string;  // opaque, equal within one conversation; omitted when unknown
    scope?: string;           // INBOX_SCOPE, SENT_SCOPE or the Actor name of the folder of the mail
    meeting?: MailMeeting;    // only on a meeting invitation or cancellation
}

export interface MailMeeting {
    kind: 'request' | 'cancellation';
    start: string | null;     // ISO-8601 with offset; null in lists and when unknown
    end: string | null;
    organizer: MailAddress | null;
    responseStatus: 'none' | 'organized' | 'tentative' | 'accepted' | 'declined' | 'notResponded' | null;
}

export interface MailSearchQuery {
    account?: string;     // omitted: every account of the provider
    scope?: string;       // INBOX_SCOPE, SENT_SCOPE or an Actor name; omitted: Inbox, Actor folders and sent items
    query?: string;       // subject or sender (name or address) contains it
    subject?: string;     // subject contains it
    sender?: string;      // sender name or address contains it
    since?: string;       // ISO-8601; received at or after it
    until?: string;       // ISO-8601; received at or before it; a date without time covers the whole day
    limit: number;        // already bounded by the caller to 1..200
}

export interface ThreadQuery {
    ref?: ItemRef;              // exactly one of ref and conversationId
    conversationId?: string;
    account?: string;           // with conversationId; omitted: the default account
    limit: number;              // already bounded by the caller to 1..200
}

export interface MailThread {
    conversationId: string;     // '' when the mail has none
    items: MailSummary[];       // oldest first by received
    truncated: boolean;         // the conversation held more than limit mails
}

/** Largest attachment saveAttachment accepts (USER REVIEW REQUIRED, SPEC_PIM_MAILATTACHMENT). */
export const ATTACHMENT_MAX_BYTES = 25 * 1024 * 1024;

/** Extensions that run code when opened; never saved (USER REVIEW REQUIRED, SPEC_PIM_MAILATTACHMENT). */
export const RUN_CODE_EXTENSIONS: readonly string[] = [
    '.exe', '.com', '.scr', '.bat', '.cmd', '.ps1', '.psm1', '.vbs', '.vbe', '.js', '.jse', '.wsf', '.wsh',
    '.msi', '.msp', '.lnk', '.jar', '.hta', '.cpl', '.reg', '.dll', '.pif',
];

export interface MailAttachment {
    id: string;           // provider-defined, valid for the mail it came from
    fileName: string;
    size: number;         // bytes
    contentType?: string;
    isInline: boolean;    // signature or embedded picture
}

export interface MailMessage extends MailSummary {
    body: string;         // full plain text
    attachments: MailAttachment[];  // [] when none; list results do not carry it
}

export interface SaveAttachmentParams { attachmentId: string; directory: string; maxBytes: number }
export interface SavedAttachment { path: string; fileName: string; size: number; contentType?: string }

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

export type MailFlagChange =
    | { state: 'open'; dueDate?: string }   // dueDate: ISO date YYYY-MM-DD
    | { state: 'complete' }
    | { state: 'clear' };

export interface EnsureScopeParams { account?: string; dryRun?: boolean }  // account omitted: default account
export interface EnsureScopeResult {
    account: string;
    scope: string;
    exists: boolean;     // the scope existed before the call
    created: boolean;    // the call created it; always false with dryRun
}
export interface ReplyDraftParams { body: string; replyAll?: boolean; cc?: string[] }
export interface ForwardDraftParams { to: string[]; cc?: string[]; body?: string }
/** `unlock`: let the mail application ask the User for the unlock or PIN of a locked certificate-protected mail (default false). */
export interface RevealParams { unlock?: boolean }

export interface MailFacet {
    listMessages(query: MailQuery, options?: CallOptions): Promise<MailSummary[]>;
    getMessage(ref: ItemRef, options?: CallOptions): Promise<MailMessage>;
    listScopes(account: string, options?: CallOptions): Promise<MailScopeInfo[]>;
    getScopeStatus(scopes: string[], options?: CallOptions): Promise<ScopeStatus[]>;
    // optional write operations, each gated by its capability (SPEC_PIM_MAILWRITE)
    setRead?(ref: ItemRef, read: boolean, options?: CallOptions): Promise<MailSummary>;
    setFlag?(ref: ItemRef, flag: MailFlagChange, options?: CallOptions): Promise<MailSummary>;
    assignScope?(ref: ItemRef, scope: string, options?: CallOptions): Promise<MailSummary>;
    ensureScope?(scope: string, params?: EnsureScopeParams, options?: CallOptions): Promise<EnsureScopeResult>;
    createReplyDraft?(ref: ItemRef, params: ReplyDraftParams, options?: CallOptions): Promise<MailSummary>;
    createForwardDraft?(ref: ItemRef, params: ForwardDraftParams, options?: CallOptions): Promise<MailSummary>;
    reveal?(ref: ItemRef, params?: RevealParams, options?: CallOptions): Promise<void>;
    saveAttachment?(ref: ItemRef, params: SaveAttachmentParams, options?: CallOptions): Promise<SavedAttachment>;
        // optional, read-only (SPEC_PIM_MAILDISCOVER)
        searchMessages?(query: MailSearchQuery, options?: CallOptions): Promise<MailSummary[]>;
        getThread?(query: ThreadQuery, options?: CallOptions): Promise<MailThread>;
}
