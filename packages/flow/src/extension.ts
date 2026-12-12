// Implementation: SPEC_MOD_FLOW_PKG, SPEC_FLOW_WEBVIEW, SPEC_FLOW_ACTORCLICK, SPEC_FLOW_LOGVIEWER, SPEC_FLOW_REQUEUE
// Requirements: REQ_FLOW_PACKAGE, REQ_FLOW_WEBVIEWPANEL, REQ_FLOW_ACTORCLICK, REQ_FLOW_LOGVIEWER, REQ_FLOW_REQUEUE

import * as vscode from 'vscode';
import * as path from 'path';
import { loadFlowData, loadMessageLogEntries, DEFAULT_CAP } from './dataService';
import { requeueToInbox, QueuedMessageCopy } from './requeueService';
import type { JarvisCoreApi } from 'jarvis-core';

const FLOW_VIEWTYPE = 'jarvisMessageFlow';
const LOGVIEWER_VIEWTYPE = 'jarvisMessageLog';
const DOCS_COLUMN = vscode.ViewColumn.Two; // aka "Content" column (SPEC_MSG_EDITORPLACEMENT)
const POLL_MS = 5000; // SPEC_FLOW_WEBVIEW AC-2

/** <workspaceRoot>/.jarvis/messages/archive — the audit trail the diagram and the log viewer read (SPEC_FLOW_DATASERVICE). */
let coreApi: Pick<JarvisCoreApi, 'resolveWorkspaceRoot'> | undefined;

function resolveWorkspaceRoot(): string | undefined {
    const fallback = vscode.workspace.workspaceFolders?.[0]?.uri.fsPath;
    return coreApi?.resolveWorkspaceRoot?.() ?? fallback;
}

function rootKey(root: string | undefined): string | undefined {
    if (!root) { return undefined; }
    return process.platform === 'win32' ? path.normalize(root).toLowerCase() : path.normalize(root);
}

function onDidChangeWorkspaceFolders(listener: () => void): vscode.Disposable {
    return typeof vscode.workspace.onDidChangeWorkspaceFolders === 'function'
        ? vscode.workspace.onDidChangeWorkspaceFolders(listener)
        : new vscode.Disposable(() => {});
}

function resolveArchiveDir(): string | undefined {
    const root = resolveWorkspaceRoot();
    return root ? path.join(root, '.jarvis', 'messages', 'archive') : undefined;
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
    let pollHandle: ReturnType<typeof setInterval> | undefined;
    let currentCap = DEFAULT_CAP; // SPEC_FLOW_LOADMORE, SPEC_FLOW_WEBVIEW
    let lastRoot: string | undefined;

    function postData(reset = false): void {
        if (!panel) { return; }
        const archiveDir = resolveArchiveDir();
        const payload = archiveDir ? loadFlowData(archiveDir, currentCap) : { nodes: [], edges: [], entries: [] };
        panel.webview.postMessage({ type: 'data', payload, reset });
    }

    function attach(restored: vscode.WebviewPanel): void {
        lastRoot = rootKey(resolveWorkspaceRoot());
        currentCap = DEFAULT_CAP; // reset cap on new panel creation
        panel = restored;
        panel.webview.options = {
            enableScripts: true,
            localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'out')],
        };
        panel.webview.html = renderHtml(panel.webview, context.extensionUri);
        const workspaceSubscription = onDidChangeWorkspaceFolders(() => {
            const nextRoot = rootKey(resolveWorkspaceRoot());
            const reset = nextRoot !== lastRoot;
            lastRoot = nextRoot;
            if (reset) { currentCap = DEFAULT_CAP; }
            postData(reset);
        });

        panel.webview.onDidReceiveMessage(msg => {
            if (msg?.type === 'actorClick' && typeof msg.name === 'string') {
                handleActorClick(msg.name).catch(e => log.warn(`[Flow] actorClick failed: ${e}`));
            } else if (msg?.type === 'increaseCap') {
                // SPEC_FLOW_LOADMORE AC-1: increase cap by 30, immediate reload + push
                currentCap += 30;
                log.info(`[Flow] cap increased to ${currentCap}`);
                postData();
            }
        });

        panel.onDidDispose(() => {
            panel = undefined;
            workspaceSubscription.dispose();
            if (pollHandle) { clearInterval(pollHandle); pollHandle = undefined; }
        });

        pollHandle = setInterval(() => {
            if (panel?.visible) { postData(); }
        }, POLL_MS);
        postData();
    }

    const open = (): void => {
        if (panel) {
            panel.reveal(DOCS_COLUMN);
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
    let pollHandle: ReturnType<typeof setInterval> | undefined;
    let lastRoot: string | undefined;

    function postData(reset = false): void {
        if (!panel) { return; }
        const archiveDir = resolveArchiveDir();
        const entries = archiveDir ? loadMessageLogEntries(archiveDir) : [];
        panel.webview.postMessage({ type: 'logData', payload: entries, reset });
    }

    function attach(restored: vscode.WebviewPanel): void {
        lastRoot = rootKey(resolveWorkspaceRoot());
        panel = restored;
        panel.webview.options = {
            enableScripts: true,
            localResourceRoots: [vscode.Uri.joinPath(context.extensionUri, 'out')],
        };
        panel.webview.html = renderLogViewerHtml(panel.webview, context.extensionUri);
        const workspaceSubscription = onDidChangeWorkspaceFolders(() => {
            const nextRoot = rootKey(resolveWorkspaceRoot());
            const reset = nextRoot !== lastRoot;
            lastRoot = nextRoot;
            if (reset && !pollHandle) {
                pollHandle = setInterval(() => { if (panel?.visible) { postData(); } }, POLL_MS);
            }
            postData(reset);
        });
        panel.onDidDispose(() => {
            panel = undefined;
            workspaceSubscription.dispose();
            if (pollHandle) { clearInterval(pollHandle); pollHandle = undefined; }
        });

        panel.webview.onDidReceiveMessage(msg => {
            if (msg?.type === 'atTop') {
                // AC-7a/AC-7c \u2014 (re)start polling, refresh immediately
                if (!pollHandle) {
                    postData();
                    pollHandle = setInterval(() => { if (panel?.visible) { postData(); } }, POLL_MS);
                }
            } else if (msg?.type === 'scrolledDown') {
                // AC-7b \u2014 pause polling, freeze current list
                if (pollHandle) { clearInterval(pollHandle); pollHandle = undefined; }
            } else if (msg?.type === 'requeue') {
                handleRequeue(msg.entry, log)
                    .then(ok => panel?.webview.postMessage({ type: 'requeueResult', ok }))
                    .catch(e => {
                        log.warn(`[Flow] requeue failed: ${e}`);
                        panel?.webview.postMessage({ type: 'requeueResult', ok: false });
                    });
            }
        });

        postData();
        pollHandle = setInterval(() => { if (panel?.visible) { postData(); } }, POLL_MS);
    }

    const open = (): void => {
        if (panel) {
            panel.reveal(DOCS_COLUMN);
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
