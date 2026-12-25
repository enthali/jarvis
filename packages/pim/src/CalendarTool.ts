// Implementation: SPEC_PIM_CALENDARTOOL
// Requirements: REQ_PIM_CALENDARTOOL

import { PimError, type ItemRef, type PimProvider } from './api';
import type { CalendarSendBridge } from './CalendarBridge';
import {
    CALENDAR_MAX_DAYS,
    type CalendarEvent, type CalendarEventDetail, type CalendarEventUpdatePatch, type CalendarParticipantInput,
} from './CalendarFacet';
import { CalendarMeetings, WAITING_REF_PREFIX, waitingIdOf } from './CalendarMeetings';
import { findDuplicateEvent, isCalendarVisible, parseVisibleCalendarKey } from './CalendarService';
import { CalendarWaitingStore } from './CalendarWaitingStore';
import type { PimProviderRegistry } from './PimProviderRegistry';

export const NO_CALENDAR_PROVIDERS =
    'No calendar providers registered. Install and enable a Jarvis PIM provider extension.';

export interface CalendarToolDeps {
    getVisibleCalendars?: () => readonly string[] | undefined;
    setVisibleCalendars?: (keys: string[]) => Promise<void>;
    openCalendar?: (ref?: ItemRef) => Promise<void>;
    waitingStore?: CalendarWaitingStore;
    getSendBridge?: (providerId: string) => CalendarSendBridge | undefined;
}

/** For callers without a persisted store (tests). */
function memoryStore(): CalendarWaitingStore {
    const data = new Map<string, unknown>();
    return new CalendarWaitingStore({
        get: <T>(key: string) => data.get(key) as T | undefined,
        update: async (key: string, value: unknown) => { data.set(key, value); },
    });
}

/** K185: a timed value needs its offset or a time zone, so an Actor cannot shift it by accident. */
function requireZoned(key: string, value: string, zone: string | undefined): void {
    if (/^\d{4}-\d{2}-\d{2}T/.test(value) && !zone && !/(Z|[+-]\d{2}:\d{2})$/.test(value)) {
        throw new Error(`${key} needs an ISO-8601 offset (for example +01:00) or ${key}TimeZone`);
    }
}

/** Parameters each action accepts besides `action`; everything else is rejected. */
const ACTION_PARAMETERS: Record<string, readonly string[]> = {
    list: ['provider', 'account', 'calendar', 'scope', 'query', 'from', 'to', 'limit'],
    calendars: ['provider', 'account'],
    get: ['ref'],
    reveal: ['ref'],
    open: ['ref'],
    setVisible: ['calendars'],
    create: [
        'provider', 'account', 'calendar', 'subject', 'start', 'end', 'allDay',
        'location', 'body', 'busyStatus', 'sensitivity', 'reminderMinutes',
        'categories', 'scope', 'allowDuplicate',
        'participants', 'teamsMeeting', 'startTimeZone', 'endTimeZone',
    ],
    update: [
        'ref', 'subject', 'start', 'end', 'allDay', 'location', 'body',
        'busyStatus', 'sensitivity', 'reminderMinutes', 'categories', 'scope',
        'expectedModified',
        'participants', 'teamsMeeting', 'startTimeZone', 'endTimeZone', 'seriesScope',
    ],
    delete: ['ref', 'expectedModified', 'seriesScope'],
    setScope: ['ref', 'scope', 'expectedModified'],
    setCategories: ['ref', 'categories', 'expectedModified'],
};
const ALL_PARAMETERS = new Set(['action', ...Object.values(ACTION_PARAMETERS).flat()]);
const REJECTED_PARAMETERS = new Set(['send', 'invite', 'respond', 'undoId']);
const PARTICIPANT_ROLES = new Set(['required', 'optional', 'resource']);
const SERIES_SCOPES = new Set(['occurrence', 'series']);
const BUSY_STATUSES = new Set(['free', 'tentative', 'busy', 'outOfOffice', 'workingElsewhere']);
const SENSITIVITIES = new Set(['normal', 'personal', 'private', 'confidential']);
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 200;
const MAX_TEXT = 200;
const DEFAULT_DAYS = 7;
const DAY_MS = 24 * 60 * 60 * 1000;
const ISO_INSTANT = /^(\d{4})-(\d{2})-(\d{2})(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/;

export interface CalendarToolError { provider: string; account?: string; code: string; message: string }

function failure(provider: string, account: string | undefined, err: unknown): CalendarToolError {
    const pim = err instanceof PimError ? err : new PimError('unavailable', 'request failed');
    return { provider, ...(account !== undefined && { account }), code: pim.code, message: pim.message };
}

function requireString(input: Record<string, unknown>, key: string): string | undefined {
    const value = input[key];
    if (value === undefined) { return undefined; }
    if (typeof value !== 'string' || value === '') { throw new Error(`${key} must be a non-empty string`); }
    return value;
}

function requireText(input: Record<string, unknown>, key: string): string | undefined {
    const value = requireString(input, key);
    if (value !== undefined && value.length > MAX_TEXT) { throw new Error(`${key} must be at most ${MAX_TEXT} characters`); }
    return value;
}

function parseLimit(input: Record<string, unknown>): number {
    const raw = input.limit;
    if (raw !== undefined && (!Number.isInteger(raw) || (raw as number) < 1 || (raw as number) > MAX_LIMIT)) {
        throw new Error(`limit must be an integer from 1 to ${MAX_LIMIT}`);
    }
    return (raw as number | undefined) ?? DEFAULT_LIMIT;
}

function parseRef(value: unknown, action: string): ItemRef {
    const ref = value as Record<string, unknown> | undefined;
    if (!ref || typeof ref !== 'object' || ['provider', 'account', 'id'].some(key => typeof ref[key] !== 'string' || ref[key] === '')) {
        throw new Error(`ref ({ provider, account, id }) required for ${action}`);
    }
    return { provider: ref.provider as string, account: ref.account as string, id: ref.id as string };
}

function startOfToday(now: Date): Date {
    return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

/** A date without time is local midnight, and with `endOfDay` the start of the next day. */
function parseInstant(input: Record<string, unknown>, key: string, endOfDay: boolean): Date | undefined {
    const value = requireString(input, key);
    if (value === undefined) { return undefined; }
    const match = ISO_INSTANT.exec(value);
    const year = Number(match?.[1]);
    const month = Number(match?.[2]);
    const day = Number(match?.[3]);
    const probe = new Date(Date.UTC(year, month - 1, day));
    const validDate = match !== null && probe.getUTCFullYear() === year && probe.getUTCMonth() === month - 1 && probe.getUTCDate() === day;
    if (!match || !validDate) { throw new Error(`${key} must be an ISO-8601 date or date-time`); }
    if (match[4] === undefined) { return new Date(year, month - 1, day + (endOfDay ? 1 : 0)); }
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) { throw new Error(`${key} must be an ISO-8601 date or date-time`); }
    return parsed;
}

const pad = (value: number, width = 2): string => String(value).padStart(width, '0');

/** ISO-8601 date-time with the offset of the local time zone at that instant. */
export function toLocalIso(date: Date): string {
    const offset = -date.getTimezoneOffset();
    const sign = offset < 0 ? '-' : '+';
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
        + `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
        + `${sign}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`;
}

function parseWindow(input: Record<string, unknown>, now: Date): { from: Date; to: Date } {
    const from = parseInstant(input, 'from', false) ?? startOfToday(now);
    let to = parseInstant(input, 'to', true);
    if (!to) {
        to = new Date(from);
        to.setDate(to.getDate() + DEFAULT_DAYS);
    }
    if (from.getTime() >= to.getTime()) { throw new Error('from must be before to'); }
    // Wall-clock length, so a daylight-saving change inside the window does not shift the limit.
    const wallMs = to.getTime() - from.getTime() + (from.getTimezoneOffset() - to.getTimezoneOffset()) * 60_000;
    if (wallMs > CALENDAR_MAX_DAYS * DAY_MS) { throw new Error(`to: the window must be at most ${CALENDAR_MAX_DAYS} days`); }
    return { from, to };
}

/** Instant of a start or end; an all-day date counts as local midnight. */
function instant(value: string): number {
    const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    return day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])).getTime() : Date.parse(value);
}

export function compareEvents(a: CalendarEvent, b: CalendarEvent): number {
    return instant(a.start) - instant(b.start) || instant(a.end) - instant(b.end) || a.subject.localeCompare(b.subject);
}

function contains(text: string, needle: string): boolean {
    return text.toLowerCase().includes(needle.toLowerCase());
}

interface Target { provider: PimProvider; account: string }

function parseOptionalScope(input: Record<string, unknown>): string | null | undefined {
    const value = input.scope;
    if (value === undefined) { return undefined; }
    if (value === null) { return null; }
    if (typeof value !== 'string' || value.trim() === '') {
        throw new Error('scope must be a non-empty string or null');
    }
    return value;
}

function parseOptionalCategories(input: Record<string, unknown>): string[] | undefined {
    const value = input.categories;
    if (value === undefined) { return undefined; }
    if (!Array.isArray(value) || value.some(item => typeof item !== 'string' || item.trim() === '')) {
        throw new Error('categories must be an array of non-empty strings');
    }
    return [...new Set(value.map(item => (item as string).trim()))];
}

function parseOptionalReminder(input: Record<string, unknown>): number | null | undefined {
    const value = input.reminderMinutes;
    if (value === undefined) { return undefined; }
    if (value === null) { return null; }
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
        throw new Error('reminderMinutes must be a non-negative integer or null');
    }
    return value;
}

function parseOptionalEnum<T extends string>(input: Record<string, unknown>, key: string, allowed: ReadonlySet<string>): T | undefined {
    const value = input[key];
    if (value === undefined) { return undefined; }
    if (typeof value !== 'string' || !allowed.has(value)) {
        throw new Error(`${key} must be one of: ${[...allowed].join(', ')}`);
    }
    return value as T;
}

function parseOptionalBoolean(input: Record<string, unknown>, key: string): boolean | undefined {
    const value = input[key];
    if (value === undefined) { return undefined; }
    if (typeof value !== 'boolean') { throw new Error(`${key} must be a boolean`); }
    return value;
}

function parseOptionalParticipants(input: Record<string, unknown>): CalendarParticipantInput[] | undefined {
    const value = input.participants;
    if (value === undefined) { return undefined; }
    if (!Array.isArray(value)) { throw new Error('participants must be an array'); }
    return value.map(item => {
        const entry = item as Record<string, unknown> | undefined;
        if (!entry || typeof entry !== 'object' || typeof entry.address !== 'string' || !entry.address.trim()) {
            throw new Error('each participant must have a non-empty address');
        }
        const role = entry.role === undefined ? 'required' : String(entry.role);
        if (!PARTICIPANT_ROLES.has(role)) {
            throw new Error('participant role must be required, optional, or resource');
        }
        return {
            ...(typeof entry.name === 'string' && entry.name.trim() ? { name: entry.name.trim() } : {}),
            address: entry.address.trim(),
            role: role as CalendarParticipantInput['role'],
        };
    });
}

/** Handler of `jarvis_pim_calendar`; returns a plain string for the informational message, else a JSON-able object. */
export async function runCalendarTool(
    registry: PimProviderRegistry,
    rawInput: unknown,
    now: Date = new Date(),
    deps: CalendarToolDeps = {},
): Promise<string | object> {
    const input = (rawInput ?? {}) as Record<string, unknown>;
    const rejectedKey = Object.keys(input).find(key => REJECTED_PARAMETERS.has(key));
    if (rejectedKey) { throw new Error(`Parameter ${rejectedKey} is not allowed (sending, responding, and Undo are never tool actions).`); }
    const unknownKey = Object.keys(input).find(key => !ALL_PARAMETERS.has(key));
    if (unknownKey) { throw new Error(`Unknown parameter: ${unknownKey}`); }
    const action = input.action;
    if (typeof action !== 'string' || !Object.hasOwn(ACTION_PARAMETERS, action)) {
        throw new Error(`Unknown action: ${String(action)}`);
    }
    const foreignKey = Object.keys(input).find(key => key !== 'action' && !ACTION_PARAMETERS[action].includes(key));
    if (foreignKey) { throw new Error(`Parameter ${foreignKey} does not belong to action ${action}`); }

    if (action === 'open') {
        if (!deps.openCalendar) {
            return { error: { code: 'unavailable', message: 'Calendar viewer is not available.' } };
        }
        await deps.openCalendar(input.ref === undefined ? undefined : parseRef(input.ref, action));
        return { opened: true };
    }

    const bridgeOf = (providerId: string): CalendarSendBridge | undefined => deps.getSendBridge?.(providerId);
    const meetings = new CalendarMeetings(registry, deps.waitingStore ?? memoryStore(), bridgeOf);
    const localOf = async (providerId: string, wall: string, zone: string): Promise<string> =>
        (ISO_INSTANT.test(wall) && /(Z|[+-]\d{2}:\d{2})$/.test(wall)) ? wall : (await bridgeOf(providerId)?.toLocalIso(wall, zone)) ?? wall;
    const staged = async (event: CalendarEventDetail, waitingId: string): Promise<object> => {
        const waitingItem = deps.waitingStore?.get(waitingId);
        // Only the User's own auto-send switch lets this send; no tool parameter can
        const sent = await meetings.autoSend(waitingId).catch((err: unknown) => ({ sent: false, reason: err instanceof Error ? err.message : 'send failed' }));
        if (sent?.sent) { return { sent: true, autoSend: true }; }
        return { waiting: true, waitingItem, event, ...(sent?.reason ? { autoSendFailed: sent.reason } : {}) };
    };

    if (action === 'setVisible') {
        const raw = input.calendars;
        if (!Array.isArray(raw)) {
            throw new Error('calendars must be an array of <provider>:<account>:<calendar> strings');
        }
        const keys: string[] = [];
        const seen = new Set<string>();
        for (const item of raw) {
            if (!parseVisibleCalendarKey(item)) {
                throw new Error(`Invalid calendar key: ${String(item)} (expected <provider>:<account>:<calendar>)`);
            }
            if (!seen.has(item as string)) {
                seen.add(item as string);
                keys.push(item as string);
            }
        }
        if (!deps.setVisibleCalendars) {
            return { error: { code: 'unavailable', message: 'Updating visible calendars is not available.' } };
        }
        await deps.setVisibleCalendars(keys);
        return { visible: keys };
    }

    if (action === 'create') {
        const subject = requireString(input, 'subject');
        if (!subject) { throw new Error('subject required for create'); }
        const start = requireString(input, 'start');
        if (!start) { throw new Error('start required for create'); }
        const end = requireString(input, 'end');
        if (!end) { throw new Error('end required for create'); }
        const allDay = parseOptionalBoolean(input, 'allDay');
        const location = typeof input.location === 'string' ? input.location : (input.location === undefined ? undefined : (() => { throw new Error('location must be a string'); })());
        const body = typeof input.body === 'string' ? input.body : (input.body === undefined ? undefined : (() => { throw new Error('body must be a string'); })());
        const busyStatus = parseOptionalEnum<CalendarEvent['busyStatus']>(input, 'busyStatus', BUSY_STATUSES);
        const sensitivity = parseOptionalEnum<CalendarEvent['sensitivity']>(input, 'sensitivity', SENSITIVITIES);
        const reminderMinutes = parseOptionalReminder(input);
        const categories = parseOptionalCategories(input);
        const scope = parseOptionalScope(input);
        const allowDuplicate = parseOptionalBoolean(input, 'allowDuplicate') ?? false;
        const participants = parseOptionalParticipants(input);
        const teamsMeeting = parseOptionalBoolean(input, 'teamsMeeting');
        const startTimeZone = requireString(input, 'startTimeZone');
        const endTimeZone = requireString(input, 'endTimeZone');
        const providerId = requireString(input, 'provider');
        const accountId = requireString(input, 'account');
        const calendar = requireString(input, 'calendar');

        const calendarProviders = registry.calendarProviders();
        if (calendarProviders.length === 0) { return NO_CALENDAR_PROVIDERS; }
        const provider = providerId ? registry.get(providerId) : calendarProviders[0];
        if (!provider || !provider.calendar) {
            return { error: { code: 'notFound', message: `No calendar provider: ${providerId ?? ''}` } };
        }
        if (!allDay) {
            requireZoned('start', start, startTimeZone);
            requireZoned('end', end, endTimeZone);
        }
        try {
            const targetAccount = accountId ?? (await provider.accounts())[0]?.id;
            if (!targetAccount) {
                return { error: { code: 'notFound', message: 'No account available on calendar provider' } };
            }
            const targetCalendar = calendar ?? '@Default';

            if (!provider.calendar.createEvent) {
                throw new PimError('unsupported', `${provider.displayName} does not support calendar.create`);
            }

            // Duplicate check unless explicitly overridden, also for meetings
            if (!allowDuplicate) {
                const startDate = new Date(startTimeZone && !allDay ? await localOf(provider.id, start, startTimeZone) : allDay ? `${start.slice(0, 10)}T00:00` : start);
                const endDate = new Date(endTimeZone && !allDay ? await localOf(provider.id, end, endTimeZone) : allDay ? `${end.slice(0, 10)}T00:00` : end);
                const list = await registry.calendar.list(provider, {
                    account: targetAccount,
                    calendar: targetCalendar,
                    from: toLocalIso(startDate),
                    to: toLocalIso(endDate.getTime() > startDate.getTime() ? endDate : new Date(startDate.getTime() + DAY_MS)),
                });
                const duplicate = findDuplicateEvent(meetings.overlay(list.items, toLocalIso(startDate), toLocalIso(endDate)), subject, toLocalIso(startDate), toLocalIso(endDate));
                if (duplicate) {
                    return { duplicate: true, existing: duplicate };
                }
            }

            const outcome = await meetings.create(provider.id, {
                account: targetAccount,
                calendar: targetCalendar,
                subject,
                start,
                end,
                ...(allDay !== undefined ? { allDay } : {}),
                ...(location !== undefined ? { location } : {}),
                ...(body !== undefined ? { body } : {}),
                ...(busyStatus !== undefined ? { busyStatus } : {}),
                ...(sensitivity !== undefined ? { sensitivity } : {}),
                ...(reminderMinutes !== undefined ? { reminderMinutes } : {}),
                ...(categories !== undefined ? { categories } : {}),
                ...(scope !== undefined ? { scope } : {}),
                ...(startTimeZone ? { startTimeZone } : {}),
                ...(endTimeZone ? { endTimeZone } : {}),
            }, participants, teamsMeeting, 'actor');
            return outcome.waiting ? await staged(outcome.event, outcome.waiting.id) : { event: outcome.event };
        } catch (err) {
            const { code, message } = failure(provider.id, undefined, err);
            return { error: { code, message } };
        }
    }

    if (action === 'update' || action === 'delete' || action === 'setScope' || action === 'setCategories') {
        const ref = parseRef(input.ref, action);
        const expectedModified = requireString(input, 'expectedModified');
        if (!expectedModified && waitingIdOf(ref) === undefined) {
            throw new Error(`expectedModified is required for ${action} (call get first and pass its lastModified value)`);
        }
        const seriesScope = parseOptionalEnum<'occurrence' | 'series'>(input, 'seriesScope', SERIES_SCOPES);
        if (registry.calendarProviders().length === 0) { return NO_CALENDAR_PROVIDERS; }
        if (!registry.get(ref.provider)) { return { error: { code: 'notFound', message: `Unknown provider: ${ref.provider}` } }; }
        const patch: CalendarEventUpdatePatch = {};
        let participants: CalendarParticipantInput[] | undefined;
        let teamsMeeting: boolean | undefined;
        if (action === 'setScope') {
            if (!Object.hasOwn(input, 'scope')) { throw new Error('scope required for setScope'); }
            patch.scope = parseOptionalScope(input) ?? null;
        } else if (action === 'setCategories') {
            if (!Object.hasOwn(input, 'categories')) { throw new Error('categories required for setCategories'); }
            patch.categories = parseOptionalCategories(input) ?? [];
        } else if (action === 'update') {
            participants = parseOptionalParticipants(input);
            teamsMeeting = parseOptionalBoolean(input, 'teamsMeeting');
            const startTimeZone = requireString(input, 'startTimeZone');
            const endTimeZone = requireString(input, 'endTimeZone');
            const text = (key: 'location' | 'body'): string | undefined => {
                const value = input[key];
                if (value === undefined || typeof value === 'string') { return value; }
                throw new Error(`${key} must be a string`);
            };
            Object.assign(patch, {
                ...(input.subject !== undefined ? { subject: requireString(input, 'subject') } : {}),
                ...(input.start !== undefined ? { start: requireString(input, 'start') } : {}),
                ...(input.end !== undefined ? { end: requireString(input, 'end') } : {}),
                ...(input.allDay !== undefined ? { allDay: parseOptionalBoolean(input, 'allDay') } : {}),
                ...(input.location !== undefined ? { location: text('location') } : {}),
                ...(input.body !== undefined ? { body: text('body') } : {}),
                ...(input.busyStatus !== undefined ? { busyStatus: parseOptionalEnum<CalendarEvent['busyStatus']>(input, 'busyStatus', BUSY_STATUSES) } : {}),
                ...(input.sensitivity !== undefined ? { sensitivity: parseOptionalEnum<CalendarEvent['sensitivity']>(input, 'sensitivity', SENSITIVITIES) } : {}),
                ...(input.reminderMinutes !== undefined ? { reminderMinutes: parseOptionalReminder(input) } : {}),
                ...(input.categories !== undefined ? { categories: parseOptionalCategories(input) } : {}),
                ...(input.scope !== undefined ? { scope: parseOptionalScope(input) } : {}),
                ...(startTimeZone ? { startTimeZone } : {}),
                ...(endTimeZone ? { endTimeZone } : {}),
            });
            if (!patch.allDay) {
                if (patch.start !== undefined) { requireZoned('start', patch.start, startTimeZone); }
                if (patch.end !== undefined) { requireZoned('end', patch.end, endTimeZone); }
            }
        }
        try {
            if (action === 'delete') {
                const removed = await meetings.remove(ref, expectedModified, seriesScope, 'actor');
                if (!removed.deleted && 'waiting' in removed) {
                    const event = await meetings.read({ ...ref, id: `${WAITING_REF_PREFIX}${removed.waiting.id}` });
                    return await staged(event, removed.waiting.id);
                }
                return { deleted: true };
            }
            const outcome = await meetings.update(ref, {
                patch,
                ...(participants !== undefined ? { participants } : {}),
                ...(teamsMeeting !== undefined ? { teamsMeeting } : {}),
                ...(seriesScope ? { seriesScope } : {}),
                ...(expectedModified ? { expectedModified } : {}),
            }, 'actor');
            return outcome.waiting ? await staged(outcome.event, outcome.waiting.id) : { event: outcome.event };
        } catch (err) {
            const { code, message } = failure(ref.provider, undefined, err);
            return { error: { code, message } };
        }
    }

    if (action === 'get' || action === 'reveal') {
        const ref = parseRef(input.ref, action);
        if (registry.calendarProviders().length === 0) { return NO_CALENDAR_PROVIDERS; }
        const provider = registry.get(ref.provider);
        if (!provider) { return { error: { code: 'notFound', message: `Unknown provider: ${ref.provider}` } }; }
        try {
            if (!provider.calendar) { throw new PimError('unsupported', `${provider.displayName} offers no calendar`); }
            if (action === 'get') { return { event: await meetings.read(ref) }; }
            await provider.calendar.revealEvent(ref);
            return { revealed: true };
        } catch (err) {
            const { code, message } = failure(ref.provider, undefined, err);
            return { error: { code, message } };
        }
    }

    const providerId = requireString(input, 'provider');
    const accountId = requireString(input, 'account');
    let calendar: string | undefined;
    let scope: string | undefined;
    let query: string | undefined;
    let limit = DEFAULT_LIMIT;
    let window: { from: Date; to: Date } | undefined;
    if (action === 'list') {
        calendar = requireString(input, 'calendar');
        scope = requireString(input, 'scope');
        query = requireText(input, 'query');
        limit = parseLimit(input);
        window = parseWindow(input, now);
    }
    const calendarProviders = registry.calendarProviders();
    if (calendarProviders.length === 0) { return NO_CALENDAR_PROVIDERS; }

    const errors: CalendarToolError[] = [];
    const providers = providerId ? calendarProviders.filter(provider => provider.id === providerId) : calendarProviders;
    if (providerId && providers.length === 0) {
        errors.push({ provider: providerId, code: 'notFound', message: `No calendar provider: ${providerId}` });
    }

    const targets: Target[] = [];
    await Promise.all(providers.map(async provider => {
        if (providerId && accountId) {
            targets.push({ provider, account: accountId });
            return;
        }
        try {
            for (const account of await provider.accounts()) {
                if (!accountId || account.id === accountId) { targets.push({ provider, account: account.id }); }
            }
        } catch (err) {
            errors.push(failure(provider.id, undefined, err));
        }
    }));
    const order = (a: Target, b: Target): number =>
        a.provider.id.localeCompare(b.provider.id) || a.account.localeCompare(b.account);
    targets.sort(order);

    const allowlist = deps.getVisibleCalendars?.();

    if (action === 'calendars') {
        const found: { provider: string; account: string; calendar: string; isDefault: boolean; visible: boolean }[] = [];
        await Promise.all(targets.map(async ({ provider, account }) => {
            try {
                for (const info of await provider.calendar!.listCalendars(account)) {
                    found.push({
                        provider: provider.id,
                        account: info.account,
                        calendar: info.calendar,
                        isDefault: info.isDefault,
                        visible: isCalendarVisible(allowlist, provider.id, info.account, info.calendar, info.isDefault),
                    });
                }
            } catch (err) {
                errors.push(failure(provider.id, account, err));
            }
        }));
        found.sort((a, b) => a.provider.localeCompare(b.provider) || a.account.localeCompare(b.account) || a.calendar.localeCompare(b.calendar));
        return { calendars: found, errors };
    }

    const { from, to } = window!;
    let eventsCut = false;
    const merged: CalendarEvent[] = [];
    const fromIso = toLocalIso(from);
    const toIso = toLocalIso(to);

    if (calendar !== undefined) {
        await Promise.all(targets.map(async ({ provider, account }) => {
            try {
                const result = await registry.calendar.list(provider, { account, calendar, from: fromIso, to: toIso });
                merged.push(...result.items);
                if (result.truncated) { eventsCut = true; }
            } catch (err) {
                errors.push(failure(provider.id, account, err));
            }
        }));
    } else if (allowlist !== undefined && allowlist.length === 0) {
        return { items: [], truncated: false, errors };
    } else {
        await Promise.all(targets.map(async ({ provider, account }) => {
            try {
                const infos = await provider.calendar!.listCalendars(account);
                const visibleInfos = infos.filter(info =>
                    isCalendarVisible(allowlist, provider.id, info.account, info.calendar, info.isDefault),
                );
                await Promise.all(visibleInfos.map(async info => {
                    try {
                        const result = await registry.calendar.list(provider, {
                            account: info.account,
                            calendar: info.calendar,
                            from: fromIso,
                            to: toIso,
                        });
                        merged.push(...result.items);
                        if (result.truncated) { eventsCut = true; }
                    } catch (err) {
                        errors.push(failure(provider.id, account, err));
                    }
                }));
            } catch (err) {
                errors.push(failure(provider.id, account, err));
            }
        }));
    }
    if (deps.waitingStore) {
        const overlaid = meetings.overlay(merged, fromIso, toIso, { provider: providerId, account: accountId, calendar, scope });
        merged.length = 0;
        merged.push(...overlaid);
    }
    const kept = merged
        .filter(event => scope === undefined || event.scope === scope)
        .filter(event => query === undefined || contains(event.subject, query) || contains(event.location, query))
        .sort(compareEvents);
    const items = kept.slice(0, limit);
    return { items, truncated: eventsCut || kept.length > items.length, errors };
}
