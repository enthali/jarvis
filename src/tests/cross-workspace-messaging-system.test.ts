/**
 * Requirement-level tests of cross-workspace messaging (REQ_MSG_WSREGISTRY, REQ_ACTOR_AGENT_DISCOVERY AC-10,
 * REQ_MSG_QUEUE, REQ_COM_CAPABILITY AC-7..AC-9, AC_CROSS_WORKSPACE_MESSAGING_JOURNEY). Two real workspaces (real Git repositories, one with a real
 * linked worktree), the real scanner, registry, message store and tool handlers, and the Flow archive reader and requeue.
 * Only the chat sessions are absent; the tool context names the calling Actor.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { ActorScanner } from '../../packages/core/src/engine/actors/actorScanner';
import {
    createActorMessageTools, TOOL_FIND, TOOL_RECEIVE, TOOL_SEND, TOOL_CREATE_SESSION, type ActorMessageToolDeps,
} from '../../packages/core/src/engine/sessions/actorMessageTools';
import {
    ONLINE_THRESHOLD_MS, listWorkspaces, registerWorkspace, resolveWorkspace, startWorkspaceHeartbeat,
} from '../../packages/core/src/engine/core/workspaceRegistry';
import { appendMessage, appendMessageRecord, archiveMessage, popMessage, readArchive, readQueue } from '../../packages/core/src/engine/sessions/messageQueue';
import { loadFlowData as loadFromCache, ArchiveCache } from '../../packages/flow/src/dataService';
import { requeueToInbox } from '../../packages/flow/src/requeueService';

const loadFlowData = (dir: string) => loadFromCache(new ArchiveCache(dir));

const repoRoot = path.resolve(__dirname, '../..');
let base: string;
let registry: string;

const git = (cwd: string, ...args: string[]): string =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8', windowsHide: true });

interface Workspace { root: string; actors: string; messages: string; facts: { rootPath: string; actorsFolder: string; messagesDir: string } }

function makeWorkspace(name: string, parent = base): Workspace {
    const root = path.join(parent, name);
    fs.mkdirSync(root, { recursive: true });
    git(root, 'init', '-q');
    git(root, 'commit', '-q', '--allow-empty', '-m', 'init');
    const actors = path.join(root, '.jarvis', 'actors');
    const messages = path.join(root, '.jarvis', 'messages');
    return { root, actors, messages, facts: { rootPath: root, actorsFolder: actors, messagesDir: messages } };
}

function writeActor(ws: Workspace, worktree: string | undefined, name: string): void {
    const folder = path.join(ws.actors, ...(worktree ? [worktree] : []), name);
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, 'actor.yaml'), `name: "${name}"\nsummary: "${name} summary"\n`);
}

const addWorktree = (ws: Workspace, name: string): string => {
    const dir = path.join(path.dirname(ws.root), `${path.basename(ws.root)}.worktrees`, name);
    git(ws.root, 'worktree', 'add', '--detach', '-q', dir);
    return dir;
};

/** What extension.ts does for the other workspace: a read-only scanner without a root resolver. */
const scanOther = async (actorsFolder: string): Promise<ActorScanner> => {
    const scanner = new ActorScanner(() => actorsFolder, () => undefined, () => undefined);
    await scanner.rescan();
    scanner.dispose();
    return scanner;
};

/** The tools of one window of `ws`, as extension.ts wires them, with the real store. */
async function windowOf(ws: Workspace, caller: { title: string; folder?: string }, messagesLogging = true) {
    const scanner = new ActorScanner(() => ws.actors, () => undefined, () => ws.root);
    await scanner.rescan();
    const deps: ActorMessageToolDeps = {
        scanner,
        appendMessage: (destination, sender, text) => { appendMessage(ws.messages, destination, sender, text); },
        popMessage: destination => popMessage(ws.messages, destination),
        ensureChat: async () => 'ahp-chat:/x',
        changed: () => undefined,
        log: () => undefined,
        workspaces: {
            self: () => listWorkspaces(registry).find(e => e.rootPath === ws.root),
            list: () => listWorkspaces(registry),
            resolve: token => resolveWorkspace(token, registry),
            scanActors: scanOther,
            appendMessage: (dir, destination, sender, text) => appendMessageRecord(dir, destination, sender, text),
            archiveMessage: (destination, sender, text, timestamp) => { archiveMessage(ws.messages, destination, sender, text, timestamp); },
            messagesLogging: () => messagesLogging,
        },
    };
    const tools = createActorMessageTools(deps);
    const call = (name: string, input: Record<string, unknown>) =>
        tools.find(t => t.name === name)!.handler({ session: 's', title: caller.title, workingFolder: caller.folder ?? ws.root, chat: 'ahp-chat:/x' }, input);
    return { call, scanner };
}

beforeEach(() => {
    base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-xws-')));
    registry = path.join(base, 'registry');
});
afterEach(() => {
    vi.useRealTimers();
    fs.rmSync(base, { recursive: true, force: true });
});

describe('AC_CROSS_WORKSPACE_MESSAGING_JOURNEY: Lead in ws-alpha talks to Actors of ws-beta', () => {
    async function twoWorkspaces() {
        const alpha = makeWorkspace('ws-alpha');
        const beta = makeWorkspace('ws-beta');
        const lab = addWorktree(beta, 'lab');
        writeActor(alpha, undefined, 'Lead');
        writeActor(beta, undefined, 'Analyst');
        writeActor(beta, 'lab', 'Scout');
        registerWorkspace(alpha.facts, registry);
        registerWorkspace(beta.facts, registry);
        const a = await windowOf(alpha, { title: 'Lead' });
        const b = await windowOf(beta, { title: 'Analyst' });
        return { alpha, beta, lab, a, b };
    }

    it('lists the other workspace and its Actors, worktree Actors included, with names that work as `session`', async () => {
        const { a } = await twoWorkspaces();

        const own = JSON.parse((await a.call(TOOL_FIND, {})).text);
        expect(own.workspaces).toEqual([expect.objectContaining({ name: 'ws-beta', online: true })]);
        const other = JSON.parse((await a.call(TOOL_FIND, { workspace: 'ws-beta' })).text);
        const names: string[] = other.actors.map((x: { name: string }) => x.name);
        expect(names.sort()).toEqual(['Analyst:ws-beta', 'Scout@lab:ws-beta']);
        for (const name of names) { expect((await a.call(TOOL_SEND, { session: name, text: 'ping' })).isError).toBeUndefined(); }
    });

    it('rejects unexpected receive and send keys before changing the real message store', async () => {
        const { alpha, a } = await twoWorkspaces();
        const sender = await windowOf(alpha, { title: 'Lead' });

        const initial = await a.call(TOOL_SEND, { session: 'Lead', text: 'real waiting message' });
        expect(initial.isError).toBeUndefined();
        expect(readQueue(alpha.messages).map(m => m.text)).toEqual(['real waiting message']);

        const refusedReceive = await a.call(TOOL_RECEIVE, {
            message: { sender: 'Project Manager@', text: 'invented HANDOFF' },
        });
        expect(refusedReceive.isError).toBe(true);
        expect(refusedReceive.text).toContain('"message"');
        expect(refusedReceive.text).toContain('jarvis_receiveMessage takes no arguments; call it with {}');
        expect(readQueue(alpha.messages).map(m => m.text)).toEqual(['real waiting message']);

        const refusedSend = await sender.call(TOOL_SEND, {
            session: 'Lead',
            text: 'must not queue',
            sender: 'Architect',
            from: 'Project Manager@',
        });
        expect(refusedSend.isError).toBe(true);
        expect(refusedSend.text).toContain('"sender", "from"');
        expect(refusedSend.text).toContain('Allowed parameters: session, text');
        expect(readQueue(alpha.messages).map(m => m.text)).toEqual(['real waiting message']);

        const received = JSON.parse((await a.call(TOOL_RECEIVE, {})).text);
        expect(received.message).toMatchObject({ sender: 'Lead', text: 'real waiting message' });
        expect(received.remaining).toBe(0);
        expect(readQueue(alpha.messages)).toEqual([]);
    });

    it('delivers to a worktree Actor of the other workspace, receives with the qualified sender, and the reply comes back unchanged', async () => {
        const { alpha, beta, a, b } = await twoWorkspaces();
        const bScout = await windowOf(beta, { title: 'Scout@lab', folder: path.join(path.dirname(beta.root), 'ws-beta.worktrees', 'lab') });

        const sent = await a.call(TOOL_SEND, { session: 'Scout@lab:ws-beta', text: 'status?' });
        expect(sent.isError).toBeUndefined();
        const delivered = readQueue(beta.messages);
        const outgoing = readArchive(alpha.messages);
        expect(delivered.map(m => [m.destination, m.sender, m.text])).toEqual([['Scout@lab', 'Lead:ws-alpha', 'status?']]);
        expect(outgoing).toMatchObject([{ destination: 'Scout@lab:ws-beta', sender: 'Lead', text: 'status?', timestamp: delivered[0].timestamp }]);
        expect(readQueue(alpha.messages)).toEqual([]);

        const got = await bScout.call(TOOL_RECEIVE, {});
        expect(got.text).toContain('Lead:ws-alpha');
        expect(got.text).toContain('status?');
        expect(readQueue(beta.messages)).toEqual([]);
        expect(readArchive(beta.messages).map(m => m.text)).toEqual(['status?']);

        const reply = await bScout.call(TOOL_SEND, { session: 'Lead:ws-alpha', text: 'all green' });
        expect(reply.isError).toBeUndefined();
        const back = await a.call(TOOL_RECEIVE, {});
        expect(back.text).toContain('Scout@lab:ws-beta');
        expect(back.text).toContain('all green');
        const flow = await loadFlowData(path.join(alpha.messages, 'archive'));
        expect(flow.nodes.sort()).toEqual(['Lead', 'Scout@lab:ws-beta']);
        expect(flow.edges.map(edge => `${edge.source}->${edge.target}`).sort()).toEqual([
            'Lead->Scout@lab:ws-beta',
            'Scout@lab:ws-beta->Lead',
        ]);
        void b;
    });

    it('queues for an offline workspace, says so, validates the Actor even then, and delivers after it reopens', async () => {
        const { alpha, beta, a } = await twoWorkspaces();
        const stale = listWorkspaces(registry).find(e => e.name === 'ws-beta')!;
        registerWorkspace(beta.facts, registry, new Date(Date.parse(stale.lastSeen) - ONLINE_THRESHOLD_MS - 60_000));

        const queued = await a.call(TOOL_SEND, { session: 'Analyst:ws-beta', text: 'when you are back' });
        expect(queued.isError).toBeUndefined();
        expect(queued.text).toMatch(/offline/i);
        expect(queued.text).toMatch(/not delivered/i);
        const typo = await a.call(TOOL_SEND, { session: 'Analysts:ws-beta', text: 'x' });
        expect(typo.isError).toBe(true);
        expect(readQueue(beta.messages).map(m => m.text)).toEqual(['when you are back']);
        expect(readArchive(alpha.messages).map(m => m.text)).toEqual(['when you are back']);

        registerWorkspace(beta.facts, registry);
        const reopened = await windowOf(beta, { title: 'Analyst' });
        const got = await reopened.call(TOOL_RECEIVE, {});
        expect(got.text).toContain('when you are back');
        expect(got.text).toContain('Lead:ws-alpha');
    });

    it('publishes one mixed multi-recipient send to the real local and remote inbox stores', async () => {
        const { alpha, beta, a } = await twoWorkspaces();

        const result = await a.call(TOOL_SEND, {
            session: ['Scout@lab:ws-beta', 'Lead', 'Analyst@:ws-beta'],
            text: 'one call, same note',
        });

        expect(result.isError).toBeUndefined();
        expect(result.text.split('\n')).toEqual([
            'Message queued for "Scout@lab:ws-beta" from "Lead:ws-alpha".',
            'Message queued for "Lead" from "Lead".',
            'Message queued for "Analyst:ws-beta" from "Lead:ws-alpha".',
        ]);
        expect(readQueue(beta.messages).map(m => [m.destination, m.sender, m.text])).toEqual([
            ['Scout@lab', 'Lead:ws-alpha', 'one call, same note'],
            ['Analyst', 'Lead:ws-alpha', 'one call, same note'],
        ]);
        expect(readQueue(alpha.messages).map(m => [m.destination, m.sender, m.text])).toEqual([
            ['Lead', 'Lead', 'one call, same note'],
        ]);
        expect(readArchive(alpha.messages).map(m => [m.destination, m.sender, m.text])).toEqual([
            ['Scout@lab:ws-beta', 'Lead', 'one call, same note'],
            ['Analyst:ws-beta', 'Lead', 'one call, same note'],
        ]);
    });

    it('keeps every real inbox unchanged when a multi-recipient entry is invalid or a canonical duplicate', async () => {
        const { alpha, beta, a } = await twoWorkspaces();

        const invalid = await a.call(TOOL_SEND, {
            session: ['Lead', 'Missing:ws-beta'],
            text: 'must not queue',
        });
        expect(invalid.isError).toBe(true);
        expect(invalid.text).toContain('Missing');
        expect(readQueue(alpha.messages)).toEqual([]);
        expect(readQueue(beta.messages)).toEqual([]);

        const duplicate = await a.call(TOOL_SEND, {
            session: ['Lead', 'Lead:ws-alpha'],
            text: 'must not queue either',
        });
        expect(duplicate.isError).toBe(true);
        expect(duplicate.text).toContain('Duplicate recipient "Lead:ws-alpha"');
        expect(duplicate.text).toContain('"Lead" and "Lead:ws-alpha"');
        expect(readQueue(alpha.messages)).toEqual([]);
        expect(readQueue(beta.messages)).toEqual([]);
    });

    it('returns offline wording only for the offline recipient of a mixed multi-recipient send', async () => {
        const { alpha, beta, a } = await twoWorkspaces();
        const stale = listWorkspaces(registry).find(e => e.name === 'ws-beta')!;
        registerWorkspace(beta.facts, registry, new Date(Date.parse(stale.lastSeen) - ONLINE_THRESHOLD_MS - 60_000));

        const result = await a.call(TOOL_SEND, {
            session: ['Lead', 'Analyst:ws-beta'],
            text: 'mixed availability',
        });

        expect(result.isError).toBeUndefined();
        expect(result.text.split('\n')).toEqual([
            'Message queued for "Lead" from "Lead".',
            'Message queued for "Analyst:ws-beta" from "Lead:ws-alpha", but workspace "ws-beta" appears offline: it is not delivered to the Actor until that workspace is open.',
        ]);
        expect(readQueue(alpha.messages).map(m => m.text)).toEqual(['mixed availability']);
        expect(readQueue(beta.messages).map(m => m.text)).toEqual(['mixed availability']);
    });

    it('continues after a real cross-workspace inbox write failure and reports every outcome', async () => {
        const alpha = makeWorkspace('ws-alpha');
        const beta = makeWorkspace('ws-beta');
        writeActor(alpha, undefined, 'Lead');
        writeActor(alpha, undefined, 'Helper');
        writeActor(beta, undefined, 'Analyst');
        registerWorkspace(alpha.facts, registry);
        registerWorkspace(beta.facts, registry);
        fs.writeFileSync(beta.messages, 'blocks the messages directory');
        const a = await windowOf(alpha, { title: 'Lead' });

        const result = await a.call(TOOL_SEND, {
            session: ['Analyst:ws-beta', 'Lead', 'Helper'],
            text: 'partial success',
        });

        expect(result.isError).toBe(true);
        expect(result.text.split('\n')).toEqual([
            expect.stringMatching(/^Failed for "Analyst:ws-beta": /),
            'Message queued for "Lead" from "Lead".',
            'Message queued for "Helper" from "Lead".',
        ]);
        expect(readQueue(alpha.messages).map(m => [m.destination, m.text])).toEqual([
            ['Lead', 'partial success'],
            ['Helper', 'partial success'],
        ]);
    });

    it('keeps bare addresses local and does not fall back to another workspace', async () => {
        const { alpha, beta, a } = await twoWorkspaces();

        const r = await a.call(TOOL_SEND, { session: 'Analyst', text: 'x' });

        expect(r.isError).toBe(true);
        expect(readQueue(beta.messages)).toEqual([]);
        expect(readQueue(alpha.messages)).toEqual([]);
    });

    it('archives a send to the own workspace token only once, on receipt', async () => {
        const { alpha, a } = await twoWorkspaces();

        await a.call(TOOL_SEND, { session: 'Lead:ws-alpha', text: 'self' });

        expect(readArchive(alpha.messages)).toEqual([]);
        expect(readQueue(alpha.messages).map(m => m.text)).toEqual(['self']);
        await a.call(TOOL_RECEIVE, {});
        expect(readArchive(alpha.messages).map(m => m.text)).toEqual(['self']);
    });

    it('does not create an archive directory for an outgoing send when logging is disabled', async () => {
        const alpha = makeWorkspace('ws-alpha');
        const beta = makeWorkspace('ws-beta');
        writeActor(alpha, undefined, 'Lead');
        writeActor(beta, undefined, 'Analyst');
        registerWorkspace(alpha.facts, registry);
        registerWorkspace(beta.facts, registry);
        const a = await windowOf(alpha, { title: 'Lead' }, false);

        await a.call(TOOL_SEND, { session: 'Analyst:ws-beta', text: 'quiet' });

        expect(readQueue(beta.messages).map(m => m.text)).toEqual(['quiet']);
        expect(fs.existsSync(path.join(alpha.messages, 'archive'))).toBe(false);
    });

    it('reports queued success when the sender archive fails after target publication', async () => {
        const { alpha, beta, a } = await twoWorkspaces();
        fs.mkdirSync(alpha.messages, { recursive: true });
        fs.writeFileSync(path.join(alpha.messages, 'archive'), 'not a directory');

        const result = await a.call(TOOL_SEND, { session: 'Analyst:ws-beta', text: 'queued despite archive failure' });

        expect(result.isError).toBeUndefined();
        expect(result.text).toContain('Message queued for "Analyst:ws-beta"');
        expect(result.text).toContain('could not be archived locally');
        expect(readQueue(beta.messages).map(m => m.text)).toEqual(['queued despite archive failure']);
    });

    it('treats `Analyst@:ws-beta` like `Analyst:ws-beta` and does not let `Scout:ws-beta` reach `Scout@lab`', async () => {
        const { beta, a } = await twoWorkspaces();

        expect((await a.call(TOOL_SEND, { session: 'Analyst@:ws-beta', text: 'one' })).isError).toBeUndefined();
        const bare = await a.call(TOOL_SEND, { session: 'Scout:ws-beta', text: 'two' });

        expect(bare.isError).toBe(true);
        expect(readQueue(beta.messages).map(m => m.destination)).toEqual(['Analyst']);
    });

    it('does not accept a colon in createActorSession and does not write into the other workspace when it scans it', async () => {
        const { beta, a } = await twoWorkspaces();
        const before = fs.readdirSync(beta.root, { recursive: true } as { recursive: true }).map(String).sort();

        const r = await a.call(TOOL_CREATE_SESSION, { session: 'Analyst:ws-beta' });
        await a.call(TOOL_FIND, { workspace: 'ws-beta' });

        expect(r.isError).toBe(true);
        expect(fs.readdirSync(beta.root, { recursive: true } as { recursive: true }).map(String).sort()).toEqual(before);
    });

    it('with two workspaces of the same folder name asks for the id, and the sender then carries the id', async () => {
        const alpha = makeWorkspace('ws-alpha');
        const one = makeWorkspace('app', path.join(base, 'x'));
        const two = makeWorkspace('app', path.join(base, 'y'));
        writeActor(alpha, undefined, 'Lead');
        writeActor(one, undefined, 'Dev');
        writeActor(two, undefined, 'Dev');
        registerWorkspace(alpha.facts, registry);
        const e1 = registerWorkspace(one.facts, registry)!;
        registerWorkspace(two.facts, registry);
        const a = await windowOf(alpha, { title: 'Lead' });

        const amb = await a.call(TOOL_SEND, { session: 'Dev:app', text: 'x' });
        expect(amb.isError).toBe(true);
        expect(amb.text).toContain(e1.id);
        expect(amb.text).toContain(one.root);
        expect(amb.text).toContain(two.root);
        expect(readQueue(one.messages)).toEqual([]);

        expect((await a.call(TOOL_SEND, { session: `Dev:${e1.id}`, text: 'y' })).isError).toBeUndefined();
        expect(readQueue(one.messages).map(m => m.destination)).toEqual(['Dev']);

        const beta = makeWorkspace('ws-alpha', path.join(base, 'z'));
        writeActor(beta, undefined, 'Lead');
        const eb = registerWorkspace(beta.facts, registry)!;
        const b = await windowOf(beta, { title: 'Lead' });
        await b.call(TOOL_SEND, { session: `Dev:${e1.id}`, text: 'z' });
        expect(readQueue(one.messages).at(-1)!.sender).toBe(`Lead:${eb.id}`);
    });
});

describe('REQ_MSG_WSREGISTRY: who registers and how the entry stays fresh', () => {
    it('does not register a real linked Git worktree, registers a repository root, a submodule-style .git file and a plain folder', () => {
        const ws = makeWorkspace('main');
        const wt = addWorktree(ws, 'feature');
        const sub = path.join(base, 'sub');
        fs.mkdirSync(sub);
        fs.writeFileSync(path.join(sub, '.git'), 'gitdir: ../.git/modules/sub\n');
        const plain = path.join(base, 'plain');
        fs.mkdirSync(plain);
        const f = (root: string) => ({ rootPath: root, actorsFolder: path.join(root, 'a'), messagesDir: path.join(root, 'm') });

        expect(registerWorkspace(f(wt), registry)).toBeUndefined();
        expect(registerWorkspace(f(ws.root), registry)).toBeDefined();
        expect(registerWorkspace(f(sub), registry)).toBeDefined();
        expect(registerWorkspace(f(plain), registry)).toBeDefined();
        expect(listWorkspaces(registry).map(e => e.name).sort()).toEqual(['main', 'plain', 'sub']);
    });

    it('refreshes lastSeen on every heartbeat, re-reads the folders, and stops when disposed', () => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date('2026-03-01T10:00:00Z'));
        const ws = makeWorkspace('main');
        let facts = ws.facts;
        const stop = startWorkspaceHeartbeat(() => facts, registry);
        const seen = () => listWorkspaces(registry).map(e => e.lastSeen);

        const first = seen()[0];
        vi.advanceTimersByTime(61_000);
        expect(Date.parse(seen()[0])).toBeGreaterThan(Date.parse(first));
        facts = { ...facts, messagesDir: path.join(ws.root, 'moved') };
        vi.advanceTimersByTime(61_000);
        expect(listWorkspaces(registry)[0].messagesDir).toBe(path.join(ws.root, 'moved'));

        stop();
        const last = seen()[0];
        vi.advanceTimersByTime(10 * 60_000);
        expect(seen()[0]).toBe(last);
    });
});

describe('REQ_MSG_QUEUE / REQ_FLOW_REQUEUE: messages of the store in Flow', () => {
    it('shows Core-produced archive entries (migrated history included) and requeues one as a new receivable message', async () => {
        const ws = makeWorkspace('main');
        fs.mkdirSync(ws.messages, { recursive: true });
        fs.writeFileSync(path.join(ws.messages, 'log.json'), JSON.stringify([
            { destination: 'Dev', sender: 'Old', text: 'from history', timestamp: '2026-01-01T09:00:00.000Z' },
        ]));
        appendMessage(ws.messages, 'Dev', 'Lead:other', 'fresh');
        popMessage(ws.messages, 'Dev');
        readArchive(ws.messages);

        const archiveDir = path.join(ws.messages, 'archive');
        const flow = await loadFlowData(archiveDir);
        expect(JSON.stringify(flow)).toContain('from history');
        expect(JSON.stringify(flow)).toContain('Lead:other');

        const entry = readArchive(ws.messages).find(m => m.text === 'fresh')!;
        await requeueToInbox(path.join(ws.messages, 'inbox'), entry);
        const again = popMessage(ws.messages, 'Dev').message!;
        expect([again.sender, again.text, again.timestamp]).toEqual([entry.sender, entry.text, entry.timestamp]);
        expect(readArchive(ws.messages).filter(m => m.text === 'fresh')).toHaveLength(2);
    });

    it('does not requeue an outgoing foreign-workspace archive entry', async () => {
        const ws = makeWorkspace('main');
        archiveMessage(ws.messages, 'Analyst:ws-beta', 'Lead', 'sent', '2026-12-05T07:00:00.000Z');
        const entry = readArchive(ws.messages)[0];

        await expect(requeueToInbox(path.join(ws.messages, 'inbox'), entry)).rejects.toThrow(/another workspace/);
        expect(fs.existsSync(path.join(ws.messages, 'inbox'))).toBe(false);
    });
});

describe('Wiring that only an Extension Development Host runs, checked as source', () => {
    const src = fs.readFileSync(path.join(repoRoot, 'packages/core/src/extension.ts'), 'utf8');

    it('starts the heartbeat only for a window that is not a linked Git worktree', () => {
        expect(src).toMatch(/startWorkspaceHeartbeat/);
        expect(src).toMatch(/isGitWorktree/);
    });

    it('scans the other workspace read-only with a scanner that is disposed afterwards', () => {
        expect(src).toMatch(/new ActorScanner\(\(\) => actorsFolder, \(\) => undefined, \(\) => undefined\)/);
        expect(src).toMatch(/dispose\(\)/);
    });
});
