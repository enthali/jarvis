// Verifies: US_PIM_MAILDISCOVER, REQ_PIM_MAILDISCOVER, REQ_OLK_MAILDISCOVER, DES_PIM_MAILDISCOVER, DES_OLK_MAILDISCOVER, REQ_PIM_MAILTOOL AC-1 AC-16 AC-17, REQ_PIM_MAILWRITE AC-9, REQ_OLK_MAILWRITE AC-5 AC-11, REQ_PIM_MAILSKILL AC-11
// Written from the specification; complements the Developer's unit tests in pim-mail-discovery.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { PimProvider } from '../../packages/pim/src/api';
import { PimError } from '../../packages/pim/src/api';
import type { MailFacet, MailSearchQuery, MailSummary, ThreadQuery } from '../../packages/pim/src/MailFacet';
import { PimProviderRegistry } from '../../packages/pim/src/PimProviderRegistry';
import { runMailTool } from '../../packages/pim/src/MailTool';
import { OutlookMailFacet } from '../../packages/pim-outlook-com/src/OutlookMailFacet';
import { runIntoLimit } from './fakeComWorker';

const { execFile } = vi.hoisted(() => ({ execFile: vi.fn() }));
vi.mock('child_process', async importOriginal => ({
    ...(await importOriginal<typeof import('child_process')>()),
    execFile,
    spawn: (await import('./fakeComWorker')).fakeSpawn(execFile),
}));

const root = path.resolve(__dirname, '../..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
const win = process.platform === 'win32';
let work: string;
beforeEach(() => { work = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-disc-req-')); });
afterEach(() => { vi.restoreAllMocks(); execFile.mockReset(); fs.rmSync(work, { recursive: true, force: true }); });

// ---------------------------------------------------------------------------------------------------------------------
// Tool level: jarvis_pim_mail search / thread over mock providers
// ---------------------------------------------------------------------------------------------------------------------

const mail = (id: string, received: string, account = 'a', extra: Partial<MailSummary> = {}): MailSummary => ({
    ref: { provider: 'p', account, id }, accountName: account, subject: id, from: { name: 'n', address: 'n@x.test' },
    to: [], cc: [], recipientsTruncated: false, received, unread: false, flag: 'none', dueDate: null, preview: '', status: 'ok', ...extra,
});

interface Spec { id: string; caps: string[]; ops?: Partial<MailFacet>; accounts?: string[] }

function registryOf(...specs: Spec[]): PimProviderRegistry {
    const registry = new PimProviderRegistry();
    for (const s of specs) {
        registry.add({
            id: s.id, displayName: s.id.toUpperCase(), capabilities: { mail: s.caps },
            accounts: async () => (s.accounts ?? ['a']).map(id => ({ id, displayName: id })),
            mail: { listMessages: async () => [], getMessage: vi.fn(), listScopes: async () => [], getScopeStatus: async () => [], ...s.ops } as MailFacet,
        } as unknown as PimProvider);
    }
    return registry;
}

const ref = { provider: 'p', account: 'a', id: 'm:1' };
const emptyThread = { conversationId: 'c', items: [] as MailSummary[], truncated: false };

describe('REQ_PIM_MAILTOOL AC-1: parameters belong to their action', () => {
    const search = vi.fn(async () => []);
    const thread = vi.fn(async () => emptyThread);
    const list = vi.fn(async () => []);
    const registry = () => registryOf({ id: 'p', caps: ['list', 'search', 'thread'], ops: { searchMessages: search, getThread: thread, listMessages: list } });

    it.each([
        ['search', { ref }], ['search', { unread: true }], ['search', { openFlag: true }], ['search', { conversationId: 'c' }],
        ['search', { read: true }], ['search', { body: 'x' }], ['search', { attachmentId: '1' }],
        ['thread', { since: '2026-01-01' }], ['thread', { until: '2026-01-01' }], ['thread', { query: 'x' }],
        ['thread', { subject: 'x' }], ['thread', { sender: 'x' }], ['thread', { scope: '@Sent' }], ['thread', { unread: true }],
        ['list', { until: '2026-01-01' }], ['list', { query: 'x' }], ['list', { subject: 'x' }], ['list', { sender: 'x' }],
        ['list', { conversationId: 'c' }],
    ])('%s rejects %j before any provider call', async (action, extra) => {
        const base = action === 'thread' ? { ref } : action === 'search' ? { query: 'q' } : {};
        const name = Object.keys(extra)[0];
        await expect(runMailTool(registry(), { action, ...base, ...extra })).rejects.toThrow(new RegExp(name));
        expect(search).not.toHaveBeenCalled();
        expect(thread).not.toHaveBeenCalled();
        expect(list).not.toHaveBeenCalled();
    });

    it('the manifest schema declares both actions and their parameters, strictly', () => {
        const manifest = JSON.parse(read('packages/pim/package.json'));
        const tool = manifest.contributes.languageModelTools.find((t: { name: string }) => t.name === 'jarvis_pim_mail');
        const props = tool.inputSchema.properties;
        expect(tool.inputSchema.additionalProperties).toBe(false);
        expect(props.action.enum).toEqual(expect.arrayContaining(['search', 'thread']));
        for (const key of ['query', 'subject', 'sender']) {
            expect(props[key], key).toMatchObject({ type: 'string', minLength: 1, maxLength: 200 });
        }
        expect(props.until.type).toBe('string');
        expect(props.conversationId.type).toBe('string');
        expect(props.limit).toMatchObject({ type: 'integer', minimum: 1, maximum: 200 });
        expect(props.scope.description).toContain('@Sent');
        expect(tool.modelDescription.startsWith('jarvis_pim:')).toBe(true);
        expect(tool.modelDescription).toMatch(/never sends or deletes/i);
        expect(tool.modelDescription).toContain('jarvis-pim-mail');
        expect(Object.keys(props)).not.toEqual(expect.arrayContaining(['send', 'delete']));
    });
});

describe('REQ_PIM_MAILTOOL AC-16: search validation happens before any provider is called', () => {
    const call = vi.fn(async () => []);
    const registry = () => registryOf({ id: 'p', caps: ['list', 'search'], ops: { searchMessages: call } });
    const long = (n: number) => 'x'.repeat(n);

    afterEach(() => call.mockClear());

    it.each([
        [{}, /query|subject|sender|since|until/],
        [{ query: '' }, /query/], [{ subject: '' }, /subject/], [{ sender: '' }, /sender/],
        [{ query: 5 }, /query/], [{ subject: ['a'] }, /subject/], [{ sender: { a: 1 } }, /sender/],
        [{ query: long(201) }, /query/], [{ subject: long(201) }, /subject/], [{ sender: long(201) }, /sender/],
        [{ query: 'x', since: 'yesterday' }, /since/], [{ query: 'x', until: '2026-13-01' }, /until/],
        [{ query: 'x', since: '2026-01-01T10:00' }, /since/], [{ query: 'x', until: 20260101 }, /until/],
        [{ query: 'x', limit: 0 }, /limit/], [{ query: 'x', limit: 201 }, /limit/], [{ query: 'x', limit: 1.5 }, /limit/],
        [{ query: 'x', limit: '5' }, /limit/], [{ query: 'x', limit: -1 }, /limit/],
        [{ query: 'x', scope: '' }, /scope/], [{ query: 'x', provider: '' }, /provider/], [{ query: 'x', account: 3 }, /account/],
        [{ since: '2026-02-01', until: '2026-01-01' }, /since/],
        [{ since: '2026-01-01T10:00:00Z', until: '2026-01-01T09:00:00Z' }, /since/],
        [{ since: '2026-02-01T00:00:00Z', until: '2026-01-31' }, /since/],
    ])('rejects %j', async (extra, pattern) => {
        await expect(runMailTool(registry(), { action: 'search', ...extra })).rejects.toThrow(pattern);
        expect(call).not.toHaveBeenCalled();
    });

    it('accepts the boundaries: one criterion alone, 200 characters, limit 1 and 200, an empty window', async () => {
        const ok: Record<string, unknown>[] = [
            { query: long(200) }, { subject: long(200) }, { sender: long(200) }, { since: '2026-01-01' }, { until: '2026-01-01' },
            { query: 'x', limit: 1 }, { query: 'x', limit: 200 },
            { since: '2026-01-01T10:00:00Z', until: '2026-01-01T10:00:00Z' }, { since: '2026-01-31', until: '2026-01-31' },
            { since: '2026-01-31T23:00:00Z', until: '2026-01-31' }, { since: '2026-01-01T10:00:00+02:00', until: '2026-01-01T08:00:00Z' },
        ];
        for (const extra of ok) {
            await expect(runMailTool(registry(), { action: 'search', ...extra }), JSON.stringify(extra)).resolves.toMatchObject({ items: [], errors: [] });
        }
        expect(call).toHaveBeenCalledTimes(ok.length);
    });

    // Date.parse accepts a day that the month does not have (2026-02-30 becomes 2026-03-02), so the check named in the spec never fires.
    it('rejects a calendar-impossible since, naming the parameter', async () => {
        await expect(runMailTool(registry(), { action: 'search', since: '2026-02-30' })).rejects.toThrow(/since/);
        expect(call).not.toHaveBeenCalled();
    });

    it('rejects a calendar-impossible until, naming the parameter', async () => {
        await expect(runMailTool(registry(), { action: 'search', until: '2026-04-31T10:00:00Z' })).rejects.toThrow(/until/);
        expect(call).not.toHaveBeenCalled();
    });

    it('hands every text to the provider exactly as given, whatever characters it holds', async () => {
        const texts = ["a'b", '100%', 'x_y', 'a*b', '[abc]', '"q"', 'back\\slash', "x' OR '1'='1", '$(calc)', 'ünï Ç', '  padded  '];
        for (const text of texts) {
            await runMailTool(registry(), { action: 'search', subject: text, sender: text, query: text });
            const q = (call.mock.calls.at(-1) as unknown as [MailSearchQuery])[0];
            expect([q.subject, q.sender, q.query], text).toEqual([text, text, text]);
        }
    });

    it('defaults the limit to 20, passes the scope, account and window through and never asks for background', async () => {
        await runMailTool(registry(), { action: 'search', query: 'x', scope: '@Sent', since: '2026-01-01', until: '2026-01-31' });
        const [q, options] = call.mock.calls[0] as unknown as [MailSearchQuery, { background?: boolean } | undefined];
        expect(q).toMatchObject({ limit: 20, scope: '@Sent', since: '2026-01-01', until: '2026-01-31', account: 'a' });
        expect(options?.background).not.toBe(true);
    });
});

describe('REQ_PIM_MAILTOOL AC-16: search over several providers and accounts', () => {
    it('merges newest first by instant, not by text, and cuts to limit', async () => {
        const one = vi.fn(async () => [mail('z-late-text', '2026-01-01T11:00:00Z'), mail('plus2', '2026-01-01T12:00:00+02:00')]);
        const two = vi.fn(async () => [mail('newest', '2026-01-02T00:00:00Z'), mail('minus5', '2026-01-01T06:30:00-05:00')]);
        const registry = registryOf({ id: 'p1', caps: ['search'], ops: { searchMessages: one } }, { id: 'p2', caps: ['search'], ops: { searchMessages: two } });
        const all = await runMailTool(registry, { action: 'search', query: 'x', limit: 10 }) as { items: MailSummary[] };
        expect(all.items.map(i => i.subject)).toEqual(['newest', 'minus5', 'z-late-text', 'plus2']);
        const cut = await runMailTool(registry, { action: 'search', query: 'x', limit: 3 }) as { items: MailSummary[] };
        expect(cut.items.map(i => i.subject)).toEqual(['newest', 'minus5', 'z-late-text']);
    });

    it('queries every account, keeps the results of the others when one target fails and reports the failure', async () => {
        const search = vi.fn(async (q: MailSearchQuery) => {
            if (q.account === 'bad') { throw new PimError('timeout', 'too slow'); }
            return [mail(`from-${q.account}`, '2026-01-01T10:00:00Z', q.account)];
        });
        const registry = registryOf({ id: 'p', caps: ['search'], accounts: ['a1', 'bad', 'a2'], ops: { searchMessages: search } });
        const result = await runMailTool(registry, { action: 'search', query: 'x' }) as { items: MailSummary[]; errors: Record<string, unknown>[] };
        expect(result.items.map(i => i.subject).sort()).toEqual(['from-a1', 'from-a2']);
        expect(result.errors).toEqual([expect.objectContaining({ provider: 'p', account: 'bad', code: 'timeout' })]);
        const one = await runMailTool(registry, { action: 'search', query: 'x', account: 'a2' }) as { items: MailSummary[] };
        expect(one.items.map(i => i.subject)).toEqual(['from-a2']);
    });

    it('never calls a provider whose capabilities lack search, even when it has the member, and reports nothing for it', async () => {
        const hidden = vi.fn(async () => [mail('hidden', '2026-01-01T10:00:00Z')]);
        const shown = vi.fn(async () => [mail('shown', '2026-01-01T09:00:00Z')]);
        const registry = registryOf({ id: 'old', caps: ['list'], ops: { searchMessages: hidden } }, { id: 'new', caps: ['search'], ops: { searchMessages: shown } });
        const result = await runMailTool(registry, { action: 'search', query: 'x' }) as { items: MailSummary[]; errors: unknown[] };
        expect(hidden).not.toHaveBeenCalled();
        expect(result.items.map(i => i.subject)).toEqual(['shown']);
        expect(result.errors).toEqual([]);
    });

    it('answers explicit empty lists, and names an unknown provider or account', async () => {
        const registry = registryOf({ id: 'p', caps: ['search'], ops: { searchMessages: async () => [] } });
        await expect(runMailTool(registry, { action: 'search', query: 'x' })).resolves.toEqual({ items: [], errors: [] });
        const unknown = await runMailTool(registry, { action: 'search', query: 'x', provider: 'nope' }) as { items: unknown[]; errors: Record<string, unknown>[] };
        expect(unknown.items).toEqual([]);
        expect(unknown.errors[0]).toMatchObject({ provider: 'nope', code: 'notFound' });
        const account = await runMailTool(registry, { action: 'search', query: 'x', account: 'zz' }) as { errors: Record<string, unknown>[] };
        expect(account.errors[0]).toMatchObject({ code: 'notFound' });
    });

    it('turns a raw provider failure into a message without the raw reason', async () => {
        const registry = registryOf({ id: 'p', caps: ['search'], ops: { searchMessages: async () => { throw new Error('C:\\secret\\path stderr dump'); } } });
        const result = await runMailTool(registry, { action: 'search', query: 'x' }) as { errors: { code: string; message: string }[] };
        expect(result.errors[0].code).toBe('unavailable');
        expect(JSON.stringify(result)).not.toMatch(/secret|stderr/);
    });

    it('calls no operation other than accounts and searchMessages (read-only)', async () => {
        const ops = ['listMessages', 'getMessage', 'setRead', 'setFlag', 'assignScope', 'ensureScope', 'createReplyDraft', 'reveal', 'saveAttachment', 'getThread']
            .map(name => [name, vi.fn(async () => { throw new Error(`${name} called`); })] as const);
        const registry = registryOf({
            id: 'p', caps: ['search', 'list', 'get', 'setRead', 'setFlag', 'assignScope', 'ensureScope', 'createReplyDraft', 'createForwardDraft', 'reveal', 'saveAttachment', 'thread'],
            ops: { searchMessages: async () => [], ...Object.fromEntries(ops) },
        });
        await runMailTool(registry, { action: 'search', query: 'x' });
        for (const [name, spy] of ops) { expect(spy, name).not.toHaveBeenCalled(); }
    });
});

describe('REQ_PIM_MAILTOOL AC-17: thread routing and validation', () => {
    const lone = (getThread = vi.fn<(q: ThreadQuery) => Promise<typeof emptyThread>>(async () => emptyThread), id = 'p', caps = ['list', 'thread']) =>
        registryOf({ id, caps, ops: { getThread } });

    it.each([
        [{ ref, limit: 0 }, /limit/], [{ ref, limit: 201 }, /limit/], [{ ref, limit: 2.5 }, /limit/], [{ ref, limit: '5' }, /limit/],
        [{ conversationId: '' }, /conversationId/], [{ conversationId: 7 }, /conversationId/],
        [{ ref: 'p/a/m:1' }, /ref/], [{ ref: { provider: 'p' } }, /ref/], [{ ref: { provider: 'p', account: 'a', id: 5 } }, /ref/],
        [{ ref, account: 'a' }, /account|provider/], [{ ref, provider: 'p' }, /provider|account/],
        [{ conversationId: 'c', ref }, /ref|conversationId/], [{}, /ref|conversationId/],
        [{ conversationId: 'c', provider: '' }, /provider/], [{ conversationId: 'c', account: '' }, /account/],
    ])('rejects %j before any provider call', async (extra, pattern) => {
        const getThread = vi.fn(async () => emptyThread);
        await expect(runMailTool(lone(getThread), { action: 'thread', ...extra })).rejects.toThrow(pattern);
        expect(getThread).not.toHaveBeenCalled();
    });

    it('defaults the limit to 50, accepts 1 and 200, and passes the account with a conversationId', async () => {
        const getThread = vi.fn<(q: ThreadQuery) => Promise<typeof emptyThread>>(async () => emptyThread);
        const registry = lone(getThread);
        await runMailTool(registry, { action: 'thread', ref });
        await runMailTool(registry, { action: 'thread', ref, limit: 1 });
        await runMailTool(registry, { action: 'thread', conversationId: 'c-1', account: 'acc', limit: 200 });
        const queries = getThread.mock.calls.map(c => (c as unknown as [ThreadQuery])[0]);
        expect(queries[0]).toMatchObject({ ref, limit: 50 });
        expect(queries[1]).toMatchObject({ ref, limit: 1 });
        expect(queries[2]).toEqual({ conversationId: 'c-1', account: 'acc', limit: 200 });
        expect(queries[2]).not.toHaveProperty('ref');
    });

    it('routes a conversationId to the named provider only, and to the only provider when none is named', async () => {
        const first = vi.fn(async () => ({ ...emptyThread, conversationId: 'from-1' }));
        const second = vi.fn(async () => ({ ...emptyThread, conversationId: 'from-2' }));
        const both = registryOf({ id: 'p1', caps: ['thread'], ops: { getThread: first } }, { id: 'p2', caps: ['thread'], ops: { getThread: second } });
        await expect(runMailTool(both, { action: 'thread', conversationId: 'c' })).rejects.toThrow(/provider/);
        expect(first).not.toHaveBeenCalled();
        expect(second).not.toHaveBeenCalled();
        await expect(runMailTool(both, { action: 'thread', conversationId: 'c', provider: 'p2' })).resolves.toMatchObject({ conversationId: 'from-2' });
        expect(first).not.toHaveBeenCalled();
        await expect(runMailTool(lone(first), { action: 'thread', conversationId: 'c' })).resolves.toMatchObject({ conversationId: 'from-1' });
    });

    it('routes a ref by its own provider, whatever other providers are registered', async () => {
        const mine = vi.fn(async () => ({ ...emptyThread, conversationId: 'mine' }));
        const other = vi.fn(async () => emptyThread);
        const registry = registryOf({ id: 'other', caps: ['thread'], ops: { getThread: other } }, { id: 'p', caps: ['thread'], ops: { getThread: mine } });
        await expect(runMailTool(registry, { action: 'thread', ref })).resolves.toMatchObject({ conversationId: 'mine' });
        expect(other).not.toHaveBeenCalled();
    });

    it('returns exactly conversationId, items and truncated, and reports an unknown provider as notFound', async () => {
        const items = [mail('1', '2026-01-01T10:00:00Z', 'a', { conversationId: 'c', scope: '@Inbox' })];
        const result = await runMailTool(lone(async () => ({ conversationId: 'c', items, truncated: true })), { action: 'thread', ref });
        expect(Object.keys(result).sort()).toEqual(['conversationId', 'items', 'truncated']);
        expect(result).toMatchObject({ conversationId: 'c', truncated: true, items });
        await expect(runMailTool(lone(), { action: 'thread', ref: { ...ref, provider: 'ghost' } })).resolves.toMatchObject({ error: { code: 'notFound' } });
        await expect(runMailTool(lone(), { action: 'thread', conversationId: 'c', provider: 'ghost' })).resolves.toMatchObject({ error: { code: 'notFound' } });
    });

    it('turns a provider failure into an error object (notFound, staleRef, needsUserInteraction, timeout, raw failures)', async () => {
        for (const code of ['notFound', 'staleRef', 'needsUserInteraction', 'timeout', 'unavailable'] as const) {
            const registry = lone(async () => { throw new PimError(code, `m-${code}`); });
            await expect(runMailTool(registry, { action: 'thread', ref })).resolves.toEqual({ error: { code, message: `m-${code}` } });
        }
        const raw = await runMailTool(lone(async () => { throw new Error('C:\\secret raw output'); }), { action: 'thread', ref });
        expect(raw).toMatchObject({ error: { code: 'unavailable' } });
        expect(JSON.stringify(raw)).not.toContain('secret');
    });

    it('answers unsupported without calling a provider that lacks the thread capability', async () => {
        const getThread = vi.fn(async () => emptyThread);
        const registry = lone(getThread, 'p', ['list']);
        await expect(runMailTool(registry, { action: 'thread', ref })).resolves.toMatchObject({ error: { code: 'unsupported' } });
        await expect(runMailTool(registry, { action: 'thread', conversationId: 'c' })).resolves.toMatchObject({ error: { code: 'unsupported' } });
        expect(getThread).not.toHaveBeenCalled();
    });

    it('answers unsupported for a listed capability without its member, and never asks for background', async () => {
        const registry = registryOf({ id: 'p', caps: ['list', 'thread', 'search'], ops: {} });
        await expect(runMailTool(registry, { action: 'thread', ref })).resolves.toMatchObject({ error: { code: 'unsupported' } });
        const getThread = vi.fn<(q: ThreadQuery, o?: { background?: boolean }) => Promise<typeof emptyThread>>(async () => emptyThread);
        await runMailTool(lone(getThread), { action: 'thread', ref });
        expect((getThread.mock.calls[0] as unknown as [unknown, { background?: boolean } | undefined])[1]?.background).not.toBe(true);
    });

    it('calls no operation other than getThread', async () => {
        const ops = ['listMessages', 'getMessage', 'searchMessages', 'setRead', 'setFlag', 'assignScope', 'reveal']
            .map(name => [name, vi.fn(async () => { throw new Error(`${name} called`); })] as const);
        const registry = registryOf({ id: 'p', caps: ['thread', 'list', 'get', 'search', 'setRead', 'setFlag', 'assignScope', 'reveal'], ops: { getThread: async () => emptyThread, ...Object.fromEntries(ops) } });
        await runMailTool(registry, { action: 'thread', ref });
        for (const [name, spy] of ops) { expect(spy, name).not.toHaveBeenCalled(); }
    });
});

describe('REQ_PIM_MAILDISCOVER AC-2 / AC-7 at the tool: @Sent is a scope, never a write target', () => {
    it('passes @Sent through list unchanged and lists it among the scopes next to @Inbox', async () => {
        const listMessages = vi.fn(async () => []);
        const registry = registryOf({
            id: 'p', caps: ['list', 'scopes'],
            ops: { listMessages, listScopes: async account => [{ account, scope: '@Sent' }, { account, scope: 'ActorA' }] },
        });
        await runMailTool(registry, { action: 'list', scope: '@Sent' });
        expect((listMessages.mock.calls[0] as unknown as [{ scope: string }])[0].scope).toBe('@Sent');
        const scopes = await runMailTool(registry, { action: 'scopes' }) as { scopes: { scope: string }[] };
        expect(scopes.scopes.map(s => s.scope).sort()).toEqual(['@Inbox', '@Sent', 'ActorA']);
    });

    it('refuses assignScope to any @ scope before a provider call, naming the parameter', async () => {
        const assignScope = vi.fn(async () => mail('1', '2026-01-01T10:00:00Z'));
        const registry = registryOf({ id: 'p', caps: ['assignScope'], ops: { assignScope } });
        for (const scope of ['@Sent', '@Inbox', '@sent', '@']) {
            await expect(runMailTool(registry, { action: 'assignScope', ref, scope }), scope).rejects.toThrow(/scope/);
        }
        expect(assignScope).not.toHaveBeenCalled();
    });
});

// ---------------------------------------------------------------------------------------------------------------------
// Outlook provider: the facet through a mocked process runner
// ---------------------------------------------------------------------------------------------------------------------

interface Ran { script: string; timeout: number; env: Record<string, string>; input: Record<string, unknown> }
type Answer = string | { killed?: boolean; stderr?: string };

function answer(out: Answer = '[]') {
    execFile.mockImplementation((file: string, _a: string[], _o: unknown, cb: (...x: unknown[]) => void) => {
        if (file === 'tasklist') { cb(null, 'OUTLOOK.EXE', ''); return; }
        if (typeof out === 'string') { cb(null, out, ''); return; }
        cb(Object.assign(new Error('Command failed: SECRET-SCRIPT-TEXT'), { killed: out.killed === true, code: 1 }), '', out.stderr ?? '');
    });
}

function ran(): Ran[] {
    return (execFile.mock.calls.filter(c => c[0] === 'powershell') as [string, string[], { timeout: number; env: Record<string, string> }][])
        .map(([, args, opts]) => ({ script: args[2], timeout: opts.timeout, env: opts.env, input: JSON.parse(opts.env.JARVIS_PIM_INPUT) }));
}

const facet = () => new OutlookMailFacet({ warn: () => {} });
const settle = async (p: Promise<unknown>) => { try { await p; } catch { /* the script text is what is inspected */ } };
const ctRef = { provider: 'outlook', account: 'STORE-1', id: 'm:<id@x>' };

async function scripts() {
    answer('[]');
    await facet().searchMessages({ limit: 5, subject: 's' });
    answer(JSON.stringify({ conversationId: 'c', items: [], truncated: false }));
    await facet().getThread({ ref: ctRef, limit: 5 });
    const [search, thread] = ran();
    return { search: search.script, thread: thread.script };
}

describe('REQ_OLK_MAILDISCOVER AC-6 / AC-7: the discovery scripts only read, and inputs are data', () => {
    it.skipIf(!win)('passes every text, date and id in the environment, never in the script, with a 60 s limit', async () => {
        const hostile = ["a'b", '100%', 'x" ; Remove-Item -Recurse *', '$(calc.exe)', '[abc]*_', '`n', "x' OR '1'='1"];
        answer('[]');
        await facet().searchMessages({ limit: 7, query: hostile[0], subject: hostile[1], sender: hostile[2], scope: hostile[3], since: '2026-01-01', until: hostile[6], account: hostile[4] });
        answer(JSON.stringify({ conversationId: '', items: [], truncated: false }));
        await facet().getThread({ conversationId: hostile[5], account: hostile[4], limit: 9 });
        const runs = ran();
        expect(runs).toHaveLength(2);
        for (const r of runs) {
            for (const text of hostile) { expect(r.script, text).not.toContain(text); }
        }
        expect(runs[0].input).toMatchObject({ query: hostile[0], subject: hostile[1], sender: hostile[2], scope: hostile[3], limit: 7, account: hostile[4], until: hostile[6] });
        expect(runs[1].input).toMatchObject({ conversationId: hostile[5], limit: 9, account: hostile[4] });
    });

    it.skipIf(!win)('contains no call that sends, moves, deletes, displays or copies a mail', async () => {
        const { search, thread } = await scripts();
        for (const [name, script] of [['search', search], ['thread', thread]] as const) {
            expect(script, name).not.toMatch(/\.(Send|Delete|Move|Display|Copy|Forward|Reply|ReplyAll|Close|Print|Reveal)\s*\(/i);
            expect(script, name).not.toMatch(/Remove-Item|Move-Item|Copy-Item|Start-Process|Invoke-Expression|\biex\b/i);
            expect(script, name).not.toMatch(/Folders\.Add|\.CopyTo|\.SaveAs|\.GetInspector/i);
        }
        expect(search).not.toMatch(/\.Save\s*\(|\.UnRead\s*=/);
    });

    it.skipIf(!win)('locates Sent Items by the default folder constant, never by a localized name', async () => {
        const { search, thread } = await scripts();
        for (const script of [search, thread]) {
            expect(script).toMatch(/GetDefaultFolder\(5\)/);
            expect(script.replace(/^\s*#.*$/gm, '').replace(/\s#\s.*$/gm, '')).not.toMatch(/Sent Items|Gesendete|envoy|enviados|Posta inviata/i);
        }
    });

    it('answers unavailable on a platform other than Windows without starting a process', async () => {
        const real = process.platform;
        Object.defineProperty(process, 'platform', { value: 'linux' });
        try {
            answer('[]');
            await expect(facet().searchMessages({ limit: 5, query: 'x' })).rejects.toMatchObject({ code: 'unavailable' });
            await expect(facet().getThread({ ref: ctRef, limit: 5 })).rejects.toMatchObject({ code: 'unavailable' });
            expect(ran()).toHaveLength(0);
        } finally { Object.defineProperty(process, 'platform', { value: real }); }
    });

    it.skipIf(!win)('runs in the background without starting Outlook: the call is unavailable when none runs', async () => {
        answer('[]');
        await facet().searchMessages({ limit: 5, query: 'x' }, { background: true });
        await facet().getThread({ ref: ctRef, limit: 5 }, { background: true });
        for (const r of ran()) {
            expect(r.input.background).toBe(true);
        }
        answer({ stderr: "PIM:unavailable" });
        await expect(facet().searchMessages({ limit: 5, query: 'x' }, { background: true })).rejects.toMatchObject({ code: 'unavailable' });
    });

    it.skipIf(!win)('maps script markers and a time-out to PimError without leaking the script', async () => {
        const check = async (out: Answer, code: string) => {
            answer(out);
            for (const op of [() => facet().searchMessages({ limit: 5, query: 'x' }), () => facet().getThread({ ref: ctRef, limit: 5 })]) {
                const err = await op().then(() => null, (e: unknown) => e as PimError);
                expect(err, code).toMatchObject({ code });
                expect(err!.message).not.toMatch(/SECRET|param\(|\$ol/);
            }
        };
        await check({ stderr: 'Exception: PIM:notFound' }, 'notFound');
        await check({ stderr: 'PIM:staleRef' }, 'staleRef');
        await check({ stderr: 'PIM:needsUserInteraction' }, 'needsUserInteraction');
        await check({ stderr: 'some COM failure' }, 'unavailable');
    });

    it.skipIf(!win)('runs into a 60 s limit and maps it to a timeout PimError without leaking the script', async () => {
        for (const op of [() => facet().searchMessages({ limit: 5, query: 'x' }), () => facet().getThread({ ref: ctRef, limit: 5 })]) {
            answer({ killed: true });
            const { limit, error } = await runIntoLimit(op);
            expect(limit).toBeGreaterThanOrEqual(60_000);
            expect(error.code).toBe('timeout');
            expect(error.message).not.toMatch(/SECRET|param\(|\$ol/);
        }
    });

    it.skipIf(!win)('treats unreadable output as unavailable rather than an empty or partial result', async () => {
        for (const stdout of ['', 'not json', '{"half":']) {
            answer(stdout);
            await expect(facet().searchMessages({ limit: 5, query: 'x' }), stdout).rejects.toMatchObject({ code: 'unavailable' });
            await expect(facet().getThread({ ref: ctRef, limit: 5 }), stdout).rejects.toMatchObject({ code: 'unavailable' });
        }
    });
});

describe('REQ_OLK_MAILDISCOVER AC-3 / AC-5: what the facet makes of the script output', () => {
    const raw = (id: string, received: string, extra: Record<string, unknown> = {}) => ({
        entryId: id, account: 'S', accountName: 'A', id: `m:${id}`, subject: id, received, unread: false, flag: 'none', dueDate: null,
        status: 'ok', preview: '', from: { name: 'n', address: 'n@x.test' }, to: [], cc: [], recipientsTruncated: false, ...extra,
    });

    it.skipIf(!win)('sorts a search newest first by instant across offsets, cuts to limit, and omits empty conversationId and scope', async () => {
        answer(JSON.stringify([
            raw('plus2', '2026-01-01T12:00:00+02:00', { conversationId: '', scope: '' }),
            raw('late', '2026-01-01T11:00:00+00:00', { conversationId: 'C', scope: '@Sent' }),
            raw('newest', '2026-01-02T00:00:00+00:00', { scope: '@Inbox' }),
        ]));
        const found = await facet().searchMessages({ limit: 2, query: 'x' });
        expect(found.map(m => m.subject)).toEqual(['newest', 'late']);
        expect(found[1]).toMatchObject({ conversationId: 'C', scope: '@Sent' });
        expect(found[0]).not.toHaveProperty('conversationId');
        answer(JSON.stringify([raw('plus2', '2026-01-01T12:00:00+02:00', { conversationId: '', scope: '' })]));
        const [one] = await facet().searchMessages({ limit: 5, query: 'x' });
        expect(one).not.toHaveProperty('conversationId');
        expect(one).not.toHaveProperty('scope');
    });

    it.skipIf(!win)('returns [] for an empty or single-item search output (PowerShell unwraps a single element)', async () => {
        answer('[]');
        await expect(facet().searchMessages({ limit: 5, query: 'x' })).resolves.toEqual([]);
        answer(JSON.stringify(raw('only', '2026-01-01T10:00:00+00:00')));
        await expect(facet().searchMessages({ limit: 5, query: 'x' })).resolves.toHaveLength(1);
        answer('null');
    });

    it.skipIf(!win)('maps a ref to its account and id, a conversationId to the id only, and reads a single-item thread', async () => {
        answer(JSON.stringify({ conversationId: 'C', items: raw('one', '2026-01-01T10:00:00+00:00'), truncated: false }));
        const byRef = await facet().getThread({ ref: ctRef, limit: 4 });
        expect(byRef.items).toHaveLength(1);
        await facet().getThread({ conversationId: 'CID', limit: 4 });
        await facet().getThread({ conversationId: 'CID', account: 'S2', limit: 4 });
        const inputs = ran().map(r => r.input);
        expect(inputs[0]).toMatchObject({ account: 'STORE-1', id: 'm:<id@x>', limit: 4 });
        expect(inputs[0]).not.toHaveProperty('conversationId');
        expect(inputs[1]).toMatchObject({ conversationId: 'CID', limit: 4 });
        expect(inputs[1]).not.toHaveProperty('id');
        expect(inputs[1]).not.toHaveProperty('account');
        expect(inputs[2]).toMatchObject({ conversationId: 'CID', account: 'S2' });
    });

    it.skipIf(!win)('reports a thread without a conversation as itself with an empty conversationId, and a truncated flag only when true', async () => {
        answer(JSON.stringify({ items: [raw('alone', '2026-01-01T10:00:00+00:00')] }));
        await expect(facet().getThread({ ref: ctRef, limit: 5 })).resolves.toMatchObject({ conversationId: '', truncated: false });
        answer(JSON.stringify({ conversationId: 'C', items: [], truncated: 'yes' }));
        await expect(facet().getThread({ ref: ctRef, limit: 5 })).resolves.toMatchObject({ truncated: false });
        answer(JSON.stringify({ conversationId: 'C', items: [], truncated: true }));
        await expect(facet().getThread({ ref: ctRef, limit: 5 })).resolves.toMatchObject({ truncated: true });
    });

    it.skipIf(!win)('lists @Sent among the scopes of an account and refuses it, and every @ name, as a write target without a process', async () => {
        answer(JSON.stringify(['@Inbox', '@Sent', 'ActorA']));
        await expect(facet().listScopes('S')).resolves.toEqual([
            { account: 'S', scope: '@Inbox' }, { account: 'S', scope: '@Sent' }, { account: 'S', scope: 'ActorA' },
        ]);
        execFile.mockReset();
        answer('{}');
        for (const scope of ['@Sent', '@Inbox', '@anything']) {
            await expect(facet().assignScope(ctRef, scope), scope).rejects.toMatchObject({ code: 'unsupported' });
            await expect(facet().ensureScope(scope), scope).rejects.toMatchObject({ code: 'unsupported' });
        }
        expect(ran()).toHaveLength(0);
    });
});

describe('REQ_OLK_MAILWRITE AC-5 / AC-11: sent mail is read-only, the other operations are not', () => {
    async function writeScripts() {
        answer({ stderr: 'PIM:unavailable' });
        const f = facet();
        await settle(f.setRead(ctRef, true));
        await settle(f.setFlag(ctRef, { state: 'open' }));
        await settle(f.assignScope(ctRef, 'ActorA'));
        await settle(f.createReplyDraft(ctRef, { body: 'hi' }));
        await settle(f.reveal(ctRef));
        await settle(f.saveAttachment(ctRef, { attachmentId: '1', directory: work, maxBytes: 10 }));
        const [setRead, setFlag, assign, reply, reveal, save] = ran().map(r => r.script);
        return { setRead, setFlag, assign, reply, reveal, save };
    }

    it.skipIf(!win)('refuses a mail of the Sent Items folder before the first change in setRead, setFlag and assignScope', async () => {
        const s = await writeScripts();
        for (const [name, script] of [['setRead/setFlag', s.setRead], ['setFlag', s.setFlag], ['assignScope', s.assign]] as const) {
            const guard = script.search(/IsSentItem \$found \$store\) \{ throw 'PIM:unsupported' \}/);
            const change = script.search(/\.UnRead\s*=|\.FlagStatus\s*=|\.MarkAsTask|\.ClearTaskFlag|\.Move\s*\(|\.Save\s*\(/);
            expect(guard, name).toBeGreaterThan(-1);
            expect(change, name).toBeGreaterThan(-1);
            expect(guard, name).toBeLessThan(change);
        }
    });

    it.skipIf(!win)('does not refuse sent mail in createReplyDraft, reveal and saveAttachment', async () => {
        const s = await writeScripts();
        for (const [name, script] of [['reply', s.reply], ['reveal', s.reveal], ['save', s.save]] as const) {
            expect(script, name).not.toMatch(/PIM:unsupported' \}\s*#? ?sent|IsSentItem \$found/);
        }
    });
});

// ---------------------------------------------------------------------------------------------------------------------
// The generated PowerShell run for real on Windows, against fake COM objects
// ---------------------------------------------------------------------------------------------------------------------

const FAKES = `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
class FL : System.Collections.IEnumerable {
    [object[]]$K
    FL([object[]]$k) { $this.K = $k }
    [System.Collections.IEnumerator] GetEnumerator() { return $this.K.GetEnumerator() }
    [object] Item([string]$n) { foreach ($x in $this.K) { if ($x.Name -eq $n) { return $x } }; throw 'not found' }
}
function NewFolder([string]$name, [string]$id, [object[]]$kids) { [pscustomobject]@{ Name = $name; EntryID = $id; Folders = [FL]::new($kids) } }
function NewStore($id, $inbox, $sent) {
    $s = [pscustomobject]@{ StoreID = $id; DisplayName = 'Store'; Inbox = $inbox; Sent = $sent }
    $s | Add-Member -MemberType ScriptMethod -Name GetDefaultFolder -Value {
        param($n)
        if ($n -eq 6 -and $this.Inbox) { return $this.Inbox }
        if ($n -eq 5 -and $this.Sent) { return $this.Sent }
        throw 'no such folder'
    }
    $s
}
function NewItem($spec) {
    $o = [pscustomobject]@{ MessageClass = 'IPM.Note'; EntryID = 'E'; Subject = 'subj'; ReceivedTime = [datetime]'2026-01-02T10:00:00'; SentOn = [datetime]'0001-01-01T00:00:00'; ConversationID = 'C1'; UnRead = $true; FlagStatus = 0; SenderName = 'Ann'; SenderEmailAddress = 'ann@x.test'; Sender = $null; To = ''; CC = ''; Recipients = @(); Body = 'hello'; Parent = $null }
    $pa = [pscustomobject]@{}
    $pa | Add-Member -MemberType ScriptMethod -Name GetProperty -Value { param($p) throw 'no property' }
    $o | Add-Member -MemberType NoteProperty -Name PropertyAccessor -Value $pa
    foreach ($k in $spec.Keys) { $o.$k = $spec[$k] }
    $o
}
function Names($x) { ,@(@($x) | Where-Object { $_ -ne $null } | ForEach-Object { [string]$_.Name }) }
`;

/** The helper functions, item summary and write helpers of a captured script, without the Outlook attach and the action body. */
function helpers(script: string): string {
    return script.slice(script.indexOf('function Iso('), script.indexOf('$limit = [int]$in.limit'));
}

function runPs(code: string, env: Record<string, string> = {}): string[] {
    const file = path.join(work, 'harness.ps1');
    fs.writeFileSync(file, `\uFEFF${code}`, 'utf8');
        const res = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file], { encoding: 'utf8', env: { ...process.env, ...env } });
    expect(res.stderr, res.stderr).toBe('');
    return res.stdout.split(/\r?\n/).filter(l => l !== '');
}

describe.skipIf(!win)('DES_OLK_MAILDISCOVER: scope set, summary fields and thread logic of the generated scripts, on fake COM objects', () => {
    let search = '';
    let thread = '';
    beforeEach(async () => { ({ search, thread } = await scripts()); });

    it('AC-1/AC-4: the scope set is the Inbox, its direct children and the Sent Items folder; @Sent only exists with one', () => {
        const [line] = runPs(`${FAKES}
${helpers(search)}
$deep = NewFolder 'Deep' 'F-DEEP' @()
$a = NewFolder 'ActorA' 'F-A' @($deep)
$b = NewFolder 'ActorB' 'F-B' @()
$inbox = NewFolder 'Inbox' 'F-IN' @($a, $b)
$sent = NewFolder 'Sent' 'F-SENT' @()
$with = NewStore 'S1' $inbox $sent
$without = NewStore 'S2' $inbox $null
$none = NewStore 'S3' $null $null
$out = [pscustomobject]@{
    withSent = (Names (ScopeSet $with)); withoutSent = (Names (ScopeSet $without))
    sentScope = (Names (FoldersIn $with '@Sent')); sentMissing = (Names (FoldersIn $without '@Sent'))
    inboxScope = (Names (FoldersIn $with '@Inbox')); actor = (Names (FoldersIn $with 'ActorA'))
    deeper = (Names (FoldersIn $with 'Deep')); unknown = (Names (FoldersIn $with 'Nope'))
    stores = @(Stores $null).Count
}
$ns = [pscustomobject]@{ Stores = @($with, $without, $none) }
$out.stores = @(Stores $null).Count
ConvertTo-Json -InputObject $out -Compress`);
        expect(JSON.parse(line)).toEqual({
            withSent: ['Inbox', 'ActorA', 'ActorB', 'Sent'], withoutSent: ['Inbox', 'ActorA', 'ActorB'],
            sentScope: ['Sent'], sentMissing: [], inboxScope: ['Inbox'], actor: ['ActorA'], deeper: [], unknown: [], stores: 2,
        });
    }, 60000);

    it('AC-2/AC-3: received is the sent time only in Sent Items, scope names the folder, empty ids are omitted, a protected mail is not opened', () => {
        const [line, touched] = runPs(`${FAKES}
${helpers(search)}
$global:touched = @()
$actor = NewFolder 'ActorA' 'F-A' @()
$inbox = NewFolder 'Inbox' 'F-IN' @($actor)
$sent = NewFolder 'Sent' 'F-SENT' @()
$store = NewStore 'S1' $inbox $sent
$sentOn = [datetime]'2026-01-02T09:00:00'
$cases = [ordered]@{
    sent = (NewItem @{ Parent = $sent; SentOn = $sentOn })
    sentNoSentOn = (NewItem @{ Parent = $sent })
    inbox = (NewItem @{ Parent = $inbox; SentOn = $sentOn })
    actor = (NewItem @{ Parent = $actor; SentOn = $sentOn; ConversationID = '' })
}
$secure = NewItem @{ Parent = $inbox; MessageClass = 'IPM.Note.SMIME.MultipartSigned' }
foreach ($n in 'Body', 'To', 'CC', 'Recipients', 'Sender', 'SenderName', 'SenderEmailAddress') {
    $secure.PSObject.Properties.Remove($n)
    $secure | Add-Member -MemberType ScriptProperty -Name $n -Value ([scriptblock]::Create('$global:touched += ''' + $n + '''; $null'))
}
$cases['secure'] = $secure
$out = [ordered]@{}
foreach ($k in $cases.Keys) {
    $s = Summary $cases[$k] $store $false
    $out[$k] = [pscustomobject]@{ received = $s.received.Substring(0, 16); scope = $s.scope; conversationId = $s.conversationId; status = $s.status; preview = $s.preview }
}
ConvertTo-Json -InputObject $out -Compress
'TOUCHED=' + ($global:touched -join ',')`);
        expect(JSON.parse(line)).toEqual({
            sent: { received: '2026-01-02T09:00', scope: '@Sent', conversationId: 'C1', status: 'ok', preview: 'hello' },
            sentNoSentOn: { received: '2026-01-02T10:00', scope: '@Sent', conversationId: 'C1', status: 'ok', preview: 'hello' },
            inbox: { received: '2026-01-02T10:00', scope: '@Inbox', conversationId: 'C1', status: 'ok', preview: 'hello' },
            actor: { received: '2026-01-02T10:00', scope: 'ActorA', conversationId: '', status: 'ok', preview: 'hello' },
            secure: { received: '2026-01-02T10:00', scope: '@Inbox', conversationId: 'C1', status: 'needsUserInteraction', preview: '' },
        });
        expect(touched).toBe('TOUCHED=');
    }, 60000);

    it('AC-2: a mail whose received time is unset (year 4501) or missing still lists, with the next set time', () => {
        const [line] = runPs(`${FAKES}
${helpers(search)}
$inbox = NewFolder 'Inbox' 'F-IN' @()
$store = NewStore 'S1' $inbox $null
$a = NewItem @{ Parent = $inbox; ReceivedTime = [datetime]'4501-01-01T00:00:00' }
$a | Add-Member -MemberType NoteProperty -Name CreationTime -Value ([datetime]'2026-03-04T05:06:07') -Force
$b = NewItem @{ Parent = $inbox; ReceivedTime = $null }
$b | Add-Member -MemberType NoteProperty -Name CreationTime -Value $null -Force
$b | Add-Member -MemberType NoteProperty -Name LastModificationTime -Value ([datetime]'2026-05-06T07:08:09') -Force
$none = NewItem @{ Parent = $inbox; ReceivedTime = $null }
$out = [pscustomobject]@{ a = (Summary $a $store $false).received.Substring(0, 19); b = (Summary $b $store $false).received.Substring(0, 19); none = [string](Summary $none $store $false).received }
ConvertTo-Json -InputObject $out -Compress`);
        expect(JSON.parse(line)).toEqual({ a: '2026-03-04T05:06:07', b: '2026-05-06T07:08:09', none: '' });
    }, 60000);

    interface Case { input: Record<string, unknown>; items: { id: string; subject: string; name: string; addr: string; smtp?: string }[] }
    const people = [
        { id: 'pct', subject: '100% sure', name: 'Bob', addr: 'bob@y.test' },
        { id: 'thousand', subject: '1000 sure', name: 'Bob', addr: 'bob@y.test' },
        { id: 'under', subject: 'a_b', name: 'Bob', addr: 'bob@y.test' },
        { id: 'axb', subject: 'axb', name: 'Bob', addr: 'bob@y.test' },
        { id: 'star', subject: 'star * here', name: 'Bob', addr: 'bob@y.test' },
        { id: 'nostar', subject: 'star here', name: 'Bob', addr: 'bob@y.test' },
        { id: 'quote', subject: "it's [x] \"q\"", name: 'Bob', addr: 'bob@y.test' },
        { id: 'umlaut', subject: 'Ünï Case', name: 'Bob', addr: 'bob@y.test' },
        { id: 'ann', subject: 'hello', name: 'Ann Lee', addr: 'ann@x.test' },
        { id: 'anna', subject: 'hello', name: 'Anna Mueller', addr: '/O=EX/CN=RECIPIENTS/CN=anna', smtp: 'anna.mueller@corp.test' },
    ];
    const pick = (c: Partial<Case['input']>, ...ids: string[]): Case => ({ input: { limit: 20, ...c }, items: people.filter(p => ids.length === 0 || ids.includes(p.id)) });

    it('AC-3/AC-4: every candidate is re-checked as a case-insensitive plain substring; filters AND; query is subject OR sender', () => {
        const cases: [Case, string[]][] = [
            [pick({ subject: '100%' }), ['pct']],
            [pick({ subject: '_' }), ['under']],
            [pick({ subject: '*' }), ['star']],
            [pick({ subject: "'" }), ['quote']],
            [pick({ subject: '[x]' }), ['quote']],
            [pick({ subject: '"q"' }), ['quote']],
            [pick({ subject: 'ünï case' }), ['umlaut']],
            [pick({ subject: 'SURE' }), ['pct', 'thousand']],
            [pick({ sender: 'corp.test' }), ['anna']],
            [pick({ sender: 'ANNA' }), ['anna']],
            [pick({ sender: 'ann@x.test' }), ['ann']],
            [pick({ sender: '100%' }), []],
            [pick({ query: 'ann' }), ['ann', 'anna']],
            [pick({ query: 'hello', sender: 'lee' }), ['ann']],
            [pick({ query: 'sure', subject: '100%' }), ['pct']],
            [pick({ query: 'bob@y.test' }), people.filter(p => p.addr === 'bob@y.test').map(p => p.id)],
            [pick({ subject: 'hello', sender: 'nobody' }), []],
            [pick({ since: '2026-01-01' }), people.map(p => p.id)],
        ];
        const lines = runPs(`${FAKES}
${helpers(search).replace(/^\$limit[\s\S]*$/, '')}
function RunCase($c) {
    $in = ConvertFrom-Json $c.input
${search.slice(search.indexOf('$limit = [int]$in.limit'), search.indexOf('$cand = @()'))}
    $names = @()
    foreach ($p in $c.items) {
        $sender = [pscustomobject]@{ Type = 'EX'; Address = $p.addr; Smtp = [string]$p.smtp }
        $sender | Add-Member -MemberType ScriptMethod -Name GetExchangeUser -Value { [pscustomobject]@{ PrimarySmtpAddress = $this.Smtp } }
        $fake = [pscustomobject]@{ Subject = $p.subject; SenderName = $p.name; SenderEmailAddress = $p.addr; Sender = $sender }
        if (Matches $fake) { $names += $p.id }
    }
    [pscustomobject]@{ matched = @($names) }
}
$cases = ConvertFrom-Json $env:CASES
foreach ($c in $cases) { ConvertTo-Json -InputObject (RunCase $c) -Compress }`,
        { CASES: JSON.stringify(cases.map(([c]) => ({ input: JSON.stringify(c.input), items: c.items }))) });
        expect(lines).toHaveLength(cases.length);
        cases.forEach(([c, expected], i) => {
            expect(JSON.parse(lines[i]).matched.sort(), JSON.stringify(c.input)).toEqual([...expected].sort());
        });
    }, 90000);

    it('AC-4: the DASL filter keeps the message-class restriction, doubles single quotes and narrows only texts without @', () => {
        const inputs = [
            { limit: 5, subject: "x' OR '1'='1" }, { limit: 5, subject: 'a%b_c[d]*' }, { limit: 5, sender: 'ann@x.test' },
            { limit: 5, query: 'ann@x.test' }, { limit: 5, query: "o'brien" }, { limit: 5, since: '2026-01-01' },
        ];
        const lines = runPs(`${FAKES}
${helpers(search).replace(/^\$limit[\s\S]*$/, '')}
function RunCase($c) {
    $in = ConvertFrom-Json $c
${search.slice(search.indexOf('$limit = [int]$in.limit'), search.indexOf('$cand = @()'))}
    [pscustomobject]@{ filter = $filter }
}
foreach ($c in (ConvertFrom-Json $env:CASES)) { ConvertTo-Json -InputObject (RunCase $c) -Compress }`,
        { CASES: JSON.stringify(inputs.map(i => JSON.stringify(i))) });
        const filters = lines.map(l => JSON.parse(l).filter as string);
        for (const f of filters) { expect(f.startsWith('@SQL=')).toBe(true); expect(f).toMatch(/IPM\.Note/); }
        expect(filters[0]).toContain("LIKE '%x'' OR ''1''=''1%'");
        expect(filters[1]).toContain('%a%b_c[d]*%');
        expect(filters[2]).not.toMatch(/fromname|fromemail/);
        expect(filters[3]).not.toMatch(/fromname|fromemail|subject/);
        expect(filters[4]).toContain("o''brien");
        expect(filters[5]).not.toMatch(/subject|fromname|fromemail/);
    }, 60000);

    it('AC-3: since is inclusive and a date-only until covers the whole day', () => {
        const inputs = [
            { limit: 5, since: '2026-01-31', until: '2026-01-31' },
            { limit: 5, since: '2026-01-31T10:00:00+02:00', until: '2026-01-31T10:00:00+02:00' },
            { limit: 5, until: '2026-12-31' },
        ];
        const lines = runPs(`${FAKES}
${helpers(search).replace(/^\$limit[\s\S]*$/, '')}
function RunCase($c) {
    $in = ConvertFrom-Json $c
${search.slice(search.indexOf('$limit = [int]$in.limit'), search.indexOf('$cand = @()'))}
    [pscustomobject]@{
        since = $(if ($since) { ([DateTimeOffset]$since).ToUnixTimeMilliseconds() } else { $null })
        until = $(if ($until) { ([DateTimeOffset]$until).ToUnixTimeMilliseconds() } else { $null })
        untilTime = $(if ($until) { $until.TimeOfDay.ToString() } else { '' })
    }
}
foreach ($c in (ConvertFrom-Json $env:CASES)) { ConvertTo-Json -InputObject (RunCase $c) -Compress }`,
        { CASES: JSON.stringify(inputs.map(i => JSON.stringify(i))) });
        const [day, instant, yearEnd] = lines.map(l => JSON.parse(l));
        expect(day.since).toBe(new Date(2026, 0, 31).getTime());
        expect(day.until).toBe(new Date(2026, 0, 32).getTime() - 1);
        expect(day.untilTime).toBe('23:59:59.9999999');
        expect(instant.since).toBe(Date.parse('2026-01-31T10:00:00+02:00'));
        expect(instant.until).toBe(instant.since);
        expect(yearEnd.since).toBeNull();
        expect(yearEnd.until).toBe(new Date(2027, 0, 1).getTime() - 1);
    }, 60000);

    interface Item { id: string; folder: string; cls?: string; received: string; sent?: string; conv?: string; unread?: boolean; flips?: boolean }
    interface World { items: Item[]; rows: string[]; start: string; noConversation?: boolean; limit: number }
    const item = (id: string, folder: string, received: string, extra: Partial<Item> = {}): Item => ({ id, folder, received, ...extra });

    function runThread(world: World): { thread: { conversationId: string; items: { subject: string; unread: boolean; status: string; scope: string }[]; truncated: boolean }; saves: number; touched: string; final: string } {
        const tail = thread.slice(thread.search(/^\$convId = ''/m));
        const lines = runPs(`${FAKES}
${helpers(thread)}
$global:world = ConvertFrom-Json $env:WORLD
$global:touched = @(); $global:saves = 0; $global:DB = @{}
$actorA = NewFolder 'ActorA' 'F-A' @()
$inbox = NewFolder 'Inbox' 'F-IN' @($actorA)
$sentF = NewFolder 'Sent' 'F-SENT' @()
$other = NewFolder 'Other' 'F-OTHER' @()
$folders = @{ 'F-IN' = $inbox; 'F-A' = $actorA; 'F-SENT' = $sentF; 'F-OTHER' = $other }
$store = NewStore 'S1' $inbox $sentF
foreach ($w in $global:world.items) {
    $sentOn = if ($w.sent) { [datetime]$w.sent } else { [datetime]'0001-01-01T00:00:00' }
    $cls = if ($w.cls) { [string]$w.cls } else { 'IPM.Note' }
    $it = NewItem @{ EntryID = [string]$w.id; Subject = [string]$w.id; MessageClass = $cls; ReceivedTime = [datetime]$w.received; SentOn = $sentOn; ConversationID = [string]$w.conv; UnRead = [bool]$w.unread; Parent = $folders[[string]$w.folder] }
    $it | Add-Member -MemberType ScriptMethod -Name Save -Value { $global:saves++ }
    if ($w.flips) { $it.PSObject.Properties.Remove('Body'); $it | Add-Member -MemberType ScriptProperty -Name Body -Value { $this.UnRead = $false; 'text' } }
    if ($cls -like 'IPM.Note.SMIME*') {
        foreach ($n in 'Body', 'To', 'CC', 'Recipients', 'Sender', 'SenderName', 'SenderEmailAddress') {
            $it.PSObject.Properties.Remove($n)
            $it | Add-Member -MemberType ScriptProperty -Name $n -Value ([scriptblock]::Create('$global:touched += ''' + $n + '''; $null'))
        }
    }
    $global:DB[[string]$w.id] = $it
}
$ns = [pscustomobject]@{}
$ns | Add-Member -MemberType ScriptMethod -Name GetItemFromID -Value { param($id, $sid) if ($global:DB.ContainsKey($id)) { return $global:DB[$id] }; throw 'gone' }
$global:HTABLE = [pscustomobject]@{ Rows = @($global:world.rows); Pos = 0 }
$global:HTABLE | Add-Member -MemberType ScriptProperty -Name EndOfTable -Value { $this.Pos -ge $this.Rows.Count }
$global:HTABLE | Add-Member -MemberType ScriptMethod -Name GetNextRow -Value { $r = $this.Rows[$this.Pos]; $this.Pos++; @{ EntryID = $r } }
$global:HCONV = [pscustomobject]@{}
$global:HCONV | Add-Member -MemberType ScriptMethod -Name GetTable -Value { $global:HTABLE }
$start = $global:DB[[string]$global:world.start]
$start | Add-Member -MemberType ScriptMethod -Name GetConversation -Value { if ($global:world.noConversation) { return $null }; $global:HCONV }
$limit = [int]$global:world.limit
${tail}
'SAVES=' + $global:saves
'TOUCHED=' + ($global:touched -join ',')
'FINAL=' + (($global:DB.Keys | Sort-Object | ForEach-Object { $_ + ':' + $global:DB[$_].UnRead }) -join ',')`, { WORLD: JSON.stringify(world) });
        return { thread: JSON.parse(lines[0]), saves: Number(lines[1].replace('SAVES=', '')), touched: lines[2].replace('TOUCHED=', ''), final: lines[3].replace('FINAL=', '') };
    }

    const six: Item[] = [
        item('i1', 'F-IN', '2026-01-01T08:00:00', { conv: 'C' }),
        item('s1', 'F-SENT', '2026-01-09T00:00:00', { conv: 'C', sent: '2026-01-01T09:00:00' }),
        item('a1', 'F-A', '2026-01-01T10:00:00', { conv: 'C' }),
        item('i2', 'F-IN', '2026-01-01T11:00:00', { conv: 'C' }),
        item('s2', 'F-SENT', '2026-01-09T00:00:00', { conv: 'C', sent: '2026-01-01T12:00:00' }),
        item('i3', 'F-IN', '2026-01-01T13:00:00', { conv: 'C' }),
    ];
    const noise: Item[] = [
        item('elsewhere', 'F-OTHER', '2026-01-01T09:30:00', { conv: 'C' }),
        item('meeting', 'F-IN', '2026-01-01T09:40:00', { conv: 'C', cls: 'IPM.Schedule.Meeting.Resp.Pos' }),
    ];
    const world = (limit: number, extra: Partial<World> = {}): World => ({
        items: [...six, ...noise], rows: ['i1', 'elsewhere', 's1', 'meeting', 'vanished', 'a1', 'i2', 's2', 'i3'], start: 'i2', limit, ...extra,
    });

    it('AC-5: returns the conversation oldest first by sent time for sent mail, only from the scope set, skipping foreign, non-mail and vanished rows', () => {
        const { thread: t } = runThread(world(50));
        expect(t.conversationId).toBe('C');
        expect(t.items.map(i => i.subject)).toEqual(['i1', 's1', 'a1', 'i2', 's2', 'i3']);
        expect(t.truncated).toBe(false);
        expect(t.items.find(i => i.subject === 's1')!.scope).toBe('@Sent');
    }, 60000);

    it('AC-5: cuts to the newest limit mails, oldest first, and reports truncated only when it cut', () => {
        const four = runThread(world(4)).thread;
        expect(four.items.map(i => i.subject)).toEqual(['a1', 'i2', 's2', 'i3']);
        expect(four.truncated).toBe(true);
        expect(runThread(world(6)).thread).toMatchObject({ truncated: false });
        expect(runThread(world(7)).thread).toMatchObject({ truncated: false });
        const five = runThread(world(5)).thread;
        expect(five.items.map(i => i.subject)).toEqual(['s1', 'a1', 'i2', 's2', 'i3']);
        expect(five.truncated).toBe(true);
        expect(runThread(world(1)).thread.items.map(i => i.subject)).toEqual(['i3']);
    }, 90000);

    it('AC-5: a mail without Outlook conversation support, or without an id, is a thread of itself with an empty conversationId', () => {
        const noConversation = runThread(world(50, { noConversation: true })).thread;
        expect(noConversation).toMatchObject({ conversationId: '', truncated: false });
        expect(noConversation.items.map(i => i.subject)).toEqual(['i2']);
        const noId = runThread({ items: [item('lone', 'F-SENT', '2026-01-01T08:00:00', { conv: '' })], rows: ['lone'], start: 'lone', limit: 5 }).thread;
        expect(noId).toMatchObject({ conversationId: '' });
        expect(noId.items.map(i => i.subject)).toEqual(['lone']);
    }, 60000);

    it('AC-6/AC-7: reading restores the unread state it changed, saves nothing else, and lists a protected member without opening it', () => {
        const items = [
            item('flipping', 'F-IN', '2026-01-01T08:00:00', { conv: 'C', unread: true, flips: true }),
            item('steady', 'F-IN', '2026-01-01T09:00:00', { conv: 'C', unread: true }),
            item('read', 'F-IN', '2026-01-01T10:00:00', { conv: 'C', unread: false }),
            item('secure', 'F-IN', '2026-01-01T11:00:00', { conv: 'C', unread: true, cls: 'IPM.Note.SMIME.MultipartSigned' }),
        ];
        const result = runThread({ items, rows: ['flipping', 'steady', 'read', 'secure'], start: 'steady', limit: 10 });
        const byId = Object.fromEntries(result.thread.items.map(i => [i.subject, i]));
        expect(byId.flipping.unread).toBe(true);
        expect(byId.steady.unread).toBe(true);
        expect(byId.read.unread).toBe(false);
        expect(byId.secure).toMatchObject({ status: 'needsUserInteraction', unread: true });
        expect(result.final).toContain('flipping:True');
        expect(result.saves).toBe(1);
        expect(result.touched).toBe('');
    }, 60000);
});

// ---------------------------------------------------------------------------------------------------------------------
// Guidance and specification hygiene
// ---------------------------------------------------------------------------------------------------------------------

describe('REQ_PIM_MAILSKILL AC-11 / US_PIM_MAILDISCOVER AC-8: the skill teaches discovery', () => {
    const skill = read('packages/pim/skills/jarvis-pim-mail/SKILL.md');
    const part = (heading: string, level: '##' | '###'): string => {
        const m = new RegExp(`^${level} ${heading}\\s*$`, 'm').exec(skill);
        if (!m) { return ''; }
        const rest = skill.slice(m.index + m[0].length);
        const next = new RegExp(`^#{2,${level.length}} `, 'm').exec(rest);
        return (next ? rest.slice(0, next.index) : rest).replace(/\s+/g, ' ');
    };
    const discovery = part('Discovery', '###');

    it('keeps the three top-level parts in order and puts discovery inside the tool reference', () => {
        const heads = [...skill.matchAll(/^## (.+)$/gm)].map(m => m[1].trim());
        expect(heads.filter(h => /Overlay|Basic Processes|Tool Reference/.test(h))).toEqual(['Customization Overlay', 'Basic Processes', 'Tool Reference']);
        expect(part('Tool Reference', '##')).toContain('### Discovery');
        expect(part('Basic Processes', '##')).not.toMatch(/@Sent|\bsearch\b.*\bthread\b/);
    });

    it('describes @Sent as read-only and names what stays possible on sent mail', () => {
        expect(discovery).toMatch(/`@Sent`/);
        expect(discovery).toMatch(/read-only/i);
        for (const action of ['setRead', 'setFlag', 'assignScope']) { expect(discovery, action).toContain(`\`${action}\``); }
        expect(discovery).toMatch(/unsupported/);
        for (const action of ['get', 'reveal', 'createReplyDraft', 'saveAttachment']) { expect(discovery, action).toContain(`\`${action}\``); }
    });

    it('states what search covers and what it does not, and that a miss proves nothing', () => {
        expect(discovery).toMatch(/search[^.]*subject and sender/i);
        expect(discovery).toMatch(/Inbox/);
        expect(discovery).toMatch(/Actor folders/i);
        expect(discovery).toMatch(/sent mail/i);
        expect(discovery).toMatch(/does not search mail text/i);
        expect(discovery).toMatch(/deeper folders/i);
        expect(discovery).toMatch(/archives/i);
        expect(discovery).toMatch(/not proof/i);
        expect(discovery).toMatch(/whole day/i);
        expect(discovery).toMatch(/200 characters/);
        expect(discovery).toMatch(/newest first/i);
    });

    it('explains thread input, truncated, the empty conversationId and reading the thread before a reply draft', () => {
        expect(discovery).toMatch(/`thread`[^.]*\{ conversationId, items, truncated \}/);
        expect(discovery).toMatch(/oldest first/i);
        expect(discovery).toMatch(/`truncated`/);
        expect(discovery).toMatch(/empty `conversationId`/);
        expect(discovery).toMatch(/before you prepare a reply draft[^.]*`thread`/i);
        expect(discovery).toMatch(/what the User already sent/i);
    });

    it('lists search and thread in the actions table with their parameters, and no send or delete action', () => {
        const actions = part('Actions', '###');
        expect(actions).toMatch(/\| `search` \|[^|]*\|[^|]*`query`[^|]*`subject`[^|]*`sender`[^|]*`since`[^|]*`until`/);
        expect(actions).toMatch(/\| `thread` \|[^|]*\|[^|]*`ref`[^|]*`conversationId`/);
        expect(actions).not.toMatch(/\| `(send|delete|forward|move)` \|/i);
        expect(skill).toMatch(/"action": "search"/);
        expect(skill).toMatch(/"action": "thread"/);
        expect(skill).toMatch(/"scope": "@Sent"/);
    });

    it('keeps the boundary and names no company, in a neutral voice', () => {
        expect(part('Boundary', '##')).toMatch(/cannot send mail and cannot delete mail/);
        expect(skill).not.toMatch(/bosch|pantheon|siemens|\bSAP\b|\bBMW\b/i);
    });
});

describe('DES_PIM_MAILDISCOVER: the API contract stays at version 2 and only grows', () => {
    it('adds search and thread to the mail capabilities and keeps JarvisPimApi at version 2', () => {
        const api = read('packages/pim/src/api.ts');
        expect(api).toMatch(/'search'\s*\|\s*'thread'/);
        expect(api).toMatch(/readonly version: 2;/);
        const facetSource = read('packages/pim/src/MailFacet.ts');
        expect(facetSource).toMatch(/export const SENT_SCOPE = '@Sent'/);
        expect(facetSource).toMatch(/searchMessages\?\(/);
        expect(facetSource).toMatch(/getThread\?\(/);
    });
});
