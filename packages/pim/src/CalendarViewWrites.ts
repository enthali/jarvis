// Implementation: SPEC_PIM_CALENDARVIEW (write, waiting and send messages)
// Requirements: REQ_PIM_CALENDARVIEW

import { PimError, type ItemRef } from './api';
import type { CalendarSendBridge } from './CalendarBridge';
import type {
    CalendarEventCreateInput, CalendarEventDetail, CalendarEventUpdatePatch, CalendarParticipantInput,
} from './CalendarFacet';
import type { CalendarMeetings } from './CalendarMeetings';
import { waitingIdOf } from './CalendarMeetings';
import type { CalendarWaitingStore } from './CalendarWaitingStore';
import type { PimProviderRegistry } from './PimProviderRegistry';

export interface WriteContext {
    registry: PimProviderRegistry;
    meetings: CalendarMeetings;
    store: CalendarWaitingStore;
    bridgeOf: (providerId: string) => CalendarSendBridge | undefined;
    post: (msg: Record<string, unknown>) => void;
    isDelivered: (ref: ItemRef) => boolean;
    delivered: (event: CalendarEventDetail) => void;
}

const WRITE_TYPES = new Set([
    'createEvent', 'updateEvent', 'deleteEvent', 'setEventScope', 'setEventCategories', 'setEventMetadata',
    'sendWaiting', 'discardWaiting', 'cancelMeeting', 'respondInvitation', 'paneClosed',
    'setAutoSend', 'loadTimeZones', 'resolveParticipants',
]);

export function isWriteMessage(type: unknown): boolean {
    return typeof type === 'string' && WRITE_TYPES.has(type);
}

export function errorOf(err: unknown): { code: string; message: string } {
    if (err instanceof PimError) { return { code: err.code, message: err.message }; }
    return { code: 'unavailable', message: err instanceof Error ? err.message : 'request failed' };
}

export function isItemRef(value: unknown): value is ItemRef {
    if (!value || typeof value !== 'object') { return false; }
    const r = value as Record<string, unknown>;
    return typeof r.provider === 'string' && r.provider !== ''
        && typeof r.account === 'string' && r.account !== ''
        && typeof r.id === 'string' && r.id !== '';
}

const text = (value: unknown): string | undefined => (typeof value === 'string' && value ? value : undefined);
const seriesScopeOf = (value: unknown): 'occurrence' | 'series' | undefined =>
    (value === 'series' || value === 'occurrence' ? value : undefined);

function participantsOf(value: unknown): CalendarParticipantInput[] | undefined {
    if (!Array.isArray(value)) { return undefined; }
    return value
        .filter((p): p is Record<string, unknown> => !!p && typeof p === 'object')
        .map(p => ({
            ...(typeof p.name === 'string' && p.name ? { name: p.name } : {}),
            address: typeof p.address === 'string' ? p.address.trim() : '',
            role: p.role === 'optional' || p.role === 'resource' ? p.role : 'required',
        }));
}

export async function handleWriteMessage(msg: Record<string, unknown>, ctx: WriteContext): Promise<void> {
    const requestId = typeof msg.requestId === 'number' ? msg.requestId : 0;
    const result = (action: string, extra: Record<string, unknown> = {}): void => {
        ctx.post({ type: 'writeResult', requestId, action, ok: true, ...extra });
    };
    const fail = (action: string, err: unknown): void => {
        ctx.post({ type: 'writeResult', requestId, action, ok: false, error: errorOf(err) });
    };
    const finish = (action: string, event: CalendarEventDetail): void => {
        ctx.delivered(event);
        const waitingItem = event.waitingId ? ctx.store.get(event.waitingId) : undefined;
        result(action, { event, ...(waitingItem ? { waitingItem } : {}) });
    };

    if (msg.type === 'loadTimeZones') {
        const provider = text(msg.provider) ? ctx.registry.get(msg.provider as string) : ctx.registry.calendarProviders()[0];
        let zones: unknown[] = [];
        let localZoneId = '';
        try {
            zones = (await provider?.calendar?.listTimeZones?.()) ?? [];
            localZoneId = provider ? (await ctx.bridgeOf(provider.id)?.localTimeZoneId()) ?? '' : '';
        } catch { /* the globe then offers the local zone only */ }
        ctx.post({ type: 'timeZones', requestId, zones, localZoneId });
        return;
    }

    if (msg.type === 'resolveParticipants') {
        const queries = Array.isArray(msg.queries) ? msg.queries.filter((q): q is string => typeof q === 'string' && q.trim().length > 0) : [];
        const provider = text(msg.provider) ? ctx.registry.get(msg.provider as string) : ctx.registry.calendarProviders()[0];
        let results: unknown[] = [];
        try {
            results = queries.length ? (await provider?.calendar?.resolveParticipants?.(queries)) ?? [] : [];
        } catch { /* unresolved entries stay red */ }
        ctx.post({ type: 'participantsResolved', requestId, results });
        return;
    }

    if (msg.type === 'setAutoSend') {
        if (typeof msg.provider !== 'string' || typeof msg.enabled !== 'boolean') { return; }
        await ctx.store.setAutoSendEnabled(msg.provider, msg.enabled);
        ctx.registry.calendar.invalidateAndNotify({ provider: msg.provider, account: null, calendar: null, from: '', to: '' });
        return;
    }

    if (msg.type === 'paneClosed') {
        const id = text(msg.waitingId);
        if (!id) { return; }
        try {
            const sent = await ctx.meetings.autoSend(id);
            if (sent) {
                ctx.post({ type: 'actionResult', action: 'send', ok: sent.sent, message: sent.sent ? 'Sent automatically.' : sent.reason ?? 'Not sent.' });
            }
        } catch (err) {
            ctx.post({ type: 'actionResult', action: 'send', ok: false, message: errorOf(err).message });
        }
        return;
    }

    if (msg.type === 'createEvent') {
        const input = msg.input as (CalendarEventCreateInput & { provider?: string }) | undefined;
        if (!input || typeof input !== 'object' || typeof input.subject !== 'string' || !input.subject.trim()) {
            fail('create', new PimError('unsupported', 'Subject is required.'));
            return;
        }
        const provider = input.provider ? ctx.registry.get(input.provider) : ctx.registry.calendarProviders()[0];
        if (!provider?.calendar?.createEvent) {
            fail('create', new PimError('unsupported', 'No calendar provider supports creating appointments.'));
            return;
        }
        try {
            const fields = { ...input };
            delete fields.provider;
            const account = fields.account ?? (await provider.accounts())[0]?.id;
            if (!account) { throw new PimError('notFound', 'No account available on calendar provider.'); }
            const outcome = await ctx.meetings.create(
                provider.id,
                { ...fields, account, calendar: fields.calendar ?? '@Default' },
                participantsOf(msg.participants),
                msg.teamsMeeting === true,
                'user',
            );
            finish('create', outcome.event);
        } catch (err) {
            fail('create', err);
        }
        return;
    }

    if (msg.type === 'sendWaiting' || msg.type === 'discardWaiting') {
        const action = msg.type;
        const id = text(msg.waitingId);
        if (!id) { fail(action, new PimError('notFound', 'Invalid waiting item id.')); return; }
        try {
            if (action === 'discardWaiting') {
                await ctx.meetings.discard(id);
                result(action);
                return;
            }
            const sent = await ctx.meetings.send(id);
            if (sent.sent) { result(action); }
            else { fail(action, new PimError('needsUserInteraction', sent.reason ?? 'Nothing was sent.')); }
        } catch (err) {
            fail(action, err);
        }
        return;
    }

    const action = msg.type === 'updateEvent' ? 'update'
        : msg.type === 'deleteEvent' || msg.type === 'cancelMeeting' ? 'delete'
            : msg.type === 'setEventScope' ? 'setScope'
                : msg.type === 'respondInvitation' ? 'respondInvitation' : 'setCategories';
    if (!isItemRef(msg.ref)) {
        fail(action, new PimError('notFound', 'Invalid event reference.'));
        return;
    }
    // An answer goes out at once, so it is limited to events the view showed
    if (msg.type === 'respondInvitation' && !ctx.isDelivered(msg.ref)) {
        fail(action, new PimError('notFound', 'Event is not in the current calendar view'));
        return;
    }
    const ref = msg.ref;
    const expectedModified = text(msg.expectedModified);
    const seriesScope = seriesScopeOf(msg.seriesScope);
    try {
        if (msg.type === 'respondInvitation') {
            const response = msg.response;
            if (response !== 'accept' && response !== 'tentative' && response !== 'decline') {
                throw new PimError('unsupported', 'Invalid response.');
            }
            const bridge = ctx.bridgeOf(ref.provider);
            if (!bridge || waitingIdOf(ref)) { throw new PimError('unsupported', 'This calendar cannot answer invitations from Jarvis.'); }
            await ctx.registry.calendar.writeQueue.enqueue(ref.provider, () => bridge.respondToInvitation(ref, response, seriesScope));
            ctx.registry.calendar.invalidateAndNotify({ provider: ref.provider, account: ref.account, calendar: null, from: '', to: '' });
            result(action);
            return;
        }
        if (msg.type === 'deleteEvent' || msg.type === 'cancelMeeting') {
            const outcome = await ctx.meetings.remove(ref, expectedModified, seriesScope, 'user');
            if (outcome.deleted || !('waiting' in outcome)) {
                result(action);
                return;
            }
            const event = await ctx.meetings.read({ provider: ref.provider, account: ref.account, id: `waiting:${outcome.waiting.id}` });
            finish('update', event);
            return;
        }
        const raw = msg.type === 'updateEvent'
            ? (msg.patch && typeof msg.patch === 'object' ? msg.patch : {}) as CalendarEventUpdatePatch
            : {
                ...(msg.type !== 'setEventCategories' ? { scope: typeof msg.scope === 'string' ? msg.scope : null } : {}),
                ...(msg.type !== 'setEventScope'
                    ? { categories: Array.isArray(msg.categories) ? msg.categories.filter((c): c is string => typeof c === 'string') : [] }
                    : {}),
            };
        const { expectedModified: patchExpected, ...patch } = raw as CalendarEventUpdatePatch;
        const participants = participantsOf(msg.participants);
        const outcome = await ctx.meetings.update(ref, {
            patch,
            ...(participants !== undefined ? { participants } : {}),
            ...(typeof msg.teamsMeeting === 'boolean' ? { teamsMeeting: msg.teamsMeeting } : {}),
            ...(seriesScope ? { seriesScope } : {}),
            expectedModified: expectedModified ?? patchExpected,
        }, 'user');
        finish(action, outcome.event);
    } catch (err) {
        fail(action, err);
    }
}
