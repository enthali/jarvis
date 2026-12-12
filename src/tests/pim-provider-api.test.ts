import { afterEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { ActorMailStatus } from '../../packages/pim/src/ActorMailStatus';
import { CategoryService } from '../../packages/pim/src/CategoryService';
import { TaskService } from '../../packages/pim/src/TaskService';
import { activate as activateOutlook } from '../../packages/pim-outlook-com/src/extension';
import type { ICategoryProvider, IMailProvider, ITaskProvider } from '../../packages/pim/src/api';

const root = path.resolve(__dirname, '../..');
const read = (file: string): string => fs.readFileSync(path.join(root, file), 'utf8');

afterEach(() => vi.restoreAllMocks());

describe('SPEC_PIM_API: provider registration lifecycle', () => {
    it('CategoryService removes the exact registered instance and invalidates cached data', async () => {
        let reads = 0;
        const provider: ICategoryProvider = {
            source: 'one',
            getCategories: vi.fn(async () => {
                reads++;
                return [{ name: `c${reads}`, color: 1, source: 'one' }];
            }),
            setCategory: vi.fn(async () => {}),
            deleteCategory: vi.fn(async () => {}),
            renameCategory: vi.fn(async () => {}),
        };
        const service = new CategoryService({ error: vi.fn() } as unknown as vscode.LogOutputChannel);
        service.addProvider(provider);
        expect((await service.getCategories())[0].name).toBe('c1');
        expect(service.removeProvider(provider)).toBe(true);
        expect(service.removeProvider(provider)).toBe(false);
        expect(service.hasProviders()).toBe(false);
        expect(await service.refresh()).toEqual([]);
    });

    it('TaskService removes the exact registered instance and invalidates cached data', async () => {
        const provider: ITaskProvider = {
            source: 'one',
            getTasks: vi.fn(async () => []),
            setTask: vi.fn(async task => ({
                id: 'one',
                subject: task.subject ?? '',
                status: task.status ?? 'notStarted',
                priority: task.priority ?? 'normal',
                isComplete: false,
                categories: task.categories ?? [],
                source: 'one',
            })),
            modifyTask: vi.fn(async () => {}),
            deleteTask: vi.fn(async () => {}),
        };
        const service = new TaskService();
        service.addProvider(provider);
        expect(service.removeProvider(provider)).toBe(true);
        expect(service.removeProvider(provider)).toBe(false);
        expect(service.hasProviders()).toBe(false);
    });

    it('REQ_PIM_API AC-3: a removed category provider cannot repopulate the cache with an earlier read', async () => {
        let finish!: (categories: { name: string; color: number; source: string }[]) => void;
        const provider: ICategoryProvider = {
            source: 'one',
            getCategories: vi.fn(() => new Promise<{ name: string; color: number; source: string }[]>(resolve => { finish = resolve; })),
            setCategory: vi.fn(async () => {}),
            deleteCategory: vi.fn(async () => {}),
            renameCategory: vi.fn(async () => {}),
        };
        const service = new CategoryService({ error: vi.fn() } as unknown as vscode.LogOutputChannel);
        service.addProvider({
            ...provider, source: 'other',
            getCategories: vi.fn(async () => [{ name: 'live', color: 2, source: 'other' }]),
        });
        service.addProvider(provider);
        const oldRead = service.getCategories();
        await vi.waitFor(() => expect(provider.getCategories).toHaveBeenCalled());
        service.removeProvider(provider);
        const live = [{ name: 'live', color: 2, source: 'other' }];
        expect(await service.getCategories()).toEqual(live);
        finish([{ name: 'stale', color: 1, source: 'one' }]);
        await oldRead;
        expect(await service.getCategories()).toEqual(live);
    });

    it('REQ_PIM_API AC-4: a removed task provider cannot repopulate the cache with an earlier read', async () => {
        const stale = {
            id: 'one', subject: 'stale', status: 'notStarted' as const,
            priority: 'normal' as const, isComplete: false, categories: [], source: 'one',
        };
        let finish!: (tasks: typeof stale[]) => void;
        const provider: ITaskProvider = {
            source: 'one',
            getTasks: vi.fn(() => new Promise<typeof stale[]>(resolve => { finish = resolve; })),
            setTask: vi.fn(async () => stale),
            modifyTask: vi.fn(async () => {}),
            deleteTask: vi.fn(async () => {}),
        };
        const service = new TaskService();
        const live = { ...stale, id: 'other', subject: 'live', source: 'other' };
        service.addProvider({
            ...provider, source: 'other', getTasks: vi.fn(async () => [live]),
        });
        service.addProvider(provider);
        const oldRead = service.getTasks();
        await vi.waitFor(() => expect(provider.getTasks).toHaveBeenCalled());
        service.removeProvider(provider);
        expect(await service.getTasks()).toEqual([live]);
        finish([stale]);
        await oldRead;
        expect(await service.getTasks()).toEqual([live]);
    });

    it('ActorMailStatus isolates provider failures and merges flag before unread', async () => {
        const emitter = new vscode.EventEmitter<void>();
        const held = new Map<string, string>();
        const api = {
            version: 2 as const,
            listActors: () => [{ id: 'a', name: 'A' }],
            onDidScanActors: emitter.event,
            indicateActor: vi.fn((id: string, icon: vscode.ThemeIcon) => {
                held.set(id, icon.id);
                return new vscode.Disposable(() => held.delete(id));
            }),
        } as never;
        const warn = vi.fn();
        const status = new ActorMailStatus(api, { warn }, false);
        const unread: IMailProvider = {
            source: 'unread',
            readActorMail: vi.fn(async () => [{ name: 'A', unread: 2, flagged: false, checked: true }]),
        };
        const flagged: IMailProvider = {
            source: 'flagged',
            readActorMail: vi.fn(async () => [{ name: 'A', unread: 0, flagged: true, checked: true }]),
        };
        const failing: IMailProvider = {
            source: 'failed',
            readActorMail: vi.fn(async () => { throw new Error('offline'); }),
        };
        status.addProvider(unread);
        status.addProvider(flagged);
        status.addProvider(failing);
        emitter.fire();
        await new Promise(resolve => setImmediate(resolve));

        expect(held.get('a')).toBe('flag');
        expect(warn).toHaveBeenCalledWith(expect.stringContaining('offline'));
        status.removeProvider(flagged);
        emitter.fire();
        await new Promise(resolve => setImmediate(resolve));
        expect(held.get('a')).toBe('mail');
        status.dispose();
    });

    it('does not publish an in-flight mail read after the last provider is removed', async () => {
        let finish!: (folders: { name: string; unread: number; flagged: boolean; checked: boolean }[]) => void;
        const held = new Map<string, string>();
        const api = {
            version: 2 as const,
            listActors: () => [{ id: 'a', name: 'A' }],
            onDidScanActors: () => new vscode.Disposable(() => {}),
            indicateActor: vi.fn((id: string, icon: vscode.ThemeIcon) => {
                held.set(id, icon.id);
                return new vscode.Disposable(() => held.delete(id));
            }),
        } as never;
        const status = new ActorMailStatus(api, { warn: vi.fn() }, false);
        const provider: IMailProvider = {
            source: 'deferred',
            readActorMail: vi.fn(() => new Promise(resolve => { finish = resolve; })),
        };
        status.addProvider(provider);
        await vi.waitFor(() => expect(provider.readActorMail).toHaveBeenCalled());
        expect(status.removeProvider(provider)).toBe(true);
        finish([{ name: 'A', unread: 0, flagged: true, checked: true }]);
        await new Promise(resolve => setImmediate(resolve));

        expect(held.get('a')).toBeUndefined();
        expect(api.indicateActor).not.toHaveBeenCalled();
        status.dispose();
    });

    it('clears the current mail indicator immediately when the last provider is removed', async () => {
        const emitter = new vscode.EventEmitter<void>();
        const held = new Map<string, string>();
        const api = {
            version: 2 as const,
            listActors: () => [{ id: 'a', name: 'A' }],
            onDidScanActors: emitter.event,
            indicateActor: vi.fn((id: string, icon: vscode.ThemeIcon) => {
                held.set(id, icon.id);
                return new vscode.Disposable(() => held.delete(id));
            }),
        } as never;
        const status = new ActorMailStatus(api, { warn: vi.fn() }, false);
        const provider: IMailProvider = {
            source: 'mail',
            readActorMail: vi.fn(async () => [{ name: 'A', unread: 1, flagged: false, checked: true }]),
        };
        status.addProvider(provider);
        await new Promise(resolve => setImmediate(resolve));
        expect(held.get('a')).toBe('mail');

        status.removeProvider(provider);
        expect(held.get('a')).toBeUndefined();
        status.dispose();
    });
});

describe('REQ_OLK_ENABLE / REQ_OLK_CATENABLE / REQ_OLK_TASKENABLE: live registration', () => {
    it('switches each capability independently and disposes registrations on shutdown', () => {
        const values = new Map<string, boolean>();
        const changes = new vscode.EventEmitter<vscode.ConfigurationChangeEvent>();
        vi.spyOn(vscode.workspace, 'getConfiguration').mockReturnValue({
            get: (key: string, fallback: boolean) => values.get(key) ?? fallback,
        } as vscode.WorkspaceConfiguration);
        vi.spyOn(vscode.workspace, 'onDidChangeConfiguration').mockImplementation(changes.event);

        const active = { category: new Set<object>(), task: new Set<object>(), mail: new Set<object>() };
        const register = (kind: keyof typeof active) => vi.fn((provider: object) => {
            active[kind].add(provider);
            return new vscode.Disposable(() => { active[kind].delete(provider); });
        });
        const api = {
            version: 1,
            registerCategoryProvider: register('category'),
            registerTaskProvider: register('task'),
            registerMailProvider: register('mail'),
        };
        vi.spyOn(vscode.extensions, 'getExtension').mockReturnValue({ exports: api } as vscode.Extension<unknown>);
        const subscriptions: vscode.Disposable[] = [];
        activateOutlook({ subscriptions } as vscode.ExtensionContext);
        const counts = () => [active.category.size, active.task.size, active.mail.size];
        const set = (key: string, value: boolean) => {
            values.set(key, value);
            changes.fire({ affectsConfiguration: section => section === 'jarvis.outlook' });
        };

        expect(counts()).toEqual([0, 0, 0]);
        set('outlook.enabled', true);
        expect(counts()).toEqual([0, 1, 1]);
        set('outlook.categories.enabled', true);
        expect(counts()).toEqual([1, 1, 1]);
        const task = [...active.task][0];
        const mail = [...active.mail][0];
        set('outlook.categories.enabled', false);
        expect(counts()).toEqual([0, 1, 1]);
        expect(active.task.has(task)).toBe(true);
        expect(active.mail.has(mail)).toBe(true);
        set('outlook.tasks.enabled', false);
        set('outlook.categories.enabled', true);
        expect(counts()).toEqual([1, 0, 1]);
        set('outlook.enabled', false);
        expect(counts()).toEqual([0, 0, 0]);
        set('outlook.enabled', true);
        expect(counts()).toEqual([1, 0, 1]);
        subscriptions.forEach(subscription => subscription.dispose());
        expect(counts()).toEqual([0, 0, 0]);
    });
});

describe('SPEC_MOD_PIM_PKG / SPEC_MOD_PIM_OLK_PKG: extension boundary', () => {
    it('PIM exports v1 and contains no concrete Outlook integration', () => {
        const source = read('packages/pim/src/extension.ts');
        expect(source).toContain('version: 1');
        expect(source).toContain('registerCategoryProvider');
        expect(source).toContain('registerTaskProvider');
        expect(source).toContain('registerMailProvider');
        expect(source).not.toContain('OutlookCategoryProvider');
        expect(source).not.toContain('jarvis.outlook');
        const manifest = JSON.parse(read('packages/pim/package.json'));
        expect(manifest.types).toBe('./out/api.d.ts');
        expect(manifest.contributes.configuration).toBeUndefined();
    });

    it('Outlook COM depends on PIM and registers only under the provider settings', () => {
        const manifest = JSON.parse(read('packages/pim-outlook-com/package.json'));
        expect(manifest.extensionDependencies).toEqual(['enthali.jarvis-pim']);
        expect(manifest.contributes.views).toBeUndefined();
        expect(manifest.contributes.commands).toBeUndefined();
        const source = read('packages/pim-outlook-com/src/extension.ts');
        expect(source).toContain('api.version !== 1');
        expect(source).toContain('registerCategoryProvider');
        expect(source).toContain('registerTaskProvider');
        expect(source).toContain('registerMailProvider');
    });
});
