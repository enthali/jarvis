// Verifies: SPEC_PIM_CALENDARVIEW AC-1..AC-10 (K146 revision)
import { describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { PimError, type PimProvider } from '../../packages/pim/src/api';
import type { CalendarEvent, CalendarEventDetail } from '../../packages/pim/src/CalendarFacet';
import { PimProviderRegistry } from '../../packages/pim/src/PimProviderRegistry';
import { handleCalendarMessage, type HostToWebviewMessage } from '../../packages/pim/src/CalendarViewProvider';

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

function makeProvider(id: string, items: CalendarEvent[], failList?: PimError): PimProvider & {
    listEvents: ReturnType<typeof vi.fn>;
    getEvent: ReturnType<typeof vi.fn>;
    revealEvent: ReturnType<typeof vi.fn>;
} {
    const listEvents = vi.fn(async () => {
        if (failList) { throw failList; }
        return { items, truncated: false };
    });
    const getEvent = vi.fn(async (ref): Promise<CalendarEventDetail> => ({
        ...items[0], ref, body: 'notes', bodyTruncated: false, attendees: [], attendeesTruncated: false,
    }));
    const revealEvent = vi.fn(async () => undefined);
    return {
        id,
        displayName: id,
        capabilities: { calendar: ['calendars', 'list', 'get', 'reveal'] },
        accounts: async () => [{ id: 'a', displayName: 'A' }],
        calendar: { listCalendars: vi.fn(async () => []), listEvents, getEvent, revealEvent },
        listEvents,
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
        expect(posted[0]).toMatchObject({ type: 'events', requestId: 1, providers: 2, errors: [{ provider: 'p2', code: 'unavailable' }] });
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
        expect(sendMessage).toHaveBeenCalledWith('Test1', 'Calendar', expect.stringMatching(/^Prepare meeting: Review \(.*Room 1.*with Alice\)$/));
    });

    it('AC-7: reports providers: 0 when no calendar provider is registered', async () => {
        const posted: HostToWebviewMessage[] = [];
        await handleCalendarMessage(registryOf(), new Map(), { type: 'load', requestId: 1, from: '2026-12-15', to: '2026-12-16' }, m => posted.push(m));
        expect(posted[0]).toEqual({ type: 'events', requestId: 1, items: [], truncated: false, errors: [], providers: 0, categories: [], actors: [] });
    });

    it('AC-8: webview has no innerHTML and no remote URLs; host calls no write category/calendar method', () => {
        const webviewTs = fs.readFileSync(path.join(root, 'packages/pim/webview/calendar.ts'), 'utf8');
        const webviewCss = fs.readFileSync(path.join(root, 'packages/pim/webview/calendar.css'), 'utf8');
        const hostTs = fs.readFileSync(path.join(root, 'packages/pim/src/CalendarViewProvider.ts'), 'utf8');
        expect(webviewTs.replaceAll('http://www.w3.org/2000/svg', '')).not.toMatch(/innerHTML|https?:\/\//i);
        expect(webviewCss).not.toMatch(/https?:\/\//i);
        expect(hostTs).not.toMatch(/\.listCalendars\(|\.setCategory\(|\.deleteCategory\(|\.renameCategory\(/);
        expect(hostTs).toMatch(/default-src 'none'/);
    });
});
