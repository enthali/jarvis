/**
 * flow-async-incremental-archive: requirement-level (black-box) tests derived from
 * REQ_FLOW_DATASOURCE AC-6..AC-8, REQ_FLOW_WEBVIEWPANEL AC-4 and REQ_FLOW_LOGVIEWER AC-14.
 * They use only the public entry points (ArchiveCache, loadFlowData, loadMessageLogEntries,
 * createArchiveFeed) and real files.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { ArchiveCache, loadFlowData, loadMessageLogEntries } from '../../packages/flow/src/dataService';
import { createArchiveFeed } from '../../packages/flow/src/archiveFeed';

type Handler = (uri: { fsPath: string }) => void;
const watchers: Array<{ pattern: { base: { fsPath: string }; pattern: string }; handlers: Handler[]; dispose: ReturnType<typeof vi.fn> }> = [];

vi.mock('vscode', async importOriginal => {
    const actual = await importOriginal<typeof import('vscode')>();
    return {
        ...actual,
        RelativePattern: class { constructor(public base: { fsPath: string }, public pattern: string) {} },
        workspace: {
            ...actual.workspace,
            createFileSystemWatcher: vi.fn((pattern: { base: { fsPath: string }; pattern: string }) => {
                const handlers: Handler[] = [];
                const subscribe = (h: Handler) => { handlers.push(h); return { dispose: vi.fn() }; };
                const watcher = { pattern, handlers, dispose: vi.fn(), onDidCreate: subscribe, onDidChange: subscribe, onDidDelete: subscribe };
                watchers.push(watcher);
                return watcher;
            }),
        },
    };
});

const stamp = (i: number) => `2026-01-01T00-00-${('0' + i).slice(-2)}.000Z`;
const iso = (i: number) => `2026-01-01T00:00:${('0' + i).slice(-2)}.000Z`;
const entry = (i: number, extra: object = {}) => ({ destination: 'B', sender: 'A', text: `m${i}`, timestamp: iso(i), ...extra });

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'flow-req-'));
const writePrefixed = (dir: string, i: number, body: unknown = entry(i)) =>
    fs.writeFileSync(path.join(dir, `${stamp(i)}-id.json`), typeof body === 'string' ? body : JSON.stringify(body));

const dirs: string[] = [];
const archive = () => { const d = tmp(); dirs.push(d); return d; };
afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    watchers.length = 0;
    for (const d of dirs.splice(0)) { fs.rmSync(d, { recursive: true, force: true }); }
});

async function fullRead(dir: string, cap: number): Promise<string[]> {
    const cache = new ArchiveCache(dir);
    await cache.sync();
    return cache.snapshot().slice(-cap).map(e => e.text);
}

describe('REQ_FLOW_DATASOURCE AC-8: a capped load returns what a whole-archive read returns', () => {
    it('mixed prefixed, act- and unprefixed names, hidden and non-json files, for several caps', async () => {
        const dir = archive();
        for (let i = 0; i < 12; i++) { writePrefixed(dir, i); }
        fs.writeFileSync(path.join(dir, 'act-1.json'), JSON.stringify(entry(100, { timestamp: iso(4) })));
        fs.writeFileSync(path.join(dir, 'act-2.json'), JSON.stringify(entry(101, { timestamp: iso(58) })));
        fs.writeFileSync(path.join(dir, 'plain.json'), JSON.stringify(entry(102, { timestamp: iso(7) })));
        fs.writeFileSync(path.join(dir, '.hidden.json'), JSON.stringify(entry(103, { timestamp: iso(59) })));
        fs.writeFileSync(path.join(dir, 'note.txt'), 'x');
        fs.mkdirSync(path.join(dir, 'folder.json'));
        for (const cap of [1, 2, 3, 5, 12, 30]) {
            const capped = (await loadFlowData(new ArchiveCache(dir), cap)).entries.map(e => e.text);
            expect(capped, `cap ${cap}`).toEqual(await fullRead(dir, cap));
        }
    });

    it('equal timestamps across files keep the filename tie-break', async () => {
        const dir = archive();
        for (const name of ['2026-01-01T00-00-01.000Z-b.json', '2026-01-01T00-00-01.000Z-a.json', '2026-01-01T00-00-01.000Z-c.json']) {
            fs.writeFileSync(path.join(dir, name), JSON.stringify(entry(1, { text: name })));
        }
        const capped = (await loadFlowData(new ArchiveCache(dir), 2)).entries.map(e => e.text);
        expect(capped).toEqual(await fullRead(dir, 2));
    });

    // The newest files are not valid entries, so entries a whole-archive read would return are older than the window.
    it('unparsable newest files do not hide older valid entries from a capped load', async () => {
        const dir = archive();
        for (let i = 0; i < 6; i++) { writePrefixed(dir, i); }
        for (let i = 6; i < 9; i++) { writePrefixed(dir, i, '{broken'); }
        const capped = (await loadFlowData(new ArchiveCache(dir), 3)).entries.map(e => e.text);
        expect(capped).toEqual(['m3', 'm4', 'm5']);
        expect(capped).toEqual(await fullRead(dir, 3));
    });

    it('newest files with missing fields do not hide older valid entries from a capped load', async () => {
        const dir = archive();
        for (let i = 0; i < 4; i++) { writePrefixed(dir, i); }
        writePrefixed(dir, 4, { sender: 'A' });
        writePrefixed(dir, 5, { sender: 'A' });
        const capped = (await loadFlowData(new ArchiveCache(dir), 2)).entries.map(e => e.text);
        expect(capped).toEqual(['m2', 'm3']);
    });
});

describe('REQ_FLOW_DATASOURCE AC-7: files are read at most once', () => {
    it('raising the cap reads only the files not yet read, and the result equals a whole read', async () => {
        const dir = archive();
        for (let i = 0; i < 20; i++) { writePrefixed(dir, i); }
        const cache = new ArchiveCache(dir);
        const expected = await fullRead(dir, 12);
        const spy = vi.spyOn(fs.promises, 'readFile');
        const first = await loadFlowData(cache, 5);
        expect(first.entries.map(e => e.text)).toEqual(['m15', 'm16', 'm17', 'm18', 'm19']);
        const second = await loadFlowData(cache, 12);
        expect(second.entries.map(e => e.text)).toEqual(expected);
        const names = spy.mock.calls.map(c => String(c[0]));
        expect(new Set(names).size).toBe(names.length);
        expect(names).toHaveLength(12);
    });

    it('the message log lists every entry even when a capped load warmed the cache first', async () => {
        const dir = archive();
        for (let i = 0; i < 15; i++) { writePrefixed(dir, i); }
        const cache = new ArchiveCache(dir);
        await loadFlowData(cache, 3);
        const log = await loadMessageLogEntries(cache);
        expect(log).toHaveLength(15);
        expect(log[0].text).toBe('m14');
        expect(log[14].text).toBe('m0');
    });

    it('a name that could not be read is read again by the next load, and a deleted file leaves the result', async () => {
        const dir = archive();
        for (let i = 0; i < 3; i++) { writePrefixed(dir, i); }
        const cache = new ArchiveCache(dir);
        const real = fs.promises.readFile.bind(fs.promises);
        let failOnce = true;
        vi.spyOn(fs.promises, 'readFile').mockImplementation(((p: fs.PathLike, ...rest: unknown[]) => {
            if (failOnce && String(p).includes(stamp(1))) {
                failOnce = false;
                return Promise.reject(Object.assign(new Error('busy'), { code: 'EBUSY' }));
            }
            return (real as (...a: unknown[]) => Promise<unknown>)(p, ...rest);
        }) as never);
        await cache.sync();
        expect(cache.snapshot().map(e => e.text)).toEqual(['m0', 'm2']);
        await cache.sync();
        expect(cache.snapshot().map(e => e.text)).toEqual(['m0', 'm1', 'm2']);
        fs.rmSync(path.join(dir, `${stamp(0)}-id.json`));
        await cache.sync();
        expect(cache.snapshot().map(e => e.text)).toEqual(['m1', 'm2']);
    });

    it('an unreadable directory rejects that load only; the next load recovers', async () => {
        const dir = archive();
        writePrefixed(dir, 1);
        const cache = new ArchiveCache(dir);
        const spy = vi.spyOn(fs.promises, 'readdir').mockRejectedValueOnce(Object.assign(new Error('denied'), { code: 'EACCES' }));
        await expect(cache.sync()).rejects.toThrow('denied');
        spy.mockRestore();
        await cache.sync();
        expect(cache.snapshot()).toHaveLength(1);
    });

    it('an archive directory that appears later is picked up by the same cache', async () => {
        const dir = path.join(archive(), 'archive');
        const cache = new ArchiveCache(dir);
        await cache.sync();
        expect(cache.snapshot()).toEqual([]);
        fs.mkdirSync(dir);
        writePrefixed(dir, 1);
        await cache.sync();
        expect(cache.snapshot()).toHaveLength(1);
    });

    it('overlapping loads with different windows end with the widest content', async () => {
        const dir = archive();
        for (let i = 0; i < 10; i++) { writePrefixed(dir, i); }
        const cache = new ArchiveCache(dir);
        await Promise.all([cache.sync(2), cache.sync(), cache.sync(3)]);
        expect(cache.snapshot()).toHaveLength(10);
        const other = new ArchiveCache(dir);
        await Promise.all([other.sync(), other.sync(2)]);
        expect(other.snapshot()).toHaveLength(10);
    });
});

describe('REQ_FLOW_DATASOURCE AC-6: no synchronous archive access', () => {
    // fs exports cannot be spied in ESM, so the reading and watching sources are checked directly.
    it.each(['dataService.ts', 'archiveFeed.ts', 'loadGate.ts', 'extension.ts'])('%s uses no synchronous fs call and no interval timer', file => {
        const source = fs.readFileSync(path.resolve(__dirname, '../../packages/flow/src', file), 'utf8');
        expect(source).not.toMatch(/\b(readdir|readFile|stat|lstat|exists|access|open)Sync\b/);
        expect(source).not.toMatch(/\bsetInterval\b/);
    });

    it('loading reads through fs.promises only', async () => {
        const dir = archive();
        for (let i = 0; i < 3; i++) { writePrefixed(dir, i); }
        const readdir = vi.spyOn(fs.promises, 'readdir');
        const readFile = vi.spyOn(fs.promises, 'readFile');
        await loadFlowData(new ArchiveCache(dir), 2);
        await loadMessageLogEntries(new ArchiveCache(dir));
        expect(readdir).toHaveBeenCalled();
        expect(readFile).toHaveBeenCalled();
    });
});

describe('REQ_FLOW_WEBVIEWPANEL AC-4 / REQ_FLOW_DATASOURCE AC-7: ArchiveFeed', () => {
    const resolver = (state: { root: string | undefined }) => ({ resolveRoot: () => state.root });
    const mkRoot = () => { const r = tmp(); dirs.push(r); fs.mkdirSync(path.join(r, '.jarvis', 'messages', 'archive'), { recursive: true }); return r; };
    const archiveOf = (r: string) => path.join(r, '.jarvis', 'messages', 'archive');
    const fire = (i: number, name = 'a.json') => watchers[i].handlers.forEach(h => h({ fsPath: path.join(archiveOf('x'), name) }));

    it('watches archive/*.json under the resolved root and shares one cache per root', () => {
        const root = mkRoot();
        const one = createArchiveFeed(resolver({ root }));
        const two = createArchiveFeed(resolver({ root }));
        expect(one.cache).toBeDefined();
        expect(two.cache).toBe(one.cache);
        expect(watchers[0].pattern.base.fsPath).toBe(path.join(root, '.jarvis', 'messages'));
        expect(watchers[0].pattern.pattern).toBe('archive/*.json');
        one.dispose();
        two.dispose();
    });

    it('a root change swaps the cache and watcher; same root reports no change; content of the old root is not reused', async () => {
        const rootA = mkRoot();
        const rootB = mkRoot();
        writePrefixed(archiveOf(rootA), 1);
        const state = { root: rootA as string | undefined };
        const feed = createArchiveFeed(resolver(state));
        await feed.cache!.sync();
        expect(feed.cache!.snapshot()).toHaveLength(1);
        expect(feed.rebind()).toBe(false);
        state.root = rootB;
        expect(feed.rebind()).toBe(true);
        expect(watchers[0].dispose).toHaveBeenCalledOnce();
        await feed.cache!.sync();
        expect(feed.cache!.snapshot()).toEqual([]);
        state.root = undefined;
        expect(feed.rebind()).toBe(true);
        expect(feed.cache).toBeUndefined();
        expect(watchers[1].dispose).toHaveBeenCalledOnce();
        expect(feed.rebind()).toBe(false);
        feed.dispose();
    });

    it('after the last holder is gone a new feed starts with an empty cache and reads the files again', async () => {
        const root = mkRoot();
        writePrefixed(archiveOf(root), 1);
        const first = createArchiveFeed(resolver({ root }));
        await first.cache!.sync();
        first.dispose();
        const spy = vi.spyOn(fs.promises, 'readFile');
        const again = createArchiveFeed(resolver({ root }));
        await again.cache!.sync();
        expect(spy).toHaveBeenCalledTimes(1);
        again.dispose();
    });

    it('coalesces a burst into one notification, ignores hidden names, and stays silent after dispose', () => {
        vi.useFakeTimers();
        const root = mkRoot();
        const feed = createArchiveFeed(resolver({ root }));
        const listener = vi.fn();
        feed.onDidChange(listener);
        for (let i = 0; i < 20; i++) { fire(0); vi.advanceTimersByTime(20); }
        expect(listener).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1000);
        expect(listener).toHaveBeenCalledTimes(1);
        fire(0, '.tmp.json');
        vi.advanceTimersByTime(1000);
        expect(listener).toHaveBeenCalledTimes(1);
        fire(0);
        feed.dispose();
        vi.advanceTimersByTime(1000);
        expect(listener).toHaveBeenCalledTimes(1);
    });

    it('a notification pending for the old root is dropped when the root changes', () => {
        vi.useFakeTimers();
        const rootA = mkRoot();
        const rootB = mkRoot();
        const state = { root: rootA as string | undefined };
        const feed = createArchiveFeed(resolver(state));
        const listener = vi.fn();
        feed.onDidChange(listener);
        fire(0);
        state.root = rootB;
        feed.rebind();
        vi.advanceTimersByTime(1000);
        expect(listener).not.toHaveBeenCalled();
        fire(1);
        vi.advanceTimersByTime(1000);
        expect(listener).toHaveBeenCalledTimes(1);
        feed.dispose();
    });

    it('creates no interval timer', () => {
        const intervals = vi.spyOn(globalThis, 'setInterval');
        const feed = createArchiveFeed(resolver({ root: mkRoot() }));
        fire(0);
        feed.dispose();
        expect(intervals).not.toHaveBeenCalled();
        void vscode;
    });
});
