// Implementation: SPEC_FLOW_DATASERVICE
// Requirements: REQ_FLOW_DATASOURCE, REQ_MSG_AUDITLOG

import * as fs from 'fs';
import * as path from 'path';
import { FlowData, FlowEdge } from './types';

// Implementation: SPEC_FLOW_ARCHIVEWATCH (cache lifecycle) — the cache itself is specified in SPEC_FLOW_DATASERVICE

/** Same {destination, sender, text, timestamp} shape as a message file in messages/archive/ (SPEC_MSG_QUEUESTORE). */
export interface LoggedMessage {
    destination: string;
    sender: string;
    text: string;
    timestamp: string;
}

export const DEFAULT_CAP = 30;

const READ_CONCURRENCY = 16;
// Archive names written by archiveMessage start with the entry timestamp (timestampSafe), e.g. 2026-01-01T00-00-00.000Z-<id>.json.
const TIMESTAMP_PREFIX = /^\d{4}-\d{2}-\d{2}T/;

function isMissing(e: unknown): boolean {
    const code = (e as NodeJS.ErrnoException | undefined)?.code;
    return code === 'ENOENT' || code === 'ENOTDIR';
}

/**
 * In-memory content of one archive directory, keyed by file name (SPEC_FLOW_DATASERVICE AC-6..AC-8).
 * Archive files are immutable once published, so a name is parsed once and kept until it disappears.
 * Read-only: never writes to or removes files in archive/.
 */
export class ArchiveCache {
    /** null marks a name that was read but is not a valid entry, so it is not parsed again. */
    private readonly kept = new Map<string, LoggedMessage | null>();
    private sorted: LoggedMessage[] | undefined;
    private inflight: Promise<void> | undefined;
    private next: Promise<void> | undefined;
    private nextWindow: number | undefined;

    constructor(readonly archiveDir: string) {}

    /**
     * Lists the directory, drops kept names that vanished and reads the non-prefixed names plus the newest prefixed
     * names until `newestPrefixed` valid entries are kept (unparsable or incomplete files do not count).
     * `newestPrefixed` undefined reads every name (AC-7). Concurrent calls share runs (AC-8).
     */
    sync(newestPrefixed?: number): Promise<void> {
        if (this.next) {
            this.nextWindow = widen(this.nextWindow, newestPrefixed);
            return this.next;
        }
        if (!this.inflight) {
            return this.start(newestPrefixed);
        }
        this.nextWindow = newestPrefixed;
        this.next = this.inflight.catch(() => { /* reported to the caller of that run */ }).then(() => {
            const window = this.nextWindow;
            this.next = undefined;
            return this.start(window);
        });
        return this.next;
    }

    /** Kept entries, ascending by (timestamp, filename). */
    snapshot(): LoggedMessage[] {
        if (!this.sorted) {
            const withNames: Array<[string, LoggedMessage]> = [];
            for (const [name, entry] of this.kept) {
                if (entry) { withNames.push([name, entry]); }
            }
            this.sorted = withNames
                .sort(([ln, l], [rn, r]) => l.timestamp.localeCompare(r.timestamp) || ln.localeCompare(rn))
                .map(([, entry]) => entry);
        }
        return this.sorted;
    }

    private start(window: number | undefined): Promise<void> {
        const run = this.run(window).finally(() => {
            if (this.inflight === run) { this.inflight = undefined; }
        });
        this.inflight = run;
        return run;
    }

    private async run(window: number | undefined): Promise<void> {
        let names: string[];
        try {
            names = (await fs.promises.readdir(this.archiveDir, { withFileTypes: true }))
                .filter(e => e.isFile() && !e.name.startsWith('.') && e.name.endsWith('.json'))
                .map(e => e.name)
                .sort();
        } catch (e) {
            if (!isMissing(e)) { throw e; }
            names = [];
        }
        const listed = new Set(names);
        let changed = this.dropVanished(listed);
        const newestFirst = names.filter(n => TIMESTAMP_PREFIX.test(n)).reverse();
        changed = (await this.readNew(names.filter(n => !TIMESTAMP_PREFIX.test(n)))) || changed;
        // The window counts valid entries: unparsable or incomplete newest files must not hide older valid ones.
        let valid = 0;
        for (let i = 0; i < newestFirst.length && (window === undefined || valid < window); ) {
            const chunk = newestFirst.slice(i, window === undefined ? undefined : i + Math.max(1, window - valid));
            i += chunk.length;
            changed = (await this.readNew(chunk)) || changed;
            valid += chunk.filter(n => this.kept.get(n)).length;
        }
        if (changed) { this.sorted = undefined; }
    }

    private dropVanished(listed: Set<string>): boolean {
        let changed = false;
        for (const name of this.kept.keys()) {
            if (!listed.has(name)) { this.kept.delete(name); changed = true; }
        }
        return changed;
    }

    private async readNew(candidates: string[]): Promise<boolean> {
        const wanted = candidates.filter(n => !this.kept.has(n));
        let changed = false;
        let cursor = 0;
        const worker = async (): Promise<void> => {
            while (cursor < wanted.length) {
                const name = wanted[cursor++];
                try {
                    const m = JSON.parse(await fs.promises.readFile(path.join(this.archiveDir, name), 'utf8')) as Partial<LoggedMessage>;
                    const valid = typeof m.destination === 'string' && typeof m.sender === 'string'
                        && typeof m.text === 'string' && typeof m.timestamp === 'string';
                    this.kept.set(name, valid
                        ? { destination: m.destination!, sender: m.sender!, text: m.text!, timestamp: m.timestamp! }
                        : null);
                    changed = true;
                } catch (e) {
                    if (!(e instanceof SyntaxError)) { continue; } // removed during the scan or unreadable: retried by the next sync
                    this.kept.set(name, null);
                    changed = true;
                }
            }
        };
        await Promise.all(Array.from({ length: Math.min(READ_CONCURRENCY, wanted.length) }, worker));
        return changed;
    }
}

function widen(current: number | undefined, requested: number | undefined): number | undefined {
    return current === undefined || requested === undefined ? undefined : Math.max(current, requested);
}

/**
 * Groups capped entries by (sender, destination), computing count,
 * firstTimestamp/lastTimestamp (min/max), and sample (text of the
 * chronologically-last entry in the group) — AC-3.
 */
function aggregate(entries: LoggedMessage[]): { nodes: string[]; edges: FlowEdge[] } {
    const nodeSet = new Set<string>();
    const groups = new Map<string, FlowEdge & { lastTime: number }>();

    for (const entry of entries) {
        nodeSet.add(entry.sender);
        nodeSet.add(entry.destination);

        const key = `${entry.sender}\u0000${entry.destination}`;
        const entryTime = Date.parse(entry.timestamp);
        const existing = groups.get(key);
        if (!existing) {
            groups.set(key, {
                source: entry.sender,
                target: entry.destination,
                count: 1,
                firstTimestamp: entry.timestamp,
                lastTimestamp: entry.timestamp,
                sample: entry.text,
                lastTime: entryTime,
            });
            continue;
        }
        existing.count += 1;
        if (Date.parse(entry.timestamp) < Date.parse(existing.firstTimestamp)) {
            existing.firstTimestamp = entry.timestamp;
        }
        if (entryTime >= existing.lastTime) {
            existing.lastTimestamp = entry.timestamp;
            existing.sample = entry.text;
            existing.lastTime = entryTime;
        }
    }

    const edges: FlowEdge[] = Array.from(groups.values()).map(({ lastTime, ...edge }) => {
        void lastTime;
        return edge;
    });
    return { nodes: Array.from(nodeSet), edges };
}

/**
 * Reads messages/archive/ and aggregates into the node/edge
 * shape the renderer consumes. Read-only — never writes to the archive.
 *
 * AC-1: missing/unparsable log -> { nodes: [], edges: [], entries: [] }, no thrown error.
 * AC-2: the entry cap is applied BEFORE aggregation (most recent
 *       cap entries, no time-based boundary).
 * AC-4: cap defaults to DEFAULT_CAP (30) for the first load.
 * AC-7: only the newest window of timestamp-prefixed archive files is read.
 */
export async function loadFlowData(cache: ArchiveCache, cap: number = DEFAULT_CAP): Promise<FlowData> {
    await cache.sync(cap);
    const capped = cache.snapshot().slice(-cap);
    return {
        ...aggregate(capped),
        entries: capped.map(e => ({ sender: e.sender, destination: e.destination, timestamp: e.timestamp, text: e.text }))
    };
}

/**
 * SPEC_FLOW_LOGVIEWER: returns the raw, un-aggregated entry list in
 * reverse-chronological (newest first) order (AC-5) — reuses the
 * ArchiveCache as-is, no duplicated parse/empty-state
 * logic (AC-3). Lists every entry, so the sync is unwindowed.
 */
export async function loadMessageLogEntries(cache: ArchiveCache): Promise<LoggedMessage[]> {
    await cache.sync();
    return [...cache.snapshot()].reverse();
}
