// SPEC_FLOW_DATASERVICE, SPEC_FLOW_REQUEUE: the Flow reads archive/ and requeues into inbox/.

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { loadFlowData, loadMessageLogEntries } from '../../packages/flow/src/dataService';
import { requeueToInbox } from '../../packages/flow/src/requeueService';

let tmpDir: string;
let archiveDir: string;
let inboxDir: string;

beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-flow-arch-'));
    archiveDir = path.join(tmpDir, 'archive');
    inboxDir = path.join(tmpDir, 'inbox');
    fs.mkdirSync(archiveDir, { recursive: true });
});

afterEach(() => { fs.rmSync(tmpDir, { recursive: true, force: true }); });

const entry = (text: string, timestamp: string) => ({ destination: 'A', sender: 'B', text, timestamp });

describe('SPEC_FLOW_DATASERVICE: archive reader', () => {
    it('reads every archive file, sorted by file name, newest first for the log viewer', () => {
        fs.writeFileSync(path.join(archiveDir, '2026-01-02T00-00-00.000Z-b.json'), JSON.stringify(entry('second', '2026-01-02T00:00:00.000Z')));
        fs.writeFileSync(path.join(archiveDir, '2026-01-01T00-00-00.000Z-a.json'), JSON.stringify(entry('first', '2026-01-01T00:00:00.000Z')));

        expect(loadMessageLogEntries(archiveDir).map(e => e.text)).toEqual(['second', 'first']);
        expect(loadFlowData(archiveDir).entries).toHaveLength(2);
    });

    it('skips hidden tmp files and malformed files, and never modifies the archive', () => {
        fs.writeFileSync(path.join(archiveDir, '.x.json.tmp'), '{"half');
        fs.writeFileSync(path.join(archiveDir, 'bad.json'), '{nope');
        fs.writeFileSync(path.join(archiveDir, 'ok.json'), JSON.stringify(entry('ok', '2026-01-01T00:00:00.000Z')));

        expect(loadFlowData(archiveDir).entries.map(e => e.text)).toEqual(['ok']);
        expect(fs.readdirSync(archiveDir).sort()).toEqual(['.x.json.tmp', 'bad.json', 'ok.json']);
    });

    it('a missing archive directory is an empty result', () => {
        expect(loadMessageLogEntries(path.join(tmpDir, 'nope'))).toEqual([]);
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
});
