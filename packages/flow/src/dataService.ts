// Implementation: SPEC_FLOW_DATASERVICE
// Requirements: REQ_FLOW_DATASOURCE, REQ_MSG_AUDITLOG

import * as fs from 'fs';
import * as path from 'path';
import { FlowData, FlowEdge } from './types';

/** Same {destination, sender, text, timestamp} shape as a message file in messages/archive/ (SPEC_MSG_QUEUESTORE). */
export interface LoggedMessage {
    destination: string;
    sender: string;
    text: string;
    timestamp: string;
}

export const DEFAULT_CAP = 30;

/**
 * Tolerant reader for the archive directory: one JSON file per message, oldest first by timestamp and filename.
 * Hidden `.tmp` files, malformed files and a missing directory never throw (AC-1).
 * Read-only: it never writes to or removes files in archive/.
 */
function readMessageLog(archiveDir: string): LoggedMessage[] {
    let names: string[];
    try {
        names = fs.readdirSync(archiveDir, { withFileTypes: true })
            .filter(e => e.isFile() && !e.name.startsWith('.') && e.name.endsWith('.json'))
            .map(e => e.name)
            .sort();
    } catch {
        return [];
    }
    const entries: Array<LoggedMessage & { filename: string }> = [];
    for (const name of names) {
        try {
            const m = JSON.parse(fs.readFileSync(path.join(archiveDir, name), 'utf8')) as Partial<LoggedMessage>;
            if (typeof m.destination === 'string' && typeof m.sender === 'string' && typeof m.text === 'string' && typeof m.timestamp === 'string') {
                entries.push({ destination: m.destination, sender: m.sender, text: m.text, timestamp: m.timestamp, filename: name });
            }
        } catch { /* skipped: malformed or removed during the scan */ }
    }
    return entries
        .sort((left, right) => left.timestamp.localeCompare(right.timestamp) || left.filename.localeCompare(right.filename))
        .map(({ filename, ...entry }) => {
            void filename;
            return entry;
        });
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
 */
export function loadFlowData(archiveDir: string, cap: number = DEFAULT_CAP): FlowData {
    const raw = readMessageLog(archiveDir);
    const capped = raw.slice(-cap);
    return {
        ...aggregate(capped),
        entries: capped.map(e => ({ sender: e.sender, destination: e.destination, timestamp: e.timestamp, text: e.text }))
    };
}

/**
 * SPEC_FLOW_LOGVIEWER: returns the raw, un-aggregated entry list in
 * reverse-chronological (newest first) order (AC-5) — reuses the existing
 * tolerant readMessageLog() reader as-is, no duplicated parse/empty-state
 * logic (AC-3).
 */
export function loadMessageLogEntries(archiveDir: string): LoggedMessage[] {
    const raw = readMessageLog(archiveDir);
    return [...raw].reverse();
}
