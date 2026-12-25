// Verifies: SPEC_PIM_CALENDARVIEW AC-1..AC-10 (K146 revision)
import { describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { PimError, type PimProvider } from '../../packages/pim/src/api';
import {
    CALENDAR_CACHE_TTL_MS,
    type CalendarEvent, type CalendarEventDetail, type CalendarInfo,
} from '../../packages/pim/src/CalendarFacet';
import {
    CalendarService, isCalendarVisible, parseVisibleCalendarKey,
} from '../../packages/pim/src/CalendarService';
import { runCalendarTool } from '../../packages/pim/src/CalendarTool';
import { PimProviderRegistry } from '../../packages/pim/src/PimProviderRegistry';
import {
    buildSilentUpdate, createCalendarHostState, handleCalendarMessage, type HostToWebviewMessage,
} from '../../packages/pim/src/CalendarViewProvider';

const root = path.resolve(__dirname, '../..');

function makeEvent(provider: string, id: string, start: string, end: string, over: Partial<CalendarEvent> = {}): CalendarEvent {
    return {
        ref: { provider, account: 'a', id },
        calendar: '@Default',
        subject: id,
        start,
        end,
        allDay: false,
        location: '',
        organizer: null,
        recurring: false,
        busyStatus: 'busy',
        responseStatus: 'none',
        sensitivity: 'normal',
        ...over,
    };
}

function makeProvider(
    id: string,
    items: CalendarEvent[],
    failList?: PimError,
    calendars: CalendarInfo[] = [{ account: 'a', calendar: '@Default', isDefault: true }],
): PimProvider & {
    listEvents: ReturnType<typeof vi.fn>;
    listCalendars: ReturnType<typeof vi.fn>;
    getEvent: ReturnType<typeof vi.fn>;
    revealEvent: ReturnType<typeof vi.fn>;
} {
    const listEvents = vi.fn(async () => {
        if (failList) { throw failList; }
        return { items, truncated: false };
    });
    const listCalendars = vi.fn(async () => calendars);
    const getEvent = vi.fn(async (ref): Promise<CalendarEventDetail> => ({
        ...items[0], ref, body: 'notes', bodyTruncated: false, attendees: [], attendeesTruncated: false,
    }));
    const revealEvent = vi.fn(async () => undefined);
    return {
        id,
        displayName: id,
        capabilities: { calendar: ['calendars', 'list', 'get', 'reveal'] },
        accounts: async () => [{ id: 'a', displayName: 'A' }],
        calendar: { listCalendars, listEvents, getEvent, revealEvent },
        listEvents,
        listCalendars,
        getEvent,
        revealEvent,
    };
}

function registryOf(...providers: PimProvider[]): PimProviderRegistry {
    const registry = new PimProviderRegistry();
    providers.forEach(p => registry.add(p));
    return registry;
}

describe('SPEC_PIM_CALENDARVIEW (K146 revision)', () => {
    it('AC-1: manifest declares jarvis.openCalendar and onWebviewPanel:jarvis.pim.calendar', () => {
        const pkg = JSON.parse(fs.readFileSync(path.join(root, 'packages/pim/package.json'), 'utf8'));
        expect(pkg.activationEvents).toContain('onWebviewPanel:jarvis.pim.calendar');
        expect(pkg.contributes.commands).toContainEqual(
            expect.objectContaining({ command: 'jarvis.openCalendar', title: 'Jarvis: Open Calendar' }),
        );
    });

    it('AC-2: merges providers, records one failure, caches non-forced load, invalidates on force', async () => {
        const p1 = makeProvider('p1', [makeEvent('p1', 'e1', '2026-12-15T10:00:00+01:00', '2026-12-15T11:00:00+01:00')]);
        const p2 = makeProvider('p2', [], new PimError('unavailable', 'down'));
        const registry = registryOf(p1, p2);
        const delivered = new Map<string, CalendarEvent>();
        const posted: HostToWebviewMessage[] = [];

        await handleCalendarMessage(registry, delivered, { type: 'load', requestId: 1, from: '2026-12-15', to: '2026-12-16', force: false }, m => posted.push(m));
        expect(posted[0]).toMatchObject({ type: 'events', requestId: 1, providers: 2, errors: [{ provider: 'p2', account: 'a', code: 'unavailable' }] });
        expect(p1.listEvents).toHaveBeenCalledTimes(1);

        await handleCalendarMessage(registry, delivered, { type: 'load', requestId: 2, from: '2026-12-15', to: '2026-12-16', force: false }, m => posted.push(m));
        expect(p1.listEvents).toHaveBeenCalledTimes(1);

        await handleCalendarMessage(registry, delivered, { type: 'load', requestId: 3, from: '2026-12-15', to: '2026-12-16', force: true }, m => posted.push(m));
        expect(p1.listEvents).toHaveBeenCalledTimes(2);
    });

    it('AC-3: rejects invalid and 43-day ranges, accepts 42-day month range', async () => {
        const p = makeProvider('p', []);
        const registry = registryOf(p);
        for (const [from, to] of [['2026-12-15', '2026-12-15'], ['bad', '2026-12-16'], ['2026-02-30', '2026-03-01'], ['2026-12-01', '2027-01-13']]) {
            const posted: HostToWebviewMessage[] = [];
            await handleCalendarMessage(registry, new Map(), { type: 'load', requestId: 1, from, to }, m => posted.push(m));
            expect(posted[0]).toMatchObject({ type: 'events', errors: [{ code: 'invalidRequest' }] });
        }
        expect(p.listEvents).not.toHaveBeenCalled();

        const okPosted: HostToWebviewMessage[] = [];
        await handleCalendarMessage(registry, new Map(), { type: 'load', requestId: 2, from: '2026-07-27', to: '2026-09-07' }, m => okPosted.push(m));
        expect(okPosted[0]).toMatchObject({ type: 'events', errors: [] });
        expect(p.listEvents).toHaveBeenCalledTimes(1);
    });

    it('AC-4: includes categories and actors on load; failing getCategories yields [] with no error entry', async () => {
        const p = makeProvider('p', []);
        const posted: HostToWebviewMessage[] = [];
        await handleCalendarMessage(registryOf(p), new Map(), { type: 'load', requestId: 1, from: '2026-12-15', to: '2026-12-16' }, m => posted.push(m), {
            getCategories: async () => { throw new Error('boom'); },
            listActors: () => ['Architect', 'Developer'],
        });
        expect(posted[0]).toMatchObject({ type: 'events', categories: [], actors: ['Architect', 'Developer'], errors: [] });
    });

    it('AC-5/AC-6: enforces trust boundary on detail/reveal/openActor/ask and formats ask message', async () => {
        const scoped = makeEvent('p', 'e-scoped', '2026-12-15T09:00:00+01:00', '2026-12-15T10:00:00+01:00', {
            subject: 'Review', location: 'Room 1', scope: 'Test1', attendees: ['Alice'],
        });
        const unscoped = makeEvent('p', 'e-plain', '2026-12-15T11:00:00+01:00', '2026-12-15T12:00:00+01:00');
        const p = makeProvider('p', [scoped, unscoped]);
        const delivered = new Map<string, CalendarEvent>();
        const openActorChat = vi.fn(async () => undefined);
        const sendMessage = vi.fn();
        const deps = { openActorChat, sendMessage };
        const posted: HostToWebviewMessage[] = [];

        await handleCalendarMessage(registryOf(p), delivered, { type: 'load', requestId: 1, from: '2026-12-15', to: '2026-12-16' }, m => posted.push(m), deps);

        const foreignRef = { provider: 'p', account: 'a', id: 'nope' };
        await handleCalendarMessage(registryOf(p), delivered, { type: 'ask', ref: foreignRef }, m => posted.push(m), deps);
        await handleCalendarMessage(registryOf(p), delivered, { type: 'openActor', ref: foreignRef }, m => posted.push(m), deps);
        await handleCalendarMessage(registryOf(p), delivered, { type: 'reveal', ref: foreignRef }, m => posted.push(m), deps);
        expect(posted[1]).toMatchObject({ type: 'actionResult', action: 'ask', ok: false, message: expect.stringContaining('notFound') });
        expect(posted[2]).toMatchObject({ type: 'actionResult', action: 'openActor', ok: false });
        expect(posted[3]).toMatchObject({ type: 'actionResult', action: 'reveal', ok: false });
        expect(openActorChat).not.toHaveBeenCalled();
        expect(sendMessage).not.toHaveBeenCalled();

        await handleCalendarMessage(registryOf(p), delivered, { type: 'ask', ref: unscoped.ref }, m => posted.push(m), deps);
        expect(posted[4]).toMatchObject({ type: 'actionResult', action: 'ask', ok: false });
        expect(openActorChat).not.toHaveBeenCalled();

        await handleCalendarMessage(registryOf(p), delivered, { type: 'openActor', ref: scoped.ref }, m => posted.push(m), deps);
        expect(openActorChat).toHaveBeenCalledWith('Test1');
        expect(sendMessage).not.toHaveBeenCalled();

        await handleCalendarMessage(registryOf(p), delivered, { type: 'ask', ref: scoped.ref }, m => posted.push(m), deps);
        expect(sendMessage).toHaveBeenCalledWith('Test1', 'Calendar Tool', expect.stringMatching(/^This is a note to myself \(do not reply via jarvis_sendMessage\): I need to prepare this meeting: Review \(.*Room 1.*with Alice\)$/));
    });

    it('AC-7: reports providers: 0 when no calendar provider is registered', async () => {
        const posted: HostToWebviewMessage[] = [];
        await handleCalendarMessage(registryOf(), new Map(), { type: 'load', requestId: 1, from: '2026-12-15', to: '2026-12-16' }, m => posted.push(m));
        expect(posted[0]).toEqual({ type: 'events', requestId: 1, items: [], truncated: false, errors: [], providers: 0, categories: [], actors: [], calendars: [] });
    });

    it('AC-8: webview has no innerHTML and no remote URLs; host calls no write category/calendar method', () => {
        const webviewTs = fs.readFileSync(path.join(root, 'packages/pim/webview/calendar.ts'), 'utf8');
        const webviewCss = fs.readFileSync(path.join(root, 'packages/pim/webview/calendar.css'), 'utf8');
        const hostTs = fs.readFileSync(path.join(root, 'packages/pim/src/CalendarViewProvider.ts'), 'utf8');
        expect(webviewTs.replaceAll('http://www.w3.org/2000/svg', '')).not.toMatch(/innerHTML|https?:\/\//i);
        expect(webviewCss).not.toMatch(/https?:\/\//i);
        expect(hostTs).not.toMatch(/\.setCategory\(|\.deleteCategory\(|\.renameCategory\(/);
        expect(hostTs).toMatch(/default-src 'none'/);
    });
});

describe('K152+K155: calendar allowlist, SWR reactive cache, and tool actions', () => {
    it('parses keys preserving colons in calendar names and distinguishes unset from explicit []', () => {
        expect(parseVisibleCalendarKey('outlook:a1:Team: Berlin')).toEqual({
            provider: 'outlook', account: 'a1', calendar: 'Team: Berlin',
        });
        expect(parseVisibleCalendarKey('bad')).toBeUndefined();
        expect(parseVisibleCalendarKey('a::b')).toBeUndefined();

        // Unset (undefined) -> @Default only
        expect(isCalendarVisible(undefined, 'p', 'a', '@Default', true)).toBe(true);
        expect(isCalendarVisible(undefined, 'p', 'a', 'Shared', false)).toBe(false);
        // Explicit [] (None) -> zero calendars
        expect(isCalendarVisible([], 'p', 'a', '@Default', true)).toBe(false);
        expect(isCalendarVisible([], 'p', 'a', 'Shared', false)).toBe(false);
        // Non-empty exact match
        expect(isCalendarVisible(['p:a:Team: Berlin'], 'p', 'a', 'Team: Berlin', false)).toBe(true);
        expect(isCalendarVisible(['p:a:Team: Berlin'], 'p', 'a', '@Default', true)).toBe(false);
    });

    it('supports SWR and fires onDidUpdate exactly once per changed refreshed window', async () => {
        vi.useFakeTimers();
        try {
            const service = new CalendarService();
            let current = [makeEvent('p', 'e1', '2026-12-15T09:00:00+01:00', '2026-12-15T10:00:00+01:00')];
            const provider: PimProvider = {
                id: 'p',
                displayName: 'P',
                capabilities: { calendar: ['calendars', 'list', 'get', 'reveal'] },
                accounts: async () => [{ id: 'a', displayName: 'A' }],
                calendar: {
                    listCalendars: async () => [{ account: 'a', calendar: '@Default', isDefault: true }],
                    listEvents: vi.fn(async () => ({ items: current, truncated: false })),
                    getEvent: vi.fn(),
                    revealEvent: vi.fn(),
                },
            };
            const updates: unknown[] = [];
            service.onDidUpdate(ev => updates.push(ev));
            const query = { account: 'a', calendar: '@Default', from: '2026-12-15T00:00:00+01:00', to: '2026-12-16T00:00:00+01:00' };

            // Cold load stores baseline, no update event
            const r1 = await service.list(provider, query);
            expect(r1.items).toHaveLength(1);
            expect(updates).toHaveLength(0);

            // Advance past TTL, same content -> SWR returns stale and emits no update
            vi.advanceTimersByTime(CALENDAR_CACHE_TTL_MS + 10);
            const r2 = await service.list(provider, query, { staleWhileRevalidate: true });
            expect(r2.items).toHaveLength(1);
            await vi.runAllTicks();
            await Promise.resolve();
            expect(updates).toHaveLength(0);

            // Advance past TTL, changed content -> SWR returns stale immediately, emits 1 update after refresh
            current = [...current, makeEvent('p', 'e2', '2026-12-15T11:00:00+01:00', '2026-12-15T12:00:00+01:00')];
            vi.advanceTimersByTime(CALENDAR_CACHE_TTL_MS + 10);
            const r3 = await service.list(provider, query, { staleWhileRevalidate: true });
            expect(r3.items).toHaveLength(1);
            await Promise.resolve();
            await Promise.resolve();
            expect(updates).toHaveLength(1);
            expect(service.getCached(provider, query)?.items).toHaveLength(2);
        } finally {
            vi.useRealTimers();
        }
    });

    it('tool enforces allowlist on list, allows explicit calendar override, exposes visible/open/setVisible', async () => {
        const p = makeProvider('p', [], undefined, [
            { account: 'a', calendar: '@Default', isDefault: true },
            { account: 'a', calendar: 'Shared', isDefault: false },
        ]);
        const registry = registryOf(p);
        const setVisibleCalendars = vi.fn(async () => undefined);
        const openCalendar = vi.fn(async () => undefined);

        const cals = await runCalendarTool(registry, { action: 'calendars' }, new Date('2026-12-15T10:00:00Z'), {
            getVisibleCalendars: () => undefined,
        }) as { calendars: { calendar: string; visible: boolean }[] };
        expect(cals.calendars).toEqual([
            expect.objectContaining({ calendar: '@Default', visible: true }),
            expect.objectContaining({ calendar: 'Shared', visible: false }),
        ]);

        // Unset allowlist -> skips Shared at provider call
        await runCalendarTool(registry, { action: 'list', from: '2026-12-15', to: '2026-12-16' }, new Date('2026-12-15T10:00:00Z'), {
            getVisibleCalendars: () => undefined,
        });
        expect(p.listEvents).toHaveBeenCalledTimes(1);
        expect(p.listEvents.mock.calls[0][0]).toMatchObject({ calendar: '@Default' });

        // Explicit empty allowlist -> 0 provider calls
        p.listEvents.mockClear();
        const empty = await runCalendarTool(registry, { action: 'list', from: '2026-12-15', to: '2026-12-16' }, new Date('2026-12-15T10:00:00Z'), {
            getVisibleCalendars: () => [],
        }) as { items: unknown[] };
        expect(empty.items).toEqual([]);
        expect(p.listEvents).not.toHaveBeenCalled();

        // Explicit calendar bypasses allowlist
        await runCalendarTool(registry, { action: 'list', calendar: 'Shared', from: '2026-12-15', to: '2026-12-16' }, new Date('2026-12-15T10:00:00Z'), {
            getVisibleCalendars: () => [],
        });
        expect(p.listEvents.mock.calls[0][0]).toMatchObject({ calendar: 'Shared' });

        expect(await runCalendarTool(registry, { action: 'open' }, undefined, { openCalendar })).toEqual({ opened: true });
        expect(openCalendar).toHaveBeenCalledTimes(1);

        expect(await runCalendarTool(registry, { action: 'setVisible', calendars: ['p:a:Shared'] }, undefined, { setVisibleCalendars })).toEqual({ visible: ['p:a:Shared'] });
        expect(await runCalendarTool(registry, { action: 'setVisible', calendars: [] }, undefined, { setVisibleCalendars })).toEqual({ visible: [] });
        await expect(runCalendarTool(registry, { action: 'setVisible', calendars: ['bad'] }, undefined, { setVisibleCalendars })).rejects.toThrow(/Invalid calendar key/);
    });

    it('setCalendars validates keys and buildSilentUpdate performs zero extra provider calls', async () => {
        const p = makeProvider('p', [makeEvent('p', 'e1', '2026-12-15T09:00:00+01:00', '2026-12-15T10:00:00+01:00')]);
        const registry = registryOf(p);
        const state = createCalendarHostState();
        const delivered = new Map<string, CalendarEvent>();
        const setVisibleCalendars = vi.fn(async () => undefined);
        const posted: HostToWebviewMessage[] = [];

        await handleCalendarMessage(registry, delivered, { type: 'setCalendars', keys: ['bad'] }, m => posted.push(m), { setVisibleCalendars });
        expect(setVisibleCalendars).not.toHaveBeenCalled();

        await handleCalendarMessage(registry, delivered, { type: 'setCalendars', keys: [] }, m => posted.push(m), { setVisibleCalendars });
        expect(setVisibleCalendars).toHaveBeenCalledWith([]);

        await handleCalendarMessage(registry, delivered, { type: 'load', requestId: 1, from: '2026-12-15', to: '2026-12-16' }, m => posted.push(m), {}, state);
        expect(p.listEvents).toHaveBeenCalledTimes(1);

        const silent = buildSilentUpdate(registry, delivered, state, undefined);
        expect(silent).toMatchObject({ type: 'silentUpdate', from: '2026-12-15', to: '2026-12-16' });
        expect(p.listEvents).toHaveBeenCalledTimes(1);
    });
});
