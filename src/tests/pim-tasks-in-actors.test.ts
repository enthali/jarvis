// Verifies: REQ_ENG_ACTORCHILDREN, SPEC_ENG_ACTORCHILDREN, REQ_ENG_ACTORINDICATOR, SPEC_ENG_ACTORINDICATOR,
//           REQ_OLK_TASKPROVIDER, SPEC_OLK_TASKPROVIDER, REQ_PIM_TASKPROVIDER, SPEC_PIM_ITASKPROVIDER,
//           REQ_PIM_TASKSERVICE, SPEC_PIM_TASKSERVICE, REQ_PIM_TASKEDITOR, SPEC_PIM_TASKEDITOR,
//           REQ_PIM_TASKTOOL, SPEC_PIM_TASKTOOL, REQ_ACTOR_MAIL, SPEC_ACTOR_MAIL
import { describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import { ActorTreeProvider } from '../../packages/core/src/engine/actors/actorTreeProvider';
import { TaskService } from '../../packages/pim/src/TaskService';
import type { ITaskProvider, Task } from '../../packages/pim/src/ITaskProvider';
import {
    ActorTaskStatus, computeTaskIndicatorPriority, TASK_SOON_PRIORITY, TASK_URGENT_PRIORITY,
} from '../../packages/pim/src/ActorTaskStatus';
import {
    handleTaskMessage, normalizeAutoSaveDelaySeconds, type TaskHostMessage,
} from '../../packages/pim/src/TaskViewProvider';
import {
    autoSizeHeightPx, groupTasksByActor, matchesTaskFilter, normalizeTaskSubject,
    personalCategoriesOf, taskUrgency,
} from '../../packages/pim/webview/taskLayout';

const root = path.resolve(__dirname, '../..');

function makeTask(id: string, over: Partial<Task> = {}): Task {
    return {
        id,
        subject: `Task ${id}`,
        status: 'notStarted',
        priority: 'normal',
        isComplete: false,
        categories: [],
        source: 'outlook',
        ...over,
    };
}

describe('SPEC_ENG_ACTORINDICATOR / SPEC_ENG_ACTORCHILDREN: priority ranking and contributed subfolders', () => {
    it('shows the highest-priority indicator (4 > 3 > 2 > 1), breaks ties by recency, and restores next highest on dispose', async () => {
        const actor = { id: 'a1', name: 'Dev', summary: 'Developer', folder: 'C:/actors/Dev' };
        const scanner = { actors: [actor], getActor: (id: string) => id === 'a1' ? actor : undefined };
        const activity = { state: () => 'idle' as const };
        const tree = new ActorTreeProvider(scanner as never, activity);

        const dSoon = tree.indicate('a1', new vscode.ThemeIcon('checklist'), 1);
        expect((tree.getTreeItem({ kind: 'actor', id: 'a1' }).iconPath as vscode.ThemeIcon).id).toBe('checklist');

        const dMail = tree.indicate('a1', new vscode.ThemeIcon('mail'), 2);
        expect((tree.getTreeItem({ kind: 'actor', id: 'a1' }).iconPath as vscode.ThemeIcon).id).toBe('mail');

        const dUrgent = tree.indicate('a1', new vscode.ThemeIcon('checklist'), 3);
        expect((tree.getTreeItem({ kind: 'actor', id: 'a1' }).iconPath as vscode.ThemeIcon).id).toBe('checklist');

        const dFlag = tree.indicate('a1', new vscode.ThemeIcon('flag'), 4);
        expect((tree.getTreeItem({ kind: 'actor', id: 'a1' }).iconPath as vscode.ThemeIcon).id).toBe('flag');

        // Adding a weaker indicator (priority 2) does not hide flag (4)
        const dMail2 = tree.indicate('a1', new vscode.ThemeIcon('mail'), 2);
        expect((tree.getTreeItem({ kind: 'actor', id: 'a1' }).iconPath as vscode.ThemeIcon).id).toBe('flag');

        // Disposing flag falls back to urgent checklist (3), not mail2 (2)
        dFlag.dispose();
        expect((tree.getTreeItem({ kind: 'actor', id: 'a1' }).iconPath as vscode.ThemeIcon).id).toBe('checklist');

        // Disposing urgent falls back to tie-broken newest mail2 (2)
        dUrgent.dispose();
        expect((tree.getTreeItem({ kind: 'actor', id: 'a1' }).iconPath as vscode.ThemeIcon).id).toBe('mail');

        dMail2.dispose();
        dMail.dispose();
        dSoon.dispose();
        expect(tree.getTreeItem({ kind: 'actor', id: 'a1' }).iconPath).toBeUndefined();
    });

    it('registerActorChildren shows non-empty folders, hides empty folders, catches errors, and cleans up on dispose', async () => {
        const actor = { id: 'a1', name: 'Dev', summary: 'Developer', folder: 'C:/actors/Dev' };
        const scanner = { actors: [actor], getActor: (id: string) => id === 'a1' ? actor : undefined };
        const activity = { state: () => 'idle' as const };
        const tree = new ActorTreeProvider(scanner as never, activity);
        const onDidChange = new vscode.EventEmitter<void>();
        let items = [{ id: 't1', label: 'Fix bug' }];

        const disp = tree.registerChildrenProvider({
            id: 'pim.tasks',
            label: 'Tasks',
            icon: new vscode.ThemeIcon('checklist'),
            onDidChange: onDidChange.event,
            getChildren: () => items,
        });
        const dispErr = tree.registerChildrenProvider({
            id: 'broken',
            label: 'Broken',
            getChildren: () => { throw new Error('boom'); },
        });
        const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
        try {
            const kids1 = await tree.getChildren({ kind: 'actor', id: 'a1' });
            expect(kids1.some(k => k.kind === 'actorExtFolder' && k.label === 'Tasks')).toBe(true);
            expect(kids1.some(k => k.kind === 'actorExtFolder' && k.label === 'Broken')).toBe(false);

            items = [];
            const kids2 = await tree.getChildren({ kind: 'actor', id: 'a1' });
            expect(kids2.some(k => k.kind === 'actorExtFolder')).toBe(false);

            items = [{ id: 't2', label: 'Review PR' }];
            disp.dispose();
            const kids3 = await tree.getChildren({ kind: 'actor', id: 'a1' });
            expect(kids3.some(k => k.kind === 'actorExtFolder')).toBe(false);
        } finally {
            warnSpy.mockRestore();
            dispErr.dispose();
            onDidChange.dispose();
        }
    });
});

describe('SPEC_ACTOR_MAIL / ActorTaskStatus: 4-tier task indicator priorities', () => {
    it('computes priority 3 for overdue/today, 1 for due <= 3d, undefined otherwise', () => {
        const today = '2026-12-21';
        expect(computeTaskIndicatorPriority([makeTask('1', { dueDate: '2026-12-20' })], today)).toBe(TASK_URGENT_PRIORITY);
        expect(computeTaskIndicatorPriority([makeTask('2', { dueDate: '2026-12-21' })], today)).toBe(TASK_URGENT_PRIORITY);
        expect(computeTaskIndicatorPriority([makeTask('3', { dueDate: '2026-12-24' })], today)).toBe(TASK_SOON_PRIORITY);
        expect(computeTaskIndicatorPriority([makeTask('4', { dueDate: '2026-12-25' })], today)).toBeUndefined();
        expect(computeTaskIndicatorPriority([makeTask('5', { dueDate: '2026-12-20', isComplete: true })], today)).toBeUndefined();
    });

    it('registers bell-dot (charts.orange) for urgent and bell for upcoming indicators via indicateActor', async () => {
        const service = new TaskService();
        const provider: ITaskProvider = {
            source: 'test',
            getTasks: async () => [
                makeTask('t1', { scope: 'Dev', dueDate: '2026-12-21' }),
                makeTask('t2', { scope: 'QA', dueDate: '2026-12-23' }),
            ],
            setTask: async t => makeTask('new', t),
            modifyTask: async () => undefined,
            deleteTask: async () => undefined,
        };
        service.addProvider(provider);
        const indicateActor = vi.fn(() => ({ dispose: vi.fn() }));
        const api = {
            listActors: () => [
                { id: 'a1', name: 'Dev', summary: '', agent: 'Dev', folder: '', address: 'Dev' },
                { id: 'a2', name: 'QA', summary: '', agent: 'QA', folder: '', address: 'QA' },
            ],
            indicateActor,
            onDidScanActors: () => ({ dispose: vi.fn() }),
        };
        const status = new ActorTaskStatus(api as never, service, { warn: vi.fn() }, () => new Date('2026-12-21T10:00:00'));
        await status.update();
        expect(indicateActor).toHaveBeenCalledWith(
            'a1',
            expect.objectContaining({ id: 'bell-dot', color: expect.objectContaining({ id: 'charts.orange' }) }),
            3,
        );
        expect(indicateActor).toHaveBeenCalledWith(
            'a2',
            expect.objectContaining({ id: 'bell' }),
            1,
        );
        status.dispose();
    });
});

describe('SPEC_PIM_TASKSERVICE / taskLayout / TaskViewProvider', () => {
    it('filters by scope and emits onDidUpdate on refresh and provider changes', async () => {
        const service = new TaskService();
        let updates = 0;
        service.onDidUpdate(() => { updates++; });
        service.addProvider({
            source: 'test',
            getTasks: async () => [
                makeTask('1', { scope: 'Dev' }),
                makeTask('2', { scope: 'QA' }),
                makeTask('3'),
            ],
            setTask: async t => makeTask('4', t),
            modifyTask: async () => undefined,
            deleteTask: async () => undefined,
        });
        expect(updates).toBe(1);
        const dev = await service.getTasks({ scope: 'Dev' });
        expect(dev.map(t => t.id)).toEqual(['1']);
        await service.refresh();
        expect(updates).toBe(2);
    });

    it('computes urgency, separates scope from personal categories, and groups Personal last', () => {
        const today = '2026-12-21';
        expect(taskUrgency(makeTask('1', { dueDate: '2026-12-19' }), today)).toEqual({ kind: 'overdue', label: 'Overdue by 2d' });
        expect(taskUrgency(makeTask('2', { dueDate: '2026-12-21' }), today)).toEqual({ kind: 'today', label: 'Due Today' });
        expect(taskUrgency(makeTask('3', { dueDate: '2026-12-23' }), today)).toEqual({ kind: 'soon', label: 'Due in 2d' });
        expect(taskUrgency(makeTask('4', { isComplete: true }), today)).toEqual({ kind: 'done', label: 'Completed' });

        const t1 = makeTask('1', { scope: 'Alpha', categories: ['* Alpha', 'Work'], dueDate: '2026-12-20' });
        const t2 = makeTask('2', { categories: ['Jarvis: Legacy'] });
        expect(personalCategoriesOf(t1)).toEqual(['Work']);
        expect(personalCategoriesOf(t2)).toEqual(['Jarvis: Legacy']);
        expect(matchesTaskFilter(t1, { categories: null, actors: null, status: 'all', text: '' }, today)).toBe(true);

        const groups = groupTasksByActor([t2, t1], today);
        expect(groups.map(g => g.label)).toEqual(['* Alpha', 'Personal (no scope)']);
        expect(groups[0].overdueCount).toBe(1);
    });

    it('handleTaskMessage supports ready with focused mode, save stripping completedDate, and ask', async () => {
        const modifyTask = vi.fn(async () => undefined);
        const service = new TaskService();
        service.addProvider({
            source: 'test',
            getTasks: async () => [makeTask('t1', { scope: 'Dev', subject: 'Ship K128' })],
            setTask: async t => makeTask('new', t),
            modifyTask,
            deleteTask: vi.fn(async () => undefined),
        });
        const posted: TaskHostMessage[] = [];
        const sendMessage = vi.fn();
        const openActorChat = vi.fn(async () => undefined);

        await handleTaskMessage(service, { type: 'ready' }, m => posted.push(m), { openActorChat, sendMessage, getAutoSaveDelaySeconds: () => 5 }, { taskId: 't1', listCollapsed: true });
        expect(posted[0]).toEqual({ type: 'config', autoSaveDelaySeconds: 5 });
        expect(posted[1]).toMatchObject({ type: 'tasks', providers: 1 });
        expect(posted[2]).toEqual({ type: 'focus', taskId: 't1', listCollapsed: true });

        expect(normalizeAutoSaveDelaySeconds(undefined)).toBe(0);
        expect(normalizeAutoSaveDelaySeconds(-1)).toBe(0);
        expect(normalizeAutoSaveDelaySeconds(301)).toBe(0);
        expect(normalizeAutoSaveDelaySeconds(1.5)).toBe(0);
        expect(normalizeAutoSaveDelaySeconds('10')).toBe(0);
        expect(normalizeAutoSaveDelaySeconds(0)).toBe(0);
        expect(normalizeAutoSaveDelaySeconds(300)).toBe(300);

        await handleTaskMessage(service, {
            type: 'save',
            isNew: false,
            task: { id: 't1', source: 'test', subject: 'Updated', completedDate: '2026-01-01', scope: 'Dev' },
        }, m => posted.push(m));
        expect(modifyTask).toHaveBeenCalledWith('t1', expect.not.objectContaining({ completedDate: expect.anything() }));

        await handleTaskMessage(service, { type: 'ask', id: 't1', scope: 'Dev' }, m => posted.push(m), { openActorChat, sendMessage });
        expect(openActorChat).toHaveBeenCalledWith('Dev');
        expect(sendMessage).toHaveBeenCalledWith('Dev', 'Tasks', expect.stringContaining('Ship K128'));
    });

    it('TaskView webview has no innerHTML and no remote URLs', () => {
        const ts = fs.readFileSync(path.join(root, 'packages/pim/webview/tasks.ts'), 'utf8');
        const css = fs.readFileSync(path.join(root, 'packages/pim/webview/tasks.css'), 'utf8');
        const host = fs.readFileSync(path.join(root, 'packages/pim/src/TaskViewProvider.ts'), 'utf8');
        expect(ts.replaceAll('http://www.w3.org/2000/svg', '')).not.toMatch(/innerHTML|https?:\/\//i);
        expect(css).not.toMatch(/https?:\/\//i);
        expect(host).toMatch(/default-src 'none'/);
    });

    it('K168: normalizes newlines in task subject and auto-sizes wrapping title textarea', () => {
        expect(normalizeTaskSubject('Hello\nWorld')).toBe('Hello World');
        expect(normalizeTaskSubject('Line 1\r\nLine 2\r\r\nLine 3')).toBe('Line 1 Line 2 Line 3');
        expect(normalizeTaskSubject('Single line')).toBe('Single line');
        expect(autoSizeHeightPx(0)).toBe(0);
        expect(autoSizeHeightPx(Number.NaN, 24)).toBe(24);
        expect(autoSizeHeightPx(51.2)).toBe(52);

        const ts = fs.readFileSync(path.join(root, 'packages/pim/webview/tasks.ts'), 'utf8');
        const css = fs.readFileSync(path.join(root, 'packages/pim/webview/tasks.css'), 'utf8');
        expect(ts).toContain("el('textarea', `task-subject-input");
        expect(ts).toContain('querySelector<HTMLTextAreaElement>(\'.task-subject-input\')');
        expect(ts).not.toContain('querySelector<HTMLInputElement>(\'.task-subject-input\')');
        expect(ts).toContain("subjInput.setAttribute('rows', '1')");
        expect(ts).toContain("e.key === 'Enter'");
        expect(css).toMatch(/\.task-subject-input\s*\{[^}]*resize:\s*none/s);
        expect(css).toMatch(/\.task-subject-input\s*\{[^}]*overflow:\s*hidden/s);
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

describe('SPEC_OLK_TASKPROVIDER: OutlookTaskProvider on persistent ComWorker', () => {
    it.skipIf(process.platform !== 'win32')('reads and writes tasks via ComWorker with JSON $in and CATEGORY_PREFIX scope', async () => {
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
                (cb as (err: unknown, out?: string) => void)(null, JSON.stringify([
                    { Id: '1', Subject: 'Scoped', DueDate: '2026-12-22', Status: 0, Priority: 2, IsComplete: false, CompletedDate: null, Categories: '* Dev, Customer', Body: '' },
                    { Id: '2', Subject: 'Legacy', DueDate: null, Status: 0, Priority: 1, IsComplete: false, CompletedDate: null, Categories: 'Jarvis: Old', Body: '' },
                ]));
            } else if (calls.length === 2) {
                (cb as (err: unknown, out?: string) => void)(null, 'new-id-1');
            } else {
                (cb as (err: unknown, out?: string) => void)(null, '');
            }
            return {} as never;
        });

        const { ComWorker } = await import('../../packages/pim-outlook-com/src/ComRunner');
        const { OutlookTaskProvider, applyTaskScope, extractTaskScope } = await import('../../packages/pim-outlook-com/src/OutlookTaskProvider');

        expect(extractTaskScope(['* Dev', 'Work'])).toBe('Dev');
        expect(extractTaskScope(['Jarvis: Legacy'])).toBeUndefined();
        expect(applyTaskScope(['* Old', 'Work'], 'New')).toEqual(['* New', 'Work']);
        expect(applyTaskScope(['* Old', 'Work'], '')).toEqual(['Work']);

        const worker = new ComWorker({ warn: vi.fn() });
        const provider = new OutlookTaskProvider({ warn: vi.fn(), info: vi.fn() }, worker);
        try {
            const tasks = await provider.getTasks();
            expect(tasks[0]).toMatchObject({ id: '1', scope: 'Dev', priority: 'high' });
            expect(tasks[1].scope).toBeUndefined();

            const created = await provider.setTask({ subject: "O'Brien task", scope: 'Dev', categories: ['Work'] });
            expect(created).toMatchObject({ id: 'new-id-1', scope: 'Dev', categories: ['* Dev', 'Work'] });
            expect(calls[1].script).not.toContain("O'Brien");

            await provider.modifyTask('1', { scope: 'QA' });
            expect(calls[2].input).toMatchObject({ id: '1', prefix: '* ', patch: { scope: 'QA' } });

            await provider.deleteTask('1');
            expect(calls[3].input).toMatchObject({ id: '1' });
        } finally {
            worker.dispose();
        }
    });

    it('contains no child_process.execFile in OutlookTaskProvider.ts', () => {
        const src = fs.readFileSync(path.join(root, 'packages/pim-outlook-com/src/OutlookTaskProvider.ts'), 'utf8');
        expect(src).not.toContain('execFile');
        expect(src).not.toContain('child_process');
    });
});
