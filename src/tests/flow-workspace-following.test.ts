import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { JarvisEngine } from '../../packages/core/src/engine/core/coreApi';
import { ActorScanner } from '../../packages/core/src/engine/actors/actorScanner';

const panels: Array<{
    visible: boolean;
    webview: { html: string; postMessage: ReturnType<typeof vi.fn>; onDidReceiveMessage: ReturnType<typeof vi.fn> };
    onDidDispose: ReturnType<typeof vi.fn>;
    reveal: ReturnType<typeof vi.fn>;
}> = [];
let workspaceListener: (() => void) | undefined;
const serializers = new Map<string, vscode.WebviewPanelSerializer>();
const watchers: Array<{ pattern: { base: { fsPath: string }; pattern: string }; fire: () => void; dispose: ReturnType<typeof vi.fn> }> = [];

vi.mock('vscode', async importOriginal => {
    const actual = await importOriginal<typeof import('vscode')>();
    return {
        ...actual,
        RelativePattern: class { constructor(public base: { fsPath: string }, public pattern: string) {} },
        commands: {
            ...actual.commands,
            registerCommand: vi.fn(),
            executeCommand: vi.fn(),
        },
        workspace: {
            ...actual.workspace,
            workspaceFolders: [{ uri: { fsPath: 'C:\\\\repo' } }],
            onDidChangeWorkspaceFolders: vi.fn(listener => {
                workspaceListener = listener;
                return { dispose: vi.fn() };
            }),
            createFileSystemWatcher: vi.fn((pattern: { base: { fsPath: string }; pattern: string }) => {
                const handlers: Array<(uri: { fsPath: string }) => void> = [];
                const subscribe = (handler: (uri: { fsPath: string }) => void) => { handlers.push(handler); return { dispose: vi.fn() }; };
                const watcher = {
                    pattern,
                    fire: (name = 'new.json') => handlers.forEach(h => h({ fsPath: path.join(pattern.base.fsPath, 'archive', name) })),
                    dispose: vi.fn(),
                    onDidCreate: subscribe,
                    onDidChange: subscribe,
                    onDidDelete: subscribe,
                };
                watchers.push(watcher as never);
                return watcher;
            }),
        },
        window: {
            ...actual.window,
            createOutputChannel: vi.fn(() => ({
                info: vi.fn(), warn: vi.fn(), error: vi.fn(), dispose: vi.fn(),
            })),
            createWebviewPanel: vi.fn(() => {
                const panel = {
                    visible: true,
                    webview: {
                        html: '',
                        postMessage: vi.fn(),
                        onDidReceiveMessage: vi.fn(() => ({ dispose: vi.fn() })),
                        asWebviewUri: vi.fn(() => ({ toString: () => 'webview.js' })),
                        cspSource: 'test-source',
                    },
                    onDidDispose: vi.fn(),
                    onDidChangeViewState: vi.fn(),
                    reveal: vi.fn(),
                };
                panels.push(panel);
                return panel;
            }),
            registerWebviewPanelSerializer: vi.fn((viewType: string, serializer: vscode.WebviewPanelSerializer) => {
                serializers.set(viewType, serializer);
                return { dispose: vi.fn() };
            }),
            showInformationMessage: vi.fn(),
            showErrorMessage: vi.fn(),
        },
        extensions: {
            ...actual.extensions,
            getExtension: vi.fn(() => ({
                exports: {
                    version: 2,
                    resolveWorkspaceRoot: vi.fn(() => root),
                },
            })),
        },
    };
});

let root: string | undefined = 'C:\\\\repo';
import { activate } from '../../packages/flow/src/extension';

beforeEach(() => {
    panels.length = 0;
    watchers.length = 0;
    serializers.clear();
    workspaceListener = undefined;
    root = 'C:\\\\repo';
    vi.clearAllMocks();
});

function openCommand(name: string): () => void {
    const call = (vscode.commands.registerCommand as ReturnType<typeof vi.fn>).mock.calls.find(call => call[0] === name);
    return call?.[1] as () => void;
}

type Posted = ReturnType<typeof vi.fn>;
type WebviewLike = { webview: { postMessage: Posted; onDidReceiveMessage: Posted } };

/** What the webview does once its listener is attached (SPEC_FLOW_WEBVIEW AC-10). */
function sendFromWebview(panel: WebviewLike, msg: object): void {
    (panel.webview.onDidReceiveMessage.mock.calls[0][0] as (m: object) => void)(msg);
}

describe('SPEC_FLOW_WEBVIEW workspace following', () => {
    it('posts nothing before ready, then the first data, and resets on a different resolved root', async () => {
        activate({ extensionUri: vscode.Uri.file(path.resolve('packages/flow')), subscriptions: [] } as never);
        openCommand('jarvis.openMessageFlow')();
        const first = panels[0];
        expect(first.webview.postMessage).not.toHaveBeenCalled();
        sendFromWebview(first, { type: 'ready' });
        await vi.waitFor(() => expect(first.webview.postMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'data', reset: false })));

        root = 'D:\\\\other';
        workspaceListener?.();
        await vi.waitFor(() => expect(first.webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'data', reset: true })));
    });

    it('does not reset when another worktree resolves to the same repository root and keeps its watcher', async () => {
        activate({ extensionUri: vscode.Uri.file(path.resolve('packages/flow')), subscriptions: [] } as never);
        openCommand('jarvis.openMessageLog')();
        const panel = panels[0];
        sendFromWebview(panel, { type: 'ready' });
        await vi.waitFor(() => expect(panel.webview.postMessage).toHaveBeenCalledTimes(1));
        workspaceListener?.();
        await vi.waitFor(() => expect(panel.webview.postMessage).toHaveBeenCalledTimes(2));
        expect(panel.webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'logData', reset: false }));
        expect(watchers).toHaveLength(1);
    });

    it.each([
        ['jarvis.openMessageFlow', 'data'],
        ['jarvis.openMessageLog', 'logData'],
    ])('resets %s when its opened workspace changes after an earlier switch', async (command, type) => {
        activate({ extensionUri: vscode.Uri.file(path.resolve('packages/flow')), subscriptions: [] } as never);
        root = 'D:\\\\other';
        openCommand(command)();
        const panel = panels[0];
        sendFromWebview(panel, { type: 'ready' });
        await vi.waitFor(() => expect(panel.webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ type, reset: false })));
        root = 'C:\\\\repo';
        workspaceListener?.();
        await vi.waitFor(() => expect(panel.webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ type, reset: true })));
        expect(watchers).toHaveLength(2);
        expect(watchers[0].dispose).toHaveBeenCalledOnce();
    });

    it('REQ_FLOW_DATASOURCE AC-5 and REQ_FLOW_REQUEUE AC-8: reads and requeues at the resolved root', async () => {
        const main = fs.mkdtempSync(path.join(os.tmpdir(), 'flow-root-'));
        const other = fs.mkdtempSync(path.join(os.tmpdir(), 'flow-other-'));
        const worktree = fs.mkdtempSync(path.join(os.tmpdir(), 'flow-worktree-'));
        try {
            const admin = path.join(main, '.git', 'worktrees', 'test');
            fs.mkdirSync(admin, { recursive: true });
            fs.writeFileSync(path.join(admin, 'commondir'), path.join('..', '..'));
            fs.writeFileSync(path.join(worktree, '.git'), `gitdir: ${admin}\n`);
            const archive = path.join(main, '.jarvis', 'messages', 'archive');
            fs.mkdirSync(archive, { recursive: true });
            const entry = { sender: 'Sender', destination: 'Target', text: 'one', timestamp: '2026-01-01T00:00:00.000Z' };
            fs.writeFileSync(path.join(archive, 'message.json'), JSON.stringify(entry));
            const scanner = new ActorScanner(() => '', () => {});
            const engine = new JarvisEngine(scanner);
            vi.mocked(vscode.extensions.getExtension).mockReturnValueOnce({
                exports: { version: 2, resolveWorkspaceRoot: engine.resolveWorkspaceRoot.bind(engine) },
            } as vscode.Extension<unknown>);
            Object.assign(vscode.workspace, { workspaceFolders: [{ uri: { fsPath: worktree } }] });
            activate({ extensionUri: vscode.Uri.file(path.resolve('packages/flow')), subscriptions: [] } as never);
            openCommand('jarvis.openMessageLog')();
            const panel = panels[0];
            sendFromWebview(panel, { type: 'ready' });
            await vi.waitFor(() => expect(panel.webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({
                type: 'logData', payload: [expect.objectContaining(entry)],
            })));
            expect(watchers[0].pattern.base.fsPath).toBe(path.join(main, '.jarvis', 'messages'));
            expect(watchers[0].pattern.pattern).toBe('archive/*.json');
            const receive = panel.webview.onDidReceiveMessage.mock.calls[0][0];
            receive({ type: 'requeue', entry });
            const inbox = path.join(main, '.jarvis', 'messages', 'inbox');
            await vi.waitFor(() => expect(fs.existsSync(inbox) && fs.readdirSync(inbox).length).toBe(1));
            await vi.waitFor(() => expect(panel.webview.postMessage).toHaveBeenCalledWith({ type: 'requeueResult', ok: true }));
            const file = fs.readdirSync(inbox)[0];
            expect(JSON.parse(fs.readFileSync(path.join(inbox, file), 'utf8'))).toEqual(entry);
            expect(fs.existsSync(path.join(worktree, '.jarvis', 'messages', 'inbox'))).toBe(false);
            Object.assign(vscode.workspace, { workspaceFolders: [{ uri: { fsPath: other } }] });
            workspaceListener?.();
            await vi.waitFor(() => expect(panel.webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({
                type: 'logData', payload: [], reset: true,
            })));
        } finally {
            fs.rmSync(main, { recursive: true, force: true });
            fs.rmSync(other, { recursive: true, force: true });
            fs.rmSync(worktree, { recursive: true, force: true });
        }
    });

    it('posts a clean empty state when there is no resolved workspace', async () => {
        root = undefined;
        (vscode.workspace as unknown as { workspaceFolders: undefined }).workspaceFolders = undefined;
        activate({ extensionUri: vscode.Uri.file(path.resolve('packages/flow')), subscriptions: [] } as never);
        openCommand('jarvis.openMessageLog')();
        sendFromWebview(panels[0], { type: 'ready' });
        await vi.waitFor(() => expect(panels[0].webview.postMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'logData', payload: [] })));
        expect(watchers).toHaveLength(0);
    });

    it.each([
        ['jarvisMessageFlow', 'data'],
        ['jarvisMessageLog', 'logData'],
    ])('adopts a serialized %s panel into the singleton lifecycle', async (viewType, type) => {
        activate({ extensionUri: vscode.Uri.file(path.resolve('packages/flow')), subscriptions: [] } as never);
        const restored = {
            visible: true,
            webview: {
                html: '',
                postMessage: vi.fn(),
                onDidReceiveMessage: vi.fn(() => ({ dispose: vi.fn() })),
                asWebviewUri: vi.fn(() => ({ toString: () => 'webview.js' })),
                cspSource: 'test-source',
                options: {},
            },
            onDidDispose: vi.fn(),
            onDidChangeViewState: vi.fn(),
            reveal: vi.fn(),
            dispose: vi.fn(),
        } as unknown as vscode.WebviewPanel;

        await serializers.get(viewType)!.deserializeWebviewPanel(restored, {});
        expect(restored.webview.postMessage).not.toHaveBeenCalled();
        sendFromWebview(restored as unknown as WebviewLike, { type: 'ready' });
        await vi.waitFor(() => expect(restored.webview.postMessage).toHaveBeenCalledWith(expect.objectContaining({ type, reset: false })));
        expect(restored.webview.html).not.toBe('');
        expect(restored.webview.onDidReceiveMessage).toHaveBeenCalledOnce();
        const command = viewType === 'jarvisMessageFlow' ? 'jarvis.openMessageFlow' : 'jarvis.openMessageLog';
        openCommand(command)();
        expect(restored.reveal).toHaveBeenCalledOnce();
        expect(panels).toHaveLength(0);
        const duplicate = { ...restored, dispose: vi.fn() };
        await serializers.get(viewType)!.deserializeWebviewPanel(duplicate, {});
        expect(duplicate.dispose).toHaveBeenCalledOnce();
        expect(restored.reveal).toHaveBeenCalledTimes(2);
        workspaceListener?.();
        await vi.waitFor(() => expect(restored.webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ type, reset: false })));
        root = 'D:\\\\other';
        workspaceListener?.();
        await vi.waitFor(() => expect(restored.webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ type, reset: true })));
        const dispose = vi.mocked(restored.onDidDispose).mock.calls[0][0];
        dispose();
        expect(watchers.every(w => w.dispose.mock.calls.length === 1)).toBe(true);
        openCommand(command)();
        expect(panels).toHaveLength(1);
    });
});

describe('SPEC_FLOW_ARCHIVEWATCH: watcher-driven updates', () => {
    function archiveRoot(): string {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'flow-watch-'));
        fs.mkdirSync(path.join(dir, '.jarvis', 'messages', 'archive'), { recursive: true });
        return dir;
    }
    const write = (dir: string, name: string, text: string, timestamp: string) =>
        fs.writeFileSync(path.join(dir, '.jarvis', 'messages', 'archive', name), JSON.stringify({ sender: 'S', destination: 'D', text, timestamp }));

    it('AC-1/AC-2: a burst of archive events pushes one update; hidden names are ignored; no timer survives', async () => {
        const dir = archiveRoot();
        const intervals = vi.spyOn(globalThis, 'setInterval');
        try {
            root = dir;
            activate({ extensionUri: vscode.Uri.file(path.resolve('packages/flow')), subscriptions: [] } as never);
            openCommand('jarvis.openMessageFlow')();
            const panel = panels[0];
            sendFromWebview(panel, { type: 'ready' });
            await vi.waitFor(() => expect(panel.webview.postMessage).toHaveBeenCalledTimes(1));

            write(dir, '2026-01-01T00-00-00.000Z-a.json', 'one', '2026-01-01T00:00:00.000Z');
            watchers[0].fire('.x.json');
            await new Promise(resolve => setTimeout(resolve, 300));
            expect(panel.webview.postMessage).toHaveBeenCalledTimes(1);

            watchers[0].fire('2026-01-01T00-00-00.000Z-a.json');
            watchers[0].fire('2026-01-01T00-00-00.000Z-a.json');
            await vi.waitFor(() => expect(panel.webview.postMessage).toHaveBeenCalledTimes(2));
            await new Promise(resolve => setTimeout(resolve, 300));
            expect(panel.webview.postMessage).toHaveBeenCalledTimes(2);
            expect(vi.mocked(panel.webview.postMessage).mock.calls[1][0].payload.entries.map((e: { text: string }) => e.text)).toEqual(['one']);
            expect(intervals).not.toHaveBeenCalled();
        } finally {
            intervals.mockRestore();
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    it('AC-5: loads nothing while the panel is hidden and catches up when it becomes visible', async () => {
        const dir = archiveRoot();
        try {
            root = dir;
            activate({ extensionUri: vscode.Uri.file(path.resolve('packages/flow')), subscriptions: [] } as never);
            openCommand('jarvis.openMessageFlow')();
            const panel = panels[0] as unknown as { visible: boolean; onDidChangeViewState: ReturnType<typeof vi.fn> } & (typeof panels)[number];
            sendFromWebview(panel, { type: 'ready' });
            await vi.waitFor(() => expect(panel.webview.postMessage).toHaveBeenCalledTimes(1));

            panel.visible = false;
            write(dir, '2026-01-01T00-00-00.000Z-a.json', 'one', '2026-01-01T00:00:00.000Z');
            watchers[0].fire('2026-01-01T00-00-00.000Z-a.json');
            await new Promise(resolve => setTimeout(resolve, 300));
            expect(panel.webview.postMessage).toHaveBeenCalledTimes(1);

            panel.visible = true;
            panel.onDidChangeViewState.mock.calls[0][0]();
            await vi.waitFor(() => expect(panel.webview.postMessage).toHaveBeenCalledTimes(2));
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    it('SPEC_FLOW_LOGVIEWER: scrolledDown pauses pushes and atTop resumes with one refresh', async () => {
        const dir = archiveRoot();
        try {
            root = dir;
            activate({ extensionUri: vscode.Uri.file(path.resolve('packages/flow')), subscriptions: [] } as never);
            openCommand('jarvis.openMessageLog')();
            const panel = panels[0];
            sendFromWebview(panel, { type: 'ready' });
            await vi.waitFor(() => expect(panel.webview.postMessage).toHaveBeenCalledTimes(1));

            sendFromWebview(panel, { type: 'scrolledDown' });
            write(dir, '2026-01-01T00-00-00.000Z-a.json', 'one', '2026-01-01T00:00:00.000Z');
            watchers[0].fire('2026-01-01T00-00-00.000Z-a.json');
            await new Promise(resolve => setTimeout(resolve, 300));
            expect(panel.webview.postMessage).toHaveBeenCalledTimes(1);

            sendFromWebview(panel, { type: 'atTop' });
            await vi.waitFor(() => expect(panel.webview.postMessage).toHaveBeenCalledTimes(2));
            expect(vi.mocked(panel.webview.postMessage).mock.calls[1][0].payload).toHaveLength(1);
        } finally {
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });
});
