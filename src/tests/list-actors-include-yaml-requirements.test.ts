// Verifies: US_COM_FIND AC-3, REQ_COM_CAPABILITY AC-12/AC-13, DES_COM_TOOLS AC-11 to AC-13 (jarvis_listActors includeYaml)
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { createActorMessageTools, TOOL_FIND, type ActorMessageToolDeps } from '../../packages/core/src/engine/sessions/actorMessageTools';
import { ActorScanner, canonicalAddress } from '../../packages/core/src/engine/actors/actorScanner';

const ROOT = '/ws';

function setup(dir: string, files: Record<string, string | undefined>, others: { name: string; id: string; online: boolean }[] = []) {
    const scanner = new ActorScanner(() => '', () => undefined, () => ROOT);
    const names = Object.keys(files);
    (scanner as unknown as { _actors: unknown[] })._actors = names.map(name => ({
        id: path.join(dir, name + '.yaml'), name, localName: name, summary: `${name} summary`, folder: ROOT, address: canonicalAddress(name, undefined),
    }));
    scanner.rescan = async () => undefined; // the entries are set by hand; there is no folder to read
    for (const [name, text] of Object.entries(files)) { if (text !== undefined) { fs.writeFileSync(path.join(dir, name + '.yaml'), text); } }
    const log = { scans: 0, resolves: 0 };
    const deps = {
        scanner, appendMessage: () => undefined,
        ensureChat: async () => '', changed: () => undefined, log: () => undefined,
        workspaces: {
            self: () => undefined, list: () => others,
            resolve: () => { log.resolves++; return { status: 'unknown', known: [] }; },
            scanActors: async () => { log.scans++; return scanner; },
            appendMessage: () => undefined, archiveMessage: () => undefined, messagesLogging: () => false,
        },
    } as unknown as ActorMessageToolDeps;
    const tool = createActorMessageTools(deps).find(t => t.name === TOOL_FIND)!;
    const call = (input: object) => tool.handler({ session: 'copilotcli:/A', title: 'A', workingFolder: ROOT, chat: 'ahp-chat:/x' } as never, input);
    return { call, log, scanner };
}

const withDir = async (run: (dir: string) => Promise<void>) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'olist-'));
    try { await run(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
};

describe('jarvis_listActors includeYaml requirements', () => {
    it('AC-11: yaml is the byte-exact current text (comments, CRLF, unicode, no trailing newline) and follows changes after the scan', async () => {
        await withDir(async dir => {
            const text = '# Kommentar äöü 日本 😀\r\nsummary: "x"\r\nextra:\r\n  - a: 1\r\nno-newline';
            const t = setup(dir, { A: text, B: 'b: 1\n' });
            const first = JSON.parse((await t.call({ includeYaml: true })).text);
            expect(first.actors.map((a: { yaml: string }) => a.yaml)).toEqual([text, 'b: 1\n']);
            fs.writeFileSync(path.join(dir, 'B.yaml'), 'b: 2\n');
            const second = JSON.parse((await t.call({ includeYaml: true })).text);
            expect(second.actors[1].yaml).toBe('b: 2\n');
        });
    });

    it('AC-11: default and false are byte-identical, with workspaces present and without yaml keys', async () => {
        await withDir(async dir => {
            const t = setup(dir, { A: 'a: 1\n' }, [{ name: 'other', id: 'o1', online: true }]);
            const base = (await t.call({})).text;
            expect((await t.call({ includeYaml: false })).text).toBe(base);
            expect(JSON.parse(base)).toEqual({ actors: [{ name: 'A', summary: 'A summary' }], workspaces: [{ name: 'other', id: 'o1', online: false }] });
            expect(base).not.toContain('yaml');
        });
    });

    it('AC-11: includeYaml true keeps the workspaces array', async () => {
        await withDir(async dir => {
            const t = setup(dir, { A: 'a: 1\n' }, [{ name: 'other', id: 'o1', online: false }]);
            const r = JSON.parse((await t.call({ includeYaml: true })).text);
            expect(r.workspaces).toEqual([{ name: 'other', id: 'o1', online: false }]);
            expect(r.actors[0].yaml).toBe('a: 1\n');
        });
    });

    it('AC-12: a missing file and a directory in place of the file give yamlError without the path; other entries keep yaml', async () => {
        await withDir(async dir => {
            const t = setup(dir, { A: 'a: 1\n', B: undefined, C: undefined, D: 'd: 1\n' });
            fs.mkdirSync(path.join(dir, 'C.yaml'));
            const r = await t.call({ includeYaml: true });
            expect(r.isError).toBeFalsy();
            const actors = JSON.parse(r.text).actors;
            expect(actors[0]).toMatchObject({ name: 'A', yaml: 'a: 1\n' });
            for (const i of [1, 2]) {
                expect(actors[i].yaml).toBeUndefined();
                expect(actors[i].yamlError).toMatch(/could not be read/);
                expect(r.text).not.toContain(path.basename(dir));
                expect(r.text).not.toMatch(/[BC]\.yaml/);
            }
            expect(actors[3]).toMatchObject({ name: 'D', yaml: 'd: 1\n' });
        });
    });

    it.each([['"true"', 'true'], ['0', 0], ['1', 1], ['empty string', ''], ['array', [true]], ['object', {}], ['null', null]])(
        'AC-13: non-boolean includeYaml (%s) is rejected naming includeYaml, before any read',
        async (_name, value) => {
            await withDir(async dir => {
                const t = setup(dir, { A: 'a: 1\n' });
                const r = await t.call({ includeYaml: value });
                expect(r.isError).toBe(true);
                expect(r.text).toContain('includeYaml');
                expect(r.text).not.toContain('a: 1');
            });
        },
    );

    it('AC-13: includeYaml true with workspace is rejected before resolving or scanning, whether the workspace exists or not', async () => {
        await withDir(async dir => {
            const t = setup(dir, { A: 'a: 1\n' });
            for (const workspace of ['other', 'nonexistent', 'self']) {
                const r = await t.call({ includeYaml: true, workspace });
                expect(r.isError).toBe(true);
                expect(r.text).toContain('includeYaml');
                expect(r.text).toContain('local workspace');
            }
            expect(t.log).toEqual({ scans: 0, resolves: 0 });
        });
    });

    it('AC-13: workspace with includeYaml false still resolves the workspace (unknown workspace reports its own error, not includeYaml)', async () => {
        await withDir(async dir => {
            const t = setup(dir, { A: 'a: 1\n' });
            const r = await t.call({ includeYaml: false, workspace: 'other' });
            expect(r.text).not.toContain('includeYaml');
        });
    });

    it('rejects an unexpected key next to includeYaml', async () => {
        await withDir(async dir => {
            const t = setup(dir, { A: 'a: 1\n' });
            const r = await t.call({ includeYaml: true, path: '/etc' });
            expect(r.isError).toBe(true);
            expect(r.text).not.toContain('a: 1');
        });
    });
});
