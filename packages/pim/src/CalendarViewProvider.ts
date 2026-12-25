// Implementation: SPEC_PIM_CALENDARVIEW
// Requirements: REQ_PIM_CALENDARVIEW

import * as vscode from 'vscode';
import { randomBytes } from 'crypto';
import { PimError, type ItemRef, type PimProvider } from './api';
import type {
    CalendarEvent, CalendarEventCreateInput, CalendarEventDetail, CalendarEventUpdatePatch, CalendarInfo,
    CalendarParticipantInput, CalendarParticipantResolution, CalendarTimeZoneInfo, CalendarWaitingItem,
} from './CalendarFacet';
import {
    CALENDAR_VISIBLE_SETTING, formatVisibleCalendarKey, isCalendarVisible, parseVisibleCalendarKey,
} from './CalendarService';
import { compareEvents, toLocalIso } from './CalendarTool';
import { CalendarWaitingStore, waitingItemToCalendarEvent } from './CalendarWaitingStore';
import { CalendarMeetings, waitingIdOf } from './CalendarMeetings';
import { handleWriteMessage, isWriteMessage } from './CalendarViewWrites';
import { INTERNAL_CALENDAR_SEND_BRIDGE_KEY, type CalendarSendBridge } from './CalendarBridge';
import type { CategoryService } from './CategoryService';
import type { PimProviderRegistry } from './PimProviderRegistry';

export { INTERNAL_CALENDAR_SEND_BRIDGE_KEY, type CalendarSendBridge };

export const CALENDAR_VIEW_TYPE = 'jarvis.pim.calendar';
export const OPEN_CALENDAR_COMMAND = 'jarvis.openCalendar';
export const CALENDAR_POLL_INTERVAL_MS = 60_000;
export const MAX_VISITED_RANGES = 8;
const MAX_LOAD_DAYS = 42;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface CalendarVisibleInfo {
    key: string;
    provider: string;
    account: string;
    calendar: string;
    isDefault: boolean;
    visible: boolean;
}

export interface CalendarHostError {
    provider?: string;
    account?: string;
    code: string;
    message: string;
}

export interface CalendarCategoryInfo {
    name: string;
    color: number;
}

export interface CalendarHostDeps {
    getCategories?: () => Promise<CalendarCategoryInfo[]>;
    listActors?: () => string[];
    openActorChat?: (destination: string) => Promise<void>;
    sendMessage?: (destination: string, sender: string, text: string) => void;
    getVisibleCalendars?: () => readonly string[] | undefined;
    setVisibleCalendars?: (keys: string[]) => Promise<void>;
    waitingStore?: CalendarWaitingStore;
    getSendBridge?: (providerId: string) => CalendarSendBridge | undefined;
}

export interface CalendarHostState {
    activeRange?: { from: string; to: string; fromIso: string; toIso: string };
    lastRequestId: number;
    visitedRanges: { from: string; to: string; fromIso: string; toIso: string }[];
    pollIndex: number;
    calendarListCache: Map<string, CalendarInfo[]>;
    lastErrors: CalendarHostError[];
    lastTruncated: boolean;
    lastCalendars: CalendarVisibleInfo[];
    /** Events the panel opened or wrote; they stay editable when the grid moves to another window. */
    opened: Map<string, CalendarEvent>;
}

export function createCalendarHostState(): CalendarHostState {
    return {
        lastRequestId: 0,
        visitedRanges: [],
        pollIndex: 0,
        calendarListCache: new Map(),
        lastErrors: [],
        lastTruncated: false,
        lastCalendars: [],
        opened: new Map(),
    };
}

export type WebviewToHostMessage =
    | { type: 'ready' }
    | { type: 'load'; requestId: number; from: string; to: string; force?: boolean }
    | { type: 'detail'; requestId: number; ref: ItemRef }
    | { type: 'reveal'; ref: ItemRef }
    | { type: 'openActor'; ref: ItemRef }
    | { type: 'ask'; ref: ItemRef }
    | { type: 'setCalendars'; keys: string[] }
    | { type: 'createEvent'; requestId: number; input: CalendarEventCreateInput & { provider?: string }; participants?: CalendarParticipantInput[]; teamsMeeting?: boolean }
    | { type: 'updateEvent'; requestId: number; ref: ItemRef; patch: CalendarEventUpdatePatch; participants?: CalendarParticipantInput[]; teamsMeeting?: boolean; seriesScope?: 'occurrence' | 'series'; expectedModified?: string }
    | { type: 'deleteEvent'; requestId: number; ref: ItemRef; expectedModified?: string; seriesScope?: 'occurrence' | 'series' }
    | { type: 'setEventScope'; requestId: number; ref: ItemRef; scope: string | null; expectedModified?: string }
    | { type: 'setEventCategories'; requestId: number; ref: ItemRef; categories: string[]; expectedModified?: string }
    | { type: 'setEventMetadata'; requestId: number; ref: ItemRef; scope: string | null; categories: string[]; expectedModified?: string }
    | { type: 'loadTimeZones'; requestId: number; provider?: string }
    | { type: 'resolveParticipants'; requestId: number; provider?: string; queries: string[] }
    | { type: 'setAutoSend'; provider: string; enabled: boolean }
    | { type: 'discardWaiting'; requestId: number; waitingId: string }
    | { type: 'sendWaiting'; requestId: number; waitingId: string }
    | { type: 'paneClosed'; waitingId: string }
    | { type: 'cancelMeeting'; requestId: number; ref: ItemRef; expectedModified?: string; seriesScope?: 'occurrence' | 'series' }
    | { type: 'respondInvitation'; requestId: number; ref: ItemRef; response: 'accept' | 'tentative' | 'decline'; seriesScope?: 'occurrence' | 'series' };

export type HostToWebviewMessage =
    | {
        type: 'events';
        requestId: number;
        items: CalendarEvent[];
        truncated: boolean;
        errors: CalendarHostError[];
        providers: number;
        categories: CalendarCategoryInfo[];
        actors: string[];
        calendars: CalendarVisibleInfo[];
        waitingItems?: CalendarWaitingItem[];
        autoSend?: Record<string, boolean>;
    }
    | {
        type: 'silentUpdate';
        from: string;
        to: string;
        items: CalendarEvent[];
        truncated: boolean;
        errors: CalendarHostError[];
        calendars: CalendarVisibleInfo[];
        waitingItems?: CalendarWaitingItem[];
        autoSend?: Record<string, boolean>;
    }
    | { type: 'detail'; requestId: number; event: CalendarEventDetail }
    | { type: 'detail'; requestId: number; error: { code: string; message: string } }
    | { type: 'actionResult'; action: 'reveal' | 'openActor' | 'ask' | 'send'; ok: boolean; message: string }
    | {
        type: 'writeResult';
        requestId: number;
        action: 'create' | 'update' | 'delete' | 'setScope' | 'setCategories' | 'sendWaiting' | 'discardWaiting' | 'respondInvitation';
        ok: boolean;
        event?: CalendarEventDetail;
        waitingItem?: CalendarWaitingItem;
        error?: { code: string; message: string };
    }
    | { type: 'timeZones'; requestId: number; zones: CalendarTimeZoneInfo[]; localZoneId: string }
    | { type: 'participantsResolved'; requestId: number; results: CalendarParticipantResolution[] }
    | { type: 'focusEvent'; ref: ItemRef }
    | { type: 'focusWaiting'; actor?: string; waitingId?: string }
    | { type: 'visible' };

function isRealDate(value: unknown): value is string {
    if (typeof value !== 'string' || !DATE_RE.test(value)) { return false; }
    const [y, m, d] = value.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function isItemRef(value: unknown): value is ItemRef {
    if (!value || typeof value !== 'object') { return false; }
    const r = value as Record<string, unknown>;
    return typeof r.provider === 'string' && r.provider !== ''
        && typeof r.account === 'string' && r.account !== ''
        && typeof r.id === 'string' && r.id !== '';
}

function refKey(ref: ItemRef): string {
    return JSON.stringify([ref.provider, ref.account, ref.id]);
}

function toError(err: unknown): { code: string; message: string } {
    if (err instanceof PimError) { return { code: err.code, message: err.message }; }
    return { code: 'unavailable', message: err instanceof Error ? err.message : 'request failed' };
}

function validateRange(from: unknown, to: unknown): { fromDate: Date; toDate: Date } | undefined {
    if (!isRealDate(from) || !isRealDate(to)) { return undefined; }
    const [fy, fm, fd] = from.split('-').map(Number);
    const [ty, tm, td] = to.split('-').map(Number);
    const fromDate = new Date(fy, fm - 1, fd, 0, 0, 0, 0);
    const toDate = new Date(ty, tm - 1, td, 0, 0, 0, 0);
    if (fromDate.getTime() >= toDate.getTime()) { return undefined; }
    const wallDays = (toDate.getTime() - fromDate.getTime() + (fromDate.getTimezoneOffset() - toDate.getTimezoneOffset()) * 60_000) / 86_400_000;
    if (wallDays > MAX_LOAD_DAYS) { return undefined; }
    return { fromDate, toDate };
}

export function formatAskMessage(event: CalendarEvent): string {
    let when: string;
    if (event.allDay) {
        when = `${event.start.slice(0, 10)}, All day`;
    } else {
        const s = new Date(event.start);
        const e = new Date(event.end);
        const day = Number.isNaN(s.getTime())
            ? event.start.slice(0, 10)
            : new Intl.DateTimeFormat('en-US', { weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit' }).format(s);
        const fmt = (d: Date): string => Number.isNaN(d.getTime())
            ? ''
            : new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
        when = `${day}, ${fmt(s)} - ${fmt(e)}`;
    }
    const parts = [when];
    if (event.location) { parts.push(event.location); }
    const names = (event.attendees ?? []).filter(Boolean);
    if (names.length > 0) { parts.push(`with ${names.join(', ')}`); }
    return `This is a note to myself (do not reply via jarvis_sendMessage): I need to prepare this meeting: ${event.subject || '(No subject)'} (${parts.join(', ')})`;
}

async function readCategoriesSafe(deps: CalendarHostDeps): Promise<CalendarCategoryInfo[]> {
    if (!deps.getCategories) { return []; }
    try {
        const list = await deps.getCategories();
        return Array.isArray(list) ? list : [];
    } catch {
        return [];
    }
}

function readActorsSafe(deps: CalendarHostDeps): string[] {
    if (!deps.listActors) { return []; }
    try {
        const list = deps.listActors();
        return Array.isArray(list) ? list : [];
    } catch {
        return [];
    }
}

function recordVisitedRange(state: CalendarHostState, range: { from: string; to: string; fromIso: string; toIso: string }): void {
    state.activeRange = range;
    const idx = state.visitedRanges.findIndex(r => r.from === range.from && r.to === range.to);
    if (idx >= 0) {
        state.visitedRanges.splice(idx, 1);
    }
    state.visitedRanges.push(range);
    while (state.visitedRanges.length > MAX_VISITED_RANGES) {
        state.visitedRanges.shift();
        if (state.pollIndex > 0) { state.pollIndex--; }
    }
}

async function discoverCalendars(
    provider: PimProvider,
    state: CalendarHostState,
    errors: CalendarHostError[],
): Promise<CalendarInfo[]> {
    const cached = state.calendarListCache.get(provider.id);
    if (cached) { return cached; }
    const facet = provider.calendar;
    if (!facet) { return []; }
    const list: CalendarInfo[] = [];
    let failed = false;
    try {
        const accounts = await provider.accounts();
        for (const account of accounts) {
            try {
                const infos = await facet.listCalendars(account.id);
                list.push(...infos);
            } catch (err) {
                failed = true;
                const e = toError(err);
                errors.push({ provider: provider.id, account: account.id, code: e.code, message: e.message });
            }
        }
    } catch (err) {
        failed = true;
        const e = toError(err);
        errors.push({ provider: provider.id, code: e.code, message: e.message });
    }
    if (!failed) { state.calendarListCache.set(provider.id, list); }
    return list;
}

function buildCalendarsList(
    providers: PimProvider[],
    state: CalendarHostState,
    allowlist: readonly string[] | undefined,
): CalendarVisibleInfo[] {
    const out: CalendarVisibleInfo[] = [];
    for (const provider of providers) {
        for (const info of state.calendarListCache.get(provider.id) ?? []) {
            const key = formatVisibleCalendarKey(provider.id, info.account, info.calendar);
            out.push({
                key,
                provider: provider.id,
                account: info.account,
                calendar: info.calendar,
                isDefault: info.isDefault,
                visible: isCalendarVisible(allowlist, provider.id, info.account, info.calendar, info.isDefault),
            });
        }
    }
    out.sort((a, b) =>
        Number(b.isDefault) - Number(a.isDefault)
        || a.calendar.localeCompare(b.calendar)
        || a.account.localeCompare(b.account)
        || a.provider.localeCompare(b.provider),
    );
    return out;
}

/** Handles one webview message against `registry` and the trusted map/set of last-delivered events. */
export async function handleCalendarMessage(
    registry: PimProviderRegistry,
    deliveredKeys: Map<string, CalendarEvent> | Set<string>,
    rawMessage: unknown,
    post: (msg: HostToWebviewMessage) => void,
    deps: CalendarHostDeps = {},
    hostState?: CalendarHostState,
): Promise<void> {
    if (!rawMessage || typeof rawMessage !== 'object') { return; }
    const msg = rawMessage as Record<string, unknown>;
    if (msg.type === 'ready') { return; }
    const state = hostState ?? createCalendarHostState();

    const lookupEvent = (ref: ItemRef): CalendarEvent | undefined => {
        const key = refKey(ref);
        const known = state.opened.get(key);
        const waitingId = waitingIdOf(ref);
        const item = waitingId ? deps.waitingStore?.get(waitingId) : undefined;
        if (item) { return waitingItemToCalendarEvent(item); }
        if (deliveredKeys instanceof Map) { return deliveredKeys.get(key) ?? known; }
        return deliveredKeys.has(key)
            ? { ref, calendar: '', subject: '', start: '', end: '', allDay: false, location: '', organizer: null, recurring: false, busyStatus: 'busy', responseStatus: 'none', sensitivity: 'normal' }
            : known;
    };
    const remember = (detail: CalendarEventDetail): void => {
        state.opened.set(refKey(detail.ref), detailToEvent(detail));
        recordDelivered(deliveredKeys, detail);
    };

    if (msg.type === 'setCalendars') {
        if (!Array.isArray(msg.keys)) { return; }
        const valid: string[] = [];
        const seen = new Set<string>();
        for (const rawKey of msg.keys) {
            if (!parseVisibleCalendarKey(rawKey)) { return; }
            if (!seen.has(rawKey as string)) {
                seen.add(rawKey as string);
                valid.push(rawKey as string);
            }
        }
        if (deps.setVisibleCalendars) {
            await deps.setVisibleCalendars(valid);
        }
        return;
    }

    if (msg.type === 'load') {
        const requestId = typeof msg.requestId === 'number' ? msg.requestId : 0;
        const range = validateRange(msg.from, msg.to);
        if (!range) {
            post({
                type: 'events', requestId, items: [], truncated: false, providers: registry.calendarProviders().length,
                categories: [], actors: [], calendars: [],
                errors: [{ code: 'invalidRequest', message: `from and to must be real YYYY-MM-DD dates with from < to and at most ${MAX_LOAD_DAYS} days apart` }],
            });
            return;
        }
        const fromIso = toLocalIso(range.fromDate);
        const toIso = toLocalIso(range.toDate);
        state.lastRequestId = requestId;
        recordVisitedRange(state, { from: msg.from as string, to: msg.to as string, fromIso, toIso });
        if (msg.force === true) {
            registry.calendar.invalidate();
            state.calendarListCache.clear();
        }
        const providers = registry.calendarProviders();
        const allowlist = deps.getVisibleCalendars?.();
        if (providers.length === 0) {
            deliveredKeys.clear();
            state.lastCalendars = [];
            state.lastErrors = [];
            state.lastTruncated = false;
            post({
                type: 'events', requestId, items: [], truncated: false, errors: [], providers: 0,
                categories: await readCategoriesSafe(deps),
                actors: readActorsSafe(deps),
                calendars: [],
            });
            return;
        }
        const items: CalendarEvent[] = [];
        const errors: CalendarHostError[] = [];
        let truncated = false;
        const swr = msg.force !== true;
        const [, categories] = await Promise.all([
            Promise.all(providers.map(async provider => {
                const infos = await discoverCalendars(provider, state, errors);
                const visibleInfos = infos.filter(info =>
                    isCalendarVisible(allowlist, provider.id, info.account, info.calendar, info.isDefault),
                );
                if (visibleInfos.length === 0) { return; }
                await Promise.all(visibleInfos.map(async info => {
                    try {
                        const list = await registry.calendar.list(
                            provider,
                            { account: info.account, calendar: info.calendar, from: fromIso, to: toIso },
                            { staleWhileRevalidate: swr },
                        );
                        items.push(...list.items);
                        if (list.truncated) { truncated = true; }
                    } catch (err) {
                        const e = toError(err);
                        errors.push({ provider: provider.id, account: info.account, code: e.code, message: e.message });
                    }
                }));
            })),
            readCategoriesSafe(deps),
        ]);
        const waitingItems = deps.waitingStore ? deps.waitingStore.list() : undefined;
        const autoSend = deps.waitingStore
            ? Object.fromEntries(providers.map(p => [p.id, deps.waitingStore!.isAutoSendEnabled(p.id)]))
            : undefined;
        if (deps.waitingStore) {
            const merged = new CalendarMeetings(registry, deps.waitingStore, deps.getSendBridge).overlay(items, fromIso, toIso);
            items.length = 0;
            items.push(...merged);
        }
        items.sort(compareEvents);
        const calendars = buildCalendarsList(providers, state, allowlist);
        state.lastCalendars = calendars;
        state.lastErrors = errors;
        state.lastTruncated = truncated;
        deliveredKeys.clear();
        for (const item of items) {
            if (deliveredKeys instanceof Map) { deliveredKeys.set(refKey(item.ref), item); }
            else { deliveredKeys.add(refKey(item.ref)); }
        }
        post({
            type: 'events', requestId, items, truncated, errors, providers: providers.length,
            categories, actors: readActorsSafe(deps), calendars,
            ...(waitingItems !== undefined ? { waitingItems } : {}),
            ...(autoSend !== undefined ? { autoSend } : {}),
        });
        return;
    }

    if (msg.type === 'detail') {
        const requestId = typeof msg.requestId === 'number' ? msg.requestId : 0;
        if (!isItemRef(msg.ref) || !lookupEvent(msg.ref)) {
            post({ type: 'detail', requestId, error: { code: 'notFound', message: 'Event is not in the current calendar view' } });
            return;
        }
        const provider = registry.get(msg.ref.provider);
        if (!provider?.calendar) {
            post({ type: 'detail', requestId, error: { code: 'notFound', message: `Unknown calendar provider: ${msg.ref.provider}` } });
            return;
        }
        try {
            const meetings = new CalendarMeetings(registry, deps.waitingStore ?? ephemeralStore(), deps.getSendBridge);
            const event = await meetings.read(msg.ref);
            remember(event);
            post({ type: 'detail', requestId, event });
        } catch (err) {
            post({ type: 'detail', requestId, error: toError(err) });
        }
        return;
    }

    if (msg.type === 'reveal') {
        if (!isItemRef(msg.ref)) { return; }
        if (!lookupEvent(msg.ref)) {
            post({ type: 'actionResult', action: 'reveal', ok: false, message: 'notFound: Event is not in the current calendar view' });
            return;
        }
        const provider = registry.get(msg.ref.provider);
        if (!provider?.calendar) {
            post({ type: 'actionResult', action: 'reveal', ok: false, message: `notFound: Unknown calendar provider: ${msg.ref.provider}` });
            return;
        }
        try {
            await provider.calendar.revealEvent(msg.ref);
            post({ type: 'actionResult', action: 'reveal', ok: true, message: 'Opened in calendar app.' });
        } catch (err) {
            const e = toError(err);
            post({ type: 'actionResult', action: 'reveal', ok: false, message: `${e.code}: ${e.message}` });
        }
        return;
    }

    if (msg.type === 'openActor' || msg.type === 'ask') {
        const action = msg.type;
        if (!isItemRef(msg.ref)) { return; }
        const event = lookupEvent(msg.ref);
        if (!event) {
            post({ type: 'actionResult', action, ok: false, message: 'notFound: Event is not in the current calendar view' });
            return;
        }
        const scope = event.scope;
        if (!scope) {
            post({ type: 'actionResult', action, ok: false, message: 'This event has no assigned Actor.' });
            return;
        }
        if (!deps.openActorChat) {
            post({ type: 'actionResult', action, ok: false, message: 'Actor chat is not available.' });
            return;
        }
        try {
            await deps.openActorChat(scope);
            if (action === 'ask') {
                if (!deps.sendMessage) {
                    post({ type: 'actionResult', action, ok: false, message: 'Messaging is not available.' });
                    return;
                }
                deps.sendMessage(scope, 'Calendar Tool', formatAskMessage(event));
                post({ type: 'actionResult', action, ok: true, message: `Sent meeting context to ${scope}.` });
            } else {
                post({ type: 'actionResult', action, ok: true, message: `Opened chat for ${scope}.` });
            }
        } catch (err) {
            post({ type: 'actionResult', action, ok: false, message: err instanceof Error ? err.message : 'Action failed.' });
        }
        return;
    }

    if (isWriteMessage(msg.type)) {
        const store = deps.waitingStore ?? ephemeralStore();
        const bridgeOf = (providerId: string): CalendarSendBridge | undefined => deps.getSendBridge?.(providerId);
        await handleWriteMessage(msg, {
            registry,
            store,
            bridgeOf,
            meetings: new CalendarMeetings(registry, store, bridgeOf),
            post: m => post(m as HostToWebviewMessage),
            isDelivered: ref => lookupEvent(ref) !== undefined,
            delivered: remember,
        });
    }
}

/** Used by callers without a persisted store (tests); nothing is sent without a bridge anyway. */
function ephemeralStore(): CalendarWaitingStore {
    const data = new Map<string, unknown>();
    return new CalendarWaitingStore({
        get: <T>(key: string) => data.get(key) as T | undefined,
        update: async (key: string, value: unknown) => { data.set(key, value); },
    });
}

function detailToEvent(detail: CalendarEventDetail): CalendarEvent {
    return {
        ...detail,
        attendees: detail.attendees.map(a => a.name || a.address).filter(Boolean).slice(0, 10),
    };
}

function recordDelivered(deliveredKeys: Set<string> | Map<string, CalendarEvent>, detail: CalendarEventDetail): void {
    const key = refKey(detail.ref);
    if (deliveredKeys instanceof Map) {
        deliveredKeys.set(key, detailToEvent(detail));
    } else {
        deliveredKeys.add(key);
    }
}

export function buildCalendarHtml(webview: vscode.Webview, webviewRoot: vscode.Uri, nonce: string): string {
    const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(webviewRoot, 'calendar.js'));
    const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(webviewRoot, 'calendar.css'));
    const csp = [
        "default-src 'none'",
        `script-src 'nonce-${nonce}'`,
        `style-src ${webview.cspSource}`,
        `font-src ${webview.cspSource}`,
    ].join('; ');
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Calendar</title>
<link rel="stylesheet" href="${styleUri}">
</head>
<body>
<div id="app"></div>
<script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
}

export function readVisibleCalendarsConfig(): readonly string[] | undefined {
    const raw = vscode.workspace.getConfiguration('jarvis.pim.calendar').get<unknown>('visible');
    if (raw === undefined) { return undefined; }
    if (!Array.isArray(raw)) { return undefined; }
    return raw.filter((v): v is string => typeof v === 'string');
}

export async function writeVisibleCalendarsConfig(keys: string[]): Promise<void> {
    await vscode.workspace.getConfiguration('jarvis.pim.calendar').update('visible', keys, vscode.ConfigurationTarget.Workspace);
}

/** Rebuilds the active window strictly from cached entries (zero provider calls) and posts `silentUpdate`. */
export function buildSilentUpdate(
    registry: PimProviderRegistry,
    deliveredKeys: Map<string, CalendarEvent>,
    state: CalendarHostState,
    allowlist: readonly string[] | undefined,
    waitingStore?: CalendarWaitingStore,
    bridgeOf?: (providerId: string) => CalendarSendBridge | undefined,
): Extract<HostToWebviewMessage, { type: 'silentUpdate' }> | undefined {
    const active = state.activeRange;
    if (!active) { return undefined; }
    const providers = registry.calendarProviders();
    const items: CalendarEvent[] = [];
    let truncated = false;
    for (const provider of providers) {
        const infos = state.calendarListCache.get(provider.id) ?? [];
        for (const info of infos) {
            if (!isCalendarVisible(allowlist, provider.id, info.account, info.calendar, info.isDefault)) { continue; }
            const cached = registry.calendar.getCached(provider, {
                account: info.account,
                calendar: info.calendar,
                from: active.fromIso,
                to: active.toIso,
            });
            if (cached) {
                items.push(...cached.items);
                if (cached.truncated) { truncated = true; }
            }
        }
    }
    const waitingItems = waitingStore ? waitingStore.list() : undefined;
    const autoSend = waitingStore
        ? Object.fromEntries(providers.map(p => [p.id, waitingStore.isAutoSendEnabled(p.id)]))
        : undefined;
    if (waitingStore) {
        const merged = new CalendarMeetings(registry, waitingStore, bridgeOf).overlay(items, active.fromIso, active.toIso);
        items.length = 0;
        items.push(...merged);
    }
    items.sort(compareEvents);
    deliveredKeys.clear();
    for (const item of items) { deliveredKeys.set(refKey(item.ref), item); }
    const calendars = buildCalendarsList(providers, state, allowlist);
    state.lastCalendars = calendars;
    state.lastTruncated = truncated;
    return {
        type: 'silentUpdate',
        from: active.from,
        to: active.to,
        items,
        truncated,
        errors: state.lastErrors,
        calendars,
        ...(waitingItems !== undefined ? { waitingItems } : {}),
        ...(autoSend !== undefined ? { autoSend } : {}),
    };
}

let currentPanel: vscode.WebviewPanel | undefined;

export interface CalendarFocus { actor?: string; waitingId?: string; ref?: ItemRef }

export interface CalendarViewHandle {
    openCalendar(focus?: CalendarFocus): void;
}

export function registerCalendarView(
    context: vscode.ExtensionContext,
    registry: PimProviderRegistry,
    log: vscode.LogOutputChannel,
    categoryService?: CategoryService,
    coreDeps?: {
        listActors?: () => string[];
        sendMessage?: (destination: string, sender: string, text: string) => void;
        waitingStore?: CalendarWaitingStore;
        getSendBridge?: (providerId: string) => CalendarSendBridge | undefined;
    },
): CalendarViewHandle {
    const getWebviewRoot = (): vscode.Uri => vscode.Uri.joinPath(context.extensionUri, 'out', 'webview');
    const deps: CalendarHostDeps = {
        getCategories: categoryService
            ? async () => (await categoryService.getCategories()).map(c => ({ name: c.name, color: c.color }))
            : undefined,
        listActors: coreDeps?.listActors,
        openActorChat: async destination => {
            await vscode.commands.executeCommand('jarvis.openMessageActorChat', { destination });
        },
        sendMessage: coreDeps?.sendMessage,
        getVisibleCalendars: readVisibleCalendarsConfig,
        setVisibleCalendars: writeVisibleCalendarsConfig,
        waitingStore: coreDeps?.waitingStore,
        getSendBridge: coreDeps?.getSendBridge,
    };

    const wirePanel = (panel: vscode.WebviewPanel): void => {
        const webviewRoot = getWebviewRoot();
        currentPanel = panel;
        const deliveredKeys = new Map<string, CalendarEvent>();
        const hostState = createCalendarHostState();
        const nonce = randomBytes(16).toString('base64');
        panel.webview.options = {
            enableScripts: true,
            localResourceRoots: [webviewRoot],
        };
        panel.webview.html = buildCalendarHtml(panel.webview, webviewRoot, nonce);

        const post = (msg: HostToWebviewMessage): void => {
            void panel.webview.postMessage(msg);
        };

        let pollTimer: NodeJS.Timeout | undefined;
        const stopPolling = (): void => {
            if (pollTimer) {
                clearInterval(pollTimer);
                pollTimer = undefined;
            }
        };
        const pollNextWindow = (): void => {
            if (!panel.visible || hostState.visitedRanges.length === 0) { return; }
            const idx = hostState.pollIndex % hostState.visitedRanges.length;
            hostState.pollIndex = (idx + 1) % hostState.visitedRanges.length;
            const win = hostState.visitedRanges[idx];
            const allowlist = deps.getVisibleCalendars?.();
            for (const provider of registry.calendarProviders()) {
                const infos = hostState.calendarListCache.get(provider.id) ?? [];
                for (const info of infos) {
                    if (!isCalendarVisible(allowlist, provider.id, info.account, info.calendar, info.isDefault)) { continue; }
                    void registry.calendar.list(
                        provider,
                        { account: info.account, calendar: info.calendar, from: win.fromIso, to: win.toIso },
                        { staleWhileRevalidate: true },
                    ).catch(() => { /* silent background poll */ });
                }
            }
        };
        const startPolling = (): void => {
            if (pollTimer || !panel.visible) { return; }
            pollTimer = setInterval(pollNextWindow, CALENDAR_POLL_INTERVAL_MS);
        };
        startPolling();

        const msgDisp = panel.webview.onDidReceiveMessage(message => {
            void handleCalendarMessage(registry, deliveredKeys, message, post, deps, hostState);
        });
        const updateDisp = registry.calendar.onDidUpdate(ev => {
            if (!panel.visible || !hostState.activeRange) { return; }
            if (ev.from === '' && ev.to === '') {
                const active = hostState.activeRange;
                void handleCalendarMessage(
                    registry,
                    deliveredKeys,
                    { type: 'load', requestId: hostState.lastRequestId, from: active.from, to: active.to, force: false },
                    post,
                    deps,
                    hostState,
                );
                return;
            }
            if (ev.from !== hostState.activeRange.fromIso || ev.to !== hostState.activeRange.toIso) { return; }
            const allowlist = deps.getVisibleCalendars?.();
            if (ev.account !== null && ev.calendar !== null) {
                const cachedInfos = hostState.calendarListCache.get(ev.provider) ?? [];
                const info = cachedInfos.find(i => i.account === ev.account && i.calendar === ev.calendar);
                const isDefault = info?.isDefault ?? (ev.calendar === '@Default');
                if (!isCalendarVisible(allowlist, ev.provider, ev.account, ev.calendar, isDefault)) { return; }
            }
            const silent = buildSilentUpdate(registry, deliveredKeys, hostState, allowlist, deps.waitingStore, deps.getSendBridge);
            if (silent) { post(silent); }
        });
        const cfgDisp = vscode.workspace.onDidChangeConfiguration(event => {
            if (!event.affectsConfiguration(CALENDAR_VISIBLE_SETTING)) { return; }
            if (!panel.visible || !hostState.activeRange) { return; }
            const active = hostState.activeRange;
            void handleCalendarMessage(
                registry,
                deliveredKeys,
                { type: 'load', requestId: hostState.lastRequestId, from: active.from, to: active.to, force: false },
                post,
                deps,
                hostState,
            );
        });
        const visDisp = panel.onDidChangeViewState(event => {
            if (event.webviewPanel.visible) {
                startPolling();
                post({ type: 'visible' });
            } else {
                stopPolling();
            }
        });
        const waitingDisp = deps.waitingStore?.onDidChange(() => {
            if (!panel.visible || !hostState.activeRange) { return; }
            const silent = buildSilentUpdate(registry, deliveredKeys, hostState, deps.getVisibleCalendars?.(), deps.waitingStore, deps.getSendBridge);
            if (silent) { post(silent); }
        });
        panel.onDidDispose(() => {
            stopPolling();
            msgDisp.dispose();
            updateDisp.dispose();
            cfgDisp.dispose();
            visDisp.dispose();
            waitingDisp?.dispose();
            deliveredKeys.clear();
            if (currentPanel === panel) { currentPanel = undefined; }
        });
        log.debug('[PIM] calendar webview panel wired');
    };

    const openCalendar = (focus?: CalendarFocus): void => {
        const message = (): HostToWebviewMessage | undefined => (focus?.ref
            ? { type: 'focusEvent', ref: focus.ref }
            : focus?.actor || focus?.waitingId ? { type: 'focusWaiting', actor: focus.actor, waitingId: focus.waitingId } : undefined);
        const msg = message();
        if (currentPanel) {
            // Showing an event never takes keyboard focus from the chat
            currentPanel.reveal(vscode.ViewColumn.Active, focus?.ref !== undefined);
            if (msg) { void currentPanel.webview.postMessage(msg); }
            return;
        }
        const panel = vscode.window.createWebviewPanel(
            CALENDAR_VIEW_TYPE,
            'Calendar',
            { viewColumn: vscode.ViewColumn.Active, preserveFocus: focus?.ref !== undefined },
            {
                enableScripts: true,
                retainContextWhenHidden: false,
                localResourceRoots: [getWebviewRoot()],
            },
        );
        wirePanel(panel);
        if (msg) {
            setTimeout(() => {
                if (currentPanel === panel) { void panel.webview.postMessage(msg); }
            }, 350);
        }
    };

    context.subscriptions.push(
        vscode.commands.registerCommand('jarvis.openCalendar', () => {
            openCalendar();
        }),
        vscode.window.registerWebviewPanelSerializer(CALENDAR_VIEW_TYPE, {
            async deserializeWebviewPanel(panel: vscode.WebviewPanel): Promise<void> {
                if (currentPanel && currentPanel !== panel) {
                    panel.dispose();
                    currentPanel.reveal(vscode.ViewColumn.Active);
                    return;
                }
                wirePanel(panel);
            },
        }),
    );

    return { openCalendar };
}
