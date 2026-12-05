// Implementation: SPEC_REC_DISPATCH
// Requirements: REQ_REC_DISPATCH

import * as crypto from 'crypto';
import * as path from 'path';
import { Emitter } from './emitter';

export interface PendingNotification {
    id: string;
    actorId: string;
    actorName: string;
    transcriptPath: string;
    startedAt: number;
}

export interface PendingStorage {
    load(): PendingNotification[];
    save(entries: PendingNotification[]): Promise<void>;
}

export interface PendingActor {
    id: string;
    name: string;
    address: string;
}

export function sendPendingNotification(
    entry: PendingNotification,
    actors: PendingActor[],
    fileExists: (filePath: string) => boolean,
    send: (destination: string, sender: string, text: string) => void,
): string | undefined {
    const reasons: string[] = [];
    if (!fileExists(entry.transcriptPath)) { reasons.push('missing transcript file'); }
    const actor = actors.find(item => item.id === entry.actorId);
    if (!actor) { reasons.push('Actor no longer exists'); }
    if (reasons.length > 0) { return reasons.join('; '); }
    try {
        send(actor!.address || actor!.name, 'Recorder', `A new meeting transcript is available: ${entry.transcriptPath}`);
        return undefined;
    } catch (err) {
        return `send error: ${err instanceof Error ? err.message : String(err)}`;
    }
}

function valid(entry: unknown): entry is PendingNotification {
    if (!entry || typeof entry !== 'object') { return false; }
    const value = entry as Partial<PendingNotification>;
    return typeof value.id === 'string'
        && typeof value.actorId === 'string'
        && typeof value.actorName === 'string'
        && typeof value.transcriptPath === 'string'
        && typeof value.startedAt === 'number'
        && Number.isFinite(value.startedAt);
}

export class PendingNotificationStore {
    private readonly entries: PendingNotification[];
    private readonly sent = new Set<string>();
    private mutation: Promise<void> = Promise.resolve();
    private readonly _change = new Emitter<void>();
    readonly onDidChange = this._change.event;

    constructor(private readonly storage: PendingStorage) {
        this.entries = storage.load().filter(valid).sort((a, b) => a.startedAt - b.startedAt);
    }

    get count(): number { return this.entries.length; }

    all(): PendingNotification[] {
        return this.entries.map(entry => ({ ...entry }));
    }

    has(id: string): boolean {
        return this.entries.some(entry => entry.id === id);
    }

    findByTranscriptPath(transcriptPath: string): PendingNotification | undefined {
        const normalized = normalizeTranscriptPath(transcriptPath);
        const found = this.entries.find(entry => normalizeTranscriptPath(entry.transcriptPath) === normalized);
        return found ? { ...found } : undefined;
    }

    wasSent(id: string): boolean {
        return this.sent.has(id);
    }

    add(entry: Omit<PendingNotification, 'id'>): Promise<string> {
        const pending: PendingNotification = { ...entry, id: crypto.randomUUID() };
        return this.mutate(async () => {
            const next = [...this.entries, pending].sort((a, b) => a.startedAt - b.startedAt);
            await this.storage.save(next);
            this.entries.splice(0, this.entries.length, ...next);
            this._change.fire();
            return pending.id;
        });
    }

    remove(id: string, notified = false): Promise<void> {
        return this.mutate(async () => {
            const index = this.entries.findIndex(entry => entry.id === id);
            if (index < 0) { return; }
            const next = this.entries.filter((_, i) => i !== index);
            await this.storage.save(next);
            this.entries.splice(0, this.entries.length, ...next);
            if (notified) { this.sent.add(id); }
            else { this.sent.delete(id); }
            this._change.fire();
        });
    }

    removeMany(ids: string[], notified = false): Promise<void> {
        return this.mutate(async () => {
            const remove = new Set(ids);
            const kept = this.entries.filter(entry => !remove.has(entry.id));
            if (kept.length === this.entries.length) { return; }
            await this.storage.save(kept);
            this.entries.splice(0, this.entries.length, ...kept);
            for (const id of ids) {
                if (notified) { this.sent.add(id); }
                else { this.sent.delete(id); }
            }
            this._change.fire();
        });
    }

    dispose(): void {
        this._change.dispose();
    }

    private mutate<T>(work: () => Promise<T>): Promise<T> {
        const result = this.mutation.then(work);
        this.mutation = result.then(() => undefined, () => undefined);
        return result;
    }
}

export function normalizeTranscriptPath(filePath: string): string {
    const resolved = path.resolve(filePath);
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

export type PendingNotifyResult =
    | { kind: 'sent'; entry: PendingNotification }
    | { kind: 'send-failed'; entry: PendingNotification; reason: string }
    | { kind: 'cleanup-failed'; entry: PendingNotification; reason: string }
    | { kind: 'skipped'; id: string };

export class PendingNotificationDispatcher {
    private readonly inFlight = new Set<string>();
    private readonly sent = new Set<string>();

    constructor(
        private readonly store: PendingNotificationStore,
        private readonly actors: () => PendingActor[],
        private readonly fileExists: (filePath: string) => boolean,
        private readonly send: (destination: string, sender: string, text: string) => void,
    ) {}

    async notify(id: string): Promise<PendingNotifyResult> {
        const entry = this.store.all().find(item => item.id === id);
        if (!entry || this.inFlight.has(id)) { return { kind: 'skipped', id }; }
        this.inFlight.add(id);
        try {
            if (!this.sent.has(id)) {
                const failure = sendPendingNotification(entry, this.actors(), this.fileExists, this.send);
                if (failure) { return { kind: 'send-failed', entry, reason: failure }; }
                this.sent.add(id);
            }
            try {
                await this.store.remove(id, true);
                return { kind: 'sent', entry };
            } catch (err) {
                return { kind: 'cleanup-failed', entry, reason: err instanceof Error ? err.message : String(err) };
            }
        } finally {
            this.inFlight.delete(id);
        }
    }
}
