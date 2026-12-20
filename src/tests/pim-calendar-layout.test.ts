// Verifies: SPEC_PIM_CALENDARLAYOUT AC-1..AC-12
import { describe, expect, it } from 'vitest';
import {
    allDayBars, blockBox, cardLevel, categoryColor, contrastRatio, daySegments, entryCounts,
    eventColor, hourRange, isoWeek, layoutColumns, marks, matchesFilter, miniMonth, monthCells,
    NEUTRAL_COLOR, quickActors, rangeTitle, rangeToLoad, scheduleLanes, step, visibleDays,
    zoneLabels, zoneOffset, type LayoutEvent,
} from '../../packages/pim/webview/calendarLayout';

function ev(over: Partial<LayoutEvent> = {}): LayoutEvent {
    return {
        ref: { provider: 'p', account: 'a', id: 'e1' },
        calendar: '@Default',
        subject: 'Meeting',
        start: '2026-12-15T09:00:00+01:00',
        end: '2026-12-15T10:00:00+01:00',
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

function localIso(year: number, month: number, day: number, hour: number, minute: number): string {
    const dt = new Date(year, month - 1, day, hour, minute, 0, 0);
    const pad = (n: number): string => n < 10 ? `0${n}` : String(n);
    const offset = -dt.getTimezoneOffset();
    const sign = offset < 0 ? '-' : '+';
    return `${year}-${pad(month)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00${sign}${pad(Math.floor(Math.abs(offset) / 60))}:${pad(Math.abs(offset) % 60)}`;
}

describe('SPEC_PIM_CALENDARLAYOUT (K146 revision)', () => {
    it('AC-1: visibleDays covers day, workweek, week, and 35/42-day month grids', () => {
        expect(visibleDays('workweek', '2026-12-20')).toEqual([
            '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18',
        ]);
        expect(visibleDays('week', '2026-12-16')).toEqual([
            '2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20',
        ]);
        expect(visibleDays('day', '2026-12-20')).toEqual(['2026-12-20']);
        const dec = visibleDays('month', '2026-12-16');
        expect(dec).toHaveLength(35);
        expect(dec[0]).toBe('2026-11-30');
        expect(dec[dec.length - 1]).toBe('2027-01-03');
        const aug = visibleDays('month', '2026-08-10');
        expect(aug).toHaveLength(42);
        expect(aug[0]).toBe('2026-07-27');
        expect(aug[aug.length - 1]).toBe('2026-09-06');
    });

    it('AC-2: step and rangeToLoad handle day, week, and month boundaries', () => {
        expect(step('workweek', '2026-12-30', 1)).toBe('2027-01-06');
        expect(step('day', '2026-12-31', 1)).toBe('2027-01-01');
        expect(step('month', '2026-12-16', 1)).toBe('2027-01-01');
        expect(step('month', '2027-01-01', -1)).toBe('2026-12-01');
        expect(rangeToLoad('workweek', '2026-12-16')).toEqual({ from: '2026-12-14', to: '2026-12-19' });
        expect(rangeTitle('month', visibleDays('month', '2026-12-16'), 'en-US')).toBe('December 2026');
    });

    it('AC-3: isoWeek and miniMonth compute ISO 8601 week numbers accurately', () => {
        expect(isoWeek('2026-12-31')).toEqual({ year: 2026, week: 53 });
        expect(isoWeek('2027-01-01')).toEqual({ year: 2026, week: 53 });
        expect(isoWeek('2026-12-14')).toEqual({ year: 2026, week: 51 });
        const mini = miniMonth(2026, 11); // December 2026 (0-based 11)
        expect(mini).toHaveLength(6);
        expect(mini[0][0]).toMatchObject({ date: '2026-11-30', week: 49, inMonth: false });
    });

    it('AC-4: layoutColumns clusters overlapping events and reuses freed columns', () => {
        const segs = [
            { event: ev({ ref: { provider: 'p', account: 'a', id: '1' } }), startMin: 540, endMin: 630 },
            { event: ev({ ref: { provider: 'p', account: 'a', id: '2' } }), startMin: 570, endMin: 600 },
            { event: ev({ ref: { provider: 'p', account: 'a', id: '3' } }), startMin: 600, endMin: 660 },
            { event: ev({ ref: { provider: 'p', account: 'a', id: '4' } }), startMin: 840, endMin: 900 },
        ];
        const byId = new Map(layoutColumns(segs).map(i => [i.segment.event.ref.id, i]));
        expect(byId.get('1')).toMatchObject({ column: 0, columns: 2 });
        expect(byId.get('2')).toMatchObject({ column: 1, columns: 2 });
        expect(byId.get('3')).toMatchObject({ column: 1, columns: 2 });
        expect(byId.get('4')).toMatchObject({ column: 0, columns: 1 });
    });

    it('AC-5: daySegments clips overnight events to local midnight', () => {
        const overnight = ev({ start: localIso(2026, 12, 15, 22, 0), end: localIso(2026, 12, 16, 2, 0) });
        expect(daySegments([overnight], '2026-12-15')).toMatchObject([{ startMin: 1320, endMin: 1440 }]);
        expect(daySegments([overnight], '2026-12-16')).toMatchObject([{ startMin: 0, endMin: 120 }]);
        expect(daySegments([overnight], '2026-12-17')).toEqual([]);
        const instant = ev({ start: localIso(2026, 12, 15, 9, 0), end: localIso(2026, 12, 15, 9, 0) });
        expect(blockBox(daySegments([instant], '2026-12-15')[0], 7).height).toBe(20);
    });

    it('AC-6: allDayBars clips [start, end) exclusively and stacks lanes', () => {
        const days = visibleDays('workweek', '2026-12-14');
        const e1 = ev({ ref: { provider: 'p', account: 'a', id: '1' }, allDay: true, start: '2026-12-17', end: '2026-12-19' });
        const e2 = ev({ ref: { provider: 'p', account: 'a', id: '2' }, allDay: true, start: '2026-12-10', end: '2026-12-16' });
        const e3 = ev({ ref: { provider: 'p', account: 'a', id: '3' }, allDay: true, start: '2026-12-15', end: '2026-12-18' });
        const byId = new Map(allDayBars([e1, e2, e3], days).map(b => [b.event.ref.id, b]));
        expect(byId.get('1')).toMatchObject({ startCol: 3, endCol: 4 });
        expect(byId.get('2')).toMatchObject({ startCol: 0, endCol: 1, lane: 0 });
        expect(byId.get('3')).toMatchObject({ startCol: 1, endCol: 3, lane: 1 });
    });

    it('AC-7: hourRange and cardLevel thresholds', () => {
        expect(hourRange([{ event: ev(), startMin: 480, endMin: 1080 }])).toEqual([7, 21]);
        expect(hourRange([{ event: ev(), startMin: 315, endMin: 1330 }])).toEqual([5, 23]);
        expect(cardLevel(40)).toEqual({ sub: true, meta: false });
        expect(cardLevel(50)).toEqual({ sub: true, meta: true });
    });

    it('AC-8: monthCells caps at 4 with all-day first; scheduleLanes excludes all-day-only Actors and stacks overlaps', () => {
        const events = [
            ev({ ref: { provider: 'p', account: 'a', id: 't1' }, start: localIso(2026, 12, 15, 9, 0), end: localIso(2026, 12, 15, 10, 0), scope: 'Beta' }),
            ev({ ref: { provider: 'p', account: 'a', id: 't2' }, start: localIso(2026, 12, 15, 9, 30), end: localIso(2026, 12, 15, 10, 30), scope: 'Beta' }),
            ev({ ref: { provider: 'p', account: 'a', id: 't3' }, start: localIso(2026, 12, 15, 11, 0), end: localIso(2026, 12, 15, 12, 0) }),
            ev({ ref: { provider: 'p', account: 'a', id: 't4' }, start: localIso(2026, 12, 15, 13, 0), end: localIso(2026, 12, 15, 14, 0) }),
            ev({ ref: { provider: 'p', account: 'a', id: 't5' }, start: localIso(2026, 12, 15, 15, 0), end: localIso(2026, 12, 15, 16, 0) }),
            ev({ ref: { provider: 'p', account: 'a', id: 'ad' }, allDay: true, start: '2026-12-15', end: '2026-12-16', scope: 'AllDayOnly' }),
        ];
        const [cell] = monthCells(events, ['2026-12-15']);
        expect(cell.shown).toHaveLength(4);
        expect(cell.more).toBe(2);
        expect(cell.shown[0].ref.id).toBe('ad');

        const lanes = scheduleLanes(events, ['2026-12-15']);
        expect(lanes.map(l => l.scope)).toEqual(['Beta', '']);
        expect(lanes[0].byDay[0].map(b => b.row)).toEqual([0, 1]);
    });

    it('AC-9: matchesFilter ignores * scope categories (keeps legacy Jarvis:), supports Uncategorized and quickActors', () => {
        const tagged = ev({ categories: ['Customer', '* Test1'], scope: 'Test1' });
        const legacy = ev({ categories: ['Jarvis: Test1'], scope: undefined });
        const empty = ev({ categories: [], scope: undefined });
        expect(matchesFilter(tagged, { categories: new Set(['customer']), actors: null, text: '' })).toBe(true);
        expect(matchesFilter(tagged, { categories: null, actors: new Set(['Test1']), text: '' })).toBe(true);
        expect(matchesFilter(tagged, { categories: null, actors: null, text: 'cust' })).toBe(true);
        expect(matchesFilter(tagged, { categories: new Set(['workshop']), actors: null, text: '' })).toBe(false);
        expect(matchesFilter(legacy, { categories: new Set(['jarvis: test1']), actors: null, text: '' })).toBe(true);
        expect(matchesFilter(empty, { categories: new Set(['']), actors: null, text: '' })).toBe(true);
        expect(matchesFilter(tagged, { categories: new Set(['']), actors: null, text: '' })).toBe(false);

        const counts = entryCounts([tagged, ev({ scope: 'A' }), ev({ scope: 'B' }), ev({ scope: 'C' }), ev({ scope: 'D' }), ev({ scope: 'E' }), ev({ scope: 'F' })], e => [e.scope ?? '']);
        const quick = quickActors(counts, ['E', 'C']);
        expect(quick).toHaveLength(6);
        expect(quick.slice(0, 2)).toEqual(['E', 'C']);
    });

    it('AC-10: eventColor ignores * scope categories and all 25 Outlook colours have WCAG >= 4.5 contrast', () => {
        const map = new Map<string, number>([['* test1', 1], ['customer', 8]]);
        expect(eventColor({ categories: ['* Test1', 'Customer'] }, map)).toEqual(categoryColor(8));
        expect(eventColor({ categories: ['* Test1'] }, map)).toEqual(NEUTRAL_COLOR);
        expect(eventColor({ categories: [] }, map)).toEqual(NEUTRAL_COLOR);
        for (let c = 1; c <= 25; c++) {
            const entry = categoryColor(c);
            expect(contrastRatio(entry.bg, entry.text), `color ${c}`).toBeGreaterThanOrEqual(4.5);
        }
    });

    it('AC-11: marks orders online, attachment, lock, recurring, availability, declined', () => {
        expect(marks({
            onlineMeeting: true,
            hasAttachments: false,
            sensitivity: 'private',
            recurring: true,
            busyStatus: 'tentative',
            responseStatus: 'declined',
        })).toEqual(['online', 'lock', 'recurring', 'tentative', 'declined']);
    });

    it('AC-12: zoneLabels and zoneOffset compute DST-aware cross-zone hour labels', () => {
        const ny = zoneLabels('America/New_York', '2026-12-16', 9, 10);
        const kolkata = zoneLabels('Asia/Kolkata', '2026-12-16', 9, 10);
        const tokyo = zoneLabels('Asia/Tokyo', '2026-12-16', 20, 21);
        expect(ny[0]).toMatchObject({ hour: 9, label: '03:00', dayDelta: 0 });
        expect(kolkata[0]).toMatchObject({ hour: 9, label: '13:30', dayDelta: 0 });
        expect(tokyo[0]).toMatchObject({ hour: 20, label: '04:00', dayDelta: 1 });
        expect(zoneOffset('Asia/Kolkata', '2026-12-16')).toBe('UTC+5:30');
    });
});
