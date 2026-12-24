// Implementation: SPEC_COM_INBOX (Announcement)
// Requirements: REQ_COM_NOTIFY, US_COM_DELIVERY
// No `vscode` import: the extension passes the inbox, the delivery and the log as arguments.
//
// Announces waiting messages through the Agent Host: automatically for active Actors,
// and by hand for one Actor (the play action). Deliveries run one after the other.

export interface InboxMessage {
    id: string;
    destination: string;
    sender: string;
    text: string;
    timestamp: string;
    notified?: boolean;
    batchId?: string;
}

export interface AnnounceOptions {
    manual?: boolean;
}

export interface AnnouncerDeps {
    readQueue(): InboxMessage[];
    /** Marks the announced messages one file at a time (SPEC_MSG_QUEUESTORE markNotified). */
    markNotified(ids: string[], batchId: string): void;
    /** Canonical addresses of the Actors whose automatic delivery is currently active (US_COM_DELIVERY). */
    autoDelivery(): string[];
    /** Re-checks one Actor immediately before automatic delivery; the paused state may change during a sweep. */
    isAutoDeliveryEnabled(actorName: string): boolean;
    /** Delivers the eligible batch and current full pending set to the Actor. */
    announce(actorName: string, messages: InboxMessage[], allPending: InboxMessage[], options?: AnnounceOptions): Promise<{ batchId: string; messageIds: string[] }>;
    changed(): void;
    log(severity: 'debug' | 'info' | 'warn', text: string): void;
}

export interface Announcer {
    /** One pass over the Actors with automatic delivery. */
    runAuto(): Promise<void>;
    /** The User asks for the delivery to one Actor (the play action); throws when the delivery fails. Resolves with the number of messages announced. */
    deliver(actorName: string): Promise<number>;
}

export function createAnnouncer(deps: AnnouncerDeps): Announcer {
    let tail: Promise<unknown> = Promise.resolve();
    const serialized = <T>(work: () => Promise<T>): Promise<T> => {
        const run = tail.catch(() => undefined).then(work);
        tail = run;
        return run;
    };

    async function announce(name: string, onlyNew: boolean): Promise<number> {
        const allPending = deps.readQueue().filter(m => m.destination === name);
        if (allPending.length === 0) { return 0; }
        const pending = allPending.filter(m => !onlyNew || !m.notified);
        const hasStamped = allPending.some(m => Boolean(m.notified && m.batchId));
        if (onlyNew && pending.length === 0 && !hasStamped) { return 0; }
        const delivered = await deps.announce(name, pending, allPending, onlyNew ? undefined : { manual: true });
        if (delivered.messageIds.length === 0 || !delivered.batchId) { return 0; }
        deps.markNotified(delivered.messageIds, delivered.batchId);
        deps.changed();
        return delivered.messageIds.length;
    }

    return {
        runAuto: () => serialized(async () => {
            for (const name of deps.autoDelivery()) {
                if (!deps.isAutoDeliveryEnabled(name)) { continue; }
                try { await announce(name, true); }
                catch (err) { deps.log('warn', `autoDelivery: delivery failed for "${name}": ${err instanceof Error ? err.message : err}`); }
            }
        }),
        deliver: name => serialized(() => announce(name, false)),
    };
}
