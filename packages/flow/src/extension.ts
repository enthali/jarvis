// Implementation: SPEC_MOD_FLOW_PKG, SPEC_FLOW_WEBVIEW, SPEC_FLOW_ARCHIVEWATCH, SPEC_FLOW_ACTORCLICK, SPEC_FLOW_LOGVIEWER, SPEC_FLOW_REQUEUE
// Requirements: REQ_FLOW_PACKAGE, REQ_FLOW_WEBVIEWPANEL, REQ_FLOW_ACTORCLICK, REQ_FLOW_LOGVIEWER, REQ_FLOW_REQUEUE

import * as vscode from 'vscode';
import * as path from 'path';
import { loadFlowData, loadMessageLogEntries, DEFAULT_CAP } from './dataService';
import { createArchiveFeed, ArchiveFeed } from './archiveFeed';
import { createLoadGate, LoadGate } from './loadGate';
import { requeueToInbox, QueuedMessageCopy } from './requeueService';
import type { FlowData } from './types';
import type { JarvisCoreApi } from 'jarvis-core';

const FLOW_VIEWTYPE = 'jarvisMessageFlow';
const LOGVIEWER_VIEWTYPE = 'jarvisMessageLog';
const DOCS_COLUMN = vscode.ViewColumn.Two; // aka "Content" column (SPEC_MSG_EDITORPLACEMENT)
const EMPTY_FLOW: FlowData = { nodes: [], edges: [], entries: [] };

/** <workspaceRoot>/.jarvis/messages/archive — the audit trail the diagram and the log viewer read (SPEC_FLOW_DATASERVICE). */
let coreApi: Pick<JarvisCoreApi, 'resolveWorkspaceRoot'> | undefined;

function resolveWorkspaceRoot(): string | undefined {
    const fallback = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    return coreApi?.resolveWorkspaceRoot?.() ?? fallback;
}

function onDidChangeWorkspaceFolders(listener: () => void): vscode.Disposable {
    return typeof vscode.workspace.onDidChangeWorkspaceFolders === 'function'
        ? vscode.workspace.onDidChangeWorkspaceFolders(listener)
        : new vscode.Disposable(() => {});
}

/** <workspaceRoot>/.jarvis/messages/inbox — where a requeued message goes (SPEC_FLOW_REQUEUE). */
function resolveInboxDir(): string | undefined {
    const root = resolveWorkspaceRoot();
    return root ? path.join(root, '.jarvis', 'messages', 'inbox') : undefined;
}

/**
 * Publishes a copy of `entry` into messages/inbox/ — deliberately does NOT touch
 * messages/archive/ (REQ_FLOW_REQUEUE: a requeue is a redelivery of an already-archived entry,
 * not a new event).
 */
async function requeueMessage(entry: QueuedMessageCopy): Promise<void> {
    const inboxDir = resolveInboxDir();
    if (!inboxDir) { throw new Error('No workspace open'); }
    await requeueToInbox(inboxDir, entry);
}

async function handleRequeue(
    original: { sender: string; destination: string; text: string; timestamp: string },
    log: vscode.LogOutputChannel
): Promise<boolean> {
    try {
        await requeueMessage({
            destination: original.destination,
            sender: original.sender,        // preserved verbatim
            text: original.text,
            timestamp: original.timestamp,  // preserved verbatim — same send time
        });
        log.info(`[Flow] requeued message to "${original.destination}" (original timestamp ${original.timestamp})`);
        void vscode.window.showInformationMessage(`Requeued to "${original.destination}"`);
        return true;
    } catch (e) {
        log.warn(`[Flow] requeue failed for "${original.destination}": ${e}`);
        void vscode.window.showErrorMessage(`Requeue to "${original.destination}" failed: ${e instanceof Error ? e.message : String(e)}`);
        return false;
    }
}

/**
 * Actor-node click bridge (SPEC_FLOW_ACTORCLICK): the Messages-group click command of core
 * (SPEC_COM_OPEN) shows the Actor's chat and does nothing when there is none.
 */
async function handleActorClick(name: string): Promise<void> {
    await vscode.commands.executeCommand('jarvis.openMessageActorChat', { destination: name });
}

function renderHtml(webview: vscode.Webview, extensionUri: vscode.Uri): string {
    const scriptUri = webview.asWebviewUri(
        vscode.Uri.joinPath(extensionUri, 'out', 'webview', 'chord.js')
    );
    const csp = `default-src 'none'; img-src ${webview.cspSource}; style-src ${webview.cspSource} 'unsafe-inline'; script-src ${webview.cspSource};`;
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <title>Message Flow</title>
  <style>
    html, body { height: 100%; margin: 0; padding: 0; background: var(--vscode-editor-background); color: var(--vscode-editor-foreground); font-family: var(--vscode-font-family); }
    #flow-root { width: 100%; height: 100%; }
  </style>
</head>
<body>
  <div id="flow-root"></div>
  <script src="${scriptUri}"></script>
</body>
</html>`;
}

/**
 * Creates (or reveals, if already open) the single Message Flow Webview
 * Panel at the fixed Content column — never via resolveSecondaryColumn()
 * (SPEC_FLOW_WEBVIEW AC-1, SPEC_MSG_EDITORPLACEMENT).
 */
function makeOpenMessageFlow(
    context: vscode.ExtensionContext,
    log: vscode.LogOutputChannel
): { open: () => void; deserialize: vscode.WebviewPanelSerializer } {
    let panel: vscode.WebviewPanel | undefined;
    let feed: ArchiveFeed | undefined;
    let gate: LoadGate | undefined;
    let currentCap = DEFAULT_CAP; // SPEC_FLOW_LOADMORE, SPEC_FLOW_WEBVIEW
    let pendingReset = false;

    async function postData(isCurrent: () => boolean): Promise<void> {
        const reset = pendingReset;
        pendingReset = false;
        const payload = feed?.cache ? await loadFlowData(feed.cache, currentCap) : EMPTY_FLOW;
        if (isCurrent() && panel) {
            panel.webview.postMessage({ type: 'data', payload, reset });
        } else if (reset) {
            pendingReset = true;
        }
    }

    function attach(restored: vscode.WebviewPanel): void {
        currentCap = DEFAULT_CAP; // reset cap on new panel creation
        pendingReset = false;
        panel = restored;
        panel.webview.options = {
            enableScripts: true,
            localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'out')],
        };
        panel.webview.html = renderHtml(panel.webview, context.extensionUri);
        const activeFeed = feed = createArchiveFeed({ resolveRoot: resolveWorkspaceRoot });
        const activeGate = gate = createLoadGate(
            isCurrent => postData(isCurrent),
            () => panel?.visible === true,
            e => log.warn(`[Flow] load failed: ${e}`)
        );
        const changeSubscription = activeFeed.onDidChange(() => activeGate.request());
        const workspaceSubscription = onDidChangeWorkspaceFolders(() => {
            if (activeFeed.rebind()) {
                currentCap = DEFAULT_CAP;
                pendingReset = true;
                activeGate.invalidate();
            }
            activeGate.request();
        });

        panel.webview.onDidReceiveMessage(msg => {
            if (msg?.type === 'ready') {
                activeGate.request(); // REQ_FLOW_WEBVIEWPANEL AC-9: the first and every later push
            } else if (msg?.type === 'actorClick' && typeof msg.name === 'string') {
                handleActorClick(msg.name).catch(e => log.warn(`[Flow] actorClick failed: ${e}`));
            } else if (msg?.type === 'increaseCap') {
                // SPEC_FLOW_LOADMORE AC-1: increase cap by 30, immediate reload + push
                currentCap += 30;
                log.info(`[Flow] cap increased to ${currentCap}`);
                activeGate.request();
            }
        });

        panel.onDidChangeViewState(() => { if (panel?.visible) { activeGate.request(); } });
        panel.onDidDispose(() => {
            panel = undefined;
            changeSubscription.dispose();
            workspaceSubscription.dispose();
            activeGate.dispose();
            activeFeed.dispose();
            feed = undefined;
            gate = undefined;
        });
    }

    const open = (): void => {
        if (panel) {
            panel.reveal(DOCS_COLUMN);
            gate?.request(); // catches up on anything a missed notification left behind
            return;
        }
        const created = vscode.window.createWebviewPanel(
            FLOW_VIEWTYPE,
            'Message Flow',
            DOCS_COLUMN,
            {
                enableScripts: true,
                retainContextWhenHidden: true,
                localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'out')],
            }
        );
        attach(created);
    };
    return {
        open,
        deserialize: {
            async deserializeWebviewPanel(restoredPanel): Promise<void> {
                if (panel) {
                    restoredPanel.dispose();
                    panel.reveal(DOCS_COLUMN);
                    return;
                }
                attach(restoredPanel);
            },
        },
    };
}

function renderLogViewerHtml(webview: vscode.Webview, extensionUri: vscode.Uri): string {
    const scriptUri = webview.asWebviewUri(
        vscode.Uri.joinPath(extensionUri, 'out', 'webview', 'logviewer.js')
    );
    const csp = `default-src 'none'; img-src ${webview.cspSource}; style-src ${webview.cspSource} 'unsafe-inline'; script-src ${webview.cspSource};`;
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <title>Message Log</title>
  <style>
    html, body { height: 100%; margin: 0; padding: 0; background: var(--vscode-editor-background); color: var(--vscode-editor-foreground); font-family: var(--vscode-font-family); }
    #log-root { width: 100%; height: 100%; overflow-y: auto; }
  </style>
</head>
<body>
  <div id="log-root"></div>
  <script src="${scriptUri}"></script>
</body>
</html>`;
}

/**
 * Creates (or reveals, if already open) the single Message Log Webview
 * Panel at the fixed Docs column, mirroring makeOpenMessageFlow's structure
 * (SPEC_FLOW_LOGVIEWER AC-1/AC-2). Auto-refresh start/stop is driven by
 * webview-posted atTop/scrolledDown messages, not host-side scroll
 * awareness (SPEC_FLOW_LOGVIEWER design note).
 */
function makeOpenMessageLog(
    context: vscode.ExtensionContext,
    log: vscode.LogOutputChannel
): { open: () => void; deserialize: vscode.WebviewPanelSerializer } {
    let panel: vscode.WebviewPanel | undefined;
    let feed: ArchiveFeed | undefined;
    let gate: LoadGate | undefined;
    let paused = false; // true between 'scrolledDown' and the next 'atTop'/'ready'
    let pendingReset = false;

    async function postData(isCurrent: () => boolean): Promise<void> {
        const reset = pendingReset;
        pendingReset = false;
        const entries = feed?.cache ? await loadMessageLogEntries(feed.cache) : [];
        if (isCurrent() && panel) {
            panel.webview.postMessage({ type: 'logData', payload: entries, reset });
        } else if (reset) {
            pendingReset = true;
        }
    }

    function attach(restored: vscode.WebviewPanel): void {
        paused = false;
        pendingReset = false;
        panel = restored;
        panel.webview.options = {
            enableScripts: true,
            localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'out')],
        };
        panel.webview.html = renderLogViewerHtml(panel.webview, context.extensionUri);
        const activeFeed = feed = createArchiveFeed({ resolveRoot: resolveWorkspaceRoot });
        const activeGate = gate = createLoadGate(
            isCurrent => postData(isCurrent),
            () => panel?.visible === true && !paused,
            e => log.warn(`[Flow] load failed: ${e}`)
        );
        const changeSubscription = activeFeed.onDidChange(() => activeGate.request());
        const workspaceSubscription = onDidChangeWorkspaceFolders(() => {
            if (activeFeed.rebind()) {
                paused = false;
                pendingReset = true;
                activeGate.invalidate();
            }
            activeGate.request();
        });
        panel.onDidDispose(() => {
            panel = undefined;
            changeSubscription.dispose();
            workspaceSubscription.dispose();
            activeGate.dispose();
            activeFeed.dispose();
            feed = undefined;
            gate = undefined;
        });

        panel.webview.onDidReceiveMessage(msg => {
            if (msg?.type === 'ready') {
                // REQ_FLOW_LOGVIEWER AC-15: a (re)loaded webview starts at the top
                paused = false;
                activeGate.request();
            } else if (msg?.type === 'atTop') {
                // AC-7a/AC-7c: resume updates, one immediate refresh
                if (paused) { paused = false; activeGate.request(); }
            } else if (msg?.type === 'scrolledDown') {
                // AC-7b: pause updates, freeze current list
                paused = true;
            } else if (msg?.type === 'requeue') {
                handleRequeue(msg.entry, log)
                    .then(ok => panel?.webview.postMessage({ type: 'requeueResult', ok }))
                    .catch(e => {
                        log.warn(`[Flow] requeue failed: ${e}`);
                        panel?.webview.postMessage({ type: 'requeueResult', ok: false });
                    });
            }
        });

        panel.onDidChangeViewState(() => { if (panel?.visible && !paused) { activeGate.request(); } });
    }

    const open = (): void => {
        if (panel) {
            panel.reveal(DOCS_COLUMN);
            if (!paused) { gate?.request(); }
            return;
        }
        const created = vscode.window.createWebviewPanel(
            LOGVIEWER_VIEWTYPE,
            'Message Log',
            DOCS_COLUMN,
            {
                enableScripts: true,
                retainContextWhenHidden: true,
                localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'out')],
            }
        );
        attach(created);
    };
    return {
        open,
        deserialize: {
            async deserializeWebviewPanel(restoredPanel): Promise<void> {
                if (panel) {
                    restoredPanel.dispose();
                    panel.reveal(DOCS_COLUMN);
                    return;
                }
                attach(restoredPanel);
            },
        },
    };
}

export function activate(context: vscode.ExtensionContext): void {
    const log = vscode.window.createOutputChannel('Jarvis Flow', { log: true });
    context.subscriptions.push(log);

    // Requires-core activation guard (REQ_MOD_ZEROTRACE, mirrors packages/pim's guard).
    // extensionDependencies already forces core to activate first; this guard
    // additionally covers the (unusual) case where core's exports are absent
    // or version-mismatched.
    const coreExt = vscode.extensions.getExtension('enthali.jarvis-core');
    const rawApi = coreExt?.exports as (JarvisCoreApi & { version?: number }) | undefined;
    if (!rawApi || rawApi.version !== 2) {
        log.error('[Flow] Jarvis core API not available or version mismatch — Flow will not activate.');
        return;
    }
    coreApi = rawApi;

    const flow = makeOpenMessageFlow(context, log);
    const logs = makeOpenMessageLog(context, log);
    context.subscriptions.push(
        vscode.commands.registerCommand('jarvis.openMessageFlow', flow.open),
        vscode.commands.registerCommand('jarvis.openMessageLog', logs.open),
    );
    if (typeof vscode.window.registerWebviewPanelSerializer === 'function') {
        context.subscriptions.push(
            vscode.window.registerWebviewPanelSerializer(FLOW_VIEWTYPE, flow.deserialize),
            vscode.window.registerWebviewPanelSerializer(LOGVIEWER_VIEWTYPE, logs.deserialize),
        );
    }
}

export function deactivate(): void {
    // no-op: panel disposal and interval cleanup are handled by onDidDispose
}
