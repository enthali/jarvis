import { beforeEach, describe, expect, it, vi } from 'vitest';
import type * as vscode from 'vscode';
import { LanguageModelTextPart } from './__mocks__/vscode';
import {
    HeartbeatController,
    computeNextHeartbeatRunAt,
    createListJobsHandler,
    createRegisterJobHandler,
    createRemoveJobHandler,
} from '../../packages/core/src/apps/session/heartbeatRuntime';
import type {
    AhpAutomationsPort,
    JarvisAutomationEntry,
    ScheduleAutomationRequest,
} from '../../packages/core/src/engine/ahp/automations';
import { isScheduledHeartbeat } from '../../packages/core/src/engine/ahp/automations';
import {
    formatModelEntry,
    listAvailableModels,
    toModelEntries,
} from '../../packages/core/src/engine/core/modelCatalog';
import { HeartbeatTreeProvider } from '../../packages/core/src/apps/session/heartbeatTreeProvider';

let entries: JarvisAutomationEntry[];
let available: boolean;
let completed: Set<(entry: JarvisAutomationEntry) => void>;
let schedule: ReturnType<typeof vi.fn>;
let remove: ReturnType<typeof vi.fn>;
let update: ReturnType<typeof vi.fn>;
let port: AhpAutomationsPort;
const now = new Date('2026-12-10T05:00:00.000Z');

beforeEach(() => {
    entries = [];
    available = true;
    completed = new Set();
    schedule = vi.fn(async (request: ScheduleAutomationRequest) => {
        const entry = {
            ...heartbeat(
            request.id ?? `id-${entries.length + 1}`,
            request.title,
            request.runAt,
            request.enabled ?? true,
            request.meta ?? {}
            ),
            text: request.text,
            rawText: `[Jarvis Heartbeat] ${request.text}`,
            actor: request.target.actor,
            session: request.target.session,
            chat: request.target.chat,
            provider: request.target.provider,
            workingDirectories: request.target.workingDirectories,
        };
        entries.push(entry);
        return entry;
    });
    remove = vi.fn(async (resourceOrId: string) => {
        const index = entries.findIndex(entry => entry.id === resourceOrId || entry.resource === resourceOrId);
        if (index < 0) { return false; }
        entries.splice(index, 1);
        return true;
    });
    update = vi.fn(async (resourceOrId: string, changes: Parameters<AhpAutomationsPort['update']>[1]) => {
        const entry = entries.find(item => item.resource === resourceOrId || item.id === resourceOrId);
        if (!entry) { throw new Error('missing'); }
        if (typeof changes.enabled === 'boolean') { entry.enabled = changes.enabled; }
        if (changes.triggers?.[0]) { entry.runAt = changes.triggers[0].runAt; }
        if (changes._meta) { entry.meta = { ...entry.meta, ...changes._meta }; }
        return entry;
    });
    port = {
        isAvailable: () => available,
        unavailableReason: () => available ? undefined : 'automation channel unavailable',
        list: filter => entries.filter(entry =>
            (!filter?.kind || entry.kind === filter.kind)
            && (!filter?.actor || entry.actor === filter.actor)
        ),
        schedule,
        remove,
        update,
        onChanged: () => () => undefined,
        onCompleted: listener => { completed.add(listener); return () => completed.delete(listener); },
    };
});

describe('SPEC_AUT_JOBREG / list tools', () => {
    it('registers, replaces, lists and removes an Actor Heartbeat', async () => {
        const register = createRegisterJobHandler(options());
        const listed = createListJobsHandler(options());
        const removeJob = createRemoveJobHandler(options());

        const created = await invoke(register, {
            name: 'Hourly review',
            actor: 'Architect',
            text: 'Review',
            schedule: '0 * * * *',
        });
        expect(created).toEqual({
            id: expect.any(String),
            name: 'Hourly review',
            actor: 'Architect',
            nextRunAt: '2026-12-10T06:00:00.000Z',
        });
        expect(schedule).toHaveBeenCalledWith(expect.objectContaining({
            kind: 'heartbeat',
            title: 'Hourly review',
            target: expect.objectContaining({ actor: 'Architect' }),
            meta: expect.objectContaining({
                'jarvis.kind': 'heartbeat',
                'jarvis.heartbeatName': 'Hourly review',
                'jarvis.schedule': '0 * * * *',
                'jarvis.runCount': 0,
            }),
        }));

        await invoke(register, {
            name: 'Hourly review',
            actor: 'Architect',
            text: 'Replacement',
            intervalSec: 120,
        });
        expect(entries).toHaveLength(1);
        expect(entries[0].text).toBe('Replacement');
        expect(await invoke(listed, {})).toMatchObject({
            jobs: [{
                name: 'Hourly review',
                actor: 'Architect',
                intervalSec: 120,
                enabled: true,
                runCount: 0,
            }],
        });
        expect(await invoke(removeJob, { name: 'Hourly review' })).toEqual({ status: 'removed' });
        expect(await invoke(removeJob, { name: 'Hourly review' })).toEqual({ status: 'not_found' });
    });

    it('validates schedule, interval, target and explicit availability failures', async () => {
        const register = createRegisterJobHandler(options());
        expect(await invoke(register, {
            name: 'Bad', actor: 'Architect', text: 'x', schedule: 'manual',
        })).toEqual({ error: 'manual schedule is retired; use run now' });
        expect(await invoke(register, {
            name: 'Bad', actor: 'Architect', text: 'x', intervalSec: 9,
        })).toEqual({ error: 'intervalSec must be an integer >= 10' });

        available = false;
        expect(await invoke(register, {
            name: 'Bad', actor: 'Architect', text: 'x',
        })).toEqual({ error: 'AHP automations unavailable: automation channel unavailable' });
        expect(await invoke(createListJobsHandler(options()), {})).toEqual({ jobs: [] });
    });

    it('removes every matching Heartbeat generation by name or id', async () => {
        entries.push(
            heartbeat('same-id', 'Repeated', '2026-12-10T05:01:00.000Z', true, {
                'jarvis.heartbeatName': 'Repeated',
                'jarvis.runCount': 1,
            }),
            heartbeat('same-id', 'Repeated', '2026-12-10T05:02:00.000Z', true, {
                'jarvis.heartbeatName': 'Repeated',
                'jarvis.runCount': 2,
            }),
        );
        entries[0].resource = 'ahp-automation:/scheduled-chat-repeat-r1';
        entries[1].resource = 'ahp-automation:/scheduled-chat-repeat-r2';

        expect(await invoke(createRemoveJobHandler(options()), { name: 'Repeated' })).toEqual({
            status: 'removed',
        });
        expect(remove).toHaveBeenCalledTimes(2);
        expect(entries).toEqual([]);
    });

    it('jarvis_removeJob coordinates with an in-flight re-arm and removes its successor', async () => {
        const controller = new HeartbeatController(options());
        const current = heartbeat('cancel-id', 'Cancel Race', '2026-12-10T05:01:00.000Z', true, {
            'jarvis.id': 'cancel-id',
            'jarvis.heartbeatName': 'Cancel Race',
            'jarvis.intervalSec': 60,
            'jarvis.runCount': 0,
        });
        entries.push(current);
        let releaseSchedule: () => void = () => {};
        const scheduled = new Promise<void>(resolve => { releaseSchedule = resolve; });
        schedule.mockImplementationOnce(async (request: ScheduleAutomationRequest) => {
            await scheduled;
            const entry = heartbeat(
                request.id!,
                request.title,
                request.runAt,
                request.enabled ?? true,
                request.meta ?? {}
            );
            entry.resource = request.resource!;
            entries.push(entry);
            return entry;
        });

        for (const listener of completed) { listener(current); }
        await vi.waitFor(() => expect(schedule).toHaveBeenCalledOnce());
        const removal = invoke(createRemoveJobHandler(options(), controller), { name: 'Cancel Race' });
        await Promise.resolve();
        releaseSchedule();

        await expect(removal).resolves.toEqual({ status: 'removed' });
        expect(entries).toEqual([]);
        controller.dispose();
    });

    it('cancel marks the logical id so a successor confirmed during cancellation is removed', async () => {
        const controller = new HeartbeatController(options());
        const current = heartbeat('cancel-ui', 'UI Cancel', '2026-12-10T05:01:00.000Z', true, {
            'jarvis.id': 'cancel-ui',
            'jarvis.intervalSec': 60,
            'jarvis.runCount': 0,
        });
        entries.push(current);
        let releaseSchedule: () => void = () => {};
        const scheduled = new Promise<void>(resolve => { releaseSchedule = resolve; });
        schedule.mockImplementationOnce(async (request: ScheduleAutomationRequest) => {
            await scheduled;
            const entry = heartbeat(
                request.id!,
                request.title,
                request.runAt,
                request.enabled ?? true,
                request.meta ?? {}
            );
            entry.resource = request.resource!;
            entries.push(entry);
            return entry;
        });

        for (const listener of completed) { listener(current); }
        await vi.waitFor(() => expect(schedule).toHaveBeenCalledOnce());
        const cancellation = controller.cancel(current);
        await Promise.resolve();
        releaseSchedule();

        await expect(cancellation).resolves.toBe(true);
        expect(entries).toEqual([]);
        controller.dispose();
    });

    it('does not dispatch a successor if cancellation begins before the schedule call', async () => {
        const controller = new HeartbeatController(options());
        const current = heartbeat('pre-dispatch', 'Guarded Cancel', '2026-12-10T05:01:00.000Z', true, {
            'jarvis.id': 'pre-dispatch',
            'jarvis.intervalSec': 60,
            'jarvis.runCount': 0,
        });
        entries.push(current);
        const originalList = port.list;
        let firstList = true;
        port.list = filter => {
            const listed = originalList(filter);
            if (firstList) {
                firstList = false;
                void controller.cancel(current);
            }
            return listed;
        };

        for (const listener of completed) { listener(current); }
        await vi.waitFor(() => expect(remove).toHaveBeenCalledWith(current.resource));
        expect(schedule).toHaveBeenCalledTimes(1);
        expect(schedule).toHaveBeenCalledWith(expect.objectContaining({
            meta: expect.objectContaining({ 'jarvis.tombstone': true }),
        }));
        expect(entries).toEqual([]);
        controller.dispose();
    });

    it('fails cancellation when the adapter becomes unavailable after the last awaited re-arm', async () => {
        const controller = new HeartbeatController(options());
        const current = heartbeat('disconnect', 'Disconnected Cancel', '2026-12-10T05:01:00.000Z', true, {
            'jarvis.id': 'disconnect',
            'jarvis.intervalSec': 60,
            'jarvis.runCount': 0,
        });
        entries.push(current);
        let releaseRearm: () => void = () => {};
        schedule.mockImplementationOnce(async request => {
            await new Promise<void>(resolve => { releaseRearm = resolve; });
            const successor = heartbeat(
                request.id!,
                request.title,
                request.runAt,
                request.enabled ?? true,
                request.meta ?? {}
            );
            successor.resource = request.resource!;
            entries.push(successor);
            return successor;
        });

        for (const listener of completed) { listener(current); }
        await vi.waitFor(() => expect(schedule).toHaveBeenCalledOnce());
        const cancellation = controller.cancel(current);
        available = false;
        releaseRearm();

        await expect(cancellation).rejects.toThrow(/unavailable after awaiting/);
        controller.dispose();
    });

    it('burns a deterministic tombstone on the Host and removes it immediately', async () => {
        const controller = new HeartbeatController(options());
        const current = heartbeat('tombstone-id', 'Tombstone', '2026-12-10T05:01:00.000Z', true, {
            'jarvis.id': 'tombstone-id',
            'jarvis.intervalSec': 60,
            'jarvis.runCount': 2,
        });
        entries.push(current);
        schedule.mockImplementationOnce(async request => {
            expect(request.resource).toBe('ahp-automation:/scheduled-chat-hb-tombstone-id-r3');
            expect(request.meta?.['jarvis.tombstone']).toBe(true);
            expect(request.runAt).toMatch(/^2036-/);
            const tombstone = heartbeat(
                request.id!,
                request.title,
                request.runAt,
                true,
                request.meta ?? {}
            );
            tombstone.resource = request.resource!;
            entries.push(tombstone);
            return tombstone;
        });

        await expect(controller.cancel(current)).resolves.toBe(true);
        expect(remove).toHaveBeenCalledWith(current.resource);
        expect(remove).toHaveBeenCalledWith('ahp-automation:/scheduled-chat-hb-tombstone-id-r3');
        expect(entries).toEqual([]);
        expect(port.list({ kind: 'heartbeat' }).filter(isScheduledHeartbeat)).toEqual([]);
        controller.dispose();
    });

    it('handles a tombstone identity that the Host already reports as used', async () => {
        const controller = new HeartbeatController(options());
        const current = heartbeat('used-id', 'Used', '2026-12-10T05:01:00.000Z', true, {
            'jarvis.id': 'used-id',
            'jarvis.intervalSec': 60,
            'jarvis.runCount': 1,
        });
        entries.push(current);
        schedule.mockRejectedValueOnce(new Error('oneTime resource already been used'));

        await expect(controller.cancel(current)).resolves.toBe(true);
        expect(entries).toEqual([]);
        controller.dispose();
    });

    it('removes orphan tombstones without creating a fresh tombstone', async () => {
        const controller = new HeartbeatController(options());
        const orphan = heartbeat('orphan', 'Orphan', '2036-01-01T00:00:00.000Z', true, {
            'jarvis.id': 'orphan',
            'jarvis.heartbeatName': 'Orphan',
            'jarvis.runCount': 2,
            'jarvis.tombstone': true,
        });
        entries.push(orphan);

        await expect(controller.cancelMatching('Orphan')).resolves.toBe(1);
        expect(remove).toHaveBeenCalledWith(orphan.resource);
        expect(schedule).not.toHaveBeenCalled();
        expect(entries).toEqual([]);
        controller.dispose();
    });

    it('remove-job clears an orphan tombstone plus a recurring generation', async () => {
        const controller = new HeartbeatController(options());
        const recurring = heartbeat('both', 'Both', '2026-12-10T05:01:00.000Z', true, {
            'jarvis.id': 'both',
            'jarvis.heartbeatName': 'Both',
            'jarvis.runCount': 3,
        });
        const orphan = heartbeat('both', 'Both', '2036-01-01T00:00:00.000Z', true, {
            'jarvis.id': 'both',
            'jarvis.heartbeatName': 'Both',
            'jarvis.runCount': 4,
            'jarvis.tombstone': true,
        });
        recurring.resource = 'ahp-automation:/scheduled-chat-both-r3';
        orphan.resource = 'ahp-automation:/scheduled-chat-both-r4';
        entries.push(recurring, orphan);
        schedule.mockImplementationOnce(async request => {
            const tombstone = heartbeat(
                request.id!,
                request.title,
                request.runAt,
                true,
                request.meta ?? {}
            );
            tombstone.resource = request.resource!;
            entries.push(tombstone);
            return tombstone;
        });

        expect(await invoke(createRemoveJobHandler(options(), controller), { name: 'Both' })).toEqual({
            status: 'removed',
        });
        expect(remove).toHaveBeenCalledWith(recurring.resource);
        expect(remove).toHaveBeenCalledWith(orphan.resource);
        expect(entries).toEqual([]);
        controller.dispose();
    });

    it('removes a concurrent successor on already-exists and burns the next identity', async () => {
        const controller = new HeartbeatController(options());
        const current = heartbeat('exists-id', 'Exists', '2026-12-10T05:01:00.000Z', true, {
            'jarvis.id': 'exists-id',
            'jarvis.intervalSec': 60,
            'jarvis.runCount': 1,
        });
        entries.push(current);
        schedule
            .mockImplementationOnce(async () => {
                const concurrent = heartbeat('exists-id', 'Exists', '2026-12-10T05:02:00.000Z', true, {
                    'jarvis.id': 'exists-id',
                    'jarvis.intervalSec': 60,
                    'jarvis.runCount': 2,
                });
                concurrent.resource = 'ahp-automation:/scheduled-chat-hb-exists-id-r2';
                entries.push(concurrent);
                throw new Error('oneTime resource already exists');
            })
            .mockImplementationOnce(async request => {
                const tombstone = heartbeat(
                    request.id!,
                    request.title,
                    request.runAt,
                    true,
                    request.meta ?? {}
                );
                tombstone.resource = request.resource!;
                entries.push(tombstone);
                return tombstone;
            });

        await expect(controller.cancel(current)).resolves.toBe(true);
        expect(schedule.mock.calls.map(call => call[0].resource)).toEqual([
            'ahp-automation:/scheduled-chat-hb-exists-id-r2',
            'ahp-automation:/scheduled-chat-hb-exists-id-r3',
        ]);
        expect(entries).toEqual([]);
        controller.dispose();
    });
});

describe('SPEC_AUT_SCHEDULERLOOP: self-rearm and controls', () => {
    it('re-arms a completed enabled heartbeat three times on the same chat', async () => {
        const controller = new HeartbeatController(options());
        let current = heartbeat('stable-id', 'Check', '2026-12-10T05:01:00.000Z', true, {
            'jarvis.id': 'stable-id',
            'jarvis.intervalSec': 60,
            'jarvis.runCount': 0,
        });
        entries.push(current);

        for (let count = 1; count <= 3; count++) {
            for (const listener of completed) { listener(current); }
            await vi.waitFor(() => expect(schedule).toHaveBeenCalledTimes(count));
            current = entries.at(-1)!;
            expect(current.session).toBe('copilotcli:/session');
            expect(current.chat).toBe('agent-host-session://chat');
            expect(current.meta['jarvis.runCount']).toBe(count);
        }
        controller.dispose();
    });

    it('converges two observers on the same deterministic successor identity', async () => {
        const first = new HeartbeatController(options());
        const second = new HeartbeatController(options());
        const current = heartbeat('stable-id', 'Check', '2026-12-10T05:01:00.000Z', true, {
            'jarvis.id': 'stable-id',
            'jarvis.intervalSec': 60,
            'jarvis.runCount': 2,
        });
        entries.push(current);

        for (const listener of completed) { listener(current); }
        await vi.waitFor(() => expect(schedule).toHaveBeenCalledTimes(1));
        const successors = schedule.mock.calls.map(call => call[0]);
        expect(successors.map(request => request.resource)).toEqual([
            'ahp-automation:/scheduled-chat-hb-stable-id-r3',
        ]);
        expect(successors.map(request => request.creationId)).toEqual([
            'stable-id-r3',
        ]);
        await vi.waitFor(() => expect(remove).toHaveBeenCalledWith(current.resource));
        first.dispose();
        second.dispose();
    });

    it('skips scheduling when the deterministic successor already exists after reconnect', async () => {
        const controller = new HeartbeatController(options());
        const predecessor = heartbeat('stable-id', 'Check', '2026-12-10T05:01:00.000Z', true, {
            'jarvis.id': 'stable-id',
            'jarvis.intervalSec': 60,
            'jarvis.runCount': 2,
        });
        const successor = heartbeat('stable-id', 'Check', '2026-12-10T05:02:00.000Z', true, {
            'jarvis.id': 'stable-id',
            'jarvis.intervalSec': 60,
            'jarvis.runCount': 3,
        });
        successor.resource = 'ahp-automation:/scheduled-chat-hb-stable-id-r3';
        entries.push(predecessor, successor);

        for (const listener of completed) { listener(predecessor); }
        await vi.waitFor(() => expect(remove).toHaveBeenCalledWith(predecessor.resource));
        expect(schedule).not.toHaveBeenCalled();
        expect(entries).toEqual([successor]);
        controller.dispose();
    });

    it('skips scheduling when a later generation with the same id has already advanced', async () => {
        const controller = new HeartbeatController(options());
        const predecessor = heartbeat('stable-id', 'Check', '2026-12-10T05:01:00.000Z', true, {
            'jarvis.id': 'stable-id',
            'jarvis.intervalSec': 60,
            'jarvis.runCount': 2,
        });
        const later = heartbeat('stable-id', 'Check', '2026-12-10T05:03:00.000Z', true, {
            'jarvis.id': 'stable-id',
            'jarvis.intervalSec': 60,
            'jarvis.runCount': 4,
        });
        later.resource = 'ahp-automation:/scheduled-chat-other-generation';
        entries.push(predecessor, later);

        for (const listener of completed) { listener(predecessor); }
        await vi.waitFor(() => expect(remove).toHaveBeenCalledWith(predecessor.resource));
        expect(schedule).not.toHaveBeenCalled();
        expect(entries).toEqual([later]);
        controller.dispose();
    });

    it('does not re-arm disabled or immediate-run entries', async () => {
        const controller = new HeartbeatController(options());
        const runNow = heartbeat('run-now', 'Now', '2026-12-10T05:01:00.000Z', true, {
            'jarvis.runNow': true,
        });
        entries.push(runNow);
        for (const listener of completed) {
            listener(heartbeat('paused', 'Paused', '2026-12-10T05:01:00.000Z', false, {}));
            listener(runNow);
        }
        await vi.waitFor(() => expect(remove).toHaveBeenCalledWith(runNow.resource));
        expect(schedule).not.toHaveBeenCalled();
        expect(entries).toEqual([]);
        controller.dispose();
    });

    it('pause and resume update in place while run-now uses a transient schedule entry', async () => {
        const controller = new HeartbeatController(options());
        const entry = heartbeat('stable', 'Check', '2026-12-10T05:10:00.000Z', true, {
            'jarvis.intervalSec': 60,
            'jarvis.runCount': 4,
        });
        entries.push(entry);

        await controller.pause(entry);
        expect(update).toHaveBeenCalledWith(entry.resource, expect.objectContaining({
            enabled: false,
            _meta: expect.objectContaining({ 'jarvis.paused': true }),
        }));
        expect(remove).not.toHaveBeenCalled();

        const paused = entry;
        await controller.resume(paused);
        expect(update).toHaveBeenLastCalledWith(entry.resource, expect.objectContaining({
            enabled: true,
            triggers: [{ id: 'once', kind: 'oneTime', runAt: '2026-12-10T05:01:00.000Z' }],
        }));
        expect(remove).not.toHaveBeenCalled();

        const immediate = await controller.runNow(entry);
        expect(immediate.meta['jarvis.runNow']).toBe(true);
        expect(immediate.runAt).toBe(now.toISOString());
        expect(await invoke(createListJobsHandler(options()), {})).toEqual({
            jobs: expect.not.arrayContaining([expect.objectContaining({ id: immediate.id })]),
        });
        expect(await controller.cancel(immediate)).toBe(true);
        controller.dispose();
    });
});

describe('schedule and model catalog helpers', () => {
    it('computes cron or interval next runs', () => {
        expect(computeNextHeartbeatRunAt({ schedule: '*/5 * * * *' }, now)).toBe('2026-12-10T05:05:00.000Z');
        expect(computeNextHeartbeatRunAt({ intervalSec: 90 }, now)).toBe('2026-12-10T05:01:30.000Z');
    });

    it('normalizes and formats models without caching', async () => {
        const models = [
            { vendor: 'z', id: '2' },
            { vendor: 'a', id: '1' },
        ] as never;
        expect(toModelEntries(models)).toEqual([{ vendor: 'a', model: '1' }, { vendor: 'z', model: '2' }]);
        expect(formatModelEntry({ vendor: 'x', model: 'a/b:c' })).toBe('vendor="x" model="a/b:c"');
        const vscode = await import('vscode');
        const selectChatModels = vi.fn(async () => models);
        (vscode.lm as { selectChatModels?: () => Promise<never> }).selectChatModels = selectChatModels as never;
        expect(await listAvailableModels()).toEqual([{ vendor: 'a', model: '1' }, { vendor: 'z', model: '2' }]);
        expect(selectChatModels).toHaveBeenCalledWith();
    });
});

describe('SPEC_AUT_HEARTBEATPROVIDER', () => {
    it('shows active and paused automations with Actor chat click targets', () => {
        entries.push(
            heartbeat('active', 'Active', '2030-01-01T05:00:00.000Z', true, {}),
            heartbeat('paused', 'Paused', '2030-01-01T06:00:00.000Z', false, {
                'jarvis.paused': true,
            })
        );
        entries.push(heartbeat('run-now', 'Transient', '2030-01-01T05:30:00.000Z', true, {
            'jarvis.runNow': true,
        }));
        const provider = new HeartbeatTreeProvider(port);
        const nodes = provider.getChildren();
        const activeDt = new Date('2030-01-01T05:00:00.000Z');
        const activePrefix = `${activeDt.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })} ${activeDt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} \u00b7 `;
        expect(nodes.map(node => provider.getTreeItem(node))).toMatchObject([
            {
                label: `${activePrefix}Active`,
                description: 'Architect · 60s',
                contextValue: 'heartbeatJob',
                command: {
                    command: 'jarvis.openMessageActorChat',
                    arguments: [{ destination: 'Architect' }],
                },
            },
            {
                label: 'Paused',
                description: expect.stringContaining('⏸ paused'),
                contextValue: 'heartbeatJobPaused',
            },
        ]);
        provider.dispose();
    });
});

function options() {
    return {
        automations: () => port,
        resolveTarget: vi.fn(async (actor: string) => ({
            actor,
            session: 'copilotcli:/session',
            chat: 'agent-host-session://chat',
            provider: 'copilotcli',
            workingDirectories: ['file:///workspace'],
        })),
        defaultIntervalSec: () => 60,
        now: () => now,
        warn: vi.fn(),
        info: vi.fn(),
    };
}

function heartbeat(
    id: string,
    title: string,
    runAt: string,
    enabled: boolean,
    meta: Record<string, unknown>
): JarvisAutomationEntry {
    return {
        resource: `ahp-automation:/scheduled-chat-${id}-${randomSuffix()}`,
        id,
        kind: 'heartbeat',
        title,
        text: 'Review',
        rawText: '[Jarvis Heartbeat] Review',
        actor: 'Architect',
        session: 'copilotcli:/session',
        chat: 'agent-host-session://chat',
        provider: 'copilotcli',
        workingDirectories: ['file:///workspace'],
        runAt,
        enabled,
        meta: {
            'jarvis.kind': 'heartbeat',
            'jarvis.id': id,
            'jarvis.heartbeatName': title,
            'jarvis.intervalSec': 60,
            'jarvis.runCount': 0,
            ...meta,
        },
    };
}

let suffix = 0;
function randomSuffix(): number { return ++suffix; }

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
