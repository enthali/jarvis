// Implementation: SPEC_MOD_REC_PKG, SPEC_REC_SETTINGS, SPEC_REC_BUTTON, SPEC_REC_STATUSBAR — Recorder activation
// Requirements: REQ_MOD_ADDONS, REQ_REC_ENABLE, REQ_REC_BUTTON, REQ_REC_STATUSBAR

import * as fs from 'fs';
import * as path from 'path';
import * as vscode from 'vscode';
import type { JarvisActor, JarvisCoreApi } from 'jarvis-core';
import { PowerShellCapture } from './capture';
import { ComponentManifest, ensureComponents, isComplete } from './components';
import { WorkerEngine } from './engine';
import { LiveView } from './liveView';
import { PendingNotification, PendingNotificationDispatcher, PendingNotificationStore } from './pendingNotifications';
import { formatElapsed, RecordingSession, SessionPorts } from './session';
import { TranscriptFile } from './transcriptFile';

const LEGACY_JOB = 'Jarvis: Check Transcripts';
const MODEL_MARKER = path.join('Microsoft', 'nemotron-3.5-asr-streaming-0.6b-generic-cpu-3', 'v3', 'genai_config.json');

let session: RecordingSession | undefined;

/** VS Code's dictation cache: three directories above this extension's global storage (SPEC_REC_COMPONENTS). */
export function dictationModelDir(globalStoragePath: string): string {
    return path.resolve(globalStoragePath, '..', '..', '..', 'chatDictationModels');
}

export const MODEL_MISSING_MESSAGE =
    "The speech model was not found. Use VS Code's voice dictation once, or import the model with " +
    "'Chat: Install Dictation Model from Local Package...', then try again. " +
    'This works only with the local dictation model, not with the cloud model.';

export function activate(context: vscode.ExtensionContext): void {
    const log = vscode.window.createOutputChannel('Jarvis Recorder', { log: true });
    const api = vscode.extensions.getExtension<JarvisCoreApi>('enthali.jarvis-core')?.exports;
    if (!api || api.version !== 2) {
        log.warn('[Recorder] Core API not available or version mismatch — deactivating.');
        return;
    }

    // The earlier recorder left a persistent heartbeat job behind (SPEC_REC_SETTINGS).
    // Keep the v2 cleanup call: Core makes unregisterJob an intentional no-op after retiring local Heartbeats.
    void Promise.resolve(api.unregisterJob(LEGACY_JOB)).catch(err => log.warn(`[Recorder] legacy job cleanup failed: ${err}`));

    const manifest = JSON.parse(fs.readFileSync(path.join(context.extensionPath, 'resources', 'components.json'), 'utf8')) as ComponentManifest;
    const storage = context.globalStorageUri.fsPath;
    const sdkDir = path.join(storage, 'foundry-local', manifest.sdkVersion);
    const modelDir = dictationModelDir(storage);
    const scriptPath = path.join(context.extensionPath, 'resources', 'capture.ps1');
    const workerPath = path.join(__dirname, 'engineWorker.js');
    const pendingStore = new PendingNotificationStore({
        load: () => context.workspaceState.get<PendingNotification[]>('jarvis.recorder.pendingNotifications', []),
        save: entries => Promise.resolve(context.workspaceState.update('jarvis.recorder.pendingNotifications', entries)),
    });

    const ports: SessionPorts = {
        isEnabled: () => vscode.workspace.getConfiguration('jarvis').get<boolean>('recording.enabled', false),
        isDeferred: () => vscode.workspace.getConfiguration('jarvis').get<boolean>('recording.deferNotification', false),
        platform: process.platform,
        ensureComponents: async () => {
            if (!fs.existsSync(path.join(modelDir, MODEL_MARKER))) { throw new Error(MODEL_MISSING_MESSAGE); }
            if (isComplete(manifest, sdkDir)) { return; }
            await vscode.window.withProgress(
                { location: vscode.ProgressLocation.Notification, title: 'Jarvis Recorder: preparing speech recognition (one-time download, about 230 MB)' },
                async progress => {
                    let reported = 0;
                    fs.mkdirSync(sdkDir, { recursive: true });
                    await ensureComponents({
                        manifest,
                        targetDir: sdkDir,
                        onProgress: (done, total) => {
                            const mb = Math.floor(done / 1e6);
                            if (mb > reported) {
                                progress.report({ message: `${mb} of ${Math.round(total / 1e6)} MB`, increment: (mb - reported) * 100 / Math.max(1, total / 1e6) });
                                reported = mb;
                            }
                        },
                    });
                });
        },
        createEngine: () => new WorkerEngine({ workerPath, sdkDir, modelDir }),
        createCapture: () => new PowerShellCapture(scriptPath),
        withStartProgress: (title, work) => Promise.resolve(vscode.window.withProgress({ location: vscode.ProgressLocation.Window, title }, work)),
        createTranscript: (folder, startedAt) => TranscriptFile.create(folder, startedAt),
        info: m => { void vscode.window.showInformationMessage(m); },
        warn: m => { void vscode.window.showWarningMessage(m); },
        error: m => { void vscode.window.showErrorMessage(m); },
        setRunning: running => { void vscode.commands.executeCommand('setContext', 'jarvis.recordingRunning', running); },
        markActor: actorId => {
            if (typeof api.markActor !== 'function') { return () => undefined; }
            const mark = api.markActor(actorId, new vscode.ThemeIcon('circle-filled', new vscode.ThemeColor('charts.red')));
            return () => mark.dispose();
        },
        send: (actorName, text) => api.sendMessage(actorName, 'Recorder', text),
        addPending: entry => pendingStore.add(entry),
        log: m => log.info(m),
        now: () => Date.now(),
    };

    const rec = new RecordingSession(ports);
    session = rec;
    const dispatcher = new PendingNotificationDispatcher(
        pendingStore,
        () => api.listActors(),
        fs.existsSync,
        (destination, sender, text) => api.sendMessage(destination, sender, text),
    );
    const notifyPending = async (id: string): Promise<void> => {
        const result = await dispatcher.notify(id);
        if (result.kind === 'skipped') { return; }
        if (result.kind === 'send-failed') {
            const dismiss = await vscode.window.showWarningMessage(
                `Cannot notify ${result.entry.actorName} for ${path.basename(result.entry.transcriptPath)}: ${result.reason}.`,
                'Dismiss pending entry',
            );
            if (dismiss === 'Dismiss pending entry') { await pendingStore.remove(id); }
        } else if (result.kind === 'cleanup-failed') {
            const retry = await vscode.window.showWarningMessage(
                `The message for ${result.entry.actorName} / ${path.basename(result.entry.transcriptPath)} was sent, but the pending entry could not be removed: ${result.reason}.`,
                'Retry cleanup',
            );
            if (retry === 'Retry cleanup') { await notifyPending(id); }
        }
    };
    const view = new LiveView(
        rec,
        pendingStore,
        notifyPending,
        transcriptPath => actorNameForTranscript(transcriptPath, api.listActors()),
    );

    const statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 10);
    statusBar.command = 'jarvis.showRecording';
    statusBar.tooltip = 'Show the running recording';
    const refreshStatusBar = (): void => {
        if (!rec.isActive || !rec.actor) { statusBar.hide(); return; }
        const suffix = rec.state === 'finishing' ? ' · finishing' : '';
        statusBar.text = `🔴 ${rec.actor.name} — ${formatElapsed(rec.elapsedMs())}${suffix}`;
        statusBar.show();
    };
    const changeSub = rec.onDidChange(refreshStatusBar);
    const pendingStatusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 9);
    pendingStatusBar.command = 'jarvis.notifyPendingRecording';
    const refreshPending = (): void => {
        const count = pendingStore.count;
        void vscode.commands.executeCommand('setContext', 'jarvis.recordingPending', count > 0);
        if (count === 0) { pendingStatusBar.hide(); return; }
        pendingStatusBar.text = `$(bell) Recorder: ${count} pending`;
        pendingStatusBar.tooltip = `Jarvis Recorder pending notifications: ${count}. Open the pending overview to notify or view transcripts.`;
        pendingStatusBar.show();
    };
    const pendingSub = pendingStore.onDidChange(refreshPending);

    const startCommand = vscode.commands.registerCommand('jarvis.startRecording', async (node?: { kind: 'actor'; id: string }) => {
        const actors = api.listActors();
        const actor = node ? actors.find(a => a.id === node.id) : await pickActor(actors);
        if (!actor) { return; }
        await rec.start({ id: actor.id, name: actor.name, address: actor.address, folder: actor.folder });
    });
    const showCommand = vscode.commands.registerCommand('jarvis.showRecording', () => view.show());
    const notifyCommand = vscode.commands.registerCommand('jarvis.notifyPendingRecording', async (id?: string) => {
        if (id) { await notifyPending(id); return; }
        const entries = pendingStore.all();
        if (entries.length === 0) {
            void vscode.window.showInformationMessage('No pending recording notifications.');
            return;
        }
        await openNotifyOverview(entries, pendingStore, dispatcher, view);
    });
    const openTranscriptCommand = vscode.commands.registerCommand(
        'jarvis.openTranscriptInRecorder',
        async (target?: vscode.Uri | string | { filePath: string }) => {
            const filePath = target ? targetPath(target) : await pickTranscript(api.listActors(), pendingStore);
            if (!filePath) { return; }
            await view.openFinished(filePath);
        },
    );
    refreshPending();

    context.subscriptions.push(
        log, statusBar, pendingStatusBar, startCommand, showCommand, notifyCommand, openTranscriptCommand, view,
        { dispose: () => { changeSub.dispose(); pendingSub.dispose(); pendingStore.dispose(); rec.dispose(); } },
    );
}

interface NotifyPickItem extends vscode.QuickPickItem {
    all?: boolean;
    entry?: PendingNotification;
}

const OPEN_PENDING: vscode.QuickInputButton = {
    iconPath: new vscode.ThemeIcon('open-preview'),
    tooltip: 'Open in Recorder View',
};

export async function openNotifyOverview(
    entries: PendingNotification[],
    store: PendingNotificationStore,
    dispatcher: PendingNotificationDispatcher,
    view: LiveView,
): Promise<void> {
    const quickPick = vscode.window.createQuickPick<NotifyPickItem>();
    quickPick.title = `Pending Recording Notifications (${entries.length})`;
    quickPick.placeholder = 'Select a pending recording to notify its Actor, notify all, or open in Recorder View';
    quickPick.items = notifyPickItems(entries).map(item => item.entry ? { ...item, buttons: [OPEN_PENDING] } : item);
    const selected = await new Promise<NotifyPickItem | undefined>(resolve => {
        let settled = false;
        const finish = (item: NotifyPickItem | undefined): void => {
            if (settled) { return; }
            settled = true;
            quickPick.dispose();
            resolve(item);
        };
        quickPick.onDidAccept(() => finish(quickPick.selectedItems[0]));
        quickPick.onDidHide(() => finish(undefined));
        quickPick.onDidTriggerItemButton(event => {
            if (event.item.entry) {
                void view.openFinished(event.item.entry.transcriptPath, event.item.entry.actorName);
                finish(undefined);
            }
        });
        quickPick.show();
    });
    if (!selected || selected.kind === vscode.QuickPickItemKind.Separator) { return; }
    if (selected.all) { await notifyAllPending(store, dispatcher); }
    else if (selected.entry) { await notifyPendingEntry(selected.entry.id, store, dispatcher); }
}

export function notifyPickItems(
    entries: PendingNotification[],
    separatorKind: vscode.QuickPickItemKind = vscode.QuickPickItemKind.Separator,
): NotifyPickItem[] {
    const result: NotifyPickItem[] = [];
    if (entries.length >= 2) {
        result.push({ label: `$(bell) Notify all (${entries.length})`, description: 'Send all pending Actor notifications', all: true });
        result.push({ label: 'Pending recordings', kind: separatorKind });
    }
    for (const entry of [...entries].sort((a, b) => a.startedAt - b.startedAt)) {
        const started = new Date(entry.startedAt);
        const date = `${started.getFullYear()}-${String(started.getMonth() + 1).padStart(2, '0')}-${String(started.getDate()).padStart(2, '0')} ${String(started.getHours()).padStart(2, '0')}:${String(started.getMinutes()).padStart(2, '0')}`;
        result.push({ label: entry.actorName, description: date, detail: path.basename(entry.transcriptPath), entry });
    }
    return result;
}

async function notifyPendingEntry(
    id: string,
    store: PendingNotificationStore,
    dispatcher: PendingNotificationDispatcher,
): Promise<void> {
    const result = await dispatcher.notify(id);
    if (result.kind === 'skipped' || result.kind === 'sent') { return; }
    if (result.kind === 'send-failed') {
        const dismiss = await vscode.window.showWarningMessage(
            `Cannot notify ${result.entry.actorName} for ${path.basename(result.entry.transcriptPath)}: ${result.reason}.`,
            'Dismiss pending entry',
        );
        if (dismiss === 'Dismiss pending entry') { await store.remove(id); }
        return;
    }
    const retry = await vscode.window.showWarningMessage(
        `The message for ${result.entry.actorName} / ${path.basename(result.entry.transcriptPath)} was sent, but the pending entry could not be removed: ${result.reason}.`,
        'Retry cleanup',
    );
    if (retry === 'Retry cleanup') {
        const remaining = await retryPendingCleanup(dispatcher, [id]);
        if (remaining.length > 0) {
            await vscode.window.showWarningMessage(`Cleanup still failed after the message was sent; the pending entry remains available: ${remaining[0].reason}.`);
        }
    }
}

function targetPath(target: vscode.Uri | string | { filePath: string }): string {
    return typeof target === 'string' ? target : 'filePath' in target ? target.filePath : target.fsPath;
}

function actorNameForTranscript(transcriptPath: string, actors: JarvisActor[]): string | undefined {
    const normalized = path.resolve(transcriptPath).toLowerCase();
    return actors.find(actor => normalized.startsWith(`${path.resolve(actor.folder, 'transcripts').toLowerCase()}${path.sep}`))?.name;
}

async function pickTranscript(actors: JarvisActor[], pending: PendingNotificationStore): Promise<string | undefined> {
    const items: Array<vscode.QuickPickItem & { filePath: string }> = [];
    for (const actor of actors) {
        const folder = path.join(actor.folder, 'transcripts');
        let names: string[];
        try { names = fs.readdirSync(folder); } catch { continue; }
        for (const name of names.filter(name => name.toLowerCase().endsWith('.txt'))) {
            const filePath = path.join(folder, name);
            try {
                fs.statSync(filePath);
                const match = pending.findByTranscriptPath(filePath);
                items.push({ label: name, description: actor.name, detail: match ? 'Pending notification' : undefined, filePath });
            } catch { /* file disappeared */ }
        }
    }
    items.sort((a, b) => b.label.localeCompare(a.label));
    return (await vscode.window.showQuickPick(items, { placeHolder: 'Select a saved transcript to open in Recorder View' }))?.filePath;
}

async function notifyAllPending(store: PendingNotificationStore, dispatcher: PendingNotificationDispatcher): Promise<void> {
    const sendFailed: Array<{ entry: PendingNotification; reason: string }> = [];
    const cleanupFailed: Array<{ entry: PendingNotification; reason: string }> = [];
    let sent = 0;
    for (const entry of store.all()) {
        const result = await dispatcher.notify(entry.id);
        if (result.kind === 'sent') { sent++; }
        else if (result.kind === 'send-failed') { sendFailed.push({ entry: result.entry, reason: result.reason }); }
        else if (result.kind === 'cleanup-failed') { cleanupFailed.push({ entry: result.entry, reason: result.reason }); }
    }
    if (sendFailed.length === 0 && cleanupFailed.length === 0) {
        void vscode.window.showInformationMessage(`Sent ${sent} pending recording notification${sent === 1 ? '' : 's'}.`);
        return;
    }
    const failures = [
        ...sendFailed.map(item => `${item.entry.actorName} / ${path.basename(item.entry.transcriptPath)}: ${item.reason}`),
        ...cleanupFailed.map(item => `${item.entry.actorName} / ${path.basename(item.entry.transcriptPath)}: sent, cleanup failed: ${item.reason}`),
    ].join('; ');
    const dismiss = await vscode.window.showWarningMessage(
        `${sent > 0 ? `Sent ${sent}; ` : ''}${sendFailed.length + cleanupFailed.length} pending recording notification${sendFailed.length + cleanupFailed.length === 1 ? '' : 's'} failed: ${failures}.`,
        ...(sendFailed.length > 0 ? ['Dismiss failed entries', ...(cleanupFailed.length > 0 ? ['Retry cleanup'] : [])] as const : ['Retry cleanup'] as const),
    );
    if (dismiss === 'Dismiss failed entries' && sendFailed.length > 0) {
        await store.removeMany(sendFailed.map(item => item.entry.id));
    } else if (dismiss === 'Retry cleanup') {
        const stillFailed = await retryPendingCleanup(dispatcher, cleanupFailed.map(item => item.entry.id));
        if (stillFailed.length > 0) {
            const details = stillFailed
                .map(item => `${item.entry.actorName} / ${path.basename(item.entry.transcriptPath)}: ${item.reason}`)
                .join('; ');
            await vscode.window.showWarningMessage(
                `Cleanup still failed after the messages were sent; the pending entries remain available: ${details}.`,
            );
        }
    }
}

export async function retryPendingCleanup(
    dispatcher: PendingNotificationDispatcher,
    ids: string[],
): Promise<Array<{ entry: PendingNotification; reason: string }>> {
    const failed: Array<{ entry: PendingNotification; reason: string }> = [];
    for (const id of ids) {
        const result = await dispatcher.notify(id);
        if (result.kind === 'cleanup-failed') {
            failed.push({ entry: result.entry, reason: result.reason });
        }
    }
    return failed;
}

async function pickActor(actors: JarvisActor[]): Promise<JarvisActor | undefined> {
    const items = [...actors]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map(a => ({ label: a.name, description: a.summary, actor: a }));
    const picked = await vscode.window.showQuickPick(items, { placeHolder: 'Select the Actor to record for' });
    return picked?.actor;
}

/** Ends a running recording within the shutdown budget (SPEC_REC_SESSION). */
export async function deactivate(): Promise<void> {
    await session?.shutdown();
}
