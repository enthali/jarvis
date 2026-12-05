// REQ_MSG_WSREGISTRY, SPEC_MSG_WSREGISTRY, US_COM_SEND/US_COM_FIND/US_COM_SENDER (cross-workspace branch of SPEC_COM_TOOLS)

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
    HEARTBEAT_INTERVAL_MS, ONLINE_THRESHOLD_MS, isOnline, listWorkspaces, registerWorkspace, resolveWorkspace, workspaceToken,
} from '../../packages/core/src/engine/core/workspaceRegistry';
import {
    createActorMessageTools, TOOL_CREATE_SESSION, TOOL_FIND, TOOL_SEND, type ActorMessageToolDeps,
} from '../../packages/core/src/engine/sessions/actorMessageTools';
import { ActorScanner, canonicalAddress, parseCrossWorkspaceAddress } from '../../packages/core/src/engine/actors/actorScanner';

let tmp: string;
let registry: string;

const mkRoot = (...parts: string[]): string => {
    const root = path.join(tmp, ...parts);
    fs.mkdirSync(root, { recursive: true });
    return root;
};
const facts = (root: string) => ({ rootPath: root, actorsFolder: path.join(root, '.jarvis', 'actors'), messagesDir: path.join(root, '.jarvis', 'messages') });

beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-wsreg-'));
    registry = path.join(tmp, 'registry');
});
afterEach(() => { fs.rmSync(tmp, { recursive: true, force: true }); });

describe('SPEC_MSG_WSREGISTRY: the registry', () => {
    it('registers a root workspace as one file named by its id and refreshes lastSeen in place', () => {
        const root = mkRoot('proj');
        const first = registerWorkspace(facts(root), registry, new Date('2026-01-01T00:00:00Z'))!;
        registerWorkspace(facts(root), registry, new Date('2026-01-01T00:01:00Z'));

        expect(first.name).toBe('proj');
        expect(first.id).toMatch(/^proj-[0-9a-f]{8}$/);
        expect(fs.readdirSync(registry)).toEqual([`${first.id}.json`]);
        expect(listWorkspaces(registry)[0].lastSeen).toBe('2026-01-01T00:01:00.000Z');
    });

    it('does not register a linked Git worktree', () => {
        const root = mkRoot('wt');
        fs.writeFileSync(path.join(root, '.git'), 'gitdir: /repo/.git/worktrees/wt\n');

        expect(registerWorkspace(facts(root), registry)).toBeUndefined();
        expect(fs.existsSync(registry)).toBe(false);
    });

    it('is online up to the threshold and offline beyond it', () => {
        const entry = registerWorkspace(facts(mkRoot('p')), registry, new Date('2026-01-01T00:00:00Z'))!;

        expect(HEARTBEAT_INTERVAL_MS).toBeLessThan(ONLINE_THRESHOLD_MS);
        expect(isOnline(entry, new Date(Date.parse(entry.lastSeen) + ONLINE_THRESHOLD_MS))).toBe(true);
        expect(isOnline(entry, new Date(Date.parse(entry.lastSeen) + ONLINE_THRESHOLD_MS + 1))).toBe(false);
    });

    it('skips malformed entries and prunes an entry whose root is gone', () => {
        const gone = mkRoot('gone');
        const kept = registerWorkspace(facts(mkRoot('kept')), registry)!;
        registerWorkspace(facts(gone), registry);
        fs.writeFileSync(path.join(registry, 'broken.json'), '{nope');
        fs.rmSync(gone, { recursive: true });

        expect(listWorkspaces(registry).map(e => e.id)).toEqual([kept.id]);
        expect(fs.readdirSync(registry).sort()).toEqual(['broken.json', `${kept.id}.json`]);
        expect(listWorkspaces(path.join(tmp, 'missing'))).toEqual([]);
    });

    it('resolves by id, by unique name, and reports ambiguous and unknown tokens', () => {
        const a = registerWorkspace(facts(mkRoot('a', 'app')), registry)!;
        const b = registerWorkspace(facts(mkRoot('b', 'app')), registry)!;
        const solo = registerWorkspace(facts(mkRoot('solo')), registry)!;

        expect(resolveWorkspace(a.id, registry)).toMatchObject({ status: 'found', entry: { id: a.id } });
        expect(resolveWorkspace('solo', registry)).toMatchObject({ status: 'found', entry: { id: solo.id } });
        const amb = resolveWorkspace('app', registry);
        expect(amb.status).toBe('ambiguous');
        expect(amb.status === 'ambiguous' && amb.matches.map(m => m.id).sort()).toEqual([a.id, b.id].sort());
        expect(resolveWorkspace('nowhere', registry).status).toBe('unknown');
        expect(workspaceToken(a, [a, b, solo])).toBe(a.id);
        expect(workspaceToken(solo, [a, b, solo])).toBe('solo');
    });
});

describe('SPEC_ACTOR_ADDRESS: the cross-workspace form', () => {
    it('splits an address with exactly one colon and rejects more or an empty part', () => {
        expect(parseCrossWorkspaceAddress('Dev')).toEqual({ kind: 'local' });
        expect(parseCrossWorkspaceAddress('Dev@wt:proj')).toMatchObject({ kind: 'cross', actorPart: 'Dev@wt', workspace: 'proj' });
        for (const bad of ['a:b:c', ':proj', 'Dev:']) { expect(parseCrossWorkspaceAddress(bad).kind).toBe('invalid'); }
    });
});

describe('SPEC_COM_TOOLS: addressing another workspace', () => {
    interface Written { dir: string; destination: string; sender: string; text: string }
    interface Archived { destination: string; sender: string; text: string; timestamp: string }

    function setup(opts: { selfRegistered?: boolean; lastSeen?: Date; logging?: boolean; publish?: boolean | ((destination: string) => boolean); archiveError?: string } = {}) {
        const myRoot = mkRoot('me');
        const theirRoot = mkRoot('them');
        const me = opts.selfRegistered === false ? undefined : registerWorkspace(facts(myRoot), registry)!;
        const them = registerWorkspace(facts(theirRoot), registry, opts.lastSeen ?? new Date())!;
        const remote = new ActorScanner(() => '', () => undefined, () => theirRoot);
        (remote as unknown as { _actors: unknown[] })._actors = ['Architect', 'Developer'].map(name => {
            const folder = path.join(theirRoot, '.jarvis', 'actors', name);
            return { id: `${folder}/actor.yaml`, name, localName: name, summary: `${name} summary`, folder, address: canonicalAddress(name, undefined) };
        });
        const written: Written[] = [];
        const localWritten: Written[] = [];
        const archived: Archived[] = [];
        const logged: string[] = [];
        const local = new ActorScanner(() => '', () => undefined, () => myRoot);
        (local as unknown as { _actors: unknown[] })._actors = [{ id: 'x', name: 'Developer', localName: 'Developer', summary: 's', folder: path.join(myRoot, 'd'), address: canonicalAddress('Developer', undefined) }];
        const deps: ActorMessageToolDeps = {
            scanner: local,
            appendMessage: (destination, sender, text) => { localWritten.push({ dir: myRoot, destination, sender, text }); },
            popMessage: () => ({ message: null, remaining: 0 }),
            ensureChat: async () => 'c',
            changed: () => undefined,
            log: text => { logged.push(text); },
            workspaces: {
                self: () => me,
                list: () => listWorkspaces(registry),
                resolve: token => resolveWorkspace(token, registry),
                scanActors: async () => remote,
                appendMessage: (dir, destination, sender, text) => {
                    written.push({ dir, destination, sender, text });
                    const succeeds = typeof opts.publish === 'function' ? opts.publish(destination) : opts.publish !== false;
                    return succeeds ? { timestamp: '2026-12-05T07:00:00.000Z' } : undefined;
                },
                archiveMessage: (destination, sender, text, timestamp) => {
                    if (opts.archiveError) { throw new Error(opts.archiveError); }
                    archived.push({ destination, sender, text, timestamp });
                },
                messagesLogging: () => opts.logging !== false,
            },
        };
        const tools = createActorMessageTools(deps);
        const call = (name: string, input: Record<string, unknown>) =>
            tools.find(t => t.name === name)!.handler({ session: 's', title: 'Developer', workingFolder: myRoot, chat: 'ahp-chat:/x' }, input);
        return { call, written, localWritten, archived, logged, me, them, deps };
    }

    it('writes into the inbox of the other workspace with a sender qualified by the own workspace', async () => {
        const { call, written, archived, them } = setup();

        const r = await call(TOOL_SEND, { session: 'Architect:them', text: 'hi' });

        expect(r.isError).toBeUndefined();
        expect(written).toEqual([{ dir: them.messagesDir, destination: 'Architect', sender: 'Developer:me', text: 'hi' }]);
        expect(archived).toEqual([{ destination: 'Architect:them', sender: 'Developer', text: 'hi', timestamp: '2026-12-05T07:00:00.000Z' }]);
        expect(r.text).not.toContain('offline');
    });

    it('does not archive an outgoing message when message logging is disabled', async () => {
        const { call, written, archived } = setup({ logging: false });

        await call(TOOL_SEND, { session: 'Architect:them', text: 'quiet' });

        expect(written).toHaveLength(1);
        expect(archived).toEqual([]);
    });

    it('does not archive an outgoing message when target publication fails', async () => {
        const { call, archived } = setup({ publish: false });

        const result = await call(TOOL_SEND, { session: 'Architect:them', text: 'not published' });

        expect(result.isError).toBe(true);
        expect(archived).toEqual([]);
    });

    it('reports a non-error partial outcome when local archiving fails after target publication', async () => {
        const { call, written, archived, logged } = setup({ archiveError: 'archive blocked' });

        const result = await call(TOOL_SEND, { session: 'Architect:them', text: 'delivered' });

        expect(result.isError).toBeUndefined();
        expect(result.text).toContain('Message queued for "Architect:them"');
        expect(result.text).toContain('could not be archived locally: archive blocked');
        expect(written).toHaveLength(1);
        expect(archived).toEqual([]);
        expect(logged).toContainEqual(expect.stringContaining('queued, but outgoing archive failed: archive blocked'));
    });

    it('preserves offline wording when local archiving fails after target publication', async () => {
        const { call } = setup({ lastSeen: new Date(Date.now() - 10 * 60_000), archiveError: 'archive blocked' });

        const result = await call(TOOL_SEND, { session: 'Architect:them', text: 'offline delivery' });

        expect(result.isError).toBeUndefined();
        expect(result.text).toContain('appears offline');
        expect(result.text).toContain('could not be archived locally');
    });

    it('accepts the workspace id as the token', async () => {
        const { call, written, them } = setup();

        await call(TOOL_SEND, { session: `Architect:${them.id}`, text: 'hi' });

        expect(written).toHaveLength(1);
    });

    it('queues but says the workspace appears offline when its heartbeat is stale', async () => {
        const { call, written } = setup({ lastSeen: new Date(Date.now() - 10 * 60_000) });

        const r = await call(TOOL_SEND, { session: 'Architect:them', text: 'hi' });

        expect(r.isError).toBeUndefined();
        expect(written).toHaveLength(1);
        expect(r.text).toContain('offline');
    });

    it('fails with the known workspaces, the valid actors, or the malformed address, and writes nothing', async () => {
        const { call, written } = setup();

        const unknown = await call(TOOL_SEND, { session: 'Architect:nowhere', text: 'x' });
        const noActor = await call(TOOL_SEND, { session: 'Ghost:them', text: 'x' });
        const malformed = await call(TOOL_SEND, { session: 'a:b:c', text: 'x' });

        expect(unknown.isError).toBe(true);
        expect(unknown.text).toContain('them');
        expect(noActor.isError).toBe(true);
        expect(noActor.text).toContain('Architect:them');
        expect(malformed.isError).toBe(true);
        expect(written).toEqual([]);
    });

    it('refuses to send when the own workspace is not registered, because no reply could arrive', async () => {
        const { call, written } = setup({ selfRegistered: false });

        const r = await call(TOOL_SEND, { session: 'Architect:them', text: 'x' });

        expect(r.isError).toBe(true);
        expect(written).toEqual([]);
    });

    it('answers a qualified sender: the reply goes back to the sending workspace', async () => {
        const { call, written, archived, me } = setup();

        const r = await call(TOOL_SEND, { session: 'Developer:me', text: 'reply' });

        expect(r.isError).toBeUndefined();
        expect(written[0]).toMatchObject({ dir: me!.messagesDir, destination: 'Developer', sender: 'Developer:me' });
        expect(archived).toEqual([]);
    });

    it('validates a mixed local and cross-workspace list before any write', async () => {
        const { call, written, localWritten } = setup();

        const result = await call(TOOL_SEND, {
            session: ['Developer', 'Ghost:them'],
            text: 'not queued anywhere',
        });

        expect(result.isError).toBe(true);
        expect(result.text).toContain('Ghost');
        expect(localWritten).toEqual([]);
        expect(written).toEqual([]);
    });

    it('names the full offending qualified address only for list validation failures', async () => {
        const { call, written, localWritten } = setup();

        const list = await call(TOOL_SEND, {
            session: ['Developer', 'Architect:missing-space'],
            text: 'not queued anywhere',
        });
        expect(list.isError).toBe(true);
        expect(list.text).toContain('Recipient "Architect:missing-space" is invalid.');
        expect(list.text).toContain('Workspace "missing-space" is not registered');
        expect(localWritten).toEqual([]);
        expect(written).toEqual([]);

        const single = await call(TOOL_SEND, {
            session: 'Architect:missing-space',
            text: 'not queued',
        });
        expect(single.isError).toBe(true);
        expect(single.text).not.toContain('Recipient "Architect:missing-space" is invalid.');
        expect(single.text).toContain('Workspace "missing-space" is not registered');
        expect(localWritten).toEqual([]);
        expect(written).toEqual([]);
    });

    it('rejects equivalent local, own-workspace and cross-workspace aliases as canonical duplicates', async () => {
        const { call, written, localWritten, them, me } = setup();

        const own = await call(TOOL_SEND, { session: ['Developer', `Developer@:${me!.id}`], text: 'x' });
        expect(own.isError).toBe(true);
        expect(own.text).toContain('Duplicate recipient "Developer');
        expect(localWritten).toEqual([]);
        expect(written).toEqual([]);

        const remote = await call(TOOL_SEND, {
            session: ['Architect:them', `Architect@:${them.id}`],
            text: 'x',
        });
        expect(remote.isError).toBe(true);
        expect(remote.text).toContain('Duplicate recipient "Architect:them"');
        expect(remote.text).toContain('Architect:them');
        expect(remote.text).toContain(`Architect@:${them.id}`);
        expect(written).toEqual([]);
    });

    it('publishes mixed recipients in input order and returns one line per recipient', async () => {
        const { call, written, localWritten } = setup();

        const result = await call(TOOL_SEND, {
            session: ['Architect:them', 'Developer', 'Developer:them'],
            text: 'broadcast',
        });

        expect(result.isError).toBeUndefined();
        expect(written.map(m => [m.destination, m.sender, m.text])).toEqual([
            ['Architect', 'Developer:me', 'broadcast'],
            ['Developer', 'Developer:me', 'broadcast'],
        ]);
        expect(localWritten.map(m => [m.destination, m.sender, m.text])).toEqual([
            ['Developer', 'Developer', 'broadcast'],
        ]);
        expect(result.text.split('\n')).toEqual([
            'Message queued for "Architect:them" from "Developer:me".',
            'Message queued for "Developer" from "Developer".',
            'Message queued for "Developer:them" from "Developer:me".',
        ]);
    });

    it('continues cross-workspace publication after one inbox write fails', async () => {
        const { call, written } = setup({ publish: destination => destination !== 'Architect' });

        const result = await call(TOOL_SEND, {
            session: ['Architect:them', 'Developer:them'],
            text: 'partial',
        });

        expect(result.isError).toBe(true);
        expect(result.text.split('\n')).toEqual([
            'Failed for "Architect:them": The message could not be queued because the target workspace has no message directory.',
            'Message queued for "Developer:them" from "Developer:me".',
        ]);
        expect(written.map(m => m.destination)).toEqual(['Architect', 'Developer']);
    });

    it('jarvis_listActors names the other workspaces and lists their actors with the workspace token', async () => {
        const { call } = setup();

        const own = JSON.parse((await call(TOOL_FIND, {})).text);
        const other = JSON.parse((await call(TOOL_FIND, { workspace: 'them' })).text);

        expect(own.workspaces).toEqual([expect.objectContaining({ name: 'them', online: true })]);
        expect(other.workspace).toBe('them');
        expect(other.online).toBe(true);
        expect(other.actors.map((a: { name: string }) => a.name).sort()).toEqual(['Architect:them', 'Developer:them']);
    });

    it('jarvis_createActorSession rejects a workspace-qualified address', async () => {
        const { call } = setup();

        const r = await call(TOOL_CREATE_SESSION, { actor: 'Architect:them' });

        expect(r.isError).toBe(true);
    });
});
