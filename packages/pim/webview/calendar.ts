// Implementation: SPEC_PIM_CALENDARVIEW
// Requirements: REQ_PIM_CALENDARVIEW
// Calendar webview matching the approved prototype layout (Slice A writes). All event text uses textContent only.

import {
    allDayBars, blockBox, cardLevel, categoriesOf, categoryColor, categoryKey, dayHasEvents,
    daySegments, entryCounts, eventColor, HOUR_PX, hourRange, isRealDate, isScopeCategory, layoutColumns, marks,
    matchesFilter, MAX_EXTRA_ZONES, miniMonth, monthCells, NEUTRAL_COLOR, quickActors, rangeTitle,
    rangeToLoad, SCHEDULE_FIRST_HOUR, SCHEDULE_LAST_HOUR, scheduleLanes, shouldIncludeBodyPatch, step, todayLocal,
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
    | {
        type: 'writeResult';
        requestId: number;
        action: 'create' | 'update' | 'delete' | 'setScope' | 'setCategories';
        ok: boolean;
        event?: EventDetail;
        error?: { code: string; message: string };
    }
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
const btnNew = el('button', 'cal-btn cal-btn-primary', '+ New');
btnNew.setAttribute('type', 'button');
btnNew.setAttribute('title', 'New appointment (without participants)');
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
rightGroup.append(btnNew, btnView, btnRefresh);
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

let pendingEditAfterDetail: string | undefined;

function selectEvent(event: LayoutEvent): void {
    closeContextMenu();
    if (pendingEditAfterDetail !== refKey(event.ref)) {
        pendingEditAfterDetail = undefined;
    }
    selectedEvent = event;
    selectedDetail = undefined;
    detailError = undefined;
    detailLoading = true;
    const requestId = ++detailRequestId;
    renderAll();
    vscode.postMessage({ type: 'detail', requestId, ref: event.ref });
}

function closeDetail(): void {
    pendingEditAfterDetail = undefined;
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

function hasEventParticipants(ev: LayoutEvent): boolean {
    return ev.hasParticipants === true || (ev.meetingStatus !== undefined && ev.meetingStatus !== 'nonMeeting');
}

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
    if (!hasEventParticipants(ev)) {
        addItem('Edit appointment', () => {
            if (selectedEvent && refKey(selectedEvent.ref) === refKey(ev.ref) && selectedDetail) {
                openEditDraft(ev, selectedDetail);
            } else {
                pendingEditAfterDetail = refKey(ev.ref);
                selectEvent(ev);
            }
        });
        addItem('Delete appointment', () => {
            const expectedModified = (selectedEvent && refKey(selectedEvent.ref) === refKey(ev.ref) ? selectedDetail?.lastModified : undefined) ?? ev.lastModified;
            vscode.postMessage({
                type: 'deleteEvent',
                requestId: ++writeRequestId,
                ref: ev.ref,
                ...(expectedModified ? { expectedModified } : {}),
            });
        });
    }
    addItem('Open in Outlook', () => vscode.postMessage({ type: 'reveal', ref: ev.ref }));
    if (ev.scope) {
        addItem(`Ask @${ev.scope}`, () => vscode.postMessage({ type: 'ask', ref: ev.ref }));
        addItem(`Open @${ev.scope} chat`, () => vscode.postMessage({ type: 'openActor', ref: ev.ref }));
    }
    ctxMenuEl.classList.remove('cal-hidden');
    ctxMenuEl.style.left = `${Math.max(8, Math.min(window.innerWidth - 200, e.clientX))}px`;
    ctxMenuEl.style.top = `${Math.max(8, Math.min(window.innerHeight - 200, e.clientY))}px`;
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
        const addBtn = el('button', 'cal-day-add', '+');
        addBtn.setAttribute('type', 'button');
        addBtn.setAttribute('title', `New appointment on ${day}`);
        addBtn.setAttribute('aria-label', `New appointment on ${day}`);
        addBtn.addEventListener('click', (e) => { e.stopPropagation(); openNewDraft(day); });
        head.append(el('span', 'cal-day-weekday', weekday), el('span', 'cal-day-num', String(d)), addBtn);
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
            row.addEventListener('click', () => openNewDraft(day, h));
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
        const numRow = el('div', 'cal-month-head-row');
        const numBtn = el('button', 'cal-month-daynum', String(Number(cell.date.slice(8, 10))));
        numBtn.setAttribute('type', 'button');
        numBtn.addEventListener('click', () => setStateAndLoad({ ...state, view: 'day', date: cell.date }));
        const addBtn = el('button', 'cal-month-add', '+');
        addBtn.setAttribute('type', 'button');
        addBtn.setAttribute('title', `New appointment on ${cell.date}`);
        addBtn.setAttribute('aria-label', `New appointment on ${cell.date}`);
        addBtn.addEventListener('click', (e) => { e.stopPropagation(); openNewDraft(cell.date); });
        numRow.append(numBtn, addBtn);
        box.append(numRow);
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

interface DraftState {
    mode: 'create' | 'edit';
    calendarKey: string;
    ref?: LayoutEvent['ref'];
    expectedModified?: string;
    subject: string;
    day: string;
    endDay: string;
    fromTime: string;
    toTime: string;
    allDay: boolean;
    location: string;
    body: string;
    initialBody: string;
    bodyLoaded: boolean;
    bodyTruncated: boolean;
    scope: string;
    categories: string[];
    busyStatus: LayoutEvent['busyStatus'];
    sensitivity: LayoutEvent['sensitivity'];
    reminderMinutes: string;
    error?: string;
    saving: boolean;
}

let draft: DraftState | undefined;
let paneOverlay = true;
let writeRequestId = 0;
let catPopEl: HTMLElement | undefined;
let clockPopEl: HTMLElement | undefined;

function closePanePopovers(): void {
    catPopEl?.remove();
    catPopEl = undefined;
    clockPopEl?.remove();
    clockPopEl = undefined;
}

document.addEventListener('click', () => closePanePopovers());
document.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Escape' && (catPopEl || clockPopEl)) {
        e.stopPropagation();
        closePanePopovers();
    }
});

function paneIconSvg(kind: 'trash' | 'dock' | 'undock' | 'external' | 'close' | 'clock' | 'globe' | 'bell'): SVGSVGElement {
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', '15');
    svg.setAttribute('height', '15');
    svg.setAttribute('viewBox', '0 0 16 16');
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.4');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    const paths: Record<string, string> = {
        trash: 'M2.5 4h11M6 4V2.5h4V4M4 4l.7 9.5h6.6L12 4M6.5 7v4M9.5 7v4',
        dock: 'M2.5 2.5h11v11h-11zM9.5 2.5v11M4.5 8h3.5M6.5 6.3 8.2 8 6.5 9.7',
        undock: 'M2.5 2.5h11v11h-11zM9.5 2.5v11M8 8H4.5M6.2 6.3 4.5 8l1.7 1.7',
        external: 'M6 3H3v10h10v-3M9 3h4v4M13 3L7 9',
        close: 'M3.5 3.5l9 9M12.5 3.5l-9 9',
        clock: 'M8 2.2a5.8 5.8 0 1 0 0 11.6A5.8 5.8 0 0 0 8 2.2zM8 4.8V8l2.2 1.4',
        globe: 'M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2zM2 8h12M8 2c2 2.2 2 9.8 0 12M8 2c-2 2.2-2 9.8 0 12',
        bell: 'M8 2.5a3.5 3.5 0 0 0-3.5 3.5v2.2L3 10.5h10l-1.5-2.3V6A3.5 3.5 0 0 0 8 2.5zM6.5 12a1.5 1.5 0 0 0 3 0',
    };
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', paths[kind]);
    svg.append(p);
    return svg;
}

function makePaneIconBtn(kind: 'trash' | 'dock' | 'undock' | 'external' | 'close', title: string, onClick: () => void, cls = 'cal-btn cal-btn-icon'): HTMLButtonElement {
    const b = el('button', cls) as HTMLButtonElement;
    b.type = 'button';
    b.title = title;
    b.setAttribute('aria-label', title);
    b.append(paneIconSvg(kind));
    b.addEventListener('click', ev => { ev.stopPropagation(); onClick(); });
    return b;
}

function openClockPicker(anchor: HTMLElement, current: string, onPick: (hm: string) => void): void {
    closePanePopovers();
    const parts = (current || '09:00').split(':').map(Number);
    let hour = Number.isFinite(parts[0]) ? Math.max(0, Math.min(23, parts[0])) : 9;
    let minute = Number.isFinite(parts[1]) ? Math.round((parts[1] || 0) / 5) * 5 % 60 : 0;
    let mode: 'hour' | 'min' = 'hour';

    const pop = el('div', 'jv-clock');
    pop.addEventListener('click', ev => ev.stopPropagation());
    const rect = anchor.getBoundingClientRect();
    pop.style.top = `${Math.min(window.innerHeight - 290, rect.bottom + 6)}px`;
    pop.style.left = `${Math.max(8, Math.min(window.innerWidth - 232, rect.right - 220))}px`;

    const draw = (): void => {
        clear(pop);
        const head = el('div', 'jv-clock-head');
        const hBtn = el('button', mode === 'hour' ? 'on' : '', pad2(hour)) as HTMLButtonElement;
        hBtn.type = 'button';
        hBtn.addEventListener('click', () => { mode = 'hour'; draw(); });
        const mBtn = el('button', mode === 'min' ? 'on' : '', pad2(minute)) as HTMLButtonElement;
        mBtn.type = 'button';
        mBtn.addEventListener('click', () => { mode = 'min'; draw(); });
        head.append(hBtn, el('span', '', ':'), mBtn);
        pop.append(head);

        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        svg.setAttribute('viewBox', '0 0 220 220');
        const face = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        face.setAttribute('class', 'face');
        face.setAttribute('cx', '110');
        face.setAttribute('cy', '110');
        face.setAttribute('r', '104');
        svg.append(face);

        const cx = 110;
        const cy = 110;
        const isInner = mode === 'hour' && (hour === 0 || hour >= 13);
        const rHand = mode === 'hour' ? (isInner ? 58 : 86) : 86;
        const angle = mode === 'hour' ? ((hour % 12) / 12) * Math.PI * 2 - Math.PI / 2 : (minute / 60) * Math.PI * 2 - Math.PI / 2;
        const hx = cx + Math.cos(angle) * rHand;
        const hy = cy + Math.sin(angle) * rHand;

        const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
        line.setAttribute('class', 'hand');
        line.setAttribute('x1', String(cx));
        line.setAttribute('y1', String(cy));
        line.setAttribute('x2', String(hx));
        line.setAttribute('y2', String(hy));
        svg.append(line);

        const knob = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        knob.setAttribute('class', 'knob');
        knob.setAttribute('cx', String(hx));
        knob.setAttribute('cy', String(hy));
        knob.setAttribute('r', '15');
        svg.append(knob);

        if (mode === 'hour') {
            for (let i = 0; i < 12; i++) {
                const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
                const outerVal = i === 0 ? 12 : i;
                const innerVal = i === 0 ? 0 : i + 12;
                const to = document.createElementNS('http://www.w3.org/2000/svg', 'text');
                to.setAttribute('x', String(cx + Math.cos(a) * 86));
                to.setAttribute('y', String(cy + Math.sin(a) * 86));
                if (hour === outerVal) { to.setAttribute('class', 'sel'); }
                to.textContent = String(outerVal);
                svg.append(to);
                const ti = document.createElementNS('http://www.w3.org/2000/svg', 'text');
                ti.setAttribute('x', String(cx + Math.cos(a) * 58));
                ti.setAttribute('y', String(cy + Math.sin(a) * 58));
                ti.setAttribute('class', hour === innerVal ? 'inner sel' : 'inner');
                ti.textContent = pad2(innerVal);
                svg.append(ti);
            }
        } else {
            for (let i = 0; i < 12; i++) {
                const val = i * 5;
                const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
                const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
                t.setAttribute('x', String(cx + Math.cos(a) * 86));
                t.setAttribute('y', String(cy + Math.sin(a) * 86));
                if (minute === val) { t.setAttribute('class', 'sel'); }
                t.textContent = pad2(val);
                svg.append(t);
            }
        }

        svg.addEventListener('click', ev => {
            const sr = svg.getBoundingClientRect();
            const dx = ev.clientX - sr.left - cx;
            const dy = ev.clientY - sr.top - cy;
            const dist = Math.hypot(dx, dy);
            let deg = (Math.atan2(dy, dx) * 180) / Math.PI + 90;
            if (deg < 0) { deg += 360; }
            if (mode === 'hour') {
                const sector = Math.round(deg / 30) % 12;
                hour = dist < 72 ? (sector === 0 ? 0 : sector + 12) : (sector === 0 ? 12 : sector);
                mode = 'min';
                draw();
            } else {
                minute = (Math.round(deg / 30) % 12) * 5;
                closePanePopovers();
                onPick(`${pad2(hour)}:${pad2(minute)}`);
            }
        });
        pop.append(svg);
    };
    draw();
    document.body.append(pop);
    clockPopEl = pop;
}

function openCategoryMultiPopover(
    anchor: HTMLElement,
    selected: readonly string[],
    onToggle: (next: string[]) => void,
): void {
    closePanePopovers();
    const pop = el('div', 'jv-catpop');
    pop.addEventListener('click', ev => ev.stopPropagation());
    const rect = anchor.getBoundingClientRect();
    pop.style.top = `${Math.min(window.innerHeight - 240, rect.bottom + 4)}px`;
    pop.style.left = `${Math.max(8, Math.min(window.innerWidth - 220, rect.left))}px`;
    pop.style.minWidth = `${Math.max(180, rect.width)}px`;

    const allCatNames = [...new Set([
        ...knownCategories.map(c => c.name).filter(n => !isScopeCategory(n)),
        ...selected,
    ])];
    if (allCatNames.length === 0) {
        pop.append(el('div', 'cal-detail-hint', 'No categories available'));
    } else {
        for (const catName of allCatNames) {
            const row = el('label', 'cal-allday-check-row');
            const cb = el('input') as HTMLInputElement;
            cb.type = 'checkbox';
            cb.checked = selected.includes(catName);
            cb.addEventListener('change', () => {
                const next = cb.checked ? [...new Set([...selected, catName])] : selected.filter(x => x !== catName);
                closePanePopovers();
                onToggle(next);
            });
            const dot = el('span', 'jv-dot-cat');
            const colorIdx = categoryColorMap.get(categoryKey(catName));
            dot.style.backgroundColor = colorIdx !== undefined ? categoryColor(colorIdx).bg : NEUTRAL_COLOR.bg;
            row.append(cb, dot, el('span', '', catName));
            pop.append(row);
        }
    }
    document.body.append(pop);
    catPopEl = pop;
}

function pad2(n: number): string { return String(n).padStart(2, '0'); }

function defaultCalendarKey(): string {
    const preferred = knownCalendars.find(c => c.visible && c.isDefault)
        ?? knownCalendars.find(c => c.visible)
        ?? knownCalendars[0];
    return preferred?.key ?? '';
}

function parseCalendarKey(key: string): { provider: string; account: string; calendar: string } | undefined {
    const first = key.indexOf(':');
    if (first <= 0) { return undefined; }
    const second = key.indexOf(':', first + 1);
    if (second <= first + 1) { return undefined; }
    const provider = key.slice(0, first);
    const account = key.slice(first + 1, second);
    const calendar = key.slice(second + 1);
    return provider && account && calendar ? { provider, account, calendar } : undefined;
}

function defaultDraftTimes(startHour?: number): { fromTime: string; toTime: string } {
    const now = new Date();
    const hour = startHour !== undefined ? Math.min(22, Math.max(0, startHour)) : Math.min(22, Math.max(8, now.getHours() + 1));
    return {
        fromTime: `${pad2(hour)}:00`,
        toTime: `${pad2(Math.min(23, hour + 1))}:00`,
    };
}

function addMinutesToTime(day: string, hm: string, mins: number): { day: string; hm: string } {
    const [y, m, d] = day.split('-').map(Number);
    const [hh, mm] = hm.split(':').map(Number);
    const dt = new Date(y, m - 1, d, hh, mm + mins);
    return {
        day: `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`,
        hm: `${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`,
    };
}

function openNewDraft(dateStr?: string, startHour?: number): void {
    const targetDate = dateStr && isRealDate(dateStr) ? dateStr : state.date;
    const { fromTime, toTime } = defaultDraftTimes(startHour);
    selectedEvent = undefined;
    selectedDetail = undefined;
    detailError = undefined;
    detailLoading = false;
    pendingEditAfterDetail = undefined;
    draft = {
        mode: 'create',
        calendarKey: defaultCalendarKey(),
        subject: '',
        day: targetDate,
        endDay: targetDate,
        fromTime,
        toTime,
        allDay: false,
        location: '',
        body: '',
        initialBody: '',
        bodyLoaded: true,
        bodyTruncated: false,
        scope: '',
        categories: [],
        busyStatus: 'busy',
        sensitivity: 'normal',
        reminderMinutes: '15',
        saving: false,
    };
    renderDetail();
    const titleEl = detailPane.querySelector<HTMLInputElement>('[data-k="subject"]');
    titleEl?.focus();
}

function openEditDraft(ev: LayoutEvent, detail?: EventDetail): void {
    const day = ev.start.slice(0, 10);
    const endDay = ev.allDay ? ev.end.slice(0, 10) : ev.end.slice(0, 10);
    const fromTime = ev.allDay ? '09:00' : (ev.start.slice(11, 16) || '09:00');
    const toTime = ev.allDay ? '10:00' : (ev.end.slice(11, 16) || '10:00');
    draft = {
        mode: 'edit',
        calendarKey: `${ev.ref.provider}:${ev.ref.account}:${ev.calendar}`,
        ref: ev.ref,
        expectedModified: detail?.lastModified ?? ev.lastModified,
        subject: ev.subject,
        day,
        endDay: endDay < day ? day : endDay,
        fromTime,
        toTime,
        allDay: ev.allDay,
        location: ev.location,
        body: detail?.body ?? '',
        initialBody: detail?.body ?? '',
        bodyLoaded: detail !== undefined,
        bodyTruncated: detail?.bodyTruncated === true,
        scope: ev.scope ?? '',
        categories: categoriesOf(ev).filter(c => !isScopeCategory(c)),
        busyStatus: ev.busyStatus,
        sensitivity: ev.sensitivity,
        reminderMinutes: ev.reminderMinutes != null ? String(ev.reminderMinutes) : '',
        saving: false,
    };
    renderDetail();
}

function cancelDraft(): void {
    const wasUntitledCreate = draft?.mode === 'create' && !draft.subject.trim();
    draft = undefined;
    if (wasUntitledCreate) {
        showToast('Appointment without title discarded.', false);
    }
    renderDetail();
}

function composeIso(day: string, hm: string, allDay: boolean): string {
    return allDay ? day : `${day}T${hm || '09:00'}`;
}

function commitDraft(patch: Partial<DraftState>): void {
    if (!draft) { return; }
    Object.assign(draft, patch);
    if (draft.endDay < draft.day) {
        draft.endDay = draft.day;
    }
    if (!draft.allDay && draft.endDay === draft.day && draft.toTime <= draft.fromTime) {
        const next = addMinutesToTime(draft.day, draft.fromTime, 30);
        draft.endDay = next.day;
        draft.toTime = next.hm;
    }
    draft.error = undefined;

    const subject = draft.subject.trim();
    if (draft.mode === 'create') {
        if (!subject) {
            renderDetail();
            return;
        }
        const target = parseCalendarKey(draft.calendarKey);
        if (!target) {
            draft.error = 'No target calendar available.';
            renderDetail();
            return;
        }
        const remTrim = draft.reminderMinutes.trim();
        const reminderMinutes = remTrim === '' ? null : Number(remTrim);
        draft.saving = true;
        renderDetail();
        vscode.postMessage({
            type: 'createEvent',
            requestId: ++writeRequestId,
            input: {
                provider: target.provider,
                account: target.account,
                calendar: target.calendar,
                subject,
                start: composeIso(draft.day, draft.fromTime, draft.allDay),
                end: composeIso(draft.endDay, draft.toTime, draft.allDay),
                allDay: draft.allDay,
                location: draft.location,
                body: draft.body,
                busyStatus: draft.busyStatus,
                sensitivity: draft.sensitivity,
                reminderMinutes,
                categories: draft.categories,
                scope: draft.scope.trim() || null,
            },
        });
        return;
    }

    if (!subject) {
        draft.error = 'Title is required.';
        renderDetail();
        return;
    }
    if (!draft.ref) { return; }
    const remTrim = draft.reminderMinutes.trim();
    const reminderMinutes = remTrim === '' ? null : Number(remTrim);
    draft.saving = true;
    renderDetail();
    vscode.postMessage({
        type: 'updateEvent',
        requestId: ++writeRequestId,
        ref: draft.ref,
        patch: {
            subject,
            start: composeIso(draft.day, draft.fromTime, draft.allDay),
            end: composeIso(draft.endDay, draft.toTime, draft.allDay),
            allDay: draft.allDay,
            location: draft.location,
            ...(shouldIncludeBodyPatch(draft) ? { body: draft.body } : {}),
            busyStatus: draft.busyStatus,
            sensitivity: draft.sensitivity,
            reminderMinutes,
            categories: draft.categories,
            scope: draft.scope.trim() || null,
            ...(draft.expectedModified ? { expectedModified: draft.expectedModified } : {}),
        },
    });
}

btnNew.addEventListener('click', () => openNewDraft());

function makePaneField(label: string, ...controls: HTMLElement[]): HTMLElement {
    const f = el('div', 'cal-field');
    f.append(el('div', 'cal-field-label', label), ...controls);
    return f;
}

function makePaneInput(
    type: 'text' | 'date' | 'time' | 'area',
    key: string,
    value: string,
    disabled: boolean,
    onChange: (val: string) => void,
    placeholder = '',
): HTMLInputElement | HTMLTextAreaElement {
    const input = (type === 'area' ? el('textarea', 'cal-field-textarea') : el('input', 'cal-field-input')) as HTMLInputElement | HTMLTextAreaElement;
    if (type !== 'area') {
        (input as HTMLInputElement).type = type;
    }
    if (type === 'time') {
        (input as HTMLInputElement).step = '900';
    }
    input.value = value;
    input.disabled = disabled;
    input.setAttribute('data-k', key);
    if (placeholder) { input.setAttribute('placeholder', placeholder); }
    input.addEventListener('change', () => onChange(input.value));
    return input;
}

function makePaneSelect(
    value: string,
    options: readonly (readonly [string, string])[],
    disabled: boolean,
    onChange: (val: string) => void,
): HTMLSelectElement {
    const s = el('select', 'cal-field-input') as HTMLSelectElement;
    for (const [val, label] of options) {
        const o = el('option', '', label) as HTMLOptionElement;
        o.value = val;
        if (val === value) { o.selected = true; }
        s.append(o);
    }
    s.value = value;
    s.disabled = disabled;
    s.addEventListener('change', () => onChange(s.value));
    return s;
}

function makePaneCheck(label: string, checked: boolean, disabled: boolean, onChange: (val: boolean) => void): HTMLElement {
    const row = el('label', 'cal-allday-check-row');
    const c = el('input') as HTMLInputElement;
    c.type = 'checkbox';
    c.checked = checked;
    c.disabled = disabled;
    c.addEventListener('change', () => onChange(c.checked));
    row.append(c, el('span', '', label));
    return row;
}

function makeTwoCol(a: HTMLElement, b: HTMLElement): HTMLElement {
    const r = el('div', 'cal-field-row');
    r.append(a, b);
    return r;
}

function renderUnifiedPane(opts: {
    isDraft: boolean;
    hasParts: boolean;
    title: string;
    calendarKey: string;
    day: string;
    endDay: string;
    fromTime: string;
    toTime: string;
    allDay: boolean;
    location: string;
    body: string;
    bodyLoaded: boolean;
    bodyTruncated: boolean;
    scope: string;
    categories: string[];
    busyStatus: LayoutEvent['busyStatus'];
    sensitivity: LayoutEvent['sensitivity'];
    reminderMinutes: string;
    error?: string;
    saving?: boolean;
    ref?: LayoutEvent['ref'];
    expectedModified?: string;
    ev?: LayoutEvent;
    onChange: (patch: Partial<DraftState>) => void;
    onMetadataChange?: (scope: string | null, categories: string[]) => void;
    onClose: () => void;
}): void {
    closePanePopovers();
    detailPane.classList.remove('cal-hidden');
    detailPane.classList.add('jv-pane');
    detailPane.classList.toggle('overlay', paneOverlay);
    const ro = opts.hasParts;

    // --- Header (exact accepted 0dcbc7d layout: wrapping title + icons, status + equal Actor buttons) ---
    const bar = el('div', 'jv-bar');
    const titleInput = el('textarea', 'jv-title') as HTMLTextAreaElement;
    titleInput.rows = 1;
    titleInput.value = opts.title;
    titleInput.placeholder = 'Add a title';
    titleInput.disabled = ro;
    titleInput.setAttribute('data-k', 'subject');
    titleInput.addEventListener('change', () => opts.onChange({ subject: titleInput.value }));
    titleInput.addEventListener('keydown', ev => {
        if (ev.key === 'Enter' && !ev.shiftKey) {
            ev.preventDefault();
            titleInput.blur();
        }
    });
    bar.append(titleInput);

    if (!opts.isDraft && !opts.hasParts && opts.ref) {
        const ref = opts.ref;
        const expectedModified = opts.expectedModified;
        bar.append(makePaneIconBtn('trash', 'Delete appointment', () => {
            vscode.postMessage({
                type: 'deleteEvent',
                requestId: ++writeRequestId,
                ref,
                ...(expectedModified ? { expectedModified } : {}),
            });
        }, 'cal-btn cal-btn-icon jv-danger'));
    }
    bar.append(makePaneIconBtn(
        paneOverlay ? 'dock' : 'undock',
        paneOverlay ? 'Dock panel beside calendar' : 'Float panel wider over calendar',
        () => {
            paneOverlay = !paneOverlay;
            detailPane.classList.toggle('overlay', paneOverlay);
            renderDetail();
        },
    ));
    if (!opts.isDraft && opts.ref) {
        const ref = opts.ref;
        bar.append(makePaneIconBtn('external', 'Open in Outlook', () => vscode.postMessage({ type: 'reveal', ref })));
    }
    bar.append(makePaneIconBtn('close', 'Close', opts.onClose));

    // Second header row: status left, equal Actor buttons right
    const actionsRow = el('div', 'jv-actions');
    const statusText = opts.error
        ? 'Not saved'
        : opts.saving
            ? 'Saving…'
            : opts.isDraft
                ? 'Draft — saved as soon as it has a title'
                : '✓ Saved';
    actionsRow.append(el('span', opts.error ? 'jv-status jv-unsaved' : 'jv-status', statusText));
    actionsRow.append(el('span', 'jv-grow'));

    const who = opts.scope;
    const askBtn = el('button', 'cal-btn jv-actor') as HTMLButtonElement;
    askBtn.type = 'button';
    askBtn.append(jarvisSvg(), el('span', '', who ? `Ask @${who}` : 'Ask Actor'));
    askBtn.disabled = !who || opts.isDraft || !opts.ref;
    if (opts.ref) {
        const ref = opts.ref;
        askBtn.addEventListener('click', () => vscode.postMessage({ type: 'ask', ref }));
    }
    const chatBtn = el('button', 'cal-btn') as HTMLButtonElement;
    chatBtn.type = 'button';
    chatBtn.textContent = 'Open chat';
    chatBtn.disabled = !who || opts.isDraft || !opts.ref;
    if (opts.ref) {
        const ref = opts.ref;
        chatBtn.addEventListener('click', () => vscode.postMessage({ type: 'openActor', ref }));
    }
    actionsRow.append(askBtn, chatBtn);
    bar.append(actionsRow);
    detailPane.append(bar);

    if (opts.error) {
        detailPane.append(el('div', 'cal-banner cal-banner-error', opts.error));
    }

    const scroll = el('div', 'jv-scroll');
    const body = el('div', 'cal-detail-body-wrap');

    // --- Time block: START & END rows with date + time + clock picker + timezone globe ---
    const makeWhenRow = (label: string, dayVal: string, timeVal: string, onDay: (v: string) => void, onTime: (v: string) => void): HTMLElement => {
        const row = el('div', 'jv-when');
        const dateIn = makePaneInput('date', label === 'Start' ? 'day' : 'endDay', dayVal, ro, onDay);
        row.append(dateIn);
        if (!opts.allDay) {
            const timeWrap = el('div', 'jv-time');
            const timeIn = makePaneInput('time', label === 'Start' ? 'fromTime' : 'toTime', timeVal, ro, onTime);
            const clockBtn = el('button', 'cal-btn cal-btn-icon') as HTMLButtonElement;
            clockBtn.type = 'button';
            clockBtn.title = 'Pick time';
            clockBtn.disabled = ro;
            clockBtn.append(paneIconSvg('clock'));
            clockBtn.addEventListener('click', ev => {
                ev.stopPropagation();
                openClockPicker(clockBtn, timeVal, onTime);
            });
            timeWrap.append(timeIn, clockBtn);
            row.append(timeWrap);
        }
        const globe = el('span', 'jv-globe');
        globe.title = `Time zone: ${localZone}`;
        globe.append(paneIconSvg('globe'));
        row.append(globe);
        return makePaneField(label, row);
    };

    body.append(makeWhenRow('Start', opts.day, opts.fromTime, val => opts.onChange({ day: val }), val => opts.onChange({ fromTime: val })));
    body.append(makeWhenRow('End', opts.endDay, opts.toTime, val => opts.onChange({ endDay: val }), val => opts.onChange({ toTime: val })));

    // Timing row: All day + bell reminder + Show As
    const timing = el('div', 'jv-timing');
    timing.append(makePaneCheck('All day', opts.allDay, ro, val => opts.onChange({ allDay: val })));
    const remWrap = el('span', 'jv-rem-wrap');
    remWrap.append(paneIconSvg('bell'));
    const remSelect = makePaneSelect(
        opts.reminderMinutes,
        [['', 'No reminder'], ['0', 'At start'], ['5', '5 min before'], ['15', '15 min before'], ['60', '1 hour before'], ['1440', '1 day before']],
        ro,
        val => opts.onChange({ reminderMinutes: val }),
    );
    remWrap.append(remSelect);
    timing.append(remWrap);
    const showSelect = makePaneSelect(
        opts.busyStatus,
        [
            ['free', 'Free'],
            ['tentative', 'Tentative'],
            ['busy', 'Busy'],
            ['outOfOffice', 'Out of Office'],
            ['workingElsewhere', 'Working Elsewhere'],
        ],
        ro,
        val => opts.onChange({ busyStatus: val as LayoutEvent['busyStatus'] }),
    );
    timing.append(showSelect);
    body.append(timing);

    body.append(el('hr', 'jv-sep'));

    // --- Actor-Tag & Categories multi-select dropdown ---
    const actorNames = [...new Set([
        ...knownActors,
        ...(opts.scope ? [opts.scope] : []),
    ])].sort((a, b) => a.localeCompare(b));
    const actorSelect = makePaneSelect(
        opts.scope,
        [['', 'None'], ...actorNames.map(a => [a, `@${a}`] as const)],
        false,
        val => {
            if (opts.hasParts && opts.onMetadataChange) {
                opts.onMetadataChange(val || null, opts.categories);
            } else {
                opts.onChange({ scope: val });
            }
        },
    );

    const catTrigger = el('button', 'jv-input jv-multi') as HTMLButtonElement;
    catTrigger.type = 'button';
    const catChips = el('span', 'jv-chips');
    if (opts.categories.length === 0) {
        catChips.append(el('span', 'cal-detail-hint', 'None'));
    } else {
        for (const catName of opts.categories) {
            const tag = el('span', 'jv-tag', catName);
            const colorIdx = categoryColorMap.get(categoryKey(catName));
            const colors = colorIdx !== undefined ? categoryColor(colorIdx) : NEUTRAL_COLOR;
            tag.style.setProperty('--cat', colors.bg);
            tag.style.setProperty('--cat-text', colors.text);
            catChips.append(tag);
        }
    }
    catTrigger.append(catChips, el('span', 'cal-caret', '▾'));
    catTrigger.addEventListener('click', ev => {
        ev.stopPropagation();
        openCategoryMultiPopover(catTrigger, opts.categories, next => {
            if (opts.hasParts && opts.onMetadataChange) {
                opts.onMetadataChange(opts.scope || null, next);
            } else {
                opts.onChange({ categories: next });
            }
        });
    });

    body.append(makeTwoCol(makePaneField('Actor-Tag', actorSelect), makePaneField('Categories', catTrigger)));

    // --- Organizer / Attendees (only when meeting has participants) ---
    if (opts.ev && opts.hasParts) {
        const peopleParts: string[] = [];
        if (opts.ev.organizer) {
            peopleParts.push(opts.ev.organizer.address ? `${opts.ev.organizer.name} <${opts.ev.organizer.address}>` : opts.ev.organizer.name);
        }
        if (selectedDetail && selectedDetail.attendees.length > 0) {
            peopleParts.push(...selectedDetail.attendees.map(a => a.name || a.address));
        } else if (opts.ev.attendees && opts.ev.attendees.length > 0) {
            peopleParts.push(...opts.ev.attendees);
        }
        body.append(makePaneField('Organizer / Attendees', el('div', 'cal-field-value', peopleParts.join(', ') || '—')));
    }

    // --- Location / Online Link ---
    body.append(makePaneField('Location / Online Link', makePaneInput('text', 'location', opts.location, ro, val => opts.onChange({ location: val }), 'Room or online link')));

    // --- Notes ---
    const notesControls: HTMLElement[] = [];
    if (!opts.isDraft && detailLoading) {
        notesControls.push(el('div', 'cal-field-value cal-field-notes cal-detail-muted', 'Loading details…'));
    } else if (!opts.isDraft && detailError) {
        notesControls.push(el('div', 'cal-banner cal-banner-error', detailError));
    } else {
        const notesDisabled = ro || opts.bodyTruncated || !opts.bodyLoaded;
        const notesArea = makePaneInput('area', 'body', opts.body, notesDisabled, val => opts.onChange({ body: val }));
        notesArea.setAttribute('rows', '6');
        notesControls.push(notesArea);
        if (opts.bodyTruncated) {
            notesControls.push(el('div', 'cal-detail-hint', 'Notes are truncated (read-only here). Use Edit in Outlook to change notes.'));
            if (opts.ref) {
                const ref = opts.ref;
                const editOutBtn = el('button', 'cal-btn cal-btn-xs', 'Edit in Outlook');
                editOutBtn.setAttribute('type', 'button');
                editOutBtn.addEventListener('click', () => vscode.postMessage({ type: 'reveal', ref }));
                notesControls.push(editOutBtn);
            }
        }
    }
    body.append(makePaneField('Notes', ...notesControls));

    body.append(el('hr', 'jv-sep'));

    // --- Bottom row: Calendar selector + Private checkbox ---
    const bottomRow = el('div', 'jv-timing');
    const calOptions: [string, string][] = knownCalendars.length > 0
        ? knownCalendars.map(c => [c.key, c.isDefault ? 'Calendar (default)' : c.calendar])
        : [[opts.calendarKey, 'Calendar (default)']];
    bottomRow.append(makePaneSelect(opts.calendarKey, calOptions, !opts.isDraft, val => opts.onChange({ calendarKey: val })));
    bottomRow.append(makePaneCheck('Private', opts.sensitivity === 'private', ro, on => {
        opts.onChange({ sensitivity: on ? 'private' : 'normal' });
    }));
    body.append(bottomRow);

    scroll.append(body);
    detailPane.append(scroll);
}

function renderDetail(): void {
    clear(detailPane);
    if (draft) {
        const d = draft;
        renderUnifiedPane({
            isDraft: d.mode === 'create',
            hasParts: false,
            title: d.subject,
            calendarKey: d.calendarKey,
            day: d.day,
            endDay: d.endDay,
            fromTime: d.fromTime,
            toTime: d.toTime,
            allDay: d.allDay,
            location: d.location,
            body: d.body,
            bodyLoaded: d.bodyLoaded,
            bodyTruncated: d.bodyTruncated,
            scope: d.scope,
            categories: d.categories,
            busyStatus: d.busyStatus,
            sensitivity: d.sensitivity,
            reminderMinutes: d.reminderMinutes,
            error: d.error,
            saving: d.saving,
            ref: d.ref,
            expectedModified: d.expectedModified,
            onChange: patch => commitDraft(patch),
            onClose: cancelDraft,
        });
        return;
    }
    if (!selectedEvent) {
        detailPane.classList.add('cal-hidden');
        return;
    }
    const ev = selectedEvent;
    const hasParts = hasEventParticipants(ev);
    const day = ev.start.slice(0, 10);
    const endDay = ev.end.slice(0, 10) < day ? day : ev.end.slice(0, 10);
    const fromTime = ev.allDay ? '09:00' : (ev.start.slice(11, 16) || '09:00');
    const toTime = ev.allDay ? '10:00' : (ev.end.slice(11, 16) || '10:00');
    const cats = categoriesOf(ev).filter(c => !isScopeCategory(c));
    const expectedModified = selectedDetail?.lastModified ?? ev.lastModified;

    renderUnifiedPane({
        isDraft: false,
        hasParts,
        title: ev.subject,
        calendarKey: `${ev.ref.provider}:${ev.ref.account}:${ev.calendar}`,
        day,
        endDay,
        fromTime,
        toTime,
        allDay: ev.allDay,
        location: ev.location,
        body: selectedDetail?.body ?? '',
        bodyLoaded: selectedDetail !== undefined,
        bodyTruncated: selectedDetail?.bodyTruncated === true,
        scope: ev.scope ?? '',
        categories: cats,
        busyStatus: ev.busyStatus,
        sensitivity: ev.sensitivity,
        reminderMinutes: ev.reminderMinutes != null ? String(ev.reminderMinutes) : '',
        ref: ev.ref,
        expectedModified,
        ev,
        onChange: patch => {
            openEditDraft(ev, selectedDetail);
            commitDraft(patch);
        },
        onMetadataChange: (scope, categories) => {
            vscode.postMessage({
                type: 'setEventMetadata',
                requestId: ++writeRequestId,
                ref: ev.ref,
                scope,
                categories,
                ...(expectedModified ? { expectedModified } : {}),
            });
        },
        onClose: closeDetail,
    });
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
            pendingEditAfterDetail = undefined;
            detailError = `${msg.error.message} (${msg.error.code})`;
            selectedDetail = undefined;
        } else {
            selectedDetail = msg.event;
            detailError = undefined;
            if (pendingEditAfterDetail === refKey(msg.event.ref)) {
                pendingEditAfterDetail = undefined;
                const summary = selectedEvent ?? {
                    ...msg.event,
                    attendees: msg.event.attendees.map(a => a.name || a.address).filter(Boolean).slice(0, 10),
                };
                openEditDraft(summary, msg.event);
                return;
            }
        }
        renderDetail();
        return;
    }
    if (msg.type === 'actionResult') {
        showToast(msg.message, !msg.ok);
        return;
    }
    if (msg.type === 'writeResult') {
        if (!msg.ok) {
            const message = msg.error ? `${msg.error.message} (${msg.error.code})` : 'Save failed.';
            if (draft) {
                draft.saving = false;
                draft.error = message;
                renderDetail();
            }
            showToast(message, true);
            return;
        }
        draft = undefined;
        if (msg.action === 'delete') {
            selectedEvent = undefined;
            selectedDetail = undefined;
            showToast('Appointment deleted.', false);
        } else if (msg.event) {
            selectedEvent = {
                ...msg.event,
                attendees: msg.event.attendees.map(a => a.name || a.address).filter(Boolean).slice(0, 10),
            };
            selectedDetail = msg.event;
            showToast(msg.action === 'create' ? 'Appointment created.' : 'Appointment saved.', false);
        }
        renderDetail();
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
