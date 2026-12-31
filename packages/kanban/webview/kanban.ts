// Implementation: DES_KAN_RENDERER, DES_KAN_EDIT (webview side)
// Requirements: REQ_KAN_RENDERER, REQ_KAN_EDIT
// Bundled (esbuild, IIFE) into out/webview/kanban.js and loaded by
// kanbanPanel.ts's and kanbanEditorProvider.ts's renderHtml().

import { computeDropDelta, LaneByMode, parseLabelsInput } from './kanbanDnD';

interface FieldOption {
    name: string;
    color?: string;
}

interface FieldDef {
    name: string;
    type: string;
    options?: FieldOption[];
}

interface BoardItem {
    id?: number;
    name: string;
    status: string;
    labels?: string[];
    notes?: string;
    [key: string]: unknown;
}

interface BoardData {
    title: string;
    fields: FieldDef[];
    items: BoardItem[];
}

declare function acquireVsCodeApi(): { postMessage(msg: unknown): void };

const vscodeApi = acquireVsCodeApi();

const root = document.getElementById('kanban-root')!;

// Default color palette for columns without explicit colors
const defaultColors = [
    'var(--vscode-charts-blue)',
    'var(--vscode-charts-green)',
    'var(--vscode-charts-yellow)',
    'var(--vscode-charts-orange)',
    'var(--vscode-charts-red)',
    'var(--vscode-charts-purple)',
];

let currentBoard: BoardData | undefined;
let currentVersion: string | undefined;
let filterText = '';

// Status visibility, sort order, and detail pane state (DES_KAN_RENDERER / DES_KAN_EDIT):
// strictly in-memory in the webview.
type SortOrder = 'desc' | 'asc';
let hiddenStatuses = new Set<string>();
let statusPopoverOpen = false;
let sortOrder: SortOrder = 'desc';
let selectedItemKey: string | null = null;

// Lane state (DES_KAN_LANES): kept by the open page only, never sent anywhere.
let laneBy: LaneByMode = { kind: 'none' };
let collapsed = new Set<string>();

// Editing & conflict state (DES_KAN_EDIT / DES_KAN_OPTIMISTIC)
let conflictBanner: string | null = null;
let detailError: string | null = null;
let deleteConfirmItemId: number | null = null;
let newCardOpen = false;
let newCardError: string | null = null;
let nextRequestSeq = 1;
let activeDrag: { itemId: number; status: string; laneId?: string } | null = null;
const pendingMutations = new Map<string, { kind: 'update' | 'add' | 'delete'; itemId?: number }>();

function nextRequestId(): string {
    return `req-${nextRequestSeq++}`;
}

function postUpdateItem(
    itemId: number,
    changes: Record<string, string | string[]>,
    unsetFields?: string[]
): void {
    if (!currentVersion) {
        detailError = 'Board version unavailable — reload before editing.';
        if (currentBoard) { renderBoard(currentBoard); }
        return;
    }
    const requestId = nextRequestId();
    pendingMutations.set(requestId, { kind: 'update', itemId });
    const msg: Record<string, unknown> = {
        type: 'updateItem',
        requestId,
        itemId,
        changes,
        expectedVersion: currentVersion,
    };
    if (unsetFields && unsetFields.length > 0) {
        msg.unsetFields = unsetFields;
    }
    vscodeApi.postMessage(msg);
}

function postAddItem(item: {
    name: string;
    status?: string;
    labels?: string[];
    notes?: string;
    fields?: Record<string, string>;
}): void {
    const requestId = nextRequestId();
    pendingMutations.set(requestId, { kind: 'add' });
    const msg: Record<string, unknown> = { type: 'addItem', requestId, item };
    if (currentVersion) {
        msg.expectedVersion = currentVersion;
    }
    vscodeApi.postMessage(msg);
}

function postDeleteItem(itemId: number): void {
    if (!currentVersion) {
        detailError = 'Board version unavailable — reload before deleting.';
        if (currentBoard) { renderBoard(currentBoard); }
        return;
    }
    const requestId = nextRequestId();
    pendingMutations.set(requestId, { kind: 'delete', itemId });
    vscodeApi.postMessage({ type: 'deleteItem', requestId, itemId, expectedVersion: currentVersion });
}

function labelsEqual(a: string[], b: string[]): boolean {
    if (a.length !== b.length) { return false; }
    for (let i = 0; i < a.length; i++) {
        if (a[i] !== b[i]) { return false; }
    }
    return true;
}

interface KeyedItem {
    key: string;
    order: number;
    item: BoardItem;
}

interface Lane { id: string; name: string; cards: KeyedItem[] }

function itemKey(item: BoardItem, index: number): string {
    return typeof item.id === 'number' && Number.isFinite(item.id) ? `id:${item.id}` : `idx:${index}`;
}

function numericId(item: BoardItem): number | undefined {
    return typeof item.id === 'number' && Number.isFinite(item.id) ? item.id : undefined;
}

/** DES_KAN_RENDERER Sort Order: numeric id asc/desc, non-numeric ids last, stable YAML tie-break. */
function sortKeyedItems(entries: KeyedItem[]): KeyedItem[] {
    return entries.slice().sort((a, b) => {
        const ai = numericId(a.item);
        const bi = numericId(b.item);
        if (ai !== undefined && bi !== undefined) {
            if (ai !== bi) {
                return sortOrder === 'desc' ? bi - ai : ai - bi;
            }
            return a.order - b.order;
        }
        if (ai !== undefined) { return -1; }
        if (bi !== undefined) { return 1; }
        return a.order - b.order;
    });
}

function stringLabels(item: BoardItem): string[] {
    return Array.isArray(item.labels) ? [...new Set(item.labels.filter((l): l is string => typeof l === 'string'))] : [];
}

function compareCodePoints(a: string, b: string): number {
    const x = Array.from(a);
    const y = Array.from(b);
    const n = Math.min(x.length, y.length);
    for (let i = 0; i < n; i++) {
        const d = x[i].codePointAt(0)! - y[i].codePointAt(0)!;
        if (d !== 0) { return d; }
    }
    return x.length - y.length;
}

/** DES_KAN_LANES step 3: option lanes are always drawn; label, Uncategorized and Unlabelled lanes only while they hold a card. */
function buildLanes(board: BoardData, shown: KeyedItem[]): Lane[] {
    if (laneBy.kind === 'field') {
        const by = laneBy.field;
        const field = board.fields.find(f => f.name === by)!;
        const options = (field.options ?? []).map(o => o.name);
        const lanes: Lane[] = options.map(name => ({
            id: 'option:' + name,
            name,
            cards: shown.filter(entry => entry.item[field.name] === name),
        }));
        const rest = shown.filter(entry => typeof entry.item[field.name] !== 'string' || !options.includes(entry.item[field.name] as string));
        if (rest.length > 0) { lanes.push({ id: 'uncategorized', name: 'Uncategorized', cards: rest }); }
        return lanes;
    }
    const names = [...new Set(shown.flatMap(entry => stringLabels(entry.item)))].sort(compareCodePoints);
    const lanes: Lane[] = names.map(name => ({ id: 'label:' + name, name, cards: shown.filter(entry => stringLabels(entry.item).includes(name)) }));
    const rest = shown.filter(entry => stringLabels(entry.item).length === 0);
    if (rest.length > 0) { lanes.push({ id: 'unlabelled', name: 'Unlabelled', cards: rest }); }
    return lanes;
}

function matchesFilter(item: BoardItem, _board: BoardData): boolean {
    const q = filterText.trim().toLowerCase();
    if (!q) { return true; }
    const parts: string[] = [];
    if (item.id != null) { parts.push('#' + item.id, String(item.id)); }
    parts.push(item.name, item.status);
    if (item.labels) { parts.push(item.labels.join(' ')); }
    if (item.notes) { parts.push(item.notes); }
    // Include all other field values
    for (const [key, val] of Object.entries(item)) {
        if (key === 'id' || key === 'name' || key === 'status' || key === 'labels' || key === 'notes') { continue; }
        if (typeof val === 'string') { parts.push(val); }
    }
    const haystack = parts.join(' ').toLowerCase();
    return haystack.includes(q);
}

interface RenderOptions {
    restoreFilterFocus?: boolean;
    focusId?: string;
}

function statusColor(options: FieldOption[], name: string): string {
    const idx = options.findIndex(o => o.name === name);
    if (idx < 0) { return defaultColors[0]; }
    return options[idx].color || defaultColors[idx % defaultColors.length];
}

function renderBoard(board: BoardData, opts: RenderOptions = {}): void {
    currentBoard = board;

    const statusField = board.fields.find(f => f.name === 'status');
    if (!statusField || !statusField.options) {
        root.innerHTML = '<p class="kanban-error">No "status" field defined.</p>';
        return;
    }

    const declaredStatusNames = new Set(statusField.options.map(o => o.name));
    // Prune stale removed status names while keeping newly added statuses visible by default.
    for (const name of [...hiddenStatuses]) {
        if (!declaredStatusNames.has(name)) {
            hiddenStatuses.delete(name);
        }
    }

    const otherFields = board.fields.filter(f => f.name !== 'status');
    const keyedItems: KeyedItem[] = board.items.map((item, order) => ({
        key: itemKey(item, order),
        order,
        item,
    }));

    // Keep detail pane open across refreshes if the selected item still exists; otherwise close it.
    const selectedEntry = selectedItemKey ? keyedItems.find(e => e.key === selectedItemKey) : undefined;
    if (selectedItemKey && !selectedEntry) {
        selectedItemKey = null;
        deleteConfirmItemId = null;
        detailError = null;
    }

    // A selected field the board no longer declares falls back to None (DES_KAN_LANES step 1).
    const laneFields = board.fields.filter(f => f.type === 'single_select' && f.name !== 'status');
    if (laneBy.kind === 'field' && !laneFields.some(f => f.name === (laneBy as { field: string }).field)) {
        laneBy = { kind: 'none' };
    }
    const laneValue = laneBy.kind === 'field' ? 'field:' + laneBy.field : laneBy.kind;
    const laneChoices = [
        ['none', 'None'],
        ...laneFields.map(f => ['field:' + f.name, f.name]),
        ['labels', 'Labels'],
    ];

    const visibleOptions = statusField.options.filter(o => !hiddenStatuses.has(o.name));
    const totalStatuses = statusField.options.length;
    const isStatusFiltered = hiddenStatuses.size > 0;
    const filteredEntries = sortKeyedItems(
        keyedItems.filter(entry => matchesFilter(entry.item, board))
    );

    const statusBadge = isStatusFiltered
        ? `<span class="kanban-filter-badge">${visibleOptions.length}/${totalStatuses}</span>`
        : '';

    const popoverHtml = statusPopoverOpen ? renderStatusPopover(statusField.options, keyedItems) : '';

    // Filter & control header
    let html = `
    <div class="kanban-header">
        <span class="kanban-title">${escapeHtml(board.title)}</span>
        <input id="kanban-filter" class="kanban-filter-input" type="text" placeholder="Filter items..."
            value="${escapeHtml(filterText)}">
        <div class="kanban-status-wrap">
            <button id="kanban-status-filter" class="kanban-btn${isStatusFiltered ? ' filtered' : ''}" type="button"
                aria-haspopup="true" aria-expanded="${statusPopoverOpen ? 'true' : 'false'}">
                <span>Status</span>${statusBadge}<span class="kanban-caret">▾</span>
            </button>
            ${popoverHtml}
        </div>
        <label class="kanban-control-group">Sort
            <select id="kanban-sort" class="kanban-select">
                <option value="desc"${sortOrder === 'desc' ? ' selected' : ''}>Newest first</option>
                <option value="asc"${sortOrder === 'asc' ? ' selected' : ''}>Oldest first</option>
            </select>
        </label>
        <label class="kanban-control-group">Lanes
            <select id="kanban-lanes" class="kanban-select">
                ${laneChoices.map(([v, label]) => `<option value="${escapeHtml(v)}"${v === laneValue ? ' selected' : ''}>${escapeHtml(label)}</option>`).join('')}
            </select>
        </label>
        <button id="kanban-new-card" class="kanban-btn kanban-btn-new" type="button" title="New Card" aria-label="New Card">+</button>
    </div>
    `;

    if (conflictBanner) {
        html += `
        <div id="kanban-conflict-banner" class="kanban-banner" role="alert">
            <span>${escapeHtml(conflictBanner)}</span>
            <button id="kanban-banner-dismiss" class="kanban-btn kanban-btn-sm" type="button" aria-label="Dismiss">Dismiss</button>
        </div>`;
    }

    if (newCardOpen) {
        html += renderNewCardDrawer(statusField.options, otherFields);
    }

    // Main body: board area + optional editable card detail pane
    html += '<div class="kanban-body">';
    if (visibleOptions.length === 0) {
        html += '<div class="kanban-empty-state">All status columns are hidden. Use the Status filter to show columns.</div>';
    } else if (laneBy.kind !== 'none') {
        html += renderLanes(board, visibleOptions, statusField.options, otherFields, filteredEntries);
    } else {
        html += '<div class="kanban-columns">';
        for (const option of visibleOptions) {
            const color = statusColor(statusField.options, option.name);
            const columnItems = filteredEntries.filter(entry => entry.item.status === option.name);

            html += `
            <div class="kanban-column">
                <div class="kanban-column-header" style="border-bottom-color:${escapeHtml(color)};">
                    <span>${escapeHtml(option.name)}</span>
                    <span class="kanban-column-count">${columnItems.length}</span>
                </div>
                <div class="kanban-column-body" data-drop-status="${escapeHtml(option.name)}">`;

            if (columnItems.length === 0) {
                html += '<div class="kanban-empty-column">No items</div>';
            } else {
                for (const entry of columnItems) {
                    html += renderCard(entry, otherFields);
                }
            }

            html += '</div></div>';
        }
        html += '</div>';
    }

    if (selectedEntry) {
        html += renderDetailPane(selectedEntry, statusField.options, otherFields);
    }
    html += '</div>';

    root.innerHTML = html;

    const statusBtn = document.getElementById('kanban-status-filter') as HTMLButtonElement | null;
    if (statusBtn) {
        statusBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            statusPopoverOpen = !statusPopoverOpen;
            if (currentBoard) { renderBoard(currentBoard, { focusId: 'kanban-status-filter' }); }
        });
    }

    const popover = document.getElementById('kanban-status-popover');
    if (popover) {
        popover.addEventListener('click', (e) => {
            e.stopPropagation();
        });
        root.querySelectorAll<HTMLInputElement>('[data-status-toggle]').forEach(cb => {
            cb.addEventListener('change', () => {
                const name = cb.dataset.statusToggle!;
                if (cb.checked) {
                    hiddenStatuses.delete(name);
                } else {
                    hiddenStatuses.add(name);
                }
                if (currentBoard) { renderBoard(currentBoard); }
            });
        });
        const allBtn = document.getElementById('kanban-status-all');
        if (allBtn) {
            allBtn.addEventListener('click', () => {
                hiddenStatuses = new Set();
                if (currentBoard) { renderBoard(currentBoard); }
            });
        }
        const noneBtn = document.getElementById('kanban-status-none');
        if (noneBtn) {
            noneBtn.addEventListener('click', () => {
                hiddenStatuses = new Set(statusField.options!.map(o => o.name));
                if (currentBoard) { renderBoard(currentBoard); }
            });
        }
    }

    const sortSelect = document.getElementById('kanban-sort') as HTMLSelectElement | null;
    if (sortSelect) {
        sortSelect.addEventListener('change', () => {
            sortOrder = sortSelect.value === 'asc' ? 'asc' : 'desc';
            if (currentBoard) { renderBoard(currentBoard, { focusId: 'kanban-sort' }); }
        });
    }

    const laneSelect = document.getElementById('kanban-lanes') as HTMLSelectElement | null;
    if (laneSelect) {
        laneSelect.addEventListener('change', () => {
            const v = laneSelect.value;
            laneBy = v === 'none' ? { kind: 'none' } : v === 'labels' ? { kind: 'labels' } : { kind: 'field', field: v.slice('field:'.length) };
            collapsed = new Set();
            if (currentBoard) { renderBoard(currentBoard, { focusId: 'kanban-lanes' }); }
        });
    }

    root.querySelectorAll<HTMLElement>('[data-lane]').forEach(el => {
        el.addEventListener('click', () => {
            const id = el.dataset.lane!;
            if (collapsed.has(id)) { collapsed.delete(id); } else { collapsed.add(id); }
            if (currentBoard) { renderBoard(currentBoard); }
        });
    });

    const newCardBtn = document.getElementById('kanban-new-card');
    if (newCardBtn) {
        newCardBtn.addEventListener('click', () => {
            newCardOpen = !newCardOpen;
            newCardError = null;
            if (currentBoard) { renderBoard(currentBoard, { focusId: newCardOpen ? 'kanban-new-name' : 'kanban-new-card' }); }
        });
    }

    const dismissBannerBtn = document.getElementById('kanban-banner-dismiss');
    if (dismissBannerBtn) {
        dismissBannerBtn.addEventListener('click', () => {
            conflictBanner = null;
            if (currentBoard) { renderBoard(currentBoard); }
        });
    }

    if (newCardOpen) {
        wireNewCardDrawer(otherFields);
    }

    root.querySelectorAll<HTMLElement>('[data-item-key]').forEach(el => {
        const toggle = (): void => {
            const key = el.dataset.itemKey!;
            selectedItemKey = selectedItemKey === key ? null : key;
            deleteConfirmItemId = null;
            detailError = null;
            if (currentBoard) { renderBoard(currentBoard); }
        };
        el.addEventListener('click', toggle);
        el.addEventListener('keydown', (e: KeyboardEvent) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                toggle();
            }
        });
        if (el.dataset.itemId !== undefined) {
            el.addEventListener('dragstart', (e: DragEvent) => {
                const rawId = el.dataset.itemId;
                const itemId = rawId !== undefined ? Number(rawId) : NaN;
                if (!Number.isInteger(itemId)) { return; }
                activeDrag = {
                    itemId,
                    status: el.dataset.status ?? '',
                    laneId: el.dataset.laneId,
                };
                el.classList.add('dragging');
                if (e.dataTransfer) {
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', String(itemId));
                }
            });
            el.addEventListener('dragend', () => {
                activeDrag = null;
                el.classList.remove('dragging');
                root.querySelectorAll('.drag-over').forEach(z => z.classList.remove('drag-over'));
            });
        }
    });

    root.querySelectorAll<HTMLElement>('[data-drop-status]').forEach(zone => {
        zone.addEventListener('dragover', (e: DragEvent) => {
            if (!activeDrag) { return; }
            e.preventDefault();
            if (e.dataTransfer) { e.dataTransfer.dropEffect = 'move'; }
            zone.classList.add('drag-over');
        });
        zone.addEventListener('dragleave', (e: DragEvent) => {
            if (!zone.contains(e.relatedTarget as Node | null)) {
                zone.classList.remove('drag-over');
            }
        });
        zone.addEventListener('drop', (e: DragEvent) => {
            e.preventDefault();
            zone.classList.remove('drag-over');
            const drag = activeDrag;
            activeDrag = null;
            if (!drag || !currentBoard) { return; }
            const item = currentBoard.items.find(i => numericId(i) === drag.itemId);
            if (!item) { return; }
            const delta = computeDropDelta({
                currentStatus: drag.status,
                targetStatus: zone.dataset.dropStatus ?? '',
                currentLabels: item.labels,
                laneBy,
                sourceLaneId: drag.laneId,
                targetLaneId: zone.dataset.dropLane,
            });
            if (!delta) { return; }
            postUpdateItem(drag.itemId, delta.changes, delta.unsetFields);
        });
    });

    const closeBtn = document.getElementById('kanban-detail-close');
    if (closeBtn) {
        closeBtn.addEventListener('click', () => {
            selectedItemKey = null;
            deleteConfirmItemId = null;
            detailError = null;
            if (currentBoard) { renderBoard(currentBoard); }
        });
    }

    if (selectedEntry) {
        wireDetailPane(selectedEntry, otherFields);
    }

    // Attach filter listener — only restore focus when typing in the filter input itself,
    // never stealing focus from popover, cards, or other toolbar controls.
    const filterInput = document.getElementById('kanban-filter') as HTMLInputElement | null;
    if (filterInput) {
        filterInput.addEventListener('input', () => {
            filterText = filterInput.value;
            if (currentBoard) { renderBoard(currentBoard, { restoreFilterFocus: true }); }
        });
        if (opts.restoreFilterFocus) {
            filterInput.focus();
            filterInput.setSelectionRange(filterInput.value.length, filterInput.value.length);
        }
    }

    if (opts.focusId) {
        document.getElementById(opts.focusId)?.focus();
    }
}

function renderStatusPopover(options: FieldOption[], allItems: KeyedItem[]): string {
    const rows = options.map((option, i) => {
        const color = option.color || defaultColors[i % defaultColors.length];
        const checked = !hiddenStatuses.has(option.name);
        const count = allItems.filter(entry => entry.item.status === option.name).length;
        return `
        <label class="kanban-pop-row">
            <input type="checkbox" data-status-toggle="${escapeHtml(option.name)}"${checked ? ' checked' : ''}>
            <span class="kanban-pop-swatch" style="background:${escapeHtml(color)};"></span>
            <span class="kanban-pop-name">${escapeHtml(option.name)}</span>
            <span class="kanban-pop-count">${count}</span>
        </label>`;
    }).join('');

    return `
    <div id="kanban-status-popover" class="kanban-popover" role="dialog" aria-label="Status columns">
        <div class="kanban-pop-head">
            <span class="kanban-pop-title">Status columns</span>
            <div class="kanban-pop-actions">
                <button id="kanban-status-all" class="kanban-btn kanban-btn-sm" type="button">All</button>
                <button id="kanban-status-none" class="kanban-btn kanban-btn-sm" type="button">None</button>
            </div>
        </div>
        <div class="kanban-pop-list">${rows}</div>
    </div>`;
}

/** DES_KAN_LANES step 4: one header row of columns, then every lane with one cell per column. */
function renderLanes(
    board: BoardData,
    visibleOptions: FieldOption[],
    allOptions: FieldOption[],
    otherFields: FieldDef[],
    filteredEntries: KeyedItem[]
): string {
    const visibleNames = new Set(visibleOptions.map(o => o.name));
    const shown = filteredEntries.filter(entry => visibleNames.has(entry.item.status));
    const lanes = buildLanes(board, shown);
    const gridStyle = `grid-template-columns:repeat(${visibleOptions.length},minmax(250px,1fr));`;

    let html = '<div class="kanban-lanes">';
    html += `<div class="kanban-lane-grid kanban-lane-header-row" style="${gridStyle}">`;
    for (const option of visibleOptions) {
        const color = statusColor(allOptions, option.name);
        const total = shown.filter(entry => entry.item.status === option.name).length;
        html += `
        <div class="kanban-lane-header-cell" style="border-bottom-color:${escapeHtml(color)};">
            <span>${escapeHtml(option.name)}</span>
            <span class="kanban-column-count">${total}</span>
        </div>`;
    }
    html += '</div>';

    for (const lane of lanes) {
        const isCollapsed = collapsed.has(lane.id);
        html += `
        <div class="kanban-lane">
            <div class="kanban-lane-header" data-lane="${escapeHtml(lane.id)}">
                ${isCollapsed ? '▸' : '▾'} ${escapeHtml(lane.name)} <span class="kanban-lane-count">(${lane.cards.length})</span>
            </div>`;
        if (!isCollapsed) {
            html += `<div class="kanban-lane-grid kanban-lane-cells" style="${gridStyle}">`;
            for (const option of visibleOptions) {
                const cell = lane.cards.filter(entry => entry.item.status === option.name);
                html += `<div class="kanban-lane-cell" data-drop-status="${escapeHtml(option.name)}" data-drop-lane="${escapeHtml(lane.id)}">`;
                if (cell.length === 0) {
                    html += '<div class="kanban-empty-column">No items</div>';
                } else {
                    for (const entry of cell) { html += renderCard(entry, otherFields, lane.id); }
                }
                html += '</div>';
            }
            html += '</div>';
        }
        html += '</div>';
    }
    return html + '</div>';
}

function renderCard(entry: KeyedItem, otherFields: FieldDef[], laneId?: string): string {
    const item = entry.item;
    const isSelected = selectedItemKey === entry.key;
    const id = numericId(item);
    const dragAttrs = id !== undefined
        ? ` draggable="true" data-item-id="${id}" data-status="${escapeHtml(item.status)}"${laneId !== undefined ? ` data-lane-id="${escapeHtml(laneId)}"` : ''}`
        : '';
    let html = `
    <div class="kanban-card${isSelected ? ' selected' : ''}" data-item-key="${escapeHtml(entry.key)}"${dragAttrs}
        tabindex="0" role="button" aria-pressed="${isSelected ? 'true' : 'false'}">
        <div class="kanban-card-title">${item.id != null ? `<span class="kanban-card-id">#${item.id}</span> · ` : ''}${escapeHtml(item.name)}</div>`;

    // Labels
    if (item.labels && item.labels.length > 0) {
        html += '<div class="kanban-labels">';
        for (const label of item.labels) {
            html += `<span class="kanban-label">${escapeHtml(label)}</span>`;
        }
        html += '</div>';
    }

    // Other field values
    for (const field of otherFields) {
        const val = item[field.name];
        if (typeof val === 'string' && val) {
            html += `<div class="kanban-card-field">${escapeHtml(field.name)}: ${escapeHtml(val)}</div>`;
        }
    }

    // Notes — truncated to 30 chars with full text as hover tooltip
    if (item.notes) {
        const truncated = item.notes.length > 30 ? item.notes.slice(0, 30) + '…' : item.notes;
        html += `<div class="kanban-card-notes" title="${escapeHtml(item.notes)}">${escapeHtml(truncated)}</div>`;
    }

    html += '</div>';
    return html;
}

function renderNewCardDrawer(statusOptions: FieldOption[], otherFields: FieldDef[]): string {
    const fieldInputs = otherFields.map(field => {
        if (field.type === 'single_select') {
            const opts = (field.options ?? []).map(o => `<option value="${escapeHtml(o.name)}">${escapeHtml(o.name)}</option>`).join('');
            return `
            <label class="kanban-form-field">
                <span>${escapeHtml(field.name)}</span>
                <select class="kanban-select" data-new-field="${escapeHtml(field.name)}">
                    <option value="">(none)</option>
                    ${opts}
                </select>
            </label>`;
        }
        return `
        <label class="kanban-form-field">
            <span>${escapeHtml(field.name)}</span>
            <input class="kanban-input" type="text" data-new-field="${escapeHtml(field.name)}" value="">
        </label>`;
    }).join('');

    return `
    <section id="kanban-new-drawer" class="kanban-new-drawer" aria-label="New card">
        <div class="kanban-new-grid">
            <label class="kanban-form-field kanban-form-field-wide">
                <span>Name *</span>
                <input id="kanban-new-name" class="kanban-input" type="text" placeholder="Card title" value="">
            </label>
            <label class="kanban-form-field">
                <span>Status</span>
                <select id="kanban-new-status" class="kanban-select">
                    ${statusOptions.map(o => `<option value="${escapeHtml(o.name)}">${escapeHtml(o.name)}</option>`).join('')}
                </select>
            </label>
            <label class="kanban-form-field">
                <span>Labels</span>
                <input id="kanban-new-labels" class="kanban-input" type="text" placeholder="label1, label2" value="">
            </label>
            ${fieldInputs}
            <label class="kanban-form-field kanban-form-field-wide">
                <span>Notes</span>
                <textarea id="kanban-new-notes" class="kanban-textarea" rows="2" placeholder="Optional notes..."></textarea>
            </label>
        </div>
        ${newCardError ? `<div class="kanban-inline-error" role="alert">${escapeHtml(newCardError)}</div>` : ''}
        <div class="kanban-new-actions">
            <button id="kanban-new-create" class="kanban-btn kanban-btn-primary" type="button">Create</button>
            <button id="kanban-new-cancel" class="kanban-btn" type="button">Cancel</button>
        </div>
    </section>`;
}

function wireNewCardDrawer(otherFields: FieldDef[]): void {
    const cancelBtn = document.getElementById('kanban-new-cancel');
    if (cancelBtn) {
        cancelBtn.addEventListener('click', () => {
            newCardOpen = false;
            newCardError = null;
            if (currentBoard) { renderBoard(currentBoard, { focusId: 'kanban-new-card' }); }
        });
    }
    const createBtn = document.getElementById('kanban-new-create');
    if (createBtn) {
        createBtn.addEventListener('click', () => {
            const nameInput = document.getElementById('kanban-new-name') as HTMLInputElement | null;
            const statusSelect = document.getElementById('kanban-new-status') as HTMLSelectElement | null;
            const labelsInput = document.getElementById('kanban-new-labels') as HTMLInputElement | null;
            const notesInput = document.getElementById('kanban-new-notes') as HTMLTextAreaElement | null;
            const name = (nameInput?.value ?? '').trim();
            if (!name) {
                newCardError = 'Name is required.';
                if (currentBoard) { renderBoard(currentBoard, { focusId: 'kanban-new-name' }); }
                return;
            }
            const labels = parseLabelsInput(labelsInput?.value ?? '');
            const notes = (notesInput?.value ?? '').trim();
            const fields: Record<string, string> = {};
            const newFieldInputs = new Map<string, HTMLInputElement | HTMLSelectElement>();
            root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-new-field]').forEach(el => {
                if (el.dataset.newField) { newFieldInputs.set(el.dataset.newField, el); }
            });
            for (const field of otherFields) {
                const el = newFieldInputs.get(field.name);
                const val = (el?.value ?? '').trim();
                if (val) {
                    fields[field.name] = val;
                }
            }
            newCardError = null;
            const item: {
                name: string;
                status?: string;
                labels?: string[];
                notes?: string;
                fields?: Record<string, string>;
            } = { name };
            if (statusSelect?.value) { item.status = statusSelect.value; }
            if (labels.length > 0) { item.labels = labels; }
            if (notes) { item.notes = notes; }
            if (Object.keys(fields).length > 0) { item.fields = fields; }
            postAddItem(item);
        });
    }
}

function renderDetailPane(entry: KeyedItem, statusOptions: FieldOption[], otherFields: FieldDef[]): string {
    const item = entry.item;
    const id = numericId(item);
    const color = statusColor(statusOptions, item.status);

    // Non-numeric IDs remain read-only (DES_KAN_EDIT).
    if (id === undefined) {
        let html = `
        <aside class="kanban-detail" aria-label="Card details">
            <div class="kanban-detail-head">
                <span class="kanban-detail-id">No ID</span>
                <button id="kanban-detail-close" class="kanban-detail-close" type="button" title="Close details" aria-label="Close details">×</button>
            </div>
            <h2 class="kanban-detail-title">${escapeHtml(item.name)}</h2>
            <span class="kanban-status-pill">
                <span class="kanban-status-pill-dot" style="background:${escapeHtml(color)};"></span>
                <span>${escapeHtml(item.status)}</span>
            </span>`;

        if (item.labels && item.labels.length > 0) {
            html += `
            <div class="kanban-detail-section">
                <span class="kanban-detail-section-label">Labels</span>
                <div class="kanban-labels">
                    ${item.labels.map(label => `<span class="kanban-label">${escapeHtml(label)}</span>`).join('')}
                </div>
            </div>`;
        }

        const declaredRows = otherFields
            .map(field => [field.name, item[field.name]] as const)
            .filter(([, val]) => typeof val === 'string' && val.length > 0);
        if (declaredRows.length > 0) {
            html += `
            <div class="kanban-detail-section">
                <span class="kanban-detail-section-label">Fields</span>
                <dl class="kanban-detail-fields">
                    ${declaredRows.map(([name, val]) => `<dt>${escapeHtml(name)}</dt><dd>${escapeHtml(val as string)}</dd>`).join('')}
                </dl>
            </div>`;
        }

        if (item.notes) {
            html += `
            <div class="kanban-detail-section">
                <span class="kanban-detail-section-label">Notes</span>
                <div class="kanban-detail-notes">${escapeHtml(item.notes)}</div>
            </div>`;
        }

        html += '</aside>';
        return html;
    }

    const labelsValue = stringLabels(item).join(', ');
    const notesValue = typeof item.notes === 'string' ? item.notes : '';

    let html = `
    <aside class="kanban-detail" aria-label="Card details">
        <div class="kanban-detail-head">
            <span class="kanban-detail-id">#${escapeHtml(String(id))}</span>
            <button id="kanban-detail-close" class="kanban-detail-close" type="button" title="Close details" aria-label="Close details">×</button>
        </div>
        ${detailError ? `<div class="kanban-inline-error" role="alert">${escapeHtml(detailError)}</div>` : ''}
        <label class="kanban-detail-section">
            <span class="kanban-detail-section-label">Name</span>
            <input id="kanban-detail-name" class="kanban-input" type="text" value="${escapeHtml(item.name)}">
        </label>
        <label class="kanban-detail-section">
            <span class="kanban-detail-section-label">Status</span>
            <select id="kanban-detail-status" class="kanban-select">
                ${statusOptions.map(o => `<option value="${escapeHtml(o.name)}"${o.name === item.status ? ' selected' : ''}>${escapeHtml(o.name)}</option>`).join('')}
            </select>
        </label>
        <label class="kanban-detail-section">
            <span class="kanban-detail-section-label">Labels</span>
            <input id="kanban-detail-labels" class="kanban-input" type="text" placeholder="label1, label2" value="${escapeHtml(labelsValue)}">
        </label>`;

    for (const field of otherFields) {
        const currentVal = typeof item[field.name] === 'string' ? item[field.name] as string : '';
        if (field.type === 'single_select') {
            html += `
            <label class="kanban-detail-section">
                <span class="kanban-detail-section-label">${escapeHtml(field.name)}</span>
                <select class="kanban-select" data-detail-field="${escapeHtml(field.name)}">
                    <option value=""${currentVal === '' ? ' selected' : ''}>(none)</option>
                    ${(field.options ?? []).map(o => `<option value="${escapeHtml(o.name)}"${o.name === currentVal ? ' selected' : ''}>${escapeHtml(o.name)}</option>`).join('')}
                </select>
            </label>`;
        } else {
            html += `
            <label class="kanban-detail-section">
                <span class="kanban-detail-section-label">${escapeHtml(field.name)}</span>
                <input class="kanban-input" type="text" data-detail-field="${escapeHtml(field.name)}" value="${escapeHtml(currentVal)}">
            </label>`;
        }
    }

    html += `
        <label class="kanban-detail-section">
            <span class="kanban-detail-section-label">Notes</span>
            <textarea id="kanban-detail-notes" class="kanban-textarea" rows="4" placeholder="Notes...">${escapeHtml(notesValue)}</textarea>
        </label>
        <div class="kanban-detail-footer">`;

    if (deleteConfirmItemId === id) {
        html += `
            <div id="kanban-delete-confirm" class="kanban-delete-confirm" role="alertdialog" aria-label="Confirm delete">
                <span>Delete card #${id}?</span>
                <div class="kanban-delete-actions">
                    <button id="kanban-delete-yes" class="kanban-btn kanban-btn-danger kanban-btn-sm" type="button">Confirm</button>
                    <button id="kanban-delete-no" class="kanban-btn kanban-btn-sm" type="button">Cancel</button>
                </div>
            </div>`;
    } else {
        html += `<button id="kanban-detail-delete" class="kanban-btn kanban-btn-danger" type="button">Delete</button>`;
    }

    html += '</div></aside>';
    return html;
}

function wireDetailPane(entry: KeyedItem, otherFields: FieldDef[]): void {
    const item = entry.item;
    const id = numericId(item);
    if (id === undefined) { return; }

    const nameInput = document.getElementById('kanban-detail-name') as HTMLInputElement | null;
    if (nameInput) {
        nameInput.addEventListener('blur', () => {
            const next = nameInput.value.trim();
            if (!next) {
                detailError = 'Card name cannot be empty.';
                nameInput.value = item.name;
                if (currentBoard) { renderBoard(currentBoard); }
                return;
            }
            if (next !== item.name) {
                detailError = null;
                postUpdateItem(id, { name: next });
            }
        });
    }

    const statusSelect = document.getElementById('kanban-detail-status') as HTMLSelectElement | null;
    if (statusSelect) {
        statusSelect.addEventListener('change', () => {
            if (statusSelect.value !== item.status) {
                detailError = null;
                postUpdateItem(id, { status: statusSelect.value });
            }
        });
    }

    const labelsInput = document.getElementById('kanban-detail-labels') as HTMLInputElement | null;
    if (labelsInput) {
        labelsInput.addEventListener('blur', () => {
            const current = stringLabels(item);
            const next = parseLabelsInput(labelsInput.value);
            if (!labelsEqual(current, next)) {
                detailError = null;
                if (next.length === 0) {
                    postUpdateItem(id, {}, ['labels']);
                } else {
                    postUpdateItem(id, { labels: next });
                }
            }
        });
    }

    const fieldInputs = new Map<string, HTMLInputElement | HTMLSelectElement>();
    root.querySelectorAll<HTMLInputElement | HTMLSelectElement>('[data-detail-field]').forEach(el => {
        if (el.dataset.detailField) { fieldInputs.set(el.dataset.detailField, el); }
    });
    for (const field of otherFields) {
        const el = fieldInputs.get(field.name);
        if (!el) { continue; }
        const currentVal = typeof item[field.name] === 'string' ? item[field.name] as string : '';
        if (field.type === 'single_select') {
            el.addEventListener('change', () => {
                const next = el.value;
                if (next === currentVal) { return; }
                detailError = null;
                if (!next) {
                    postUpdateItem(id, {}, [field.name]);
                } else {
                    postUpdateItem(id, { [field.name]: next });
                }
            });
        } else {
            el.addEventListener('blur', () => {
                const next = el.value.trim();
                if (next === currentVal) { return; }
                detailError = null;
                if (!next) {
                    postUpdateItem(id, {}, [field.name]);
                } else {
                    postUpdateItem(id, { [field.name]: next });
                }
            });
        }
    }

    const notesInput = document.getElementById('kanban-detail-notes') as HTMLTextAreaElement | null;
    if (notesInput) {
        notesInput.addEventListener('blur', () => {
            const currentVal = typeof item.notes === 'string' ? item.notes : '';
            const next = notesInput.value;
            if (next === currentVal) { return; }
            detailError = null;
            if (next.trim().length === 0) {
                postUpdateItem(id, {}, ['notes']);
            } else {
                postUpdateItem(id, { notes: next });
            }
        });
    }

    const deleteBtn = document.getElementById('kanban-detail-delete');
    if (deleteBtn) {
        deleteBtn.addEventListener('click', () => {
            deleteConfirmItemId = id;
            if (currentBoard) { renderBoard(currentBoard); }
        });
    }

    const deleteYes = document.getElementById('kanban-delete-yes');
    if (deleteYes) {
        deleteYes.addEventListener('click', () => {
            postDeleteItem(id);
        });
    }

    const deleteNo = document.getElementById('kanban-delete-no');
    if (deleteNo) {
        deleteNo.addEventListener('click', () => {
            deleteConfirmItemId = null;
            if (currentBoard) { renderBoard(currentBoard); }
        });
    }
}

function escapeHtml(s: string): string {
    return s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// Dismiss popover on outside click
document.addEventListener('click', () => {
    if (statusPopoverOpen) {
        statusPopoverOpen = false;
        if (currentBoard) { renderBoard(currentBoard); }
    }
});

// Escape closes status popover, new card drawer, delete confirm, then detail pane
document.addEventListener('keydown', (event: KeyboardEvent) => {
    if (event.key !== 'Escape') { return; }
    if (statusPopoverOpen) {
        statusPopoverOpen = false;
        if (currentBoard) { renderBoard(currentBoard, { focusId: 'kanban-status-filter' }); }
    } else if (newCardOpen) {
        newCardOpen = false;
        newCardError = null;
        if (currentBoard) { renderBoard(currentBoard, { focusId: 'kanban-new-card' }); }
    } else if (deleteConfirmItemId !== null) {
        deleteConfirmItemId = null;
        if (currentBoard) { renderBoard(currentBoard); }
    } else if (selectedItemKey !== null) {
        selectedItemKey = null;
        detailError = null;
        if (currentBoard) { renderBoard(currentBoard); }
    }
});

// Listen for messages from the extension host
window.addEventListener('message', event => {
    const msg = event.data;
    if (msg?.type === 'board') {
        if (typeof msg.version === 'string') {
            currentVersion = msg.version;
        }
        renderBoard(msg.payload as BoardData);
    } else if (msg?.type === 'mutationResult') {
        const meta = typeof msg.requestId === 'string' ? pendingMutations.get(msg.requestId) : undefined;
        if (typeof msg.requestId === 'string') {
            pendingMutations.delete(msg.requestId);
        }
        if (msg.ok) {
            if (typeof msg.version === 'string') {
                currentVersion = msg.version;
            }
            if (meta?.kind === 'add') {
                newCardOpen = false;
                newCardError = null;
                if (typeof msg.itemId === 'number') {
                    selectedItemKey = `id:${msg.itemId}`;
                }
            } else if (meta?.kind === 'delete') {
                deleteConfirmItemId = null;
                selectedItemKey = null;
                detailError = null;
            } else {
                detailError = null;
            }
            if (currentBoard) { renderBoard(currentBoard); }
        } else if (msg.code === 'staleRef') {
            if (typeof msg.currentVersion === 'string') {
                currentVersion = msg.currentVersion;
            }
            conflictBanner = 'Board was modified externally — reloaded latest state.';
            deleteConfirmItemId = null;
            if (currentBoard) { renderBoard(currentBoard); }
        } else {
            const errText = typeof msg.error === 'string' ? msg.error : 'Update failed.';
            if (meta?.kind === 'add') {
                newCardError = errText;
            } else {
                detailError = errText;
            }
            if (currentBoard) { renderBoard(currentBoard); }
        }
    } else if (msg?.type === 'error') {
        root.innerHTML = `<p class="kanban-error">${escapeHtml(msg.message)}</p>`;
    }
});
