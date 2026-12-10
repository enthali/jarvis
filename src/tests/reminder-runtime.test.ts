import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as vscode from 'vscode';
import { LanguageModelTextPart } from './__mocks__/vscode';
import {
    createCancelReminderHandler,
    createListRemindersHandler,
    createSetReminderHandler,
    type ReminderToolDependencies,
} from '../../packages/core/src/apps/session/reminderRuntime';
import { RemindersTreeProvider } from '../../packages/core/src/apps/session/remindersTreeProvider';
import type {
    AhpAutomationsPort,
    JarvisAutomationEntry,
    ScheduleAutomationRequest,
} from '../../packages/core/src/engine/ahp/automations';

const now = new Date('2026-12-10T05:00:00.000Z');
let entries: JarvisAutomationEntry[];
let available: boolean;
let changed: Set<(entries: JarvisAutomationEntry[]) => void>;
let schedule: ReturnType<typeof vi.fn>;
let remove: ReturnType<typeof vi.fn>;
let info: ReturnType<typeof vi.fn>;
let port: AhpAutomationsPort;

beforeEach(() => {
    entries = [];
    available = true;
    changed = new Set();
    info = vi.fn();
    schedule = vi.fn(async (request: ScheduleAutomationRequest) => {
        const entry = automation(`id-${entries.length + 1}`, request.text, request.target.actor, request.runAt);
        entries.push(entry);
        for (const listener of changed) { listener([...entries]); }
        return entry;
    });
    remove = vi.fn(async (resourceOrId: string) => {
        const index = entries.findIndex(entry => entry.id === resourceOrId || entry.resource === resourceOrId);
        if (index < 0) { return false; }
        entries.splice(index, 1);
        for (const listener of changed) { listener([...entries]); }
        return true;
    });
    port = {
        isAvailable: () => available,
        unavailableReason: () => available ? undefined : 'automation channel unavailable',
        list: filter => entries.filter(entry =>
            (!filter?.kind || entry.kind === filter.kind)
            && (!filter?.actor || entry.actor === filter.actor)
            && (!filter?.session || entry.session === filter.session)
        ),
        schedule,
        remove,
        onChanged: listener => { changed.add(listener); return () => changed.delete(listener); },
        onCompleted: () => () => undefined,
    };
});

describe('AHP reminder tool handlers', () => {
    it('schedules a one-time reminder for a resolved Actor target', async () => {
        const result = await invoke(createSetReminderHandler(dependencies()), {
            text: 'Future',
            session: 'Architect',
            deliverAt: '2026-12-10T05:05:00.000Z',
        });

        expect(result).toEqual({ id: 'id-1', deliverAt: '2026-12-10T05:05:00.000Z' });
        expect(schedule).toHaveBeenCalledWith(expect.objectContaining({
            kind: 'reminder',
            text: 'Future',
            runAt: '2026-12-10T05:05:00.000Z',
            target: expect.objectContaining({
                actor: 'Architect',
                session: 'copilotcli:/session',
                chat: 'agent-host-session://chat',
            }),
        }));
        expect(info).toHaveBeenCalledOnce();
    });

    it('rejects invalid/past timestamps and unavailable AHP automation writes', async () => {
        const handler = createSetReminderHandler(dependencies());
        expect(await invoke(handler, {
            text: 'Past', session: 'Architect', deliverAt: '2026-12-10T04:59:59.000Z',
        })).toEqual({ error: 'deliverAt must be in the future' });
        expect(await invoke(handler, {
            text: 'Invalid', session: 'Architect', deliverAt: 'not-a-date',
        })).toEqual({ error: 'deliverAt must be a valid ISO 8601 timestamp' });

        available = false;
        expect(await invoke(handler, {
            text: 'Future', session: 'Architect', deliverAt: '2026-12-10T05:05:00.000Z',
        })).toEqual({ error: 'AHP automations unavailable: automation channel unavailable' });
        expect(schedule).not.toHaveBeenCalled();
    });

    it('lists the AHP catalog shape and remaining time', async () => {
        entries.push(automation('pending', 'Pending', 'Architect', '2026-12-10T05:02:00.000Z'));

        expect(await invoke(createListRemindersHandler(dependencies()), {})).toEqual({
            reminders: [{
                id: 'pending',
                text: 'Pending',
                session: 'Architect',
                deliverAt: '2026-12-10T05:02:00.000Z',
                remainingMs: 120_000,
            }],
        });
    });

    it('returns cancelled/not_found and explicit unavailable errors', async () => {
        entries.push(automation('cancel-me', 'Cancelled', 'Architect', '2026-12-10T05:01:00.000Z'));
        const handler = createCancelReminderHandler(dependencies());

        expect(await invoke(handler, { id: 'cancel-me' })).toEqual({ status: 'cancelled' });
        expect(await invoke(handler, { id: 'cancel-me' })).toEqual({ status: 'not_found' });

        available = false;
        expect(await invoke(handler, { id: 'missing' })).toEqual({
            error: 'AHP automations unavailable: automation channel unavailable',
        });
    });

    it('tree provider follows catalog changes and opens the target Actor chat', () => {
        const provider = new RemindersTreeProvider(port);
        entries.push(automation('persisted', 'Persisted reminder', 'Architect', '2026-12-10T05:05:00.000Z'));
        const listener = vi.fn();
        provider.onDidChangeTreeData(listener);
        changed.forEach(fn => fn([...entries]));

        const node = provider.getChildren()[0];
        const item = provider.getTreeItem(node);
        expect(item.label).toContain('Persisted reminder');
        expect(item.command).toEqual({
            command: 'jarvis.openMessageActorChat',
            title: 'Open Actor chat',
            arguments: [{ destination: 'Architect' }],
        });
        expect(listener).toHaveBeenCalledOnce();
        provider.dispose();
    });
});

function dependencies(): ReminderToolDependencies {
    return {
        automations: () => port,
        resolveTarget: vi.fn(async actor => ({
            actor,
            session: 'copilotcli:/session',
            chat: 'agent-host-session://chat',
            provider: 'copilotcli',
            workingDirectories: ['file:///workspace'],
        })),
        info,
        now: () => now,
    };
}

function automation(id: string, text: string, actor: string, runAt: string): JarvisAutomationEntry {
    return {
        resource: `ahp-automation:/scheduled-chat-${id}`,
        id,
        kind: 'reminder',
        title: `Reminder for ${actor}`,
        text,
        rawText: `[Jarvis Reminder] ${text}`,
        actor,
        session: 'copilotcli:/session',
        chat: 'agent-host-session://chat',
        provider: 'copilotcli',
        workingDirectories: ['file:///workspace'],
        runAt,
        enabled: true,
        meta: { 'jarvis.id': id, 'jarvis.kind': 'reminder', 'jarvis.actor': actor },
    };
}

async function invoke(
    handler: (options: vscode.LanguageModelToolInvocationOptions<unknown>, token: vscode.CancellationToken) => Promise<vscode.LanguageModelToolResult>,
    input: unknown
) {
    const result = await handler(
        { input } as vscode.LanguageModelToolInvocationOptions<unknown>,
        {} as vscode.CancellationToken,
    );
    return JSON.parse((result.content[0] as LanguageModelTextPart).value);
}
