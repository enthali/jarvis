// Implementation: SPEC_COM_CLIENTMODULE (K169 parent-side worker manager)
// No `vscode` import: this folder must stay movable into a process of its own.

import { fork, type ChildProcess } from 'child_process';
import * as fs from 'fs';
import * as path from 'path';
import { AhpRpcError } from './connection';
import type { AhpSeverity, SessionSummary } from './protocol';
import {
    DEFAULT_REQUEST_TIMEOUT_MS,
    DEFAULT_RETRY_BASE_DELAY_MS,
    DEFAULT_RETRY_MAX_DELAY_MS,
    DEFAULT_RPC_TIMEOUT_OVERHEAD_MS,
    DEFAULT_SHUTDOWN_TIMEOUT_MS,
    type ParentToWorkerMessage,
    type WorkerStartConfig,
    type WorkerToParentMessage,
} from './workerProtocol';

const MAX_STDERR_TAIL = 4_096;

interface PendingRpc {
    method: string;
    resolve: (value: unknown) => void;
    reject: (err: Error) => void;
    timer: NodeJS.Timeout;
}

export interface AhpWorkerClientCallbacks {
    onReady: (connectionId: number, initResult: unknown, sessions: SessionSummary[], cutOff: boolean) => void;
    onDisconnected: (connectionId: number, reason: string) => void;
    onCrash: (code: number | null, signal: NodeJS.Signals | null, stderrTail: string) => void;
    onNotification: (method: string, params: unknown) => void;
    onLog: (severity: AhpSeverity, text: string) => void;
}

export interface AhpWorkerClientOptions {
    config: WorkerStartConfig;
    workerScriptPath?: string;
    shutdownTimeoutMs?: number;
    callbacks: AhpWorkerClientCallbacks;
}

/**
 * Resolves the worker script path relative to `__dirname`:
 * explicit override -> bundled `ahpWorker.js` (VSIX) -> compiled `workerMain.js` (`tsc` / tests).
 */
export function resolveWorkerScriptPath(override?: string, baseDir: string = __dirname): string {
    if (override) { return override; }
    const bundled = path.join(baseDir, 'ahpWorker.js');
    if (fs.existsSync(bundled)) { return bundled; }
    return path.join(baseDir, 'workerMain.js');
}

export class AhpWorkerClient {
    private child: ChildProcess | undefined;
    private started = false;
    private disposed = false;
    private nextRpcId = 1;
    private readonly pending = new Map<number, PendingRpc>();
    private respawnTimer: NodeJS.Timeout | undefined;
    private crashCount = 0;
    private stderrTail = '';
    private lastAckSeq = 0;
    private stopPromise: Promise<void> | undefined;

    constructor(private readonly options: AhpWorkerClientOptions) {}

    get pid(): number | undefined { return this.child?.pid; }

    start(): void {
        if (this.started || this.disposed) { return; }
        this.started = true;
        this.spawn();
    }

    request<T = unknown>(method: string, params: unknown, timeoutMs?: number): Promise<T> {
        const child = this.child;
        if (this.disposed || !child || !child.connected) {
            return Promise.reject(new Error(`${method}: worker process is not connected`));
        }
        const id = this.nextRpcId++;
        const effectiveTimeout = (timeoutMs ?? this.options.config.requestTimeoutMs ?? DEFAULT_REQUEST_TIMEOUT_MS) + DEFAULT_RPC_TIMEOUT_OVERHEAD_MS;
        return new Promise<T>((resolve, reject) => {
            const timer = setTimeout(() => {
                this.pending.delete(id);
                reject(new Error(`${method}: worker did not answer within ${effectiveTimeout} ms`));
            }, effectiveTimeout);
            this.pending.set(id, { method, resolve: resolve as (v: unknown) => void, reject, timer });
            this.send({ type: 'rpc.request', id, method, params, timeoutMs });
        });
    }

    dispatch(channel: string, clientSeq: number, action: object): void {
        if (this.disposed || !this.child?.connected) { return; }
        this.send({ type: 'rpc.dispatch', channel, clientSeq, action });
    }

    stop(): Promise<void> {
        if (this.stopPromise) { return this.stopPromise; }
        this.disposed = true;
        if (this.respawnTimer) { clearTimeout(this.respawnTimer); this.respawnTimer = undefined; }
        this.rejectAllPending('worker disposed');

        const child = this.child;
        this.child = undefined;
        if (!child || child.exitCode !== null || child.signalCode !== null) {
            this.stopPromise = Promise.resolve();
            return this.stopPromise;
        }

        const shutdownTimeoutMs = this.options.shutdownTimeoutMs ?? DEFAULT_SHUTDOWN_TIMEOUT_MS;
        this.stopPromise = new Promise<void>(resolve => {
            let done = false;
            const finish = (): void => {
                if (done) { return; }
                done = true;
                clearTimeout(killTimer);
                child.removeListener('exit', finish);
                resolve();
            };
            const killTimer = setTimeout(() => {
                try { child.kill(); } catch { /* already exited */ }
                // Give OS a brief beat to emit exit; resolve even if not.
                setTimeout(finish, 250).unref?.();
            }, shutdownTimeoutMs);
            killTimer.unref?.();
            child.once('exit', finish);
            if (child.connected) {
                try { child.send({ type: 'shutdown' } satisfies ParentToWorkerMessage); } catch { /* fallback killTimer handles it */ }
            } else {
                try { child.kill(); } catch { finish(); }
            }
        });
        return this.stopPromise;
    }

    private spawn(): void {
        if (this.disposed) { return; }
        const scriptPath = resolveWorkerScriptPath(this.options.workerScriptPath);
        this.stderrTail = '';
        this.lastAckSeq = 0;

        const child = fork(scriptPath, [], {
            env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
            stdio: ['ignore', 'ignore', 'pipe', 'ipc'],
        });
        this.child = child;

        child.stderr?.on('data', (chunk: Buffer | string) => {
            this.stderrTail += String(chunk);
            if (this.stderrTail.length > MAX_STDERR_TAIL) {
                this.stderrTail = this.stderrTail.slice(-MAX_STDERR_TAIL);
            }
        });
        child.on('message', (msg: WorkerToParentMessage) => {
            if (this.child === child) { this.handleMessage(msg); }
        });
        child.on('exit', (code, signal) => {
            if (this.child !== child) { return; }
            this.child = undefined;
            if (this.disposed) { return; }
            this.rejectAllPending(`worker exited (${signal ?? `code ${code}`})`);
            this.options.callbacks.onCrash(code, signal, this.stderrTail.trim());
            this.scheduleRespawn();
        });
        child.on('error', err => {
            if (this.child === child && !this.disposed) {
                this.options.callbacks.onLog('error', `worker process error: ${err.message}`);
            }
        });

        this.send({ type: 'start', config: this.options.config });
    }

    private handleMessage(msg: WorkerToParentMessage): void {
        if (!msg || typeof msg !== 'object') { return; }
        switch (msg.type) {
            case 'ready':
                this.crashCount = 0;
                this.options.callbacks.onReady(msg.connectionId, msg.initResult, msg.sessions, msg.cutOff);
                break;
            case 'disconnected':
                this.options.callbacks.onDisconnected(msg.connectionId, msg.reason);
                break;
            case 'rpc.response': {
                const pending = this.pending.get(msg.id);
                if (!pending) { return; }
                clearTimeout(pending.timer);
                this.pending.delete(msg.id);
                if (msg.ok) {
                    pending.resolve(msg.result);
                } else if (msg.error.code !== undefined && msg.error.method) {
                    pending.reject(new AhpRpcError(msg.error.method, msg.error.code, msg.error.message, msg.error.data));
                } else {
                    const err = new Error(msg.error.message);
                    if (msg.error.name) { err.name = msg.error.name; }
                    pending.reject(err);
                }
                break;
            }
            case 'notification':
                if (msg.seq > this.lastAckSeq) { this.lastAckSeq = msg.seq; }
                this.options.callbacks.onNotification(msg.method, msg.params);
                this.send({ type: 'ack', seq: this.lastAckSeq });
                break;
            case 'log':
                if (msg.seq > this.lastAckSeq) { this.lastAckSeq = msg.seq; }
                this.options.callbacks.onLog(msg.severity, msg.text);
                this.send({ type: 'ack', seq: this.lastAckSeq });
                break;
            case 'shutdown.complete':
                break;
        }
    }

    private scheduleRespawn(): void {
        if (this.disposed || this.respawnTimer) { return; }
        const base = this.options.config.retryBaseDelayMs ?? DEFAULT_RETRY_BASE_DELAY_MS;
        const max = this.options.config.retryMaxDelayMs ?? DEFAULT_RETRY_MAX_DELAY_MS;
        const delay = Math.min(max, base * 2 ** this.crashCount);
        this.crashCount++;
        this.options.callbacks.onLog('warn', `respawning AHP worker in ${delay} ms (same clientId)`);
        this.respawnTimer = setTimeout(() => {
            this.respawnTimer = undefined;
            this.spawn();
        }, delay);
        this.respawnTimer.unref?.();
    }

    private send(msg: ParentToWorkerMessage): void {
        const child = this.child;
        if (!child || !child.connected) { return; }
        try {
            child.send(msg);
        } catch {
            // exit handler handles teardown/respawn
        }
    }

    private rejectAllPending(reason: string): void {
        for (const [id, pending] of [...this.pending]) {
            clearTimeout(pending.timer);
            this.pending.delete(id);
            pending.reject(new Error(`${pending.method}: ${reason}`));
        }
    }
}
