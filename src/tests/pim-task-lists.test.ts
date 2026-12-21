// Verifies: REQ_PIM_TASKPROVIDER, SPEC_PIM_ITASKPROVIDER, REQ_PIM_TASKSERVICE, SPEC_PIM_TASKSERVICE,
//           REQ_PIM_TASKEDITOR, SPEC_PIM_TASKEDITOR, REQ_PIM_TASKTOOL, SPEC_PIM_TASKTOOL,
//           REQ_OLK_TASKPROVIDER, SPEC_OLK_TASKPROVIDER (K157)
import { describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import type { ITaskProvider, Task } from '../../packages/pim/src/ITaskProvider';
import { DomainCache } from '../../packages/pim/src/DomainCache';
import {
    isTaskListVisible, parseVisibleTaskListKey, TaskService,
} from '../../packages/pim/src/TaskService';
import { TaskTreeProvider } from '../../packages/pim/src/TaskTreeProvider';
import {
    handleTaskMessage, readVisibleTaskListsConfig, type TaskHostMessage,
} from '../../packages/pim/src/TaskViewProvider';

const root = path.resolve(__dirname, '../..');

function makeTask(id: string, over: Partial<Task> = {}): Task {
    return {
        id,
        subject: `Task ${id}`,
        status: 'notStarted',
        priority: 'normal',
        isComplete: false,
        categories: [],
        account: 'a1',
        list: '@Default',
        source: 'outlook',
        ...over,
    };
}

describe('K157: task list allowlist (unset = all active, explicit [] = none)', () => {
    it('parses keys preserving colons and distinguishes undefined from []', () => {
        expect(parseVisibleTaskListKey('outlook:a1:Team: Berlin')).toEqual({
            provider: 'outlook', account: 'a1', list: 'Team: Berlin',
        });
        expect(parseVisibleTaskListKey('bad')).toBeUndefined();
        expect(parseVisibleTaskListKey('p::l')).toBeUndefined();

        expect(isTaskListVisible(undefined, 'outlook', 'a1', '@Default')).toBe(true);
        expect(isTaskListVisible(undefined, 'outlook', 'a1', 'Ideas')).toBe(true);
        expect(isTaskListVisible([], 'outlook', 'a1', '@Default')).toBe(false);
        expect(isTaskListVisible([], 'outlook', 'a1', 'Ideas')).toBe(false);
        expect(isTaskListVisible(['outlook:a1:Ideas'], 'outlook', 'a1', 'Ideas')).toBe(true);
        expect(isTaskListVisible(['outlook:a1:Ideas'], 'outlook', 'a1', '@Default')).toBe(false);
    });

    it('TaskService lists sorted task lists, filters by allowlist, and lets explicit list bypass it', async () => {
        const service = new TaskService();
        let allowlist: string[] | undefined;
        service.setVisibleListsReader(() => allowlist);
        const getTasks = vi.fn(async () => [
            makeTask('1', { list: '@Default' }),
            makeTask('2', { list: 'Ideas' }),
            makeTask('3', { list: 'Shared', scope: 'Dev' }),
        ]);
        const provider: ITaskProvider = {
            source: 'outlook',
            listTaskLists: async () => [
                { account: 'a1', list: 'Shared', isDefault: false },
                { account: 'a1', list: 'Ideas', isDefault: false },
                { account: 'a1', list: '@Default', isDefault: true },
            ],
            getTasks,
            setTask: async t => makeTask('new', t),
            modifyTask: async () => undefined,
            deleteTask: async () => undefined,
        };
        service.addProvider(provider);

        // Unset => all active, Default first then alphabetical
        const discovered = await service.listTaskLists();
        expect(discovered.lists.map(l => [l.list, l.visible])).toEqual([
            ['@Default', true],
            ['Ideas', true],
            ['Shared', true],
        ]);
        expect((await service.getTasks()).map(t => t.id)).toEqual(['1', '2', '3']);

        // Restricted allowlist
        allowlist = ['outlook:a1:Ideas'];
        service.invalidate();
        expect((await service.getTasks()).map(t => t.id)).toEqual(['2']);
        expect((await service.listTaskLists()).lists.filter(l => l.visible).map(l => l.list)).toEqual(['Ideas']);

        // Explicit [] => zero tasks, no provider call
        allowlist = [];
        getTasks.mockClear();
        expect(await service.getTasks()).toEqual([]);
        expect(getTasks).not.toHaveBeenCalled();

        // Explicit list bypasses allowlist
        expect((await service.getTasks({ list: 'Shared' })).map(t => t.id)).toEqual(['3']);
        expect(getTasks).toHaveBeenCalledWith({ list: 'Shared' });
    });

    it('TaskTreeProvider lists only unassigned tasks and opens focused view', async () => {
        const service = new TaskService();
        service.addProvider({
            source: 'outlook',
            getTasks: async () => [
                makeTask('u1', { subject: 'Buy milk', list: 'Ideas' }),
                makeTask('s1', { subject: 'Ship K157', scope: 'Dev' }),
            ],
            setTask: async t => makeTask('new', t),
            modifyTask: async () => undefined,
            deleteTask: async () => undefined,
        });
        const tree = new TaskTreeProvider(service);
        const children = await tree.getChildren();
        expect(children.map(t => t.id)).toEqual(['u1']);
        const item = tree.getTreeItem(children[0]);
        expect(item.description).toBe('Ideas');
        expect(item.command).toMatchObject({ command: 'jarvis.openTaskFocused', arguments: [{ id: 'u1', source: 'outlook' }] });
        tree.dispose();
    });

    it('handleTaskMessage handles setLists validation and manifest declares jarvisTasks + ACTORS button', async () => {
        const service = new TaskService();
        const setVisibleTaskLists = vi.fn(async () => undefined);
        const posted: TaskHostMessage[] = [];
        await handleTaskMessage(service, { type: 'setLists', keys: ['bad'] }, m => posted.push(m), { setVisibleTaskLists });
        expect(setVisibleTaskLists).not.toHaveBeenCalled();
        await handleTaskMessage(service, { type: 'setLists', keys: [] }, m => posted.push(m), { setVisibleTaskLists });
        expect(setVisibleTaskLists).toHaveBeenCalledWith([]);
        await handleTaskMessage(service, { type: 'setLists', keys: null }, m => posted.push(m), { setVisibleTaskLists });
        expect(setVisibleTaskLists).toHaveBeenCalledWith(undefined);

        const pim = JSON.parse(fs.readFileSync(path.join(root, 'packages/pim/package.json'), 'utf8'));
        expect(pim.contributes.views['jarvis-explorer']).toContainEqual(
            expect.objectContaining({ id: 'jarvisTasks', when: 'jarvis.pim.hasTaskProviders' }),
        );
        expect(pim.contributes.menus['view/title']).toContainEqual(
            expect.objectContaining({ command: 'jarvis.openTasks', when: 'view == jarvisActors && jarvis.pim.hasTaskProviders', group: 'navigation@4' }),
        );
        const tool = pim.contributes.languageModelTools.find((t: { name: string }) => t.name === 'jarvis_pim_task');
        expect(tool.inputSchema.properties.action.enum).toEqual(['get', 'set', 'modify', 'delete', 'open', 'lists', 'setVisible']);
        expect(tool.modelDescription.length).toBeLessThanOrEqual(400);
        expect(tool.modelDescription.startsWith('jarvis_pim:')).toBe(true);
        expect(pim.contributes.viewsWelcome).toContainEqual(
            expect.objectContaining({ view: 'jarvisTasks' }),
        );
    });

    it('K165: readVisibleTaskListsConfig uses inspect() so unset returns undefined and explicit [] is preserved', () => {
        let inspected: { globalValue?: unknown; workspaceValue?: unknown; workspaceFolderValue?: unknown } = {};
        const spy = vi.spyOn(vscode.workspace, 'getConfiguration').mockReturnValue({
            get: () => [],
            inspect: () => inspected,
        } as unknown as vscode.WorkspaceConfiguration);
        try {
            inspected = {};
            expect(readVisibleTaskListsConfig()).toBeUndefined();

            inspected = { globalValue: [] };
            expect(readVisibleTaskListsConfig()).toEqual([]);

            inspected = { globalValue: ['p:a:G'], workspaceValue: ['p:a:W'] };
            expect(readVisibleTaskListsConfig()).toEqual(['p:a:W']);

            inspected = { globalValue: ['p:a:G'], workspaceValue: ['p:a:W'], workspaceFolderValue: [] };
            expect(readVisibleTaskListsConfig()).toEqual([]);
        } finally {
            spy.mockRestore();
        }
    });

    it('K165: DomainCache.refresh() deduplicates concurrent calls while preserving invalidate() generation semantics', async () => {
        let calls = 0;
        let resolveFirst!: (v: string[]) => void;
        let resolveSecond!: (v: string[]) => void;
        const cache = new DomainCache<string[]>(() => {
            calls++;
            return new Promise<string[]>(resolve => {
                if (calls === 1) { resolveFirst = resolve; }
                else { resolveSecond = resolve; }
            });
        });

        const p1 = cache.refresh();
        const p2 = cache.refresh();
        expect(calls).toBe(1);
        expect(p1).toBe(p2);

        cache.invalidate();
        const p3 = cache.refresh();
        expect(calls).toBe(2);

        resolveFirst(['stale']);
        await p1;
        expect(cache.get()).toBeUndefined();

        resolveSecond(['fresh']);
        expect(await p3).toEqual(['fresh']);
        expect(cache.get()).toEqual(['fresh']);
    });
});

vi.mock('child_process', async () => {
    const { fakeSpawn: createFakeSpawn } = await import('./fakeComWorker');
    const execFile = vi.fn();
    return {
        execFile,
        spawn: createFakeSpawn(execFile as never),
    };
});

describe('SPEC_OLK_TASKPROVIDER (K157): OutlookTaskProvider listTaskLists and targeting', () => {
    it.skipIf(process.platform !== 'win32')('discovers task lists with short account handles and targets setTask', async () => {
        const cp = await import('child_process');
        const execFile = vi.mocked(cp.execFile);
        execFile.mockReset();

        const calls: Record<string, unknown>[] = [];
        execFile.mockImplementation((file, _args, options, cb) => {
            if (file === 'tasklist') {
                (cb as (err: unknown, out?: string) => void)(null, '"OUTLOOK.EXE","1234"');
                return {} as never;
            }
            const input = JSON.parse(String((options as { env?: Record<string, string> })?.env?.JARVIS_PIM_INPUT ?? '{}'));
            calls.push(input);
            if (calls.length === 1) {
                (cb as (err: unknown, out?: string) => void)(null, JSON.stringify([
                    { storeId: 'STORE-1', list: '@Default', isDefault: true },
                    { storeId: 'STORE-1', list: 'Ideas', isDefault: false },
                ]));
            } else {
                (cb as (err: unknown, out?: string) => void)(null, 'created-1');
            }
            return {} as never;
        });

        const { ComWorker } = await import('../../packages/pim-outlook-com/src/ComRunner');
        const { OutlookTaskProvider } = await import('../../packages/pim-outlook-com/src/OutlookTaskProvider');
        const worker = new ComWorker({ warn: vi.fn() });
        const provider = new OutlookTaskProvider({ warn: vi.fn(), info: vi.fn() }, worker);
        try {
            const lists = await provider.listTaskLists();
            expect(lists).toHaveLength(2);
            expect(lists[0].account).toMatch(/^a[0-9a-f]{8}$/);
            expect(lists[1]).toMatchObject({ list: 'Ideas', isDefault: false });

            await provider.setTask({ subject: 'Note', account: lists[1].account, list: 'Ideas' });
            expect(calls[1]).toMatchObject({ storeId: 'STORE-1', list: 'Ideas' });
        } finally {
            worker.dispose();
        }
    });

    it.skipIf(process.platform !== 'win32')('K165: cold-start filtered getTasks populates storeHandles first and logs skipped items', async () => {
        const cp = await import('child_process');
        const execFile = vi.mocked(cp.execFile);
        execFile.mockReset();

        const scriptsSeen: string[] = [];
        const inputsSeen: Record<string, unknown>[] = [];
        execFile.mockImplementation((file, args, options, cb) => {
            if (file === 'tasklist') {
                (cb as (err: unknown, out?: string) => void)(null, '"OUTLOOK.EXE","1234"');
                return {} as never;
            }
            const script = String((args as string[])[2] ?? '');
            const input = JSON.parse(String((options as { env?: Record<string, string> })?.env?.JARVIS_PIM_INPUT ?? '{}'));
            scriptsSeen.push(script);
            inputsSeen.push(input);
            if (scriptsSeen.length === 1) {
                (cb as (err: unknown, out?: string) => void)(null, JSON.stringify([
                    { storeId: 'STORE-COLD', list: '@Default', isDefault: true },
                ]));
            } else {
                (cb as (err: unknown, out?: string) => void)(null, JSON.stringify({
                    items: [{ Id: 't1', Subject: 'Cold', DueDate: null, Status: 0, Priority: 1, IsComplete: false, CompletedDate: null, Categories: '', Body: '', StoreId: 'STORE-COLD', List: '@Default' }],
                    skipped: 2,
                }));
            }
            return {} as never;
        });

        const { ComWorker } = await import('../../packages/pim-outlook-com/src/ComRunner');
        const { LIST_TASK_LISTS_SCRIPT, GET_TASKS_SCRIPT, OutlookTaskProvider } = await import('../../packages/pim-outlook-com/src/OutlookTaskProvider');
        const warn = vi.fn();
        const worker = new ComWorker({ warn });
        const provider = new OutlookTaskProvider({ warn, info: vi.fn() }, worker);
        try {
            const tasks = await provider.getTasks({ listKeys: ['outlook:adeadbeef:@Default'] });
            expect(scriptsSeen[0]).toBe(LIST_TASK_LISTS_SCRIPT);
            expect(scriptsSeen[1]).toBe(GET_TASKS_SCRIPT);
            expect(inputsSeen[1].storeHandles).toBeDefined();
            expect(tasks).toHaveLength(1);
            expect(warn).toHaveBeenCalledWith(expect.stringContaining('skipped 2'));
        } finally {
            worker.dispose();
        }
    });

    it.skipIf(process.platform !== 'win32')('all OutlookTaskProvider PowerShell scripts parse cleanly in PowerShell 5.1', async () => {
        const { execFileSync } = await vi.importActual<typeof import('child_process')>('child_process');
        const mod = await import('../../packages/pim-outlook-com/src/OutlookTaskProvider');
        const scripts = [
            ['LIST_TASK_LISTS_SCRIPT', mod.LIST_TASK_LISTS_SCRIPT],
            ['GET_TASKS_SCRIPT', mod.GET_TASKS_SCRIPT],
            ['SET_TASK_SCRIPT', mod.SET_TASK_SCRIPT],
            ['MODIFY_TASK_SCRIPT', mod.MODIFY_TASK_SCRIPT],
            ['DELETE_TASK_SCRIPT', mod.DELETE_TASK_SCRIPT],
        ] as const;
        for (const [name, script] of scripts) {
            const b64 = Buffer.from(script, 'utf8').toString('base64');
            const cmd = [
                `$src = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${b64}'))`,
                '$tokens = $null; $errs = $null',
                '[void][System.Management.Automation.Language.Parser]::ParseInput($src, [ref]$tokens, [ref]$errs)',
                'if ($errs.Count -gt 0) { $errs | ForEach-Object { Write-Output $_.Message }; exit 1 }',
            ].join('; ');
            expect(() => execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', cmd], { encoding: 'utf8' }), name).not.toThrow();
        }
    });
});
