// Implementation: SPEC_MOD_CORE_PKG, SPEC_ENG_API
// Core extension — Actor engine, messaging, reminders, heartbeat.
// PIM (projects/events/categories/tasks/outlook) and recorder are separate extensions (S5/S6).

import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import * as configPaths from './engine/core/configPaths';
import { MessageTreeProvider, SessionGroupNode, MessageLeafNode } from './apps/session/messageTreeProvider';
import { RemindersTreeProvider, ReminderNode } from './apps/session/remindersTreeProvider';
import { listAvailableModels, formatModelEntry } from './engine/core/modelCatalog';
import { HeartbeatTreeProvider, type JobNode } from './apps/session/heartbeatTreeProvider';
import {
    HeartbeatController,
    createListJobsHandler,
    createRegisterJobHandler,
    createRemoveJobHandler,
    heartbeatName,
    type HeartbeatOptions,
} from './apps/session/heartbeatRuntime';
import { isScheduledHeartbeat } from './engine/ahp/automations';
import { JarvisEngine } from './engine/core/coreApi';
import type { JarvisCoreApi } from './engine/core/types';
import { deleteMessage, appendMessage, appendMessageRecord, archiveMessage, consumeMessages, hasArchivedBatchId, lookupBatchIds, readArchive, readDeliveryPaused, pauseDelivery, resumeDelivery, readQueue, markNotified, migrateLegacyMessageStore, setMessageStoreLogger } from './engine/sessions/messageQueue';
import { createCancelReminderHandler, createListRemindersHandler, createSetReminderHandler } from './apps/session/reminderRuntime';
import { archiveCompletedAutomation } from './apps/session/messageActivity';
import { DEFAULT_INIT_PROMPT } from './engine/sessions/actorStartupPrompt';
import { checkForUpdates } from './engine/core/updateCheck';
import { removeLegacyHookFiles } from './engine/core/legacyHookFiles';
import { applyGitignore, setIgnoreManagerLogger } from './engine/core/gitignoreManager';
import { readAssetProvisioningOverrides, setAssetProvisioningLogger } from './engine/core/assetProvisioning';
import { announceIfNewVersion, showReleaseNotes } from './engine/core/releaseNotes';
import { ActorScanner, ActorEntry, ambiguousActorMessage } from './engine/actors/actorScanner';
import { actorWorkingFolder } from './engine/actors/actorWorktree';
import { ActorActivity, activityForStatus } from './engine/actors/actorActivity';
import { ActorTreeProvider, ActorNode, actorSortMode, type ActorSortMode } from './engine/actors/actorTreeProvider';
import { actorNameProblem, actorSummaryProblem, existingActorFolder, writeActorFiles } from './engine/actors/actorCreation';
import { ensureActorAgent, setActorAgentLogger } from './engine/actors/actorAgent';
import { createActorHandler } from './engine/actors/actorRuntime';
import { registerJarvisYamlSchemaContributor } from './engine/core/yamlSchemaContributor';
import { AhpClient, userDataDirFromGlobalStorage, desktopUserDataDir } from './engine/ahp';
import { modifiedTime, sessionHasFolder } from './engine/ahp/protocol';
import { sessionListFingerprint } from './engine/ahp/sessionState';
import type { ActorChatRequest } from './engine/ahp/messagePath';
import { createActorMessageTools } from './engine/sessions/actorMessageTools';
import { createAnnouncer } from './engine/sessions/actorAnnouncements';
import { openActorChat } from './engine/sessions/openActorChat';
import { resetActorSession } from './engine/sessions/resetActorSession';
import { ResourceStore } from './engine/resources/resourceStore';
import { createResourceTools } from './engine/resources/resourceTools';
import { ResourceTreeProvider, type ResourceTreeNode } from './apps/session/resourceTreeProvider';
import * as workspaceRegistry from './engine/core/workspaceRegistry';

let ahpClient: AhpClient | undefined;

// Substitution helper for the start-up instruction (SPEC_ACTOR_INITPROMPT)
function applyTemplate(template: string, vars: Record<string, string>): string {
    return template.replace(/\$\{(\w+)\}/g, (m, k) => (k in vars ? vars[k] : m));
}

export function registerActorProvisioning(
    context: vscode.ExtensionContext,
    engine: Pick<JarvisEngine, 'provisionModuleAssets'>,
    resourcesEnabled: boolean,
    log: Pick<vscode.LogOutputChannel, 'warn'>,
): void {
    const instructions = [
        ['kernel', 'jarvis-actor.kernel.instructions.md'],
        ['memory', 'jarvis-actor.memory.instructions.md'],
        ['authoring', 'jarvis-actor.authoring.instructions.md'],
        ['resources', 'jarvis-actor.resources.instructions.md'],
    ] as const;
    const assets = [...instructions, ['buildingActorSkills', 'jarvis-actor-building-actor-skills']] as const;
    const readSettings = (): Map<string, boolean> => {
        const settings = vscode.workspace.getConfiguration('jarvis.actor.provision');
        return new Map(assets.map(([key]) => [key, settings.get<boolean>(key, true) !== false]));
    };
    let settings = readSettings();
    const provision = (notifyUnownedAssets: readonly string[] = []): void => {
        const excludeInstructions = instructions
            .filter(([key]) => !settings.get(key) || (key === 'resources' && !resourcesEnabled))
            .map(([, filename]) => filename);
        const excludeSkills = !settings.get('buildingActorSkills')
            ? ['jarvis-actor-building-actor-skills'] : [];
        void engine.provisionModuleAssets(context, {
            namespace: 'jarvis-actor',
            instructionsSourceDir: context.asAbsolutePath('assets/instructions'),
            skillsSourceDir: context.asAbsolutePath('assets/skills'),
            enabled: vscode.workspace.getConfiguration('jarvis.actor').get<boolean>('autoProvision', true),
            excludeInstructions,
            excludeSkills,
            notifyUnownedAssets,
        }).catch(err => log.warn(`[AssetProvisioning] Actor provisioning failed: ${err instanceof Error ? err.message : err}`));
    };
    provision();
    context.subscriptions.push(vscode.workspace.onDidChangeConfiguration(event => {
        if (event.affectsConfiguration('jarvis.actor.autoProvision') || event.affectsConfiguration('jarvis.actor.provision')) {
            const next = readSettings();
            const changed = assets.filter(([key]) => settings.get(key) !== next.get(key)).map(([, name]) => name);
            settings = next;
            provision(changed);
        }
    }));
}

export function registerCentralProvisioning(
    context: vscode.ExtensionContext,
    engine: Pick<JarvisEngine, 'reprovisionAll'>,
    log: Pick<vscode.LogOutputChannel, 'warn'>,
): void {
    let previous = readAssetProvisioningOverrides();
    context.subscriptions.push(vscode.workspace.onDidChangeConfiguration(event => {
        if (!event.affectsConfiguration('jarvis.provisioning.assets')) { return; }
        const next = readAssetProvisioningOverrides();
        const changed = [...new Set([...Object.keys(previous), ...Object.keys(next)])]
            .filter(key => previous[key] !== next[key]);
        previous = next;
        void engine.reprovisionAll(changed).catch(err =>
            log.warn(`[AssetProvisioning] Re-provisioning failed: ${err instanceof Error ? err.message : err}`));
    }));
}

export function activate(context: vscode.ExtensionContext): JarvisCoreApi {
    const cfg = vscode.workspace.getConfiguration('jarvis');

    // Message store directory via fixed .jarvis/ directory (SPEC_CFG_PATHRESOLVER); empty without a workspace
    function resolveMessagesPath(): string {
        return configPaths.getMessagesDir() ?? '';
    }
    const messagesLogging = (): boolean => vscode.workspace.getConfiguration('jarvis').get<boolean>('messages.logging', true);
    const resourcesEnabled = cfg.get<boolean>('resources.enabled', true);

    let actorScanner: ActorScanner;
    const messageProvider = new MessageTreeProvider(
        resolveMessagesPath,
        () => actorScanner.actors.flatMap(actor => actor.address ? [actor.address] : []),
    );

    // Implementation: SPEC_DEV_LOGCHANNEL
    const log = vscode.window.createOutputChannel('Jarvis', { log: true });
    context.subscriptions.push(log);
    setIgnoreManagerLogger(log);
    setAssetProvisioningLogger(log);
    setActorAgentLogger(log);
    void registerJarvisYamlSchemaContributor(context.extensionUri, log);
    const resourceStore = resourcesEnabled ? new ResourceStore({
        statePath: configPaths.getResourcesPath() ?? '',
        logsDir: configPaths.getResourceLogsDir() ?? '',
        log: line => log.info(line),
        onPromote: promotion => {
            const messagesDir = resolveMessagesPath();
            const alreadyPublished = [...readQueue(messagesDir), ...readArchive(messagesDir)]
                .some(message => message.resourceWakeUpId === promotion.wakeUpId);
            if (alreadyPublished) { return; }
            appendMessage(
                messagesDir,
                promotion.actor,
                'Resource',
                `You now own resource "${promotion.resource}"${promotion.reason ? ` for "${promotion.reason}"` : ''}. Release it with jarvis_releaseResource when your work is committed or aborted.`,
                undefined,
                promotion.wakeUpId,
            );
            messageProvider.reload();
        },
    }) : undefined;
    const resourceProvider = resourceStore ? new ResourceTreeProvider(resourceStore) : undefined;
    if (resourceProvider) { context.subscriptions.push(resourceProvider); }
    try {
        resourceStore?.flushPendingWakeups();
    } catch (err) {
        log.warn(`[RES] pending wake-up recovery deferred: ${err instanceof Error ? err.message : err}`);
    }

    // Gitignore auto-management (SPEC_CFG_IGNOREMANAGER)
    applyGitignore();

    // Actor instructions provisioning (SPEC_MOD_ACTORRULES) registers with the engine below, like every add-on.

    // Hook files of earlier versions (SPEC_CFG_HOOKCLEANUP): removed once per activation, never blocks it.
    const workspaceRoot = configPaths.getWorkspaceRoot();
    if (workspaceRoot) {
        const legacyReminders = configPaths.getRemindersPath();
        if (legacyReminders && fs.existsSync(legacyReminders)) {
            log.warn(`[CFG] ${legacyReminders} is a legacy reminders file; reminders now use Agent Host automations and the file was left unchanged`);
        }
        removeLegacyHookFiles(workspaceRoot, log).catch(err => log.warn(`[CFG] Removal of old hook files failed: ${err instanceof Error ? err.message : err}`));
    }

    // Configuration change listener for jarvis.gitignore.autoManage (SPEC_CFG_IGNOREMANAGER AC-8)
    const gitignoreAutoManageListener = vscode.workspace.onDidChangeConfiguration(e => {
        if (!e.affectsConfiguration('jarvis.gitignore.autoManage')) { return; }
        applyGitignore();
    });
    context.subscriptions.push(gitignoreAutoManageListener);

    const DOCS_COLUMN = vscode.ViewColumn.Two;

    /** Finds an already-open tab for a file, by comparing fsPath. */
    function findFileTab(filePath: string): vscode.Tab | undefined {
        for (const group of vscode.window.tabGroups.all) {
            for (const tab of group.tabs) {
                const uri = (tab.input as { uri?: vscode.Uri } | undefined)?.uri;
                if (uri?.fsPath === filePath) { return tab; }
            }
        }
        return undefined;
    }

    /** Docs-target open (always column 2, focus-in-place if already open elsewhere). */
    async function openAtDocs(uri: vscode.Uri, options?: { preview?: boolean }): Promise<void> {
        const existing = findFileTab(uri.fsPath);
        const viewColumn = existing ? existing.group.viewColumn : DOCS_COLUMN;
        await vscode.commands.executeCommand('vscode.open', uri, {
            preview: options?.preview ?? false,
            viewColumn,
        });
    }

    // The Actor engine: JarvisEngine (public API) + ActorScanner (sole source
    // of Actor entries, SPEC_ACTOR_SCANNER) + ActorTreeProvider (SPEC_ACTOR_TREE).
    let actorTreeProvider: ActorTreeProvider | undefined;
    actorScanner = new ActorScanner(
        () => configPaths.getActorsDir() ?? '',
        () => actorTreeProvider?.refresh(),
    );
    const workingFolderOf = (actor: { worktree?: string }): string => actorWorkingFolder(configPaths.getWorkspaceRoot() ?? '', actor);
    const resourceCatalogFolders = (): string[] => {
        const root = configPaths.getWorkspaceRoot();
        return root
            ? [root, ...new Set(actorScanner.actors.filter(actor => actor.worktree).map(workingFolderOf))]
            : [];
    };
    const syncResourceCatalog = (): void => {
        if (!resourceStore) {
            resourceStoreCleanup?.removeResourceCatalog(resourceCatalogFolders());
            return;
        }
        if (resourceStore.names().length === 0 && !fs.existsSync(configPaths.getResourcesPath() ?? '')) { return; }
        resourceStore.syncResourceCatalog(resourceCatalogFolders());
    };
    const resourceStoreCleanup = resourcesEnabled ? undefined : new ResourceStore({
        statePath: configPaths.getResourcesPath() ?? '',
        logsDir: configPaths.getResourceLogsDir() ?? '',
    });
    const engine = new JarvisEngine(actorScanner);
    context.subscriptions.push({ dispose: () => engine.dispose() });
    engine.setMessaging(resolveMessagesPath, () => messageProvider.reload());
    engine.setLogger(log);

    registerActorProvisioning(context, engine, resourcesEnabled, log);
    registerCentralProvisioning(context, engine, log);

    const activity = new ActorActivity(() => actorScanner.actors.map(actor => ({ id: actor.id, name: actor.name, workingFolder: workingFolderOf(actor) })), () => actorTreeProvider?.refresh());

    actorTreeProvider = new ActorTreeProvider(
        actorScanner,
        activity,
        {
            readActorChatHistory: async (name, folder) => ahpClient?.readActorChatHistory(name, folder),
            workingFolder: workingFolderOf,
            now: () => Date.now(),
        },
        {
            showReminders: () => vscode.workspace.getConfiguration('jarvis.reminders').get<boolean>('showInActorTree', true),
            showHeartbeats: () => vscode.workspace.getConfiguration('jarvis.heartbeat').get<boolean>('showInActorTree', true),
        }
    );
    const treeProvider = actorTreeProvider;
    const sortModeKey = 'jarvis.actors.sortMode';
    const legacySortKey = 'jarvis.actors.sortByPriority';
    const storedSortMode = context.workspaceState.get<unknown>(sortModeKey);
    const legacySortMode = context.workspaceState.get<unknown>(legacySortKey);
    const restoredSortMode = actorSortMode(storedSortMode, legacySortMode);
    treeProvider.setSortMode(restoredSortMode);
    if (legacySortMode !== undefined) {
        void context.workspaceState.update(sortModeKey, restoredSortMode);
        void context.workspaceState.update(legacySortKey, undefined);
    }
    void vscode.commands.executeCommand('setContext', sortModeKey, restoredSortMode);
    context.subscriptions.push(vscode.workspace.onDidChangeConfiguration(event => {
        if (event.affectsConfiguration('jarvis.reminders.showInActorTree')
            || event.affectsConfiguration('jarvis.heartbeat.showInActorTree')) {
            treeProvider.refresh();
        }
    }));
    engine.setMarker((id, icon, priority) => treeProvider.mark(id, icon, priority));
    engine.setIndicator((id, icon, priority) => treeProvider.indicate(id, icon, priority));
    engine.setActorChildrenRegistrar(provider => treeProvider.registerChildrenProvider(provider));
    engine.setContextTagger((id, tag) => treeProvider.tagContext(id, tag));
    // Jarvis AHP client and its message path (SPEC_COM_CLIENTMODULE, SPEC_COM_TOOLS, SPEC_COM_INBOX).
    // start() returns at once, the client never blocks activation.
    const startupTextFor = (actor: { name: string; folder: string; worktree?: string }): string => {
        const rawTemplate = vscode.workspace.getConfiguration('jarvis').get<string>('agentSession.initPromptTemplate') ?? '';
        return applyTemplate(rawTemplate.trim() ? rawTemplate : DEFAULT_INIT_PROMPT, { name: actor.name, contextPath: path.join(actor.folder, 'context.md') });
    };

    /** The Actor with its agent file in place (a description is what makes the host list it), ready for its chat. */
    async function resolveActorForChat(address: string | ActorEntry): Promise<ActorChatRequest> {
        let actor: ActorEntry;
        if (typeof address === 'string') {
            const lookup = actorScanner.resolveAddress(address);
            if (lookup.status === 'ambiguous') { throw new Error(ambiguousActorMessage(address, lookup.matches)); }
            if (lookup.status === 'unknown') { throw new Error(`Actor not found: ${address}`); }
            actor = lookup.actor;
        } else {
            actor = address;
        }
        const workingFolder = workingFolderOf(actor);
        // The folder of a worktree is tested only when a chat is opened, a message delivered or the agent maintained (SPEC_ACTOR_WORKTREE).
        if (actor.worktree && !fs.existsSync(workingFolder)) {
            const text = `The worktree folder of Actor "${actor.address ?? actor.name}" does not exist: ${workingFolder}`;
            void vscode.window.showErrorMessage(`Jarvis: ${text}`);
            throw new Error(text);
        }
        if (actor.worktree) { await engine.provisionWorktree(workingFolder); }
        await ensureActorAgent({ name: actor.name, folder: actor.folder, worktree: actor.worktree, summary: actor.summary });
        return { name: actor.name, address: actor.address ?? actor.name, workingFolder, startupText: startupTextFor(actor) };
    }

    // VS Code Server (remote, Codespaces) keeps the Agent Host registry in the desktop user data folder
    // of its product, not below its own server data folder (FI-2026-11-18).
    function desktopRegistryDirs(): string[] {
        let nameShort: string | undefined;
        try {
            nameShort = JSON.parse(fs.readFileSync(path.join(vscode.env.appRoot, 'product.json'), 'utf8')).nameShort;
        } catch { /* fall back to the application name */ }
        nameShort ??= vscode.env.appName.includes('Insiders') ? 'Code - Insiders' : 'Code';
        const dir = desktopUserDataDir(nameShort);
        return dir ? [dir] : [];
    }

    const userDataDir = userDataDirFromGlobalStorage(context.globalStorageUri.fsPath);
    const ahpWorkspace = configPaths.getWorkspaceRoot();

    // Local workspace registry (SPEC_MSG_WSREGISTRY): a root workspace registers and keeps a heartbeat; a linked Git worktree does not.
    setMessageStoreLogger(text => log.warn(`[MSG] ${text}`));
    const registryFacts = (): workspaceRegistry.WorkspaceFacts => ({
        rootPath: ahpWorkspace!,
        actorsFolder: configPaths.getActorsDir() ?? path.join(ahpWorkspace!, '.jarvis', 'actors'),
        messagesDir: resolveMessagesPath(),
    });
    if (ahpWorkspace && !workspaceRegistry.isGitWorktree(ahpWorkspace)) {
        const stopHeartbeat = workspaceRegistry.startWorkspaceHeartbeat(registryFacts, undefined, err => log.warn(`[MSG] workspace registry: ${err instanceof Error ? err.message : err}`));
        context.subscriptions.push({ dispose: stopHeartbeat });
    }
    const crossWorkspace = {
        self: () => ahpWorkspace ? workspaceRegistry.listWorkspaces().find(e => e.id === workspaceRegistry.workspaceId(ahpWorkspace)) : undefined,
        list: () => workspaceRegistry.listWorkspaces(),
        resolve: (token: string) => workspaceRegistry.resolveWorkspace(token),
        scanActors: async (actorsFolder: string) => {
            const scanner = new ActorScanner(() => actorsFolder, () => undefined, () => undefined);
            await scanner.rescan();
            scanner.dispose();
            return scanner;
        },
        appendMessage: (messagesDir: string, destination: string, sender: string, text: string) => appendMessageRecord(messagesDir, destination, sender, text),
        archiveMessage: (destination: string, sender: string, text: string, timestamp: string) => {
            archiveMessage(resolveMessagesPath(), destination, sender, text, timestamp);
        },
        messagesLogging,
    };

    if (userDataDir) {
        ahpClient = new AhpClient({
            userDataDir,
            fallbackUserDataDirs: desktopRegistryDirs(),
            clientVersion: context.extension.packageJSON.version,
            automationsWorkspace: ahpWorkspace,
            log: (severity, text) => log[severity](`[AHP] ${text}`),
            messagePath: ahpWorkspace ? {
                actors: () => actorScanner.actors.map(a => ({
                    name: a.name,
                    address: a.address,
                    workingFolder: workingFolderOf(a),
                })),
                deliveryMode: () => vscode.workspace.getConfiguration('jarvis').get<'queued' | 'steering'>('messages.deliveryMode', 'queued'),
                sessionConfig: () => {
                    const cfg = vscode.workspace.getConfiguration('jarvis.actors');
                    return {
                        autoApprove: cfg.get<boolean>('autoApprove', false),
                        sandboxOff: cfg.get<boolean>('sandboxOff', false),
                    };
                },
                formatSender: (sender, receiverAddress) => {
                    const receiver = actorScanner.actors.find(actor => actor.address === receiverAddress);
                    return actorScanner.relativeAddress(sender, receiver?.worktree);
                },
                onBatchConsumed: ids => {
                    consumeMessages(resolveMessagesPath(), ids, messagesLogging());
                    messageProvider.reload();
                },
                lookupBatchIds: batchId => lookupBatchIds(resolveMessagesPath(), batchId),
                hasArchivedBatchId: batchId => hasArchivedBatchId(resolveMessagesPath(), batchId),
                lookupPendingMessages: (actorName, workingFolder) => {
                    const actor = actorScanner.actors.find(entry =>
                        entry.name === actorName && workingFolder === workingFolderOf(entry));
                    return actor?.address
                        ? readQueue(resolveMessagesPath()).filter(message =>
                            message.destination === actor.address
                            && typeof message.batchId === 'string'
                            && message.batchId.length > 0)
                        : [];
                },
                tools: [...createActorMessageTools({
                    scanner: actorScanner,
                    appendMessage: (destination, sender, text) => appendMessage(resolveMessagesPath(), destination, sender, text),
                    ensureChat: async actor => (await ahpClient!.ensureActorChat(await resolveActorForChat(actor))).session,
                    changed: () => messageProvider.reload(),
                    log: text => log.info(`[MSG] ${text}`),
                    workspaces: crossWorkspace,
                }), ...(resourceStore ? createResourceTools({
                    scanner: actorScanner,
                    store: resourceStore,
                    messagesChanged: () => messageProvider.reload(),
                    resourcesChanged: () => resourceProvider!.reload(),
                    syncCatalog: syncResourceCatalog,
                }) : [])],
            } : undefined,
        });
        actorTreeProvider.setAutomations(ahpClient.automations);
        let lastSessionsFingerprint: string | undefined;
        context.subscriptions.push(
            { dispose: () => ahpClient?.dispose() },
            { dispose: ahpClient.onChatErrorState((session, failed) => activity.setSessionFailed(session, failed)) },
            { dispose: ahpClient.onSessionsChanged(sessions => {
                activity.update(sessions);
                for (const session of sessions) {
                    if (!session.resource || !session.title || activityForStatus(session.status ?? 0) !== 'idle') { continue; }
                    const owners = actorScanner.actors.filter(a => a.name === session.title && sessionHasFolder(session, workingFolderOf(a)));
                    if (owners.length !== 1) { continue; }
                    void ahpClient?.checkSessionLastTurnError(session.resource, modifiedTime(session));
                }
                const nextFingerprint = sessionListFingerprint(sessions);
                if (nextFingerprint !== lastSessionsFingerprint) {
                    lastSessionsFingerprint = nextFingerprint;
                    void ahpClient?.publishTools();
                }
            }) },
            actorScanner.onDidScan(() => { void ahpClient?.publishTools(); }),
        );
        ahpClient.start();
        context.subscriptions.push({
            dispose: ahpClient.onToolCallComplete(chat => treeProvider.refreshChat(chat)),
        });
        context.subscriptions.push({
            dispose: ahpClient.automations.onCompleted(entry => {
                const config = vscode.workspace.getConfiguration('jarvis.messages');
                try {
                    archiveCompletedAutomation(entry, {
                        messagesLogging: () => config.get<boolean>('logging', true),
                        logReminders: () => config.get<boolean>('logReminders', true),
                        logHeartbeats: () => config.get<boolean>('logHeartbeats', true),
                        archive: (destination, sender, text, timestamp, dedupeKey) =>
                            archiveMessage(resolveMessagesPath(), destination, sender, text, timestamp, dedupeKey),
                    });
                } catch (error) {
                    log.warn(`[MSG] Cannot archive completed automation ${entry.id}: ${error instanceof Error ? error.message : error}`);
                }
                if (entry.kind === 'reminder') {
                    void ahpClient!.automations.remove(entry.resource)
                        .catch(error => log.warn(`[MSG] Cannot remove completed reminder ${entry.id}: ${error instanceof Error ? error.message : error}`));
                }
            }),
        });
        context.subscriptions.push({
            dispose: ahpClient.onUserPrompt(event => {
                const config = vscode.workspace.getConfiguration('jarvis.messages');
                if (!config.get<boolean>('logging', true)
                    || !config.get<boolean>('logUserPrompts', true)) {
                    return;
                }
                try {
                    archiveMessage(
                        resolveMessagesPath(),
                        event.actor,
                        'User',
                        config.get<boolean>('logUserPromptContent', false) ? event.text : '',
                        event.timestamp,
                        event.turnId ? `turn:${event.chat}:${event.turnId}` : undefined
                    );
                } catch (error) {
                    log.warn(`[MSG] Cannot archive User prompt: ${error instanceof Error ? error.message : error}`);
                }
            }),
        });
    } else {
        log.warn(`[AHP] client not started: cannot derive the user data folder from ${context.globalStorageUri.fsPath}`);
    }
    context.subscriptions.push(actorScanner.onDidScan(() => {
        activity.refresh();
        messageProvider.reload();
        syncResourceCatalog();
    }));

    const announcer = createAnnouncer({
        readQueue: () => readQueue(resolveMessagesPath()),
        markNotified: (ids, batchId) => markNotified(resolveMessagesPath(), ids, batchId),
        autoDelivery: () => {
            const paused = new Set(readDeliveryPaused(configPaths.getDeliveryPausedPath()));
            return actorScanner.actors.flatMap(actor => actor.address && !paused.has(actor.address) ? [actor.address] : []);
        },
        isAutoDeliveryEnabled: actorName => !readDeliveryPaused(configPaths.getDeliveryPausedPath()).includes(actorName),
        announce: async (actorName, messages, allPending, options) => {
            const actor = await resolveActorForChat(actorName);
            const delivered = await ahpClient!.deliverMessages(actor, messages, allPending, options);
            return { batchId: delivered.batchId, messageIds: delivered.messageIds };
        },
        changed: () => messageProvider.reload(),
        log: (severity, text) => log[severity](`[MSG] ${text}`),
    });

    async function deliverViaAhp(destination: string): Promise<void> {
        if (!ahpClient?.isConnected()) {
            void vscode.window.showInformationMessage('Jarvis: Not connected to the Agent Host; messages remain in the inbox.');
            return;
        }
        try {
            await announcer.deliver(destination);
        } catch (err) {
            void vscode.window.showWarningMessage(`Jarvis: Could not announce the messages to "${destination}": ${err instanceof Error ? err.message : err}`);
        }
    }

    // Inbox watcher (SPEC_COM_INBOX): the Messages view follows the inbox, and an Actor with automatic delivery is told when a message arrives.
    const inboxDirectory = configPaths.getInboxDir();
    if (inboxDirectory) {
        migrateLegacyMessageStore(resolveMessagesPath());
        const inboxWatcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(inboxDirectory, '*.json'));
        const onInboxArrival = (): void => {
            messageProvider.reload();
            if (ahpClient?.isConnected()) { void announcer.runAuto(); }
        };
        context.subscriptions.push(
            inboxWatcher,
            inboxWatcher.onDidChange(onInboxArrival),
            inboxWatcher.onDidCreate(onInboxArrival),
            inboxWatcher.onDidDelete(() => messageProvider.reload()),
        );
        // Messages queued while this workspace was closed are announced once, when the client first connects.
        let startupChecked = false;
        const stopStartupCheck = ahpClient?.onSessionsChanged(() => {
            if (startupChecked || !ahpClient?.isConnected()) { return; }
            startupChecked = true;
            void announcer.runAuto();
        });
        if (stopStartupCheck) { context.subscriptions.push({ dispose: stopStartupCheck }); }
    }

    const actorsView = vscode.window.createTreeView('jarvisActors', {
        treeDataProvider: actorTreeProvider,
        showCollapseAll: true,
    });
    actorsView.onDidExpandElement(event => {
        if (event.element.kind === 'actor') { treeProvider.actorExpanded(event.element, true); }
    }, undefined, context.subscriptions);
    actorsView.onDidCollapseElement(event => {
        if (event.element.kind === 'actor') { treeProvider.actorExpanded(event.element, false); }
    }, undefined, context.subscriptions);
    const firstFolder = vscode.workspace.workspaceFolders?.[0];
    if (firstFolder) {
        actorsView.title = `${firstFolder.name} Actors`;
    }
    context.subscriptions.push(actorsView, actorTreeProvider);
    const resourcesView = resourceProvider
        ? vscode.window.createTreeView('jarvisResources', { treeDataProvider: resourceProvider, showCollapseAll: true })
        : undefined;
    if (resourcesView) { context.subscriptions.push(resourcesView); }
    const resourcesPath = configPaths.getResourcesPath();
    if (resourceProvider && resourcesPath) {
        const watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(path.dirname(resourcesPath), path.basename(resourcesPath)));
        context.subscriptions.push(
            watcher,
            watcher.onDidCreate(() => resourceProvider!.reload()),
            watcher.onDidChange(() => resourceProvider!.reload()),
            watcher.onDidDelete(() => resourceProvider!.reload()),
        );
    }

    let heartbeatController: HeartbeatController | undefined;
    let heartbeatTreeProvider: HeartbeatTreeProvider | undefined;
    let heartbeatOptions: HeartbeatOptions | undefined;

    // Trigger initial scan, then start the scanner-owned rescan timer
    // (SPEC_ACTOR_SCANNER — replaces the old heartbeat-job-based Rescan).
    void actorScanner.rescan();
    function syncScannerTimer(): void {
        const interval = vscode.workspace.getConfiguration('jarvis').get<number>('scanInterval', 2);
        actorScanner.startTimer(interval);
    }
    syncScannerTimer();

    if (cfg.get<boolean>('heartbeat.enabled', true)) {
        const legacyHeartbeat = configPaths.getHeartbeatPath();
        if (legacyHeartbeat && fs.existsSync(legacyHeartbeat)) {
            log.warn(`[CFG] ${legacyHeartbeat} is a legacy Heartbeat file; Heartbeats now use Agent Host automations and the file was left unchanged`);
        }
        if (ahpClient) {
            heartbeatOptions = {
                automations: () => ahpClient?.automations,
                resolveTarget: async actor => ahpClient!.resolveActorTarget(await resolveActorForChat(actor)),
                defaultIntervalSec: () => Math.max(
                    10,
                    vscode.workspace.getConfiguration('jarvis').get<number>('heartbeatInterval', 60)
                ),
                info: text => log.info(text),
                warn: text => log.warn(text),
            };
            heartbeatController = new HeartbeatController(heartbeatOptions);
            heartbeatTreeProvider = new HeartbeatTreeProvider(ahpClient.automations);
            const heartbeatView = vscode.window.createTreeView('jarvisHeartbeat', {
                treeDataProvider: heartbeatTreeProvider,
                showCollapseAll: true,
            });
            const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left);
            const updateStatus = (): void => {
                const entries = ahpClient!.automations.list({ kind: 'heartbeat' })
                    .filter(isScheduledHeartbeat)
                    .filter(entry => entry.enabled)
                    .sort((left, right) =>
                        Date.parse(left.nextRunAt ?? left.runAt) - Date.parse(right.nextRunAt ?? right.runAt)
                    );
                if (entries.length === 0) { status.hide(); return; }
                const next = entries[0];
                const at = new Date(next.nextRunAt ?? next.runAt)
                    .toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                status.text = `$(clock) ${heartbeatName(next)} ${at}`;
                status.show();
            };
            updateStatus();
            context.subscriptions.push(
                heartbeatController,
                heartbeatTreeProvider,
                heartbeatView,
                status,
                { dispose: ahpClient.automations.onChanged(updateStatus) },
                vscode.commands.registerCommand('jarvis.runJob', async (node: JobNode | { entry: JobNode['entry'] }) => {
                    try {
                        await heartbeatController!.runNow(node.entry);
                        void vscode.window.showInformationMessage(`Heartbeat '${heartbeatName(node.entry)}' started.`);
                    } catch (error) {
                        log.warn(`[Heartbeat] run now failed: ${error instanceof Error ? error.message : error}`);
                    }
                }),
                vscode.commands.registerCommand('jarvis.pauseHeartbeatJob', async (node: JobNode | { entry: JobNode['entry'] }) => {
                    try { await heartbeatController!.pause(node.entry); }
                    catch (error) { log.warn(`[Heartbeat] pause failed: ${error instanceof Error ? error.message : error}`); }
                }),
                vscode.commands.registerCommand('jarvis.resumeHeartbeatJob', async (node: JobNode | { entry: JobNode['entry'] }) => {
                    try { await heartbeatController!.resume(node.entry); }
                    catch (error) { log.warn(`[Heartbeat] resume failed: ${error instanceof Error ? error.message : error}`); }
                }),
                vscode.commands.registerCommand('jarvis.cancelHeartbeatJob', async (node: JobNode | { entry: JobNode['entry'] }) => {
                    try { await heartbeatController!.cancel(node.entry); }
                    catch (error) { log.warn(`[Heartbeat] cancel failed: ${error instanceof Error ? error.message : error}`); }
                }),
                vscode.commands.registerCommand('jarvis.refreshHeartbeat', () => heartbeatTreeProvider?.reload()),
            );
        }
    } else {
        log.info('[CFG] Heartbeat feature disabled');
    }

    // ------- MESSAGES feature block (SPEC_CFG_TOGGLEGUARDS) -------
    let remindersProvider: RemindersTreeProvider | undefined;

    if (cfg.get<boolean>('messages.enabled', true)) {
        const messageView = vscode.window.createTreeView('jarvisMessages', { treeDataProvider: messageProvider, showCollapseAll: true });
        context.subscriptions.push(messageView);

        if (cfg.get<boolean>('reminders.enabled', true)) {
            if (ahpClient) {
                remindersProvider = new RemindersTreeProvider(ahpClient.automations);
                context.subscriptions.push(remindersProvider);
                const remindersView = vscode.window.createTreeView('jarvisReminders', { treeDataProvider: remindersProvider, showCollapseAll: true });
                context.subscriptions.push(remindersView);
            }
        } else {
            log.info('[CFG] Reminders feature disabled');
        }
    } else {
        log.info('[CFG] Messages feature disabled');
    }

    // Automatic update check (SPEC_REL_UPDATECOMMAND)
    const autoCheck = vscode.workspace
        .getConfiguration('jarvis')
        .get<boolean>('checkForUpdates', true);
    if (autoCheck) {
        checkForUpdates(context, true, log);
    }

    // Manual update check command
    const checkForUpdatesCommand = vscode.commands.registerCommand(
        'jarvis.checkForUpdates',
        () => checkForUpdates(context, false, log)
    );

    // Release notes on update (SPEC_REL_RELEASENOTES)
    void announceIfNewVersion(context, log);

    const showReleaseNotesCommand = vscode.commands.registerCommand(
        'jarvis.showReleaseNotes',
        () => showReleaseNotes(context, log)
    );

    // Rescan command
    const rescanCommand = vscode.commands.registerCommand('jarvis.rescan', async () => {
        await actorScanner.rescan();
        log.info('[Scanner] manual rescan triggered');
    });

    // Context actions (SPEC_ACTOR_CONTEXTMENU) — generic, used by any actor
    // node or file-like node (filePath/folderPath + optional resourceUri).
    type RevealableNode =
        | ActorNode
        | { filePath: string; resourceUri?: vscode.Uri }
        | { folderPath: string; resourceUri?: vscode.Uri };
    function resolveRevealUri(node: RevealableNode): vscode.Uri {
        if ('resourceUri' in node && node.resourceUri) { return node.resourceUri; }
        if ('filePath' in node) { return vscode.Uri.file(node.filePath); }
        if ('folderPath' in node) { return vscode.Uri.file(node.folderPath); }
        const actor = actorScanner.getActor(node.id);
        return vscode.Uri.file(actor?.folder ?? '');
    }
    const revealInExplorerCommand = vscode.commands.registerCommand('jarvis.revealInExplorer', (node: RevealableNode) => {
        vscode.commands.executeCommand('revealInExplorer', resolveRevealUri(node));
    });
    const revealInOSCommand = vscode.commands.registerCommand('jarvis.revealInOS', (node: RevealableNode) => {
        vscode.commands.executeCommand('revealFileInOS', resolveRevealUri(node));
    });
    const openInTerminalCommand = vscode.commands.registerCommand('jarvis.openInTerminal', (node: RevealableNode) => {
        vscode.commands.executeCommand('openInTerminal', resolveRevealUri(node));
    });
    const openActorRecentFileWithCommand = vscode.commands.registerCommand(
        'jarvis.openActorRecentFileWith',
        (node: { filePath: string; resourceUri?: vscode.Uri }) => {
            void vscode.commands.executeCommand('vscode.openWith', node.resourceUri ?? vscode.Uri.file(node.filePath));
        },
    );

    // Play action of a Messages group (SPEC_COM_INBOX)
    const sendMessagesCommand = vscode.commands.registerCommand(
        'jarvis.sendMessages',
        async (node?: SessionGroupNode) => {
            if (!node) {
                vscode.window.showWarningMessage('Jarvis: Use the play button on a session group in the Messages tree.');
                return;
            }
            log.info(`[MSG] sendMessages: destination="${node.destination}", count=${node.children.length}`);
            await deliverViaAhp(node.destination);
            messageProvider.reload();
        }
    );

    async function openChat(name: string, create: boolean): Promise<void> {
        try {
            await openActorChat(name, create, {
                connected: () => !!ahpClient?.isConnected(),
                offline: () => { void vscode.window.showInformationMessage('Jarvis: Not connected to the Agent Host.'); },
                isActor: address => actorScanner.resolveAddress(address).status === 'found',
                find: async address => {
                    const found = actorScanner.resolveAddress(address);
                    return found.status === 'found' ? ahpClient!.findActorChat(found.actor.name, workingFolderOf(found.actor)) : undefined;
                },
                ensure: async address => (await ahpClient!.ensureActorChat(await resolveActorForChat(address))).session,
                groups: () => vscode.window.tabGroups.all.map(group => ({
                    viewColumn: group.viewColumn,
                    uris: group.tabs.map(tab => (tab.input as { uri?: vscode.Uri } | undefined)?.uri?.toString()),
                })),
                firstColumn: vscode.ViewColumn.One,
                log: text => log.info(`[OPEN] ${text}`),
                open: async (session, viewColumn) => {
                    await vscode.commands.executeCommand('vscode.open', vscode.Uri.parse(session), { viewColumn, preview: false });
                },
            });
        } catch (err) {
            void vscode.window.showWarningMessage(`Jarvis: Could not open chat for "${name}": ${err instanceof Error ? err.message : err}`);
        }
    }

    const openMessageActorChatCommand = vscode.commands.registerCommand(
        'jarvis.openMessageActorChat',
        async (node: SessionGroupNode) => {
            await openChat(node.destination, false);
        }
    );

    // Open Actor session command (SPEC_ACTOR_TREE)
    const openActorSessionCommand = vscode.commands.registerCommand(
        'jarvis.openActorSession',
        async (element: ActorNode) => {
            const entity = actorScanner.getActor(element.id);
            if (!entity) { return; }

            await openChat(entity.address ?? entity.name, true);
        }
    );

    // Delete Chat Session command (SPEC_ACTOR_SESSIONRESET)
    const resetActorSessionCommand = vscode.commands.registerCommand(
        'jarvis.resetActorSession',
        async (element: ActorNode) => {
            const entity = actorScanner.getActor(element?.id);
            if (!entity) { return; }
            const workingFolder = workingFolderOf(entity);
            const address = entity.address ?? entity.name;
            const state = activity.state(entity.id);
            try {
                await resetActorSession({ name: entity.name, busy: state === 'working' || state === 'waiting' }, {
                    connected: () => !!ahpClient?.isConnected(),
                    findSessions: () => ahpClient!.findActorChatSessions(entity.name, workingFolder),
                    confirm: async (message, detail) =>
                        await vscode.window.showWarningMessage(message, { modal: true, detail }, 'Delete Chat') === 'Delete Chat',
                    openTabs: () => vscode.window.tabGroups.all.flatMap(group => group.tabs.map(tab => ({
                        tab,
                        uri: (tab.input as { uri?: vscode.Uri } | undefined)?.uri?.toString(),
                    }))),
                    closeTab: async tab => { await vscode.window.tabGroups.close(tab as vscode.Tab); },
                    dispose: sessions => ahpClient!.disposeChatSessions(address, sessions),
                    refreshTree: () => { activity.refresh(); actorTreeProvider?.refresh(); },
                    info: text => { void vscode.window.showInformationMessage(text); },
                    error: text => { void vscode.window.showErrorMessage(text); },
                });
            } catch (err) {
                void vscode.window.showErrorMessage(`Jarvis: Could not delete the chat of "${entity.name}": ${err instanceof Error ? err.message : err}`);
            }
        }
    );

    // Delete message command
    const deleteMessageCommand = vscode.commands.registerCommand(
        'jarvis.deleteMessage',
        (node: MessageLeafNode) => {
            log.debug(`[MSG] deleteMessage: id=${node.id}`);
            deleteMessage(resolveMessagesPath(), node.id);
            messageProvider.reload();
        }
    );

    // Open message file command (SPEC_EXP_MESSAGE_OPENFILE)
    const openMessageFileCommand = vscode.commands.registerCommand(
        'jarvis.openMessageFile',
        async (node: MessageLeafNode) => {
            const messagesPath = resolveMessagesPath();
            if (!messagesPath) {
                vscode.window.showWarningMessage('Jarvis: No workspace open (cannot resolve messages path).');
                return;
            }
            // One file per message: the node's id is the file in inbox/.
            const filePath = path.join(messagesPath, 'inbox', node.id);
            try {
                const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(filePath));
                await vscode.window.showTextDocument(doc);
            } catch {
                vscode.window.showWarningMessage(`Jarvis: Cannot open message file: ${filePath}`);
            }
        }
    );

    // Open Actor file command (SPEC_ACTOR_FILES) — fail-open, no auto-creation
    const openActorFileCommand = vscode.commands.registerCommand(
        'jarvis.openActorFile',
        async (node: { filePath: string; label: string; resourceUri?: vscode.Uri }) => {
            const uri = node.resourceUri ?? vscode.Uri.file(node.filePath);
            try {
                await vscode.workspace.openTextDocument(uri); // validates existence first
                if (path.extname(node.filePath).toLowerCase() === '.md') {
                    // actor-owned-files-tree CR: broadened from the prior
                    // exact-basename ("context.md" only) check to any .md
                    // extension — REQ_ACTOR_FILES_TREE AC-6 now
                    // deliberately includes *.agent.md (previously excluded).
                    // DOCS_COLUMN passed explicitly so the preview honors the
                    // Docs (column 2) placement guarantee; markdown.showPreview
                    // reuses an already-open preview tab for the same file.
                    await vscode.commands.executeCommand('markdown.showPreview', uri, DOCS_COLUMN);
                } else {
                    // Non-.md: preview-mode (single-click tab reuse, double-click
                    // pin), still fixed to the Docs column and focus-in-place if
                    // open elsewhere (SPEC_MSG_EDITORPLACEMENT).
                    await openAtDocs(uri, { preview: true });
                }
            } catch {
                vscode.window.showWarningMessage(`Jarvis: Cannot open file: ${node.filePath}`);
            }
        }
    );

    // Copy Path / Copy Full Path (SPEC_ACTOR_CONTEXTMENU) — shared path
    // resolution helper for file-child nodes and Actor root nodes.
    type CopyPathNode =
        | ActorNode
        | { kind: 'actorFile'; filePath: string; label: string }
        | { kind: 'actorFileFolder'; folderPath: string; label: string };
    function resolveCopyPaths(node: CopyPathNode): { folder: string; full: string } {
        if (node.kind === 'actorFile') {
            return { folder: path.dirname(node.filePath), full: node.filePath };
        }
        if (node.kind === 'actorFileFolder') {
            return { folder: path.dirname(node.folderPath), full: node.folderPath };
        }
        // Actor root: node.id is the actor.yaml absolute path — the Actor's
        // own folder is its dirname; there is no separate "full path" for a
        // root node, so both resolve to the folder.
        const folder = path.dirname(node.id);
        return { folder, full: folder };
    }

    const copyPathCommand = vscode.commands.registerCommand(
        'jarvis.copyPath',
        async (node: CopyPathNode) => {
            const { folder } = resolveCopyPaths(node);
            await vscode.env.clipboard.writeText(folder);
        }
    );

    const copyFullPathCommand = vscode.commands.registerCommand(
        'jarvis.copyFullPath',
        async (node: CopyPathNode) => {
            const { full } = resolveCopyPaths(node);
            await vscode.env.clipboard.writeText(full);
        }
    );

    // Copy File Name (file-child nodes only, SPEC_ACTOR_CONTEXTMENU)
    const copyFileNameCommand = vscode.commands.registerCommand(
        'jarvis.copyFileName',
        async (node: { filePath: string }) => {
            await vscode.env.clipboard.writeText(path.basename(node.filePath));
        }
    );

    // --- Core LM tools ---

    const heartbeatToolOptions = heartbeatOptions ?? {
        automations: () => undefined,
        resolveTarget: async (actor: string) => { throw new Error(`Actor not available while Heartbeats are disabled: ${actor}`); },
        defaultIntervalSec: () => 60,
    };
    const registerJobTool = engine.registerTool(
        'jarvis_registerJob',
        'Registers or updates an Actor Heartbeat.',
        createRegisterJobHandler(heartbeatToolOptions)
    );
    const removeJobTool = engine.registerTool(
        'jarvis_removeJob',
        'Removes an Actor Heartbeat by name or id.',
        createRemoveJobHandler(heartbeatToolOptions, heartbeatController)
    );
    const listJobsTool = engine.registerTool(
        'jarvis_listJobs',
        'Returns all Actor Heartbeats.',
        createListJobsHandler(heartbeatToolOptions)
    );

    // listModels (SPEC_AUT_LISTMODELS): one list for the user (command) and for Actors (tool)
    const listModelsTool = engine.registerTool('jarvis_listModels',
        'Returns the language models an agent step of a heartbeat job can name, as { vendor, model }.',
        async (_options: vscode.LanguageModelToolInvocationOptions<unknown>, _token: vscode.CancellationToken) => {
            void _options;
            void _token;
            const models = await listAvailableModels();
            log.info(`[Models] listModels: ${models.length} model(s)`);
            return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(JSON.stringify(models))]);
        }
    );

    const listModelsCommand = vscode.commands.registerCommand('jarvis.listModels', async () => {
        const models = await listAvailableModels();
        if (models.length === 0) {
            log.info('[Models] no language model available');
        } else {
            log.info(`[Models] ${models.length} language model(s) available; an agent step names vendor and model:`);
            for (const m of models) {
                log.info(`[Models] ${formatModelEntry(m)}`);
            }
        }
        log.show(true);
    });

    const reminderToolDependencies = {
        automations: () => ahpClient?.automations,
        resolveTarget: async (session: string) => ahpClient!.resolveActorTarget(await resolveActorForChat(session)),
        info: (message: string) => log.info(message),
        now: () => new Date(),
    };

    // setReminder
    const setReminderTool = engine.registerTool('jarvis_setReminder',
        'Registers a time-scheduled reminder.',
        createSetReminderHandler(reminderToolDependencies)
    );

    // listReminders
    const listRemindersTool = engine.registerTool('jarvis_listReminders',
        'Returns all pending reminders.',
        createListRemindersHandler(reminderToolDependencies)
    );

    // cancelReminder
    const cancelReminderTool = engine.registerTool('jarvis_cancelReminder',
        'Cancels a pending reminder by id.',
        createCancelReminderHandler(reminderToolDependencies)
    );

    // createActor tool (SPEC_ACTOR_CREATETOOL) —
    // registered whenever the actors folder is resolvable; no feature gate.
    let createActorTool: vscode.Disposable | undefined;
    if (configPaths.getActorsDir() !== undefined) {
        createActorTool = engine.registerTool('jarvis_createActor',
            'Creates a Jarvis Actor (actor.yaml and context.md) under the configured actors folder. Returns created: false without changes when the Actor folder already exists.',
            createActorHandler({
                resolveActorsFolder: () => configPaths.getActorsDir(),
                appendMessage: (actorName, sender, text) => appendMessage(resolveMessagesPath(), actorName, sender, text),
                reloadMessages: () => messageProvider.reload(),
                actorScanner,
                openActorSession: async (address: string) => {
                    const found = actorScanner.resolveAddress(address);
                    const actor = found.status === 'found' ? found.actor : undefined;
                    if (actor) { await vscode.commands.executeCommand('jarvis.openActorSession', { kind: 'actor', id: actor.id }); }
                },
                openSessionOnCreate: () => vscode.workspace.getConfiguration('jarvis').get<boolean>('actors.openSessionOnCreate', true),
                listModels: () => listAvailableModels(),
                log,
            })
        );
    }

    // New Actor command (SPEC_ACTOR_CREATE)
    const newActorCommand = vscode.commands.registerCommand(
        'jarvis.newActor',
        async () => {
            const nameInput = await vscode.window.showInputBox({
                prompt: 'Actor name',
                placeHolder: 'My Actor',
                validateInput: actorNameProblem,
            });
            if (!nameInput) { return; }

            const actorsFolder = configPaths.getActorsDir();
            if (!actorsFolder) { vscode.window.showWarningMessage('Jarvis: No workspace open.'); return; }
            const name = nameInput;
            // REQ_ACTOR_CREATE AC-3: rescan and refuse a name already carried by any Actor,
            // not only an existing target folder (REQ_ACTOR_SCHEMA AC-7).
            const blockingFolder = await existingActorFolder(actorsFolder, name, actorScanner);
            if (blockingFolder) {
                vscode.window.showErrorMessage(`Jarvis: An Actor named "${name}" already exists: ${blockingFolder}`);
                return;
            }

            const summaryInput = await vscode.window.showInputBox({
                prompt: 'Description of the Actor (required)',
                placeHolder: 'Short description',
                validateInput: actorSummaryProblem,
            });
            if (summaryInput === undefined) { return; }
            const summary = summaryInput;

            // REQ_ACTOR_CREATE AC-11: "No model" first, then the catalog; the picker is the model check.
            let catalog: { vendor: string; model: string }[] = [];
            try {
                catalog = await listAvailableModels();
            } catch (err) {
                log.warn(`[ACTOR] newActor: model catalog not available, offering "No model" only: ${err}`);
            }
            const pick = await vscode.window.showQuickPick(
                [
                    { label: 'No model', model: undefined as string | undefined },
                    ...catalog.map(entry => ({ label: entry.model, description: entry.vendor, model: entry.model as string | undefined })),
                ],
                { placeHolder: 'Language model of the Actor\'s agent (optional)' },
            );
            if (!pick) { return; }

            const targetPath = await writeActorFiles(actorsFolder, { name, summary });
            await ensureActorAgent({ name, folder: targetPath, summary, model: pick.model });

            await actorScanner.rescan();
            log.info(`[ACTOR] newActor: created "${name}" at ${targetPath}`);

            const openOnCreate = vscode.workspace.getConfiguration('jarvis').get<boolean>('actors.openSessionOnCreate', true);
            if (openOnCreate) {
                const actor = actorScanner.resolveName(name);
                if (actor.status === 'found') {
                    await vscode.commands.executeCommand('jarvis.openActorSession', { kind: 'actor', id: actor.actor.id });
                }
            }
        }
    );
    context.subscriptions.push(newActorCommand);

    const pauseDeliveryCommand = vscode.commands.registerCommand('jarvis.pauseDelivery', (node?: SessionGroupNode) => {
        if (!node) { return; }
        pauseDelivery(configPaths.getDeliveryPausedPath(), node.destination);
        messageProvider.reload();
    });
    const resumeDeliveryCommand = vscode.commands.registerCommand('jarvis.resumeDelivery', (node?: SessionGroupNode) => {
        if (!node) { return; }
        resumeDelivery(configPaths.getDeliveryPausedPath(), node.destination);
        messageProvider.reload();
        if (ahpClient?.isConnected()) { void announcer.runAuto(); }
    });
    const filterMessagesPendingOnCommand = vscode.commands.registerCommand('jarvis.filterMessagesPendingOn', () => {
        messageProvider.setFilterPending(true);
        void vscode.commands.executeCommand('setContext', 'jarvis.messages.filterPending', true);
    });
    const filterMessagesPendingOffCommand = vscode.commands.registerCommand('jarvis.filterMessagesPendingOff', () => {
        messageProvider.setFilterPending(false);
        void vscode.commands.executeCommand('setContext', 'jarvis.messages.filterPending', false);
    });
    const setActorSortMode = (mode: ActorSortMode): void => {
        treeProvider.setSortMode(mode);
        void context.workspaceState.update(sortModeKey, mode);
        void vscode.commands.executeCommand('setContext', sortModeKey, mode);
    };
    const sortActorsPriorityAlphaCommand = vscode.commands.registerCommand(
        'jarvis.sortActorsPriorityAlpha',
        () => setActorSortMode('priority-alpha'),
    );
    const sortActorsPriorityRecentCommand = vscode.commands.registerCommand(
        'jarvis.sortActorsPriorityRecent',
        () => setActorSortMode('priority-recent'),
    );
    const sortActorsAlphabeticalCommand = vscode.commands.registerCommand(
        'jarvis.sortActorsAlphabetical',
        () => setActorSortMode('alphabetical'),
    );
    context.subscriptions.push(
        sortActorsPriorityAlphaCommand,
        sortActorsPriorityRecentCommand,
        sortActorsAlphabeticalCommand,
    );
    void vscode.commands.executeCommand('setContext', 'jarvis.messages.filterPending', false);
    const forceReleaseResourceCommand = resourcesEnabled ? vscode.commands.registerCommand(
        'jarvis.forceReleaseResource',
        (node?: ResourceTreeNode) => {
            if (node?.kind !== 'resource') { return; }
            try {
                const result = resourceStore!.forceRelease('User', node.name);
                if (result.wakeUpsDelivered) { messageProvider.reload(); }
            } catch (err) {
                void vscode.window.showWarningMessage(`Jarvis: Could not force-release "${node.name}": ${err instanceof Error ? err.message : err}`);
            } finally {
                resourceProvider!.reload();
            }
        },
    ) : undefined;
    const removeResourceWaiterCommand = resourcesEnabled ? vscode.commands.registerCommand(
        'jarvis.removeResourceWaiter',
        (node?: ResourceTreeNode) => {
            if (node?.kind !== 'waiter') { return; }
            resourceStore!.removeFromQueue('User', node.resource, node.actor);
            resourceProvider!.reload();
        },
    ) : undefined;

    // cancelReminder tree command
    const cancelReminderCommand = vscode.commands.registerCommand('jarvis.cancelReminder', async (node?: ReminderNode | { kind: 'actorAutomationItem'; entry: { id: string } }) => {
        if (!node || (node.kind !== 'reminder' && node.kind !== 'actorAutomationItem')) { return; }
        try {
            const id = node.kind === 'reminder' ? node.reminder.id : node.entry.id;
            const removed = await ahpClient?.automations.remove(id);
            log.info(`[MSG] cancelReminder(tree): id="${id}", removed=${removed}`);
        } catch (error) {
            log.warn(`[MSG] cancelReminder(tree) failed: ${error instanceof Error ? error.message : error}`);
        }
    });



    const pollInterval = setInterval(async () => {
        void resolveMessagesPath();
        if (ahpClient?.isConnected()) {
            void announcer.runAuto();
        }

    }, 5000);

    context.subscriptions.push(
        rescanCommand,
        revealInExplorerCommand,
        revealInOSCommand,
        openInTerminalCommand,
        openActorRecentFileWithCommand,
        sendMessagesCommand,
        openMessageActorChatCommand,
        deleteMessageCommand,
        openMessageFileCommand,
        openActorFileCommand,
        copyPathCommand,
        copyFullPathCommand,
        copyFileNameCommand,
        openActorSessionCommand,
        resetActorSessionCommand,
        checkForUpdatesCommand,
        showReleaseNotesCommand,
        ...(createActorTool ? [createActorTool] : []),
        registerJobTool,
        removeJobTool,
        listJobsTool,
        listModelsTool,
        listModelsCommand,
        setReminderTool,
        listRemindersTool,
        cancelReminderTool,
        cancelReminderCommand,
        pauseDeliveryCommand,
        resumeDeliveryCommand,
        filterMessagesPendingOnCommand,
        filterMessagesPendingOffCommand,
        ...(forceReleaseResourceCommand ? [forceReleaseResourceCommand] : []),
        ...(removeResourceWaiterCommand ? [removeResourceWaiterCommand] : []),
        { dispose: () => clearInterval(pollInterval) },
        vscode.workspace.onDidChangeConfiguration(e => {
            if (e.affectsConfiguration('jarvis.scanInterval')) { syncScannerTimer(); }
            if (e.affectsConfiguration('jarvis.actors.folder')) {
                void actorScanner.rescan();
            }
        }),
    );

    // SPEC_ENG_API AC-1: activate() returns the JarvisCoreApi
    return engine as JarvisCoreApi;
}

export function deactivate() {
    // SPEC_COM_CLIENTMODULE: deactivate ends the AHP client (idempotent; the subscription disposal calls it too)
    ahpClient?.dispose();
}
