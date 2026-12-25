// Implementation: SPEC_PIM_CALENDARVIEW (Panel State Model)
// Requirements: REQ_PIM_CALENDARVIEW
// Pure per-event form and state rules of the side panel (no DOM, no vscode).

import { categoriesOf, type LayoutEvent } from './calendarLayout';

export interface Participant {
    name?: string;
    address: string;
    role: 'required' | 'optional' | 'resource';
    resolved?: boolean;
}

export interface PaneDetail extends Omit<LayoutEvent, 'attendees'> {
    body: string;
    bodyTruncated: boolean;
    attendees: { name: string; address: string; role: Participant['role'] }[];
    attendeesTruncated?: boolean;
}

/** `day`/`endDay` are inclusive in the UI; `startZone` '' means the User's local zone. */
export interface PaneForm {
    subject: string;
    day: string;
    endDay: string;
    fromTime: string;
    toTime: string;
    allDay: boolean;
    startZone: string;
    endZone: string;
    location: string;
    body: string;
    scope: string;
    categories: string[];
    busyStatus: LayoutEvent['busyStatus'];
    sensitivity: LayoutEvent['sensitivity'];
    reminderMinutes: number | null;
    participants: Participant[];
    teams: boolean;
}

export type PaneState =
    | 'newDraft' | 'newDraftMeeting' | 'own' | 'unsentMeeting' | 'sentMeeting'
    | 'waitingUpdate' | 'waitingCancel' | 'received';

export interface PaneCapabilities {
    content: boolean;
    body: boolean;
    calendar: boolean;
    send: boolean;
    respond: boolean;
    remove: 'delete' | 'cancelMeeting' | undefined;
}

const pad = (n: number): string => String(n).padStart(2, '0');

export function addDays(day: string, delta: number): string {
    const [y, m, d] = day.split('-').map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + delta));
    return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
}

function minutesOfWall(day: string, hm: string): number {
    const [y, m, d] = day.split('-').map(Number);
    const [hh, mm] = hm.split(':').map(Number);
    return Date.UTC(y, m - 1, d, hh, mm) / 60_000;
}

function wallOfMinutes(minutes: number): { day: string; hm: string } {
    const dt = new Date(minutes * 60_000);
    return {
        day: `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`,
        hm: `${pad(dt.getUTCHours())}:${pad(dt.getUTCMinutes())}`,
    };
}

/** A zone is foreign when its wall clock differs from the local one at that instant (DST-aware). */
export function isForeignWall(local: string, wall: string | undefined): boolean {
    return wall !== undefined && wall.length >= 16 && wall.slice(0, 16) !== local.slice(0, 16);
}

export function newForm(day: string, fromTime: string, toTime: string): PaneForm {
    return {
        subject: '', day, endDay: day, fromTime, toTime, allDay: false, startZone: '', endZone: '',
        location: '', body: '', scope: '', categories: [], busyStatus: 'busy', sensitivity: 'normal',
        reminderMinutes: 15, participants: [], teams: false,
    };
}

export function withoutOrganizer(
    list: PaneDetail['attendees'],
    organizer: LayoutEvent['organizer'],
): Participant[] {
    const name = (organizer?.name ?? '').trim().toLowerCase();
    const address = (organizer?.address ?? '').trim().toLowerCase();
    return list
        .filter(a => {
            const an = (a.name ?? '').trim().toLowerCase();
            const aa = (a.address ?? '').trim().toLowerCase();
            return !((address && aa === address) || (name && an === name));
        })
        .map(a => ({ name: a.name, address: a.address, role: a.role }));
}

export function formFromEvent(
    ev: LayoutEvent,
    detail?: PaneDetail,
    waiting?: { participants: Participant[]; teamsMeeting?: boolean },
): PaneForm {
    const source: LayoutEvent | PaneDetail = detail ?? ev;
    const day = source.start.slice(0, 10);
    let endDay = source.end.slice(0, 10);
    if (source.allDay) { endDay = addDays(endDay, -1); }
    if (endDay < day) { endDay = day; }
    const startWall = isForeignWall(source.start, source.startInStartTimeZone) ? source.startInStartTimeZone! : source.start;
    const endWall = isForeignWall(source.end, source.endInEndTimeZone) ? source.endInEndTimeZone! : source.end;
    const participants = waiting
        ? waiting.participants.map(p => ({ ...p }))
        : withoutOrganizer(detail?.attendees ?? [], source.organizer);
    return {
        subject: source.subject,
        day: source.allDay ? day : startWall.slice(0, 10),
        endDay: source.allDay ? endDay : endWall.slice(0, 10),
        fromTime: source.allDay ? '09:00' : startWall.slice(11, 16),
        toTime: source.allDay ? '10:00' : endWall.slice(11, 16),
        allDay: source.allDay,
        startZone: source.allDay ? '' : source.startTimeZone ?? '',
        endZone: source.allDay ? '' : source.endTimeZone ?? '',
        location: source.location,
        body: detail?.body ?? '',
        scope: source.scope ?? '',
        categories: categoriesOf(source),
        busyStatus: source.busyStatus,
        sensitivity: source.sensitivity,
        reminderMinutes: source.reminderMinutes ?? null,
        participants,
        teams: waiting ? waiting.teamsMeeting === true : source.onlineMeeting === true && participants.length > 0,
    };
}

export function paneStateOf(
    isDraft: boolean,
    ev: LayoutEvent | undefined,
    form: PaneForm,
): PaneState {
    if (isDraft || !ev) { return form.participants.length > 0 ? 'newDraftMeeting' : 'newDraft'; }
    if (ev.waitingKind === 'newMeeting') { return 'unsentMeeting'; }
    if (ev.waitingKind === 'updateMeeting') { return 'waitingUpdate'; }
    if (ev.waitingKind === 'cancelMeeting') { return 'waitingCancel'; }
    if (ev.meetingStatus === 'received' || ev.meetingStatus === 'receivedAndCanceled') { return 'received'; }
    if (ev.hasParticipants === true || ev.meetingStatus === 'meeting' || ev.meetingStatus === 'canceled') { return 'sentMeeting'; }
    return 'own';
}

export function capabilitiesOf(
    state: PaneState,
    body: { loaded: boolean; truncated: boolean; onlineMeeting: boolean },
): PaneCapabilities {
    const content = state !== 'waitingCancel' && state !== 'received';
    const isDraft = state === 'newDraft' || state === 'newDraftMeeting';
    return {
        content,
        body: content && (isDraft || (body.loaded && !body.truncated && !body.onlineMeeting)),
        calendar: isDraft,
        send: state === 'unsentMeeting' || state === 'waitingUpdate' || state === 'waitingCancel',
        respond: state === 'received',
        remove: state === 'own' || state === 'unsentMeeting' ? 'delete'
            : state === 'sentMeeting' || state === 'waitingUpdate' ? 'cancelMeeting' : undefined,
    };
}

/** Applies a User edit with the Outlook-like rules: duration kept, end zone follows start zone, end after start. */
export function applyEdit(form: PaneForm, patch: Partial<PaneForm>): PaneForm {
    const next: PaneForm = { ...form, ...patch };
    if (patch.day !== undefined && patch.endDay === undefined) {
        const span = (minutesOfWall(form.endDay, '12:00') - minutesOfWall(form.day, '12:00')) / 1440;
        next.endDay = addDays(patch.day, span);
    }
    if (patch.startZone !== undefined && patch.endZone === undefined && form.startZone === form.endZone) {
        next.endZone = patch.startZone;
    }
    if (!next.allDay && patch.fromTime !== undefined && patch.toTime === undefined) {
        const duration = minutesOfWall(form.endDay, form.toTime) - minutesOfWall(form.day, form.fromTime);
        const end = wallOfMinutes(minutesOfWall(next.day, patch.fromTime) + Math.max(duration, 0));
        next.endDay = end.day;
        next.toTime = end.hm;
    }
    if (next.endDay < next.day) { next.endDay = next.day; }
    if (!next.allDay && next.endDay === next.day && next.startZone === next.endZone && next.toTime <= next.fromTime) {
        const end = wallOfMinutes(minutesOfWall(next.day, next.fromTime) + 30);
        next.endDay = end.day;
        next.toTime = end.hm;
    }
    return next;
}

/** An invitation or online meeting cannot be set up once the end has passed; a bare date is local midnight. */
export function isPast(end: string, now = Date.now()): boolean {
    return Date.parse(end.length === 10 ? `${end}T00:00` : end) <= now;
}

export function rangeOf(form: PaneForm): { start: string; end: string } {
    return form.allDay
        ? { start: form.day, end: addDays(form.endDay, 1) }
        : { start: `${form.day}T${form.fromTime}`, end: `${form.endDay}T${form.toTime}` };
}

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

export function participantKeys(list: readonly Participant[]): string[] {
    return list.map(p => `${p.role}:${(p.address || p.name || '').toLowerCase()}`).sort();
}

export interface PaneChanges {
    patch: Record<string, unknown>;
    participants?: Participant[];
    teamsMeeting?: boolean;
}

/** Only what the User changed: the `body` of an untouched or truncated note is never sent back. */
export function changesBetween(base: PaneForm, form: PaneForm): PaneChanges {
    const patch: Record<string, unknown> = {};
    if (base.subject !== form.subject) { patch.subject = form.subject.trim(); }
    const timeKeys = ['day', 'endDay', 'fromTime', 'toTime', 'allDay', 'startZone', 'endZone'] as const;
    if (timeKeys.some(k => base[k] !== form[k])) {
        Object.assign(patch, rangeOf(form));
        patch.allDay = form.allDay;
        if (!form.allDay && form.startZone) { patch.startTimeZone = form.startZone; }
        if (!form.allDay && form.endZone) { patch.endTimeZone = form.endZone; }
    }
    if (base.location !== form.location) { patch.location = form.location; }
    if (base.body !== form.body) { patch.body = form.body; }
    if (base.busyStatus !== form.busyStatus) { patch.busyStatus = form.busyStatus; }
    if (base.sensitivity !== form.sensitivity) { patch.sensitivity = form.sensitivity; }
    if (base.reminderMinutes !== form.reminderMinutes) { patch.reminderMinutes = form.reminderMinutes; }
    if (!same(base.categories, form.categories)) { patch.categories = form.categories; }
    if (base.scope !== form.scope) { patch.scope = form.scope || null; }
    return {
        patch,
        ...(!same(participantKeys(base.participants), participantKeys(form.participants)) ? { participants: form.participants } : {}),
        ...(base.teams !== form.teams ? { teamsMeeting: form.teams } : {}),
    };
}

export function hasChanges(changes: PaneChanges): boolean {
    return Object.keys(changes.patch).length > 0 || changes.participants !== undefined || changes.teamsMeeting !== undefined;
}

export const SMTP_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function participantsSendable(list: readonly Participant[]): boolean {
    return list.every(p => p.resolved !== false && SMTP_RE.test(p.address));
}
