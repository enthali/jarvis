import { afterEach, describe, expect, it, vi } from 'vitest';
import * as vscode from 'vscode';
import { activate } from '../../packages/pim/src/extension';
import type { PimProvider } from '../../packages/pim/src/api';

vi.mock('vscode', async importOriginal => {
    const original = await importOriginal<typeof import('vscode')>();
    return {
        ...original,
        window: {
            ...original.window,
            registerTreeDataProvider: vi.fn(() => new original.Disposable(() => {})),
            registerCustomEditorProvider: vi.fn(() => new original.Disposable(() => {})),
            registerWebviewPanelSerializer: vi.fn(() => new original.Disposable(() => {})),
        },
    };
});

afterEach(() => vi.restoreAllMocks());

describe('REQ_PIM_API: activated provider lifecycle', () => {
    it('updates tools, view context and mail indicators as individual providers come and go', async () => {
        const scan = new vscode.EventEmitter<void>();
        const tools = new Map<string, (options: { input: { action: string } }) => Promise<vscode.LanguageModelToolResult>>();
        const held = new Map<string, string>();
        const core = {
            version: 2,
            provisionModuleAssets: async () => {},
            registerTool: (name: string, _description: string, handler: (options: { input: { action: string } }) => Promise<vscode.LanguageModelToolResult>) => {
                tools.set(name, handler);
                return new vscode.Disposable(() => tools.delete(name));
            },
            listActors: () => [{ id: 'a', name: 'Actor' }],
            onDidScanActors: scan.event,
            indicateActor: (id: string, icon: vscode.ThemeIcon) => {
                held.set(id, icon.id);
                return new vscode.Disposable(() => { held.delete(id); });
            },
        };
        vi.spyOn(vscode.extensions, 'getExtension').mockReturnValue({ exports: core } as vscode.Extension<unknown>);
        const contexts = vi.spyOn(vscode.commands, 'executeCommand');
        const subscriptions: vscode.Disposable[] = [];
        const api = await activate({
            subscriptions, asAbsolutePath: (p: string) => p,
            globalState: { get: () => undefined, update: async () => {} },
        } as unknown as vscode.ExtensionContext);
        expect(api?.version).toBe(2);
        if (!api) { throw new Error('PIM did not activate'); }

        const taskOf = (id: string) => ({ id, subject: id, status: 'notStarted' as const, priority: 'normal' as const, isComplete: false, categories: [], source: 'x' });
        const provider = (id: string, parts: { category?: string | null; task?: string; mail?: boolean }): PimProvider => ({
            id, displayName: id, accounts: async () => [],
            capabilities: {
                ...(parts.category !== undefined ? { categories: ['read', 'set', 'delete', 'rename'] as const } : {}),
                ...(parts.task ? { tasks: ['read', 'create', 'update', 'delete'] as const } : {}),
                ...(parts.mail !== undefined ? { mail: ['scopeStatus'] as const } : {}),
            },
            ...(parts.category !== undefined ? { categories: {
                getCategories: async () => (parts.category === null ? [] : [{ name: parts.category!, color: 0, source: id }]),
                setCategory: async () => {}, deleteCategory: async () => {}, renameCategory: async () => {},
            } } : {}),
            ...(parts.task ? { tasks: {
                getTasks: async () => [taskOf(parts.task!)], setTask: async () => taskOf(parts.task!),
                modifyTask: async () => {}, deleteTask: async () => {},
            } } : {}),
            ...(parts.mail !== undefined ? { mail: {
                listMessages: async () => [], getMessage: async () => { throw new Error('unused'); }, listScopes: async () => [],
                getScopeStatus: async () => [{ account: 'x', scope: 'Actor', unread: 1, flagged: parts.mail!, checked: true }],
            } } : {}),
        });        const get = async (name: string) => {
            const tool = tools.get(name);
            if (!tool) { throw new Error(`Missing tool ${name}`); }
            const result = await tool({ input: { action: 'get' } });
            return (result.content[0] as vscode.LanguageModelTextPart).value;
        };

        const pA = api.registerProvider(provider('pa', { category: 'A', task: 'A' }));
        const pB = api.registerProvider(provider('pb', { category: 'B', task: 'B' }));
        await vi.waitFor(async () => {
            expect(JSON.parse(await get('jarvis_pim_category')).categories.map((c: { name: string }) => c.name)).toEqual(['A', 'B']);
        });
        expect(JSON.parse(await get('jarvis_pim_task')).tasks.map((t: { id: string }) => t.id)).toEqual(['A', 'B']);
        pA.dispose();
        pA.dispose();
        expect(JSON.parse(await get('jarvis_pim_category')).categories.map((c: { name: string }) => c.name)).toEqual(['B']);
        expect(JSON.parse(await get('jarvis_pim_task')).tasks.map((t: { id: string }) => t.id)).toEqual(['B']);
        expect(contexts).toHaveBeenLastCalledWith('setContext', 'jarvis.pim.hasCategoryProviders', true);

        const tree = vi.mocked(vscode.window.registerTreeDataProvider).mock.calls
            .find(([id]) => id === 'jarvisCategories')?.[1];
        if (!tree) { throw new Error('Categories tree was not registered'); }
        const empty = api.registerProvider(provider('empty', { category: null }));
        const mixedNodes = await tree.getChildren?.();
        expect(mixedNodes).toHaveLength(1);
        expect((await tree.getTreeItem(mixedNodes![0])).label).toBe('B');

        const unread = api.registerProvider(provider('mu', { mail: false }));
        const flagged = api.registerProvider(provider('mf', { mail: true }));
        await vi.waitFor(() => expect(held.get('a')).toBe('flag'));
        flagged.dispose();
        flagged.dispose();
        await vi.waitFor(() => expect(held.get('a')).toBe('mail'));
        unread.dispose();
        await vi.waitFor(() => expect(held.has('a')).toBe(false));

        pB.dispose();
        expect(contexts).toHaveBeenLastCalledWith('setContext', 'jarvis.pim.hasCategoryProviders', true);
        const nodes = await tree.getChildren?.();
        expect(nodes).toHaveLength(1);
        expect((await tree.getTreeItem(nodes![0])).label).toBe('no categories');
        empty.dispose();
        expect(contexts).toHaveBeenLastCalledWith('setContext', 'jarvis.pim.hasCategoryProviders', false);
        expect(await get('jarvis_pim_category')).toContain('No category providers');
        expect(await get('jarvis_pim_task')).toContain('No task providers');
        subscriptions.forEach(subscription => subscription.dispose());
    });
});
