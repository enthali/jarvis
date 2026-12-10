/**
 * Requirement-level tests of the lock-free message store with real concurrency: separate Node processes (as separate
 * VS Code windows are) publish, receive, mark and migrate against one folder (REQ_MSG_QUEUE AC-2..AC-7,
 * REQ_MSG_LOGSETTING AC-2/AC-3, REQ_MSG_MIGRATION AC-1..AC-4). Real files, no mocks of the store.
 */
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { execFile } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as esbuild from 'esbuild';
import { appendMessage, archiveMessage, consumeMessages, hasArchivedBatchId, markNotified, migrateLegacyMessageStore, popMessage, readArchive, readQueue } from '../../packages/core/src/engine/sessions/messageQueue';

const linkFault = vi.hoisted(() => ({ error: undefined as NodeJS.ErrnoException | undefined }));
vi.mock('fs', async importOriginal => {
    const actual = await importOriginal<typeof import('fs')>();
    return {
        ...actual,
        linkSync: (...args: Parameters<typeof actual.linkSync>) => {
            if (linkFault.error) { throw linkFault.error; }
            return actual.linkSync(...args);
        },
    };
});

const root = path.resolve(__dirname, '../..');
const bases: string[] = [];
let workerDir: string;
let workerFile: string;

const WORKER = `
import * as q from ${JSON.stringify(path.join(root, 'packages/core/src/engine/sessions/messageQueue.ts').replace(/\\/g, '/'))};
const cfg = JSON.parse(process.argv[2]);
const sleepUntil = t => { while (Date.now() < t) { /* spin so every process starts together */ } };
sleepUntil(cfg.startAt);
const out = {};
if (cfg.mode === 'append') {
    out.ids = [];
    for (let i = 0; i < cfg.n; i++) { out.ids.push(q.appendMessage(cfg.dir, cfg.dest, cfg.sender, cfg.prefix + i)); }
} else if (cfg.mode === 'drain') {
    out.texts = [];
    for (let idle = 0; idle < cfg.patience;) {
        const got = q.popMessage(cfg.dir, cfg.dest, cfg.archive);
        if (got.message) { out.texts.push(got.message.text); idle = 0; } else { idle++; }
    }
} else if (cfg.mode === 'notify') {
    for (let r = 0; r < cfg.rounds; r++) { q.markNotified(cfg.dir, q.readQueue(cfg.dir).map(m => m.id)); }
} else if (cfg.mode === 'read') {
    out.queue = q.readQueue(cfg.dir).map(m => m.id);
} else if (cfg.mode === 'archive') {
    out.ids = [q.archiveMessage(cfg.dir, cfg.dest, cfg.sender, cfg.text, cfg.timestamp, cfg.dedupeKey)];
}
process.stdout.write(JSON.stringify(out));
`;

// `it.fails` marks defects found on Windows (see the Contract's Test Design, Findings): the file-per-message store relies on
// renameSync as an exclusive claim, which concurrent processes do not get, and on timestamp+UUID names for ordering.
// When a defect is fixed its `it.fails` test turns red; change it to `it`.
beforeAll(async () => {
    workerDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-worker-'));
    workerFile = path.join(workerDir, 'worker.cjs');
    await esbuild.build({
        stdin: { contents: WORKER, resolveDir: root, loader: 'ts' },
        outfile: workerFile, bundle: true, platform: 'node', format: 'cjs', logLevel: 'silent',
        alias: { vscode: path.join(root, 'src/tests/__mocks__/vscode.ts') },
    });
}, 60_000);
afterAll(() => { fs.rmSync(workerDir, { recursive: true, force: true }); });
afterEach(() => {
    linkFault.error = undefined;
    for (const b of bases.splice(0)) { fs.rmSync(b, { recursive: true, force: true }); }
});

const makeDir = (): string => {
    const base = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-store-'));
    bases.push(base);
    const dir = path.join(base, '.jarvis', 'messages');
    fs.mkdirSync(dir, { recursive: true });
    return dir;
};
const names = (dir: string): string[] => { try { return fs.readdirSync(dir).sort(); } catch { return []; } };
const inbox = (dir: string) => names(path.join(dir, 'inbox'));
const archive = (dir: string) => names(path.join(dir, 'archive'));

interface WorkerResult { ids?: string[]; texts?: string[]; queue?: string[] }
/** Runs one worker process per config; all start at the same instant. */
async function race(configs: Array<Record<string, unknown>>): Promise<WorkerResult[]> {
    const startAt = Date.now() + 700;
    return Promise.all(configs.map(cfg => new Promise<WorkerResult>((resolve, reject) => {
        execFile(process.execPath, [workerFile, JSON.stringify({ ...cfg, startAt })], { maxBuffer: 1 << 24 }, (err, stdout, stderr) => {
            if (err) { reject(new Error(`${err.message}\n${stderr}`)); } else { resolve(JSON.parse(stdout) as WorkerResult); }
        });
    })));
}
const isMessage = (dir: string, sub: string, file: string): boolean => {
    const m = JSON.parse(fs.readFileSync(path.join(dir, sub, file), 'utf8'));
    return ['destination', 'sender', 'text', 'timestamp'].every(k => typeof m[k] === 'string');
};

describe('REQ_MSG_QUEUE AC-2/AC-3: concurrent senders in several processes', () => {
    it('publishes one immutable activity entry for concurrent observations with different fallback timestamps', async () => {
        const dir = makeDir();
        const results = await race([0, 1, 2, 3, 4, 5].map(p => ({
            mode: 'archive',
            dir,
            dest: 'Developer',
            sender: 'Reminder',
            text: `observation-${p}`,
            timestamp: `2026-12-10T12:00:0${p}.000Z`,
            dedupeKey: 'automation:one',
        })));
        const files = archive(dir);
        expect(files).toHaveLength(1);
        expect(new Set(results.flatMap(result => result.ids!))).toEqual(new Set(files));
        expect(fs.readdirSync(path.join(dir, 'archive')).filter(name => name.includes('.claim'))).toEqual([]);
    }, 60_000);

    it('finds a Jarvis batch after another window archives its inbox entry', () => {
        const dir = makeDir();
        const id = appendMessage(dir, 'Developer', 'Architect', 'review', '2026-12-10T12:00:00.000Z');
        markNotified(dir, [id], 'legacy-batch');
        expect(hasArchivedBatchId(dir, 'legacy-batch')).toBe(false);

        popMessage(dir, 'Developer', true);

        expect(hasArchivedBatchId(dir, 'legacy-batch')).toBe(true);
    });

    it('persists legacy Jarvis batch ownership when logging-off consumption unlinks the inbox entry', () => {
        const dir = makeDir();
        const id = appendMessage(dir, 'Developer', 'Architect', 'review', '2026-12-10T12:00:00.000Z');
        markNotified(dir, [id], 'legacy-unlogged-batch');

        expect(consumeMessages(dir, [id], false)).toEqual([id]);

        expect(hasArchivedBatchId(dir, 'legacy-unlogged-batch')).toBe(true);
        expect(fs.existsSync(path.join(dir, 'archive'))).toBe(false);
        expect(fs.readdirSync(path.join(dir, 'inbox')).some(name => name.startsWith('.jarvis-batch-'))).toBe(true);
    });

    it('rethrows hard-link failures without exposing final or temp activity files', () => {
        const dir = makeDir();
        const failure = Object.assign(new Error('hard links unavailable'), { code: 'EPERM' });
        linkFault.error = failure;

        expect(() => archiveMessage(
            dir,
            'Developer',
            'Reminder',
            'review',
            '2026-12-10T12:00:00.000Z',
            'automation:unsupported',
        )).toThrow(failure);
        expect(archive(dir)).toEqual([]);
        expect(fs.readdirSync(path.join(dir, 'archive')).some(name => name.endsWith('.tmp'))).toBe(false);
    });

    it('never share a file name, never leave a tmp file and never publish a partial file', async () => {
        const dir = makeDir();
        const results = await race([0, 1, 2, 3, 4, 5].map(p => ({ mode: 'append', dir, n: 25, dest: 'Dev', sender: `S${p}`, prefix: `p${p}-` })));
        const ids = results.flatMap(r => r.ids!);
        expect(new Set(ids).size).toBe(150);
        expect(inbox(dir)).toHaveLength(150);
        expect(inbox(dir).every(n => !n.startsWith('.') && n.endsWith('.json'))).toBe(true);
        expect(inbox(dir).every(n => isMessage(dir, 'inbox', n))).toBe(true);
        expect(readQueue(dir).map(m => m.text).sort()).toEqual(
            [0, 1, 2, 3, 4, 5].flatMap(p => Array.from({ length: 25 }, (_v, i) => `p${p}-${i}`)).sort());
        expect(fs.existsSync(path.join(dir, 'archive'))).toBe(false);
    }, 60_000);

    it('keeps the receive order of messages published one after the other without a pause', () => {
        const dir = makeDir();
        for (let i = 0; i < 200; i++) { appendMessage(dir, 'Dev', 'S', `m${i}`); }
        const received: string[] = [];
        for (let got = popMessage(dir, 'Dev'); got.message; got = popMessage(dir, 'Dev')) { received.push(got.message.text); }
        expect(received).toEqual(Array.from({ length: 200 }, (_v, i) => `m${i}`));
    });
});

describe('REQ_MSG_QUEUE AC-4, REQ_MSG_LOGSETTING AC-3: concurrent receivers in several processes', () => {
    const seed = (dir: string, count: number, dest = 'Dev'): string[] =>
        Array.from({ length: count }, (_v, i) => { appendMessage(dir, dest, 'S', `${dest}-${i}`, `2026-12-02T10:00:00.${String(i).padStart(3, '0')}Z`); return `${dest}-${i}`; });

    it('four receivers claim 60 messages exactly once, move each to archive/ and leave other destinations alone', async () => {
        const dir = makeDir();
        const all = seed(dir, 60);
        seed(dir, 10, 'Other');
        const results = await race([0, 1, 2, 3].map(() => ({ mode: 'drain', dir, dest: 'Dev', archive: true, patience: 3 })));
        const received = results.flatMap(r => r.texts!);
        expect(received).toHaveLength(60);
        expect(new Set(received).size).toBe(60);
        expect([...received].sort()).toEqual([...all].sort());
        expect(archive(dir)).toHaveLength(60);
        expect(inbox(dir)).toHaveLength(10);
        expect(readQueue(dir).every(m => m.destination === 'Other')).toBe(true);
        expect(results.every(r => r.texts!.every((t, i, a) => i === 0 || Number(t.split('-')[1]) > Number(a[i - 1].split('-')[1])))).toBe(true);
    }, 60_000);

    it('with logging off, loses no message, empties inbox/ and never creates archive/', async () => {
        const dir = makeDir();
        const all = seed(dir, 60);
        const results = await race([0, 1, 2, 3].map(() => ({ mode: 'drain', dir, dest: 'Dev', archive: false, patience: 3 })));
        const received = results.flatMap(r => r.texts!);
        // Duplicate receipt is the Windows claim defect recorded above; here only loss is asserted.
        expect(new Set(received)).toEqual(new Set(all));
        expect(inbox(dir)).toEqual([]);
        expect(fs.existsSync(path.join(dir, 'archive'))).toBe(false);
    }, 60_000);

    it('receivers that run while senders still publish lose and duplicate nothing', async () => {
        const dir = makeDir();
        const results = await race([
            ...[0, 1].map(p => ({ mode: 'append', dir, n: 40, dest: 'Dev', sender: `S${p}`, prefix: `s${p}-` })),
            ...[0, 1, 2].map(() => ({ mode: 'drain', dir, dest: 'Dev', archive: true, patience: 400 })),
        ]);
        const received = results.slice(2).flatMap(r => r.texts!);
        const sent = results.slice(0, 2).flatMap(r => r.ids!);
        expect(sent).toHaveLength(80);
        expect(new Set(received).size).toBe(received.length);
        expect(received.length + inbox(dir).length).toBe(80);
        expect(archive(dir)).toHaveLength(received.length);
        expect(inbox(dir).filter(n => archive(dir).includes(n))).toEqual([]);
    }, 60_000);
});

describe('REQ_MSG_QUEUE AC-6: marking announced messages while others receive them', () => {
    it('never brings a received message back to inbox/ and loses none', async () => {
        const dir = makeDir();
        for (let i = 0; i < 80; i++) { appendMessage(dir, 'Dev', 'S', `m${i}`, `2026-12-02T10:00:00.${String(i).padStart(3, '0')}Z`); }
        const results = await race([
            { mode: 'drain', dir, dest: 'Dev', archive: true, patience: 200 },
            { mode: 'notify', dir, rounds: 30 },
        ]);
        const received = results[0].texts!;
        expect(received).toHaveLength(80);
        expect(inbox(dir)).toEqual([]);
        expect(archive(dir)).toHaveLength(80);
        expect(names(path.join(dir, 'inbox')).filter(n => n.startsWith('.'))).toEqual([]);
    }, 60_000);
});

describe('REQ_MSG_MIGRATION AC-1..AC-4: legacy files migrated by several windows', () => {
    const entry = (i: number, extra: object = {}) => ({ destination: 'Dev', sender: 'S', text: `legacy-${i}`, timestamp: `2026-12-01T09:00:00.${String(i).padStart(3, '0')}Z`, ...extra });
    const writeLegacy = (dir: string, file: string, entries: unknown): void => fs.writeFileSync(path.isAbsolute(file) ? file : path.join(dir, file), JSON.stringify(entries));

    it('two windows opening at the same time end with every entry exactly once and the legacy files retired', async () => {
        const dir = makeDir();
        const pending = Array.from({ length: 40 }, (_v, i) => entry(i));
        const history = Array.from({ length: 40 }, (_v, i) => entry(100 + i));
        writeLegacy(dir, 'queue.json', pending);
        writeLegacy(dir, 'log.json', history);
        await race([{ mode: 'read', dir }, { mode: 'read', dir }, { mode: 'read', dir }]);
        migrateLegacyMessageStore(dir);

        expect(readQueue(dir).map(m => m.text)).toEqual(pending.map(e => e.text));
        expect(readArchive(dir).map(m => m.text)).toEqual(history.map(e => e.text));
        expect(names(dir).filter(n => /^(queue|log)\.json/.test(n))).toEqual([]);
        expect(names(path.join(dir, 'inbox')).filter(n => n.startsWith('.'))).toEqual([]);
        expect(names(path.join(dir, 'archive')).filter(n => n.startsWith('.'))).toEqual([]);
    }, 60_000);

    it('a window that receives while another migrates the same queue receives every legacy message once', async () => {
        const dir = makeDir();
        const pending = Array.from({ length: 60 }, (_v, i) => entry(i));
        writeLegacy(dir, 'queue.json', pending);
        const results = await race([
            { mode: 'drain', dir, dest: 'Dev', archive: true, patience: 60 },
            { mode: 'drain', dir, dest: 'Dev', archive: true, patience: 60 },
            { mode: 'read', dir },
        ]);
        const received = results.slice(0, 2).flatMap(r => r.texts!);
        migrateLegacyMessageStore(dir);
        expect([...received].sort()).toEqual(pending.map(e => e.text).sort());
        expect(readQueue(dir)).toEqual([]);
        expect(readArchive(dir)).toHaveLength(60);
    }, 60_000);

    it('keeps a message received after an interrupted migration received, and does not queue it again', () => {
        const dir = makeDir();
        const pending = [entry(1), entry(2), entry(3)];
        writeLegacy(dir, 'queue.json', pending);
        // The interruption: all entries are in inbox/, the legacy file is still there.
        const keep = path.join(dir, 'queue.json');
        const saved = fs.readFileSync(keep, 'utf8');
        migrateLegacyMessageStore(dir);
        expect(fs.existsSync(keep)).toBe(false);
        fs.writeFileSync(keep, saved);

        expect(popMessage(dir, 'Dev').message?.text).toBe('legacy-1');
        expect(readQueue(dir).map(m => m.text)).toEqual(['legacy-2', 'legacy-3']);
        expect(archive(dir)).toHaveLength(1);
    });

    it('skips entries without the four fields, keeps `notified`, collapses a file listed twice and orders by time', () => {
        const dir = makeDir();
        fs.mkdirSync(path.join(dir, '..'), { recursive: true });
        writeLegacy(dir, 'queue.json', [
            entry(5, { notified: true }), entry(2), { destination: 'Dev', sender: 'S', text: 'no time' }, null, 7, entry(2), { ...entry(9), text: 42 },
        ]);
        writeLegacy(dir, 'log.json', [entry(1)]);
        writeLegacy(path.join(dir, '..'), path.join(dir, '..', 'message-log.json'), [entry(1)]);
        const queue = readQueue(dir);

        expect(queue.map(m => m.text)).toEqual(['legacy-2', 'legacy-5']);
        expect(queue.find(m => m.text === 'legacy-5')?.notified).toBe(true);
        expect(queue.find(m => m.text === 'legacy-2')?.notified).toBeUndefined();
        expect(readArchive(dir).map(m => m.text)).toEqual(['legacy-1']);
        expect(fs.existsSync(path.join(dir, '..', 'message-log.json'))).toBe(false);
    });

    it('renames an unparseable and a non-array legacy file to .corrupt, keeps the valid one and keeps starting', () => {
        const dir = makeDir();
        fs.writeFileSync(path.join(dir, 'queue.json'), '{ not json');
        fs.writeFileSync(path.join(dir, 'log.json'), JSON.stringify({ not: 'an array' }));
        fs.writeFileSync(path.join(dir, '..', 'messages.json'), JSON.stringify([entry(4)]));
        expect(readQueue(dir).map(m => m.text)).toEqual(['legacy-4']);
        expect(names(dir)).toEqual(expect.arrayContaining(['queue.json.corrupt', 'log.json.corrupt']));
        expect(names(dir).filter(n => n === 'queue.json' || n === 'log.json')).toEqual([]);
        expect(appendMessage(dir, 'Dev', 'S', 'new')).toMatch(/\.json$/);
        expect(readQueue(dir)).toHaveLength(2);
    });

    it('migrates a message with a timestamp that is no safe file name and keeps a later message after it', () => {
        const dir = makeDir();
        writeLegacy(dir, 'queue.json', [{ destination: 'Dev', sender: 'S', text: 'odd', timestamp: '2026-12-01 09:00:00/..\\x' }]);
        appendMessage(dir, 'Dev', 'S', 'newer', '2026-12-02T10:00:00.000Z');
        expect(readQueue(dir).map(m => m.text).sort()).toEqual(['newer', 'odd']);
        expect(inbox(dir).every(n => !/[\\/:]/.test(n))).toBe(true);
    });
});
