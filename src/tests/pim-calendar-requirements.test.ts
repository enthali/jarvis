// SPEC_PIM_CALENDAR AC-1..AC-7, SPEC_PIM_CALENDARTOOL AC-1..AC-7, SPEC_OLK_CALENDAR AC-4, AC-5, AC-7, AC-8.
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { PimError, type CalendarEvent, type PimProvider } from '../../packages/pim/src/api';
import { PimProviderRegistry } from '../../packages/pim/src/PimProviderRegistry';
import { NO_CALENDAR_PROVIDERS, runCalendarTool, toLocalIso } from '../../packages/pim/src/CalendarTool';
import { OutlookCalendarFacet, CALENDAR_SCRIPTS } from '../../packages/pim-outlook-com/src/OutlookCalendarFacet';
import { ComWorker } from '../../packages/pim-outlook-com/src/ComRunner';
import { createOutlookProvider } from '../../packages/pim-outlook-com/src/OutlookProvider';
import { runIntoLimit } from './fakeComWorker';

const { execFile } = vi.hoisted(() => ({ execFile: vi.fn() }));
vi.mock('child_process', async importOriginal => ({
    ...(await importOriginal<typeof import('child_process')>()),
    execFile,
    spawn: (await import('./fakeComWorker')).fakeSpawn(execFile),
}));

const root = path.resolve(__dirname, '../..');
afterEach(() => { vi.restoreAllMocks(); vi.useRealTimers(); execFile.mockReset(); });

const NOW = new Date(2026, 11, 16, 15, 30);

const event = (id: string, start: string, over: Partial<CalendarEvent> = {}): CalendarEvent => ({
    ref: { provider: 'p', account: 'acc', id }, calendar: '@Default', subject: id, start, end: start, allDay: false,
    location: '', organizer: null, recurring: false, busyStatus: 'busy', responseStatus: 'none', sensitivity: 'normal', ...over,
});

function provider(id: string, events: CalendarEvent[] = [], extra: Partial<PimProvider> = {}): PimProvider {
    return {
        id, displayName: id, capabilities: { calendar: ['calendars', 'list', 'get', 'reveal'] },
        accounts: async () => [{ id: 'acc', displayName: 'Acc' }],
        calendar: {
            listCalendars: vi.fn(async account => [{ account: account ?? 'acc', calendar: '@Default', isDefault: true }]),
            listEvents: vi.fn(async () => ({ items: events, truncated: false })),
            getEvent: vi.fn(async ref => ({ ...event('x', '2026-12-16T10:00:00+01:00'), ref, body: '', bodyTruncated: false, attendees: [], attendeesTruncated: false })),
            revealEvent: vi.fn(async () => undefined),
        },
        ...extra,
    };
}

const listed = (p: PimProvider) => (p.calendar!.listEvents as ReturnType<typeof vi.fn>);

describe('SPEC_PIM_CALENDAR: capability gate and cache', () => {
    it('gates the four operations, registers without a calendar facet, and has no writing member', async () => {
        const registry = new PimProviderRegistry();
        const raw = provider('p', [], { capabilities: { calendar: ['list'] } });
        const guarded = registry.add(raw);
        await expect(guarded.calendar!.getEvent(event('a', '2026-12-16').ref)).rejects.toMatchObject({ code: 'unsupported' });
        expect(raw.calendar!.getEvent).not.toHaveBeenCalled();
        expect(Object.keys(raw.calendar!).sort()).toEqual(['getEvent', 'listCalendars', 'listEvents', 'revealEvent']);
        expect(() => registry.add({ id: 'm', displayName: 'm', capabilities: {}, accounts: async () => [] })).not.toThrow();
    });

    it('reads once per window within 60 s, again after 60 s, another window or a provider change; shares scope, query and limit', async () => {
        vi.useFakeTimers();
        const registry = new PimProviderRegistry();
        const raw = provider('p', [event('a', '2026-12-16T10:00:00+01:00', { scope: 'A' })]);
        registry.add(raw);
        const run = (input: object = {}) => runCalendarTool(registry, { action: 'list', from: '2026-12-16', to: '2026-12-17', ...input }, NOW);
        await run(); await run({ scope: 'A' }); await run({ query: 'a', limit: 3 });
        expect(listed(raw)).toHaveBeenCalledTimes(1);
        await run({ to: '2026-12-18' });
        expect(listed(raw)).toHaveBeenCalledTimes(2);
        await run({ calendar: 'Team' });
        expect(listed(raw)).toHaveBeenCalledTimes(3);
        vi.advanceTimersByTime(60_001);
        await run();
        expect(listed(raw)).toHaveBeenCalledTimes(4);
        registry.add(provider('q'));
        await run();
        expect(listed(raw)).toHaveBeenCalledTimes(5);
    });

    it('does not cache a rejected read and keeps at most 16 windows', async () => {
        const registry = new PimProviderRegistry();
        const raw = provider('p');
        registry.add(raw);
        listed(raw).mockRejectedValueOnce(new Error('boom'));
        const run = (day: number) => runCalendarTool(registry, { action: 'list', from: `2026-12-${String(day).padStart(2, '0')}`, to: '2027-01-01' }, NOW);
        expect(await run(1)).toMatchObject({ errors: [{ code: 'unavailable' }] });
        await run(1);
        expect(listed(raw)).toHaveBeenCalledTimes(2);
        for (let day = 2; day <= 17; day++) { await run(day); }       // 17 distinct windows in all; the first one is evicted
        const before = listed(raw).mock.calls.length;
        await run(1);
        expect(listed(raw).mock.calls.length).toBe(before + 1);
        await run(17);
        expect(listed(raw).mock.calls.length).toBe(before + 1);
    });

    it('drops the result of a read in flight when a provider registers', async () => {
        const registry = new PimProviderRegistry();
        let release!: () => void;
        const raw = provider('p');
        listed(raw).mockImplementationOnce(() => new Promise(resolve => { release = () => resolve({ items: [event('old', '2026-12-16T10:00:00+01:00')], truncated: false }); }));
        registry.add(raw);
        const pending = runCalendarTool(registry, { action: 'list', from: '2026-12-16', to: '2026-12-17' }, NOW);
        await vi.waitFor(() => expect(listed(raw)).toHaveBeenCalledTimes(1));
        registry.add(provider('q'));
        release();
        await pending;
        await runCalendarTool(registry, { action: 'list', from: '2026-12-16', to: '2026-12-17' }, NOW);
        expect(listed(raw)).toHaveBeenCalledTimes(2);
    });
});

describe('SPEC_PIM_CALENDARTOOL: runCalendarTool', () => {
    it('answers every action with the guard message when no provider offers a calendar', async () => {
        const registry = new PimProviderRegistry();
        for (const input of [{ action: 'list' }, { action: 'calendars' }, { action: 'get', ref: { provider: 'p', account: 'a', id: 'i' } }]) {
            expect(await runCalendarTool(registry, input, NOW)).toBe(NO_CALENDAR_PROVIDERS);
        }
    });

    it('rejects an unknown action, an unknown parameter and a parameter of another action, naming it', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('p'));
        await expect(runCalendarTool(registry, { action: 'create' }, NOW)).rejects.toThrow('create');
        await expect(runCalendarTool(registry, { action: 'list', nope: 1 }, NOW)).rejects.toThrow('nope');
        await expect(runCalendarTool(registry, { action: 'calendars', from: '2026-12-16' }, NOW)).rejects.toThrow('from');
        await expect(runCalendarTool(registry, { action: 'get' }, NOW)).rejects.toThrow('ref');
    });

    it('defaults to today plus six days, reads a date in to as the whole day, and rejects bad windows and limits naming them', async () => {
        const registry = new PimProviderRegistry();
        const raw = provider('p');
        registry.add(raw);
        await runCalendarTool(registry, { action: 'list' }, NOW);
        expect(listed(raw).mock.calls[0][0]).toMatchObject({ account: 'acc', from: toLocalIso(new Date(2026, 11, 16)), to: toLocalIso(new Date(2026, 11, 23)) });
        await runCalendarTool(registry, { action: 'list', from: '2026-12-21', to: '2026-12-21' }, NOW);
        expect(listed(raw).mock.calls[1][0]).toMatchObject({ from: toLocalIso(new Date(2026, 11, 21)), to: toLocalIso(new Date(2026, 11, 22)) });
        await expect(runCalendarTool(registry, { action: 'list', from: '2026-12-21T10:00:00+01:00', to: '2026-12-21T10:00:00+01:00' }, NOW)).rejects.toThrow('from');
        await expect(runCalendarTool(registry, { action: 'list', from: '2026-01-01', to: '2026-04-03' }, NOW)).rejects.toThrow('to');
        await expect(runCalendarTool(registry, { action: 'list', from: '2026-01-01', to: '2026-04-02' }, NOW)).resolves.toBeTypeOf('object');
        await expect(runCalendarTool(registry, { action: 'list', from: '2026-02-30' }, NOW)).rejects.toThrow('from');
        for (const limit of [0, 201, 1.5]) { await expect(runCalendarTool(registry, { action: 'list', limit }, NOW)).rejects.toThrow('limit'); }
        await expect(runCalendarTool(registry, { action: 'list', query: 'x'.repeat(201) }, NOW)).rejects.toThrow('query');
    });

    it('filters by exact scope and literal query, merges providers by start, and reports a failing provider and a cut', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('p', [
            event('late', '2026-12-16T14:00:00+01:00', { subject: 'Budget 50% review', scope: 'A' }),
            event('early', '2026-12-16T09:00:00+01:00', { location: 'Room 50%', scope: 'B' }),
            event('none', '2026-12-16T11:00:00+01:00', { subject: '50 percent' }),
        ]));
        registry.add(provider('q', [event('mid', '2026-12-16T12:00:00+01:00', { start: '2026-12-16', end: '2026-12-17', allDay: true, scope: 'A' })]));
        registry.add(provider('r', [], { calendar: { ...provider('r').calendar!, listEvents: async () => { throw new PimError('timeout', 'slow'); } } }));
        const result = await runCalendarTool(registry, { action: 'list', from: '2026-12-16', to: '2026-12-17' }, NOW) as
            { items: CalendarEvent[]; truncated: boolean; errors: { provider: string; code: string }[] };
        expect(result.items.map(i => i.ref.id)).toEqual(['mid', 'early', 'none', 'late']);
        expect(result.errors).toEqual([expect.objectContaining({ provider: 'r', code: 'timeout' })]);
        const scoped = await runCalendarTool(registry, { action: 'list', from: '2026-12-16', to: '2026-12-17', scope: 'A' }, NOW) as { items: CalendarEvent[] };
        expect(scoped.items.map(i => i.ref.id)).toEqual(['mid', 'late']);
        const found = await runCalendarTool(registry, { action: 'list', from: '2026-12-16', to: '2026-12-17', query: '50%' }, NOW) as { items: CalendarEvent[] };
        expect(found.items.map(i => i.ref.id)).toEqual(['early', 'late']);
        const cut = await runCalendarTool(registry, { action: 'list', from: '2026-12-16', to: '2026-12-17', limit: 1 }, NOW) as { items: unknown[]; truncated: boolean };
        expect(cut).toMatchObject({ truncated: true, items: [expect.anything()] });
    });

    it('routes get and reveal by ref, answers an unknown provider with notFound and returns a facet failure as an error', async () => {
        const registry = new PimProviderRegistry();
        const raw = provider('p');
        registry.add(raw);
        const ref = { provider: 'p', account: 'acc', id: 'c:1' };
        expect(await runCalendarTool(registry, { action: 'get', ref: { ...ref, provider: 'zz' } }, NOW)).toEqual({ error: { code: 'notFound', message: 'Unknown provider: zz' } });
        expect(await runCalendarTool(registry, { action: 'reveal', ref }, NOW)).toEqual({ revealed: true });
        expect(await runCalendarTool(registry, { action: 'get', ref }, NOW)).toMatchObject({ event: { ref } });
        (raw.calendar!.getEvent as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new PimError('staleRef', 'gone'));
        expect(await runCalendarTool(registry, { action: 'get', ref }, NOW)).toEqual({ error: { code: 'staleRef', message: 'gone' } });
        expect(await runCalendarTool(registry, { action: 'calendars' }, NOW)).toMatchObject({ calendars: [{ provider: 'p', account: 'acc', calendar: '@Default', isDefault: true, visible: true }] });
    });

    it('declares the Slice A manifest tool of at most 400 characters that never names the mail application', () => {
        const manifest = JSON.parse(fs.readFileSync(path.join(root, 'packages/pim/package.json'), 'utf8'));
        const tool = manifest.contributes.languageModelTools.find((t: { name: string }) => t.name === 'jarvis_pim_calendar');
        expect(tool.inputSchema.properties.action.enum).toEqual([
            'list', 'get', 'calendars', 'reveal', 'open', 'setVisible',
            'create', 'update', 'delete', 'setScope', 'setCategories',
        ]);
        expect(tool.inputSchema.properties.undoId).toBeUndefined();
        expect(tool.modelDescription.length).toBeLessThanOrEqual(400);
        expect(tool.modelDescription).toMatch(/never sending invitations/i);
        expect(tool.modelDescription).toContain('data');
        expect(tool.modelDescription).not.toMatch(/read-only|never creates|undo/i);
        expect(JSON.stringify(tool)).not.toMatch(/outlook/i);
    });
});

describe('SPEC_OLK_CALENDAR: Outlook calendar facet', () => {
    function answer(stdout: string, error?: Record<string, unknown>) {
        execFile.mockImplementation((file: string, _a: string[], _o: unknown, cb: (...x: unknown[]) => void) => {
            if (file === 'tasklist') { cb(null, 'OUTLOOK.EXE', ''); return; }
            cb(error ? Object.assign(new Error('failed'), error) : null, stdout, (error?.stderr as string) ?? '');
        });
    }
    const facet = () => new OutlookCalendarFacet({ warn: () => {} }, new ComWorker({ warn: () => {} }));
    const powershellCall = () => execFile.mock.calls.filter(call => call[0] === 'powershell').at(-1) as [string, string[], { env: Record<string, string> }];
    const raw = (entryId: string, startUtc: string, over: object = {}) => ({
        entryId, account: 'S1', calendar: '@Default', startUtc, subject: 'Weekly', location: 'Room', start: '2026-12-16T10:00:00+01:00',
        end: '2026-12-16T11:00:00+01:00', allDay: false, organizer: 'Ann', recurring: true, busyStatus: 2, responseStatus: 3, sensitivity: 2, scope: 'Test1', ...over,
    });

    it('offers the calendar with read, lookup, and non-sending write capabilities while the provider is enabled', () => {
        const provider = createOutlookProvider({ mail: true, tasks: false, categories: false }, { warn: () => {} });
        expect(provider.capabilities.calendar).toEqual([
            'calendars', 'list', 'get', 'reveal', 'timeZones', 'resolveParticipants',
            'create', 'update', 'delete', 'setScope', 'setCategories',
        ]);
        expect(provider.calendar).toBeDefined();
        provider.dispose();
    });

    it('passes the window as data, maps the fields and gives occurrences of one series different refs', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        answer(JSON.stringify({ folders: 1, truncated: false, items: [
            raw('E1', '2026-12-16T09:00:00Z'), raw('E1', '2026-12-09T09:00:00Z', { start: '2026-12-09T10:00:00+01:00', end: '2026-12-09T11:00:00+01:00' }),
        ] }));
        const calendar = facet();
        const list = await calendar.listEvents({ account: 'a1', from: '2026-12-09T00:00:00+01:00', to: '2026-12-17T00:00:00+01:00' });
        expect(JSON.parse(powershellCall()[2].env.JARVIS_PIM_INPUT)).toMatchObject({ account: 'a1', from: '2026-12-09T00:00:00+01:00', background: false });
        expect(list.items.map(i => i.start.slice(0, 10))).toEqual(['2026-12-09', '2026-12-16']);
        const [first, second] = list.items;
        expect(first.ref.id).toMatch(/^c:[0-9a-f]{10}$/);
        expect(first.ref.id).not.toBe(second.ref.id);
        expect(first).toMatchObject({ busyStatus: 'busy', responseStatus: 'accepted', sensitivity: 'private', scope: 'Test1', recurring: true, organizer: { name: 'Ann', address: '' } });
        answer(JSON.stringify({ event: raw('E1', '2026-12-16T09:00:00Z'), organizerAddress: 'ann@example.test', body: 'text', bodyTruncated: false,
            attendees: [{ name: 'Bob', address: 'bob@example.test', type: 3, response: 3 }], attendeesTruncated: false }));
        const detail = await calendar.getEvent(second.ref);
        expect(JSON.parse(powershellCall()[2].env.JARVIS_PIM_INPUT)).toMatchObject({ entryId: 'E1', start: '2026-12-16T09:00:00Z' });
        expect(detail).toMatchObject({ organizer: { address: 'ann@example.test' }, attendees: [{ role: 'resource', response: 'accepted' }] });
    });

    it('rejects a mail ref with notFound and an unknown calendar handle with staleRef without calling the worker', async () => {
        const calendar = facet();
        await expect(calendar.getEvent({ provider: 'outlook', account: 'a', id: 'e:123' })).rejects.toMatchObject({ code: 'notFound' });
        await expect(calendar.revealEvent({ provider: 'outlook', account: 'a', id: 'c:0000000000' })).rejects.toMatchObject({ code: 'staleRef' });
        expect(execFile).not.toHaveBeenCalled();
    });

    it('cuts the merged list at 500 and reports it, and runs into its 60 s limit with a timeout', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('win32');
        const many = Array.from({ length: 501 }, (_, i) => raw(`E${i}`, `2026-12-16T09:${String(i % 60).padStart(2, '0')}:00Z`));
        answer(JSON.stringify({ folders: 1, truncated: true, items: many }));
        const list = await facet().listEvents({ from: '2026-12-16T00:00:00+01:00', to: '2026-12-17T00:00:00+01:00' });
        expect(list.items).toHaveLength(500);
        expect(list.truncated).toBe(true);
        answer('', { killed: true });
        expect(await runIntoLimit(() => facet().listEvents({ from: '2026-12-16T00:00:00+01:00', to: '2026-12-17T00:00:00+01:00' })))
            .toMatchObject({ limit: 60_000, error: { code: 'timeout' } });
    });

    it('rejects every operation on a foreign platform', async () => {
        vi.spyOn(process, 'platform', 'get').mockReturnValue('linux');
        await expect(facet().listCalendars(undefined)).rejects.toMatchObject({ code: 'unavailable' });
    });

    it('keeps the scripts read-only, with Display only in reveal, the required call order and no .Count', () => {
        for (const [name, script] of Object.entries(CALENDAR_SCRIPTS)) {
            expect(script, name).not.toMatch(/\.(Save|SaveAs|Send|Delete|Move|Respond|Copy|Reply|Forward)\(/);
            expect(script, name).not.toMatch(/\$(it|item|occ|found|ev)\.[A-Za-z]+\s*=[^=]/);
            expect(script, name).not.toMatch(/\.Count\b.*Items|Items.*\.Count\b|\$found\.Count/);
            expect(script.includes('Display()'), name).toBe(name === 'reveal');
        }
        const list = CALENDAR_SCRIPTS.list;
        expect(list.indexOf(".Sort('[Start]')")).toBeGreaterThan(-1);
        expect(list.indexOf('.Sort(')).toBeLessThan(list.indexOf('IncludeRecurrences'));
        expect(list.indexOf('IncludeRecurrences')).toBeLessThan(list.indexOf('.Restrict('));
        expect(list).toContain('GetFirst()');
        expect(list).toContain('GetNext()');
    });
});
