// Executable headless Calendar webview interaction harness (Q3-4 / REQ_PIM_CALENDARVIEW / DES_PIM_CALENDARVIEW).
// Bundles packages/pim/webview/calendar.ts with esbuild and executes it in a stubbed DOM inside node:vm.
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import * as path from 'path';
import * as vm from 'vm';
import { buildSync } from 'esbuild';
import { createCalendarHostState, handleCalendarMessage } from '../../packages/pim/src/CalendarViewProvider';
import { CalendarWaitingStore } from '../../packages/pim/src/CalendarWaitingStore';
import type { CalendarSendBridge } from '../../packages/pim/src/CalendarBridge';
import { PimProviderRegistry } from '../../packages/pim/src/PimProviderRegistry';
import type { CalendarEvent, CalendarEventDetail, ItemRef } from '../../packages/pim/src/api';
import { PimError } from '../../packages/pim/src/api';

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
    prepend(...nodes: (FakeNode | string)[]): void;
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

function makeNode(tagName: string, onFocus: (n: FakeNode) => void, afterDispatch: () => void = () => {}): FakeNode {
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
        prepend(...items) {
            const rest = node.children;
            node.children = [];
            node.append(...items, ...rest);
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
            afterDispatch();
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

function mountCalendar(date?: string) {
    const posted: Array<Record<string, unknown>> = [];
    const focusLog: FakeNode[] = [];
    const timers: Array<() => void> = [];
    // The save debounce runs after the event handler returned, like a browser timer.
    const flushTimers = () => { while (timers.length > 0) { timers.shift()!(); } };
    const docListeners = new Map<string, Array<(ev: FakeEvent) => void>>();
    const winListeners = new Map<string, Array<(ev: { data?: unknown }) => void>>();
    const onFocus = (n: FakeNode) => { focusLog.push(n); };

    const app = makeNode('div', onFocus, flushTimers);
    app.setAttribute('id', 'app');

    const vscode = {
        getState: () => (date ? { date } : undefined),
        setState: () => { /* noop */ },
        postMessage(msg: Record<string, unknown>) { posted.push(msg); },
    };

    const context = {
        acquireVsCodeApi: () => vscode,
        document: {
            body: app,
            getElementById: (id: string) => (id === 'app' ? app : null),
            createElement: (tag: string) => makeNode(tag, onFocus, flushTimers),
            createElementNS: (_ns: string, tag: string) => makeNode(tag, onFocus, flushTimers),
            addEventListener: (type: string, cb: (ev: FakeEvent) => void) => {
                const list = docListeners.get(type) ?? [];
                list.push(cb);
                docListeners.set(type, list);
            },
        },
        window: {
            innerWidth: 1280,
            innerHeight: 800,
            setTimeout: (fn: () => void, ms?: number) => {
                // Queue the K184 save debounce; ignore long toast auto-hide timers.
                if (typeof fn === 'function' && (ms ?? 0) <= 500) { timers.push(fn); }
                return 1;
            },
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
        flushTimers();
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

beforeAll(() => {
    // Fixture events are dated 2026-12-23; pin Date so the rendered week stays stable.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-23T12:00:00'));
});

afterAll(() => {
    vi.useRealTimers();
});

describe('Every panel button end to end: webview and host together (REQ_PIM_CALENDARVIEW)', () => {
    // A Monday far enough ahead that nothing counts as past
    const DAY = '2030-01-07';

    function world(seed: Partial<CalendarEventDetail>[] = []) {
        const events = new Map<string, CalendarEventDetail>();
        const calls: string[] = [];
        const fail = { update: false };
        let version = 0;
        const make = (over: Partial<CalendarEventDetail>): CalendarEventDetail => ({
            ref: { provider: 'p1', account: 'a1', id: `c:${events.size + 1}` }, calendar: '@Default', subject: 'Focus',
            start: `${DAY}T10:00:00+01:00`, end: `${DAY}T11:00:00+01:00`, allDay: false, location: '',
            organizer: null, recurring: false, busyStatus: 'busy', responseStatus: 'none', sensitivity: 'normal',
            categories: [], body: '', bodyTruncated: false, attendees: [], attendeesTruncated: false,
            lastModified: `v${++version}`, hasParticipants: false, meetingStatus: 'nonMeeting',
            ...over,
        });
        const save = (detail: CalendarEventDetail) => { events.set(detail.ref.id, detail); return detail; };
        seed.forEach(over => save(make(over)));
        const change = (ref: ItemRef, over: Partial<CalendarEventDetail>) =>
            save({ ...events.get(ref.id)!, ...over, lastModified: `v${++version}` });
        const registry = new PimProviderRegistry();
        registry.add({
            id: 'p1', displayName: 'Test',
            capabilities: { calendar: ['calendars', 'list', 'get', 'reveal', 'timeZones', 'resolveParticipants', 'create', 'update', 'delete', 'setScope', 'setCategories'] },
            accounts: async () => [{ id: 'a1', displayName: 'Main' }],
            calendar: {
                listCalendars: async () => [{ account: 'a1', calendar: '@Default', isDefault: true }],
                listEvents: async () => ({ items: [...events.values()].map(d => ({ ...d, attendees: d.attendees.map(a => a.name) })), truncated: false }),
                getEvent: async ref => events.get(ref.id)!,
                revealEvent: async () => { calls.push('reveal'); },
                createEvent: async input => { calls.push('create'); return save(make(input as Partial<CalendarEventDetail>)); },
                updateEvent: async (ref, patch) => { if (fail.update) { throw new PimError('unavailable', 'calendar is busy'); } calls.push(`update ${Object.keys(patch).filter(k => k !== 'expectedModified').join(',')}`); return change(ref, patch as Partial<CalendarEventDetail>); },
                deleteEvent: async ref => { calls.push('delete'); events.delete(ref.id); },
                setEventScope: async (ref, scope) => change(ref, { scope: scope ?? undefined }),
                setEventCategories: async (ref, categories) => change(ref, { categories }),
                resolveParticipants: async queries => queries.map(q => ({ input: q, resolved: true, name: q, address: q })),
                listTimeZones: async () => [{ id: 'Tokyo Standard Time', name: 'Tokyo', biasMinutes: -540 }],
            },
        });
        const memory = new Map<string, unknown>();
        const store = new CalendarWaitingStore({
            get: <T>(key: string) => memory.get(key) as T | undefined,
            update: async (key: string, value: unknown) => { memory.set(key, value); },
        });
        const bridge: CalendarSendBridge = {
            sendMeeting: async item => { calls.push(`send ${item.kind} teams=${item.teamsMeeting}`); return { sent: true }; },
            cancelMeeting: async () => { calls.push('cancel'); return { canceled: true }; },
            respondToInvitation: async (_ref, response) => { calls.push(`respond ${response}`); return { responded: true }; },
            durableKey: () => undefined,
            refOf: key => ({ provider: key.provider, account: key.account, id: key.nativeId }),
            localTimeZoneId: async () => 'W. Europe Standard Time',
            toLocalIso: async wall => `${wall}:00+01:00`,
        };

        const h = mountCalendar(DAY);
        const delivered = new Map<string, CalendarEvent>();
        const state = createCalendarHostState();
        let cursor = 0;
        const settle = async () => {
            while (cursor < h.posted.length) {
                const message = JSON.parse(JSON.stringify(h.posted[cursor++]));
                await handleCalendarMessage(registry, delivered, message, out => h.send(JSON.parse(JSON.stringify(out))),
                    { waitingStore: store, getSendBridge: () => bridge }, state);
            }
        };
        const pane = () => textOf(h.findDetailPane()!);
        const click = async (label: string) => {
            const button = h.findBtn(label) ?? h.findIconBtn(label);
            expect(button, label).toBeTruthy();
            expect(button!.disabled, label).toBe(false);
            button!.dispatchEvent('click');
            await settle();
        };
        const type = async (field: string, value: string) => {
            const input = h.app.querySelector(n => n.getAttribute('data-k') === field)!;
            expect(input, field).toBeTruthy();
            expect(input.disabled, field).toBe(false);
            input.value = value;
            input.dispatchEvent('change');
            await settle();
        };
        const open = async (subject: string) => {
            const card = h.app.querySelectorAll(n => n.className.split(' ').includes('cal-event')).find(n => textOf(n).includes(subject));
            expect(card, subject).toBeTruthy();
            card!.dispatchEvent('click');
            await settle();
        };
        const box = (label: string) => h.app.querySelector(n => n.className === 'cal-allday-check-row' && textOf(n) === label)!.children[0];
        const toggle = async (label: string) => {
            const input = box(label);
            expect(input.disabled, label).toBe(false);
            input.checked = !input.checked;
            input.dispatchEvent('change');
            await settle();
        };
        const invite = async (address: string) => {
            const input = h.app.querySelector(n => n.getAttribute('data-k') === 'participant')!;
            input.value = address;
            // Leaving the field fires `change`, like Enter does
            input.dispatchEvent('change');
            expect(pane(), 'shown while it is looked up').toContain(address);
            await settle();
        };
        return { h, events, calls, fail, store, settle, pane, click, type, open, invite, box, toggle };
    }

    const meeting = { subject: 'Sync', hasParticipants: true, meetingStatus: 'meeting' as const,
        attendees: [{ name: 'Alex', address: 'alex@example.com', role: 'required' as const, response: 'none' as const }] };

    it('new appointment: saves on title, keeps saving edits, deletes', async () => {
        const w = world();
        await w.settle();
        w.h.app.querySelector(n => n.className.includes('cal-hour-cell'))!.dispatchEvent('click');
        await w.type('subject', 'Lunch');
        expect(w.calls).toEqual(['create']);
        expect(w.pane()).not.toMatch(/Saved|Saving|Not saved/);
        await w.type('location', 'Canteen');
        await w.type('body', 'Bring cash');
        expect(w.calls).toEqual(['create', 'update location', 'update body']);
        await w.click('Delete appointment');
        expect(w.events.size).toBe(0);
        expect(w.h.findDetailPane()!.className).toContain('cal-hidden');
    });

    it('Online meeting is only the User\'s choice: kept without participants, never set for him', async () => {
        const w = world();
        await w.settle();
        w.h.app.querySelector(n => n.className.includes('cal-hour-cell'))!.dispatchEvent('click');
        await w.type('subject', 'Kickoff');
        expect(w.box('Online meeting').checked).toBe(false);
        await w.invite('alex@example.com');
        expect(w.pane()).toContain('Participants are not invited yet.');
        expect(w.box('Online meeting').checked).toBe(false);
        w.h.app.querySelector(n => n.className.includes('cal-hour-cell'))!.dispatchEvent('click');
        await w.type('subject', 'Solo');
        await w.toggle('Online meeting');
        expect(w.box('Online meeting').checked).toBe(true);
        expect([...w.events.values()].at(-1)!.location).toBe('Online meeting');
        await w.invite('alex@example.com');
        expect(w.store.list().map(item => item.teamsMeeting)).toEqual([false, true]);
    });

    it('changing an existing online meeting asks for no new link', async () => {
        const w = world([{ ...meeting, onlineMeeting: true, location: 'https://zoom.example/1' }]);
        await w.settle();
        await w.open('Sync');
        expect([w.box('Online meeting').checked, w.box('Online meeting').disabled]).toEqual([true, true]);
        await w.type('subject', 'Sync moved');
        expect(w.store.list()[0]).toMatchObject({ kind: 'updateMeeting', teamsMeeting: false });
        expect(w.box('Online meeting').checked).toBe(true);
    });

    it('invite: placeholder is saved, invitation waits, Send sends once', async () => {
        const w = world([{ subject: 'Review' }]);
        await w.settle();
        await w.open('Review');
        await w.invite('alex@example.com');
        expect(w.pane()).toContain('Participants are not invited yet.');
        expect(w.calls).toEqual([]);
        await w.toggle('Online meeting');
        expect([...w.events.values()][0].location).toBe('Online meeting');
        await w.type('location', 'Room 1');
        expect(w.store.list()[0]).toMatchObject({ kind: 'newMeeting', teamsMeeting: true });
        await w.click('▷ Send to participants');
        expect(w.calls).toEqual(['update location', 'update location', 'send newMeeting teams=true']);
        expect(w.store.list()).toHaveLength(0);
    });

    it('sent meeting: a change waits and can be discarded; cancel waits and is sent', async () => {
        const w = world([meeting]);
        await w.settle();
        await w.open('Sync');
        await w.type('subject', 'Sync moved');
        expect(w.pane()).toContain('Change not sent.');
        expect(w.calls).toEqual([]);
        await w.type('location', 'Room 2');
        expect(w.store.list()).toHaveLength(1);
        await w.click('Discard');
        expect(w.store.list()).toHaveLength(0);
        await w.open('Sync');
        await w.click('Cancel meeting');
        expect(w.pane()).toContain('Cancellation not sent.');
        await w.click('▷ Send to participants');
        expect(w.calls).toEqual(['cancel']);
        expect(w.store.list()).toHaveLength(0);
    });

    it('received invitation: content is read-only and the answer goes out', async () => {
        const w = world([{ subject: 'Town hall', meetingStatus: 'received', organizer: { name: 'Boss', address: 'boss@example.com' } }]);
        await w.settle();
        await w.open('Town hall');
        expect(w.h.findTitleInput()!.disabled).toBe(true);
        await w.click('✓ Accept');
        expect(w.calls).toEqual(['respond accept']);
    });

    it('recurring item asks once; time zone and Open in Outlook work', async () => {
        const w = world([{ subject: 'Standup', recurring: true }]);
        await w.settle();
        await w.open('Standup');
        await w.type('location', 'Desk');
        await w.click('This occurrence');
        await w.click('Start time zone');
        await w.click('Tokyo');
        expect(w.h.posted.filter(m => m.type === 'updateEvent').at(-1)).toMatchObject({
            seriesScope: 'occurrence', patch: { startTimeZone: 'Tokyo Standard Time', endTimeZone: 'Tokyo Standard Time' },
        });
        await w.click('Open in Outlook');
        expect(w.calls.at(-1)).toBe('reveal');
        await w.click('Close');
        expect(w.h.findDetailPane()!.className).toContain('cal-hidden');
    });
    it('every remaining control of an appointment saves, also after it moved out of the shown week', async () => {
        const w = world([{ subject: 'Block', scope: undefined }]);
        await w.settle();
        await w.open('Block');
        const select = async (option: string, value: string) => {
            const control = w.h.findSelectWithOption(option)!;
            expect(control.disabled, option).toBe(false);
            control.value = value;
            control.dispatchEvent('change');
            await w.settle();
        };
        const check = async (label: string) => {
            const row = w.h.app.querySelector(n => n.className === 'cal-allday-check-row' && textOf(n) === label)!;
            row.children[0].checked = !row.children[0].checked;
            row.children[0].dispatchEvent('change');
            await w.settle();
        };
        await select('outOfOffice', 'free');
        await select('1440', '60');
        await check('Private');
        await check('All day');
        await check('All day');
        await w.type('day', '2030-02-04');
        await w.type('location', 'Later');
        await w.click('Dock panel beside calendar');
        expect(w.pane()).not.toContain('Not saved');
        expect([...w.events.values()][0]).toMatchObject({ busyStatus: 'free', reminderMinutes: 60, sensitivity: 'private', location: 'Later' });
    });

    it('a running send is visible, cannot be clicked twice and does not close another item', async () => {
        const w = world([{ subject: 'Review' }, { subject: 'Other', start: `${DAY}T14:00:00+01:00`, end: `${DAY}T15:00:00+01:00` }]);
        await w.settle();
        await w.open('Review');
        await w.invite('alex@example.com');
        // Click without letting the host answer yet
        w.h.findBtn('▷ Send to participants')!.dispatchEvent('click');
        const sending = w.h.findBtn('Sending…')!;
        expect(sending.disabled).toBe(true);
        expect(sending.querySelector('.jv-spinner')).toBeTruthy();
        expect(w.pane().match(/Sending…/g)).toHaveLength(1);
        w.h.app.querySelectorAll(n => n.className.split(' ').includes('cal-event')).find(n => textOf(n).includes('Other'))!.dispatchEvent('click');
        await w.settle();
        expect(w.calls).toEqual(['send newMeeting teams=false']);
        expect(w.h.findTitleInput()?.value).toBe('Other');
    });

    it('a failed save blocks sending until it is retried or undone', async () => {
        const w = world([{ subject: 'Review' }]);
        await w.settle();
        await w.open('Review');
        await w.invite('alex@example.com');
        w.fail.update = true;
        await w.type('subject', 'Renamed');
        expect(w.pane()).toContain('Not saved: calendar is busy');
        expect(w.h.findBtn('▷ Send to participants')!.disabled).toBe(true);
        await w.click('Undo my change');
        expect(w.h.findTitleInput()?.value).toBe('Review');
        await w.type('subject', 'Renamed');
        w.fail.update = false;
        await w.click('Try again');
        expect(w.pane()).not.toContain('Not saved');
        expect(w.h.findBtn('▷ Send to participants')!.disabled).toBe(false);
    });

    it('a past time offers no invitation and no online meeting until it is moved', async () => {
        const w = world([{ subject: 'Review' }]);
        await w.settle();
        await w.open('Review');
        await w.invite('alex@example.com');
        await w.type('day', '2020-01-06');
        expect(w.box('Online meeting').disabled).toBe(true);
        expect(w.h.findBtn('▷ Send to participants')!.disabled).toBe(true);
        expect(w.pane()).toContain('This time is in the past.');
    });

    it('Cancel meeting on a waiting change replaces the change by a waiting cancellation', async () => {
        const w = world([meeting]);
        await w.settle();
        await w.open('Sync');
        await w.type('subject', 'Sync moved');
        await w.click('Cancel meeting');
        expect(w.store.list().map(item => item.kind)).toEqual(['cancelMeeting']);
        expect(w.pane()).toContain('Cancellation not sent.');
        expect(w.calls).toEqual([]);
    });

    it('context menu offers what the panel offers', async () => {
        const w = world([meeting, { subject: 'Invite', meetingStatus: 'received' }]);
        await w.settle();
        const menu = async (subject: string, item: string) => {
            const card = w.h.app.querySelectorAll(n => n.className.split(' ').includes('cal-event')).find(n => textOf(n).includes(subject))!;
            card.dispatchEvent('contextmenu');
            await w.click(item);
        };
        await menu('Invite', 'Decline');
        await menu('Sync', 'Cancel meeting');
        expect(w.pane()).toContain('Cancellation not sent.');
        await menu('Sync', 'Discard unsent change');
        expect(w.store.list()).toHaveLength(0);
        expect(w.calls).toEqual(['respond decline']);
    });
});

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

        // Rejected write: the User's input stays and the current item is read for the choice
        h.posted.length = 0;
        h.send({
            type: 'writeResult',
            requestId: firstUpdate.requestId,
            action: 'update',
            ok: false,
            error: { code: 'staleRef', message: 'Modified in Outlook' },
        });
        expect(textOf(h.findDetailPane()!)).toContain('Not saved');
        expect(h.findTitleInput()?.value).toBe('Edited Title');
        const conflictReq = h.posted.find(m => m.type === 'detail')!;
        h.send({
            type: 'detail',
            requestId: conflictReq.requestId,
            event: {
                ...sampleEvent, subject: 'Renamed in Outlook', lastModified: '2026-12-23T09:30:00Z',
                body: 'Original body', bodyTruncated: false, attendees: [], attendeesTruncated: false,
            },
        });
        expect(h.findTitleInput()?.value).toBe('Edited Title');
        h.findBtn('Save mine')!.dispatchEvent('click');
        const retry = h.posted.find(m => m.type === 'updateEvent')!;
        expect(retry.expectedModified).toBe('2026-12-23T09:30:00Z');
        expect((retry.patch as Record<string, unknown>).subject).toBe('Edited Title');
        h.send({
            type: 'writeResult', requestId: retry.requestId, action: 'update', ok: true,
            event: {
                ...sampleEvent, subject: 'Edited Title', lastModified: '2026-12-23T09:31:00Z',
                body: 'Original body', bodyTruncated: false, attendees: [], attendeesTruncated: false,
            },
        });

        // Editing notes now sends the changed body
        const notesAfter = h.findNotesArea()!;
        notesAfter.value = 'Updated body';
        notesAfter.dispatchEvent('change');
        const secondUpdate = h.posted.filter(m => m.type === 'updateEvent')[1];
        expect((secondUpdate.patch as Record<string, unknown>)).toEqual({ body: 'Updated body' });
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
