// Implementation: SPEC_PIM_TASKEDITOR
// Requirements: REQ_PIM_TASKEDITOR

import * as vscode from 'vscode';
import { randomBytes } from 'crypto';
import type { Task } from './ITaskProvider';
import {
    parseVisibleTaskListKey, TASKS_VISIBLE_SETTING,
    type DiscoveredTaskList, type TaskService,
} from './TaskService';
import type { CategoryService } from './CategoryService';

export const TASKS_VIEW_TYPE = 'jarvis.pim.tasks';
export const OPEN_TASKS_COMMAND = 'jarvis.openTasks';
export const OPEN_TASK_FOCUSED_COMMAND = 'jarvis.openTaskFocused';
export const TASKS_AUTOSAVE_SETTING = 'jarvis.pim.tasks.autoSaveDelaySeconds';

export function normalizeAutoSaveDelaySeconds(value: unknown): number {
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0 || value > 300) {
        return 0;
    }
    return value;
}

export function readAutoSaveDelaySeconds(): number {
    const raw = vscode.workspace.getConfiguration('jarvis.pim.tasks').get<unknown>('autoSaveDelaySeconds');
    return normalizeAutoSaveDelaySeconds(raw);
}

export function readVisibleTaskListsConfig(): readonly string[] | undefined {
    const cfg = vscode.workspace.getConfiguration('jarvis.pim.tasks');
    const inspected = typeof cfg.inspect === 'function' ? cfg.inspect<unknown>('visible') : undefined;
    const raw = inspected?.workspaceFolderValue ?? inspected?.workspaceValue ?? inspected?.globalValue;
    if (raw === undefined) { return undefined; }
    if (!Array.isArray(raw)) { return undefined; }
    return raw.filter((v): v is string => typeof v === 'string');
}

export async function writeVisibleTaskListsConfig(keys: string[] | undefined): Promise<void> {
    await vscode.workspace.getConfiguration('jarvis.pim.tasks').update('visible', keys, vscode.ConfigurationTarget.Workspace);
}

export interface TaskHostDeps {
    getCategories?: () => Promise<{ name: string; color: number }[]>;
    listActors?: () => string[];
    openActorChat?: (destination: string) => Promise<void>;
    sendMessage?: (destination: string, sender: string, text: string) => void;
    confirmDiscard?: (subject: string) => Promise<boolean>;
    getAutoSaveDelaySeconds?: () => number;
    setVisibleTaskLists?: (keys: string[] | undefined) => Promise<void>;
}

export type TaskHostMessage =
    | {
        type: 'tasks';
        items: Task[];
        categories: { name: string; color: number }[];
        actors: string[];
        lists: DiscoveredTaskList[];
        providers: number;
        error?: string;
    }
    | { type: 'config'; autoSaveDelaySeconds: number }
    | { type: 'focus'; taskId?: string; listCollapsed: boolean }
    | { type: 'saved'; task: Task }
    | { type: 'removed'; id: string }
    | { type: 'actionResult'; action: string; ok: boolean; message: string };

function localToday(now: Date = new Date()): string {
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function buildTasksHtml(webview: vscode.Webview, webviewRoot: vscode.Uri, nonce: string): string {
    const scriptUri = webview.asWebviewUri(vscode.Uri.joinPath(webviewRoot, 'tasks.js'));
    const styleUri = webview.asWebviewUri(vscode.Uri.joinPath(webviewRoot, 'tasks.css'));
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
<title>Tasks</title>
<link rel="stylesheet" href="${styleUri}">
</head>
<body>
<div id="app"></div>
<script nonce="${nonce}" src="${scriptUri}"></script>
</body>
</html>`;
}

async function readCategoriesSafe(deps: TaskHostDeps): Promise<{ name: string; color: number }[]> {
    if (!deps.getCategories) { return []; }
    try {
        const list = await deps.getCategories();
        return Array.isArray(list) ? list : [];
    } catch {
        return [];
    }
}

function readActorsSafe(deps: TaskHostDeps): string[] {
    if (!deps.listActors) { return []; }
    try {
        const list = deps.listActors();
        return Array.isArray(list) ? list : [];
    } catch {
        return [];
    }
}

function stripReadOnly(raw: Record<string, unknown>): Partial<Task> {
    const copy: Partial<Task> = {};
    if (typeof raw.subject === 'string') { copy.subject = raw.subject; }
    if (typeof raw.dueDate === 'string') { copy.dueDate = raw.dueDate; }
    if (typeof raw.status === 'string') { copy.status = raw.status as Task['status']; }
    if (typeof raw.priority === 'string') { copy.priority = raw.priority as Task['priority']; }
    if (typeof raw.isComplete === 'boolean') { copy.isComplete = raw.isComplete; }
    if (typeof raw.body === 'string') { copy.body = raw.body; }
    if (typeof raw.scope === 'string') { copy.scope = raw.scope; }
    if (Array.isArray(raw.categories)) {
        copy.categories = raw.categories.filter((c): c is string => typeof c === 'string');
    }
    return copy;
}

/** Handles one webview message for the Task View panel. */
export async function handleTaskMessage(
    taskService: TaskService,
    rawMessage: unknown,
    post: (msg: TaskHostMessage) => void,
    deps: TaskHostDeps = {},
    initialFocus?: { taskId?: string; listCollapsed: boolean },
): Promise<void> {
    if (!rawMessage || typeof rawMessage !== 'object') { return; }
    const msg = rawMessage as Record<string, unknown>;

    if (msg.type === 'ready') {
        post({ type: 'config', autoSaveDelaySeconds: normalizeAutoSaveDelaySeconds(deps.getAutoSaveDelaySeconds?.()) });
        await pushTasks(taskService, post, deps);
        if (initialFocus) {
            post({ type: 'focus', taskId: initialFocus.taskId, listCollapsed: initialFocus.listCollapsed });
        }
        return;
    }

    if (msg.type === 'save') {
        const rawTask = msg.task as Record<string, unknown> | undefined;
        if (!rawTask || typeof rawTask !== 'object') { return; }
        const isNew = msg.isNew === true;
        const source = typeof rawTask.source === 'string' && rawTask.source ? rawTask.source : undefined;
        const changes = stripReadOnly(rawTask);
        try {
            if (isNew) {
                const created = await taskService.setTask(changes, source);
                post({ type: 'saved', task: created });
            } else {
                const id = typeof rawTask.id === 'string' ? rawTask.id : '';
                if (!id) { return; }
                await taskService.modifyTask(id, changes, source);
                const merged: Task = {
                    id,
                    subject: changes.subject ?? '',
                    dueDate: changes.dueDate || undefined,
                    status: changes.status ?? 'notStarted',
                    priority: changes.priority ?? 'normal',
                    isComplete: changes.isComplete ?? false,
                    body: changes.body,
                    categories: changes.categories ?? [],
                    ...(changes.scope ? { scope: changes.scope } : {}),
                    source: source ?? '',
                };
                post({ type: 'saved', task: merged });
            }
        } catch (err) {
            post({ type: 'actionResult', action: 'save', ok: false, message: err instanceof Error ? err.message : 'Save failed.' });
        }
        return;
    }

    if (msg.type === 'remove') {
        const id = typeof msg.id === 'string' ? msg.id : '';
        if (!id) { return; }
        const subject = typeof msg.subject === 'string' && msg.subject ? msg.subject : '(No subject)';
        const source = typeof msg.source === 'string' && msg.source ? msg.source : undefined;
        if (deps.confirmDiscard) {
            const ok = await deps.confirmDiscard(subject);
            if (!ok) { return; }
        }
        try {
            await taskService.deleteTask(id, source);
            post({ type: 'removed', id });
        } catch (err) {
            post({ type: 'actionResult', action: 'remove', ok: false, message: err instanceof Error ? err.message : 'Could not delete task.' });
        }
        return;
    }

    if (msg.type === 'openActor') {
        const scope = typeof msg.scope === 'string' ? msg.scope : '';
        if (!scope || !deps.openActorChat) {
            post({ type: 'actionResult', action: 'openActor', ok: false, message: 'Actor chat is not available.' });
            return;
        }
        try {
            await deps.openActorChat(scope);
            post({ type: 'actionResult', action: 'openActor', ok: true, message: `Opened chat for ${scope}.` });
        } catch (err) {
            post({ type: 'actionResult', action: 'openActor', ok: false, message: err instanceof Error ? err.message : 'Could not open chat.' });
        }
        return;
    }

    if (msg.type === 'setLists') {
        if (msg.keys === null || msg.keys === undefined) {
            if (deps.setVisibleTaskLists) { await deps.setVisibleTaskLists(undefined); }
            return;
        }
        if (!Array.isArray(msg.keys)) { return; }
        const valid: string[] = [];
        const seen = new Set<string>();
        for (const rawKey of msg.keys) {
            if (!parseVisibleTaskListKey(rawKey)) { return; }
            if (!seen.has(rawKey as string)) {
                seen.add(rawKey as string);
                valid.push(rawKey as string);
            }
        }
        if (deps.setVisibleTaskLists) {
            await deps.setVisibleTaskLists(valid);
        }
        return;
    }

    if (msg.type === 'ask') {
        const id = typeof msg.id === 'string' ? msg.id : '';
        const scope = typeof msg.scope === 'string' ? msg.scope : '';
        if (!id || !scope || !deps.openActorChat || !deps.sendMessage) {
            post({ type: 'actionResult', action: 'ask', ok: false, message: 'Actor messaging is not available.' });
            return;
        }
        try {
            const tasks = await taskService.getTasks();
            const found = tasks.find(t => t.id === id);
            const subject = found?.subject ?? '(No subject)';
            const due = found?.dueDate ?? 'no due date';
            const status = found?.status ?? 'notStarted';
            const prio = found?.priority ?? 'normal';
            await deps.openActorChat(scope);
            deps.sendMessage(
                scope,
                'Tasks',
                `Review task: ${subject} (due: ${due}, priority: ${prio}, status: ${status}, today: ${localToday()})`,
            );
            post({ type: 'actionResult', action: 'ask', ok: true, message: `Sent task context to ${scope}.` });
        } catch (err) {
            post({ type: 'actionResult', action: 'ask', ok: false, message: err instanceof Error ? err.message : 'Could not send message.' });
        }
    }
}

export async function pushTasks(
    taskService: TaskService,
    post: (msg: TaskHostMessage) => void,
    deps: TaskHostDeps,
): Promise<void> {
    const hasProviders = taskService.hasProviders();
    try {
        const [items, categories, discovered] = await Promise.all([
            hasProviders ? taskService.getTasks() : Promise.resolve([]),
            readCategoriesSafe(deps),
            hasProviders ? taskService.listTaskLists() : Promise.resolve({ lists: [], errors: [] }),
        ]);
        post({
            type: 'tasks',
            items,
            categories,
            actors: readActorsSafe(deps),
            lists: discovered.lists,
            providers: hasProviders ? 1 : 0,
        });
    } catch (err) {
        post({
            type: 'tasks',
            items: [],
            categories: await readCategoriesSafe(deps),
            actors: readActorsSafe(deps),
            lists: [],
            providers: hasProviders ? 1 : 0,
            error: err instanceof Error ? err.message : 'Failed to load tasks.',
        });
    }
}

let currentPanel: vscode.WebviewPanel | undefined;

export function registerTaskView(
    context: vscode.ExtensionContext,
    taskService: TaskService,
    log: vscode.LogOutputChannel,
    categoryService?: CategoryService,
    coreDeps?: { listActors?: () => string[]; sendMessage?: (destination: string, sender: string, text: string) => void },
): { openTasks: (options?: { taskId?: string; listCollapsed?: boolean }) => void } {
    const getWebviewRoot = (): vscode.Uri => vscode.Uri.joinPath(context.extensionUri, 'out', 'webview');
    const deps: TaskHostDeps = {
        getCategories: categoryService
            ? async () => (await categoryService.getCategories()).map(c => ({ name: c.name, color: c.color }))
            : undefined,
        listActors: coreDeps?.listActors,
        openActorChat: async destination => {
            await vscode.commands.executeCommand('jarvis.openMessageActorChat', { destination });
        },
        sendMessage: coreDeps?.sendMessage,
        confirmDiscard: async subject => {
            const pick = await vscode.window.showWarningMessage(
                `Delete task "${subject}"?`,
                { modal: true },
                'Delete',
            );
            return pick === 'Delete';
        },
        getAutoSaveDelaySeconds: readAutoSaveDelaySeconds,
        setVisibleTaskLists: writeVisibleTaskListsConfig,
    };

    let pendingFocus: { taskId?: string; listCollapsed: boolean } | undefined;

    const wirePanel = (panel: vscode.WebviewPanel): void => {
        const webviewRoot = getWebviewRoot();
        currentPanel = panel;
        const nonce = randomBytes(16).toString('base64');
        panel.webview.options = {
            enableScripts: true,
            localResourceRoots: [webviewRoot],
        };
        panel.webview.html = buildTasksHtml(panel.webview, webviewRoot, nonce);

        const post = (msg: TaskHostMessage): void => {
            void panel.webview.postMessage(msg);
        };
        const msgDisp = panel.webview.onDidReceiveMessage(message => {
            const focus = pendingFocus;
            if (message && typeof message === 'object' && (message as Record<string, unknown>).type === 'ready') {
                pendingFocus = undefined;
            }
            void handleTaskMessage(taskService, message, post, deps, focus);
        });
        const updateDisp = taskService.onDidUpdate(() => {
            if (panel.visible) {
                void pushTasks(taskService, post, deps);
            }
        });
        const cfgDisp = vscode.workspace.onDidChangeConfiguration(event => {
            if (event.affectsConfiguration(TASKS_AUTOSAVE_SETTING)) {
                post({ type: 'config', autoSaveDelaySeconds: readAutoSaveDelaySeconds() });
            }
            if (event.affectsConfiguration(TASKS_VISIBLE_SETTING)) {
                // invalidate() emits onDidUpdate, which triggers pushTasks once when visible
                taskService.invalidate();
            }
        });
        panel.onDidDispose(() => {
            msgDisp.dispose();
            updateDisp.dispose();
            cfgDisp.dispose();
            if (currentPanel === panel) { currentPanel = undefined; }
        });
        log.debug('[PIM] tasks webview panel wired');
    };

    const openTasks = (options?: { taskId?: string; listCollapsed?: boolean }): void => {
        const listCollapsed = options?.listCollapsed ?? Boolean(options?.taskId);
        const focus = { taskId: options?.taskId, listCollapsed };
        if (currentPanel) {
            currentPanel.reveal(vscode.ViewColumn.Active);
            void currentPanel.webview.postMessage({ type: 'focus', taskId: focus.taskId, listCollapsed: focus.listCollapsed });
            return;
        }
        pendingFocus = focus;
        const panel = vscode.window.createWebviewPanel(
            TASKS_VIEW_TYPE,
            'Tasks',
            vscode.ViewColumn.Active,
            {
                enableScripts: true,
                retainContextWhenHidden: false,
                localResourceRoots: [getWebviewRoot()],
            },
        );
        wirePanel(panel);
    };

    context.subscriptions.push(
        vscode.commands.registerCommand('jarvis.openTasks', () => {
            openTasks({ listCollapsed: false });
        }),
        vscode.commands.registerCommand('jarvis.openTaskFocused', (arg?: { id?: string; source?: string }) => {
            openTasks({ taskId: arg?.id, listCollapsed: true });
        }),
        vscode.window.registerWebviewPanelSerializer(TASKS_VIEW_TYPE, {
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

    return { openTasks };
}
