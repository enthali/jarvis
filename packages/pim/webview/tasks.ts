// Implementation: SPEC_PIM_TASKEDITOR
// Requirements: REQ_PIM_TASKEDITOR
// Task View webview matching task-prototype/index.html. All task data uses textContent only.

import { categoryColor, categoryKey, isScopeCategory } from './calendarLayout';
import {
    addDays, autoSizeHeightPx, compareTasks, groupTasksByActor, matchesTaskFilter,
    normalizeTaskSubject, personalCategoriesOf, scopeOfTask, statusCounts, taskUrgency, todayLocalDate,
    type LayoutTask, type TaskPriorityValue, type TaskStatusFilter, type TaskStatusValue,
} from './taskLayout';

interface VsCodeApi {
    postMessage(msg: unknown): void;
    getState(): unknown;
    setState(state: unknown): void;
}

declare function acquireVsCodeApi(): VsCodeApi;

interface CategoryInfo {
    name: string;
    color: number;
}

interface TaskListEntry {
    key: string;
    provider: string;
    account: string;
    list: string;
    isDefault: boolean;
    visible: boolean;
}

interface TaskWebviewState {
    selectedId?: string;
    listCollapsed: boolean;
    byActor: boolean;
    status: TaskStatusFilter;
    categories: string[] | null;
    actors: string[] | null;
    pinned: string[];
    text: string;
}

type HostMessage =
    | {
        type: 'tasks';
        items: LayoutTask[];
        categories: CategoryInfo[];
        actors: string[];
        lists?: TaskListEntry[];
        providers: number;
        error?: string;
    }
    | {
        type: 'config';
        autoSaveDelaySeconds: number;
    }
    | {
        type: 'focus';
        taskId?: string;
        listCollapsed: boolean;
    }
    | {
        type: 'saved';
        tempId?: string;
        task: LayoutTask;
    }
    | {
        type: 'removed';
        id: string;
    }
    | {
        type: 'actionResult';
        action: string;
        ok: boolean;
        message: string;
    };

const vscode = acquireVsCodeApi();

function readInitialState(): TaskWebviewState {
    const fallback: TaskWebviewState = {
        listCollapsed: false,
        byActor: true,
        status: 'all',
        categories: null,
        actors: null,
        pinned: [],
        text: '',
    };
    const raw = vscode.getState();
    if (!raw || typeof raw !== 'object') { return fallback; }
    const obj = raw as Record<string, unknown>;
    const validStatus: TaskStatusFilter[] = ['all', 'open', 'overdue', 'soon', 'completed'];
    return {
        selectedId: typeof obj.selectedId === 'string' ? obj.selectedId : undefined,
        listCollapsed: obj.listCollapsed === true,
        byActor: obj.byActor !== false,
        status: typeof obj.status === 'string' && validStatus.includes(obj.status as TaskStatusFilter)
            ? obj.status as TaskStatusFilter : 'all',
        categories: Array.isArray(obj.categories) ? obj.categories.filter((v): v is string => typeof v === 'string') : null,
        actors: Array.isArray(obj.actors) ? obj.actors.filter((v): v is string => typeof v === 'string') : null,
        pinned: Array.isArray(obj.pinned) ? obj.pinned.filter((v): v is string => typeof v === 'string') : [],
        text: typeof obj.text === 'string' ? obj.text : '',
    };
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
    svg.setAttribute('class', 'task-jarvis-ico');
    const p1 = document.createElementNS(ns, 'path');
    p1.setAttribute('d', 'M4 2.5L21.5 12 4 21.5z');
    const p2 = document.createElementNS(ns, 'path');
    p2.setAttribute('d', 'M7.5 8h2M9.5 8v6.5c0 1.5-.7 2.5-2 2.5');
    svg.append(p1, p2);
    return svg;
}

let state: TaskWebviewState = readInitialState();
let allTasks: LayoutTask[] = [];
let knownCategories: CategoryInfo[] = [];
let categoryColorMap = new Map<string, number>();
let knownActors: string[] = [];
let knownLists: TaskListEntry[] = [];
let providerCount = -1;
let loading = true;
let loadError: string | undefined;
let draft: LayoutTask | undefined;
let draftIsNew = false;
let dirty = false;
let openPopover: 'lists' | 'cats' | 'actors' | undefined;
let popSearch = '';
const collapsedGroups = new Set<string>();
let toastTimer: number | undefined;
let autoSaveDelaySeconds = 0;
let autoSaveTimer: number | undefined;

function clearAutoSaveTimer(): void {
    if (autoSaveTimer !== undefined) {
        window.clearTimeout(autoSaveTimer);
        autoSaveTimer = undefined;
    }
}

function scheduleAutoSave(): void {
    clearAutoSaveTimer();
    if (!dirty || !draft || autoSaveDelaySeconds <= 0) { return; }
    autoSaveTimer = window.setTimeout(() => {
        autoSaveTimer = undefined;
        if (dirty && draft) {
            saveDraft();
        }
    }, autoSaveDelaySeconds * 1000);
}

function rebuildColorMap(): void {
    const map = new Map<string, number>();
    for (const c of knownCategories) {
        if (!isScopeCategory(c.name)) {
            map.set(categoryKey(c.name), c.color);
        }
    }
    categoryColorMap = map;
}

function persistState(): void {
    vscode.setState(state);
}

function allCategoryKeys(): string[] {
    const set = new Set<string>(['']);
    for (const c of knownCategories) {
        if (!isScopeCategory(c.name)) { set.add(categoryKey(c.name)); }
    }
    for (const t of allTasks) {
        for (const c of personalCategoriesOf(t)) { set.add(categoryKey(c)); }
    }
    return [...set];
}

function allActorKeys(): string[] {
    const set = new Set<string>(['', ...knownActors]);
    for (const t of allTasks) {
        const s = scopeOfTask(t);
        if (s) { set.add(s); }
    }
    return [...set];
}

function hasActiveFilter(): boolean {
    return state.categories !== null || state.actors !== null || state.text.trim() !== '' || state.status !== 'all';
}

function cloneTask(t: LayoutTask): LayoutTask {
    return { ...t, categories: [...(t.categories ?? [])] };
}

function showToast(message: string, isError: boolean): void {
    toastEl.textContent = message;
    toastEl.className = isError ? 'task-toast task-toast-error' : 'task-toast';
    if (toastTimer !== undefined) { window.clearTimeout(toastTimer); }
    toastTimer = window.setTimeout(() => {
        toastEl.classList.add('task-hidden');
        toastTimer = undefined;
    }, 3200);
}

// --- Shell DOM ---
const app = document.getElementById('app')!;
app.className = 'task-app';

const toolbar = el('header', 'task-toolbar');
const titleWrap = el('div', 'task-title');
titleWrap.append(el('span', '', 'Jarvis PIM — Tasks'));
const breadcrumbEl = el('span', 'task-breadcrumb', 'All tasks');
titleWrap.append(breadcrumbEl);
const spacer = el('div', 'task-spacer');
const btnListToggle = el('button', 'task-btn', '◧ List Context');
btnListToggle.setAttribute('type', 'button');
const btnNewTask = el('button', 'task-btn primary', '+ New Task');
btnNewTask.setAttribute('type', 'button');
toolbar.append(titleWrap, spacer, btnListToggle, btnNewTask);

const filterBar = el('div', 'task-filterbar');
const btnLists = el('button', 'task-filter-trigger');
btnLists.setAttribute('type', 'button');
const btnCats = el('button', 'task-filter-trigger');
btnCats.setAttribute('type', 'button');
const btnActors = el('button', 'task-filter-trigger');
btnActors.setAttribute('type', 'button');
const filterSep = el('div', 'task-filter-sep');
const quickPillsEl = el('div', 'task-quick-pills');
const btnReset = el('button', 'task-filter-reset', 'Reset');
btnReset.setAttribute('type', 'button');
const statsEl = el('span', 'task-filter-stats');
filterBar.append(btnLists, btnCats, btnActors, filterSep, quickPillsEl, btnReset, statsEl);

const bannerEl = el('div', 'task-banners');
const workspaceEl = el('div', 'task-workspace');

const listPane = el('aside', 'task-list-pane');
const listControls = el('div', 'task-list-controls');
const searchRow = el('div', 'task-search-row');
const searchInput = el('input', 'task-search-input');
searchInput.setAttribute('type', 'search');
searchInput.setAttribute('placeholder', 'Filter tasks...');
searchInput.value = state.text;
const btnGroup = el('button', 'task-group-toggle', 'By Actor');
btnGroup.setAttribute('type', 'button');
searchRow.append(searchInput, btnGroup);
const statusPillsEl = el('div', 'task-status-pills');
listControls.append(searchRow, statusPillsEl);
const listEl = el('div', 'task-list');
listPane.append(listControls, listEl);

const editorPane = el('main', 'task-editor-pane');
const editorScroll = el('div', 'task-editor-scroll');
const editorFooter = el('footer', 'task-editor-footer');
const dirtyEl = el('span', 'task-dirty', '● Unsaved changes');
const footerSpacer = el('div', 'task-spacer');
const btnDelete = el('button', 'task-btn danger', 'Delete');
btnDelete.setAttribute('type', 'button');
const btnRevert = el('button', 'task-btn', 'Revert');
btnRevert.setAttribute('type', 'button');
const btnSave = el('button', 'task-btn primary', 'Save Changes');
btnSave.setAttribute('type', 'button');
editorFooter.append(dirtyEl, footerSpacer, btnDelete, btnRevert, btnSave);
editorPane.append(editorScroll, editorFooter);

workspaceEl.append(listPane, editorPane);

const popoverEl = el('div', 'task-popover task-hidden');
const toastEl = el('div', 'task-toast task-hidden');
app.append(toolbar, filterBar, bannerEl, workspaceEl, popoverEl, toastEl);

function closePopover(): void {
    openPopover = undefined;
    popSearch = '';
    popoverEl.classList.add('task-hidden');
    clear(popoverEl);
}

function positionPopup(anchor: HTMLElement): void {
    const r = anchor.getBoundingClientRect();
    popoverEl.style.top = `${Math.min(window.innerHeight - 20, r.bottom + 4)}px`;
    popoverEl.style.left = `${Math.max(8, Math.min(window.innerWidth - 280, r.left))}px`;
}

function updateTrigger(btn: HTMLButtonElement, label: string, selected: number | null, total: number): void {
    clear(btn);
    const filtered = selected !== null && selected < total;
    btn.classList.toggle('filtered', filtered);
    btn.append(
        el('span', '', label),
        el('span', 'task-filter-badge', filtered ? `${selected}/${total}` : String(total)),
        el('span', '', '▾'),
    );
}

function trimOverflowPills(): void {
    const kids = Array.from(quickPillsEl.children) as HTMLElement[];
    kids.forEach(k => { k.style.display = ''; });
    const avail = quickPillsEl.clientWidth;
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

function currentFilter() {
    return {
        categories: state.categories === null ? null : new Set(state.categories),
        actors: state.actors === null ? null : new Set(state.actors),
        status: state.status,
        text: state.text,
    };
}

function renderBanners(): void {
    clear(bannerEl);
    if (loading) {
        bannerEl.append(el('div', 'task-banner task-banner-info', 'Loading tasks…'));
    }
    if (loadError) {
        bannerEl.append(el('div', 'task-banner task-banner-error', loadError));
    }
}

function renderFilterBar(): void {
    const today = todayLocalDate();
    const catKeys = allCategoryKeys();
    const actKeys = allActorKeys();
    const visibleListCount = knownLists.filter(l => l.visible).length;
    updateTrigger(btnLists, 'Lists', knownLists.length > 0 && visibleListCount < knownLists.length ? visibleListCount : null, knownLists.length);
    updateTrigger(btnCats, 'Categories', state.categories === null ? null : state.categories.length, catKeys.length);
    updateTrigger(btnActors, 'Actors', state.actors === null ? null : state.actors.length, actKeys.length);
    btnReset.classList.toggle('task-hidden', !hasActiveFilter());

    clear(quickPillsEl);
    const actorCounts = new Map<string, number>();
    for (const t of allTasks) {
        const s = scopeOfTask(t);
        if (s) { actorCounts.set(s, (actorCounts.get(s) ?? 0) + 1); }
    }
    const orderedActors = [...new Set([...state.pinned, ...[...actorCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).map(([k]) => k)])].slice(0, 6);
    for (const actor of orderedActors) {
        const isPinned = state.pinned.includes(actor);
        const isIsolated = state.actors !== null && state.actors.length === 1 && state.actors[0] === actor;
        const pill = el('button', `task-qpill${isIsolated ? ' active' : ''}`);
        pill.setAttribute('type', 'button');
        if (isPinned) { pill.append(el('span', 'task-pin-star', '★')); }
        pill.append(el('span', '', `* ${actor}`), el('span', 'task-qpill-cnt', String(actorCounts.get(actor) ?? 0)));
        pill.addEventListener('click', () => {
            state.actors = isIsolated ? null : [actor];
            persistState();
            renderAll();
        });
        quickPillsEl.append(pill);
    }

    const filtered = allTasks.filter(t => matchesTaskFilter(t, currentFilter(), today));
    statsEl.textContent = `${filtered.length} / ${allTasks.length} shown`;
    trimOverflowPills();
}

function renderTaskRow(task: LayoutTask, today: string): HTMLElement {
    const urg = taskUrgency(task, today);
    const row = el('div', `task-row${task.id === state.selectedId ? ' selected' : ''}${urg.kind === 'done' ? ' completed' : ''}`);
    const chk = el('button', `task-chk${task.isComplete ? ' checked' : ''}`, task.isComplete ? '✓' : '');
    chk.setAttribute('type', 'button');
    chk.setAttribute('aria-label', task.isComplete ? 'Mark incomplete' : 'Mark complete');
    chk.addEventListener('click', e => {
        e.stopPropagation();
        const nextComplete = !task.isComplete;
        const nextStatus: TaskStatusValue = nextComplete ? 'completed' : 'notStarted';
        vscode.postMessage({
            type: 'save',
            isNew: false,
            task: { ...task, isComplete: nextComplete, status: nextStatus },
        });
    });

    const main = el('div', 'task-row-main');
    main.append(el('div', 'task-row-subject', task.subject || '(No subject)'));
    const meta = el('div', 'task-row-meta');
    meta.append(el('span', `due-badge due-${urg.kind}`, urg.label));
    if (task.priority === 'high') { meta.append(el('span', 'prio-high', '! High')); }
    else if (task.priority === 'low') { meta.append(el('span', 'prio-low', 'Low')); }
    const scope = scopeOfTask(task);
    if (scope && !state.byActor) {
        meta.append(el('span', 'scope-chip', `* ${scope}`));
    }
    main.append(meta);
    row.append(chk, main);
    row.addEventListener('click', () => selectTask(task.id));
    return row;
}

function renderList(): void {
    const today = todayLocalDate();
    listPane.classList.toggle('collapsed', state.listCollapsed);
    btnListToggle.classList.toggle('active', !state.listCollapsed);
    btnGroup.classList.toggle('active', state.byActor);

    const activeScope = draft ? scopeOfTask(draft) : '';
    breadcrumbEl.textContent = activeScope ? `* ${activeScope}` : 'All tasks';

    const counts = statusCounts(allTasks, today);
    clear(statusPillsEl);
    const defs: [TaskStatusFilter, string][] = [
        ['all', 'All'],
        ['open', 'Open'],
        ['overdue', 'Overdue'],
        ['soon', 'Due soon'],
        ['completed', 'Done'],
    ];
    for (const [key, label] of defs) {
        const pill = el('button', `task-pill${state.status === key ? ' active' : ''}`);
        pill.setAttribute('type', 'button');
        pill.append(el('span', '', label), el('span', 'task-pill-cnt', String(counts[key])));
        pill.addEventListener('click', () => {
            state.status = key;
            persistState();
            renderAll();
        });
        statusPillsEl.append(pill);
    }

    const filtered = allTasks.filter(t => matchesTaskFilter(t, currentFilter(), today));
    clear(listEl);
    if (filtered.length === 0) {
        const msg = providerCount === 0
            ? 'No task providers registered. Install and enable a Jarvis PIM provider extension.'
            : allTasks.length === 0
                ? 'No tasks yet. Click + New Task to create one.'
                : 'No tasks match the current filters.';
        listEl.append(el('div', 'task-empty', msg));
        return;
    }

    if (state.byActor) {
        const groups = groupTasksByActor(filtered, today);
        for (const group of groups) {
            const collapsed = collapsedGroups.has(group.key);
            const head = el('div', 'task-group-head');
            head.append(
                el('span', 'task-group-caret', collapsed ? '▸' : '▾'),
                el('span', 'task-group-title', group.label),
            );
            if (group.overdueCount > 0) {
                head.append(el('span', 'task-group-overdue', `${group.overdueCount} overdue`));
            }
            head.append(el('span', 'task-group-cnt', String(group.tasks.length)));
            head.addEventListener('click', () => {
                if (collapsedGroups.has(group.key)) { collapsedGroups.delete(group.key); }
                else { collapsedGroups.add(group.key); }
                renderList();
            });
            listEl.append(head);
            if (!collapsed) {
                for (const t of group.tasks) { listEl.append(renderTaskRow(t, today)); }
            }
        }
    } else {
        for (const t of [...filtered].sort((a, b) => compareTasks(a, b, today))) {
            listEl.append(renderTaskRow(t, today));
        }
    }
}

function updateDirtyUi(): void {
    dirtyEl.classList.toggle('visible', dirty);
    btnSave.disabled = !draft || !dirty;
    btnRevert.disabled = !draft || !dirty;
    btnDelete.disabled = !draft || draftIsNew;
}

function setDirty(next: boolean): void {
    dirty = next;
    updateDirtyUi();
    if (dirty) { scheduleAutoSave(); }
    else { clearAutoSaveTimer(); }
}

function saveDraft(): void {
    clearAutoSaveTimer();
    if (!draft) { return; }
    const { completedDate, ...payload } = draft;
    void completedDate;
    vscode.postMessage({ type: 'save', isNew: draftIsNew, task: payload });
    setDirty(false);
}

function selectTask(id: string): void {
    if (dirty && draft) {
        saveDraft();
    }
    const found = allTasks.find(t => t.id === id);
    if (!found) { return; }
    state.selectedId = found.id;
    draft = cloneTask(found);
    draftIsNew = false;
    setDirty(false);
    persistState();
    renderAll();
}

function createNewTask(): void {
    if (dirty && draft) {
        saveDraft();
    }
    const defaultScope = state.actors !== null && state.actors.length === 1 ? state.actors[0] : '';
    draft = {
        id: `__new_${Date.now()}`,
        subject: '',
        status: 'notStarted',
        priority: 'normal',
        isComplete: false,
        categories: [],
        ...(defaultScope ? { scope: defaultScope } : {}),
        source: allTasks[0]?.source ?? '',
        body: '',
    };
    draftIsNew = true;
    state.selectedId = undefined;
    setDirty(true);
    renderAll();
    const subj = editorScroll.querySelector<HTMLTextAreaElement>('.task-subject-input');
    subj?.focus();
}

function resizeSubjectEl(node: HTMLTextAreaElement): void {
    node.style.height = 'auto';
    const next = autoSizeHeightPx(node.scrollHeight);
    if (next > 0) {
        node.style.height = `${next}px`;
    }
}

function renderEditor(): void {
    clear(editorScroll);
    updateDirtyUi();
    if (!draft) {
        editorScroll.append(el('div', 'task-empty', 'Select a task from the list or click + New Task.'));
        return;
    }
    const today = todayLocalDate();
    const urg = taskUrgency(draft, today);
    const card = el('div', 'task-editor-card');

    // Header
    const header = el('div', 'task-editor-header');
    const chk = el('button', `task-chk-lg${draft.isComplete ? ' checked' : ''}`, draft.isComplete ? '✓' : '');
    chk.setAttribute('type', 'button');
    chk.addEventListener('click', () => {
        if (!draft) { return; }
        draft.isComplete = !draft.isComplete;
        draft.status = draft.isComplete ? 'completed' : 'notStarted';
        setDirty(true);
        renderEditor();
    });

    const subjWrap = el('div', 'task-subject-wrap');
    const subjInput = el('textarea', `task-subject-input${draft.isComplete ? ' completed' : ''}`);
    subjInput.setAttribute('rows', '1');
    subjInput.setAttribute('placeholder', 'Task title...');
    subjInput.value = normalizeTaskSubject(draft.subject);
    subjInput.addEventListener('keydown', e => {
        if (e.key === 'Enter') {
            e.preventDefault();
            subjInput.blur();
        }
    });
    subjInput.addEventListener('input', () => {
        if (!draft) { return; }
        const normalized = normalizeTaskSubject(subjInput.value);
        if (normalized !== subjInput.value) {
            const start = subjInput.selectionStart ?? normalized.length;
            const delta = subjInput.value.length - normalized.length;
            subjInput.value = normalized;
            const pos = Math.max(0, start - delta);
            subjInput.setSelectionRange(pos, pos);
        }
        draft.subject = normalized;
        resizeSubjectEl(subjInput);
        setDirty(true);
    });
    const badges = el('div', 'task-header-badges');
    badges.append(el('span', `due-badge due-${urg.kind}`, urg.label));
    if (draft.source) { badges.append(el('span', 'task-source-tag', draft.source)); }
    if (draft.completedDate && draft.isComplete) {
        badges.append(el('span', 'task-source-tag', `Completed ${draft.completedDate}`));
    }
    subjWrap.append(subjInput, badges);
    header.append(chk, subjWrap);
    card.append(header);

    // Core Properties (Due Date, Status, Priority)
    const propsSection = el('section', 'task-section');
    const grid3 = el('div', 'task-grid-3');

    const dueField = el('div', 'task-field');
    dueField.append(el('label', 'task-field-label', 'Due Date'));
    const dueInput = el('input', 'task-input');
    dueInput.setAttribute('type', 'date');
    dueInput.value = draft.dueDate?.slice(0, 10) ?? '';
    dueInput.addEventListener('change', () => {
        if (!draft) { return; }
        draft.dueDate = dueInput.value || '';
        setDirty(true);
        renderEditor();
    });
    const presets = el('div', 'task-due-presets');
    for (const [label, value] of [
        ['Today', today],
        ['Tomorrow', addDays(today, 1)],
        ['+3d', addDays(today, 3)],
        ['+7d', addDays(today, 7)],
        ['Clear', ''],
    ] as [string, string][]) {
        const pb = el('button', 'task-preset-btn', label);
        pb.setAttribute('type', 'button');
        pb.addEventListener('click', () => {
            if (!draft) { return; }
            draft.dueDate = value;
            setDirty(true);
            renderEditor();
        });
        presets.append(pb);
    }
    dueField.append(dueInput, presets);

    const statusField = el('div', 'task-field');
    statusField.append(el('label', 'task-field-label', 'Status'));
    const statusSel = el('select', 'task-select');
    const statusOpts: [TaskStatusValue, string][] = [
        ['notStarted', 'Not Started'],
        ['inProgress', 'In Progress'],
        ['waitingOnOther', 'Waiting On Other'],
        ['deferred', 'Deferred'],
        ['completed', 'Completed'],
    ];
    for (const [v, lbl] of statusOpts) {
        const opt = el('option', '', lbl);
        opt.value = v;
        if (draft.status === v) { opt.selected = true; }
        statusSel.append(opt);
    }
    statusSel.addEventListener('change', () => {
        if (!draft) { return; }
        draft.status = statusSel.value as TaskStatusValue;
        draft.isComplete = draft.status === 'completed';
        setDirty(true);
        renderEditor();
    });
    statusField.append(statusSel);

    const prioField = el('div', 'task-field');
    prioField.append(el('label', 'task-field-label', 'Priority'));
    const segGroup = el('div', 'task-seg-group');
    for (const [p, lbl] of [['low', 'Low'], ['normal', 'Normal'], ['high', 'High']] as [TaskPriorityValue, string][]) {
        const b = el('button', `task-seg-btn${draft.priority === p ? ' active' : ''}`, lbl);
        b.setAttribute('type', 'button');
        b.setAttribute('data-prio', p);
        b.addEventListener('click', () => {
            if (!draft) { return; }
            draft.priority = p;
            setDirty(true);
            renderEditor();
        });
        segGroup.append(b);
    }
    prioField.append(segGroup);
    grid3.append(dueField, statusField, prioField);
    propsSection.append(grid3);
    card.append(propsSection);

    // Scope & Personal Categories
    const linkSection = el('section', 'task-section');
    const split2 = el('div', 'task-split-2');

    const scopeField = el('div', 'task-field');
    const scopeLabel = el('label', 'task-field-label', 'Actor Scope Tag');
    scopeLabel.append(el('span', 'task-field-hint', '* <Actor>'));
    const scopeSel = el('select', 'task-select');
    const noneOpt = el('option', '', 'None (personal task)');
    noneOpt.value = '';
    scopeSel.append(noneOpt);
    const currentScope = scopeOfTask(draft);
    const scopeNames = [...new Set([...knownActors, ...(currentScope ? [currentScope] : [])])].sort((a, b) => a.localeCompare(b));
    for (const name of scopeNames) {
        const opt = el('option', '', `* ${name}`);
        opt.value = name;
        if (name === currentScope) { opt.selected = true; }
        scopeSel.append(opt);
    }
    scopeSel.addEventListener('change', () => {
        if (!draft) { return; }
        draft.scope = scopeSel.value;
        setDirty(true);
        renderEditor();
    });
    const actionsBar = el('div', 'task-actor-actions');
    const btnAsk = el('button', 'task-btn sm');
    btnAsk.setAttribute('type', 'button');
    btnAsk.disabled = !currentScope || draftIsNew;
    btnAsk.append(jarvisSvg(), el('span', '', currentScope ? `Ask ${currentScope}` : 'Ask Actor'));
    btnAsk.addEventListener('click', () => {
        if (!draft || !currentScope) { return; }
        vscode.postMessage({ type: 'ask', id: draft.id, scope: currentScope });
    });
    const btnChat = el('button', 'task-btn sm', 'Open chat');
    btnChat.setAttribute('type', 'button');
    btnChat.disabled = !currentScope;
    btnChat.addEventListener('click', () => {
        if (!currentScope) { return; }
        vscode.postMessage({ type: 'openActor', scope: currentScope });
    });
    actionsBar.append(btnAsk, btnChat);
    scopeField.append(scopeLabel, scopeSel, actionsBar);

    const catField = el('div', 'task-field');
    catField.append(el('label', 'task-field-label', 'Personal Categories'));
    const chips = el('div', 'task-cat-chips');
    const selectedCats = new Set(personalCategoriesOf(draft).map(categoryKey));
    const availableCats = new Map<string, string>();
    for (const c of knownCategories) {
        if (!isScopeCategory(c.name)) { availableCats.set(categoryKey(c.name), c.name); }
    }
    for (const c of personalCategoriesOf(draft)) {
        availableCats.set(categoryKey(c), c);
    }
    const sortedCats = [...availableCats.entries()].sort((a, b) => a[1].localeCompare(b[1]));
    if (sortedCats.length === 0) {
        chips.append(el('span', 'task-field-hint', 'No personal categories available.'));
    } else {
        for (const [key, name] of sortedCats) {
            const isSel = selectedCats.has(key);
            const chip = el('button', `task-cat-chip${isSel ? ' selected' : ''}`, name);
            chip.setAttribute('type', 'button');
            const col = categoryColor(categoryColorMap.get(key) ?? 0);
            chip.style.setProperty('--chip-color', col.bg);
            chip.addEventListener('click', () => {
                if (!draft) { return; }
                const cur = personalCategoriesOf(draft);
                const next = isSel
                    ? cur.filter(c => categoryKey(c) !== key)
                    : [...cur, name];
                draft.categories = next;
                setDirty(true);
                renderEditor();
            });
            chips.append(chip);
        }
    }
    catField.append(chips);
    split2.append(scopeField, catField);
    linkSection.append(split2);
    card.append(linkSection);

    // Notes / Body
    const bodySection = el('section', 'task-section');
    const bodyField = el('div', 'task-field');
    bodyField.append(el('label', 'task-field-label', 'Notes / Body'));
    const bodyArea = el('textarea', 'task-textarea');
    bodyArea.setAttribute('placeholder', 'Add task notes...');
    bodyArea.value = draft.body ?? '';
    bodyArea.addEventListener('input', () => {
        if (!draft) { return; }
        draft.body = bodyArea.value;
        setDirty(true);
    });
    bodyField.append(bodyArea);
    bodySection.append(bodyField);
    card.append(bodySection);

    editorScroll.append(card);
    resizeSubjectEl(subjInput);
}

function listDisplayLabel(entry: TaskListEntry, multiAccount: boolean): string {
    const base = entry.isDefault ? 'Default' : entry.list;
    return multiAccount ? `${base} (${entry.account})` : base;
}

function renderListsPopover(): void {
    clear(popoverEl);
    const sorted = [...knownLists].sort((a, b) =>
        Number(b.isDefault) - Number(a.isDefault)
        || a.list.localeCompare(b.list)
        || a.account.localeCompare(b.account)
        || a.provider.localeCompare(b.provider),
    );
    const multiAccount = new Set(sorted.map(l => l.account)).size > 1;

    const head = el('div', 'task-pop-head');
    head.append(el('span', 'task-pop-title', 'Lists'));
    const btns = el('div', 'task-pop-btns');
    const allBtn = el('button', 'task-btn sm', 'All');
    allBtn.setAttribute('type', 'button');
    allBtn.addEventListener('click', () => {
        knownLists = knownLists.map(l => ({ ...l, visible: true }));
        renderFilterBar();
        renderListsPopover();
        vscode.postMessage({ type: 'setLists', keys: null });
    });
    const noneBtn = el('button', 'task-btn sm', 'None');
    noneBtn.setAttribute('type', 'button');
    noneBtn.addEventListener('click', () => {
        knownLists = knownLists.map(l => ({ ...l, visible: false }));
        renderFilterBar();
        renderListsPopover();
        vscode.postMessage({ type: 'setLists', keys: [] });
    });
    btns.append(allBtn, noneBtn);
    head.append(btns);
    popoverEl.append(head);

    const list = el('div', 'task-pop-list');
    if (sorted.length === 0) {
        list.append(el('div', 'task-pop-cnt', 'No task lists discovered yet.'));
    } else {
        for (const entry of sorted) {
            const row = el('label', 'task-pop-row');
            const cb = el('input');
            cb.setAttribute('type', 'checkbox');
            cb.checked = entry.visible;
            cb.addEventListener('change', () => {
                const nextSet = new Set(knownLists.filter(l => l.visible).map(l => l.key));
                if (cb.checked) { nextSet.add(entry.key); }
                else { nextSet.delete(entry.key); }
                const keys = [...nextSet];
                knownLists = knownLists.map(l => ({ ...l, visible: nextSet.has(l.key) }));
                renderFilterBar();
                vscode.postMessage({ type: 'setLists', keys: keys.length === knownLists.length ? null : keys });
            });
            row.append(cb, el('span', 'task-pop-label', listDisplayLabel(entry, multiAccount)));
            list.append(row);
        }
    }
    popoverEl.append(list);
}

function renderFilterPopover(kind: 'cats' | 'actors'): void {
    clear(popoverEl);
    const head = el('div', 'task-pop-head');
    head.append(el('span', 'task-pop-title', kind === 'cats' ? 'Categories' : 'Actors'));
    const btns = el('div', 'task-pop-btns');
    const allBtn = el('button', 'task-btn sm', 'All');
    allBtn.setAttribute('type', 'button');
    allBtn.addEventListener('click', () => {
        if (kind === 'cats') { state.categories = null; }
        else { state.actors = null; }
        persistState();
        renderFilterPopover(kind);
        renderAll();
    });
    const noneBtn = el('button', 'task-btn sm', 'None');
    noneBtn.setAttribute('type', 'button');
    noneBtn.addEventListener('click', () => {
        if (kind === 'cats') { state.categories = []; }
        else { state.actors = []; }
        persistState();
        renderFilterPopover(kind);
        renderAll();
    });
    btns.append(allBtn, noneBtn);
    head.append(btns);
    popoverEl.append(head);

    const search = el('input', 'task-pop-search');
    search.setAttribute('type', 'search');
    search.setAttribute('placeholder', kind === 'cats' ? 'Search categories...' : 'Search actors...');
    search.value = popSearch;
    search.addEventListener('input', () => {
        popSearch = search.value;
        renderFilterPopover(kind);
    });
    popoverEl.append(search);

    const list = el('div', 'task-pop-list');
    const q = popSearch.trim().toLowerCase();
    if (kind === 'cats') {
        const counts = new Map<string, number>();
        for (const t of allTasks) {
            const c = personalCategoriesOf(t);
            const keys = c.length === 0 ? [''] : c.map(categoryKey);
            for (const k of keys) { counts.set(k, (counts.get(k) ?? 0) + 1); }
        }
        const entries = new Map<string, string>([['', 'Uncategorized']]);
        for (const c of knownCategories) {
            if (!isScopeCategory(c.name)) { entries.set(categoryKey(c.name), c.name); }
        }
        for (const t of allTasks) {
            for (const c of personalCategoriesOf(t)) { entries.set(categoryKey(c), c); }
        }
        const sorted = [...entries.entries()]
            .filter(([, label]) => !q || label.toLowerCase().includes(q))
            .sort((a, b) => a[0] === '' ? 1 : b[0] === '' ? -1 : a[1].localeCompare(b[1]));
        for (const [key, label] of sorted) {
            const row = el('label', 'task-pop-row');
            const cb = el('input');
            cb.setAttribute('type', 'checkbox');
            cb.checked = state.categories === null || state.categories.includes(key);
            cb.addEventListener('change', () => {
                const allKeys = [...entries.keys()];
                const cur = state.categories === null ? allKeys : [...state.categories];
                const idx = cur.indexOf(key);
                if (cb.checked && idx < 0) { cur.push(key); }
                if (!cb.checked && idx >= 0) { cur.splice(idx, 1); }
                state.categories = cur.length === allKeys.length ? null : cur;
                persistState();
                renderAll();
            });
            const swatch = el('span', 'task-swatch');
            swatch.style.backgroundColor = categoryColor(categoryColorMap.get(key) ?? 0).bg;
            row.append(cb, swatch, el('span', 'task-pop-label', label), el('span', 'task-pop-cnt', String(counts.get(key) ?? 0)));
            list.append(row);
        }
    } else {
        const counts = new Map<string, number>();
        for (const t of allTasks) {
            const s = scopeOfTask(t);
            counts.set(s, (counts.get(s) ?? 0) + 1);
        }
        const allKeys = allActorKeys();
        const sorted = allKeys
            .filter(k => !q || (k || 'personal').toLowerCase().includes(q))
            .sort((a, b) => a === '' ? 1 : b === '' ? -1 : a.localeCompare(b));
        for (const actor of sorted) {
            const row = el('label', 'task-pop-row');
            const cb = el('input');
            cb.setAttribute('type', 'checkbox');
            cb.checked = state.actors === null || state.actors.includes(actor);
            cb.addEventListener('change', () => {
                const cur = state.actors === null ? allKeys : [...state.actors];
                const idx = cur.indexOf(actor);
                if (cb.checked && idx < 0) { cur.push(actor); }
                if (!cb.checked && idx >= 0) { cur.splice(idx, 1); }
                state.actors = cur.length === allKeys.length ? null : cur;
                persistState();
                renderAll();
            });
            row.append(cb, el('span', 'task-pop-label', actor ? `* ${actor}` : 'Personal (no scope)'), el('span', 'task-pop-cnt', String(counts.get(actor) ?? 0)));
            if (actor) {
                const isPinned = state.pinned.includes(actor);
                const pinBtn = el('button', `task-pin${isPinned ? ' active' : ''}`, '★');
                pinBtn.setAttribute('type', 'button');
                pinBtn.addEventListener('click', e => {
                    e.preventDefault();
                    state.pinned = isPinned ? state.pinned.filter(p => p !== actor) : [...state.pinned, actor];
                    persistState();
                    renderFilterPopover('actors');
                    renderFilterBar();
                });
                row.append(pinBtn);
            }
            list.append(row);
        }
    }
    popoverEl.append(list);
}

function renderAll(): void {
    renderBanners();
    renderFilterBar();
    renderList();
    renderEditor();
}

// --- Wiring ---
btnListToggle.addEventListener('click', () => {
    state.listCollapsed = !state.listCollapsed;
    persistState();
    renderList();
});
btnNewTask.addEventListener('click', () => createNewTask());
btnGroup.addEventListener('click', () => {
    state.byActor = !state.byActor;
    persistState();
    renderList();
});
btnLists.addEventListener('click', e => {
    e.stopPropagation();
    if (openPopover === 'lists') { closePopover(); return; }
    openPopover = 'lists';
    renderListsPopover();
    popoverEl.classList.remove('task-hidden');
    positionPopup(btnLists);
});
btnCats.addEventListener('click', e => {
    e.stopPropagation();
    if (openPopover === 'cats') { closePopover(); return; }
    openPopover = 'cats';
    popSearch = '';
    renderFilterPopover('cats');
    popoverEl.classList.remove('task-hidden');
    positionPopup(btnCats);
});
btnActors.addEventListener('click', e => {
    e.stopPropagation();
    if (openPopover === 'actors') { closePopover(); return; }
    openPopover = 'actors';
    popSearch = '';
    renderFilterPopover('actors');
    popoverEl.classList.remove('task-hidden');
    positionPopup(btnActors);
});
btnReset.addEventListener('click', () => {
    state.categories = null;
    state.actors = null;
    state.status = 'all';
    state.text = '';
    searchInput.value = '';
    persistState();
    renderAll();
});
searchInput.addEventListener('input', () => {
    state.text = searchInput.value;
    persistState();
    renderFilterBar();
    renderList();
});
btnSave.addEventListener('click', () => saveDraft());
btnRevert.addEventListener('click', () => {
    if (draftIsNew) {
        draft = undefined;
        draftIsNew = false;
        setDirty(false);
        renderEditor();
    } else if (draft) {
        const orig = allTasks.find(t => t.id === draft!.id);
        draft = orig ? cloneTask(orig) : undefined;
        setDirty(false);
        renderEditor();
    }
});
btnDelete.addEventListener('click', () => {
    if (!draft || draftIsNew) { return; }
    clearAutoSaveTimer();
    vscode.postMessage({ type: 'remove', id: draft.id, subject: draft.subject, source: draft.source });
});

document.addEventListener('click', e => {
    if (openPopover && !popoverEl.contains(e.target as Node)) { closePopover(); }
});
window.addEventListener('resize', () => {
    const subj = editorScroll.querySelector<HTMLTextAreaElement>('.task-subject-input');
    if (subj) { resizeSubjectEl(subj); }
});

window.addEventListener('keydown', e => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        if (dirty && draft) {
            e.preventDefault();
            saveDraft();
        }
    } else if (e.key === 'Escape' && openPopover) {
        closePopover();
    }
});

window.addEventListener('message', event => {
    const msg = event.data as HostMessage | undefined;
    if (!msg || typeof msg !== 'object') { return; }
    if (msg.type === 'tasks') {
        loading = false;
        loadError = msg.error;
        allTasks = msg.items;
        knownCategories = msg.categories;
        rebuildColorMap();
        knownActors = msg.actors;
        if (Array.isArray(msg.lists)) {
            knownLists = msg.lists;
            if (openPopover === 'lists') { renderListsPopover(); }
        }
        providerCount = msg.providers;
        if (!draftIsNew) {
            if (state.selectedId) {
                const found = allTasks.find(t => t.id === state.selectedId);
                if (found && !dirty) { draft = cloneTask(found); }
                else if (!found && !dirty) { draft = undefined; state.selectedId = undefined; }
            } else if (!draft && allTasks.length > 0 && !state.listCollapsed) {
                draft = cloneTask(allTasks[0]);
                state.selectedId = allTasks[0].id;
            }
        }
        persistState();
        renderAll();
        return;
    }
    if (msg.type === 'config') {
        autoSaveDelaySeconds = typeof msg.autoSaveDelaySeconds === 'number' && msg.autoSaveDelaySeconds > 0
            ? msg.autoSaveDelaySeconds
            : 0;
        if (autoSaveDelaySeconds === 0) { clearAutoSaveTimer(); }
        else if (dirty && draft) { scheduleAutoSave(); }
        return;
    }
    if (msg.type === 'focus') {
        state.listCollapsed = msg.listCollapsed;
        if (msg.taskId) {
            const found = allTasks.find(t => t.id === msg.taskId);
            if (found) {
                state.selectedId = found.id;
                draft = cloneTask(found);
                draftIsNew = false;
                setDirty(false);
            } else {
                state.selectedId = msg.taskId;
            }
        }
        persistState();
        renderAll();
        return;
    }
    if (msg.type === 'saved') {
        draftIsNew = false;
        state.selectedId = msg.task.id;
        draft = cloneTask(msg.task);
        const idx = allTasks.findIndex(t => t.id === msg.task.id);
        if (idx >= 0) { allTasks[idx] = msg.task; }
        else { allTasks.unshift(msg.task); }
        setDirty(false);
        persistState();
        renderAll();
        showToast('Task saved.', false);
        return;
    }
    if (msg.type === 'removed') {
        allTasks = allTasks.filter(t => t.id !== msg.id);
        if (draft?.id === msg.id) {
            draft = undefined;
            draftIsNew = false;
            state.selectedId = undefined;
            setDirty(false);
        }
        persistState();
        renderAll();
        showToast('Task deleted.', false);
        return;
    }
    if (msg.type === 'actionResult') {
        showToast(msg.message, !msg.ok);
    }
});

renderAll();
vscode.postMessage({ type: 'ready' });
