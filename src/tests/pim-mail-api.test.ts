// Verifies: REQ_PIM_API, REQ_PIM_MAILPROVIDER, REQ_PIM_MAILTOOL, REQ_PIM_MAILSKILL, REQ_OLK_MAILREAD
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { PimError, type MailSummary, type PimProvider } from '../../packages/pim/src/api';
import { PimProviderRegistry } from '../../packages/pim/src/PimProviderRegistry';
import { NO_MAIL_PROVIDERS, runMailTool } from '../../packages/pim/src/MailTool';
import { OutlookMailFacet } from '../../packages/pim-outlook-com/src/OutlookMailFacet';

const { execFile } = vi.hoisted(() => ({ execFile: vi.fn() }));
vi.mock('child_process', async importOriginal => ({
    ...(await importOriginal<typeof import('child_process')>()),
    execFile,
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

describe('SPEC_PIM_API: provider registry guard', () => {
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

describe('SPEC_PIM_MAILTOOL: runMailTool', () => {
    it('answers informationally without a mail provider and rejects unknown input', async () => {
        const registry = new PimProviderRegistry();
        expect(await runMailTool(registry, { action: 'list' })).toBe(NO_MAIL_PROVIDERS);
        await expect(runMailTool(registry, { action: 'send' })).rejects.toThrow(/Unknown action/);
        await expect(runMailTool(registry, { action: 'list', to: 'x' })).rejects.toThrow(/Unknown parameter/);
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

describe('SPEC_OLK_MAILREAD: Outlook mail facet process calls', () => {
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
        expect(options.timeout).toBe(30_000);
        expect(args[2]).not.toMatch(/\.(Send|Delete|Move|Reply|Forward)\b/);
    });

    it('maps script markers, timeouts and a foreign platform to PimError codes', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        const facet = new OutlookMailFacet({ warn: () => {} });
        answer('', { code: 1, stderr: "Exception: PIM:staleRef\nat C:\\x" });
        await expect(facet.getMessage({ provider: 'outlook', account: 's', id: 'm:1' })).rejects.toMatchObject({ code: 'staleRef' });
        answer('', { killed: true });
        await expect(facet.accounts()).rejects.toMatchObject({ code: 'timeout' });
        answer('', { code: 1, stderr: 'secret detail' });
        const err = await facet.accounts().catch(e => e);
        expect(err.code).toBe('unavailable');
        expect(err.message).not.toContain('secret');
        vi.spyOn(process, 'platform', 'get').mockReturnValue('linux');
        await expect(facet.accounts()).rejects.toMatchObject({ code: 'unavailable' });
    });

    it('background calls use the 60 s budget and skip the process check', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer('[]');
        await new OutlookMailFacet({ warn: () => {} }).accounts({ background: true });
        expect(execFile.mock.calls.some(call => call[0] === 'tasklist')).toBe(false);
        expect(powershellCall()[2].timeout).toBe(60_000);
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
        expect(list[0].ref).toEqual({ provider: 'outlook', account: 'S1', id: 'm:3' });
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

describe('SPEC_PIM_MAILSKILL: bundled skill', () => {
    const skill = fs.readFileSync(path.join(root, 'packages/pim/skills/jarvis-pim-mail/SKILL.md'), 'utf8');

    it('has frontmatter whose name equals its folder', () => {
        expect(skill).toMatch(/^---\r?\nname: jarvis-pim-mail\r?\n/);
    });

    it('states the read-only boundary and the tool it documents', () => {
        expect(skill).toContain('jarvis_pim_mail');
        expect(skill).toMatch(/read-only/i);
    });
});
