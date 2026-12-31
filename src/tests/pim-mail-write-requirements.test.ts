// Verifies: REQ_PIM_MAILWRITE, REQ_PIM_MAILTOOL AC-1/AC-11..AC-14, REQ_OLK_MAILWRITE
// Requirement-level tests written from the specification (US_PIM_MAILWRITE), not from the implementation.
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { PimError, type ItemRef, type MailSummary, type PimProvider } from '../../packages/pim/src/api';
import type { MailFacet } from '../../packages/pim/src/MailFacet';
import { PimProviderRegistry } from '../../packages/pim/src/PimProviderRegistry';
import { runMailTool } from '../../packages/pim/src/MailTool';
import { OutlookMailFacet } from '../../packages/pim-outlook-com/src/OutlookMailFacet';
import { runIntoLimit } from './fakeComWorker';
import { replies } from './mailReplyIntake';
import { replyProposalVersion } from '../../packages/pim/src/MailReplyStore';

const { execFile } = vi.hoisted(() => ({ execFile: vi.fn() }));
vi.mock('child_process', async importOriginal => ({
    ...(await importOriginal<typeof import('child_process')>()),
    execFile,
    spawn: (await import('./fakeComWorker')).fakeSpawn(execFile),
}));

const root = path.resolve(__dirname, '../..');
const read = (rel: string): string => fs.readFileSync(path.join(root, rel), 'utf8');
afterEach(() => { vi.restoreAllMocks(); execFile.mockReset(); });

const ref = (provider = 'p'): ItemRef => ({ provider, account: 'a', id: 'm:1' });
const summary = (over: Partial<MailSummary> = {}): MailSummary => ({
    ref: ref(), accountName: 'a', subject: 's', from: { name: '', address: '' }, to: [], cc: [],
    received: '2026-01-01T10:00:00+01:00', unread: true, flag: 'none', dueDate: null, preview: '', status: 'ok', ...over,
});

const WRITES = ['setRead', 'setFlag', 'assignScope', 'ensureScope', 'createReplyDraft', 'createForwardDraft', 'reveal'] as const;
const VALID: Record<string, Record<string, unknown>> = {
    setRead: { ref: ref(), read: true },
    setFlag: { ref: ref(), flag: 'open', dueDate: '2026-12-24' },
    assignScope: { ref: ref(), scope: 'Test1' },
    ensureScope: { scope: 'Test1', provider: 'p', account: 'a', dryRun: true },
    createReplyDraft: { ref: ref(), body: 'Thanks', replyAll: true },
    createForwardDraft: { ref: ref(), to: ['a@b.de'], cc: ['c@d.de'], body: 'FYI' },
    reveal: { ref: ref(), unlock: false },
};

function writer(id: string, capabilities: string[] = [...WRITES]): PimProvider & { calls: Record<string, ReturnType<typeof vi.fn>> } {
    const calls = Object.fromEntries(WRITES.map(name => [name, vi.fn(async () => name === 'reveal' ? undefined : name === 'ensureScope'
        ? { account: 'a', scope: 'Test1', exists: false, created: true } : summary({ ref: ref(id) }))]));
    const mail = {
        listMessages: vi.fn(async () => []), getMessage: vi.fn(async () => summary({ ref: ref(id) })),
        listScopes: async () => [], getScopeStatus: async () => [], ...calls,
    } as unknown as MailFacet;
    return { id, displayName: id, capabilities: { mail: ['list', 'get', 'scopes', ...capabilities] }, accounts: async () => [{ id: 'a', displayName: 'A' }], mail, calls } as never;
}
const registryOf = (...providers: PimProvider[]): PimProviderRegistry => {
    const registry = new PimProviderRegistry();
    providers.forEach(provider => registry.add(provider));
    return registry;
};
const noCalls = (p: ReturnType<typeof writer>): boolean => Object.values(p.calls).every(fn => fn.mock.calls.length === 0);

describe('REQ_PIM_MAILTOOL AC-1: parameters belong to their action', () => {
    it('rejects, for every write action, each parameter of any other action', async () => {
        const p = writer('p');
        const registry = registryOf(p);
        const foreign: Record<string, unknown> = {
            read: true, flag: 'open', dueDate: '2026-12-24', scope: 'x', body: 'b', replyAll: true, dryRun: true, unlock: true,
            ref: ref(), provider: 'p', account: 'a', unread: true, openFlag: true, since: '2026-01-01', limit: 5,
        };
        for (const action of WRITES) {
            for (const key of Object.keys(foreign)) {
                if (key in VALID[action]) { continue; }
                await expect(runMailTool(registry, { action, ...VALID[action], [key]: foreign[key] }), `${action} + ${key}`).rejects.toThrow();
            }
        }
        expect(noCalls(p)).toBe(true);
    });

    it('rejects write parameters on the read actions', async () => {
        const registry = registryOf(writer('p'));
        for (const action of ['list', 'get', 'accounts', 'scopes']) {
            for (const extra of [{ read: true }, { flag: 'open' }, { body: 'x' }, { replyAll: true }, { dryRun: true }]) {
                await expect(runMailTool(registry, { action, ref: ref(), ...extra }), `${action} ${Object.keys(extra)}`).rejects.toThrow();
            }
        }
    });
});

describe('REQ_PIM_MAILTOOL AC-11: write parameters are validated before any provider is called', () => {
    const bad: [string, Record<string, unknown>, RegExp][] = [
        ['setRead without read', { action: 'setRead', ref: ref() }, /read/],
        ['setRead read as string', { action: 'setRead', ref: ref(), read: 'true' }, /read/],
        ['setRead without ref', { action: 'setRead', read: true }, /ref/],
        ['setRead ref without id', { action: 'setRead', ref: { provider: 'p', account: 'a' }, read: true }, /ref/],
        ['setFlag without flag', { action: 'setFlag', ref: ref() }, /flag/],
        ['setFlag unknown state', { action: 'setFlag', ref: ref(), flag: 'done' }, /flag/],
        ['dueDate with complete', { action: 'setFlag', ref: ref(), flag: 'complete', dueDate: '2026-12-24' }, /dueDate/],
        ['dueDate with clear', { action: 'setFlag', ref: ref(), flag: 'clear', dueDate: '2026-12-24' }, /dueDate/],
        ['dueDate not ISO', { action: 'setFlag', ref: ref(), flag: 'open', dueDate: '24.12.2026' }, /dueDate/],
        ['dueDate with time', { action: 'setFlag', ref: ref(), flag: 'open', dueDate: '2026-12-24T10:00:00Z' }, /dueDate/],
        ['dueDate month 13', { action: 'setFlag', ref: ref(), flag: 'open', dueDate: '2026-13-01' }, /dueDate/],
        ['dueDate number', { action: 'setFlag', ref: ref(), flag: 'open', dueDate: 20261224 }, /dueDate/],
        ['assignScope @Inbox', { action: 'assignScope', ref: ref(), scope: '@Inbox' }, /scope/],
        ['assignScope empty scope', { action: 'assignScope', ref: ref(), scope: '' }, /scope/],
        ['assignScope without scope', { action: 'assignScope', ref: ref() }, /scope/],
        ['ensureScope without scope', { action: 'ensureScope' }, /scope/],
        ['ensureScope dryRun as string', { action: 'ensureScope', scope: 'T', dryRun: 'yes' }, /dryRun/],
        ['reply without body', { action: 'createReplyDraft', ref: ref() }, /body/],
        ['reply empty body', { action: 'createReplyDraft', ref: ref(), body: '' }, /body/],
        ['reply body 20001 characters', { action: 'createReplyDraft', ref: ref(), body: 'x'.repeat(20001) }, /body/],
        ['reply body not text', { action: 'createReplyDraft', ref: ref(), body: 5 }, /body/],
        ['reply replyAll as string', { action: 'createReplyDraft', ref: ref(), body: 'x', replyAll: 'yes' }, /replyAll/],
        ['reveal without ref', { action: 'reveal' }, /ref/],
        ['reveal unlock as string', { action: 'reveal', ref: ref(), unlock: 'true' }, /unlock/],
    ];
    for (const [title, input, name] of bad) {
        it(`rejects ${title} naming the parameter`, async () => {
            const p = writer('p');
            await expect(runMailTool(registryOf(p), input)).rejects.toThrow(name);
            expect(noCalls(p)).toBe(true);
        });
    }

    it('rejects a calendar-impossible dueDate', async () => {
        for (const dueDate of ['2026-02-30', '2026-02-29', '2026-04-31']) {
            const p = writer('p');
            await expect(runMailTool(registryOf(p), { action: 'setFlag', ref: ref(), flag: 'open', dueDate }), dueDate).rejects.toThrow(/dueDate/);
            expect(noCalls(p), dueDate).toBe(true);
        }
    });

    it('accepts the boundary values and forwards them unchanged', async () => {
        const p = writer('p');
        const registry = registryOf(p);
        const intake = replies();
        await runMailTool(registry, { action: 'createReplyDraft', ref: ref(), body: 'x'.repeat(20000) }, { replies: intake });
        expect(intake.store.list()[0].draftText).toHaveLength(20000);
        await runMailTool(registry, {
            action: 'createReplyDraft', ref: ref(), body: 'x', expectedVersion: replyProposalVersion(intake.store.list()[0]),
        }, { replies: intake });
        await runMailTool(registry, { action: 'setFlag', ref: ref(), flag: 'open', dueDate: '2028-02-29' });
        await runMailTool(registry, { action: 'setFlag', ref: ref(), flag: 'open' });
        expect(intake.store.list()[0].draftText).toBe('x');
        expect(p.calls.createReplyDraft).not.toHaveBeenCalled();
        expect(p.calls.setFlag.mock.calls[0][1]).toEqual({ state: 'open', dueDate: '2028-02-29' });
        expect(p.calls.setFlag.mock.calls[1][1]).toEqual({ state: 'open' });
    });
});

describe('REQ_PIM_MAILTOOL AC-12/AC-13: routing and results', () => {
    it('routes a ref action to ref.provider only and never calls a list operation', async () => {
        const one = writer('one');
        const two = writer('two');
        const registry = registryOf(one, two);
        const result = await runMailTool(registry, { action: 'setRead', ref: ref('two'), read: false }) as { item: MailSummary };
        expect(two.calls.setRead).toHaveBeenCalledTimes(1);
        expect(noCalls(one)).toBe(true);
        expect(result.item.ref.provider).toBe('two');
        expect((one.mail!.listMessages as ReturnType<typeof vi.fn>)).not.toHaveBeenCalled();
    });

    it('answers an unknown ref provider with a notFound error object, not an exception', async () => {
        const registry = registryOf(writer('p'));
        for (const action of ['setRead', 'setFlag', 'assignScope', 'createReplyDraft', 'reveal']) {
            const input = { action, ...VALID[action], ref: ref('ghost') };
            const result = await runMailTool(registry, input) as { error: { code: string } };
            expect(result.error.code, action).toBe('notFound');
        }
    });

    it('routes ensureScope by provider, the only provider, and demands provider when several exist', async () => {
        const one = writer('one');
        const two = writer('two');
        await runMailTool(registryOf(one), { action: 'ensureScope', scope: 'T' });
        expect(one.calls.ensureScope.mock.calls[0][0]).toBe('T');
        await expect(runMailTool(registryOf(writer('x'), writer('y')), { action: 'ensureScope', scope: 'T' })).rejects.toThrow(/provider/);
        await runMailTool(registryOf(one, two), { action: 'ensureScope', scope: 'T', provider: 'two' });
        expect(two.calls.ensureScope).toHaveBeenCalledTimes(1);
        const ghost = await runMailTool(registryOf(one), { action: 'ensureScope', scope: 'T', provider: 'ghost' }) as { results: unknown[]; errors: Array<{ provider: string; code: string }> };
        expect(ghost.results).toEqual([]);
        expect(ghost.errors[0]).toMatchObject({ provider: 'ghost', code: 'notFound' });
    });

    it('enumerates all accounts sequentially when account is omitted and forwards account and dryRun when given', async () => {
        const order: string[] = [];
        let active = 0;
        let maxActive = 0;
        const ensureScope = vi.fn(async (scope: string, params: { account?: string; dryRun?: boolean }) => {
            active++;
            maxActive = Math.max(maxActive, active);
            order.push(`start:${params.account}`);
            await new Promise(resolve => setTimeout(resolve, 5));
            order.push(`end:${params.account}`);
            active--;
            if (params.account === 'b') { throw new PimError('notFound', 'missing store'); }
            return { account: params.account!, scope, exists: params.account === 'a', created: params.account === 'c' && !params.dryRun };
        });
        const p = {
            id: 'p', displayName: 'p',
            capabilities: { mail: ['list', 'get', 'scopes', 'ensureScope'] },
            accounts: vi.fn(async () => [{ id: 'a', displayName: 'A' }, { id: 'b', displayName: 'B' }, { id: 'c', displayName: 'C' }]),
            mail: { listMessages: vi.fn(async () => []), getMessage: vi.fn(), listScopes: async () => [], getScopeStatus: async () => [], ensureScope },
        } as unknown as PimProvider;
        const registry = registryOf(p);

        const all = await runMailTool(registry, { action: 'ensureScope', scope: 'Jarvis' });
        expect(maxActive).toBe(1);
        expect(order).toEqual(['start:a', 'end:a', 'start:b', 'end:b', 'start:c', 'end:c']);
        expect(all).toEqual({
            results: [
                { provider: 'p', account: 'a', scope: 'Jarvis', exists: true, created: false },
                { provider: 'p', account: 'c', scope: 'Jarvis', exists: false, created: true },
            ],
            errors: [{ provider: 'p', account: 'b', code: 'notFound', message: 'missing store' }],
        });

        p.accounts = vi.fn(async () => { throw new Error('should not list'); });
        const single = await runMailTool(registry, { action: 'ensureScope', scope: 'Jarvis', account: 'c', dryRun: true });
        expect(p.accounts).not.toHaveBeenCalled();
        expect(single).toEqual({
            results: [{ provider: 'p', account: 'c', scope: 'Jarvis', exists: false, created: false }],
        });
        expect(ensureScope.mock.calls[3][1]).toEqual({ account: 'c', dryRun: true });

        p.accounts = vi.fn(async () => { throw new PimError('unavailable', 'down'); });
        expect(await runMailTool(registry, { action: 'ensureScope', scope: 'Jarvis' })).toEqual({
            results: [],
            errors: [{ provider: 'p', code: 'unavailable', message: 'down' }],
        });
    });

    it('returns the fields of AC-13 and a plain failure object without raw provider text', async () => {
        const p = writer('p');
        const registry = registryOf(p);
        expect(await runMailTool(registry, { action: 'ensureScope', scope: 'T' })).toEqual({
            results: [{ provider: 'p', account: 'a', scope: 'Test1', exists: false, created: true }],
        });
        expect(await runMailTool(registry, { action: 'reveal', ref: ref() })).toEqual({ revealed: true });
        for (const action of ['setRead', 'setFlag', 'assignScope']) {
            const result = await runMailTool(registry, { action, ...VALID[action] }) as { item: MailSummary };
            expect(result.item.ref, action).toBeDefined();
        }
        const reply = await runMailTool(registry, { action: 'createReplyDraft', ...VALID.createReplyDraft }, { replies: replies() });
        expect(reply).toEqual({ proposal: {
            id: expect.any(String), originalRef: ref(), subject: 's', scope: 'Proj',
            replyAll: true, cc: [], storedOnly: true, version: expect.stringMatching(/^[0-9a-f]{16}$/),
        } });
        p.calls.setRead.mockRejectedValue(new Error('C:\\Users\\secret\\stack'));
        const failed = await runMailTool(registry, { action: 'setRead', ...VALID.setRead }) as { error: { code: string; message: string } };
        expect(failed.error.code).toBe('unavailable');
        expect(JSON.stringify(failed)).not.toContain('secret');
        p.calls.assignScope.mockRejectedValue(new PimError('notFound', 'no such scope'));
        const missing = await runMailTool(registry, { action: 'assignScope', ...VALID.assignScope }) as { error: { code: string } };
        expect(missing.error.code).toBe('notFound');
    });

    it('forwards unlock to reveal only as given, false by default', async () => {
        const p = writer('p');
        const registry = registryOf(p);
        await runMailTool(registry, { action: 'reveal', ref: ref() });
        await runMailTool(registry, { action: 'reveal', ref: ref(), unlock: true });
        expect(p.calls.reveal.mock.calls.map(c => c[1])).toEqual([{ unlock: false }, { unlock: true }]);
    });

    it('answers unsupported for an operation the provider does not list, and never calls it', async () => {
        const p = writer('p', ['setRead']);
        const registry = registryOf(p);
        for (const action of ['setFlag', 'assignScope', 'createReplyDraft', 'reveal']) {
            const result = await runMailTool(registry, { action, ...VALID[action] }) as { error: { code: string } };
            expect(result.error.code, action).toBe('unsupported');
        }
        const unsupportedEnsure = await runMailTool(registry, { action: 'ensureScope', ...VALID.ensureScope }) as {
            results: unknown[]; errors: Array<{ provider: string; account?: string; code: string }>;
        };
        expect(unsupportedEnsure.results).toEqual([]);
        expect(unsupportedEnsure.errors[0]).toMatchObject({ provider: 'p', account: 'a', code: 'unsupported' });
        expect(p.calls.ensureScope).not.toHaveBeenCalled();
        expect(p.calls.setFlag).not.toHaveBeenCalled();
        const ok = await runMailTool(registry, { action: 'setRead', ...VALID.setRead }) as { item: unknown };
        expect(ok.item).toBeDefined();
    });
});

describe('REQ_PIM_MAILTOOL AC-14 / REQ_PIM_MAILWRITE: no send and no delete anywhere', () => {
    const manifest = JSON.parse(read('packages/pim/package.json')).contributes.languageModelTools
        .find((tool: { name: string }) => tool.name === 'jarvis_pim_mail');

    it('offers exactly the eleven actions and no parameter that could send or delete a mail', () => {
        expect(manifest.inputSchema.properties.action.enum).toEqual(
            ['list', 'get', 'accounts', 'scopes', ...WRITES, 'saveAttachment', 'search', 'thread']);
        expect(manifest.inputSchema.additionalProperties).toBe(false);
        const names = Object.keys(manifest.inputSchema.properties).join(' ').toLowerCase();
        expect(names).not.toMatch(/send(?!er)|delete|remove|recipient|attach\b|draftid/);
        // `subject` and `sender` are only search filters of the read action `search`; no write action takes them.
        expect(names).toMatch(/\bsubject\b/);
        expect(manifest.inputSchema.properties.body).toMatchObject({ minLength: 1, maxLength: 20000 });
        expect(manifest.inputSchema.properties.limit).toMatchObject({ minimum: 1, maximum: 200 });
    });

    it('describes drafts only and never-send in a short model description', () => {
        expect(manifest.modelDescription.startsWith('jarvis_pim:')).toBe(true);
        expect(manifest.modelDescription).toMatch(/draft/i);
        expect(manifest.modelDescription).toMatch(/never sends or deletes/i);
        expect(manifest.modelDescription).toMatch(/jarvis-pim-mail/);
        expect(manifest.modelDescription.length).toBeLessThan(600);
    });

    it('contains no send, delete or remove call in the mail facet, tool and Outlook provider sources', () => {
        for (const file of ['packages/pim/src/MailFacet.ts', 'packages/pim/src/MailTool.ts', 'packages/pim-outlook-com/src/OutlookMailFacet.ts']) {
            const source = read(file);
            expect(source, file).not.toMatch(/\.(Send|Delete|Remove|RemoveAll)\s*\(/);
            expect(source, file).not.toMatch(/\b(send|delete|remove)(Mail|Message|Item|Draft|Scope|Folder)\w*\s*[(?:]/i);
            expect(source, file).not.toMatch(/Move\(\s*\$?.*Deleted/i);
        }
    });

    it('lets the skill state the boundary and every action', () => {
        const skill = read('packages/pim/skills/jarvis-pim-mail/SKILL.md');
        for (const action of WRITES) { expect(skill, action).toContain(`\`${action}\``); }
        expect(skill).toMatch(/cannot send mail and cannot delete mail/);
        expect(skill).toMatch(/draft/);
        expect(skill).toMatch(/staleRef|old `ref` may be stale/);
    });
});

describe('REQ_OLK_MAILWRITE: Outlook facet process calls', () => {
    const raw = { account: 'S1', accountName: 'Mail', id: 'm:1', subject: 's', received: '2026-01-01T10:00:00+01:00', unread: false, flag: 'none', dueDate: null, status: 'ok', preview: '', body: '', from: null, to: [], cc: [] };
    const target = { provider: 'outlook', account: 'S1', id: 'm:1' };
    function answer(stdout: string, error?: Record<string, unknown>) {
        execFile.mockImplementation((file: string, _a: string[], _o: unknown, cb: (...x: unknown[]) => void) => {
            if (file === 'tasklist') { cb(null, 'OUTLOOK.EXE', ''); return; }
            cb(error ? Object.assign(new Error('failed'), error) : null, stdout, (error?.stderr as string) ?? '');
        });
    }
    const facet = () => new OutlookMailFacet({ warn: () => {} });
    const call = (name: (typeof WRITES)[number]): Promise<unknown> => {
        const f = facet();
        switch (name) {
            case 'setRead': return f.setRead(target, true);
            case 'setFlag': return f.setFlag(target, { state: 'complete' });
            case 'assignScope': return f.assignScope(target, 'Test1');
            case 'ensureScope': return f.ensureScope('Test1', {});
            case 'createReplyDraft': return f.createReplyDraft(target, { body: 'x' });
            default: return f.reveal(target);
        }
    };
    const powershell = () => execFile.mock.calls.filter(c => c[0] === 'powershell') as [string, string[], { env: Record<string, string>; timeout: number }][];

    it('says for each of the six operations that a timeout may have applied the change', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer('', { killed: true });
        for (const name of WRITES) {
            const { error } = await runIntoLimit(() => call(name));
            expect(error, name).toMatchObject({ code: 'timeout', message: expect.stringMatching(/may have been applied/) });
        }
    });

    it('does not claim an applied change for other failures and hides raw output', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        for (const [marker, code] of [['PIM:staleRef', 'staleRef'], ['PIM:notFound', 'notFound'], ['PIM:needsUserInteraction', 'needsUserInteraction'], ['PIM:unavailable', 'unavailable']]) {
            answer('', { code: 1, stderr: `Exception: ${marker}\nat C:\\private\\path` });
            for (const name of WRITES) {
                const err = await call(name).catch(e => e);
                expect(err.code, `${name} ${marker}`).toBe(code);
                expect(err.message).not.toMatch(/private|applied/);
            }
        }
    });

    it('lets only reveal pass a locked protected mail, and only with unlock (REQ_OLK_MAILWRITE AC-8)', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer(JSON.stringify(raw));
        const f = facet();
        await f.reveal(target);
        await f.reveal(target, { unlock: true });
        await f.setRead(target, true);
        const [plain, unlocked, other] = powershell();
        expect(JSON.parse(plain[2].env.JARVIS_PIM_INPUT)).toMatchObject({ unlock: false });
        expect(JSON.parse(unlocked[2].env.JARVIS_PIM_INPUT)).toMatchObject({ unlock: true });
        expect(JSON.parse(other[2].env.JARVIS_PIM_INPUT)).not.toHaveProperty('unlock');
        expect(plain[1][2]).toContain("Locate $store $in.id 'reveal'");
        expect(plain[1][2]).toContain('([bool]$in.unlock) -or (IsUnlocked $item)');
        expect(other[1][2]).toContain('$found = Locate $store $in.id\n');
    });

    it('tells that the unlock dialog may still be open when reveal with unlock times out', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer('', { killed: true });
        const unlock = await runIntoLimit(() => facet().reveal(target, { unlock: true }));
        expect(unlock.error).toMatchObject({ code: 'timeout', message: expect.stringMatching(/dialog may still be open/) });
        const plain = await runIntoLimit(() => facet().reveal(target));
        expect(plain.error.message).not.toMatch(/dialog/);
    });

    it('fails every write on a foreign platform without starting a process', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('linux');
        answer('[]');
        for (const name of WRITES) { await expect(call(name), name).rejects.toMatchObject({ code: 'unavailable' }); }
        expect(powershell()).toHaveLength(0);
    });

    it('passes every input of every write as data and keeps hostile text out of the script', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer(JSON.stringify(raw));
        const evil = "'; Remove-Item C:\\x -Recurse; $(calc) `\"";
        const f = facet();
        const hostile = { provider: 'outlook', account: evil, id: `m:${evil}` };
        await f.setRead(hostile, false).catch(() => undefined);
        await f.setFlag(hostile, { state: 'open', dueDate: '2026-12-24' }).catch(() => undefined);
        await f.assignScope(hostile, evil).catch(() => undefined);
        await f.createReplyDraft(hostile, { body: evil }).catch(() => undefined);
        await f.reveal(hostile).catch(() => undefined);
        answer(JSON.stringify({ account: 'S1', scope: evil, exists: false, created: false }));
        await f.ensureScope(evil.replace(/[\\/@]/g, ''), { dryRun: true });
        const calls = powershell();
        expect(calls).toHaveLength(6);
        for (const [, args, options] of calls) {
            expect(args[2]).not.toContain('Remove-Item');
            expect(args[2]).not.toContain('calc');
            expect(options.env.JARVIS_PIM_INPUT).toContain('Remove-Item');
        }
    });

    it('keeps each script to the one change it is named for', () => {
        const source = read('packages/pim-outlook-com/src/OutlookMailFacet.ts');
        const script = (name: string): string => source.slice(source.indexOf(`const ${name} =`), source.indexOf('`;', source.indexOf(`const ${name} =`)));
        const mutating = /\.(Move|Add|Reply|ReplyAll|Display|Delete|Send)\(|\.UnRead\s*=|\.FlagStatus\s*=|ClearTaskFlag|\.Save\(\)/;
        expect(script('PROPERTY_SCRIPT')).not.toMatch(/\.(Move|Add|Reply|ReplyAll|Display|Delete|Send)\(/);
        expect(script('ASSIGN_SCRIPT')).not.toMatch(/\.(Add|Reply|ReplyAll|Display|Delete|Send)\(|\.FlagStatus\s*=|ClearTaskFlag|\.Body\s*=/);
        expect(script('ENSURE_SCRIPT')).not.toMatch(/\.(Move|Reply|ReplyAll|Display|Delete|Send)\(|\.UnRead\s*=|\.FlagStatus\s*=|\.Save\(\)/);
        expect(script('REPLY_SCRIPT')).not.toMatch(/\.(Move|Display|Delete|Send)\(|\.FlagStatus\s*=|ClearTaskFlag/);
        // reveal may only restore UnRead after Display marked the mail read
        expect(script('REVEAL_SCRIPT')).not.toMatch(/\.(Move|Add|Reply|ReplyAll|Delete|Send)\(|\.FlagStatus\s*=|ClearTaskFlag/);
        for (const read of ['LIST_SCRIPT', 'SCOPES_SCRIPT', 'ACCOUNTS_SCRIPT']) {
            expect(script(read), read).not.toMatch(mutating);
        }
    });

    it('never closes an item with save or prompt (olDiscard = 1 only)', () => {
        const source = read('packages/pim-outlook-com/src/OutlookMailFacet.ts');
        expect(source).not.toMatch(/\.Close\((0|2)\)/);
    });
});

describe('REQ_PIM_MAILTOOL AC-20..22 / DES_PIM_MAILTOOL AC-16..20: batch with refs', () => {
    const refs = (...ids: string[]): ItemRef[] => ids.map(id => ({ provider: 'p', account: 'a', id }));

    it('rejects an invalid refs naming the parameter and calls no provider', async () => {
        const p = writer('p');
        const registry = registryOf(p);
        const entry = ref();
        const bad: [string, Record<string, unknown>, RegExp][] = [
            ['both', { ref: entry, refs: [entry] }, /ref/],
            ['neither', {}, /ref/],
            ['empty', { refs: [] }, /refs/],
            ['51 entries', { refs: Array.from({ length: 51 }, (_, i) => ({ ...entry, id: `m:${i}` })) }, /refs/],
            ['not an array', { refs: entry }, /refs/],
            ['entry without id', { refs: [{ provider: 'p', account: 'a' }] }, /refs\[0\]/],
            ['duplicate', { refs: [entry, { ...entry }] }, /refs/],
        ];
        for (const [name, extra, pattern] of bad) {
            await expect(runMailTool(registry, { action: 'setRead', read: true, ...extra }), name).rejects.toThrow(pattern);
        }
        await expect(runMailTool(registry, { action: 'reveal', refs: [entry] })).rejects.toThrow(/refs/);
        await expect(runMailTool(registry, { action: 'createReplyDraft', refs: [entry], body: 'x' })).rejects.toThrow(/refs/);
        expect(noCalls(p)).toBe(true);
    });

    it('lists every ref once in order, continues after a failure and reports the new ref of a moved mail', async () => {
        const p = writer('p');
        p.calls.assignScope.mockImplementation(async (r: ItemRef) => {
            if (r.id === 'm:2') { throw new PimError('staleRef', 'gone'); }
            return summary({ ref: { ...r, id: `${r.id}-moved` } });
        });
        const result = await runMailTool(registryOf(p), { action: 'assignScope', refs: refs('m:1', 'm:2', 'm:3'), scope: 'Test1' }) as
            { succeeded: { ref: ItemRef; item: MailSummary }[]; failed: { ref: ItemRef; error: { code: string } }[] };
        expect(result.succeeded.map(entry => [entry.ref.id, entry.item.ref.id])).toEqual([['m:1', 'm:1-moved'], ['m:3', 'm:3-moved']]);
        expect(result.failed.map(entry => [entry.ref.id, entry.error.code])).toEqual([['m:2', 'staleRef']]);
        expect(p.calls.assignScope.mock.calls.map(call => (call[0] as ItemRef).id)).toEqual(['m:1', 'm:2', 'm:3']);
    });

    it('does not attempt the rest of a provider after unavailable or timeout, but goes on with another provider', async () => {
        const p = writer('p');
        const q = writer('q');
        p.calls.setFlag.mockImplementation(async () => { throw new PimError('timeout', 'may have been applied'); });
        const all = [...refs('m:1', 'm:2'), { provider: 'q', account: 'a', id: 'm:3' }, { provider: 'x', account: 'a', id: 'm:4' }];
        const result = await runMailTool(registryOf(p, q), { action: 'setFlag', refs: all, flag: 'clear' }) as
            { succeeded: { ref: ItemRef }[]; failed: { ref: ItemRef; error: { code: string; message: string } }[] };
        expect(p.calls.setFlag).toHaveBeenCalledTimes(1);
        expect(q.calls.setFlag).toHaveBeenCalledTimes(1);
        expect(result.succeeded.map(entry => entry.ref.id)).toEqual(['m:3']);
        expect(result.failed.map(entry => [entry.ref.id, entry.error.code])).toEqual([['m:1', 'timeout'], ['m:2', 'unavailable'], ['m:4', 'notFound']]);
        expect(result.failed[1].error.message).toBe('not attempted after timeout');
    });

    it('returns the single-mail form unchanged for ref', async () => {
        const result = await runMailTool(registryOf(writer('p')), { action: 'setRead', ref: ref(), read: true });
        expect(Object.keys(result)).toEqual(['item']);
    });
});
