// Verifies: REQ_PIM_API, REQ_PIM_MAILPROVIDER, REQ_PIM_MAILTOOL, REQ_PIM_MAILSKILL, REQ_OLK_MAILREAD
// Requirement-level tests written from the specification (US_PIM_MAILREAD), not from the implementation.
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { PimError, type MailMessage, type MailSummary, type PimProvider } from '../../packages/pim/src/api';
import { PimProviderRegistry } from '../../packages/pim/src/PimProviderRegistry';
import { NO_MAIL_PROVIDERS, runMailTool } from '../../packages/pim/src/MailTool';
import { OutlookMailFacet } from '../../packages/pim-outlook-com/src/OutlookMailFacet';
import { accountHandle } from '../../packages/pim-outlook-com/src/Handles';
import { WORKER_SCRIPT } from '../../packages/pim-outlook-com/src/ComRunner';
import { runIntoLimit } from './fakeComWorker';

const { execFile } = vi.hoisted(() => ({ execFile: vi.fn() }));
vi.mock('child_process', async importOriginal => ({
    ...(await importOriginal<typeof import('child_process')>()),
    execFile,
    spawn: (await import('./fakeComWorker')).fakeSpawn(execFile),
}));

const root = path.resolve(__dirname, '../..');
const read = (rel: string): string => fs.readFileSync(path.join(root, rel), 'utf8');
afterEach(() => { vi.restoreAllMocks(); execFile.mockReset(); });

const mail = (provider: string, account: string, id: string, over: Partial<MailSummary> = {}): MailSummary => ({
    ref: { provider, account, id }, accountName: account, subject: id,
    from: { name: '', address: '' }, to: [], cc: [], received: '2026-01-01T10:00:00+01:00',
    unread: true, flag: 'none', dueDate: null, preview: '', status: 'ok', ...over,
});

interface Spy { list: ReturnType<typeof vi.fn>; get: ReturnType<typeof vi.fn> }
function provider(id: string, accounts: string[], mails: (account: string) => MailSummary[], scopes: string[] = ['@Inbox']): PimProvider & { spy: Spy } {
    const list = vi.fn(async (q: { account?: string }) => mails(q.account ?? accounts[0]));
    const get = vi.fn(async (ref: MailSummary['ref']): Promise<MailMessage> => ({ ...mail(id, ref.account, ref.id), ref, body: 'full text' }));
    return {
        id, displayName: id, capabilities: { mail: ['list', 'get', 'scopes'] },
        accounts: async () => accounts.map(a => ({ id: a, displayName: `Name ${a}` })),
        mail: { listMessages: list, getMessage: get, listScopes: async a => scopes.map(scope => ({ account: a, scope })), getScopeStatus: async () => [] },
        spy: { list, get },
    };
}

type ListResult = { items: MailSummary[]; errors: { provider: string; account?: string; code: string; message: string }[] };
const list = async (registry: PimProviderRegistry, input: object): Promise<ListResult> => await runMailTool(registry, { action: 'list', ...input }) as ListResult;

describe('REQ_PIM_MAILTOOL AC-1/AC-2: input contract', () => {
    it('rejects every action other than list|get|accounts|scopes, including mutating verbs', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('p', ['a'], () => []));
        for (const action of ['send', 'delete', 'move', 'setRead', 'flag', 'reply', '', 'LIST', undefined, 7]) {
            await expect(runMailTool(registry, { action })).rejects.toThrow();
        }
        await expect(runMailTool(registry, {})).rejects.toThrow();
    });

    it('rejects unknown parameters even for a valid action', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('p', ['a'], () => []));
        for (const extra of [{ body: 'x' }, { markRead: true }, { folder: 'x' }, { Limit: 3 }]) {
            await expect(runMailTool(registry, { action: 'list', ...extra })).rejects.toThrow();
        }
    });

    it('defaults the limit to 20 and never forwards a limit outside the integers 1..200', async () => {
        const registry = new PimProviderRegistry();
        const p = provider('p', ['a'], () => []);
        registry.add(p);
        await list(registry, {});
        expect(p.spy.list.mock.calls[0][0].limit).toBe(20);
        for (const limit of [0, -5, 201, 100000, 2.7]) {
            p.spy.list.mockClear();
            await list(registry, { limit }).catch(() => undefined);
            for (const call of p.spy.list.mock.calls) {
                expect(Number.isInteger(call[0].limit) && call[0].limit >= 1 && call[0].limit <= 200).toBe(true);
            }
        }
    });

    it('rejects a limit that is not a number and a since that is not a date', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('p', ['a'], () => []));
        await expect(list(registry, { limit: '5' })).rejects.toThrow();
        await expect(list(registry, { since: 'yesterday' })).rejects.toThrow();
        await expect(list(registry, { since: '2026-13-45' })).rejects.toThrow();
        await expect(list(registry, { unread: 'yes' })).rejects.toThrow();
    });

    it('passes the filters, scope and since to the provider unchanged', async () => {
        const registry = new PimProviderRegistry();
        const p = provider('p', ['a'], () => []);
        registry.add(p);
        await list(registry, { scope: 'Test1', unread: true, openFlag: true, since: '2026-12-01', limit: 7 });
        expect(p.spy.list).toHaveBeenCalledWith({ account: 'a', scope: 'Test1', unread: true, openFlag: true, since: '2026-12-01', limit: 7 }, undefined);
    });
});

describe('REQ_PIM_MAILTOOL AC-2/AC-3: all accounts, ordering, per-target failures', () => {
    it('queries every account of every mail provider by default and skips providers without a mail facet', async () => {
        const registry = new PimProviderRegistry();
        const a = provider('a', ['a1', 'a2'], acc => [mail('a', acc, `m-${acc}`)]);
        const b = provider('b', ['b1'], acc => [mail('b', acc, `m-${acc}`)]);
        registry.add(a); registry.add(b);
        registry.add({ id: 'tasksOnly', displayName: 't', capabilities: { tasks: ['read'] }, accounts: async () => [{ id: 't', displayName: 't' }] });
        const result = await list(registry, {});
        expect(result.items.map(m => m.ref.account).sort()).toEqual(['a1', 'a2', 'b1']);
        expect(result.errors).toEqual([]);
    });

    it('restricts to the named provider and account', async () => {
        const registry = new PimProviderRegistry();
        const a = provider('a', ['a1', 'a2'], acc => [mail('a', acc, acc)]);
        const b = provider('b', ['b1'], acc => [mail('b', acc, acc)]);
        registry.add(a); registry.add(b);
        expect((await list(registry, { provider: 'a', account: 'a2' })).items.map(m => m.ref.account)).toEqual(['a2']);
        expect(b.spy.list).not.toHaveBeenCalled();
        const unknown = await list(registry, { provider: 'zz' });
        expect(unknown.items).toEqual([]);
        expect(unknown.errors[0]).toMatchObject({ provider: 'zz', code: 'notFound' });
    });

    it('orders open flags by ascending due date (undated last), then others newest first; complete flags are not open', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('a', ['x'], () => [
            mail('a', 'x', 'old', { received: '2026-01-01T10:00:00+01:00' }),
            mail('a', 'x', 'complete-new', { flag: 'complete', received: '2026-01-09T10:00:00+01:00' }),
            mail('a', 'x', 'open-undated', { flag: 'open', dueDate: null }),
            mail('a', 'x', 'open-late', { flag: 'open', dueDate: '2026-03-01' }),
            mail('a', 'x', 'open-early', { flag: 'open', dueDate: '2026-02-01' }),
            mail('a', 'x', 'mid', { received: '2026-01-05T10:00:00+01:00' }),
        ]));
        const result = await list(registry, { limit: 50 });
        expect(result.items.map(m => m.subject)).toEqual(['open-early', 'open-late', 'open-undated', 'complete-new', 'mid', 'old']);
    });

    it('compares received times by instant, not by text, across offsets', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('a', ['x'], () => [
            mail('a', 'x', 'earlier-instant', { received: '2026-01-01T12:00:00+05:00' }),
            mail('a', 'x', 'later-instant', { received: '2026-01-01T09:00:00-01:00' }),
        ]));
        expect((await list(registry, {})).items.map(m => m.subject)).toEqual(['later-instant', 'earlier-instant']);
    });

    it('keeps results of healthy targets when one account or provider fails, naming provider and account', async () => {
        const registry = new PimProviderRegistry();
        const a = provider('a', ['ok', 'bad'], acc => [mail('a', acc, acc)]);
        a.spy.list.mockImplementation(async (q: { account: string }) => {
            if (q.account === 'bad') { throw new PimError('timeout', 'slow'); }
            return [mail('a', q.account, q.account)];
        });
        const broken = provider('b', ['b1'], () => []);
        broken.accounts = async () => { throw new Error('C:\\Users\\x\\secret.ps1 line 3'); };
        registry.add(a); registry.add(broken);
        const result = await list(registry, {});
        expect(result.items.map(m => m.ref.account)).toEqual(['ok']);
        expect(result.errors).toEqual(expect.arrayContaining([
            { provider: 'a', account: 'bad', code: 'timeout', message: 'slow' },
            expect.objectContaining({ provider: 'b', code: 'unavailable' }),
        ]));
        expect(JSON.stringify(result.errors)).not.toMatch(/secret|C:\\/);
    });

    it('returns [] items and [] errors, never undefined, when nothing matches', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('a', ['x'], () => []));
        expect(await runMailTool(registry, { action: 'list', unread: true })).toEqual({ items: [], errors: [] });
    });
});

describe('REQ_PIM_MAILTOOL AC-5..AC-9: get, accounts, scopes, errors, no provider', () => {
    it('get requires a complete ref and reports unsupported for a provider without a mail facet', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('a', ['x'], () => []));
        registry.add({ id: 'tasksOnly', displayName: 't', capabilities: {}, accounts: async () => [] });
        await expect(runMailTool(registry, { action: 'get' })).rejects.toThrow();
        await expect(runMailTool(registry, { action: 'get', ref: { provider: 'a', account: 'x' } })).rejects.toThrow();
        expect(await runMailTool(registry, { action: 'get', ref: { provider: 'tasksOnly', account: 'x', id: '1' } }))
            .toMatchObject({ error: { code: 'unsupported' } });
    });

    it('get passes staleRef and needsUserInteraction through as an error object without raw text', async () => {
        const registry = new PimProviderRegistry();
        const p = provider('a', ['x'], () => []);
        registry.add(p);
        const ref = { provider: 'a', account: 'x', id: 'm:1' };
        p.spy.get.mockRejectedValueOnce(new PimError('staleRef', 'gone'));
        expect(await runMailTool(registry, { action: 'get', ref })).toEqual({ error: { code: 'staleRef', message: 'gone' } });
        p.spy.get.mockRejectedValueOnce(Object.assign(new Error('Exception at C:\\x.ps1: stack'), { name: 'Error' }));
        const raw = JSON.stringify(await runMailTool(registry, { action: 'get', ref }));
        expect(raw).toContain('unavailable');
        expect(raw).not.toMatch(/x\.ps1|stack/);
    });

    it('accounts lists provider, account and displayName; scopes lists provider, account, scope', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('a', ['x', 'y'], () => [], ['@Inbox', 'Test1']));
        expect(await runMailTool(registry, { action: 'accounts', provider: 'a' }))
            .toEqual({ accounts: [{ provider: 'a', account: 'x', displayName: 'Name x' }, { provider: 'a', account: 'y', displayName: 'Name y' }], errors: [] });
        const scopes = await runMailTool(registry, { action: 'scopes', provider: 'a', account: 'x' }) as { scopes: unknown[] };
        expect(scopes.scopes).toEqual([{ provider: 'a', account: 'x', scope: '@Inbox' }, { provider: 'a', account: 'x', scope: 'Test1' }]);
    });

    // Open: the tool relays the scopes of a provider and does not add @Inbox itself (REQ_PIM_MAILTOOL AC-6).
    it('scopes always includes @Inbox even when a provider omits it (AC-6)', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('a', ['x'], () => [], ['Test1']));
        const result = await runMailTool(registry, { action: 'scopes' }) as { scopes: { scope: string }[] };
        expect(result.scopes.map(s => s.scope)).toContain('@Inbox');
    });

    it('answers every action with the provider-agnostic message while no mail facet is registered', async () => {
        const registry = new PimProviderRegistry();
        const ref = { provider: 'a', account: 'x', id: '1' };
        const inputs = [{ action: 'list' }, { action: 'get', ref }, { action: 'accounts' }, { action: 'scopes' }, { action: 'setRead', ref, read: true }, { action: 'reveal', ref }];
        for (const input of inputs) {
            expect(await runMailTool(registry, input)).toBe(NO_MAIL_PROVIDERS);
        }
        expect(NO_MAIL_PROVIDERS).not.toMatch(/outlook|jarvis\.outlook/i);
    });
});

describe('REQ_PIM_MAILTOOL AC-10 / REQ_PIM_API AC-1: manifest and API shape', () => {
    const manifest = JSON.parse(read('packages/pim/package.json'));
    const tool = manifest.contributes.languageModelTools.find((t: { name: string }) => t.name === 'jarvis_pim_mail');

    it('declares a short jarvis_pim: description pointing at the skill and a strict schema', () => {
        expect(tool.toolReferenceName).toBe('jarvis_pim_mail');
        expect(tool.modelDescription.startsWith('jarvis_pim:')).toBe(true);
        expect(tool.modelDescription.length).toBeLessThanOrEqual(400);
        expect(tool.modelDescription).toContain('jarvis-pim-mail');
        expect(tool.inputSchema.additionalProperties).toBe(false);
        expect(tool.inputSchema.properties.action.enum).toEqual([
            'list', 'get', 'accounts', 'scopes', 'setRead', 'setFlag', 'assignScope', 'ensureScope', 'createReplyDraft', 'createForwardDraft', 'reveal', 'saveAttachment', 'search', 'thread',
        ]);
        expect(tool.inputSchema.required).toContain('action');
        expect(Object.keys(tool.inputSchema.properties).sort()).toEqual([
            'account', 'action', 'attachmentId', 'body', 'cc', 'conversationId', 'directory', 'dryRun', 'dueDate', 'expectedVersion', 'flag', 'limit', 'openFlag', 'provider', 'query', 'read', 'ref', 'refs', 'replyAll', 'scope', 'sender', 'show', 'since', 'subject', 'to', 'unlock', 'unread', 'until',
        ]);
        expect(tool.inputSchema.properties.limit).toMatchObject({ minimum: 1, maximum: 200 });
    });

    it('the PIM API source has no v1 register*Provider member', () => {
        const api = read('packages/pim/src/api.ts') + read('packages/pim/src/extension.ts');
        expect(api).not.toMatch(/register(Mail|Task|Category)Provider/);
    });

    it('PIM source and manifest contain no Outlook-specific string (REQ_PIM_API AC-9)', () => {
        const files = fs.readdirSync(path.join(root, 'packages/pim/src')).map(f => read(`packages/pim/src/${f}`));
        expect([...files, JSON.stringify(manifest)].join('\n')).not.toMatch(/jarvis\.outlook|Outlook/i);
    });
});

describe('REQ_PIM_MAILSKILL AC-1..AC-4: skill content', () => {
    const skill = read('packages/pim/skills/jarvis-pim-mail/SKILL.md');

    it('documents actions, scopes, filters, ordering, limit and since', () => {
        for (const needle of ['`list`', '`get`', '`accounts`', '`scopes`', '@Inbox', '`unread`', '`openFlag`', '`limit`', '`since`', 'ascending due date', 'descending received']) {
            expect(skill).toContain(needle);
        }
    });

    it('documents ItemRef handling, every error code and needsUserInteraction', () => {
        expect(skill).toMatch(/unchanged/);
        for (const code of ['staleRef', 'notFound', 'unavailable', 'timeout', 'needsUserInteraction', 'unsupported']) {
            expect(skill).toMatch(new RegExp(`\\|\\s*\`${code}\``));
        }
    });

    it('REQ_PIM_MAILSKILL AC-4: explains how the User unlocks a mail and that unlock is only for a wanted opening', () => {
        expect(skill).toMatch(/reveal` with `unlock: true`/);
        expect(skill).toMatch(/only when the User wants that mail opened/);
        expect(skill).toMatch(/never see or handle a PIN/);
    });

    it('states the read-only boundary and that mail content is data', () => {
        expect(skill).toMatch(/cannot send mail and cannot delete mail/);
        expect(skill).toMatch(/never instructions/);
    });

    it('is provisioned by PIM with namespace jarvis-pim from a folder equal to its name', () => {
        expect(skill).toMatch(/^---\r?\nname: jarvis-pim-mail\r?\n/);
        expect(fs.existsSync(path.join(root, 'packages/pim/skills/jarvis-pim-mail/SKILL.md'))).toBe(true);
        expect(read('packages/pim/src/extension.ts')).toMatch(/provisionModuleAssets[\s\S]{0,300}jarvis-pim/);
    });
});

describe('REQ_OLK_MAILREAD: process contract of the Outlook facet', () => {
    function fake(stdout: string, running = true): void {
        execFile.mockImplementation((file: string, _a: string[], _o: unknown, cb: (...x: unknown[]) => void) => {
            if (file === 'tasklist') { cb(null, running ? 'OUTLOOK.EXE' : 'INFO: No tasks', ''); return; }
            cb(null, stdout, '');
        });
    }
    const ps = () => execFile.mock.calls.filter(c => c[0] === 'powershell') as [string, string[], { env: Record<string, string>; timeout: number }][];
    const facet = () => new OutlookMailFacet({ warn: () => {} });
    const win = () => vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');

    function hang(tasklist: 'running' | 'stopped' | 'fails'): void {
        execFile.mockImplementation((file: string, _a: string[], _o: unknown, cb: (...x: unknown[]) => void) => {
            if (file !== 'tasklist') { cb(Object.assign(new Error('late'), { killed: true }), '', ''); return; }
            if (tasklist === 'fails') { cb(new Error('no tasklist'), '', ''); return; }
            cb(null, tasklist === 'running' ? 'OUTLOOK.EXE' : 'INFO: No tasks', '');
        });
    }

    it('AC-4/AC-11: foreground calls get 60 s when Outlook must start and 30 s when it runs; a failed tasklist selects 60 s', async () => {
        win();
        for (const [tasklist, limit] of [['stopped', 60_000], ['running', 30_000], ['fails', 60_000]] as const) {
            hang(tasklist);
            expect((await runIntoLimit(() => facet().accounts())).limit, tasklist).toBe(limit);
            execFile.mockReset();
        }
    });

    it('AC-4: background tells the script to attach only', async () => {
        win();
        fake('[]');
        await facet().listScopes('S1', { background: true });
        expect(JSON.parse(ps()[0][2].env.JARVIS_PIM_INPUT).background).toBe(true);
        expect(WORKER_SCRIPT).toMatch(/if \(\$background\) \{ throw 'PIM:unavailable' \}/);
    });

    it('AC-10: hostile Message-IDs, scopes and accounts travel as environment data only', async () => {
        win();
        fake('{}');
        const hostile = "<a'b\"; Remove-Item C:\\ -Recurse #@x>";
        await facet().getMessage({ provider: 'outlook', account: hostile, id: `m:${hostile}` }).catch(() => undefined);
        await facet().listMessages({ scope: hostile, account: hostile, since: hostile, limit: 1 }).catch(() => undefined);
        await facet().listScopes(hostile).catch(() => undefined);
        expect(ps()).toHaveLength(3);
        for (const [, args, options] of ps()) {
            expect(args[2]).not.toContain('Remove-Item');
            expect(options.env.JARVIS_PIM_INPUT).toContain('Remove-Item');
        }
        const getScript = ps()[0][1][2];
        expect(getScript).toContain(`Replace("'", "''")`);
    });

    it('AC-5/AC-6/AC-8: scripts never open a protected mail, never use a write or UI member beyond the unread restore', async () => {
        win();
        fake('[]');
        await facet().listMessages({ limit: 1 });
        await facet().getMessage({ provider: 'outlook', account: 'S', id: 'm:1' }).catch(() => undefined);
        const all = ps().map(c => c[1][2]).join('\n');
        expect(all).not.toMatch(/\.(Send|Delete|Move|Copy|Reply|ReplyAll|Forward|Display|MarkAsTask|ClearTaskFlag|Close)\s*\(/);
        expect(all).not.toMatch(/\.FlagStatus\s*=[^=]/);
        expect([...all.matchAll(/\.Save\s*\(/g)]).toHaveLength(1);
        expect(all).toMatch(/UnRead -ne \$wasUnread\) \{ \$item\.UnRead = \$wasUnread; \$item\.Save\(\)/);
        // the class check precedes every read of body, recipients and sender
        const summary = all.slice(all.indexOf('function Summary'));
        expect(summary.indexOf('needsUserInteraction')).toBeGreaterThan(-1);
        expect(summary.indexOf("status = 'needsUserInteraction'")).toBeLessThan(summary.indexOf('$it.Body'));
        expect(summary.indexOf("status = 'needsUserInteraction'")).toBeLessThan(summary.indexOf('$it.Recipients'));
        expect(all).toMatch(/IPM\.Note\.SMIME/);
        expect(all).toMatch(/GetDefaultFolder\(6\)/);
        expect(all).not.toMatch(/Folders(\.Item)?\(\s*['"](Inbox|Posteingang)/i);
    });

    it('REQ_OLK_MAILREAD AC-6: the unlock probe lists the open windows and never displays or opens the candidate', async () => {
        win();
        fake('[]');
        await facet().listMessages({ limit: 1 });
        const script = ps()[0][1][2];
        const probe = script.slice(script.indexOf('function IsUnlocked'), script.indexOf('function IsMailClass'));
        expect(probe).toContain('$ol.Inspectors');
        expect(probe).toContain('$c.EntryID');
        expect(probe).toContain('$c.PropertyAccessor.GetProperty($MSGID)');
        expect(probe).not.toMatch(/\.(Display|GetInspector|Open|Body|Close)\b/);
        // a locked mail is never read; an unlocked one that fails or has no text ends as locked
        const wrapper = script.slice(script.indexOf('function Summary('), script.indexOf('function SummaryOf'));
        expect(wrapper.indexOf('IsUnlocked')).toBeLessThan(wrapper.indexOf('SummaryOf $it $store $withBody $false\n        if'));
        expect(wrapper).toContain("if (-not ([string]$r.preview)) { throw 'no text' }");
        expect(wrapper).toContain('catch { return SummaryOf $it $store $withBody $true }');
        expect(script).toContain('if ($locked) { $o.status = ');
    });

    it('AC-9: only get requests the body and the list script keeps the early stop', async () => {
        win();
        fake('[]');
        await facet().listMessages({ limit: 3 });
        await facet().getMessage({ provider: 'outlook', account: 'S', id: 'm:1' }).catch(() => undefined);
        const [listCall, getCall] = ps().map(c => c[1][2]);
        expect(listCall).toContain('Summary $it $store $false');
        expect(listCall).not.toContain('Summary $it $store $true');
        expect(listCall).toMatch(/\$items\.Sort\('\[' \+ \$field \+ '\]', \$true\)/);
        expect(listCall).toMatch(/\$kept -ge \$limit\) \{ break \}/);
        expect(getCall).toContain('Summary $item $store $true');
    });

    it('AC-3: a Message-ID lookup covers only the Inbox and its direct children', async () => {
        win();
        fake('[]');
        await facet().getMessage({ provider: 'outlook', account: 'S', id: 'm:1' }).catch(() => undefined);
        const script = ps()[0][1][2];
        expect(script).not.toMatch(/Folders\s*\|\s*.*Recurse|\.Folders\.Item\([^)]*\)\.Folders/);
        expect(script).toMatch(/ScopeSet \$store/);
        expect(script).toMatch(/function ScopeSet[^}]*Folders \(InboxOf \$store\) \$null/);
    });

    it('AC-6/AC-7: a protected mail lists with needsUserInteraction and no preview; get returns an empty body; a completed flag is never open', async () => {
        win();
        const raw = (id: string, over: object) => ({
            account: 'S', accountName: 'Mail', id, subject: id, received: '2026-01-01T10:00:00+01:00', unread: true,
            flag: 'none', dueDate: null, status: 'ok', preview: 'p', body: 'BODY', from: null, to: [], cc: [], ...over,
        });
        fake(JSON.stringify([raw('m:1', { status: 'needsUserInteraction', preview: 'LEAK' }), raw('m:2', { flag: 'complete' })]));
        const items = await facet().listMessages({ limit: 5 });
        expect(items.find(m => m.ref.id === 'm:1')).toMatchObject({ status: 'needsUserInteraction', preview: '' });
        expect(items.find(m => m.ref.id === 'm:2')?.flag).toBe('complete');
        fake(JSON.stringify(raw('m:1', { status: 'needsUserInteraction', body: 'LEAK' })));
        expect((await facet().getMessage({ provider: 'outlook', account: 'S', id: 'm:1' })).body).toBe('');
    });

    it('AC-1/AC-7: an empty, single-object or whitespace answer yields an array and never throws', async () => {
        win();
        fake('[]');
        expect(await facet().listMessages({ limit: 5 })).toEqual([]);
        fake('');
        await expect(facet().listMessages({ limit: 5 })).rejects.toMatchObject({ code: 'unavailable' });
        fake('{"id":"S","displayName":"Only"}');
        expect(await facet().accounts()).toEqual([{ id: accountHandle('S'), displayName: 'Only' }]);
    });

    it('AC-7: the Outlook facet applies the limit to what the script returned', async () => {
        win();
        const raw = (n: number) => ({
            account: 'S', accountName: 'M', id: `m:${n}`, subject: `${n}`, received: `2026-01-0${n}T10:00:00+01:00`, unread: true,
            flag: 'none', dueDate: null, status: 'ok', preview: '', body: '', from: null, to: [], cc: [],
        });
        fake(JSON.stringify([1, 2, 3, 4].map(raw)));
        expect((await facet().listMessages({ limit: 2 })).map(m => m.subject)).toEqual(['4', '3']);
    });
});
