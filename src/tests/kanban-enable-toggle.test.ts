/**
 * SPEC_KAN_ENABLE AC-1..AC-5: the workspace toggle jarvis.kanban.enabled registers and disposes
 * the Kanban commands and tools live, and routes the provisioning flag and the board editor.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { activate } from '../../packages/kanban/src/extension';
import { KanbanEditorProvider } from '../../packages/kanban/src/kanbanEditorProvider';

const repoRoot = path.resolve(__dirname, '..', '..');
const vscodeMock = vscode as unknown as {
    workspace: typeof vscode.workspace;
    commands: typeof vscode.commands;
};

interface Harness {
    tools: Set<string>;
    commands: Set<string>;
    provisioned: boolean[];
    settings: Map<string, unknown>;
    emit: (key: string) => void;
}

function start(initial: Record<string, unknown>): Harness {
    const h: Harness = { tools: new Set(), commands: new Set(), provisioned: [], settings: new Map(Object.entries(initial)), emit: () => {} };
    const listeners: Array<(e: vscode.ConfigurationChangeEvent) => unknown> = [];
    vi.spyOn(vscodeMock.workspace, 'getConfiguration').mockImplementation((section?: string) =>
        ({ get: (key: string, fallback: unknown) => h.settings.has(`${section}.${key}`) ? h.settings.get(`${section}.${key}`) : fallback }) as vscode.WorkspaceConfiguration);
    vi.spyOn(vscodeMock.workspace, 'onDidChangeConfiguration').mockImplementation(l => {
        listeners.push(l);
        return { dispose: () => {} };
    });
    vi.spyOn(vscodeMock.commands, 'registerCommand').mockImplementation(((id: string) => {
        h.commands.add(id);
        return { dispose: () => { h.commands.delete(id); } };
    }) as never);
    h.emit = key => {
        const event = { affectsConfiguration: (s: string) => key === s || key.startsWith(`${s}.`) } as vscode.ConfigurationChangeEvent;
        listeners.forEach(l => l(event));
    };
    const api = {
        version: 2,
        listActors: () => [],
        registerTool: (name: string) => {
            h.tools.add(name);
            return { dispose: () => { h.tools.delete(name); } };
        },
        provisionModuleAssets: async (_c: unknown, opts: { enabled: boolean }) => { h.provisioned.push(opts.enabled); },
    };
    vi.spyOn(vscode.extensions, 'getExtension').mockReturnValue({ exports: api } as never);
    Object.assign(vscode.window, { registerCustomEditorProvider: () => ({ dispose: () => {} }) });
    activate({ subscriptions: [], extensionUri: vscode.Uri.file(repoRoot), asAbsolutePath: (p: string) => p } as never);
    return h;
}

afterEach(() => { vi.restoreAllMocks(); });

describe('SPEC_KAN_ENABLE AC-1: manifest', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(repoRoot, 'packages/kanban/package.json'), 'utf-8'));
    const gate = 'config.jarvis.kanban.enabled == true';

    it('declares the setting with default true and no autoProvision', () => {
        const props = pkg.contributes.configuration.properties;
        expect(props['jarvis.kanban.enabled']).toMatchObject({ type: 'boolean', default: true });
        expect(props['jarvis.kanban.autoProvision']).toBeUndefined();
    });

    it('gates every menu entry and every tool', () => {
        const entries = Object.values(pkg.contributes.menus as Record<string, Array<{ when?: string }>>).flat();
        expect(entries.length).toBeGreaterThan(0);
        for (const e of entries) { expect(e.when).toContain(gate); }
        expect(pkg.contributes.languageModelTools).toHaveLength(9);
        for (const t of pkg.contributes.languageModelTools) { expect(t.when).toBe(gate); }
    });
});

describe('SPEC_KAN_ENABLE AC-2..AC-4: runtime registration', () => {
    it('AC-2: disabled at activation registers no tool or command and provisions with enabled false', () => {
        const h = start({ 'jarvis.kanban.enabled': false });
        expect(h.tools.size).toBe(0);
        expect(h.commands.size).toBe(0);
        expect(h.provisioned).toEqual([false]);
    });

    it('AC-3: toggling disposes and re-registers 9 tools and 4 commands without reload', () => {
        const h = start({});
        expect(h.tools.size).toBe(9);
        expect(h.commands.size).toBe(4);
        h.settings.set('jarvis.kanban.enabled', false);
        h.emit('jarvis.kanban.enabled');
        expect(h.tools.size).toBe(0);
        expect(h.commands.size).toBe(0);
        expect(h.provisioned.at(-1)).toBe(false);
        h.settings.set('jarvis.kanban.enabled', true);
        h.emit('jarvis.kanban.enabled');
        expect(h.tools.size).toBe(9);
        expect(h.commands.size).toBe(4);
        expect(h.provisioned.at(-1)).toBe(true);
    });

    it('AC-4: autoProvision has no effect on provisioning', () => {
        const h = start({ 'jarvis.kanban.autoProvision': false });
        expect(h.provisioned).toEqual([true]);
    });
});

describe('SPEC_KAN_ENABLE AC-5: board editor while off', () => {
    it('reopens the file as text and renders no board', () => {
        const h = start({ 'jarvis.kanban.enabled': false });
        expect(h.tools.size).toBe(0);
        const exec = vi.spyOn(vscodeMock.commands, 'executeCommand').mockResolvedValue(undefined as never);
        const provider = new KanbanEditorProvider({ extensionUri: vscode.Uri.file(repoRoot) } as never, {} as never);
        const uri = vscode.Uri.file(path.join(repoRoot, 'x.kanban.yaml'));
        const panel = { dispose: vi.fn(), webview: { html: '' } };
        provider.resolveCustomEditor({ uri, dispose: () => {} }, panel as never);
        expect(exec).toHaveBeenCalledWith('vscode.openWith', uri, 'default');
        expect(panel.dispose).toHaveBeenCalled();
        expect(panel.webview.html).toBe('');
    });
});
