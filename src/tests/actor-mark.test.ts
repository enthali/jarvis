/**
 * SPEC_ENG_ACTORMARK AC-1..AC-4: Actor node icon marks held by ActorTreeProvider.
 */
import { afterEach, describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { ThemeIcon, ThemeColor } from 'vscode';
import { ActorScanner } from '../../packages/core/src/engine/actors/actorScanner';
import { ActorTreeProvider, actorSortMode, type ActorTreeNode } from '../../packages/core/src/engine/actors/actorTreeProvider';
import type { ActorActivityState } from '../../packages/core/src/engine/actors/actorActivity';
import type { AhpAutomationsPort, JarvisAutomationEntry } from '../../packages/core/src/engine/ahp/automations';

const roots: string[] = [];

afterEach(() => {
    for (const root of roots.splice(0)) {
        fs.rmSync(root, { recursive: true, force: true });
    }
});

async function setup(active: boolean | ActorActivityState) {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-mark-'));
    roots.push(root);
    const folder = path.join(root, 'Solo');
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, 'actor.yaml'), 'name: "Solo"\nsummary: ""\nagent: ""\n');
    const scanner = new ActorScanner(() => root, () => {});
    await scanner.rescan();
    const provider = new ActorTreeProvider(scanner, { state: () => typeof active === 'string' ? active : active ? 'working' : 'idle' });
    const node = { kind: 'actor' as const, id: scanner.actors[0].id };
    let refreshes = 0;
    provider.onDidChangeTreeData(() => { refreshes++; });
    return { provider, node, refreshes: () => refreshes };
}

const red = new ThemeIcon('circle-filled', new ThemeColor('charts.red'));
const blue = new ThemeIcon('circle-filled', new ThemeColor('charts.blue'));

describe('SPEC_ENG_ACTORMARK: ActorTreeProvider.mark', () => {
    it.each([['error', 'error', 'charts.red'], ['waiting', 'question', 'charts.blue']] as const)(
        'shows %s ahead of a recording mark', async (state, iconId, color) => {
            const { provider, node } = await setup(state);
            provider.mark(node.id, red);
            const icon = provider.getTreeItem(node).iconPath as ThemeIcon;
            expect(icon.id).toBe(iconId);
            expect(icon.color?.id).toBe(color);
        }
    );
    it('AC-3: the activity indicator takes precedence over the mark', async () => {
        const { provider, node } = await setup(true);
        provider.mark(node.id, red);
        expect((provider.getTreeItem(node).iconPath as ThemeIcon).id).toBe('loading~spin');
    });

    it('AC-1/AC-4: disposing removes the mark, refreshes, and the activity icon returns', async () => {
        const { provider, node, refreshes } = await setup(true);
        const d = provider.mark(node.id, red);
        const before = refreshes();
        d.dispose();
        expect(refreshes()).toBe(before + 1);
        const icon = provider.getTreeItem(node).iconPath as ThemeIcon;
        expect(icon.id).toBe('loading~spin');
    });

    it('AC-4: an inactive Actor has no icon once the mark is gone', async () => {
        const { provider, node } = await setup(false);
        provider.mark(node.id, red).dispose();
        expect(provider.getTreeItem(node).iconPath).toBeUndefined();
    });

    it('AC-2: marks stack; disposing the newer one shows the older one again', async () => {
        const { provider, node } = await setup(false);
        provider.mark(node.id, red);
        const second = provider.mark(node.id, blue);
        expect(provider.getTreeItem(node).iconPath).toBe(blue);
        second.dispose();
        expect(provider.getTreeItem(node).iconPath).toBe(red);
    });

    it('AC-2: disposing the older mark while the newer one is set leaves the newer one', async () => {
        const { provider, node } = await setup(false);
        const first = provider.mark(node.id, red);
        provider.mark(node.id, blue);
        first.dispose();
        expect(provider.getTreeItem(node).iconPath).toBe(blue);
    });

    it('AC-1: disposing a mark twice refreshes once and does not remove another mark', async () => {
        const { provider, node, refreshes } = await setup(false);
        provider.mark(node.id, red);
        const second = provider.mark(node.id, blue);
        second.dispose();
        const before = refreshes();
        second.dispose();
        expect(refreshes()).toBe(before);
        expect(provider.getTreeItem(node).iconPath).toBe(red);
    });

    it('AC-3: nothing else on the node changes', async () => {
        const { provider, node } = await setup(false);
        const plain = provider.getTreeItem(node);
        provider.mark(node.id, red);
        const marked = provider.getTreeItem(node);
        expect(marked.contextValue).toBe(plain.contextValue);
        expect(marked.label).toBe(plain.label);
    });
});

const green = new ThemeIcon('mail');
const flagIcon = new ThemeIcon('flag');

function automation(kind: JarvisAutomationEntry['kind']): JarvisAutomationEntry {
    return {
        resource: `ahp-automation:/scheduled-chat-${kind}`,
        id: kind,
        kind,
        title: kind,
        text: kind,
        rawText: kind,
        actor: 'Solo',
        session: 'copilotcli:/session',
        chat: 'agent-host-session://chat',
        provider: 'copilotcli',
        workingDirectories: ['file:///workspace'],
        runAt: '2030-01-01T00:00:00.000Z',
        enabled: true,
        meta: {},
    };
}

describe('SPEC_ENG_ACTORINDICATOR: ActorTreeProvider.indicate', () => {
    it('AC-3: an idle Actor without a mark shows the indicator icon', async () => {
        const { provider, node } = await setup(false);
        provider.indicate(node.id, green);
        expect(provider.getTreeItem(node).iconPath).toBe(green);
    });

    it('independently filters Reminder and Heartbeat entries and omits an empty node', async () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-automation-visibility-'));
        roots.push(root);
        const folder = path.join(root, 'Solo');
        fs.mkdirSync(folder);
        fs.writeFileSync(path.join(folder, 'actor.yaml'), 'name: "Solo"\nsummary: ""\nagent: ""\n');
        const scanner = new ActorScanner(() => root, () => {});
        await scanner.rescan();
        let showReminders = true;
        let showHeartbeats = true;
        const provider = new ActorTreeProvider(
            scanner,
            { state: () => 'idle' },
            undefined,
            { showReminders: () => showReminders, showHeartbeats: () => showHeartbeats }
        );
        const reminder = automation('reminder');
        const heartbeat = automation('heartbeat');
        provider.setAutomations({
            isAvailable: () => true,
            unavailableReason: () => undefined,
            list: () => [reminder, heartbeat],
            schedule: async () => reminder,
            remove: async () => true,
            onChanged: () => () => undefined,
            onCompleted: () => () => undefined,
        });
        const node = { kind: 'actor' as const, id: scanner.actors[0].id };

        showReminders = false;
        let automationNode = (await provider.getChildren(node))
            .find(child => child.kind === 'actorAutomations');
        expect(automationNode?.entries).toEqual([heartbeat]);

        showHeartbeats = false;
        automationNode = (await provider.getChildren(node))
            .find(child => child.kind === 'actorAutomations');
        expect(automationNode).toBeUndefined();

        showReminders = true;
        automationNode = (await provider.getChildren(node))
            .find(child => child.kind === 'actorAutomations');
        expect(automationNode?.entries).toEqual([reminder]);
    });

    describe('SPEC_ACTOR_AUTOMATIONS: Actor Automations node', () => {
        it('shows one live refreshed node after Context and maps reminder leaves to chat opens', async () => {
            const { provider, node, refreshes } = await setup(false);
            const entry: JarvisAutomationEntry = {
                resource: 'ahp-automation:/scheduled-chat-1',
                id: 'reminder-1',
                kind: 'reminder',
                title: 'Reminder for Solo',
                text: 'Review the contract',
                rawText: '[Jarvis Reminder] Review the contract',
                actor: 'Solo',
                session: 'copilotcli:/session',
                chat: 'agent-host-session://chat',
                provider: 'copilotcli',
                workingDirectories: ['file:///workspace'],
                runAt: '2030-01-01T00:00:00.000Z',
                enabled: true,
                meta: {},
            };
            const listeners = new Set<(entries: JarvisAutomationEntry[]) => void>();
            const automations: AhpAutomationsPort = {
                isAvailable: () => true,
                unavailableReason: () => undefined,
                list: () => [entry],
                schedule: async () => entry,
                remove: async () => true,
                onChanged: listener => { listeners.add(listener); return () => listeners.delete(listener); },
                onCompleted: () => () => undefined,
            };
            provider.setAutomations(automations);
            const before = refreshes();
            for (const listener of listeners) { listener([entry]); }
            expect(refreshes()).toBe(before + 1);

            const children = await provider.getChildren(node);
            const automationNode = children.find(child => child.kind === 'actorAutomations');
            expect(automationNode).toBeDefined();
            expect(children.indexOf(automationNode!)).toBe(
                children.findIndex(child => child.kind === 'actorFileCategory' && child.category === 'context') + 1
            );
            expect(provider.getTreeItem(automationNode!)).toMatchObject({
                label: 'Automations',
                description: '1',
                contextValue: 'jarvisActorAutomations',
            });
            const itemNode = (await provider.getChildren(automationNode!))[0];
            expect(provider.getTreeItem(itemNode)).toMatchObject({
                label: 'Review the contract',
                contextValue: 'jarvisReminder',
                command: {
                    command: 'jarvis.openMessageActorChat',
                    arguments: [{ destination: 'Solo' }],
                },
            });

        });
    });

    it.each([true, 'error', 'waiting'] as const)('AC-3: activity state %s takes precedence over the indicator', async (state) => {
        const { provider, node } = await setup(state);
        provider.indicate(node.id, green);
        expect(provider.getTreeItem(node).iconPath).not.toBe(green);
    });

    it('AC-3: a mark takes precedence over the indicator, which returns when the mark is disposed', async () => {
        const { provider, node } = await setup(false);
        provider.indicate(node.id, green);
        const mark = provider.mark(node.id, red);
        expect(provider.getTreeItem(node).iconPath).toBe(red);
        mark.dispose();
        expect(provider.getTreeItem(node).iconPath).toBe(green);
    });

    it('AC-1: disposing removes the indicator and refreshes; a second dispose does neither', async () => {
        const { provider, node, refreshes } = await setup(false);
        const d = provider.indicate(node.id, green);
        const before = refreshes();
        d.dispose();
        expect(refreshes()).toBe(before + 1);
        expect(provider.getTreeItem(node).iconPath).toBeUndefined();
        d.dispose();
        expect(refreshes()).toBe(before + 1);
    });

    it('AC-2: indicators stack; the newest still set shows, then the older one', async () => {
        const { provider, node } = await setup(false);
        provider.indicate(node.id, green);
        const second = provider.indicate(node.id, flagIcon);
        expect(provider.getTreeItem(node).iconPath).toBe(flagIcon);
        second.dispose();
        expect(provider.getTreeItem(node).iconPath).toBe(green);
    });

    it('AC-4: indicators and marks are separate; one never removes the other', async () => {
        const { provider, node } = await setup(false);
        const d = provider.indicate(node.id, green);
        provider.mark(node.id, red);
        d.dispose();
        expect(provider.getTreeItem(node).iconPath).toBe(red);
    });

    it('AC-3: nothing else on the node changes', async () => {
        const { provider, node } = await setup(false);
        const plain = provider.getTreeItem(node);
        provider.indicate(node.id, green);
        const shown = provider.getTreeItem(node);
        expect(shown.contextValue).toBe(plain.contextValue);
        expect(shown.label).toBe(plain.label);
    });

    it('AC-6: with no indicator set the node has no icon', async () => {
        const { provider, node } = await setup(false);
        expect(provider.getTreeItem(node).iconPath).toBeUndefined();
    });
});

describe('SPEC_ACTOR_TREE: priority sorting', () => {
    async function sortable(states: Record<string, ActorActivityState>, lastActive: Record<string, number> = {}) {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-sort-'));
        roots.push(root);
        for (const name of Object.keys(states)) {
            const folder = path.join(root, name);
            fs.mkdirSync(folder, { recursive: true });
            fs.writeFileSync(path.join(folder, 'actor.yaml'), `name: "${name}"\nsummary: ""\nagent: ""\n`);
        }
        const scanner = new ActorScanner(() => root, () => {});
        await scanner.rescan();
        const ids = Object.fromEntries(scanner.actors.map(actor => [actor.name, actor.id]));
        const provider = new ActorTreeProvider(scanner, {
            state: id => states[scanner.getActor(id)!.name],
            lastActiveAt: id => lastActive[scanner.getActor(id)!.name] ?? 0,
        });
        return { provider, ids };
    }

    it('sorts by activity, mark, indicator, idle and active priority with alphabetical ties', async () => {
        const { provider, ids } = await sortable({
            IdleZ: 'idle', ErrorB: 'error', Waiting: 'waiting', Working: 'working',
            MarkLow: 'idle', MarkHigh: 'idle', Indicator: 'idle', IdleA: 'idle',
        });
        provider.mark(ids.MarkLow, red, 1);
        provider.mark(ids.MarkHigh, red, 4);
        provider.indicate(ids.Indicator, flagIcon, 9);
        provider.setSortMode('priority-alpha');

        const names = (await provider.getChildren()).map(node => provider.getTreeItem(node).label);

        expect(names).toEqual(['ErrorB', 'Waiting', 'Working', 'MarkHigh', 'MarkLow', 'Indicator', 'IdleA', 'IdleZ']);
    });

    it('normalizes omitted and non-finite priorities to zero and is idempotent when toggled', async () => {
        const { provider, ids } = await sortable({ Beta: 'idle', Alpha: 'idle' });
        provider.mark(ids.Beta, red, Number.NaN);
        provider.indicate(ids.Alpha, green, Number.POSITIVE_INFINITY);
        let refreshes = 0;
        provider.onDidChangeTreeData(() => { refreshes++; });

        provider.setSortMode('priority-alpha');
        const afterOn = refreshes;
        provider.setSortMode('priority-alpha');
        expect(refreshes).toBe(afterOn);
        expect((await provider.getChildren()).map(node => provider.getTreeItem(node).label)).toEqual(['Beta', 'Alpha']);

        provider.setSortMode('alphabetical');
        expect((await provider.getChildren()).map(node => provider.getTreeItem(node).label)).toEqual(['Alpha', 'Beta']);
    });

    it('keeps root Actors above groups and applies priority order independently inside a worktree group', async () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-sort-groups-'));
        roots.push(root);
        for (const [name, worktree] of [
            ['RootIdle', undefined], ['RootBusy', undefined],
            ['Idle', 'Crew'], ['Busy', 'Crew'], ['Waiting', 'Crew'],
        ] as const) {
            const folder = path.join(root, ...(worktree ? [worktree] : []), name);
            fs.mkdirSync(folder, { recursive: true });
            fs.writeFileSync(path.join(folder, 'actor.yaml'), `name: "${name}"\nsummary: ""\n`);
        }
        const scanner = new ActorScanner(() => root, () => {});
        await scanner.rescan();
        const states: Record<string, ActorActivityState> = {
            RootIdle: 'idle', RootBusy: 'working',
            'Idle@Crew': 'idle', 'Busy@Crew': 'working', 'Waiting@Crew': 'waiting',
        };
        const provider = new ActorTreeProvider(scanner, { state: id => states[scanner.getActor(id)!.name] });
        provider.setSortMode('priority-alpha');

        const top = await provider.getChildren();
        const labels = (nodes: ActorTreeNode[]) => nodes.map(node => provider.getTreeItem(node).label);
        const group = top.find(node => node.kind === 'actorGroup')!;

        expect(labels(top)).toEqual(['RootBusy', 'RootIdle', '@Crew']);
        expect(labels(await provider.getChildren(group))).toEqual(['Waiting@Crew', 'Busy@Crew', 'Idle@Crew']);
    });

    it('sorts equal priority tiers by last activity, then alphabetically for equal or missing times', async () => {
        const { provider } = await sortable(
            { Alpha: 'idle', Beta: 'idle', Delta: 'idle', Gamma: 'idle' },
            { Alpha: 10, Beta: 30, Delta: 30 },
        );

        provider.setSortMode('priority-recent');

        expect((await provider.getChildren()).map(node => provider.getTreeItem(node).label))
            .toEqual(['Beta', 'Delta', 'Alpha', 'Gamma']);
    });

    it('migrates valid current state and legacy boolean state into the three-mode model', () => {
        expect(actorSortMode('priority-recent', true)).toBe('priority-recent');
        expect(actorSortMode('priority-alpha', false)).toBe('priority-alpha');
        expect(actorSortMode('alphabetical', true)).toBe('alphabetical');
        expect(actorSortMode(undefined, true)).toBe('priority-alpha');
        expect(actorSortMode(undefined, false)).toBe('alphabetical');
        expect(actorSortMode(undefined, undefined)).toBe('alphabetical');
        expect(actorSortMode('invalid', 'invalid')).toBe('alphabetical');
    });
});

describe('SPEC_ACTOR_TREE: sort toggle contribution', () => {
    const manifest = JSON.parse(fs.readFileSync(path.resolve(__dirname, '../../packages/core/package.json'), 'utf8'));

    it('contributes one mutually exclusive three-mode title-bar cycle and hides all commands from the palette', () => {
        const commands = manifest.contributes.commands.map((entry: { command: string }) => entry.command);
        expect(commands).toContain('jarvis.sortActorsPriorityAlpha');
        expect(commands).toContain('jarvis.sortActorsPriorityRecent');
        expect(commands).toContain('jarvis.sortActorsAlphabetical');
        expect(manifest.contributes.menus.commandPalette).toContainEqual({ command: 'jarvis.sortActorsPriorityAlpha', when: 'false' });
        expect(manifest.contributes.menus.commandPalette).toContainEqual({ command: 'jarvis.sortActorsPriorityRecent', when: 'false' });
        expect(manifest.contributes.menus.commandPalette).toContainEqual({ command: 'jarvis.sortActorsAlphabetical', when: 'false' });
        expect(manifest.contributes.menus['view/title']).toContainEqual({
            command: 'jarvis.sortActorsPriorityAlpha',
            when: "view == jarvisActors && jarvis.actors.sortMode != 'priority-alpha' && jarvis.actors.sortMode != 'priority-recent'",
            group: 'navigation@3',
        });
        expect(manifest.contributes.menus['view/title']).toContainEqual({
            command: 'jarvis.sortActorsPriorityRecent',
            when: "view == jarvisActors && jarvis.actors.sortMode == 'priority-alpha'",
            group: 'navigation@3',
        });
        expect(manifest.contributes.menus['view/title']).toContainEqual({
            command: 'jarvis.sortActorsAlphabetical',
            when: "view == jarvisActors && jarvis.actors.sortMode == 'priority-recent'",
            group: 'navigation@3',
        });
        const byCommand = new Map(manifest.contributes.commands.map((entry: { command: string }) => [entry.command, entry]));
        expect(byCommand.get('jarvis.sortActorsPriorityAlpha')).toMatchObject({
            title: 'Sort: Alphabetical — Click for Priority + Alphabetical',
            icon: '$(case-sensitive)',
        });
        expect(byCommand.get('jarvis.sortActorsPriorityRecent')).toMatchObject({
            title: 'Sort: Priority + Alphabetical — Click for Priority + Last Active',
            icon: '$(sort-precedence)',
        });
        expect(byCommand.get('jarvis.sortActorsAlphabetical')).toMatchObject({
            title: 'Sort: Priority + Last Active — Click for Alphabetical',
            icon: '$(clock)',
        });
    });
});
