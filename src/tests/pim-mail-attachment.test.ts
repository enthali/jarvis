// Verifies: REQ_PIM_MAILATTACHMENT, REQ_OLK_MAILATTACHMENT, SPEC_PIM_MAILATTACHMENT, SPEC_OLK_MAILATTACHMENT
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { ItemRef, PimProvider } from '../../packages/pim/src/api';
import type { MailFacet, SavedAttachment } from '../../packages/pim/src/MailFacet';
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
const ref: ItemRef = { provider: 'p', account: 'a', id: 'm:1' };
let work: string;
beforeEach(() => { work = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-att-test-')); });
afterEach(() => { vi.restoreAllMocks(); execFile.mockReset(); fs.rmSync(work, { recursive: true, force: true }); });

type Saver = (r: ItemRef, params: { attachmentId: string; directory: string; maxBytes: number }) => Promise<SavedAttachment>;

function registryWith(saveAttachment: Saver | undefined, capabilities: string[] = ['list', 'get', 'scopes', 'saveAttachment']) {
    const mail = {
        listMessages: async () => [], getMessage: vi.fn(), listScopes: async () => [], getScopeStatus: async () => [],
        ...(saveAttachment && { saveAttachment }),
    } as unknown as MailFacet;
    const registry = new PimProviderRegistry();
    registry.add({ id: 'p', displayName: 'P', capabilities: { mail: capabilities }, accounts: async () => [], mail } as unknown as PimProvider);
    return registry;
}

/** A provider that writes `content` as `fileName` and reports it truthfully unless `report` overrides. */
function writing(fileName: string, content = 'data', report: Partial<SavedAttachment> = {}): Saver {
    return async (_r, params) => {
        const target = path.join(params.directory, fileName);
        fs.writeFileSync(target, content);
        return { path: target, fileName, size: Buffer.byteLength(content), ...report };
    };
}

describe('SPEC_PIM_MAILATTACHMENT: saveAttachment of runMailTool', () => {
    it('requires ref and attachmentId and rejects a foreign parameter, before any provider call', async () => {
        const save = vi.fn(writing('a.txt'));
        const registry = registryWith(save);
        await expect(runMailTool(registry, { action: 'saveAttachment', attachmentId: '1' })).rejects.toThrow(/ref/);
        await expect(runMailTool(registry, { action: 'saveAttachment', ref })).rejects.toThrow(/attachmentId/);
        await expect(runMailTool(registry, { action: 'saveAttachment', ref, attachmentId: '1', body: 'x' })).rejects.toThrow(/does not belong/);
        expect(save).not.toHaveBeenCalled();
    });

    it('rejects a relative directory and one outside the workspace and temp roots, naming the parameter', async () => {
        const save = vi.fn(writing('a.txt'));
        const registry = registryWith(save);
        const outside = path.parse(os.tmpdir()).root === os.tmpdir() ? path.join(root, 'x') : path.resolve(os.homedir(), 'jarvis-att-outside');
        for (const directory of ['rel/dir', '..', outside]) {
            await expect(runMailTool(registry, { action: 'saveAttachment', ref, attachmentId: '1', directory }, { workspaceFolders: [] }), directory)
                .rejects.toThrow(/directory/);
        }
        expect(save).not.toHaveBeenCalled();
    });

    it('rejects a ".." escape out of an allowed root', async () => {
        const save = vi.fn(writing('a.txt'));
        await expect(runMailTool(registryWith(save), {
            action: 'saveAttachment', ref, attachmentId: '1', directory: path.join(work, '..', '..', 'escape'),
        }, { workspaceFolders: [work] })).rejects.toThrow(/directory/);
        expect(save).not.toHaveBeenCalled();
    });

    it('creates a missing directory below a workspace folder and returns the checked attachment', async () => {
        const workspace = path.join(work, 'ws');
        fs.mkdirSync(workspace);
        const directory = path.join(workspace, 'new', 'deep');
        const save = vi.fn(writing('report.pdf', 'abc', { contentType: 'application/pdf' }));
        const result = await runMailTool(registryWith(save), { action: 'saveAttachment', ref, attachmentId: '2', directory }, { workspaceFolders: [workspace] });
        expect(save.mock.calls[0].slice(0, 2)).toEqual([ref, { attachmentId: '2', directory: fs.realpathSync(directory), maxBytes: 25 * 1024 * 1024 }]);
        expect(result).toEqual({ attachment: { path: path.join(fs.realpathSync(directory), 'report.pdf'), fileName: 'report.pdf', size: 3, contentType: 'application/pdf' } });
    });

    it('saves into a new temp folder when no directory is given', async () => {
        const save = vi.fn(writing('a.txt'));
        const result = await runMailTool(registryWith(save), { action: 'saveAttachment', ref, attachmentId: '1' }) as { attachment: SavedAttachment };
        const dir = path.dirname(result.attachment.path);
        try {
            expect(path.basename(path.dirname(dir))).toBe('jarvis-pim-attachments');
            expect(fs.existsSync(result.attachment.path)).toBe(true);
        } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    });

    it.each([
        ['a run-code extension', writing('tool.EXE')],
        ['a file name that differs from the file', writing('a.txt', 'data', { fileName: 'b.txt' })],
        ['a size that differs from the file', writing('a.txt', 'data', { size: 99 })],
        ['a path outside the directory', async () => ({ path: path.join(work, 'outside.txt'), fileName: 'outside.txt', size: 1 })],
    ])('fails with unavailable on %s and removes the file it can attribute', async (_name, saver) => {
        const directory = path.join(work, 'out');
        const result = await runMailTool(registryWith(saver as Saver), { action: 'saveAttachment', ref, attachmentId: '1', directory }, { workspaceFolders: [work] }) as { error: { code: string } };
        expect(result).toMatchObject({ error: { code: 'unavailable' } });
        expect(fs.readdirSync(path.join(work, 'out'))).toEqual([]);
    });

    it('answers unsupported without calling a provider that lacks the capability', async () => {
        const save = vi.fn(writing('a.txt'));
        const result = await runMailTool(registryWith(save, ['list', 'get', 'scopes']), { action: 'saveAttachment', ref, attachmentId: '1' });
        expect(result).toMatchObject({ error: { code: 'unsupported' } });
        expect(save).not.toHaveBeenCalled();
    });

    it('returns a provider refusal as an error object', async () => {
        const refuse: Saver = async () => { throw Object.assign(new Error('too big'), { name: 'PimError', code: 'unsupported' }); };
        expect(await runMailTool(registryWith(refuse), { action: 'saveAttachment', ref, attachmentId: '1' }))
            .toMatchObject({ error: { code: 'unsupported' } });
    });
});

describe('SPEC_OLK_MAILATTACHMENT: Outlook facet', () => {
    const rawMail = {
        account: 'S1', accountName: 'Mail', id: 'm:1', subject: 's', received: '2026-01-01T10:00:00+01:00', unread: false, flag: 'none',
        dueDate: null, status: 'ok', preview: '', body: 'b', from: null, to: [], cc: [],
    };
    const target = { provider: 'outlook', account: 'S1', id: 'm:1' };
    const facet = () => new OutlookMailFacet({ warn: () => {} });
    const powershell = () => execFile.mock.calls.filter(c => c[0] === 'powershell') as [string, string[], { env: Record<string, string>; timeout: number }][];
    function answer(stdout: string, error?: Record<string, unknown>) {
        execFile.mockImplementation((file: string, _a: string[], _o: unknown, cb: (...x: unknown[]) => void) => {
            if (file === 'tasklist') { cb(null, 'OUTLOOK.EXE', ''); return; }
            cb(error ? Object.assign(new Error('failed'), error) : null, stdout, (error?.stderr as string) ?? '');
        });
    }

    it('maps attachments on get, with [] for none and a single entry that PowerShell unwrapped', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer(JSON.stringify({ ...rawMail, attachments: [
            { id: '1', fileName: 'a.pdf', size: 10, contentType: 'application/pdf', isInline: false },
            { id: '2', fileName: 'logo.png', size: 5, contentType: null, isInline: true },
        ] }));
        expect((await facet().getMessage(target)).attachments).toEqual([
            { id: '1', fileName: 'a.pdf', size: 10, contentType: 'application/pdf', isInline: false },
            { id: '2', fileName: 'logo.png', size: 5, isInline: true },
        ]);
        answer(JSON.stringify({ ...rawMail, attachments: { id: '1', fileName: 'a.txt', size: 1, isInline: false } }));
        expect((await facet().getMessage(target)).attachments).toHaveLength(1);
        answer(JSON.stringify({ ...rawMail, attachments: [] }));
        expect((await facet().getMessage(target)).attachments).toEqual([]);
        answer(JSON.stringify(rawMail));
        expect((await facet().getMessage(target)).attachments).toEqual([]);
    });

    it('passes every input as data, uses the 60 s timeout and returns the saved file', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer(JSON.stringify({ path: 'C:\\w\\a.pdf', fileName: 'a.pdf', size: 3, contentType: null }));
        const evil = "'; Remove-Item C:\\x -Recurse; $(calc)";
        const saved = await facet().saveAttachment({ ...target, id: `m:${evil}` }, { attachmentId: evil, directory: `C:\\w${evil}`, maxBytes: 100 });
        expect(saved).toEqual({ path: 'C:\\w\\a.pdf', fileName: 'a.pdf', size: 3 });
        const [[, args, options]] = powershell();
        expect(args[2]).not.toContain('Remove-Item C:');
        expect(args[2]).not.toContain('calc');
        expect(JSON.parse(options.env.JARVIS_PIM_INPUT)).toMatchObject({ attachmentId: evil, maxBytes: 100 });
        answer('', { killed: true });
        const { limit } = await runIntoLimit(() => facet().saveAttachment(target, { attachmentId: '1', directory: 'C:\\w', maxBytes: 1 }));
        expect(limit).toBe(60_000);
    });

    it('maps script markers and a timeout without leaking raw output', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        for (const [marker, code] of [['PIM:unsupported', 'unsupported'], ['PIM:notFound', 'notFound'], ['PIM:staleRef', 'staleRef'], ['PIM:needsUserInteraction', 'needsUserInteraction']]) {
            answer('', { code: 1, stderr: `Exception: ${marker}\nat C:\\private\\path` });
            const err = await facet().saveAttachment(target, { attachmentId: '1', directory: 'C:\\w', maxBytes: 1 }).catch(e => e);
            expect(err.code).toBe(code);
            expect(err.message).not.toMatch(/private/);
        }
        answer('', { killed: true });
        const { error } = await runIntoLimit(() => facet().saveAttachment(target, { attachmentId: '1', directory: 'C:\\w', maxBytes: 1 }));
        expect(error.code).toBe('timeout');
    });

    it('fails on a foreign platform without starting a process', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('linux');
        answer('[]');
        await expect(facet().saveAttachment(target, { attachmentId: '1', directory: '/w', maxBytes: 1 })).rejects.toMatchObject({ code: 'unavailable' });
        expect(powershell()).toHaveLength(0);
    });

    it('keeps the save script to saving one attachment: no display, open, send, delete or execution', () => {
        const source = fs.readFileSync(path.join(root, 'packages/pim-outlook-com/src/OutlookMailFacet.ts'), 'utf8');
        const start = source.indexOf('const SAVE_ATTACHMENT_SCRIPT');
        const script = source.slice(start, source.indexOf('`;', start));
        expect(script).toContain('SaveAsFile(');
        expect(script).not.toMatch(/\.(Display|Open|Send|Delete|Move|Add|Reply|ReplyAll)\(|Start-Process|Invoke-Item|Remove-Item|Invoke-Expression|\biex\b|\.Body\s*=/);
        expect(script).not.toMatch(/\.Close\((0|2)\)/);
        const infos = source.slice(source.indexOf('function AttachmentInfos'), source.indexOf('function Summary'));
        expect(infos).not.toMatch(/SaveAsFile|\.Open\(|\.Display\(|Start-Process/);
    });
});
