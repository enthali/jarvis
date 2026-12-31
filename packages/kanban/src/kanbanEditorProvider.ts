// Implementation: DES_KAN_RENDERER (custom editor integration)
// Requirements: REQ_KAN_RENDERER

import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import * as yaml from 'yaml';
import { computeBoardVersion, handleWebviewMutation } from './boardMutations';

/** DES_KAN_ENABLE step 1: `jarvis.kanban.enabled`, true when unset. */
export function isKanbanEnabled(): boolean {
    return vscode.workspace.getConfiguration('jarvis.kanban').get<boolean>('enabled', true) !== false;
}

interface BoardData {
    title: string;
    fields: Array<{ name: string; type: string; options: Array<{ name: string; color?: string }> }>;
    items: Array<Record<string, unknown>>;
}

function parseBoard(filePath: string): { data: BoardData; version: string } | { error: string } {
    try {
        const raw = fs.readFileSync(filePath, 'utf-8');
        return { data: yaml.parse(raw) as BoardData, version: computeBoardVersion(raw) };
    } catch (e) {
        return { error: `Failed to parse board: ${e}` };
    }
}

function renderHtml(webview: vscode.Webview, extensionUri: vscode.Uri): string {
    const scriptUri = webview.asWebviewUri(
        vscode.Uri.joinPath(extensionUri, 'out', 'webview', 'kanban.js')
    );
    const styleUri = webview.asWebviewUri(
        vscode.Uri.joinPath(extensionUri, 'out', 'webview', 'kanban.css')
    );
    const csp = `default-src 'none'; img-src ${webview.cspSource}; style-src ${webview.cspSource} 'unsafe-inline'; script-src ${webview.cspSource};`;
    return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta http-equiv="Content-Security-Policy" content="${csp}">
  <title>Kanban Board</title>
  <link rel="stylesheet" href="${styleUri}">
</head>
<body>
  <div id="kanban-root"></div>
  <script src="${scriptUri}"></script>
</body>
</html>`;
}

// Re-read functions of the open editors per board file (DES_KAN_REFRESH step 2); a set, because one file can be open in several editors.
const refreshers = new Map<string, Set<() => void>>();

/** DES_KAN_REFRESH step 4: re-reads the board of every editor open on `uri` and no other board. */
export function refreshKanbanEditors(uri: vscode.Uri): void {
    for (const refresh of [...(refreshers.get(uri.toString()) ?? [])]) { refresh(); }
}

/** The board file of the active tab when it is a kanban custom editor (DES_KAN_REFRESH step 3). */
export function activeKanbanEditorUri(): vscode.Uri | undefined {
    const input = vscode.window.tabGroups.activeTabGroup.activeTab?.input;
    return input instanceof vscode.TabInputCustom && input.viewType === 'jarvis.kanbanEditor' ? input.uri : undefined;
}

export class KanbanEditorProvider implements vscode.CustomReadonlyEditorProvider {
    constructor(
        private readonly context: vscode.ExtensionContext,
        private readonly log: vscode.LogOutputChannel
    ) {}

    openCustomDocument(uri: vscode.Uri): vscode.CustomDocument {
        return { uri, dispose: () => {} };
    }

    resolveCustomEditor(
        document: vscode.CustomDocument,
        webviewPanel: vscode.WebviewPanel
    ): void {
        // DES_KAN_ENABLE step 6: the provider stays registered while Kanban is off and hands the file to the text editor.
        if (!isKanbanEnabled()) {
            void vscode.commands.executeCommand('vscode.openWith', document.uri, 'default');
            webviewPanel.dispose();
            return;
        }
        const filePath = document.uri.fsPath;

        webviewPanel.webview.options = {
            enableScripts: true,
            localResourceRoots: [vscode.Uri.joinPath(this.context.extensionUri, 'out')],
        };
        webviewPanel.webview.html = renderHtml(webviewPanel.webview, this.context.extensionUri);

        const schemaPath = vscode.Uri.joinPath(this.context.extensionUri, 'schemas', 'kanban.schema.json').fsPath;

        const postBoardData = (): void => {
            const parsed = parseBoard(filePath);
            if ('error' in parsed) {
                webviewPanel.webview.postMessage({ type: 'error', message: parsed.error });
            } else {
                webviewPanel.webview.postMessage({ type: 'board', payload: parsed.data, version: parsed.version });
            }
        };

        const messageListener = webviewPanel.webview.onDidReceiveMessage(msg => {
            void handleWebviewMutation(
                msg,
                filePath,
                m => webviewPanel.webview.postMessage(m),
                postBoardData,
                { schemaPath }
            );
        });

        // Initial data push
        postBoardData();

        const key = document.uri.toString();
        if (!refreshers.has(key)) { refreshers.set(key, new Set()); }
        refreshers.get(key)!.add(postBoardData);

        // File watching — re-post on save or fs change
        const saveListener = vscode.workspace.onDidSaveTextDocument(doc => {
            if (doc.uri.fsPath === filePath) {
                postBoardData();
            }
        });

        const fsWatcher = vscode.workspace.createFileSystemWatcher(
            new vscode.RelativePattern(vscode.Uri.file(path.dirname(filePath)), path.basename(filePath))
        );
        fsWatcher.onDidChange(() => postBoardData());

        webviewPanel.onDidDispose(() => {
            const set = refreshers.get(key);
            set?.delete(postBoardData);
            if (set?.size === 0) { refreshers.delete(key); }
            messageListener.dispose();
            saveListener.dispose();
            fsWatcher.dispose();
        });

        this.log.info(`[Kanban] custom editor opened: ${filePath}`);
    }
}
