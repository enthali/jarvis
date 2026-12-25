// Implementation: SPEC_PIM_CALENDAR, SPEC_PIM_CALENDARTOOL, SPEC_PIM_CALENDARVIEW
// Requirements: REQ_PIM_CALENDAR, REQ_PIM_CALENDARTOOL, REQ_PIM_CALENDARVIEW
// The one rule for every write of the tool and the view: what affects nobody else is saved at once,
// what affects others waits in CalendarWaitingStore until the User sends it.

import { PimError, type ItemRef, type PimProvider } from './api';
import type { CalendarSendBridge } from './CalendarBridge';
import type {
    CalendarEvent, CalendarEventCreateInput, CalendarEventDetail, CalendarEventUpdatePatch,
    CalendarParticipantInput, CalendarWaitingItem,
} from './CalendarFacet';
import { waitingItemToCalendarEvent, type CalendarWaitingStore, type WaitingItemDraft } from './CalendarWaitingStore';
import type { PimProviderRegistry } from './PimProviderRegistry';

export const WAITING_REF_PREFIX = 'waiting:';
const ONLINE_LOCATION = 'Online meeting';
const SMTP_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const NAIVE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/;

export function waitingIdOf(ref: ItemRef): string | undefined {
    return ref.id.startsWith(WAITING_REF_PREFIX) ? ref.id.slice(WAITING_REF_PREFIX.length) : undefined;
}

export interface MeetingWrite {
    patch: CalendarEventUpdatePatch;
    participants?: CalendarParticipantInput[];
    teamsMeeting?: boolean;
    seriesScope?: 'occurrence' | 'series';
    expectedModified?: string;
}

export interface WriteOutcome {
    event: CalendarEventDetail;
    waiting?: CalendarWaitingItem;
}

export interface SendOutcome { sent: boolean; reason?: string }

export function participantsSendable(list: readonly CalendarParticipantInput[]): boolean {
    return list.length > 0 && list.every(p => SMTP_RE.test(p.address.trim()));
}

function isSentMeeting(event: CalendarEvent | CalendarEventDetail): boolean {
    return event.hasParticipants === true || event.meetingStatus === 'meeting' || event.meetingStatus === 'canceled';
}

function isReceived(event: CalendarEvent | CalendarEventDetail): boolean {
    return event.meetingStatus === 'received' || event.meetingStatus === 'receivedAndCanceled';
}

function attendeesAsParticipants(detail: CalendarEventDetail): CalendarParticipantInput[] {
    const orgName = (detail.organizer?.name ?? '').trim().toLowerCase();
    const orgAddress = (detail.organizer?.address ?? '').trim().toLowerCase();
    return detail.attendees
        .filter(a => !((orgAddress && a.address.toLowerCase() === orgAddress) || (orgName && a.name.toLowerCase() === orgName)))
        .map(a => ({ name: a.name, address: a.address, role: a.role }));
}

/** The part of a patch that other participants would see; Actor-Tag and categories are the User's own. */
function contentOf(patch: CalendarEventUpdatePatch): CalendarEventUpdatePatch {
    const own = ['scope', 'categories', 'expectedModified', 'seriesScope'];
    return Object.fromEntries(Object.entries(patch).filter(([key]) => !own.includes(key)));
}

function hasContent(patch: CalendarEventUpdatePatch): boolean {
    return Object.keys(contentOf(patch)).length > 0;
}

/** No write of an existing event without the version the caller read (REQ_ENG_OPTIMISTIC). */
function requireVersion(live: CalendarEventDetail, expectedModified: string | undefined): void {
    if (!expectedModified) {
        throw new PimError('unsupported', 'expectedModified is required: read the event first and pass its lastModified.');
    }
    if (live.lastModified && expectedModified !== live.lastModified) {
        throw new PimError('staleRef', 'the appointment can no longer be resolved or was modified; list again');
    }
}

export class CalendarMeetings {
    constructor(
        private readonly registry: PimProviderRegistry,
        private readonly store: CalendarWaitingStore,
        private readonly bridgeOf: (providerId: string) => CalendarSendBridge | undefined = () => undefined,
    ) {}

    private provider(providerId: string): PimProvider {
        const provider = this.registry.get(providerId);
        if (!provider) { throw new PimError('notFound', `Unknown provider: ${providerId}`); }
        if (!provider.calendar) { throw new PimError('unsupported', `${provider.displayName} offers no calendar`); }
        return provider;
    }

    private queue<T>(providerId: string, task: () => Promise<T>): Promise<T> {
        return this.registry.calendar.writeQueue.enqueue(providerId, task);
    }

    private notify(provider: string, account: string | null, calendar: string | null): void {
        this.registry.calendar.invalidateAndNotify({ provider, account, calendar, from: '', to: '' });
    }

    private targetOf(item: CalendarWaitingItem): ItemRef | undefined {
        const bridge = this.bridgeOf(item.provider);
        if (item.targetKey && bridge) { return bridge.refOf(item.targetKey); }
        return item.targetRef;
    }

    private identity(ref: ItemRef): Pick<WaitingItemDraft, 'targetRef' | 'targetKey'> {
        const targetKey = this.bridgeOf(ref.provider)?.durableKey(ref);
        return { targetRef: ref, ...(targetKey ? { targetKey } : {}) };
    }

    findWaitingFor(ref: ItemRef): CalendarWaitingItem | undefined {
        return this.store.list().find(item => {
            const target = this.targetOf(item);
            return target !== undefined && target.provider === ref.provider && target.id === ref.id;
        });
    }

    private waiting(waitingId: string): CalendarWaitingItem {
        const item = this.store.get(waitingId);
        if (!item) { throw new PimError('notFound', 'The waiting item no longer exists.'); }
        return item;
    }

    /** Waiting items over the live list: one entry for a new meeting or cancellation, old and new for a change. */
    overlay(
        live: readonly CalendarEvent[],
        fromIso: string,
        toIso: string,
        filter?: { provider?: string; account?: string; calendar?: string; scope?: string },
    ): CalendarEvent[] {
        const items = [...live];
        const inWindow = new Set(this.store.listForWindow(fromIso, toIso, filter).map(i => i.id));
        for (const item of this.store.list()) {
            const target = this.targetOf(item);
            const index = target ? items.findIndex(e => e.ref.provider === target.provider && e.ref.id === target.id) : -1;
            const view = waitingItemToCalendarEvent(item);
            if (index < 0) {
                if (inWindow.has(item.id)) { items.push(view); }
                continue;
            }
            const current = items[index];
            if (item.kind === 'updateMeeting') {
                items[index] = { ...current, waitingId: item.id };
                if (inWindow.has(item.id)) { items.push(view); }
            } else {
                items[index] = {
                    ...current, ref: view.ref, attendees: item.kind === 'newMeeting' ? view.attendees : current.attendees,
                    hasParticipants: true, waiting: true, waitingId: item.id, waitingKind: item.kind,
                    lastModified: item.updatedAt,
                };
            }
        }
        return items;
    }

    /** Full read of a live event or of the merged view of a waiting item. */
    async read(ref: ItemRef): Promise<CalendarEventDetail> {
        const waitingId = waitingIdOf(ref);
        const provider = this.provider(ref.provider);
        if (waitingId === undefined) { return provider.calendar!.getEvent(ref); }
        const item = this.waiting(waitingId);
        let live: CalendarEventDetail | undefined;
        const target = this.targetOf(item);
        if (target) {
            try { live = await provider.calendar!.getEvent(target); } catch (err) {
                if (!(err instanceof PimError) || (err.code !== 'staleRef' && err.code !== 'notFound')) { throw err; }
            }
        }
        const view = waitingItemToCalendarEvent(item);
        // A waiting change shows the new values over the live item; the others show the live item
        const shown: CalendarEvent = item.kind === 'updateMeeting' || !live ? view : { ...view, ...live, attendees: [] };
        return {
            ...live,
            ...shown,
            ref: view.ref,
            waiting: true,
            waitingId: item.id,
            waitingKind: item.kind,
            hasParticipants: true,
            organizer: live?.organizer ?? null,
            // Only what exists counts: a requested link must not lock the notes before it is there
            onlineMeeting: live?.onlineMeeting === true,
            lastModified: item.updatedAt,
            body: item.patch?.body ?? live?.body ?? item.body ?? '',
            bodyTruncated: item.patch?.body === undefined && live?.bodyTruncated === true,
            attendees: item.participants.map(p => ({
                name: p.name || p.address, address: p.address, role: p.role, response: 'none' as const,
            })),
            attendeesTruncated: false,
        };
    }

    private async times(
        providerId: string,
        current: { start: string; end: string; startTimeZone?: string; endTimeZone?: string; startInStartTimeZone?: string; endInEndTimeZone?: string },
        patch: CalendarEventUpdatePatch,
    ): Promise<Pick<WaitingItemDraft, 'start' | 'end' | 'startTimeZone' | 'endTimeZone' | 'startInStartTimeZone' | 'endInEndTimeZone'>> {
        const convert = async (value: string | undefined, zone: string | undefined, fallback: string): Promise<string> => {
            if (value === undefined) { return fallback; }
            if (!NAIVE_RE.test(value)) { return value; }
            const bridge = this.bridgeOf(providerId);
            if (zone && bridge) { return bridge.toLocalIso(value, zone); }
            return localIso(new Date(value));
        };
        const startTimeZone = patch.startTimeZone ?? current.startTimeZone;
        const endTimeZone = patch.endTimeZone ?? current.endTimeZone;
        const startWall = patch.start !== undefined && NAIVE_RE.test(patch.start) && patch.startTimeZone
            ? patch.start : patch.start === undefined ? current.startInStartTimeZone : undefined;
        const endWall = patch.end !== undefined && NAIVE_RE.test(patch.end) && patch.endTimeZone
            ? patch.end : patch.end === undefined ? current.endInEndTimeZone : undefined;
        return {
            start: await convert(patch.start, patch.startTimeZone, current.start),
            end: await convert(patch.end, patch.endTimeZone, current.end),
            ...(startTimeZone ? { startTimeZone } : {}),
            ...(endTimeZone ? { endTimeZone } : {}),
            ...(startWall ? { startInStartTimeZone: startWall } : {}),
            ...(endWall ? { endInEndTimeZone: endWall } : {}),
        };
    }

    private draftFrom(detail: CalendarEventDetail): Omit<WaitingItemDraft, 'kind' | 'participants' | 'source'> {
        return {
            provider: detail.ref.provider,
            account: detail.ref.account,
            calendar: detail.calendar,
            ...this.identity(detail.ref),
            ...(detail.lastModified ? { expectedModified: detail.lastModified } : {}),
            scope: detail.scope ?? null,
            subject: detail.subject,
            start: detail.start,
            end: detail.end,
            allDay: detail.allDay,
            location: detail.location,
            busyStatus: detail.busyStatus,
            sensitivity: detail.sensitivity,
            ...(detail.reminderMinutes !== undefined ? { reminderMinutes: detail.reminderMinutes } : {}),
            ...(detail.categories ? { categories: detail.categories } : {}),
            ...(detail.startTimeZone ? { startTimeZone: detail.startTimeZone } : {}),
            ...(detail.endTimeZone ? { endTimeZone: detail.endTimeZone } : {}),
            ...(detail.startInStartTimeZone ? { startInStartTimeZone: detail.startInStartTimeZone } : {}),
            ...(detail.endInEndTimeZone ? { endInEndTimeZone: detail.endInEndTimeZone } : {}),
        };
    }

    /** Creates the appointment; with participants it stays a personal placeholder and the invitation waits. */
    async create(
        providerId: string,
        input: CalendarEventCreateInput,
        participants: CalendarParticipantInput[] | undefined,
        teamsMeeting: boolean | undefined,
        source: 'actor' | 'user',
    ): Promise<WriteOutcome> {
        const provider = this.provider(providerId);
        if (!provider.calendar!.createEvent) {
            throw new PimError('unsupported', `${provider.displayName} does not support calendar.create`);
        }
        const fields = teamsMeeting && !input.location?.trim()
            ? { ...input, location: ONLINE_LOCATION }
            : input;
        const created = await this.queue(provider.id, () => provider.calendar!.createEvent!(fields));
        if (!participants?.length) {
            this.notify(provider.id, created.ref.account, created.calendar);
            return { event: created };
        }
        const item = await this.store.add({
            ...this.draftFrom(created),
            kind: 'newMeeting',
            participants,
            teamsMeeting: teamsMeeting === true,
            source,
        });
        this.notify(provider.id, created.ref.account, created.calendar);
        return { event: await this.read({ ...created.ref, id: WAITING_REF_PREFIX + item.id }), waiting: item };
    }

    private async writeMetadata(
        provider: PimProvider,
        before: CalendarEventDetail,
        patch: CalendarEventUpdatePatch,
    ): Promise<CalendarEventDetail> {
        let current = before;
        if (patch.scope !== undefined && (patch.scope ?? undefined) !== before.scope) {
            current = await this.queue(provider.id, () => provider.calendar!.setEventScope!(current.ref, patch.scope ?? null, {
                expectedModified: current.lastModified,
            }));
        }
        if (patch.categories !== undefined) {
            current = await this.queue(provider.id, () => provider.calendar!.setEventCategories!(current.ref, patch.categories!, {
                expectedModified: current.lastModified,
            }));
        }
        return current;
    }

    private async writeAppointment(
        provider: PimProvider,
        before: CalendarEventDetail,
        patch: CalendarEventUpdatePatch,
        seriesScope: 'occurrence' | 'series' | undefined,
    ): Promise<CalendarEventDetail> {
        if (!hasContent(patch)) { return this.writeMetadata(provider, before, patch); }
        if (!provider.calendar!.updateEvent) {
            throw new PimError('unsupported', `${provider.displayName} does not support calendar.update`);
        }
        return this.queue(provider.id, () => provider.calendar!.updateEvent!(before.ref, {
            ...patch,
            ...(seriesScope ? { seriesScope } : {}),
            expectedModified: before.lastModified,
        }));
    }

    async update(ref: ItemRef, write: MeetingWrite, source: 'actor' | 'user'): Promise<WriteOutcome> {
        // Mail clients ask before sending a meeting without a location, which would block the send
        if (write.teamsMeeting && write.patch.location === undefined && !(await this.read(ref)).location.trim()) {
            write = { ...write, patch: { ...write.patch, location: ONLINE_LOCATION } };
        }
        const waitingId = waitingIdOf(ref);
        if (waitingId !== undefined) { return this.updateWaiting(this.waiting(waitingId), write, source); }
        const provider = this.provider(ref.provider);
        const before = await provider.calendar!.getEvent(ref);
        requireVersion(before, write.expectedModified);
        const existing = this.findWaitingFor(before.ref);
        if (existing) { return this.updateWaiting(existing, write, source); }
        const { patch, participants, teamsMeeting, seriesScope } = write;

        if (isReceived(before)) {
            if (hasContent(patch) || participants !== undefined) {
                throw new PimError('needsUserInteraction', 'only the organizer can change this meeting; Actor-Tag and categories stay editable');
            }
            const event = await this.writeMetadata(provider, before, patch);
            this.notify(provider.id, ref.account, event.calendar);
            return { event };
        }

        if (isSentMeeting(before)) {
            const metadata = await this.writeMetadata(provider, before, patch);
            // A link is added only when asked; an existing one survives the update without it
            if (!hasContent(patch) && participants === undefined && teamsMeeting !== true) {
                this.notify(provider.id, ref.account, metadata.calendar);
                return { event: metadata };
            }
            const content = contentOf(patch);
            const item = await this.store.add({
                ...this.draftFrom(metadata),
                ...(await this.times(provider.id, metadata, content)),
                kind: 'updateMeeting',
                subject: content.subject ?? metadata.subject,
                location: content.location ?? metadata.location,
                allDay: content.allDay ?? metadata.allDay,
                patch: content,
                previousStart: before.start,
                previousEnd: before.end,
                participants: participants ?? attendeesAsParticipants(before),
                teamsMeeting: teamsMeeting === true,
                ...(seriesScope ? { seriesScope } : {}),
                source,
            });
            this.notify(provider.id, ref.account, before.calendar);
            return { event: await this.read({ ...ref, id: WAITING_REF_PREFIX + item.id }), waiting: item };
        }

        const event = await this.writeAppointment(provider, before, patch, seriesScope);
        if (!participants?.length) {
            this.notify(provider.id, ref.account, event.calendar);
            return { event };
        }
        const item = await this.store.add({
            ...this.draftFrom(event),
            kind: 'newMeeting',
            participants,
            teamsMeeting: teamsMeeting === true,
            ...(seriesScope ? { seriesScope } : {}),
            source,
        });
        this.notify(provider.id, ref.account, event.calendar);
        return { event: await this.read({ ...ref, id: WAITING_REF_PREFIX + item.id }), waiting: item };
    }

    private async updateWaiting(item: CalendarWaitingItem, write: MeetingWrite, source: 'actor' | 'user'): Promise<WriteOutcome> {
        const provider = this.provider(item.provider);
        const target = this.targetOf(item);
        if (!target) { throw new PimError('staleRef', 'the appointment of this waiting item cannot be resolved'); }
        const { patch, participants, teamsMeeting } = write;
        const live = await provider.calendar!.getEvent(target);
        let next: Partial<CalendarWaitingItem>;
        if (item.kind === 'newMeeting') {
            const event = await this.writeAppointment(provider, live, patch, item.seriesScope);
            if (participants !== undefined && participants.length === 0) {
                await this.store.remove(item.id);
                this.notify(item.provider, item.account, event.calendar);
                return { event };
            }
            next = this.draftFrom(event);
        } else {
            const metadata = await this.writeMetadata(provider, live, patch);
            const content = contentOf(patch);
            if (item.kind === 'cancelMeeting' && (Object.keys(content).length > 0 || participants !== undefined || teamsMeeting !== undefined)) {
                throw new PimError('needsUserInteraction', 'a waiting cancellation cannot be changed; discard it first');
            }
            const merged = { ...item.patch, ...content };
            next = {
                ...(await this.times(item.provider, item, content)),
                ...(Object.keys(merged).length ? { patch: merged } : {}),
                subject: content.subject ?? item.subject,
                location: content.location ?? item.location,
                allDay: content.allDay ?? item.allDay,
                scope: metadata.scope ?? null,
                categories: metadata.categories,
                ...(metadata.lastModified ? { expectedModified: metadata.lastModified } : {}),
            };
        }
        const updated = await this.store.update(item.id, {
            ...next,
            ...(participants !== undefined ? { participants } : {}),
            ...(teamsMeeting !== undefined ? { teamsMeeting } : {}),
            source,
        });
        this.notify(item.provider, item.account, item.calendar);
        return { event: await this.read({ provider: item.provider, account: item.account, id: WAITING_REF_PREFIX + item.id }), waiting: updated };
    }

    /** Delete of an appointment; a sent meeting only stages its cancellation. */
    async remove(
        ref: ItemRef,
        expectedModified: string | undefined,
        seriesScope: 'occurrence' | 'series' | undefined,
        source: 'actor' | 'user',
    ): Promise<{ deleted: boolean } | { deleted: false; waiting: CalendarWaitingItem }> {
        const waitingId = waitingIdOf(ref);
        if (waitingId !== undefined) {
            const item = this.waiting(waitingId);
            const target = this.targetOf(item);
            // The User's "Cancel meeting" on a changed meeting cancels it; an Actor's delete withdraws its change
            if (source === 'user' && item.kind === 'updateMeeting' && target) {
                // The version the change was based on, so an outside change is not canceled unseen
                return this.remove(target, item.expectedModified, seriesScope ?? item.seriesScope, source);
            }
            await this.withdraw(waitingId);
            return { deleted: true };
        }
        const provider = this.provider(ref.provider);
        const before = await provider.calendar!.getEvent(ref);
        requireVersion(before, expectedModified);
        const existing = this.findWaitingFor(before.ref);
        if (existing?.kind === 'newMeeting') {
            await this.withdraw(existing.id);
            return { deleted: true };
        }
        if (isSentMeeting(before) && !isReceived(before)) {
            if (existing) { await this.store.remove(existing.id); }
            const waiting = await this.store.add({
                ...this.draftFrom(before),
                kind: 'cancelMeeting',
                participants: attendeesAsParticipants(before),
                ...(seriesScope ? { seriesScope } : {}),
                source,
            });
            this.notify(provider.id, ref.account, before.calendar);
            return { deleted: false, waiting };
        }
        if (!provider.calendar!.deleteEvent) {
            throw new PimError('unsupported', `${provider.displayName} does not support calendar.delete`);
        }
        await this.queue(provider.id, () => provider.calendar!.deleteEvent!(ref, {
            expectedModified: before.lastModified,
            ...(seriesScope ? { seriesScope } : {}),
        }));
        this.notify(provider.id, ref.account, before.calendar);
        return { deleted: true };
    }

    /** `Discard`: drops the waiting change; a new meeting keeps its personal placeholder. */
    async discard(waitingId: string): Promise<void> {
        const item = this.waiting(waitingId);
        await this.store.remove(item.id);
        this.notify(item.provider, item.account, item.calendar);
    }

    /** Delete of a waiting item: the unsent placeholder of a new meeting goes with it. */
    async withdraw(waitingId: string): Promise<void> {
        const item = this.waiting(waitingId);
        const target = this.targetOf(item);
        if (item.kind === 'newMeeting' && target) {
            const provider = this.provider(item.provider);
            const live = await provider.calendar!.getEvent(target);
            await this.queue(provider.id, () => provider.calendar!.deleteEvent!(target, { expectedModified: live.lastModified }));
        }
        await this.store.remove(item.id);
        this.notify(item.provider, item.account, item.calendar);
    }

    /** Sends the waiting item. Only the view (User click) and host-owned auto-send call this. */
    async send(waitingId: string): Promise<SendOutcome> {
        const item = this.waiting(waitingId);
        if (item.kind !== 'cancelMeeting' && !participantsSendable(item.participants)) {
            return { sent: false, reason: 'A participant is unknown; fix the list before sending.' };
        }
        // A waiting item ages; the mail client would stop the send with a question
        const end = item.end.length === 10 ? `${item.end}T00:00` : item.end;
        if (item.kind !== 'cancelMeeting' && Date.parse(end) <= Date.now()) {
            return { sent: false, reason: 'The meeting is in the past; move it before sending.' };
        }
        const bridge = this.bridgeOf(item.provider);
        if (!bridge) { throw new PimError('unsupported', 'This calendar cannot send from Jarvis.'); }
        const target = this.targetOf(item);
        const result = await this.queue(item.provider, async () => {
            if (item.kind === 'cancelMeeting') {
                if (!target) { throw new PimError('staleRef', 'the meeting can no longer be resolved'); }
                const canceled = await bridge.cancelMeeting(target, item.expectedModified, item.seriesScope);
                return { sent: canceled.canceled };
            }
            return bridge.sendMeeting(item, target);
        });
        if (result.sent) {
            await this.store.remove(item.id);
        }
        this.notify(item.provider, item.account, item.calendar);
        return result;
    }

    /** Sends at once when the User switched auto-send on for this provider. */
    async autoSend(waitingId: string): Promise<SendOutcome | undefined> {
        const item = this.store.get(waitingId);
        if (!item || !this.store.isAutoSendEnabled(item.provider)) { return undefined; }
        if (item.kind !== 'cancelMeeting' && !participantsSendable(item.participants)) { return undefined; }
        return this.send(waitingId);
    }
}

function localIso(date: Date): string {
    const pad = (v: number): string => String(v).padStart(2, '0');
    const offset = -date.getTimezoneOffset();
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
        + `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
        + `${offset < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`;
}
