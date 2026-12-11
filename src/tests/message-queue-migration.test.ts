// SPEC_MSG_QUEUESTORE, SPEC_MSG_MIGRATION, SPEC_MSG_AUDITLOG: the file-per-message store and the scan-time migration.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

let tmpDir: string;
let messagesDir: string; // .jarvis/messages/
let jarvisDir: string;   // .jarvis/

// Hooks let a test interrupt the store between two file operations.
const hooks = vi.hoisted(() => ({
    rename: undefined as undefined | ((real: (from: string, to: string) => void, from: string, to: string) => void),
    unlink: undefined as undefined | ((real: (p: string) => void, p: string) => void),
}));

vi.mock('fs', async importOriginal => {
    const actual = await importOriginal<typeof import('fs')>();
    return {
        ...actual,
        renameSync: (from: string, to: string) => hooks.rename ? hooks.rename(actual.renameSync, from, to) : actual.renameSync(from, to),
        unlinkSync: (p: string) => hooks.unlink ? hooks.unlink(actual.unlinkSync, p) : actual.unlinkSync(p),
    };
});

vi.mock('vscode', () => ({
    workspace: {
        getConfiguration: () => ({ get: (_key: string, def: unknown) => def }),
        workspaceFolders: [{ uri: { fsPath: '/mock' } }],
    },
}));

beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-mq-'));
    jarvisDir = path.join(tmpDir, '.jarvis');
    messagesDir = path.join(jarvisDir, 'messages');
    fs.mkdirSync(messagesDir, { recursive: true });

    vi.doMock('../../packages/core/src/engine/core/configPaths', () => ({
        getAutoDeliveryPath: () => path.join(messagesDir, 'autodelivery.json'),
        getDeliveryPausedPath: () => path.join(messagesDir, 'delivery-paused.json'),
        getLegacyAutoDeliveryPath: () => path.join(jarvisDir, 'autodelivery.json'),
    }));
});

afterEach(() => {
    hooks.rename = undefined;
    hooks.unlink = undefined;
    vi.resetModules();
    fs.rmSync(tmpDir, { recursive: true, force: true });
});

const store = () => import('../../packages/core/src/engine/sessions/messageQueue');
const names = (dir: string): string[] => fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
const msg = (text: string, timestamp: string, destination = 'A', sender = 'B') => ({ destination, sender, text, timestamp });

describe('SPEC_MSG_QUEUESTORE: inbox and archive', () => {
    it('consumeMessages atomically consumes exact IDs and skips already-missing IDs', async () => {
        const { appendMessage, consumeMessages, readArchive, readQueue } = await store();
        const first = appendMessage(messagesDir, 'A', 'B', 'one', '2026-01-01T00:00:00.000Z');
        const second = appendMessage(messagesDir, 'A', 'B', 'two', '2026-01-02T00:00:00.000Z');

        expect(consumeMessages(messagesDir, [second, 'missing.json', second])).toEqual([second]);
        expect(readQueue(messagesDir).map(message => message.id)).toEqual([first]);
        expect(readArchive(messagesDir).map(message => message.id)).toEqual([second]);
        expect(consumeMessages(messagesDir, [second])).toEqual([]);
    });

    it('persists and looks up confirmed batch membership', async () => {
        const { appendMessage, lookupBatchIds, markNotified, readQueue } = await store();
        const first = appendMessage(messagesDir, 'A', 'B', 'one');
        const second = appendMessage(messagesDir, 'A', 'B', 'two');
        markNotified(messagesDir, [first, second], 'batch-1');

        expect(lookupBatchIds(messagesDir, 'batch-1')).toEqual([first, second]);
        expect(readQueue(messagesDir).every(message => message.batchId === 'batch-1')).toBe(true);
    });

    it('consumeMessages unlinks without creating archive when logging is off', async () => {
        const { appendMessage, consumeMessages, readQueue } = await store();
        const id = appendMessage(messagesDir, 'A', 'B', 'one');

        expect(consumeMessages(messagesDir, [id], false)).toEqual([id]);
        expect(readQueue(messagesDir)).toEqual([]);
        expect(fs.existsSync(path.join(messagesDir, 'archive'))).toBe(false);
    });

    it('appendMessage publishes one file per message into inbox/ without a tmp leftover and never writes archive/', async () => {
        const { appendMessage, readQueue } = await store();
        const id1 = appendMessage(messagesDir, 'A', 'B', 'one', '2026-01-01T00:00:00.000Z');
        const id2 = appendMessage(messagesDir, 'A', 'B', 'two', '2026-01-01T00:00:00.000Z');

        expect(id1).not.toBe(id2);
        expect(id1).toMatch(/^2026-01-01T00-00-00\.000Z-[0-9a-f-]{36}\.json$/);
        expect(names(path.join(messagesDir, 'inbox'))).toHaveLength(2);
        expect(fs.existsSync(path.join(messagesDir, 'archive'))).toBe(false);
        expect(readQueue(messagesDir).map(m => m.text).sort()).toEqual(['one', 'two']);
    });

    it('readQueue returns the oldest first and carries the file id; a missing directory is an empty queue', async () => {
        const { appendMessage, readQueue } = await store();
        expect(readQueue(messagesDir)).toEqual([]);
        expect(readQueue('')).toEqual([]);
        const late = appendMessage(messagesDir, 'A', 'B', 'late', '2026-01-02T00:00:00.000Z');
        const early = appendMessage(messagesDir, 'A', 'B', 'early', '2026-01-01T00:00:00.000Z');

        expect(readQueue(messagesDir).map(m => [m.id, m.text])).toEqual([[early, 'early'], [late, 'late']]);
    });

    it('a hidden tmp file and a corrupt file never abort a scan or a receive', async () => {
        const { appendMessage, readQueue, popMessage } = await store();
        const inbox = path.join(messagesDir, 'inbox');
        appendMessage(messagesDir, 'A', 'B', 'good', '2026-01-02T00:00:00.000Z');
        fs.writeFileSync(path.join(inbox, '.half.json.tmp'), '{"destin');
        fs.writeFileSync(path.join(inbox, '2026-01-01T00-00-00.000Z-corrupt.json'), '{not json');

        expect(readQueue(messagesDir).map(m => m.text)).toEqual(['good']);
        expect(popMessage(messagesDir, 'A').message?.text).toBe('good');
    });

    it('popMessage claims the oldest message of the destination into archive/ and counts the rest', async () => {
        const { appendMessage, popMessage, readArchive } = await store();
        appendMessage(messagesDir, 'A', 'B', 'first', '2026-01-01T00:00:00.000Z');
        appendMessage(messagesDir, 'A', 'B', 'second', '2026-01-02T00:00:00.000Z');
        appendMessage(messagesDir, 'Other', 'B', 'foreign', '2026-01-01T12:00:00.000Z');

        const got = popMessage(messagesDir, 'A');
        expect(got.message?.text).toBe('first');
        expect(got.remaining).toBe(1);
        expect(readArchive(messagesDir).map(m => m.text)).toEqual(['first']);
        expect(popMessage(messagesDir, 'Nobody')).toEqual({ message: null, remaining: 0 });
    });

    it('popMessage unlinks without creating archive/ when logging is off', async () => {
        const { appendMessage, popMessage } = await store();
        appendMessage(messagesDir, 'A', 'B', 'once');

        expect(popMessage(messagesDir, 'A', false).message?.text).toBe('once');
        expect(names(path.join(messagesDir, 'inbox'))).toEqual([]);
        expect(fs.existsSync(path.join(messagesDir, 'archive'))).toBe(false);
    });

    it('a receive that loses the race (ENOENT) advances to the next message and claims every message at most once', async () => {
        const { appendMessage, popMessage } = await store();
        const first = appendMessage(messagesDir, 'A', 'B', 'first', '2026-01-01T00:00:00.000Z');
        appendMessage(messagesDir, 'A', 'B', 'second', '2026-01-02T00:00:00.000Z');

        hooks.rename = (real, from, to) => {
            // The other receiver wins the first message between our scan and our rename.
            if (String(from).endsWith(first)) { real(from, path.join(messagesDir, 'taken.json')); }
            real(from, to);
        };

        const got = popMessage(messagesDir, 'A');
        expect(got.message?.text).toBe('second');
        expect(got.remaining).toBe(0);
    });

    it('markNotified marks only the given files, ignores a file that was received meanwhile and rejects a path', async () => {
        const { appendMessage, popMessage, markNotified, readQueue } = await store();
        const a = appendMessage(messagesDir, 'A', 'B', 'a', '2026-01-01T00:00:00.000Z');
        appendMessage(messagesDir, 'A', 'B', 'b', '2026-01-02T00:00:00.000Z');
        const gone = appendMessage(messagesDir, 'C', 'B', 'c', '2026-01-03T00:00:00.000Z');
        popMessage(messagesDir, 'C');

        markNotified(messagesDir, [a, gone]);

        expect(readQueue(messagesDir).map(m => [m.text, m.notified === true])).toEqual([['a', true], ['b', false]]);
        expect(names(path.join(messagesDir, 'inbox')).filter(n => n.includes(gone.slice(0, 20)) && n === gone)).toEqual([]);
        expect(() => markNotified(messagesDir, ['..\\x.json'])).toThrow();
    });

    it('deleteMessage removes one inbox file by id and never touches archive/', async () => {
        const { appendMessage, popMessage, deleteMessage, readQueue, readArchive } = await store();
        const keep = appendMessage(messagesDir, 'A', 'B', 'keep', '2026-01-02T00:00:00.000Z');
        const drop = appendMessage(messagesDir, 'A', 'B', 'drop', '2026-01-03T00:00:00.000Z');
        appendMessage(messagesDir, 'Z', 'B', 'archived', '2026-01-01T00:00:00.000Z');
        popMessage(messagesDir, 'Z');

        deleteMessage(messagesDir, drop);
        deleteMessage(messagesDir, drop);

        expect(readQueue(messagesDir).map(m => m.id)).toEqual([keep]);
        expect(readArchive(messagesDir).map(m => m.text)).toEqual(['archived']);
        expect(() => deleteMessage(messagesDir, '../archive/x.json')).toThrow();
    });

    it('deleteByDestination removes only that destination from inbox/', async () => {
        const { appendMessage, deleteByDestination, readQueue } = await store();
        appendMessage(messagesDir, 'A', 'B', 'a1');
        appendMessage(messagesDir, 'A', 'B', 'a2');
        appendMessage(messagesDir, 'C', 'B', 'c1');

        deleteByDestination(messagesDir, 'A');

        expect(readQueue(messagesDir).map(m => m.text)).toEqual(['c1']);
    });
});

describe('SPEC_MSG_MIGRATION: scan-time migration of the four legacy files', () => {
    it('moves the queue files into inbox/ and the log files into archive/ and retires them', async () => {
        fs.writeFileSync(path.join(messagesDir, 'queue.json'), JSON.stringify([msg('q', '2026-01-03T00:00:00.000Z')]));
        fs.writeFileSync(path.join(jarvisDir, 'messages.json'), JSON.stringify([msg('m', '2026-01-04T00:00:00.000Z')]));
        fs.writeFileSync(path.join(messagesDir, 'log.json'), JSON.stringify([msg('l', '2026-01-01T00:00:00.000Z')]));
        fs.writeFileSync(path.join(jarvisDir, 'message-log.json'), JSON.stringify([msg('ml', '2026-01-02T00:00:00.000Z')]));

        const { readQueue, readArchive } = await store();

        expect(readQueue(messagesDir).map(m => m.text)).toEqual(['q', 'm']);
        expect(readArchive(messagesDir).map(m => m.text)).toEqual(['l', 'ml']);
        for (const legacy of [path.join(messagesDir, 'queue.json'), path.join(jarvisDir, 'messages.json'), path.join(messagesDir, 'log.json'), path.join(jarvisDir, 'message-log.json')]) {
            expect(fs.existsSync(legacy)).toBe(false);
        }
        expect(names(path.join(messagesDir, 'inbox'))[0]).toMatch(/^2026-01-03T00-00-00\.000Z-mig-[0-9a-f]{16}\.json$/);
    });

    it('popMessage migrates first, so a legacy message is received', async () => {
        fs.writeFileSync(path.join(jarvisDir, 'messages.json'), JSON.stringify([msg('old', '2026-01-01T00:00:00.000Z', 'X')]));

        const { popMessage } = await store();

        expect(popMessage(messagesDir, 'X').message?.text).toBe('old');
    });

    it('resumes after an interruption without duplicates', async () => {
        const entries = [msg('one', '2026-01-01T00:00:00.000Z'), msg('two', '2026-01-02T00:00:00.000Z')];
        fs.writeFileSync(path.join(messagesDir, 'queue.json'), JSON.stringify(entries));
        const { migrateLegacyMessageStore, readQueue } = await store();

        // First run is interrupted after the entries were written but before the legacy file was retired.
        hooks.unlink = () => { throw new Error('interrupted'); };
        migrateLegacyMessageStore(messagesDir);
        hooks.unlink = undefined;
        expect(fs.existsSync(path.join(messagesDir, 'queue.json'))).toBe(true);
        expect(readQueue(messagesDir)).toHaveLength(2);

        migrateLegacyMessageStore(messagesDir);
        migrateLegacyMessageStore(messagesDir);

        expect(readQueue(messagesDir)).toHaveLength(2);
        expect(fs.existsSync(path.join(messagesDir, 'queue.json'))).toBe(false);
    });

    it('renames a malformed legacy file to .corrupt without crashing the scan', async () => {
        fs.writeFileSync(path.join(messagesDir, 'queue.json'), '{broken');
        fs.writeFileSync(path.join(jarvisDir, 'messages.json'), JSON.stringify({ not: 'an array' }));

        const { readQueue } = await store();

        expect(readQueue(messagesDir)).toEqual([]);
        expect(fs.readFileSync(path.join(messagesDir, 'queue.json.corrupt'), 'utf8')).toBe('{broken');
        expect(fs.existsSync(path.join(jarvisDir, 'messages.json.corrupt'))).toBe(true);
    });

    it('writes nothing and creates no directory when no legacy file exists', async () => {
        const { readQueue, migrateLegacyMessageStore } = await store();

        migrateLegacyMessageStore(messagesDir);
        readQueue(messagesDir);

        expect(names(messagesDir)).toEqual([]);
    });
});

describe('SPEC_MSG_AUTODELIVER_STORE: opt-out delivery state', () => {
    it('defaults to active, preserves paused exceptions and retires legacy opt-in files without copying them', async () => {
        fs.writeFileSync(path.join(jarvisDir, 'autodelivery.json'), JSON.stringify(['A', 'B']));
        fs.writeFileSync(path.join(messagesDir, 'autodelivery.json'), JSON.stringify(['B', 'C']));
        fs.writeFileSync(path.join(messagesDir, 'delivery-paused.json'), JSON.stringify(['Paused']));

        const { readDeliveryPaused } = await store();

        expect(readDeliveryPaused(path.join(messagesDir, 'delivery-paused.json'))).toEqual(['Paused']);
        expect(fs.existsSync(path.join(jarvisDir, 'autodelivery.json'))).toBe(false);
        expect(fs.existsSync(path.join(messagesDir, 'autodelivery.json'))).toBe(false);
    });

    it('pauseDelivery and resumeDelivery persist exceptions atomically', async () => {
        const { pauseDelivery, resumeDelivery, readDeliveryPaused } = await store();
        const filePath = path.join(messagesDir, 'delivery-paused.json');

        pauseDelivery(filePath, 'A');
        pauseDelivery(filePath, 'A');
        pauseDelivery(filePath, 'B');
        expect(readDeliveryPaused(filePath)).toEqual(['A', 'B']);
        expect(names(messagesDir).filter(name => name.startsWith('.delivery-paused'))).toEqual([]);

        resumeDelivery(filePath, 'A');
        expect(readDeliveryPaused(filePath)).toEqual(['B']);
    });

    it('malformed state returns an empty paused list', async () => {
        const filePath = path.join(messagesDir, 'delivery-paused.json');
        fs.writeFileSync(filePath, '{broken', 'utf8');

        const { readDeliveryPaused } = await store();

        expect(readDeliveryPaused(filePath)).toEqual([]);
    });

    it('does not infer legacy deletion targets from an explicit paused-state path', async () => {
        const explicitJarvisDir = path.join(tmpDir, 'other', '.jarvis');
        const explicitMessagesDir = path.join(explicitJarvisDir, 'messages');
        const explicitPausedPath = path.join(explicitMessagesDir, 'delivery-paused.json');
        fs.mkdirSync(explicitMessagesDir, { recursive: true });
        fs.writeFileSync(path.join(explicitMessagesDir, 'autodelivery.json'), '[]');
        fs.writeFileSync(path.join(explicitJarvisDir, 'autodelivery.json'), '[]');
        fs.writeFileSync(path.join(messagesDir, 'autodelivery.json'), '["real-workspace-sentinel"]');

        const { readDeliveryPaused } = await store();
        expect(readDeliveryPaused(explicitPausedPath)).toEqual([]);

        expect(fs.readFileSync(path.join(explicitMessagesDir, 'autodelivery.json'), 'utf8')).toBe('[]');
        expect(fs.readFileSync(path.join(explicitJarvisDir, 'autodelivery.json'), 'utf8')).toBe('[]');
        expect(fs.readFileSync(path.join(messagesDir, 'autodelivery.json'), 'utf8')).toBe('["real-workspace-sentinel"]');
    });
});
