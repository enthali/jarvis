// Verifies: REQ_EXP_TREEREFRESH, SPEC_EXP_TREEREFRESH, REQ_OLK_COMBRIDGE, SPEC_OLK_COMBRIDGE, REQ_PIM_CATVIEW
import { describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { fakeSpawn } from './fakeComWorker';

type MenuEntry = { command: string; when?: string; group?: string };
type PackageManifest = {
    name: string;
    contributes?: {
        commands?: { command: string; icon?: string }[];
        menus?: Record<string, MenuEntry[]>;
    };
};

const root = path.resolve(__dirname, '../..');
const packagesDir = path.join(root, 'packages');

function loadManifests(): PackageManifest[] {
    return fs.readdirSync(packagesDir, { withFileTypes: true })
        .filter(d => d.isDirectory())
        .map(d => path.join(packagesDir, d.name, 'package.json'))
        .filter(p => fs.existsSync(p))
        .map(p => JSON.parse(fs.readFileSync(p, 'utf8')) as PackageManifest);
}

describe('REQ_EXP_TREEREFRESH / SPEC_EXP_TREEREFRESH: hidden refresh* commands have title triggers', () => {
    it('ensures every refresh* command hidden from commandPalette has a view/title or editor/title entry', () => {
        const manifests = loadManifests();
        const checked: string[] = [];
        const orphaned: string[] = [];

        for (const pkg of manifests) {
            const commands = pkg.contributes?.commands ?? [];
            const menus = pkg.contributes?.menus ?? {};
            const hidden = new Set(
                (menus.commandPalette ?? [])
                    .filter(e => e.when === 'false')
                    .map(e => e.command),
            );
            const triggered = new Set([
                ...(menus['view/title'] ?? []).map(e => e.command),
                ...(menus['editor/title'] ?? []).map(e => e.command),
            ]);

            for (const cmd of commands) {
                const leaf = cmd.command.split('.').pop() ?? cmd.command;
                if (!/^refresh/i.test(leaf) || !hidden.has(cmd.command)) { continue; }
                checked.push(`${pkg.name}:${cmd.command}`);
                if (!triggered.has(cmd.command)) {
                    orphaned.push(`${pkg.name}:${cmd.command}`);
                }
            }
        }

        expect(checked).toEqual(expect.arrayContaining([
            'jarvis-core:jarvis.refreshHeartbeat',
            'jarvis-pim:jarvis.refreshCategories',
            'jarvis-pim:jarvis.refreshTasks',
        ]));
        expect(orphaned).toEqual([]);
    });

    it('binds jarvis.refreshCategories and jarvis.refreshTasks to their view/title navigation group', () => {
        const pim = loadManifests().find(m => m.name === 'jarvis-pim')!;
        const viewTitle = pim.contributes?.menus?.['view/title'] ?? [];
        expect(viewTitle).toEqual(expect.arrayContaining([
            expect.objectContaining({ command: 'jarvis.refreshCategories', when: 'view == jarvisCategories', group: 'navigation' }),
            expect.objectContaining({ command: 'jarvis.refreshTasks', when: 'view == jarvisTasks', group: 'navigation' }),
        ]));
    });
});

vi.mock('child_process', () => {
    const execFile = vi.fn();
    return {
        execFile,
        spawn: fakeSpawn(execFile as never),
    };
});

describe('REQ_OLK_COMBRIDGE / SPEC_OLK_COMBRIDGE: OutlookCategoryProvider uses persistent ComWorker', () => {
    it.skipIf(process.platform !== 'win32')('runs get/set/delete/rename via ComWorker with JSON $in and no script interpolation', async () => {
        const cp = await import('child_process');
        const execFile = vi.mocked(cp.execFile);
        execFile.mockReset();

        const calls: { script: string; input: Record<string, unknown> }[] = [];
        execFile.mockImplementation((file, args, options, cb) => {
            if (file === 'tasklist') {
                (cb as (err: unknown, out?: string) => void)(null, '"OUTLOOK.EXE","1234"');
                return {} as never;
            }
            const script = String((args as string[])[2] ?? '');
            const input = JSON.parse(String((options as { env?: Record<string, string> })?.env?.JARVIS_PIM_INPUT ?? '{}'));
            calls.push({ script, input });
            if (calls.length === 1) {
                (cb as (err: unknown, out?: string) => void)(null, JSON.stringify([{ Id: '1', Name: 'Alpha', Color: 8 }]));
            } else if (calls.length === 2) {
                (cb as (err: unknown, out?: string) => void)(null, JSON.stringify({ Id: '2', Name: 'Beta', Color: 10 }));
            } else if (calls.length === 3) {
                (cb as (err: unknown, out?: string) => void)(null, 'null');
            } else {
                (cb as (err: unknown, out?: string) => void)(null, '');
            }
            return {} as never;
        });

        const { ComWorker } = await import('../../packages/pim-outlook-com/src/ComRunner');
        const { OutlookCategoryProvider } = await import('../../packages/pim-outlook-com/src/OutlookCategoryProvider');
        const log = { warn: vi.fn(), info: vi.fn(), debug: vi.fn() };
        const worker = new ComWorker(log);
        const provider = new OutlookCategoryProvider(log, worker);

        try {
            expect(await provider.getCategories()).toEqual([
                { id: '1', name: 'Alpha', color: 8, source: 'outlook' },
            ]);
            expect(await provider.getCategories()).toEqual([
                { id: '2', name: 'Beta', color: 10, source: 'outlook' },
            ]);
            expect(await provider.getCategories()).toEqual([]);

            await provider.setCategory("O'Brien Project", 0);
            await provider.deleteCategory("O'Brien Project");
            await provider.renameCategory("O'Brien Project", "New 'Event'");

            expect(calls[3].input).toMatchObject({ name: "O'Brien Project", color: 8 });
            expect(calls[3].script).not.toContain("O'Brien");
            expect(calls[4].input).toMatchObject({ name: "O'Brien Project" });
            expect(calls[4].script).not.toContain("O'Brien");
            expect(calls[5].input).toMatchObject({ oldName: "O'Brien Project", newName: "New 'Event'" });
            expect(calls[5].script).not.toContain("O'Brien");
            expect(calls[5].script).not.toContain("New 'Event'");
            for (const c of calls) {
                expect(c.script).not.toContain('New-Object -ComObject');
            }
        } finally {
            worker.dispose();
        }
    });

    it('contains no child_process.execFile in OutlookCategoryProvider.ts', () => {
        const src = fs.readFileSync(path.join(root, 'packages/pim-outlook-com/src/OutlookCategoryProvider.ts'), 'utf8');
        expect(src).not.toContain('execFile');
        expect(src).not.toContain('child_process');
    });
});
