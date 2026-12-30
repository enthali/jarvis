// Implementation: DES_COM_TOOLS, DES_COM_INJECT, DES_COM_BINDING, DES_COM_INBOX (announcement)
// Requirements: REQ_COM_CAPABILITY, REQ_COM_NOTIFY, REQ_COM_INJECT, REQ_COM_CHATNAME
// No `vscode` import: this folder must stay movable into a process of its own.
//
// The message path of the Jarvis AHP client: find or create the chat of an Actor, write fixed texts into
// it, and publish the message tools to it. Everything the module needs from the extension (Actor names,
// the tool handlers that reach the inbox) arrives as arguments.

import { randomUUID } from 'crypto';
import { fileURLToPath } from 'url';
import {
    fileUri, folderKey, listAllSessions, modifiedTime, sessionHasFolder, unwrapSnapshot,
    type AhpLog, type HostLink, type SessionSummary,
} from './protocol';
import type { JarvisAutomationTarget } from './automations';

export interface ToolCallContext {
    /** Address of the session of the calling chat, taken from the envelope of the tool call, never from the tool input. */
    session: string;
    /** Title of that session; the Actor is the one whose name equals it (DES_COM_BINDING). */
    title: string;
    /** First working directory of that session as a file path, from the session state, never from the tool input; '' when the state has none. */
    workingFolder: string;
    chat: string;
}

export interface ToolResult { text: string; isError?: boolean }

export interface AhpToolSpec {
    name: string;
    title: string;
    description: string;
    inputSchema: object;
    handler: (ctx: ToolCallContext, input: Record<string, unknown>) => Promise<ToolResult>;
}

export interface MessagePathOptions {
    /** The Actors of the workspace, with the working folder of each; the evaluation of the actor.yaml files (DES_COM_BINDING). */
    actors: () => { name: string; address?: string; workingFolder: string }[];
    tools: AhpToolSpec[];
    provider?: string;
    /** How long to wait for the host to list the agent of an Actor in a session it has just created. */
    agentWaitCreateMs?: number;
    /** The same for a chat that exists already. */
    agentWaitExistingMs?: number;
    /** How long to wait for the host to echo an action before the client logs that it did not. */
    ackTimeoutMs?: number;
    /** Grace period before a batch dispatched by this process is treated as stalled or orphaned (DES_COM_INJECT step 9). */
    stallGraceMs?: number;
    /** Read live so a changed workspace setting applies to the next announcement. */
    deliveryMode?: () => 'queued' | 'steering';
    /** Read live so a setting switched on later applies at the next open or delivery (DES_COM_SESSIONCONFIG). */
    sessionConfig?: () => { autoApprove?: boolean; sandboxOff?: boolean };
    /** Formats a sender for the receiving Actor's canonical address. */
    formatSender?: (sender: string, receiverAddress: string) => string;
    /** Consumes inbox IDs after the host starts the matching queued turn or accepts steering. */
    onBatchConsumed?: (messageIds: string[]) => void;
    lookupBatchIds?: (batchId: string) => string[];
    hasArchivedBatchId?: (batchId: string) => boolean;
    lookupPendingMessages?: (actorName: string, workingFolder: string) => DeliveryMessage[];
    onUserPrompt?: (event: UserPromptEvent) => void;
    /** Labels of the chat tabs open in this window; the editor exposes no address of a chat tab (K192). */
    openChatTitles?: () => readonly string[];
}

export interface UserPromptEvent {
    actor: string;
    text: string;
    timestamp: string;
    chat: string;
    turnId: string;
}

export interface DeliveryMessage {
    id: string;
    destination: string;
    sender: string;
    text: string;
    timestamp: string;
    batchId?: string;
}

/** What Jarvis writes into an Actor chat: the start-up instruction (built by Jarvis) and the announcement. */
export interface ActorChatRequest {
    /** Name of the Actor; the title of its chat. */
    name: string;
    /** Canonical address; keys the lock that serializes calls for one Actor. */
    address: string;
    /** Working folder of the Actor: the workspace for a root Actor, its worktree otherwise (DES_ACTOR_WORKTREE). */
    workingFolder: string;
    startupText: string;
}

export interface ActorChatSummary { session: string; title: string; modifiedAt: number; folders: string[]; archived: boolean }

export interface ActorChat { session: string; created: boolean }
export interface DeliveredBatch extends ActorChat { batchId: string; messageIds: string[] }
export interface DeliverMessagesOptions { manual?: boolean }

/** `SessionSummary.status` bit of an archived session. */
const ARCHIVED = 64;
/** `SessionSummary.status` bit of a running turn; also set while the turn waits for input. */
const RUNNING = 8;

/** The Actor a chat tab belongs to: its label is the chat title, which VS Code may cut off with an ellipsis. */
function actorOfTabTitle(title: string, names: readonly string[]): string | undefined {
    if (names.includes(title)) { return title; }
    if (!title.endsWith('…')) { return undefined; }
    const matches = names.filter(name => name.startsWith(title.slice(0, -1)));
    return matches.length === 1 ? matches[0] : undefined;
}

export class NotConnectedError extends Error {
    constructor() { super('Jarvis is not connected to the Agent Host'); }
}

/** The announcement text is defined here and nowhere else; it carries no sender text (REQ_COM_NOTIFY AC-2). */
export function announcementText(): string {
    return '[Jarvis Message Service] You have new message(s) waiting in your inbox.';
}

export function formatDeliveryBatch(messages: DeliveryMessage[], formatSender: (sender: string) => string): string {
    return [...messages]
        .sort((a, b) => a.timestamp.localeCompare(b.timestamp) || a.id.localeCompare(b.id))
        .map(message => `[Jarvis Message | from: ${formatSender(message.sender)} | ${message.timestamp}]\n${message.text}`)
        .join('\n\n');
}

interface Tracked { title: string; workingFolder: string; chats: Set<string>; defaultChat?: string }
interface PendingBatch {
    batchId: string;
    committedIds: string[];
    inFlight?: {
        clientSeq: number;
        candidateIds: string[];
        isExtension: boolean;
        supersededByStart: boolean;
    };
}
interface ToolCall { toolCallId: string; chat: string; turnId?: string; toolName?: string; input?: unknown; executed: boolean }
interface HostSnapshot extends Record<string, unknown> {
    defaultChat?: string;
    chats?: { resource?: string }[];
    workingDirectories?: string[];
    summary?: { workingDirectories?: string[] };
}
interface HostAction {
    type: string;
    queuedMessageId?: string;
    title?: unknown;
    contributor?: { clientId?: string };
    toolCallId: string;
    turnId?: string;
    toolName: string;
    toolInput?: unknown;
    confirmed?: boolean;
    message?: { origin?: { kind?: string }; text?: unknown };
    draft?: ChatDraft;
    startedAt?: unknown;
    request?: {
        kind: string; clientId: string; chat: string; turnId?: string;
        toolCall: { toolCallId: string; toolName: string; toolInput?: unknown };
    };
}
interface Envelope { channel?: string; action?: HostAction; origin?: { clientId?: string; clientSeq?: number }; rejectionReason?: string }
/** The unsent input of a chat: text, origin, model and agent. */
type ChatDraft = { agent?: { uri?: string } } & Record<string, unknown>;
/** The Actor agent a chat in use keeps in its draft: own writes not yet acknowledged, and the times of recent write-backs. */
interface DraftGuard { uri: string; pending: number; restores: number[] }
const MAX_DRAFT_RESTORES = 5;
const DRAFT_RESTORE_WINDOW_MS = 60_000;
/** The same agent file: the editor and the host spell drive letters and reserved characters differently. */
const sameAgent = (a: string | undefined, b: string): boolean => a !== undefined && folderKey(a) === folderKey(b);

function isTurnError(turn: unknown): boolean {
    return Boolean(turn && typeof turn === 'object' && (turn as { state?: unknown }).state === 'error');
}

/** True when an idle chat's last turn ended in an error marked resumable (REQ_COM_NOTIFY AC-10, K190). */
function isHeldChat(state: HostSnapshot): boolean {
    if (state.activeTurn && typeof state.activeTurn === 'object') { return false; }
    const turns = Array.isArray(state.turns) ? state.turns : [];
    const last = turns[turns.length - 1];
    if (!isTurnError(last)) { return false; }
    const parts = (last as { responseParts?: unknown }).responseParts;
    if (!Array.isArray(parts) || parts.length === 0) { return false; }
    const lastPart = parts[parts.length - 1];
    return Boolean(
        lastPart && typeof lastPart === 'object'
        && (lastPart as { kind?: unknown }).kind === 'error'
        && (lastPart as { resumable?: unknown }).resumable === true,
    );
}

const DISPLAY_NAME = 'Jarvis';

export class MessagePath {
    private link: HostLink | undefined;
    private readonly tracked = new Map<string, Tracked>();
    private readonly chatToSession = new Map<string, string>();
    private readonly published = new Set<string>();
    private readonly appliedConfigKeys = new Map<string, Set<string>>();
    private readonly pendingBatches = new Map<string, PendingBatch>();
    private readonly acceptedAt = new Map<string, number>();
    private readonly recoveryWarned = new Set<string>();
    private readonly consumedBatchIds = new Set<string>();
    private readonly consumedMessageIds = new Set<string>();
    private readonly calls = new Map<string, ToolCall>();
    /** Calls already answered; the host may still ask for their execution afterwards. */
    private readonly finished = new Set<string>();
    private readonly echoes = new Map<number, (outcome: string | undefined) => void>();
    private readonly creating = new Map<string, Promise<unknown>>();
    private readonly subscribes = new Map<string, Promise<unknown>>();
    private readonly publishing = new Map<string, Promise<void>>();
    /** By chat (DES_COM_INJECT picker sync). */
    private readonly draftGuards = new Map<string, DraftGuard>();
    private readonly announcedIds = new Map<string, Set<string>>();
    private readonly jarvisQueuedIds = new Set<string>();
    private readonly mismatchWarned = new Set<string>();
    private readonly toolsByName: Map<string, AhpToolSpec>;
    private readonly toolCallCompleteListeners = new Set<(chat: string) => void>();
    private readonly userPromptListeners = new Set<(event: UserPromptEvent) => void>();
    private readonly chatErrorListeners = new Set<(session: string, failed: boolean) => void>();
    private sessionKeysLogged = false;

    constructor(private readonly options: MessagePathOptions, private readonly log: AhpLog) {
        this.toolsByName = new Map(options.tools.map(t => [t.name, t]));
    }

    get connected(): boolean { return this.link !== undefined; }

    /** Called after each connection: the host removes the tools of a client about 33 s after it has gone, so they are published again. */
    attach(link: HostLink): void {
        this.link = link;
        this.mismatchWarned.clear();
        this.recoveryWarned.clear();
    }

    detach(): void {
        this.link = undefined;
        this.tracked.clear();
        this.chatToSession.clear();
        this.published.clear();
        this.appliedConfigKeys.clear();
        this.calls.clear();
        this.finished.clear();
        this.announcedIds.clear();
        this.subscribes.clear();
        this.publishing.clear();
        this.draftGuards.clear();
        for (const [chat, batch] of this.pendingBatches) {
            batch.inFlight = undefined;
            if (batch.committedIds.length === 0) { this.pendingBatches.delete(chat); }
        }
        for (const [seq, resolve] of [...this.echoes]) { this.echoes.delete(seq); resolve('connection lost'); }
    }

    // ---- finding chats (DES_COM_BINDING) ----

    /** The sessions of the Agent Host that have the working folder; all sessions when no folder is given. */
    async listActorChatSessions(workingFolder?: string): Promise<ActorChatSummary[]> {
        const link = this.need();
        const { sessions } = await listAllSessions(link);
        if (!this.sessionKeysLogged && sessions[0]) {
            this.sessionKeysLogged = true;
            this.log('debug', `session summary fields: ${Object.keys(sessions[0]).join(', ')}`);
        }
        return sessions
            .filter(s => s.resource && (workingFolder === undefined || sessionHasFolder(s, workingFolder)))
            .map((s: SessionSummary) => ({ session: s.resource as string, title: s.title ?? '', modifiedAt: modifiedTime(s), folders: s.workingDirectories ?? [], archived: ((s.status ?? 0) & ARCHIVED) !== 0 }));
    }

    async readActorChatHistory(actorName: string, workingFolder: string): Promise<{ chat: string; turns: unknown[] } | undefined> {
        try {
            const match = (await this.listActorChatSessions(workingFolder))
                .filter(session => session.title === actorName && !session.archived)
                .sort((a, b) => b.modifiedAt - a.modifiedAt)[0];
            if (!match) { return undefined; }
            const sessionState = await this.snapshot(match.session);
            const chat = sessionState.defaultChat as string | undefined;
            if (!chat) { return undefined; }
            const chatState = await this.snapshot(chat);
            const turns = Array.isArray(chatState.turns) ? [...chatState.turns] : [];
            if (chatState.activeTurn && typeof chatState.activeTurn === 'object') { turns.push(chatState.activeTurn); }
            return { chat, turns };
        } catch {
            return undefined;
        }
    }

    onToolCallComplete(listener: (chat: string) => void): () => void {
        this.toolCallCompleteListeners.add(listener);
        return () => this.toolCallCompleteListeners.delete(listener);
    }

    onUserPrompt(listener: (event: UserPromptEvent) => void): () => void {
        this.userPromptListeners.add(listener);
        return () => this.userPromptListeners.delete(listener);
    }

    onChatErrorState(listener: (session: string, failed: boolean) => void): () => void {
        this.chatErrorListeners.add(listener);
        return () => this.chatErrorListeners.delete(listener);
    }

    private emitChatErrorState(session: string, failed: boolean): void {
        for (const listener of this.chatErrorListeners) {
            try { listener(session, failed); } catch { /* one subscriber must not block the rest */ }
        }
    }

    /** The chat that carries the name of the Actor and its working folder; the one modified last when several do (titles are not unique). An archived chat is used only when no other carries the name, and is restored first. */
    async findActorChat(actorName: string, workingFolder: string): Promise<string | undefined> {
        const matches = (await this.listActorChatSessions(workingFolder))
            .filter(s => s.title === actorName)
            .sort((a, b) => Number(a.archived) - Number(b.archived) || b.modifiedAt - a.modifiedAt);
        this.log('info', `chat of Actor "${actorName}" in ${workingFolder}: ${matches.length} match(es)${matches.map(m => `\n  ${m.session} | modified ${m.modifiedAt} | ${m.archived ? 'archived | ' : ''}folders ${m.folders.join(', ') || '-'}`).join('')}`);
        if (matches.length > 1) {
            this.log('warn', `${matches.length} chats carry the name of Actor "${actorName}" in ${workingFolder}; using ${matches[0].session}`);
        }
        if (matches[0]?.archived) {
            // The same action as Restore in the Agents window; an archived chat is read-only in the editor.
            await this.send(matches[0].session, { type: 'session/isArchivedChanged', isArchived: false });
            this.log('info', `restored the archived chat of Actor "${actorName}": ${matches[0].session}`);
        }
        return matches[0]?.session;
    }

    /** Finds the chat of an Actor, or creates it (REQ_COM_CHATNAME AC-3). Calls for one Actor run one after the other. */
    ensureActorChat(req: ActorChatRequest): Promise<ActorChat> {
        return this.serialized(req.address, () => this.findOrCreate(req));
    }

    /** Runs `work` after the earlier call for the same canonical address, so a disposal and a creation never overlap (DES_COM_BINDING AC-4, AC-7). */
    private serialized<T>(address: string, work: () => Promise<T>): Promise<T> {
        const prior: Promise<unknown> = this.creating.get(address) ?? Promise.resolve();
        const run = prior.catch(() => undefined).then(work);
        this.creating.set(address, run);
        const clear = (): void => { if (this.creating.get(address) === run) { this.creating.delete(address); } };
        run.then(clear, clear);
        return run;
    }

    /** Every session that carries the name and working folder of an Actor, archived ones too (DES_COM_BINDING, Disposing the chat of an Actor). */
    async findActorChatSessions(actorName: string, workingFolder: string): Promise<string[]> {
        return (await this.listActorChatSessions(workingFolder))
            .filter(s => s.title === actorName)
            .map(s => s.session);
    }

    /**
     * Disposes the sessions on the host and forgets them at once. A session the host does not know is answered with
     * no error (probe, K123), so it counts as disposed. Every session is tried; the first error is thrown at the end
     * and the sessions that failed stay known.
     */
    disposeChatSessions(address: string, sessions: string[], onDisposed?: (session: string) => void): Promise<void> {
        return this.serialized(address, async () => {
            const link = this.need();
            let first: unknown;
            for (const session of sessions) {
                try {
                    await link.request('disposeSession', { channel: session });
                    this.forget(session);
                    onDisposed?.(session);
                    this.log('info', `disposed the chat session ${session}`);
                } catch (err) {
                    this.log('warn', `cannot dispose ${session}: ${err instanceof Error ? err.message : err}`);
                    first ??= err;
                }
            }
            if (first !== undefined) { throw first instanceof Error ? first : new Error(String(first)); }
        });
    }

    /** Drops every entry of a disposed session, so a later `root/sessionRemoved` finds nothing to change. */
    private forget(session: string): void {
        const chats = new Set(this.tracked.get(session)?.chats ?? []);
        for (const [chat, owner] of this.chatToSession) { if (owner === session) { chats.add(chat); } }
        this.tracked.delete(session);
        this.published.delete(session);
        this.appliedConfigKeys.delete(session);
        this.publishing.delete(session);
        this.subscribes.delete(session);
        for (const chat of chats) {
            this.chatToSession.delete(chat);
            this.subscribes.delete(chat);
            this.announcedIds.delete(chat);
            this.pendingBatches.delete(chat);
            this.draftGuards.delete(chat);
            for (const [id, call] of this.calls) { if (call.chat === chat) { this.calls.delete(id); } }
        }
    }

    async resolveActorTarget(
        actor: string,
        session: string,
        workingFolder: string
    ): Promise<JarvisAutomationTarget> {
        const state = await this.snapshot(session);
        const chat = typeof state.defaultChat === 'string' ? state.defaultChat : undefined;
        if (!chat) { throw new Error(`session ${session} has no default chat`); }
        const provider = typeof state.provider === 'string' ? state.provider : session.split(':')[0];
        return {
            actor,
            session,
            chat,
            provider,
            workingDirectories: [fileUri(workingFolder)],
        };
    }

    private async findOrCreate(req: ActorChatRequest): Promise<ActorChat> {
        this.need();
        const existing = await this.findActorChat(req.name, req.workingFolder);
        if (existing) {
            await this.publishToSession(existing);
            await this.applySessionConfig(existing, req.name);
            return { session: existing, created: false };
        }
        const session = await this.createChat(req);
        await this.syncDraftAgent(session);
        return { session, created: true };
    }

    /** DES_COM_SESSIONCONFIG: maps the two opt-in settings to their AHP configuration keys. */
    private wantedSessionConfig(): Record<string, string> {
        const settings = this.options.sessionConfig?.();
        const config: Record<string, string> = {};
        if (settings?.autoApprove === true) { config.autoApprove = 'autoApprove'; }
        if (settings?.sandboxOff === true) { config.sandboxEnabled = 'off'; }
        return config;
    }

    /** DES_COM_SESSIONCONFIG: sends differing wanted keys once per session and connection; logs and continues on failure. */
    private async applySessionConfig(session: string, actorName: string): Promise<void> {
        const wanted = this.wantedSessionConfig();
        const keys = Object.keys(wanted);
        if (keys.length === 0) { return; }
        let applied = this.appliedConfigKeys.get(session);
        if (!applied) {
            applied = new Set<string>();
            this.appliedConfigKeys.set(session, applied);
        }
        const pending = keys.filter(key => !applied!.has(key));
        if (pending.length === 0) { return; }
        for (const key of pending) { applied.add(key); }
        let diff: Record<string, string> = {};
        try {
            const state = await this.snapshot(session);
            const values = (state.config && typeof state.config === 'object'
                ? (state.config as Record<string, unknown>).values
                : undefined) as Record<string, unknown> | undefined;
            diff = Object.fromEntries(
                pending.filter(key => values?.[key] !== wanted[key]).map(key => [key, wanted[key]]),
            );
            if (Object.keys(diff).length === 0) { return; }
            await this.send(session, { type: 'session/configChanged', session, config: diff });
        } catch (err) {
            const failedKeys = Object.keys(diff).length > 0 ? Object.keys(diff) : pending;
            this.log('warn', `failed to apply session config (${failedKeys.join(', ')}) for Actor "${actorName}" (${session}): ${err instanceof Error ? err.message : err}`);
        }
    }

    /** DES_COM_BINDING, Creating the chat: session, start-up instruction, then the name. */
    private async createChat(req: ActorChatRequest): Promise<string> {
        const link = this.need();
        const session = `${this.options.provider ?? 'copilotcli'}:/${randomUUID()}`;
        await link.request('createSession', {
            channel: session,
            provider: this.options.provider ?? 'copilotcli',
            workingDirectories: [fileUri(req.workingFolder)],
            config: { isolation: 'folder', ...this.wantedSessionConfig() },
            activeClient: this.activeClient(),
        });
        await this.track(session);
        const created = this.tracked.get(session);
        if (created && !created.workingFolder) { created.workingFolder = req.workingFolder; }
        this.published.add(session);
        this.log('info', `created the chat of Actor "${req.name}": ${session}`);

        const agent = await this.findAgent(session, req.name, this.options.agentWaitCreateMs ?? 8000);
        await this.queue(session, req.startupText, agent, req.name, 'queued');
        await this.send(session, { type: 'session/titleChanged', title: req.name });
        const t = this.tracked.get(session);
        if (t) { t.title = req.name; }
        return session;
    }

    // ---- writing into a chat (DES_COM_INJECT) ----

    /** Delivers inbox messages directly, batching queued entries and consuming on turn start/steering acceptance. */
    async deliverMessages(
        req: ActorChatRequest,
        messages: DeliveryMessage[],
        allPending: DeliveryMessage[],
        options?: DeliverMessagesOptions,
    ): Promise<DeliveredBatch> {
        const chat = await this.ensureActorChat(req);
        const chatChannel = await this.defaultChat(chat.session);
        const agent = await this.findAgent(chat.session, req.name, this.options.agentWaitExistingMs ?? 3000);
        const kind = this.options.deliveryMode?.() ?? 'queued';
        const state = await this.snapshot(chatChannel);
        this.reconcileStartedMessages(
            chatChannel,
            state,
            this.options.lookupPendingMessages?.(req.name, req.workingFolder) ?? [],
        );
        const deliverable = messages.filter(message => !this.consumedMessageIds.has(message.id));
        const deliverablePending = allPending.filter(message => !this.consumedMessageIds.has(message.id));
        const queued = (Array.isArray(state.queuedMessages) ? state.queuedMessages as Record<string, unknown>[] : [])
            .filter(item => typeof item.id !== 'string' || !this.consumedBatchIds.has(item.id));
        const queuedIds = new Set(queued.flatMap(item => typeof item.id === 'string' ? [item.id] : []));
        const queuedKindById = new Map<string, 'queued' | 'steering'>();
        for (const item of queued) {
            if (typeof item.id === 'string') {
                queuedKindById.set(item.id, item.kind === 'steering' ? 'steering' : 'queued');
            }
        }
        const isBusy = Boolean(state.activeTurn && typeof state.activeTurn === 'object');
        const held = isHeldChat(state);
        // The only place the Actor's Error state is learned from: a snapshot read for a delivery anyway (K192).
        this.emitChatErrorState(chat.session, held);
        const manual = options?.manual === true;
        const graceMs = this.options.stallGraceMs ?? 30000;
        const now = Date.now();
        const isDue = (batchId: string): boolean => {
            if (manual) { return true; }
            const accepted = this.acceptedAt.get(batchId);
            return accepted === undefined || now - accepted >= graceMs;
        };
        const dueStalled: DeliveryMessage[] = [];
        const dueOrphaned: DeliveryMessage[] = [];
        const liveIds = new Set<string>();
        const graceOrphanIds = new Set<string>();
        for (const message of deliverablePending) {
            if (!message.batchId || this.consumedBatchIds.has(message.batchId)) { continue; }
            if (queuedIds.has(message.batchId)) {
                if (isBusy || held) {
                    liveIds.add(message.id);
                } else if (isDue(message.batchId)) {
                    dueStalled.push(message);
                }
            } else if (isDue(message.batchId)) {
                dueOrphaned.push(message);
            } else {
                graceOrphanIds.add(message.id);
            }
        }
        const mergeUnique = (...lists: DeliveryMessage[][]): DeliveryMessage[] => {
            const seen = new Set<string>();
            const merged: DeliveryMessage[] = [];
            for (const list of lists) {
                for (const message of list) {
                    if (seen.has(message.id)) { continue; }
                    seen.add(message.id);
                    merged.push(message);
                }
            }
            return merged;
        };
        if (held) {
            const dueOrphanIdSet = new Set(dueOrphaned.map(m => m.id));
            const toHold = mergeUnique(
                deliverable.filter(m => !liveIds.has(m.id) && !graceOrphanIds.has(m.id) && !dueOrphanIdSet.has(m.id)),
                dueOrphaned,
            );
            const waitingCount = mergeUnique(deliverablePending.filter(m => liveIds.has(m.id)), toHold).length;
            if (toHold.length === 0) {
                if (waitingCount > 0) {
                    this.log('warn', `${waitingCount} message(s) held until the chat is retried for Actor "${req.name}" (${chat.session})`);
                }
                return { ...chat, batchId: '', messageIds: [] };
            }
            const holdBatchId = `jarvis:${randomUUID()}`;
            const holdText = formatDeliveryBatch(toHold, sender => this.options.formatSender?.(sender, req.address) ?? sender);
            await this.queueMessages(chatChannel, holdText, agent, req.name, 'queued', holdBatchId, true);
            this.log('warn', `${waitingCount} message(s) held until the chat is retried for Actor "${req.name}" (${chat.session})`);
            return { ...chat, batchId: holdBatchId, messageIds: toHold.map(m => m.id) };
        }
        const logRecoveryFailed = (batchIds: string[], err: unknown): void => {
            const detail = err instanceof Error ? err.message : String(err);
            for (const id of batchIds) {
                if (this.recoveryWarned.has(id)) { continue; }
                this.recoveryWarned.add(id);
                this.log('warn', `recovery failed for Actor "${req.name}" batch ${id}: ${detail}`);
            }
        };
        const logRecovered = (stalledCount: number, orphanedCount: number): void => {
            if (stalledCount > 0) {
                this.log('warn', `recovered ${stalledCount} stalled message(s) for Actor "${req.name}" (${chat.session})`);
            }
            if (orphanedCount > 0) {
                this.log('warn', `recovered ${orphanedCount} orphaned message(s) for Actor "${req.name}" (${chat.session})`);
            }
        };
        const clearRecovered = (batchIds: string[]): void => {
            for (const id of batchIds) {
                this.acceptedAt.delete(id);
                this.recoveryWarned.delete(id);
            }
        };
        if (!isBusy && (dueStalled.length > 0 || dueOrphaned.length > 0)) {
            const recoveryMessages = mergeUnique(dueStalled, dueOrphaned, deliverable);
            const stalledBatchIds = [...new Set(dueStalled.map(m => m.batchId!))];
            const dueBatchIds = [...new Set([...dueStalled, ...dueOrphaned].map(m => m.batchId!))];
            const batchId = `jarvis:${randomUUID()}`;
            let remaining = recoveryMessages;
            try {
                let latestSnapshot: HostSnapshot | undefined;
                for (const stalledId of stalledBatchIds) {
                    latestSnapshot = await this.removeQueued(chatChannel, stalledId, queuedKindById.get(stalledId) ?? 'queued', true);
                    if (this.pendingBatches.get(chatChannel)?.batchId === stalledId) {
                        this.pendingBatches.delete(chatChannel);
                    }
                }
                if (latestSnapshot) {
                    this.reconcileStartedMessages(
                        chatChannel,
                        latestSnapshot,
                        this.options.lookupPendingMessages?.(req.name, req.workingFolder) ?? [],
                    );
                }
                remaining = recoveryMessages.filter(message => !this.consumedMessageIds.has(message.id));
                if (remaining.length === 0) {
                    clearRecovered(dueBatchIds);
                    return { ...chat, batchId: '', messageIds: [] };
                }
                const text = formatDeliveryBatch(remaining, sender => this.options.formatSender?.(sender, req.address) ?? sender);
                await this.queueMessages(chatChannel, text, agent, req.name, 'steering', batchId, true);
            } catch (err) {
                logRecoveryFailed(dueBatchIds, err);
                throw err;
            }
            const recoveryIds = remaining.map(message => message.id);
            const remainingIds = new Set(recoveryIds);
            this.consumeBatch(recoveryIds);
            clearRecovered(dueBatchIds);
            logRecovered(
                dueStalled.filter(message => remainingIds.has(message.id)).length,
                dueOrphaned.filter(message => remainingIds.has(message.id)).length,
            );
            return { ...chat, batchId, messageIds: recoveryIds };
        }
        const dueOrphanIds = new Set(dueOrphaned.map(m => m.id));
        const nonLiveNew = deliverable.filter(message => !liveIds.has(message.id) && !graceOrphanIds.has(message.id) && !dueOrphanIds.has(message.id));
        const orphanBatchIds = [...new Set(dueOrphaned.map(m => m.batchId!))];
        if (nonLiveNew.length === 0 && dueOrphaned.length === 0) {
            return { ...chat, batchId: '', messageIds: [] };
        }
        const freshSteeringIds = new Set(kind === 'steering' ? nonLiveNew.map(message => message.id) : []);
        let steeringError: unknown;
        if (kind === 'steering' && nonLiveNew.length > 0) {
            const steeringId = `jarvis:${randomUUID()}`;
            try {
                const steeringText = formatDeliveryBatch(nonLiveNew, sender => this.options.formatSender?.(sender, req.address) ?? sender);
                await this.queueMessages(chatChannel, steeringText, agent, req.name, 'steering', steeringId, true);
                this.consumeBatch(nonLiveNew.map(message => message.id));
            } catch (err) {
                steeringError = err;
            }
            if (dueOrphaned.length === 0) {
                if (steeringError !== undefined) { throw steeringError; }
                return { ...chat, batchId: steeringId, messageIds: nonLiveNew.map(message => message.id) };
            }
        }
        // F5/F6/F7: busy-chat due orphans always take the queued waiting-batch path;
        // orphans still within grace are omitted from merges; fresh steering records stay
        // out of the queued batch whether steering succeeded or failed.
        const queuedNew = kind === 'steering' ? [] : nonLiveNew;
        const effectiveDeliverable = mergeUnique(queuedNew, dueOrphaned);
        const mergeEligible = deliverablePending.filter(message => !graceOrphanIds.has(message.id) && !freshSteeringIds.has(message.id));
        const batchMessages = mergeUnique(mergeEligible, dueOrphaned);
        if (batchMessages.length === 0) { return { ...chat, batchId: '', messageIds: [] }; }
        const previous = this.pendingBatches.get(chatChannel);
        let batchId = previous && queued.some(item => item.id === previous.batchId) ? previous.batchId : undefined;
        let selected = batchMessages;
        let isExtension = batchId !== undefined;
        if (!batchId) {
            const restart = queued.find(item =>
                item.kind === 'queued'
                && typeof item.id === 'string'
                && typeof (item.message as Record<string, unknown> | undefined)?.text === 'string'
                && ((item.message as Record<string, unknown>).text as string).startsWith('[Jarvis Message | from:'));
            if (restart) {
                batchId = restart.id as string;
                isExtension = true;
            } else {
                batchId = `jarvis:${randomUUID()}`;
                selected = effectiveDeliverable;
            }
        }

        const recovered = this.pendingBatches.get(chatChannel);
        const batch: PendingBatch = recovered && recovered.batchId === batchId
            ? recovered
            : { batchId, committedIds: [] };
        if (isExtension && recovered?.batchId !== batchId) {
            batch.committedIds = this.options.lookupBatchIds?.(batchId) ?? [];
        }
        this.pendingBatches.set(chatChannel, batch);
        if (isExtension && (this.consumedBatchIds.has(batchId) || this.pendingBatches.get(chatChannel)?.batchId !== batchId)) {
            selected = effectiveDeliverable;
            batchId = randomUUID();
            isExtension = false;
            batch.batchId = batchId;
            batch.committedIds = [];
            this.pendingBatches.set(chatChannel, batch);
        }
        const candidateIds = selected.map(message => message.id);
        try {
            await this.queueMessages(
                chatChannel,
                formatDeliveryBatch(selected, sender => this.options.formatSender?.(sender, req.address) ?? sender),
                agent,
                req.name,
                'queued',
                batchId,
                true,
                candidateIds,
                isExtension,
                batch,
            );
        } catch (err) {
            if (batch.inFlight?.candidateIds === candidateIds) { batch.inFlight = undefined; }
            if (batch.committedIds.length === 0 && this.pendingBatches.get(chatChannel) === batch) { this.pendingBatches.delete(chatChannel); }
            if (orphanBatchIds.length > 0) { logRecoveryFailed(orphanBatchIds, err); }
            throw err;
        }
        if (batch.inFlight?.supersededByStart && batch.inFlight.isExtension) {
            const committed = new Set(batch.committedIds);
            const remaining = selected.filter(message => !committed.has(message.id));
            await this.removeQueued(chatChannel, batchId);
            this.pendingBatches.delete(chatChannel);
            if (remaining.length > 0) {
                return this.deliverMessages(req, remaining, remaining, options);
            }
        }
        if (orphanBatchIds.length > 0) {
            clearRecovered(orphanBatchIds);
            logRecovered(0, dueOrphaned.length);
        }
        if (steeringError !== undefined) {
            this.log('warn', `steering delivery failed for Actor "${req.name}" (${chat.session}) while queued batch ${batchId} succeeded: ${steeringError instanceof Error ? steeringError.message : steeringError}`);
        }
        this.log('info', `delivered ${selected.length} waiting message(s) to Actor "${req.name}" (${chat.session})`);
        return { ...chat, batchId, messageIds: batch.committedIds.length > 0 ? batch.committedIds : candidateIds };
    }

    /** Backward-compatible announcement helper for callers outside the direct-delivery path. */
    async deliverAnnouncement(req: ActorChatRequest, count: number): Promise<ActorChat> {
        const text = announcementText();
        const chat = await this.ensureActorChat(req);
        const chatChannel = await this.defaultChat(chat.session);
        if (await this.hasQueuedAnnouncement(chatChannel)) {
            this.log('info', `announcement already queued for Actor "${req.name}" (${chat.session})`);
            return chat;
        }
        const agent = await this.findAgent(chat.session, req.name, this.options.agentWaitExistingMs ?? 3000);
        const id = await this.queue(chat.session, text, agent, req.name, this.options.deliveryMode?.() ?? 'queued');
        const retained = this.announcedIds.get(chatChannel) ?? new Set<string>();
        retained.add(id);
        this.announcedIds.set(chatChannel, retained);
        this.log('info', `announced ${count} waiting message(s) to Actor "${req.name}" (${chat.session})`);
        return chat;
    }

    /**
     * Writes one fixed text into a chat in the voice of the User. Internal: only the two callers above pass a
     * text, and both pass texts that Jarvis defines. Always `pendingMessageSet`, never `turnStarted`: that
     * would replace the running turn of an existing chat (REQ_COM_NOTIFY AC-4). Every message carries the
     * agent, because the host does not keep it for later messages (FI-2026-10-28).
     */
    private async queue(
        session: string,
        text: string,
        agent: string | undefined,
        actorName: string,
        kind: 'queued' | 'steering',
    ): Promise<string> {
        const chat = await this.defaultChat(session);
        if (!agent) {
            this.log('warn', `the Agent Host lists no agent for Actor "${actorName}"; the text goes to ${session} without an agent. The agent file needs a description in its front matter.`);
        }

        const id = `jarvis:${randomUUID()}`;
        this.jarvisQueuedIds.add(id);
        await this.send(chat, {
            type: 'chat/pendingMessageSet',
            kind,
            id,
            message: { text, origin: { kind: 'user' }, ...(agent ? { agent: { uri: agent } } : {}) },
        });
        return id;
    }

    private async queueMessages(
        chat: string,
        text: string,
        agent: string | undefined,
        actorName: string,
        kind: 'queued' | 'steering',
        id: string,
        requireAccepted = false,
        candidateIds: string[] = [],
        isExtension = false,
        batch?: PendingBatch,
    ): Promise<void> {
        this.jarvisQueuedIds.add(id);
        if (!agent) {
            this.log('warn', `the Agent Host lists no agent for Actor "${actorName}"; the text goes to ${chat} without an agent. The agent file needs a description in its front matter.`);
        }
        const action = {
            type: 'chat/pendingMessageSet',
            kind,
            id,
            message: { text, origin: { kind: 'user' }, ...(agent ? { agent: { uri: agent } } : {}) },
        };
        if (!requireAccepted) { await this.send(chat, action); return; }
        const seq = this.link!.dispatch(chat, action);
        if (batch) {
            batch.inFlight = { clientSeq: seq, candidateIds, isExtension, supersededByStart: false };
        }
        const outcome = await this.waitForEcho(seq);
        if (outcome === 'no echo') { throw new Error('chat/pendingMessageSet on ' + chat + ': no echo'); }
        if (outcome) { throw new Error(`chat/pendingMessageSet on ${chat}: ${outcome}`); }
    }

    private async hasQueuedAnnouncement(chat: string): Promise<boolean> {
        const state = await this.snapshot(chat);
        const queued = Array.isArray(state.queuedMessages) ? state.queuedMessages as Record<string, unknown>[] : [];
        const queuedIds = new Set(queued.flatMap(message => typeof message.id === 'string' ? [message.id] : []));
        const retained = this.announcedIds.get(chat) ?? new Set<string>();
        for (const id of retained) {
            if (!queuedIds.has(id)) { retained.delete(id); }
        }
        if (retained.size === 0) { this.announcedIds.delete(chat); }
        else { this.announcedIds.set(chat, retained); }
        const byId = [...queuedIds].some(id => retained.has(id));
        const byPrefix = retained.size === 0 && queued.some(message => {
            const body = message.message as Record<string, unknown> | undefined;
            return typeof body?.text === 'string' && body.text.startsWith('[Jarvis Message Service]');
        });
        return byId || byPrefix;
    }

    /** Public seam for the automation adapter (DES_COM_AUTOMATIONS): reuses the same lookup as `queue()`. */
    resolveAgent(session: string, actorName: string): Promise<string | undefined> {
        return this.findAgent(session, actorName, this.options.agentWaitExistingMs ?? 3000);
    }

    /** The address of the agent file of the Actor, as the host lists it in the customizations of the session. */
    private async findAgent(session: string, actorName: string, waitMs: number): Promise<string | undefined> {
        const deadline = Date.now() + waitMs;
        for (;;) {
            const state = await this.snapshot(session);
            const found = agentOf(state.customizations, actorName);
            if (found || Date.now() >= deadline) { return found; }
            await new Promise(r => setTimeout(r, 400));
        }
    }

    /**
     * The picker shows the agent of the chat draft, and a turn the User types without it drops the agent of the chat
     * (K196). Sets the draft to the Actor's agent when it differs and guards it from then on (K198); a failure never
     * fails the caller.
     */
    private async syncDraftAgent(session: string): Promise<void> {
        try {
            const chat = await this.defaultChat(session);
            const actorName = this.tracked.get(session)?.title;
            const uri = actorName ? await this.findAgent(session, actorName, 0) : undefined;
            if (!uri) { return; }
            const guard = this.draftGuards.get(chat) ?? { uri, pending: 0, restores: [] };
            guard.uri = uri;
            this.draftGuards.set(chat, guard);
            const draft = (await this.snapshot(chat)).draft as ChatDraft | undefined;
            if (sameAgent(draft?.agent?.uri, uri)) {
                this.log('info', `the agent picker of ${session} already shows the Actor`);
                return;
            }
            this.log('info', `setting the agent picker of ${session}`);
            await this.writeDraftAgent(chat, guard, draft);
        } catch (err) {
            this.log('warn', `cannot sync the agent picker of ${session}: ${err instanceof Error ? err.message : err}`);
        }
    }

    private async writeDraftAgent(chat: string, guard: DraftGuard, draft: ChatDraft | undefined): Promise<void> {
        guard.pending++;
        try {
            // The fallback is the host's own: the editor restores its input from `draft.text`.
            await this.send(chat, { type: 'chat/draftChanged', draft: { ...(draft ?? { text: '', origin: { kind: 'user' } }), agent: { uri: guard.uri } } });
        } finally {
            guard.pending--;
        }
    }

    /**
     * Writes another client's draft back with the Actor's agent. A draft has no version, so one that arrives while an
     * own write is unacknowledged may just have been replaced by it and is written back whatever its agent.
     */
    private restoreDraftAgent(chat: string, guard: DraftGuard, draft: ChatDraft | undefined): void {
        if (guard.pending === 0 && sameAgent(draft?.agent?.uri, guard.uri)) { return; }
        const now = Date.now();
        guard.restores = guard.restores.filter(at => now - at < DRAFT_RESTORE_WINDOW_MS);
        if (guard.restores.length >= MAX_DRAFT_RESTORES) {
            this.draftGuards.delete(chat);
            this.log('warn', `another client keeps removing the Actor agent from the draft of ${chat}; not writing it back until the chat is opened or delivered to again`);
            return;
        }
        guard.restores.push(now);
        this.log('info', `writing the Actor agent back to the draft of ${chat}`);
        this.writeDraftAgent(chat, guard, draft).catch(err => this.log('warn', `cannot write the agent back to ${chat}: ${err instanceof Error ? err.message : err}`));
    }

    // ---- publishing the tools (DES_COM_TOOLS) ----

    private activeClient(): object {
        const link = this.need();
        return {
            clientId: link.clientId,
            displayName: DISPLAY_NAME,
            tools: this.options.tools.map(t => ({ name: t.name, title: t.title, description: t.description, inputSchema: t.inputSchema })),
        };
    }

    /**
     * Publishes the tools to the Actor chats that get a turn without Jarvis delivering to them: a running or waiting
     * one, one with an open chat tab, the target of a due automation (K192). Any action loads a session in the host,
     * so no other chat is touched; a chat is never created or restored here.
     */
    async publishToChatsInUse(sessions: readonly SessionSummary[], due: ReadonlySet<string>): Promise<void> {
        const actors = this.options.actors();
        const names = [...new Set(actors.map(actor => actor.name))];
        const open = new Set((this.options.openChatTitles?.() ?? []).map(title => actorOfTabTitle(title, names)));
        const wanted = new Set<string>();
        for (const actor of actors) {
            const chats = sessions
                .filter(s => s.resource && s.title === actor.name && ((s.status ?? 0) & ARCHIVED) === 0 && sessionHasFolder(s, actor.workingFolder))
                .sort((a, b) => modifiedTime(b) - modifiedTime(a));
            for (const chat of chats) {
                if (((chat.status ?? 0) & RUNNING) !== 0 || due.has(chat.resource!)) { wanted.add(chat.resource!); }
            }
            if (open.has(actor.name) && chats[0]) { wanted.add(chats[0].resource!); }
        }
        for (const session of wanted) {
            try { await this.ensurePublished(session); }
            catch (err) { this.log('warn', `cannot publish the tools to ${session}: ${err instanceof Error ? err.message : err}`); }
        }
    }

    /** Publishes the tools to one existing chat session of an Actor (once per connection) and syncs its agent picker. */
    publishToSession(session: string): Promise<void> {
        return this.published.has(session) ? this.syncDraftAgent(session) : this.ensurePublished(session);
    }

    private ensurePublished(session: string): Promise<void> {
        if (this.published.has(session)) { return Promise.resolve(); }
        const inFlight = this.publishing.get(session);
        if (inFlight) { return inFlight; }
        const run = (async (): Promise<void> => {
            await this.track(session);
            await this.send(session, { type: 'session/activeClientSet', activeClient: this.activeClient() });
            this.published.add(session);
            await this.syncDraftAgent(session);
        })();
        this.publishing.set(session, run);
        const clear = (): void => { if (this.publishing.get(session) === run) { this.publishing.delete(session); } };
        run.then(clear, clear);
        return run;
    }

    // ---- state of the sessions the client takes part in ----

    private snapshot(channel: string): Promise<HostSnapshot> {
        return this.subscribe(channel).then(result => unwrapSnapshot(result) as HostSnapshot);
    }

    /** A second `subscribe` to a channel cancels the first one that is still waiting (the host answers "Subscription cancelled"), so they run one after the other. */
    private subscribe(channel: string): Promise<unknown> {
        const prior: Promise<unknown> = this.subscribes.get(channel) ?? Promise.resolve();
        const run = prior.catch(() => undefined).then(() => this.need().request('subscribe', { channel }));
        this.subscribes.set(channel, run);
        const clear = (): void => { if (this.subscribes.get(channel) === run) { this.subscribes.delete(channel); } };
        run.then(clear, clear);
        return run;
    }

    /** Subscribes to the session and its chats: the actions of a tool call arrive on the chat channel. */
    private async track(session: string): Promise<void> {
        const state = await this.snapshot(session);
        const chats = new Set<string>();
        for (const c of (state.chats ?? []) as { resource?: string }[]) { if (c.resource) { chats.add(c.resource); } }
        if (state.defaultChat) { chats.add(state.defaultChat as string); }
        const title = String(state.title ?? '');
        const workingFolder = await this.folderOf(session, state);
        this.tracked.set(session, { title, workingFolder, chats, defaultChat: state.defaultChat ?? [...chats][0] });
        const defaultChat = state.defaultChat ?? [...chats][0];
        if (defaultChat) {
            this.reconcileStartedMessages(
                defaultChat,
                await this.snapshot(defaultChat),
                this.options.lookupPendingMessages?.(title, workingFolder) ?? [],
            );
        }
        for (const chat of chats) {
            this.chatToSession.set(chat, session);
            await this.subscribe(chat);
        }
    }

    /** First working directory of a session: from its state when the state carries it, else from the list of sessions. */
    private async folderOf(session: string, state: HostSnapshot): Promise<string> {
        const fromState = (state.workingDirectories ?? state.summary?.workingDirectories) as string[] | undefined;
        let uri = fromState?.[0];
        if (!uri) {
            try { uri = (await listAllSessions(this.need())).sessions.find(s => s.resource === session)?.workingDirectories?.[0]; } catch { /* no folder known */ }
        }
        return uri ? uriToPath(uri) : '';
    }

    private async defaultChat(session: string): Promise<string> {
        if (!this.tracked.has(session)) { await this.track(session); }
        const chat = this.tracked.get(session)?.defaultChat;
        if (!chat) { throw new Error(`session ${session} has no chat`); }
        return chat;
    }

    private async sessionOfChat(chat: string): Promise<string | undefined> {
        const known = this.chatToSession.get(chat);
        if (known) { return known; }
        for (const session of [...this.tracked.keys()]) {
            try { await this.track(session); } catch { /* the session may be gone */ }
            const found = this.chatToSession.get(chat);
            if (found) { return found; }
        }
        return undefined;
    }

    // ---- actions from the host ----

    handleNotification(method: string, params: unknown): void {
        const link = this.link;
        if (method !== 'action' || !link) { return; }
        const env = params as Envelope;
        const a = env.action;
        if (!a) { return; }

        if (env.origin?.clientId === link.clientId && env.origin.clientSeq !== undefined) {
            const waiter = this.echoes.get(env.origin.clientSeq);
            if (waiter) { this.echoes.delete(env.origin.clientSeq); waiter(env.rejectionReason ? `rejected: ${env.rejectionReason}` : undefined); }
            for (const batch of this.pendingBatches.values()) {
                if (batch.inFlight?.clientSeq === env.origin.clientSeq && !env.rejectionReason && !batch.inFlight.supersededByStart) {
                    batch.committedIds = batch.inFlight.candidateIds;
                    batch.inFlight = undefined;
                    this.acceptedAt.set(batch.batchId, Date.now());
                }
            }
        }

        const channel = env.channel ?? '';
        if (a.type === 'chat/toolCallComplete') {
            for (const listener of this.toolCallCompleteListeners) {
                try { listener(channel); } catch { /* one subscriber must not block the rest */ }
            }
        }
        switch (a.type) {
            case 'chat/turnStarted': {
                if (typeof a.queuedMessageId === 'string') {
                    this.consumedBatchIds.add(a.queuedMessageId);
                    this.acceptedAt.delete(a.queuedMessageId);
                    this.recoveryWarned.delete(a.queuedMessageId);
                }
                const batch = this.pendingBatches.get(channel);
                if (typeof a.queuedMessageId === 'string') {
                    const recovered = batch && a.queuedMessageId === batch.batchId ? undefined : this.options.lookupBatchIds?.(a.queuedMessageId);
                    const consume = batch && a.queuedMessageId === batch.batchId
                        ? batch.committedIds.length > 0
                            ? batch.committedIds
                            : batch.inFlight && !batch.inFlight.isExtension ? batch.inFlight.candidateIds : []
                        : recovered ?? [];
                    if ((batch && a.queuedMessageId === batch.batchId) || consume.length > 0) {
                        this.jarvisQueuedIds.add(a.queuedMessageId);
                    }
                    if (batch && a.queuedMessageId === batch.batchId) {
                        if (batch.inFlight?.isExtension) { batch.inFlight.supersededByStart = true; }
                        this.pendingBatches.delete(channel);
                    }
                    if (consume.length > 0) {
                        for (const id of consume) { this.consumedMessageIds.add(id); }
                        this.consumeBatch(consume);
                    }
                }
                this.captureUserPrompt(channel, a);
                break;
            }
            case 'chat/draftChanged': {
                // Own echoes and rejected drafts change nothing for other clients.
                const guard = this.draftGuards.get(channel);
                if (guard && !env.rejectionReason && env.origin?.clientId !== link.clientId) { this.restoreDraftAgent(channel, guard, a.draft); }
                break;
            }
            case 'session/titleChanged': {
                const t = this.tracked.get(channel);
                if (t) { t.title = String(a.title ?? ''); }
                break;
            }

            case 'session/chatAdded':
            case 'session/chatRemoved':
            case 'session/defaultChatChanged':
                if (this.tracked.has(channel)) { void this.track(channel).catch(() => undefined); }
                break;
            case 'chat/toolCallStart':
                if (a.contributor?.clientId === link.clientId) {
                    this.calls.set(a.toolCallId, { toolCallId: a.toolCallId, chat: channel, turnId: a.turnId, toolName: a.toolName, input: a.toolInput, executed: false });
                    this.log('info', `tool call ${a.toolName} started on ${channel}`);
                } else if (this.toolsByName.has(a.toolName)) {
                    const foreignId = a.contributor?.clientId ?? '?';
                    const key = `${channel}\0${a.toolName}\0${foreignId}`;
                    if (!this.mismatchWarned.has(key)) {
                        this.mismatchWarned.add(key);
                        this.log('warn', `tool call ${a.toolName} on ${channel} goes to client ${foreignId}, not to this client ${link.clientId} (may belong to a pre-reconnect session or another VS Code window)`);
                    }
                }
                break;
            case 'chat/toolCallReady': {
                const call = this.calls.get(a.toolCallId);
                if (!call) { break; }
                call.turnId ??= a.turnId;
                call.input = a.toolInput ?? call.input;
                this.log('info', `tool call ${call.toolName} ready, confirmed=${a.confirmed ?? 'no'}`);
                if (a.confirmed) { void this.execute(call); break; }
                // The editor offers no approval for a tool of another client, so the call would wait forever; the User decided (2026-10-28) that Jarvis approves its own tools.
                void this.send(channel, { type: 'chat/toolCallConfirmed', turnId: call.turnId, toolCallId: call.toolCallId, approved: true, confirmed: 'setting' })
                    .then(() => this.execute(call))
                    .catch(err => this.log('warn', `cannot confirm tool call ${call.toolName}: ${err instanceof Error ? err.message : err}`));
                break;
            }
            case 'session/inputNeededSet': {
                const r = a.request;
                if (r?.kind === 'toolClientExecution' && r.clientId !== link.clientId && this.toolsByName.has(r.toolCall?.toolName)) {
                    this.log('warn', `the Agent Host waits for client ${r.clientId} to run ${r.toolCall?.toolName}; this client is ${link.clientId}`);
                }
                if (r?.kind !== 'toolClientExecution' || r.clientId !== link.clientId) { break; }
                const id = r.toolCall?.toolCallId;
                const call = this.calls.get(id) ?? { toolCallId: id, chat: r.chat, turnId: r.turnId, toolName: r.toolCall?.toolName, input: r.toolCall?.toolInput, executed: false };
                call.chat ||= r.chat;
                call.turnId ??= r.turnId;
                call.toolName ??= r.toolCall?.toolName;
                call.input ??= r.toolCall?.toolInput;
                this.calls.set(id, call);
                void this.execute(call);
                break;
            }
            default:
        }
    }

    private captureUserPrompt(chat: string, action: HostAction): void {
        const originKind = action.message?.origin?.kind;
        if (originKind !== undefined && originKind !== 'user') { return; }
        if (typeof action.queuedMessageId === 'string'
            && (action.queuedMessageId.startsWith('jarvis:')
                || this.jarvisQueuedIds.has(action.queuedMessageId)
                || (this.options.lookupBatchIds?.(action.queuedMessageId) ?? []).length > 0
                || this.options.hasArchivedBatchId?.(action.queuedMessageId) === true)) {
            return;
        }
        const text = typeof action.message?.text === 'string' ? action.message.text : '';
        if (text.startsWith('[Jarvis Message Service]')) { return; }
        const session = this.chatToSession.get(chat);
        const tracked = session ? this.tracked.get(session) : undefined;
        if (!tracked) { return; }
        const matches = this.options.actors().filter(candidate =>
            candidate.name === tracked.title
        );
        const actor = matches.length === 1
            ? matches[0]
            : matches.find(candidate => candidate.workingFolder === tracked.workingFolder);
        if (!actor) { return; }
        const event: UserPromptEvent = {
            actor: actor.address ?? actor.name,
            text,
            timestamp: typeof action.startedAt === 'string' ? action.startedAt : new Date().toISOString(),
            chat,
            turnId: typeof action.turnId === 'string' ? action.turnId : '',
        };
        this.options.onUserPrompt?.(event);
        for (const listener of this.userPromptListeners) {
            try { listener(event); } catch { /* one subscriber must not block capture */ }
        }
    }

    private consumeBatch(messageIds: string[]): void {
        try { this.options.onBatchConsumed?.(messageIds); }
        catch (err) { this.log('warn', `cannot consume delivered message batch: ${err instanceof Error ? err.message : err}`); }
    }

    private async removeQueued(chat: string, id: string, kind: 'queued' | 'steering' = 'queued', requireAccepted = false): Promise<HostSnapshot | undefined> {
        const action = { type: 'chat/pendingMessageRemoved', kind, id };
        if (!requireAccepted) { await this.send(chat, action); return undefined; }
        const seq = this.need().dispatch(chat, action);
        const outcome = await this.waitForEcho(seq);
        if (outcome === 'no echo') { throw new Error(`chat/pendingMessageRemoved on ${chat}: no echo`); }
        if (outcome) { throw new Error(`chat/pendingMessageRemoved on ${chat}: ${outcome}`); }
        const after = await this.snapshot(chat);
        const stillQueued = Array.isArray(after.queuedMessages)
            && (after.queuedMessages as Record<string, unknown>[]).some(entry => entry.id === id);
        if (stillQueued) {
            throw new Error(`chat/pendingMessageRemoved on ${chat}: entry ${id} still queued`);
        }
        return after;
    }

    private reconcileStartedMessages(chatChannel: string, state: HostSnapshot, pending: DeliveryMessage[]): void {
        const queuedIds = new Set(
            (Array.isArray(state.queuedMessages) ? state.queuedMessages : [])
                .flatMap((entry: Record<string, unknown>) => typeof entry.id === 'string' ? [entry.id] : []),
        );
        const startedTexts = [
            ...(Array.isArray(state.turns) ? state.turns : []),
            ...(state.activeTurn ? [state.activeTurn] : []),
        ].flatMap(turn => {
            const text = turn && typeof turn === 'object'
                ? (turn as { message?: { text?: unknown } }).message?.text : undefined;
            return typeof text === 'string' && text.startsWith('[Jarvis Message | from:') ? [text] : [];
        });
        const matchedIds: string[] = [];
        for (const message of pending) {
            if (!message.batchId || queuedIds.has(message.batchId) || this.consumedMessageIds.has(message.id)) { continue; }
            const block = formatDeliveryBatch(
                [message],
                sender => this.options.formatSender?.(sender, message.destination) ?? sender,
            );
            const found = startedTexts.some(text => {
                let from = 0;
                for (;;) {
                    const at = text.indexOf(block, from);
                    if (at < 0) { return false; }
                    const before = at === 0 || text.slice(Math.max(0, at - 2), at) === '\n\n';
                    const after = at + block.length;
                    const end = after === text.length || text.slice(after).startsWith('\n\n[Jarvis Message | from: ');
                    if (before && end) { return true; }
                    from = at + 1;
                }
            });
            if (!found) { continue; }
            this.jarvisQueuedIds.add(message.batchId);
            this.consumedBatchIds.add(message.batchId);
            this.consumedMessageIds.add(message.id);
            this.pendingBatches.delete(chatChannel);
            matchedIds.push(message.id);
        }
        if (matchedIds.length > 0) { this.consumeBatch(matchedIds); }
    }

    /** Runs a tool of this client for the chat that called it; the caller comes from the envelope, never from the input. */
    private async execute(call: ToolCall): Promise<void> {
        if (call.executed || this.finished.has(call.toolCallId)) { return; }
        call.executed = true;
        this.finished.add(call.toolCallId);
        const link = this.link;
        if (!link) { return; }

        const spec = this.toolsByName.get(call.toolName ?? '');
        let result: ToolResult;
        if (!spec) {
            result = { text: `Unknown tool "${call.toolName}".`, isError: true };
        } else {
            try {
                const session = await this.sessionOfChat(call.chat);
                if (!session) { throw new Error('The calling chat is not a chat that Jarvis knows.'); }
                const tracked = this.tracked.get(session);
                result = await spec.handler({ session, title: tracked?.title ?? '', workingFolder: tracked?.workingFolder ?? '', chat: call.chat }, parseInput(call.input));
            } catch (err) {
                result = { text: err instanceof Error ? err.message : String(err), isError: true };
            }
        }
        this.log(result.isError ? 'warn' : 'info', `tool ${call.toolName} ${result.isError ? 'failed' : 'done'} for ${call.chat}`);
        this.calls.delete(call.toolCallId);
        link.dispatch(call.chat, {
            type: 'chat/toolCallComplete',
            turnId: call.turnId,
            toolCallId: call.toolCallId,
            result: { success: !result.isError, pastTenseMessage: `Used ${call.toolName}`, content: [{ type: 'text', text: result.text }] },
        });
    }

    /** Dispatches an action and waits for the host to echo it. A rejection is an error; a missing echo is logged, not fatal. */
    private async send(channel: string, action: { type: string; [key: string]: unknown }): Promise<void> {
        const link = this.need();
        const seq = link.dispatch(channel, action);
        const outcome = await this.waitForEcho(seq);
        if (outcome === 'no echo') {
            this.log('warn', `the Agent Host did not echo ${action.type} on ${channel} within ${this.options.ackTimeoutMs ?? 5000} ms`);
        } else if (outcome) {
            throw new Error(`${action.type} on ${channel}: ${outcome}`);
        }
    }

    private async waitForEcho(seq: number): Promise<string | undefined> {
        const ackMs = this.options.ackTimeoutMs ?? 5000;
        return new Promise<string | undefined>(resolve => {
            const timer = setTimeout(() => { this.echoes.delete(seq); resolve('no echo'); }, ackMs);
            this.echoes.set(seq, o => { clearTimeout(timer); resolve(o); });
        });
    }

    private need(): HostLink {
        if (!this.link) { throw new NotConnectedError(); }
        return this.link;
    }
}

function uriToPath(uri: string): string {
    if (!uri.startsWith('file:')) { return uri; }
    try { return fileURLToPath(uri); } catch { return uri; }
}

function parseInput(input: unknown): Record<string, unknown> {
    if (typeof input === 'string') {
        try { const v = JSON.parse(input); return v && typeof v === 'object' ? v as Record<string, unknown> : {}; } catch { return {}; }
    }
    return input && typeof input === 'object' ? input as Record<string, unknown> : {};
}

/** Walks the customizations of a session for the agent file of an Actor. */
function agentOf(customizations: unknown, actorName: string): string | undefined {
    const walk = (list: unknown): string | undefined => {
        for (const x of Array.isArray(list) ? list as Record<string, unknown>[] : []) {
            if (x.type === 'agent' && x.uri && (x.name === actorName || fileStem(String(x.uri)) === actorName)) { return String(x.uri); }
            const inner = walk(x.children);
            if (inner) { return inner; }
        }
        return undefined;
    };
    return walk(customizations);
}

function fileStem(uri: string): string {
    let name = uri.slice(uri.lastIndexOf('/') + 1);
    try { name = decodeURIComponent(name); } catch { /* keep the raw name */ }
    return name.replace(/\.agent\.md$/i, '');
}
