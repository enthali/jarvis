// Implementation: DES_COM_CLIENTMODULE, DES_COM_AHPDISCOVERY, DES_COM_LOGGING, DES_COM_BINDING
// Requirements: REQ_COM_CLIENT, REQ_COM_AGENTHOST, REQ_COM_LOG
// No `vscode` import: this folder must stay movable into a process of its own.
//
// The Jarvis AHP client: finds the Agent Host of this VS Code instance, connects, records what it offers
// (step 1) and, when `messagePath` is given, takes part in the message path (step 2).

import { randomUUID } from 'crypto';
import { AhpConnection, AhpRpcError } from './connection';
import { scanRegistry, isPidAlive, describeEndpoint, type AgentHostEntry, type RegistryScan } from './registry';
import {
    MessagePath, type ActorChat, type ActorChatRequest, type ActorChatSummary, type DeliveryMessage, type MessagePathOptions,
} from './messagePath';
import { listAllSessions, ROOT, type AhpLog, type AhpSeverity, type HostLink, type SessionSummary } from './protocol';
import { SessionState } from './sessionState';
import {
    AhpAutomationsAdapter,
    type AhpAutomationsPort,
    type JarvisAutomationTarget,
} from './automations';
import { AhpWorkerClient } from './workerClient';

export type { AhpLog, AhpSeverity };

export interface AhpClientOptions {
    /** User data folder of the VS Code instance; the Agent Host registry lives below it. */
    userDataDir: string;
    /** Further user data folders searched in order when `userDataDir` has no live entry (VS Code Server keeps its registry in the desktop folder). */
    fallbackUserDataDirs?: string[];
    log: AhpLog;
    clientName?: string;
    clientVersion?: string;
    /** The message path (DES_COM_TOOLS, DES_COM_BINDING, DES_COM_INJECT). Without it the client only records. */
    messagePath?: MessagePathOptions;
    retryBaseDelayMs?: number;
    retryMaxDelayMs?: number;
    connectTimeoutMs?: number;
    requestTimeoutMs?: number;
    keepaliveIntervalMs?: number;
    keepaliveTimeoutMs?: number;
    isPidAlive?: (pid: number) => boolean;
    automationsWorkspace?: string;
    automationAckTimeoutMs?: number;
    /** Execution mode: `'process'` (default) runs transport in a dedicated worker process; `'inline'` runs in-process (for unit tests with injected callbacks). */
    workerMode?: 'process' | 'inline';
    /** Explicit worker script path override (defaults to `__dirname/ahpWorker.js`, then `__dirname/workerMain.js`). */
    workerScriptPath?: string;
    /** Max unacknowledged outbound IPC events buffered in the worker while the parent is unresponsive. Default: 1000. */
    ipcQueueMax?: number;
    /** Max age in ms of buffered outbound IPC events in the worker. Default: 300000. */
    ipcQueueMaxAgeMs?: number;
    /** Grace period in ms to wait for worker shutdown before calling `child.kill()`. Default: 2000. */
    shutdownTimeoutMs?: number;
}

/** Versions offered after the one the registry entry names; the host picks the highest it speaks. */
const FALLBACK_VERSIONS = ['1.0.0', '0.9.0'];
/** An automation gets its tools this long before it runs; the check runs once a minute. */
const AUTOMATION_LEAD_MS = 2 * 60_000;
const IN_USE_CHECK_MS = 60_000;

interface InitializeResult {
    protocolVersion?: string;
    serverInfo?: unknown;
    snapshots?: { resource?: string; state?: Record<string, unknown> }[];
    [key: string]: unknown;
}

function compact(value: unknown, max = 3000): string {
    let text: string;
    try { text = JSON.stringify(value) ?? String(value); } catch { text = String(value); }
    return text.length > max ? `${text.slice(0, max)}… (${text.length} chars)` : text;
}

export class AhpClient {
    private started = false;
    private disposed = false;
    private connection: AhpConnection | undefined;
    private worker: AhpWorkerClient | undefined;
    private workerClientSeq = 0;
    private ready = false;
    private wake: (() => void) | undefined;
    private sleepTimer: NodeJS.Timeout | undefined;
    private startTimer: NodeJS.Immediate | undefined;
    private inUseTimer: NodeJS.Timeout | undefined;
    private readonly path: MessagePath | undefined;
    private readonly sessions = new SessionState();
    private readonly clientId = `jarvis-core-${randomUUID()}`;
    readonly automations: AhpAutomationsPort;
    private readonly automationAdapter: AhpAutomationsAdapter;

    constructor(private readonly options: AhpClientOptions) {
        this.path = options.messagePath ? new MessagePath(options.messagePath, (s, t) => this.log(s, t)) : undefined;
        this.automationAdapter = new AhpAutomationsAdapter(
            (s, t) => this.log(s, t),
            options.automationsWorkspace,
            options.automationAckTimeoutMs,
            this.path ? (session, actor) => this.path!.resolveAgent(session, actor) : undefined,
        );
        this.automations = this.automationAdapter;
    }

    private log(severity: AhpSeverity, text: string): void {
        try { this.options.log(severity, text); } catch { /* a failing log must not stop the client */ }
    }

    /** Returns at once; discovery, connection and recording run in the background. */
    start(): void {
        if (this.started || this.disposed) { return; }
        this.started = true;
        this.inUseTimer = setInterval(() => { void this.publishToolsInUse(); }, IN_USE_CHECK_MS);
        this.inUseTimer.unref?.();
        if ((this.options.workerMode ?? 'process') === 'process') {
            this.worker = new AhpWorkerClient({
                workerScriptPath: this.options.workerScriptPath,
                shutdownTimeoutMs: this.options.shutdownTimeoutMs,
                config: {
                    userDataDir: this.options.userDataDir,
                    fallbackUserDataDirs: this.options.fallbackUserDataDirs,
                    clientId: this.clientId,
                    clientName: this.options.clientName,
                    clientVersion: this.options.clientVersion,
                    retryBaseDelayMs: this.options.retryBaseDelayMs,
                    retryMaxDelayMs: this.options.retryMaxDelayMs,
                    connectTimeoutMs: this.options.connectTimeoutMs,
                    requestTimeoutMs: this.options.requestTimeoutMs,
                    keepaliveIntervalMs: this.options.keepaliveIntervalMs,
                    keepaliveTimeoutMs: this.options.keepaliveTimeoutMs,
                    ipcQueueMax: this.options.ipcQueueMax,
                    ipcQueueMaxAgeMs: this.options.ipcQueueMaxAgeMs,
                },
                callbacks: {
                    onReady: (_connectionId, _initResult, sessions) => {
                        void this.handleWorkerReady(sessions);
                    },
                    onDisconnected: () => {
                        this.detachState();
                    },
                    onCrash: (code, signal, stderrTail) => {
                        this.detachState();
                        this.log('warn', `AHP worker exited unexpectedly (${signal ?? `code ${code}`})${stderrTail ? `: ${stderrTail}` : ''}`);
                    },
                    onNotification: (method, params) => this.onNotification(method, params),
                    onLog: (severity, text) => this.log(severity, text),
                },
            });
            this.worker.start();
            return;
        }
        this.startTimer = setImmediate(() => {
            this.startTimer = undefined;
            this.run().catch(err => this.log('error', `client stopped unexpectedly: ${err instanceof Error ? err.stack ?? err.message : err}`));
        });
    }

    /** Cancels pending retries, closes the connection and logs the end. Safe to call more than once. */
    dispose(): void {
        if (this.disposed) { return; }
        this.disposed = true;
        if (this.startTimer) { clearImmediate(this.startTimer); this.startTimer = undefined; }
        if (this.inUseTimer) { clearInterval(this.inUseTimer); this.inUseTimer = undefined; }
        this.wake?.();
        this.ready = false;
        this.path?.detach();
        this.automationAdapter.detach();
        this.sessions.clear();
        if (this.worker) {
            const w = this.worker;
            this.worker = undefined;
            void w.stop();
        }
        this.connection?.close();
        this.connection = undefined;
        if (this.started) { this.log('info', 'client ended'); }
    }

    private detachState(): void {
        this.ready = false;
        this.path?.detach();
        this.automationAdapter.detach();
        this.sessions.clear();
    }

    private async handleWorkerReady(sessions: SessionSummary[]): Promise<void> {
        const worker = this.worker;
        if (this.disposed || !worker) { return; }
        const link: HostLink = {
            clientId: this.clientId,
            request: (method, params) => worker.request(method, params),
            dispatch: (channel, action) => {
                const clientSeq = ++this.workerClientSeq;
                worker.dispatch(channel, clientSeq, action);
                return clientSeq;
            },
        };
        // The message path is attached before the sessions are published, so no listener meets a missing link.
        this.path?.attach(link);
        this.ready = true;
        this.sessions.begin();
        this.sessions.finish(sessions);
        try {
            await this.automationAdapter.attach(link);
        } catch (err) {
            this.log('warn', `cannot attach automations adapter: ${explain(err)}`);
        }
        void this.publishToolsInUse();
    }

    /** True while a connection to the Agent Host is up and `initialize` is done. */
    isConnected(): boolean { return this.ready; }

    onSessionsChanged(listener: (sessions: SessionSummary[]) => void): () => void { return this.sessions.subscribe(listener); }

    // ---- message path (DES_COM_CLIENTMODULE, interface of the message path step) ----

    async listActorChatSessions(workingFolder?: string): Promise<ActorChatSummary[]> { return this.needPath().listActorChatSessions(workingFolder); }

    async readActorChatHistory(actorName: string, workingFolder: string): Promise<{ chat: string; turns: unknown[] } | undefined> {
        return this.needPath().readActorChatHistory(actorName, workingFolder);
    }

    onToolCallComplete(listener: (chat: string) => void): () => void {
        if (!this.path) { return () => undefined; }
        return this.path.onToolCallComplete(listener);
    }

    onUserPrompt(listener: (event: import('./messagePath').UserPromptEvent) => void): () => void {
        if (!this.path) { return () => undefined; }
        return this.path.onUserPrompt(listener);
    }

    onChatErrorState(listener: (session: string, failed: boolean) => void): () => void {
        if (!this.path) { return () => undefined; }
        return this.path.onChatErrorState(listener);
    }

    async findActorChat(actorName: string, workingFolder: string): Promise<string | undefined> { return this.needPath().findActorChat(actorName, workingFolder); }

    /** Every session of an Actor (name and working folder), archived ones too. */
    async findActorChatSessions(actorName: string, workingFolder: string): Promise<string[]> {
        return this.needPath().findActorChatSessions(actorName, workingFolder);
    }

    /** Deletes the sessions on the host and forgets them in the message path and in the set of sessions at once. Throws the first failure after trying all. */
    async disposeChatSessions(address: string, sessions: string[]): Promise<void> {
        await this.needPath().disposeChatSessions(address, sessions, session => this.sessions.remove(session));
    }

    /** Finds the chat of an Actor by its name, or creates it. */
    async ensureActorChat(req: ActorChatRequest): Promise<ActorChat> { return this.needPath().ensureActorChat(req); }

    async resolveActorTarget(req: ActorChatRequest): Promise<JarvisAutomationTarget> {
        const actor = await this.ensureActorChat(req);
        return this.needPath().resolveActorTarget(req.address, actor.session, req.workingFolder);
    }

    /** Tells the chat of an Actor, creating it first when needed, that messages are waiting. */
    async deliverMessages(req: ActorChatRequest, messages: DeliveryMessage[], allPending: DeliveryMessage[], options?: { manual?: boolean }): Promise<{ session: string; created: boolean; batchId: string; messageIds: string[] }> {
        return this.needPath().deliverMessages(req, messages, allPending, options);
    }

    /** Compatibility seam for code that still requests the legacy waiting-text notification. */
    async deliverAnnouncement(req: ActorChatRequest, count: number): Promise<ActorChat> {
        return this.needPath().deliverAnnouncement(req, count);
    }

    /**
     * Gives the chat of an Actor the message tools, before it is used. Never done for chats that are not used:
     * the Agent Host loads a session for any action on it (K192).
     */
    async publishTools(session: string): Promise<void> {
        if (!this.path?.connected) { return; }
        try { await this.path.publishToSession(session); }
        catch (err) { this.log('warn', `cannot publish the tools to ${session}: ${explain(err)}`); }
    }

    /** The tools for the chats that are in use (K192): on connect, on a tab change and once a minute. */
    async publishToolsInUse(): Promise<void> {
        if (!this.path?.connected) { return; }
        const dueBy = Date.now() + AUTOMATION_LEAD_MS;
        // The host starts automations itself. A run that is already over needs no tools.
        const due = new Set(this.automations.list().filter(entry => {
            const at = Date.parse(entry.nextRunAt ?? entry.runAt);
            return entry.enabled && at <= dueBy && !(Date.parse(entry.lastRunCompletedAt ?? '') >= at);
        }).map(entry => entry.session));
        try { await this.path.publishToChatsInUse(this.sessions.list(), due); }
        catch (err) { this.log('warn', `cannot publish the tools: ${explain(err)}`); }
    }

    private needPath(): MessagePath {
        if (!this.path) { throw new Error('The message path is not configured'); }
        return this.path;
    }

    // ---- discovery and connection ----

    private async run(): Promise<void> {
        const base = this.options.retryBaseDelayMs ?? 1_000;
        const max = this.options.retryMaxDelayMs ?? 8_000;
        const fallbacks = this.registryDirs().slice(1);
        this.log('info', `client started, user data folder ${this.options.userDataDir}${fallbacks.length ? ` (fallback ${fallbacks.join(', ')})` : ''}`);

        // The client does not give up: a chat that is opened later finds a connected client (REQ_COM_AGENTHOST AC-4).
        // Only the first failure and each change of its reason are logged, not every attempt.
        let attempt = 0;
        let lastReason: string | undefined;
        while (!this.disposed) {
            attempt++;
            const outcome = await this.attempt();
            if (this.disposed) { return; }

            if (outcome.connected) {
                lastReason = undefined;
                const reason = await outcome.closed;
                this.ready = false;
                this.path?.detach();
                this.automationAdapter.detach();
                this.sessions.clear();
                this.connection = undefined;
                if (this.disposed) { return; }
                this.log('warn', `connection to the Agent Host lost (${reason}); searching again`);
                attempt = 0;
                continue;
            }

            const delay = Math.min(max, base * 2 ** (attempt - 1));
            if (outcome.reason !== lastReason) {
                lastReason = outcome.reason;
                this.log('info', `no connection to the Agent Host yet (${outcome.reason}); keeps looking, next attempt in ${delay} ms`);
            }
            await this.sleep(delay);
        }
    }

    private async attempt(): Promise<{ connected: true; closed: Promise<string> } | { connected: false; reason: string }> {
        const scan = this.scan();
        if (!scan.entry) { return { connected: false, reason: scan.reason ?? 'no entry' }; }

        // Newest first. A pid of an ended host can be reused by another process, so a stale entry may look live.
        const reasons: string[] = [];
        for (const entry of scan.candidates) {
            const outcome = await this.connectTo(entry, scan.entriesDir, scan.counts);
            if (outcome.connected || this.disposed) { return outcome; }
            reasons.push(outcome.reason);
            if (scan.candidates.length > 1) { this.log('warn', `entry of pid ${entry.pid} unusable: ${outcome.reason}`); }
        }
        return { connected: false, reason: reasons.join('; ') };
    }

    private registryDirs(): string[] {
        return [...new Set([this.options.userDataDir, ...(this.options.fallbackUserDataDirs ?? [])])];
    }

    /** The first registry folder with a live entry; otherwise the reasons of all folders. */
    private scan(): RegistryScan {
        const misses: RegistryScan[] = [];
        for (const dir of this.registryDirs()) {
            const scan = scanRegistry(dir, this.options.isPidAlive ?? isPidAlive);
            if (scan.entry) { return scan; }
            misses.push(scan);
        }
        return { ...misses[0], reason: misses.map(m => m.reason).join('; ') };
    }

    private async connectTo(entry: AgentHostEntry, entriesDir: string, counts: { files: number; live: number }): Promise<{ connected: true; closed: Promise<string> } | { connected: false; reason: string }> {
        this.log('info', `registry ${entriesDir}: ${counts.files} file(s), ${counts.live} live entr${counts.live === 1 ? 'y' : 'ies'}; trying ${entry.type} pid ${entry.pid}, instance ${entry.instanceId}, ${describeEndpoint(entry)}, registry protocol ${entry.protocolVersion}`);

        let conn: AhpConnection;
        try {
            conn = await AhpConnection.connect(entry, {
                connectTimeoutMs: this.options.connectTimeoutMs,
                requestTimeoutMs: this.options.requestTimeoutMs,
                keepaliveIntervalMs: this.options.keepaliveIntervalMs,
                keepaliveTimeoutMs: this.options.keepaliveTimeoutMs,
                onNotification: (method, params) => this.onNotification(method, params),
            });
        } catch (err) {
            return { connected: false, reason: `cannot connect to ${describeEndpoint(entry)}: ${err instanceof Error ? err.message : err}` };
        }
        if (this.disposed) { conn.close(); return { connected: false, reason: 'disposed' }; }
        this.connection = conn;
        const closed = new Promise<string>(resolve => conn.onClose(resolve));
        this.log('info', `connected to the Agent Host (pid ${entry.pid})`);

        try {
            await this.record(conn, entry);
        } catch (err) {
            // The initialize handshake failed: the host is no use to us on this connection.
            conn.close();
            this.connection = undefined;
            this.sessions.clear();
            return { connected: false, reason: `initialize failed: ${explain(err)}` };
        }
        return { connected: true, closed };
    }

    /** Recording (DES_COM_AHPDISCOVERY): protocol version, announced capabilities, then the sessions. */
    private async record(conn: AhpConnection, entry: AgentHostEntry): Promise<void> {
        this.sessions.begin();
        const offered = [...new Set([entry.protocolVersion, ...FALLBACK_VERSIONS])];
        const clientId = this.clientId;
        const init = await conn.request<InitializeResult>('initialize', {
            channel: ROOT,
            protocolVersions: offered,
            clientId,
            clientInfo: { name: this.options.clientName ?? 'jarvis-core', version: this.options.clientVersion },
            initialSubscriptions: [ROOT],
        });

        const negotiated = init.protocolVersion;
        this.log('info', `protocol version negotiated: ${negotiated} (offered ${offered.join(', ')}; registry entry says ${entry.protocolVersion})`);
        if (negotiated !== entry.protocolVersion) {
            this.log('warn', `negotiated protocol version ${negotiated} differs from the registry entry ${entry.protocolVersion}`);
        }
        if (init.serverInfo !== undefined) { this.log('info', `host: ${compact(init.serverInfo)}`); }

        const { snapshots, ...announced } = init;
        this.log('info', `announced by initialize (without snapshots): ${compact(announced)}`);

        const root = snapshots?.find(s => s.resource === ROOT)?.state;
        if (root) {
            this.recordRoot(root);
        } else {
            this.log('warn', 'initialize returned no ahp-root:// snapshot, so the agents and their capabilities are not known');
        }

        await this.recordSessions(conn);

        if (this.disposed) { return; }

        const link: HostLink = {
            clientId,
            request: (method, params) => conn.request(method, params),
            dispatch: (channel, action) => conn.dispatch(channel, action),
        };
        await this.automationAdapter.attach(link);
        if (this.path) { this.path.attach(link); }
        this.ready = true;
        void this.publishToolsInUse();
    }

    private recordRoot(root: Record<string, unknown>): void {
        const build = (root._meta as { hostBuild?: { version?: unknown; quality?: unknown } } | undefined)?.hostBuild;
        if (build) { this.log('info', `host build: version ${build.version}, quality ${build.quality}`); }
        const agents = Array.isArray(root.agents) ? root.agents as Record<string, unknown>[] : [];
        this.log('info', `agents: ${agents.length}`);
        for (const a of agents) {
            const models = Array.isArray(a.models) ? a.models.length : 0;
            const protectedResources = Array.isArray(a.protectedResources) ? a.protectedResources.length : 0;
            this.log('info', `agent ${a.provider} "${a.displayName}": ${models} model(s), ${protectedResources} protected resource(s), capabilities ${compact(a.capabilities ?? 'none announced')}`);
        }
        const rest: Record<string, unknown> = {};
        for (const key of ['activeSessions', '_meta']) { if (root[key] !== undefined) { rest[key] = root[key]; } }
        const configProps = (root.config as { schema?: { properties?: object } } | undefined)?.schema?.properties;
        if (configProps) { rest.configProperties = Object.keys(configProps); }
        this.log('info', `root state: ${compact(rest)}`);
    }

    private async recordSessions(conn: AhpConnection): Promise<void> {
        try {
            const { sessions, cutOff } = await listAllSessions({ request: (m, p) => conn.request(m, p) });
            this.log('info', `sessions: ${sessions.length}${cutOff ? ' (list cut off, host offers more pages)' : ''}`);
            for (const s of sessions) {
                this.log('info', `session ${s.resource ?? '?'} | provider ${s.provider ?? '?'} | title ${JSON.stringify(s.title ?? '')}`);
            }
            this.sessions.finish(sessions);
        } catch (err) {
            if (!this.disposed) { this.log('warn', `listSessions failed: ${explain(err)}`); }
            throw err;
        }
    }

    private onNotification(method: string, params: unknown): void {
        this.sessions.notify(method, params);
        this.path?.handleNotification(method, params);
        this.automationAdapter.handleNotification(method, params);
        if (method === 'auth/required') {
            this.log('warn', `host asks for authentication: ${compact(params, 800)}`);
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

function explain(err: unknown): string {
    if (err instanceof AhpRpcError && err.code === -32005) {
        return `${err.message}; the host supports ${compact((err.data as { supportedVersions?: unknown } | undefined)?.supportedVersions)}`;
    }
    return err instanceof Error ? err.message : String(err);
}
