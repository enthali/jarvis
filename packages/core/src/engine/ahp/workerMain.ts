// Implementation: SPEC_COM_CLIENTMODULE, SPEC_COM_AHPDISCOVERY (K169 dedicated worker process)
// No `vscode` import: bundled standalone into out/ahpWorker.js.

import { AhpConnection, AhpRpcError } from './connection';
import { scanRegistry, isPidAlive, describeEndpoint, type AgentHostEntry, type RegistryScan } from './registry';
import { listAllSessions, ROOT, type AhpSeverity } from './protocol';
import {
    DEFAULT_IPC_QUEUE_MAX,
    DEFAULT_IPC_QUEUE_MAX_AGE_MS,
    DEFAULT_RETRY_BASE_DELAY_MS,
    DEFAULT_RETRY_MAX_DELAY_MS,
    type ParentToWorkerMessage,
    type SerializedRpcError,
    type WorkerStartConfig,
    type WorkerToParentMessage,
} from './workerProtocol';

/** Versions offered after the one the registry entry names; the host picks the highest it speaks. */
const FALLBACK_VERSIONS = ['1.0.0', '0.9.0'];

interface InitializeResult {
    protocolVersion?: string;
    serverInfo?: unknown;
    snapshots?: { resource?: string; state?: Record<string, unknown> }[];
    [key: string]: unknown;
}

export interface QueuedEvent {
    kind: 'log' | 'notification';
    seq: number;
    enqueuedAt: number;
    sent: boolean;
    message: WorkerToParentMessage;
}

export interface DroppedCounts {
    logs: number;
    notifications: number;
}

/**
 * Bounded FIFO queue for outbound worker->parent `log` and `notification` events.
 * On overflow or expiry, oldest `log` entries are evicted before `notification` entries.
 */
export class BoundedEventQueue {
    private nextSeq = 0;
    private readonly items: QueuedEvent[] = [];
    private droppedLogs = 0;
    private droppedNotifications = 0;

    constructor(
        private readonly maxSize: number = DEFAULT_IPC_QUEUE_MAX,
        private readonly maxAgeMs: number = DEFAULT_IPC_QUEUE_MAX_AGE_MS,
        private readonly now: () => number = () => Date.now(),
    ) {}

    get size(): number { return this.items.length; }

    enqueueLog(severity: AhpSeverity, text: string): QueuedEvent {
        const seq = ++this.nextSeq;
        return this.push('log', seq, { type: 'log', seq, severity, text });
    }

    enqueueNotification(method: string, params: unknown): QueuedEvent {
        const seq = ++this.nextSeq;
        return this.push('notification', seq, { type: 'notification', seq, method, params });
    }

    /** Removes all acknowledged items up to `seq` and returns any drops recorded since last drain. */
    ack(seq: number): DroppedCounts {
        while (this.items.length > 0 && this.items[0].seq <= seq) {
            this.items.shift();
        }
        return this.takeDroppedCounts();
    }

    takeDroppedCounts(): DroppedCounts {
        const counts = { logs: this.droppedLogs, notifications: this.droppedNotifications };
        this.droppedLogs = 0;
        this.droppedNotifications = 0;
        return counts;
    }

    /** Marks and returns unsent items in FIFO order after pruning expired entries. */
    drainUnsent(): QueuedEvent[] {
        this.pruneExpired();
        const unsent: QueuedEvent[] = [];
        for (const item of this.items) {
            if (!item.sent) {
                item.sent = true;
                unsent.push(item);
            }
        }
        return unsent;
    }

    private push(kind: 'log' | 'notification', seq: number, message: WorkerToParentMessage): QueuedEvent {
        this.pruneExpired();
        while (this.maxSize > 0 && this.items.length >= this.maxSize) {
            this.evictOne();
        }
        const entry: QueuedEvent = { kind, seq, enqueuedAt: this.now(), sent: false, message };
        if (this.maxSize <= 0) {
            if (kind === 'log') { this.droppedLogs++; } else { this.droppedNotifications++; }
            entry.sent = true;
            return entry;
        }
        this.items.push(entry);
        return entry;
    }

    private pruneExpired(): void {
        if (this.maxAgeMs <= 0) { return; }
        const cutoff = this.now() - this.maxAgeMs;
        while (this.items.length > 0 && this.items[0].enqueuedAt < cutoff) {
            const removed = this.items.shift()!;
            if (removed.kind === 'log') { this.droppedLogs++; } else { this.droppedNotifications++; }
        }
    }

    private evictOne(): void {
        const logIdx = this.items.findIndex(item => item.kind === 'log');
        const idx = logIdx >= 0 ? logIdx : 0;
        const [removed] = this.items.splice(idx, 1);
        if (removed.kind === 'log') { this.droppedLogs++; } else { this.droppedNotifications++; }
    }
}

function compact(value: unknown, max = 3000): string {
    let text: string;
    try { text = JSON.stringify(value) ?? String(value); } catch { text = String(value); }
    return text.length > max ? `${text.slice(0, max)}… (${text.length} chars)` : text;
}

function serializeError(err: unknown): SerializedRpcError {
    if (err instanceof AhpRpcError) {
        return { name: err.name, message: err.message, code: err.code, method: err.method, data: err.data };
    }
    if (err instanceof Error) {
        return { name: err.name, message: err.message };
    }
    return { message: String(err) };
}

function explain(err: unknown): string {
    if (err instanceof AhpRpcError && err.code === -32005) {
        return `${err.message}; the host supports ${compact((err.data as { supportedVersions?: unknown } | undefined)?.supportedVersions)}`;
    }
    return err instanceof Error ? err.message : String(err);
}

class AhpWorkerRuntime {
    private config: WorkerStartConfig | undefined;
    private queue = new BoundedEventQueue();
    private connection: AhpConnection | undefined;
    private connectionId = 0;
    private started = false;
    private shuttingDown = false;
    private wake: (() => void) | undefined;
    private sleepTimer: NodeJS.Timeout | undefined;
    private ipcInFlight = false;

    start(config: WorkerStartConfig): void {
        if (this.started || this.shuttingDown) { return; }
        this.started = true;
        this.config = config;
        this.queue = new BoundedEventQueue(
            config.ipcQueueMax ?? DEFAULT_IPC_QUEUE_MAX,
            config.ipcQueueMaxAgeMs ?? DEFAULT_IPC_QUEUE_MAX_AGE_MS,
        );
        this.run().catch(err => {
            this.emitLog('error', `worker stopped unexpectedly: ${err instanceof Error ? err.stack ?? err.message : err}`);
        });
    }

    handleMessage(msg: ParentToWorkerMessage): void {
        if (!msg || typeof msg !== 'object') { return; }
        switch (msg.type) {
            case 'start':
                this.start(msg.config);
                break;
            case 'rpc.request':
                void this.handleRpcRequest(msg.id, msg.method, msg.params, msg.timeoutMs);
                break;
            case 'rpc.dispatch':
                this.connection?.dispatch(msg.channel, msg.action, msg.clientSeq);
                break;
            case 'ack':
                this.handleAck(msg.seq);
                break;
            case 'shutdown':
                this.shutdown(true);
                break;
        }
    }

    shutdown(sendComplete: boolean): void {
        if (this.shuttingDown) { return; }
        this.shuttingDown = true;
        this.wake?.();
        this.connection?.close();
        this.connection = undefined;
        if (sendComplete && process.connected && typeof process.send === 'function') {
            let exited = false;
            const exitNow = (): void => {
                if (exited) { return; }
                exited = true;
                process.exit(0);
            };
            const fallback = setTimeout(exitNow, 250);
            fallback.unref?.();
            try {
                process.send({ type: 'shutdown.complete' } satisfies WorkerToParentMessage, () => {
                    clearTimeout(fallback);
                    exitNow();
                });
            } catch {
                clearTimeout(fallback);
                exitNow();
            }
            return;
        }
        process.exit(0);
    }

    private handleAck(seq: number): void {
        const dropped = this.queue.ack(seq);
        if (dropped.logs > 0 || dropped.notifications > 0) {
            this.emitLog('warn', `dropped ${dropped.logs} log(s) and ${dropped.notifications} notification(s) while extension host was unresponsive`);
        }
        this.flushQueue();
    }

    private async handleRpcRequest(id: number, method: string, params: unknown, timeoutMs?: number): Promise<void> {
        const conn = this.connection;
        if (!conn) {
            this.sendControl({ type: 'rpc.response', id, ok: false, error: { message: `${method}: connection is closed` } });
            return;
        }
        try {
            const result = await conn.request(method, params, timeoutMs);
            this.sendControl({ type: 'rpc.response', id, ok: true, result });
        } catch (err) {
            this.sendControl({ type: 'rpc.response', id, ok: false, error: serializeError(err) });
        }
    }

    private sendControl(msg: WorkerToParentMessage): void {
        if (this.shuttingDown || !process.connected || typeof process.send !== 'function') { return; }
        try {
            process.send(msg);
        } catch {
            // Parent IPC channel closed; disconnect handler will exit the worker.
        }
    }

    private emitLog(severity: AhpSeverity, text: string): void {
        this.queue.enqueueLog(severity, text);
        this.flushQueue();
    }

    private emitNotification(method: string, params: unknown): void {
        this.queue.enqueueNotification(method, params);
        this.flushQueue();
    }

    private flushQueue(): void {
        if (this.shuttingDown || this.ipcInFlight || !process.connected || typeof process.send !== 'function') { return; }
        const batch = this.queue.drainUnsent();
        if (batch.length === 0) { return; }
        this.ipcInFlight = true;
        let idx = 0;
        const sendNext = (): void => {
            if (this.shuttingDown || !process.connected || typeof process.send !== 'function') {
                this.ipcInFlight = false;
                return;
            }
            if (idx >= batch.length) {
                this.ipcInFlight = false;
                // Drain anything enqueued while we were sending.
                const more = this.queue.drainUnsent();
                if (more.length > 0) {
                    batch.push(...more);
                    this.ipcInFlight = true;
                    sendNext();
                }
                return;
            }
            const item = batch[idx++];
            try {
                process.send(item.message, () => {
                    setImmediate(sendNext);
                });
            } catch {
                this.ipcInFlight = false;
            }
        };
        sendNext();
    }

    private registryDirs(config: WorkerStartConfig): string[] {
        return [...new Set([config.userDataDir, ...(config.fallbackUserDataDirs ?? [])])];
    }

    private scan(config: WorkerStartConfig): RegistryScan {
        const misses: RegistryScan[] = [];
        for (const dir of this.registryDirs(config)) {
            const scan = scanRegistry(dir, isPidAlive);
            if (scan.entry) { return scan; }
            misses.push(scan);
        }
        return { ...misses[0], reason: misses.map(m => m.reason).join('; ') };
    }

    private async run(): Promise<void> {
        const config = this.config!;
        const base = config.retryBaseDelayMs ?? DEFAULT_RETRY_BASE_DELAY_MS;
        const max = config.retryMaxDelayMs ?? DEFAULT_RETRY_MAX_DELAY_MS;
        const fallbacks = this.registryDirs(config).slice(1);
        this.emitLog('info', `client started, user data folder ${config.userDataDir}${fallbacks.length ? ` (fallback ${fallbacks.join(', ')})` : ''}`);

        let attempt = 0;
        let lastReason: string | undefined;
        while (!this.shuttingDown) {
            attempt++;
            const outcome = await this.attempt(config);
            if (this.shuttingDown) { return; }

            if (outcome.connected) {
                lastReason = undefined;
                const reason = await outcome.closed;
                this.connection = undefined;
                this.sendControl({ type: 'disconnected', connectionId: outcome.connectionId, reason });
                if (this.shuttingDown) { return; }
                this.emitLog('warn', `connection to the Agent Host lost (${reason}); searching again`);
                attempt = 0;
                continue;
            }

            const delay = Math.min(max, base * 2 ** (attempt - 1));
            if (outcome.reason !== lastReason) {
                lastReason = outcome.reason;
                this.emitLog('info', `no connection to the Agent Host yet (${outcome.reason}); keeps looking, next attempt in ${delay} ms`);
            }
            await this.sleep(delay);
        }
    }

    private async attempt(config: WorkerStartConfig): Promise<{ connected: true; connectionId: number; closed: Promise<string> } | { connected: false; reason: string }> {
        const scan = this.scan(config);
        if (!scan.entry) { return { connected: false, reason: scan.reason ?? 'no entry' }; }

        const reasons: string[] = [];
        for (const entry of scan.candidates) {
            const outcome = await this.connectTo(config, entry, scan.entriesDir, scan.counts);
            if (outcome.connected || this.shuttingDown) { return outcome; }
            reasons.push(outcome.reason);
            if (scan.candidates.length > 1) { this.emitLog('warn', `entry of pid ${entry.pid} unusable: ${outcome.reason}`); }
        }
        return { connected: false, reason: reasons.join('; ') };
    }

    private async connectTo(
        config: WorkerStartConfig,
        entry: AgentHostEntry,
        entriesDir: string,
        counts: { files: number; live: number },
    ): Promise<{ connected: true; connectionId: number; closed: Promise<string> } | { connected: false; reason: string }> {
        this.emitLog('info', `registry ${entriesDir}: ${counts.files} file(s), ${counts.live} live entr${counts.live === 1 ? 'y' : 'ies'}; trying ${entry.type} pid ${entry.pid}, instance ${entry.instanceId}, ${describeEndpoint(entry)}, registry protocol ${entry.protocolVersion}`);

        let conn: AhpConnection;
        try {
            conn = await AhpConnection.connect(entry, {
                connectTimeoutMs: config.connectTimeoutMs,
                requestTimeoutMs: config.requestTimeoutMs,
                keepaliveIntervalMs: config.keepaliveIntervalMs,
                keepaliveTimeoutMs: config.keepaliveTimeoutMs,
                onNotification: (method, params) => this.emitNotification(method, params),
            });
        } catch (err) {
            return { connected: false, reason: `cannot connect to ${describeEndpoint(entry)}: ${err instanceof Error ? err.message : err}` };
        }
        if (this.shuttingDown) { conn.close(); return { connected: false, reason: 'disposed' }; }
        this.connection = conn;
        const connectionId = ++this.connectionId;
        const closed = new Promise<string>(resolve => conn.onClose(resolve));
        this.emitLog('info', `connected to the Agent Host (pid ${entry.pid})`);

        try {
            await this.record(config, conn, entry, connectionId);
        } catch (err) {
            conn.close();
            this.connection = undefined;
            return { connected: false, reason: `initialize failed: ${explain(err)}` };
        }
        return { connected: true, connectionId, closed };
    }

    private async record(config: WorkerStartConfig, conn: AhpConnection, entry: AgentHostEntry, connectionId: number): Promise<void> {
        const offered = [...new Set([entry.protocolVersion, ...FALLBACK_VERSIONS])];
        const init = await conn.request<InitializeResult>('initialize', {
            channel: ROOT,
            protocolVersions: offered,
            clientId: config.clientId,
            clientInfo: { name: config.clientName ?? 'jarvis-core', version: config.clientVersion },
            initialSubscriptions: [ROOT],
        });

        const negotiated = init.protocolVersion;
        this.emitLog('info', `protocol version negotiated: ${negotiated} (offered ${offered.join(', ')}; registry entry says ${entry.protocolVersion})`);
        if (negotiated !== entry.protocolVersion) {
            this.emitLog('warn', `negotiated protocol version ${negotiated} differs from the registry entry ${entry.protocolVersion}`);
        }
        if (init.serverInfo !== undefined) { this.emitLog('info', `host: ${compact(init.serverInfo)}`); }

        const { snapshots, ...announced } = init;
        this.emitLog('info', `announced by initialize (without snapshots): ${compact(announced)}`);

        const root = snapshots?.find(s => s.resource === ROOT)?.state;
        if (root) {
            this.recordRoot(root);
        } else {
            this.emitLog('warn', 'initialize returned no ahp-root:// snapshot, so the agents and their capabilities are not known');
        }

        const { sessions, cutOff } = await this.recordSessions(conn);
        if (this.shuttingDown) { return; }

        this.sendControl({ type: 'ready', connectionId, initResult: announced, sessions, cutOff });
    }

    private recordRoot(root: Record<string, unknown>): void {
        const build = (root._meta as { hostBuild?: { version?: unknown; quality?: unknown } } | undefined)?.hostBuild;
        if (build) { this.emitLog('info', `host build: version ${build.version}, quality ${build.quality}`); }
        const agents = Array.isArray(root.agents) ? root.agents as Record<string, unknown>[] : [];
        this.emitLog('info', `agents: ${agents.length}`);
        for (const a of agents) {
            const models = Array.isArray(a.models) ? a.models.length : 0;
            const protectedResources = Array.isArray(a.protectedResources) ? a.protectedResources.length : 0;
            this.emitLog('info', `agent ${a.provider} "${a.displayName}": ${models} model(s), ${protectedResources} protected resource(s), capabilities ${compact(a.capabilities ?? 'none announced')}`);
        }
        const rest: Record<string, unknown> = {};
        for (const key of ['activeSessions', '_meta']) { if (root[key] !== undefined) { rest[key] = root[key]; } }
        const configProps = (root.config as { schema?: { properties?: object } } | undefined)?.schema?.properties;
        if (configProps) { rest.configProperties = Object.keys(configProps); }
        this.emitLog('info', `root state: ${compact(rest)}`);
    }

    private async recordSessions(conn: AhpConnection): Promise<{ sessions: import('./protocol').SessionSummary[]; cutOff: boolean }> {
        try {
            const { sessions, cutOff } = await listAllSessions({ request: (m, p) => conn.request(m, p) });
            this.emitLog('info', `sessions: ${sessions.length}${cutOff ? ' (list cut off, host offers more pages)' : ''}`);
            for (const s of sessions) {
                this.emitLog('info', `session ${s.resource ?? '?'} | provider ${s.provider ?? '?'} | title ${JSON.stringify(s.title ?? '')}`);
            }
            return { sessions, cutOff };
        } catch (err) {
            if (!this.shuttingDown) { this.emitLog('warn', `listSessions failed: ${explain(err)}`); }
            throw err;
        }
    }

    private sleep(ms: number): Promise<void> {
        return new Promise(resolve => {
            const done = (): void => {
                if (this.sleepTimer) { clearTimeout(this.sleepTimer); this.sleepTimer = undefined; }
                this.wake = undefined;
                resolve();
            };
            this.wake = done;
            this.sleepTimer = setTimeout(done, ms);
        });
    }
}

export function runWorkerProcess(): void {
    const runtime = new AhpWorkerRuntime();
    process.on('message', (msg: ParentToWorkerMessage) => runtime.handleMessage(msg));
    process.on('disconnect', () => runtime.shutdown(false));
    process.on('SIGTERM', () => runtime.shutdown(false));
    process.on('SIGINT', () => runtime.shutdown(false));
}

if (require.main === module) {
    runWorkerProcess();
}
