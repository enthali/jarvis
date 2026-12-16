// settle-draft-specifications CR, written from the specification.
// Zero draft/open Needs; macOS wording; Flow requeue notifications (REQ_FLOW_REQUEUE AC-4/5,
// SPEC_FLOW_REQUEUE AC-6).
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { activate as activateFlow } from '../../packages/flow/src/extension';

const root = path.resolve(__dirname, '../..');
const read = (rel: string): string => fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n');

function rstFiles(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
        const full = path.join(dir, e.name);
        if (e.isDirectory()) { return ['changes', '_build', 'node_modules'].includes(e.name) ? [] : rstFiles(full); }
        return e.name.endsWith('.rst') ? [full] : [];
    });
}

describe('settled specifications: no Need is left draft or open', () => {
    it('no Need in docs/**/*.rst (outside docs/changes) carries :status: draft or :status: open', () => {
        const offenders = rstFiles(path.join(root, 'docs')).flatMap(f =>
            fs.readFileSync(f, 'utf8').split(/\r?\n/)
                .map((line, i) => ({ line, n: i + 1 }))
                .filter(x => /^\s*:status:\s*(draft|open)\s*$/.test(x.line))
                .map(x => `${path.relative(root, f)}:${x.n}`));
        expect(offenders).toEqual([]);
    });
});
describe('macOS verification wording in the Core docs', () => {
    for (const rel of ['docs/user guides/core.md', 'packages/core/README.md']) {
        it(`${rel} states macOS verified on 2026-11-24 and WSL/SSH unverified`, () => {
            const text = read(rel);
            expect(text).toMatch(/On macOS, the User verified on 2026-11-24 that Jarvis worked without issues/);
            expect(text).toMatch(/WSL and SSH were not verified/);
            expect(text).not.toMatch(/macOS[^.]*(not verified|unverified|untested)/i);
        });
    }
});

describe('REQ_FLOW_REQUEUE AC-4/AC-5: requeue shows a notification', () => {
    let handler: ((msg: unknown) => void) | undefined;
    let posted: { type?: string; ok?: boolean }[];
    let tmp: string;

    beforeEach(() => {
        tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-flow-requeue-'));
        Object.assign(vscode.workspace, { workspaceFolders: [{ uri: { fsPath: tmp } }] });
        posted = [];
        handler = undefined;
        const panel = {
            webview: {
                html: '', asWebviewUri: (u: unknown) => u, cspSource: '',
                postMessage: (m: { type?: string; ok?: boolean }) => { posted.push(m); return Promise.resolve(true); },
                onDidReceiveMessage: (fn: (m: unknown) => void) => { handler = fn; return { dispose() {} }; },
            },
            onDidDispose: () => ({ dispose() {} }), onDidChangeViewState: () => ({ dispose() {} }), reveal() {}, visible: true,
        };
        Object.assign(vscode.window, {
            createWebviewPanel: vi.fn(() => panel),
            createOutputChannel: () => ({ dispose() {}, info() {}, warn() {}, error() {} }),
        });
        vi.spyOn(vscode.extensions, 'getExtension').mockReturnValue({ exports: { version: 2 } } as vscode.Extension<unknown>);
    });
    afterEach(() => {
        vi.restoreAllMocks();
        fs.rmSync(tmp, { recursive: true, force: true });
    });

    async function openLogAndRequeue(entry: unknown): Promise<void> {
        const commands = new Map<string, () => void>();
        vi.spyOn(vscode.commands, 'registerCommand').mockImplementation(((id: string, fn: () => void) => {
            commands.set(id, fn);
            return { dispose() {} };
        }) as typeof vscode.commands.registerCommand);
        activateFlow({ subscriptions: [], extensionUri: { fsPath: tmp } } as unknown as vscode.ExtensionContext);
        commands.get('jarvis.openMessageLog')!();
        handler!({ type: 'requeue', entry });
        await vi.waitFor(() => expect(posted.some(m => m.type === 'requeueResult')).toBe(true));
    }

    it('a successful requeue shows an information message naming the destination', async () => {
        const info = vi.spyOn(vscode.window, 'showInformationMessage');
        const err = vi.spyOn(vscode.window, 'showErrorMessage');
        await openLogAndRequeue({ sender: 'a', destination: 'Bob', text: 'hi', timestamp: '2026-01-01T00:00:00.000Z' });
        expect(info).toHaveBeenCalledWith('Requeued to "Bob"');
        expect(err).not.toHaveBeenCalled();
        expect(posted.find(m => m.type === 'requeueResult')!.ok).toBe(true);
    });

    it('a failed requeue shows an error message naming the destination and the reason', async () => {
        Object.assign(vscode.workspace, { workspaceFolders: undefined });
        const info = vi.spyOn(vscode.window, 'showInformationMessage');
        const err = vi.spyOn(vscode.window, 'showErrorMessage');
        await openLogAndRequeue({ sender: 'a', destination: 'Bob', text: 'hi', timestamp: '2026-01-01T00:00:00.000Z' });
        expect(err).toHaveBeenCalledWith('Requeue to "Bob" failed: No workspace open');
        expect(info).not.toHaveBeenCalled();
        expect(posted.find(m => m.type === 'requeueResult')!.ok).toBe(false);
    });
});
