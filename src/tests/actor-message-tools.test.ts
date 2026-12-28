// REQ_COM_CAPABILITY AC-2/AC-3/AC-5, US_COM_SENDER, US_COM_FIND (DES_COM_TOOLS), REQ_COM_NOTIFY (DES_COM_INBOX)
import { describe, it, expect, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
    createActorMessageTools, TOOL_CREATE_SESSION, TOOL_FIND, TOOL_SEND,
    type ActorMessageToolDeps,
} from '../../packages/core/src/engine/sessions/actorMessageTools';
import { ActorScanner, canonicalAddress } from '../../packages/core/src/engine/actors/actorScanner';
import { actorWorkingFolder } from '../../packages/core/src/engine/actors/actorWorktree';
import { createAnnouncer, type InboxMessage } from '../../packages/core/src/engine/sessions/actorAnnouncements';

interface Harness { deps: ActorMessageToolDeps; inbox: { destination: string; sender: string; text: string; timestamp: string }[]; changed: number; chats: string[]; logs: string[] }

const ROOT = '/ws';

// Names are root Actors, 'name@wt' is the Actor `name` of the worktree `wt`; the scanner is the real one, so addresses resolve as they do in the extension.
function scannerOf(specs: string[]): ActorScanner {
    const scanner = new ActorScanner(() => '', () => undefined, () => ROOT);
    const entries = specs.map(spec => {
        const [name, worktree] = spec.split('@');
        const folder = `${ROOT}/.jarvis/actors/${worktree ? worktree + '/' : ''}${name}`;
        return { id: `${folder}/actor.yaml`, name: worktree ? `${name}@${worktree}` : name, localName: name, summary: `${name} summary`, folder, worktree, address: canonicalAddress(name, worktree) };
    });
    (scanner as unknown as { _actors: unknown[] })._actors = entries;
    scanner.rescan = async () => undefined; // the entries are set by hand; there is no folder to read
    return scanner;
}

function harness(actors = ['Architect', 'Developer', 'Twin', 'Twin', 'Twin2']): Harness {
    const h: Harness = { inbox: [], changed: 0, chats: [], logs: [], deps: undefined as unknown as ActorMessageToolDeps };
    h.deps = {
        scanner: scannerOf(actors),
        appendMessage: (destination, sender, text) => { h.inbox.push({ destination, sender, text, timestamp: `t${h.inbox.length}` }); },
        ensureChat: async actor => { h.chats.push(actor.address!); return `copilotcli:/${actor.address}`; },
        changed: () => { h.changed++; },
        log: text => h.logs.push(text),
    };
    return h;
}

const ctx = (title: string, workingFolder = ROOT) => ({ session: `copilotcli:/${title}`, title, workingFolder, chat: 'ahp-chat:/x' });
const toolOf = (h: Harness, name: string) => createActorMessageTools(h.deps).find(t => t.name === name)!;

describe('DES_COM_TOOLS: the three tools', () => {
    it('publishes the three specified names and no deprecated or removed tools', () => {
        const names = createActorMessageTools(harness().deps).map(t => t.name);
        expect(names).toEqual([TOOL_SEND, TOOL_FIND, TOOL_CREATE_SESSION]);
        expect(names.sort()).toEqual(['jarvis_createActorSession', 'jarvis_listActors', 'jarvis_sendMessage']);
        const old = ['jarvis_receiveMessage', 'jarvis_sendToActor', 'jarvis_receiveFromActor', 'jarvis_findActors', 'jarvis_sendToSession', 'jarvis_readMessage', 'jarvis_listChatSessions'];
        for (const n of old) { expect(names).not.toContain(n); }
    });

    it('take no sender, recipient or inbox name from their input (US_COM_SENDER, DES_COM_TOOLS Caller)', () => {
        const tools = createActorMessageTools(harness().deps);
        const props = (n: string) => Object.keys((tools.find(t => t.name === n)!.inputSchema as { properties: object }).properties);
        expect(props(TOOL_SEND)).toEqual(['session', 'text']);
        expect(props(TOOL_FIND)).toEqual(['workspace', 'includeYaml']);
        expect(props(TOOL_CREATE_SESSION)).toEqual(['actor']);
        for (const tool of tools) {
            expect((tool.inputSchema as { additionalProperties?: boolean }).additionalProperties).toBe(false);
        }
    });

    it('keeps the send properties and accepts one recipient or a non-empty recipient array (DES_COM_TOOLS AC-5)', () => {
        const send = createActorMessageTools(harness().deps).find(t => t.name === TOOL_SEND)!;
        const schema = send.inputSchema as {
            required: string[];
            properties: { session: { anyOf: { type: string; minItems?: number; items?: { type: string } }[] } };
        };
        expect(schema.required).toEqual(['session', 'text']);
        expect(schema.properties.session.anyOf).toEqual([
            { type: 'string', minLength: 1 },
            { type: 'array', items: { type: 'string', minLength: 1 }, minItems: 1 },
        ]);
        expect(send.description).toContain('HANDOFF or CONSULT');
        expect(send.description).toContain('array of recipients');
    });
});

describe('jarvis_sendMessage', () => {
    it('stores the message from the Actor of the calling chat for the named Actor', async () => {
        const h = harness();
        const r = await toolOf(h, TOOL_SEND).handler(ctx('Developer'), { session: 'Architect', text: 'hello' });
        expect(r.isError).toBeUndefined();
        expect(h.inbox).toEqual([{ destination: 'Architect', sender: 'Developer', text: 'hello', timestamp: 't0' }]);
        expect(h.changed).toBe(1);
        expect(r.text).toContain('Architect');
    });

    it('rejects sender fields that the model puts into the input before writing', async () => {
        const h = harness();
        const result = await toolOf(h, TOOL_SEND).handler(ctx('Developer'), { session: 'Architect', text: 'hello', sender: 'Architect', senderSession: 'Architect', from: 'Architect' });
        expect(result.isError).toBe(true);
        expect(result.text).toContain('"sender", "senderSession", "from"');
        expect(result.text).toContain('Allowed parameters: session, text');
        expect(h.inbox).toEqual([]);
        expect(h.changed).toBe(0);
    });

    it('fails for an unknown receiver with the value and the valid names (US_COM_SENDER AC-2)', async () => {
        const h = harness();
        const r = await toolOf(h, TOOL_SEND).handler(ctx('Developer'), { session: 'Nobody', text: 'x' });
        expect(r.isError).toBe(true);
        expect(r.text).toContain('"Nobody"');
        expect(r.text).toContain('Architect, Developer, Twin2');
        expect(h.inbox).toHaveLength(0);
    });

    it('fails for an ambiguous receiver and for a chat that is no Actor chat', async () => {
        const h = harness();
        expect((await toolOf(h, TOOL_SEND).handler(ctx('Developer'), { session: 'Twin', text: 'x' })).text).toContain('ambiguous');
        const r = await toolOf(h, TOOL_SEND).handler(ctx('My own chat'), { session: 'Architect', text: 'x' });
        expect(r.isError).toBe(true);
        expect(r.text).toMatch(/not the chat of an Actor/);
        expect((await toolOf(h, TOOL_SEND).handler(ctx('Twin'), { session: 'Architect', text: 'x' })).isError).toBe(true);
        expect(h.inbox).toHaveLength(0);
    });

    it('requires both parameters', async () => {
        const h = harness();
        expect((await toolOf(h, TOOL_SEND).handler(ctx('Developer'), { session: 'Architect' })).isError).toBe(true);
        expect((await toolOf(h, TOOL_SEND).handler(ctx('Developer'), { text: 'x' })).isError).toBe(true);
        expect((await toolOf(h, TOOL_SEND).handler(ctx('Developer'), { session: 'Architect', text: '  ' })).isError).toBe(true);
    });

    it('does not log what was written', async () => {
        const h = harness();
        await toolOf(h, TOOL_SEND).handler(ctx('Developer'), { session: 'Architect', text: 'TOP-SECRET-CONTENT' });
        expect(h.logs.join('\n')).not.toContain('TOP-SECRET-CONTENT');
    });

    it('queues one message per recipient in input order with one changed event and permits self-sending', async () => {
        const h = harness();

        const result = await toolOf(h, TOOL_SEND).handler(ctx('Developer'), {
            session: ['Architect', 'Developer', 'Twin2'],
            text: 'same note',
        });

        expect(result.isError).toBeUndefined();
        expect(h.inbox.map(m => [m.destination, m.sender, m.text])).toEqual([
            ['Architect', 'Developer', 'same note'],
            ['Developer', 'Developer', 'same note'],
            ['Twin2', 'Developer', 'same note'],
        ]);
        expect(result.text.split('\n')).toEqual([
            'Message queued for "Architect" from "Developer".',
            'Message queued for "Developer" from "Developer".',
            'Message queued for "Twin2" from "Developer".',
        ]);
        expect(h.changed).toBe(1);
    });

    it('validates every recipient before the first write and names the offending entry', async () => {
        const h = harness();

        const result = await toolOf(h, TOOL_SEND).handler(ctx('Developer'), {
            session: ['Architect', 'Nobody'],
            text: 'not written',
        });

        expect(result.isError).toBe(true);
        expect(result.text).toContain('"Nobody"');
        expect(h.inbox).toEqual([]);
        expect(h.changed).toBe(0);
        const blank = await toolOf(h, TOOL_SEND).handler(ctx('Developer'), {
            session: ['Architect', '   '],
            text: 'not written',
        });
        expect(blank.isError).toBe(true);
        expect(blank.text).toContain('session[1]');
        expect(h.inbox).toEqual([]);
    });

    it('rejects canonical duplicates before any write and names both inputs', async () => {
        const h = harness(['Architect', 'Developer', 'Developer@wt']);

        const result = await toolOf(h, TOOL_SEND).handler(ctx('Developer'), {
            session: ['Architect', 'Architect@'],
            text: 'not written',
        });

        expect(result.isError).toBe(true);
        expect(result.text).toContain('Duplicate recipient "Architect"');
        expect(result.text).toContain('"Architect" and "Architect@"');
        expect(h.inbox).toEqual([]);
    });

    it('continues after a post-validation local write failure and reports partial success as an error', async () => {
        const h = harness();
        h.deps.appendMessage = (destination, sender, text) => {
            if (destination === 'Architect') { throw new Error('inbox blocked'); }
            h.inbox.push({ destination, sender, text, timestamp: `t${h.inbox.length}` });
        };

        const result = await toolOf(h, TOOL_SEND).handler(ctx('Developer'), {
            session: ['Architect', 'Twin2'],
            text: 'partial',
        });

        expect(result.isError).toBe(true);
        expect(result.text.split('\n')).toEqual([
            'Failed for "Architect": inbox blocked',
            'Message queued for "Twin2" from "Developer".',
        ]);
        expect(h.inbox.map(m => m.destination)).toEqual(['Twin2']);
        expect(h.changed).toBe(1);
        expect(h.logs).toContain('sendMessage: "Developer" to "Architect" failed: inbox blocked');
    });
});

describe('jarvis_listActors and jarvis_createActorSession', () => {
    it('lists the Actors with name and summary', async () => {
        const r = await toolOf(harness(['A', 'B']), TOOL_FIND).handler(ctx('Anything'), {});
        expect(JSON.parse(r.text)).toEqual({ actors: [{ name: 'A', summary: 'A summary' }, { name: 'B', summary: 'B summary' }] });
    });

    it('includeYaml adds the current actor.yaml text, yamlError for an unreadable file, and false changes nothing (DES_COM_TOOLS AC-11, AC-12)', async () => {
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'list-yaml-'));
        try {
            const h = harness(['A', 'B']);
            const entries = (h.deps.scanner as unknown as { _actors: { id: string }[] })._actors;
            entries[0].id = path.join(dir, 'a.yaml');
            entries[1].id = path.join(dir, 'missing', 'actor.yaml');
            fs.writeFileSync(entries[0].id, '# note\nsummary: A\nextra: 1\n');
            const call = async (input: object) => JSON.parse((await toolOf(h, TOOL_FIND).handler(ctx('Anything'), input)).text);

            const withYaml = await call({ includeYaml: true });
            expect(withYaml.actors[0]).toEqual({ name: 'A', summary: 'A summary', yaml: '# note\nsummary: A\nextra: 1\n' });
            expect(withYaml.actors[1].yaml).toBeUndefined();
            expect(withYaml.actors[1].yamlError).toMatch(/could not be read/);
            expect(withYaml.actors[1].yamlError).not.toContain(dir);
            expect(await call({ includeYaml: false })).toEqual(await call({}));
        } finally { fs.rmSync(dir, { recursive: true, force: true }); }
    });

    it('rejects a non-boolean includeYaml and includeYaml with workspace before any scan (DES_COM_TOOLS AC-13)', async () => {
        const h = harness(['A']);
        let scans = 0;
        h.deps.workspaces = {
            self: () => undefined, list: () => [], resolve: () => ({ status: 'unknown', known: [] }),
            scanActors: async () => { scans++; return h.deps.scanner; },
            appendMessage: () => undefined, archiveMessage: () => undefined, messagesLogging: () => false,
        };
        for (const input of [{ includeYaml: 'true' }, { includeYaml: null }, { includeYaml: true, workspace: 'other' }]) {
            const r = await toolOf(h, TOOL_FIND).handler(ctx('Anything'), input);
            expect(r.isError).toBe(true);
            expect(r.text).toContain('includeYaml');
        }
        expect(scans).toBe(0);
    });

    it('finds or creates the chat of a known Actor and returns its session address', async () => {
        const h = harness();
        const r = await toolOf(h, TOOL_CREATE_SESSION).handler(ctx('Developer'), { actor: 'Architect' });
        expect(JSON.parse(r.text)).toEqual({ actor: 'Architect', session: 'copilotcli:/Architect' });
        expect(h.chats).toEqual(['Architect']);
    });

    it('refuses an unknown or ambiguous Actor without creating a chat', async () => {
        const h = harness();
        expect((await toolOf(h, TOOL_CREATE_SESSION).handler(ctx('Developer'), { actor: 'Nobody' })).text).toContain('Valid Actors');
        expect((await toolOf(h, TOOL_CREATE_SESSION).handler(ctx('Developer'), { actor: 'Twin' })).text).toContain('ambiguous');
        expect((await toolOf(h, TOOL_CREATE_SESSION).handler(ctx('Developer'), {})).isError).toBe(true);
        expect(h.chats).toEqual([]);
    });

    it('rejects unexpected list and create keys before scanning or creating a chat', async () => {
        const h = harness();
        let scans = 0;
        h.deps.workspaces = {
            self: () => ({ id: 'me-id', name: 'me', rootPath: ROOT, actorsFolder: `${ROOT}/actors`, messagesDir: `${ROOT}/messages`, lastSeen: new Date().toISOString() }),
            list: () => [],
            resolve: () => ({ status: 'unknown', known: [] }),
            scanActors: async () => { scans++; return h.deps.scanner; },
            appendMessage: () => undefined,
            archiveMessage: () => undefined,
            messagesLogging: () => false,
        };

        const list = await toolOf(h, TOOL_FIND).handler(ctx('Developer'), { filter: 'Architect' });
        const create = await toolOf(h, TOOL_CREATE_SESSION).handler(ctx('Developer'), { actor: 'Architect', initialMessage: 'hello' });

        expect(list).toMatchObject({ isError: true });
        expect(list.text).toContain('"filter"');
        expect(list.text).toContain('Allowed parameters: workspace');
        expect(create).toMatchObject({ isError: true });
        expect(create.text).toContain('"initialMessage"');
        expect(create.text).toContain('Allowed parameters: actor');
        expect(scans).toBe(0);
        expect(h.chats).toEqual([]);
    });
});

describe('DES_ACTOR_ADDRESS in the tools: bare name, name@ and name@worktree', () => {
    const actors = ['Architect', 'Developer', 'Developer@wt', 'Tester@wt'];
    const wtFolder = actorWorkingFolder(ROOT, { worktree: 'wt' });

    it('resolves a bare receiver in the location of the caller and stores canonical addresses', async () => {
        const h = harness(actors);
        await toolOf(h, TOOL_SEND).handler(ctx('Developer@wt', wtFolder), { session: 'Tester', text: 'in wt' });
        await toolOf(h, TOOL_SEND).handler(ctx('Developer@wt', wtFolder), { session: 'Architect@', text: 'to root' });
        await toolOf(h, TOOL_SEND).handler(ctx('Developer'), { session: 'Developer@wt', text: 'to wt' });
        expect(h.inbox.map(m => [m.sender, m.destination])).toEqual([
            ['Developer@wt', 'Tester@wt'], ['Developer@wt', 'Architect'], ['Developer', 'Developer@wt'],
        ]);
    });

    it('does not find an Actor of another location by its bare name', async () => {
        const h = harness(actors);
        expect((await toolOf(h, TOOL_SEND).handler(ctx('Developer@wt', wtFolder), { session: 'Architect', text: 'x' })).isError).toBe(true);
        expect((await toolOf(h, TOOL_SEND).handler(ctx('Developer'), { session: 'Tester', text: 'x' })).isError).toBe(true);
        expect(h.inbox).toHaveLength(0);
    });

    it('takes the caller from title and working folder: the same title in another folder is another Actor', async () => {
        const h = harness(actors);
        await toolOf(h, TOOL_SEND).handler(ctx('Developer@wt', wtFolder), { session: 'Developer@', text: 'x' });
        expect(h.inbox[0]).toMatchObject({ sender: 'Developer@wt', destination: 'Developer' });
        expect((await toolOf(h, TOOL_SEND).handler(ctx('Developer', '/elsewhere'), { session: 'Architect@', text: 'x' })).isError).toBe(true);
    });

    it('returns the sender and the listed names in the spelling of the caller', async () => {
        const h = harness(actors);
        await toolOf(h, TOOL_SEND).handler(ctx('Developer'), { session: 'Developer@wt', text: 'a' });
        await toolOf(h, TOOL_SEND).handler(ctx('Tester@wt', wtFolder), { session: 'Developer', text: 'b' });
        const got = h.inbox.find(m => m.destination === 'Developer@wt')!;
        expect(h.deps.scanner.relativeAddress(got.sender, 'wt')).toBe('Developer@');
        const listed = JSON.parse((await toolOf(h, TOOL_FIND).handler(ctx('Developer@wt', wtFolder), {})).text).actors.map((a: { name: string }) => a.name);
        expect(listed).toEqual(['Architect@', 'Developer@', 'Developer@wt', 'Tester@wt']);
    });

    it('creates the chat of the Actor of the named location', async () => {
        const h = harness(actors);
        const r = await toolOf(h, TOOL_CREATE_SESSION).handler(ctx('Developer'), { actor: 'Tester@wt' });
        expect(JSON.parse(r.text).actor).toBe('Tester@wt');
        expect(h.chats).toEqual(['Tester@wt']);
    });
});

describe('REQ_COM_CAPABILITY AC-14/AC-15: an Actor written to disk after the last scan', () => {
    async function onDisk() {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'on-demand-scan-'));
        const actors = path.join(root, '.jarvis', 'actors');
        const write = (folder: string, name = folder) => {
            fs.mkdirSync(path.join(actors, folder), { recursive: true });
            fs.writeFileSync(path.join(actors, folder, 'actor.yaml'), `name: ${name}\n`);
        };
        write('Developer');
        const scanner = new ActorScanner(() => actors, () => undefined, () => root);
        await scanner.rescan();
        write('Newcomer');
        const h = harness();
        h.deps.scanner = scanner;
        const rescans = vi.spyOn(scanner, 'rescan');
        const call = (name: string, input: Record<string, unknown>) => toolOf(h, name).handler(ctx('Developer', root), input);
        const cleanup = () => fs.rmSync(root, { recursive: true, force: true });
        return { h, call, write, scanner, rescans, cleanup };
    }

    it('jarvis_listActors returns it', async () => {
        const t = await onDisk();
        try {
            const result = await t.call(TOOL_FIND, {});
            expect(JSON.parse(result.text).actors.map((a: { name: string }) => a.name)).toEqual(['Developer', 'Newcomer']);
        } finally { t.cleanup(); }
    });

    it('jarvis_sendMessage reads the folders once per call, and only when a recipient is unknown', async () => {
        const t = await onDisk();
        try {
            const mixed = await t.call(TOOL_SEND, { session: ['Newcomer', 'Ghost'], text: 'hi' });
            expect(mixed.text).toContain('Actor "Ghost" does not exist.');
            expect(t.rescans).toHaveBeenCalledTimes(1);

            expect((await t.call(TOOL_SEND, { session: 'Newcomer', text: 'hi' })).isError).toBeUndefined();
            expect(t.rescans).toHaveBeenCalledTimes(1);
            expect(t.h.inbox.map(m => m.destination)).toEqual(['Newcomer']);
        } finally { t.cleanup(); }
    });

    it('jarvis_createActorSession finds it, and does not read again for an ambiguous name', async () => {
        const t = await onDisk();
        try {
            expect((await t.call(TOOL_CREATE_SESSION, { actor: 'Newcomer' })).isError).toBeUndefined();
            expect(t.h.chats).toEqual(['Newcomer']);

            t.write('One', 'Twin');
            t.write('Two', 'Twin');
            await t.scanner.rescan();
            t.rescans.mockClear();
            expect((await t.call(TOOL_CREATE_SESSION, { actor: 'Twin' })).text).toContain('ambiguous');
            expect(t.rescans).not.toHaveBeenCalled();
        } finally { t.cleanup(); }
    });
});

describe('DES_COM_INBOX: the announcer', () => {
    function inbox(...msgs: Partial<InboxMessage>[]) {
        const queue: InboxMessage[] = msgs.map((m, i) => ({ destination: 'Dev', sender: 'Arch', text: `m${i}`, timestamp: `t${i}`, id: `f${i}.json`, ...m }));
        const announced: { name: string; count: number }[] = [];
        const logs: string[] = [];
        let fail = false;
        let delay = 0;
        const announcer = createAnnouncer({
            readQueue: () => queue.map(m => ({ ...m })),
            markNotified: ids => { for (const m of queue) { if (ids.includes(m.id)) { m.notified = true; } } },
            autoDelivery: () => ['Dev'],
            isAutoDeliveryEnabled: () => true,
            announce: async (name, messages) => {
                if (delay) { await new Promise(r => setTimeout(r, delay)); }
                if (fail) { throw new Error('host down'); }
                announced.push({ name, count: messages.length });
                return { batchId: 'batch', messageIds: messages.map(message => message.id) };
            },
            changed: () => undefined,
            log: (_s, t) => logs.push(t),
        });
        return { queue, announced, logs, announcer, failNext: () => { fail = true; }, slow: (ms: number) => { delay = ms; } };
    }

    it('announces the number of waiting, not yet announced messages to an Actor with automatic delivery, then marks them', async () => {
        const t = inbox({}, {}, { notified: true }, { destination: 'Other' });
        await t.announcer.runAuto();
        expect(t.announced).toEqual([{ name: 'Dev', count: 2 }]);
        expect(t.queue.filter(m => m.destination === 'Dev').every(m => m.notified)).toBe(true);
        expect(t.queue.find(m => m.destination === 'Other')?.notified).toBeUndefined();
        await t.announcer.runAuto();
        expect(t.announced).toHaveLength(1);
    });

    it('marks nothing when the announcement fails, and tries again on the next pass (REQ_COM_NOTIFY)', async () => {
        const t = inbox({});
        t.failNext();
        await t.announcer.runAuto();
        expect(t.queue[0].notified).toBeUndefined();
        expect(t.logs.some(l => l.includes('delivery failed for "Dev": host down'))).toBe(true);
    });

    it('the play action counts all waiting messages, also the announced ones, and rejects on failure', async () => {
        const t = inbox({ notified: true }, {});
        expect(await t.announcer.deliver('Dev')).toBe(2);
        expect(t.announced).toEqual([{ name: 'Dev', count: 2 }]);
        t.failNext();
        await expect(t.announcer.deliver('Dev')).rejects.toThrow('host down');
        expect(await inbox().announcer.deliver('Dev')).toBe(0);
    });

    it('marks only the messages it counted: a message that arrives meanwhile is announced on the next pass', async () => {
        const t = inbox({});
        t.slow(60);
        const run = t.announcer.runAuto();
        await new Promise(r => setTimeout(r, 15));
        t.queue.push({ destination: 'Dev', sender: 'Arch', text: 'late', timestamp: 'tl' });
        await run;
        expect(t.queue.map(m => m.notified)).toEqual([true, undefined]);
        await t.announcer.runAuto();
        expect(t.announced.map(a => a.count)).toEqual([1, 1]);
    });

    it('marks the exact accepted payload when a concurrent message joins after eligibility selection', async () => {
        const queue: InboxMessage[] = [
            { id: 'one.json', destination: 'Dev', sender: 'Arch', text: 'one', timestamp: 't1' },
        ];
        const marked: Array<{ ids: string[]; batchId: string }> = [];
        const announcer = createAnnouncer({
            readQueue: () => queue.map(message => ({ ...message })),
            markNotified: (ids, batchId) => marked.push({ ids, batchId }),
            autoDelivery: () => ['Dev'],
            isAutoDeliveryEnabled: () => true,
            announce: async (_name, eligible) => {
                queue.push({ id: 'two.json', destination: 'Dev', sender: 'Arch', text: 'two', timestamp: 't2' });
                const accepted = [...eligible, queue.at(-1)!];
                return { batchId: 'confirmed-batch', messageIds: accepted.map(message => message.id) };
            },
            changed: () => undefined,
            log: () => undefined,
        });

        await announcer.runAuto();

        expect(marked).toEqual([{ ids: ['one.json', 'two.json'], batchId: 'confirmed-batch' }]);
    });

    it('re-checks pause eligibility before the next Actor of an automatic sweep', async () => {
        const queue: InboxMessage[] = [
            { id: 'a.json', destination: 'A', sender: 'Sender', text: 'a', timestamp: 't1' },
        ];
        const announced: string[] = [];
        const marked: string[] = [];
        let releaseA!: () => void;
        let pauseB = false;
        const announcer = createAnnouncer({
            readQueue: () => queue.map(message => ({ ...message })),
            markNotified: ids => marked.push(...ids),
            autoDelivery: () => ['A', 'B'],
            isAutoDeliveryEnabled: name => name !== 'B' || !pauseB,
            announce: async name => {
                announced.push(name);
                if (name === 'A') { await new Promise<void>(resolve => { releaseA = resolve; }); }
                return { batchId: `batch-${name}`, messageIds: queue.filter(message => message.destination === name).map(message => message.id) };
            },
            changed: () => undefined,
            log: () => undefined,
        });

        const run = announcer.runAuto();
        await new Promise(resolve => setTimeout(resolve, 0));
        pauseB = true;
        queue.push({ id: 'b.json', destination: 'B', sender: 'Sender', text: 'b', timestamp: 't2' });
        releaseA();
        await run;

        expect(announced).toEqual(['A']);
        expect(marked).toEqual(['a.json']);
    });

    it('runs deliveries one after the other', async () => {
        const t = inbox({});
        t.slow(40);
        const started: number[] = [];
        const a = t.announcer.deliver('Dev').then(() => started.push(1));
        const b = t.announcer.deliver('Dev').then(() => started.push(2));
        await Promise.all([a, b]);
        expect(started).toEqual([1, 2]);
        expect(t.announced).toHaveLength(2);
    });

    it('invokes announce for stamped-only pending messages and skips markNotified when nothing is dispatched', async () => {
        const queue: InboxMessage[] = [
            { id: 's1.json', destination: 'Dev', sender: 'Arch', text: 'stale', timestamp: 't1', notified: true, batchId: 'jarvis:b1' },
        ];
        const calls: Array<{ count: number; allCount: number; manual?: boolean }> = [];
        let marked = 0;
        let changed = 0;
        const announcer = createAnnouncer({
            readQueue: () => queue.map(m => ({ ...m })),
            markNotified: () => { marked += 1; },
            autoDelivery: () => ['Dev'],
            isAutoDeliveryEnabled: () => true,
            announce: async (_name, messages, allPending, options) => {
                calls.push({ count: messages.length, allCount: allPending.length, manual: options?.manual });
                return { batchId: '', messageIds: [] };
            },
            changed: () => { changed += 1; },
            log: () => undefined,
        });

        await announcer.runAuto();
        expect(calls).toEqual([{ count: 0, allCount: 1, manual: undefined }]);
        expect(marked).toBe(0);
        expect(changed).toBe(0);

        await announcer.deliver('Dev');
        expect(calls[1]).toEqual({ count: 1, allCount: 1, manual: true });
    });
});
