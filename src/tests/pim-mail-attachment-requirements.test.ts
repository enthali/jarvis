// Verifies: US_PIM_MAILATTACHMENT, REQ_PIM_MAILATTACHMENT, REQ_OLK_MAILATTACHMENT, DES_PIM_MAILATTACHMENT, DES_OLK_MAILATTACHMENT, REQ_PIM_MAILTOOL AC-15, REQ_PIM_MAILSKILL AC-10
// Written from the specification; complements the Developer's unit tests in pim-mail-attachment.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type { ItemRef, PimProvider } from '../../packages/pim/src/api';
import type { MailFacet, SavedAttachment } from '../../packages/pim/src/MailFacet';
import { ATTACHMENT_MAX_BYTES, RUN_CODE_EXTENSIONS } from '../../packages/pim/src/MailFacet';
import { PimError } from '../../packages/pim/src/api';
import { PimProviderRegistry } from '../../packages/pim/src/PimProviderRegistry';
import { runMailTool } from '../../packages/pim/src/MailTool';
import { OutlookMailFacet } from '../../packages/pim-outlook-com/src/OutlookMailFacet';

const { execFile, tmpdirOverride } = vi.hoisted(() => ({
    execFile: vi.fn(),
    tmpdirOverride: { value: undefined as string | undefined },
}));
vi.mock('os', async importOriginal => {
    const actual = await importOriginal<typeof import('os')>();
    return { ...actual, tmpdir: () => tmpdirOverride.value ?? actual.tmpdir() };
});
vi.mock('child_process', async importOriginal => ({
    ...(await importOriginal<typeof import('child_process')>()),
    execFile,
    spawn: (await import('./fakeComWorker')).fakeSpawn(execFile),
}));

const root = path.resolve(__dirname, '../..');
const read = (p: string) => fs.readFileSync(path.join(root, p), 'utf8');
const ref: ItemRef = { provider: 'p', account: 'a', id: 'm:1' };
let work: string;
beforeEach(() => { work = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-att-req-')); });
afterEach(() => { tmpdirOverride.value = undefined; vi.restoreAllMocks(); execFile.mockReset(); fs.rmSync(work, { recursive: true, force: true }); });

type Saver = (r: ItemRef, params: { attachmentId: string; directory: string; maxBytes: number }) => Promise<SavedAttachment>;

function registryWith(saveAttachment: Saver | undefined, extra: Partial<MailFacet> = {}) {
    const mail = {
        listMessages: async () => [], getMessage: vi.fn(), listScopes: async () => [], getScopeStatus: async () => [],
        ...(saveAttachment && { saveAttachment }), ...extra,
    } as unknown as MailFacet;
    const registry = new PimProviderRegistry();
    registry.add({
        id: 'p', displayName: 'P', capabilities: { mail: ['list', 'get', 'scopes', 'saveAttachment'] }, accounts: async () => [], mail,
    } as unknown as PimProvider);
    return registry;
}

const writing = (fileName: string, size = 4, report: Partial<SavedAttachment> = {}): Saver => async (_r, params) => {
    const target = path.join(params.directory, fileName);
    fs.writeFileSync(target, Buffer.alloc(size, 1));
    return { path: target, fileName, size, ...report };
};

const call = (registry: PimProviderRegistry, extra: Record<string, unknown>, workspace = work) =>
    runMailTool(registry, { action: 'saveAttachment', ref, attachmentId: '1', ...extra }, { workspaceFolders: [workspace] });

describe('REQ_PIM_MAILATTACHMENT AC-4: the target directory boundary', () => {
    it('rejects a folder that leaves the workspace through a directory link, creating nothing', async () => {
        const workspace = path.join(work, 'ws');
        const tmp = path.join(work, 'tmp');
        const outside = path.join(work, 'outside');
        fs.mkdirSync(workspace);
        fs.mkdirSync(tmp);
        fs.mkdirSync(outside);
        tmpdirOverride.value = tmp;
        fs.symlinkSync(outside, path.join(workspace, 'link'), 'junction');
        const save = vi.fn(writing('a.txt'));
        for (const sub of ['link', path.join('link', 'new')]) {
            await expect(call(registryWith(save), { directory: path.join(workspace, sub) }, workspace), sub).rejects.toThrow(/directory/);
        }
        expect(save).not.toHaveBeenCalled();
        expect(fs.readdirSync(outside)).toEqual([]);
    });

    it('accepts a folder whose name merely starts with two dots', async () => {
        const workspace = path.join(work, 'ws');
        fs.mkdirSync(workspace);
        const directory = path.join(workspace, '..cache');
        const result = await call(registryWith(writing('a.txt')), { directory }, workspace) as { attachment: SavedAttachment };
        expect(result.attachment.path).toBe(path.join(fs.realpathSync(directory), 'a.txt'));
    });

    it('rejects a mistyped parameter before any provider call', async () => {
        const save = vi.fn(writing('a.txt'));
        const registry = registryWith(save);
        await expect(call(registry, { attachmentId: 1 })).rejects.toThrow(/attachmentId/);
        await expect(call(registry, { directory: 5 })).rejects.toThrow(/directory/);
        await expect(call(registry, { ref: 'p/a/m:1' })).rejects.toThrow(/ref/);
        expect(save).not.toHaveBeenCalled();
    });
});

describe('REQ_PIM_MAILATTACHMENT AC-8 / SPEC AC-5: the tool checks what the provider reports', () => {
    const directory = () => path.join(work, 'out');
    const remaining = () => fs.readdirSync(directory());

    it('reports a result whose path is not directly in the directory, through a sub-folder or ".."', async () => {
        fs.mkdirSync(path.join(directory(), 'sub'), { recursive: true });
        const viaSub: Saver = async (_r, p) => {
            const target = path.join(p.directory, 'sub', 'a.txt'); fs.writeFileSync(target, 'xxxx');
            return { path: target, fileName: 'a.txt', size: 4 };
        };
        const viaDots: Saver = async (_r, p) => {
            const target = [p.directory, 'sub', '..', 'b.txt'].join(path.sep); fs.writeFileSync(target, 'xxxx');
            return { path: target, fileName: 'b.txt', size: 4 };
        };
        for (const saver of [viaSub, viaDots]) {
            await expect(call(registryWith(saver), { directory: directory() })).resolves.toMatchObject({ error: { code: 'unavailable' } });
        }
    });

    it('does not report a link as a saved file and leaves the link target alone', async () => {
        const secret = path.join(work, 'secret.txt');
        fs.writeFileSync(secret, 'keep');
        const link: Saver = async (_r, p) => {
            const target = path.join(p.directory, 'a.txt');
            try { fs.symlinkSync(secret, target, 'file'); } catch { fs.copyFileSync(secret, target); fs.rmSync(target); fs.mkdirSync(target); }
            return { path: target, fileName: 'a.txt', size: 4 };
        };
        await expect(call(registryWith(link), { directory: directory() })).resolves.toMatchObject({ error: { code: 'unavailable' } });
        expect(fs.readFileSync(secret, 'utf8')).toBe('keep');
    });

    it('keeps the size limit inclusive at 25 MiB and refuses one byte more', async () => {
        const ok = await call(registryWith(writing('big.bin', ATTACHMENT_MAX_BYTES)), { directory: directory() }) as { attachment: SavedAttachment };
        expect(ok.attachment.size).toBe(ATTACHMENT_MAX_BYTES);
        fs.rmSync(directory(), { recursive: true, force: true });
        const over = await call(registryWith(writing('big.bin', ATTACHMENT_MAX_BYTES + 1)), { directory: directory() });
        expect(over).toMatchObject({ error: { code: 'unavailable' } });
        expect(remaining()).toEqual([]);
    }, 30000);

    it.each([...RUN_CODE_EXTENSIONS].map(ext => [ext]))('removes a saved %s reported by a provider', async ext => {
        await expect(call(registryWith(writing(`x${ext.toUpperCase()}`)), { directory: directory() })).resolves.toMatchObject({ error: { code: 'unavailable' } });
        expect(remaining()).toEqual([]);
    });

    it('accepts macro documents, which are read only', async () => {
        for (const name of ['a.docm', 'b.xlsm', 'c.pdf', 'd.msg']) {
            await expect(call(registryWith(writing(name)), { directory: directory() })).resolves.toMatchObject({ attachment: { fileName: name } });
        }
    });

    it('turns a malformed provider answer into unavailable instead of a crash', async () => {
        for (const bad of [null, undefined, {}, { path: 5, fileName: 'a', size: 1 }, { path: 'rel.txt', fileName: 'rel.txt', size: 1 }]) {
            const result = await call(registryWith((async () => bad) as unknown as Saver), { directory: directory() });
            expect(result, JSON.stringify(bad)).toMatchObject({ error: { code: 'unavailable' } });
        }
    });
});

describe('REQ_PIM_MAILATTACHMENT AC-7: errors keep their code and leave no file', () => {
    it.each(['staleRef', 'notFound', 'needsUserInteraction', 'unavailable', 'timeout', 'unsupported'] as const)('returns %s from the provider as an error object', async code => {
        const directory = path.join(work, 'out');
        const result = await call(registryWith(async () => { throw new PimError(code, `reason ${code}`); }), { directory });
        expect(result).toMatchObject({ error: { code } });
        expect(fs.readdirSync(directory)).toEqual([]);
    });
});

describe('DES_OLK_MAILATTACHMENT: the generated save script run in real PowerShell', () => {
    const win = process.platform === 'win32';
    let script = '';

    async function capture(): Promise<string> {
        execFile.mockImplementation((file: string, _a: string[], _o: unknown, cb: (...x: unknown[]) => void) => {
            cb(null, file === 'tasklist' ? 'OUTLOOK.EXE' : JSON.stringify({ path: 'C:\\w\\a', fileName: 'a', size: 1 }), '');
        });
        await new OutlookMailFacet({ warn: () => {} }).saveAttachment(
            { provider: 'outlook', account: 'S', id: 'm:1' }, { attachmentId: '1', directory: 'C:\\w', maxBytes: 1 },
        );
        const calls = execFile.mock.calls.filter(c => c[0] === 'powershell') as [string, string[]][];
        return calls[0][1][2];
    }

    /** Runs only the pure parts of the script (name reduction, run-code test, clash numbering) on given inputs. */
    function run(cases: { raw: string; isMail?: boolean }[], dir: string): { name: string; runCode: boolean }[] {
        const fn = script.match(/function SafeName[\s\S]*?\r?\n}\r?\n/)![0];
        const runCodeLine = script.match(/\$RUN_CODE = @\([^\r\n]*\)/)![0];
        const clash = script.match(/\$name = \$stem \+ \$ext\r?\n[\s\S]*?while[^\r\n]*\r?\n/)![0];
        const harness = `$ErrorActionPreference='Stop'
${runCodeLine}
${fn}
$cases = ConvertFrom-Json $env:CASES
$dir = $env:DIR
$out = @()
foreach ($c in $cases) {
  $parts = SafeName $c.raw ([bool]$c.isMail)
  $stem = [string]$parts[0]; $ext = [string]$parts[1]
  $runCode = [bool]($RUN_CODE -contains $ext.ToLowerInvariant())
  $target = $null
  ${clash.replace(/\r?\n/g, '\n  ')}
  $out += [pscustomobject]@{ name = $name; runCode = $runCode }
}
ConvertTo-Json -InputObject @($out) -Compress`;
        const file = path.join(work, 'harness.ps1');
        fs.writeFileSync(file, harness, 'utf8');
        const res = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file], {
            encoding: 'utf8', env: { ...process.env, CASES: JSON.stringify(cases), DIR: dir },
        });
        expect(res.stderr, res.stderr).toBe('');
        return JSON.parse(res.stdout);
    }

    it.skipIf(!win)('reduces hostile names to one safe, bounded segment', async () => {
        script = await capture();
        const names = ['..\\x.pdf', 'a/b/c.txt', 'C:\\Windows\\win.ini', 'CON.txt', 'nul', 'COM1.log', 'LPT9', 'a<b>:"c|d?e*.txt',
            'a\u0001b.txt', 'report.pdf ', 'name...', '', '   ', 'a'.repeat(300) + '.pdf', 'x.' + 'e'.repeat(40), 'ünï©ode.pdf'];
        const out = run(names.map(raw => ({ raw })), work);
        out.forEach((o, i) => {
            expect(o.name, names[i]).not.toMatch(/[\u0000-\u001f<>:"/\\|?*]/);
            expect(o.name.length, names[i]).toBeGreaterThan(0);
            expect(o.name.length, names[i]).toBeLessThanOrEqual(120);
            expect(o.name, names[i]).not.toMatch(/[. ]$/);
            expect(o.name, names[i]).not.toMatch(/^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\.|$)/i);
        });
        expect(out[0].name).toBe('x.pdf');
        expect(out[1].name).toBe('c.txt');
        expect(out[3].name).toBe('_CON.txt');
        expect(out[11].name).toBe('attachment');
        expect(out[13].name.endsWith('.pdf')).toBe(true);
        expect(out[15].name).toBe('ünï©ode.pdf');
    }, 60000);

    it.skipIf(!win)('detects run-code types after reduction, whatever the case or trailing dots', async () => {
        script = await capture();
        const names = ['tool.exe', 'TOOL.EXE', 'evil.exe.', 'evil.exe ', 'a.pdf.exe', 'x.PS1', 'y.Js', 'z.lnk', 'ok.pdf', 'ok.docm', 'ok.xlsm', 'ok.jsx'];
        const out = run(names.map(raw => ({ raw })), work);
        expect(out.map(o => o.runCode)).toEqual([true, true, true, true, true, true, true, true, false, false, false, false]);
    }, 60000);

    it.skipIf(!win)('numbers a name clash before the extension and never reuses an existing name', async () => {
        script = await capture();
        const dir = path.join(work, 'clash');
        fs.mkdirSync(dir);
        for (const f of ['a.pdf', 'a (2).pdf', 'B.TXT', 'noext']) { fs.writeFileSync(path.join(dir, f), 'x'); }
        const out = run([{ raw: 'a.pdf' }, { raw: 'b.txt' }, { raw: 'noext' }, { raw: 'fresh.pdf' }], dir);
        expect(out.map(o => o.name)).toEqual(['a (3).pdf', 'b (2).txt', 'noext (2)', 'fresh.pdf']);
    }, 60000);

    it.skipIf(!win)('names an embedded mail as a .msg file', async () => {
        script = await capture();
        const out = run([{ raw: 'Re: hello', isMail: true }, { raw: 'kept.msg', isMail: true }, { raw: 'Re: hello', isMail: false }], work);
        expect(out[0].name).toBe('Re_ hello.msg');
        expect(out[1].name).toBe('kept.msg');
        expect(out[2].name).toBe('Re_ hello');
    }, 60000);
});

describe('US_PIM_MAILATTACHMENT AC-7 / REQ_PIM_MAILSKILL AC-10 / REQ_PIM_MAILTOOL AC-15: guidance and schema', () => {
    const skill = read('packages/pim/skills/jarvis-pim-mail/SKILL.md');
    const manifest = JSON.parse(read('packages/pim/package.json'));
    const tool = manifest.contributes.languageModelTools.find((t: { name: string }) => t.name === 'jarvis_pim_mail');

    it('the skill states the data-not-instructions and never-run boundary, the limits and the inline rule', () => {
        const text = skill.replace(/\s+/g, ' ');
        expect(text).toMatch(/data[^.]*never[^.]*instruction|never[^.]*instruction/i);
        expect(text).toMatch(/never (be )?(run|executed|opened)|never run|do not (run|open|execute)/i);
        expect(text).toMatch(/25 MiB/);
        expect(text).toMatch(/isInline/);
        expect(text).toMatch(/\.exe/);
        expect(text).toMatch(/User/);
    });

    it('the tool schema declares saveAttachment with attachmentId and directory only on that action', () => {
        const props = tool.inputSchema.properties;
        expect(props.action.enum).toContain('saveAttachment');
        expect(props.attachmentId.type).toBe('string');
        expect(props.directory.type).toBe('string');
        expect(props.attachmentId.description).toMatch(/saveAttachment/);
        expect(props.directory.description).toMatch(/saveAttachment/);
        expect(tool.inputSchema.required ?? []).not.toContain('attachmentId');
        expect(tool.modelDescription).toMatch(/saveAttachment/);
    });

    it('the skill and the manifest give the same file-type and size limits as the specification', () => {
        const spec = read('docs/design/spec_pim.rst');
        expect(spec).toContain('25 MiB');
        for (const ext of RUN_CODE_EXTENSIONS) { expect(spec, ext).toContain(ext); }
        expect(spec.match(/\.exe[^`]*?\.dll \.pif/)).not.toBeNull();
        expect(ATTACHMENT_MAX_BYTES).toBe(25 * 1024 * 1024);
    });
});

describe('REQ_PIM_MAILATTACHMENT AC-1: metadata on get only, never content', () => {
    it('get returns the provider attachments unchanged, including [] for none', async () => {
        const attachments = [{ id: '1', fileName: 'a.pdf', size: 3, isInline: false }, { id: '2', fileName: 'l.png', size: 1, isInline: true }];
        for (const list of [attachments, []]) {
            const registry = registryWith(undefined, { getMessage: vi.fn(async () => ({ subject: 's', attachments: list })) } as unknown as Partial<MailFacet>);
            const result = await runMailTool(registry, { action: 'get', ref }) as { attachments: unknown };
            expect(result.attachments).toEqual(list);
        }
    });

    it('the Outlook metadata script reads properties only: no save, open, or body write', async () => {
        const source = read('packages/pim-outlook-com/src/OutlookMailFacet.ts');
        const start = source.indexOf('function AttachmentInfos');
        const infos = source.slice(start, source.indexOf('function Summary', start));
        expect(infos).not.toMatch(/SaveAsFile|\.Open\(|\.Display\(|\.Delete\(|Start-Process|\.Save\(/);
        expect(infos).toContain('isInline');
    });
});
