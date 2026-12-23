// Executable headless Calendar webview interaction harness (Q3-4 / REQ_PIM_CALENDARVIEW / SPEC_PIM_CALENDARVIEW).
// Bundles packages/pim/webview/calendar.ts with esbuild and executes it in a stubbed DOM inside node:vm.
import { describe, expect, it } from 'vitest';
import * as path from 'path';
import * as vm from 'vm';
import { buildSync } from 'esbuild';

const root = path.resolve(__dirname, '..', '..');

interface FakeNode {
    tagName: string;
    className: string;
    textContent: string;
    value: string;
    checked: boolean;
    disabled: boolean;
    readOnly: boolean;
    scrollTop: number;
    dataset: Record<string, string>;
    style: Record<string, string>;
    attributes: Map<string, string>;
    children: FakeNode[];
    parentNode: FakeNode | null;
    listeners: Map<string, Array<(ev: FakeEvent) => void>>;
    classList: {
        add(...names: string[]): void;
        remove(...names: string[]): void;
        toggle(name: string, force?: boolean): void;
        contains(name: string): boolean;
    };
    setAttribute(name: string, val: string): void;
    getAttribute(name: string): string | null;
    append(...nodes: (FakeNode | string)[]): void;
    appendChild(node: FakeNode): FakeNode;
    replaceChildren(...nodes: (FakeNode | string)[]): void;
    remove(): void;
    addEventListener(type: string, cb: (ev: FakeEvent) => void): void;
    dispatchEvent(type: string, extra?: Partial<FakeEvent>): void;
    focus(): void;
    select(): void;
    getBoundingClientRect(): { left: number; top: number; right: number; bottom: number; width: number; height: number };
    querySelectorAll(selector: string | ((n: FakeNode) => boolean)): FakeNode[];
    querySelector(selector: string | ((n: FakeNode) => boolean)): FakeNode | null;
}

interface FakeEvent {
    type: string;
    target: FakeNode | null;
    clientX: number;
    clientY: number;
    key: string;
    shiftKey: boolean;
    stopPropagation(): void;
    preventDefault(): void;
}

function makeClassList(node: FakeNode) {
    const tokens = () => new Set(node.className.split(/\s+/).filter(Boolean));
    const save = (set: Set<string>) => { node.className = [...set].join(' '); };
    return {
        add(...names: string[]) { const s = tokens(); names.forEach(n => s.add(n)); save(s); },
        remove(...names: string[]) { const s = tokens(); names.forEach(n => s.delete(n)); save(s); },
        toggle(name: string, force?: boolean) {
            const s = tokens();
            const want = force === undefined ? !s.has(name) : force;
            if (want) { s.add(name); } else { s.delete(name); }
            save(s);
        },
        contains(name: string) { return tokens().has(name); },
    };
}

function makeNode(tagName: string, onFocus: (n: FakeNode) => void): FakeNode {
    const node: FakeNode = {
        tagName: tagName.toUpperCase(),
        className: '',
        textContent: '',
        value: '',
        checked: false,
        disabled: false,
        readOnly: false,
        scrollTop: 0,
        dataset: {},
        style: {
            setProperty(name: string, value: string) {
                (this as Record<string, unknown>)[name] = value;
            },
        } as unknown as Record<string, string>,
        attributes: new Map(),
        children: [],
        parentNode: null,
        listeners: new Map(),
        classList: null as unknown as FakeNode['classList'],
        setAttribute(name, val) {
            node.attributes.set(name, val);
            if (name === 'class') { node.className = val; }
            if (name === 'value') { node.value = val; }
            if (name.startsWith('data-')) {
                const key = name.slice(5).replace(/-([a-z])/g, (_, c: string) => c.toUpperCase());
                node.dataset[key] = val;
            }
        },
        getAttribute(name) { return node.attributes.get(name) ?? null; },
        append(...items) {
            for (const item of items) {
                if (typeof item === 'string') {
                    const txt = makeNode('#text', onFocus);
                    txt.textContent = item;
                    txt.parentNode = node;
                    node.children.push(txt);
                } else {
                    item.parentNode = node;
                    node.children.push(item);
                }
            }
        },
        appendChild(child) {
            node.append(child);
            return child;
        },
        replaceChildren(...items) {
            node.children = [];
            node.append(...items);
        },
        remove() {
            if (!node.parentNode) { return; }
            const idx = node.parentNode.children.indexOf(node);
            if (idx >= 0) { node.parentNode.children.splice(idx, 1); }
            node.parentNode = null;
        },
        addEventListener(type, cb) {
            const list = node.listeners.get(type) ?? [];
            list.push(cb);
            node.listeners.set(type, list);
        },
        dispatchEvent(type, extra = {}) {
            const ev: FakeEvent = {
                type,
                target: node,
                clientX: 120,
                clientY: 160,
                key: '',
                shiftKey: false,
                stopPropagation() { /* noop */ },
                preventDefault() { /* noop */ },
                ...extra,
            };
            for (const cb of node.listeners.get(type) ?? []) { cb(ev); }
        },
        focus() { onFocus(node); },
        select() { /* noop */ },
        getBoundingClientRect() { return { left: 0, top: 0, right: 200, bottom: 100, width: 200, height: 100 }; },
        querySelectorAll(selector) {
            const pred = typeof selector === 'function'
                ? selector
                : (n: FakeNode) => selector.startsWith('.')
                    ? n.classList.contains(selector.slice(1))
                    : n.tagName === selector.toUpperCase();
            const out: FakeNode[] = [];
            const walk = (n: FakeNode) => {
                if (pred(n)) { out.push(n); }
                for (const c of n.children) { walk(c); }
            };
            walk(node);
            return out;
        },
        querySelector(pred) { return node.querySelectorAll(pred)[0] ?? null; },
    };
    node.classList = makeClassList(node);
    return node;
}

function bundleCalendar(): string {
    const res = buildSync({
        entryPoints: [path.join(root, 'packages/pim/webview/calendar.ts')],
        bundle: true,
        format: 'iife',
        write: false,
        platform: 'browser',
    });
    return res.outputFiles[0].text;
}

function textOf(node: FakeNode): string {
    if (node.tagName === '#TEXT') { return node.textContent; }
    return node.textContent + node.children.map(textOf).join('');
}

const sampleCalendars = [
    { key: 'p1:acct-1:@Default', provider: 'p1', account: 'acct-1', calendar: '@Default', name: 'Primary', isDefault: true, color: '#4a90e2', visible: true },
    { key: 'p2:acct-2:Work', provider: 'p2', account: 'acct-2', calendar: 'Work', name: 'Work Cal', isDefault: false, color: '#7ed321', visible: true },
];

const sampleEvent = {
    ref: { provider: 'p1', account: 'acct-1', id: 'e:1' },
    calendar: '@Default',
    subject: 'Solo Focus Block',
    location: 'Desk',
    start: '2026-12-23T10:00:00',
    end: '2026-12-23T11:00:00',
    allDay: false,
    busyStatus: 'busy' as const,
    sensitivity: 'normal' as const,
    responseStatus: 'none' as const,
    recurring: false,
    onlineMeeting: false,
    hasAttachments: false,
    organizer: '',
    attendees: [],
    categories: ['Deep'],
    scope: 'Jarvis',
    hasParticipants: false,
    meetingStatus: 'nonMeeting' as const,
    lastModified: '2026-12-23T09:00:00Z',
};

function mountCalendar() {
    const posted: Array<Record<string, unknown>> = [];
    const focusLog: FakeNode[] = [];
    const docListeners = new Map<string, Array<(ev: FakeEvent) => void>>();
    const winListeners = new Map<string, Array<(ev: { data?: unknown }) => void>>();
    const onFocus = (n: FakeNode) => { focusLog.push(n); };

    const app = makeNode('div', onFocus);
    app.setAttribute('id', 'app');

    const vscode = {
        getState: () => undefined,
        setState: () => { /* noop */ },
        postMessage(msg: Record<string, unknown>) { posted.push(msg); },
    };

    const context = {
        acquireVsCodeApi: () => vscode,
        document: {
            getElementById: (id: string) => (id === 'app' ? app : null),
            createElement: (tag: string) => makeNode(tag, onFocus),
            createElementNS: (_ns: string, tag: string) => makeNode(tag, onFocus),
            addEventListener: (type: string, cb: (ev: FakeEvent) => void) => {
                const list = docListeners.get(type) ?? [];
                list.push(cb);
                docListeners.set(type, list);
            },
        },
        window: {
            innerWidth: 1280,
            innerHeight: 800,
            setTimeout: () => 1,
            clearTimeout: () => { /* noop */ },
            addEventListener: (type: string, cb: (ev: { data?: unknown }) => void) => {
                const list = winListeners.get(type) ?? [];
                list.push(cb);
                winListeners.set(type, list);
            },
        },
        console,
        setInterval: () => 1,
        clearInterval: () => { /* noop */ },
        setTimeout: () => 1,
        clearTimeout: () => { /* noop */ },
        Set,
        Map,
        Array,
        Object,
        String,
        Number,
        Boolean,
        Date,
        Math,
        JSON,
        RegExp,
        Error,
        Intl,
        parseInt,
        parseFloat,
        isNaN,
        encodeURIComponent,
        decodeURIComponent,
    };

    vm.runInNewContext(bundleCalendar(), context, { filename: 'calendar.js' });

    const send = (data: Record<string, unknown>) => {
        for (const cb of winListeners.get('message') ?? []) { cb({ data }); }
    };

    const findBtn = (label: string) => app.querySelector(n => n.tagName === 'BUTTON' && textOf(n).trim() === label);
    const findIconBtn = (title: string) => app.querySelector(n => n.tagName === 'BUTTON' && (n.getAttribute('aria-label') === title || n.getAttribute('title') === title));
    const findTitleInput = () => app.querySelector(n => n.tagName === 'TEXTAREA' && n.getAttribute('data-k') === 'subject');
    const findNotesArea = () => app.querySelector(n => n.tagName === 'TEXTAREA' && n.className.includes('cal-field-textarea'));
    const findSelectWithOption = (optValue: string) => app.querySelector(n =>
        n.tagName === 'SELECT' && n.children.some(c => c.tagName === 'OPTION' && (c.value === optValue || c.getAttribute('value') === optValue)));
    const findDetailPane = () => app.querySelector(n => n.className.includes('cal-detail-pane'));

    const loadSample = (items = [sampleEvent]) => {
        const loadMsg = posted.find(m => m.type === 'load');
        const requestId = (loadMsg?.requestId as number) ?? 1;
        send({
            type: 'events',
            requestId,
            items,
            truncated: false,
            errors: [],
            providers: 2,
            categories: [],
            actors: ['Jarvis'],
            calendars: sampleCalendars,
        });
        return requestId;
    };

    return {
        app,
        posted,
        focusLog,
        send,
        loadSample,
        findBtn,
        findIconBtn,
        findTitleInput,
        findNotesArea,
        findSelectWithOption,
        findDetailPane,
    };
}

describe('Executable headless Calendar webview harness (Q3-4 / Q4-1)', () => {
    it('routes immediate final createEvent to the selected calendar from the unified panel Calendar selector', () => {
        const h = mountCalendar();
        h.loadSample();
        h.posted.length = 0;

        const newBtn = h.app.querySelector(n => n.tagName === 'BUTTON' && (n.getAttribute('title') ?? '').includes('New appointment'));
        expect(newBtn).toBeTruthy();
        newBtn!.dispatchEvent('click');

        const titleInput = h.findTitleInput();
        expect(titleInput).toBeTruthy();
        expect(textOf(h.findDetailPane()!)).toContain('Draft — saved as soon as it has a title');

        const calSelect = h.findSelectWithOption('p2:acct-2:Work');
        expect(calSelect).toBeTruthy();
        calSelect!.value = 'p2:acct-2:Work';
        calSelect!.dispatchEvent('change');
        // No createEvent yet while untitled
        expect(h.posted.filter(m => m.type === 'createEvent')).toHaveLength(0);

        const liveTitle = h.findTitleInput()!;
        liveTitle.value = 'Routed Event';
        liveTitle.dispatchEvent('change');

        const createMsg = h.posted.find(m => m.type === 'createEvent');
        expect(createMsg).toBeTruthy();
        expect((createMsg!.input as Record<string, unknown>)).toMatchObject({
            provider: 'p2',
            account: 'acct-2',
            calendar: 'Work',
            subject: 'Routed Event',
        });
    });

    it('opens create draft from empty hour cell click and day + button, and Close discards untitled draft without posting', () => {
        const h = mountCalendar();
        h.loadSample();
        h.posted.length = 0;

        const hourCell = h.app.querySelector(n => n.className.includes('cal-hour-cell'));
        expect(hourCell).toBeTruthy();
        hourCell!.dispatchEvent('click');
        expect(h.findTitleInput()).toBeTruthy();

        const closeBtn = h.findIconBtn('Close');
        expect(closeBtn).toBeTruthy();
        closeBtn!.dispatchEvent('click');
        expect(h.findTitleInput()).toBeNull();
        expect(h.posted.filter(m => m.type === 'createEvent')).toHaveLength(0);
        expect(textOf(h.app)).toContain('Appointment without title discarded.');

        const dayAddBtn = h.app.querySelector(n => n.className.includes('cal-day-add'));
        expect(dayAddBtn).toBeTruthy();
        dayAddBtn!.dispatchEvent('click');
        expect(h.findTitleInput()).toBeTruthy();
    });

    it('context-menu Edit waits for detail, omits unchanged body, includes changed body, and retains input on failed write', () => {
        const h = mountCalendar();
        h.loadSample();
        h.posted.length = 0;

        const card = h.app.querySelector(n => n.className.includes('cal-ev-card') || n.className.includes('cal-event'));
        expect(card).toBeTruthy();
        card!.dispatchEvent('contextmenu');

        const editItem = h.findBtn('Edit appointment');
        expect(editItem).toBeTruthy();
        editItem!.dispatchEvent('click');

        // Detail fetched first; no edit draft or updateEvent yet
        const detailReq = h.posted.find(m => m.type === 'detail');
        expect(detailReq).toBeTruthy();
        expect(h.posted.filter(m => m.type === 'updateEvent')).toHaveLength(0);

        h.send({
            type: 'detail',
            requestId: detailReq!.requestId,
            event: {
                ...sampleEvent,
                body: 'Original body',
                bodyTruncated: false,
                attendees: [],
                attendeesTruncated: false,
            },
        });

        // Unified panel shows loaded body and Actor selector; changing title without changing notes omits body
        const notes = h.findNotesArea();
        expect(notes?.value).toBe('Original body');
        expect(h.findSelectWithOption('Jarvis')).toBeTruthy();

        const titleInput = h.findTitleInput()!;
        titleInput.value = 'Edited Title';
        titleInput.dispatchEvent('change');
        const firstUpdate = h.posted.filter(m => m.type === 'updateEvent')[0];
        expect(firstUpdate).toBeTruthy();
        expect((firstUpdate.patch as Record<string, unknown>)).not.toHaveProperty('body');

        // Failed write shows Not saved and retains user's edited title & notes
        h.send({
            type: 'writeResult',
            requestId: firstUpdate.requestId,
            action: 'update',
            ok: false,
            error: { code: 'staleRef', message: 'Modified in Outlook' },
        });
        expect(textOf(h.findDetailPane()!)).toContain('Not saved');
        expect(h.findTitleInput()?.value).toBe('Edited Title');
        expect(h.findNotesArea()?.value).toBe('Original body');

        // Editing notes now sends the changed body
        const notesAfter = h.findNotesArea()!;
        notesAfter.value = 'Updated body';
        notesAfter.dispatchEvent('change');
        const secondUpdate = h.posted.filter(m => m.type === 'updateEvent')[1];
        expect((secondUpdate.patch as Record<string, unknown>).body).toBe('Updated body');
    });

    it('renders truncated notes read-only with Edit in Outlook button posting reveal and omitting body from update', () => {
        const h = mountCalendar();
        h.loadSample();
        h.posted.length = 0;

        const card = h.app.querySelector(n => n.className.includes('cal-ev-card') || n.className.includes('cal-event'));
        expect(card).toBeTruthy();
        card!.dispatchEvent('contextmenu');
        h.findBtn('Edit appointment')!.dispatchEvent('click');
        const detailReq = h.posted.find(m => m.type === 'detail')!;
        h.send({
            type: 'detail',
            requestId: detailReq.requestId,
            event: {
                ...sampleEvent,
                body: 'Truncated...',
                bodyTruncated: true,
                attendees: [],
                attendeesTruncated: false,
            },
        });

        const notes = h.findNotesArea();
        expect(notes?.disabled).toBe(true);
        expect(textOf(h.findDetailPane()!)).toContain('Notes are truncated (read-only here).');

        const editOutBtn = h.findBtn('Edit in Outlook');
        expect(editOutBtn).toBeTruthy();
        editOutBtn!.dispatchEvent('click');
        expect(h.posted.find(m => m.type === 'reveal')).toBeTruthy();

        const titleInput = h.findTitleInput()!;
        titleInput.value = 'Retitled Truncated';
        titleInput.dispatchEvent('change');
        const upd = h.posted.find(m => m.type === 'updateEvent')!;
        expect((upd.patch as Record<string, unknown>)).not.toHaveProperty('body');
    });

    it('preserves scroll position and does not steal focus on events reload', () => {
        const h = mountCalendar();
        const reqId = h.loadSample();
        const scroller = h.app.querySelector(n => n.className.includes('cal-scroll-body'));
        expect(scroller).toBeTruthy();
        scroller!.scrollTop = 420;
        h.focusLog.length = 0;

        h.send({
            type: 'events',
            requestId: reqId,
            items: [sampleEvent],
            truncated: false,
            errors: [],
            providers: 2,
            categories: [],
            actors: ['Jarvis'],
            calendars: sampleCalendars,
        });

        const afterScroller = h.app.querySelector(n => n.className.includes('cal-scroll-body'));
        expect(afterScroller?.scrollTop).toBe(420);
        expect(h.focusLog).toHaveLength(0);
        expect(h.findDetailPane()).toBeTruthy();
    });
});
