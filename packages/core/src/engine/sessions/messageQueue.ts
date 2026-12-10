// Implementation: SPEC_MSG_QUEUESTORE, SPEC_MSG_MIGRATION, SPEC_MSG_AUDITLOG
// Requirements: REQ_MSG_QUEUE, REQ_MSG_DELETE, REQ_MSG_AUDITLOG, REQ_MSG_MIGRATION, REQ_CFG_MSGDIR, REQ_CFG_PATHSINGLESOURCE
//
// File-per-message store: `inbox/` holds pending messages, `archive/` the received ones. Publication is
// atomic (tmp + rename) and a receive claims a message with an exclusive-create marker, so no lock is needed.

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import {
    getAutoDeliveryPath, getDeliveryPausedPath, getLegacyAutoDeliveryPath
} from '../core/configPaths';

export interface QueuedMessage {
    destination: string; // canonical Actor address within the target workspace
    sender: string;      // canonical address, qualified cross-workspace address or component name
    text: string;        // message content
    timestamp: string;   // ISO 8601 UTC
    notified?: boolean;  // true after the auto-delivery announcement was handed to the Agent Host (inbox only)
    batchId?: string;
    resourceWakeUpId?: string;
}

export interface StoredMessage extends QueuedMessage {
    id: string; // filename in inbox/ or archive/ (not persisted inside the JSON)
}

let lastTimestampMs = 0;

/** Now, but strictly later than the previous call of this process, so messages published in a burst keep their order. */
function nextTimestamp(): string {
    lastTimestampMs = Math.max(Date.now(), lastTimestampMs + 1);
    return new Date(lastTimestampMs).toISOString();
}

let warn: (text: string) => void = () => undefined;

/** Routes the store's warnings (corrupt files) to the extension log. */
export function setMessageStoreLogger(logger: (text: string) => void): void {
    warn = logger;
}

// --- File helpers ---

const timestampSafe = (timestamp: string): string => timestamp.replace(/[^0-9A-Za-z.\-_]/g, '-');

function isEnoent(err: unknown): boolean {
    return (err as NodeJS.ErrnoException | undefined)?.code === 'ENOENT';
}

/** Rename is not an exclusive claim between processes on Windows, so a receive first creates this marker with wx. */
const STALE_CLAIM_MS = 30_000;

/** True when this process now owns the message; false when another receive owns it (or just finished it). */
function claim(inbox: string, id: string): boolean {
    const marker = path.join(inbox, `.${id}.claim`);
    for (let attempt = 0; attempt < 2; attempt++) {
        try { fs.closeSync(fs.openSync(marker, 'wx')); return true; }
        catch (err) {
            const code = (err as NodeJS.ErrnoException).code;
            if (code === 'ENOENT') { return false; } // inbox/ itself is gone
            if (code !== 'EEXIST' && code !== 'EPERM' && code !== 'EACCES' && code !== 'EBUSY') { throw err; }
            try {
                if (Date.now() - fs.statSync(marker).mtimeMs < STALE_CLAIM_MS) { return false; }
                fs.unlinkSync(marker); // left behind by a receive that died; retry once
            } catch { return false; }
        }
    }
    return false;
}

function release(inbox: string, id: string): void {
    try { fs.unlinkSync(path.join(inbox, `.${id}.claim`)); } catch { /* best-effort */ }
}

function inboxDir(messagesDir: string): string { return path.join(messagesDir, 'inbox'); }
function archiveDir(messagesDir: string): string { return path.join(messagesDir, 'archive'); }

function activityHash(dedupeKey: string): string {
    return crypto.createHash('sha256').update(dedupeKey).digest('hex').slice(0, 16);
}

function publishActivity(
    dir: string,
    destination: string,
    sender: string,
    text: string,
    timestamp: string,
    dedupeKey: string
): string {
    fs.mkdirSync(dir, { recursive: true });
    const hash = activityHash(dedupeKey);
    const filename = `act-${hash}.json`;
    const finalPath = path.join(dir, filename);
    if (fs.existsSync(finalPath)) { return filename; }
    const tmp = path.join(dir, `.${filename}.${process.pid}.${crypto.randomUUID()}.tmp`);
    const message: QueuedMessage = { destination, sender, text, timestamp };
    try {
        fs.writeFileSync(tmp, JSON.stringify(message, null, 2));
        try {
            fs.linkSync(tmp, finalPath);
        } catch (err) {
            const code = (err as NodeJS.ErrnoException).code;
            if (code === 'EEXIST') { return filename; }
            throw err;
        }
        return filename;
    } finally {
        try { fs.unlinkSync(tmp); } catch (err) {
            if (!isEnoent(err)) { throw err; }
        }
    }
}

/** Atomic publication: a hidden tmp file, then a rename into place. */
function publish(dir: string, filename: string, content: string): void {
    fs.mkdirSync(dir, { recursive: true });
    const tmp = path.join(dir, `.${filename}.${process.pid}.${crypto.randomUUID()}.tmp`);
    try {
        fs.writeFileSync(tmp, content);
        fs.renameSync(tmp, path.join(dir, filename));
    } catch (error) {
        fs.rmSync(tmp, { force: true });
        throw error;
    }
}

function isMessageFile(entry: fs.Dirent): boolean {
    return entry.isFile() && !entry.name.startsWith('.') && entry.name.endsWith('.json');
}

function parseMessage(dir: string, name: string): StoredMessage | undefined {
    try {
        const raw = JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')) as Partial<QueuedMessage>;
        if (typeof raw.destination !== 'string' || typeof raw.sender !== 'string' || typeof raw.text !== 'string' || typeof raw.timestamp !== 'string') {
            warn(`message store: skipping ${name}: not a message`);
            return undefined;
        }
        const message: StoredMessage = { id: name, destination: raw.destination, sender: raw.sender, text: raw.text, timestamp: raw.timestamp };
        if (raw.notified) { message.notified = true; }
        if (typeof raw.batchId === 'string' && raw.batchId) { message.batchId = raw.batchId; }
        if (typeof raw.resourceWakeUpId === 'string') { message.resourceWakeUpId = raw.resourceWakeUpId; }
        return message;
    } catch (err) {
        if (!isEnoent(err)) { warn(`message store: skipping unreadable ${name}: ${err instanceof Error ? err.message : err}`); }
        return undefined;
    }
}

/** All valid messages of a directory, oldest first (the filename starts with the timestamp). */
function scanDir(dir: string): StoredMessage[] {
    let entries: fs.Dirent[];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
    return entries
        .filter(isMessageFile)
        .map(e => e.name)
        .sort()
        .map(name => parseMessage(dir, name))
        .filter((m): m is StoredMessage => m !== undefined);
}

// A message file never changes its destination, so a receive reads each file once, not once per receive.
const destinationCache = new Map<string, string>();

/** Ids and destinations of the pending messages, oldest first; unreadable files are skipped. */
function scanDestinations(dir: string): Array<{ id: string; destination: string }> {
    let entries: fs.Dirent[];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
    const names = entries.filter(isMessageFile).map(e => e.name).sort();
    const live = new Set(names.map(n => path.join(dir, n)));
    for (const key of destinationCache.keys()) { if (key.startsWith(dir) && !live.has(key)) { destinationCache.delete(key); } }
    const result: Array<{ id: string; destination: string }> = [];
    for (const name of names) {
        const key = path.join(dir, name);
        let destination = destinationCache.get(key);
        if (destination === undefined) {
            destination = parseMessage(dir, name)?.destination;
            if (destination === undefined) { continue; }
            destinationCache.set(key, destination);
        }
        result.push({ id: name, destination });
    }
    return result;
}

function assertMessageId(id: string): void {
    if (id !== path.basename(id) || !id.endsWith('.json') || id.startsWith('.')) {
        throw new Error(`Invalid message id: ${id}`);
    }
}

// --- Scan-time migration of the legacy JSON-array files (SPEC_MSG_MIGRATION) ---

function migrateLegacyFile(legacyPath: string, targetDir: string): void {
    let entries: unknown;
    try {
        entries = JSON.parse(fs.readFileSync(legacyPath, 'utf8'));
        if (!Array.isArray(entries)) { throw new Error('not a JSON array'); }
    } catch (err) {
        if (isEnoent(err)) { return; }
        warn(`message migration: ${legacyPath} is malformed (${err instanceof Error ? err.message : err}); renamed to .corrupt`);
        try { fs.renameSync(legacyPath, `${legacyPath}.corrupt`); } catch { /* best-effort */ }
        return;
    }
    for (const entry of entries as Partial<QueuedMessage>[]) {
        if (!entry || typeof entry.destination !== 'string' || typeof entry.sender !== 'string'
            || typeof entry.text !== 'string' || typeof entry.timestamp !== 'string') { continue; }
        const hash = crypto.createHash('sha256')
            .update(`${entry.destination}\x00${entry.sender}\x00${entry.text}\x00${entry.timestamp}`)
            .digest('hex').slice(0, 16);
        const filename = `${timestampSafe(entry.timestamp)}-mig-${hash}.json`;
        // A message of the queue may already be received (archive/) by a window that opened first.
        if (fs.existsSync(path.join(targetDir, filename)) || fs.existsSync(path.join(path.dirname(targetDir), 'archive', filename))) { continue; }
        const body: QueuedMessage = { destination: entry.destination, sender: entry.sender, text: entry.text, timestamp: entry.timestamp };
        if (entry.notified) { body.notified = true; }
        if (entry.resourceWakeUpId) { body.resourceWakeUpId = entry.resourceWakeUpId; }
        publish(targetDir, filename, JSON.stringify(body, null, 2));
    }
    try { fs.unlinkSync(legacyPath); } catch { /* best-effort */ }
}

/**
 * Converts the four legacy message files into the inbox/archive layout. Idempotent: a file is retired only after
 * all its entries exist in the target, and an interrupted run resumes without duplicates.
 */
export function migrateLegacyMessageStore(messagesDir: string, jarvisDir: string = path.dirname(messagesDir)): void {
    const sources: Array<[string, string]> = [
        [path.join(messagesDir, 'log.json'), archiveDir(messagesDir)],
        [path.join(jarvisDir, 'message-log.json'), archiveDir(messagesDir)],
        [path.join(messagesDir, 'queue.json'), inboxDir(messagesDir)],
        [path.join(jarvisDir, 'messages.json'), inboxDir(messagesDir)],
    ];
    for (const [legacyPath, targetDir] of sources) {
        if (!fs.existsSync(legacyPath)) { continue; }
        try { migrateLegacyFile(legacyPath, targetDir); }
        catch (err) { warn(`message migration: ${legacyPath} failed: ${err instanceof Error ? err.message : err}`); }
    }
}

// --- Opt-out auto-delivery state ---

function readJsonArray<T>(filePath: string | undefined): T[] {
    if (!filePath || !fs.existsSync(filePath)) { return []; }
    try {
        const value: unknown = JSON.parse(fs.readFileSync(filePath, 'utf8'));
        if (!Array.isArray(value)) { throw new Error('not a JSON array'); }
        return value as T[];
    } catch (err) {
        warn(`message delivery state: ${filePath} is malformed (${err instanceof Error ? err.message : err})`);
        return [];
    }
}

function retireLegacyAutoDelivery(): void {
    for (const legacyPath of [getAutoDeliveryPath(), getLegacyAutoDeliveryPath()]) {
        if (!legacyPath) { continue; }
        try { fs.unlinkSync(legacyPath); }
        catch (err) { if (!isEnoent(err)) { warn(`message delivery state: cannot retire ${legacyPath}: ${err instanceof Error ? err.message : err}`); } }
    }
}

function writeDeliveryPaused(filePath: string, entries: string[]): void {
    fs.mkdirSync(path.dirname(filePath), { recursive: true });
    publish(path.dirname(filePath), path.basename(filePath), JSON.stringify(entries, null, 2));
}

export function readDeliveryPaused(filePath?: string): string[] {
    const authoritative = getDeliveryPausedPath();
    const resolved = filePath ?? authoritative;
    if (!filePath || (authoritative && path.resolve(filePath) === path.resolve(authoritative))) {
        retireLegacyAutoDelivery();
    }
    const entries = readJsonArray<unknown>(resolved);
    if (entries.some(entry => typeof entry !== 'string')) {
        warn(`message delivery state: ${resolved ?? '(no path)'} contains non-string entries`);
        return [];
    }
    return [...new Set(entries as string[])];
}

export function pauseDelivery(filePath: string | undefined, destination: string): void {
    if (!filePath) { return; }
    const entries = readDeliveryPaused(filePath);
    if (entries.includes(destination)) { return; }
    writeDeliveryPaused(filePath, [...entries, destination]);
}

export function resumeDelivery(filePath: string | undefined, destination: string): void {
    if (!filePath) { return; }
    writeDeliveryPaused(filePath, readDeliveryPaused(filePath).filter(entry => entry !== destination));
}

// --- Public API (messagesDir = <workspaceRoot>/.jarvis/messages; an empty value means no workspace) ---

export function readQueue(messagesDir: string): StoredMessage[] {
    if (!messagesDir) { return []; }
    migrateLegacyMessageStore(messagesDir);
    return scanDir(inboxDir(messagesDir));
}

/** Publishes one message atomically and returns its stored representation. */
function publishMessage(
    dir: string,
    destination: string,
    sender: string,
    text: string,
    timestamp: string,
    resourceWakeUpId?: string,
    dedupeKey?: string
): StoredMessage {
    const id = dedupeKey
        ? `act-${activityHash(dedupeKey)}.json`
        : `${timestampSafe(timestamp)}-${crypto.randomUUID()}.json`;
    const message: QueuedMessage = { destination, sender, text, timestamp };
    if (resourceWakeUpId) { message.resourceWakeUpId = resourceWakeUpId; }
    publish(dir, id, JSON.stringify(message, null, 2));
    return { id, ...message };
}

/** Publishes one message atomically into inbox/ and returns its id; never writes to archive/. */
export function appendMessage(messagesDir: string, destination: string, sender: string, text: string, timestamp: string = nextTimestamp(), resourceWakeUpId?: string): string {
    if (!messagesDir) { return ''; }
    return publishMessage(inboxDir(messagesDir), destination, sender, text, timestamp, resourceWakeUpId).id;
}

/** Publishes one inbox message and returns its timestamp for downstream audit logging. */
export function appendMessageRecord(messagesDir: string, destination: string, sender: string, text: string, timestamp: string = nextTimestamp()): StoredMessage | undefined {
    if (!messagesDir) { return undefined; }
    return publishMessage(inboxDir(messagesDir), destination, sender, text, timestamp);
}

/** Publishes one already-sent or received message atomically into archive/. */
export function archiveMessage(
    messagesDir: string,
    destination: string,
    sender: string,
    text: string,
    timestamp: string = nextTimestamp(),
    dedupeKey?: string
): string {
    if (!messagesDir) { return ''; }
    const dir = archiveDir(messagesDir);
    if (dedupeKey) { return publishActivity(dir, destination, sender, text, timestamp, dedupeKey); }
    return publishMessage(dir, destination, sender, text, timestamp, undefined, dedupeKey).id;
}

/** Receives the oldest message of a destination: claimed through an exclusive marker, then moved to archive/ (or unlinked), so a concurrent receive can win it at most once. */
export function popMessage(messagesDir: string, destination: string, archive: boolean = true): { message: QueuedMessage | null; remaining: number } {
    if (!messagesDir) { return { message: null, remaining: 0 }; }
    migrateLegacyMessageStore(messagesDir);
    const inbox = inboxDir(messagesDir);
    const matching = scanDestinations(inbox).filter(m => m.destination === destination);
    for (let i = 0; i < matching.length; i++) {
        const { id } = matching[i];
        if (!claim(inbox, id)) { continue; }
        let message: QueuedMessage;
        try {
            const stored = parseMessage(inbox, id);
            if (!stored) { continue; } // received or deleted after the scan
            const body: QueuedMessage = { destination: stored.destination, sender: stored.sender, text: stored.text, timestamp: stored.timestamp };
            if (stored.notified) { body.notified = true; }
            if (stored.batchId) { body.batchId = stored.batchId; }
            if (stored.resourceWakeUpId) { body.resourceWakeUpId = stored.resourceWakeUpId; }
            message = body;
            if (archive) {
                fs.mkdirSync(archiveDir(messagesDir), { recursive: true });
                fs.renameSync(path.join(inbox, id), path.join(archiveDir(messagesDir), id));
            } else {
                fs.unlinkSync(path.join(inbox, id));
            }

        } catch (err) {
            if (isEnoent(err)) { continue; } // the message was received or deleted after the scan
            throw err;
        } finally {
            release(inbox, id);
        }
        return { message, remaining: matching.length - i - 1 };
    }
    return { message: null, remaining: 0 };
}

/** Consumes exact inbox IDs atomically under the same per-message claims used by popMessage. */
export function consumeMessages(messagesDir: string, ids: readonly string[], archive: boolean = true): string[] {
    if (!messagesDir || ids.length === 0) { return []; }
    migrateLegacyMessageStore(messagesDir);
    const inbox = inboxDir(messagesDir);
    const consumed: string[] = [];
    for (const id of new Set(ids)) {
        assertMessageId(id);
        if (!claim(inbox, id)) { continue; }
        try {
            const stored = parseMessage(inbox, id);
            if (!stored) { continue; }
            if (archive) {
                fs.mkdirSync(archiveDir(messagesDir), { recursive: true });
                fs.renameSync(path.join(inbox, id), path.join(archiveDir(messagesDir), id));
            } else {
                if (stored.batchId && !stored.batchId.startsWith('jarvis:')) {
                    const hash = crypto.createHash('sha256').update(stored.batchId).digest('hex').slice(0, 16);
                    fs.writeFileSync(path.join(inbox, `.jarvis-batch-${hash}`), '');
                }
                fs.unlinkSync(path.join(inbox, id));
            }
            consumed.push(id);
        } catch (err) {
            if (!isEnoent(err)) { throw err; }
        } finally {
            release(inbox, id);
        }
    }
    return consumed;
}

/** Marks announced messages one file at a time under the receive claim, so a message that is received meanwhile stays received. */
export function markNotified(messagesDir: string, ids: string[], batchId?: string): void {
    if (!messagesDir) { return; }
    const inbox = inboxDir(messagesDir);
    for (const id of ids) {
        assertMessageId(id);
        if (!claim(inbox, id)) { continue; } // being received right now
        try {
            const filePath = path.join(inbox, id);
            let body: Partial<QueuedMessage>;
            try { body = JSON.parse(fs.readFileSync(filePath, 'utf8')); }
            catch (err) {
                if (!isEnoent(err)) { warn(`message store: cannot mark ${id}: ${err instanceof Error ? err.message : err}`); }
                continue;
            }
            body.notified = true;
            if (batchId) { body.batchId = batchId; }
            const tmp = path.join(inbox, `.${id}.tmp`);
            fs.writeFileSync(tmp, JSON.stringify(body, null, 2));
            try { fs.renameSync(tmp, filePath); }
            catch (err) {
                fs.rmSync(tmp, { force: true });
                // Another process is reading the file (Windows refuses the replace); it is marked on a later pass.
                const code = (err as NodeJS.ErrnoException).code;
                if (code !== 'EPERM' && code !== 'EACCES' && code !== 'EBUSY') { throw err; }
            }

        } finally {
            release(inbox, id);
        }
    }
}

/** Returns inbox IDs durably committed to the confirmed queued batch. */
export function lookupBatchIds(messagesDir: string, batchId: string): string[] {
    if (!messagesDir || !batchId) { return []; }
    return scanDir(inboxDir(messagesDir))
        .filter(message => message.batchId === batchId)
        .map(message => message.id);
}

/** Returns whether an archived inbox message was durably committed to the batch. */
export function hasArchivedBatchId(messagesDir: string, batchId: string): boolean {
    if (!messagesDir || !batchId) { return false; }
    const hash = crypto.createHash('sha256').update(batchId).digest('hex').slice(0, 16);
    if (fs.existsSync(path.join(inboxDir(messagesDir), `.jarvis-batch-${hash}`))) { return true; }
    return scanDir(archiveDir(messagesDir)).some(message => message.batchId === batchId);
}

/** Deletes one pending message by id; archive/ is never touched. */
export function deleteMessage(messagesDir: string, id: string): void {
    if (!messagesDir) { return; }
    assertMessageId(id);
    try { fs.unlinkSync(path.join(inboxDir(messagesDir), id)); }
    catch (err) { if (!isEnoent(err)) { throw err; } }
}

/** Deletes every pending message of a destination; archive/ is never touched. */
export function deleteByDestination(messagesDir: string, destination: string): void {
    if (!messagesDir) { return; }
    for (const m of scanDir(inboxDir(messagesDir))) {
        if (m.destination !== destination) { continue; }
        try { fs.unlinkSync(path.join(inboxDir(messagesDir), m.id)); }
        catch (err) { if (!isEnoent(err)) { throw err; } }
    }
}

/** Reads the archive, oldest first. */
export function readArchive(messagesDir: string): StoredMessage[] {
    if (!messagesDir) { return []; }
    migrateLegacyMessageStore(messagesDir);
    return scanDir(archiveDir(messagesDir))
        .sort((left, right) => left.timestamp.localeCompare(right.timestamp) || left.id.localeCompare(right.id));
}
