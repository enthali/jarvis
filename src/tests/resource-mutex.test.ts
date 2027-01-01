import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as yaml from 'js-yaml';
import { ResourceStore, type ResourceState } from '../../packages/core/src/engine/resources/resourceStore';
import { createResourceTools } from '../../packages/core/src/engine/resources/resourceTools';
import { ActorScanner, canonicalAddress } from '../../packages/core/src/engine/actors/actorScanner';
import { WORKSPACE_PATHS } from '../../packages/core/src/engine/core/configPaths';
import { appendMessage, markNotified, popMessage, readArchive, readQueue } from '../../packages/core/src/engine/sessions/messageQueue';
import { createResourceWakeUps } from '../../packages/core/src/engine/resources/resourceWakeUps';

let root: string;
let statePath: string;
let logsDir: string;

beforeEach(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-resource-'));
    statePath = path.join(root, '.jarvis', 'resources.yaml');
    logsDir = path.join(root, '.jarvis', 'resourcelogs');
});
afterEach(() => {
    fs.rmSync(root, { recursive: true, force: true });
});

function store(
    log: (line: string) => void = () => undefined,
    times: string[] = [],
    onPromote: (promotion: { resource: string; actor: string; reason?: string; wakeUpId: string }) => void = () => undefined,
    replaceState?: (source: string, target: string) => void,
): ResourceStore {
    let index = 0;
    return new ResourceStore({
        statePath,
        logsDir,
        log,
        now: () => new Date(times[index++] ?? `2026-12-05T22:${String(index).padStart(2, '0')}:00.000Z`),
        onPromote,
        replaceState,
    });
}

function pendingWakeUpId(name = 'main'): string | undefined {
    const state = yaml.load(fs.readFileSync(statePath, 'utf8')) as {
        resources: Record<string, { holder: { pendingWakeUpId?: string } | null }>;
    };
    return state.resources[name].holder?.pendingWakeUpId;
}

describe('REQ_RES_WAKEUP: release before inbox delivery', () => {
    const messages = () => path.join(root, '.jarvis', 'messages');
    const open = () => new ResourceStore({
        statePath, logsDir, ...createResourceWakeUps(messages, () => undefined),
    });

    function promote() {
        const s = open();
        s.create('User', 'browser', 'Shared browser');
        for (const actor of ['A', 'B', 'C']) { s.acquire(actor, 'browser'); }
        s.release('A', 'browser');
        expect(readQueue(messages())).toMatchObject([{ destination: 'B', resourceWakeUpId: expect.any(String) }]);
        return s;
    }

    it('asks the recipient to check the current grant and release an unused hold', () => {
        promote();
        const { text } = readQueue(messages())[0];
        expect(text).toContain('Check jarvis_listResources once');
        expect(text).toContain('Ignore this message if you are no longer the holder');
        expect(text).toContain('release it with jarvis_releaseResource as soon as it is no longer needed');
        expect(text).toContain('Ask the User if the current request is unclear');
    });

    it('withdraws only the unannounced grant after Force Release, even across a reload', () => {
        promote();
        const other = appendMessage(messages(), 'B', 'Resource', readQueue(messages())[0].text);
        const reloaded = open();
        expect(reloaded.forceRelease('User', 'browser')).toMatchObject({ nextHolder: 'C' });
        expect(readQueue(messages()).filter(m => m.destination === 'B').map(m => m.id)).toEqual([other]);
        expect(readQueue(messages()).filter(m => m.destination === 'C')).toMatchObject([
            { resourceWakeUpId: expect.any(String), text: expect.stringContaining('browser') },
        ]);
    });

    it('keeps only the new grant when the same Actor is promoted again', () => {
        const s = promote();
        const first = readQueue(messages())[0].resourceWakeUpId;
        s.release('B', 'browser');
        s.acquire('B', 'browser');
        s.release('C', 'browser');
        const inbox = readQueue(messages());
        expect(inbox).toMatchObject([{ destination: 'B', resourceWakeUpId: expect.any(String) }]);
        expect(inbox[0].resourceWakeUpId).not.toBe(first);
    });

    it('leaves a batch already handed to the Agent Host available for reconciliation', () => {
        const s = promote();
        const id = readQueue(messages())[0].id;
        markNotified(messages(), [id], 'jarvis:queued');
        s.forceRelease('User', 'browser');
        expect(readQueue(messages())).toContainEqual(expect.objectContaining({ id, batchId: 'jarvis:queued' }));
    });

    it('does not withdraw a valid grant when committing Force Release fails', () => {
        promote();
        const s = new ResourceStore({
            statePath, logsDir, ...createResourceWakeUps(messages, () => undefined),
            replaceState: () => { throw new Error('write blocked'); },
        });
        expect(() => s.forceRelease('User', 'browser')).toThrow('write blocked');
        expect(readQueue(messages())).toMatchObject([{ destination: 'B' }]);
    });

    it('withdraws a published grant even when clearing the pending marker failed', () => {
        const s = new ResourceStore({
            statePath, logsDir, ...createResourceWakeUps(messages, () => undefined),
            replaceState: (source, target) => {
                if (readQueue(messages()).length) { throw new Error('state write blocked after append'); }
                fs.renameSync(source, target);
            },
        });
        s.create('User', 'browser', 'Shared browser');
        s.acquire('A', 'browser');
        s.acquire('B', 'browser');
        expect(s.release('A', 'browser')).toMatchObject({
            status: 'released', wakeUpError: 'browser: state write blocked after append',
        });
        const pending = pendingWakeUpId('browser');
        expect(pending).toEqual(expect.any(String));
        expect(readQueue(messages())).toMatchObject([{ destination: 'B', resourceWakeUpId: pending }]);
        open().forceRelease('User', 'browser');
        expect(readQueue(messages())).toEqual([]);
    });

    it('logs a failed withdrawal without blocking the next promotion', () => {
        promote();
        const logs: string[] = [];
        const s = new ResourceStore({
            statePath, logsDir, log: line => logs.push(line), ...createResourceWakeUps(messages, () => undefined),
            onRevoke: () => { throw new Error('inbox unavailable'); },
        });
        expect(s.forceRelease('User', 'browser')).toMatchObject({ nextHolder: 'C', wakeUpsDelivered: 1 });
        expect(logs.some(line => line.includes('inbox unavailable'))).toBe(true);
    });
});

describe('DES_RES_STORE: resource persistence, FIFO and catalog', () => {
    it('creates lazily, grants, queues, preserves idempotence and promotes FIFO on release', () => {
        const output: string[] = [];
        const s = store(line => output.push(line));
        expect(fs.existsSync(statePath)).toBe(false);
        expect(s.create('Admin', 'hw-edh', 'Shared EDH').status).toBe('created');
        expect(s.acquire('Tester@Crew1', 'hw-edh', '  validation  ')).toMatchObject({ status: 'granted', reason: 'validation' });
        expect(s.acquire('Quality@Crew1', 'hw-edh', 'review')).toMatchObject({ status: 'queued', position: 1, holder: 'Tester@Crew1' });
        expect(s.acquire('Developer@Crew1', 'hw-edh', 'fix')).toMatchObject({ status: 'queued', position: 2 });
        expect(s.acquire('Tester@Crew1', 'hw-edh')).toMatchObject({ status: 'already_owned' });
        expect(s.acquire('Quality@Crew1', 'hw-edh')).toMatchObject({ status: 'already_queued', position: 1 });
        expect(s.release('Tester@Crew1', 'hw-edh')).toMatchObject({ status: 'released', nextHolder: 'Quality@Crew1', reason: 'review' });
        expect(s.list('Tester@Crew1')).toEqual([
            {
                name: 'hw-edh',
                description: 'Shared EDH',
                holder: { actor: 'Quality@Crew1', reason: 'review', acquiredAt: expect.any(String) },
                queue: [{ actor: 'Developer@Crew1', reason: 'fix', queuedAt: expect.any(String), position: 1 }],
            },
        ]);

        const reloaded = store();
        expect(reloaded.list('Admin')).toEqual(s.list('Admin'));
        expect(fs.existsSync(statePath)).toBe(true);
        expect(output.every(line => line.startsWith('[RES] '))).toBe(true);
        const logLines = fs.readFileSync(path.join(logsDir, '2026-12-05.jsonl'), 'utf8').trim().split('\n');
        expect(logLines.length).toBeGreaterThan(5);
        expect(logLines.map(line => JSON.parse(line))).toEqual(expect.arrayContaining([
            expect.objectContaining({ actor: 'Tester@Crew1', operation: 'release', result: 'released', promoted: 'Quality@Crew1' }),
        ]));
    });

    it('removes a releasing waiter and refuses unknown or busy deletion', () => {
        const s = store();
        expect(s.create('Admin', 'main', 'Main branch').status).toBe('created');
        expect(s.acquire('Developer', 'main').status).toBe('granted');
        expect(s.acquire('Quality', 'main').status).toBe('queued');
        expect(s.release('Quality', 'main')).toMatchObject({ status: 'dequeued', position: 1 });
        expect(s.delete('Admin', 'main')).toMatchObject({ status: 'rejected', message: expect.stringContaining('holder "Developer"') });
        expect(s.release('Other', 'main')).toMatchObject({ status: 'not_held' });
        expect(s.acquire('Nope', 'missing')).toMatchObject({ status: 'rejected', message: expect.stringContaining('Declared resources: main') });
        expect(s.release('Developer', 'main').status).toBe('released');
        expect(s.delete('Admin', 'main').status).toBe('deleted');
    });

    it('retries another resource pending wake-up after a successful delete', () => {
        const attempts: string[] = [];
        const s = store(() => undefined, [], promotion => attempts.push(promotion.resource));
        s.create('Admin', 'delete-me', 'Disposable resource');
        s.create('Admin', 'main', 'Main resource');
        s.acquire('Developer', 'main');
        s.acquire('Quality', 'main');
        const blocked = s.release('Developer', 'main', () => { throw new Error('inbox unavailable'); });
        expect(blocked).toMatchObject({ status: 'released', wakeUpError: 'main: inbox unavailable' });
        expect(pendingWakeUpId('main')).toEqual(expect.any(String));
        attempts.length = 0;

        const deleted = s.delete('Admin', 'delete-me');
        expect(deleted).toMatchObject({ status: 'deleted', wakeUpsDelivered: 1 });
        expect(deleted).not.toHaveProperty('wakeUpError');
        expect(attempts).toEqual(['main']);
        expect(pendingWakeUpId('main')).toBeUndefined();
        expect(s.names()).toEqual(['main']);
    });

    it('force release and queue removal use User ownership and keep FIFO intact', () => {
        const s = store();
        s.create('Admin', 'hw-edh', 'Shared EDH');
        s.acquire('Developer', 'hw-edh');
        s.acquire('Quality', 'hw-edh');
        s.acquire('Tester', 'hw-edh');

        expect(s.removeFromQueue('User', 'hw-edh', 'Quality')).toMatchObject({
            status: 'dequeued',
            actor: 'Quality',
            position: 1,
        });
        expect(s.forceRelease('User', 'hw-edh')).toMatchObject({
            status: 'released',
            nextHolder: 'Tester',
        });
        expect(s.list('User')[0].holder?.actor).toBe('Tester');
        const log = fs.readFileSync(path.join(logsDir, '2026-12-05.jsonl'), 'utf8').trim().split('\n').map(line => JSON.parse(line));
        expect(log).toEqual(expect.arrayContaining([
            expect.objectContaining({ actor: 'User', operation: 'removeFromQueue', result: 'dequeued' }),
            expect.objectContaining({ actor: 'User', operation: 'forceRelease', result: 'released', promoted: 'Tester' }),
        ]));
    });

    it('keeps a durable pending wake-up when delivery throws, then drains it on retry', () => {
        const s = store();
        s.create('Admin', 'main', 'Main branch');
        s.acquire('Developer', 'main');
        s.acquire('Quality', 'main', 'review');

        const blocked = s.release('Developer', 'main', () => { throw new Error('inbox unavailable'); });
        expect(blocked).toMatchObject({ status: 'released', wakeUpError: 'main: inbox unavailable' });
        expect(s.list('Admin')[0]).toMatchObject({
            holder: { actor: 'Quality' },
            queue: [],
        });
        expect(pendingWakeUpId()).toEqual(expect.any(String));

        const promoted: string[] = [];
        expect(s.release('Developer', 'main', promotion => promoted.push(promotion.actor)))
            .toMatchObject({ status: 'not_held' });
        expect(promoted).toEqual(['Quality']);
        expect(s.list('Admin')[0].holder).toMatchObject({ actor: 'Quality' });
        expect(pendingWakeUpId()).toBeUndefined();
    });

    it('publishes no wake-up when the promotion state replacement fails', () => {
        const published: string[] = [];
        let failReplacement = false;
        const s = store(
            () => undefined,
            [],
            promotion => published.push(promotion.wakeUpId),
            (source, target) => {
                if (failReplacement) { throw new Error('state replacement blocked'); }
                fs.renameSync(source, target);
            },
        );
        s.create('Admin', 'main', 'Main branch');
        s.acquire('Developer', 'main');
        s.acquire('Quality', 'main');
        failReplacement = true;

        expect(() => s.release('Developer', 'main')).toThrow('state replacement blocked');
        expect(published).toEqual([]);
        expect(s.list('Admin')[0]).toMatchObject({
            holder: { actor: 'Developer' },
            queue: [{ actor: 'Quality', position: 1 }],
        });
    });

    it('retries a wake-up at-least-once when clearing the pending marker fails', () => {
        const deliveries: string[] = [];
        let replacements = 0;
        let failClear = false;
        const s = store(
            () => undefined,
            [],
            promotion => deliveries.push(promotion.wakeUpId),
            (source, target) => {
                replacements++;
                if (failClear && replacements === 2) { throw new Error('clear replacement blocked'); }
                fs.renameSync(source, target);
            },
        );
        s.create('Admin', 'main', 'Main branch');
        s.acquire('Developer', 'main');
        s.acquire('Quality', 'main');
        replacements = 0;
        failClear = true;

        const blockedClear = s.release('Developer', 'main');
        expect(blockedClear).toMatchObject({
            status: 'released',
            wakeUpError: 'main: clear replacement blocked',
        });
        const pending = pendingWakeUpId();
        expect(pending).toBeDefined();
        expect(deliveries).toEqual([pending]);

        expect(s.flushPendingWakeups()).toBe(1);
        expect(deliveries).toEqual([pending, pending]);
        expect(pendingWakeUpId()).toBeUndefined();
    });

    it('delivers at-least-once when a grant was consumed without archive logging', () => {
        const messagesDir = path.join(root, '.jarvis', 'messages');
        const deliver = (promotion: { resource: string; actor: string; reason?: string; wakeUpId: string }) => appendMessage(
            messagesDir,
            promotion.actor,
            'Resource',
            `You now own resource "${promotion.resource}"`,
            undefined,
            promotion.wakeUpId,
        );
        const replace = fs.renameSync;
        let replacements = 0;
        let failEnabled = false;
        const s = store(() => undefined, [], deliver, (source, target) => {
            if (failEnabled && ++replacements === 2) {
                throw new Error('clear failed');
            }
            replace(source, target);
        });
        s.create('Admin', 'main', 'Main branch');
        s.acquire('Developer', 'main');
        s.acquire('Quality', 'main');
        replacements = 0;
        failEnabled = true;
        const blockedClear = s.release('Developer', 'main');
        expect(blockedClear).toMatchObject({ status: 'released', wakeUpError: 'main: clear failed' });
        expect(readQueue(messagesDir)).toHaveLength(1);
        expect(popMessage(messagesDir, 'Quality', false).message).not.toBeNull();
        expect(readArchive(messagesDir)).toEqual([]);
        const expectedWakeUpId = pendingWakeUpId();

        failEnabled = false;
        expect(s.flushPendingWakeups()).toBe(1);
        expect(readQueue(messagesDir)).toHaveLength(1);
        expect(readQueue(messagesDir)[0].resourceWakeUpId).toBe(expectedWakeUpId);
        expect(pendingWakeUpId()).toBeUndefined();
    });

    it('keeps a durable pending wake-up when Force Release delivery throws, then drains it on retry', () => {
        const s = store();
        s.create('Admin', 'main', 'Main branch');
        s.acquire('Developer', 'main');
        s.acquire('Quality', 'main', 'review');

        expect(s.forceRelease('User', 'main', () => { throw new Error('inbox unavailable'); }))
            .toMatchObject({ status: 'released', nextHolder: 'Quality' });
        expect(s.list('User')[0]).toMatchObject({
            holder: { actor: 'Quality' },
            queue: [],
        });
        expect(pendingWakeUpId()).toEqual(expect.any(String));
        const audit = fs.readFileSync(path.join(logsDir, '2026-12-05.jsonl'), 'utf8');
        expect(audit).toContain('"actor":"User"');
        expect(audit).toContain('"operation":"forceRelease"');
        expect(audit).toContain('"result":"released"');

        const promoted: string[] = [];
        const retried = s.forceRelease('User', 'main', promotion => promoted.push(promotion.actor));
        expect(retried).toMatchObject({ status: 'released' });
        expect(retried).not.toHaveProperty('nextHolder');
        expect(promoted).toEqual([]);
        expect(s.list('Admin')[0].holder).toBeNull();
    });

    it('does not let another resource pending wake-up block unrelated release or catalog sync', () => {
        const s = store(() => undefined, [], () => { throw new Error('inbox unavailable'); });
        s.create('Admin', 'blocked', 'Blocked inbox resource');
        s.create('Admin', 'other', 'Other resource');
        s.acquire('Developer', 'blocked');
        s.acquire('Quality', 'blocked');
        s.acquire('Developer', 'other');
        const blocked = s.release('Developer', 'blocked');
        expect(blocked).toMatchObject({ status: 'released', wakeUpError: 'blocked: inbox unavailable' });

        const released = s.release('Developer', 'other');
        expect(released).toMatchObject({ status: 'released' });
        const target = path.join(root, 'new-worktree');
        s.syncResourceCatalog([target]);
        const catalog = fs.readFileSync(path.join(target, '.github', 'instructions', 'jarvis-resources.catalog.instructions.md'), 'utf8');
        expect(catalog).toContain('`blocked`');
        expect(catalog).toContain('`other`');
    });

    it('startup flush attempts every pending wake-up despite one failure and returns all delivered later', () => {
        const attempts: string[] = [];
        let outage = true;
        const s = store(() => undefined, [], promotion => {
            attempts.push(promotion.resource);
            if (promotion.resource === 'blocked' || outage) { throw new Error('blocked inbox'); }
        });
        s.create('Admin', 'blocked', 'Blocked');
        s.create('Admin', 'ready', 'Ready');
        s.acquire('Developer', 'blocked');
        s.acquire('Quality', 'blocked');
        s.acquire('Developer', 'ready');
        s.acquire('Tester', 'ready');
        s.release('Developer', 'blocked');
        s.release('Developer', 'ready');
        attempts.length = 0;

        outage = false;
        expect(s.flushPendingWakeups()).toBe(1);
        expect(attempts).toEqual(['blocked', 'ready']);
        expect(pendingWakeUpId('blocked')).toEqual(expect.any(String));
        expect(pendingWakeUpId('ready')).toBeUndefined();
    });

    it('a post-mutation drain reports its failure but still delivers another pending grant', () => {
        const attempts: string[] = [];
        let outageReady = true;
        const s = store(() => undefined, [], promotion => {
            attempts.push(promotion.resource);
            if (promotion.resource === 'blocked') { throw new Error('blocked inbox'); }
            if (outageReady) { throw new Error('ready outage'); }
        });
        for (const name of ['blocked', 'ready', 'other']) { s.create('Admin', name, name); }
        s.acquire('Developer', 'blocked');
        s.acquire('Quality', 'blocked');
        s.acquire('Developer', 'ready');
        s.acquire('Tester', 'ready');
        s.acquire('Developer', 'other');
        s.release('Developer', 'blocked');
        s.release('Developer', 'ready');
        outageReady = false;
        attempts.length = 0;

        const result = s.release('Developer', 'other');
        expect(result).toMatchObject({ status: 'released' });
        expect(result.wakeUpsDelivered).toBe(1);
        expect(result.wakeUpError).toContain('blocked: blocked inbox');
        expect(attempts).toEqual(['blocked', 'ready']);
        expect(pendingWakeUpId('blocked')).toEqual(expect.any(String));
        expect(pendingWakeUpId('ready')).toBeUndefined();
    });

    it('writes and removes one sorted catalog across all target folders without lock state', () => {
        const s = store();
        s.create('Admin', 'zeta', 'Last resource');
        s.create('Admin', 'alpha', 'First resource');
        s.acquire('Developer', 'alpha', 'secret work');
        const worktree = path.join(root, 'worktrees', 'Crew1');
        s.syncResourceCatalog([root, worktree]);

        for (const folder of [root, worktree]) {
            const text = fs.readFileSync(path.join(folder, '.github', 'instructions', 'jarvis-resources.catalog.instructions.md'), 'utf8');
            expect(text.indexOf('`alpha`')).toBeLessThan(text.indexOf('`zeta`'));
            expect(text).not.toContain('secret work');
            expect(text).not.toContain('Developer');
        }

        s.release('Developer', 'alpha');
        s.delete('Admin', 'alpha');
        s.delete('Admin', 'zeta');
        s.syncResourceCatalog([root, worktree]);
        expect(fs.existsSync(path.join(root, '.github', 'instructions', 'jarvis-resources.catalog.instructions.md'))).toBe(false);
    });

    it('classifies state and logs as transient workspace paths', () => {
        expect(WORKSPACE_PATHS).toEqual(expect.arrayContaining([
            { rel: '.jarvis/resources.yaml', durability: 'transient' },
            { rel: '.jarvis/resourcelogs/', durability: 'transient' },
        ]));
    });

    it('removes only generated resource catalogs from root and worktree targets', () => {
        const s = store();
        const worktree = path.join(root, 'worktree');
        for (const folder of [root, worktree]) {
            const dir = path.join(folder, '.github', 'instructions');
            fs.mkdirSync(dir, { recursive: true });
            fs.writeFileSync(path.join(dir, 'jarvis-resources.catalog.instructions.md'), 'catalog');
            fs.writeFileSync(path.join(dir, 'keep.instructions.md'), 'keep');
        }

        s.removeResourceCatalog([root, worktree]);

        for (const folder of [root, worktree]) {
            expect(fs.existsSync(path.join(folder, '.github', 'instructions', 'jarvis-resources.catalog.instructions.md'))).toBe(false);
            expect(fs.readFileSync(path.join(folder, '.github', 'instructions', 'keep.instructions.md'), 'utf8')).toBe('keep');
        }
    });

    it('serializes rapid acquires in the single extension-host writer', () => {
        const s = store();
        s.create('Admin', 'hw-edh', 'Shared EDH');
        const count = 8;
        const results = Array.from({ length: count }, (_, index) => s.acquire(`Actor${index}`, 'hw-edh', `Actor${index}`));
        const statuses = results.map(result => result.status).sort();
        expect(statuses.filter(status => status === 'granted')).toHaveLength(1);
        expect(statuses.filter(status => status === 'queued')).toHaveLength(count - 1);

        const persisted = store().list('Admin')[0];
        expect(persisted.holder).not.toBeNull();
        expect(persisted.queue).toHaveLength(count - 1);
        expect(new Set([persisted.holder!.actor, ...persisted.queue.map(waiter => waiter.actor)]).size).toBe(count);
    });
});

function scannerOf(): ActorScanner {
    const scanner = new ActorScanner(() => root, () => undefined, () => root);
    (scanner as unknown as { _actors: unknown[] })._actors = ['Developer', 'Quality'].map(name => ({
        id: `${root}/${name}`,
        name,
        localName: name,
        folder: `${root}/${name}`,
        summary: name,
        address: canonicalAddress(name, undefined),
    }));
    return scanner;
}

describe('DES_RES_TOOLS: Actor-owned AHP resource tools', () => {
    const ctx = (title = 'Developer') => ({ session: `copilotcli:/${title}`, title, workingFolder: root, chat: 'ahp-chat:/x' });

    it('publishes all five strict schemas and rejects unexpected input before store or side effects', async () => {
        const s = store();
        let changed = 0;
        const tools = createResourceTools({
            scanner: scannerOf(),
            store: s,
            messagesChanged: () => undefined,
            resourcesChanged: () => { changed++; },
            syncCatalog: () => undefined,
        });
        expect(tools.map(tool => tool.name)).toEqual([
            'jarvis_acquireResource', 'jarvis_releaseResource', 'jarvis_listResources',
            'jarvis_createResource', 'jarvis_deleteResource',
        ]);
        for (const tool of tools) {
            expect((tool.inputSchema as { additionalProperties?: boolean }).additionalProperties).toBe(false);
        }

        const result = await tools[0].handler(ctx(), { resource: 'main', actor: 'Quality' });
        expect(result.isError).toBe(true);
        expect(result.text).toContain('"actor"');
        expect(changed).toBe(0);
        expect(fs.existsSync(statePath)).toBe(false);
    });

    it('keeps pending and published wake-up IDs out of jarvis_listResources across reloads', async () => {
        const s = store();
        s.create('Admin', 'main', 'Main branch');
        s.acquire('Developer', 'main');
        s.acquire('Quality', 'main', 'review');
        s.release('Developer', 'main', () => { throw new Error('inbox unavailable'); });
        const id = pendingWakeUpId();
        expect(id).toEqual(expect.any(String));

        const checkPublicList = async () => {
            const tools = createResourceTools({
                scanner: scannerOf(), store: store(),
                messagesChanged: () => undefined, resourcesChanged: () => undefined, syncCatalog: () => undefined,
            });
            const list = tools.find(tool => tool.name === 'jarvis_listResources')!;
            const result = await list.handler(ctx(), {});
            expect(JSON.parse(result.text)).toEqual({ resources: [{
                name: 'main', description: 'Main branch', queue: [],
                holder: { actor: 'Quality', reason: 'review', acquiredAt: expect.any(String) },
            }] });
        };
        await checkPublicList();
        expect(s.flushPendingWakeups()).toBe(1);
        const saved = yaml.load(fs.readFileSync(statePath, 'utf8')) as ResourceState;
        expect(saved.resources.main.holder?.publishedWakeUpId).toBe(id);
        expect(saved.resources.main.holder?.pendingWakeUpId).toBeUndefined();
        await checkPublicList();
    });

    it('rejects non-Actor chats and derives ownership only from the envelope', async () => {
        const s = store();
        s.create('Admin', 'main', 'Main branch');
        const tools = createResourceTools({
            scanner: scannerOf(),
            store: s,
            messagesChanged: () => undefined,
            resourcesChanged: () => undefined,
            syncCatalog: () => undefined,
        });
        const nonActor = await tools[0].handler(ctx('Nobody'), { resource: 'main' });
        expect(nonActor.isError).toBe(true);
        const granted = await tools[0].handler(ctx('Developer'), { resource: 'main', reason: 'merge' });
        expect(JSON.parse(granted.text)).toMatchObject({ status: 'granted', actor: 'Developer' });
        expect(s.list('Quality')[0].holder?.actor).toBe('Developer');
    });

    it('wakes the promoted Actor through the standard message callback and refreshes messages', async () => {
        const sent: unknown[] = [];
        const s = store(() => undefined, [], promotion => sent.push({
            destination: promotion.actor,
            sender: 'Resource',
            text: `You now own resource "${promotion.resource}" for "${promotion.reason}"`,
            wakeUpId: promotion.wakeUpId,
        }));
        s.create('Admin', 'main', 'Main branch');
        s.acquire('Developer', 'main');
        s.acquire('Quality', 'main', 'verification');
        let messagesChanged = 0;
        let resourcesChanged = 0;
        const tools = createResourceTools({
            scanner: scannerOf(),
            store: s,
            messagesChanged: () => { messagesChanged++; },
            resourcesChanged: () => { resourcesChanged++; },
            syncCatalog: () => undefined,
        });

        const result = await tools[1].handler(ctx('Developer'), { resource: 'main' });
        expect(JSON.parse(result.text)).toMatchObject({ status: 'released', nextHolder: 'Quality' });
        expect(sent).toEqual([{
            destination: 'Quality',
            sender: 'Resource',
            text: expect.stringContaining('You now own resource "main" for "verification"'),
            wakeUpId: expect.any(String),
        }]);
        expect(messagesChanged).toBe(1);
        expect(resourcesChanged).toBe(1);
    });

    it('commits promotion with a pending outbox entry when wake-up write fails', async () => {
        const s = store(() => undefined, [], () => { throw new Error('inbox blocked'); });
        s.create('Admin', 'main', 'Main branch');
        s.acquire('Developer', 'main');
        s.acquire('Quality', 'main');
        let resourcesChanged = 0;
        let messagesChanged = 0;
        const tools = createResourceTools({
            scanner: scannerOf(),
            store: s,
            messagesChanged: () => { messagesChanged++; },
            resourcesChanged: () => { resourcesChanged++; },
            syncCatalog: () => undefined,
        });

        const blocked = await tools[1].handler(ctx('Developer'), { resource: 'main' });
        expect(JSON.parse(blocked.text)).toMatchObject({
            status: 'released',
            wakeUpError: 'main: inbox blocked',
        });
        expect(s.list('Admin')[0]).toMatchObject({
            holder: { actor: 'Quality' },
            queue: [],
        });
        expect(pendingWakeUpId()).toEqual(expect.any(String));
        expect(resourcesChanged).toBe(1);
        expect(messagesChanged).toBe(0);
    });

    it('writes the promotion wake-up into the real message inbox for standard receive behavior', async () => {
        const messagesDir = path.join(root, '.jarvis', 'messages');
        const s = store(() => undefined, [], promotion => appendMessage(
            messagesDir,
            promotion.actor,
            'Resource',
            `You now own resource "${promotion.resource}" for "${promotion.reason}"`,
            undefined,
            promotion.wakeUpId,
        ));
        s.create('Admin', 'main', 'Main branch');
        s.acquire('Developer', 'main');
        s.acquire('Quality', 'main', 'verification');
        const tools = createResourceTools({
            scanner: scannerOf(),
            store: s,
            messagesChanged: () => undefined,
            resourcesChanged: () => undefined,
            syncCatalog: () => undefined,
        });

        await tools[1].handler(ctx('Developer'), { resource: 'main' });

        expect(readQueue(messagesDir).map(message => ({
            destination: message.destination,
            sender: message.sender,
            text: message.text,
            resourceWakeUpId: message.resourceWakeUpId,
        }))).toEqual([{
            destination: 'Quality',
            sender: 'Resource',
            text: expect.stringContaining('You now own resource "main" for "verification"'),
            resourceWakeUpId: expect.any(String),
        }]);
        const wakeUpId = readQueue(messagesDir)[0].resourceWakeUpId;
        expect(popMessage(messagesDir, 'Quality').message?.resourceWakeUpId).toBe(wakeUpId);
        expect(readArchive(messagesDir)[0].resourceWakeUpId).toBe(wakeUpId);
    });

    it('syncs the generated catalog after successful create and delete only', async () => {
        const s = store();
        let synced = 0;
        const tools = createResourceTools({
            scanner: scannerOf(),
            store: s,
            messagesChanged: () => undefined,
            resourcesChanged: () => undefined,
            syncCatalog: () => { synced++; },
        });

        const created = await tools[3].handler(ctx(), { name: 'main', description: 'Main branch' });
        expect(JSON.parse(created.text)).toMatchObject({ status: 'created' });
        expect(synced).toBe(1);
        const duplicate = await tools[3].handler(ctx(), { name: 'main', description: 'Again' });
        expect(duplicate.isError).toBe(true);
        expect(synced).toBe(1);
        const deleted = await tools[4].handler(ctx(), { name: 'main' });
        expect(JSON.parse(deleted.text)).toMatchObject({ status: 'deleted' });
        expect(synced).toBe(2);
    });
});
