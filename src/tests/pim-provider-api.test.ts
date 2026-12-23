import { afterEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { ActorMailStatus } from '../../packages/pim/src/ActorMailStatus';
import { CategoryService } from '../../packages/pim/src/CategoryService';
import { TaskService } from '../../packages/pim/src/TaskService';
import { activate as activateOutlook } from '../../packages/pim-outlook-com/src/extension';
import type { ICategoryProvider } from '../../packages/pim/src/ICategoryProvider';
import type { ITaskProvider } from '../../packages/pim/src/ITaskProvider';
import type { PimProvider, ScopeStatus } from '../../packages/pim/src/api';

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

    function mailProvider(id: string, status: () => Promise<ScopeStatus[]>): PimProvider {
        return {
            id, displayName: id, capabilities: { mail: ['scopeStatus'] }, accounts: async () => [],
            mail: { listMessages: vi.fn(), getMessage: vi.fn(), listScopes: vi.fn(), getScopeStatus: vi.fn(status) } as never,
        };
    }
    const rows = (unread: number, flagged: boolean): ScopeStatus[] => [{ account: 'x', scope: 'A', unread, flagged, checked: true }];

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
        const unread = mailProvider('unread', async () => rows(2, false));
        const flagged = mailProvider('flagged', async () => rows(0, true));
        const failing = mailProvider('failed', async () => { throw new Error('offline'); });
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
        let finish!: (folders: ScopeStatus[]) => void;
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
        const provider = mailProvider('deferred', () => new Promise<ScopeStatus[]>(resolve => { finish = resolve; }));
        status.addProvider(provider);
        await vi.waitFor(() => expect(provider.mail!.getScopeStatus).toHaveBeenCalled());
        expect(status.removeProvider(provider)).toBe(true);
        finish(rows(0, true));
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
        const provider = mailProvider('mail', async () => rows(1, false));
        status.addProvider(provider);
        await new Promise(resolve => setImmediate(resolve));
        expect(held.get('a')).toBe('mail');

        status.removeProvider(provider);
        expect(held.get('a')).toBeUndefined();
        status.dispose();
    });

    it('a failed background read keeps the last indicator and the last flag (resilience)', async () => {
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
        const results: (() => Promise<ScopeStatus[]>)[] = [
            async () => rows(0, true),
            async () => { throw new Error('timed out'); },
            async () => [{ account: 'x', scope: 'A', unread: 0, flagged: false, checked: false }],
            async () => rows(0, false),
        ];
        const status = new ActorMailStatus(api, { warn: vi.fn() }, false);
        status.addProvider(mailProvider('p', () => results.shift()!()));
        await new Promise(resolve => setImmediate(resolve));
        expect(held.get('a')).toBe('flag');
        const expected = ['flag', 'flag', undefined];
        for (const kind of expected) {
            emitter.fire();
            await new Promise(resolve => setImmediate(resolve));
            expect(held.get('a')).toBe(kind);
        }
        status.dispose();
    });
});
describe('REQ_OLK_ENABLE / REQ_OLK_CATENABLE / REQ_OLK_TASKENABLE: live registration', () => {
    it('registers one provider per facet set, re-registers only on change and disposes on shutdown', () => {
        const values = new Map<string, boolean>();
        const changes = new vscode.EventEmitter<vscode.ConfigurationChangeEvent>();
        vi.spyOn(vscode.workspace, 'getConfiguration').mockReturnValue({
            get: (key: string, fallback: boolean) => values.get(key) ?? fallback,
        } as vscode.WorkspaceConfiguration);
        vi.spyOn(vscode.workspace, 'onDidChangeConfiguration').mockImplementation(changes.event);

        const active = new Set<PimProvider>();
        const registerProvider = vi.fn((provider: PimProvider) => {
            active.add(provider);
            return new vscode.Disposable(() => { active.delete(provider); });
        });
        vi.spyOn(vscode.extensions, 'getExtension').mockReturnValue({ exports: { version: 2, registerProvider } } as vscode.Extension<unknown>);
        const subscriptions: vscode.Disposable[] = [];
        activateOutlook({ subscriptions } as vscode.ExtensionContext);
        const facets = () => [...active].map(p => Object.keys(p.capabilities).sort().join('+'));
        const set = (key: string, value: boolean) => {
            values.set(key, value);
            changes.fire({ affectsConfiguration: section => section === 'jarvis.outlook' });
        };

        expect(facets()).toEqual([]);
        set('outlook.enabled', true);
        expect(facets()).toEqual(['calendar+mail+tasks']);
        set('outlook.categories.enabled', true);
        expect(facets()).toEqual(['calendar+categories+mail+tasks']);
        set('outlook.tasks.enabled', false);
        expect(facets()).toEqual(['calendar+categories+mail']);
        expect(registerProvider).toHaveBeenCalledTimes(3);
        set('outlook.categories.enabled', true);
        expect(registerProvider).toHaveBeenCalledTimes(3);
        const [provider] = [...active];
        expect(provider.id).toBe('outlook');
        expect(provider.displayName).toBe('Jarvis PIM Outlook COM');
        expect(provider.capabilities.mail).toEqual([
            'list', 'get', 'scopes', 'scopeStatus', 'setRead', 'setFlag', 'assignScope', 'ensureScope', 'createReplyDraft', 'createForwardDraft', 'reveal', 'saveAttachment', 'search', 'thread',
        ]);
        set('outlook.enabled', false);
        expect(facets()).toEqual([]);
        set('outlook.enabled', true);
        expect(facets()).toHaveLength(1);
        subscriptions.forEach(subscription => subscription.dispose());
        expect(facets()).toEqual([]);
    });
});

describe('SPEC_MOD_PIM_PKG / SPEC_MOD_PIM_OLK_PKG: extension boundary', () => {
    it('PIM exports v2 and contains no concrete Outlook integration', () => {
        const source = read('packages/pim/src/extension.ts');
        expect(source).toContain('version: 2');
        expect(source).toContain('registerProvider');
        expect(source).not.toContain('registerMailProvider');
        expect(source).not.toContain('OutlookCategoryProvider');
        expect(source).not.toContain('jarvis.outlook');
        const manifest = JSON.parse(read('packages/pim/package.json'));
        expect(manifest.types).toBe('./out/api.d.ts');
        expect(manifest.contributes.configuration).toHaveLength(1);
        expect(manifest.contributes.configuration[0].title).toBe('Jarvis PIM');
        expect(Object.keys(manifest.contributes.configuration[0].properties)).toEqual([
            'jarvis.pim.defaultActor',
            'jarvis.pim.calendar.visible',
            'jarvis.pim.tasks.autoSaveDelaySeconds',
            'jarvis.pim.tasks.visible',
            'jarvis.pim.mail.quickSendUnreadText',
            'jarvis.pim.mail.quickSendFlaggedText',
            'jarvis.pim.tasks.quickSendUrgentText',
            'jarvis.pim.tasks.quickSendSoonText',
        ]);
        expect(manifest.contributes.configuration[0].properties['jarvis.pim.calendar.visible'].scope).toBe('resource');
        expect(manifest.contributes.configuration[0].properties['jarvis.pim.tasks.autoSaveDelaySeconds']).toMatchObject({
            type: 'integer', minimum: 0, maximum: 300, default: 0,
        });
        expect(manifest.contributes.configuration[0].properties['jarvis.pim.tasks.visible']).toMatchObject({
            type: 'array', scope: 'resource',
        });
        expect(manifest.contributes.configuration[0].properties['jarvis.pim.tasks.visible'].default).toBeUndefined();
        expect(manifest.contributes.configuration[0].properties['jarvis.pim.mail.quickSendUnreadText']).toMatchObject({
            type: 'string', default: 'new emails', scope: 'resource',
        });
        expect(manifest.contributes.configuration[0].properties['jarvis.pim.mail.quickSendFlaggedText']).toMatchObject({
            type: 'string', default: 'new emails with Flags', scope: 'resource',
        });
        expect(manifest.contributes.configuration[0].properties['jarvis.pim.tasks.quickSendUrgentText']).toMatchObject({
            type: 'string', default: 'please check overdue or due tasks', scope: 'resource',
        });
        expect(manifest.contributes.configuration[0].properties['jarvis.pim.tasks.quickSendSoonText']).toMatchObject({
            type: 'string', default: 'please check upcoming tasks', scope: 'resource',
        });
    });

    it('Outlook COM depends on PIM and registers only under the provider settings', () => {
        const manifest = JSON.parse(read('packages/pim-outlook-com/package.json'));
        expect(manifest.extensionDependencies).toEqual(['enthali.jarvis-pim']);
        expect(manifest.displayName).toBe('Jarvis PIM Outlook COM');
        expect(manifest.contributes.views).toBeUndefined();
        expect(manifest.contributes.commands).toBeUndefined();
        const source = read('packages/pim-outlook-com/src/extension.ts');
        expect(source).toContain('api.version !== 2');
        expect(source).toContain('registerProvider');
    });
});
