// Implementation: SPEC_PIM_CALENDARLAYOUT
// Requirements: REQ_PIM_CALENDARVIEW
// Pure layout helpers without DOM or vscode imports so Vitest can test them directly.

export const HOUR_PX = 54;
export const DEFAULT_FIRST_HOUR = 7;
export const DEFAULT_LAST_HOUR = 21;
export const WORK_FIRST_HOUR = 8;
export const WORK_LAST_HOUR = 18;
export const SCHEDULE_FIRST_HOUR = 8;
export const SCHEDULE_LAST_HOUR = 20;
export const MIN_BLOCK_PX = 20;
export const MONTH_MAX_PILLS = 4;
export const QUICK_PILLS = 6;
export const MAX_EXTRA_ZONES = 3;
export const COLOR_COUNT = 12;
export const NEUTRAL_COLOR_INDEX = 8;

export type ViewMode = 'day' | 'workweek' | 'week' | 'month' | 'schedule';
export type EventMark = 'online' | 'attachment' | 'lock' | 'recurring' | 'busy' | 'tentative' | 'free' | 'oof' | 'declined';

export interface ZoneEntry {
    id: string;
    label: string;
    city: string;
}

/** Prototype's ten time zones with IANA ids. */
export const ZONE_CATALOG: readonly ZoneEntry[] = [
    { id: 'Europe/Berlin', label: 'CET/CEST', city: 'Berlin' },
    { id: 'UTC', label: 'UTC', city: 'UTC' },
    { id: 'America/New_York', label: 'ET', city: 'New York' },
    { id: 'America/Chicago', label: 'CT', city: 'Chicago' },
    { id: 'America/Los_Angeles', label: 'PT', city: 'Los Angeles' },
    { id: 'Asia/Tokyo', label: 'JST', city: 'Tokyo' },
    { id: 'Asia/Shanghai', label: 'CST', city: 'Shanghai' },
    { id: 'Asia/Kolkata', label: 'IST', city: 'Kolkata' },
    { id: 'Asia/Singapore', label: 'SGT', city: 'Singapore' },
    { id: 'Australia/Sydney', label: 'AET', city: 'Sydney' },
];

export interface ScopeColor {
    bg: string;
    text: string;
    stripe: string;
}

/** Neutral entry for uncategorized / unknown Outlook category colour numbers. */
export const NEUTRAL_COLOR: ScopeColor = { bg: '#475569', text: '#ffffff', stripe: '#cbd5e1' };

/** Outlook OlCategoryColor 1..25 (red .. dark maroon) mapped to hex with WCAG >= 4.5 text contrast. */
const OUTLOOK_CATEGORY_HEX: readonly { bg: string; stripe: string }[] = [
    { bg: '#e74856', stripe: '#ffb3b8' }, // 1: red
    { bg: '#ff8c00', stripe: '#ffd199' }, // 2: orange
    { bg: '#f7b267', stripe: '#fde2c4' }, // 3: peach
    { bg: '#fff100', stripe: '#fef9b3' }, // 4: yellow
    { bg: '#16c60c', stripe: '#a6f2a2' }, // 5: green
    { bg: '#00b7c3', stripe: '#99e9ee' }, // 6: teal
    { bg: '#8cbd18', stripe: '#d6ec9e' }, // 7: olive
    { bg: '#0078d4', stripe: '#8cc6f2' }, // 8: blue
    { bg: '#886ce4', stripe: '#d0c4f5' }, // 9: purple
    { bg: '#b4009e', stripe: '#eba6e2' }, // 10: maroon
    { bg: '#567c73', stripe: '#b8ccc7' }, // 11: steel
    { bg: '#2f4858', stripe: '#9eb2bf' }, // 12: dark steel
    { bg: '#8a8886', stripe: '#d1cfce' }, // 13: gray
    { bg: '#484644', stripe: '#b3b0ad' }, // 14: dark gray
    { bg: '#1f1f1f', stripe: '#8a8a8a' }, // 15: black
    { bg: '#a4262c', stripe: '#e5a3a6' }, // 16: dark red
    { bg: '#ca5010', stripe: '#f2bfa4' }, // 17: dark orange
    { bg: '#986f0b', stripe: '#e6d3a3' }, // 18: dark peach
    { bg: '#8a7a00', stripe: '#dfd699' }, // 19: dark yellow
    { bg: '#107c10', stripe: '#99cc99' }, // 20: dark green
    { bg: '#038387', stripe: '#98ced0' }, // 21: dark teal
    { bg: '#498205', stripe: '#b7d494' }, // 22: dark olive
    { bg: '#004578', stripe: '#8cb3d1' }, // 23: dark blue
    { bg: '#5c2d91', stripe: '#bfa3de' }, // 24: dark purple
    { bg: '#6e0811', stripe: '#d9999f' }, // 25: dark maroon
];

function linearChannel(hexByte: number): number {
    const s = hexByte / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
    const clean = hex.replace('#', '');
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return 0.2126 * linearChannel(r) + 0.7152 * linearChannel(g) + 0.0722 * linearChannel(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
    const l1 = relativeLuminance(hexA);
    const l2 = relativeLuminance(hexB);
    const lighter = Math.max(l1, l2);
    const darker = Math.min(l1, l2);
    return (lighter + 0.05) / (darker + 0.05);
}

function bestTextColor(bg: string): '#000000' | '#ffffff' {
    return contrastRatio(bg, '#000000') >= contrastRatio(bg, '#ffffff') ? '#000000' : '#ffffff';
}

export function categoryColor(color: number): ScopeColor {
    if (!Number.isInteger(color) || color < 1 || color > OUTLOOK_CATEGORY_HEX.length) {
        return NEUTRAL_COLOR;
    }
    const entry = OUTLOOK_CATEGORY_HEX[color - 1];
    return { bg: entry.bg, text: bestTextColor(entry.bg), stripe: entry.stripe };
}

/** Exact 12-entry palette from the approved calendar prototype (blue .. coral); index 8 (slate) is neutral. */
export const SCOPE_COLORS: readonly ScopeColor[] = [
    { bg: '#0e5a9c', text: '#ffffff', stripe: '#4fc3f7' }, // 0: blue
    { bg: '#217a43', text: '#ffffff', stripe: '#6ee7b7' }, // 1: green
    { bg: '#9b1c2c', text: '#ffffff', stripe: '#fca5a5' }, // 2: red
    { bg: '#c7b200', text: '#141414', stripe: '#fef08a' }, // 3: yellow
    { bg: '#9c1f63', text: '#ffffff', stripe: '#f9a8d4' }, // 4: pink
    { bg: '#6d59a8', text: '#ffffff', stripe: '#d8b4fe' }, // 5: purple
    { bg: '#156f73', text: '#ffffff', stripe: '#67e8f9' }, // 6: teal
    { bg: '#b85d19', text: '#ffffff', stripe: '#fdba74' }, // 7: orange
    { bg: '#475569', text: '#ffffff', stripe: '#cbd5e1' }, // 8: slate (neutral)
    { bg: '#4338ca', text: '#ffffff', stripe: '#a5b4fc' }, // 9: indigo
    { bg: '#4d7c0f', text: '#ffffff', stripe: '#bef264' }, // 10: lime
    { bg: '#be123c', text: '#ffffff', stripe: '#fda4af' }, // 11: coral
];

const NON_NEUTRAL_COLORS: readonly ScopeColor[] = SCOPE_COLORS.filter((_, index) => index !== NEUTRAL_COLOR_INDEX);

export interface LayoutEvent {
    ref: { provider: string; account: string; id: string };
    calendar: string;
    subject: string;
    start: string;
    end: string;
    allDay: boolean;
    location: string;
    organizer: { name: string; address: string } | null;
    recurring: boolean;
    busyStatus: 'free' | 'tentative' | 'busy' | 'outOfOffice' | 'workingElsewhere';
    responseStatus: 'none' | 'organized' | 'tentative' | 'accepted' | 'declined' | 'notResponded';
    sensitivity: 'normal' | 'personal' | 'private' | 'confidential';
    scope?: string;
    categories?: string[];
    onlineMeeting?: boolean;
    hasAttachments?: boolean;
    attendees?: string[];
    reminderMinutes?: number | null;
    meetingStatus?: 'nonMeeting' | 'meeting' | 'received' | 'canceled' | 'receivedAndCanceled';
    hasParticipants?: boolean;
    lastModified?: string;
}

/** Pure Q3-1 body-preservation rule: include `body` in an edit patch only when loaded, non-truncated, and actually modified. */
export function shouldIncludeBodyPatch(draft: {
    bodyLoaded: boolean;
    bodyTruncated: boolean;
    body: string;
    initialBody: string;
}): boolean {
    return draft.bodyLoaded && !draft.bodyTruncated && draft.body !== draft.initialBody;
}

export interface AllDayBar<E extends LayoutEvent = LayoutEvent> {
    event: E;
    startCol: number;
    endCol: number; // inclusive column index in `days`
    lane: number;
}

export interface DaySegment<E extends LayoutEvent = LayoutEvent> {
    event: E;
    startMin: number;
    endMin: number;
}

export interface LayoutColumn<E extends LayoutEvent = LayoutEvent> {
    segment: DaySegment<E>;
    column: number;
    columns: number;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function pad2(n: number): string {
    return n < 10 ? `0${n}` : String(n);
}

export function formatDate(year: number, month: number, day: number): string {
    return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function parseDate(value: string): { year: number; month: number; day: number } {
    const [y, m, d] = value.split('-').map(Number);
    return { year: y, month: m, day: d };
}

export function isRealDate(value: string): boolean {
    if (!DATE_RE.test(value)) { return false; }
    const { year, month, day } = parseDate(value);
    const dt = new Date(year, month - 1, day);
    return dt.getFullYear() === year && dt.getMonth() === month - 1 && dt.getDate() === day;
}

export function todayLocal(now: Date = new Date()): string {
    return formatDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
}

function addDays(value: string, delta: number): string {
    const { year, month, day } = parseDate(value);
    const dt = new Date(year, month - 1, day + delta);
    return formatDate(dt.getFullYear(), dt.getMonth() + 1, dt.getDate());
}

/** Local days shown per view (Sunday belongs to the week ending on it). */
export function visibleDays(view: ViewMode, selected: string): string[] {
    if (view === 'day') { return [selected]; }
    const { year, month, day } = parseDate(selected);
    if (view === 'month') {
        const firstOfMonth = formatDate(year, month, 1);
        const firstDt = new Date(year, month - 1, 1);
        const dow = firstDt.getDay();
        const startOffset = dow === 0 ? -6 : 1 - dow;
        const gridStart = addDays(firstOfMonth, startOffset);
        const lastDt = new Date(year, month, 0);
        const lastOfMonth = formatDate(year, month, lastDt.getDate());
        const lastDow = lastDt.getDay();
        const endOffset = lastDow === 0 ? 0 : 7 - lastDow;
        const gridEnd = addDays(lastOfMonth, endOffset);
        const days: string[] = [];
        for (let cur = gridStart; cur <= gridEnd; cur = addDays(cur, 1)) {
            days.push(cur);
        }
        return days;
    }
    const dt = new Date(year, month - 1, day);
    const dow = dt.getDay();
    const offsetToMonday = dow === 0 ? -6 : 1 - dow;
    const monday = addDays(selected, offsetToMonday);
    const count = view === 'week' ? 7 : 5;
    return Array.from({ length: count }, (_, i) => addDays(monday, i));
}

export function rangeToLoad(view: ViewMode, selected: string): { from: string; to: string } {
    const days = visibleDays(view, selected);
    return { from: days[0], to: addDays(days[days.length - 1], 1) };
}

/** Moves by 1 day (Day), 1 month to the 1st (Month), or 7 days (other views) using calendar arithmetic. */
export function step(view: ViewMode, selected: string, direction: 1 | -1): string {
    if (view === 'month') {
        const { year, month } = parseDate(selected);
        const dt = new Date(year, month - 1 + direction, 1);
        return formatDate(dt.getFullYear(), dt.getMonth() + 1, 1);
    }
    const delta = (view === 'day' ? 1 : 7) * direction;
    return addDays(selected, delta);
}

export function isoWeek(dateStr: string): { year: number; week: number } {
    const { year, month, day } = parseDate(dateStr);
    const dt = new Date(Date.UTC(year, month - 1, day));
    const dayNum = dt.getUTCDay() || 7;
    dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
    const isoYear = dt.getUTCFullYear();
    const yearStart = new Date(Date.UTC(isoYear, 0, 1));
    const week = Math.ceil((((dt.getTime() - yearStart.getTime()) / 86_400_000) + 1) / 7);
    return { year: isoYear, week };
}

export interface MiniMonthCell {
    date: string;
    inMonth: boolean;
    week: number;
}

/** Six rows of seven Monday-first days for a given year and 0-based month index. */
export function miniMonth(year: number, monthIndex: number): MiniMonthCell[][] {
    const first = new Date(year, monthIndex, 1);
    const dow = first.getDay();
    const offset = dow === 0 ? -6 : 1 - dow;
    let cur = addDays(formatDate(year, monthIndex + 1, 1), offset);
    const rows: MiniMonthCell[][] = [];
    for (let r = 0; r < 6; r++) {
        const row: MiniMonthCell[] = [];
        for (let c = 0; c < 7; c++) {
            const { month } = parseDate(cur);
            row.push({ date: cur, inMonth: month - 1 === monthIndex, week: isoWeek(cur).week });
            cur = addDays(cur, 1);
        }
        rows.push(row);
    }
    return rows;
}

export function dayHasEvents(events: readonly LayoutEvent[], date: string): boolean {
    const nextDay = addDays(date, 1);
    return events.some(ev => {
        if (ev.allDay) {
            const s = ev.start.slice(0, 10);
            const e = ev.end.slice(0, 10);
            return s <= date && e > date;
        }
        const { year, month, day } = parseDate(date);
        const dayStart = new Date(year, month - 1, day, 0, 0, 0, 0).getTime();
        const { year: ny, month: nm, day: nd } = parseDate(nextDay);
        const dayEnd = new Date(ny, nm - 1, nd, 0, 0, 0, 0).getTime();
        const s = Date.parse(ev.start);
        const e = Date.parse(ev.end);
        if (Number.isNaN(s) || Number.isNaN(e)) { return false; }
        return e > s ? (s < dayEnd && e > dayStart) : (s >= dayStart && s < dayEnd);
    });
}

export function rangeTitle(view: ViewMode, days: readonly string[], locale = 'en-US'): string {
    if (days.length === 0) { return ''; }
    const toDate = (s: string): Date => {
        const { year, month, day } = parseDate(s);
        return new Date(year, month - 1, day);
    };
    if (view === 'month') {
        const mid = days[Math.min(14, days.length - 1)];
        return new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' }).format(toDate(mid));
    }
    if (view === 'day' || days.length === 1) {
        return new Intl.DateTimeFormat(locale, {
            weekday: 'long', month: 'long', day: 'numeric', year: 'numeric',
        }).format(toDate(days[0]));
    }
    const first = toDate(days[0]);
    const last = toDate(days[days.length - 1]);
    const sameYear = first.getFullYear() === last.getFullYear();
    const sameMonth = sameYear && first.getMonth() === last.getMonth();
    if (sameMonth) {
        const month = new Intl.DateTimeFormat(locale, { month: 'long' }).format(first);
        return `${month} ${first.getDate()} – ${last.getDate()}, ${last.getFullYear()}`;
    }
    const shortFmt = new Intl.DateTimeFormat(locale, { month: 'short', day: 'numeric' });
    return `${shortFmt.format(first)} – ${shortFmt.format(last)}, ${last.getFullYear()}`;
}

/** Places all-day events overlapping `days` (`[start, end)` exclusive) into non-overlapping horizontal lanes. */
export function allDayBars<E extends LayoutEvent>(events: readonly E[], days: readonly string[]): AllDayBar<E>[] {
    if (days.length === 0) { return []; }
    const firstDay = days[0];
    const lastDay = days[days.length - 1];
    const clipped: Omit<AllDayBar<E>, 'lane'>[] = [];
    for (const event of events) {
        if (!event.allDay) { continue; }
        const startStr = event.start.slice(0, 10);
        const endStr = event.end.slice(0, 10);
        if (endStr <= firstDay || startStr > lastDay) { continue; }
        let startCol = 0;
        while (startCol < days.length && days[startCol] < startStr) { startCol++; }
        let endCol = days.length - 1;
        while (endCol >= 0 && days[endCol] >= endStr) { endCol--; }
        if (startCol <= endCol && startCol < days.length) {
            clipped.push({ event, startCol, endCol });
        }
    }
    clipped.sort((a, b) => a.startCol - b.startCol || (b.endCol - b.startCol) - (a.endCol - a.startCol) || a.event.subject.localeCompare(b.event.subject));
    const laneEnds: number[] = [];
    return clipped.map(bar => {
        let lane = laneEnds.findIndex(end => end < bar.startCol);
        if (lane === -1) {
            lane = laneEnds.length;
            laneEnds.push(bar.endCol);
        } else {
            laneEnds[lane] = bar.endCol;
        }
        return { ...bar, lane };
    });
}

/** Clips timed events touching local `day` to minutes `[0, 1440]`. */
export function daySegments<E extends LayoutEvent>(events: readonly E[], day: string): DaySegment<E>[] {
    const { year, month, day: d } = parseDate(day);
    const dayStart = new Date(year, month - 1, d, 0, 0, 0, 0).getTime();
    const dayEnd = new Date(year, month - 1, d + 1, 0, 0, 0, 0).getTime();
    const result: DaySegment<E>[] = [];
    for (const event of events) {
        if (event.allDay) { continue; }
        const s = Date.parse(event.start);
        const e = Date.parse(event.end);
        if (Number.isNaN(s) || Number.isNaN(e)) { continue; }
        if (e <= s) {
            if (s >= dayStart && s < dayEnd) {
                const startMin = Math.max(0, Math.min(1440, (s - dayStart) / 60_000));
                result.push({ event, startMin, endMin: startMin });
            }
            continue;
        }
        if (e <= dayStart || s >= dayEnd) { continue; }
        const startMin = Math.max(0, (s - dayStart) / 60_000);
        const endMin = Math.min(1440, (e - dayStart) / 60_000);
        result.push({ event, startMin, endMin });
    }
    return result;
}

/** Prototype cluster/column algorithm for overlapping timed events. */
export function layoutColumns<E extends LayoutEvent>(segments: readonly DaySegment<E>[]): LayoutColumn<E>[] {
    const sorted = [...segments].sort((a, b) => a.startMin - b.startMin || (b.endMin - b.startMin) - (a.endMin - a.startMin));
    const result: LayoutColumn<E>[] = [];
    let cluster: DaySegment<E>[] = [];
    let clusterEnd = -Infinity;

    const flush = (): void => {
        if (cluster.length === 0) { return; }
        const colEnds: number[] = [];
        const placed: { segment: DaySegment<E>; column: number }[] = [];
        for (const segment of cluster) {
            let col = colEnds.findIndex(end => end <= segment.startMin);
            if (col === -1) {
                col = colEnds.length;
                colEnds.push(segment.endMin);
            } else {
                colEnds[col] = segment.endMin;
            }
            placed.push({ segment, column: col });
        }
        const columns = colEnds.length;
        for (const item of placed) {
            result.push({ segment: item.segment, column: item.column, columns });
        }
        cluster = [];
        clusterEnd = -Infinity;
    };

    for (const seg of sorted) {
        if (cluster.length > 0 && seg.startMin >= clusterEnd) {
            flush();
        }
        cluster.push(seg);
        const effectiveEnd = seg.endMin > seg.startMin ? seg.endMin : seg.startMin + 1;
        if (effectiveEnd > clusterEnd) { clusterEnd = effectiveEnd; }
    }
    flush();
    return result;
}

export function hourRange(allSegments: readonly DaySegment[]): [number, number] {
    let first = DEFAULT_FIRST_HOUR;
    let last = DEFAULT_LAST_HOUR;
    for (const seg of allSegments) {
        first = Math.min(first, Math.floor(seg.startMin / 60));
        last = Math.max(last, Math.ceil(seg.endMin / 60));
    }
    return [Math.max(0, first), Math.min(24, last)];
}

export function blockBox(segment: DaySegment, firstHour: number): { top: number; height: number } {
    const top = (segment.startMin / 60 - firstHour) * HOUR_PX;
    const height = Math.max(MIN_BLOCK_PX, ((segment.endMin - segment.startMin) / 60) * HOUR_PX - 2);
    return { top, height };
}

export function cardLevel(height: number): { sub: boolean; meta: boolean } {
    return { sub: height >= 36, meta: height >= 46 };
}

export interface MonthCell<E extends LayoutEvent = LayoutEvent> {
    date: string;
    shown: E[];
    more: number;
}

export function monthCells<E extends LayoutEvent>(events: readonly E[], days: readonly string[]): MonthCell<E>[] {
    return days.map(date => {
        const allDay = events.filter(ev => ev.allDay && ev.start.slice(0, 10) <= date && ev.end.slice(0, 10) > date);
        const timed = events
            .filter(ev => !ev.allDay && ev.start.slice(0, 10) === date)
            .sort((a, b) => Date.parse(a.start) - Date.parse(b.start) || a.subject.localeCompare(b.subject));
        const combined = [...allDay, ...timed];
        return {
            date,
            shown: combined.slice(0, MONTH_MAX_PILLS),
            more: Math.max(0, combined.length - MONTH_MAX_PILLS),
        };
    });
}

export interface ScheduleBar<E extends LayoutEvent = LayoutEvent> {
    event: E;
    left: number;   // percent 0..100
    width: number;  // percent >= 10
    row: number;
}

export interface ScheduleLane<E extends LayoutEvent = LayoutEvent> {
    scope: string;  // '' for Unassigned
    byDay: ScheduleBar<E>[][];
}

export function scheduleLanes<E extends LayoutEvent>(events: readonly E[], days: readonly string[]): ScheduleLane<E>[] {
    const minMin = SCHEDULE_FIRST_HOUR * 60;
    const maxMin = SCHEDULE_LAST_HOUR * 60;
    const span = maxMin - minMin;
    const timedEvents = events.filter(ev => !ev.allDay);
    const scopeSet = new Set<string>();
    for (const day of days) {
        for (const seg of daySegments(timedEvents, day)) {
            scopeSet.add(seg.event.scope ?? '');
        }
    }
    const scopes = [...scopeSet].sort((a, b) => {
        if (a === '' && b !== '') { return 1; }
        if (b === '' && a !== '') { return -1; }
        return a.localeCompare(b);
    });
    return scopes.map(scope => {
        const laneEvents = timedEvents.filter(ev => (ev.scope ?? '') === scope);
        const byDay = days.map(day => {
            const segs = daySegments(laneEvents, day)
                .map(seg => {
                    const start = Math.max(minMin, seg.startMin);
                    const end = Math.min(maxMin, Math.max(start, seg.endMin));
                    if (seg.endMin <= minMin || seg.startMin >= maxMin) { return undefined; }
                    const left = ((start - minMin) / span) * 100;
                    const width = Math.max(10, Math.min(100 - left, ((end - start) / span) * 100));
                    return { event: seg.event, start, end, left, width };
                })
                .filter((b): b is NonNullable<typeof b> => b !== undefined)
                .sort((a, b) => a.left - b.left || b.width - a.width);
            const rowEnds: number[] = [];
            return segs.map(bar => {
                let row = rowEnds.findIndex(end => end <= bar.left);
                if (row === -1) {
                    row = rowEnds.length;
                    rowEnds.push(bar.left + bar.width);
                } else {
                    rowEnds[row] = bar.left + bar.width;
                }
                return { event: bar.event, left: bar.left, width: bar.width, row };
            });
        });
        return { scope, byDay };
    });
}

export const SCOPE_CATEGORY_PREFIX = '* ';

export function isScopeCategory(name: string): boolean {
    return name.startsWith(SCOPE_CATEGORY_PREFIX);
}

export function categoriesOf(event: Pick<LayoutEvent, 'categories'>): string[] {
    return (event.categories ?? []).filter(c => !isScopeCategory(c));
}

export function categoryKey(name: string): string {
    return name.toLowerCase();
}

export interface CalendarFilter {
    categories: Set<string> | null;
    actors: Set<string> | null;
    text: string;
}

export function matchesFilter(event: LayoutEvent, filter: CalendarFilter): boolean {
    const cats = categoriesOf(event);
    if (filter.categories !== null) {
        const hit = cats.length === 0
            ? filter.categories.has('')
            : cats.some(c => filter.categories!.has(categoryKey(c)));
        if (!hit) { return false; }
    }
    if (filter.actors !== null) {
        const key = event.scope ?? '';
        if (!filter.actors.has(key)) { return false; }
    }
    const q = filter.text.trim().toLowerCase();
    if (q) {
        const hay = [
            event.subject,
            event.location,
            ...(event.attendees ?? []),
            ...cats,
            event.scope ?? '',
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) { return false; }
    }
    return true;
}

export function entryCounts<E extends LayoutEvent>(events: readonly E[], keyOf: (ev: E) => string[]): Map<string, number> {
    const counts = new Map<string, number>();
    for (const ev of events) {
        for (const key of new Set(keyOf(ev))) {
            counts.set(key, (counts.get(key) ?? 0) + 1);
        }
    }
    return counts;
}

export function quickActors(counts: ReadonlyMap<string, number>, pinned: readonly string[]): string[] {
    const pinnedUnique = [...new Set(pinned)].filter(name => name !== '' && counts.has(name));
    const result = pinnedUnique.slice(0, QUICK_PILLS);
    if (result.length >= QUICK_PILLS) { return result; }
    const rest = [...counts.entries()]
        .filter(([name, count]) => name !== '' && count > 0 && !result.includes(name))
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([name]) => name);
    return [...result, ...rest].slice(0, QUICK_PILLS);
}

/** First non-`Jarvis:` category whose Outlook colour number is non-zero; else neutral. */
export function eventColor(
    event: Pick<LayoutEvent, 'categories'>,
    colors: ReadonlyMap<string, number>,
): ScopeColor {
    for (const cat of categoriesOf(event)) {
        const num = colors.get(categoryKey(cat)) ?? 0;
        if (num !== 0) { return categoryColor(num); }
    }
    return NEUTRAL_COLOR;
}

export function fnv1a32(text: string): number {
    let hash = 0x811c9dc5;
    for (let i = 0; i < text.length; i++) {
        hash ^= text.charCodeAt(i);
        hash = Math.imul(hash, 0x01000193);
    }
    return hash >>> 0;
}

/** Neutral slate for no scope; otherwise hashed case-insensitively into the 11 non-neutral colours. */
export function scopeColor(scope?: string): ScopeColor {
    if (!scope) { return SCOPE_COLORS[NEUTRAL_COLOR_INDEX]; }
    return NON_NEUTRAL_COLORS[fnv1a32(scope.toLowerCase()) % NON_NEUTRAL_COLORS.length];
}

export function marks(
    event: Pick<LayoutEvent, 'recurring' | 'sensitivity' | 'busyStatus' | 'responseStatus' | 'onlineMeeting' | 'hasAttachments'>,
): EventMark[] {
    const out: EventMark[] = [];
    if (event.onlineMeeting) { out.push('online'); }
    if (event.hasAttachments) { out.push('attachment'); }
    if (event.sensitivity === 'private' || event.sensitivity === 'confidential') { out.push('lock'); }
    if (event.recurring) { out.push('recurring'); }
    switch (event.busyStatus) {
        case 'tentative': out.push('tentative'); break;
        case 'free': out.push('free'); break;
        case 'outOfOffice': out.push('oof'); break;
        default: out.push('busy'); break;
    }
    if (event.responseStatus === 'declined') { out.push('declined'); }
    return out;
}

function zoneParts(dt: Date, timeZone: string): { date: string; time: string } {
    const fmt = new Intl.DateTimeFormat('en-GB', {
        timeZone, year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    });
    const parts = Object.fromEntries(fmt.formatToParts(dt).map(p => [p.type, p.value]));
    return {
        date: `${parts.year}-${parts.month}-${parts.day}`,
        time: `${parts.hour}:${parts.minute}`,
    };
}

/** Hour labels in `zoneId` aligned with local hours `firstHour..lastHour-1` on `day`. */
export function zoneLabels(
    zoneId: string,
    day: string,
    firstHour: number,
    lastHour: number,
    _localZone?: string,
): { hour: number; label: string; dayDelta: -1 | 0 | 1 }[] {
    const { year, month, day: d } = parseDate(day);
    const out: { hour: number; label: string; dayDelta: -1 | 0 | 1 }[] = [];
    for (let hour = firstHour; hour < lastHour; hour++) {
        const instant = new Date(year, month - 1, d, hour, 0, 0, 0);
        const target = zoneParts(instant, zoneId);
        const dayDelta: -1 | 0 | 1 = target.date > day ? 1 : target.date < day ? -1 : 0;
        out.push({ hour, label: target.time, dayDelta });
    }
    return out;
}

/** Offset string like `UTC+1`, `UTC-5`, `UTC+5:30` for `zoneId` on `day`. */
export function zoneOffset(zoneId: string, day: string): string {
    const { year, month, day: d } = parseDate(day);
    const instant = new Date(Date.UTC(year, month - 1, d, 12, 0, 0));
    const fmt = new Intl.DateTimeFormat('en-US', { timeZone: zoneId, timeZoneName: 'shortOffset' });
    const tzName = fmt.formatToParts(instant).find(p => p.type === 'timeZoneName')?.value ?? 'GMT';
    return tzName.replace(/^GMT/, 'UTC');
}
