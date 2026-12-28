// Implementation: DES_MOD_PIM_PKG — PIM extension activation
// Requirements: REQ_MOD_ADDONS

import * as vscode from 'vscode';
import type { JarvisCoreApi } from 'jarvis-core';
import { TaskService, parseVisibleTaskListKey } from './TaskService';
import { TaskTreeProvider } from './TaskTreeProvider';
import type { Task } from './ITaskProvider';
import { CategoryService } from './CategoryService';
import { CategoryTreeProvider } from './CategoryTreeProvider';
import { TaskEditorProvider } from './TaskEditorProvider';
import { ActorMailStatus } from './ActorMailStatus';
import {
    ActorMailQuickSend, DEFAULT_QUICK_SEND_FLAGGED_TEXT, DEFAULT_QUICK_SEND_UNREAD_TEXT,
    focusAndSendActorMail, QUICK_SEND_FLAGGED_SETTING, QUICK_SEND_UNREAD_SETTING,
    type MailQuickSendKind,
} from './ActorMailQuickSend';
import { ActorTaskStatus, type TaskStateKind } from './ActorTaskStatus';
import { ActorCalendarStatus } from './ActorCalendarStatus';
import { ActorMailReplyStatus } from './ActorMailReplyStatus';
import { MailReplyPanel } from './MailReplyPanel';
import { MailReplyStore } from './MailReplyStore';
import { CalendarWaitingStore } from './CalendarWaitingStore';
import {
    ActorTaskQuickSend, DEFAULT_QUICK_SEND_TASK_SOON_TEXT, DEFAULT_QUICK_SEND_TASK_URGENT_TEXT,
    focusAndSendActorTask, QUICK_SEND_TASK_SOON_SETTING, QUICK_SEND_TASK_URGENT_SETTING,
} from './ActorTaskQuickSend';
import { PimProviderRegistry } from './PimProviderRegistry';
import { runMailTool } from './MailTool';
import { runCalendarTool } from './CalendarTool';
import {
    INTERNAL_CALENDAR_SEND_BRIDGE_KEY, readVisibleCalendarsConfig, registerCalendarView, writeVisibleCalendarsConfig,
    type CalendarSendBridge,
} from './CalendarViewProvider';
import {
    readVisibleTaskListsConfig, registerTaskView, writeVisibleTaskListsConfig,
} from './TaskViewProvider';
import { DEFAULT_ACTOR_SETTING, DEFAULT_ACTORS_FOLDER, ensureDefaultActor } from './DefaultActor';
import { deliverSyncFindings } from './SyncFindings';
import type { JarvisPimApi } from './api';

// --- Activation -----------------------------------------------------------------

export async function activate(context: vscode.ExtensionContext): Promise<JarvisPimApi | undefined> {
    const log = vscode.window.createOutputChannel('Jarvis PIM', { log: true });
    context.subscriptions.push(log);

    // Acquire the core engine API
    const coreExt = vscode.extensions.getExtension('enthali.jarvis-core');
    const rawApi = coreExt?.exports as JarvisCoreApi | undefined;
    if (!rawApi || rawApi.version !== 2) {
        log.error('[PIM] Jarvis core API not available or version mismatch — PIM will not activate.');
        return undefined;
    }
    const api: JarvisCoreApi = rawApi;

    // --- Provider-agnostic PIM services ---
    const taskService = new TaskService();
    taskService.setVisibleListsReader(readVisibleTaskListsConfig);
    const taskTreeProvider = new TaskTreeProvider(taskService);
    const registry = new PimProviderRegistry(log);
    const categoryService = new CategoryService(log);
    const categoryTreeProvider = new CategoryTreeProvider(categoryService);

    await vscode.commands.executeCommand('setContext', 'jarvis.pim.hasCategoryProviders', false);
    await vscode.commands.executeCommand('setContext', 'jarvis.pim.hasTaskProviders', false);
    await vscode.commands.executeCommand('setContext', 'jarvis.pim.hasCalendarProviders', false);

    // --- Categories & Tasks tree views (PIM-owned, NOT engine-driven) ---
    context.subscriptions.push(
        taskTreeProvider,
        vscode.window.registerTreeDataProvider('jarvisCategories', categoryTreeProvider),
        vscode.window.registerTreeDataProvider('jarvisTasks', taskTreeProvider),
    );

    // --- Task editor ---
    context.subscriptions.push(
        vscode.window.registerCustomEditorProvider(
            'jarvis.taskEditor',
            new TaskEditorProvider(taskService, categoryService, log),
            { supportsMultipleEditorsPerDocument: false }
        )
    );

    // --- Calendar waiting store & internal view-only send bridge (ADR-1, ADR-2) ---
    const calendarWaitingStore = new CalendarWaitingStore(context.globalState);
    const calendarSendBridges = new Map<string, CalendarSendBridge>();
    context.subscriptions.push(calendarWaitingStore);

    // --- Calendar webview ---
    const calendarView = registerCalendarView(context, registry, log, categoryService, {
        listActors: () => api.listActors().map(actor => actor.name),
        sendMessage: (destination, sender, text) => api.sendMessage(destination, sender, text),
        waitingStore: calendarWaitingStore,
        getSendBridge: providerId => calendarSendBridges.get(providerId),
    });

    // --- Task webview (K128) ---
    const taskView = registerTaskView(context, taskService, log, categoryService, {
        listActors: () => api.listActors().map(actor => actor.name),
        sendMessage: (destination, sender, text) => api.sendMessage(destination, sender, text),
    });

    // --- PIM commands ---

    // Refresh Categories
    context.subscriptions.push(vscode.commands.registerCommand('jarvis.refreshCategories', async () => {
        await categoryTreeProvider.refresh();
        log.info('[PIM] manual categories refresh triggered');
    }));

    // Rename Category
    context.subscriptions.push(vscode.commands.registerCommand('jarvis.renameCategory',
        async (node: { name: string; source: string; id?: string }) => {
            const newName = await vscode.window.showInputBox({
                prompt: 'New category name', value: node.name,
                validateInput: v => v?.trim() ? null : 'Name cannot be empty'
            });
            if (newName && newName !== node.name) {
                await categoryService.renameCategory(node.name, newName, node.source, node.id);
                categoryTreeProvider.refresh();
            }
        }
    ));

    // Delete Category
    context.subscriptions.push(vscode.commands.registerCommand('jarvis.deleteCategory',
        async (node: { name: string; source: string; id?: string }) => {
            const confirm = await vscode.window.showWarningMessage(
                `Delete category "${node.name}"?`, { modal: true }, 'Delete'
            );
            if (confirm === 'Delete') {
                await categoryService.deleteCategory(node.name, node.source, node.id);
                categoryTreeProvider.refresh();
            }
        }
    ));

    // Refresh Tasks
    context.subscriptions.push(vscode.commands.registerCommand('jarvis.refreshTasks', async () => {
        try {
            await taskService.refresh();
            log.info('[PIM] manual task refresh triggered');
        } catch (err) {
            log.warn(`[PIM] refresh failed: ${err}`);
        }
    }));

    // --- PIM LM tools (registered via engine API, renamed with _pim_ infix) ---

    // Tool: jarvis_pim_category
    context.subscriptions.push(api.registerTool(
        'jarvis_pim_category',
        'Manage categories: get, set, delete, or rename.',
        async (options, _token) => {
            void _token;
            if (!categoryService.hasProviders()) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart('No category providers registered. Install and enable a Jarvis PIM provider extension.')
                ]);
            }
            const { action, name, filter, provider, oldName, newName } = options.input as {
                action: string; name?: string; filter?: string; provider?: string; oldName?: string; newName?: string;
            };
            let result: object;
            switch (action) {
                case 'get':
                    result = { categories: await categoryService.getCategories(filter) };
                    break;
                case 'set':
                    if (!name) { throw new Error('name required for set'); }
                    await categoryService.setCategory(name, 0, provider);
                    result = { status: 'ok', name };
                    break;
                case 'delete':
                    if (!name) { throw new Error('name required for delete'); }
                    await categoryService.deleteCategory(name, provider);
                    result = { status: 'ok', name };
                    break;
                case 'rename':
                    if (!oldName || !newName) { throw new Error('oldName and newName required for rename'); }
                    await categoryService.renameCategory(oldName, newName, provider);
                    result = { status: 'ok', oldName, newName };
                    break;
                default:
                    throw new Error(`Unknown action: ${action}`);
            }
            categoryTreeProvider.refresh();
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(JSON.stringify(result))
            ]);
        }
    ));

    // Tool: jarvis_pim_task
    context.subscriptions.push(api.registerTool(
        'jarvis_pim_task',
        'Manage tasks: get, set, modify, delete, or open. Tasks link to Actors via scope.',
        async (options, _token) => {
            void _token;
            const input = options.input as {
                action: string; category?: string; scope?: string; account?: string; list?: string; lists?: unknown;
                status?: Task['status']; dueBefore?: string;
                includeBody?: boolean; id?: string; subject?: string; body?: string;
                dueDate?: string; priority?: Task['priority']; isComplete?: boolean; categories?: string[];
                provider?: string; completedDate?: string;
            };
            if (input.action === 'open') {
                taskView.openTasks({ taskId: input.id, listCollapsed: Boolean(input.id) });
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(JSON.stringify({ opened: true, ...(input.id ? { id: input.id } : {}) }))
                ]);
            }
            if (input.action === 'setVisible') {
                if (!Array.isArray(input.lists)) {
                    throw new Error('lists must be an array of <provider>:<account>:<list> strings');
                }
                const keys: string[] = [];
                const seen = new Set<string>();
                for (const item of input.lists) {
                    if (!parseVisibleTaskListKey(item)) {
                        throw new Error(`Invalid task list key: ${String(item)} (expected <provider>:<account>:<list>)`);
                    }
                    if (!seen.has(item as string)) {
                        seen.add(item as string);
                        keys.push(item as string);
                    }
                }
                await writeVisibleTaskListsConfig(keys);
                taskService.invalidate();
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(JSON.stringify({ visible: keys }))
                ]);
            }
            if (!taskService.hasProviders()) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart('No task providers registered. Install and enable a Jarvis PIM provider extension.')
                ]);
            }
            if (input.completedDate !== undefined) {
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart('completedDate is read-only and cannot be set directly.')
                ]);
            }
            let result: object;
            switch (input.action) {
                case 'lists': {
                    result = await taskService.listTaskLists();
                    break;
                }
                case 'get': {
                    const tasks = await taskService.getTasks({
                        category: input.category, scope: input.scope, account: input.account, list: input.list,
                        status: input.status, dueBefore: input.dueBefore,
                    });
                    const mapped = input.includeBody ? tasks : tasks.map(({ body, ...t }) => {
                        void body;
                        return t;
                    });
                    result = { tasks: mapped };
                    break;
                }
                case 'set': {
                    const newTask = await taskService.setTask(input, input.provider);
                    result = { task: newTask };
                    break;
                }
                case 'modify': {
                    if (!input.id) { throw new Error('id required for modify'); }
                    const { action, ...changes } = input;
                    void action;
                    delete changes.completedDate;
                    delete changes.provider;
                    delete changes.id;
                    delete changes.includeBody;
                    delete changes.category;
                    delete changes.dueBefore;
                    await taskService.modifyTask(input.id, changes, input.provider);
                    result = { status: 'ok', id: input.id };
                    break;
                }
                case 'delete': {
                    if (!input.id) { throw new Error('id required for delete'); }
                    await taskService.deleteTask(input.id, input.provider);
                    result = { status: 'ok', id: input.id };
                    break;
                }
                default:
                    throw new Error(`Unknown action: ${input.action}`);
            }
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(JSON.stringify(result))
            ]);
        }
    ));

    // --- Mail reply proposals (DES_PIM_MAILREPLY): held in globalState until the User opens or discards them ---
    const mailReplyStore = new MailReplyStore(context.globalState);
    const mailReplyPanel = new MailReplyPanel(context.extensionUri, {
        store: mailReplyStore,
        registry,
        copy: text => vscode.env.clipboard.writeText(text),
        warn: message => { void vscode.window.showWarningMessage(message); },
    });
    context.subscriptions.push(
        mailReplyStore,
        mailReplyPanel,
        new ActorMailReplyStatus(api, mailReplyStore, log),
        vscode.commands.registerCommand('jarvis.openMailReply', async (node?: { id?: string; label?: string }) => {
            const actorName = typeof node?.label === 'string' && node.label
                ? node.label
                : api.listActors().find(a => a.id === node?.id)?.name;
            if (actorName) { await mailReplyPanel.openForActor(actorName); }
        }),
    );

    // Tool: jarvis_pim_mail (read and draft-only write actions)
    context.subscriptions.push(api.registerTool(
        'jarvis_pim_mail',
        'Read and handle mail: list, get, accounts, scopes, search, thread, setRead, setFlag, assignScope, ensureScope, createReplyDraft, createForwardDraft, reveal, saveAttachment. Never sends or deletes mail.',
        async (options, _token) => {
            void _token;
                    const workspaceFolders = (vscode.workspace.workspaceFolders ?? []).map(folder => folder.uri.fsPath);
                    const result = await runMailTool(registry, options.input, {
                        workspaceFolders,
                        replies: {
                            store: mailReplyStore,
                            listActorNames: () => api.listActors().map(actor => actor.name),
                            getDefaultActor: () => vscode.workspace.getConfiguration().get<string>(DEFAULT_ACTOR_SETTING, ''),
                            flush: () => mailReplyPanel.flush(),
                            show: id => mailReplyPanel.showBeside(id).catch(err => {
                                log.warn(`[PIM] Mail Reply panel could not be shown: ${err instanceof Error ? err.message : err}`);
                            }),
                        },
                    });
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(typeof result === 'string' ? result : JSON.stringify(result))
            ]);
        }
    ));

    // Tool: jarvis_pim_calendar
    context.subscriptions.push(api.registerTool(
        'jarvis_pim_calendar',
        'Read the calendar of the User: list, get, calendars, reveal, open, setVisible.',
        async (options, _token) => {
            void _token;
            const result = await runCalendarTool(registry, options.input, new Date(), {
                getVisibleCalendars: readVisibleCalendarsConfig,
                setVisibleCalendars: writeVisibleCalendarsConfig,
                openCalendar: async ref => {
                    if (ref) { calendarView.openCalendar({ ref }); }
                    else { await vscode.commands.executeCommand('jarvis.openCalendar'); }
                },
                waitingStore: calendarWaitingStore,
                getSendBridge: providerId => calendarSendBridges.get(providerId),
            });
            return new vscode.LanguageModelToolResult([
                new vscode.LanguageModelTextPart(typeof result === 'string' ? result : JSON.stringify(result))
            ]);
        }
    ));

    // --- Actor mail indicators (DES_ACTOR_MAIL) & inline quick-send ---
    const actorMailQuickSend = new ActorMailQuickSend(api, log);
    const actorMail = new ActorMailStatus(api, log, true, desired => actorMailQuickSend.update(desired));
    const actorTaskQuickSend = new ActorTaskQuickSend(api, log);
    const actorTasks = new ActorTaskStatus(api, taskService, log, () => new Date(), states => actorTaskQuickSend.update(states));
    const actorCalendarStatus = new ActorCalendarStatus(api, calendarWaitingStore, log);
    const quickSendDeps = {
        api,
        getText: (k: MailQuickSendKind) => {
            const cfg = vscode.workspace.getConfiguration();
            return k === 'flag'
                ? cfg.get<string>(QUICK_SEND_FLAGGED_SETTING, DEFAULT_QUICK_SEND_FLAGGED_TEXT)
                : cfg.get<string>(QUICK_SEND_UNREAD_SETTING, DEFAULT_QUICK_SEND_UNREAD_TEXT);
        },
        openSession: async (actorId: string) => {
            await vscode.commands.executeCommand('jarvis.openActorSession', { kind: 'actor', id: actorId });
        },
        warn: (msg: string) => { void vscode.window.showWarningMessage(msg); },
        error: (msg: string) => { void vscode.window.showErrorMessage(msg); },
    };
    const taskQuickSendDeps = {
        api,
        getText: (k: TaskStateKind) => {
            const cfg = vscode.workspace.getConfiguration();
            return k === 'urgent'
                ? cfg.get<string>(QUICK_SEND_TASK_URGENT_SETTING, DEFAULT_QUICK_SEND_TASK_URGENT_TEXT)
                : cfg.get<string>(QUICK_SEND_TASK_SOON_SETTING, DEFAULT_QUICK_SEND_TASK_SOON_TEXT);
        },
        openSession: async (actorId: string) => {
            await vscode.commands.executeCommand('jarvis.openActorSession', { kind: 'actor', id: actorId });
        },
        warn: (msg: string) => { void vscode.window.showWarningMessage(msg); },
        error: (msg: string) => { void vscode.window.showErrorMessage(msg); },
    };
    context.subscriptions.push(
        actorMail,
        actorMailQuickSend,
        actorTasks,
        actorTaskQuickSend,
        actorCalendarStatus,
        vscode.commands.registerCommand('jarvis.openCalendarWaiting', (node?: { id?: string; label?: string }) => {
            const actorName = typeof node?.label === 'string' && node.label
                ? node.label
                : api.listActors().find(a => a.id === node?.id)?.name;
            calendarView.openCalendar(actorName ? { actor: actorName } : undefined);
        }),
        vscode.commands.registerCommand('jarvis.sendActorMailUnread', async (node?: { id?: string }) => {
            await focusAndSendActorMail('mail', node, quickSendDeps);
        }),
        vscode.commands.registerCommand('jarvis.sendActorMailFlagged', async (node?: { id?: string }) => {
            await focusAndSendActorMail('flag', node, quickSendDeps);
        }),
        vscode.commands.registerCommand('jarvis.sendActorTaskUrgent', async (node?: { id?: string }) => {
            await focusAndSendActorTask('urgent', node, taskQuickSendDeps);
        }),
        vscode.commands.registerCommand('jarvis.sendActorTaskSoon', async (node?: { id?: string }) => {
            await focusAndSendActorTask('soon', node, taskQuickSendDeps);
        }),
    );

    // --- Actor tree "Tasks" subfolder (DES_ENG_ACTORCHILDREN, DES_PIM_TASKEDITOR) ---
    if (typeof api.registerActorChildren === 'function') {
        const tasksChanged = new vscode.EventEmitter<void>();
        const tasksSub = taskService.onDidUpdate(() => tasksChanged.fire());
        context.subscriptions.push(
            tasksChanged,
            tasksSub,
            api.registerActorChildren({
                id: 'pim.tasks',
                label: 'Tasks',
                icon: new vscode.ThemeIcon('checklist'),
                onDidChange: tasksChanged.event,
                async getChildren(actor) {
                    if (!taskService.hasProviders()) { return []; }
                    const items = await taskService.getTasks({ scope: actor.name });
                    return items.map(task => ({
                        id: task.id,
                        label: task.subject || '(No subject)',
                        description: task.isComplete ? 'completed' : (task.dueDate ?? undefined),
                        tooltip: `${task.subject}\nStatus: ${task.status}${task.dueDate ? `\nDue: ${task.dueDate}` : ''}`,
                        icon: new vscode.ThemeIcon(task.isComplete ? 'check' : 'circle-outline'),
                        contextValue: 'jarvisActorTask',
                        command: {
                            command: 'jarvis.openTaskFocused',
                            title: 'Open Task',
                            arguments: [{ id: task.id, source: task.source }],
                        },
                    }));
                },
            }),
        );
    }

    // --- Bundled skills (DES_PIM_MAILSKILL) ---
    void api.provisionModuleAssets(context, {
        namespace: 'jarvis-pim',
        skillsSourceDir: context.asAbsolutePath('skills'),
    }).catch(err => log.warn(`[PIM] Asset provisioning failed: ${err instanceof Error ? err.message : err}`));

    // --- Default Actor provisioning (DES_PIM_DEFAULTACTOR) ---
    const getDefaultActorSetting = (): string => vscode.workspace.getConfiguration().get<string>(DEFAULT_ACTOR_SETTING, '');
    const getActorsFolderSetting = (): string => vscode.workspace.getConfiguration().get<string>('jarvis.actors.folder', DEFAULT_ACTORS_FOLDER);
    const runDefaultActorCheck = (): void => {
        try {
            ensureDefaultActor({
                getDefaultActorSetting,
                getActorsFolderSetting,
                resolveWorkspaceRoot: () => api.resolveWorkspaceRoot(),
                listActors: () => api.listActors(),
                seedDir: context.asAbsolutePath('resources/default-actor'),
                log,
            });
        } catch (err) {
            log.warn(`[PIM] default Actor check failed: ${err instanceof Error ? err.message : err}`);
        }
    };
    let initialScanDone = false;
    context.subscriptions.push(
        api.onDidScanActors(() => {
            if (initialScanDone) { return; }
            initialScanDone = true;
            runDefaultActorCheck();
        }),
        vscode.workspace.onDidChangeConfiguration(event => {
            if (event.affectsConfiguration(DEFAULT_ACTOR_SETTING)) {
                runDefaultActorCheck();
            }
        }),
    );

    log.info('[PIM] activated — categories + tasks + mail + calendar (4 tools) registered');
    const registerProvider: JarvisPimApi['registerProvider'] = provider => {
        const sendBridge = (provider as unknown as Record<symbol, unknown>)[INTERNAL_CALENDAR_SEND_BRIDGE_KEY] as CalendarSendBridge | undefined;
        if (sendBridge && typeof sendBridge.sendMeeting === 'function') {
            calendarSendBridges.set(provider.id, sendBridge);
        }
        const guarded = registry.add(provider);
        const categories = guarded.categories && { source: guarded.id, ...guarded.categories };
        const tasks = guarded.tasks && { source: guarded.id, ...guarded.tasks };
        if (categories) { categoryService.addProvider(categories); }
        if (tasks) { taskService.addProvider(tasks); }
        if (guarded.mail) { actorMail.addProvider(guarded); }
        const syncCategories = (): void => {
            void vscode.commands.executeCommand('setContext', 'jarvis.pim.hasCategoryProviders', categoryService.hasProviders());
            void categoryTreeProvider.refresh();
        };
        const syncTasks = (): void => {
            void vscode.commands.executeCommand('setContext', 'jarvis.pim.hasTaskProviders', taskService.hasProviders());
            taskTreeProvider.refresh();
        };
        const syncCalendars = (): void => {
            void vscode.commands.executeCommand('setContext', 'jarvis.pim.hasCalendarProviders', registry.calendarProviders().length > 0);
        };
        if (categories) { syncCategories(); }
        if (tasks) { syncTasks(); }
        if (guarded.calendar) { syncCalendars(); }
        let disposed = false;
        return new vscode.Disposable(() => {
            if (disposed) { return; }
            disposed = true;
            calendarSendBridges.delete(guarded.id);
            registry.remove(guarded);
            if (guarded.calendar) { syncCalendars(); }
            if (tasks) {
                taskService.removeProvider(tasks);
                syncTasks();
            }
            if (guarded.mail) { actorMail.removeProvider(guarded); }
            if (categories) {
                categoryService.removeProvider(categories);
                syncCategories();
            }
        });
    };
    const reportSyncFindings: NonNullable<JarvisPimApi['reportSyncFindings']> = report => {
        void Promise.resolve().then(() => {
            deliverSyncFindings(report, {
                isRegisteredProvider: id => registry.get(id) !== undefined,
                getDefaultActorSetting,
                listActors: () => api.listActors(),
                sendMessage: (destination, sender, text) => api.sendMessage(destination, sender, text),
                log,
            });
        });
    };
    return { version: 2, registerProvider, reportSyncFindings };
}

export function deactivate(): void {
    // All disposables pushed to context.subscriptions are cleaned up automatically
}
