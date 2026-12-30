// REQ_COM_CAPABILITY, REQ_COM_NOTIFY, REQ_COM_INJECT, REQ_COM_CHATNAME
// DES_COM_TOOLS, DES_COM_INJECT, DES_COM_BINDING (message path of the Jarvis AHP client)
// A fake Agent Host on a real named pipe / Unix socket that keeps sessions, echoes dispatched actions and can
// push tool-call actions to the client, as the real host does (FI-2026-10-27, FI-2026-10-28).
import { describe, it, expect, afterEach } from 'vitest';
import * as fs from 'fs';
import * as http from 'http';
import * as os from 'os';
import * as path from 'path';
import { WebSocketServer, type WebSocket } from 'ws';
import { AhpClient, NotConnectedError, announcementText, type AhpToolSpec, type ToolCallContext } from '../../packages/core/src/engine/ahp';
import { MessagePath, formatDeliveryBatch, type DeliveryMessage } from '../../packages/core/src/engine/ahp/messagePath';
import { fileUri, folderKey, sessionHasFolder } from '../../packages/core/src/engine/ahp/protocol';
import { registryEntriesDir } from '../../packages/core/src/engine/ahp/registry';
import { createAnnouncer, type InboxMessage } from '../../packages/core/src/engine/sessions/actorAnnouncements';
import { appendMessage, consumeMessages, markNotified, readQueue } from '../../packages/core/src/engine/sessions/messageQueue';

const cleanups: (() => Promise<void> | void)[] = [];
afterEach(async () => { for (const c of cleanups.splice(0).reverse()) { await c(); } });

const WORKSPACE = path.join(os.tmpdir(), 'jarvis-ahp-msg-ws');
/** The way the real host spells a folder: lower-case drive letter, `%3A` (FI-2026-10-28). */
const hostSpelling = (folder: string): string => fileUri(folder).replace(/^file:\/\/\/([A-Za-z]):\//, (_m, d: string) => `file:///${d.toLowerCase()}%3A/`);

interface FakeSession {
    uri: string;
    title: string;
    workingDirectories: string[];
    modifiedAt: string;
    chat: string;
    status?: number;
    activeClient?: { clientId: string; tools: { name: string }[] };
    config?: { values?: Record<string, unknown> };
    queuedMessages: { id: string; kind: string; message: { text: string } }[];
    turns?: { message: { text: string } }[];
    activeTurn?: { message: { text: string } };
    draft?: FakeAction['draft'];
}

interface FakeAction {
    type: string;
    title: string;
    draft?: { text?: string; origin?: { kind: string }; model?: { id: string }; agent?: { uri: string } };
    activeClient: { clientId: string; tools: { name: string; handler?: unknown }[] };
    isArchived: boolean;
    id: string;
    kind: string;
    message: { text: string; agent?: { uri: string }; origin?: { kind: string } };
    config?: Record<string, unknown>;
    result: { success: boolean; content: { text: string }[] };
}
interface FakeParams {
    channel: string;
    action: FakeAction;
    clientSeq: number;
    clientId: string;
    protocolVersions: string[];
    provider: string;
    config: object;
    workingDirectories: string[];
    activeClient: FakeAction['activeClient'];
}
interface Dispatched { channel: string; action: FakeAction; clientSeq: number }

function devQueued(host: RichHost, name: string): FakeSession['queuedMessages'] {
    return [...host.sessions.values()].find(session => session.title === name)!.queuedMessages;
}

class RichHost {
    sessions = new Map<string, FakeSession>();
    dispatched: Dispatched[] = [];
    createParams: FakeParams[] = [];
    disposed: string[] = [];
    failDispose = new Set<string>();
    clientIds: string[] = [];
    subscribed: string[] = [];
    /** Names of the agent files the host lists in the customizations of a session; `undefined` list means none. */
    agents: { name: string; uri: string }[] = [];
    /** Action types the host rejects. */
    reject = new Set<string>();
    /** Drafts another client publishes, one before the host takes each of our next drafts. */
    editsDuringSync: NonNullable<FakeSession['draft']>[] = [];
    /** Optional per-action rejection predicate. */
    rejectWhen?: (action: Record<string, unknown>) => string | undefined;
    /** Action types the host does not echo at all. */
    silent = new Set<string>();
    delayedEcho = new Map<string, number>();
    /** When set, `subscribe` answers late and a second one for the same channel cancels the first (as the real host does). */
    subscribeDelayMs = 0;
    private pendingSubs = new Map<string, { id: number; timer: NodeJS.Timeout }>();
    private ws: WebSocket | undefined;
    private seq = 100;
    readonly pipe: string;
    readonly token = 'tok-msg';
    private server = http.createServer();
    private wss: WebSocketServer;

    constructor() {
        this.pipe = process.platform === 'win32'
            ? `\\\\.\\pipe\\jarvis-ahp-msg-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}`
            : path.join(os.tmpdir(), `jarvis-ahp-msg-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2)}.sock`);
        this.wss = new WebSocketServer({
            server: this.server,
            verifyClient: (info, cb) => cb(new URL(info.req.url ?? '', 'http://localhost').searchParams.get('tkn') === this.token, 403, 'Forbidden'),
        });
        this.wss.on('connection', ws => {
            this.ws = ws;
            ws.on('message', raw => this.onMessage(JSON.parse(raw.toString())));
        });
    }

    async start(): Promise<this> {
        await new Promise<void>(resolve => this.server.listen(this.pipe, resolve));
        cleanups.push(() => this.stop());
        return this;
    }

    async stop(): Promise<void> {
        this.wss.clients.forEach(c => c.terminate());
        await new Promise<void>(r => this.server.close(() => r()));
    }

    dropConnection(): void { this.wss.clients.forEach(c => c.terminate()); }

    addSession(title: string, folder: string, modifiedAt: string, uri = `copilotcli:/${Math.random().toString(36).slice(2)}`): FakeSession {
        const s: FakeSession = { uri, title, workingDirectories: [hostSpelling(folder)], modifiedAt, chat: `ahp-chat:/${Math.random().toString(36).slice(2)}`, queuedMessages: [] };
        this.sessions.set(uri, s);
        return s;
    }

    push(channel: string, action: object, extra: object = {}): void {
        this.ws?.send(JSON.stringify({ jsonrpc: '2.0', method: 'action', params: { channel, action, serverSeq: ++this.seq, ...extra } }));
    }

    ofType(type: string): Dispatched[] { return this.dispatched.filter(d => d.action.type === type); }

    private customizations(): unknown {
        return this.agents.length ? [{ type: 'directory', name: 'agents', children: this.agents.map(a => ({ type: 'agent', ...a })) }] : [];
    }

    private onMessage(msg: { id?: number; method: string; params: FakeParams }): void {
        if (msg.method === 'dispatchAction') {
            const { channel, action, clientSeq } = msg.params;
            this.dispatched.push({ channel, action, clientSeq });
            const s = this.sessions.get(channel);
            if (s && action.type === 'session/titleChanged') { s.title = action.title; }
            if (s && action.type === 'session/activeClientSet') { s.activeClient = action.activeClient; }
            if (s && action.type === 'session/isArchivedChanged') { s.status = action.isArchived ? (s.status ?? 1) | 64 : (s.status ?? 1) & ~64; }
            const chatSession = [...this.sessions.values()].find(candidate => candidate.chat === channel);
            if (chatSession && action.type === 'chat/pendingMessageSet') {
                const existing = chatSession.queuedMessages.find(message => message.id === action.id);
                if (existing) {
                    existing.kind = action.kind;
                    existing.message = action.message;
                } else {
                    chatSession.queuedMessages.push({ id: action.id, kind: action.kind, message: action.message });
                }
            }
            if (chatSession && action.type === 'chat/pendingMessageRemoved') {
                chatSession.queuedMessages = chatSession.queuedMessages.filter(message => message.id !== action.id);
            }
            const edit = chatSession && action.type === 'chat/draftChanged' ? this.editsDuringSync.shift() : undefined;
            if (edit) { this.push(channel, { type: 'chat/draftChanged', draft: edit }, { origin: { clientId: 'editor', clientSeq: 1 } }); }
            if (chatSession && action.type === 'chat/draftChanged' && !this.reject.has(action.type)) { chatSession.draft = action.draft; }
            if (this.silent.has(action.type)) { return; }
            const customRejection = this.rejectWhen?.(action);
            const rejection = customRejection
                ? { rejectionReason: customRejection }
                : this.reject.has(action.type) ? { rejectionReason: 'not allowed in this test' } : {};
            const echo = () => this.push(channel, action, { origin: { clientId: this.clientIds[this.clientIds.length - 1], clientSeq }, ...rejection });
            const delay = this.delayedEcho.get(action.type);
            if (delay) { setTimeout(echo, delay); } else { echo(); }
            return;
        }
        if (msg.id === undefined) { return; }
        let result: unknown = null;
        const p = msg.params;
        if (msg.method === 'initialize') {
            this.clientIds.push(p.clientId);
            result = { protocolVersion: p.protocolVersions[0], serverSeq: 1, snapshots: [{ resource: 'ahp-root://', fromSeq: 1, state: { agents: [], activeSessions: 0 } }] };
        } else if (msg.method === 'listSessions') {
            result = { items: [...this.sessions.values()].map(s => ({ resource: s.uri, provider: 'copilotcli', title: s.title, status: s.status, modifiedAt: s.modifiedAt, workingDirectories: s.workingDirectories })) };
        } else if (msg.method === 'disposeSession') {
            this.disposed.push(p.channel);
            if (this.failDispose.has(p.channel)) {
                this.ws?.send(JSON.stringify({ jsonrpc: '2.0', id: msg.id, error: { code: -32603, message: `cannot dispose ${p.channel}` } }));
                return;
            }
            this.sessions.delete(p.channel);
        } else if (msg.method === 'createSession') {
            this.createParams.push(p);
            const s = this.addSession('', '', new Date().toISOString(), p.channel);
            s.workingDirectories = p.workingDirectories;
            s.activeClient = p.activeClient;
        } else if (msg.method === 'subscribe') {
            this.subscribed.push(p.channel);
            const s = this.sessions.get(p.channel);
            const chatSession = [...this.sessions.values()].find(candidate => candidate.chat === p.channel);
            result = s
                ? { snapshot: { resource: p.channel, state: { title: s.title, chats: [{ resource: s.chat }], defaultChat: s.chat, customizations: this.customizations(), ...(s.config ? { config: s.config } : {}) } } }
                : chatSession
                    ? { snapshot: { resource: p.channel, state: { queuedMessages: chatSession.queuedMessages, turns: chatSession.turns ?? [], activeTurn: chatSession.activeTurn, draft: chatSession.draft } } }
                    : { snapshot: { resource: p.channel, state: { turns: [] } } };
            if (this.subscribeDelayMs) {
                const prev = this.pendingSubs.get(p.channel);
                if (prev) {
                    clearTimeout(prev.timer);
                    this.ws?.send(JSON.stringify({ jsonrpc: '2.0', id: prev.id, error: { code: -32603, message: `Subscription cancelled: ${p.channel}` } }));
                }
                const reply = result;
                const timer = setTimeout(() => {
                    this.pendingSubs.delete(p.channel);
                    this.ws?.send(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result: reply }));
                }, this.subscribeDelayMs);
                this.pendingSubs.set(p.channel, { id: msg.id as number, timer });
                return;
            }
        }
        this.ws?.send(JSON.stringify({ jsonrpc: '2.0', id: msg.id, result }));
    }
}

function makeUserData(host: RichHost): string {
    const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-ahp-msg-ud-'));
    cleanups.push(() => fs.rmSync(ud, { recursive: true, force: true }));
    const dir = registryEntriesDir(ud);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'e.json'), JSON.stringify({
        schemaVersion: 2, type: 'editor', pid: 1, instanceId: 'i', protocolVersion: '1.1.0',
        endpoint: { type: 'socket', path: host.pipe }, connectionToken: host.token,
    }));
    return ud;
}

interface Call { ctx: ToolCallContext; input: Record<string, unknown> }

function makeTools(calls: Call[]): AhpToolSpec[] {
    const tool = (name: string, text: string): AhpToolSpec => ({
        name, title: name, description: name, inputSchema: { type: 'object', properties: {} },
        handler: async (ctx, input) => { calls.push({ ctx, input }); return name === 'jarvis_fails' ? { text: 'nope', isError: true } : { text: `${text}:${ctx.title}` }; },
    });
    return ['jarvis_createActorSession', 'jarvis_sendToActor', 'jarvis_receiveFromActor', 'jarvis_findActors'].map(n => tool(n, n));
}

const AGENT_URI = (name: string): string => `file:///w/.github/agents/${encodeURIComponent(name)}.agent.md`;

async function until(cond: () => boolean, what: string, ms = 4000): Promise<void> {
    const start = Date.now();
    while (!cond()) {
        if (Date.now() - start > ms) { throw new Error(`timed out waiting for: ${what}`); }
        await new Promise(r => setTimeout(r, 10));
    }
}

async function connected(host: RichHost, over: {
    actors?: string[];
    tools?: AhpToolSpec[];
    agentWaitCreateMs?: number;
    agentWaitExistingMs?: number;
    ackTimeoutMs?: number;
    stallGraceMs?: number;
    deliveryMode?: () => 'queued' | 'steering';
    sessionConfig?: () => { autoApprove?: boolean; sandboxOff?: boolean };
    formatSender?: (sender: string, receiverAddress: string) => string;
    onBatchConsumed?: (ids: string[]) => void;
    lookupPendingMessages?: (actorName: string, workingFolder: string) => DeliveryMessage[];
    lookupBatchIds?: (batchId: string) => string[];
    onUserPrompt?: (event: import('../../packages/core/src/engine/ahp/messagePath').UserPromptEvent) => void;
    openChatTitles?: () => string[];
} = {}) {
    const lines: string[] = [];
    const calls: Call[] = [];
    const client = new AhpClient({
        userDataDir: makeUserData(host),
        log: (sev, text) => lines.push(`${sev} ${text}`),
        isPidAlive: () => true,
        workerMode: 'inline',
        retryBaseDelayMs: 20, retryMaxDelayMs: 60, connectTimeoutMs: 1500, requestTimeoutMs: 1500,
        messagePath: {
            actors: () => (over.actors ?? ['Developer', 'Architect']).map(name => ({ name, address: name, workingFolder: WORKSPACE })),
            tools: over.tools ?? makeTools(calls),
            agentWaitCreateMs: over.agentWaitCreateMs ?? 300,
            agentWaitExistingMs: over.agentWaitExistingMs ?? 100,
            ackTimeoutMs: over.ackTimeoutMs ?? 500,
            stallGraceMs: over.stallGraceMs,
            deliveryMode: over.deliveryMode,
            sessionConfig: over.sessionConfig,
            formatSender: over.formatSender,
            onBatchConsumed: over.onBatchConsumed,
            lookupPendingMessages: over.lookupPendingMessages,
            lookupBatchIds: over.lookupBatchIds,
            onUserPrompt: over.onUserPrompt,
            openChatTitles: over.openChatTitles,
        },
    });
    cleanups.push(() => client.dispose());
    client.start();
    await until(() => client.isConnected(), 'connected');
    return { client, lines, calls };
}

const REQ = (name: string, workingFolder = WORKSPACE, address = name) => ({ name, address, workingFolder, startupText: `You are the Actor "${name}". Read your memory.` });

describe('DES_COM_BINDING: working folders', () => {
    it('compares folders across the spellings of the extension host and of the Agent Host', () => {
        expect(folderKey('C:\\Work\\Jarvis')).toBe(folderKey('file:///c%3A/Work/Jarvis'));
        expect(folderKey('file:///c%3A/Work/Jarvis/')).toBe(folderKey('file:///C:/Work/Jarvis'));
        expect(folderKey('file:///c%3A/Work/Other')).not.toBe(folderKey('C:\\Work\\Jarvis'));
        expect(folderKey('c:/Work/Jarvis')).toBe(folderKey('C:/Work/Jarvis'));
        expect(sessionHasFolder({ workingDirectories: [hostSpelling(WORKSPACE)] }, WORKSPACE)).toBe(true);
        expect(sessionHasFolder({ workingDirectories: [] }, WORKSPACE)).toBe(false);
        expect(sessionHasFolder({}, WORKSPACE)).toBe(false);
    });
});

describe('DES_COM_BINDING: finding the chat of an Actor (REQ_COM_CHATNAME AC-2, AC-3)', () => {
    it('emits direct and queued external User turns but excludes positively owned Jarvis and automation turns', async () => {
        const prompts: import('../../packages/core/src/engine/ahp/messagePath').UserPromptEvent[] = [];
        let recoveredBatchIds = ['message.json'];
        const path = new MessagePath({
            actors: () => [{ name: 'Developer', address: 'Developer', workingFolder: WORKSPACE }],
            tools: [],
            onUserPrompt: event => prompts.push(event),
            lookupBatchIds: id => id === 'queued-jarvis-batch' ? recoveredBatchIds : [],
            hasArchivedBatchId: id => id === 'queued-jarvis-archived',
            onBatchConsumed: () => { recoveredBatchIds = []; },
        }, () => {});
        (Reflect.get(path, 'tracked') as Map<string, object>).set('copilotcli:/session', {
            title: 'Developer',
            workingFolder: WORKSPACE,
            chats: new Set(['agent-host-session://chat']),
            defaultChat: 'agent-host-session://chat',
        });
        (Reflect.get(path, 'chatToSession') as Map<string, string>).set('agent-host-session://chat', 'copilotcli:/session');
        path.attach({ clientId: 'client', request: async () => ({}), dispatch: () => 1 });

        path.handleNotification('action', { channel: 'agent-host-session://chat', action: {
            type: 'chat/turnStarted',
            turnId: 'turn-user',
            startedAt: '2026-12-10T12:00:00.000Z',
            message: { text: 'Please inspect this', origin: { kind: 'user' } },
        } });
        path.handleNotification('action', { channel: 'agent-host-session://chat', action: {
            type: 'chat/turnStarted',
            turnId: 'turn-user-queued',
            queuedMessageId: 'queued-user',
            startedAt: '2026-12-10T12:00:30.000Z',
            message: { text: 'Please inspect this queued prompt', origin: { kind: 'user' } },
        } });
        path.handleNotification('action', { channel: 'agent-host-session://chat', action: {
            type: 'chat/turnStarted',
            turnId: 'turn-auto',
            startedAt: '2026-12-10T12:01:00.000Z',
            message: { text: '[Jarvis Heartbeat] Check', origin: { kind: 'automation' } },
        } });
        (Reflect.get(path, 'jarvisQueuedIds') as Set<string>).add('queued-jarvis');
        path.handleNotification('action', { channel: 'agent-host-session://chat', action: {
            type: 'chat/turnStarted',
            turnId: 'turn-jarvis',
            queuedMessageId: 'queued-jarvis',
            startedAt: '2026-12-10T12:02:00.000Z',
            message: { text: 'You are the Actor "Developer".', origin: { kind: 'user' } },
        } });
        path.handleNotification('action', { channel: 'agent-host-session://chat', action: {
            type: 'chat/turnStarted',
            turnId: 'turn-jarvis-batch',
            queuedMessageId: 'queued-jarvis-batch',
            startedAt: '2026-12-10T12:03:00.000Z',
            message: { text: 'Jarvis delivered this batch.', origin: { kind: 'user' } },
        } });
        path.handleNotification('action', { channel: 'agent-host-session://chat', action: {
            type: 'chat/turnStarted',
            turnId: 'turn-jarvis-prefix',
            startedAt: '2026-12-10T12:04:00.000Z',
            message: { text: '[Jarvis Message Service] Announcement', origin: { kind: 'user' } },
        } });
        path.handleNotification('action', { channel: 'agent-host-session://chat', action: {
            type: 'chat/turnStarted',
            turnId: 'turn-jarvis-archived',
            queuedMessageId: 'queued-jarvis-archived',
            startedAt: '2026-12-10T12:05:00.000Z',
            message: { text: 'Already archived in another window.', origin: { kind: 'user' } },
        } });

        expect(prompts).toEqual([
            {
                actor: 'Developer',
                text: 'Please inspect this',
                timestamp: '2026-12-10T12:00:00.000Z',
                chat: 'agent-host-session://chat',
                turnId: 'turn-user',
            },
            {
                actor: 'Developer',
                text: 'Please inspect this queued prompt',
                timestamp: '2026-12-10T12:00:30.000Z',
                chat: 'agent-host-session://chat',
                turnId: 'turn-user-queued',
            },
        ]);
        expect((Reflect.get(path, 'jarvisQueuedIds') as Set<string>).has('queued-jarvis-batch')).toBe(true);
        expect(prompts).toHaveLength(2);
    });

    it('retains recovered batch ownership when snapshot reconciliation consumes the inbox before a repeated turn', () => {
        const prompts: import('../../packages/core/src/engine/ahp/messagePath').UserPromptEvent[] = [];
        const path = new MessagePath({
            actors: () => [{ name: 'Developer', address: 'Developer', workingFolder: WORKSPACE }],
            tools: [],
            onUserPrompt: event => prompts.push(event),
        }, () => {});
        (Reflect.get(path, 'tracked') as Map<string, object>).set('copilotcli:/session', {
            title: 'Developer',
            workingFolder: WORKSPACE,
            chats: new Set(['agent-host-session://chat']),
            defaultChat: 'agent-host-session://chat',
        });
        (Reflect.get(path, 'chatToSession') as Map<string, string>).set('agent-host-session://chat', 'copilotcli:/session');
        path.attach({ clientId: 'client', request: async () => ({}), dispatch: () => 1 });
        const text = '[Jarvis Message | from: Architect | 2026-12-10T12:00:00Z]\nRecovered';

        (Reflect.get(path, 'reconcileStartedMessages') as (chat: string, state: object, pending: DeliveryMessage[]) => void).call(path,
            'agent-host-session://chat',
            { activeTurn: { message: { text } } },
            [{
                id: 'recovered.json',
                batchId: 'recovered-batch',
                destination: 'Developer',
                sender: 'Architect',
                text: 'Recovered',
                timestamp: '2026-12-10T12:00:00Z',
            }],
        );
        path.handleNotification('action', {
            channel: 'agent-host-session://chat',
            action: {
                type: 'chat/turnStarted',
                queuedMessageId: 'recovered-batch',
                turnId: 'repeated-turn',
                startedAt: '2026-12-10T12:00:01.000Z',
                message: { text, origin: { kind: 'user' } },
            },
        });

        expect(prompts).toEqual([]);
        expect((Reflect.get(path, 'jarvisQueuedIds') as Set<string>).has('recovered-batch')).toBe(true);
    });

    it('finds the chat by Actor name in the folder of the window and creates nothing', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.addSession('Developer', path.join(os.tmpdir(), 'another-workspace'), '2026-10-28T12:00:00Z');
        host.addSession('Something else', WORKSPACE, '2026-10-28T12:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client } = await connected(host);

        expect(await client.findActorChat('Developer', WORKSPACE)).toBe(dev.uri);
        expect(await client.findActorChat('Missing', WORKSPACE)).toBeUndefined();
        expect(host.createParams).toHaveLength(0);
        const chat = await client.ensureActorChat(REQ('Developer'));
        expect(chat).toEqual({ session: dev.uri, created: false });
        expect(host.createParams).toHaveLength(0);
        expect(host.ofType('chat/pendingMessageSet')).toHaveLength(0);
    });

    it('takes the chat modified last and warns when several carry the name', async () => {
        const host = await new RichHost().start();
        host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z', 'copilotcli:/old');
        host.addSession('Developer', WORKSPACE, '2026-10-28T11:00:00Z', 'copilotcli:/new');
        const { client, lines } = await connected(host);
        expect((await client.ensureActorChat(REQ('Developer'))).session).toBe('copilotcli:/new');
        expect(lines.some(l => l.startsWith('warn') && l.includes('2 chats carry the name of Actor "Developer"') && l.includes(`in ${WORKSPACE};`))).toBe(true);
    });

    it('prefers a chat that is not archived, even an older one, and restores nothing', async () => {
        const host = await new RichHost().start();
        host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z', 'copilotcli:/active');
        host.addSession('Developer', WORKSPACE, '2026-10-28T11:00:00Z', 'copilotcli:/archived').status = 97;
        const { client } = await connected(host);
        expect(await client.findActorChat('Developer', WORKSPACE)).toBe('copilotcli:/active');
        expect(host.ofType('session/isArchivedChanged')).toHaveLength(0);
    });

    it('restores an archived chat, like Restore in the Agents window, when it is the only one', async () => {
        const host = await new RichHost().start();
        const archived = host.addSession('Developer', WORKSPACE, '2026-10-28T11:00:00Z');
        archived.status = 97;
        const { client, lines } = await connected(host);
        expect(await client.ensureActorChat(REQ('Developer'))).toEqual({ session: archived.uri, created: false });
        expect(host.ofType('session/isArchivedChanged')).toEqual([expect.objectContaining({ channel: archived.uri, action: { type: 'session/isArchivedChanged', isArchived: false } })]);
        expect(archived.status! & 64).toBe(0);
        expect(host.createParams).toHaveLength(0);
        expect(lines.some(l => l.includes(`restored the archived chat of Actor "Developer": ${archived.uri}`))).toBe(true);
    });

    it('keeps no record of its own: a chat created by an earlier run is found again after a restart of the client', async () => {
        const host = await new RichHost().start();
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const first = await connected(host);
        const created = await first.client.ensureActorChat(REQ('Developer'));
        expect(created.created).toBe(true);
        first.client.dispose();

        const second = await connected(host);
        expect(await second.client.ensureActorChat(REQ('Developer'))).toEqual({ session: created.session, created: false });
        expect(host.createParams).toHaveLength(1);
    });

    it('finds every session of an Actor, archived ones too, and disposes them all (DES_ACTOR_SESSIONRESET)', async () => {
        const host = await new RichHost().start();
        host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z', 'copilotcli:/a');
        host.addSession('Developer', WORKSPACE, '2026-10-28T11:00:00Z', 'copilotcli:/b').status = 97;
        host.addSession('Architect', WORKSPACE, '2026-10-28T11:00:00Z', 'copilotcli:/other');
        const { client } = await connected(host);
        const sessions = await client.findActorChatSessions('Developer', WORKSPACE);
        expect(sessions.sort()).toEqual(['copilotcli:/a', 'copilotcli:/b']);
        await client.disposeChatSessions('Developer', sessions);
        expect(host.disposed.sort()).toEqual(['copilotcli:/a', 'copilotcli:/b']);
        expect(await client.findActorChatSessions('Developer', WORKSPACE)).toEqual([]);
        expect(await client.findActorChatSessions('Architect', WORKSPACE)).toEqual(['copilotcli:/other']);
    });

    it('after a disposal the next open creates a fresh chat', async () => {
        const host = await new RichHost().start();
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client } = await connected(host);
        const first = await client.ensureActorChat(REQ('Developer'));
        await client.disposeChatSessions('Developer', [first.session]);
        const second = await client.ensureActorChat(REQ('Developer'));
        expect(second.created).toBe(true);
        expect(host.createParams).toHaveLength(2);
    });

    it('disposes every session even when one fails, throws the first failure and keeps the failed one', async () => {
        const host = await new RichHost().start();
        host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z', 'copilotcli:/a');
        host.addSession('Developer', WORKSPACE, '2026-10-28T11:00:00Z', 'copilotcli:/b');
        host.failDispose.add('copilotcli:/a');
        const { client } = await connected(host);
        await expect(client.disposeChatSessions('Developer', ['copilotcli:/a', 'copilotcli:/b'])).rejects.toThrow(/cannot dispose copilotcli:\/a/);
        expect(host.disposed).toEqual(['copilotcli:/a', 'copilotcli:/b']);
        expect(await client.findActorChatSessions('Developer', WORKSPACE)).toEqual(['copilotcli:/a']);
    });

    it('a disposal waits for a creation of the same Actor in progress', async () => {
        const host = await new RichHost().start();
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client } = await connected(host);
        const creating = client.ensureActorChat(REQ('Developer'));
        const disposing = client.disposeChatSessions('Developer', ['copilotcli:/never']);
        const chat = await creating;
        await disposing;
        expect(host.sessions.has(chat.session)).toBe(true);
        expect(host.disposed).toEqual(['copilotcli:/never']);
    });

    it('two calls for one Actor at the same time create one chat', async () => {
        const host = await new RichHost().start();
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client } = await connected(host);
        const [a, b] = await Promise.all([client.ensureActorChat(REQ('Developer')), client.ensureActorChat(REQ('Developer'))]);
        expect(host.createParams).toHaveLength(1);
        expect(a.session).toBe(b.session);
        expect([a.created, b.created].sort()).toEqual([false, true]);
    });
});

describe('DES_COM_BINDING: chats of Actors in worktrees (REQ_ACTOR_WORKTREE)', () => {
    const WT = path.join(os.tmpdir(), 'ws.worktrees', 'wt');

    it('finds a chat by name and working folder: the same title in another folder is another Actor', async () => {
        const host = await new RichHost().start();
        const root = host.addSession('Developer', WORKSPACE, '2026-10-28T12:00:00Z');
        const wt = host.addSession('Developer', WT, '2026-10-28T10:00:00Z');
        const { client } = await connected(host);
        expect(await client.findActorChat('Developer', WORKSPACE)).toBe(root.uri);
        expect(await client.findActorChat('Developer', WT)).toBe(wt.uri);
        expect(await client.findActorChat('Developer', path.join(os.tmpdir(), 'none'))).toBeUndefined();
    });

    it('names the worktree folder, not the root, in the warning about duplicate chats, and still takes the newest there', async () => {
        const host = await new RichHost().start();
        host.addSession('Developer', WORKSPACE, '2026-10-28T13:00:00Z', 'copilotcli:/root');
        host.addSession('Developer', WT, '2026-10-28T10:00:00Z', 'copilotcli:/wt-old');
        host.addSession('Developer', WT, '2026-10-28T11:00:00Z', 'copilotcli:/wt-new');
        const { client, lines } = await connected(host);
        expect(await client.findActorChat('Developer', WT)).toBe('copilotcli:/wt-new');
        const warn = lines.filter(l => l.startsWith('warn') && l.includes('chats carry the name'));
        expect(warn).toHaveLength(1);
        expect(warn[0]).toContain(`2 chats carry the name of Actor "Developer" in ${WT}; using copilotcli:/wt-new`);
        expect(warn[0]).not.toContain(WORKSPACE);
        await client.findActorChat('Developer', WORKSPACE);
        expect(lines.filter(l => l.startsWith('warn') && l.includes('chats carry the name'))).toHaveLength(1);
    });

    it('DES_ACTOR_SESSIONRESET: the same title in another folder is another Actor and is neither found nor disposed', async () => {
        const host = await new RichHost().start();
        host.addSession('Developer', WORKSPACE, '2026-10-28T12:00:00Z', 'copilotcli:/root');
        host.addSession('Developer', WT, '2026-10-28T10:00:00Z', 'copilotcli:/wt-a');
        host.addSession('Developer', WT, '2026-10-28T11:00:00Z', 'copilotcli:/wt-b').status = 97;
        const { client } = await connected(host);
        const sessions = await client.findActorChatSessions('Developer', WT);
        expect(sessions.sort()).toEqual(['copilotcli:/wt-a', 'copilotcli:/wt-b']);
        await client.disposeChatSessions('Developer@wt', sessions);
        expect(host.disposed.sort()).toEqual(['copilotcli:/wt-a', 'copilotcli:/wt-b']);
        expect(await client.findActorChatSessions('Developer', WORKSPACE)).toEqual(['copilotcli:/root']);
        expect(await client.findActorChat('Developer', WORKSPACE)).toBe('copilotcli:/root');
    });

    it('DES_ACTOR_SESSIONRESET: a disposal of no sessions or of a session unknown to the host is not an error', async () => {
        const host = await new RichHost().start();
        const { client } = await connected(host);
        await expect(client.disposeChatSessions('Developer', [])).resolves.toBeUndefined();
        await expect(client.disposeChatSessions('Developer', ['copilotcli:/gone'])).resolves.toBeUndefined();
        await expect(client.disposeChatSessions('Developer', ['copilotcli:/gone'])).resolves.toBeUndefined();
    });

    it('creates the chat in the working folder of the Actor, titled with the bare name, one chat per address', async () => {
        const host = await new RichHost().start();
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client } = await connected(host);
        const req = REQ('Developer', WT, 'Developer@wt');
        const [a, b] = await Promise.all([client.ensureActorChat(req), client.ensureActorChat(req)]);
        expect(a.session).toBe(b.session);
        expect(host.createParams).toHaveLength(1);
        expect(folderKey(host.createParams[0].workingDirectories[0])).toBe(folderKey(WT));
        expect(host.ofType('session/titleChanged')[0].action.title).toBe('Developer');
    });
});

describe('DES_COM_INJECT: the agent picker follows the Actor (K196, chat/draftChanged)', () => {
    const uri = AGENT_URI('Developer');
    async function existingChat(draft?: FakeSession['draft']) {
        const host = await new RichHost().start();
        host.agents = [{ name: 'Developer', uri }];
        const session = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        session.draft = draft;
        return { host, session, ...await connected(host) };
    }
    const drafts = (host: RichHost) => host.ofType('chat/draftChanged');

    it('sets the Actor agent on an existing chat and keeps the other draft fields', async () => {
        const draft = { text: 'half typed', origin: { kind: 'user' }, model: { id: 'm' } };
        const { host, session, client } = await existingChat(draft);

        await client.ensureActorChat(REQ('Developer'));

        expect(drafts(host).map(d => [d.channel, d.action.draft])).toEqual([[session.chat, { ...draft, agent: { uri } }]]);
    });

    it('gives a chat without a draft an empty User draft', async () => {
        const { host, client } = await existingChat();

        await client.ensureActorChat(REQ('Developer'));

        expect(drafts(host)[0].action.draft).toEqual({ text: '', origin: { kind: 'user' }, agent: { uri } });
    });

    it('sends nothing while the draft has the agent, and syncs again on a tree open after it drifted', async () => {
        const { host, session, client } = await existingChat({ text: '', origin: { kind: 'user' }, agent: { uri } });
        await client.ensureActorChat(REQ('Developer'));
        expect(drafts(host)).toHaveLength(0);

        session.draft = { text: '', origin: { kind: 'user' } };
        await client.publishTools(session.uri);

        expect(drafts(host)).toHaveLength(1);
    });

    it('keeps what the User typed between the snapshot and the sync', async () => {
        const origin = { kind: 'user' };
        const { host, session, client } = await existingChat({ text: 'hel', origin });
        // It already has the agent: only the own write that is still unacknowledged says it was replaced.
        host.editsDuringSync = [{ text: 'hello', origin, agent: { uri } }];

        await client.ensureActorChat(REQ('Developer'));

        await until(() => session.draft?.text === 'hello', 'the edit to be written back');
        expect(session.draft).toEqual({ text: 'hello', origin, agent: { uri } });
    });

    it('logs a warning and still delivers when the host refuses the draft', async () => {
        const { host, client, lines } = await existingChat();
        host.reject.add('chat/draftChanged');

        await client.deliverAnnouncement(REQ('Developer'), 1);

        expect(host.ofType('chat/pendingMessageSet')).toHaveLength(1);
        expect(lines.some(line => line.startsWith('warn') && line.includes('agent picker'))).toBe(true);
    });
});

describe('DES_COM_INJECT: another client drops the agent after the sync (K198)', () => {
    const uri = AGENT_URI('Developer');
    const origin = { kind: 'user' };

    async function syncedChat() {
        const host = await new RichHost().start();
        host.agents = [{ name: 'Developer', uri }];
        const session = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        session.draft = { text: '', origin, agent: { uri } };
        const t = await connected(host);
        await t.client.ensureActorChat(REQ('Developer'));
        return { host, session, ...t };
    }
    /** A draft of another client: the host takes it, unless it rejects it, and tells every subscriber. */
    function foreign(host: RichHost, session: FakeSession, draft: FakeSession['draft'], rejectionReason?: string): void {
        if (!rejectionReason) { session.draft = draft; }
        host.push(session.chat, { type: 'chat/draftChanged', draft }, { origin: { clientId: 'editor', clientSeq: 1 }, rejectionReason });
    }
    const drafts = (host: RichHost) => host.ofType('chat/draftChanged');

    it('writes the agent back and keeps the other fields', async () => {
        const { host, session } = await syncedChat();
        const wiped = { text: 'typed', origin, model: { id: 'm' } };

        foreign(host, session, wiped);

        await until(() => drafts(host).length === 1, 'the write-back');
        expect(session.draft).toEqual({ ...wiped, agent: { uri } });
    });

    it('answers a cleared draft with an empty one', async () => {
        const { host, session } = await syncedChat();

        foreign(host, session, undefined);

        await until(() => drafts(host).length === 1, 'the write-back');
        expect(session.draft).toEqual({ text: '', origin, agent: { uri } });
    });

    it('ignores a rejected draft, another spelling of the agent and chats it does not use', async () => {
        const { host, session } = await syncedChat();
        const unused = host.addSession('Architect', WORKSPACE, '2026-10-28T10:00:00Z');

        foreign(host, session, { text: 'rejected', origin }, 'not allowed');
        foreign(host, session, { text: 'spelled', origin, agent: { uri: uri.replace('.agent', '%2Eagent') } });
        foreign(host, unused, { text: 'unused', origin });
        foreign(host, session, { text: 'last', origin });

        await until(() => drafts(host).length > 0, 'the write-back');
        expect(drafts(host).map(d => [d.channel, d.action.draft!.text])).toEqual([[session.chat, 'last']]);
    });

    it('stops after five write-backs in a minute and warns', async () => {
        const { host, session, lines } = await syncedChat();

        for (let i = 0; i < 7; i++) { foreign(host, session, { text: `${i}`, origin }); }

        await until(() => lines.some(line => line.startsWith('warn') && line.includes('keeps removing')), 'the warning');
        expect(drafts(host)).toHaveLength(5);
    });
});

describe('DES_COM_BINDING: creating the chat (REQ_COM_CHATNAME AC-1, REQ_COM_NOTIFY AC-5)', () => {
    it('creates the session with the folder, isolation and the tools, then the start-up instruction, then the name', async () => {
        const host = await new RichHost().start();
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client } = await connected(host);

        const chat = await client.ensureActorChat(REQ('Developer'));
        expect(chat.created).toBe(true);

        const p = host.createParams[0];
        expect(p.provider).toBe('copilotcli');
        expect(p.config).toEqual({ isolation: 'folder' });
        expect(folderKey(p.workingDirectories[0])).toBe(folderKey(WORKSPACE));
        expect(p.activeClient.tools.map((t: { name: string }) => t.name)).toEqual(['jarvis_createActorSession', 'jarvis_sendToActor', 'jarvis_receiveFromActor', 'jarvis_findActors']);
        expect(p.activeClient.tools[0].handler).toBeUndefined();

        const order = host.dispatched.map(d => d.action.type).filter(t => t !== 'session/activeClientSet');
        expect(order).toEqual(['chat/pendingMessageSet', 'session/titleChanged', 'chat/draftChanged']);
        const startup = host.ofType('chat/pendingMessageSet')[0];
        expect(startup.action.kind).toBe('queued');
        expect(startup.action.message.text).toBe('You are the Actor "Developer". Read your memory.');
        expect(startup.action.id).toMatch(/^jarvis:/);
        expect(startup.action.message.agent).toEqual({ uri: AGENT_URI('Developer') });
        expect(startup.action.message.origin).toEqual({ kind: 'user' });
        expect(host.ofType('session/titleChanged')[0].action.title).toBe('Developer');
        expect(host.ofType('session/titleChanged')[0].channel).toBe(chat.session);
    });

    it('never uses turnStarted, which would replace a running turn (REQ_COM_NOTIFY AC-4)', async () => {
        const host = await new RichHost().start();
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        const { client } = await connected(host);
        await client.deliverAnnouncement(REQ('Developer'), 2);
        await client.ensureActorChat(REQ('Architect'));
        await client.deliverAnnouncement(REQ('Architect'), 1);
        expect(host.ofType('chat/turnStarted')).toHaveLength(0);
    });

    it('waits for the host to list the agent after it created the session', async () => {
        const host = await new RichHost().start();
        const { client } = await connected(host, { agentWaitCreateMs: 2000 });
        setTimeout(() => { host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }]; }, 250);
        await client.ensureActorChat(REQ('Developer'));
        expect(host.ofType('chat/pendingMessageSet')[0].action.message.agent).toEqual({ uri: AGENT_URI('Developer') });
    });

    it('matches the agent by file name too', async () => {
        const host = await new RichHost().start();
        host.agents = [{ name: 'Some Title', uri: AGENT_URI('Project Manager') }];
        const { client } = await connected(host);
        await client.ensureActorChat(REQ('Project Manager'));
        expect(host.ofType('chat/pendingMessageSet')[0].action.message.agent).toEqual({ uri: AGENT_URI('Project Manager') });
    });

    it('writes the text without an agent and warns when the host lists none for the Actor', async () => {
        const host = await new RichHost().start();
        const { client, lines } = await connected(host, { agentWaitCreateMs: 50 });
        await client.ensureActorChat(REQ('Developer'));
        const msg = host.ofType('chat/pendingMessageSet')[0].action.message;
        expect(msg.agent).toBeUndefined();
        expect(lines.some(l => l.startsWith('warn') && l.includes('Actor "Developer"') && l.includes('description'))).toBe(true);
    });
});

describe('DES_COM_INBOX / DES_COM_INJECT: the announcement (REQ_COM_NOTIFY)', () => {
    it('recovers committed membership from persisted batch IDs after a cold restart', async () => {
        const consumed: string[][] = [];
        const path = new MessagePath({
            actors: () => [],
            tools: [],
            lookupBatchIds: id => id === 'batch-1' ? ['one.json'] : [],
            onBatchConsumed: ids => consumed.push(ids),
        }, () => undefined);
        path.attach({ clientId: 'client', request: async () => ({}), dispatch: () => 1 });

        path.handleNotification('action', {
            channel: 'chat-1',
            action: { type: 'chat/turnStarted', queuedMessageId: 'batch-1' },
        });

        expect(consumed).toEqual([['one.json']]);
    });

    it('retains committed batch membership across detach and drops only in-flight state', () => {
        const path = new MessagePath({ actors: () => [], tools: [] }, () => undefined);
        const batches = Reflect.get(path, 'pendingBatches') as Map<string, {
            batchId: string; committedIds: string[];
            inFlight?: { clientSeq: number; candidateIds: string[]; isExtension: boolean; supersededByStart: boolean };
        }>;
        batches.set('chat-1', {
            batchId: 'batch-1',
            committedIds: ['one.json'],
            inFlight: { clientSeq: 1, candidateIds: ['two.json'], isExtension: true, supersededByStart: false },
        });

        path.detach();

        expect(batches.get('chat-1')).toEqual({ batchId: 'batch-1', committedIds: ['one.json'], inFlight: undefined });
    });

    it('delivers framed queued messages and consumes their IDs only when the matching turn starts', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const consumed: string[][] = [];
        const { client } = await connected(host, {
            deliveryMode: () => 'queued',
            formatSender: (sender, receiver) => sender === receiver ? 'self' : `${sender}:remote`,
            onBatchConsumed: ids => consumed.push(ids),
        });
        const messages = [
            { id: '2.json', destination: 'Developer', sender: 'Architect', text: 'second', timestamp: '2026-12-10T05:01:00Z' },
            { id: '1.json', destination: 'Developer', sender: 'Lead:other', text: 'first', timestamp: '2026-12-10T05:00:00Z' },
        ];

        await client.deliverMessages(REQ('Developer'), messages, messages);

        const action = host.ofType('chat/pendingMessageSet').at(-1)!.action;
        expect(action.kind).toBe('queued');
        expect(action.message.text).toBe(
            '[Jarvis Message | from: Lead:other:remote | 2026-12-10T05:00:00Z]\nfirst\n\n' +
            '[Jarvis Message | from: Architect:remote | 2026-12-10T05:01:00Z]\nsecond',
        );
        expect(consumed).toEqual([]);
        host.push(dev.chat, { type: 'chat/turnStarted', queuedMessageId: action.id });
        await until(() => consumed.length === 1, 'batch consumed');
        expect(consumed[0]).toEqual(['2.json', '1.json']);
    });

    it('updates one waiting queued batch in place with all current messages', async () => {
        const host = await new RichHost().start();
        host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client } = await connected(host, { deliveryMode: () => 'queued' });
        const first = { id: '1.json', destination: 'Developer', sender: 'Lead', text: 'one', timestamp: '2026-12-10T05:00:00Z' };
        const second = { id: '2.json', destination: 'Developer', sender: 'Lead', text: 'two', timestamp: '2026-12-10T05:01:00Z' };

        await client.deliverMessages(REQ('Developer'), [first], [first]);
        const original = host.ofType('chat/pendingMessageSet').at(-1)!.action.id;
        await client.deliverMessages(REQ('Developer'), [second], [first, second]);

        const queued = host.ofType('chat/pendingMessageSet');
        expect(queued).toHaveLength(2);
        expect(queued[1].action.id).toBe(original);
        expect(devQueued(host, 'Developer')).toHaveLength(1);
        expect(queued[1].action.message.text).toContain('one');
        expect(queued[1].action.message.text).toContain('two');
    });

    it('ignores a consumed batch present only in a stale subscription snapshot', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client } = await connected(host, { deliveryMode: () => 'queued' });
        const path = Reflect.get(client, 'path') as MessagePath;
        const consumedBatchId = 'consumed-batch';
        (Reflect.get(path, 'consumedBatchIds') as Set<string>).add(consumedBatchId);
        dev.queuedMessages.push({
            id: consumedBatchId,
            kind: 'queued',
            message: { text: '[Jarvis Message | from: Lead | old]\nold payload' },
        });
        const fresh = { id: 'fresh.json', destination: 'Developer', sender: 'Lead', text: 'fresh', timestamp: '2026-12-10T05:00:00Z' };

        await client.deliverMessages(REQ('Developer'), [fresh], [fresh]);

        const actions = host.ofType('chat/pendingMessageSet');
        expect(actions.at(-1)!.action.id).not.toBe(consumedBatchId);
        expect(actions.at(-1)!.action.message.text).not.toContain('old payload');
        expect(actions.at(-1)!.action.message.text).toContain('fresh');
    });

    it('archives both committed messages when the extended payload is accepted before turn start', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const consumed: string[][] = [];
        const { client } = await connected(host, { deliveryMode: () => 'queued', onBatchConsumed: ids => consumed.push(ids) });
        const first = { id: '1.json', destination: 'Developer', sender: 'Lead', text: 'one', timestamp: '2026-12-10T05:00:00Z' };
        const second = { id: '2.json', destination: 'Developer', sender: 'Lead', text: 'two', timestamp: '2026-12-10T05:01:00Z' };
        await client.deliverMessages(REQ('Developer'), [first], [first]);
        const original = host.ofType('chat/pendingMessageSet').at(-1)!.action.id;
        await client.deliverMessages(REQ('Developer'), [second], [first, second]);

        host.push(dev.chat, { type: 'chat/turnStarted', queuedMessageId: original });
        await until(() => consumed.length === 1, 'extended batch consumed');
        expect(consumed[0]).toEqual(['1.json', '2.json']);
        expect(host.ofType('chat/pendingMessageRemoved')).toHaveLength(0);
    });

    it('ignores an unrelated turn start and uses a fresh id after the tracked batch was consumed', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const consumed: string[][] = [];
        const { client } = await connected(host, { onBatchConsumed: ids => consumed.push(ids) });
        const first = { id: '1.json', destination: 'Developer', sender: 'Lead', text: 'one', timestamp: '2026-12-10T05:00:00Z' };
        const second = { id: '2.json', destination: 'Developer', sender: 'Lead', text: 'two', timestamp: '2026-12-10T05:01:00Z' };

        await client.deliverMessages(REQ('Developer'), [first], [first]);
        const original = host.ofType('chat/pendingMessageSet').at(-1)!.action.id;
        host.push(dev.chat, { type: 'chat/turnStarted', queuedMessageId: 'other-batch' });
        await new Promise(resolve => setTimeout(resolve, 0));
        expect(consumed).toEqual([]);
        host.push(dev.chat, { type: 'chat/turnStarted', queuedMessageId: original });
        await until(() => consumed.length === 1, 'batch consumed');
        dev.queuedMessages.splice(0);

        await client.deliverMessages(REQ('Developer'), [second], [second]);
        const replacement = host.ofType('chat/pendingMessageSet').at(-1)!.action;

        expect(replacement.id).not.toBe(original);
        expect(replacement.message.text).toContain('two');
        expect(replacement.message.text).not.toContain('one');
        expect(consumed).toEqual([['1.json']]);
    });

    it('rolls back the tracked batch when the host rejects an in-place update', async () => {
        const host = await new RichHost().start();
        host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const consumed: string[][] = [];
        const { client } = await connected(host, { onBatchConsumed: ids => consumed.push(ids) });
        const first = { id: '1.json', destination: 'Developer', sender: 'Lead', text: 'one', timestamp: '2026-12-10T05:00:00Z' };
        const second = { id: '2.json', destination: 'Developer', sender: 'Lead', text: 'two', timestamp: '2026-12-10T05:01:00Z' };

        await client.deliverMessages(REQ('Developer'), [first], [first]);
        const original = host.ofType('chat/pendingMessageSet').at(-1)!.action.id;
        host.reject.add('chat/pendingMessageSet');

        await expect(client.deliverMessages(REQ('Developer'), [second], [first, second])).rejects.toThrow(/rejected/);
        host.reject.delete('chat/pendingMessageSet');
        await client.deliverMessages(REQ('Developer'), [second], [first, second]);

        expect(host.ofType('chat/pendingMessageSet').at(-1)!.action.id).toBe(original);
        expect(consumed).toEqual([]);
    });

    it('consumes steering delivery immediately after acceptance', async () => {
        const host = await new RichHost().start();
        host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const consumed: string[][] = [];
        const { client } = await connected(host, { deliveryMode: () => 'steering', onBatchConsumed: ids => consumed.push(ids) });
        const message = { id: '1.json', destination: 'Developer', sender: 'Lead', text: 'now', timestamp: '2026-12-10T05:00:00Z' };

        await client.deliverMessages(REQ('Developer'), [message], [message]);

        expect(host.ofType('chat/pendingMessageSet').at(-1)!.action.kind).toBe('steering');
        expect(consumed).toEqual([['1.json']]);
    });

    it('does not consume steering delivery without confirmed acceptance', async () => {
        const host = await new RichHost().start();
        host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        host.silent.add('chat/pendingMessageSet');
        const consumed: string[][] = [];
        const { client } = await connected(host, {
            deliveryMode: () => 'steering',
            ackTimeoutMs: 10,
            onBatchConsumed: ids => consumed.push(ids),
        });
        const message = { id: '1.json', destination: 'Developer', sender: 'Lead', text: 'now', timestamp: '2026-12-10T05:00:00Z' };

        await expect(client.deliverMessages(REQ('Developer'), [message], [message])).rejects.toThrow(/no echo/);
        expect(consumed).toEqual([]);
    });

    it('reconciles a missed started batch from activeTurn before dispatch', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const message = {
            id: 'one.json', destination: 'Developer', sender: 'Lead',
            text: 'already started', timestamp: '2026-12-10T05:00:00Z', batchId: 'batch-old',
        };
        dev.activeTurn = {
            message: { text: '[Jarvis Message | from: Lead | 2026-12-10T05:00:00Z]\nalready started' },
        };
        const consumed: string[][] = [];
        const { client } = await connected(host, {
            lookupPendingMessages: () => [message],
            onBatchConsumed: ids => consumed.push(ids),
        });
        await client.publishTools(dev.uri);
        await until(() => consumed.length === 1, 'reattach reconciliation');

        const undelivered = { ...message, id: 'two.json', text: 'new', timestamp: '2026-12-10T05:01:00Z', batchId: undefined };
        await client.deliverMessages(REQ('Developer'), [undelivered], [undelivered]);

        expect(consumed).toEqual([['one.json']]);
        expect(host.ofType('chat/pendingMessageSet').at(-1)!.action.message.text).toContain('new');
        expect(host.ofType('chat/pendingMessageSet').at(-1)!.action.message.text).not.toContain('already started');
    });

    it('reconciles completed turns only at exact framed block boundaries', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const exact = {
            id: 'one.json', destination: 'Developer', sender: 'Lead',
            text: 'completed start', timestamp: '2026-12-10T05:00:00Z', batchId: 'batch-completed',
        };
        const embedded = {
            id: 'two.json', destination: 'Developer', sender: 'Lead',
            text: 'not a separate block', timestamp: '2026-12-10T05:01:00Z', batchId: 'batch-embedded',
        };
        const waiting = {
            id: 'three.json', destination: 'Developer', sender: 'Lead',
            text: 'still queued', timestamp: '2026-12-10T05:02:00Z', batchId: 'batch-waiting',
        };
        const bareEnd = {
            id: 'four.json', destination: 'Developer', sender: 'Lead',
            text: 'not followed by another frame', timestamp: '2026-12-10T05:03:00Z', batchId: 'batch-bare-end',
        };
        const incompleteNextFrame = {
            id: 'five.json', destination: 'Developer', sender: 'Lead',
            text: 'before incomplete frame', timestamp: '2026-12-10T05:04:00Z', batchId: 'batch-incomplete-frame',
        };
        dev.queuedMessages = [{ id: waiting.batchId, kind: 'queued', message: { text: formatDeliveryBatch([waiting], sender => sender) } }];
        dev.turns = [
            { message: { text: [
                formatDeliveryBatch([exact], sender => sender),
                '[Jarvis Message | from: Other | 2026-12-10T05:04:00Z]\nother block',
            ].join('\n\n') } },
            { message: { text: [
                'unframed turn',
                formatDeliveryBatch([embedded], sender => sender),
                'suffix',
            ].join('\n\n') } },
            { message: { text: [
                '[Jarvis Message | from: Other | 2026-12-10T05:05:00Z]\nlead block',
                formatDeliveryBatch([bareEnd], sender => sender),
                'plain text after a blank line',
            ].join('\n\n') } },
            { message: { text: [
                formatDeliveryBatch([incompleteNextFrame], sender => sender),
                '[Jarvis Message | from:Other | 2026-12-10T05:06:00Z]\nincomplete frame',
            ].join('\n\n') } },
        ];
        const consumed: string[][] = [];
        const { client } = await connected(host, {
            lookupPendingMessages: () => [exact, embedded, waiting, bareEnd, incompleteNextFrame],
            onBatchConsumed: ids => consumed.push(ids),
        });
        await client.publishTools(dev.uri);
        await until(() => consumed.length === 1, 'completed-turn reconciliation');

        dev.activeTurn = { id: 'busy-turn', message: { text: 'working' } };
        await client.deliverMessages(
            REQ('Developer'),
            [embedded, waiting, bareEnd, incompleteNextFrame],
            [exact, embedded, waiting, bareEnd, incompleteNextFrame],
        );

        expect(consumed).toEqual([['one.json']]);
        const pending = host.ofType('chat/pendingMessageSet').at(-1)!.action.message.text;
        expect(pending).toContain('not a separate block');
        expect(pending).toContain('still queued');
        expect(pending).toContain('not followed by another frame');
        expect(pending).toContain('before incomplete frame');
    });

    it('does not dispatch when delivery discovers the sole message already started', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const started = {
            id: 'one.json', destination: 'Developer', sender: 'Lead',
            text: 'already started', timestamp: '2026-12-10T05:00:00Z', batchId: 'batch-old',
        };
        dev.activeTurn = { message: { text: formatDeliveryBatch([started], sender => sender) } };
        let lookups = 0;
        const consumed: string[][] = [];
        const { client } = await connected(host, {
            lookupPendingMessages: () => ++lookups === 1 ? [] : [started],
            onBatchConsumed: ids => consumed.push(ids),
        });

        const delivered = await client.deliverMessages(REQ('Developer'), [started], [started]);

        expect(consumed).toEqual([['one.json']]);
        expect(delivered).toMatchObject({ batchId: '', messageIds: [] });
        expect(host.ofType('chat/pendingMessageSet')).toHaveLength(0);
    });

    it('excludes a delivery-time reconciled record while dispatching an undelivered remainder', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const messagesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-ahp-reconcile-'));
        cleanups.push(() => fs.rmSync(messagesDir, { recursive: true, force: true }));
        const startedId = appendMessage(messagesDir, 'Developer', 'Lead', 'already started', '2026-12-10T05:00:00Z');
        appendMessage(messagesDir, 'Developer', 'Lead', 'still waiting', '2026-12-10T05:01:00Z');
        markNotified(messagesDir, [startedId], 'batch-old');
        const [started, waiting] = readQueue(messagesDir);
        dev.activeTurn = { message: { text: formatDeliveryBatch([started], sender => sender) } };
        let lookups = 0;
        const consumed: string[][] = [];
        const { client } = await connected(host, {
            lookupPendingMessages: () => ++lookups === 1 ? [] : readQueue(messagesDir),
            onBatchConsumed: ids => {
                consumed.push(ids);
                consumeMessages(messagesDir, ids);
            },
        });

        const delivered = await client.deliverMessages(REQ('Developer'), [started, waiting], [started, waiting]);

        expect(consumed).toEqual([[started.id]]);
        expect(delivered.messageIds).toEqual([waiting.id]);
        expect(readQueue(messagesDir).map(message => message.id)).toEqual([waiting.id]);
        const text = host.ofType('chat/pendingMessageSet').at(-1)!.action.message.text;
        expect(text).toContain('still waiting');
        expect(text).not.toContain('already started');
    });

    it('reconciles missed starts before steering dispatch', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const started = {
            id: 'one.json', destination: 'Developer', sender: 'Lead',
            text: 'already started', timestamp: '2026-12-10T05:00:00Z', batchId: 'batch-old',
        };
        dev.activeTurn = { message: { text: formatDeliveryBatch([started], sender => sender) } };
        let lookups = 0;
        const consumed: string[][] = [];
        const { client } = await connected(host, {
            deliveryMode: () => 'steering',
            lookupPendingMessages: () => ++lookups === 1 ? [] : [started],
            onBatchConsumed: ids => consumed.push(ids),
        });

        const delivered = await client.deliverMessages(REQ('Developer'), [started], [started]);

        expect(consumed).toEqual([['one.json']]);
        expect(delivered).toMatchObject({ batchId: '', messageIds: [] });
        expect(host.ofType('chat/pendingMessageSet')).toHaveLength(0);
    });

    it('consumes committed IDs only and replaces a stale queued extension after an earlier turn start', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const consumed: string[][] = [];
        const { client } = await connected(host, {
            deliveryMode: () => 'queued',
            onBatchConsumed: ids => consumed.push(ids),
        });
        const first = { id: '1.json', destination: 'Developer', sender: 'Lead', text: 'one', timestamp: '2026-12-10T05:00:00Z' };
        const second = { id: '2.json', destination: 'Developer', sender: 'Lead', text: 'two', timestamp: '2026-12-10T05:01:00Z' };
        await client.deliverMessages(REQ('Developer'), [first], [first]);
        const original = host.ofType('chat/pendingMessageSet').at(-1)!.action.id;
        host.delayedEcho.set('chat/pendingMessageSet', 40);

        const extension = client.deliverMessages(REQ('Developer'), [second], [first, second]);
        await until(() => host.ofType('chat/pendingMessageSet').length === 2, 'extension dispatched');
        host.push(dev.chat, { type: 'chat/turnStarted', queuedMessageId: original });
        await extension;

        expect(consumed[0]).toEqual(['1.json']);
        expect(host.ofType('chat/pendingMessageRemoved').at(-1)!.action.id).toBe(original);
        const replacement = host.ofType('chat/pendingMessageSet').at(-1)!;
        expect(replacement.action.id).not.toBe(original);
        expect(replacement.action.message.text).toContain('two');
        expect(replacement.action.message.text).not.toContain('\none\n');
    });

    it('queues the fixed text with the agent of the Actor in the existing chat', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client } = await connected(host);

        const chat = await client.deliverAnnouncement(REQ('Developer'), 3);
        expect(chat).toEqual({ session: dev.uri, created: false });
        const queued = host.ofType('chat/pendingMessageSet');
        expect(queued).toHaveLength(1);
        expect(queued[0].channel).toBe(dev.chat);
        expect(queued[0].action.message.text).toBe(announcementText());
        expect(queued[0].action.message.text).toBe('[Jarvis Message Service] You have new message(s) waiting in your inbox.');
        expect(queued[0].action.message.text).not.toContain('jarvis_receiveMessage');
        expect(queued[0].action.message.agent).toEqual({ uri: AGENT_URI('Developer') });
    });

    it('creates a missing chat first: start-up instruction, name, then the announcement', async () => {
        const host = await new RichHost().start();
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client } = await connected(host);
        const chat = await client.deliverAnnouncement(REQ('Developer'), 1);
        expect(chat.created).toBe(true);
        const order = host.dispatched.map(d => d.action.type === 'chat/pendingMessageSet' ? `queued:${d.action.message.text.slice(0, 12)}` : d.action.type).filter(t => t !== 'session/activeClientSet');
        expect(order).toEqual(['queued:You are the ', 'session/titleChanged', 'chat/draftChanged', 'queued:[Jarvis Mess']);
    });

    it('the announcement text is fixed and carries no count or sender text', () => {
        expect(announcementText()).toBe('[Jarvis Message Service] You have new message(s) waiting in your inbox.');
        expect(announcementText()).not.toMatch(/sender|from:/i);
        expect(announcementText()).not.toMatch(/\d+ new/);
    });

    it('deduplicates a notification already queued in the target chat', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client } = await connected(host);

        await client.deliverAnnouncement(REQ('Developer'), 1);
        dev.queuedMessages[0].message.text = 'notification body unavailable';
        await client.deliverAnnouncement(REQ('Developer'), 1);

        expect(host.ofType('chat/pendingMessageSet')).toHaveLength(1);
    });

    it('uses the fixed notification prefix to deduplicate after a restart', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        dev.queuedMessages.push({
            id: 'id-from-previous-process',
            kind: 'queued',
            message: { text: '[Jarvis Message Service] You have new message(s) waiting in your inbox.' },
        });
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client } = await connected(host);

        await client.deliverAnnouncement(REQ('Developer'), 1);

        expect(host.ofType('chat/pendingMessageSet')).toHaveLength(0);
    });

    it('retains notification IDs independently per Actor chat', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        const arch = host.addSession('Architect', WORKSPACE, '2026-10-28T10:00:01Z');
        host.agents = [
            { name: 'Developer', uri: AGENT_URI('Developer') },
            { name: 'Architect', uri: AGENT_URI('Architect') },
        ];
        const { client } = await connected(host);

        await client.deliverAnnouncement(REQ('Developer'), 1);
        dev.queuedMessages[0].message.text = 'notification body unavailable';
        await client.deliverAnnouncement(REQ('Architect'), 1);
        arch.queuedMessages[0].message.text = 'notification body unavailable';
        await client.deliverAnnouncement(REQ('Developer'), 1);

        const channels = host.ofType('chat/pendingMessageSet').map(entry => entry.channel);
        expect(channels).toEqual([dev.chat, arch.chat]);
    });

    it.each(['queued', 'steering'] as const)('uses the configured %s delivery mode live', async mode => {
        const host = await new RichHost().start();
        host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client } = await connected(host, { deliveryMode: () => mode });

        await client.deliverAnnouncement(REQ('Developer'), 1);

        expect(host.ofType('chat/pendingMessageSet')[0].action.kind).toBe(mode);
    });

    it('fails when the host rejects the action, and says why', async () => {
        const host = await new RichHost().start();
        host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client } = await connected(host);
        host.reject.add('chat/pendingMessageSet');
        await expect(client.deliverAnnouncement(REQ('Developer'), 1)).rejects.toThrow(/rejected: not allowed in this test/);
    });

    it('goes on, with a warning, when the host does not echo an action', async () => {
        const host = await new RichHost().start();
        host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        host.silent.add('chat/pendingMessageSet');
        const { client, lines } = await connected(host, { ackTimeoutMs: 80 });
        await client.deliverAnnouncement(REQ('Developer'), 1);
        expect(lines.some(l => l.startsWith('warn') && l.includes('did not echo chat/pendingMessageSet'))).toBe(true);
    });

    it('logs metadata only: no text that was written into a chat', async () => {
        const host = await new RichHost().start();
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client, lines } = await connected(host);
        await client.deliverAnnouncement({ ...REQ('Developer'), startupText: 'SECRET-STARTUP-TEXT' }, 2);
        expect(lines.join('\n')).not.toContain('SECRET-STARTUP-TEXT');
        expect(lines.join('\n')).not.toContain(announcementText());
        expect(lines.join('\n')).not.toContain(host.token);
    });
});

describe('DES_COM_TOOLS: publication (K192: only chats that are in use)', () => {
    const published = (host: RichHost) => host.ofType('session/activeClientSet').map(d => d.channel);
    const settle = () => new Promise(r => setTimeout(r, 150));
    const addRunning = (host: RichHost, title: string, folder: string, status: number, modifiedAt = '2026-10-28T10:00:00Z') =>
        Object.assign(host.addSession(title, folder, modifiedAt), { status });

    it('touches no idle chat on connect or reconnect', async () => {
        const host = await new RichHost().start();
        const idle = [addRunning(host, 'Developer', WORKSPACE, 1), addRunning(host, 'Architect', WORKSPACE, 1)];
        const { client } = await connected(host);
        host.dropConnection();
        await until(() => host.clientIds.length === 2 && client.isConnected(), 'reconnected');
        await settle();

        expect(published(host)).toEqual([]);
        for (const session of idle) {
            expect(host.subscribed).not.toContain(session.uri);
            expect(host.subscribed).not.toContain(session.chat);
        }
    });

    it('publishes on connect to the running and waiting chats of its Actors, never to archived or foreign ones', async () => {
        const host = await new RichHost().start();
        const dev = addRunning(host, 'Developer', WORKSPACE, 8);
        const arch = addRunning(host, 'Architect', WORKSPACE, 24);
        addRunning(host, 'Developer', WORKSPACE, 1);
        addRunning(host, 'Developer', WORKSPACE, 8 | 64);
        addRunning(host, 'Developer', path.join(os.tmpdir(), 'another-workspace'), 8);
        addRunning(host, 'Not an Actor', WORKSPACE, 8);
        await connected(host);
        await until(() => published(host).length === 2, 'tools published');
        await settle();

        expect(new Set(published(host))).toEqual(new Set([dev.uri, arch.uri]));
        const client = host.ofType('session/activeClientSet')[0].action.activeClient;
        expect(client.clientId).toBe(host.clientIds[0]);
        expect(client.tools.map((t: { name: string }) => t.name)).toEqual(['jarvis_createActorSession', 'jarvis_sendToActor', 'jarvis_receiveFromActor', 'jarvis_findActors']);
    });

    it('publishes to the newest chat of an Actor with an open tab, also with a cut-off label, and again after a reconnect', async () => {
        const host = await new RichHost().start();
        const longName = 'An Actor with a name the tab cuts off';
        addRunning(host, 'Developer', WORKSPACE, 1, '2026-10-27T10:00:00Z');
        const dev = addRunning(host, 'Developer', WORKSPACE, 1);
        const long = addRunning(host, longName, WORKSPACE, 1);
        addRunning(host, 'Architect', WORKSPACE, 1);
        let tabs: string[] = [];
        const { client } = await connected(host, { actors: ['Developer', 'Architect', longName], openChatTitles: () => tabs });
        await settle();
        expect(published(host)).toEqual([]);

        tabs = ['Developer', 'An Actor with a name the…', 'Arch', 'notes.md'];
        await client.publishToolsInUse();
        await client.publishToolsInUse();
        expect(published(host).sort()).toEqual([dev.uri, long.uri].sort());

        host.dropConnection();
        await until(() => published(host).length === 4, 'published again');
        expect(host.clientIds[1]).toBe(host.clientIds[0]);
    });

    it('publishes to the chat an automation is about to run in, not for a later, finished or disabled one', async () => {
        const host = await new RichHost().start();
        const chats = [0, 1, 2, 3].map(() => addRunning(host, 'Developer', WORKSPACE, 1));
        const { client } = await connected(host, { actors: ['Developer'] });
        const at = (minutes: number) => new Date(Date.now() + minutes * 60_000).toISOString();
        client.automations.list = () => [
            { session: chats[0].uri, enabled: true, runAt: at(1) },
            { session: chats[1].uri, enabled: true, runAt: at(10) },
            { session: chats[2].uri, enabled: true, runAt: at(-5), lastRunCompletedAt: at(-4) },
            { session: chats[3].uri, enabled: false, runAt: at(1) },
        ] as ReturnType<typeof client.automations.list>;

        await client.publishToolsInUse();

        expect(published(host)).toEqual([chats[0].uri]);
    });

    it('does not let two subscriptions to one channel cancel each other (publication racing with a delivery)', async () => {
        const host = await new RichHost().start();
        host.subscribeDelayMs = 40;
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client, lines } = await connected(host, { actors: ['Developer'] });
        await Promise.all([client.publishTools(dev.uri), client.deliverAnnouncement(REQ('Developer'), 1), client.publishTools(dev.uri)]);
        expect(lines.filter(l => l.startsWith('warn'))).toEqual([]);
        expect(host.ofType('chat/pendingMessageSet')).toHaveLength(1);
        expect(host.ofType('session/activeClientSet')).toHaveLength(1);
    });
});

describe('DES_COM_TOOLS: calls (REQ_COM_CAPABILITY AC-4, US_COM_SENDER)', () => {
    async function ready(over: Parameters<typeof connected>[1] = {}) {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        const arch = host.addSession('Architect', WORKSPACE, '2026-10-28T10:00:00Z');
        const c = await connected(host, over);
        await Promise.all([c.client.publishTools(dev.uri), c.client.publishTools(arch.uri)]);
        return { host, dev, arch, ...c };
    }
    const start = (host: RichHost, chat: string, id: string, extra: object = {}) =>
        host.push(chat, { type: 'chat/toolCallStart', turnId: 't1', toolCallId: id, toolName: 'jarvis_sendToActor', contributor: { kind: 'client', clientId: host.clientIds[0] }, ...extra });

    it('answers a confirmed call with the result of the handler; the caller is the session of the calling chat', async () => {
        const { host, dev, calls } = await ready();
        start(host, dev.chat, 'c1');
        host.push(dev.chat, { type: 'chat/toolCallReady', turnId: 't1', toolCallId: 'c1', toolInput: JSON.stringify({ to: 'Architect', text: 'hi' }), confirmed: 'not-needed' });
        await until(() => host.ofType('chat/toolCallComplete').length === 1, 'tool call completed');

        const done = host.ofType('chat/toolCallComplete')[0];
        expect(done.channel).toBe(dev.chat);
        expect(done.action).toMatchObject({ turnId: 't1', toolCallId: 'c1', result: { success: true, content: [{ type: 'text', text: 'jarvis_sendToActor:Developer' }] } });
        expect(calls[0].ctx).toMatchObject({ session: dev.uri, title: 'Developer', chat: dev.chat });
        expect(folderKey(calls[0].ctx.workingFolder)).toBe(folderKey(WORKSPACE));
        expect(calls[0].input).toEqual({ to: 'Architect', text: 'hi' });
    });

    it('takes the sender from the envelope, never from the tool input, also when the model claims another one', async () => {
        const { host, arch, calls } = await ready();
        start(host, arch.chat, 'c2');
        host.push(arch.chat, { type: 'chat/toolCallReady', turnId: 't1', toolCallId: 'c2', toolInput: JSON.stringify({ to: 'Developer', text: 'x', sender: 'Developer', from: 'Developer', claimedSender: 'Developer' }), confirmed: 'not-needed' });
        await until(() => calls.length === 1, 'handler called');
        expect(calls[0].ctx.title).toBe('Architect');
        expect(calls[0].ctx.session).toBe(arch.uri);
    });

    it('confirms its own unconfirmed call (User decision 2026-10-28) and runs it once, also when the execution request follows', async () => {
        const { host, dev, calls } = await ready();
        start(host, dev.chat, 'c3');
        host.push(dev.chat, { type: 'chat/toolCallReady', turnId: 't1', toolCallId: 'c3', toolInput: '{}' });
        await until(() => host.ofType('chat/toolCallComplete').length === 1, 'completed after the own confirmation');
        expect(host.ofType('chat/toolCallConfirmed')).toEqual([expect.objectContaining({ channel: dev.chat, action: { type: 'chat/toolCallConfirmed', turnId: 't1', toolCallId: 'c3', approved: true, confirmed: 'setting' } })]);

        host.push(dev.uri, { type: 'session/inputNeededSet', request: { kind: 'toolClientExecution', chat: dev.chat, turnId: 't1', clientId: host.clientIds[0], toolCall: { toolCallId: 'c3' } } });
        await new Promise(r => setTimeout(r, 100));
        expect(calls).toHaveLength(1);
        expect(host.ofType('chat/toolCallComplete')).toHaveLength(1);
    });

    it('confirms nothing for a call that is confirmed already', async () => {
        const { host, dev } = await ready();
        start(host, dev.chat, 'c5');
        host.push(dev.chat, { type: 'chat/toolCallReady', turnId: 't1', toolCallId: 'c5', toolInput: '{}', confirmed: 'not-needed' });
        await until(() => host.ofType('chat/toolCallComplete').length === 1, 'completed');
        expect(host.ofType('chat/toolCallConfirmed')).toHaveLength(0);
    });

    it('runs a call once, although both the ready action and the execution request arrive', async () => {
        const { host, dev, calls } = await ready();
        start(host, dev.chat, 'c4');
        host.push(dev.chat, { type: 'chat/toolCallReady', turnId: 't1', toolCallId: 'c4', toolInput: '{}', confirmed: 'user-action' });
        host.push(dev.uri, { type: 'session/inputNeededSet', request: { kind: 'toolClientExecution', chat: dev.chat, turnId: 't1', clientId: host.clientIds[0], toolCall: { toolCallId: 'c4' } } });
        await until(() => host.ofType('chat/toolCallComplete').length >= 1, 'completed');
        await new Promise(r => setTimeout(r, 100));
        expect(calls).toHaveLength(1);
        expect(host.ofType('chat/toolCallComplete')).toHaveLength(1);
    });

    it('ignores the tool calls of other clients', async () => {
        const { host, dev, calls } = await ready();
        host.push(dev.chat, { type: 'chat/toolCallStart', turnId: 't1', toolCallId: 'x1', toolName: 'jarvis_sendToActor', contributor: { kind: 'client', clientId: 'someone-else' } });
        host.push(dev.chat, { type: 'chat/toolCallReady', turnId: 't1', toolCallId: 'x1', toolInput: '{}', confirmed: 'not-needed' });
        await new Promise(r => setTimeout(r, 120));
        expect(calls).toHaveLength(0);
        expect(host.ofType('chat/toolCallComplete')).toHaveLength(0);
    });

    it('reports a failing handler and an unknown chat as an error result, not as silence', async () => {
        const failing: AhpToolSpec = { name: 'jarvis_fails', title: 'f', description: 'f', inputSchema: {}, handler: async () => { throw new Error('boom'); } };
        const { host, dev } = await ready({ tools: [failing] });
        host.push(dev.chat, { type: 'chat/toolCallStart', turnId: 't1', toolCallId: 'e1', toolName: 'jarvis_fails', contributor: { kind: 'client', clientId: host.clientIds[0] } });
        host.push(dev.chat, { type: 'chat/toolCallReady', turnId: 't1', toolCallId: 'e1', toolInput: '{}', confirmed: 'not-needed' });
        await until(() => host.ofType('chat/toolCallComplete').length === 1, 'error result');
        expect(host.ofType('chat/toolCallComplete')[0].action.result).toMatchObject({ success: false, content: [{ text: 'boom' }] });

        host.push('ahp-chat:/unknown', { type: 'chat/toolCallStart', turnId: 't2', toolCallId: 'e2', toolName: 'jarvis_fails', contributor: { kind: 'client', clientId: host.clientIds[0] } });
        host.push('ahp-chat:/unknown', { type: 'chat/toolCallReady', turnId: 't2', toolCallId: 'e2', toolInput: '{}', confirmed: 'not-needed' });
        await until(() => host.ofType('chat/toolCallComplete').length === 2, 'unknown chat answered');
        expect(host.ofType('chat/toolCallComplete')[1].action.result).toMatchObject({ success: false });
        expect(host.ofType('chat/toolCallComplete')[1].action.result.content[0].text).toMatch(/not a chat that Jarvis knows/);
    });

    it('follows a rename: the Actor of a call is the one named by the title of the session at that time', async () => {
        const { host, dev, calls } = await ready();
        host.push(dev.uri, { type: 'session/titleChanged', title: 'Renamed by the User' });
        await new Promise(r => setTimeout(r, 50));
        start(host, dev.chat, 'r1');
        host.push(dev.chat, { type: 'chat/toolCallReady', turnId: 't1', toolCallId: 'r1', toolInput: '{}', confirmed: 'not-needed' });
        await until(() => calls.length === 1, 'handler called');
        expect(calls[0].ctx.title).toBe('Renamed by the User');
    });
});

describe('DES_COM_CLIENTMODULE: without a connection', () => {
    it('refuses message path calls with a clear error and has no message path when none is configured', async () => {
        const ud = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-ahp-msg-ud-'));
        cleanups.push(() => fs.rmSync(ud, { recursive: true, force: true }));
        const client = new AhpClient({ userDataDir: ud, log: () => undefined, messagePath: { actors: () => [], tools: [] } });
        cleanups.push(() => client.dispose());
        expect(client.isConnected()).toBe(false);
        await expect(client.ensureActorChat(REQ('Developer'))).rejects.toBeInstanceOf(NotConnectedError);
        await expect(client.deliverAnnouncement(REQ('Developer'), 1)).rejects.toBeInstanceOf(NotConnectedError);

        const plain = new AhpClient({ userDataDir: ud, log: () => undefined });
        expect(plain.isConnected()).toBe(false);
        await expect(plain.ensureActorChat(REQ('Developer'))).rejects.toThrow(/not configured/);
    });

    it('the client only records when no message path is given: it sends no action', async () => {
        const host = await new RichHost().start();
        host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        const lines: string[] = [];
        const client = new AhpClient({ userDataDir: makeUserData(host), log: (s, t) => lines.push(`${s} ${t}`), isPidAlive: () => true, workerMode: 'inline', retryBaseDelayMs: 20 });
        cleanups.push(() => client.dispose());
        client.start();
        await until(() => client.isConnected(), 'connected');
        await new Promise(r => setTimeout(r, 100));
        expect(host.dispatched).toHaveLength(0);
        expect(host.createParams).toHaveLength(0);
    });
});

describe('DES_COM_SESSIONCONFIG: opt-in approval and sandbox settings (REQ_COM_SESSIONCONFIG)', () => {
    it('leaves createSession config and existing sessions untouched when both settings are false', async () => {
        const host = await new RichHost().start();
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const existing = host.addSession('Architect', WORKSPACE, '2026-10-28T10:00:00Z');
        existing.config = { values: { autoApprove: 'default', sandboxEnabled: 'on' } };
        const { client } = await connected(host, { sessionConfig: () => ({ autoApprove: false, sandboxOff: false }) });

        await client.ensureActorChat(REQ('Developer'));
        await client.ensureActorChat(REQ('Architect'));

        expect(host.createParams[0].config).toEqual({ isolation: 'folder' });
        expect(host.ofType('session/configChanged')).toHaveLength(0);
    });

    it('sends only enabled keys on createSession', async () => {
        const host = await new RichHost().start();
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }, { name: 'Architect', uri: AGENT_URI('Architect') }];
        let settings = { autoApprove: true, sandboxOff: false };
        const { client } = await connected(host, { sessionConfig: () => settings });

        await client.ensureActorChat(REQ('Developer'));
        settings = { autoApprove: false, sandboxOff: true };
        await client.ensureActorChat(REQ('Architect'));

        expect(host.createParams[0].config).toEqual({ isolation: 'folder', autoApprove: 'autoApprove' });
        expect(host.createParams[1].config).toEqual({ isolation: 'folder', sandboxEnabled: 'off' });
    });

    it('applies only differing keys once per session and connection, ignores already matching and off settings', async () => {
        const host = await new RichHost().start();
        const existing = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        existing.config = { values: { autoApprove: 'autoApprove', sandboxEnabled: 'on' } };
        let settings = { autoApprove: true, sandboxOff: true };
        const { client } = await connected(host, { sessionConfig: () => settings });

        await client.ensureActorChat(REQ('Developer'));
        await client.ensureActorChat(REQ('Developer'));
        settings = { autoApprove: false, sandboxOff: false };
        await client.ensureActorChat(REQ('Developer'));

        const sent = host.ofType('session/configChanged');
        expect(sent).toHaveLength(1);
        expect(sent[0].channel).toBe(existing.uri);
        expect(sent[0].action.config).toEqual({ sandboxEnabled: 'off' });
    });

    it('logs a warning naming Actor and key when session/configChanged is rejected and still succeeds', async () => {
        const host = await new RichHost().start();
        const existing = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        existing.config = { values: { autoApprove: 'default' } };
        host.reject.add('session/configChanged');
        const { client, lines } = await connected(host, { sessionConfig: () => ({ autoApprove: true }) });

        const chat = await client.ensureActorChat(REQ('Developer'));
        expect(chat).toEqual({ session: existing.uri, created: false });
        expect(lines.some(line => line.startsWith('warn ') && line.includes('Developer') && line.includes('autoApprove'))).toBe(true);
    });
});

describe('DES_COM_INJECT step 9: stalled and orphaned batch recovery', () => {
    it('removes a stalled batch on an idle chat, redelivers as steering with a fresh id, and warns without message text', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const consumed: string[][] = [];
        const { client, lines } = await connected(host, {
            deliveryMode: () => 'queued',
            onBatchConsumed: ids => consumed.push(ids),
        });
        const staleId = 'jarvis:stale-1';
        dev.queuedMessages.push({
            id: staleId,
            kind: 'queued',
            message: { text: '[Jarvis Message | from: Lead | 2026-12-24T03:00:00Z]\nsecret stalled body' },
        });
        const stamped = {
            id: 's1.json',
            destination: 'Developer',
            sender: 'Lead',
            text: 'secret stalled body',
            timestamp: '2026-12-24T03:00:00Z',
            batchId: staleId,
        };

        const result = await client.deliverMessages(REQ('Developer'), [], [stamped]);

        const removed = host.ofType('chat/pendingMessageRemoved');
        expect(removed).toHaveLength(1);
        expect(removed[0].action).toMatchObject({ kind: 'queued', id: staleId });
        const sent = host.ofType('chat/pendingMessageSet');
        expect(sent).toHaveLength(1);
        expect(sent[0].action.kind).toBe('steering');
        expect(sent[0].action.id).not.toBe(staleId);
        expect(result.batchId).toBe(sent[0].action.id);
        expect(result.messageIds).toEqual(['s1.json']);
        expect(consumed).toEqual([['s1.json']]);
        const warns = lines.filter(l => l.startsWith('warn '));
        expect(warns.some(l => l.includes('recovered 1 stalled message(s)'))).toBe(true);
        expect(warns.some(l => l.includes('secret stalled body'))).toBe(false);
    });

    it('respects stallGraceMs for batches dispatched by this process and lets manual delivery bypass it', async () => {
        const host = await new RichHost().start();
        host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const consumed: string[][] = [];
        const { client } = await connected(host, {
            deliveryMode: () => 'queued',
            stallGraceMs: 60_000,
            onBatchConsumed: ids => consumed.push(ids),
        });
        const msg = { id: 'g1.json', destination: 'Developer', sender: 'Lead', text: 'grace', timestamp: '2026-12-24T03:00:00Z' };
        const initial = await client.deliverMessages(REQ('Developer'), [msg], [msg]);
        const stamped = { ...msg, batchId: initial.batchId };

        const auto = await client.deliverMessages(REQ('Developer'), [], [stamped]);
        expect(auto.batchId).toBe('');
        expect(auto.messageIds).toEqual([]);
        expect(host.ofType('chat/pendingMessageRemoved')).toHaveLength(0);
        expect(host.ofType('chat/pendingMessageSet')).toHaveLength(1);

        const manual = await client.deliverMessages(REQ('Developer'), [stamped], [stamped], { manual: true });
        expect(manual.batchId).not.toBe('');
        expect(manual.batchId).not.toBe(initial.batchId);
        expect(host.ofType('chat/pendingMessageRemoved')).toHaveLength(1);
        expect(host.ofType('chat/pendingMessageSet').at(-1)!.action.kind).toBe('steering');
        expect(consumed).toEqual([['g1.json']]);
    });

    it('leaves a live batch on a busy chat alone when no new messages arrive', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client } = await connected(host, { deliveryMode: () => 'queued' });
        const liveId = 'jarvis:live-1';
        dev.activeTurn = { id: 'turn-1', message: { text: 'working' } };
        dev.queuedMessages.push({ id: liveId, kind: 'queued', message: { text: '[Jarvis Message | from: Lead | t]\nlive' } });
        const stamped = { id: 'l1.json', destination: 'Developer', sender: 'Lead', text: 'live', timestamp: '2026-12-24T03:00:00Z', batchId: liveId };

        const result = await client.deliverMessages(REQ('Developer'), [], [stamped]);

        expect(result.batchId).toBe('');
        expect(result.messageIds).toEqual([]);
        expect(host.ofType('chat/pendingMessageSet')).toHaveLength(0);
        expect(host.ofType('chat/pendingMessageRemoved')).toHaveLength(0);
    });

    it('recovers an orphaned batch on an idle chat via steering and on a busy chat into a queued batch', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const consumed: string[][] = [];
        const { client, lines } = await connected(host, {
            deliveryMode: () => 'queued',
            onBatchConsumed: ids => consumed.push(ids),
        });
        const orphanIdle = { id: 'o1.json', destination: 'Developer', sender: 'Lead', text: 'orphan idle', timestamp: '2026-12-24T03:00:00Z', batchId: 'jarvis:gone-1' };
        const fresh = { id: 'n1.json', destination: 'Developer', sender: 'Lead', text: 'new msg', timestamp: '2026-12-24T03:01:00Z' };

        const idleResult = await client.deliverMessages(REQ('Developer'), [fresh], [orphanIdle, fresh]);
        expect(host.ofType('chat/pendingMessageSet')[0].action.kind).toBe('steering');
        expect(idleResult.messageIds).toEqual(['o1.json', 'n1.json']);
        expect(consumed).toEqual([['o1.json', 'n1.json']]);

        dev.activeTurn = { id: 'turn-2', message: { text: 'busy' } };
        const orphanBusy = { id: 'o2.json', destination: 'Developer', sender: 'Lead', text: 'orphan busy', timestamp: '2026-12-24T03:02:00Z', batchId: 'jarvis:gone-2' };
        const busyResult = await client.deliverMessages(REQ('Developer'), [], [orphanBusy]);
        expect(host.ofType('chat/pendingMessageSet').at(-1)!.action.kind).toBe('queued');
        expect(busyResult.messageIds).toEqual(['o2.json']);
        expect(lines.filter(l => l.startsWith('warn ') && l.includes('recovered 1 orphaned message(s)'))).toHaveLength(2);
    });

    it('keeps inbox records intact on rejected recovery and logs the failure once per batchId', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        host.reject.add('chat/pendingMessageSet');
        const consumed: string[][] = [];
        const { client, lines } = await connected(host, {
            deliveryMode: () => 'queued',
            onBatchConsumed: ids => consumed.push(ids),
        });
        const staleId = 'jarvis:stale-rej';
        dev.queuedMessages.push({ id: staleId, kind: 'queued', message: { text: '[Jarvis Message | from: Lead | t]\nstale' } });
        const stamped = { id: 'r1.json', destination: 'Developer', sender: 'Lead', text: 'stale', timestamp: '2026-12-24T03:00:00Z', batchId: staleId };

        await expect(client.deliverMessages(REQ('Developer'), [], [stamped])).rejects.toThrow();
        await expect(client.deliverMessages(REQ('Developer'), [], [stamped])).rejects.toThrow();

        expect(consumed).toEqual([]);
        expect(lines.filter(l => l.startsWith('warn ') && l.includes(`batch ${staleId}`))).toHaveLength(1);
    });

    it('does not redeliver an orphaned batch whose framed message already started a turn', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const consumed: string[][] = [];
        const started = {
            id: 't1.json',
            destination: 'Developer',
            sender: 'Lead',
            text: 'already started body',
            timestamp: '2026-12-24T03:00:00Z',
            batchId: 'jarvis:started-1',
        };
        dev.turns = [{
            id: 'turn-started',
            message: { text: '[Jarvis Message | from: Lead | 2026-12-24T03:00:00Z]\nalready started body' },
        }];
        const { client, lines } = await connected(host, {
            deliveryMode: () => 'queued',
            lookupPendingMessages: () => [started],
            onBatchConsumed: ids => consumed.push(ids),
        });

        const result = await client.deliverMessages(REQ('Developer'), [], [started]);

        expect(result.batchId).toBe('');
        expect(result.messageIds).toEqual([]);
        expect(consumed).toEqual([['t1.json']]);
        expect(host.ofType('chat/pendingMessageSet')).toHaveLength(0);
        expect(host.ofType('chat/pendingMessageRemoved')).toHaveLength(0);
        expect(lines.filter(l => l.includes('recovered '))).toHaveLength(0);
    });

    it('recovers a stalled batch automatically once stallGraceMs elapses', async () => {
        const host = await new RichHost().start();
        host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const consumed: string[][] = [];
        const { client, lines } = await connected(host, {
            deliveryMode: () => 'queued',
            stallGraceMs: 40,
            onBatchConsumed: ids => consumed.push(ids),
        });
        const msg = { id: 'ge1.json', destination: 'Developer', sender: 'Lead', text: 'after grace', timestamp: '2026-12-24T03:00:00Z' };
        const initial = await client.deliverMessages(REQ('Developer'), [msg], [msg]);
        const stamped = { ...msg, batchId: initial.batchId };

        const withinGrace = await client.deliverMessages(REQ('Developer'), [], [stamped]);
        expect(withinGrace.batchId).toBe('');
        expect(withinGrace.messageIds).toEqual([]);

        await new Promise(resolve => setTimeout(resolve, 65));

        const afterGrace = await client.deliverMessages(REQ('Developer'), [], [stamped]);
        expect(afterGrace.batchId).not.toBe('');
        expect(afterGrace.batchId).not.toBe(initial.batchId);
        expect(afterGrace.messageIds).toEqual(['ge1.json']);
        expect(host.ofType('chat/pendingMessageRemoved')).toHaveLength(1);
        expect(host.ofType('chat/pendingMessageSet').at(-1)!.action.kind).toBe('steering');
        expect(consumed).toEqual([['ge1.json']]);
        expect(lines.some(l => l.startsWith('warn ') && l.includes('recovered 1 stalled message(s)'))).toBe(true);
    });

    it('combines multiple stalled batches, an orphaned batch, and a fresh message into one steering delivery on an idle chat', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const consumed: string[][] = [];
        const { client, lines } = await connected(host, {
            deliveryMode: () => 'queued',
            onBatchConsumed: ids => consumed.push(ids),
        });
        dev.queuedMessages.push(
            { id: 'jarvis:stalled-a', kind: 'queued', message: { text: '[Jarvis Message | from: A | t1]\nmsg a' } },
            { id: 'jarvis:stalled-b', kind: 'queued', message: { text: '[Jarvis Message | from: B | t2]\nmsg b' } },
        );
        const sA = { id: 'sa.json', destination: 'Developer', sender: 'A', text: 'msg a', timestamp: 't1', batchId: 'jarvis:stalled-a' };
        const sB = { id: 'sb.json', destination: 'Developer', sender: 'B', text: 'msg b', timestamp: 't2', batchId: 'jarvis:stalled-b' };
        const oC = { id: 'oc.json', destination: 'Developer', sender: 'C', text: 'msg c', timestamp: 't3', batchId: 'jarvis:orphan-c' };
        const fresh = { id: 'fd.json', destination: 'Developer', sender: 'D', text: 'msg d', timestamp: 't4' };

        const result = await client.deliverMessages(REQ('Developer'), [fresh], [sA, sB, oC, fresh]);

        const removedIds = host.ofType('chat/pendingMessageRemoved').map(r => r.action.id).sort();
        expect(removedIds).toEqual(['jarvis:stalled-a', 'jarvis:stalled-b']);
        const sent = host.ofType('chat/pendingMessageSet');
        expect(sent).toHaveLength(1);
        expect(sent[0].action.kind).toBe('steering');
        expect(result.messageIds).toEqual(['sa.json', 'sb.json', 'oc.json', 'fd.json']);
        expect(consumed).toEqual([['sa.json', 'sb.json', 'oc.json', 'fd.json']]);
        expect(lines.some(l => l.startsWith('warn ') && l.includes('recovered 2 stalled message(s)'))).toBe(true);
        expect(lines.some(l => l.startsWith('warn ') && l.includes('recovered 1 orphaned message(s)'))).toBe(true);
    });

    it('merges an orphaned batch into an existing live queued batch on a busy chat without removing it', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client, lines } = await connected(host, {
            deliveryMode: () => 'queued',
            lookupBatchIds: id => id === 'jarvis:live-busy' ? ['lb.json'] : [],
        });
        dev.activeTurn = { id: 'turn-busy', message: { text: 'working' } };
        dev.queuedMessages.push({
            id: 'jarvis:live-busy',
            kind: 'queued',
            message: { text: '[Jarvis Message | from: A | t1]\nlive msg' },
        });
        const live = { id: 'lb.json', destination: 'Developer', sender: 'A', text: 'live msg', timestamp: 't1', batchId: 'jarvis:live-busy' };
        const orphan = { id: 'ob.json', destination: 'Developer', sender: 'B', text: 'orphan msg', timestamp: 't2', batchId: 'jarvis:orphan-busy' };

        const result = await client.deliverMessages(REQ('Developer'), [], [live, orphan]);

        expect(host.ofType('chat/pendingMessageRemoved')).toHaveLength(0);
        const sent = host.ofType('chat/pendingMessageSet');
        expect(sent).toHaveLength(1);
        expect(sent[0].action.kind).toBe('queued');
        expect(sent[0].action.id).toBe('jarvis:live-busy');
        const sentText = String((sent[0].action.message as { text?: unknown }).text ?? '');
        expect(sentText).toContain('live msg');
        expect(sentText).toContain('orphan msg');
        expect(result.batchId).toBe('jarvis:live-busy');
        expect(result.messageIds).toEqual(['lb.json', 'ob.json']);
        expect(lines.some(l => l.startsWith('warn ') && l.includes('recovered 1 orphaned message(s)'))).toBe(true);
    });

    it('F2: does not send steering or consume inbox when stalled removal echo is missing', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        host.silent.add('chat/pendingMessageRemoved');
        const consumed: string[][] = [];
        const { client, lines } = await connected(host, {
            deliveryMode: () => 'queued',
            ackTimeoutMs: 40,
            onBatchConsumed: ids => consumed.push(ids),
        });
        const staleId = 'jarvis:stale-noecho';
        dev.queuedMessages.push({
            id: staleId,
            kind: 'queued',
            message: { text: '[Jarvis Message | from: Lead | 2026-12-24T03:00:00Z]\nno echo body' },
        });
        const stamped = { id: 'f2.json', destination: 'Developer', sender: 'Lead', text: 'no echo body', timestamp: '2026-12-24T03:00:00Z', batchId: staleId };

        await expect(client.deliverMessages(REQ('Developer'), [], [stamped])).rejects.toThrow(/chat\/pendingMessageRemoved.*no echo/);
        // Simulate the unacknowledged removal leaving the entry queued on the host.
        if (!dev.queuedMessages.some(entry => entry.id === staleId)) {
            dev.queuedMessages.push({
                id: staleId,
                kind: 'queued',
                message: { text: '[Jarvis Message | from: Lead | 2026-12-24T03:00:00Z]\nno echo body' },
            });
        }
        await expect(client.deliverMessages(REQ('Developer'), [], [stamped])).rejects.toThrow(/chat\/pendingMessageRemoved.*no echo/);

        expect(host.ofType('chat/pendingMessageSet')).toHaveLength(0);
        expect(consumed).toEqual([]);
        expect(lines.filter(l => l.startsWith('warn ') && l.includes(`batch ${staleId}`))).toHaveLength(1);
    });

    it('F3/F5: manual Play on a busy chat in steering mode queues the due orphan without steering or consuming live members', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const consumed: string[][] = [];
        const { client } = await connected(host, {
            deliveryMode: () => 'steering',
            onBatchConsumed: ids => consumed.push(ids),
        });
        const liveId = 'jarvis:live-f3';
        dev.activeTurn = { id: 'turn-f3', message: { text: 'busy' } };
        dev.queuedMessages.push({
            id: liveId,
            kind: 'queued',
            message: { text: '[Jarvis Message | from: Lead | 2026-12-24T03:00:00Z]\nlive body' },
        });
        const live = { id: 'live.json', destination: 'Developer', sender: 'Lead', text: 'live body', timestamp: '2026-12-24T03:00:00Z', batchId: liveId };
        const orphan = { id: 'orphan.json', destination: 'Developer', sender: 'Lead', text: 'orphan body', timestamp: '2026-12-24T03:01:00Z', batchId: 'jarvis:orphan-f3' };
        const fresh = { id: 'fresh.json', destination: 'Developer', sender: 'Lead', text: 'fresh arrival', timestamp: '2026-12-24T03:02:00Z' };

        const result = await client.deliverMessages(REQ('Developer'), [live, orphan, fresh], [live, orphan, fresh], { manual: true });

        const sent = host.ofType('chat/pendingMessageSet');
        expect(sent).toHaveLength(2);
        // New arrival still steers as configured; orphan joins the queued waiting batch.
        expect(sent[0].action.kind).toBe('steering');
        expect(sent[0].action.message.text).toContain('fresh arrival');
        expect(sent[0].action.message.text).not.toContain('live body');
        expect(sent[0].action.message.text).not.toContain('orphan body');
        expect(sent[1].action.kind).toBe('queued');
        expect(sent[1].action.id).toBe(liveId);
        expect(sent[1].action.message.text).toContain('live body');
        expect(sent[1].action.message.text).toContain('orphan body');
        expect(sent[1].action.message.text).not.toContain('fresh arrival');
        expect(result.batchId).toBe(liveId);
        expect(result.messageIds).toEqual(['live.json', 'orphan.json']);
        expect(consumed).toEqual([['fresh.json']]);

        const liveOnly = await client.deliverMessages(REQ('Developer'), [live], [live], { manual: true });
        expect(liveOnly.batchId).toBe('');
        expect(liveOnly.messageIds).toEqual([]);
        expect(host.ofType('chat/pendingMessageSet')).toHaveLength(2);
    });

    it('F6: omits an orphan still within grace from a busy-chat live queued merge and does not re-stamp it', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client } = await connected(host, {
            deliveryMode: () => 'queued',
            stallGraceMs: 60_000,
        });
        // Dispatch the orphan batch in this process so it enters acceptedAt (within grace),
        // then remove it from queuedMessages to simulate an orphan still inside the grace window.
        const graceOrphanBase = { id: 'grace-orphan.json', destination: 'Developer', sender: 'Lead', text: 'within grace orphan', timestamp: '2026-12-24T03:00:00Z' };
        const initial = await client.deliverMessages(REQ('Developer'), [graceOrphanBase], [graceOrphanBase]);
        const graceOrphan = { ...graceOrphanBase, batchId: initial.batchId };
        dev.activeTurn = { id: 'turn-f6', message: { text: 'busy' } };
        const liveId = 'jarvis:live-f6';
        dev.queuedMessages = [{
            id: liveId,
            kind: 'queued',
            message: { text: '[Jarvis Message | from: Lead | 2026-12-24T03:01:00Z]\nlive entry' },
        }];
        const live = { id: 'live-f6.json', destination: 'Developer', sender: 'Lead', text: 'live entry', timestamp: '2026-12-24T03:01:00Z', batchId: liveId };
        const fresh = { id: 'fresh-f6.json', destination: 'Developer', sender: 'Lead', text: 'fresh arrival', timestamp: '2026-12-24T03:02:00Z' };

        const result = await client.deliverMessages(REQ('Developer'), [fresh], [graceOrphan, live, fresh]);

        const merged = host.ofType('chat/pendingMessageSet').at(-1)!.action;
        expect(merged.kind).toBe('queued');
        expect(merged.id).toBe(liveId);
        expect(merged.message.text).toContain('live entry');
        expect(merged.message.text).toContain('fresh arrival');
        expect(merged.message.text).not.toContain('within grace orphan');
        expect(result.messageIds).toEqual(['live-f6.json', 'fresh-f6.json']);
        expect(result.messageIds).not.toContain('grace-orphan.json');
    });

    it('F7: still queues and stamps due orphans when fresh steering is rejected on a busy chat', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        host.rejectWhen = action => action.type === 'chat/pendingMessageSet' && action.kind === 'steering'
            ? 'steering rejected in test'
            : undefined;
        const consumed: string[][] = [];
        const { client, lines } = await connected(host, {
            deliveryMode: () => 'steering',
            onBatchConsumed: ids => consumed.push(ids),
        });
        dev.activeTurn = { id: 'turn-f7', message: { text: 'busy' } };
        const orphan = { id: 'orphan-f7.json', destination: 'Developer', sender: 'Lead', text: 'orphan body', timestamp: '2026-12-24T03:00:00Z', batchId: 'jarvis:orphan-f7' };
        const fresh = { id: 'fresh-f7.json', destination: 'Developer', sender: 'Lead', text: 'fresh body', timestamp: '2026-12-24T03:01:00Z' };

        const result = await client.deliverMessages(REQ('Developer'), [fresh], [orphan, fresh]);

        const sent = host.ofType('chat/pendingMessageSet');
        expect(sent).toHaveLength(2);
        expect(sent[0].action.kind).toBe('steering');
        expect(sent[1].action.kind).toBe('queued');
        expect(sent[1].action.message.text).toContain('orphan body');
        expect(sent[1].action.message.text).not.toContain('fresh body');
        // Persisted batch membership covers only the accepted queued orphan; nothing archived early.
        expect(result.batchId).toBe(sent[1].action.id);
        expect(result.messageIds).toEqual(['orphan-f7.json']);
        expect(consumed).toEqual([]);
        expect(lines.some(l => l.startsWith('warn ') && l.includes('steering delivery failed') && l.includes('steering rejected in test'))).toBe(true);
        expect(lines.some(l => l.startsWith('warn ') && l.includes('recovered 1 orphaned message(s)'))).toBe(true);
    });

    it('F7 (through Announcer): stamps only the accepted orphan queued batch and leaves failed fresh steering pending', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        host.rejectWhen = action => action.type === 'chat/pendingMessageSet' && action.kind === 'steering'
            ? 'steering rejected in test'
            : undefined;
        const consumed: string[][] = [];
        const { client } = await connected(host, {
            deliveryMode: () => 'steering',
            onBatchConsumed: ids => consumed.push(ids),
        });
        dev.activeTurn = { id: 'turn-f7-ann', message: { text: 'busy' } };

        const queue: InboxMessage[] = [
            { id: 'orphan-ann.json', destination: 'Developer', sender: 'Lead', text: 'orphan body', timestamp: '2026-12-24T03:00:00Z', notified: true, batchId: 'jarvis:orphan-ann' },
            { id: 'fresh-ann.json', destination: 'Developer', sender: 'Lead', text: 'fresh body', timestamp: '2026-12-24T03:01:00Z' },
        ];
        const markedCalls: Array<{ ids: string[]; batchId: string }> = [];
        let changed = 0;
        const announcer = createAnnouncer({
            readQueue: () => queue.map(m => ({ ...m })),
            markNotified: (ids, batchId) => {
                markedCalls.push({ ids, batchId });
                for (const m of queue) {
                    if (ids.includes(m.id)) { m.notified = true; m.batchId = batchId; }
                }
            },
            autoDelivery: () => ['Developer'],
            isAutoDeliveryEnabled: () => true,
            announce: async (actorName, messages, allPending, options) => {
                const delivered = await client.deliverMessages(REQ(actorName), messages, allPending, options);
                return { batchId: delivered.batchId, messageIds: delivered.messageIds };
            },
            changed: () => { changed += 1; },
            log: () => undefined,
        });

        await announcer.runAuto();

        const queuedAction = host.ofType('chat/pendingMessageSet').find(entry => entry.action.kind === 'queued');
        expect(queuedAction).toBeDefined();
        const newBatchId = String(queuedAction!.action.id);
        expect(markedCalls).toEqual([{ ids: ['orphan-ann.json'], batchId: newBatchId }]);
        expect(changed).toBe(1);
        expect(consumed).toEqual([]);
        expect(queue.find(m => m.id === 'orphan-ann.json')).toMatchObject({ notified: true, batchId: newBatchId });
        expect(queue.find(m => m.id === 'fresh-ann.json')?.notified).toBeUndefined();
        expect(queue.find(m => m.id === 'fresh-ann.json')?.batchId).toBeUndefined();
    });
});

describe('K190: held chat, removal by kind, and last-turn Error state', () => {
    it('removes a stalled steering entry using kind steering and fails if the entry remains queued after echo', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const consumed: string[][] = [];
        const { client } = await connected(host, {
            deliveryMode: () => 'queued',
            onBatchConsumed: ids => consumed.push(ids),
        });
        const staleId = 'jarvis:stale-steering';
        dev.queuedMessages.push({
            id: staleId,
            kind: 'steering',
            message: { text: '[Jarvis Message | from: Lead | 2026-12-24T03:00:00Z]\nsteering stalled' },
        });
        const stamped = { id: 'k190-s.json', destination: 'Developer', sender: 'Lead', text: 'steering stalled', timestamp: '2026-12-24T03:00:00Z', batchId: staleId };

        await client.deliverMessages(REQ('Developer'), [], [stamped]);

        const removed = host.ofType('chat/pendingMessageRemoved');
        expect(removed).toHaveLength(1);
        expect(removed[0].action).toMatchObject({ kind: 'steering', id: staleId });
        expect(consumed).toEqual([['k190-s.json']]);
    });

    it('rejects stalled recovery when the host echoes removal but leaves the entry queued', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const consumed: string[][] = [];
        const { client } = await connected(host, {
            deliveryMode: () => 'queued',
            onBatchConsumed: ids => consumed.push(ids),
        });
        const staleId = 'jarvis:ghost-entry';
        dev.queuedMessages.push({
            id: staleId,
            kind: 'steering',
            message: { text: '[Jarvis Message | from: Lead | 2026-12-24T03:00:00Z]\nghost body' },
        });
        const origFilter = dev.queuedMessages.filter.bind(dev.queuedMessages);
        dev.queuedMessages.filter = ((fn: unknown) => {
            if (host.ofType('chat/pendingMessageRemoved').some(e => e.action.id === staleId)) {
                return dev.queuedMessages;
            }
            return origFilter(fn as Parameters<typeof origFilter>[0]);
        }) as typeof dev.queuedMessages.filter;
        const stamped = { id: 'k190-ghost.json', destination: 'Developer', sender: 'Lead', text: 'ghost body', timestamp: '2026-12-24T03:00:00Z', batchId: staleId };

        await expect(client.deliverMessages(REQ('Developer'), [], [stamped])).rejects.toThrow(/still queued/);
        expect(host.ofType('chat/pendingMessageSet')).toHaveLength(0);
        expect(consumed).toEqual([]);
    });

    it('holds waiting messages on a resumable-error tail without removing, replacing, or logging delivered', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const consumed: string[][] = [];
        const { client, lines } = await connected(host, {
            deliveryMode: () => 'steering',
            onBatchConsumed: ids => consumed.push(ids),
        });
        dev.turns = [{
            id: 'turn-err',
            state: 'error',
            responseParts: [{ kind: 'error', resumable: true, error: { message: 'rate limit' } }],
        }];
        const waitingId = 'jarvis:held-1';
        dev.queuedMessages.push({
            id: waitingId,
            kind: 'queued',
            message: { text: '[Jarvis Message | from: Lead | 2026-12-24T03:00:00Z]\nalready waiting' },
        });
        const waiting = { id: 'held-w.json', destination: 'Developer', sender: 'Lead', text: 'already waiting', timestamp: '2026-12-24T03:00:00Z', batchId: waitingId };
        const fresh = { id: 'held-n.json', destination: 'Developer', sender: 'Lead', text: 'new while held', timestamp: '2026-12-24T03:01:00Z' };

        const idleHeld = await client.deliverMessages(REQ('Developer'), [], [waiting]);
        expect(idleHeld.batchId).toBe('');
        expect(idleHeld.messageIds).toEqual([]);
        expect(host.ofType('chat/pendingMessageRemoved')).toHaveLength(0);
        expect(host.ofType('chat/pendingMessageSet')).toHaveLength(0);
        expect(lines.some(l => l.startsWith('warn ') && l.includes('1 message(s) held until the chat is retried'))).toBe(true);
        expect(lines.some(l => l.includes('delivered '))).toBe(false);

        const enqueued = await client.deliverMessages(REQ('Developer'), [fresh], [waiting, fresh]);
        const sent = host.ofType('chat/pendingMessageSet');
        expect(sent).toHaveLength(1);
        expect(sent[0].action.kind).toBe('queued');
        expect(sent[0].action.id).not.toBe(waitingId);
        expect(enqueued.messageIds).toEqual(['held-n.json']);
        expect(consumed).toEqual([]);
        expect(lines.some(l => l.startsWith('warn ') && l.includes('2 message(s) held until the chat is retried'))).toBe(true);
        expect(lines.some(l => l.includes('delivered '))).toBe(false);
    });

    it('K192: a delivery reports whether the chat is held, from the snapshot it reads anyway', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-12-24T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const { client } = await connected(host);
        const events: Array<{ session: string; failed: boolean }> = [];
        client.onChatErrorState((session, failed) => events.push({ session, failed }));
        const message = (id: string) => ({ id, destination: 'Developer', sender: 'Lead', text: id, timestamp: '2026-12-24T03:00:00Z' });

        dev.turns = [{ id: 't1', state: 'error', responseParts: [{ kind: 'error', resumable: true, error: { message: 'rate limit' } }] }];
        await client.deliverMessages(REQ('Developer'), [message('k192-held')], [message('k192-held')]);
        expect(events).toEqual([{ session: dev.uri, failed: true }]);

        dev.turns = [{ id: 't2', state: 'completed' }];
        dev.queuedMessages = [];
        await client.deliverMessages(REQ('Developer'), [message('k192-free')], [message('k192-free')]);
        expect(events.at(-1)).toEqual({ session: dev.uri, failed: false });
    });

    it('F2: does not replay a stalled message that started between snapshot and removal confirmation', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        const consumed: string[][] = [];
        const staleId = 'jarvis:raced-start';
        const stamped = {
            id: 'f2-race.json',
            destination: 'Developer',
            sender: 'Lead',
            text: 'raced body',
            timestamp: '2026-12-24T03:00:00Z',
            batchId: staleId,
        };
        const { client } = await connected(host, {
            deliveryMode: () => 'queued',
            lookupPendingMessages: () => [stamped],
            onBatchConsumed: ids => consumed.push(ids),
        });
        dev.queuedMessages.push({
            id: staleId,
            kind: 'queued',
            message: { text: formatDeliveryBatch([stamped], s => s) },
        });
        dev.turns = [];
        // Simulate the host starting the turn right as removeQueued arrives.
        const origFilter = dev.queuedMessages.filter.bind(dev.queuedMessages);
        dev.queuedMessages.filter = ((fn: unknown) => {
            if (host.ofType('chat/pendingMessageRemoved').some(e => e.action.id === staleId) && dev.turns!.length === 0) {
                dev.turns!.push({ id: 'turn-started-race', message: { text: formatDeliveryBatch([stamped], s => s) } });
            }
            return origFilter(fn as Parameters<typeof origFilter>[0]);
        }) as typeof dev.queuedMessages.filter;

        const result = await client.deliverMessages(REQ('Developer'), [], [stamped]);

        expect(result.batchId).toBe('');
        expect(result.messageIds).toEqual([]);
        expect(host.ofType('chat/pendingMessageSet')).toHaveLength(0);
        expect(consumed).toEqual([['f2-race.json']]);
    });

    it('K192: idle chats are never read just to find an error: no scan exists', () => {
        for (const file of ['extension.ts', 'engine/ahp/client.ts', 'engine/ahp/messagePath.ts']) {
            const source = fs.readFileSync(path.resolve(__dirname, '../../packages/core/src', file), 'utf8');
            expect(source, file).not.toMatch(/checkSessionLastTurnError|lastTurnErrors/);
        }
    });

    it('K192: the message path is attached before the sessions of a new connection are published', async () => {
        for (const automationsFail of [false, true]) {
            const lines: string[] = [];
            const client = new AhpClient({
                userDataDir: os.tmpdir(), log: (severity, text) => lines.push(`${severity} ${text}`),
                messagePath: { actors: () => [], tools: [] },
            });
            const internals = client as unknown as {
                worker: unknown;
                automationAdapter: { attach(): Promise<void> };
                path: { connected: boolean };
                handleWorkerReady(sessions: unknown[]): Promise<void>;
            };
            internals.worker = { request: async () => ({}), dispatch: () => {}, stop: async () => {} };
            internals.automationAdapter.attach = async () => { if (automationsFail) { throw new Error('no automations'); } };
            const seen: { connected: boolean; path: boolean; sessions: number }[] = [];
            client.onSessionsChanged(sessions => seen.push({
                connected: client.isConnected(), path: internals.path.connected, sessions: sessions.length,
            }));

            await internals.handleWorkerReady([{ resource: 's1', title: 'Developer' }]);

            expect(seen).toEqual([{ connected: true, path: true, sessions: 1 }]);
            expect(lines.some(l => l.includes('cannot attach automations adapter'))).toBe(automationsFail);
            client.dispose();
        }
    });

    it('K190: manual Play on a held chat with only waiting messages changes nothing and logs held', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        dev.turns = [{
            id: 'turn-err-play',
            state: 'error',
            responseParts: [{ kind: 'error', resumable: true, error: { message: 'quota' } }],
        }];
        const waitingId = 'jarvis:held-play-1';
        dev.queuedMessages.push({
            id: waitingId,
            kind: 'queued',
            message: { text: '[Jarvis Message | from: Lead | 2026-12-24T03:00:00Z]\nwaiting on held' },
        });
        const consumed: string[][] = [];
        const { client, lines } = await connected(host, {
            deliveryMode: () => 'queued',
            onBatchConsumed: ids => consumed.push(ids),
        });
        const waiting = { id: 'hp1.json', destination: 'Developer', sender: 'Lead', text: 'waiting on held', timestamp: '2026-12-24T03:00:00Z', batchId: waitingId };

        const result = await client.deliverMessages(REQ('Developer'), [waiting], [waiting], { manual: true });

        expect(result.batchId).toBe('');
        expect(result.messageIds).toEqual([]);
        expect(host.ofType('chat/pendingMessageRemoved')).toHaveLength(0);
        expect(host.ofType('chat/pendingMessageSet')).toHaveLength(0);
        expect(consumed).toEqual([]);
        expect(lines.some(l => l.startsWith('warn ') && l.includes('1 message(s) held until the chat is retried'))).toBe(true);
        expect(lines.some(l => l.includes('delivered '))).toBe(false);
    });

    it('K190: non-resumable error tail is not treated as held and recovers via steering', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        dev.turns = [{
            id: 'turn-nonresumable',
            state: 'error',
            responseParts: [{ kind: 'error', resumable: false, error: { message: 'fatal' } }],
        }];
        const staleId = 'jarvis:stale-nonresumable';
        dev.queuedMessages.push({
            id: staleId,
            kind: 'queued',
            message: { text: '[Jarvis Message | from: Lead | 2026-12-24T03:00:00Z]\nrecover me' },
        });
        const consumed: string[][] = [];
        const { client, lines } = await connected(host, {
            deliveryMode: () => 'queued',
            onBatchConsumed: ids => consumed.push(ids),
        });
        const stamped = { id: 'nr1.json', destination: 'Developer', sender: 'Lead', text: 'recover me', timestamp: '2026-12-24T03:00:00Z', batchId: staleId };

        const result = await client.deliverMessages(REQ('Developer'), [], [stamped]);

        expect(host.ofType('chat/pendingMessageRemoved')).toHaveLength(1);
        const sent = host.ofType('chat/pendingMessageSet');
        expect(sent).toHaveLength(1);
        expect(sent[0].action.kind).toBe('steering');
        expect(result.messageIds).toEqual(['nr1.json']);
        expect(consumed).toEqual([['nr1.json']]);
        expect(lines.some(l => l.includes('held until the chat is retried'))).toBe(false);
    });

    it('K190: held chat queues a due orphan even in steering mode without touching the waiting batch or archiving early', async () => {
        const host = await new RichHost().start();
        const dev = host.addSession('Developer', WORKSPACE, '2026-10-28T10:00:00Z');
        host.agents = [{ name: 'Developer', uri: AGENT_URI('Developer') }];
        dev.turns = [{
            id: 'turn-err-orphan',
            state: 'error',
            responseParts: [{ kind: 'error', resumable: true, error: { message: 'rate limit' } }],
        }];
        const waitingId = 'jarvis:held-wait-o';
        dev.queuedMessages.push({
            id: waitingId,
            kind: 'queued',
            message: { text: '[Jarvis Message | from: Lead | 2026-12-24T03:00:00Z]\nalready waiting' },
        });
        const consumed: string[][] = [];
        const { client, lines } = await connected(host, {
            deliveryMode: () => 'steering',
            onBatchConsumed: ids => consumed.push(ids),
        });
        const waiting = { id: 'ho-w.json', destination: 'Developer', sender: 'Lead', text: 'already waiting', timestamp: '2026-12-24T03:00:00Z', batchId: waitingId };
        const orphan = { id: 'ho-o.json', destination: 'Developer', sender: 'Lead', text: 'orphaned while held', timestamp: '2026-12-24T03:01:00Z', batchId: 'jarvis:gone-while-held' };

        const result = await client.deliverMessages(REQ('Developer'), [], [waiting, orphan]);

        expect(host.ofType('chat/pendingMessageRemoved')).toHaveLength(0);
        const sent = host.ofType('chat/pendingMessageSet');
        expect(sent).toHaveLength(1);
        expect(sent[0].action.kind).toBe('queued');
        expect(sent[0].action.id).not.toBe(waitingId);
        expect(sent[0].action.message.text).toContain('orphaned while held');
        expect(sent[0].action.message.text).not.toContain('already waiting');
        expect(result.messageIds).toEqual(['ho-o.json']);
        expect(consumed).toEqual([]);
        expect(lines.some(l => l.startsWith('warn ') && l.includes('2 message(s) held until the chat is retried'))).toBe(true);
        expect(lines.some(l => l.includes('delivered '))).toBe(false);
    });
});

describe('module boundary of the message path', () => {
    it('no file of the module imports vscode, and the tool and announcement modules next to the sessions neither', () => {
        const files = [
            ...fs.readdirSync(path.resolve(__dirname, '../../packages/core/src/engine/ahp')).map(f => path.resolve(__dirname, '../../packages/core/src/engine/ahp', f)),
            path.resolve(__dirname, '../../packages/core/src/engine/sessions/actorMessageTools.ts'),
            path.resolve(__dirname, '../../packages/core/src/engine/sessions/actorAnnouncements.ts'),
        ].filter(f => f.endsWith('.ts'));
        for (const f of files) { expect(fs.readFileSync(f, 'utf8'), f).not.toMatch(/from 'vscode'|require\('vscode'\)/); }
    });
});
