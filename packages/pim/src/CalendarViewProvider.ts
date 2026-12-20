// Implementation: SPEC_PIM_CALENDARVIEW
// Requirements: REQ_PIM_CALENDARVIEW

import * as vscode from 'vscode';
import { randomBytes } from 'crypto';
import { PimError, type ItemRef } from './api';
import type { CalendarEvent, CalendarEventDetail } from './CalendarFacet';
import { compareEvents, toLocalIso } from './CalendarTool';
import type { CategoryService } from './CategoryService';
import type { PimProviderRegistry } from './PimProviderRegistry';

export const CALENDAR_VIEW_TYPE = 'jarvis.pim.calendar';
export const OPEN_CALENDAR_COMMAND = 'jarvis.openCalendar';
const MAX_LOAD_DAYS = 42;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface CalendarHostError {
    provider?: string;
    account?: string;
    code: string;
    message: string;
}

export interface CalendarCategoryInfo {
    name: string;
    color: number;
}

export interface CalendarHostDeps {
    getCategories?: () => Promise<CalendarCategoryInfo[]>;
    listActors?: () => string[];
    openActorChat?: (destination: string) => Promise<void>;
    sendMessage?: (destination: string, sender: string, text: string) => void;
}

export type WebviewToHostMessage =
    | { type: 'ready' }
    | { type: 'load'; requestId: number; from: string; to: string; force?: boolean }
    | { type: 'detail'; requestId: number; ref: ItemRef }
    | { type: 'reveal'; ref: ItemRef }
    | { type: 'openActor'; ref: ItemRef }
    | { type: 'ask'; ref: ItemRef };

export type HostToWebviewMessage =
    | {
        type: 'events';
        requestId: number;
        items: CalendarEvent[];
        truncated: boolean;
        errors: CalendarHostError[];
        providers: number;
        categories: CalendarCategoryInfo[];
        actors: string[];
    }
    | { type: 'detail'; requestId: number; event: CalendarEventDetail }
    | { type: 'detail'; requestId: number; error: { code: string; message: string } }
    | { type: 'actionResult'; action: 'reveal' | 'openActor' | 'ask'; ok: boolean; message: string }
    | { type: 'visible' };

function isRealDate(value: unknown): value is string {
    if (typeof value !== 'string' || !DATE_RE.test(value)) { return false; }
    const [y, m, d] = value.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
}

function isItemRef(value: unknown): value is ItemRef {
    if (!value || typeof value !== 'object') { return false; }
    const r = value as Record<string, unknown>;
    return typeof r.provider === 'string' && r.provider !== ''
        && typeof r.account === 'string' && r.account !== ''
        && typeof r.id === 'string' && r.id !== '';
}

function refKey(ref: ItemRef): string {
    return JSON.stringify([ref.provider, ref.account, ref.id]);
}

function toError(err: unknown): { code: string; message: string } {
    if (err instanceof PimError) { return { code: err.code, message: err.message }; }
    return { code: 'unavailable', message: err instanceof Error ? err.message : 'request failed' };
}

function validateRange(from: unknown, to: unknown): { fromDate: Date; toDate: Date } | undefined {
    if (!isRealDate(from) || !isRealDate(to)) { return undefined; }
    const [fy, fm, fd] = from.split('-').map(Number);
    const [ty, tm, td] = to.split('-').map(Number);
    const fromDate = new Date(fy, fm - 1, fd, 0, 0, 0, 0);
    const toDate = new Date(ty, tm - 1, td, 0, 0, 0, 0);
    if (fromDate.getTime() >= toDate.getTime()) { return undefined; }
    const wallDays = (toDate.getTime() - fromDate.getTime() + (fromDate.getTimezoneOffset() - toDate.getTimezoneOffset()) * 60_000) / 86_400_000;
    if (wallDays > MAX_LOAD_DAYS) { return undefined; }
    return { fromDate, toDate };
}

export function formatAskMessage(event: CalendarEvent): string {
    let when: string;
    if (event.allDay) {
        when = `${event.start.slice(0, 10)}, All day`;
    } else {
        const s = new Date(event.start);
        const e = new Date(event.end);
        const day = Number.isNaN(s.getTime())
            ? event.start.slice(0, 10)
            : new Intl.DateTimeFormat('en-US', { weekday: 'short', year: 'numeric', month: '2-digit', day: '2-digit' }).format(s);
        const fmt = (d: Date): string => Number.isNaN(d.getTime())
            ? ''
            : new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(d);
        when = `${day}, ${fmt(s)} - ${fmt(e)}`;
    }
    const parts = [when];
    if (event.location) { parts.push(event.location); }
    const names = (event.attendees ?? []).filter(Boolean);
    if (names.length > 0) { parts.push(`with ${names.join(', ')}`); }
    return `Prepare meeting: ${event.subject || '(No subject)'} (${parts.join(', ')})`;
}

async function readCategoriesSafe(deps: CalendarHostDeps): Promise<CalendarCategoryInfo[]> {
    if (!deps.getCategories) { return []; }
    try {
        const list = await deps.getCategories();
        return Array.isArray(list) ? list : [];
    } catch {
        return [];
    }
}

function readActorsSafe(deps: CalendarHostDeps): string[] {
    if (!deps.listActors) { return []; }
    try {
        const list = deps.listActors();
        return Array.isArray(list) ? list : [];
    } catch {
        return [];
    }
}

/** Handles one webview message against `registry` and the trusted map/set of last-delivered events. */
export async function handleCalendarMessage(
    registry: PimProviderRegistry,
    deliveredKeys: Map<string, CalendarEvent> | Set<string>,
    rawMessage: unknown,
    post: (msg: HostToWebviewMessage) => void,
    deps: CalendarHostDeps = {},
): Promise<void> {
    if (!rawMessage || typeof rawMessage !== 'object') { return; }
    const msg = rawMessage as Record<string, unknown>;
    if (msg.type === 'ready') { return; }

    const lookupEvent = (ref: ItemRef): CalendarEvent | undefined => {
        const key = refKey(ref);
        if (deliveredKeys instanceof Map) { return deliveredKeys.get(key); }
        return deliveredKeys.has(key)
            ? { ref, calendar: '', subject: '', start: '', end: '', allDay: false, location: '', organizer: null, recurring: false, busyStatus: 'busy', responseStatus: 'none', sensitivity: 'normal' }
            : undefined;
    };

    if (msg.type === 'load') {
        const requestId = typeof msg.requestId === 'number' ? msg.requestId : 0;
        const range = validateRange(msg.from, msg.to);
        if (!range) {
            post({
                type: 'events', requestId, items: [], truncated: false, providers: registry.calendarProviders().length,
                categories: [], actors: [],
                errors: [{ code: 'invalidRequest', message: `from and to must be real YYYY-MM-DD dates with from < to and at most ${MAX_LOAD_DAYS} days apart` }],
            });
            return;
        }
        if (msg.force === true) { registry.calendar.invalidate(); }
        const providers = registry.calendarProviders();
        if (providers.length === 0) {
            deliveredKeys.clear();
            post({
                type: 'events', requestId, items: [], truncated: false, errors: [], providers: 0,
                categories: await readCategoriesSafe(deps),
                actors: readActorsSafe(deps),
            });
            return;
        }
        const query = { from: toLocalIso(range.fromDate), to: toLocalIso(range.toDate) };
        const items: CalendarEvent[] = [];
        const errors: CalendarHostError[] = [];
        let truncated = false;
        const [, categories] = await Promise.all([
            Promise.all(providers.map(async provider => {
                try {
                    const list = await registry.calendar.list(provider, query);
                    items.push(...list.items);
                    if (list.truncated) { truncated = true; }
                } catch (err) {
                    const e = toError(err);
                    errors.push({ provider: provider.id, code: e.code, message: e.message });
                }
            })),
            readCategoriesSafe(deps),
        ]);
        items.sort(compareEvents);
        deliveredKeys.clear();
        for (const item of items) {
            if (deliveredKeys instanceof Map) { deliveredKeys.set(refKey(item.ref), item); }
            else { deliveredKeys.add(refKey(item.ref)); }
        }
        post({
            type: 'events', requestId, items, truncated, errors, providers: providers.length,
            categories, actors: readActorsSafe(deps),
        });
        return;
    }

    if (msg.type === 'detail') {
        const requestId = typeof msg.requestId === 'number' ? msg.requestId : 0;
        if (!isItemRef(msg.ref) || !lookupEvent(msg.ref)) {
            post({ type: 'detail', requestId, error: { code: 'notFound', message: 'Event is not in the current calendar view' } });
            return;
        }
        const provider = registry.get(msg.ref.provider);
        if (!provider?.calendar) {
            post({ type: 'detail', requestId, error: { code: 'notFound', message: `Unknown calendar provider: ${msg.ref.provider}` } });
            return;
        }
        try {
            const event = await provider.calendar.getEvent(msg.ref);
            post({ type: 'detail', requestId, event });
        } catch (err) {
            post({ type: 'detail', requestId, error: toError(err) });
        }
        return;
    }

    if (msg.type === 'reveal') {
        if (!isItemRef(msg.ref)) { return; }
        if (!lookupEvent(msg.ref)) {
            post({ type: 'actionResult', action: 'reveal', ok: false, message: 'notFound: Event is not in the current calendar view' });
            return;
        }
        const provider = registry.get(msg.ref.provider);
        if (!provider?.calendar) {
            post({ type: 'actionResult', action: 'reveal', ok: false, message: `notFound: Unknown calendar provider: ${msg.ref.provider}` });
            return;
        }
        try {
            await provider.calendar.revealEvent(msg.ref);
            post({ type: 'actionResult', action: 'reveal', ok: true, message: 'Opened in calendar app.' });
        } catch (err) {
            const e = toError(err);
            post({ type: 'actionResult', action: 'reveal', ok: false, message: `${e.code}: ${e.message}` });
        }
        return;
    }

    if (msg.type === 'openActor' || msg.type === 'ask') {
        const action = msg.type;
        if (!isItemRef(msg.ref)) { return; }
        const event = lookupEvent(msg.ref);
        if (!event) {
            post({ type: 'actionResult', action, ok: false, message: 'notFound: Event is not in the current calendar view' });
            return;
        }
        const scope = event.scope;
        if (!scope) {
            post({ type: 'actionResult', action, ok: false, message: 'This event has no assigned Actor.' });
            return;
        }
        if (!deps.openActorChat) {
            post({ type: 'actionResult', action, ok: false, message: 'Actor chat is not available.' });
            return;
        }
        try {
            await deps.openActorChat(scope);
            if (action === 'ask') {
                if (!deps.sendMessage) {
                    post({ type: 'actionResult', action, ok: false, message: 'Messaging is not available.' });
                    return;
                }
                deps.sendMessage(scope, 'Calendar', formatAskMessage(event));
                post({ type: 'actionResult', action, ok: true, message: `Sent meeting context to ${scope}.` });
            } else {
                post({ type: 'actionResult', action, ok: true, message: `Opened chat for ${scope}.` });
            }
        } catch (err) {
            post({ type: 'actionResult', action, ok: false, message: err instanceof Error ? err.message : 'Action failed.' });
        }
    }
}

export function buildCalendarHtml(webview: vscode.Webview, webviewRoot: vscode.Uri, nonce: string): string {
    const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(webviewRoot, 'calendar.js'));
    const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(webviewRoot, 'calendar.css'));
    const csp = [
        "default-src 'none'",
        `script-src 'nonce-${nonce}'`,
        `style-src ${webview.cspSource}`,
        `font-src ${webview.cspSource}`,
    ].join('; ');
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="${csp}">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Calendar</title>
<link rel="stylesheet" href="${styleUri}">
</head>
<body>
<div id="app"></div>
<script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
}

let currentPanel: vscode.WebviewPanel | undefined;

export function registerCalendarView(
    context: vscode.ExtensionContext,
    registry: PimProviderRegistry,
    log: vscode.LogOutputChannel,
    categoryService?: CategoryService,
    coreDeps?: { listActors?: () => string[]; sendMessage?: (destination: string, sender: string, text: string) => void },
): void {
    const getWebviewRoot = (): vscode.Uri => vscode.Uri.joinPath(context.extensionUri, 'out', 'webview');
    const deps: CalendarHostDeps = {
        getCategories: categoryService
            ? async () => (await categoryService.getCategories()).map(c => ({ name: c.name, color: c.color }))
            : undefined,
        listActors: coreDeps?.listActors,
        openActorChat: async destination => {
            await vscode.commands.executeCommand('jarvis.openMessageActorChat', { destination });
        },
        sendMessage: coreDeps?.sendMessage,
    };

    const wirePanel = (panel: vscode.WebviewPanel): void => {
        const webviewRoot = getWebviewRoot();
        currentPanel = panel;
        const deliveredKeys = new Map<string, CalendarEvent>();
        const nonce = randomBytes(16).toString('base64');
        panel.webview.options = {
            enableScripts: true,
            localResourceRoots: [webviewRoot],
        };
        panel.webview.html = buildCalendarHtml(panel.webview, webviewRoot, nonce);

        const post = (msg: HostToWebviewMessage): void => {
            void panel.webview.postMessage(msg);
        };
        const msgDisp = panel.webview.onDidReceiveMessage(message => {
            void handleCalendarMessage(registry, deliveredKeys, message, post, deps);
        });
        const visDisp = panel.onDidChangeViewState(event => {
            if (event.webviewPanel.visible) { post({ type: 'visible' }); }
        });
        panel.onDidDispose(() => {
            msgDisp.dispose();
            visDisp.dispose();
            deliveredKeys.clear();
            if (currentPanel === panel) { currentPanel = undefined; }
        });
        log.debug('[PIM] calendar webview panel wired');
    };

    context.subscriptions.push(
        vscode.commands.registerCommand('jarvis.openCalendar', () => {
            if (currentPanel) {
                currentPanel.reveal(vscode.ViewColumn.Active);
                return;
            }
            const panel = vscode.window.createWebviewPanel(
                CALENDAR_VIEW_TYPE,
                'Calendar',
                vscode.ViewColumn.Active,
                {
                    enableScripts: true,
                    retainContextWhenHidden: false,
                    localResourceRoots: [getWebviewRoot()],
                },
            );
            wirePanel(panel);
        }),
        vscode.window.registerWebviewPanelSerializer(CALENDAR_VIEW_TYPE, {
            async deserializeWebviewPanel(panel: vscode.WebviewPanel): Promise<void> {
                if (currentPanel && currentPanel !== panel) {
                    panel.dispose();
                    currentPanel.reveal(vscode.ViewColumn.Active);
                    return;
                }
                wirePanel(panel);
            },
        }),
    );
}
