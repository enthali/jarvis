// Panel State Model, per-event editing session and the shared save-or-wait routing
// (REQ_PIM_CALENDARVIEW, SPEC_PIM_CALENDARVIEW, SPEC_PIM_CALENDARTOOL).
import { describe, expect, it } from 'vitest';
import { CalendarMeetings } from '../../packages/pim/src/CalendarMeetings';
import type { CalendarSendBridge } from '../../packages/pim/src/CalendarBridge';
import { CalendarWaitingStore } from '../../packages/pim/src/CalendarWaitingStore';
import { PimProviderRegistry } from '../../packages/pim/src/PimProviderRegistry';
import type { CalendarEventDetail, CalendarWaitingItem, ItemRef, PimProvider } from '../../packages/pim/src/api';
import {
    applyEdit, capabilitiesOf, changesBetween, formFromEvent, newForm, paneStateOf,
    type PaneDetail,
} from '../../packages/pim/webview/paneModel';
import { PaneSession, type SessionHost } from '../../packages/pim/webview/paneSession';
import type { LayoutEvent } from '../../packages/pim/webview/calendarLayout';

const event = (over: Partial<LayoutEvent> = {}): LayoutEvent => ({
    ref: { provider: 'p1', account: 'a1', id: 'c:1' },
    calendar: '@Default', subject: 'Review', start: '2026-12-24T10:00:00+01:00', end: '2026-12-24T11:00:00+01:00',
    allDay: false, location: '', organizer: null, recurring: false, busyStatus: 'busy', responseStatus: 'none',
    sensitivity: 'normal', lastModified: 'v1', meetingStatus: 'nonMeeting', hasParticipants: false,
    ...over,
});

const paneDetail = (over: Partial<PaneDetail> = {}): PaneDetail => ({
    ...(event() as Omit<LayoutEvent, 'attendees'>), body: 'Notes', bodyTruncated: false, attendees: [], ...over,
});

describe('paneModel: state table', () => {
    const form = newForm('2026-12-24', '10:00', '11:00');
    const invited = { ...form, participants: [{ address: 'a@b.de', role: 'required' as const }] };

    it.each([
        ['newDraft', true, undefined, form, { content: true, calendar: true, send: false, remove: undefined }],
        ['newDraftMeeting', true, undefined, invited, { content: true, calendar: true, send: false, remove: undefined }],
        ['own', false, event(), form, { content: true, calendar: false, send: false, remove: 'delete' }],
        ['unsentMeeting', false, event({ waitingKind: 'newMeeting' }), invited, { content: true, send: true, remove: 'delete' }],
        ['sentMeeting', false, event({ meetingStatus: 'meeting' }), invited, { content: true, send: false, remove: 'cancelMeeting' }],
        ['waitingUpdate', false, event({ waitingKind: 'updateMeeting' }), invited, { content: true, send: true, remove: 'cancelMeeting' }],
        ['waitingCancel', false, event({ waitingKind: 'cancelMeeting' }), invited, { content: false, send: true, remove: undefined }],
        ['received', false, event({ meetingStatus: 'received' }), form, { content: false, respond: true, remove: undefined }],
    ] as const)('%s', (state, isDraft, ev, current, expected) => {
        expect(paneStateOf(isDraft, ev, current)).toBe(state);
        expect(capabilitiesOf(state, { loaded: true, truncated: false, onlineMeeting: false })).toMatchObject(expected);
    });

    it('sends only what changed and keeps the duration when the start moves', () => {
        const base = formFromEvent(event(), paneDetail());
        expect(changesBetween(base, { ...base, subject: 'New' }).patch).toEqual({ subject: 'New' });
        const moved = applyEdit(base, { fromTime: '23:30' });
        expect([moved.endDay, moved.toTime]).toEqual(['2026-12-25', '00:30']);
        expect(changesBetween(base, moved).patch).toMatchObject({ start: '2026-12-24T23:30', end: '2026-12-25T00:30' });
    });
});

function session() {
    const posted: Record<string, unknown>[] = [];
    const timers: (() => void)[] = [];
    const host: SessionHost = {
        post: msg => posted.push(msg),
        setTimer: fn => timers.push(fn),
        clearTimer: () => { timers.length = 0; },
        render: () => {},
        toast: () => {},
        closed: () => {},
    };
    const pane = PaneSession.forEvent(host, event());
    pane.onDetail({ requestId: posted[0].requestId as number, event: paneDetail() });
    posted.length = 0;
    const tick = (): void => { while (timers.length) { timers.shift()!(); } };
    const last = (type: string) => [...posted].reverse().find(m => m.type === type)!;
    return { pane, posted, tick, last };
}

describe('PaneSession', () => {
    it('keeps one save in flight and chains the next on the new version', () => {
        const { pane, posted, tick, last } = session();
        pane.edit({ subject: 'One' });
        tick();
        pane.edit({ location: 'Room' });
        tick();
        expect(posted.filter(m => m.type === 'updateEvent')).toHaveLength(1);
        pane.onWriteResult({ requestId: last('updateEvent').requestId as number, ok: true, event: paneDetail({ subject: 'One', lastModified: 'v2' }) });
        expect(last('updateEvent')).toMatchObject({ patch: { location: 'Room' }, expectedModified: 'v2' });
    });

    it('moves to the waiting version after a change was staged', () => {
        const { pane, tick, last } = session();
        pane.edit({ subject: 'Moved' });
        tick();
        const staged = paneDetail({
            ref: { provider: 'p1', account: 'a1', id: 'waiting:w1' }, subject: 'Moved',
            waiting: true, waitingId: 'w1', waitingKind: 'updateMeeting',
        });
        pane.onWriteResult({ requestId: last('updateEvent').requestId as number, ok: true, event: staged });
        expect(pane.ref?.id).toBe('waiting:w1');
        pane.edit({ subject: 'Again' });
        tick();
        expect(last('updateEvent').ref).toMatchObject({ id: 'waiting:w1' });
    });

    it('asks the User on staleRef and saves his version on the current one', () => {
        const { pane, tick, last } = session();
        pane.edit({ subject: 'Mine' });
        tick();
        pane.onWriteResult({ requestId: last('updateEvent').requestId as number, ok: false, error: { code: 'staleRef', message: 'changed' } });
        expect(pane.inConflict).toBe(true);
        pane.onDetail({ requestId: last('detail').requestId as number, event: paneDetail({ subject: 'Theirs', lastModified: 'v9' }) });
        expect(pane.form.subject).toBe('Mine');
        pane.saveMine();
        expect(last('updateEvent')).toMatchObject({ patch: { subject: 'Mine' }, expectedModified: 'v9' });
    });

    it('keeps participants on screen while re-reading and never sends after a failed save', () => {
        const { pane, tick, last } = session();
        pane.onDetail({ requestId: -1 });
        pane.refresh([event({ lastModified: 'v2' })]);
        expect(pane.form.body).toBe('Notes');
        let sent = 0;
        let aborted = 0;
        pane.edit({ subject: 'Mine' });
        pane.afterSave(() => sent++, () => aborted++);
        pane.onWriteResult({ requestId: last('updateEvent').requestId as number, ok: false, error: { code: 'unavailable', message: 'busy' } });
        pane.edit({ subject: 'Again' });
        tick();
        pane.onWriteResult({ requestId: last('updateEvent').requestId as number, ok: true, event: paneDetail({ subject: 'Again' }) });
        expect([sent, aborted]).toEqual([0, 1]);
    });

    it('follows a reload only without unsaved input and survives leaving the window', () => {
        const { pane } = session();
        pane.refresh([event({ subject: 'From phone', lastModified: 'v2' })]);
        expect(pane.form.subject).toBe('From phone');
        pane.refresh([], undefined, () => false);
        expect(pane.open).toBe(true);
        pane.edit({ subject: 'Typing' });
        pane.refresh([event({ subject: 'Other', lastModified: 'v3' })]);
        expect(pane.form.subject).toBe('Typing');
    });
});

function meetings(seed: Partial<CalendarEventDetail>) {
    const events = new Map<string, CalendarEventDetail>();
    const detail: CalendarEventDetail = {
        ref: { provider: 'p1', account: 'a1', id: 'c:1' }, calendar: '@Default', subject: 'Review',
        start: '2026-12-24T10:00:00+01:00', end: '2026-12-24T11:00:00+01:00', allDay: false, location: '',
        organizer: null, recurring: false, busyStatus: 'busy', responseStatus: 'none', sensitivity: 'normal',
        lastModified: 'v1', body: '', bodyTruncated: false, attendeesTruncated: false,
        attendees: [{ name: 'Alex', address: 'alex@example.com', role: 'required', response: 'none' }],
        hasParticipants: true, meetingStatus: 'meeting',
        ...seed,
    };
    events.set(detail.ref.id, detail);
    const writes: string[] = [];
    const provider: PimProvider = {
        id: 'p1', displayName: 'Test',
        capabilities: { calendar: ['calendars', 'list', 'get', 'reveal', 'create', 'update', 'delete', 'setScope', 'setCategories'] },
        accounts: async () => [{ id: 'a1', displayName: 'Main' }],
        calendar: {
            listCalendars: async () => [],
            listEvents: async () => ({ items: [], truncated: false }),
            getEvent: async (ref: ItemRef) => events.get(ref.id)!,
            revealEvent: async () => {},
            createEvent: async () => detail,
            updateEvent: async () => { writes.push('update'); return detail; },
            deleteEvent: async () => { writes.push('delete'); },
            setEventScope: async (_ref, scope) => { writes.push('scope'); return { ...detail, scope: scope ?? undefined }; },
            setEventCategories: async () => detail,
        },
    };
    const registry = new PimProviderRegistry();
    registry.add(provider);
    const data = new Map<string, unknown>();
    const store = new CalendarWaitingStore({
        get: <T>(key: string) => data.get(key) as T | undefined,
        update: async (key: string, value: unknown) => { data.set(key, value); },
    });
    const sent: CalendarWaitingItem[] = [];
    const bridge: CalendarSendBridge = {
        sendMeeting: async item => { sent.push(item); return { sent: true }; },
        cancelMeeting: async () => ({ canceled: true }),
        respondToInvitation: async () => ({ responded: true }),
        durableKey: () => undefined,
        refOf: key => ({ provider: key.provider, account: key.account, id: key.nativeId }),
        localTimeZoneId: async () => 'W. Europe Standard Time',
        toLocalIso: async wall => `${wall}:00+01:00`,
    };
    return { service: new CalendarMeetings(registry, store, () => bridge), store, writes, sent, ref: detail.ref };
}

describe('CalendarMeetings: what affects others waits', () => {
    it('saves the Actor tag at once and stages a content change of a sent meeting', async () => {
        const { service, store, writes, ref } = meetings({});
        const outcome = await service.update(ref, { patch: { subject: 'Moved', scope: 'Team' }, expectedModified: 'v1' }, 'user');
        expect(writes).toEqual(['scope']);
        expect(outcome.event.ref.id).toBe(`waiting:${store.list()[0].id}`);
        expect(store.list()[0]).toMatchObject({ kind: 'updateMeeting', subject: 'Moved', patch: { subject: 'Moved' } });
    });

    it('stages the cancellation of a sent meeting and removes it once sent', async () => {
        const { service, store, writes, ref } = meetings({});
        await service.remove(ref, 'v1', undefined, 'user');
        expect(writes).toEqual([]);
        expect(store.list()[0].kind).toBe('cancelMeeting');
        expect(await service.send(store.list()[0].id)).toEqual({ sent: true });
        expect(store.list()).toHaveLength(0);
    });

    it('sends nothing for a past time, but still cancels', async () => {
        const past = { start: '2020-01-06T10:00:00+01:00', end: '2020-01-06T11:00:00+01:00' };
        const { service, store, sent, ref } = meetings(past);
        await service.update(ref, { patch: { subject: 'Late' }, expectedModified: 'v1' }, 'user');
        expect((await service.send(store.list()[0].id)).reason).toContain('in the past');
        expect(sent).toHaveLength(0);
        await service.remove(store.list()[0].targetRef!, 'v1', undefined, 'user');
        expect(await service.send(store.list()[0].id)).toEqual({ sent: true });
    });

    it('rejects content changes of a received invitation', async () => {
        const { service, writes, ref } = meetings({ meetingStatus: 'received' });
        await expect(service.update(ref, { patch: { subject: 'x' }, expectedModified: 'v1' }, 'actor')).rejects.toMatchObject({ code: 'needsUserInteraction' });
        expect(writes).toEqual([]);
    });

    it('does not send with an unknown participant and deletes the placeholder when withdrawn', async () => {
        const { service, store, writes, sent, ref } = meetings({ hasParticipants: false, meetingStatus: 'nonMeeting', attendees: [] });
        const staged = await service.update(ref, { patch: {}, participants: [{ address: 'nobody', role: 'required' }], expectedModified: 'v1' }, 'user');
        const id = store.list()[0].id;
        expect(staged.event.waitingKind).toBe('newMeeting');
        expect((await service.send(id)).sent).toBe(false);
        expect(sent).toHaveLength(0);
        await service.remove(staged.event.ref, undefined, undefined, 'user');
        expect(writes).toEqual(['delete']);
        expect(store.list()).toHaveLength(0);
    });
});
