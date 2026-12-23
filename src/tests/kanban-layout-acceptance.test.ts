// Acceptance tests for kanban-pinned-horizontal-scrollbar (K156):
// REQ_KAN_RENDERER AC-8 and SPEC_KAN_RENDERER Layout / AC-8.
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

function topLevelDivStyles(html: string): string[] {
    const styles: string[] = [];
    let depth = 0;
    let i = 0;
    while (i < html.length) {
        if (html.startsWith('<div', i) && /[\s>]/.test(html[i + 4] ?? '')) {
            const end = html.indexOf('>', i);
            if (depth === 0 && end > i) {
                const openTag = html.slice(i, end + 1);
                const m = openTag.match(/style="([^"]*)"/i);
                styles.push(m ? m[1] : '');
            }
            depth++;
            i = end + 1;
        } else if (html.startsWith('</div>', i)) {
            depth = Math.max(0, depth - 1);
            i += 6;
        } else {
            i++;
        }
    }
    return styles;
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

interface FakeHost {
    rootEl: { innerHTML: string };
    postBoard(board: Record<string, unknown>): void;
    selectLane(value: string): void;
    setFilter(value: string): void;
}

function mountWebview(): FakeHost {
    const code = bundleWebview();
    let messageHandler: ((event: { data: unknown }) => void) | undefined;
    const listeners = new Map<string, Map<string, () => void>>();
    const values = new Map<string, string>();
    const rootEl = {
        innerHTML: '',
        querySelectorAll() { return []; },
    };

    const getEl = (id: string) => ({
        get value() { return values.get(id) ?? ''; },
        set value(v: string) { values.set(id, v); },
        addEventListener(type: string, cb: () => void) {
            if (!listeners.has(id)) { listeners.set(id, new Map()); }
            listeners.get(id)!.set(type, cb);
        },
        focus() { /* noop */ },
        setSelectionRange() { /* noop */ },
    });

    const context = {
        acquireVsCodeApi: () => ({ postMessage: () => { /* noop */ } }),
        document: {
            getElementById: (id: string) => (id === 'kanban-root' ? rootEl : getEl(id)),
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

    return {
        rootEl,
        postBoard(board) {
            messageHandler!({ data: { type: 'board', payload: board } });
        },
        selectLane(value) {
            values.set('kanban-lanes', value);
            const cb = listeners.get('kanban-lanes')?.get('change');
            expect(cb, 'lane select change handler').toBeTypeOf('function');
            cb!();
        },
        setFilter(value) {
            values.set('kanban-filter', value);
            const cb = listeners.get('kanban-filter')?.get('input');
            expect(cb, 'filter input handler').toBeTypeOf('function');
            cb!();
        },
    };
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
    it('kanbanPanel.ts makes #kanban-root a fixed-height flex column with overflow hidden', () => {
        const src = read('packages/kanban/src/kanbanPanel.ts');
        const styleBlock = src.match(/<style>([\s\S]*?)<\/style>/);
        expect(styleBlock, 'renderHtml <style> block').toBeTruthy();

        const css = styleBlock![1];
        const htmlBody = css.match(/html,\s*body\s*\{([^}]*)\}/);
        expect(htmlBody, 'html, body rule').toBeTruthy();
        const hbDecl = parseDeclarations(htmlBody![1]);
        expect(hbDecl['height']).toBe('100%');
        expect(hbDecl['margin']).toBe('0');
        expect(hbDecl['padding']).toBe('0');

        const rootRule = css.match(/#kanban-root\s*\{([^}]*)\}/);
        expect(rootRule, '#kanban-root rule').toBeTruthy();
        const rootDecl = parseDeclarations(rootRule![1]);
        expect(rootDecl['width']).toBe('100%');
        expect(rootDecl['height']).toBe('100%');
        expect(rootDecl['display']).toBe('flex');
        expect(rootDecl['flex-direction']).toBe('column');
        expect(rootDecl['overflow']).toBe('hidden');
        expect(rootDecl['overflow-y']).toBeUndefined();
        expect(rootDecl['overflow-x']).toBeUndefined();
    });

    it('drops fixed calc(100% - 50px) sizing from panel and webview sources', () => {
        expect(read('packages/kanban/src/kanbanPanel.ts')).not.toContain('calc(100% - 50px)');
        expect(read('packages/kanban/webview/kanban.ts')).not.toContain('calc(100% - 50px)');
    });

    it('standard columns layout keeps header natural and gives columns container flex:1 + min-height:0 + overflow-x:auto + overflow-y:hidden', () => {
        const host = mountWebview();
        host.postBoard(sampleBoard);

        const html = host.rootEl.innerHTML;
        expect(html).not.toContain('calc(100% - 50px)');

        const topStyles = topLevelDivStyles(html);
        expect(topStyles).toHaveLength(2);

        const headerDecl = parseDeclarations(topStyles[0]);
        expect(headerDecl['height']).toBeUndefined();
        expect(headerDecl['flex']).toBeUndefined();

        const colsDecl = parseDeclarations(topStyles[1]);
        expect(colsDecl['display']).toBe('flex');
        expect(colsDecl['flex']).toBe('1');
        expect(colsDecl['min-height']).toBe('0');
        expect(colsDecl['box-sizing']).toBe('border-box');
        expect(colsDecl['overflow-x']).toBe('auto');
        expect(colsDecl['overflow-y']).toBe('hidden');
        expect(colsDecl['height']).toBeUndefined();

        // Each column scrolls vertically inside itself
        expect(html).toContain('display:flex;flex-direction:column;');
        expect(html).toContain('flex:1;overflow-y:auto;padding:6px;');
    });

    it('lanes layout (field and labels) gives lanes container flex:1 + min-height:0 + box-sizing:border-box + overflow:auto', () => {
        const host = mountWebview();
        host.postBoard(sampleBoard);

        for (const mode of ['field:priority', 'labels']) {
            host.selectLane(mode);
            const html = host.rootEl.innerHTML;
            expect(html, mode).not.toContain('calc(100% - 50px)');

            const topStyles = topLevelDivStyles(html);
            expect(topStyles, mode).toHaveLength(2);

            const lanesDecl = parseDeclarations(topStyles[1]);
            expect(lanesDecl['flex'], mode).toBe('1');
            expect(lanesDecl['min-height'], mode).toBe('0');
            expect(lanesDecl['box-sizing'], mode).toBe('border-box');
            expect(lanesDecl['overflow'], mode).toBe('auto');
            expect(lanesDecl['height'], mode).toBeUndefined();
        }
    });

    it('filtering preserves layout rules in both standard and lanes modes', () => {
        const host = mountWebview();
        host.postBoard(sampleBoard);

        host.setFilter('Item 1');
        const stdDecl = parseDeclarations(topLevelDivStyles(host.rootEl.innerHTML)[1]);
        expect(stdDecl['flex']).toBe('1');
        expect(stdDecl['min-height']).toBe('0');
        expect(stdDecl['overflow-x']).toBe('auto');
        expect(stdDecl['overflow-y']).toBe('hidden');

        host.selectLane('field:priority');
        host.setFilter('High');
        const laneDecl = parseDeclarations(topLevelDivStyles(host.rootEl.innerHTML)[1]);
        expect(laneDecl['flex']).toBe('1');
        expect(laneDecl['min-height']).toBe('0');
        expect(laneDecl['overflow']).toBe('auto');
    });
});
