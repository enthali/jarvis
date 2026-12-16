// SPEC_FLOW_DATASERVICE, SPEC_FLOW_REQUEUE: the Flow reads archive/ and requeues into inbox/.

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { loadFlowData as loadFromCache, loadMessageLogEntries as logFromCache, ArchiveCache } from '../../packages/flow/src/dataService';
import { requeueToInbox } from '../../packages/flow/src/requeueService';

const loadFlowData = (dir: string) => loadFromCache(new ArchiveCache(dir));
const loadMessageLogEntries = (dir: string) => logFromCache(new ArchiveCache(dir));

let tmpDir: string;
let archiveDir: string;
let inboxDir: string;

beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-flow-arch-'));
    archiveDir = path.join(tmpDir, 'archive');
    inboxDir = path.join(tmpDir, 'inbox');
    fs.mkdirSync(archiveDir, { recursive: true });
});

afterEach(() => {
    vi.unstubAllGlobals();
    fs.rmSync(tmpDir, { recursive: true, force: true });
});

const entry = (text: string, timestamp: string) => ({ destination: 'A', sender: 'B', text, timestamp });

describe('SPEC_FLOW_DATASERVICE: archive reader', () => {
    it('reads every archive file, sorted by file name, newest first for the log viewer', async () => {
        fs.writeFileSync(path.join(archiveDir, '2026-01-02T00-00-00.000Z-b.json'), JSON.stringify(entry('second', '2026-01-02T00:00:00.000Z')));
        fs.writeFileSync(path.join(archiveDir, '2026-01-01T00-00-00.000Z-a.json'), JSON.stringify(entry('first', '2026-01-01T00:00:00.000Z')));

        expect((await loadMessageLogEntries(archiveDir)).map(e => e.text)).toEqual(['second', 'first']);
        expect((await loadFlowData(archiveDir)).entries).toHaveLength(2);
    });

    it('skips hidden tmp files and malformed files, and never modifies the archive', async () => {
        fs.writeFileSync(path.join(archiveDir, '.x.json.tmp'), '{"half');
        fs.writeFileSync(path.join(archiveDir, 'bad.json'), '{nope');
        fs.writeFileSync(path.join(archiveDir, 'ok.json'), JSON.stringify(entry('ok', '2026-01-01T00:00:00.000Z')));

        expect((await loadFlowData(archiveDir)).entries.map(e => e.text)).toEqual(['ok']);
        expect(fs.readdirSync(archiveDir).sort()).toEqual(['.x.json.tmp', 'bad.json', 'ok.json']);
    });

    it('a missing archive directory is an empty result', async () => {
        expect(await loadMessageLogEntries(path.join(tmpDir, 'nope'))).toEqual([]);
    });
});

describe('SPEC_FLOW_REQUEUE: requeueToInbox', () => {
    it('publishes a verbatim copy as a new inbox file, leaves no tmp file and does not touch archive/', async () => {
        const e = entry('again', '2026-01-01T00:00:00.000Z');
        fs.writeFileSync(path.join(archiveDir, 'orig.json'), JSON.stringify(e));

        const name = await requeueToInbox(inboxDir, e);

        expect(name).toMatch(/^2026-01-01T00-00-00\.000Z-[0-9a-f-]{36}\.json$/);
        expect(fs.readdirSync(inboxDir)).toEqual([name]);
        expect(JSON.parse(fs.readFileSync(path.join(inboxDir, name), 'utf8'))).toEqual(e);
        expect(fs.readdirSync(archiveDir)).toEqual(['orig.json']);
    });

    it('requeueing twice yields two distinct messages', async () => {
        const e = entry('twice', '2026-01-01T00:00:00.000Z');
        await requeueToInbox(inboxDir, e);
        await requeueToInbox(inboxDir, e);

        expect(fs.readdirSync(inboxDir)).toHaveLength(2);
    });

    it('rejects a foreign destination before writing', async () => {
        const e = { ...entry('remote', '2026-01-01T00:00:00.000Z'), destination: 'A:other' };

        await expect(requeueToInbox(inboxDir, e)).rejects.toThrow(/another workspace/);
        expect(fs.existsSync(inboxDir)).toBe(false);
    });

    it('renders Requeue only for an eligible local entry', async () => {
        const posted: unknown[] = [];
        const listeners: Record<string, (event: MessageEvent) => void> = {};
        const buttonCache = new Map<string, {
            dataset: { index: string }; disabled: boolean; textContent: string;
            addEventListener: (type: string, listener: () => void) => void; click: () => void;
        }>();
        const buttons = () => {
            const matches = [...list.innerHTML.matchAll(/<button class="requeue-btn" data-index="(\d+)"/g)];
            return matches.map(match => buttonCache.get(match[1]) ?? (() => {
                const button = {
                    dataset: { index: match[1] },
                    disabled: false,
                    textContent: 'Requeue',
                    addEventListener: (_type: string, listener: () => void) => { button.click = listener; },
                    click: () => {},
                };
                buttonCache.set(match[1], button);
                return button;
            })());
        };
        const element = () => ({
            style: { display: '' },
            innerHTML: '',
            scrollTop: 0,
            addEventListener: () => {},
        });
        const root = element();
        const list = {
            ...element(),
            querySelectorAll: buttons,
        };
        const elements: Record<string, ReturnType<typeof element>> = {
            'log-root': root,
            'log-list': list,
            'log-empty': element(),
            'jump-to-top-btn': element(),
        };
        vi.resetModules();
        vi.stubGlobal('document', { getElementById: (id: string) => elements[id] });
        vi.stubGlobal('window', { addEventListener: (type: string, listener: (event: MessageEvent) => void) => { listeners[type] = listener; } });
        vi.stubGlobal('acquireVsCodeApi', () => ({ postMessage: (message: unknown) => { posted.push(message); } }));

        await import('../../packages/flow/webview/logviewer');
        listeners.message({ data: { type: 'logData', payload: [
            { destination: 'Remote:workspace', sender: 'Lead', text: 'outgoing', timestamp: '2026-01-01T00:00:00.000Z' },
            { destination: 'Local', sender: 'Remote:workspace', text: 'incoming', timestamp: '2026-01-01T00:00:01.000Z' },
            { destination: 'Local', sender: 'User', text: '', timestamp: '2026-01-01T00:00:02.000Z' },
        ] } } as MessageEvent);
        const rendered = buttons();

        expect(rendered.map(button => button.dataset.index)).toEqual(['1']);
        rendered[0].click();
        expect(posted).toContainEqual({ type: 'requeue', entry: expect.objectContaining({ destination: 'Local' }) });
        expect(list.innerHTML).toContain('(content not logged)');
        expect(rendered.map(button => button.dataset.index)).not.toContain('2');
    });
});
