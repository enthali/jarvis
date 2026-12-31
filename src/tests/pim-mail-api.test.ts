// Verifies: REQ_PIM_API, REQ_PIM_MAILPROVIDER, REQ_PIM_MAILTOOL, REQ_PIM_MAILSKILL, REQ_OLK_MAILREAD, REQ_PIM_MAILWRITE, REQ_OLK_MAILWRITE
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { PimError, type MailSummary, type PimProvider } from '../../packages/pim/src/api';
import { PimProviderRegistry } from '../../packages/pim/src/PimProviderRegistry';
import { NO_MAIL_PROVIDERS, runMailTool } from '../../packages/pim/src/MailTool';
import { OutlookMailFacet } from '../../packages/pim-outlook-com/src/OutlookMailFacet';
import { accountHandle } from '../../packages/pim-outlook-com/src/Handles';
import { createOutlookProvider } from '../../packages/pim-outlook-com/src/OutlookProvider';
import { runIntoLimit } from './fakeComWorker';
import { replies } from './mailReplyIntake';

const { execFile } = vi.hoisted(() => ({ execFile: vi.fn() }));
vi.mock('child_process', async importOriginal => ({
    ...(await importOriginal<typeof import('child_process')>()),
    execFile,
    spawn: (await import('./fakeComWorker')).fakeSpawn(execFile),
}));

const root = path.resolve(__dirname, '../..');
afterEach(() => { vi.restoreAllMocks(); execFile.mockReset(); });

const mail = (id: string, received: string, flag: MailSummary['flag'] = 'none', dueDate: string | null = null): MailSummary => ({
    ref: { provider: id, account: 'acc', id: received }, accountName: 'Acc', subject: received,
    from: { name: '', address: '' }, to: [], cc: [], recipientsTruncated: false, received, unread: false, flag, dueDate, preview: '', status: 'ok',
});

function provider(id: string, mails: MailSummary[], extra: Partial<PimProvider> = {}): PimProvider {
    return {
        id, displayName: id, capabilities: { mail: ['list', 'get', 'scopes'] },
        accounts: async () => [{ id: 'acc', displayName: 'Acc' }],
        mail: {
            listMessages: vi.fn(async () => mails),
            getMessage: vi.fn(async ref => ({ ...mails[0], ref, body: 'text' })),
            listScopes: vi.fn(async account => [{ account, scope: '@Inbox' }]),
            getScopeStatus: vi.fn(async () => []),
        },
        ...extra,
    };
}

describe('DES_PIM_API: provider registry guard', () => {
    it('rejects an operation outside the capabilities without calling the provider', async () => {
        const registry = new PimProviderRegistry();
        const raw = provider('p', []);
        const guarded = registry.add(raw);
        await expect(guarded.mail!.getScopeStatus(['A'])).rejects.toMatchObject({ code: 'unsupported' });
        expect(raw.mail!.getScopeStatus).not.toHaveBeenCalled();
    });

    it('maps foreign failures to unavailable without the raw reason, and keeps a PimError-named code', async () => {
        const log = { warn: vi.fn(), debug: vi.fn() };
        const registry = new PimProviderRegistry(log);
        const raw = provider('p', []);
        (raw.mail!.listMessages as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('C:\\secret path'));
        const guarded = registry.add(raw);
        const err = await guarded.mail!.listMessages({ limit: 1 }).catch(e => e);
        expect(err).toBeInstanceOf(PimError);
        expect(err).toMatchObject({ code: 'unavailable', message: 'p is unavailable' });
        (raw.mail!.listMessages as ReturnType<typeof vi.fn>).mockRejectedValueOnce(Object.assign(new Error('late'), { name: 'PimError', code: 'timeout' }));
        await expect(guarded.mail!.listMessages({ limit: 1 })).rejects.toMatchObject({ code: 'timeout' });
    });

    it('refuses a second provider with the same id and removes only the added instance', () => {
        const registry = new PimProviderRegistry();
        const guarded = registry.add(provider('p', []));
        expect(() => registry.add(provider('p', []))).toThrow(/already registered/);
        expect(registry.remove(provider('p', []))).toBe(false);
        expect(registry.remove(guarded)).toBe(true);
    });
});

describe('DES_PIM_MAILTOOL: runMailTool', () => {
    it('answers informationally without a mail provider and rejects unknown input', async () => {
        const registry = new PimProviderRegistry();
        expect(await runMailTool(registry, { action: 'list' })).toBe(NO_MAIL_PROVIDERS);
        await expect(runMailTool(registry, { action: 'send' })).rejects.toThrow(/Unknown action/);
        await expect(runMailTool(registry, { action: 'list', bogus: 'x' })).rejects.toThrow(/Unknown parameter/);
    });

    it('rejects an invalid since or limit instead of clamping, and accepts the ISO forms', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('a', []));
        for (const limit of [0, 201, 1.5, '5']) {
            await expect(runMailTool(registry, { action: 'list', limit })).rejects.toThrow(/limit must be an integer/);
        }
        for (const since of ['yesterday', '2026-13-45', '2026-01-01T10:00']) {
            await expect(runMailTool(registry, { action: 'list', since })).rejects.toThrow(/since must be/);
        }
        for (const since of ['2026-01-01', '2026-01-01T10:00:00Z', '2026-01-01T10:00+01:00', '2026-01-01T10:00:00.5-05:00']) {
            await expect(runMailTool(registry, { action: 'list', since, limit: 200 })).resolves.toMatchObject({ items: [] });
        }
    });

    it('merges providers: open flags by due date first, then newest first, cut at limit; failures are per provider', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('a', [
            mail('a', '2026-01-01T10:00:00+01:00'),
            mail('a', '2026-01-03T10:00:00+01:00', 'open', '2026-02-02'),
        ]));
        registry.add(provider('b', [mail('b', '2026-01-02T10:00:00+01:00', 'open', '2026-02-01')]));
        const bad = provider('c', []);
        (bad.mail!.listMessages as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('down'));
        registry.add(bad);
        const result = await runMailTool(registry, { action: 'list', limit: 3 }) as { items: MailSummary[]; errors: { provider: string; code: string }[] };
        expect(result.items.map(m => m.ref.provider + m.received.slice(8, 10))).toEqual(['b02', 'a03', 'a01']);
        expect(result.errors).toEqual([expect.objectContaining({ provider: 'c', code: 'unavailable' })]);
    });

    it('get returns the message, or an error object for an unknown provider', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('a', [mail('a', '2026-01-01T10:00:00+01:00')]));
        const ref = { provider: 'a', account: 'acc', id: 'm:1' };
        expect(await runMailTool(registry, { action: 'get', ref })).toMatchObject({ body: 'text' });
        expect(await runMailTool(registry, { action: 'get', ref: { ...ref, provider: 'zz' } })).toMatchObject({ error: { code: 'notFound' } });
    });
});

describe('DES_OLK_MAILREAD: Outlook mail facet process calls', () => {
    function answer(stdout: string, error?: Record<string, unknown>) {
        execFile.mockImplementation((file: string, _a: string[], _o: unknown, cb: (...x: unknown[]) => void) => {
            if (file === 'tasklist') { cb(null, 'OUTLOOK.EXE', ''); return; }
            cb(error ? Object.assign(new Error('failed'), error) : null, stdout, (error?.stderr as string) ?? '');
        });
    }
    const powershellCall = () => execFile.mock.calls.find(call => call[0] === 'powershell') as [string, string[], { env: Record<string, string>; timeout: number }];

    it('passes the query as data, never in the script, with the attach timeout', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer('[]');
        const tricky = "It's \"odd\"";
        await new OutlookMailFacet({ warn: () => {} }).listMessages({ scope: tricky, limit: 5 });
        const [, args, options] = powershellCall();
        expect(args[2]).not.toContain('odd');
        expect(JSON.parse(options.env.JARVIS_PIM_INPUT)).toMatchObject({ scope: tricky, limit: 5, background: false });
        expect(args[2]).not.toMatch(/\.(Send|Delete|Move|Reply|Forward)\b/);
    });

    it('maps script markers, timeouts and a foreign platform to PimError codes', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        const facet = new OutlookMailFacet({ warn: () => {} });
        answer('', { code: 1, stderr: "Exception: PIM:staleRef\nat C:\\x" });
        await expect(facet.getMessage({ provider: 'outlook', account: 's', id: 'm:1' })).rejects.toMatchObject({ code: 'staleRef' });
        answer('', { killed: true });
        expect(await runIntoLimit(() => facet.accounts())).toMatchObject({ limit: 30_000, error: { code: 'timeout' } });
        answer('', { code: 1, stderr: 'secret detail' });
        const err = await facet.accounts().catch(e => e);
        expect(err.code).toBe('unavailable');
        expect(err.message).not.toContain('secret');
        vi.spyOn(process, 'platform', 'get').mockReturnValue('linux');
        await expect(facet.accounts()).rejects.toMatchObject({ code: 'unavailable' });
    });

    it('background calls use the 60 s budget and skip the process check', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer('', { killed: true });
        const { limit } = await runIntoLimit(() => new OutlookMailFacet({ warn: () => {} }).accounts({ background: true }));
        expect(execFile.mock.calls.some(call => call[0] === 'tasklist')).toBe(false);
        expect(limit).toBe(60_000);
    });

    it('builds a summary with a trimmed ref, empty preview for protected mail, and orders by flag', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        const raw = (id: string, over: object) => ({
            account: 'S1', accountName: 'Mail', id, subject: id, received: '2026-01-01T10:00:00+01:00', unread: true,
            flag: 'none', dueDate: null, status: 'ok', preview: 'hi', body: '', from: { name: 'A', address: 'a@x' }, to: { name: 'B', address: 'b@x' }, cc: [], ...over,
        });
        answer(JSON.stringify([raw('m:1', {}), raw('m:2', { status: 'needsUserInteraction', preview: 'leak' }), raw('m:3', { flag: 'open', dueDate: '2026-03-01' })]));
        const list = await new OutlookMailFacet({ warn: () => {} }).listMessages({ limit: 10 });
        expect(list.map(m => m.ref.id)).toEqual(['m:3', 'm:1', 'm:2']);
        expect(list[2].preview).toBe('');
        expect(list[1].to).toEqual([{ name: 'B', address: 'b@x' }]);
        expect(list[0].ref).toEqual({ provider: 'outlook', account: accountHandle('S1'), id: 'm:3' });
        expect(list.map(m => m.recipientsTruncated)).toEqual([false, false, false]);
    });

    it('gives a protected mail without ids its own ref that get reports as needsUserInteraction', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer('', { code: 1, stderr: 'Exception: PIM:needsUserInteraction' });
        await expect(new OutlookMailFacet({ warn: () => {} }).getMessage({ provider: 'outlook', account: 'S1', id: 's:Subject|2026-01-01' }))
            .rejects.toMatchObject({ code: 'needsUserInteraction' });
        const script = powershellCall()[1][2];
        expect(script).toContain("StartsWith('s:')) { throw 'PIM:needsUserInteraction' }");
        expect(script).toContain("elseif ($secure) { 's:' + (Key $it) }");
        expect(JSON.parse(powershellCall()[2].env.JARVIS_PIM_INPUT).id).toBe('s:Subject|2026-01-01');
    });

    it('caps recipients in list only, and reports the cut', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer(JSON.stringify([{
            account: 'S1', accountName: 'Mail', id: 'm:1', subject: 's', received: '2026-01-01T10:00:00+01:00', unread: true,
            flag: 'none', dueDate: null, status: 'ok', preview: '', body: '', from: null, to: [], cc: [], recipientsTruncated: true,
        }]));
        const facet = new OutlookMailFacet({ warn: () => {} });
        expect((await facet.listMessages({ limit: 1 }))[0].recipientsTruncated).toBe(true);
        const script = powershellCall()[1][2];
        expect(script).toContain('[int]::MaxValue');
        expect(script).toMatch(/\$cap = if \(\$withBody\) \{ \[int\]::MaxValue \} else \{ 10 \}/);
    });
});

describe('DES_PIM_MAILWRITE: write actions of runMailTool', () => {
    const ref = { provider: 'p', account: 'acc', id: 'm:1' };
    // The registry guard appends the options argument, which is undefined here.
    const firstArgs = (fn: unknown, call = 0): unknown[] => (fn as ReturnType<typeof vi.fn>).mock.calls[call].filter(arg => arg !== undefined);
    const writeProvider = (id: string, over: Record<string, unknown> = {}) => {
        const item = mail(id, '2026-01-01T10:00:00+01:00');
        const raw = provider(id, [item]);
        const facet = {
            ...raw.mail!,
            setRead: vi.fn(async () => item),
            setFlag: vi.fn(async () => item),
            assignScope: vi.fn(async () => ({ ...item, ref: { ...item.ref, id: 'e:new' } })),
            ensureScope: vi.fn(async (scope: string) => ({ account: 'acc', scope, exists: false, created: true })),
            createReplyDraft: vi.fn(async () => item),
            createForwardDraft: vi.fn(async () => item),
            reveal: vi.fn(async () => undefined),
            ...over,
        };
        return {
            ...raw,
            capabilities: { mail: ['list', 'get', 'scopes', 'setRead', 'setFlag', 'assignScope', 'ensureScope', 'createReplyDraft', 'createForwardDraft', 'reveal'] as const },
            mail: facet,
        } as PimProvider;
    };

    it('rejects a missing, mistyped or foreign parameter naming it, and calls no provider', async () => {
        const registry = new PimProviderRegistry();
        const raw = writeProvider('p');
        registry.add(raw);
        const cases: [Record<string, unknown>, RegExp][] = [
            [{ action: 'setRead', ref }, /read/],
            [{ action: 'setRead', ref, read: 'yes' }, /read/],
            [{ action: 'setRead', read: true }, /ref/],
            [{ action: 'setFlag', ref, flag: 'urgent' }, /flag/],
            [{ action: 'setFlag', ref, flag: 'complete', dueDate: '2026-05-01' }, /dueDate/],
            [{ action: 'setFlag', ref, flag: 'open', dueDate: '01.05.2026' }, /dueDate/],
            [{ action: 'setFlag', ref, flag: 'open', dueDate: '2026-13-45' }, /dueDate/],
            [{ action: 'assignScope', ref, scope: '@Inbox' }, /scope/],
            [{ action: 'assignScope', ref }, /scope/],
            [{ action: 'createReplyDraft', ref, body: '' }, /body/],
            [{ action: 'createReplyDraft', ref, body: 'x'.repeat(20001) }, /body/],
            [{ action: 'createReplyDraft', ref, body: 'x', replyAll: 'no' }, /replyAll/],
            [{ action: 'ensureScope' }, /scope/],
            [{ action: 'ensureScope', scope: 'A', dryRun: 1 }, /dryRun/],
            [{ action: 'reveal', ref, read: true }, /read/],
            [{ action: 'get', ref, unread: true }, /unread/],
            [{ action: 'accounts', account: 'acc' }, /account/],
        ];
        for (const [input, message] of cases) {
            await expect(runMailTool(registry, input), JSON.stringify(input).slice(0, 80)).rejects.toThrow(message);
        }
        for (const fn of ['setRead', 'setFlag', 'assignScope', 'ensureScope', 'createReplyDraft', 'createForwardDraft', 'reveal'] as const) {
            expect(raw.mail![fn]).not.toHaveBeenCalled();
        }
        await expect(runMailTool(registry, { action: 'send', ref })).rejects.toThrow(/Unknown action/);
        await expect(runMailTool(registry, { action: 'reveal', ref, body: 'x' })).rejects.toThrow(/does not belong/);
    });

    it('validates cc and the forward addresses and passes them on', async () => {
        const registry = new PimProviderRegistry();
        const raw = writeProvider('p');
        registry.add(raw);
        const bad: [Record<string, unknown>, RegExp][] = [
            [{ action: 'createForwardDraft', ref, body: 'x' }, /to/],
            [{ action: 'createForwardDraft', ref, to: [] }, /to/],
            [{ action: 'createForwardDraft', ref, to: 'a@b.de' }, /to/],
            [{ action: 'createForwardDraft', ref, to: ['a@b.de', 'no-at-sign'] }, /to/],
            [{ action: 'createForwardDraft', ref, to: ['a@b.de;c@d.de'] }, /to/],
            [{ action: 'createForwardDraft', ref, to: Array(21).fill('a@b.de') }, /to/],
            [{ action: 'createForwardDraft', ref, to: ['a@b.de'], cc: ['x y@b.de'] }, /cc/],
            [{ action: 'createReplyDraft', ref, body: 'x', cc: 'a@b.de' }, /cc/],
            [{ action: 'createForwardDraft', ref, to: ['a@b.de'], replyAll: true }, /replyAll/],
            [{ action: 'list', cc: ['a@b.de'] }, /cc/],
        ];
        for (const [input, message] of bad) {
            await expect(runMailTool(registry, input), JSON.stringify(input).slice(0, 80)).rejects.toThrow(message);
        }
        expect(raw.mail!.createForwardDraft).not.toHaveBeenCalled();
        const forwarded = await runMailTool(registry, { action: 'createForwardDraft', ref, to: ['a@b.de'], cc: ['c@d.de'], body: 'FYI' }) as { item: MailSummary };
        expect(forwarded.item).toBeDefined();
        expect(firstArgs(raw.mail!.createForwardDraft)).toEqual([ref, { to: ['a@b.de'], cc: ['c@d.de'], body: 'FYI' }]);
        const intake = replies();
        await runMailTool(registry, { action: 'createReplyDraft', ref, body: 'x', cc: ['c@d.de'] }, { replies: intake });
        expect(intake.store.list()[0]).toMatchObject({ cc: ['c@d.de'], draftText: 'x' });
        expect(raw.mail!.createReplyDraft).not.toHaveBeenCalled();
    });

    it('routes by ref.provider and returns item, ensureScope fields and revealed', async () => {
        const registry = new PimProviderRegistry();
        const raw = writeProvider('p');
        registry.add(raw);
        const flagged = await runMailTool(registry, { action: 'setFlag', ref, flag: 'open', dueDate: '2026-05-01' }) as { item: MailSummary };
        expect(firstArgs(raw.mail!.setFlag)).toEqual([ref, { state: 'open', dueDate: '2026-05-01' }]);
        expect(flagged.item.subject).toBe('2026-01-01T10:00:00+01:00');
        await runMailTool(registry, { action: 'setFlag', ref, flag: 'clear' });
        expect(firstArgs(raw.mail!.setFlag, 1)).toEqual([ref, { state: 'clear' }]);
        await runMailTool(registry, { action: 'setRead', ref, read: false });
        expect(firstArgs(raw.mail!.setRead)).toEqual([ref, false]);
        const moved = await runMailTool(registry, { action: 'assignScope', ref, scope: 'Proj' }) as { item: MailSummary };
        expect(moved.item.ref.id).toBe('e:new');
        const intake = replies();
        await runMailTool(registry, { action: 'createReplyDraft', ref, body: 'Thanks', replyAll: true }, { replies: intake });
        expect(intake.store.list()[0]).toMatchObject({ draftText: 'Thanks', replyAll: true });
        expect(raw.mail!.createReplyDraft).not.toHaveBeenCalled();
        expect(await runMailTool(registry, { action: 'reveal', ref })).toEqual({ revealed: true });
        expect(await runMailTool(registry, { action: 'ensureScope', scope: 'Proj', dryRun: true }))
            .toEqual({ results: [{ provider: 'p', account: 'acc', scope: 'Proj', exists: false, created: true }] });
        expect(firstArgs(raw.mail!.ensureScope)).toEqual(['Proj', { account: 'acc', dryRun: true }]);
        expect(await runMailTool(registry, { action: 'reveal', ref: { ...ref, provider: 'nope' } }))
            .toEqual({ error: { code: 'notFound', message: 'Unknown provider: nope' } });
    });

    it('routes ensureScope to the only provider and demands provider when several exist', async () => {
        const registry = new PimProviderRegistry();
        const first = writeProvider('p');
        registry.add(first);
        await runMailTool(registry, { action: 'ensureScope', scope: 'A' });
        expect(first.mail!.ensureScope).toHaveBeenCalledTimes(1);
        const second = writeProvider('q');
        registry.add(second);
        await expect(runMailTool(registry, { action: 'ensureScope', scope: 'A' })).rejects.toThrow(/provider/);
        await runMailTool(registry, { action: 'ensureScope', scope: 'A', provider: 'q', account: 'acc' });
        expect(firstArgs(second.mail!.ensureScope)).toEqual(['A', { account: 'acc' }]);
        expect(first.mail!.ensureScope).toHaveBeenCalledTimes(1);
    });

    it('returns a provider failure as an error and answers unsupported when the capability is not listed', async () => {
        const registry = new PimProviderRegistry();
        const raw = writeProvider('p', { reveal: vi.fn(async () => { throw new PimError('needsUserInteraction', 'protected'); }) });
        registry.add({ ...raw, capabilities: { mail: ['list', 'get', 'scopes', 'reveal'] } });
        expect(await runMailTool(registry, { action: 'reveal', ref }))
            .toEqual({ error: { code: 'needsUserInteraction', message: 'protected' } });
        expect(await runMailTool(registry, { action: 'assignScope', ref, scope: 'A' }))
            .toMatchObject({ error: { code: 'unsupported' } });
        expect(raw.mail!.assignScope).not.toHaveBeenCalled();
        expect((await runMailTool(registry, { action: 'list' }) as { items: unknown[] }).items).toHaveLength(1);
    });
});

describe('DES_OLK_MAILWRITE: Outlook mail facet write calls', () => {
    const ref = { provider: 'outlook', account: 'S1', id: 'm:1' };
    const raw = { account: 'S1', accountName: 'Mail', id: 'm:1', subject: 's', received: '2026-01-01T10:00:00+01:00', unread: false, flag: 'open', dueDate: '2026-05-01', status: 'ok', preview: '', body: '', from: null, to: [], cc: [] };
    function answer(stdout: string, error?: Record<string, unknown>) {
        execFile.mockImplementation((file: string, _a: string[], _o: unknown, cb: (...x: unknown[]) => void) => {
            if (file === 'tasklist') { cb(null, 'OUTLOOK.EXE', ''); return; }
            cb(error ? Object.assign(new Error('failed'), error) : null, stdout, (error?.stderr as string) ?? '');
        });
    }
    const powershellCall = () => execFile.mock.calls.find(call => call[0] === 'powershell') as [string, string[], { env: Record<string, string> }];
    const facet = () => new OutlookMailFacet({ warn: () => {} });

    it('passes every input, including the reply text, as data and never in the script', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer(JSON.stringify(raw));
        const body = "Zaphod's \"reply\" $(Get-Date)";
        await facet().createReplyDraft(ref, { body, replyAll: true });
        const [, args, options] = powershellCall();
        expect(args[2]).not.toContain('Zaphod');
        expect(JSON.parse(options.env.JARVIS_PIM_INPUT)).toMatchObject({ id: 'm:1', body, replyAll: true });
        expect(args[2]).toMatch(/\$fresh\.ReplyAll\(\)/);
        expect(args[2]).toMatch(/\$draft\.Save\(\)/);
    });

    it('forwards as a saved draft with addresses as data, resolves them and never sends', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer(JSON.stringify(raw));
        await facet().createForwardDraft(ref, { to: ['a@b.de'], cc: ['c@d.de'], body: 'FYI' });
        const [, args, options] = powershellCall();
        expect(args[2]).not.toContain('a@b.de');
        expect(JSON.parse(options.env.JARVIS_PIM_INPUT)).toMatchObject({ id: 'm:1', to: ['a@b.de'], cc: ['c@d.de'], body: 'FYI' });
        expect(args[2]).toMatch(/\$fresh\.Forward\(\)/);
        expect(args[2]).toContain('ResolveAll()');
        expect(args[2]).toMatch(/\$draft\.Save\(\)/);
        expect(args[2]).not.toMatch(/\.Send\(/);
        answer(JSON.stringify({ unresolved: 'cc' }));
        const failure = facet().createForwardDraft(ref, { to: ['a@b.de'], cc: ['nobody@x.invalid'] });
        await expect(failure).rejects.toMatchObject({ code: 'unsupported', message: expect.stringContaining('cc') });
        await expect(failure).rejects.not.toMatchObject({ message: expect.stringContaining('nobody') });
    });

    it('adds reply cc recipients before saving and maps the meeting field', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        const meeting = { kind: 'request', start: '2026-02-01T10:00:00+01:00', end: null, organizer: { name: 'O', address: 'o@x.de' }, responseStatus: 'notResponded' };
        answer(JSON.stringify({ ...raw, meeting }));
        const summary = await facet().createReplyDraft(ref, { body: 'x', cc: ['c@d.de'] });
        const script = powershellCall()[1][2];
        expect(script.indexOf('AddRecipients $draft $null $in.cc')).toBeGreaterThan(script.indexOf('$fresh.Reply()'));
        expect(script.indexOf('AddRecipients $draft $null $in.cc')).toBeLessThan(script.indexOf('$draft.Save()'));
        expect(summary.meeting).toEqual({ kind: 'request', start: '2026-02-01T10:00:00+01:00', end: null, organizer: { name: 'O', address: 'o@x.de' }, responseStatus: 'notResponded' });
    });

    it('opens fresh items, saves and closes discarding, and reads back before returning', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer(JSON.stringify(raw));
        const summary = await facet().setFlag(ref, { state: 'open', dueDate: '2026-05-01' });
        expect(summary).toMatchObject({ flag: 'open', dueDate: '2026-05-01',         ref: { provider: 'outlook', account: accountHandle('S1'), id: 'm:1' } });
        const script = powershellCall()[1][2];
        expect(script).toContain("Locate $store $in.id");
        expect(script).toMatch(/\$it\.Save\(\)\n\$it\.Close\(1\)\n\$back = Fresh/);
        expect(script).toContain("throw 'PIM:unavailable'");
        expect(JSON.parse(powershellCall()[2].env.JARVIS_PIM_INPUT)).toMatchObject({ op: 'setFlag', flag: 'open', dueDate: '2026-05-01' });
    });

    it('refuses protected mail before opening it and retries a move conflict at most three times', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer('', { code: 1, stderr: 'Exception: PIM:needsUserInteraction' });
        await expect(facet().setRead(ref, true)).rejects.toMatchObject({ code: 'needsUserInteraction' });
        const script = powershellCall()[1][2];
        expect(script).toContain("if (-not $pass) { throw 'PIM:needsUserInteraction' }");
        expect(script.indexOf("StartsWith('s:')) { throw 'PIM:needsUserInteraction' }")).toBeLessThan(script.indexOf('$item = Fresh'));
        execFile.mockReset();
        answer(JSON.stringify(raw));
        await facet().assignScope(ref, 'Proj');
        const move = powershellCall()[1][2];
        expect(move).toMatch(/\$try -lt 4/);
        expect(move).toContain("-notmatch 'changed' -or $try -ge 3");
        expect(move).toContain('Start-Sleep -Milliseconds 500');
        expect(move).toContain('$back = Fresh ([string]$moved.EntryID) $store');
    });

    it('refuses @Inbox and invalid scope names without a process call', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer('{}');
        await expect(facet().assignScope(ref, '@Inbox')).rejects.toMatchObject({ code: 'unsupported' });
        for (const name of ['', '@Inbox', '@Other', 'a/b', 'a\\b']) {
            await expect(facet().ensureScope(name)).rejects.toMatchObject({ code: 'unsupported' });
        }
        expect(execFile).not.toHaveBeenCalled();
    });

    it('reports ensureScope as plain flags and a timeout as possibly applied', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer(JSON.stringify({ account: 'S1', scope: 'Proj', exists: true, created: false }));
        expect(await facet().ensureScope('Proj', { dryRun: true }))
            .toEqual({ account: accountHandle('S1'), scope: 'Proj', exists: true, created: false });
        expect(JSON.parse(powershellCall()[2].env.JARVIS_PIM_INPUT)).toMatchObject({ scope: 'Proj', dryRun: true });
        answer('', { killed: true });
        const { error } = await runIntoLimit(() => facet().setRead(ref, false));
        expect(error).toMatchObject({ code: 'timeout', message: expect.stringContaining('may have been applied') });
    });

    it('matches the list scope against folder names case-insensitively', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer('[]');
        await facet().listMessages({ scope: 'proj', limit: 5 });
        const script = powershellCall()[1][2];
        expect(script).toContain('$f.Name -eq $in.scope');
        expect(script).not.toContain('-ceq');
    });

    it('restores UnRead after Display in the reveal script (REQ_PIM_MAILWRITE AC-7)', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer(JSON.stringify({ revealed: true }));
        await facet().reveal(ref);
        const script = powershellCall()[1][2];
        expect(script.indexOf('$found.Display()')).toBeLessThan(script.indexOf('$again.UnRead = $true'));
    });

    it('rejects every write on a foreign platform and offers the six capabilities but no send or delete', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('linux');
        answer('{}');
        await expect(facet().reveal(ref)).rejects.toMatchObject({ code: 'unavailable' });
        await expect(facet().createReplyDraft(ref, { body: 'x' })).rejects.toMatchObject({ code: 'unavailable' });
        const provider = createOutlookProvider({ mail: true, tasks: false, categories: false }, { warn: () => {} });
        expect(provider.capabilities.mail).toEqual([
            'list', 'get', 'scopes', 'scopeStatus', 'setRead', 'setFlag', 'assignScope', 'ensureScope',             'createReplyDraft', 'createForwardDraft', 'reveal', 'saveAttachment', 'search', 'thread',        ]);
        for (const dir of ['packages/pim-outlook-com/src', 'packages/pim/src']) {
            for (const file of fs.readdirSync(path.join(root, dir)).filter(name => name.endsWith('.ts'))) {
                const text = fs.readFileSync(path.join(root, dir, file), 'utf8');
                // .Send() and sendMail remain forbidden in every file except OutlookCalendarFacet.ts (internal view-only bridge, ADR-1).
                if (file !== 'OutlookCalendarFacet.ts') {
                    expect(text, file).not.toMatch(/\.Send\s*\(|sendMail/);
                }
                if (file === 'TaskService.ts' || (file.startsWith('Outlook') && file.includes('Task')) || file.includes('Categor') || file === 'ITaskProvider.ts' || file === 'OutlookCalendarFacet.ts') { continue; }
                expect(text, file).not.toMatch(/\.Delete\s*\(|\.Remove\s*\(|deleteMessage/);
            }
        }
    });
});
describe('DES_PIM_MAILSKILL: bundled skill', () => {
    const skill = fs.readFileSync(path.join(root, 'packages/pim/skills/jarvis-pim-mail/SKILL.md'), 'utf8');

    it('has frontmatter whose name equals its folder', () => {
        expect(skill).toMatch(/^---\r?\nname: jarvis-pim-mail\r?\n/);
    });

    it('states the boundary and the tool it documents', () => {
        expect(skill).toContain('jarvis_pim_mail');
        expect(skill).toMatch(/never sends|cannot send/i);
    });
});
