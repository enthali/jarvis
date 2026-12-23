// Implementation: SPEC_PIM_CALENDARVIEW
// Requirements: REQ_PIM_CALENDARVIEW
// Read-only Calendar webview matching the approved prototype layout. All event text uses textContent only.

import {
    allDayBars, blockBox, cardLevel, categoriesOf, categoryColor, categoryKey, dayHasEvents,
    daySegments, entryCounts, eventColor, HOUR_PX, hourRange, isRealDate, isScopeCategory, layoutColumns, marks,
    matchesFilter, MAX_EXTRA_ZONES, miniMonth, monthCells, NEUTRAL_COLOR, quickActors, rangeTitle,
    rangeToLoad, SCHEDULE_FIRST_HOUR, SCHEDULE_LAST_HOUR, scheduleLanes, step, todayLocal,
    visibleDays, WORK_FIRST_HOUR, WORK_LAST_HOUR, ZONE_CATALOG, zoneLabels, zoneOffset,
    type CalendarFilter, type LayoutEvent, type ScopeColor, type ViewMode,
} from './calendarLayout';

interface VsCodeApi {
    postMessage(msg: unknown): void;
    getState(): unknown;
    setState(state: unknown): void;
}

declare function acquireVsCodeApi(): VsCodeApi;

interface CalendarState {
    view: ViewMode;
    date: string;
    categories: string[] | null;
    actors: string[] | null;
    text: string;
    pinned: string[];
    zones: string[];
}

interface Attendee {
    name: string;
    address: string;
    role: 'required' | 'optional' | 'resource';
    response: LayoutEvent['responseStatus'];
}

interface EventDetail extends Omit<LayoutEvent, 'attendees'> {
    body: string;
    bodyTruncated: boolean;
    attendees: Attendee[];
    attendeesTruncated: boolean;
}

interface HostError {
    provider?: string;
    account?: string;
    code: string;
    message: string;
}

interface CategoryInfo {
    name: string;
    color: number;
}

interface CalendarEntryInfo {
    key: string;
    provider: string;
    account: string;
    calendar: string;
    isDefault: boolean;
    visible: boolean;
}

type HostMessage =
    | {
        type: 'events';
        requestId: number;
        items: LayoutEvent[];
        truncated: boolean;
        errors: HostError[];
        providers: number;
        categories?: CategoryInfo[];
        actors?: string[];
        calendars?: CalendarEntryInfo[];
    }
    | {
        type: 'silentUpdate';
        from: string;
        to: string;
        items: LayoutEvent[];
        truncated: boolean;
        errors: HostError[];
        calendars?: CalendarEntryInfo[];
    }
    | { type: 'detail'; requestId: number; event: EventDetail }
    | { type: 'detail'; requestId: number; error: { code: string; message: string } }
    | { type: 'actionResult'; action: 'reveal' | 'openActor' | 'ask'; ok: boolean; message: string }
    | { type: 'visible' };

const VIEW_LABELS: Record<ViewMode, string> = {
    day: 'Day',
    workweek: 'Work Week',
    week: 'Week',
    month: 'Month',
    schedule: 'Schedule View',
};
const VALID_VIEWS: readonly ViewMode[] = ['day', 'workweek', 'week', 'month', 'schedule'];
const VALID_ZONES = new Set(ZONE_CATALOG.map(z => z.id));
const vscode = acquireVsCodeApi();

function readInitialState(): CalendarState {
    const today = todayLocal();
    const fallback: CalendarState = {
        view: 'workweek', date: today, categories: null, actors: null, text: '', pinned: [], zones: [],
    };
    const raw = vscode.getState();
    if (!raw || typeof raw !== 'object') { return fallback; }
    const obj = raw as Record<string, unknown>;
    const view: ViewMode = typeof obj.view === 'string' && (VALID_VIEWS as readonly string[]).includes(obj.view)
        ? obj.view as ViewMode : 'workweek';
    const date = typeof obj.date === 'string' && isRealDate(obj.date) ? obj.date : today;
    const categories = Array.isArray(obj.categories) ? obj.categories.filter((v): v is string => typeof v === 'string') : null;
    const actors = Array.isArray(obj.actors) ? obj.actors.filter((v): v is string => typeof v === 'string') : null;
    const text = typeof obj.text === 'string' ? obj.text : '';
    const pinned = Array.isArray(obj.pinned) ? obj.pinned.filter((v): v is string => typeof v === 'string') : [];
    const zones = Array.isArray(obj.zones)
        ? obj.zones.filter((v): v is string => typeof v === 'string' && VALID_ZONES.has(v)).slice(0, MAX_EXTRA_ZONES)
        : [];
    return { view, date, categories, actors, text, pinned, zones };
}

function el<K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className?: string,
    text?: string,
): HTMLElementTagNameMap[K] {
    const node = document.createElement(tag);
    if (className) { node.className = className; }
    if (text !== undefined) { node.textContent = text; }
    return node;
}

function clear(node: HTMLElement): void {
    node.replaceChildren();
}

function jarvisSvg(): SVGSVGElement {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.8');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('class', 'cal-jarvis-icon');
    const p1 = document.createElementNS(ns, 'path');
    p1.setAttribute('d', 'M4 2.5L21.5 12 4 21.5z');
    const p2 = document.createElementNS(ns, 'path');
    p2.setAttribute('d', 'M7.5 8h2M9.5 8v6.5c0 1.5-.7 2.5-2 2.5');
    svg.append(p1, p2);
    return svg;
}

function refreshSvg(): SVGSVGElement {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.5');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('class', 'cal-refresh-icon');
    const p1 = document.createElementNS(ns, 'path');
    p1.setAttribute('d', 'M13.5 8a5.5 5.5 0 1 1-1.6-3.9');
    const p2 = document.createElementNS(ns, 'path');
    p2.setAttribute('d', 'M13.5 2.5v3h-3');
    svg.append(p1, p2);
    return svg;
}

function refKey(ref: LayoutEvent['ref']): string {
    return `${ref.provider}|${ref.account}|${ref.id}`;
}

function formatTime(iso: string): string {
    const dt = new Date(iso);
    if (Number.isNaN(dt.getTime())) { return ''; }
    return new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit', hour12: false }).format(dt);
}

function formatOffsetFromIso(iso: string, fallbackDay: string): string {
    const match = /([+-])(\d{2}):(\d{2})$/.exec(iso);
    if (match) {
        const sign = match[1];
        const hh = Number(match[2]);
        const mm = Number(match[3]);
        return mm === 0 ? `UTC${sign}${hh}` : `UTC${sign}${hh}:${match[3]}`;
    }
    if (iso.endsWith('Z')) { return 'UTC+0'; }
    return zoneOffset(localZone, fallbackDay);
}

function formatEventWhen(event: LayoutEvent): string {
    if (event.allDay) {
        const s = event.start.slice(0, 10);
        const e = event.end.slice(0, 10);
        return e > s ? `${s} – ${e} (all day)` : `${s} (all day)`;
    }
    return `${event.start.slice(0, 10)}  ${formatTime(event.start)} – ${formatTime(event.end)}`;
}

function busyLabel(status: LayoutEvent['busyStatus'], response: LayoutEvent['responseStatus']): string {
    if (response === 'declined') { return 'Canceled / Declined'; }
    switch (status) {
        case 'free': return 'Free';
        case 'tentative': return 'Tentative';
        case 'outOfOffice': return 'Out of Office';
        case 'workingElsewhere': return 'Working Elsewhere';
        default: return 'Busy';
    }
}

function eventTooltip(event: LayoutEvent): string {
    const parts = [event.subject || '(No subject)', formatEventWhen(event)];
    if (event.scope) { parts.push(`Actor: @${event.scope}`); }
    const cats = categoriesOf(event);
    if (cats.length > 0) { parts.push(`Categories: ${cats.join(', ')}`); }
    parts.push(busyLabel(event.busyStatus, event.responseStatus));
    if (event.location) { parts.push(event.location); }
    return parts.join('\n');
}

function applyCardColor(node: HTMLElement, color: ScopeColor): void {
    node.style.backgroundColor = color.bg;
    node.style.color = color.text;
    node.style.borderLeftColor = color.stripe;
}

let state: CalendarState = readInitialState();
let eventsRequestId = 0;
let detailRequestId = 0;
let currentItems: LayoutEvent[] = [];
let currentTruncated = false;
let currentErrors: HostError[] = [];
let currentProviders = -1;
let knownCategories: CategoryInfo[] = [];
let categoryColorMap = new Map<string, number>();
let knownActors: string[] = [];
let knownCalendars: CalendarEntryInfo[] = [];
let loading = false;
let selectedEvent: LayoutEvent | undefined;
let selectedDetail: EventDetail | undefined;
let detailError: string | undefined;
let detailLoading = false;
let hasScrolledInitial = false;
let allDayExpanded = false;
let scrollBodyEl: HTMLElement | undefined;
let miniYear = Number(state.date.slice(0, 4));
let miniMonthIdx = Number(state.date.slice(5, 7)) - 1;
let openPopover: 'mini' | 'zones' | 'calendars' | 'cats' | 'actors' | 'view' | undefined;
let toastTimer: number | undefined;
let contextEvent: LayoutEvent | undefined;

const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

function rebuildColorMap(): void {
    const map = new Map<string, number>();
    for (const c of knownCategories) {
        if (!isScopeCategory(c.name)) {
            map.set(categoryKey(c.name), c.color);
        }
    }
    categoryColorMap = map;
}

function allCategoryKeys(): string[] {
    const set = new Set<string>(['']);
    for (const c of knownCategories) {
        if (!isScopeCategory(c.name)) { set.add(categoryKey(c.name)); }
    }
    for (const ev of currentItems) {
        for (const c of categoriesOf(ev)) { set.add(categoryKey(c)); }
    }
    return [...set];
}

function allActorKeys(): string[] {
    const set = new Set<string>(['', ...knownActors]);
    for (const ev of currentItems) { set.add(ev.scope ?? ''); }
    return [...set];
}

function currentFilter(): CalendarFilter {
    return {
        categories: state.categories === null ? null : new Set(state.categories),
        actors: state.actors === null ? null : new Set(state.actors),
        text: state.text,
    };
}

function filteredItems(): LayoutEvent[] {
    const filter = currentFilter();
    return currentItems.filter(ev => matchesFilter(ev, filter));
}

function hasActiveFilter(): boolean {
    return state.categories !== null || state.actors !== null || state.text.trim() !== '';
}

const app = document.getElementById('app')!;
app.className = 'cal-app';

// --- Top Toolbar (prototype layout) ---
const toolbar = el('header', 'cal-toolbar');
const navGroup = el('div', 'cal-group');
const btnToday = el('button', 'cal-btn', 'Today');
btnToday.setAttribute('type', 'button');
const btnPrev = el('button', 'cal-btn cal-btn-icon', '‹');
btnPrev.setAttribute('type', 'button');
btnPrev.setAttribute('aria-label', 'Previous');
const btnNext = el('button', 'cal-btn cal-btn-icon', '›');
btnNext.setAttribute('type', 'button');
btnNext.setAttribute('aria-label', 'Next');
navGroup.append(btnToday, btnPrev, btnNext);

const btnDateTitle = el('button', 'cal-date-title');
btnDateTitle.setAttribute('type', 'button');
btnDateTitle.setAttribute('title', 'Click to pick date / month');
const titleEl = el('span', 'cal-date-title-text');
const titleCaret = el('span', 'cal-caret', '▾');
btnDateTitle.append(titleEl, titleCaret);

const searchWrap = el('div', 'cal-search-wrap');
const searchInput = el('input', 'cal-search');
searchInput.setAttribute('type', 'search');
searchInput.setAttribute('placeholder', 'Filter events, actors...');
searchInput.setAttribute('aria-label', 'Filter events and actors');
searchInput.value = state.text;
searchWrap.append(searchInput);

const spacer = el('div', 'cal-spacer');

const rightGroup = el('div', 'cal-group');
const btnZones = el('button', 'cal-btn', 'Zones');
btnZones.setAttribute('type', 'button');
const btnView = el('button', 'cal-btn cal-dropdown-btn');
btnView.setAttribute('type', 'button');
const viewLabelEl = el('span', '', VIEW_LABELS[state.view]);
btnView.append(viewLabelEl, el('span', 'cal-caret', '▾'));
const btnRefresh = el('button', 'cal-btn cal-btn-icon');
btnRefresh.setAttribute('type', 'button');
btnRefresh.setAttribute('title', 'Refresh');
btnRefresh.setAttribute('aria-label', 'Refresh');
btnRefresh.append(refreshSvg());
rightGroup.append(btnView, btnRefresh);
toolbar.append(navGroup, btnDateTitle, searchWrap, spacer, rightGroup);

// --- Filter Bar (Calendars [n] ▾ | Categories [n] ▾ | Actors [n] ▾ | Quick-Pills hotlist | Reset | x / y in view) ---
const filterBar = el('div', 'cal-filter-bar');
const btnCalendars = el('button', 'cal-filter-trigger');
btnCalendars.setAttribute('type', 'button');
const btnCats = el('button', 'cal-filter-trigger');
btnCats.setAttribute('type', 'button');
const btnActors = el('button', 'cal-filter-trigger');
btnActors.setAttribute('type', 'button');
const filterSep = el('div', 'cal-filter-sep');
const pillsEl = el('div', 'cal-pills');
const btnReset = el('button', 'cal-filter-reset', 'Reset');
btnReset.setAttribute('type', 'button');
const statEl = el('span', 'cal-stat');
filterBar.append(btnCalendars, btnCats, btnActors, filterSep, pillsEl, btnReset, statEl);

const bannerEl = el('div', 'cal-banners');
const mainEl = el('div', 'cal-main');
const gridPane = el('div', 'cal-grid-pane');
const detailPane = el('aside', 'cal-detail-pane cal-hidden');
mainEl.append(gridPane, detailPane);

const popoverEl = el('div', 'cal-popover cal-hidden');
const ctxMenuEl = el('div', 'cal-ctx-menu cal-hidden');
const toastEl = el('div', 'cal-toast cal-hidden');
app.append(toolbar, filterBar, bannerEl, mainEl, popoverEl, ctxMenuEl, toastEl);

function showToast(text: string, isError: boolean): void {
    toastEl.textContent = text;
    toastEl.className = isError ? 'cal-toast cal-toast-error' : 'cal-toast cal-toast-ok';
    if (toastTimer !== undefined) { window.clearTimeout(toastTimer); }
    toastTimer = window.setTimeout(() => {
        toastEl.classList.add('cal-hidden');
        toastTimer = undefined;
    }, 3500);
}

function closePopover(): void {
    openPopover = undefined;
    popoverEl.classList.add('cal-hidden');
    clear(popoverEl);
}

function closeContextMenu(): void {
    contextEvent = undefined;
    ctxMenuEl.classList.add('cal-hidden');
    clear(ctxMenuEl);
}

function positionPopup(popup: HTMLElement, anchor: HTMLElement, alignRight = false): void {
    const r = anchor.getBoundingClientRect();
    popup.style.top = `${Math.min(window.innerHeight - 20, r.bottom + 4)}px`;
    if (alignRight) {
        popup.style.left = '';
        popup.style.right = `${Math.max(8, window.innerWidth - r.right)}px`;
    } else {
        popup.style.right = '';
        popup.style.left = `${Math.max(8, Math.min(window.innerWidth - 280, r.left))}px`;
    }
}

function persistState(): void {
    vscode.setState({
        view: state.view,
        date: state.date,
        categories: state.categories,
        actors: state.actors,
        text: state.text,
        pinned: state.pinned,
        zones: state.zones,
    });
}

function updateTriggerButton(btn: HTMLButtonElement, label: string, selectedCount: number | null, totalCount: number): void {
    clear(btn);
    const filtered = selectedCount !== null && selectedCount < totalCount;
    btn.classList.toggle('filtered', filtered);
    btn.append(
        el('span', '', label),
        el('span', 'cal-filter-badge', filtered ? `${selectedCount}/${totalCount}` : String(totalCount)),
        el('span', 'cal-caret', '▾'),
    );
}

function updateToolbar(): void {
    const days = visibleDays(state.view, state.date);
    titleEl.textContent = rangeTitle(state.view, days);
    viewLabelEl.textContent = VIEW_LABELS[state.view];
    btnZones.textContent = state.zones.length > 0 ? `Zones (+${state.zones.length})` : 'Zones';
    const catKeys = allCategoryKeys();
    const actKeys = allActorKeys();
    const calVisible = knownCalendars.filter(c => c.visible).length;
    updateTriggerButton(btnCalendars, 'Calendars', knownCalendars.length > 0 && calVisible < knownCalendars.length ? calVisible : null, knownCalendars.length);
    updateTriggerButton(btnCats, 'Categories', state.categories === null ? null : state.categories.length, catKeys.length);
    updateTriggerButton(btnActors, 'Actors', state.actors === null ? null : state.actors.length, actKeys.length);
    btnReset.classList.toggle('cal-hidden', !hasActiveFilter());
}

function requestLoad(force: boolean): void {
    const { from, to } = rangeToLoad(state.view, state.date);
    const requestId = ++eventsRequestId;
    loading = true;
    renderBanners();
    renderAll();
    vscode.postMessage({ type: 'load', requestId, from, to, force });
}

function setStateAndLoad(next: CalendarState, force = false): void {
    state = next;
    miniYear = Number(state.date.slice(0, 4));
    miniMonthIdx = Number(state.date.slice(5, 7)) - 1;
    persistState();
    updateToolbar();
    requestLoad(force);
}

function setFilterOnly(next: CalendarState): void {
    state = next;
    persistState();
    updateToolbar();
    renderAll();
}

function selectEvent(event: LayoutEvent): void {
    closeContextMenu();
    selectedEvent = event;
    selectedDetail = undefined;
    detailError = undefined;
    detailLoading = true;
    const requestId = ++detailRequestId;
    renderAll();
    vscode.postMessage({ type: 'detail', requestId, ref: event.ref });
}

function closeDetail(): void {
    selectedEvent = undefined;
    selectedDetail = undefined;
    detailError = undefined;
    detailLoading = false;
    detailRequestId++;
    renderAll();
}

function renderBanners(): void {
    clear(bannerEl);
    if (loading) {
        bannerEl.append(el('div', 'cal-banner cal-banner-info', 'Loading calendar…'));
    }
    if (currentTruncated) {
        bannerEl.append(el('div', 'cal-banner cal-banner-warn', 'Some events were truncated by the provider limit.'));
    }
    for (const err of currentErrors) {
        const who = err.provider ? `${err.provider}: ` : '';
        bannerEl.append(el('div', 'cal-banner cal-banner-error', `${who}${err.message} (${err.code})`));
    }
    if (!loading && currentProviders > 0 && currentErrors.length >= currentProviders && currentItems.length === 0) {
        const retryRow = el('div', 'cal-banner cal-banner-error');
        const retryBtn = el('button', 'cal-btn', 'Retry');
        retryBtn.setAttribute('type', 'button');
        retryBtn.addEventListener('click', () => requestLoad(true));
        retryRow.append(el('span', '', 'All calendar sources failed. '), retryBtn);
        bannerEl.append(retryRow);
    }
}

function renderFilterPills(): void {
    clear(pillsEl);
    const actCounts = entryCounts(currentItems, ev => [ev.scope ?? '']);
    const quick = quickActors(actCounts, state.pinned);
    const catCounts = entryCounts(currentItems, ev => categoriesOf(ev).map(categoryKey));

    if (quick.length > 0) {
        for (const actor of quick) {
            const isPinned = state.pinned.includes(actor);
            const isIsolated = state.actors !== null && state.actors.length === 1 && state.actors[0] === actor;
            const pill = el('button', `cal-pill${isIsolated ? ' active' : ''}${isPinned ? ' pinned' : ''}`);
            pill.setAttribute('type', 'button');
            pill.setAttribute('title', isIsolated ? 'Click to show all actors again' : `1-click isolate @${actor}`);
            if (isPinned) { pill.append(el('span', 'cal-pin-star', '★')); }
            pill.append(el('span', '', `@${actor}`), el('span', 'cal-pill-cnt', String(actCounts.get(actor) ?? 0)));
            pill.addEventListener('click', () => {
                setFilterOnly({ ...state, actors: isIsolated ? null : [actor] });
            });
            pillsEl.append(pill);
        }
    } else {
        // Fallback hotlist: busiest categories when no events carry an Actor scope yet
        const topCats = [...catCounts.entries()]
            .filter(([k, c]) => k !== '' && c > 0)
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
            .slice(0, 6);
        for (const [key, cnt] of topCats) {
            const label = knownCategories.find(c => categoryKey(c.name) === key)?.name ?? key;
            const col = categoryColor(categoryColorMap.get(key) ?? 0);
            const isIsolated = state.categories !== null && state.categories.length === 1 && state.categories[0] === key;
            const pill = el('button', `cal-pill${isIsolated ? ' active' : ''}`);
            pill.setAttribute('type', 'button');
            pill.setAttribute('title', isIsolated ? 'Click to show all categories again' : `1-click isolate ${label}`);
            const dot = el('span', 'cal-pill-dot');
            dot.style.backgroundColor = col.bg;
            pill.append(dot, el('span', '', label), el('span', 'cal-pill-cnt', String(cnt)));
            pill.addEventListener('click', () => {
                setFilterOnly({ ...state, categories: isIsolated ? null : [key] });
            });
            pillsEl.append(pill);
        }
    }
    trimOverflowPills();
}

function trimOverflowPills(): void {
    const kids = Array.from(pillsEl.children) as HTMLElement[];
    kids.forEach(k => { k.style.display = ''; });
    const avail = pillsEl.clientWidth;
    if (avail <= 0) { return; }
    let used = 0;
    for (let i = 0; i < kids.length; i++) {
        const w = kids[i].offsetWidth + (i > 0 ? 6 : 0);
        if (used + w <= avail) { used += w; }
        else { kids[i].style.display = 'none'; }
    }
}

const pillObserver = typeof ResizeObserver !== 'undefined'
    ? new ResizeObserver(() => trimOverflowPills())
    : undefined;
pillObserver?.observe(filterBar);

function openContextMenu(e: MouseEvent, ev: LayoutEvent): void {
    e.preventDefault();
    e.stopPropagation();
    closePopover();
    contextEvent = ev;
    clear(ctxMenuEl);
    const addItem = (label: string, onClick: () => void): void => {
        const btn = el('button', 'cal-ctx-item', label);
        btn.setAttribute('type', 'button');
        btn.addEventListener('click', () => {
            closeContextMenu();
            onClick();
        });
        ctxMenuEl.append(btn);
    };
    addItem('View details', () => selectEvent(ev));
    addItem('Open in Outlook', () => vscode.postMessage({ type: 'reveal', ref: ev.ref }));
    if (ev.scope) {
        addItem(`Ask @${ev.scope}`, () => vscode.postMessage({ type: 'ask', ref: ev.ref }));
        addItem(`Open @${ev.scope} chat`, () => vscode.postMessage({ type: 'openActor', ref: ev.ref }));
    }
    ctxMenuEl.classList.remove('cal-hidden');
    ctxMenuEl.style.left = `${Math.max(8, Math.min(window.innerWidth - 200, e.clientX))}px`;
    ctxMenuEl.style.top = `${Math.max(8, Math.min(window.innerHeight - 160, e.clientY))}px`;
}

function appendMarkIcons(target: HTMLElement, evMarks: ReturnType<typeof marks>): void {
    if (evMarks.includes('online')) { target.append(el('span', 'cal-event-icon', '🎥')); }
    if (evMarks.includes('attachment')) { target.append(el('span', 'cal-event-icon', '📎')); }
    if (evMarks.includes('lock')) { target.append(el('span', 'cal-event-icon', '🔒')); }
    if (evMarks.includes('recurring')) { target.append(el('span', 'cal-event-icon', '↻')); }
}

function formatHourLabel(hour: number): string {
    return `${hour < 10 ? '0' : ''}${hour}:00`;
}

function updateNowLines(): void {
    const now = new Date();
    const today = todayLocal(now);
    const mins = now.getHours() * 60 + now.getMinutes();
    gridPane.querySelectorAll<HTMLElement>('.cal-now-line').forEach(line => {
        const firstHour = Number(line.getAttribute('data-first-hour') ?? '7');
        const lastHour = Number(line.getAttribute('data-last-hour') ?? '21');
        const day = line.getAttribute('data-day');
        if (day !== today || mins < firstHour * 60 || mins > lastHour * 60) {
            line.style.display = 'none';
            return;
        }
        line.style.display = '';
        line.style.top = `${(mins / 60 - firstHour) * HOUR_PX}px`;
    });
}

function renderTimeGrid(items: LayoutEvent[], days: string[]): void {
    const prevScrollTop = scrollBodyEl ? scrollBodyEl.scrollTop : undefined;
    const today = todayLocal();
    const selectedKey = selectedEvent ? refKey(selectedEvent.ref) : undefined;
    const extraZones = state.zones;
    const gutterWidth = 56 + extraZones.length * 58;
    const colsTemplate = `${gutterWidth}px repeat(${days.length}, minmax(0, 1fr))`;

    const headerRow = el('div', 'cal-day-headers');
    headerRow.style.gridTemplateColumns = colsTemplate;
    const gutterHead = el('div', 'cal-gutter-head');
    const row = el('div', 'cal-zone-heads');
    for (const zid of extraZones) {
        const meta = ZONE_CATALOG.find(z => z.id === zid);
        const zBtn = el('button', 'cal-zone-head cal-zone-btn');
        zBtn.setAttribute('type', 'button');
        zBtn.setAttribute('title', 'Select extra time zones');
        zBtn.append(
            el('div', 'cal-zone-label', meta?.label ?? zid),
            el('div', 'cal-zone-offset', zoneOffset(zid, days[0])),
        );
        zBtn.addEventListener('click', e => { e.stopPropagation(); togglePopover('zones', zBtn); });
        row.append(zBtn);
    }
    const localBtn = el('button', 'cal-zone-head cal-zone-btn');
    localBtn.setAttribute('type', 'button');
    localBtn.setAttribute('title', `Primary time zone: ${localZone} (local). Click to select extra time zones.`);
    localBtn.append(
        el('div', 'cal-zone-label', localZone.split('/').pop() ?? 'Local'),
        el('div', 'cal-zone-offset', 'local'),
    );
    localBtn.addEventListener('click', e => { e.stopPropagation(); togglePopover('zones', localBtn); });
    row.append(localBtn);
    gutterHead.append(row);
    headerRow.append(gutterHead);
    for (const day of days) {
        const [y, m, d] = day.split('-').map(Number);
        const dt = new Date(y, m - 1, d);
        const head = el('div', day === today ? 'cal-day-head today' : 'cal-day-head');
        const weekday = new Intl.DateTimeFormat(undefined, { weekday: 'long' }).format(dt);
        head.append(el('span', 'cal-day-weekday', weekday), el('span', 'cal-day-num', String(d)));
        headerRow.append(head);
    }
    gridPane.append(headerRow);

    const bars = allDayBars(items, days);
    if (bars.length > 0) {
        const maxLane = Math.max(...bars.map(b => b.lane));
        const hasMore = maxLane >= 2;
        const visibleBars = (!hasMore || allDayExpanded) ? bars : bars.filter(b => b.lane < 2);
        const shownLanes = hasMore && !allDayExpanded ? 2 : maxLane + 1;
        const hiddenCount = bars.length - visibleBars.length;
        const strip = el('div', 'cal-allday-strip');
        strip.style.gridTemplateColumns = colsTemplate;
        const label = el('div', 'cal-allday-label');
        label.style.gridRow = `1 / span ${shownLanes}`;
        label.append(el('span', '', 'All day'));
        if (hasMore) {
            const toggleBtn = el('button', 'cal-allday-toggle', allDayExpanded ? '▴' : `▾ +${hiddenCount}`);
            toggleBtn.setAttribute('type', 'button');
            toggleBtn.setAttribute('title', allDayExpanded ? 'Collapse all-day events' : `Show ${hiddenCount} more all-day events`);
            toggleBtn.addEventListener('click', () => {
                allDayExpanded = !allDayExpanded;
                renderGrid();
            });
            label.append(toggleBtn);
        }
        strip.append(label);
        for (const bar of visibleBars) {
            const color = eventColor(bar.event, categoryColorMap);
            const btn = el('button', 'cal-allday-bar');
            btn.setAttribute('type', 'button');
            btn.setAttribute('title', eventTooltip(bar.event));
            btn.style.gridColumn = `${bar.startCol + 2} / ${bar.endCol + 3}`;
            btn.style.gridRow = String(bar.lane + 1);
            applyCardColor(btn, color);
            if (selectedKey && refKey(bar.event.ref) === selectedKey) { btn.classList.add('selected'); }
            appendMarkIcons(btn, marks(bar.event));
            if (bar.event.scope) { btn.append(el('span', 'cal-badge', `@${bar.event.scope}`)); }
            btn.append(el('span', 'cal-allday-title', bar.event.subject || '(No subject)'));
            btn.addEventListener('click', () => selectEvent(bar.event));
            btn.addEventListener('contextmenu', e => openContextMenu(e, bar.event));
            strip.append(btn);
        }
        gridPane.append(strip);
    }

    const segmentsByDay = days.map(day => daySegments(items, day));
    const [firstHour, lastHour] = hourRange(segmentsByDay.flat());
    const totalHeight = (lastHour - firstHour) * HOUR_PX;

    const scrollBody = el('div', 'cal-scroll-body');
    scrollBodyEl = scrollBody;
    const grid = el('div', 'cal-time-grid');
    grid.style.gridTemplateColumns = colsTemplate;
    grid.style.height = `${totalHeight}px`;

    const gutter = el('div', 'cal-hour-gutter');
    const zoneMaps = extraZones.map(zid => zoneLabels(zid, days[0], firstHour, lastHour, localZone));
    for (let h = firstHour; h < lastHour; h++) {
        const slot = el('div', h === firstHour ? 'cal-hour-slot first' : 'cal-hour-slot');
        slot.style.top = `${(h - firstHour) * HOUR_PX}px`;
        slot.style.height = `${HOUR_PX}px`;
        for (const zm of zoneMaps) {
            const zEntry = zm[h - firstHour];
            const zHour = Number(zEntry.label.slice(0, 2));
            const zInWork = zHour >= WORK_FIRST_HOUR && zHour < WORK_LAST_HOUR;
            const txt = zEntry.dayDelta === 1 ? `${zEntry.label}+1` : zEntry.dayDelta === -1 ? `${zEntry.label}-1` : zEntry.label;
            const zCell = el('span', zInWork ? 'cal-zone-hour work' : 'cal-zone-hour', txt);
            slot.append(zCell);
        }
        const localInWork = h >= WORK_FIRST_HOUR && h < WORK_LAST_HOUR;
        slot.append(el('span', localInWork ? 'cal-hour-label work' : 'cal-hour-label', formatHourLabel(h)));
        gutter.append(slot);
    }
    grid.append(gutter);

    days.forEach((day, idx) => {
        const col = el('div', day === today ? 'cal-day-col today' : 'cal-day-col');
        col.style.height = `${totalHeight}px`;
        for (let h = firstHour; h < lastHour; h++) {
            const isWork = h >= WORK_FIRST_HOUR && h < WORK_LAST_HOUR;
            const row = el('div', isWork ? 'cal-hour-cell work' : 'cal-hour-cell offwork');
            row.style.top = `${(h - firstHour) * HOUR_PX}px`;
            row.style.height = `${HOUR_PX}px`;
            col.append(row);
        }
        const nowLine = el('div', 'cal-now-line');
        nowLine.setAttribute('data-day', day);
        nowLine.setAttribute('data-first-hour', String(firstHour));
        nowLine.setAttribute('data-last-hour', String(lastHour));
        col.append(nowLine);

        for (const item of layoutColumns(segmentsByDay[idx])) {
            const ev = item.segment.event;
            const box = blockBox(item.segment, firstHour);
            const lvl = cardLevel(box.height);
            const color = eventColor(ev, categoryColorMap);
            const evMarks = marks(ev);
            const classes = ['cal-event', ...evMarks.map(m => `mark-${m}`)];
            if (selectedKey && refKey(ev.ref) === selectedKey) { classes.push('selected'); }

            const block = el('button', classes.join(' '));
            block.setAttribute('type', 'button');
            block.setAttribute('title', eventTooltip(ev));
            block.style.top = `${box.top}px`;
            block.style.height = `${box.height}px`;
            block.style.left = `calc(${(item.column / item.columns) * 100}% + 2px)`;
            block.style.width = `calc(${(1 / item.columns) * 100}% - 4px)`;
            applyCardColor(block, color);

            const titleRow = el('div', 'cal-event-title');
            titleRow.append(el('span', 'cal-event-subject', ev.subject || '(No subject)'));
            block.append(titleRow);

            if (lvl.sub) {
                const sub = el('div', 'cal-event-meta');
                sub.textContent = ev.location ? ev.location : `${formatTime(ev.start)}–${formatTime(ev.end)}`;
                block.append(sub);
            }
            if (lvl.meta && (ev.scope || evMarks.some(m => m === 'online' || m === 'attachment' || m === 'lock' || m === 'recurring'))) {
                const foot = el('div', 'cal-event-foot');
                if (ev.scope) { foot.append(el('span', 'cal-badge', `@${ev.scope}`)); }
                const icons = el('span', 'cal-event-icons');
                appendMarkIcons(icons, evMarks);
                foot.append(icons);
                block.append(foot);
            }
            block.addEventListener('click', () => selectEvent(ev));
            block.addEventListener('contextmenu', e => openContextMenu(e, ev));
            col.append(block);
        }
        grid.append(col);
    });

    scrollBody.append(grid);
    gridPane.append(scrollBody);
    updateNowLines();
    if (prevScrollTop !== undefined) {
        scrollBody.scrollTop = prevScrollTop;
    } else if (!hasScrolledInitial) {
        scrollBody.scrollTop = Math.max(0, (WORK_FIRST_HOUR - firstHour) * HOUR_PX);
        hasScrolledInitial = true;
    }
}

function renderMonthView(items: LayoutEvent[], days: string[]): void {
    const today = todayLocal();
    const curMonth = state.date.slice(0, 7);
    const header = el('div', 'cal-month-head');
    for (const wd of ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']) {
        header.append(el('div', 'cal-month-weekday', wd));
    }
    gridPane.append(header);

    const grid = el('div', 'cal-month-grid');
    grid.style.gridTemplateRows = `repeat(${Math.ceil(days.length / 7)}, minmax(0, 1fr))`;
    for (const cell of monthCells(items, days)) {
        const box = el('div', 'cal-month-cell');
        if (!cell.date.startsWith(curMonth)) { box.classList.add('outside'); }
        if (cell.date === today) { box.classList.add('today'); }
        const numBtn = el('button', 'cal-month-daynum', String(Number(cell.date.slice(8, 10))));
        numBtn.setAttribute('type', 'button');
        numBtn.addEventListener('click', () => setStateAndLoad({ ...state, view: 'day', date: cell.date }));
        box.append(numBtn);
        for (const ev of cell.shown) {
            const pill = el('button', 'cal-month-pill');
            pill.setAttribute('type', 'button');
            pill.setAttribute('title', eventTooltip(ev));
            applyCardColor(pill, eventColor(ev, categoryColorMap));
            if (ev.responseStatus === 'declined') { pill.classList.add('mark-declined'); }
            pill.textContent = ev.allDay ? (ev.subject || '(No subject)') : `${formatTime(ev.start)} ${ev.subject || '(No subject)'}`;
            pill.addEventListener('click', () => selectEvent(ev));
            pill.addEventListener('contextmenu', e => openContextMenu(e, ev));
            box.append(pill);
        }
        if (cell.more > 0) {
            const moreBtn = el('button', 'cal-month-more', `+${cell.more} more`);
            moreBtn.setAttribute('type', 'button');
            moreBtn.addEventListener('click', () => setStateAndLoad({ ...state, view: 'day', date: cell.date }));
            box.append(moreBtn);
        }
        grid.append(box);
    }
    gridPane.append(grid);
}

function renderScheduleView(items: LayoutEvent[], days: string[]): void {
    const today = todayLocal();
    const lanes = scheduleLanes(items, days);
    const wrap = el('div', 'cal-schedule-wrap');
    const head = el('div', 'cal-schedule-head');
    head.style.gridTemplateColumns = `160px repeat(${days.length}, minmax(0, 1fr))`;
    head.append(el('div', 'cal-schedule-corner', `Actor (${SCHEDULE_FIRST_HOUR}:00–${SCHEDULE_LAST_HOUR}:00)`));
    for (const day of days) {
        const [y, m, d] = day.split('-').map(Number);
        const wd = new Intl.DateTimeFormat(undefined, { weekday: 'short' }).format(new Date(y, m - 1, d));
        head.append(el('div', day === today ? 'cal-day-head today' : 'cal-day-head', `${wd} ${d}`));
    }
    wrap.append(head);

    if (lanes.length === 0) {
        wrap.append(el('div', 'cal-empty-text cal-pad', 'No timed events in this range.'));
    } else {
        for (const lane of lanes) {
            const row = el('div', 'cal-schedule-row');
            row.style.gridTemplateColumns = `160px repeat(${days.length}, minmax(0, 1fr))`;
            row.append(el('div', 'cal-schedule-actor', lane.scope ? `@${lane.scope}` : 'Unassigned'));
            for (const dayBars of lane.byDay) {
                const cell = el('div', 'cal-schedule-cell');
                const maxRow = dayBars.reduce((m, b) => Math.max(m, b.row), -1);
                if (maxRow >= 0) { cell.style.minHeight = `${(maxRow + 1) * 24 + 8}px`; }
                for (const bar of dayBars) {
                    const btn = el('button', 'cal-schedule-bar');
                    btn.setAttribute('type', 'button');
                    btn.setAttribute('title', eventTooltip(bar.event));
                    btn.style.left = `${bar.left}%`;
                    btn.style.width = `${bar.width}%`;
                    btn.style.top = `${4 + bar.row * 24}px`;
                    applyCardColor(btn, eventColor(bar.event, categoryColorMap));
                    if (bar.event.responseStatus === 'declined') { btn.classList.add('mark-declined'); }
                    btn.textContent = bar.event.subject || '(No subject)';
                    btn.addEventListener('click', () => selectEvent(bar.event));
                    btn.addEventListener('contextmenu', e => openContextMenu(e, bar.event));
                    cell.append(btn);
                }
                row.append(cell);
            }
            wrap.append(row);
        }
    }
    gridPane.append(wrap);
}

function renderGrid(): void {
    const prevScrollTop = scrollBodyEl ? scrollBodyEl.scrollTop : undefined;
    clear(gridPane);
    const items = filteredItems();
    statEl.textContent = `${items.length} / ${currentItems.length} in view`;

    if (currentProviders === 0) {
        const empty = el('div', 'cal-empty');
        empty.append(
            el('div', 'cal-empty-title', 'No calendar source registered'),
            el('div', 'cal-empty-text', 'Install and enable a Jarvis PIM provider that offers calendar support.'),
        );
        gridPane.append(empty);
        scrollBodyEl = undefined;
        return;
    }

    const days = visibleDays(state.view, state.date);
    if (state.view === 'month') {
        scrollBodyEl = undefined;
        renderMonthView(items, days);
    } else if (state.view === 'schedule') {
        scrollBodyEl = undefined;
        renderScheduleView(items, days);
    } else {
        renderTimeGrid(items, days);
        if (prevScrollTop !== undefined && scrollBodyEl) { scrollBodyEl.scrollTop = prevScrollTop; }
    }

    if (!loading && items.length === 0 && currentErrors.length === 0) {
        gridPane.append(el('div', 'cal-empty-overlay', 'No events match this view.'));
    }
}

function fieldBox(label: string, value: string): HTMLElement {
    const wrap = el('div', 'cal-field');
    wrap.append(el('div', 'cal-field-label', label), el('div', 'cal-field-value', value || '—'));
    return wrap;
}

function renderDetail(): void {
    clear(detailPane);
    if (!selectedEvent) {
        detailPane.classList.add('cal-hidden');
        return;
    }
    detailPane.classList.remove('cal-hidden');
    const ev = selectedEvent;

    const head = el('div', 'cal-detail-head');
    head.append(el('h3', 'cal-detail-title', 'Event Details'));
    const closeBtn = el('button', 'cal-btn cal-btn-icon', '✕');
    closeBtn.setAttribute('type', 'button');
    closeBtn.setAttribute('aria-label', 'Close details');
    closeBtn.addEventListener('click', closeDetail);
    head.append(closeBtn);
    detailPane.append(head);

    const body = el('div', 'cal-detail-body-wrap');
    body.append(fieldBox('Title', ev.subject || '(No subject)'));

    const allDayRow = el('label', 'cal-allday-check-row');
    const allDayCb = el('input');
    allDayCb.setAttribute('type', 'checkbox');
    allDayCb.checked = ev.allDay;
    allDayCb.disabled = true;
    allDayRow.append(allDayCb, el('span', '', 'All day'));

    if (ev.allDay) {
        const s = ev.start.slice(0, 10);
        const e = ev.end.slice(0, 10);
        const tzText = `${localZone} (${zoneOffset(localZone, s)})`;
        const dateLabel = e > s ? `${s} – ${e}` : s;
        const whenWrap = el('div', 'cal-field');
        whenWrap.append(
            el('div', 'cal-field-label', 'Date & Time Zone'),
            el('div', 'cal-field-value', `${dateLabel} · ${tzText}`),
            allDayRow,
        );
        body.append(whenWrap);
    } else {
        const day = ev.start.slice(0, 10);
        const startTz = formatOffsetFromIso(ev.start, day);
        const endTz = formatOffsetFromIso(ev.end, ev.end.slice(0, 10));
        const timeRow = el('div', 'cal-field-row');
        timeRow.append(
            fieldBox('Start', `${day} ${formatTime(ev.start)} (${startTz})`),
            fieldBox('End', `${ev.end.slice(0, 10)} ${formatTime(ev.end)} (${endTz})`),
        );
        body.append(timeRow, allDayRow);
    }

    const cats = categoriesOf(ev);
    const catWrap = el('div', 'cal-field');
    catWrap.append(el('div', 'cal-field-label', 'Category (Color)'));
    const catVal = el('div', 'cal-field-value cal-field-cat');
    if (cats.length > 0) {
        const sw = el('span', 'cal-swatch');
        sw.style.backgroundColor = categoryColor(categoryColorMap.get(categoryKey(cats[0])) ?? 0).bg;
        catVal.append(sw, el('span', '', cats.join(', ')));
    } else {
        const sw = el('span', 'cal-swatch');
        sw.style.backgroundColor = NEUTRAL_COLOR.bg;
        catVal.append(sw, el('span', '', 'Uncategorized'));
    }
    catWrap.append(catVal);
    const metaRow = el('div', 'cal-field-row');
    metaRow.append(catWrap, fieldBox('Actor-Tag', ev.scope ? `@${ev.scope}` : 'None'));
    body.append(metaRow);

    body.append(fieldBox('Show As', busyLabel(ev.busyStatus, ev.responseStatus)));
    body.append(fieldBox('Location / Online Link', ev.location || '—'));

    const peopleParts: string[] = [];
    if (ev.organizer) {
        peopleParts.push(ev.organizer.address ? `${ev.organizer.name} <${ev.organizer.address}>` : ev.organizer.name);
    }
    if (selectedDetail && selectedDetail.attendees.length > 0) {
        for (const att of selectedDetail.attendees) {
            peopleParts.push(att.name || att.address);
        }
    } else if (ev.attendees && ev.attendees.length > 0) {
        peopleParts.push(...ev.attendees);
    }
    body.append(fieldBox('Organizer / Attendees', peopleParts.join(', ') || '—'));

    const notesWrap = el('div', 'cal-field');
    notesWrap.append(el('div', 'cal-field-label', 'Notes'));
    if (detailLoading) {
        notesWrap.append(el('div', 'cal-field-value cal-field-notes cal-detail-muted', 'Loading details…'));
    } else if (detailError) {
        notesWrap.append(el('div', 'cal-banner cal-banner-error', detailError));
    } else {
        const notesText = selectedDetail?.body ? selectedDetail.body : '—';
        notesWrap.append(el('pre', 'cal-field-value cal-field-notes', notesText));
        if (selectedDetail?.bodyTruncated) {
            notesWrap.append(el('div', 'cal-detail-muted', 'Notes truncated.'));
        }
    }
    body.append(notesWrap);

    // Jarvis Actor Actions (exact prototype stacked links)
    const actionsWrap = el('div', 'cal-field');
    actionsWrap.append(el('div', 'cal-field-label', 'Jarvis Actor Actions'));
    const askLink = el('button', 'cal-actor-link');
    askLink.setAttribute('type', 'button');
    askLink.append(jarvisSvg(), el('span', '', ev.scope ? `Ask @${ev.scope} — Prepare meeting` : 'Ask Actor — No Actor assigned'));
    if (!ev.scope) { askLink.setAttribute('disabled', 'disabled'); }
    askLink.addEventListener('click', () => vscode.postMessage({ type: 'ask', ref: ev.ref }));

    const chatLink = el('button', 'cal-actor-link');
    chatLink.setAttribute('type', 'button');
    chatLink.append(el('span', '', ev.scope ? `Open @${ev.scope} chat` : 'Open Actor chat — No Actor assigned'));
    if (!ev.scope) { chatLink.setAttribute('disabled', 'disabled'); }
    chatLink.addEventListener('click', () => vscode.postMessage({ type: 'openActor', ref: ev.ref }));
    actionsWrap.append(askLink, chatLink);
    body.append(actionsWrap);

    detailPane.append(body);

    const footer = el('div', 'cal-detail-footer');
    const closeFoot = el('button', 'cal-btn', 'Close');
    closeFoot.setAttribute('type', 'button');
    closeFoot.addEventListener('click', closeDetail);
    const revealBtn = el('button', 'cal-btn cal-btn-primary', 'Open in Outlook');
    revealBtn.setAttribute('type', 'button');
    revealBtn.addEventListener('click', () => vscode.postMessage({ type: 'reveal', ref: ev.ref }));
    footer.append(closeFoot, revealBtn);
    detailPane.append(footer);
}

function renderAll(): void {
    renderFilterPills();
    renderGrid();
    renderDetail();
}

// --- Popovers ---
function renderViewPopover(): void {
    clear(popoverEl);
    popoverEl.classList.add('cal-menu-pop');
    const hints: Record<ViewMode, string> = { day: '1', workweek: '2', week: '3', month: '4', schedule: '5' };
    for (const mode of VALID_VIEWS) {
        const item = el('button', `cal-ctx-item cal-menu-row${state.view === mode ? ' active' : ''}`);
        item.setAttribute('type', 'button');
        item.append(el('span', '', VIEW_LABELS[mode]), el('span', 'cal-kbd', hints[mode]));
        item.addEventListener('click', () => {
            closePopover();
            if (state.view !== mode) { setStateAndLoad({ ...state, view: mode }); }
        });
        popoverEl.append(item);
    }
}

function renderMiniPopover(): void {
    clear(popoverEl);
    popoverEl.classList.remove('cal-menu-pop');
    const head = el('div', 'cal-mini-head');
    const prev = el('button', 'cal-btn cal-btn-icon', '‹');
    prev.setAttribute('type', 'button');
    prev.addEventListener('click', () => {
        if (--miniMonthIdx < 0) { miniMonthIdx = 11; miniYear--; }
        renderMiniPopover();
    });
    const next = el('button', 'cal-btn cal-btn-icon', '›');
    next.setAttribute('type', 'button');
    next.addEventListener('click', () => {
        if (++miniMonthIdx > 11) { miniMonthIdx = 0; miniYear++; }
        renderMiniPopover();
    });
    const label = new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(new Date(miniYear, miniMonthIdx, 1));
    head.append(prev, el('span', 'cal-mini-title', label), next);
    popoverEl.append(head);

    const grid = el('div', 'cal-mini-grid');
    grid.append(el('span', 'cal-mini-wk', 'W'));
    for (const wd of ['M', 'T', 'W', 'T', 'F', 'S', 'S']) {
        grid.append(el('span', 'cal-mini-wd', wd));
    }
    const today = todayLocal();
    for (const row of miniMonth(miniYear, miniMonthIdx)) {
        const wkBtn = el('button', 'cal-mini-wk cal-mini-wk-btn', String(row[0].week));
        wkBtn.setAttribute('type', 'button');
        wkBtn.addEventListener('click', () => {
            closePopover();
            setStateAndLoad({ ...state, view: 'workweek', date: row[0].date });
        });
        grid.append(wkBtn);
        for (const cell of row) {
            const btn = el('button', 'cal-mini-day', String(Number(cell.date.slice(8, 10))));
            btn.setAttribute('type', 'button');
            if (!cell.inMonth) { btn.classList.add('outside'); }
            if (cell.date === today) { btn.classList.add('today'); }
            if (cell.date === state.date) { btn.classList.add('selected'); }
            if (dayHasEvents(currentItems, cell.date)) { btn.classList.add('has-events'); }
            btn.addEventListener('click', () => {
                closePopover();
                setStateAndLoad({ ...state, view: state.view === 'month' ? 'day' : state.view, date: cell.date });
            });
            grid.append(btn);
        }
    }
    popoverEl.append(grid);
}

function renderZonesPopover(): void {
    clear(popoverEl);
    popoverEl.classList.remove('cal-menu-pop');
    popoverEl.append(el('div', 'cal-pop-title cal-pop-mb', `Primary: ${localZone} (local)`));
    const list = el('div', 'cal-pop-list');
    for (const zone of ZONE_CATALOG) {
        if (zone.id === localZone) { continue; }
        const checked = state.zones.includes(zone.id);
        const row = el('label', 'cal-pop-row');
        const cb = el('input');
        cb.setAttribute('type', 'checkbox');
        cb.checked = checked;
        cb.disabled = !checked && state.zones.length >= MAX_EXTRA_ZONES;
        cb.addEventListener('change', () => {
            const next = cb.checked
                ? [...state.zones, zone.id].slice(0, MAX_EXTRA_ZONES)
                : state.zones.filter(z => z !== zone.id);
            setFilterOnly({ ...state, zones: next });
            renderZonesPopover();
        });
        row.append(cb, el('span', '', `${zone.city} (${zone.label}, ${zoneOffset(zone.id, state.date)})`));
        list.append(row);
    }
    popoverEl.append(list);
}

function calendarDisplayLabel(entry: CalendarEntryInfo, multiAccount: boolean): string {
    const base = entry.isDefault ? 'Default' : entry.calendar;
    return multiAccount ? `${base} (${entry.account})` : base;
}

function renderCalendarsPopover(): void {
    clear(popoverEl);
    popoverEl.classList.remove('cal-menu-pop');
    const sorted = [...knownCalendars].sort((a, b) =>
        Number(b.isDefault) - Number(a.isDefault)
        || a.calendar.localeCompare(b.calendar)
        || a.account.localeCompare(b.account)
        || a.provider.localeCompare(b.provider),
    );
    const multiAccount = new Set(sorted.map(c => c.account)).size > 1;

    const head = el('div', 'cal-pop-head');
    head.append(el('span', 'cal-pop-title', 'Calendars'));
    const btns = el('div', 'cal-pop-btns');
    const allBtn = el('button', 'cal-btn cal-btn-xs', 'All');
    allBtn.setAttribute('type', 'button');
    allBtn.addEventListener('click', () => {
        const keys = sorted.map(c => c.key);
        knownCalendars = knownCalendars.map(c => ({ ...c, visible: true }));
        updateToolbar();
        renderCalendarsPopover();
        vscode.postMessage({ type: 'setCalendars', keys });
    });
    const noneBtn = el('button', 'cal-btn cal-btn-xs', 'None');
    noneBtn.setAttribute('type', 'button');
    noneBtn.addEventListener('click', () => {
        knownCalendars = knownCalendars.map(c => ({ ...c, visible: false }));
        updateToolbar();
        renderCalendarsPopover();
        vscode.postMessage({ type: 'setCalendars', keys: [] });
    });
    btns.append(allBtn, noneBtn);
    head.append(btns);
    popoverEl.append(head);

    const list = el('div', 'cal-pop-list');
    if (sorted.length === 0) {
        list.append(el('div', 'cal-pop-empty', 'No calendars discovered yet.'));
    } else {
        for (const entry of sorted) {
            const row = el('label', 'cal-pop-row');
            const cb = el('input');
            cb.setAttribute('type', 'checkbox');
            cb.checked = entry.visible;
            cb.addEventListener('change', () => {
                const nextSet = new Set(knownCalendars.filter(c => c.visible).map(c => c.key));
                if (cb.checked) { nextSet.add(entry.key); }
                else { nextSet.delete(entry.key); }
                const keys = [...nextSet];
                knownCalendars = knownCalendars.map(c => ({ ...c, visible: nextSet.has(c.key) }));
                updateToolbar();
                vscode.postMessage({ type: 'setCalendars', keys });
            });
            row.append(cb, el('span', 'cal-pop-label', calendarDisplayLabel(entry, multiAccount)));
            list.append(row);
        }
    }
    popoverEl.append(list);
}

function renderCategoriesPopover(): void {
    clear(popoverEl);
    popoverEl.classList.remove('cal-menu-pop');
    const counts = entryCounts(currentItems, ev => {
        const c = categoriesOf(ev);
        return c.length === 0 ? [''] : c.map(categoryKey);
    });
    const entries = new Map<string, string>();
    entries.set('', 'Uncategorized');
    for (const c of knownCategories) {
        if (!isScopeCategory(c.name)) { entries.set(categoryKey(c.name), c.name); }
    }
    for (const ev of currentItems) {
        for (const c of categoriesOf(ev)) { entries.set(categoryKey(c), c); }
    }
    const sorted = [...entries.entries()].sort((a, b) => a[0] === '' ? 1 : b[0] === '' ? -1 : a[1].localeCompare(b[1]));

    const head = el('div', 'cal-pop-head');
    head.append(el('span', 'cal-pop-title', 'Categories'));
    const btns = el('div', 'cal-pop-btns');
    const allBtn = el('button', 'cal-btn cal-btn-xs', 'All');
    allBtn.setAttribute('type', 'button');
    allBtn.addEventListener('click', () => {
        setFilterOnly({ ...state, categories: null });
        renderCategoriesPopover();
    });
    const noneBtn = el('button', 'cal-btn cal-btn-xs', 'None');
    noneBtn.setAttribute('type', 'button');
    noneBtn.addEventListener('click', () => {
        setFilterOnly({ ...state, categories: [] });
        renderCategoriesPopover();
    });
    btns.append(allBtn, noneBtn);
    head.append(btns);
    popoverEl.append(head);

    const list = el('div', 'cal-pop-list');
    for (const [key, label] of sorted) {
        const row = el('label', 'cal-pop-row');
        const cb = el('input');
        cb.setAttribute('type', 'checkbox');
        cb.checked = state.categories === null || state.categories.includes(key);
        cb.addEventListener('change', () => {
            const cur = state.categories === null ? sorted.map(([k]) => k) : [...state.categories];
            const idx = cur.indexOf(key);
            if (cb.checked && idx < 0) { cur.push(key); }
            if (!cb.checked && idx >= 0) { cur.splice(idx, 1); }
            setFilterOnly({ ...state, categories: cur.length === sorted.length ? null : cur });
        });
        const swatch = el('span', 'cal-swatch');
        swatch.style.backgroundColor = key === '' ? NEUTRAL_COLOR.bg : categoryColor(categoryColorMap.get(key) ?? 0).bg;
        row.append(cb, swatch, el('span', 'cal-pop-label', label), el('span', 'cal-pop-count', String(counts.get(key) ?? 0)));
        list.append(row);
    }
    popoverEl.append(list);
}

function renderActorsPopover(): void {
    clear(popoverEl);
    popoverEl.classList.remove('cal-menu-pop');
    const counts = entryCounts(currentItems, ev => [ev.scope ?? '']);
    const sorted = allActorKeys().sort((a, b) => a === '' ? 1 : b === '' ? -1 : a.localeCompare(b));

    const head = el('div', 'cal-pop-head');
    head.append(el('span', 'cal-pop-title', 'Actors'));
    const btns = el('div', 'cal-pop-btns');
    const allBtn = el('button', 'cal-btn cal-btn-xs', 'All');
    allBtn.setAttribute('type', 'button');
    allBtn.addEventListener('click', () => {
        setFilterOnly({ ...state, actors: null });
        renderActorsPopover();
    });
    const noneBtn = el('button', 'cal-btn cal-btn-xs', 'None');
    noneBtn.setAttribute('type', 'button');
    noneBtn.addEventListener('click', () => {
        setFilterOnly({ ...state, actors: [] });
        renderActorsPopover();
    });
    btns.append(allBtn, noneBtn);
    head.append(btns);
    popoverEl.append(head);

    const list = el('div', 'cal-pop-list');
    for (const actor of sorted) {
        const row = el('div', 'cal-pop-row');
        const cb = el('input');
        cb.setAttribute('type', 'checkbox');
        cb.checked = state.actors === null || state.actors.includes(actor);
        cb.addEventListener('change', () => {
            const cur = state.actors === null ? [...sorted] : [...state.actors];
            const idx = cur.indexOf(actor);
            if (cb.checked && idx < 0) { cur.push(actor); }
            if (!cb.checked && idx >= 0) { cur.splice(idx, 1); }
            setFilterOnly({ ...state, actors: cur.length === sorted.length ? null : cur });
        });
        row.append(cb, el('span', 'cal-pop-label', actor ? `@${actor}` : 'Unassigned'), el('span', 'cal-pop-count', String(counts.get(actor) ?? 0)));
        if (actor) {
            const isPinned = state.pinned.includes(actor);
            const pinBtn = el('button', isPinned ? 'cal-pin active' : 'cal-pin', '★');
            pinBtn.setAttribute('type', 'button');
            pinBtn.setAttribute('title', isPinned ? 'Unpin quick pill' : 'Pin quick pill');
            pinBtn.addEventListener('click', () => {
                const pinned = isPinned ? state.pinned.filter(p => p !== actor) : [...state.pinned, actor];
                setFilterOnly({ ...state, pinned });
                renderActorsPopover();
            });
            row.append(pinBtn);
        }
        list.append(row);
    }
    popoverEl.append(list);
}

function togglePopover(kind: 'mini' | 'zones' | 'calendars' | 'cats' | 'actors' | 'view', anchor: HTMLElement, alignRight = false): void {
    closeContextMenu();
    if (openPopover === kind) {
        closePopover();
        return;
    }
    openPopover = kind;
    if (kind === 'mini') { renderMiniPopover(); }
    else if (kind === 'zones') { renderZonesPopover(); }
    else if (kind === 'calendars') { renderCalendarsPopover(); }
    else if (kind === 'cats') { renderCategoriesPopover(); }
    else if (kind === 'actors') { renderActorsPopover(); }
    else { renderViewPopover(); }
    popoverEl.classList.remove('cal-hidden');
    positionPopup(popoverEl, anchor, alignRight);
}

// --- Event wiring ---
btnToday.addEventListener('click', () => setStateAndLoad({ ...state, date: todayLocal() }));
btnPrev.addEventListener('click', () => setStateAndLoad({ ...state, date: step(state.view, state.date, -1) }));
btnNext.addEventListener('click', () => setStateAndLoad({ ...state, date: step(state.view, state.date, 1) }));
btnDateTitle.addEventListener('click', e => { e.stopPropagation(); togglePopover('mini', btnDateTitle); });
btnZones.addEventListener('click', e => { e.stopPropagation(); togglePopover('zones', btnZones, true); });
btnView.addEventListener('click', e => { e.stopPropagation(); togglePopover('view', btnView, true); });
btnCalendars.addEventListener('click', e => { e.stopPropagation(); togglePopover('calendars', btnCalendars); });
btnCats.addEventListener('click', e => { e.stopPropagation(); togglePopover('cats', btnCats); });
btnActors.addEventListener('click', e => { e.stopPropagation(); togglePopover('actors', btnActors); });
btnRefresh.addEventListener('click', () => requestLoad(true));
btnReset.addEventListener('click', () => {
    searchInput.value = '';
    setFilterOnly({ ...state, categories: null, actors: null, text: '' });
});
searchInput.addEventListener('input', () => setFilterOnly({ ...state, text: searchInput.value }));

document.addEventListener('click', e => {
    const target = e.target as Node;
    if (openPopover && !popoverEl.contains(target)) { closePopover(); }
    if (contextEvent && !ctxMenuEl.contains(target)) { closeContextMenu(); }
});
window.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
        if (contextEvent) { closeContextMenu(); }
        else if (openPopover) { closePopover(); }
        else if (selectedEvent) { closeDetail(); }
    }
});

window.addEventListener('message', event => {
    const msg = event.data as HostMessage | undefined;
    if (!msg || typeof msg !== 'object') { return; }
    if (msg.type === 'events') {
        if (msg.requestId !== eventsRequestId) { return; }
        loading = false;
        currentItems = msg.items;
        currentTruncated = msg.truncated;
        currentErrors = msg.errors;
        currentProviders = msg.providers;
        if (Array.isArray(msg.categories)) {
            knownCategories = msg.categories;
            rebuildColorMap();
        }
        if (Array.isArray(msg.actors)) {
            knownActors = msg.actors;
        }
        if (Array.isArray(msg.calendars)) {
            knownCalendars = msg.calendars;
        }
        if (selectedEvent && !currentItems.some(item => refKey(item.ref) === refKey(selectedEvent!.ref))) {
            selectedEvent = undefined;
            selectedDetail = undefined;
            detailError = undefined;
            detailLoading = false;
        }
        updateToolbar();
        renderBanners();
        renderAll();
        return;
    }
    if (msg.type === 'silentUpdate') {
        // Never close or overwrite an open popover/dropdown, context menu, or detail drawer.
        currentItems = msg.items;
        currentTruncated = msg.truncated;
        currentErrors = msg.errors;
        if (Array.isArray(msg.calendars)) {
            knownCalendars = msg.calendars;
        }
        updateToolbar();
        renderBanners();
        renderAll();
        return;
    }
    if (msg.type === 'detail') {
        if (msg.requestId !== detailRequestId) { return; }
        detailLoading = false;
        if ('error' in msg) {
            detailError = `${msg.error.message} (${msg.error.code})`;
            selectedDetail = undefined;
        } else {
            selectedDetail = msg.event;
            detailError = undefined;
        }
        renderDetail();
        return;
    }
    if (msg.type === 'actionResult') {
        showToast(msg.message, !msg.ok);
        return;
    }
    if (msg.type === 'visible') {
        requestLoad(false);
    }
});

setInterval(updateNowLines, 60_000);

persistState();
updateToolbar();
vscode.postMessage({ type: 'ready' });
requestLoad(false);
