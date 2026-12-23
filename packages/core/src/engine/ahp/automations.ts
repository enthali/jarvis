import { randomUUID } from 'crypto';
import { folderKey, unwrapSnapshot, type AhpLog, type HostLink } from './protocol';

export const AUTOMATIONS_CHANNEL = 'ahp-automations://';
export type JarvisAutomationKind = 'reminder' | 'heartbeat';

export interface JarvisAutomationTarget {
    actor: string;
    session: string;
    chat: string;
    provider: string;
    workingDirectories: string[];
}

export interface ScheduleAutomationRequest {
    kind: JarvisAutomationKind;
    title: string;
    text: string;
    target: JarvisAutomationTarget;
    runAt: string;
    enabled?: boolean;
    id?: string;
    resource?: string;
    creationId?: string;
    meta?: Record<string, unknown>;
}

export interface JarvisAutomationEntry {
    resource: string;
    id: string;
    kind: JarvisAutomationKind;
    workspace?: string;
    title: string;
    text: string;
    rawText: string;
    actor: string;
    session: string;
    chat: string;
    provider: string;
    workingDirectories: string[];
    runAt: string;
    nextRunAt?: string;
    createdAt?: string;
    enabled: boolean;
    lastRunStatus?: string;
    lastRunCompletedAt?: string;
    meta: Record<string, unknown>;
}

export interface AhpAutomationsPort {
    isAvailable(): boolean;
    unavailableReason(): string | undefined;
    list(filter?: { kind?: JarvisAutomationKind; actor?: string; session?: string }): JarvisAutomationEntry[];
    schedule(req: ScheduleAutomationRequest): Promise<JarvisAutomationEntry>;
    update(resourceOrId: string, changes: {
        enabled?: boolean;
        triggers?: Array<{ id: string; kind: 'oneTime'; runAt: string }>;
        _meta?: Record<string, unknown>;
    }): Promise<JarvisAutomationEntry>;
    remove(resourceOrId: string): Promise<boolean>;
    onChanged(listener: (entries: JarvisAutomationEntry[]) => void): () => void;
    onCompleted(listener: (entry: JarvisAutomationEntry) => void): () => void;
}

export function canonicalWorkspaceKey(workingFolder: string): string {
    return folderKey(workingFolder);
}

export function isScheduledHeartbeat(entry: JarvisAutomationEntry): boolean {
    return entry.kind === 'heartbeat'
        && entry.meta['jarvis.runNow'] !== true
        && entry.meta['jarvis.tombstone'] !== true;
}

type RawAutomation = {
    resource?: unknown;
    definition?: {
        title?: unknown;
        message?: { text?: unknown };
        session?: { provider?: unknown; workingDirectories?: unknown };
        enabled?: unknown;
        triggers?: Array<{ kind?: unknown; runAt?: unknown }>;
        _meta?: unknown;
    };
    runs?: Array<{ lifecycle?: { status?: unknown; completedAt?: unknown } }>;
    nextRunAt?: unknown;
    createdAt?: unknown;
    _meta?: unknown;
};

type PendingWrite = {
    resource: string;
    expectedType: 'automation/set' | 'automation/removed';
    matches?: (entry: JarvisAutomationEntry) => boolean;
    resolve: (entry: JarvisAutomationEntry | boolean) => void;
    reject: (error: Error) => void;
    timer: NodeJS.Timeout;
};

function object(value: unknown): Record<string, unknown> {
    return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

export function withPreamble(kind: JarvisAutomationKind, text: string): string {
    const prefix = kind === 'reminder' ? '[Jarvis Reminder] ' : '[Jarvis Heartbeat] ';
    return text.startsWith(prefix) ? text : prefix + text;
}

export function parseAutomationEntry(raw: unknown): JarvisAutomationEntry | undefined {
    const value = raw as RawAutomation | undefined;
    const definition = value?.definition;
    const meta = object(definition?._meta ?? value?._meta);
    const kind = meta['jarvis.kind'];
    const resource = typeof value?.resource === 'string' ? value.resource : undefined;
    const actor = typeof meta['jarvis.actor'] === 'string' ? meta['jarvis.actor'] as string : undefined;
    const scheduledChat = object(meta['vscode.scheduledChat']);
    const conversation = object(scheduledChat.conversation);
    const session = typeof conversation.session === 'string' ? conversation.session : undefined;
    const chat = typeof conversation.chat === 'string' ? conversation.chat : undefined;
    const rawText = typeof definition?.message?.text === 'string' ? definition.message.text : undefined;
    if ((kind !== 'reminder' && kind !== 'heartbeat') || !resource || !actor || !session || !chat || rawText === undefined) {
        return undefined;
    }

    const trigger = definition?.triggers?.find(item => item.kind === 'oneTime');
    const runAt = typeof trigger?.runAt === 'string' ? trigger.runAt : '';
    const provider = typeof definition?.session?.provider === 'string'
        ? definition.session.provider
        : session.split(':')[0];
    const workingDirectories = Array.isArray(definition?.session?.workingDirectories)
        ? definition.session.workingDirectories.filter((item): item is string => typeof item === 'string')
        : [];
    const completed = [...(value?.runs ?? [])]
        .reverse()
        .find(run => typeof run.lifecycle?.status === 'string');
    const lifecycle = completed?.lifecycle;
    const prefix = kind === 'reminder' ? '[Jarvis Reminder] ' : '[Jarvis Heartbeat] ';
    return {
        resource,
        id: typeof meta['jarvis.id'] === 'string'
            ? meta['jarvis.id'] as string
            : resource.replace(/^.*scheduled-chat-/, ''),
        kind,
        workspace: typeof meta['jarvis.workspace'] === 'string' ? meta['jarvis.workspace'] as string : undefined,
        title: typeof definition?.title === 'string' ? definition.title : '',
        text: rawText.startsWith(prefix) ? rawText.slice(prefix.length) : rawText,
        rawText,
        actor,
        session,
        chat,
        provider,
        workingDirectories,
        runAt,
        nextRunAt: typeof value?.nextRunAt === 'string' ? value.nextRunAt : undefined,
        createdAt: typeof value?.createdAt === 'string' ? value.createdAt : undefined,
        enabled: definition?.enabled !== false,
        lastRunStatus: typeof lifecycle?.status === 'string' ? lifecycle.status : undefined,
        lastRunCompletedAt: typeof lifecycle?.completedAt === 'string' ? lifecycle.completedAt : undefined,
        meta,
    };
}

function hasCompletedRun(raw: unknown): boolean {
    const value = raw as RawAutomation | undefined;
    return (value?.runs ?? []).some(run => run.lifecycle?.status === 'completed');
}

export class AhpAutomationsAdapter implements AhpAutomationsPort {
    private link: HostLink | undefined;
    private reason = 'not connected to the Agent Host';
    private readonly entries = new Map<string, JarvisAutomationEntry>();
    private readonly completed = new Set<string>();
    private readonly pendingCompleted = new Map<string, JarvisAutomationEntry>();
    private readonly pendingWrites = new Map<number, PendingWrite>();
    private readonly changedListeners = new Set<(entries: JarvisAutomationEntry[]) => void>();
    private readonly completedListeners = new Set<(entry: JarvisAutomationEntry) => void>();
    private readonly listenerCompleted = new WeakMap<
        (entry: JarvisAutomationEntry) => void,
        Set<string>
    >();
    private readonly workspaceKey?: string;

    constructor(
        private readonly log: AhpLog,
        workspace?: string,
        private readonly ackTimeoutMs = 5000,
        private readonly resolveAgent?: (session: string, actor: string) => Promise<string | undefined>,
    ) {
        this.workspaceKey = workspace ? canonicalWorkspaceKey(workspace) : undefined;
    }

    async attach(link: HostLink): Promise<void> {
        this.resetCompletionTracking();
        this.link = link;
        this.reason = 'AHP automations subscription pending';
        this.entries.clear();
        try {
            const snapshot = unwrapSnapshot(await link.request('subscribe', { channel: AUTOMATIONS_CHANNEL }));
            const rawEntries = Array.isArray(snapshot.entries) ? snapshot.entries : [];
            const completed: JarvisAutomationEntry[] = [];
            for (const raw of rawEntries) {
                const entry = parseAutomationEntry(raw);
                if (!entry || !this.belongsToWorkspace(entry)) { continue; }
                this.entries.set(entry.resource, entry);
                if (hasCompletedRun(raw)) { completed.push(entry); }
            }
            this.reason = '';
            this.notifyChanged();
            for (const entry of completed) { this.notifyCompleted(entry); }
        } catch (error) {
            this.reason = error instanceof Error ? error.message : String(error);
            this.log('warn', `AHP automations unavailable: ${this.reason}`);
        }
    }

    detach(): void {
        this.resetCompletionTracking();
        this.link = undefined;
        this.reason = 'not connected to the Agent Host';
        this.entries.clear();
        for (const [seq, pending] of [...this.pendingWrites]) {
            clearTimeout(pending.timer);
            this.pendingWrites.delete(seq);
            pending.reject(new Error('AHP automations write failed: connection lost'));
        }
        this.notifyChanged();
    }

    handleNotification(method: string, params: unknown): void {
        if (method !== 'action') { return; }
        const envelope = object(params);
        if (typeof envelope.rejectionReason === 'string' && this.link) {
            const origin = object(envelope.origin);
            const seq = origin.clientSeq;
            if (origin.clientId === this.link.clientId && typeof seq === 'number') {
                const pending = this.pendingWrites.get(seq);
                if (pending) {
                    clearTimeout(pending.timer);
                    this.pendingWrites.delete(seq);
                    pending.reject(new Error(`AHP automation action rejected: ${envelope.rejectionReason}`));
                }
            }
            return;
        }
        if (envelope.channel !== AUTOMATIONS_CHANNEL) { return; }
        const action = object(envelope.action);
        if (action.type === 'automation/set') {
            const entry = parseAutomationEntry(action.automation);
            if (!entry || !this.belongsToWorkspace(entry)) { return; }
            this.entries.set(entry.resource, entry);
            this.resolveWrite('automation/set', entry.resource, entry);
            this.notifyChanged();
            if (hasCompletedRun(action.automation)) { this.notifyCompleted(entry); }
        } else if (action.type === 'automation/removed' && typeof action.resource === 'string') {
            const owned = this.entries.has(action.resource);
            this.entries.delete(action.resource);
            this.completed.delete(action.resource);
            this.pendingCompleted.delete(action.resource);
            if (owned) { this.notifyChanged(); }
            this.resolveWrite('automation/removed', action.resource, true);
        }
    }

    isAvailable(): boolean { return !!this.link && this.reason === ''; }

    unavailableReason(): string | undefined { return this.reason || undefined; }

    list(filter: { kind?: JarvisAutomationKind; actor?: string; session?: string } = {}): JarvisAutomationEntry[] {
        if (!this.isAvailable()) { return []; }
        return [...this.entries.values()]
            .filter(entry => this.belongsToWorkspace(entry)
                && (!filter.kind || entry.kind === filter.kind)
                && (!filter.actor || entry.actor === filter.actor)
                && (!filter.session || entry.session === filter.session));
    }

    async schedule(req: ScheduleAutomationRequest): Promise<JarvisAutomationEntry> {
        this.requireAvailable();
        if (!this.workspaceKey) { throw new Error('AHP automations unavailable: no workspace owns this window'); }
        const id = req.id ?? randomUUID();
        const creationId = req.creationId ?? id;
        const resource = req.resource ?? `ahp-automation:/scheduled-chat-${randomUUID()}`;
        const rawText = withPreamble(req.kind, req.text);
        let agent: string | undefined;
        if (this.resolveAgent) {
            try { agent = await this.resolveAgent(req.target.session, req.target.actor); } catch { agent = undefined; }
            if (!agent) {
                this.log('warn', `the Agent Host lists no agent for Actor "${req.target.actor}"; the automation goes to ${req.target.session} without an agent. The agent file needs a description in its front matter.`);
            }
        }
        const meta = {
            ...req.meta,
            'vscode.automationCreationId': creationId,
            'vscode.scheduledChat': {
                conversation: { session: req.target.session, chat: req.target.chat },
            },
            'jarvis.kind': req.kind,
            'jarvis.actor': req.target.actor,
            'jarvis.id': id,
            ...(this.workspaceKey ? { 'jarvis.workspace': this.workspaceKey } : {}),
        };
        const automation = {
            resource,
            definition: {
                title: req.title,
                message: { text: rawText, origin: { kind: 'automation' }, ...(agent ? { agent: { uri: agent } } : {}) },
                session: {
                    provider: req.target.provider,
                    workingDirectories: req.target.workingDirectories,
                },
                enabled: req.enabled ?? true,
                triggers: [{ id: 'once', kind: 'oneTime', runAt: req.runAt }],
                _meta: meta,
            },
        };
        return this.sendAction(entryResourcePending(resource), {
            type: 'automation/createRequested',
            resource,
            definition: automation.definition,
        });
    }

    async update(
        resourceOrId: string,
        changes: {
            enabled?: boolean;
            triggers?: Array<{ id: string; kind: 'oneTime'; runAt: string }>;
            _meta?: Record<string, unknown>;
        }
    ): Promise<JarvisAutomationEntry> {
        this.requireAvailable();
        const entry = this.findOwnedEntry(resourceOrId);
        if (!entry) { throw new Error(`Automation not found: ${resourceOrId}`); }
        const update = { ...changes };
        if (changes._meta) {
            update._meta = {
                ...changes._meta,
                'vscode.scheduledChat': entry.meta['vscode.scheduledChat'],
            };
        }
        return this.sendAction({
            ...entryResourcePending(entry.resource),
            matches: matchesUpdateChanges(update),
        }, {
            type: 'automation/updateRequested',
            resource: entry.resource,
            changes: update,
        });
    }

    async remove(resourceOrId: string): Promise<boolean> {
        this.requireAvailable();
        const entry = this.findOwnedEntry(resourceOrId);
        if (!entry) { return false; }
        return this.sendAction<boolean>(removedResourcePending(entry.resource), {
            type: 'automation/removed',
            resource: entry.resource,
        });
    }

    onChanged(listener: (entries: JarvisAutomationEntry[]) => void): () => void {
        this.changedListeners.add(listener);
        return () => this.changedListeners.delete(listener);
    }

    onCompleted(listener: (entry: JarvisAutomationEntry) => void): () => void {
        this.completedListeners.add(listener);
        for (const entry of this.pendingCompleted.values()) {
            this.deliverCompleted(listener, entry);
        }
        return () => this.completedListeners.delete(listener);
    }

    private requireAvailable(): void {
        if (!this.isAvailable()) {
            throw new Error(`AHP automations unavailable: ${this.unavailableReason()}`);
        }
    }

    private notifyChanged(): void {
        const entries = [...this.entries.values()].filter(entry => this.belongsToWorkspace(entry));
        for (const listener of this.changedListeners) {
            try { listener(entries); } catch { /* one listener must not block the rest */ }
        }
    }

    private notifyCompleted(entry: JarvisAutomationEntry): void {
        if (this.completed.has(entry.resource)) { return; }
        this.completed.add(entry.resource);
        this.pendingCompleted.set(entry.resource, entry);
        for (const listener of this.completedListeners) {
            this.deliverCompleted(listener, entry);
        }
    }

    private deliverCompleted(
        listener: (entry: JarvisAutomationEntry) => void,
        entry: JarvisAutomationEntry
    ): void {
        const delivered = this.listenerCompleted.get(listener) ?? new Set<string>();
        if (delivered.has(entry.resource)) { return; }
        delivered.add(entry.resource);
        this.listenerCompleted.set(listener, delivered);
        try { listener(entry); } catch { /* one listener must not block the rest */ }
    }

    private belongsToWorkspace(entry: JarvisAutomationEntry): boolean {
        if (!this.workspaceKey) { return false; }
        if (entry.workspace) { return canonicalWorkspaceKey(entry.workspace) === this.workspaceKey; }
        return entry.workingDirectories.some(folder => canonicalWorkspaceKey(folder) === this.workspaceKey);
    }

    private findOwnedEntry(resourceOrId: string): JarvisAutomationEntry | undefined {
        const entry = this.entries.get(resourceOrId)
            ?? [...this.entries.values()].find(item => item.id === resourceOrId);
        return entry && this.belongsToWorkspace(entry) ? entry : undefined;
    }

    private sendAction<T extends JarvisAutomationEntry | boolean>(
        pending: Pick<PendingWrite, 'resource' | 'expectedType' | 'matches'>,
        action: object
    ): Promise<T> {
        const link = this.link;
        if (!link) { return Promise.reject(new Error('AHP automations unavailable: not connected to the Agent Host')); }
        const dispatch = link.dispatch.bind(link);
        return new Promise((resolve, reject) => {
            let clientSeq = -1;
            const pendingWrite: PendingWrite = {
                ...pending,
                timer: setTimeout(() => {
                    this.pendingWrites.delete(clientSeq);
                    reject(new Error('AHP automation action was not acknowledged within the timeout'));
                }, this.ackTimeoutMs),
                resolve: value => resolve(value as T),
                reject,
            };
            clientSeq = dispatch(AUTOMATIONS_CHANNEL, action);
            this.pendingWrites.set(clientSeq, pendingWrite);
        });
    }

    private resolveWrite(
        expectedType: PendingWrite['expectedType'],
        resource: string,
        value: JarvisAutomationEntry | boolean
    ): void {
        for (const [seq, pending] of this.pendingWrites) {
            if (pending.expectedType !== expectedType || pending.resource !== resource) { continue; }
            if (expectedType === 'automation/set'
                && pending.matches
                && !pending.matches(value as JarvisAutomationEntry)) {
                continue;
            }
            clearTimeout(pending.timer);
            this.pendingWrites.delete(seq);
            pending.resolve(value);
            return;
        }
    }

    private resetCompletionTracking(): void {
        this.completed.clear();
        this.pendingCompleted.clear();
        for (const listener of this.completedListeners) {
            this.listenerCompleted.set(listener, new Set<string>());
        }
    }
}

function entryResourcePending(resource: string): { resource: string; expectedType: 'automation/set' } {
    return { resource, expectedType: 'automation/set' };
}

function removedResourcePending(resource: string): { resource: string; expectedType: 'automation/removed' } {
    return { resource, expectedType: 'automation/removed' };
}

export function matchesUpdateChanges(
    changes: {
        enabled?: boolean;
        triggers?: Array<{ id: string; kind: 'oneTime'; runAt: string }>;
        _meta?: Record<string, unknown>;
    }
): (entry: JarvisAutomationEntry) => boolean {
    return entry => {
        if (changes.enabled !== undefined && entry.enabled !== changes.enabled) { return false; }
        if (changes.triggers?.[0] && entry.runAt !== changes.triggers[0].runAt) { return false; }
        for (const [key, value] of Object.entries(changes._meta ?? {})) {
            if (!key.startsWith('jarvis.')) { continue; }
            if (entry.meta[key] !== value) { return false; }
        }
        return true;
    };
}
