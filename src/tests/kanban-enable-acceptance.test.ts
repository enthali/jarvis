// Adversarial acceptance tests for kanban-workspace-enable-toggle (K158):
// REQ_KAN_ENABLE AC-1..AC-8 and SPEC_KAN_ENABLE AC-1..AC-6.
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { activate } from '../../packages/kanban/src/extension';
import { KanbanEditorProvider } from '../../packages/kanban/src/kanbanEditorProvider';

const repoRoot = path.resolve(__dirname, '..', '..');
const vscodeMock = vscode as unknown as {
    workspace: typeof vscode.workspace;
    commands: typeof vscode.commands;
};

interface ProvisionCall {
    namespace: string;
    enabled: boolean;
    excludeInstructions: string[];
    excludeSkills: string[];
    notifyUnownedAssets: readonly string[];
}

interface Harness {
    tools: Set<string>;
    commands: Set<string>;
    toolRegisterCount: number;
    cmdRegisterCount: number;
    provisionCalls: ProvisionCall[];
    settings: Map<string, unknown>;
    subscriptions: Array<{ dispose(): void }>;
    listActors: ReturnType<typeof vi.fn>;
    emit: (key: string) => void;
}

function start(initial: Record<string, unknown>): Harness {
    const h: Harness = {
        tools: new Set(),
        commands: new Set(),
        toolRegisterCount: 0,
        cmdRegisterCount: 0,
        provisionCalls: [],
        settings: new Map(Object.entries(initial)),
        subscriptions: [],
        listActors: vi.fn(() => []),
        emit: () => {},
    };
    const listeners: Array<(e: vscode.ConfigurationChangeEvent) => unknown> = [];
    vi.spyOn(vscodeMock.workspace, 'getConfiguration').mockImplementation((section?: string) => ({
        get: (key: string, fallback: unknown) => {
            const full = section ? `${section}.${key}` : key;
            return h.settings.has(full) ? h.settings.get(full) : fallback;
        },
    }) as vscode.WorkspaceConfiguration);
    vi.spyOn(vscodeMock.workspace, 'onDidChangeConfiguration').mockImplementation(l => {
        listeners.push(l);
        return { dispose: () => {} };
    });
    vi.spyOn(vscodeMock.commands, 'registerCommand').mockImplementation(((id: string) => {
        h.cmdRegisterCount++;
        h.commands.add(id);
        return { dispose: () => { h.commands.delete(id); } };
    }) as never);
    h.emit = key => {
        const event = { affectsConfiguration: (s: string) => key === s || key.startsWith(`${s}.`) } as vscode.ConfigurationChangeEvent;
        listeners.forEach(l => l(event));
    };
    const api = {
        version: 2,
        listActors: h.listActors,
        registerTool: (name: string) => {
            h.toolRegisterCount++;
            h.tools.add(name);
            return { dispose: () => { h.tools.delete(name); } };
        },
        provisionModuleAssets: async (_c: unknown, opts: ProvisionCall) => {
            h.provisionCalls.push(opts);
        },
    };
    vi.spyOn(vscode.extensions, 'getExtension').mockReturnValue({ exports: api } as never);
    Object.assign(vscode.window, { registerCustomEditorProvider: () => ({ dispose: () => {} }) });
    activate({
        subscriptions: h.subscriptions,
        extensionUri: vscode.Uri.file(repoRoot),
        asAbsolutePath: (p: string) => p,
    } as never);
    return h;
}

afterEach(() => { vi.restoreAllMocks(); });

describe('REQ_KAN_ENABLE / SPEC_KAN_ENABLE AC-1: manifest and source hygiene', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'packages/kanban/package.json'), 'utf-8'));

    it('declares jarvis.kanban.enabled (boolean, default true) in Jarvis Kanban group and no autoProvision anywhere', () => {
        expect(pkg.contributes.configuration.title).toBe('Jarvis Kanban');
        const props = pkg.contributes.configuration.properties;
        expect(props['jarvis.kanban.enabled']).toMatchObject({ type: 'boolean', default: true });
        expect(props['jarvis.kanban.enabled'].description).toMatch(/boards are never modified/i);
        expect(props['jarvis.kanban.autoProvision']).toBeUndefined();

        const srcDir = path.join(repoRoot, 'packages/kanban/src');
        for (const file of fs.readdirSync(srcDir).filter(f => f.endsWith('.ts'))) {
            const content = fs.readFileSync(path.join(srcDir, file), 'utf-8');
            expect(content, file).not.toContain('autoProvision');
        }
    });

    it('gates all 4 commands in commandPalette and conjoins with && in all menus (no || bypass)', () => {
        const expectedCommands = [
            'jarvis.openKanbanBoard',
            'jarvis.createKanbanBoard',
            'jarvis.openKanbanAsText',
            'jarvis.refreshKanbanBoard',
        ];
        expect(pkg.contributes.commands.map((c: { command: string }) => c.command)).toEqual(expectedCommands);

        const palette = pkg.contributes.menus.commandPalette as Array<{ command: string; when?: string }>;
        expect(palette.map(e => e.command).sort()).toEqual([...expectedCommands].sort());

        for (const [menu, entries] of Object.entries(pkg.contributes.menus as Record<string, Array<{ command: string; when?: string }>>)) {
            for (const entry of entries) {
                const w = entry.when ?? '';
                expect(w, `${menu}:${entry.command}`).toMatch(/^config\.jarvis\.kanban\.enabled == true(\s*&&\s*.+)?$/);
                if (menu === 'view/item/context') {
                    expect(w, `${menu}:${entry.command}`).toContain('&& (');
                }
            }
        }
    });
});

describe('REQ_KAN_ENABLE AC-4, AC-5 / SPEC_KAN_ENABLE AC-2..AC-4, AC-6: live transitions & provisioning', () => {
    it('starts disabled, then enables live without reload, calling rebuildIndex and keeping per-asset opt-outs', () => {
        const h = start({
            'jarvis.kanban.enabled': false,
            'jarvis.kanban.provision.yaml': false,
            'jarvis.kanban.provision.board': true,
        });
        expect(h.tools.size).toBe(0);
        expect(h.commands.size).toBe(0);
        expect(h.provisionCalls).toHaveLength(1);
        expect(h.provisionCalls[0]).toMatchObject({
            namespace: 'jarvis-kanban',
            enabled: false,
            excludeInstructions: ['jarvis-kanban.yaml.instructions.md'],
            excludeSkills: [],
            notifyUnownedAssets: [],
        });

        const callsBefore = h.listActors.mock.calls.length;
        h.settings.set('jarvis.kanban.enabled', true);
        h.emit('jarvis.kanban.enabled');

        expect(h.tools.size).toBe(9);
        expect(h.commands.size).toBe(4);
        expect(h.listActors.mock.calls.length).toBeGreaterThan(callsBefore);
        expect(h.provisionCalls).toHaveLength(2);
        expect(h.provisionCalls[1]).toMatchObject({
            namespace: 'jarvis-kanban',
            enabled: true,
            excludeInstructions: ['jarvis-kanban.yaml.instructions.md'],
            excludeSkills: [],
            notifyUnownedAssets: [],
        });
    });

    it('turning off reports no unowned-file warning and ignores repeated/unrelated config events', () => {
        const h = start({});
        expect(h.tools.size).toBe(9);
        expect(h.commands.size).toBe(4);

        const toolRegs = h.toolRegisterCount;
        const cmdRegs = h.cmdRegisterCount;
        h.emit('editor.fontSize');
        h.emit('jarvis.kanban.enabled'); // still true
        expect(h.toolRegisterCount).toBe(toolRegs);
        expect(h.cmdRegisterCount).toBe(cmdRegs);

        h.settings.set('jarvis.kanban.enabled', false);
        h.emit('jarvis.kanban.enabled');
        expect(h.tools.size).toBe(0);
        expect(h.commands.size).toBe(0);
        expect(h.provisionCalls.at(-1)?.enabled).toBe(false);
        expect(h.provisionCalls.at(-1)?.notifyUnownedAssets).toEqual([]);

        // Repeat disabled emit is idempotent
        h.emit('jarvis.kanban.enabled');
        expect(h.tools.size).toBe(0);
        expect(h.commands.size).toBe(0);
    });

    it('extension deactivation disposes registered tools and commands', () => {
        const h = start({});
        expect(h.tools.size).toBe(9);
        expect(h.commands.size).toBe(4);
        for (const sub of h.subscriptions) { sub.dispose(); }
        expect(h.tools.size).toBe(0);
        expect(h.commands.size).toBe(0);
    });

    it('autoProvision false never overrides enabled true on activation or live toggle', () => {
        const h = start({ 'jarvis.kanban.autoProvision': false });
        expect(h.provisionCalls[0].enabled).toBe(true);

        h.settings.set('jarvis.kanban.enabled', false);
        h.emit('jarvis.kanban.enabled');
        expect(h.provisionCalls.at(-1)?.enabled).toBe(false);

        h.settings.set('jarvis.kanban.enabled', true);
        h.emit('jarvis.kanban.enabled');
        expect(h.provisionCalls.at(-1)?.enabled).toBe(true);
    });
});

describe('REQ_KAN_ENABLE AC-6, AC-7 / SPEC_KAN_ENABLE AC-5, AC-6: editor off behavior', () => {
    it('does not read or modify the board file and does not attach a save watcher when disabled', () => {
        const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-kanban-off-'));
        const boardPath = path.join(tmpDir, 'test.kanban.yaml');
        const original = 'title: Untouched\nfields: []\nitems: []\n';
        fs.writeFileSync(boardPath, original, 'utf-8');

        const ws = vscodeMock.workspace as unknown as Record<string, unknown>;
        const hadSave = 'onDidSaveTextDocument' in ws;
        const prevSave = ws.onDidSaveTextDocument;
        const saveWatch = vi.fn(() => ({ dispose: () => {} }));
        ws.onDidSaveTextDocument = saveWatch;

        try {
            start({ 'jarvis.kanban.enabled': false });
            const exec = vi.spyOn(vscodeMock.commands, 'executeCommand').mockResolvedValue(undefined as never);

            const provider = new KanbanEditorProvider({ extensionUri: vscode.Uri.file(repoRoot) } as never, {} as never);
            const uri = vscode.Uri.file(boardPath);
            const panel = { dispose: vi.fn(), webview: { html: '', options: undefined, postMessage: vi.fn() } };
            provider.resolveCustomEditor({ uri, dispose: () => {} }, panel as never);

            expect(exec).toHaveBeenCalledWith('vscode.openWith', uri, 'default');
            expect(panel.dispose).toHaveBeenCalledTimes(1);
            expect(panel.webview.html).toBe('');
            expect(panel.webview.options).toBeUndefined();
            expect(panel.webview.postMessage).not.toHaveBeenCalled();
            expect(saveWatch).not.toHaveBeenCalled();
            expect(fs.readFileSync(boardPath, 'utf-8')).toBe(original);

            // Guard precedes parseBoard/renderHtml/watcher registration in source
            const src = fs.readFileSync(path.join(repoRoot, 'packages/kanban/src/kanbanEditorProvider.ts'), 'utf-8');
            const body = src.slice(src.indexOf('resolveCustomEditor('));
            const guardIdx = body.indexOf('if (!isKanbanEnabled())');
            expect(guardIdx).toBeGreaterThan(-1);
            expect(guardIdx).toBeLessThan(body.indexOf('parseBoard('));
            expect(guardIdx).toBeLessThan(body.indexOf('renderHtml('));
            expect(guardIdx).toBeLessThan(body.indexOf('onDidSaveTextDocument'));
        } finally {
            if (hadSave) { ws.onDidSaveTextDocument = prevSave; } else { delete ws.onDidSaveTextDocument; }
            fs.rmSync(tmpDir, { recursive: true, force: true });
        }
    });
});
