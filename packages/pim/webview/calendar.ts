// Implementation: SPEC_PIM_CALENDARVIEW
// Requirements: REQ_PIM_CALENDARVIEW
// Calendar webview matching the approved prototype layout (Slice A writes). All event text uses textContent only.

import {
    allDayBars, blockBox, cardLevel, categoriesOf, categoryColor, categoryKey, dayHasEvents,
    daySegments, entryCounts, eventColor, HOUR_PX, hourRange, isRealDate, isScopeCategory, layoutColumns, marks,
    matchesFilter, MAX_EXTRA_ZONES, miniMonth, monthCells, NEUTRAL_COLOR, quickActors, rangeTitle,
    rangeToLoad, SCHEDULE_FIRST_HOUR, SCHEDULE_LAST_HOUR, scheduleLanes, step, todayLocal,
    visibleDays, WORK_FIRST_HOUR, WORK_LAST_HOUR, ZONE_CATALOG, zoneLabels, zoneOffset,
    type CalendarFilter, type LayoutEvent, type ScopeColor, type ViewMode,
} from './calendarLayout';
import {
    capabilitiesOf, formFromEvent, isForeignWall, isPast, paneStateOf, participantsSendable, rangeOf, SMTP_RE,
    type PaneDetail, type PaneForm, type Participant,
} from './paneModel';
import { nextRequestId, PaneSession, type SessionHost } from './paneSession';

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

interface TimeZoneInfo {
    id: string;
    name: string;
    biasMinutes: number;
}

interface WaitingItem {
    id: string;
    kind: 'newMeeting' | 'updateMeeting' | 'cancelMeeting';
    provider: string;
    account: string;
    calendar: string;
    scope?: string | null;
    subject: string;
    start: string;
    end: string;
    allDay?: boolean;
    location?: string;
    busyStatus?: LayoutEvent['busyStatus'];
    sensitivity?: LayoutEvent['sensitivity'];
    categories?: string[];
    previousStart?: string;
    previousEnd?: string;
    participants: Participant[];
    teamsMeeting?: boolean;
    updatedAt: string;
}

interface ParticipantResolution {
    input: string;
    resolved: boolean;
    name: string;
    address: string;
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
        waitingItems?: WaitingItem[];
        autoSend?: Record<string, boolean>;
    }
    | {
        type: 'silentUpdate';
        from: string;
        to: string;
        items: LayoutEvent[];
        truncated: boolean;
        errors: HostError[];
        calendars?: CalendarEntryInfo[];
        waitingItems?: WaitingItem[];
        autoSend?: Record<string, boolean>;
    }
    | { type: 'detail'; requestId: number; event: PaneDetail }
    | { type: 'detail'; requestId: number; error: { code: string; message: string } }
    | { type: 'actionResult'; action: 'reveal' | 'openActor' | 'ask' | 'send'; ok: boolean; message: string }
    | {
        type: 'writeResult';
        requestId: number;
        action: string;
        ok: boolean;
        event?: PaneDetail;
        waitingItem?: WaitingItem;
        error?: { code: string; message: string };
    }
    | { type: 'timeZones'; requestId: number; zones: TimeZoneInfo[]; localZoneId: string }
    | { type: 'participantsResolved'; requestId: number; results: ParticipantResolution[] }
    | { type: 'focusWaiting'; actor?: string; waitingId?: string }
    | { type: 'focusEvent'; ref: LayoutEvent['ref'] }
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
let currentItems: LayoutEvent[] = [];
let currentTruncated = false;
let currentErrors: HostError[] = [];
let currentProviders = -1;
let knownCategories: CategoryInfo[] = [];
let categoryColorMap = new Map<string, number>();
let knownActors: string[] = [];
let knownCalendars: CalendarEntryInfo[] = [];
let loading = false;
let hasScrolledInitial = false;
let allDayExpanded = false;
let scrollBodyEl: HTMLElement | undefined;
let miniYear = Number(state.date.slice(0, 4));
let miniMonthIdx = Number(state.date.slice(5, 7)) - 1;
let openPopover: 'mini' | 'zones' | 'calendars' | 'cats' | 'actors' | 'view' | undefined;
let toastTimer: number | undefined;
let contextEvent: LayoutEvent | undefined;
let waitingItems: WaitingItem[] = [];
let autoSendByProvider: Record<string, boolean> = {};
let providerTimeZones: TimeZoneInfo[] = [];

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
const autoSendLabel = el('label', 'cal-autosend');
autoSendLabel.setAttribute('title', 'Only a click here can switch this on');
const autoSendCheck = el('input') as HTMLInputElement;
autoSendCheck.type = 'checkbox';
autoSendCheck.setAttribute('aria-label', 'Auto-send');
autoSendLabel.append(autoSendCheck, el('span', '', 'Auto-send'));

const btnWaiting = el('button', 'cal-btn cal-btn-waiting cal-hidden', '');
btnWaiting.setAttribute('type', 'button');

const btnNew = el('button', 'cal-btn cal-btn-primary', '+ New event');
btnNew.setAttribute('type', 'button');
btnNew.setAttribute('title', 'New appointment or meeting');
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
rightGroup.append(autoSendLabel, btnWaiting, btnNew, btnView, btnRefresh);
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
const loadingEl = el('div', 'cal-loading cal-hidden');
loadingEl.setAttribute('role', 'status');
loadingEl.append(el('span', 'jv-spinner'), 'Loading calendar…');
app.append(toolbar, filterBar, bannerEl, mainEl, popoverEl, ctxMenuEl, toastEl, loadingEl);

function showToast(text: string, isError: boolean, busy = false): void {
    toastEl.textContent = text;
    toastEl.className = isError ? 'cal-toast cal-toast-error' : 'cal-toast cal-toast-ok';
    if (busy) { toastEl.prepend(el('span', 'jv-spinner')); }
    if (toastTimer !== undefined) { window.clearTimeout(toastTimer); }
    if (busy) { return; }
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

function primaryProviderId(): string | undefined {
    return knownCalendars[0]?.provider ?? currentItems[0]?.ref.provider;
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
    const pid = primaryProviderId();
    autoSendCheck.checked = pid ? autoSendByProvider[pid] === true : false;
    autoSendCheck.disabled = !pid;
    if (waitingItems.length > 0) {
        btnWaiting.textContent = `${waitingItems.length} not sent`;
        btnWaiting.classList.remove('cal-hidden');
    } else {
        btnWaiting.classList.add('cal-hidden');
    }
}

autoSendCheck.addEventListener('change', () => {
    const pid = primaryProviderId();
    if (!pid) { return; }
    autoSendByProvider[pid] = autoSendCheck.checked;
    vscode.postMessage({ type: 'setAutoSend', provider: pid, enabled: autoSendCheck.checked });
});

function focusWaitingItem(item: WaitingItem): void {
    const match = currentItems.find(ev => ev.ref.id === `waiting:${item.id}`)
        ?? currentItems.find(ev => ev.waitingId === item.id);
    selectEvent(match ?? {
        ref: { provider: item.provider, account: item.account, id: `waiting:${item.id}` },
        calendar: item.calendar,
        subject: item.subject,
        start: item.start,
        end: item.end,
        allDay: Boolean(item.allDay),
        location: item.location ?? '',
        organizer: null,
        recurring: false,
        busyStatus: item.busyStatus ?? 'busy',
        responseStatus: 'organized',
        sensitivity: item.sensitivity ?? 'normal',
        ...(item.scope ? { scope: item.scope } : {}),
        ...(item.categories ? { categories: item.categories } : {}),
        onlineMeeting: Boolean(item.teamsMeeting),
        attendees: item.participants.map(p => p.name || p.address),
        hasParticipants: true,
        meetingStatus: 'meeting',
        lastModified: item.updatedAt,
        waiting: true,
        waitingId: item.id,
        waitingKind: item.kind,
    });
}

btnWaiting.addEventListener('click', () => {
    if (waitingItems.length === 0) { return; }
    focusWaitingItem(waitingItems[0]);
});

/** `quiet` reloads after a write: a loading banner would push the grid down for a moment. */
function requestLoad(force: boolean, quiet = false): void {
    const { from, to } = rangeToLoad(state.view, state.date);
    const requestId = ++eventsRequestId;
    if (!quiet) {
        loading = true;
        renderBanners();
        renderAll();
    }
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

function renderBanners(): void {
    clear(bannerEl);
    loadingEl.classList.toggle('cal-hidden', !loading);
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
    const paneState = paneStateOf(false, ev, formFromEvent(ev, undefined, waitingOf(ev)));
    const caps = capabilitiesOf(paneState, { loaded: false, truncated: false, onlineMeeting: false });
    const waiting = waitingOf(ev);
    addItem('View details', () => selectEvent(ev));
    if (caps.content) {
        addItem('Edit appointment', () => selectEvent(ev));
    }
    if (caps.send && waiting) {
        addItem('Send to participants', () => sendWaiting(waiting.id));
        addItem('Discard unsent change', () => discardWaiting(waiting.id));
    }
    if (caps.respond) {
        addItem('Accept', () => respondTo(ev, 'accept'));
        addItem('Tentative', () => respondTo(ev, 'tentative'));
        addItem('Decline', () => respondTo(ev, 'decline'));
    }
    if (caps.remove) {
        addItem(caps.remove === 'delete' ? 'Delete appointment' : 'Cancel meeting', () => {
            selectEvent(ev);
            removeOpenEvent();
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

function waitingClass(ev: LayoutEvent): string {
    if (!ev.waiting) { return ''; }
    return ev.waitingKind === 'cancelMeeting' ? ' waiting jv-cancel' : ' waiting';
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
    const selectedKey = session?.ref ? refKey(session.ref) : undefined;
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
            const btn = el('button', `cal-allday-bar${waitingClass(bar.event)}`);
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
            if (ev.waiting) { classes.push(...waitingClass(ev).trim().split(' ')); }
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
            const pill = el('button', `cal-month-pill${waitingClass(ev)}`);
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

let paneOverlay = true;
let catPopEl: HTMLElement | undefined;
let clockPopEl: HTMLElement | undefined;
let tzPopEl: HTMLElement | undefined;

function closePanePopovers(): void {
    catPopEl?.remove();
    catPopEl = undefined;
    clockPopEl?.remove();
    clockPopEl = undefined;
    tzPopEl?.remove();
    tzPopEl = undefined;
}

function openTimeZonePopover(
    anchor: HTMLElement,
    currentTz: string,
    choices: readonly (readonly [string, string])[],
    onSelect: (tzId: string) => void,
): void {
    const wasSame = tzPopEl !== undefined && tzPopEl.getAttribute('data-anchor') === anchor.getAttribute('aria-label');
    closePanePopovers();
    if (wasSame) { return; }
    const pop = el('div', 'jv-tzpop');
    pop.setAttribute('data-anchor', anchor.getAttribute('aria-label') ?? '');
    const r = anchor.getBoundingClientRect();
    pop.style.top = `${Math.min(window.innerHeight - 260, r.bottom + 4)}px`;
    pop.style.right = `${Math.max(8, window.innerWidth - r.right)}px`;
    const list = el('div', 'jv-tzpop-list');
    const allOptions: readonly (readonly [string, string])[] = [['', `${localZone} (local)`], ...choices];
    for (const [id, label] of allOptions) {
        const btn = el('button', id === currentTz ? 'jv-tzpop-item selected' : 'jv-tzpop-item', label) as HTMLButtonElement;
        btn.type = 'button';
        btn.addEventListener('click', ev => {
            ev.stopPropagation();
            closePanePopovers();
            onSelect(id);
        });
        list.append(btn);
    }
    pop.append(list);
    document.body.append(pop);
    tzPopEl = pop;
}

document.addEventListener('click', () => closePanePopovers());
document.addEventListener('keydown', (e: KeyboardEvent) => {
    if (e.key === 'Escape' && (catPopEl || clockPopEl || tzPopEl)) {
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

function defaultDraftTimes(startHour?: number): { fromTime: string; toTime: string } {
    const now = new Date();
    const hour = startHour !== undefined ? Math.min(22, Math.max(0, startHour)) : Math.min(22, Math.max(8, now.getHours() + 1));
    return {
        fromTime: `${pad2(hour)}:00`,
        toTime: `${pad2(Math.min(23, hour + 1))}:00`,
    };
}

let session: PaneSession | undefined;
const closing = new Set<PaneSession>();
type ActionKind = 'delete' | 'sendWaiting' | 'discardWaiting' | 'respond';
/** Requests sent outside a session save, answered by `writeResult`; `key` names the item they act on. */
const pendingActions = new Map<number, { kind: ActionKind; key: string }>();
const BUSY_LABEL: Record<ActionKind, string> = {
    delete: 'Deleting…', sendWaiting: 'Sending…', discardWaiting: 'Discarding…', respond: 'Sending your answer…',
};
const pendingResolves = new Map<number, { target: PaneSession; query: string }>();
let localZoneId = '';

let renderQueued = false;

const sessionHost: SessionHost = {
    post: msg => vscode.postMessage(msg),
    setTimer: (fn, ms) => window.setTimeout(fn, ms),
    clearTimer: handle => window.clearTimeout(handle),
    // After the current event, so Tab or a click has already moved the focus
    render: () => {
        if (renderQueued) { return; }
        renderQueued = true;
        window.setTimeout(() => { renderQueued = false; renderDetail(); }, 0);
    },
    toast: (text, isError) => showToast(text, isError),
    closed: done => {
        closing.delete(done);
        const waitingId = done.ev?.waitingId;
        if (done.touched && waitingId) {
            if (autoSendByProvider[done.ev!.ref.provider]) { showToast('Sending…', false, true); }
            vscode.postMessage({ type: 'paneClosed', waitingId });
        }
    },
};

function waitingOf(ev: LayoutEvent | PaneDetail | undefined): WaitingItem | undefined {
    const id = ev?.waitingId;
    return id ? waitingItems.find(w => w.id === id) : undefined;
}

/** A change event only fires on blur; commit the focused field before the panel is replaced. */
function commitFocusedField(): void {
    const active = document.activeElement as HTMLElement | null;
    if (active && detailPane.contains?.(active)) { active.blur(); }
}

function replaceSession(next: PaneSession | undefined): void {
    commitFocusedField();
    const old = session;
    session = next;
    if (old && old !== next) {
        closing.add(old);
        old.close();
    }
}

/** The older version of a changed meeting opens the waiting change, so only one version is edited. */
function resolveOpenTarget(ev: LayoutEvent): LayoutEvent {
    if (!ev.waitingId || ev.ref.id.startsWith('waiting:')) { return ev; }
    return currentItems.find(i => i.ref.id === `waiting:${ev.waitingId}`) ?? ev;
}

function selectEvent(event: LayoutEvent): void {
    closeContextMenu();
    const target = resolveOpenTarget(event);
    if (!session?.ref || refKey(session.ref) !== refKey(target.ref)) {
        replaceSession(PaneSession.forEvent(sessionHost, target, waitingOf(target)));
    }
    renderAll();
    renderDetail();
}

function closeDetail(): void {
    commitFocusedField();
    const current = session;
    if (current?.isDraft && !current.form.subject.trim()) {
        showToast('Appointment without title discarded.', false);
    }
    replaceSession(undefined);
    renderAll();
    renderDetail();
}

function openNewDraft(dateStr?: string, startHour?: number): void {
    const targetDate = dateStr && isRealDate(dateStr) ? dateStr : state.date;
    const { fromTime, toTime } = defaultDraftTimes(startHour);
    replaceSession(PaneSession.draft(sessionHost, targetDate, fromTime, toTime, defaultCalendarKey()));
    renderAll();
    renderDetail();
    detailPane.querySelector<HTMLElement>('[data-k="subject"]')?.focus();
}

function showChoice(text: string, choices: readonly (readonly [string, () => void])[]): void {
    const overlay = el('div', 'jv-modal');
    const box = el('div', 'jv-dialog');
    const row = el('div', 'jv-dialog-row');
    for (const [label, action] of choices) {
        const button = el('button', 'cal-btn', label);
        button.setAttribute('type', 'button');
        button.addEventListener('click', () => { overlay.remove(); action(); });
        row.append(button);
    }
    box.append(el('div', '', text), row);
    overlay.append(box);
    app.append(overlay);
}

/** Recurring items ask once per opened event whether a change is meant for one occurrence or the series. */
function withSeriesScope(target: PaneSession, text: string, run: () => void): void {
    if (!target.ev?.recurring || target.seriesScope) { run(); return; }
    showChoice(text, [
        ['This occurrence', () => { target.seriesScope = 'occurrence'; run(); }],
        ['Whole series', () => { target.seriesScope = 'series'; run(); }],
        ['Cancel', () => renderDetail()],
    ]);
}

function editPane(patch: Partial<PaneForm>): void {
    const target = session;
    if (!target) { return; }
    withSeriesScope(target, 'This appointment is part of a series. Change …', () => {
        target.edit(patch);
    });
}

const actionKey = (ev: LayoutEvent): string => ev.waitingId ?? refKey(ev.ref);

/** What currently runs for the opened item, if anything. */
function busyOf(ev: LayoutEvent | undefined): ActionKind | undefined {
    if (!ev) { return undefined; }
    const key = actionKey(ev);
    return [...pendingActions.values()].find(p => p.key === key)?.kind;
}

/** Marks the item busy at once and returns how to send the request, or how to give up. */
function startAction(kind: ActionKind, key: string, warning?: string): { post: (msg: Record<string, unknown>) => void; abort: () => void } {
    const requestId = nextRequestId();
    pendingActions.set(requestId, { kind, key });
    // The open panel shows progress itself; the toast is for warnings and the context menu
    const shown = session?.ev && actionKey(session.ev) === key;
    if (warning || !shown) { showToast(warning ?? BUSY_LABEL[kind], false, true); }
    renderDetail();
    return {
        post: msg => vscode.postMessage({ ...msg, requestId }),
        abort: () => {
            pendingActions.delete(requestId);
            showToast('Nothing was done: the change above is not saved yet.', true);
            renderDetail();
        },
    };
}

function removeOpenEvent(): void {
    const target = session;
    const ev = target?.ev;
    if (!target || !ev || busyOf(ev)) { return; }
    const run = (): void => {
        const action = startAction('delete', actionKey(ev));
        target.discardPending();
        target.afterSave(() => action.post({
            type: 'deleteEvent',
            ref: target.ref,
            ...(target.expectedModified ? { expectedModified: target.expectedModified } : {}),
            ...(target.seriesScope ? { seriesScope: target.seriesScope } : {}),
        }), action.abort);
    };
    withSeriesScope(target, 'This appointment is part of a series. Delete …', run);
}

function sendWaiting(waitingId: string): void {
    if ([...pendingActions.values()].some(p => p.key === waitingId)) { return; }
    const item = waitingItems.find(w => w.id === waitingId);
    // The Teams link needs an Outlook window, where keystrokes would land in the meeting
    const action = startAction('sendWaiting', waitingId, item?.teamsMeeting && item.kind !== 'cancelMeeting'
        ? 'Outlook may open a window; please do not type until it closes.'
        : undefined);
    const send = (): void => action.post({ type: 'sendWaiting', waitingId });
    if (session?.ev?.waitingId === waitingId) { session.afterSave(send, action.abort); }
    else { send(); }
}

function discardWaiting(waitingId: string): void {
    if ([...pendingActions.values()].some(p => p.key === waitingId)) { return; }
    if (session?.ev?.waitingId === waitingId) { session.discardPending(); }
    startAction('discardWaiting', waitingId).post({ type: 'discardWaiting', waitingId });
}

function respondTo(ev: LayoutEvent, response: 'accept' | 'tentative' | 'decline'): void {
    if (busyOf(ev)) { return; }
    startAction('respond', actionKey(ev)).post({
        type: 'respondInvitation', ref: ev.ref, response,
        ...(session?.seriesScope ? { seriesScope: session.seriesScope } : {}),
    });
}

function addParticipant(query: string): void {
    const target = session;
    if (!target) { return; }
    const requestId = nextRequestId();
    pendingResolves.set(requestId, { target, query });
    const provider = target.ref?.provider ?? target.calendarKey.split(':')[0];
    vscode.postMessage({ type: 'resolveParticipants', requestId, ...(provider ? { provider } : {}), queries: [query] });
    sessionHost.render();
}

function onResolved(requestId: number, results: ParticipantResolution[]): void {
    const pending = pendingResolves.get(requestId);
    pendingResolves.delete(requestId);
    if (!pending) { return; }
    const { target, query } = pending;
    // Without an answer the entry is still shown, as unknown
    const answers = results.length ? results : [{ input: query, resolved: false, name: query, address: '' }];
    const added: Participant[] = answers.map(r => ({
        name: r.name || r.input,
        address: r.address || (SMTP_RE.test(r.input) ? r.input : ''),
        role: 'required',
        ...(r.resolved || SMTP_RE.test(r.input) ? {} : { resolved: false }),
    }));
    const known = new Set(target.form.participants.map(p => (p.address || p.name || '').toLowerCase()));
    const next = [...target.form.participants, ...added.filter(p => !known.has((p.address || p.name || '').toLowerCase()))];
    target.edit({ participants: next });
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
    bindCommit(input, onChange);
    return input;
}

function bindCommit(input: HTMLInputElement | HTMLTextAreaElement, onChange: (val: string) => void): void {
    input.setAttribute('data-r', input.value);
    input.addEventListener('change', () => {
        input.setAttribute('data-r', input.value);
        onChange(input.value);
    });
    input.addEventListener('blur', () => {
        if (renderDeferred && !pointerDown) { window.setTimeout(renderDetail, 0); }
    });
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

let renderedSession: PaneSession | undefined;
let pointerDown = false;
let renderDeferred = false;

/** Text the User typed but did not commit yet would be lost by a re-render. */
function isTyping(): boolean {
    const active = document.activeElement as HTMLInputElement | null;
    if (!active || !detailPane.contains?.(active)) { return false; }
    const rendered = active.getAttribute('data-r');
    return rendered !== null && active.value !== rendered;
}

// A re-render between mousedown and mouseup would swallow the click or the focus
detailPane.addEventListener('mousedown', () => { pointerDown = true; });
window.addEventListener('mouseup', () => {
    pointerDown = false;
    if (renderDeferred) { window.setTimeout(renderDetail, 0); }
});

function renderDetail(): void {
    if (session && renderedSession === session && (pointerDown || isTyping())) {
        renderDeferred = true;
        return;
    }
    renderDeferred = false;
    renderedSession = session;
    const active = detailPane.contains?.(document.activeElement) ? document.activeElement as HTMLElement : undefined;
    const focusKey = active?.getAttribute?.('data-k') ?? undefined;
    const caret = (active as HTMLTextAreaElement | undefined)?.selectionStart ?? undefined;
    const caretEnd = (active as HTMLTextAreaElement | undefined)?.selectionEnd ?? undefined;
    const scrollTop = detailPane.querySelector<HTMLElement>('.jv-scroll')?.scrollTop ?? 0;
    closePanePopovers();
    clear(detailPane);
    const current = session;
    if (!current) {
        detailPane.classList.add('cal-hidden');
        return;
    }
    detailPane.classList.remove('cal-hidden');
    detailPane.classList.add('jv-pane');
    detailPane.classList.toggle('overlay', paneOverlay);

    const form = current.form;
    const ev = current.ev;
    const detail = current.detail;
    const waiting = waitingOf(ev);
    const paneState = paneStateOf(current.isDraft, ev, form);
    const caps = capabilitiesOf(paneState, {
        loaded: current.isDraft || detail !== undefined,
        truncated: detail?.bodyTruncated === true,
        onlineMeeting: (detail ?? ev)?.onlineMeeting === true,
    });
    const ro = !caps.content;
    const busy = busyOf(ev);
    const past = isPast(ev?.end ?? rangeOf(form).end);
    /** Names still being looked up for this item. */
    const resolving = [...pendingResolves.values()].filter(p => p.target === current);

    // --- Fixed top bar: title first, what goes out below it ---
    const bar = el('div', 'jv-bar');
    const titleInput = el('textarea', 'jv-title') as HTMLTextAreaElement;
    titleInput.rows = 1;
    titleInput.value = form.subject;
    titleInput.placeholder = 'Add a title';
    titleInput.disabled = ro;
    titleInput.setAttribute('data-k', 'subject');
    bindCommit(titleInput, value => editPane({ subject: value }));
    titleInput.addEventListener('keydown', key => {
        if (key.key === 'Enter' && !key.shiftKey) {
            key.preventDefault();
            titleInput.blur();
        }
    });
    bar.append(titleInput);

    if (caps.remove && !current.isDraft) {
        const label = caps.remove === 'delete' ? 'Delete appointment' : 'Cancel meeting';
        bar.append(makePaneIconBtn('trash', label, removeOpenEvent, 'cal-btn cal-btn-icon jv-danger'));
    }
    bar.append(makePaneIconBtn(
        paneOverlay ? 'dock' : 'undock',
        paneOverlay ? 'Dock panel beside calendar' : 'Float panel wider over calendar',
        () => {
            paneOverlay = !paneOverlay;
            renderDetail();
        },
    ));
    if (current.ref) {
        const ref = current.ref;
        bar.append(makePaneIconBtn('external', 'Open in Outlook', () => vscode.postMessage({ type: 'reveal', ref })));
    }
    bar.append(makePaneIconBtn('close', 'Close', closeDetail));

    const actionsRow = el('div', 'jv-actions');
    const paneButton = (label: string, cls: string, onClick: () => void): HTMLButtonElement => {
        const button = el('button', cls, label) as HTMLButtonElement;
        button.type = 'button';
        button.addEventListener('click', onClick);
        return button;
    };
    const unsaved = current.inConflict || current.error !== undefined;
    if (caps.respond && ev) {
        for (const [response, label, answered] of [
            ['accept', '✓ Accept', 'accepted'], ['tentative', '? Tentative', 'tentative'], ['decline', '✕ Decline', 'declined'],
        ] as const) {
            const button = paneButton(label, ev.responseStatus === answered ? 'cal-btn cal-btn-primary' : 'cal-btn', () => respondTo(ev, response));
            button.disabled = busy !== undefined;
            actionsRow.append(button);
        }
    } else if (caps.send && waiting) {
        const go = paneButton(busy === 'sendWaiting' ? 'Sending…' : '▷ Send to participants', 'cal-btn cal-btn-send', () => sendWaiting(waiting.id));
        go.disabled = busy !== undefined || unsaved || resolving.length > 0 || (past && waiting.kind !== 'cancelMeeting')
            || (waiting.kind !== 'cancelMeeting' && !participantsSendable(form.participants));
        if (busy === 'sendWaiting') { go.prepend(el('span', 'jv-spinner')); }
        const discard = paneButton('Discard', 'cal-btn', () => discardWaiting(waiting.id));
        discard.disabled = busy !== undefined;
        actionsRow.append(go, discard);
    }
    // The send button shows its own progress; a failed save has its own bar below
    const progress = busy && busy !== 'sendWaiting' ? BUSY_LABEL[busy] : undefined;
    const statusText = progress ?? (current.isDraft && !unsaved ? 'Draft — saved as soon as it has a title' : undefined);
    if (statusText) {
        const status = el('span', 'jv-status', statusText);
        if (progress) { status.prepend(el('span', 'jv-spinner')); }
        actionsRow.append(status);
    }
    actionsRow.append(el('span', 'jv-grow'));

    const who = form.scope;
    if (who && current.ref) {
        const ref = current.ref;
        const askBtn = el('button', 'cal-btn jv-actor') as HTMLButtonElement;
        askBtn.type = 'button';
        askBtn.title = `Ask @${who} to prepare this meeting`;
        askBtn.append(jarvisSvg(), el('span', '', `Ask @${who}`));
        askBtn.addEventListener('click', () => vscode.postMessage({ type: 'ask', ref }));
        actionsRow.append(askBtn, paneButton('Open chat', 'cal-btn', () => vscode.postMessage({ type: 'openActor', ref })));
    }
    bar.append(actionsRow);
    // Problems sit in the fixed bar, so they stay visible however far the panel is scrolled
    if (current.inConflict) {
        const remote = current.conflict;
        const banner = el('div', 'jv-waiting-bar');
        banner.append(el('span', 'jv-waiting-text', remote
            ? `Not saved: changed in Outlook in the meantime. Outlook now has “${remote.subject}”, ${formatEventWhen({ ...remote, attendees: [] })}.`
            : 'Not saved: changed in Outlook in the meantime.'));
        if (remote) {
            banner.append(
                paneButton('Save mine', 'cal-btn cal-btn-primary', () => current.saveMine()),
                paneButton('Take Outlook’s', 'cal-btn', () => current.takeTheirs(waitingOf(remote))),
            );
        }
        bar.append(banner);
    } else if (current.error) {
        const banner = el('div', 'cal-banner cal-banner-error');
        banner.append(el('span', 'jv-waiting-text', `Not saved: ${current.error}`),
            paneButton('Try again', 'cal-btn cal-btn-xs', () => current.retry()));
        // A draft has no saved state to go back to; closing it discards it
        if (!current.isDraft) { banner.append(paneButton('Undo my change', 'cal-btn cal-btn-xs', () => current.revert())); }
        bar.append(banner);
    } else if (current.notice) {
        bar.append(el('div', 'cal-banner cal-banner-error', current.notice));
    }
    detailPane.append(bar);

    const scroll = el('div', 'jv-scroll');
    if (waiting && ev) {
        const list = waitingItems;
        const index = list.findIndex(w => w.id === waiting.id);
        const banner = el('div', 'jv-waiting-bar');
        const previous = waiting.previousStart
            ? formatEventWhen({ ...ev, start: waiting.previousStart, end: waiting.previousEnd ?? waiting.previousStart })
            : '';
        const notice = waiting.kind === 'cancelMeeting'
            ? 'Cancellation not sent. The meeting still exists for everyone.'
            : waiting.kind === 'updateMeeting'
                ? `Change not sent. Outlook and participants still have ${previous}.`
                : 'Participants are not invited yet.';
        banner.append(el('span', 'jv-waiting-text', notice));
        if (list.length > 1) {
            banner.append(el('span', 'jv-waiting-count', `${index + 1} of ${list.length}`));
            const next = paneButton('›', 'cal-btn cal-btn-icon', () => focusWaitingItem(list[(index + 1) % list.length]));
            next.title = 'Next waiting item';
            banner.append(next);
        }
        if (caps.send && waiting.kind !== 'cancelMeeting' && !participantsSendable(form.participants)) {
            banner.append(el('span', 'cal-detail-hint', 'An unknown participant blocks sending.'));
        }
        if (past && waiting.kind !== 'cancelMeeting') {
            banner.append(el('span', 'cal-detail-hint', 'This time is in the past. Move it to send.'));
        }
        scroll.append(banner);
    }
    if (paneState === 'received' && ev) {
        const organizer = ev.organizer?.name || ev.organizer?.address || 'someone else';
        const answer = ev.responseStatus === 'notResponded' || ev.responseStatus === 'none' ? 'not answered' : ev.responseStatus;
        scroll.append(el('div', 'jv-waiting-bar', `Invitation from ${organizer} — ${answer}`));
    }
    if (ev?.recurring) {
        scroll.append(el('div', 'jv-series-warn', 'Recurring item: a time change of the whole series may reset moved occurrences.'));
    }

    const body = el('div', 'cal-detail-body-wrap');
    const tzChoices: readonly (readonly [string, string])[] = providerTimeZones.length > 0
        ? providerTimeZones.filter(z => z.id !== localZoneId).map(z => [z.id, z.name] as const)
        : [];
    const makeWhenRow = (label: 'Start' | 'End'): HTMLElement => {
        const start = label === 'Start';
        const row = el('div', 'jv-when');
        row.append(makePaneInput('date', start ? 'day' : 'endDay', start ? form.day : form.endDay, ro,
            value => editPane(start ? { day: value } : { endDay: value })));
        if (form.allDay) { return makePaneField(label, row); }
        const timeValue = start ? form.fromTime : form.toTime;
        const pick = (value: string): void => editPane(start ? { fromTime: value } : { toTime: value });
        const timeWrap = el('div', 'jv-time');
        const clockBtn = el('button', 'cal-btn cal-btn-icon') as HTMLButtonElement;
        clockBtn.type = 'button';
        clockBtn.title = 'Pick time';
        clockBtn.disabled = ro;
        clockBtn.append(paneIconSvg('clock'));
        clockBtn.addEventListener('click', click => {
            click.stopPropagation();
            openClockPicker(clockBtn, timeValue, pick);
        });
        timeWrap.append(makePaneInput('time', start ? 'fromTime' : 'toTime', timeValue, ro, pick), clockBtn);
        row.append(timeWrap);

        const zone = start ? form.startZone : form.endZone;
        const saved = start ? [ev?.startTimeZone, ev?.start, ev?.startInStartTimeZone] : [ev?.endTimeZone, ev?.end, ev?.endInEndTimeZone];
        const foreign = zone !== '' && zone !== localZoneId
            && (zone !== saved[0] || isForeignWall(saved[1] ?? '', saved[2]));
        const zoneName = zone === '' || zone === localZoneId
            ? `${localZone} (local)`
            : providerTimeZones.find(z => z.id === zone)?.name ?? zone;
        const globe = el('button', foreign ? 'jv-globe jv-globe-btn non-local' : 'jv-globe jv-globe-btn') as HTMLButtonElement;
        globe.type = 'button';
        globe.disabled = ro;
        globe.setAttribute('aria-label', `${label} time zone`);
        globe.title = `${label} time zone: ${zoneName}`;
        globe.append(paneIconSvg('globe'));
        globe.addEventListener('click', click => {
            click.stopPropagation();
            openTimeZonePopover(globe, zone === localZoneId ? '' : zone, tzChoices,
                value => editPane(start ? { startZone: value || localZoneId } : { endZone: value || localZoneId }));
        });
        row.append(globe);
        return makePaneField(label, row);
    };
    body.append(makeWhenRow('Start'), makeWhenRow('End'));
    if (ev && !form.allDay && !current.isDirty && (isForeignWall(ev.start, ev.startInStartTimeZone) || isForeignWall(ev.end, ev.endInEndTimeZone))) {
        body.append(el('div', 'jv-local', `Your time (${localZone}): ${formatEventWhen(ev)}`));
    }

    const timing = el('div', 'jv-timing');
    timing.append(makePaneCheck('All day', form.allDay, ro, value => editPane({ allDay: value })));
    const reminderOptions: [string, string][] = [['', 'No reminder'], ['0', 'At start'], ['5', '5 min before'], ['15', '15 min before'], ['60', '1 hour before'], ['1440', '1 day before']];
    const reminder = form.reminderMinutes === null ? '' : String(form.reminderMinutes);
    if (!reminderOptions.some(([value]) => value === reminder)) { reminderOptions.push([reminder, `${reminder} min before`]); }
    const remWrap = el('span', 'jv-rem-wrap');
    remWrap.append(paneIconSvg('bell'), makePaneSelect(reminder, reminderOptions, ro,
        value => editPane({ reminderMinutes: value === '' ? null : Number(value) })));
    timing.append(remWrap, makePaneSelect(
        form.busyStatus,
        [['free', 'Free'], ['tentative', 'Tentative'], ['busy', 'Busy'], ['outOfOffice', 'Out of Office'], ['workingElsewhere', 'Working Elsewhere']],
        ro,
        value => editPane({ busyStatus: value as LayoutEvent['busyStatus'] }),
    ));
    body.append(timing, el('hr', 'jv-sep'));

    const actorNames = [...new Set([...knownActors, ...(form.scope ? [form.scope] : [])])].sort((a, b) => a.localeCompare(b));
    const actorSelect = makePaneSelect(
        form.scope,
        [['', 'None'], ...actorNames.map(a => [a, `@${a}`] as const)],
        false,
        value => editPane({ scope: value }),
    );
    const catTrigger = el('button', 'jv-input jv-multi') as HTMLButtonElement;
    catTrigger.type = 'button';
    const catChips = el('span', 'jv-chips');
    if (form.categories.length === 0) {
        catChips.append(el('span', 'cal-detail-hint', 'None'));
    }
    for (const catName of form.categories) {
        const tag = el('span', 'jv-tag', catName);
        const colorIdx = categoryColorMap.get(categoryKey(catName));
        const colors = colorIdx !== undefined ? categoryColor(colorIdx) : NEUTRAL_COLOR;
        tag.style.setProperty('--cat', colors.bg);
        tag.style.setProperty('--cat-text', colors.text);
        catChips.append(tag);
    }
    catTrigger.append(catChips, el('span', 'cal-caret', '▾'));
    catTrigger.addEventListener('click', click => {
        click.stopPropagation();
        openCategoryMultiPopover(catTrigger, form.categories, next => editPane({ categories: next }));
    });
    body.append(makeTwoCol(makePaneField('Actor-Tag', actorSelect), makePaneField('Categories', catTrigger)));

    // --- One participant section; a waiting cancellation and others' invitations only show it ---
    const partControls: HTMLElement[] = [];
    const chips = el('div', 'jv-participant-chips');
    if (paneState === 'received' && (ev?.organizer?.name || ev?.organizer?.address)) {
        chips.append(el('span', 'jv-part-chip', `${ev.organizer.name || ev.organizer.address} (organizer)`));
    }
    form.participants.forEach((p, index) => {
        const bad = p.resolved === false || !SMTP_RE.test(p.address);
        const chip = el('span', bad ? 'jv-part-chip unresolved' : 'jv-part-chip', p.name || p.address);
        if (p.address) { chip.title = p.address; }
        if (!ro) {
            const remove = paneButton('✕', 'jv-part-x', () => editPane({ participants: form.participants.filter((_, i) => i !== index) }));
            remove.setAttribute('aria-label', `Remove ${p.name || p.address}`);
            chip.append(remove);
        }
        chips.append(chip);
    });
    for (const { query } of resolving) {
        const chip = el('span', 'jv-part-chip', query);
        chip.prepend(el('span', 'jv-spinner'));
        chips.append(chip);
    }
    if (chips.children.length > 0) { partControls.push(chips); }
    if (!ro) {
        const partIn = el('input', 'cal-field-input') as HTMLInputElement;
        partIn.type = 'text';
        partIn.placeholder = 'Name or address, then Enter';
        partIn.setAttribute('data-k', 'participant');
        // Enter and leaving the field both take the name over
        bindCommit(partIn, value => {
            const query = value.trim();
            partIn.value = '';
            partIn.setAttribute('data-r', '');
            if (query) { withSeriesScope(current, 'This appointment is part of a series. Invite to …', () => addParticipant(query)); }
        });
        partControls.push(partIn);
        // The User alone sets it; a link that already exists cannot be taken back from here
        const linked = detail?.onlineMeeting === true;
        const online = makePaneCheck('Online meeting', form.teams || linked, linked || past, value => editPane({ teams: value }));
        if (past && !linked) { online.title = 'An online meeting cannot be set up in the past.'; }
        partControls.push(online);
    }
    if (partControls.length > 0) {
        body.append(makePaneField(ro ? 'Organizer / Attendees' : 'Participants', ...partControls));
    }

    body.append(makePaneField('Location / Online Link', makePaneInput('text', 'location', form.location, ro, value => editPane({ location: value }), 'Room or online link')));

    const notes: HTMLElement[] = [];
    // Only the first read shows a placeholder; a re-read keeps the notes in place
    if (!current.isDraft && current.detailLoading && !detail) {
        notes.push(el('div', 'cal-field-value cal-field-notes cal-detail-muted', 'Loading details…'));
    } else if (!current.isDraft && current.detailError) {
        notes.push(el('div', 'cal-banner cal-banner-error', current.detailError));
    } else {
        const area = makePaneInput('area', 'body', form.body, !caps.body, value => editPane({ body: value }));
        area.setAttribute('rows', '6');
        notes.push(area);
        if (!caps.body && caps.content) {
            notes.push(el('div', 'cal-detail-hint', detail?.bodyTruncated
                ? 'Notes are truncated (read-only here). Use Edit in Outlook to change notes.'
                : 'Read-only for online meetings, so the Teams block survives.'));
            if (current.ref) {
                const ref = current.ref;
                notes.push(paneButton('Edit in Outlook', 'cal-btn cal-btn-xs', () => vscode.postMessage({ type: 'reveal', ref })));
            }
        }
    }
    body.append(makePaneField('Notes', ...notes), el('hr', 'jv-sep'));

    const bottomRow = el('div', 'jv-timing');
    const calOptions: [string, string][] = knownCalendars.length > 0
        ? knownCalendars.map(c => [c.key, c.isDefault ? 'Calendar (default)' : c.calendar])
        : [[current.calendarKey, 'Calendar (default)']];
    bottomRow.append(makePaneSelect(current.calendarKey, calOptions, !caps.calendar, value => current.setCalendar(value)));
    bottomRow.append(makePaneCheck('Private', form.sensitivity === 'private', ro, on => editPane({ sensitivity: on ? 'private' : 'normal' })));
    body.append(bottomRow);

    scroll.append(body);
    detailPane.append(scroll);
    scroll.scrollTop = scrollTop;
    const refocus = focusKey ? detailPane.querySelector<HTMLTextAreaElement>(`[data-k="${focusKey}"]`) : null;
    if (refocus) {
        refocus.focus({ preventScroll: true });
        // Date and time inputs have no caret and throw on setSelectionRange
        if (typeof caret === 'number' && typeof caretEnd === 'number') { refocus.setSelectionRange?.(caret, caretEnd); }
    }
}

function renderAll(): void {
    renderFilterPills();
    renderGrid();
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
        else if (session) { closeDetail(); }
    }
});

let pendingFocus: { actor?: string; waitingId?: string; ref?: LayoutEvent['ref'] } | undefined;

function applyPendingFocus(): void {
    const request = pendingFocus;
    if (!request || loading) { return; }
    if (request.ref) {
        const key = refKey(request.ref);
        const target = currentItems.find(item => refKey(item.ref) === key);
        if (target) {
            pendingFocus = undefined;
            selectEvent(target);
        }
        return;
    }
    const item = request.waitingId
        ? waitingItems.find(w => w.id === request.waitingId)
        : request.actor ? waitingItems.find(w => w.scope === request.actor) : waitingItems[0];
    if (item) {
        pendingFocus = undefined;
        focusWaitingItem(item);
    }
}

function dropSession(): void {
    const current = session;
    session = undefined;
    current?.discardPending();
    current?.close(false);
    renderDetail();
    renderAll();
}

let waitingSignature = '';

function onItems(): void {
    const current = session;
    if (current) {
        const before = current.ev?.waitingId;
        current.refresh(currentItems, waitingOf(current.ev), ev => {
            const day = ev.start.slice(0, 10);
            const { from, to } = rangeToLoad(state.view, state.date);
            return day >= from && day < to;
        });
        if (!current.open && session === current) { session = undefined; renderDetail(); }
        else if (before && !waitingItems.some(w => w.id === before) && !current.isSaving) { dropSession(); }
    }
    const signature = waitingItems.map(w => `${w.id}@${w.updatedAt}`).join('|');
    if (signature !== waitingSignature) {
        waitingSignature = signature;
        if (session) { renderDetail(); }
    }
    applyPendingFocus();
}

function upsertWaiting(item: WaitingItem | undefined): void {
    if (!item) { return; }
    waitingItems = [...waitingItems.filter(w => w.id !== item.id), item];
}

function onWriteResult(msg: Extract<HostMessage, { type: 'writeResult' }>): void {
    upsertWaiting(msg.waitingItem);
    const action = pendingActions.get(msg.requestId);
    if (action !== undefined) {
        pendingActions.delete(msg.requestId);
        // The User may have opened something else while this ran
        const current = session?.ev && actionKey(session.ev) === action.key ? session : undefined;
        if (!msg.ok) {
            const message = msg.error ? `${msg.error.message} (${msg.error.code})` : 'Action failed.';
            showToast(message, true);
            if (current) { current.notice = message; }
            renderDetail();
            return;
        }
        if (action.kind === 'respond') {
            showToast('Response sent to the organizer.', false);
            renderDetail();
        } else if (action.kind === 'delete' && msg.event) {
            showToast('Cancellation waits for Send.', false);
            if (current) {
                dropSession();
                selectEvent({ ...msg.event, attendees: msg.event.attendees.map(a => a.name || a.address) });
            }
        } else {
            showToast(action.kind === 'delete' ? 'Appointment deleted.' : action.kind === 'sendWaiting' ? 'Sent.' : 'Discarded.', false);
            if (current) { dropSession(); }
        }
        requestLoad(false, true);
        return;
    }
    const sessions = session ? [session, ...closing] : [...closing];
    const owner = sessions.find(s => s.onWriteResult(msg, waitingOf(msg.event)));
    if (owner && msg.ok) {
        if (msg.action === 'create') { showToast('Appointment created.', false); }
        // The changed item is where the User continues; reload so the grid shows it
        requestLoad(false, true);
    }
}

window.addEventListener('message', event => {
    const msg = event.data as HostMessage | undefined;
    if (!msg || typeof msg !== 'object') { return; }
    if (msg.type === 'events') {
        if (msg.requestId !== eventsRequestId) { return; }
        const hadNoProviders = currentProviders <= 0;
        loading = false;
        currentItems = msg.items;
        currentTruncated = msg.truncated;
        currentErrors = msg.errors;
        currentProviders = msg.providers;
        if (hadNoProviders && msg.providers > 0 && providerTimeZones.length === 0) {
            vscode.postMessage({ type: 'loadTimeZones', requestId: nextRequestId() });
        }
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
        if (Array.isArray(msg.waitingItems)) {
            waitingItems = msg.waitingItems;
        }
        if (msg.autoSend && typeof msg.autoSend === 'object') {
            autoSendByProvider = msg.autoSend;
        }
        onItems();
        updateToolbar();
        renderBanners();
        renderAll();
        return;
    }
    if (msg.type === 'silentUpdate') {
        // Never close an open popover/dropdown or context menu; the open event follows unless it has unsaved input.
        currentItems = msg.items;
        currentTruncated = msg.truncated;
        currentErrors = msg.errors;
        if (Array.isArray(msg.calendars)) {
            knownCalendars = msg.calendars;
        }
        if (Array.isArray(msg.waitingItems)) {
            waitingItems = msg.waitingItems;
        }
        if (msg.autoSend && typeof msg.autoSend === 'object') {
            autoSendByProvider = msg.autoSend;
        }
        onItems();
        updateToolbar();
        renderBanners();
        renderAll();
        return;
    }
    if (msg.type === 'timeZones') {
        providerTimeZones = msg.zones;
        localZoneId = msg.localZoneId;
        if (session) { renderDetail(); }
        return;
    }
    if (msg.type === 'participantsResolved') {
        onResolved(msg.requestId, msg.results);
        return;
    }
    if (msg.type === 'focusWaiting' || msg.type === 'focusEvent') {
        pendingFocus = msg.type === 'focusEvent' ? { ref: msg.ref } : { actor: msg.actor, waitingId: msg.waitingId };
        applyPendingFocus();
        return;
    }
    if (msg.type === 'detail') {
        const sessions = session ? [session, ...closing] : [...closing];
        const detail = msg as { requestId: number; event?: PaneDetail; error?: { code: string; message: string } };
        sessions.find(s => s.onDetail(detail, waitingOf(detail.event)));
        return;
    }
    if (msg.type === 'actionResult') {
        showToast(msg.message, !msg.ok);
        if (msg.action === 'send' && msg.ok) { requestLoad(false, true); }
        return;
    }
    if (msg.type === 'writeResult') {
        onWriteResult(msg);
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
vscode.postMessage({ type: 'loadTimeZones', requestId: nextRequestId() });
requestLoad(false);
