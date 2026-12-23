// Implementation: SPEC_PIM_CALENDARTOOL
// Requirements: REQ_PIM_CALENDARTOOL

import { PimError, type ItemRef, type PimProvider } from './api';
import { CALENDAR_MAX_DAYS, type CalendarEvent } from './CalendarFacet';
import { isCalendarVisible, parseVisibleCalendarKey } from './CalendarService';
import type { PimProviderRegistry } from './PimProviderRegistry';

export const NO_CALENDAR_PROVIDERS =
    'No calendar providers registered. Install and enable a Jarvis PIM provider extension.';

export interface CalendarToolDeps {
    getVisibleCalendars?: () => readonly string[] | undefined;
    setVisibleCalendars?: (keys: string[]) => Promise<void>;
    openCalendar?: () => Promise<void>;
}

/** Parameters each action accepts besides `action`; everything else is rejected. */
const ACTION_PARAMETERS: Record<string, readonly string[]> = {
    list: ['provider', 'account', 'calendar', 'scope', 'query', 'from', 'to', 'limit'],
    calendars: ['provider', 'account'],
    get: ['ref'],
    reveal: ['ref'],
    open: [],
    setVisible: ['calendars'],
};
const ALL_PARAMETERS = new Set(['action', ...Object.values(ACTION_PARAMETERS).flat()]);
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

/** Handler of `jarvis_pim_calendar`; returns a plain string for the informational message, else a JSON-able object. */
export async function runCalendarTool(
    registry: PimProviderRegistry,
    rawInput: unknown,
    now: Date = new Date(),
    deps: CalendarToolDeps = {},
): Promise<string | object> {
    const input = (rawInput ?? {}) as Record<string, unknown>;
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
        await deps.openCalendar();
        return { opened: true };
    }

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

    if (action === 'get' || action === 'reveal') {
        const ref = parseRef(input.ref, action);
        if (registry.calendarProviders().length === 0) { return NO_CALENDAR_PROVIDERS; }
        const provider = registry.get(ref.provider);
        if (!provider) { return { error: { code: 'notFound', message: `Unknown provider: ${ref.provider}` } }; }
        try {
            if (!provider.calendar) { throw new PimError('unsupported', `${provider.displayName} offers no calendar`); }
            if (action === 'get') { return { event: await provider.calendar.getEvent(ref) }; }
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
    const kept = merged
        .filter(event => scope === undefined || event.scope === scope)
        .filter(event => query === undefined || contains(event.subject, query) || contains(event.location, query))
        .sort(compareEvents);
    const items = kept.slice(0, limit);
    return { items, truncated: eventsCut || kept.length > items.length, errors };
}
