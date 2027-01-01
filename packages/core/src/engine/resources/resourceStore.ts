// Implementation: DES_RES_STORE
// Requirements: REQ_RES_STATE_LOG, REQ_RES_INSTRUCTIONS

import * as fs from 'fs';
import * as path from 'path';
import { randomUUID } from 'crypto';
import * as yaml from 'js-yaml';

export interface ResourceHold {
    actor: string;
    reason?: string;
    acquiredAt: string;
    pendingWakeUpId?: string;
    publishedWakeUpId?: string;
}

export interface ResourceWaiter {
    actor: string;
    reason?: string;
    queuedAt: string;
}

export interface ResourceRecord {
    description: string;
    holder: ResourceHold | null;
    queue: ResourceWaiter[];
}

export interface ResourceState {
    resources: Record<string, ResourceRecord>;
}

export type ResourceOperation = 'acquire' | 'release' | 'list' | 'create' | 'delete' | 'forceRelease' | 'removeFromQueue';

export interface ResourceLogEntry {
    timestamp: string;
    actor: string;
    resource: string;
    operation: ResourceOperation;
    result: string;
    reason?: string;
    position?: number;
    promoted?: string;
}

export interface ResourceMutation {
    status: 'granted' | 'queued' | 'already_owned' | 'already_queued' | 'released' | 'dequeued' | 'not_held' | 'created' | 'deleted' | 'rejected';
    resource: string;
    actor: string;
    reason?: string;
    position?: number;
    holder?: string;
    nextHolder?: string;
    message?: string;
    wakeUpsDelivered?: number;
    wakeUpError?: string;
}

export interface ResourcePromotion {
    resource: string;
    actor: string;
    reason?: string;
    wakeUpId: string;
}

export interface ResourceListEntry {
    name: string;
    description: string;
    holder: ResourceHold | null;
    queue: Array<ResourceWaiter & { position: number }>;
}

interface ResourceStoreOptions {
    statePath: string;
    logsDir: string;
    log?: (line: string) => void;
    now?: () => Date;
    onPromote?: (promotion: ResourcePromotion) => void;
    onRevoke?: (actor: string, wakeUpId: string) => void;
    replaceState?: (source: string, target: string) => void;
}

const EMPTY_STATE = (): ResourceState => ({ resources: {} });

export class ResourceStore {
    private readonly statePath: string;
    private readonly logsDir: string;
    private readonly log: (line: string) => void;
    private readonly now: () => Date;
    private readonly onPromote: ((promotion: ResourcePromotion) => void) | undefined;
    private readonly onRevoke: ResourceStoreOptions['onRevoke'];
    private readonly replaceState: (source: string, target: string) => void;

    constructor(options: ResourceStoreOptions) {
        this.statePath = options.statePath;
        this.logsDir = options.logsDir;
        this.log = options.log ?? (() => undefined);
        this.now = options.now ?? (() => new Date());
        this.onPromote = options.onPromote;
        this.onRevoke = options.onRevoke;
        this.replaceState = options.replaceState ?? ((source, target) => fs.renameSync(source, target));
    }

    names(): string[] {
        return Object.keys(this.readState().resources).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
    }

    list(actor: string): ResourceListEntry[] {
        const state = this.readState();
        const resources = Object.keys(state.resources)
            .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }))
            .map(name => {
                const resource = state.resources[name];
                return {
                    name,
                    description: resource.description,
                    holder: resource.holder ? {
                        actor: resource.holder.actor,
                        ...(resource.holder.reason ? { reason: resource.holder.reason } : {}),
                        acquiredAt: resource.holder.acquiredAt,
                    } : null,
                    queue: resource.queue.map((waiter, index) => ({ ...waiter, position: index + 1 })),
                };
            });
        this.record(actor, '*', 'list', 'ok');
        return resources;
    }

    acquire(actor: string, name: string, reason?: string): ResourceMutation {
        const state = this.readState();
        const resource = state.resources[name];
        if (!resource) { return this.unknown(actor, name, 'acquire', 'Unknown resource'); }
        const trimmedReason = this.reason(reason);
        const timestamp = this.now().toISOString();
        if (!resource.holder) {
            resource.holder = { actor, ...(trimmedReason ? { reason: trimmedReason } : {}), acquiredAt: timestamp };
            this.writeState(state);
            this.record(actor, name, 'acquire', 'granted', { reason: trimmedReason });
            return this.finishResourceMutation(
                { status: 'granted', resource: name, actor, ...(trimmedReason ? { reason: trimmedReason } : {}) },
                this.onPromote,
            );
        }
        if (resource.holder.actor === actor) {
            this.record(actor, name, 'acquire', 'already_owned');
            return this.finishResourceMutation(
                { status: 'already_owned', resource: name, actor, message: `You already own "${name}" — you moron, you own it already.` },
                this.onPromote,
            );
        }
        const queued = resource.queue.findIndex(waiter => waiter.actor === actor);
        if (queued >= 0) {
            const position = queued + 1;
            this.record(actor, name, 'acquire', 'already_queued', { position });
            return this.finishResourceMutation(
                { status: 'already_queued', resource: name, actor, position, holder: resource.holder.actor },
                this.onPromote,
            );
        }
        resource.queue.push({ actor, ...(trimmedReason ? { reason: trimmedReason } : {}), queuedAt: timestamp });
        this.writeState(state);
        const position = resource.queue.length;
        this.record(actor, name, 'acquire', 'queued', { reason: trimmedReason, position });
        return this.finishResourceMutation(
            { status: 'queued', resource: name, actor, ...(trimmedReason ? { reason: trimmedReason } : {}), position, holder: resource.holder.actor },
            this.onPromote,
        );
    }

    release(actor: string, name: string, onPromote?: (promotion: ResourcePromotion) => void): ResourceMutation {
        const state = this.readState();
        const resource = state.resources[name];
        if (!resource) { return this.unknown(actor, name, 'release', 'Unknown resource'); }
        if (resource.holder?.actor === actor) {
            const previous = resource.holder;
            const promoted = this.promoteNext(resource);
            if (promoted) { promoted.pendingWakeUpId = randomUUID(); }
            this.writeState(state);
            this.record(actor, name, 'release', 'released', { promoted: promoted?.actor });
            this.withdrawWakeUp(previous);
            const result: ResourceMutation = {
                status: 'released',
                resource: name,
                actor,
                ...(promoted ? { nextHolder: promoted.actor, ...(promoted.reason ? { reason: promoted.reason } : {}) } : {}),
            };
            return this.finishResourceMutation(result, onPromote ?? this.onPromote);
        }
        const queued = resource.queue.findIndex(waiter => waiter.actor === actor);
        if (queued >= 0) {
            resource.queue.splice(queued, 1);
            this.writeState(state);
            this.record(actor, name, 'release', 'dequeued', { position: queued + 1 });
            return this.finishResourceMutation(
                { status: 'dequeued', resource: name, actor, position: queued + 1 },
                onPromote ?? this.onPromote,
            );
        }
        this.record(actor, name, 'release', 'not_held');
        return this.finishResourceMutation(
            { status: 'not_held', resource: name, actor },
            onPromote ?? this.onPromote,
        );
    }

    create(actor: string, name: string, description: string): ResourceMutation {
        const trimmedName = name.trim();
        const trimmedDescription = description.trim();
        if (!trimmedName || !trimmedDescription) {
            this.record(actor, trimmedName || name, 'create', 'rejected');
            return { status: 'rejected', resource: trimmedName || name, actor, message: 'Resource name and description must be non-empty.' };
        }
        const state = this.readState();
        if (state.resources[trimmedName]) {
            this.record(actor, trimmedName, 'create', 'rejected');
            return { status: 'rejected', resource: trimmedName, actor, message: `Resource "${trimmedName}" already exists.` };
        }
        state.resources[trimmedName] = { description: trimmedDescription, holder: null, queue: [] };
        this.writeState(state);
        this.record(actor, trimmedName, 'create', 'created');
        return this.finishResourceMutation({ status: 'created', resource: trimmedName, actor }, this.onPromote);
    }

    delete(actor: string, name: string): ResourceMutation {
        const state = this.readState();
        const resource = state.resources[name];
        if (!resource) { return this.unknown(actor, name, 'delete', 'Unknown resource'); }
        if (resource.holder || resource.queue.length > 0) {
            const detail = [
                resource.holder ? `holder "${resource.holder.actor}"` : '',
                resource.queue.length > 0 ? `${resource.queue.length} waiter(s)` : '',
            ].filter(Boolean).join(' and ');
            this.record(actor, name, 'delete', 'rejected');
            return { status: 'rejected', resource: name, actor, message: `Resource "${name}" cannot be deleted while it has ${detail}.` };
        }
        delete state.resources[name];
        this.writeState(state);
        this.record(actor, name, 'delete', 'deleted');
        return this.finishResourceMutation(
            { status: 'deleted', resource: name, actor },
            this.onPromote,
        );
    }

    forceRelease(actor: string, name: string, onPromote?: (promotion: ResourcePromotion) => void): ResourceMutation {
        const state = this.readState();
        const resource = state.resources[name];
        if (!resource) { return this.unknown(actor, name, 'forceRelease', 'Unknown resource'); }
        if (!resource.holder) {
            this.record(actor, name, 'forceRelease', 'not_held');
            return { status: 'not_held', resource: name, actor };
        }
        const previous = resource.holder;
        const promoted = this.promoteNext(resource);
        if (promoted) { promoted.pendingWakeUpId = randomUUID(); }
        this.writeState(state);
        this.record(actor, name, 'forceRelease', 'released', { promoted: promoted?.actor });
        this.withdrawWakeUp(previous);
        const result: ResourceMutation = {
            status: 'released',
            resource: name,
            actor,
            ...(promoted ? { nextHolder: promoted.actor, ...(promoted.reason ? { reason: promoted.reason } : {}) } : {}),
        };
        return this.finishResourceMutation(result, onPromote ?? this.onPromote);
    }

    removeFromQueue(actor: string, name: string, waiter: string): ResourceMutation {
        const state = this.readState();
        const resource = state.resources[name];
        if (!resource) { return this.unknown(actor, name, 'removeFromQueue', 'Unknown resource'); }
        const index = resource.queue.findIndex(entry => entry.actor === waiter);
        if (index < 0) {
            this.record(actor, name, 'removeFromQueue', 'not_held');
            return { status: 'not_held', resource: name, actor };
        }
        resource.queue.splice(index, 1);
        this.writeState(state);
        this.record(actor, name, 'removeFromQueue', 'dequeued', { position: index + 1 });
        return this.finishResourceMutation(
            { status: 'dequeued', resource: name, actor: waiter, position: index + 1 },
            this.onPromote,
        );
    }

    syncResourceCatalog(targetFolders: string[]): void {
        const state = this.readState();
        const names = Object.keys(state.resources).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
        const content = names.length === 0 ? undefined : [
                '---',
                'applyTo: "**"',
                '---',
                '# Jarvis Resource Catalog',
                '',
                ...names.flatMap(name => [`- \`${name}\`: ${state.resources[name].description}`]),
                '',
            ].join('\n');
        for (const folder of new Set(targetFolders)) {
            const instructionsDir = path.join(folder, '.github', 'instructions');
            const catalog = path.join(instructionsDir, 'jarvis-resources.catalog.instructions.md');
            if (!content) {
                try { fs.unlinkSync(catalog); } catch (err) { if ((err as NodeJS.ErrnoException).code !== 'ENOENT') { throw err; } }
                continue;
            }
            fs.mkdirSync(instructionsDir, { recursive: true });
            try {
                if (fs.readFileSync(catalog, 'utf8') === content) { continue; }
            } catch (err) {
                if ((err as NodeJS.ErrnoException).code !== 'ENOENT') { throw err; }
            }
            const tmp = path.join(instructionsDir, `.jarvis-resources.catalog.${process.pid}.${randomUUID()}.tmp`);
            fs.writeFileSync(tmp, content);
            try {
                fs.renameSync(tmp, catalog);
            } catch (err) {
                try { fs.unlinkSync(tmp); } catch { /* already gone */ }
                throw err;
            }
        }
    }

    removeResourceCatalog(targetFolders: string[]): void {
        for (const folder of new Set(targetFolders)) {
            const catalog = path.join(folder, '.github', 'instructions', 'jarvis-resources.catalog.instructions.md');
            try { fs.unlinkSync(catalog); }
            catch (err) { if ((err as NodeJS.ErrnoException).code !== 'ENOENT') { throw err; } }
        }
    }

    flushPendingWakeups(onPromote?: (promotion: ResourcePromotion) => void): number {
        if (!this.statePath || !fs.existsSync(this.statePath)) { return 0; }
        const state = this.readState();
        return this.drainPendingWakeups(state, onPromote ?? this.onPromote).delivered;
    }

    private unknown(actor: string, name: string, operation: ResourceOperation, message: string): ResourceMutation {
        this.record(actor, name, operation, 'rejected');
        return { status: 'rejected', resource: name, actor, message: `${message} "${name}". Declared resources: ${this.names().join(', ') || '(none)'}.` };
    }

    private promoteNext(resource: ResourceRecord): ResourceHold | null {
        const waiter = resource.queue.shift();
        if (!waiter) {
            resource.holder = null;
            return null;
        }
        resource.holder = { actor: waiter.actor, ...(waiter.reason ? { reason: waiter.reason } : {}), acquiredAt: this.now().toISOString() };
        return resource.holder;
    }

    private reason(value?: string): string | undefined {
        const trimmed = typeof value === 'string' ? value.trim() : '';
        return trimmed || undefined;
    }

    private readState(): ResourceState {
        if (!this.statePath || !fs.existsSync(this.statePath)) { return EMPTY_STATE(); }
        const raw = yaml.load(fs.readFileSync(this.statePath, 'utf8'));
        if (!raw || typeof raw !== 'object') { throw new Error('Resource state must be a YAML object.'); }
        const resources = (raw as Partial<ResourceState>).resources;
        if (!resources || typeof resources !== 'object' || Array.isArray(resources)) {
            throw new Error('Resource state must contain a resources mapping.');
        }
        const state = EMPTY_STATE();
        for (const [name, value] of Object.entries(resources)) {
            if (!value || typeof value !== 'object') { throw new Error(`Resource "${name}" is invalid.`); }
            const entry = value as Partial<ResourceRecord>;
            if (typeof entry.description !== 'string' || !Array.isArray(entry.queue)) {
                throw new Error(`Resource "${name}" is invalid.`);
            }
            state.resources[name] = {
                description: entry.description,
                holder: entry.holder === null || entry.holder === undefined ? null : this.readHold(entry.holder, name),
                queue: entry.queue.map(waiter => this.readWaiter(waiter, name)),
            };
        }
        return state;
    }

    private readHold(value: unknown, name: string): ResourceHold {
        const hold = value as Partial<ResourceHold>;
        if (typeof hold?.actor !== 'string' || typeof hold.acquiredAt !== 'string') {
            throw new Error(`Resource "${name}" holder is invalid.`);
        }
        return {
            actor: hold.actor,
            ...(hold.reason ? { reason: String(hold.reason) } : {}),
            acquiredAt: hold.acquiredAt,
            ...(hold.pendingWakeUpId ? { pendingWakeUpId: String(hold.pendingWakeUpId) } : {}),
            ...(hold.publishedWakeUpId ? { publishedWakeUpId: String(hold.publishedWakeUpId) } : {}),
        };
    }

    private readWaiter(value: unknown, name: string): ResourceWaiter {
        const waiter = value as Partial<ResourceWaiter>;
        if (typeof waiter?.actor !== 'string' || typeof waiter.queuedAt !== 'string') {
            throw new Error(`Resource "${name}" waiter is invalid.`);
        }
        return { actor: waiter.actor, ...(waiter.reason ? { reason: String(waiter.reason) } : {}), queuedAt: waiter.queuedAt };
    }

    private writeState(state: ResourceState): void {
        if (!this.statePath) { throw new Error('No workspace is open.'); }
        const dir = path.dirname(this.statePath);
        fs.mkdirSync(dir, { recursive: true });
        const tmp = path.join(dir, `.resources.yaml.${process.pid}.${randomUUID()}.tmp`);
        fs.writeFileSync(tmp, yaml.dump(state, { noRefs: true, lineWidth: -1 }));
        try {
            this.replaceState(tmp, this.statePath);
        } catch (err) {
            try { fs.unlinkSync(tmp); } catch { /* already gone */ }
            throw err;
        }
    }

    private withdrawWakeUp(previous: ResourceHold): void {
        // Publication can have succeeded even if replacing the pending marker failed.
        const id = previous.publishedWakeUpId ?? previous.pendingWakeUpId;
        if (!id || !this.onRevoke) { return; }
        try {
            this.onRevoke(previous.actor, id);
        } catch (err) {
            // The release already committed. Never block the next holder's wake-up.
            this.log(`[RES] cannot withdraw wake-up ${id}: ${err instanceof Error ? err.message : err}`);
        }
    }

    private drainPendingWakeups(
        state: ResourceState,
        onPromote?: (promotion: ResourcePromotion) => void,
    ): { delivered: number; errors: string[] } {
        if (!onPromote) { return { delivered: 0, errors: [] }; }
        let delivered = 0;
        const errors: string[] = [];
        for (const [resource, entry] of Object.entries(state.resources)) {
            const holder = entry.holder;
            if (!holder?.pendingWakeUpId) { continue; }
            const wakeUpId = holder.pendingWakeUpId;
            try {
                onPromote({
                    resource,
                    actor: holder.actor,
                    ...(holder.reason ? { reason: holder.reason } : {}),
                    wakeUpId,
                });
                delete holder.pendingWakeUpId;
                holder.publishedWakeUpId = wakeUpId;
                try {
                    this.writeState(state);
                } catch (err) {
                    delete holder.publishedWakeUpId;
                    holder.pendingWakeUpId = wakeUpId;
                    throw err;
                }
                delivered++;
            } catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                errors.push(`${resource}: ${message}`);
                this.log(`[RES] wake-up ${resource} -> pending: ${message}`);
            }
        }
        return { delivered, errors };
    }

    private finishResourceMutation(
        result: ResourceMutation,
        onPromote?: (promotion: ResourcePromotion) => void,
    ): ResourceMutation {
        if (!onPromote) { return result; }
        const state = this.readState();
        const { delivered, errors } = this.drainPendingWakeups(state, onPromote);
        if (delivered > 0) { result.wakeUpsDelivered = delivered; }
        if (errors.length > 0) {
            result.wakeUpError = errors.join('; ');
        }
        return result;
    }


    private record(actor: string, resource: string, operation: ResourceOperation, result: string, extra: Omit<Partial<ResourceLogEntry>, 'timestamp' | 'actor' | 'resource' | 'operation' | 'result'> = {}): void {
        const entry: ResourceLogEntry = {
            timestamp: this.now().toISOString(),
            actor,
            resource,
            operation,
            result,
            ...extra,
        };
        if (this.logsDir) {
            fs.mkdirSync(this.logsDir, { recursive: true });
            fs.appendFileSync(path.join(this.logsDir, `${entry.timestamp.slice(0, 10)}.jsonl`), `${JSON.stringify(entry)}\n`);
        }
        const details = [
            `[RES] ${operation} ${resource} by ${actor} -> ${result}`,
            entry.position !== undefined ? `position=${entry.position}` : '',
            entry.promoted ? `promoted=${entry.promoted}` : '',
            entry.reason ? `reason=${JSON.stringify(entry.reason)}` : '',
        ].filter(Boolean).join(' ');
        this.log(details);
    }
}
