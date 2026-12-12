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

vi.mock('vscode', async importOriginal => {
    const actual = await importOriginal<typeof import('vscode')>();
    return {
        ...actual,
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
    serializers.clear();
    workspaceListener = undefined;
    root = 'C:\\\\repo';
    vi.clearAllMocks();
});

function openCommand(name: string): () => void {
    const call = (vscode.commands.registerCommand as ReturnType<typeof vi.fn>).mock.calls.find(call => call[0] === name);
    return call?.[1] as () => void;
}

describe('SPEC_FLOW_WEBVIEW workspace following', () => {
    it('registers commands for Agents Window activation and posts reset on a different resolved root', () => {
        activate({ extensionUri: vscode.Uri.file(path.resolve('packages/flow')), subscriptions: [] } as never);
        openCommand('jarvis.openMessageFlow')();
        const first = panels[0];
        expect(first.webview.postMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'data', reset: false }));

        root = 'D:\\\\other';
        workspaceListener?.();
        expect(first.webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'data', reset: true }));
    });

    it('does not reset when another worktree resolves to the same repository root', () => {
        activate({ extensionUri: vscode.Uri.file(path.resolve('packages/flow')), subscriptions: [] } as never);
        openCommand('jarvis.openMessageLog')();
        const panel = panels[0];
        workspaceListener?.();
        expect(panel.webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ type: 'logData', reset: false }));
    });

    it.each([
        ['jarvis.openMessageFlow', 'data'],
        ['jarvis.openMessageLog', 'logData'],
    ])('resets %s when its opened workspace changes after an earlier switch', (command, type) => {
        activate({ extensionUri: vscode.Uri.file(path.resolve('packages/flow')), subscriptions: [] } as never);
        root = 'D:\\\\other';
        openCommand(command)();
        const panel = panels[0];
        expect(panel.webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ type, reset: false }));
        root = 'C:\\\\repo';
        workspaceListener?.();
        expect(panel.webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ type, reset: true }));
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
            expect(panel.webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({
                type: 'logData', payload: [expect.objectContaining(entry)],
            }));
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
            expect(panel.webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({
                type: 'logData', payload: [], reset: true,
            }));
        } finally {
            fs.rmSync(main, { recursive: true, force: true });
            fs.rmSync(other, { recursive: true, force: true });
            fs.rmSync(worktree, { recursive: true, force: true });
        }
    });

    it('posts a clean empty state when there is no resolved workspace', () => {
        root = undefined;
        (vscode.workspace as unknown as { workspaceFolders: undefined }).workspaceFolders = undefined;
        activate({ extensionUri: vscode.Uri.file(path.resolve('packages/flow')), subscriptions: [] } as never);
        openCommand('jarvis.openMessageLog')();
        expect(panels[0].webview.postMessage).toHaveBeenCalledWith(expect.objectContaining({ type: 'logData', payload: [] }));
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
            reveal: vi.fn(),
            dispose: vi.fn(),
        } as unknown as vscode.WebviewPanel;

        await serializers.get(viewType)!.deserializeWebviewPanel(restored, {});
        expect(restored.webview.postMessage).toHaveBeenCalledWith(expect.objectContaining({ type, reset: false }));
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
        expect(restored.webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ type, reset: false }));
        root = 'D:\\\\other';
        workspaceListener?.();
        expect(restored.webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({ type, reset: true }));
        const dispose = vi.mocked(restored.onDidDispose).mock.calls[0][0];
        dispose();
        openCommand(command)();
        expect(panels).toHaveLength(1);
    });
});
