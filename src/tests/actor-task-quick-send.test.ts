// Verifies: REQ_ACTOR_MAIL AC-22, SPEC_ACTOR_MAIL (K166)
import { describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { ActorTreeProvider } from '../../packages/core/src/engine/actors/actorTreeProvider';
import type { ITaskProvider, Task } from '../../packages/pim/src/ITaskProvider';
import { TaskService } from '../../packages/pim/src/TaskService';
import { ActorTaskStatus, type TaskStateKind } from '../../packages/pim/src/ActorTaskStatus';
import { ActorTaskQuickSend, focusAndSendActorTask } from '../../packages/pim/src/ActorTaskQuickSend';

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

describe('SPEC_ACTOR_MAIL AC-22: ActorTaskQuickSend, coexistence, and completed-task regression', () => {
    it('syncs taskUrgent / taskSoon tags and disposes when state clears', () => {
        const disposed: string[] = [];
        const tagActorContext = vi.fn((actorId: string, tag: string) => ({
            dispose: () => { disposed.push(`${actorId}:${tag}`); },
        }));
        const qs = new ActorTaskQuickSend({ tagActorContext } as never, { warn: vi.fn() });

        qs.update(new Map<string, TaskStateKind>([['a1', 'soon']]));
        expect(tagActorContext).toHaveBeenCalledWith('a1', 'taskSoon');

        qs.update(new Map<string, TaskStateKind>([['a1', 'urgent']]));
        expect(disposed).toEqual(['a1:taskSoon']);
        expect(tagActorContext).toHaveBeenCalledWith('a1', 'taskUrgent');

        qs.update(new Map());
        expect(disposed).toEqual(['a1:taskSoon', 'a1:taskUrgent']);
        qs.dispose();
    });

    it('warns once and does nothing when core lacks tagActorContext', () => {
        const warn = vi.fn();
        const qs = new ActorTaskQuickSend({} as never, { warn });
        qs.update(new Map<string, TaskStateKind>([['a1', 'urgent']]));
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('declares inline@2 taskUrgent and taskSoon menus coexisting with mailUnread/mailFlagged sub-tags', () => {
        const pim = JSON.parse(fs.readFileSync(path.join(root, 'packages/pim/package.json'), 'utf8'));
        const items = pim.contributes.menus['view/item/context'] as { command: string; when: string; group?: string }[];
        const urgent = items.find(i => i.command === 'jarvis.sendActorTaskUrgent')!;
        const soon = items.find(i => i.command === 'jarvis.sendActorTaskSoon')!;
        expect(urgent).toMatchObject({
            when: 'view == jarvisActors && viewItem =~ /^jarvisActor(:|$)/ && viewItem =~ /:taskUrgent(:|$)/',
            group: 'inline@2',
        });
        expect(soon).toMatchObject({
            when: 'view == jarvisActors && viewItem =~ /^jarvisActor(:|$)/ && viewItem =~ /:taskSoon(:|$)/',
            group: 'inline@2',
        });

        const commands = pim.contributes.commands as { command: string; icon?: string }[];
        expect(commands.find(c => c.command === 'jarvis.sendActorTaskUrgent')?.icon).toBe('$(bell-dot)');
        expect(commands.find(c => c.command === 'jarvis.sendActorTaskSoon')?.icon).toBe('$(bell)');
        expect(commands.find(c => c.command === 'jarvis.openTasks')?.icon).toBe('$(checklist)');
        const taskTool = pim.contributes.languageModelTools.find((t: { name: string }) => t.name === 'jarvis_pim_task');
        expect(taskTool?.icon).toBe('$(checklist)');

        const palette = pim.contributes.menus.commandPalette as { command: string; when: string }[];
        expect(palette).toContainEqual({ command: 'jarvis.sendActorTaskUrgent', when: 'false' });
        expect(palette).toContainEqual({ command: 'jarvis.sendActorTaskSoon', when: 'false' });

        // Coexistence with K161 mail tags via ActorTreeProvider
        const actor = { id: 'a1', name: 'Dev', summary: 'Developer', folder: 'C:/actors/Dev' };
        const scanner = { actors: [actor], getActor: (id: string) => id === 'a1' ? actor : undefined };
        const tree = new ActorTreeProvider(scanner as never, { state: () => 'idle' as const });
        const dMail = tree.tagContext('a1', 'mailUnread');
        const dTask = tree.tagContext('a1', 'taskUrgent');
        const ctx = tree.getTreeItem({ kind: 'actor', id: 'a1' }).contextValue as string;
        expect(ctx).toBe('jarvisActor:mailUnread:taskUrgent');
        expect(/^jarvisActor(:|$)/.test(ctx)).toBe(true);
        expect(/:mailUnread(:|$)/.test(ctx)).toBe(true);
        expect(/:taskUrgent(:|$)/.test(ctx)).toBe(true);
        expect(/:taskSoon(:|$)/.test(ctx)).toBe(false);
        expect(/:taskUrgent(:|$)/.test('jarvisActor:taskUrgentExtra')).toBe(false);
        dTask.dispose();
        dMail.dispose();
    });

    it('focuses session and sends trimmed configured text with sender Tasks; warns and sends nothing when empty', async () => {
        const actor = { id: 'a1', name: 'Dev', address: 'Dev@Crew1', summary: '', agent: 'Dev', folder: '' };
        const openSession = vi.fn(async () => undefined);
        const sendMessage = vi.fn();
        const warn = vi.fn();
        const error = vi.fn();

        const ok = await focusAndSendActorTask('urgent', { id: 'a1' }, {
            api: { listActors: () => [actor], sendMessage },
            getText: () => '  please check overdue or due tasks  ',
            openSession, warn, error,
        });
        expect(ok).toBe(true);
        expect(openSession).toHaveBeenCalledWith('a1');
        expect(sendMessage).toHaveBeenCalledWith('Dev@Crew1', 'Tasks', 'please check overdue or due tasks');

        sendMessage.mockClear();
        openSession.mockClear();
        const empty = await focusAndSendActorTask('soon', { id: 'a1' }, {
            api: { listActors: () => [actor], sendMessage },
            getText: () => '   ',
            openSession, warn, error,
        });
        expect(empty).toBe(false);
        expect(openSession).not.toHaveBeenCalled();
        expect(sendMessage).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('regression: completed tasks (isComplete: true OR status === completed) set neither indicator nor quick-send tag', async () => {
        const service = new TaskService();
        const provider: ITaskProvider = {
            source: 'test',
            getTasks: async () => [
                makeTask('c1', { scope: 'DoneA', dueDate: '2026-12-20', isComplete: true, status: 'notStarted' }),
                makeTask('c2', { scope: 'DoneB', dueDate: '2026-12-21', isComplete: false, status: 'completed' }),
                makeTask('u1', { scope: 'Urgent', dueDate: '2026-12-20', isComplete: false, status: 'inProgress' }),
                makeTask('s1', { scope: 'Soon', dueDate: '2026-12-23', isComplete: false, status: 'notStarted' }),
            ],
            setTask: async t => makeTask('new', t),
            modifyTask: async () => undefined,
            deleteTask: async () => undefined,
        };
        service.addProvider(provider);

        const indicateActor = vi.fn(() => ({ dispose: vi.fn() }));
        const tagActorContext = vi.fn(() => ({ dispose: vi.fn() }));
        const api = {
            listActors: () => [
                { id: 'a-done-a', name: 'DoneA', summary: '', agent: 'DoneA', folder: '', address: 'DoneA' },
                { id: 'a-done-b', name: 'DoneB', summary: '', agent: 'DoneB', folder: '', address: 'DoneB' },
                { id: 'a-urgent', name: 'Urgent', summary: '', agent: 'Urgent', folder: '', address: 'Urgent' },
                { id: 'a-soon', name: 'Soon', summary: '', agent: 'Soon', folder: '', address: 'Soon' },
            ],
            indicateActor,
            tagActorContext,
            onDidScanActors: () => ({ dispose: vi.fn() }),
        };
        const quickSend = new ActorTaskQuickSend(api as never, { warn: vi.fn() });
        const status = new ActorTaskStatus(
            api as never,
            service,
            { warn: vi.fn() },
            () => new Date('2026-12-21T10:00:00'),
            states => quickSend.update(states),
        );

        await status.update();
        expect(indicateActor.mock.calls.map(c => [c[0], c[2]])).toEqual([
            ['a-urgent', 3],
            ['a-soon', 1],
        ]);
        expect(tagActorContext.mock.calls).toEqual([
            ['a-urgent', 'taskUrgent'],
            ['a-soon', 'taskSoon'],
        ]);

        status.dispose();
        quickSend.dispose();
    });

    it('keeps ActorTaskStatus.ts free of tagActorContext', () => {
        const src = fs.readFileSync(path.join(root, 'packages/pim/src/ActorTaskStatus.ts'), 'utf8');
        expect(src).not.toContain('tagActorContext');
    });
});
