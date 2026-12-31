/**
 * Requirement-level integration of the opt-out state and the announcement policy
 * (REQ_MSG_AUTODELIVER_CONFIG, REQ_MSG_AUTODELIVER_CMDS, REQ_COM_NOTIFY).
 * The real store and announcer are combined; only the Agent Host handoff is recorded.
 */
import { afterEach, describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
    appendMessage, markNotified, pauseDelivery, readDeliveryPaused, readQueue, resumeDelivery,
} from '../../packages/core/src/engine/sessions/messageQueue';
import { createAnnouncer } from '../../packages/core/src/engine/sessions/actorAnnouncements';
import { ResourceStore } from '../../packages/core/src/engine/resources/resourceStore';
import { createResourceWakeUps } from '../../packages/core/src/engine/resources/resourceWakeUps';

const repoRoot = path.resolve(__dirname, '../..');
const cleanups: string[] = [];

afterEach(() => {
    for (const dir of cleanups.splice(0)) { fs.rmSync(dir, { recursive: true, force: true }); }
});

function deliverySystem(actorAddresses: string[]) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-autodelivery-'));
    cleanups.push(root);
    const messagesDir = path.join(root, '.jarvis', 'messages');
    const pausedPath = path.join(messagesDir, 'delivery-paused.json');
    fs.mkdirSync(messagesDir, { recursive: true });
    const announced: { destination: string; count: number }[] = [];
    const announcer = createAnnouncer({
        readQueue: () => readQueue(messagesDir),
        markNotified: ids => markNotified(messagesDir, ids),
        autoDelivery: () => {
            const paused = new Set(readDeliveryPaused(pausedPath));
            return actorAddresses.filter(address => !paused.has(address));
        },
        isAutoDeliveryEnabled: address => !readDeliveryPaused(pausedPath).includes(address),
        announce: async (destination, messages) => {
            announced.push({ destination, count: messages.length });
            return { batchId: `batch-${destination}`, messageIds: messages.map(message => message.id) };
        },
        changed: () => undefined,
        log: () => undefined,
    });
    return { messagesDir, pausedPath, announced, announcer };
}

describe('REQ_MSG_AUTODELIVER_CONFIG / CMDS: opt-out end to end', () => {
    it.each([false, true])('announces only the current grant after resume (Force Release: %s)', async force => {
        const { messagesDir, pausedPath, announced, announcer } = deliverySystem(['B', 'C']);
        const resources = new ResourceStore({
            statePath: path.join(messagesDir, '..', 'resources.yaml'),
            logsDir: '',
            ...createResourceWakeUps(() => messagesDir, () => undefined),
        });
        resources.create('User', 'browser', 'Shared browser');
        pauseDelivery(pausedPath, 'B');
        for (const actor of ['A', 'B', 'C']) { resources.acquire(actor, 'browser'); }
        resources.release('A', 'browser');
        await announcer.runAuto();
        expect(announced).toEqual([]);
        if (force) { resources.forceRelease('User', 'browser'); }
        resumeDelivery(pausedPath, 'B');
        await announcer.runAuto();
        expect(announced).toEqual([{ destination: force ? 'C' : 'B', count: 1 }]);
    });

    it('queues local and qualified cross-workspace sends while paused, preserves notified, then announces both immediately after resume', async () => {
        const system = deliverySystem(['Scout@lab']);
        pauseDelivery(system.pausedPath, 'Scout@lab');
        appendMessage(system.messagesDir, 'Scout@lab', 'Lead', 'local');
        appendMessage(system.messagesDir, 'Scout@lab', 'Lead:ws-alpha', 'cross-workspace');

        await system.announcer.runAuto();

        expect(system.announced).toEqual([]);
        expect(readQueue(system.messagesDir).map(message => message.notified)).toEqual([undefined, undefined]);
        expect(readDeliveryPaused(system.pausedPath)).toEqual(['Scout@lab']);

        resumeDelivery(system.pausedPath, 'Scout@lab');
        await system.announcer.runAuto();

        expect(readDeliveryPaused(system.pausedPath)).toEqual([]);
        expect(system.announced).toEqual([{ destination: 'Scout@lab', count: 2 }]);
        expect(readQueue(system.messagesDir).map(message => message.notified)).toEqual([true, true]);
    });

    it('starts every discovered Actor active, including an Actor added after the prior pause', async () => {
        const actors = ['Architect'];
        const system = deliverySystem(actors);
        pauseDelivery(system.pausedPath, 'Architect');
        actors.push('New Actor');
        appendMessage(system.messagesDir, 'New Actor', 'Lead', 'hello');

        await system.announcer.runAuto();

        expect(system.announced).toEqual([{ destination: 'New Actor', count: 1 }]);
        expect(readDeliveryPaused(system.pausedPath)).toEqual(['Architect']);
    });

    it('allows manual delivery while paused without changing the exception', async () => {
        const system = deliverySystem(['Developer']);
        pauseDelivery(system.pausedPath, 'Developer');
        appendMessage(system.messagesDir, 'Developer', 'Lead', 'manual');

        expect(await system.announcer.deliver('Developer')).toBe(1);

        expect(system.announced).toEqual([{ destination: 'Developer', count: 1 }]);
        expect(readDeliveryPaused(system.pausedPath)).toEqual(['Developer']);
        expect(readQueue(system.messagesDir)[0].notified).toBe(true);
    });
});

describe('REQ_MSG_AUTODELIVER_CMDS / TREE: extension wiring remains present', () => {
    it('resumes with an immediate auto pass, while pause only persists and refreshes', () => {
        const source = fs.readFileSync(path.join(repoRoot, 'packages/core/src/extension.ts'), 'utf8');
        const pause = source.slice(source.indexOf("registerCommand('jarvis.pauseDelivery'"), source.indexOf("registerCommand('jarvis.resumeDelivery'"));
        const resume = source.slice(source.indexOf("registerCommand('jarvis.resumeDelivery'"), source.indexOf('// cancelReminder tree command'));

        expect(pause).toContain('pauseDelivery(configPaths.getDeliveryPausedPath(), node.destination)');
        expect(pause).toContain('messageProvider.reload()');
        expect(pause).not.toContain('announcer.runAuto');
        expect(resume).toContain('resumeDelivery(configPaths.getDeliveryPausedPath(), node.destination)');
        expect(resume).toContain('if (ahpClient?.isConnected()) { void announcer.runAuto(); }');
    });

    it('publishes the hidden commands, their node-state menu clauses, and queued mode as default', () => {
        const manifest = JSON.parse(fs.readFileSync(path.join(repoRoot, 'packages/core/package.json'), 'utf8'));
        const commands = new Map(manifest.contributes.commands.map((command: { command: string }) => [command.command, command]));
        const hidden = manifest.contributes.menus.commandPalette.filter((item: { command: string }) =>
            item.command === 'jarvis.pauseDelivery' || item.command === 'jarvis.resumeDelivery');
        const menu = manifest.contributes.menus['view/item/context'];
        const setting = manifest.contributes.configuration[1].properties['jarvis.messages.deliveryMode'];

        expect([...commands.keys()]).toEqual(expect.arrayContaining(['jarvis.pauseDelivery', 'jarvis.resumeDelivery']));
        expect(hidden.map((item: { when: string }) => item.when)).toEqual(['false', 'false']);
        expect(menu).toEqual(expect.arrayContaining([
            expect.objectContaining({ command: 'jarvis.pauseDelivery', when: 'viewItem == jarvisSessionAutoDeliver' }),
            expect.objectContaining({ command: 'jarvis.resumeDelivery', when: 'viewItem == jarvisSessionPaused' }),
        ]));
        expect(setting).toMatchObject({ default: 'queued', enum: ['queued', 'steering'] });
    });
});
