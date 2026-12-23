import { describe, expect, it, vi } from 'vitest';
import {
    AUTOMATIONS_CHANNEL,
    AhpAutomationsAdapter,
    parseAutomationEntry,
} from '../../packages/core/src/engine/ahp/automations';
import type { HostLink } from '../../packages/core/src/engine/ahp/protocol';

const baseRaw = {
    resource: 'ahp-automation:/scheduled-chat-remote',
    definition: {
        title: 'Reminder for Architect',
        message: {
            text: '[Jarvis Reminder] Review the contract',
            origin: { kind: 'automation' },
        },
        session: {
            provider: 'copilotcli',
            workingDirectories: ['file:///workspace'],
        },
        enabled: true,
        triggers: [{ id: 'once', kind: 'oneTime', runAt: '2026-12-10T05:05:00.000Z' }],
        _meta: {
            'vscode.automationCreationId': 'creation-1',
            'vscode.scheduledChat': {
                conversation: {
                    session: 'copilotcli:/session',
                    chat: 'agent-host-session://chat',
                },
            },
            'jarvis.kind': 'reminder',
            'jarvis.actor': 'Architect',
            'jarvis.id': 'reminder-1',
            'jarvis.workspace': 'c:/workspace',
        },
    },
    runs: [],
};

describe('AhpAutomationsAdapter wire contract', () => {
    it('parses the installed host wire shape and ignores unrelated automations', () => {
        expect(parseAutomationEntry(baseRaw)).toMatchObject({
            resource: 'ahp-automation:/scheduled-chat-remote',
            id: 'reminder-1',
            kind: 'reminder',
            text: 'Review the contract',
            rawText: '[Jarvis Reminder] Review the contract',
            actor: 'Architect',
            session: 'copilotcli:/session',
            chat: 'agent-host-session://chat',
            provider: 'copilotcli',
            workingDirectories: ['file:///workspace'],
            runAt: '2026-12-10T05:05:00.000Z',
            enabled: true,
        });
        const unrelated = structuredClone(baseRaw);
        unrelated.definition._meta['jarvis.kind'] = 'other';
        expect(parseAutomationEntry(unrelated)).toBeUndefined();
    });

    it('subscribes, snapshots, schedules and removes optimistically', async () => {
        const request = vi.fn(async () => ({ snapshot: { state: { entries: [baseRaw] } } }));
        const adapter = new AhpAutomationsAdapter(vi.fn(), 'C:\\Workspace');
        const dispatch = hostDispatch(adapter);
        await adapter.attach(link(request, dispatch));
        expect(request).toHaveBeenCalledWith('subscribe', { channel: AUTOMATIONS_CHANNEL });
        expect(adapter.list({ kind: 'reminder' })).toHaveLength(1);

        const entry = await adapter.schedule({
            kind: 'reminder',
            title: 'Reminder for Developer',
            text: 'Review',
            runAt: '2026-12-10T06:00:00.000Z',
            target: {
                actor: 'Developer',
                session: 'copilotcli:/session-2',
                chat: 'agent-host-session://chat-2',
                provider: 'copilotcli',
                workingDirectories: ['file:///worktree'],
            },
            id: 'reminder-2',
        });
        expect(dispatch).toHaveBeenCalledWith(AUTOMATIONS_CHANNEL, expect.objectContaining({
            type: 'automation/createRequested',
            resource: entry.resource,
            definition: expect.objectContaining({
                message: {
                    text: '[Jarvis Reminder] Review',
                    origin: { kind: 'automation' },
                },
                triggers: [{ id: 'once', kind: 'oneTime', runAt: '2026-12-10T06:00:00.000Z' }],
                _meta: expect.objectContaining({
                    'jarvis.kind': 'reminder',
                    'jarvis.actor': 'Developer',
                    'jarvis.id': 'reminder-2',
                    'vscode.scheduledChat': {
                        conversation: {
                            session: 'copilotcli:/session-2',
                            chat: 'agent-host-session://chat-2',
                        },
                    },
                }),
            }),
        }));
        expect(adapter.list({ kind: 'reminder' })).toHaveLength(2);
        await expect(adapter.remove(entry.id)).resolves.toBe(true);
        expect(dispatch).toHaveBeenLastCalledWith(AUTOMATIONS_CHANNEL, {
            type: 'automation/removed',
            resource: entry.resource,
        });
        expect(adapter.list({ kind: 'reminder' })).toHaveLength(1);
    });

    it('uses one adapter for reminder and heartbeat entries with distinct preambles and filters', async () => {
        const adapter = new AhpAutomationsAdapter(vi.fn(), 'C:\\Workspace');
        const dispatch = hostDispatch(adapter);
        await adapter.attach(link(async () => ({ state: { entries: [] } }), dispatch));
        const target = {
            actor: 'Developer',
            session: 'copilotcli:/session',
            chat: 'agent-host-session://chat',
            provider: 'copilotcli',
            workingDirectories: ['file:///workspace'],
        };

        await adapter.schedule({
            kind: 'reminder',
            title: 'Reminder',
            text: 'Review',
            runAt: '2026-12-10T06:00:00.000Z',
            target,
            id: 'reminder-1',
        });
        await adapter.schedule({
            kind: 'heartbeat',
            title: 'Heartbeat',
            text: 'Check',
            runAt: '2026-12-10T06:05:00.000Z',
            target,
            id: 'heartbeat-1',
        });

        expect(adapter.list()).toHaveLength(2);
        expect(adapter.list({ kind: 'reminder' }).map(entry => entry.rawText)).toEqual([
            '[Jarvis Reminder] Review',
        ]);
        expect(adapter.list({ kind: 'heartbeat' }).map(entry => entry.rawText)).toEqual([
            '[Jarvis Heartbeat] Check',
        ]);
        expect(dispatch).toHaveBeenCalledTimes(2);
        expect(dispatch.mock.calls.every(call => call[0] === AUTOMATIONS_CHANNEL)).toBe(true);
    });

    it('fires completion once per resource and updates from live actions', async () => {
        const adapter = new AhpAutomationsAdapter(vi.fn(), 'C:\\Workspace');
        await adapter.attach(link(async () => ({ state: { entries: [] } }), hostDispatch(adapter)));
        const completed = vi.fn();
        adapter.onCompleted(completed);
        const raw = structuredClone(baseRaw);
        raw.runs.push({
            lifecycle: { status: 'completed', completedAt: '2026-12-10T05:05:00.000Z' },
        } as never);
        const params = { channel: AUTOMATIONS_CHANNEL, action: { type: 'automation/set', automation: raw } };

        adapter.handleNotification('action', params);
        adapter.handleNotification('action', params);
        expect(completed).toHaveBeenCalledTimes(1);
        expect(adapter.list()[0].lastRunStatus).toBe('completed');

        adapter.handleNotification('action', {
            channel: AUTOMATIONS_CHANNEL,
            action: { type: 'automation/removed', resource: raw.resource },
        });
        expect(adapter.list()).toEqual([]);
    });

    it('fails open on reads and explicit on writes when subscription is unavailable', async () => {
        const warn = vi.fn();
        const adapter = new AhpAutomationsAdapter(warn, 'C:\\Workspace');
        await adapter.attach(link(async () => { throw new Error('automation subscribe rejected'); }, vi.fn()));

        expect(adapter.list()).toEqual([]);
        expect(adapter.unavailableReason()).toBe('automation subscribe rejected');
        expect(warn).toHaveBeenCalledOnce();
        await expect(adapter.schedule({
            kind: 'reminder',
            title: 'x',
            text: 'x',
            runAt: '2026-12-10T06:00:00.000Z',
            target: {
                actor: 'Architect',
                session: 's',
                chat: 'c',
                provider: 'copilotcli',
                workingDirectories: [],
            },
        })).rejects.toThrow(/automation subscribe rejected/);
        await expect(adapter.remove('missing')).rejects.toThrow(/automation subscribe rejected/);
    });

    it('recovers completed snapshot entries and buffers them until a listener attaches', async () => {
        const completedRaw = structuredClone(baseRaw);
        completedRaw.runs.push({ lifecycle: { status: 'completed', completedAt: '2026-12-10T05:05:00.000Z' } } as never);
        const adapter = new AhpAutomationsAdapter(vi.fn(), 'C:\\Workspace');
        await adapter.attach(link(async () => ({ state: { entries: [completedRaw] } }), vi.fn(() => 1)));
        const completed = vi.fn();
        const second = vi.fn();

        adapter.onCompleted(completed);
        adapter.onCompleted(second);

        expect(completed).toHaveBeenCalledOnce();
        expect(second).toHaveBeenCalledOnce();
        expect(completed).toHaveBeenCalledWith(expect.objectContaining({ resource: baseRaw.resource }));
        adapter.onCompleted(vi.fn());
        expect(completed).toHaveBeenCalledOnce();
        expect(second).toHaveBeenCalledOnce();
    });

    it('filters another workspace by metadata and legacy working-directory identity', async () => {
        const owned = structuredClone(baseRaw);
        const foreign = structuredClone(baseRaw);
        foreign.resource = 'ahp-automation:/scheduled-chat-foreign';
        foreign.definition._meta['jarvis.id'] = 'foreign';
        foreign.definition._meta['jarvis.workspace'] = 'd:/other';
        const legacyForeign = structuredClone(baseRaw);
        legacyForeign.resource = 'ahp-automation:/scheduled-chat-legacy';
        legacyForeign.definition._meta['jarvis.id'] = 'legacy';
        delete (legacyForeign.definition._meta as Record<string, unknown>)['jarvis.workspace'];
        legacyForeign.definition.session.workingDirectories = ['file:///other'];
        const adapter = new AhpAutomationsAdapter(vi.fn(), 'C:\\Workspace');
        await adapter.attach(link(async () => ({ state: { entries: [owned, foreign, legacyForeign] } }), vi.fn(() => 1)));

        expect(adapter.list().map(entry => entry.id)).toEqual(['reminder-1']);
    });

    it('does not mutate local state or resolve when the host rejects a write', async () => {
        let seq = 0;
        const adapter = new AhpAutomationsAdapter(vi.fn(), 'C:\\Workspace', 50);
        const dispatch = vi.fn(() => {
            const clientSeq = ++seq;
            queueMicrotask(() => adapter.handleNotification('action', {
                origin: { clientId: 'client', clientSeq },
                channel: AUTOMATIONS_CHANNEL,
                rejectionReason: 'host rejected create',
            }));
            return clientSeq;
        });
        await adapter.attach(link(async () => ({ state: { entries: [] } }), dispatch));

        await expect(adapter.schedule({
            kind: 'reminder',
            title: 'Rejected',
            text: 'No',
            runAt: '2026-12-10T06:00:00.000Z',
            target: {
                actor: 'Architect',
                session: 's',
                chat: 'c',
                provider: 'copilotcli',
                workingDirectories: ['file:///workspace'],
            },
        })).rejects.toThrow(/host rejected create/);
        expect(adapter.list()).toEqual([]);
    });

    it('keeps a removed entry until the Host acknowledges removal', async () => {
        let seq = 0;
        const adapter = new AhpAutomationsAdapter(vi.fn(), 'C:\\Workspace', 50);
        const dispatch = vi.fn(() => {
            const clientSeq = ++seq;
            queueMicrotask(() => adapter.handleNotification('action', {
                origin: { clientId: 'client', clientSeq },
                channel: AUTOMATIONS_CHANNEL,
                rejectionReason: 'host rejected remove',
            }));
            return clientSeq;
        });
        await adapter.attach(link(async () => ({ state: { entries: [baseRaw] } }), dispatch));

        await expect(adapter.remove('reminder-1')).rejects.toThrow(/host rejected remove/);
        expect(adapter.list().map(entry => entry.id)).toEqual(['reminder-1']);
    });

    it('updates in place and returns the canonical Host automation', async () => {
        const adapter = new AhpAutomationsAdapter(vi.fn(), 'C:\\Workspace');
        const dispatches: object[] = [];
        const dispatch = vi.fn((_channel: string, value: object) => {
            const action = value as { changes: typeof baseRaw.definition };
            dispatches.push(action);
            const clientSeq = dispatches.length + 10;
            queueMicrotask(() => {
                const updated = structuredClone(baseRaw);
                updated.definition.enabled = action.changes.enabled;
                updated.definition.triggers = action.changes.triggers;
                updated.definition._meta = action.changes._meta;
                adapter.handleNotification('action', {
                    channel: AUTOMATIONS_CHANNEL,
                    action: { type: 'automation/set', automation: updated },
                });
            });
            return clientSeq;
        });
        await adapter.attach(link(async () => ({ state: { entries: [baseRaw] } }), dispatch));

        const updated = await adapter.update('reminder-1', {
            enabled: false,
            triggers: [{ id: 'once', kind: 'oneTime', runAt: '2026-12-10T07:00:00.000Z' }],
            _meta: { ...baseRaw.definition._meta, 'jarvis.paused': true },
        });

        expect(dispatches[0]).toMatchObject({
            type: 'automation/updateRequested',
            resource: baseRaw.resource,
            changes: {
                enabled: false,
                _meta: {
                    'jarvis.paused': true,
                    'vscode.scheduledChat': baseRaw.definition._meta['vscode.scheduledChat'],
                },
            },
        });
        expect(updated.enabled).toBe(false);
        expect(updated.runAt).toBe('2026-12-10T07:00:00.000Z');
        expect(adapter.list()[0]).toBe(updated);
    });

    it('leaves an update waiter open for unrelated broadcasts on the same resource', async () => {
        const adapter = new AhpAutomationsAdapter(vi.fn(), 'C:\\Workspace', 100);
        const dispatch = vi.fn(() => 77);
        await adapter.attach(link(async () => ({ state: { entries: [baseRaw] } }), dispatch));
        const update = adapter.update('reminder-1', {
            enabled: false,
            _meta: { 'jarvis.paused': true },
        });
        const unrelated = structuredClone(baseRaw);
        Object.assign(unrelated, { runs: [{ lifecycle: { status: 'running' } }] });
        adapter.handleNotification('action', {
            channel: AUTOMATIONS_CHANNEL,
            action: { type: 'automation/set', automation: unrelated },
        });

        const accepted = structuredClone(baseRaw);
        accepted.definition.enabled = false;
        (accepted.definition._meta as Record<string, unknown>)['jarvis.paused'] = true;
        adapter.handleNotification('action', {
            channel: AUTOMATIONS_CHANNEL,
            action: { type: 'automation/set', automation: accepted },
        });

        await expect(update).resolves.toMatchObject({ enabled: false });
    });

    it('redelivers retained completion after reconnect once for each connection listener set', async () => {
        const completedRaw = structuredClone(baseRaw);
        completedRaw.runs.push({ lifecycle: { status: 'completed', completedAt: '2026-12-10T05:05:00.000Z' } } as never);
        const adapter = new AhpAutomationsAdapter(vi.fn(), 'C:\\Workspace');
        const listener = vi.fn();
        adapter.onCompleted(listener);
        const host = link(async () => ({ state: { entries: [completedRaw] } }), vi.fn(() => 1));
        await adapter.attach(host);
        adapter.detach();
        await adapter.attach(host);
        expect(listener).toHaveBeenCalledTimes(2);
    });

    it('attaches message.agent from resolveAgent on schedule and warns without blocking when absent or failing', async () => {
        const dispatched: Record<string, unknown>[] = [];
        const log = vi.fn();
        const resolveAgent = vi.fn()
            .mockResolvedValueOnce('file:///ws/.github/agents/Developer.agent.md')
            .mockResolvedValueOnce(undefined)
            .mockRejectedValueOnce(new Error('boom'));
        const adapter = new AhpAutomationsAdapter(log, 'C:\\Workspace', 500, resolveAgent);
        const dispatch = hostDispatch(adapter);
        const wrapped: HostLink['dispatch'] = (channel, value) => {
            dispatched.push(value as Record<string, unknown>);
            return dispatch(channel, value);
        };
        await adapter.attach(link(async () => ({ state: { entries: [] } }), wrapped));

        const target = { actor: 'Developer', session: 'copilotcli:/1', chat: 'ahp-chat:/1', provider: 'copilotcli', workingDirectories: ['file:///ws'] };
        await adapter.schedule({ kind: 'reminder', title: 'With agent', text: 'hi', runAt: '2026-12-10T06:00:00.000Z', target });
        await adapter.schedule({ kind: 'reminder', title: 'No agent', text: 'hi', runAt: '2026-12-10T06:01:00.000Z', target });
        await adapter.schedule({ kind: 'reminder', title: 'Error', text: 'hi', runAt: '2026-12-10T06:02:00.000Z', target });

        expect(resolveAgent).toHaveBeenCalledTimes(3);
        expect((dispatched[0].definition as { message: { agent?: { uri: string } } }).message.agent).toEqual({ uri: 'file:///ws/.github/agents/Developer.agent.md' });
        expect((dispatched[1].definition as { message: { agent?: unknown } }).message).not.toHaveProperty('agent');
        expect((dispatched[2].definition as { message: { agent?: unknown } }).message).not.toHaveProperty('agent');
        expect(log).toHaveBeenCalledTimes(2);
        expect(log).toHaveBeenCalledWith('warn', expect.stringMatching(/Developer.*description/s));
    });
});

function link(
    request: HostLink['request'],
    dispatch: HostLink['dispatch'],
): HostLink {
    return { clientId: 'client', request, dispatch };
}

function hostDispatch(adapter: AhpAutomationsAdapter): HostLink['dispatch'] {
    let seq = 0;
    return vi.fn((_channel: string, value: object) => {
        const action = value as {
            type: string; resource: string; definition: object; changes: object;
        };
        const clientSeq = ++seq;
        queueMicrotask(() => {
            if (action.type === 'automation/createRequested' || action.type === 'automation/updateRequested') {
                const resource = action.resource;
                const automation = action.type === 'automation/createRequested'
                    ? { resource, definition: action.definition }
                    : {
                        resource,
                        ...action.changes,
                        definition: action.changes,
                    };
                adapter.handleNotification('action', {
                    channel: AUTOMATIONS_CHANNEL,
                    action: { type: 'automation/set', automation },
                });
            } else if (action.type === 'automation/removed') {
                adapter.handleNotification('action', {
                    channel: AUTOMATIONS_CHANNEL,
                    action: { type: 'automation/removed', resource: action.resource },
                });
            }
        });
        return clientSeq;
    }) as HostLink['dispatch'];
}
