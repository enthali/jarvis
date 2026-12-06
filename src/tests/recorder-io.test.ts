/**
 * SPEC_REC_CAPTURE (parent side), SPEC_REC_ENGINE (parent side), SPEC_REC_BUTTON / SPEC_REC_SETTINGS
 * (manifest), SPEC_REC_LIVEVIEW (page), SPEC_MOD_REC_PKG.
 */
import { describe, expect, it, vi } from 'vitest';
import { EventEmitter } from 'events';
import { PassThrough } from 'stream';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vm from 'vm';
import { PowerShellCapture, pickShell, CAPTURE_READY_TIMEOUT_MS } from '../../packages/recorder/src/capture';
import { WorkerEngine } from '../../packages/recorder/src/engine';
import { buildHtml, LiveView, secondaryColumn } from '../../packages/recorder/src/liveView';
import {
    activate as activateRecorder, dictationModelDir, MODEL_MISSING_MESSAGE, notifyPickItems, openNotifyOverview,
} from '../../packages/recorder/src/extension';
import { Emitter } from '../../packages/recorder/src/emitter';
import { PendingNotificationStore } from '../../packages/recorder/src/pendingNotifications';
import * as vscode from 'vscode';

const pkgDir = path.resolve(__dirname, '../../packages/recorder');
const read = (rel: string): string => fs.readFileSync(path.join(pkgDir, rel), 'utf8');

class FakeChild extends EventEmitter {
    stdout = new PassThrough();
    stderr = new PassThrough();
    stdin = new PassThrough();
    exitCode: number | null = null;
    killed = false;
    sent: unknown[] = [];
    kill() { this.killed = true; this.exit(null); return true; }
    exit(code: number | null) { this.exitCode = code ?? 1; this.emit('exit', code, code === null ? 'SIGTERM' : null); this.emit('close', code); }
    send(m: unknown, cb?: (e: Error | null) => void) { this.sent.push(m); cb?.(null); return true; }
    err(line: object | string) { this.stderr.write((typeof line === 'string' ? line : JSON.stringify(line)) + '\n'); }
}

function makeCapture() {
    const child = new FakeChild();
    const cap = new PowerShellCapture('capture.ps1', (() => child) as never, 'pwsh');
    return { child, cap };
}

describe('PowerShellCapture (SPEC_REC_CAPTURE)', () => {
    it('both sources ready: start resolves, chunks are relayed', async () => {
        const { child, cap } = makeCapture();
        const got: number[] = [];
        cap.onData(c => got.push(c.length));
        const started = cap.start();
        child.err({ event: 'ready', mic: true, speaker: true });
        await expect(started).resolves.toEqual({ mic: true, speaker: true });
        child.stdout.write(Buffer.alloc(8192));
        await new Promise(r => setImmediate(r));
        expect(got).toEqual([8192]);
    });

    it('one source missing: start resolves and names which', async () => {
        const { child, cap } = makeCapture();
        const started = cap.start();
        child.err({ event: 'ready', mic: false, speaker: true });
        await expect(started).resolves.toEqual({ mic: false, speaker: true });
    });

    it('neither source: start rejects', async () => {
        const { child, cap } = makeCapture();
        const started = cap.start();
        child.err({ event: 'ready', mic: false, speaker: false });
        await expect(started).rejects.toThrow(/neither/);
    });

    it('a later loss of one source is reported, of the second is a failure', async () => {
        const { child, cap } = makeCapture();
        const lost: string[] = []; const fails: string[] = [];
        cap.onSourceLost(n => lost.push(n)); cap.onFailure(r => fails.push(r));
        const started = cap.start();
        child.err({ event: 'ready', mic: true, speaker: true });
        await started;
        child.err({ event: 'source', name: 'speaker', state: 'lost' });
        await new Promise(r => setImmediate(r));
        expect(lost).toEqual(['speaker']);
        child.err({ event: 'source', name: 'mic', state: 'lost' });
        await new Promise(r => setImmediate(r));
        expect(fails).toEqual(['both audio sources were lost']);
    });

    it('AC-4: an exit that was not asked for is a failure carrying the plain stderr text', async () => {
        const { child, cap } = makeCapture();
        const fails: string[] = [];
        cap.onFailure(r => fails.push(r));
        const started = cap.start();
        child.err({ event: 'ready', mic: true, speaker: true });
        await started;
        child.err('Add-Type : language mode is constrained');
        await new Promise(r => setImmediate(r));
        child.exit(1);
        expect(fails[0]).toContain('ended unexpectedly');
        expect(fails[0]).toContain('constrained');
    });

    it('an error event before ready rejects start with its message', async () => {
        const { child, cap } = makeCapture();
        const started = cap.start();
        child.err({ event: 'error', message: 'capture helper could not be compiled' });
        await expect(started).rejects.toThrow(/compiled/);
    });

    it('AC-3: stop closes stdin and waits for the exit; no failure is raised', async () => {
        const { child, cap } = makeCapture();
        const fails: string[] = [];
        cap.onFailure(r => fails.push(r));
        const started = cap.start();
        child.err({ event: 'ready', mic: true, speaker: true });
        await started;
        let stdinEnded = false;
        child.stdin.on('finish', () => { stdinEnded = true; setTimeout(() => child.exit(0), 5); });
        await cap.stop();
        expect(stdinEnded).toBe(true);
        expect(fails).toEqual([]);
        expect(child.killed).toBe(false);
    });

    it('QM F-2 / AC-5: a helper that never reports ready fails the start after 15 s and is killed', async () => {
        vi.useFakeTimers();
        try {
            const { child, cap } = makeCapture();
            const started = cap.start();
            const outcome = started.then(() => 'resolved', (e: Error) => e.message);
            await vi.advanceTimersByTimeAsync(CAPTURE_READY_TIMEOUT_MS - 100);
            expect(child.killed).toBe(false);
            await vi.advanceTimersByTimeAsync(200);
            await expect(outcome).resolves.toMatch(/did not report ready within 15 seconds/);
            expect(CAPTURE_READY_TIMEOUT_MS).toBe(15000);
            expect(child.killed).toBe(true);
        } finally { vi.useRealTimers(); }
    });

    it('QM F-2: stop() while the start waits for ready settles the start (no hang), no failure event', async () => {
        const { child, cap } = makeCapture();
        const fails: string[] = [];
        cap.onFailure(r => fails.push(r));
        const started = cap.start();
        const outcome = started.then(() => 'resolved', (e: Error) => e.message);
        child.stdin.on('finish', () => setTimeout(() => child.exit(0), 5));
        await cap.stop();
        await expect(outcome).resolves.toBe('capture start was cancelled');
        expect(fails).toEqual([]);
    });

    it('pickShell prefers pwsh when it is on PATH, otherwise powershell', () => {
        // Folders without a drive letter: the PATH delimiter is ':' on Linux.
        const env = { PATH: ['a', 'b'].join(path.delimiter) };
        expect(pickShell(env, p => p === path.join('b', 'pwsh.exe'))).toBe('pwsh');
        expect(pickShell(env, () => false)).toBe('powershell');
    });
});

function makeEngine() {
    const child = new FakeChild();
    let forkOpts: { env?: NodeJS.ProcessEnv; serialization?: string; stdio?: unknown } = {};
    const engine = new WorkerEngine({
        workerPath: 'w.js', sdkDir: 'sdk', modelDir: 'model',
        forkFn: ((_p: string, _a: string[], o: typeof forkOpts) => { forkOpts = o; return child; }) as never,
    });
    return { child, engine, opts: () => forkOpts };
}

describe('WorkerEngine (SPEC_REC_ENGINE)', () => {
    it('starts the worker as a child with the documented environment and sends init with language auto', async () => {
        const { child, engine, opts } = makeEngine();
        const started = engine.start();
        expect(opts().env?.ELECTRON_RUN_AS_NODE).toBe('1');
        expect(opts().env?.ORT_TELEMETRY_DISABLED).toBe('1');
        expect(opts().serialization).toBe('advanced');
        expect(child.sent[0]).toEqual({ t: 'init', sdkDir: 'sdk', modelDir: 'model', language: 'auto' });
        child.emit('message', { t: 'ready' });
        await expect(started).resolves.toBeUndefined();
    });

    it('forwards audio over IPC and passes text deltas on unchanged, tags included', async () => {
        const { child, engine } = makeEngine();
        const texts: string[] = [];
        engine.onText(t => texts.push(t));
        const started = engine.start();
        child.emit('message', { t: 'ready' });
        await started;
        engine.push(new Uint8Array([1, 2]));
        child.emit('message', { t: 'text', delta: ' Hallo <de-DE>' });
        expect(child.sent[1]).toEqual({ t: 'audio', data: new Uint8Array([1, 2]) });
        expect(texts).toEqual([' Hallo <de-DE>']);
    });

    it('finish resolves after final', async () => {
        const { child, engine } = makeEngine();
        const started = engine.start();
        child.emit('message', { t: 'ready' });
        await started;
        const fin = engine.finish();
        expect(child.sent.at(-1)).toEqual({ t: 'finish' });
        child.emit('message', { t: 'final', text: 'x' });
        await expect(fin).resolves.toBeUndefined();
    });

    it('SPEC_REC_ENGINE AC-5 / D-56: dispose() is an expected end (no failure) and resolves a pending finish()', async () => {
        const { child, engine } = makeEngine();
        const fails: string[] = [];
        engine.onFailure(r => fails.push(r));
        const started = engine.start();
        child.emit('message', { t: 'ready' });
        await started;
        let finished = false;
        const fin = engine.finish().then(() => { finished = true; });
        expect(finished).toBe(false);
        engine.dispose();
        await fin;
        expect(finished).toBe(true);
        expect(child.killed).toBe(true);
        expect(fails).toEqual([]);
        expect(engine.failure).toBeUndefined();
    });

    it('QM F-2 / AC-11: the failure reason is kept for a late check; dispose settles a start that waits for ready', async () => {
        const a = makeEngine();
        expect(a.engine.failure).toBeUndefined();
        const s = a.engine.start();
        a.child.emit('message', { t: 'error', message: 'boom' });
        await expect(s).rejects.toThrow('boom');
        expect(a.engine.failure).toBe('boom');

        const b = makeEngine();
        const pending = b.engine.start();
        const outcome = pending.then(() => 'resolved', (e: Error) => e.message);
        b.engine.dispose();
        await expect(outcome).resolves.toMatch(/cancelled/);
        expect(b.engine.failure).toBeUndefined();
        expect(b.child.killed).toBe(true);
    });

    it('an error message fails start once, kills the worker, ignores later audio and resolves finish at once', async () => {
        const { child, engine } = makeEngine();
        const fails: string[] = [];
        engine.onFailure(r => fails.push(r));
        const started = engine.start();
        child.emit('message', { t: 'error', message: 'model could not be loaded' });
        await expect(started).rejects.toThrow('model could not be loaded');
        child.emit('message', { t: 'error', message: 'again' });
        expect(fails).toEqual(['model could not be loaded']);
        expect(child.killed).toBe(true);
        const sentBefore = child.sent.length;
        engine.push(new Uint8Array(1));
        expect(child.sent.length).toBe(sentBefore);
        await expect(engine.finish()).resolves.toBeUndefined();
    });

    it('an unexpected exit of the worker is a failure; the exit after final is not', async () => {
        const a = makeEngine();
        const fails: string[] = [];
        a.engine.onFailure(r => fails.push(r));
        const s = a.engine.start();
        a.child.emit('message', { t: 'ready' });
        await s;
        a.child.exit(null);
        expect(fails[0]).toContain('ended unexpectedly');

        const b = makeEngine();
        const fails2: string[] = [];
        b.engine.onFailure(r => fails2.push(r));
        const s2 = b.engine.start();
        b.child.emit('message', { t: 'ready' });
        await s2;
        const fin = b.engine.finish();
        b.child.emit('message', { t: 'final', text: '' });
        await fin;
        b.child.exit(0);
        expect(fails2).toEqual([]);
    });
});

describe('manifest (SPEC_REC_SETTINGS, SPEC_REC_BUTTON, SPEC_MOD_REC_PKG)', () => {
    const pkg = JSON.parse(read('package.json'));

    it('SPEC_REC_SETTINGS AC-1/AC-2: automatic and deferred settings and nothing named after the retired pipeline', () => {
        const groups = pkg.contributes.configuration;
        expect(groups).toHaveLength(1);
        expect(groups[0].title).toBe('Jarvis Recorder');
        expect(Object.keys(groups[0].properties)).toEqual(['jarvis.recording.enabled', 'jarvis.recording.deferNotification']);
        expect(groups[0].properties['jarvis.recording.enabled']).toMatchObject({ type: 'boolean', default: false });
        expect(groups[0].properties['jarvis.recording.deferNotification']).toMatchObject({ type: 'boolean', default: false });
        const text = JSON.stringify(pkg).toLowerCase();
        for (const word of ['whisper', 'stoprecording', 'checktranscripts', 'recordingactive', 'jarvisproject', 'jarvisevent']) {
            expect(text).not.toContain(word);
        }
    });

    it('SPEC_REC_BUTTON AC-1: start, show and Notify Actor commands, no stop command', () => {
        expect(pkg.contributes.commands.map((c: { command: string }) => c.command)).toEqual([
            'jarvis.startRecording', 'jarvis.showRecording', 'jarvis.notifyPendingRecording', 'jarvis.openTranscriptInRecorder',
        ]);
        expect(pkg.contributes.commands.map((c: { title: string }) => c.title)).toEqual([
            'Jarvis: Start Recording', 'Jarvis: Show Running Recording', 'Jarvis: Notify Actor', 'Jarvis: Open Transcript in Recorder View',
        ]);
    });

    it('SPEC_REC_BUTTON AC-2/AC-3: inline actions on jarvisActor nodes, show without a setting condition', () => {
        const inline = pkg.contributes.menus['view/item/context'] as { command: string; when: string; group: string }[];
        const start = inline.find(i => i.command === 'jarvis.startRecording')!;
        const show = inline.find(i => i.command === 'jarvis.showRecording')!;
        expect(start.when).toContain('viewItem == jarvisActor');
        expect(start.when).toContain('config.jarvis.recording.enabled == true');
        expect(start.when).toContain('jarvis.recordingRunning != true');
        expect(show.when).toContain('jarvis.recordingRunning == true');
        expect(show.when).not.toContain('config.');
        expect(start.group).toBe('inline');
        expect(show.group).toBe('inline');
    });

    it('SPEC_REC_BUTTON AC-4: the palette offers start when enabled; show is hidden', () => {
        const palette = pkg.contributes.menus.commandPalette as { command: string; when: string }[];
        expect(palette.find(p => p.command === 'jarvis.startRecording')?.when).toBe('config.jarvis.recording.enabled == true');
        expect(palette.find(p => p.command === 'jarvis.showRecording')?.when).toBe('false');
        expect(palette.find(p => p.command === 'jarvis.notifyPendingRecording')?.when).toBe('config.jarvis.recording.enabled == true || jarvis.recordingPending == true');
        expect(palette.find(p => p.command === 'jarvis.openTranscriptInRecorder')?.when).toBe('config.jarvis.recording.enabled == true || jarvis.recordingPending == true');
        expect(pkg.contributes.menus['explorer/context'][0].command).toBe('jarvis.openTranscriptInRecorder');
        expect(pkg.contributes.menus['editor/title'][0].command).toBe('jarvis.openTranscriptInRecorder');
        expect(pkg.contributes.menus['view/item/context']).toContainEqual({
            command: 'jarvis.openTranscriptInRecorder',
            when: 'view == jarvisActors && viewItem == jarvisActorFile:transcript',
            group: 'open',
        });
    });

    it('the heavy parts are not in the VSIX: no dependencies, helper and manifest ship as resources', () => {
        expect(Object.keys(pkg.dependencies ?? {})).toEqual(['jarvis-core']);
        const ignore = read('.vscodeignore');
        expect(ignore).not.toMatch(/^resources/m);
        expect(fs.existsSync(path.join(pkgDir, 'resources', 'capture.ps1'))).toBe(true);
        expect(fs.existsSync(path.join(pkgDir, 'resources', 'components.json'))).toBe(true);
        expect(read('build.js')).toContain('engineWorker');
    });
});

describe('extension wiring (SPEC_REC_SETTINGS, SPEC_REC_COMPONENTS)', () => {
    const src = read('src/extension.ts');

    it('unregisters the legacy heartbeat job on activation', () => {
        expect(src).toContain("'Jarvis: Check Transcripts'");
        expect(src).toContain('api.unregisterJob(LEGACY_JOB)');
    });

    it('guards the core API version and reads markActor defensively', () => {
        expect(src).toContain('api.version !== 2');
        expect(src).toContain("typeof api.markActor !== 'function'");
    });

    it('dispatches through api.sendMessage with the sender Recorder', () => {
        expect(src).toContain("api.sendMessage(actorName, 'Recorder', text)");
        expect(src).not.toContain('internalAppendMessage');
    });

    it('derives the dictation model cache three directories above the global storage', () => {
        const root = path.parse(process.cwd()).root;
        const storage = path.join(root, 'u', 'Code', 'User', 'globalStorage', 'enthali.jarvis-recorder');
        expect(dictationModelDir(storage)).toBe(path.join(root, 'u', 'Code', 'chatDictationModels'));
        expect(MODEL_MISSING_MESSAGE).toContain('not with the cloud model');
    });

    it('opens an Actor tree transcript node target in Recorder View with pending eligibility', async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-recorder-actor-tree-'));
        const actorFolder = path.join(dir, 'actors', 'Alpha');
        const transcriptPath = path.join(actorFolder, 'transcripts', 'meeting.txt');
        fs.mkdirSync(path.dirname(transcriptPath), { recursive: true });
        fs.writeFileSync(transcriptPath, 'Actor tree transcript');
        const handlers = new Map<string, (target?: unknown) => unknown>();
        const panels: any[] = [];
        const subscriptions: { dispose(): void }[] = [];
        const actor = { id: 'a1', name: 'Alpha', address: 'Alpha', folder: actorFolder, summary: 'A' };
        const pending = { id: 'p1', actorId: 'a1', actorName: 'Alpha', transcriptPath, startedAt: 1 };
        const old = {
            getExtension: (vscode.extensions as any).getExtension,
            registerCommand: (vscode.commands as any).registerCommand,
            executeCommand: (vscode.commands as any).executeCommand,
            createOutputChannel: (vscode.window as any).createOutputChannel,
            createStatusBarItem: (vscode.window as any).createStatusBarItem,
            createWebviewPanel: (vscode.window as any).createWebviewPanel,
            tabGroups: (vscode.window as any).tabGroups,
            StatusBarAlignment: (vscode as any).StatusBarAlignment,
        };

        try {
            (vscode.extensions as any).getExtension = vi.fn(() => ({ exports: {
                version: 2,
                unregisterJob: vi.fn(),
                listActors: () => [actor],
                sendMessage: vi.fn(),
            } }));
            (vscode.commands as any).registerCommand = vi.fn((id: string, handler: (target?: unknown) => unknown) => {
                handlers.set(id, handler);
                return { dispose: vi.fn() };
            });
            (vscode.commands as any).executeCommand = vi.fn();
            (vscode.window as any).createOutputChannel = () => ({
                dispose: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn(),
            });
            (vscode.window as any).createStatusBarItem = () => ({
                command: undefined, text: '', tooltip: '', show: vi.fn(), hide: vi.fn(), dispose: vi.fn(),
            });
            (vscode.window as any).createWebviewPanel = vi.fn((_type, title) => {
                const panel = {
                    title,
                    webview: {
                        cspSource: 'csp', html: '', postMessage: vi.fn(),
                        onDidReceiveMessage: vi.fn(),
                    },
                    reveal: vi.fn(), dispose: vi.fn(),
                    onDidDispose: vi.fn(() => ({ dispose: vi.fn() })),
                };
                panels.push(panel);
                return panel;
            });
            (vscode.window as any).tabGroups = { all: [{}, {}] };
            (vscode as any).StatusBarAlignment = { Right: 2 };

            activateRecorder({
                extensionPath: pkgDir,
                globalStorageUri: { fsPath: path.join(dir, 'storage') },
                workspaceState: {
                    get: (key: string, fallback: unknown) => key === 'jarvis.recorder.pendingNotifications' ? [pending] : fallback,
                    update: vi.fn(),
                },
                subscriptions,
            } as any);

            await handlers.get('jarvis.openTranscriptInRecorder')!({ filePath: transcriptPath });
            expect(panels).toHaveLength(1);
            panels[0].webview.onDidReceiveMessage.mock.calls[0][0]({ type: 'ready' });
            expect(panels[0].webview.postMessage).toHaveBeenCalledWith(expect.objectContaining({
                type: 'init', actor: 'Alpha', pendingId: 'p1', pending: true,
                text: 'Actor tree transcript',
            }));
        } finally {
            for (const subscription of subscriptions.splice(0)) { subscription.dispose(); }
            (vscode.extensions as any).getExtension = old.getExtension;
            (vscode.commands as any).registerCommand = old.registerCommand;
            (vscode.commands as any).executeCommand = old.executeCommand;
            (vscode.window as any).createOutputChannel = old.createOutputChannel;
            (vscode.window as any).createStatusBarItem = old.createStatusBarItem;
            (vscode.window as any).createWebviewPanel = old.createWebviewPanel;
            (vscode.window as any).tabGroups = old.tabGroups;
            (vscode as any).StatusBarAlignment = old.StatusBarAlignment;
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });
});

describe('transcript view (SPEC_REC_LIVEVIEW)', () => {
    it('placement: the last existing column, at least the second', () => {
        expect(secondaryColumn(1)).toBe(2);
        expect(secondaryColumn(2)).toBe(2);
        expect(secondaryColumn(4)).toBe(4);
    });

    it('Quick Pick shows Notify all first and entries by local start time and transcript filename', () => {
        const entries = [
            { id: 'b', actorId: 'b', actorName: 'Beta', transcriptPath: path.join('C:', 'two.txt'), startedAt: new Date(2026, 0, 2, 15, 4).getTime() },
            { id: 'a', actorId: 'a', actorName: 'Alpha', transcriptPath: path.join('C:', 'one.txt'), startedAt: new Date(2026, 0, 2, 9, 3).getTime() },
        ];

        const items = notifyPickItems(entries, -1);

        expect(items[0]).toMatchObject({ label: '$(bell) Notify all (2)', all: true });
        expect(items[2]).toMatchObject({ label: 'Alpha', description: '2026-01-02 09:03', detail: 'one.txt' });
        expect(items[3]).toMatchObject({ label: 'Beta', description: '2026-01-02 15:04', detail: 'two.txt' });
    });

    it('AC-6: text enters the page only through text nodes under a strict content security policy', () => {
        const html = buildHtml('NONCE', 'csp');
        expect(html).toContain("default-src 'none'");
        expect(html).toContain("script-src 'nonce-NONCE'");
        expect(html).toContain('createTextNode');
        expect(html).not.toMatch(/innerHTML|insertAdjacentHTML|outerHTML/);
    });

    it('AC-2/AC-3: end button, Actor, elapsed time, word count and the three button states', () => {
        const html = buildHtml('N', 'c');
        for (const id of ['id="end"', 'id="actor"', 'id="elapsed"', 'id="words"', 'id="text"']) { expect(html).toContain(id); }
        expect(html).toContain('End recording');
        expect(html).toContain('Recording ended');
        expect(html).toContain('Notify Actor');
        expect(html).toContain("type: 'notify'");
        expect(html).toContain('Finishing');
    });

    it('keeps three recording tabs, reinitializes active tabs from current state, and show() targets only the active recording', async () => {
        const changes = new Emitter<void>();
        const appends = new Emitter<{ delta: string; words: number }>();
        const state: any = {
            state: 'idle', actor: undefined, text: '', wordCount: 0, transcriptPath: undefined,
            lastPendingId: undefined, isActive: false, isShuttingDown: false,
            startedAt: undefined, endedAt: undefined,
            onDidChange: changes.event, onDidAppend: appends.event,
            elapsedMs: () => 0, end: vi.fn(),
        };
        const store = new PendingNotificationStore({
            load: () => [{ id: 'p1', actorId: 'a1', actorName: 'Alpha', transcriptPath: path.join(pkgDir, 'one.txt'), startedAt: 1 }],
            save: async () => undefined,
        });
        const panels: any[] = [];
        (vscode.window as any).tabGroups = { all: [{}, {}] };
        (vscode.window as any).createWebviewPanel = vi.fn((_type, title, _options) => {
            let disposed: (() => void) | undefined;
            const panel = {
                title,
                webview: {
                    cspSource: 'csp',
                    html: '',
                    postMessage: vi.fn(),
                    onDidReceiveMessage: vi.fn(),
                },
                reveal: vi.fn(),
                dispose: vi.fn(() => disposed?.()),
                onDidDispose: vi.fn((callback: () => void) => { disposed = callback; return { dispose: vi.fn() }; }),
            };
            panels.push(panel);
            return panel;
        });
        const view = new LiveView(state, store, async () => undefined);

        state.state = 'running'; state.isActive = true; state.actor = { id: 'a1', name: 'Alpha' };
        state.transcriptPath = path.join(pkgDir, 'one.txt'); state.text = 'first'; state.wordCount = 1;
        changes.fire();
        state.text = 'first and more'; state.wordCount = 3;
        panels[0].webview.onDidReceiveMessage.mock.calls[0][0]({ type: 'ready' });
        expect(panels[0].webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({
            type: 'init', state: 'running', text: 'first and more', words: 3,
        }));
        state.state = 'finishing'; changes.fire();
        panels[0].webview.onDidReceiveMessage.mock.calls[0][0]({ type: 'ready' });
        expect(panels[0].webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({
            type: 'init', state: 'finishing', text: 'first and more', words: 3,
        }));
        state.state = 'idle'; state.isActive = false; state.lastPendingId = 'p1'; changes.fire();
        panels[0].webview.onDidReceiveMessage.mock.calls[0][0]({ type: 'ready' });
        expect(panels[0].webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({
            type: 'init', state: 'done', pendingId: 'p1', pending: true, text: 'first and more', words: 3,
        }));

        state.state = 'running'; state.isActive = true; state.actor = { id: 'a2', name: 'Beta' };
        state.transcriptPath = path.join(pkgDir, 'two.txt'); state.text = 'second'; state.lastPendingId = undefined;
        changes.fire();
        expect(panels).toHaveLength(2);
        state.state = 'finishing'; changes.fire();
        state.state = 'idle'; state.isActive = false; state.lastPendingId = 'p2'; changes.fire();

        state.state = 'running'; state.isActive = true; state.actor = { id: 'a3', name: 'Gamma' };
        state.transcriptPath = path.join(pkgDir, 'three.txt'); state.text = 'third'; state.lastPendingId = undefined;
        changes.fire();
        expect(panels).toHaveLength(3);
        expect(panels[0].dispose).not.toHaveBeenCalled();
        expect(panels[1].dispose).not.toHaveBeenCalled();

        view.show();
        expect(panels[2].reveal).toHaveBeenCalled();
        expect(panels[0].reveal).not.toHaveBeenCalled();
        expect(panels[1].reveal).not.toHaveBeenCalled();
        await view.openFinished(path.join(pkgDir, 'three.txt'));
        expect(panels).toHaveLength(3);
        expect(panels[2].reveal).toHaveBeenCalledTimes(2);
        view.dispose();
    });

    it('reopens a transcript in its own tab using persisted pending state only', async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-recorder-reopen-'));
        const pendingPath = path.join(dir, 'pending.txt');
        const sentPath = path.join(dir, 'sent.txt');
        fs.writeFileSync(pendingPath, 'pending words');
        fs.writeFileSync(sentPath, 'sent words');
        const changes = new Emitter<void>();
        const appends = new Emitter<{ delta: string; words: number }>();
        const session: any = {
            state: 'idle', actor: undefined, text: '', wordCount: 0, transcriptPath: undefined,
            lastPendingId: undefined, isActive: false, isShuttingDown: false,
            onDidChange: changes.event, onDidAppend: appends.event,
            elapsedMs: () => 0, end: vi.fn(),
        };
        const store = new PendingNotificationStore({
            load: () => [{ id: 'pending', actorId: 'a1', actorName: 'Alpha', transcriptPath: pendingPath, startedAt: 1 }],
            save: async () => undefined,
        });
        const panels: any[] = [];
        (vscode.window as any).tabGroups = { all: [{}, {}] };
        (vscode.window as any).createWebviewPanel = vi.fn(() => {
            const panel = {
                webview: {
                    cspSource: 'csp', html: '', postMessage: vi.fn(),
                    onDidReceiveMessage: vi.fn(),
                },
                reveal: vi.fn(), dispose: vi.fn(),
                onDidDispose: vi.fn(() => ({ dispose: vi.fn() })),
            };
            panels.push(panel);
            return panel;
        });
        const view = new LiveView(session, store, async () => undefined);

        try {
            await view.openFinished(pendingPath);
            await view.openFinished(pendingPath);
            await view.openFinished(sentPath);

            expect(panels).toHaveLength(2);
            expect(panels[0].reveal).toHaveBeenCalledTimes(1);
            const pendingReady = panels[0].webview.onDidReceiveMessage.mock.calls[0][0];
            pendingReady({ type: 'ready' });
            expect(panels[0].webview.postMessage).toHaveBeenCalledWith(expect.objectContaining({
                type: 'init', pendingId: 'pending', pending: true, actor: 'Alpha',
            }));
            const sentReady = panels[1].webview.onDidReceiveMessage.mock.calls[0][0];
            sentReady({ type: 'ready' });
            const sentInit = panels[1].webview.postMessage.mock.calls.at(-1)![0];
            expect(sentInit).toMatchObject({ type: 'init', pending: false });
            expect(sentInit.pendingId).toBeUndefined();
        } finally {
            view.dispose();
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    it('recreates the active finishing tab instead of caching partial transcript text', async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-recorder-finishing-reopen-'));
        const transcriptPath = path.join(dir, '2026-12-05_112500.txt');
        fs.writeFileSync(transcriptPath, 'partial words');
        const changes = new Emitter<void>();
        const appends = new Emitter<{ delta: string; words: number }>();
        const state: any = {
            state: 'running', actor: { id: 'a1', name: 'Alpha' }, text: 'partial words',
            wordCount: 2, transcriptPath, lastPendingId: undefined,
            isActive: true, isShuttingDown: false,
            onDidChange: changes.event, onDidAppend: appends.event,
            elapsedMs: () => 1000, end: vi.fn(),
        };
        const store = new PendingNotificationStore({ load: () => [], save: async () => undefined });
        const panels: any[] = [];
        (vscode.window as any).tabGroups = { all: [{}, {}] };
        (vscode.window as any).createWebviewPanel = vi.fn(() => {
            let disposed: (() => void) | undefined;
            const panel = {
                webview: {
                    cspSource: 'csp', html: '', postMessage: vi.fn(),
                    onDidReceiveMessage: vi.fn(),
                },
                reveal: vi.fn(),
                dispose: vi.fn(() => disposed?.()),
                onDidDispose: vi.fn((callback: () => void) => { disposed = callback; return { dispose: vi.fn() }; }),
            };
            panels.push(panel);
            return panel;
        });
        const view = new LiveView(state, store, async () => undefined);

        try {
            changes.fire();
            state.state = 'finishing';
            changes.fire();
            panels[0].dispose();

            await view.openFinished(transcriptPath);
            expect(panels).toHaveLength(2);
            panels[1].webview.onDidReceiveMessage.mock.calls[0][0]({ type: 'ready' });
            expect(panels[1].webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({
                type: 'init', state: 'finishing', text: 'partial words',
            }));

            fs.writeFileSync(transcriptPath, 'partial words and final words');
            state.text = 'partial words and final words';
            state.wordCount = 5;
            state.state = 'idle';
            state.isActive = false;
            state.lastPendingId = 'pending';
            (store as any).entries.push({ id: 'pending', actorId: 'a1', actorName: 'Alpha', transcriptPath, startedAt: 1 });
            changes.fire();

            await view.openFinished(transcriptPath);
            expect(panels).toHaveLength(2);
            panels[1].webview.onDidReceiveMessage.mock.calls[0][0]({ type: 'ready' });
            expect(panels[1].webview.postMessage).toHaveBeenLastCalledWith(expect.objectContaining({
                type: 'init', state: 'done', pendingId: 'pending', pending: true,
                text: 'partial words and final words', words: 5,
            }));
        } finally {
            view.dispose();
            fs.rmSync(dir, { recursive: true, force: true });
        }
    });

    it('opens a recording from the pending overview without notifying it', async () => {
        const entry = {
            id: 'p1', actorId: 'a1', actorName: 'Alpha',
            transcriptPath: path.join('C:', 'one.txt'), startedAt: 1,
        };
        const store = new PendingNotificationStore({ load: () => [entry], save: async () => undefined });
        const dispatcher = { notify: vi.fn() };
        const view = { openFinished: vi.fn().mockResolvedValue(undefined) };
        let triggerButton: ((event: any) => void) | undefined;
        const quickPick: any = {
            title: '', placeholder: '', items: [], selectedItems: [],
            onDidAccept: vi.fn(() => ({ dispose: vi.fn() })),
            onDidHide: vi.fn(() => ({ dispose: vi.fn() })),
            onDidTriggerItemButton: vi.fn((listener: (event: any) => void) => {
                triggerButton = listener;
                return { dispose: vi.fn() };
            }),
            show: vi.fn(), dispose: vi.fn(),
        };
        const previousCreateQuickPick = (vscode.window as any).createQuickPick;
        const previousQuickPickItemKind = (vscode as any).QuickPickItemKind;
        (vscode.window as any).createQuickPick = vi.fn(() => quickPick);
        (vscode as any).QuickPickItemKind = { Separator: -1 };

        try {
            const opened = openNotifyOverview([entry], store, dispatcher as any, view as any);
            await vi.waitFor(() => expect(quickPick.show).toHaveBeenCalled());
            expect(quickPick.title).toBe('Pending Recording Notifications (1)');
            expect(quickPick.placeholder).toContain('open in Recorder View');
            expect(quickPick.items[0].buttons).toHaveLength(1);

            triggerButton!({ item: quickPick.items[0] });
            await opened;

            expect(view.openFinished).toHaveBeenCalledWith(entry.transcriptPath, entry.actorName);
            expect(dispatcher.notify).not.toHaveBeenCalled();
        } finally {
            (vscode.window as any).createQuickPick = previousCreateQuickPick;
            (vscode as any).QuickPickItemKind = previousQuickPickItemKind;
        }
    });

    it('renders a pending recording as actionable Notify Actor and posts its recording id', () => {
        const listeners: Record<string, (event: { data: unknown }) => void> = {};
        const posted: unknown[] = [];
        const textNodes: string[] = [];
        const element = () => {
            const result = {
                disabled: false,
                textContent: '',
                scrollTop: 0,
                click: () => {},
                addEventListener: (_type: string, listener: () => void) => { result.click = listener; },
                appendChild: (node: { text: string }) => { textNodes.push(node.text); },
            };
            return result;
        };
        const elements: Record<string, ReturnType<typeof element>> = {
            end: element(),
            actor: element(),
            elapsed: element(),
            words: element(),
            text: element(),
        };
        const html = buildHtml('N', 'c');
        const script = html.match(/<script nonce="N">([\s\S]*?)<\/script>/)![1];
        vm.runInNewContext(script, {
            acquireVsCodeApi: () => ({ postMessage: (message: unknown) => posted.push(message) }),
            document: {
                getElementById: (id: string) => elements[id],
                createTextNode: (text: string) => ({ text }),
            },
            window: { addEventListener: (type: string, listener: (event: { data: unknown }) => void) => { listeners[type] = listener; } },
        });

        listeners.message({ data: {
            type: 'init', actor: 'Alpha', elapsed: '00:12', text: 'Hello', words: 1,
            state: 'done', pendingId: 'p1', pending: true, notified: false,
        } });

        expect(elements.end.disabled).toBe(false);
        expect(elements.end.textContent).toBe('Notify Actor');
        elements.end.click();
        expect(posted.at(-1)).toEqual({ type: 'notify', id: 'p1' });

        listeners.message({ data: { type: 'state', state: 'done', pending: false, notified: true } });
        expect(elements.end.disabled).toBe(true);
        expect(elements.end.textContent).toBe('Actor notified');
    });
});

describe('capture helper contract (SPEC_REC_CAPTURE)', () => {
    const ps = read('resources/capture.ps1');
    it('streams 16 kHz mono PCM16 in blocks of 4096 samples and writes JSON events to stderr', () => {
        expect(ps).toContain('const int BlockSamples = 4096;');
        expect(ps).toContain('const int OutRate = 16000;');
        for (const ev of ['\\"event\\":\\"ready\\"', '\\"event\\":\\"source\\"', '\\"event\\":\\"error\\"']) { expect(ps).toContain(ev); }
    });
    it('AC-1: opens no file for audio', () => {
        expect(ps).not.toMatch(/File\.(Create|Open|Write)|FileStream|Out-File|Set-Content/);
    });
    it('closing stdin stops the helper', () => {
        expect(ps).toContain('Console.OpenStandardInput');
    });
});

describe('retired pipeline is gone (artefact-removal check)', () => {
    it('no source or doc of the recorder package names the Whisper pipeline', () => {
        for (const rel of ['src/extension.ts', 'src/session.ts', 'src/liveView.ts', 'src/capture.ts']) {
            expect(read(rel).toLowerCase()).not.toMatch(/whisper|recorder\.py|\.recording\.json/);
        }
        expect(fs.existsSync(path.join(pkgDir, 'src', 'recording.ts'))).toBe(false);
    });
});
