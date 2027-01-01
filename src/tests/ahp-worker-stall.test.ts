import { afterEach, describe, expect, it } from 'vitest';
import { fork, type ChildProcess } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { AhpWorkerClient, resolveWorkerScriptPath } from '../../packages/core/src/engine/ahp/workerClient';
import { BoundedEventQueue } from '../../packages/core/src/engine/ahp/workerMain';

const WORKER_SCRIPT = path.resolve(__dirname, '../../packages/core/out/ahpWorker.js');

// `npm test` builds the bundle in its pretest step, which is skipped when npm runs with ignore-scripts.
function requireWorkerBundle(): void {
    if (!fs.existsSync(WORKER_SCRIPT)) {
        throw new Error(`Worker bundle missing: ${WORKER_SCRIPT}. Run "npm run compile:packages && npm run bundle --workspace jarvis-core" first.`);
    }
}

const tempDirs: string[] = [];
const cleanups: (() => Promise<void> | void)[] = [];

function mkTmp(): string {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-ahp-worker-'));
    tempDirs.push(dir);
    return dir;
}

function writeHostEntry(userDataDir: string, port: number, token: string): void {
    const dir = path.join(userDataDir, 'agent-host', 'local-endpoint', 'entries');
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'fake-host.json'), JSON.stringify({
        schemaVersion: 2,
        type: 'standalone',
        instanceId: 'fake-inst-1',
        pid: process.pid,
        protocolVersion: '1.0.0',
        connectionToken: token,
        endpoint: { type: 'tcp', host: '127.0.0.1', port },
    }));
}

function assertPidGone(pid: number): void {
    expect(() => process.kill(pid, 0)).toThrow();
}

async function waitForPidGone(pid: number, timeoutMs = 5_000): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        try {
            process.kill(pid, 0);
        } catch {
            return;
        }
        await new Promise(r => setTimeout(r, 25));
    }
    assertPidGone(pid);
}

async function until(pred: () => boolean, label: string, timeoutMs = 10_000): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    while (Date.now() < deadline) {
        if (pred()) { return; }
        await new Promise(r => setTimeout(r, 25));
    }
    throw new Error(`timed out waiting for: ${label}`);
}

interface FakeHostState {
    pings: number[];
    clientIds: string[];
    disconnects: number;
    connections: number;
}

/**
 * Runs a fake Agent Host WebSocket server in its own child process so blocking
 * the test runner's event loop synchronously does not freeze the host.
 */
async function startOutOfProcessFakeHost(token: string): Promise<{
    port: number;
    getState: () => Promise<FakeHostState>;
    emitBurst: (items: { method: string; params: unknown }[], delayMs?: number) => void;
    close: () => Promise<void>;
}> {
    const hostScript = path.join(mkTmp(), 'fake-host.js');
    const wsPath = require.resolve('ws');
    fs.writeFileSync(hostScript, `
const { WebSocketServer } = require(${JSON.stringify(wsPath)});
const token = process.env.FAKE_TOKEN;
const state = { pings: [], clientIds: [], disconnects: 0, connections: 0 };
let activeWs = null;
const wss = new WebSocketServer({ host: '127.0.0.1', port: 0 });
wss.on('listening', () => {
    process.send({ type: 'listening', port: wss.address().port });
});
wss.on('connection', (ws, req) => {
    const url = new URL(req.url || '/', 'http://127.0.0.1');
    if (url.searchParams.get('tkn') !== token) { ws.close(1008, 'bad token'); return; }
    state.connections++;
    activeWs = ws;
    ws.on('message', (raw) => {
        const msg = JSON.parse(String(raw));
        if (msg.method === 'initialize') {
            state.clientIds.push(msg.params && msg.params.clientId);
            ws.send(JSON.stringify({
                jsonrpc: '2.0',
                id: msg.id,
                result: {
                    protocolVersion: '1.0.0',
                    serverInfo: { name: 'fake-host' },
                    snapshots: [{ resource: 'ahp-root://', state: { agents: [] } }],
                },
            }));
        } else if (msg.method === 'listSessions') {
            ws.send(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: { items: [] } }));
        } else if (msg.method === 'ping') {
            state.pings.push(Date.now());
            ws.send(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: null }));
        } else if (msg.id !== undefined) {
            ws.send(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: { ok: true } }));
        }
    });
    ws.on('close', () => {
        state.disconnects++;
        if (activeWs === ws) { activeWs = null; }
    });
});
process.on('message', (msg) => {
    if (!msg) { return; }
    if (msg.type === 'state') {
        process.send({ type: 'state', state });
    } else if (msg.type === 'burst') {
        setTimeout(() => {
            if (!activeWs || activeWs.readyState !== 1) { return; }
            for (const item of msg.items) {
                activeWs.send(JSON.stringify({ jsonrpc: '2.0', method: item.method, params: item.params }));
            }
        }, msg.delayMs || 0);
    } else if (msg.type === 'close') {
        wss.close(() => process.exit(0));
    }
});
`);

    const child: ChildProcess = fork(hostScript, [], {
        env: { ...process.env, FAKE_TOKEN: token },
        stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
    });
    const port = await new Promise<number>((resolve, reject) => {
        child.once('message', (m: { type?: string; port?: number }) => {
            if (m?.type === 'listening' && typeof m.port === 'number') { resolve(m.port); }
            else { reject(new Error(`unexpected fake host message: ${JSON.stringify(m)}`)); }
        });
        child.once('error', reject);
        child.once('exit', code => reject(new Error(`fake host exited early (${code})`)));
    });

    const getState = (): Promise<FakeHostState> => new Promise(resolve => {
        const handler = (m: { type?: string; state?: FakeHostState }): void => {
            if (m?.type === 'state' && m.state) {
                child.removeListener('message', handler);
                resolve(m.state);
            }
        };
        child.on('message', handler);
        child.send({ type: 'state' });
    });

    const emitBurst = (items: { method: string; params: unknown }[], delayMs = 0): void => {
        child.send({ type: 'burst', items, delayMs });
    };

    const close = async (): Promise<void> => {
        if (child.exitCode !== null) { return; }
        await new Promise<void>(resolve => {
            const t = setTimeout(() => { try { child.kill(); } catch { /* ignore */ } resolve(); }, 2_000);
            child.once('exit', () => { clearTimeout(t); resolve(); });
            if (child.connected) { child.send({ type: 'close' }); } else { resolve(); }
        });
    };

    cleanups.push(close);
    return { port, getState, emitBurst, close };
}

function blockEventLoopSync(ms: number): void {
    const sab = new SharedArrayBuffer(4);
    const view = new Int32Array(sab);
    Atomics.wait(view, 0, 0, ms);
}

afterEach(async () => {
    while (cleanups.length) {
        await cleanups.pop()!();
    }
    while (tempDirs.length) {
        fs.rmSync(tempDirs.pop()!, { recursive: true, force: true });
    }
});

describe('AHP worker process isolation (K169)', () => {
    it('resolves worker script path: override -> ahpWorker.js -> workerMain.js', () => {
        const dir = mkTmp();
        expect(resolveWorkerScriptPath(undefined, dir)).toBe(path.join(dir, 'workerMain.js'));
        fs.writeFileSync(path.join(dir, 'ahpWorker.js'), '');
        expect(resolveWorkerScriptPath(undefined, dir)).toBe(path.join(dir, 'ahpWorker.js'));
        expect(resolveWorkerScriptPath('/custom/worker.js', dir)).toBe('/custom/worker.js');
    });

    it('BoundedEventQueue evicts oldest logs before notifications and tracks dropped counts', () => {
        let now = 1_000;
        const q = new BoundedEventQueue(3, 10_000, () => now);
        q.enqueueLog('info', 'log-1');
        q.enqueueNotification('root/sessionAdded', { idx: 1 });
        q.enqueueLog('info', 'log-2');
        // Overflow: should drop log-1 first, keeping notification 1 and log-2.
        q.enqueueNotification('root/sessionAdded', { idx: 2 });
        // Overflow again: should drop log-2, keeping both notifications.
        q.enqueueNotification('root/sessionAdded', { idx: 3 });
        // Overflow with only notifications: should drop notification 1.
        q.enqueueNotification('root/sessionAdded', { idx: 4 });

        const unsent = q.drainUnsent();
        expect(unsent.map(i => (i.message as { params?: { idx?: number } }).params?.idx)).toEqual([2, 3, 4]);
        expect(q.ack(unsent[unsent.length - 1].seq)).toEqual({ logs: 2, notifications: 1 });
        expect(q.size).toBe(0);

        // Age expiry
        q.enqueueLog('info', 'old-log');
        now += 15_000;
        expect(q.drainUnsent()).toEqual([]);
        expect(q.takeDroppedCounts()).toEqual({ logs: 1, notifications: 0 });
    });

    it('survives a >30 s synchronous parent event-loop stall with keepalive, ordered delivery, and clean shutdown', async () => {
        requireWorkerBundle();
        const token = 'stall-test-token';
        const userDataDir = mkTmp();
        const host = await startOutOfProcessFakeHost(token);
        writeHostEntry(userDataDir, host.port, token);

        const notifications: { method: string; idx?: number }[] = [];
        let ready = false;
        let disconnected = false;
        let crashed = false;
        const worker = new AhpWorkerClient({
            workerScriptPath: WORKER_SCRIPT,
            config: {
                userDataDir,
                clientId: 'jarvis-core-stall-test',
                retryBaseDelayMs: 50,
                retryMaxDelayMs: 200,
                keepaliveIntervalMs: 5_000,
                keepaliveTimeoutMs: 10_000,
            },
            callbacks: {
                onReady: () => { ready = true; },
                onDisconnected: () => { disconnected = true; },
                onCrash: () => { crashed = true; },
                onNotification: (method, params) => {
                    notifications.push({ method, idx: (params as { idx?: number } | undefined)?.idx });
                },
                onLog: () => undefined,
            },
        });
        cleanups.push(() => worker.stop());

        worker.start();
        await until(() => ready, 'worker connected and ready');
        const workerPid = worker.pid!;
        expect(workerPid).toBeGreaterThan(0);

        const stallStart = Date.now();
        host.emitBurst(
            [1, 2, 3, 4, 5].map(idx => ({ method: 'root/sessionAdded', params: { idx } })),
            5_000,
        );
        // Block the parent event loop past the Agent Host 30 s client-liveness window.
        blockEventLoopSync(32_000);
        const stallEnd = Date.now();

        await until(() => notifications.length === 5, 'all 5 queued notifications delivered after unblock', 10_000);
        expect(notifications.map(n => n.idx)).toEqual([1, 2, 3, 4, 5]);
        expect(disconnected).toBe(false);
        expect(crashed).toBe(false);

        const state = await host.getState();
        const pingsDuringStall = state.pings.filter(ts => ts >= stallStart && ts <= stallEnd);
        expect(pingsDuringStall.length).toBeGreaterThanOrEqual(4);
        expect(state.disconnects).toBe(0);
        expect(state.clientIds).toEqual(['jarvis-core-stall-test']);

        await worker.stop();
        await waitForPidGone(workerPid);
    }, 120_000);

    it('recovers from unexpected worker exit and reuses the same clientId', async () => {
        requireWorkerBundle();
        const token = 'crash-test-token';
        const userDataDir = mkTmp();
        const host = await startOutOfProcessFakeHost(token);
        writeHostEntry(userDataDir, host.port, token);

        let readyCount = 0;
        let crashCount = 0;
        const worker = new AhpWorkerClient({
            workerScriptPath: WORKER_SCRIPT,
            config: {
                userDataDir,
                clientId: 'jarvis-core-stable-id',
                retryBaseDelayMs: 50,
                retryMaxDelayMs: 200,
                keepaliveIntervalMs: 0,
            },
            callbacks: {
                onReady: () => { readyCount++; },
                onDisconnected: () => undefined,
                onCrash: () => { crashCount++; },
                onNotification: () => undefined,
                onLog: () => undefined,
            },
        });
        cleanups.push(() => worker.stop());

        worker.start();
        await until(() => readyCount === 1, 'initial worker ready');
        const firstPid = worker.pid!;
        process.kill(firstPid, 'SIGKILL');

        await until(() => crashCount === 1, 'crash callback observed');
        await until(() => readyCount === 2, 'worker respawned and reconnected');
        const secondPid = worker.pid!;
        expect(secondPid).not.toBe(firstPid);

        const state = await host.getState();
        expect(state.clientIds).toEqual(['jarvis-core-stable-id', 'jarvis-core-stable-id']);

        await worker.stop();
        await waitForPidGone(secondPid);
    }, 30_000);
});
