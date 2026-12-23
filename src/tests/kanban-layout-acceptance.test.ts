// Acceptance tests for Kanban layout & renderer controls:
// REQ_KAN_RENDERER AC-8..AC-11 and SPEC_KAN_RENDERER (K156 pinned scrollbar + K176+K177+K179 filter/sort/detail).
import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as vm from 'vm';
import { buildSync } from 'esbuild';

const root = path.resolve(__dirname, '..', '..');
const read = (rel: string): string => fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n');

function parseDeclarations(style: string): Record<string, string> {
    const out: Record<string, string> = {};
    for (const part of style.split(';')) {
        const idx = part.indexOf(':');
        if (idx < 0) { continue; }
        const key = part.slice(0, idx).trim().toLowerCase();
        const val = part.slice(idx + 1).trim().toLowerCase();
        if (key) { out[key] = val; }
    }
    return out;
}

function cssRule(css: string, selector: string): Record<string, string> {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = css.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
    expect(m, `CSS rule ${selector}`).toBeTruthy();
    return parseDeclarations(m![1]);
}

function bundleWebview(): string {
    const res = buildSync({
        entryPoints: [path.join(root, 'packages/kanban/webview/kanban.ts')],
        bundle: true,
        format: 'iife',
        write: false,
        platform: 'browser',
    });
    return res.outputFiles[0].text;
}

interface FakeEl {
    value: string;
    checked: boolean;
    dataset: Record<string, string>;
    focusCount: number;
    addEventListener(type: string, cb: (event?: Record<string, unknown>) => void): void;
    focus(): void;
    setSelectionRange(): void;
    dispatch(type: string, event?: Record<string, unknown>): void;
}

interface FakeHost {
    rootEl: { innerHTML: string };
    postBoard(board: Record<string, unknown>): void;
    selectLane(value: string): void;
    selectSort(value: string): void;
    setFilter(value: string): void;
    clickId(id: string): void;
    toggleStatus(name: string, checked: boolean): void;
    clickCard(key: string): void;
    pressCardKey(key: string, keyName: string): void;
    pressEscape(): void;
    clickOutside(): void;
    filterFocusCalls(): number;
    resetFocusCalls(): void;
}

function mountWebview(): FakeHost {
    const code = bundleWebview();
    let messageHandler: ((event: { data: unknown }) => void) | undefined;
    const docListeners = new Map<string, Array<(event?: Record<string, unknown>) => void>>();
    const idListeners = new Map<string, Map<string, Array<(event?: Record<string, unknown>) => void>>>();
    const selectorListeners = new Map<string, Map<string, FakeEl[]>>();
    const values = new Map<string, string>();
    const focusCounts = new Map<string, number>();

    const makeFakeEvent = (extra: Record<string, unknown> = {}) => ({
        stopPropagation: () => { /* noop */ },
        preventDefault: () => { /* noop */ },
        ...extra,
    });

    const getIdEl = (id: string): FakeEl => ({
        get value() { return values.get(id) ?? ''; },
        set value(v: string) { values.set(id, v); },
        checked: true,
        dataset: {},
        get focusCount() { return focusCounts.get(id) ?? 0; },
        addEventListener(type, cb) {
            if (!idListeners.has(id)) { idListeners.set(id, new Map()); }
            const map = idListeners.get(id)!;
            if (!map.has(type)) { map.set(type, []); }
            map.get(type)!.push(cb);
        },
        focus() {
            focusCounts.set(id, (focusCounts.get(id) ?? 0) + 1);
        },
        setSelectionRange() { /* noop */ },
        dispatch(type, extra) {
            for (const cb of idListeners.get(id)?.get(type) ?? []) {
                cb(makeFakeEvent(extra));
            }
        },
    });

    const makeAttrEls = (html: string, selector: string): FakeEl[] => {
        const attrMatch = selector.match(/^\[data-([a-z-]+)\]$/);
        if (!attrMatch) { return []; }
        const attrName = `data-${attrMatch[1]}`;
        const dataKey = attrMatch[1].replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
        const els: FakeEl[] = [];
        const re = new RegExp(`${attrName}="([^"]*)"`, 'g');
        let m: RegExpExecArray | null;
        while ((m = re.exec(html)) !== null) {
            const val = m[1];
            const elListeners = new Map<string, Array<(event?: Record<string, unknown>) => void>>();
            els.push({
                value: '',
                checked: true,
                dataset: { [dataKey]: val },
                focusCount: 0,
                addEventListener(type, cb) {
                    if (!elListeners.has(type)) { elListeners.set(type, []); }
                    elListeners.get(type)!.push(cb);
                },
                focus() { /* noop */ },
                setSelectionRange() { /* noop */ },
                dispatch(type, extra) {
                    for (const cb of elListeners.get(type) ?? []) {
                        cb(makeFakeEvent(extra));
                    }
                },
            });
        }
        return els;
    };

    const rootEl = {
        _html: '',
        get innerHTML() { return this._html; },
        set innerHTML(html: string) {
            this._html = html;
            idListeners.clear();
            selectorListeners.clear();
        },
        querySelectorAll(selector: string) {
            const els = makeAttrEls(this._html, selector);
            selectorListeners.set(selector, new Map([['els', els]]));
            return els;
        },
    };

    const context = {
        acquireVsCodeApi: () => ({ postMessage: () => { /* noop */ } }),
        document: {
            getElementById: (id: string) => (id === 'kanban-root' ? rootEl : getIdEl(id)),
            addEventListener: (type: string, cb: (event?: Record<string, unknown>) => void) => {
                if (!docListeners.has(type)) { docListeners.set(type, []); }
                docListeners.get(type)!.push(cb);
            },
        },
        window: {
            addEventListener: (type: string, cb: (event: { data: unknown }) => void) => {
                if (type === 'message') { messageHandler = cb; }
            },
        },
        console,
        Set,
        Map,
        Array,
        Object,
        String,
        Number,
        RegExp,
        Error,
    };

    vm.runInNewContext(code, context, { filename: 'kanban.js' });
    expect(messageHandler, 'webview registered message listener').toBeTypeOf('function');

    const findByAttr = (selector: string, dataKey: string, val: string): FakeEl => {
        const els = selectorListeners.get(selector)?.get('els') ?? [];
        const match = els.find(e => e.dataset[dataKey] === val);
        expect(match, `element ${selector}=${val}`).toBeTruthy();
        return match!;
    };

    return {
        rootEl,
        postBoard(board) {
            messageHandler!({ data: { type: 'board', payload: board } });
        },
        selectLane(value) {
            values.set('kanban-lanes', value);
            getIdEl('kanban-lanes').dispatch('change');
        },
        selectSort(value) {
            values.set('kanban-sort', value);
            getIdEl('kanban-sort').dispatch('change');
        },
        setFilter(value) {
            values.set('kanban-filter', value);
            getIdEl('kanban-filter').dispatch('input');
        },
        clickId(id) {
            getIdEl(id).dispatch('click');
        },
        toggleStatus(name, checked) {
            const el = findByAttr('[data-status-toggle]', 'statusToggle', name);
            el.checked = checked;
            el.dispatch('change');
        },
        clickCard(key) {
            findByAttr('[data-item-key]', 'itemKey', key).dispatch('click');
        },
        pressCardKey(key, keyName) {
            findByAttr('[data-item-key]', 'itemKey', key).dispatch('keydown', { key: keyName });
        },
        pressEscape() {
            for (const cb of docListeners.get('keydown') ?? []) {
                cb(makeFakeEvent({ key: 'Escape' }));
            }
        },
        clickOutside() {
            for (const cb of docListeners.get('click') ?? []) {
                cb(makeFakeEvent());
            }
        },
        filterFocusCalls() {
            return focusCounts.get('kanban-filter') ?? 0;
        },
        resetFocusCalls() {
            focusCounts.clear();
        },
    };
}

function cardOrder(html: string): string[] {
    const out: string[] = [];
    const re = /data-item-key="([^"]+)"/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(html)) !== null) { out.push(m[1]); }
    return out;
}

const sampleBoard = {
    title: 'Wide & Tall Board',
    fields: [
        {
            name: 'status',
            type: 'single_select',
            options: [
                { name: 'Backlog' },
                { name: 'Ready' },
                { name: 'In Progress' },
                { name: 'Review' },
                { name: 'Done' },
                { name: 'Archived' },
            ],
        },
        {
            name: 'priority',
            type: 'single_select',
            options: [{ name: 'High' }, { name: 'Low' }],
        },
    ],
    items: Array.from({ length: 24 }, (_, i) => ({
        id: i + 1,
        name: `Item ${i + 1}`,
        status: ['Backlog', 'Ready', 'In Progress', 'Review', 'Done', 'Archived'][i % 6],
        priority: i % 2 === 0 ? 'High' : 'Low',
        labels: i % 3 === 0 ? ['alpha'] : ['beta'],
    })),
};

describe('REQ_KAN_RENDERER AC-8 / SPEC_KAN_RENDERER Layout: pinned horizontal scrollbar (K156)', () => {
    it('both kanbanPanel.ts and kanbanEditorProvider.ts load out/webview/kanban.css without inline layout divergence', () => {
        for (const hostFile of ['packages/kanban/src/kanbanPanel.ts', 'packages/kanban/src/kanbanEditorProvider.ts']) {
            const src = read(hostFile);
            expect(src, hostFile).toContain("'out', 'webview', 'kanban.css'");
            expect(src, hostFile).toContain('<link rel="stylesheet" href="${styleUri}">');
            expect(src, hostFile).not.toContain('<style>');
            expect(src, hostFile).not.toContain('calc(100% - 50px)');
        }
        expect(read('packages/kanban/webview/kanban.ts')).not.toContain('calc(100% - 50px)');
        expect(read('packages/kanban/webview-build.js')).toContain("'kanban.css'");
    });

    it('kanban.css defines fixed-height flex column root, horizontal body split, and independent scroll containers', () => {
        const css = read('packages/kanban/webview/kanban.css');

        const hbDecl = cssRule(css, 'html, body');
        expect(hbDecl['height']).toBe('100%');
        expect(hbDecl['margin']).toBe('0');
        expect(hbDecl['padding']).toBe('0');
        expect(hbDecl['overflow']).toBe('hidden');

        const rootDecl = cssRule(css, '#kanban-root');
        expect(rootDecl['width']).toBe('100%');
        expect(rootDecl['height']).toBe('100%');
        expect(rootDecl['display']).toBe('flex');
        expect(rootDecl['flex-direction']).toBe('column');
        expect(rootDecl['overflow']).toBe('hidden');

        const bodyDecl = cssRule(css, '.kanban-body');
        expect(bodyDecl['flex']).toBe('1');
        expect(bodyDecl['min-height']).toBe('0');
        expect(bodyDecl['display']).toBe('flex');
        expect(bodyDecl['overflow']).toBe('hidden');

        const colsDecl = cssRule(css, '.kanban-columns');
        expect(colsDecl['display']).toBe('flex');
        expect(colsDecl['flex']).toBe('1');
        expect(colsDecl['min-width']).toBe('0');
        expect(colsDecl['min-height']).toBe('0');
        expect(colsDecl['box-sizing']).toBe('border-box');
        expect(colsDecl['overflow-x']).toBe('auto');
        expect(colsDecl['overflow-y']).toBe('hidden');

        const colDecl = cssRule(css, '.kanban-column');
        expect(colDecl['display']).toBe('flex');
        expect(colDecl['flex-direction']).toBe('column');

        const colBodyDecl = cssRule(css, '.kanban-column-body');
        expect(colBodyDecl['flex']).toBe('1');
        expect(colBodyDecl['overflow-y']).toBe('auto');

        const lanesDecl = cssRule(css, '.kanban-lanes');
        expect(lanesDecl['flex']).toBe('1');
        expect(lanesDecl['min-width']).toBe('0');
        expect(lanesDecl['min-height']).toBe('0');
        expect(lanesDecl['box-sizing']).toBe('border-box');
        expect(lanesDecl['overflow']).toBe('auto');

        const detailDecl = cssRule(css, '.kanban-detail');
        expect(detailDecl['width']).toBe('320px');
        expect(detailDecl['max-width']).toBe('45%');
        expect(detailDecl['overflow-y']).toBe('auto');
    });

    it('standard columns and lanes render class-based layout containers without calc(100% - 50px)', () => {
        const host = mountWebview();
        host.postBoard(sampleBoard);

        const stdHtml = host.rootEl.innerHTML;
        expect(stdHtml).not.toContain('calc(100% - 50px)');
        expect(stdHtml).toContain('class="kanban-header"');
        expect(stdHtml).toContain('class="kanban-body"');
        expect(stdHtml).toContain('class="kanban-columns"');
        expect(stdHtml).toContain('class="kanban-column-body"');

        for (const mode of ['field:priority', 'labels']) {
            host.selectLane(mode);
            const laneHtml = host.rootEl.innerHTML;
            expect(laneHtml, mode).toContain('class="kanban-lanes"');
            expect(laneHtml, mode).not.toContain('calc(100% - 50px)');
        }
    });
});

describe('REQ_KAN_RENDERER AC-9..AC-11 / SPEC_KAN_RENDERER: status filter, sort order, detail pane & focus', () => {
    it('toggles status columns dynamically via popover, shows empty state when all hidden, and shows new statuses by default', () => {
        const host = mountWebview();
        host.postBoard(sampleBoard);

        expect(host.rootEl.innerHTML).toContain('Backlog');
        host.clickId('kanban-status-filter');
        expect(host.rootEl.innerHTML).toContain('id="kanban-status-popover"');

        host.toggleStatus('Backlog', false);
        expect(host.rootEl.innerHTML).toContain('5/6');
        expect(host.rootEl.innerHTML).not.toContain('<span>Backlog</span>');

        host.clickId('kanban-status-none');
        expect(host.rootEl.innerHTML).toContain('0/6');
        expect(host.rootEl.innerHTML).toContain('All status columns are hidden.');

        // A refreshed board with a brand-new status shows it visible by default
        host.postBoard({
            ...sampleBoard,
            fields: [
                {
                    name: 'status',
                    type: 'single_select',
                    options: [...sampleBoard.fields[0].options, { name: 'Triage' }],
                },
                sampleBoard.fields[1],
            ],
        });
        expect(host.rootEl.innerHTML).toContain('<span>Triage</span>');

        host.clickId('kanban-status-all');
        expect(host.rootEl.innerHTML).toContain('<span>Backlog</span>');
        expect(host.rootEl.innerHTML).not.toContain('kanban-filter-badge');
    });

    it('sorts descending by numeric id by default, supports ascending, keeps non-numeric ids last, and never mutates board.items', () => {
        const host = mountWebview();
        const board = {
            title: 'Sort Test',
            fields: [{ name: 'status', type: 'single_select', options: [{ name: 'Todo' }] }],
            items: [
                { id: 2, name: 'Two', status: 'Todo' },
                { name: 'NoId-A', status: 'Todo' },
                { id: 10, name: 'Ten', status: 'Todo' },
                { id: 1, name: 'One', status: 'Todo' },
                { name: 'NoId-B', status: 'Todo' },
            ],
        };
        const originalNames = board.items.map(i => i.name);

        host.postBoard(board);
        expect(cardOrder(host.rootEl.innerHTML)).toEqual(['id:10', 'id:2', 'id:1', 'idx:1', 'idx:4']);

        host.selectSort('asc');
        expect(cardOrder(host.rootEl.innerHTML)).toEqual(['id:1', 'id:2', 'id:10', 'idx:1', 'idx:4']);

        // Also applies in swimlanes mode
        host.postBoard({
            ...board,
            fields: [
                board.fields[0],
                { name: 'priority', type: 'single_select', options: [{ name: 'High' }] },
            ],
            items: board.items.map(item => ({ ...item, priority: 'High' })),
        });
        host.selectLane('field:priority');
        expect(cardOrder(host.rootEl.innerHTML)).toEqual(['id:1', 'id:2', 'id:10', 'idx:1', 'idx:4']);

        host.selectSort('desc');
        expect(cardOrder(host.rootEl.innerHTML)).toEqual(['id:10', 'id:2', 'id:1', 'idx:1', 'idx:4']);
        expect(board.items.map(i => i.name)).toEqual(originalNames);
    });

    it('opens read-only detail pane with full untruncated notes, preserves card 30-char preview, and updates/closes on refresh', () => {
        const host = mountWebview();
        const longNotes = 'A very long note that exceeds thirty characters easily and must be fully visible in detail.';
        const board = {
            title: 'Detail Test',
            fields: [
                { name: 'status', type: 'single_select', options: [{ name: 'Open' }] },
                { name: 'rationale', type: 'text' },
            ],
            items: [
                { id: 7, name: 'Detailed Card', status: 'Open', labels: ['ux'], rationale: 'Because reasons', notes: longNotes },
            ],
        };

        host.postBoard(board);
        expect(host.rootEl.innerHTML).not.toContain('kanban-detail');
        expect(host.rootEl.innerHTML).toContain(longNotes.slice(0, 30) + '…');

        host.clickCard('id:7');
        expect(host.rootEl.innerHTML).toContain('<aside class="kanban-detail"');
        expect(host.rootEl.innerHTML).toContain(`<div class="kanban-detail-notes">${longNotes}</div>`);
        expect(host.rootEl.innerHTML).toContain('<dt>rationale</dt><dd>Because reasons</dd>');

        // Refresh with updated item keeps pane open with new data
        host.postBoard({
            ...board,
            items: [{ ...board.items[0], notes: 'Updated full note' }],
        });
        expect(host.rootEl.innerHTML).toContain('<aside class="kanban-detail"');
        expect(host.rootEl.innerHTML).toContain('Updated full note');

        // Refresh without selected item closes detail pane
        host.postBoard({ ...board, items: [] });
        expect(host.rootEl.innerHTML).not.toContain('<aside class="kanban-detail"');

        // Keyboard toggle via Enter
        host.postBoard(board);
        host.pressCardKey('id:7', 'Enter');
        expect(host.rootEl.innerHTML).toContain('<aside class="kanban-detail"');
        host.clickId('kanban-detail-close');
        expect(host.rootEl.innerHTML).not.toContain('<aside class="kanban-detail"');
    });

    it('closes status popover before detail pane on Escape', () => {
        const host = mountWebview();
        host.postBoard(sampleBoard);

        host.clickCard('id:1');
        host.clickId('kanban-status-filter');
        expect(host.rootEl.innerHTML).toContain('id="kanban-status-popover"');
        expect(host.rootEl.innerHTML).toContain('<aside class="kanban-detail"');

        host.pressEscape();
        expect(host.rootEl.innerHTML).not.toContain('id="kanban-status-popover"');
        expect(host.rootEl.innerHTML).toContain('<aside class="kanban-detail"');

        host.pressEscape();
        expect(host.rootEl.innerHTML).not.toContain('<aside class="kanban-detail"');
    });

    it('does not steal focus to #kanban-filter on non-filter renders, only when typing in filter', () => {
        const host = mountWebview();
        host.postBoard(sampleBoard);
        expect(host.filterFocusCalls()).toBe(0);

        host.selectSort('asc');
        host.selectLane('field:priority');
        host.clickCard('id:1');
        host.clickId('kanban-status-filter');
        host.clickOutside();
        expect(host.filterFocusCalls()).toBe(0);

        host.setFilter('Item 1');
        expect(host.filterFocusCalls()).toBe(1);
    });
});
