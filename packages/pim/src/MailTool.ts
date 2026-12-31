// Implementation: DES_PIM_MAILTOOL
// Requirements: REQ_PIM_MAILTOOL

import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { PimError, type ItemRef, type MailSummary, type PimProvider } from './api';
import {
    ATTACHMENT_MAX_BYTES, INBOX_SCOPE, RUN_CODE_EXTENSIONS,
    type MailFlagChange, type MailMessage, type MailSearchQuery, type SavedAttachment, type ThreadQuery,
} from './MailFacet';
import { MissingReplyVersionError, replyProposalVersion, type MailReplyStore } from './MailReplyStore';
import type { PimProviderRegistry } from './PimProviderRegistry';

export const NO_MAIL_PROVIDERS =
    'No mail providers registered. Install and enable a Jarvis PIM provider extension.';

/** Parameters each action accepts besides `action`; everything else is rejected. */
const ACTION_PARAMETERS: Record<string, readonly string[]> = {
    list: ['provider', 'account', 'scope', 'unread', 'openFlag', 'since', 'limit'],
    get: ['ref'],
    accounts: ['provider'],
    scopes: ['provider', 'account'],
    setRead: ['ref', 'refs', 'read'],
    setFlag: ['ref', 'refs', 'flag', 'dueDate'],
    assignScope: ['ref', 'refs', 'scope'],
    ensureScope: ['scope', 'provider', 'account', 'dryRun'],
    createReplyDraft: ['ref', 'body', 'replyAll', 'cc', 'show', 'expectedVersion'],
    createForwardDraft: ['ref', 'to', 'cc', 'body'],
    reveal: ['ref', 'unlock'],
    saveAttachment: ['ref', 'attachmentId', 'directory'],
    search: ['provider', 'account', 'scope', 'query', 'subject', 'sender', 'since', 'until', 'limit'],
    thread: ['ref', 'conversationId', 'provider', 'account', 'limit'],
};
const ALL_PARAMETERS = new Set(['action', ...Object.values(ACTION_PARAMETERS).flat()]);
const MAX_BODY = 20000;
const WRITE_ACTIONS = new Set(['setRead', 'setFlag', 'assignScope', 'ensureScope', 'createReplyDraft', 'createForwardDraft', 'reveal', 'saveAttachment']);
const MAX_REFS = 50;
const MAX_ADDRESSES = 20;
const MAX_ADDRESS = 254;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
function isCalendarDate(value: string): boolean {
    const date = new Date(value);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
const FLAGS = ['open', 'complete', 'clear'] as const;
const DEFAULT_LIMIT = 20;
const DEFAULT_THREAD_LIMIT = 50;
const MAX_LIMIT = 200;
const MAX_TEXT = 200;
const ISO_SINCE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function parseIsoTime(input: Record<string, unknown>, key: string): string | undefined {
    const value = requireString(input, key);
    if (value !== undefined && (!ISO_SINCE.test(value) || Number.isNaN(Date.parse(value)) || !isCalendarDate(value.slice(0, 10)))) {
        throw new Error(`${key} must be an ISO-8601 date or date-time`);
    }
    return value;
}

function parseLimit(input: Record<string, unknown>, fallback: number): number {
    const raw = input.limit;
    if (raw !== undefined && (!Number.isInteger(raw) || (raw as number) < 1 || (raw as number) > MAX_LIMIT)) {
        throw new Error(`limit must be an integer from 1 to ${MAX_LIMIT}`);
    }
    return (raw as number | undefined) ?? fallback;
}

function requireText(input: Record<string, unknown>, key: string): string | undefined {
    const value = requireString(input, key);
    if (value !== undefined && value.length > MAX_TEXT) { throw new Error(`${key} must be at most ${MAX_TEXT} characters`); }
    return value;
}

/** Validates the parameters of `search` before any provider is called; the error names the parameter. */
function parseSearch(input: Record<string, unknown>): Omit<MailSearchQuery, 'account'> {
    const query = requireText(input, 'query');
    const subject = requireText(input, 'subject');
    const sender = requireText(input, 'sender');
    const since = parseIsoTime(input, 'since');
    const until = parseIsoTime(input, 'until');
    const scope = requireString(input, 'scope');
    const limit = parseLimit(input, DEFAULT_LIMIT);
    if (query === undefined && subject === undefined && sender === undefined && since === undefined && until === undefined) {
        throw new Error('search needs at least one of query, subject, sender, since and until');
    }
    if (since !== undefined && until !== undefined) {
        // A date without time covers its whole day.
        const untilEnd = Date.parse(until) + (ISO_DAY.test(until) ? DAY_MS - 1 : 0);
        if (Date.parse(since) > untilEnd) { throw new Error('since must not be later than until'); }
    }
    return {
        limit,
        ...(scope !== undefined && { scope }),
        ...(query !== undefined && { query }),
        ...(subject !== undefined && { subject }),
        ...(sender !== undefined && { sender }),
        ...(since !== undefined && { since }),
        ...(until !== undefined && { until }),
    };
}

/** Runs `thread`; a provider failure is returned as `{ error }`. */
async function runThread(registry: PimProviderRegistry, mailProviders: PimProvider[], input: Record<string, unknown>): Promise<object> {
    const hasRef = input.ref !== undefined;
    const conversationId = requireString(input, 'conversationId');
    if (hasRef === (conversationId !== undefined)) { throw new Error('thread needs exactly one of ref and conversationId'); }
    const providerId = requireString(input, 'provider');
    const account = requireString(input, 'account');
    if (hasRef && (providerId !== undefined || account !== undefined)) {
        throw new Error('provider and account are allowed only with conversationId');
    }
    const limit = parseLimit(input, DEFAULT_THREAD_LIMIT);
    let provider: PimProvider | undefined;
    let query: ThreadQuery;
    let id: string;
    if (hasRef) {
        const ref = parseRef(input.ref, 'thread');
        id = ref.provider;
        provider = registry.get(id);
        query = { ref, limit };
    } else {
        if (providerId === undefined && mailProviders.length > 1) {
            throw new Error('provider required for thread with conversationId when several mail providers are registered');
        }
        provider = providerId === undefined ? mailProviders[0] : mailProviders.find(candidate => candidate.id === providerId);
        id = providerId ?? mailProviders[0].id;
        query = { conversationId, limit, ...(account !== undefined && { account }) };
    }
    if (!provider) { return { error: { code: 'notFound', message: `Unknown provider: ${id}` } }; }
    try {
        if (!provider.mail) { throw new PimError('unsupported', `${provider.displayName} offers no mail`); }
        const thread = await provider.mail.getThread!(query);
        return { conversationId: thread.conversationId, items: thread.items, truncated: thread.truncated };
    } catch (err) {
        const { code, message } = failure(id, undefined, err);
        return { error: { code, message } };
    }
}

export interface MailToolError { provider: string; account?: string; code: string; message: string }

function failure(provider: string, account: string | undefined, err: unknown): MailToolError {
    const pim = err instanceof PimError ? err : new PimError('unavailable', 'request failed');
    return { provider, ...(account !== undefined && { account }), code: pim.code, message: pim.message };
}

function requireString(input: Record<string, unknown>, key: string): string | undefined {
    const value = input[key];
    if (value === undefined) { return undefined; }
    if (typeof value !== 'string' || value === '') { throw new Error(`${key} must be a non-empty string`); }
    return value;
}

function requireBoolean(input: Record<string, unknown>, key: string): boolean | undefined {
    const value = input[key];
    if (value === undefined) { return undefined; }
    if (typeof value !== 'boolean') { throw new Error(`${key} must be a boolean`); }
    return value;
}

/** A plain mail address: at most 254 characters, exactly one `@`, no blank, comma, semicolon or line break. */
function parseAddresses(input: Record<string, unknown>, key: string, required: boolean): string[] | undefined {
    const value = input[key];
    if (value === undefined) {
        if (required) { throw new Error(`${key} required for createForwardDraft`); }
        return undefined;
    }
    if (!Array.isArray(value) || (required && value.length === 0) || value.length > MAX_ADDRESSES) {
        throw new Error(`${key} must be an array of ${required ? 1 : 0} to ${MAX_ADDRESSES} mail addresses`);
    }
    for (const entry of value) {
        if (typeof entry !== 'string' || entry.length === 0 || entry.length > MAX_ADDRESS
            || entry.split('@').length !== 2 || /[\s,;]/.test(entry)) {
            throw new Error(`${key} must hold plain mail addresses (one @, no blank, comma or semicolon, at most ${MAX_ADDRESS} characters)`);
        }
    }
    return value as string[];
}

function parseBody(input: Record<string, unknown>): string {
    const body = input.body;
    if (typeof body !== 'string' || body === '' || body.length > MAX_BODY) {
        throw new Error(`body must be a text of 1 to ${MAX_BODY} characters`);
    }
    return body;
}

function parseRef(value: unknown, action: string): ItemRef {
    const ref = value as Record<string, unknown> | undefined;
    if (!ref || typeof ref !== 'object' || ['provider', 'account', 'id'].some(key => typeof ref[key] !== 'string' || ref[key] === '')) {
        throw new Error(`ref ({ provider, account, id }) required for ${action}`);
    }
    return { provider: ref.provider as string, account: ref.account as string, id: ref.id as string };
}

/** Open follow-up flags first by ascending due date, then the rest by descending received time. */
export function compareMail(a: MailSummary, b: MailSummary): number {
    const aOpen = a.flag === 'open';
    const bOpen = b.flag === 'open';
    if (aOpen !== bOpen) { return aOpen ? -1 : 1; }
    if (aOpen) {
        const due = (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31');
        if (due !== 0) { return due; }
    }
    return Date.parse(b.received) - Date.parse(a.received);
}

interface Target { provider: PimProvider; account: string }

function requireDefined<T>(value: T | undefined, key: string, action: string): T {
    if (value === undefined) { throw new Error(`${key} required for ${action}`); }
    return value;
}

/** Exactly one of `ref` and `refs`; `refs` holds 1 to MAX_REFS distinct refs. */
function parseTargets(input: Record<string, unknown>, action: string): { ref?: ItemRef; refs?: ItemRef[] } {
    const hasRef = input.ref !== undefined;
    if (hasRef === (input.refs !== undefined)) { throw new Error(`exactly one of ref and refs required for ${action}`); }
    if (hasRef) { return { ref: parseRef(input.ref, action) }; }
    const raw = input.refs;
    if (!Array.isArray(raw) || raw.length < 1 || raw.length > MAX_REFS) {
        throw new Error(`refs must be an array of 1 to ${MAX_REFS} refs`);
    }
    const seen = new Set<string>();
    const refs = raw.map((entry, index) => {
        let ref: ItemRef;
        try { ref = parseRef(entry, action); } catch { throw new Error(`refs[${index}] must be { provider, account, id } with non-empty strings`); }
        const key = JSON.stringify([ref.provider, ref.account, ref.id]);
        if (seen.has(key)) { throw new Error(`refs must not name a mail twice (refs[${index}])`); }
        seen.add(key);
        return ref;
    });
    return { refs };
}

/** Validates the parameters of a write action before any provider is called; the error names the parameter. */
function parseWrite(action: string, input: Record<string, unknown>): {
    ref?: ItemRef; refs?: ItemRef[]; read?: boolean; flag?: MailFlagChange; scope?: string;
    body?: string; replyAll?: boolean; to?: string[]; cc?: string[]; provider?: string; account?: string; dryRun?: boolean;
    attachmentId?: string; directory?: string; unlock?: boolean; show?: boolean; expectedVersion?: string;
} {
    switch (action) {
        case 'reveal':
            return { ref: parseRef(input.ref, action), unlock: requireBoolean(input, 'unlock') };
        case 'saveAttachment':
            return {
                ref: parseRef(input.ref, action),
                attachmentId: requireDefined(requireString(input, 'attachmentId'), 'attachmentId', action),
                directory: requireString(input, 'directory'),
            };
        case 'setRead':
            return { read: requireDefined(requireBoolean(input, 'read'), 'read', action), ...parseTargets(input, action) };
        case 'setFlag': {
            const flag = input.flag;
            if (typeof flag !== 'string' || !(FLAGS as readonly string[]).includes(flag)) {
                throw new Error('flag must be "open", "complete" or "clear"');
            }
            const dueDate = input.dueDate;
            if (dueDate !== undefined) {
                if (flag !== 'open') { throw new Error('dueDate is allowed only with flag "open"'); }
                if (typeof dueDate !== 'string' || !ISO_DATE.test(dueDate) || !isCalendarDate(dueDate)) {
                    throw new Error('dueDate must be an ISO date (YYYY-MM-DD)');
                }
            }
            const change: MailFlagChange = flag === 'open'
                ? { state: 'open', ...(dueDate !== undefined && { dueDate: dueDate as string }) }
                : { state: flag as 'complete' | 'clear' };
            return { flag: change, ...parseTargets(input, action) };
        }
        case 'assignScope': {
            const scope = requireDefined(requireString(input, 'scope'), 'scope', action);
            if (scope.startsWith('@')) { throw new Error('scope must be an Actor name, not a reserved scope such as @Inbox or @Sent'); }
            return { scope, ...parseTargets(input, action) };
        }
        case 'ensureScope':
            return {
                scope: requireDefined(requireString(input, 'scope'), 'scope', action),
                provider: requireString(input, 'provider'), account: requireString(input, 'account'),
                dryRun: requireBoolean(input, 'dryRun'),
            };
        case 'createReplyDraft': {
            const body = parseBody(input);
            return {
                ref: parseRef(input.ref, action), body, replyAll: requireBoolean(input, 'replyAll'),
                cc: parseAddresses(input, 'cc', false), show: requireBoolean(input, 'show'),
                expectedVersion: requireString(input, 'expectedVersion'),
            };
        }
        case 'createForwardDraft': {
            const to = parseAddresses(input, 'to', true);
            return {
                ref: parseRef(input.ref, action), to,
                cc: parseAddresses(input, 'cc', false),
                body: input.body === undefined ? undefined : parseBody(input),
            };
        }
        default:
            return { ref: parseRef(input.ref, action) };
    }
}

/** Where `createReplyDraft` keeps a proposal and how its Actor is found (DES_PIM_MAILREPLY). */
export interface MailReplyIntake {
    store: MailReplyStore;
    listActorNames(): readonly string[];
    getDefaultActor(): string;
    /** Opens the stored proposal beside the chat, leaving the focus where it is. */
    show?(proposalId: string): Promise<void>;
    /** Stores what the User typed and the panel has not saved yet, before a proposal is read or replaced. */
    flush?(): Promise<void>;
}

export interface MailToolEnv {
    /** Where a saved attachment may land: inside a workspace folder or the temp directory. */
    workspaceFolders?: readonly string[];
    replies?: MailReplyIntake;
}

const ATTACHMENT_TEMP_DIR = 'jarvis-pim-attachments';
const sameCase = (value: string): string => process.platform === 'win32' ? value.toLowerCase() : value;

function isInside(root: string, target: string): boolean {
    const relative = path.relative(sameCase(root), sameCase(target));
    return relative === '' || (!relative.startsWith('..') && !path.isAbsolute(relative));
}

/** Real path of the deepest existing ancestor plus the not yet existing rest. */
async function realWithRest(target: string): Promise<string> {
    const rest: string[] = [];
    let current = target;
    for (;;) {
        try {
            return path.join(await fs.realpath(current), ...rest.reverse());
        } catch {
            const parent = path.dirname(current);
            if (parent === current) { return target; }
            rest.push(path.basename(current));
            current = parent;
        }
    }
}

async function realRoot(root: string): Promise<string> {
    try { return await fs.realpath(root); } catch { return path.resolve(root); }
}

/** Resolves and creates the target directory; rejects a relative or outside path before any provider call. */
async function resolveAttachmentDirectory(directory: string | undefined, env: MailToolEnv): Promise<string> {
    if (directory === undefined) {
        const base = path.join(await realRoot(os.tmpdir()), ATTACHMENT_TEMP_DIR);
        await fs.mkdir(base, { recursive: true });
        return fs.mkdtemp(path.join(base, 'a-'));
    }
    if (!path.isAbsolute(directory)) { throw new Error('directory must be an absolute path'); }
    const target = await realWithRest(path.resolve(directory));
    const roots = await Promise.all([os.tmpdir(), ...(env.workspaceFolders ?? [])].map(realRoot));
    if (!roots.some(root => isInside(root, target))) {
        throw new Error('directory must be inside a workspace folder or the temp directory');
    }
    await fs.mkdir(target, { recursive: true });
    return target;
}

/** The tool's own check of what a provider reports; it never opens or reads the content. */
async function verifySavedAttachment(saved: SavedAttachment, directory: string): Promise<SavedAttachment> {
    const fail = async (): Promise<never> => {
        const inDirectory = typeof saved?.path === 'string' && path.isAbsolute(saved.path)
            && sameCase(path.dirname(saved.path)) === sameCase(directory);
        if (inDirectory) { await fs.unlink(saved.path).catch(() => undefined); }
        throw new PimError('unavailable', 'the saved attachment failed the check and was removed');
    };
    if (!saved || typeof saved.path !== 'string' || typeof saved.fileName !== 'string' || !path.isAbsolute(saved.path)) {
        return fail();
    }
    const stat = await fs.lstat(saved.path).catch(() => undefined);
    if (!stat || !stat.isFile()
        || sameCase(path.dirname(saved.path)) !== sameCase(directory)
        || path.basename(saved.path) !== saved.fileName
        || RUN_CODE_EXTENSIONS.includes(path.extname(saved.fileName).toLowerCase())
        || stat.size !== saved.size || stat.size > ATTACHMENT_MAX_BYTES) {
        return fail();
    }
    return { path: saved.path, fileName: saved.fileName, size: saved.size, ...(saved.contentType !== undefined && { contentType: saved.contentType }) };
}

/**
 * Applies one single-mail write to each ref in the given order, never in parallel and never repeated.
 * After `unavailable` or `timeout` the rest of that provider is not attempted.
 */
async function runBatch(
    registry: PimProviderRegistry, action: string, refs: ItemRef[],
    params: { read?: boolean; flag?: MailFlagChange; scope?: string },
): Promise<object> {
    const succeeded: { ref: ItemRef; item: MailSummary }[] = [];
    const failed: { ref: ItemRef; error: { code: string; message: string } }[] = [];
    const lost = new Map<string, string>();
    for (const ref of refs) {
        const after = lost.get(ref.provider);
        if (after) {
            failed.push({ ref, error: { code: 'unavailable', message: `not attempted after ${after}` } });
            continue;
        }
        try {
            const provider = registry.get(ref.provider);
            if (!provider) { throw new PimError('notFound', `Unknown provider: ${ref.provider}`); }
            const mail = provider.mail;
            if (!mail) { throw new PimError('unsupported', `${provider.displayName} offers no mail`); }
            const item = action === 'setRead' ? await mail.setRead!(ref, params.read!)
                : action === 'setFlag' ? await mail.setFlag!(ref, params.flag!)
                    : await mail.assignScope!(ref, params.scope!);
            succeeded.push({ ref, item });
        } catch (err) {
            const { code, message } = failure(ref.provider, undefined, err);
            failed.push({ ref, error: { code, message } });
            if (code === 'unavailable' || code === 'timeout') { lost.set(ref.provider, code); }
        }
    }
    return { succeeded, failed };
}

/** Stores a reply proposal for the User; nothing is created in the mail application. */
async function proposeReply(
    provider: PimProvider, ref: ItemRef,
    draft: { body: string; replyAll?: boolean; cc?: string[]; show?: boolean; expectedVersion?: string },
    replies: MailReplyIntake | undefined,
): Promise<object> {
    if (!replies) { throw new PimError('unsupported', 'reply proposals are not available'); }
    if (!provider.capabilities.mail?.includes('createReplyDraft')) {
        throw new PimError('unsupported', `${provider.displayName} does not support mail.createReplyDraft`);
    }
    const original = await provider.mail!.getMessage(ref);
    if (original.status !== 'ok') {
        throw new PimError('needsUserInteraction', 'the mail is protected; the User has to unlock it first');
    }
    const names = replies.listActorNames();
    const actorNamed = (name: string | undefined): string | undefined => {
        const wanted = name?.trim().toLowerCase();
        return wanted && !wanted.startsWith('@') ? names.find(candidate => candidate.toLowerCase() === wanted) : undefined;
    };
    const scope = actorNamed(original.scope) ?? actorNamed(replies.getDefaultActor());
    if (!scope) {
        throw new PimError('unsupported', 'no Actor owns this mail, so the User would not see the reply; run assignScope first, then createReplyDraft with the new ref');
    }
    await replies.flush?.();
    const proposal = await replies.store.upsertForOriginal({
        scope, originalRef: ref, originalSubject: original.subject, originalFrom: original.from,
        replyAll: draft.replyAll === true, cc: draft.cc ?? [], draftText: draft.body,
    }, draft.expectedVersion);
    if (draft.show) {
        // Best effort and not awaited: showing reads the original again and must neither delay nor fail the call.
        void (async () => replies.show?.(proposal.id))().catch(() => undefined);
    }
    return {
        proposal: {
            id: proposal.id, originalRef: proposal.originalRef, subject: proposal.originalSubject, scope,
            replyAll: proposal.replyAll, cc: proposal.cc, storedOnly: true, version: replyProposalVersion(proposal),
        },
    };
}

interface EnsureScopeEntry { provider: string; account: string; scope: string; exists: boolean; created: boolean }

/**
 * Ensures a scope for one explicit account or sequentially across every account of the provider
 * (so no concurrent writes hit one provider worker). Always returns `{ results, errors? }`.
 */
async function runEnsureScope(
    provider: PimProvider, providerId: string, scope: string, account: string | undefined, dryRun: boolean | undefined,
): Promise<{ results: EnsureScopeEntry[]; errors?: MailToolError[] }> {
    const mail = provider.mail!;
    const results: EnsureScopeEntry[] = [];
    const errors: MailToolError[] = [];
    const dryRunOpt = dryRun !== undefined ? { dryRun } : {};
    const runOne = async (acc: string): Promise<void> => {
        try {
            const res = await mail.ensureScope!(scope, { account: acc, ...dryRunOpt });
            results.push({ provider: providerId, account: res.account, scope: res.scope, exists: res.exists, created: res.created });
        } catch (err) {
            errors.push(failure(providerId, acc, err));
        }
    };
    if (account !== undefined) {
        await runOne(account);
    } else {
        let accounts: readonly { id: string }[];
        try {
            accounts = await provider.accounts();
        } catch (err) {
            return { results, errors: [failure(providerId, undefined, err)] };
        }
        for (const acc of accounts) {
            await runOne(acc.id);
        }
    }
    return errors.length > 0 ? { results, errors } : { results };
}

/** Runs a write action; a provider failure is returned as `{ error }`. */
async function runWrite(
    registry: PimProviderRegistry, mailProviders: PimProvider[], action: string, input: Record<string, unknown>, env: MailToolEnv,
): Promise<object> {
    const params = parseWrite(action, input);
    if (params.refs) { return runBatch(registry, action, params.refs, params); }
    let provider: PimProvider | undefined;
    let providerId: string;
    if (params.ref) {
        providerId = params.ref.provider;
        provider = registry.get(providerId);
    } else if (params.provider !== undefined) {
        providerId = params.provider;
        provider = mailProviders.find(candidate => candidate.id === providerId);
    } else if (mailProviders.length > 1) {
        throw new Error('provider required for ensureScope when several mail providers are registered');
    } else {
        provider = mailProviders[0];
        providerId = provider.id;
    }
    if (action === 'ensureScope') {
        if (!provider) {
            return { results: [], errors: [{ provider: providerId, code: 'notFound', message: `Unknown provider: ${providerId}` }] };
        }
        if (!provider.mail) {
            return { results: [], errors: [failure(providerId, params.account, new PimError('unsupported', `${provider.displayName} offers no mail`))] };
        }
        return runEnsureScope(provider, providerId, params.scope!, params.account, params.dryRun);
    }
    if (!provider) { return { error: { code: 'notFound', message: `Unknown provider: ${providerId}` } }; }
    const directory = action === 'saveAttachment' ? await resolveAttachmentDirectory(params.directory, env) : undefined;
    try {
        const mail = provider.mail;
        if (!mail) { throw new PimError('unsupported', `${provider.displayName} offers no mail`); }
        switch (action) {
            case 'setRead': return { item: await mail.setRead!(params.ref!, params.read!) };
            case 'setFlag': return { item: await mail.setFlag!(params.ref!, params.flag!) };
            case 'assignScope': return { item: await mail.assignScope!(params.ref!, params.scope!) };
            case 'createReplyDraft':
                return await proposeReply(provider, params.ref!, {
                    body: params.body!, replyAll: params.replyAll, cc: params.cc, show: params.show,
                    expectedVersion: params.expectedVersion,
                }, env.replies);
            case 'createForwardDraft':
                return { item: await mail.createForwardDraft!(params.ref!, {
                    to: params.to!,
                    ...(params.cc !== undefined && { cc: params.cc }),
                    ...(params.body !== undefined && { body: params.body }),
                }) };
            case 'reveal':
                await mail.reveal!(params.ref!, { unlock: params.unlock === true });
                return { revealed: true };
            default: {
                const saved = await mail.saveAttachment!(params.ref!, {
                    attachmentId: params.attachmentId!, directory: directory!, maxBytes: ATTACHMENT_MAX_BYTES,
                });
                return { attachment: await verifySavedAttachment(saved, directory!) };
            }
        }
    } catch (err) {
        if (err instanceof MissingReplyVersionError) { throw err; }
        const { code, message } = failure(providerId, undefined, err);
        return { error: { code, message } };
    }
}

/** A mail as `get` returns it, with the reply proposal waiting for it in Jarvis (REQ_PIM_MAILTOOL AC-5). */
async function withReplyProposal(message: MailMessage, ref: ItemRef, replies: MailReplyIntake | undefined): Promise<object> {
    await replies?.flush?.();
    const waiting = replies?.store.findForOriginal(ref);
    if (!waiting) { return message; }
    const { id, draftText: body, replyAll, cc } = waiting;
    return { ...message, replyProposal: { id, body, replyAll, cc, version: replyProposalVersion(waiting) } };
}

/** Handler of `jarvis_pim_mail`; returns a plain string for the informational message, else a JSON-able object. */
export async function runMailTool(registry: PimProviderRegistry, rawInput: unknown, env: MailToolEnv = {}): Promise<string | object> {
    const input = (rawInput ?? {}) as Record<string, unknown>;
    const unknownKey = Object.keys(input).find(key => !ALL_PARAMETERS.has(key));
    if (unknownKey) { throw new Error(`Unknown parameter: ${unknownKey}`); }
    const action = input.action;
    if (typeof action !== 'string' || !Object.hasOwn(ACTION_PARAMETERS, action)) {
        throw new Error(`Unknown action: ${String(action)}`);
    }
    const foreignKey = Object.keys(input).find(key => key !== 'action' && !ACTION_PARAMETERS[action].includes(key));
    if (foreignKey) { throw new Error(`Parameter ${foreignKey} does not belong to action ${action}`); }
    const mailProviders = registry.mailProviders();
    if (mailProviders.length === 0) { return NO_MAIL_PROVIDERS; }

    if (WRITE_ACTIONS.has(action)) { return runWrite(registry, mailProviders, action, input, env); }
    if (action === 'thread') { return runThread(registry, mailProviders, input); }
    const search = action === 'search' ? parseSearch(input) : undefined;

    if (action === 'get') {

        const ref = parseRef(input.ref, action);
        const provider = registry.get(ref.provider);
        if (!provider) {
            return { error: { code: 'notFound', message: `Unknown provider: ${ref.provider}` } };
        }
        try {
            if (!provider.mail) { throw new PimError('unsupported', `${provider.displayName} offers no mail`); }
            return await withReplyProposal(await provider.mail.getMessage(ref), ref, env.replies);
        } catch (err) {
            const { code, message } = failure(ref.provider, undefined, err);
            return { error: { code, message } };
        }
    }

    const providerId = requireString(input, 'provider');
    const accountId = requireString(input, 'account');
    const errors: MailToolError[] = [];
    const named = providerId ? mailProviders.filter(provider => provider.id === providerId) : mailProviders;
    // Search goes only to providers that list the capability.
    const providers = search ? named.filter(provider => provider.capabilities.mail?.includes('search')) : named;
    if (providerId && named.length === 0) {
        errors.push({ provider: providerId, code: 'notFound', message: `No mail provider: ${providerId}` });
    } else if (providerId && providers.length === 0) {
        errors.push({ provider: providerId, code: 'unsupported', message: `${named[0].displayName} does not support mail.search` });
    }

    // With an explicit provider and account the provider answers an unknown account itself.
    const targets: Target[] = [];
    const accounts: { provider: string; account: string; displayName: string }[] = [];
    await Promise.all(providers.map(async provider => {
        if (providerId && accountId && action !== 'accounts') {
            targets.push({ provider, account: accountId });
            return;
        }
        try {
            for (const account of await provider.accounts()) {
                accounts.push({ provider: provider.id, account: account.id, displayName: account.displayName });
                if (!accountId || account.id === accountId) { targets.push({ provider, account: account.id }); }
            }
        } catch (err) {
            errors.push(failure(provider.id, undefined, err));
        }
    }));
    const order = (a: { provider: string; account: string }, b: { provider: string; account: string }): number =>
        a.provider.localeCompare(b.provider) || a.account.localeCompare(b.account);
    targets.sort((a, b) => order({ provider: a.provider.id, account: a.account }, { provider: b.provider.id, account: b.account }));
    accounts.sort(order);
    if (accountId && !providerId && targets.length === 0 && errors.length === 0) {
        errors.push({ provider: '*', account: accountId, code: 'notFound', message: `No account: ${accountId}` });
    }

    if (action === 'accounts') {
        return { accounts: accounts.filter(entry => !accountId || entry.account === accountId), errors };
    }

    if (action === 'scopes') {
        const scopes: { provider: string; account: string; scope: string }[] = [];
        await Promise.all(targets.map(async ({ provider, account }) => {
            try {
                const infos = await provider.mail!.listScopes(account);
                // The main inbox is always a scope, whatever the provider lists.
                if (!infos.some(info => info.scope === INBOX_SCOPE)) { infos.unshift({ account, scope: INBOX_SCOPE }); }
                for (const info of infos) {
                    scopes.push({ provider: provider.id, account: info.account, scope: info.scope });
                }
            } catch (err) {
                errors.push(failure(provider.id, account, err));
            }
        }));
        scopes.sort((a, b) => order(a, b) || a.scope.localeCompare(b.scope));
        return { scopes, errors };
    }

    if (search) {
        const found: MailSummary[] = [];
        await Promise.all(targets.map(async ({ provider, account }) => {
            try {
                found.push(...await provider.mail!.searchMessages!({ ...search, account }));
            } catch (err) {
                errors.push(failure(provider.id, account, err));
            }
        }));
        found.sort((a, b) => Date.parse(b.received) - Date.parse(a.received));
        return { items: found.slice(0, search.limit), errors };
    }

    const scope = requireString(input, 'scope');
    const unread = requireBoolean(input, 'unread');
    const openFlag = requireBoolean(input, 'openFlag');
    const since = requireString(input, 'since');
    if (since !== undefined && (!ISO_SINCE.test(since) || Number.isNaN(Date.parse(since)))) {
        throw new Error('since must be an ISO-8601 date or date-time');
    }
    const limit = parseLimit(input, DEFAULT_LIMIT);

    const items: MailSummary[] = [];
    await Promise.all(targets.map(async ({ provider, account }) => {
        try {
            items.push(...await provider.mail!.listMessages({
                account, limit,
                ...(scope !== undefined && { scope }),
                ...(unread !== undefined && { unread }),
                ...(openFlag !== undefined && { openFlag }),
                ...(since !== undefined && { since }),
            }));
        } catch (err) {
            errors.push(failure(provider.id, account, err));
        }
    }));
    items.sort(compareMail);
    return { items: items.slice(0, limit), errors };
}
