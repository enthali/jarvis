import { describe, expect, it, vi } from 'vitest';
import { ThemeColor, ThemeIcon } from 'vscode';
import * as fs from 'fs';
import * as path from 'path';

const state = vi.hoisted(() => ({
    messages: [] as Array<{ id: string; destination: string; sender: string; text: string; timestamp: string }>,
    paused: [] as string[],
}));

vi.mock('../../packages/core/src/engine/sessions/messageQueue', () => ({
    readQueue: () => state.messages,
    readDeliveryPaused: () => state.paused,
}));

import { MessageTreeProvider, type MessageNode, type SessionGroupNode } from '../../packages/core/src/apps/session/messageTreeProvider';

describe('SPEC_MSG_AUTODELIVER_TREE: flat opt-out Messages view', () => {
    it('shows every Actor, including zero-message Actors, followed by non-Actor pending destinations', () => {
        state.messages = [
            { id: 'one.json', destination: 'External', sender: 'Sender', text: 'one', timestamp: 't1' },
            { id: 'two.json', destination: 'Architect', sender: 'Sender', text: 'two', timestamp: 't2' },
        ];
        state.paused = ['Developer'];
        const provider = new MessageTreeProvider(() => '/messages', () => ['Developer', 'Architect']);

        const nodes = provider.getChildren().filter((node): node is SessionGroupNode => node.kind === 'session');

        expect(nodes.map(node => [node.destination, node.label, node.paused])).toEqual([
            ['Architect', 'Architect (1)', false],
            ['Developer', 'Developer (0)', true],
            ['External', 'External (1)', false],
        ]);
    });

    it('renders active Actors with a green play icon and paused Actors with a pause icon', () => {
        state.messages = [];
        state.paused = ['Developer'];
        const provider = new MessageTreeProvider(() => '/messages', () => ['Architect', 'Developer']);
        const nodes = provider.getChildren().filter((node): node is SessionGroupNode => node.kind === 'session');

        const active = provider.getTreeItem(nodes.find(node => node.destination === 'Architect')!);
        const paused = provider.getTreeItem(nodes.find(node => node.destination === 'Developer')!);

        expect(active.contextValue).toBe('jarvisSessionAutoDeliver');
        expect((active.iconPath as ThemeIcon).id).toBe('play');
        expect(((active.iconPath as ThemeIcon).color as ThemeColor).id).toBe('charts.green');
        expect(paused.contextValue).toBe('jarvisSessionPaused');
        expect((paused.iconPath as ThemeIcon).id).toBe('debug-pause');
    });

    it('defaults to all Actors, then shows only Actors with pending messages while preserving pause state', () => {
        state.messages = [
            { id: 'one.json', destination: 'Developer', sender: 'Sender', text: 'one', timestamp: 't1' },
            { id: 'two.json', destination: 'External', sender: 'Sender', text: 'two', timestamp: 't2' },
        ];
        state.paused = ['Developer'];
        const provider = new MessageTreeProvider(() => '/messages', () => ['Architect', 'Developer']);

        expect(provider.getChildren().map(node => node.kind)).toEqual(['session', 'session', 'session']);
        provider.setFilterPending(true);

        const nodes = provider.getChildren().filter((node): node is SessionGroupNode => node.kind === 'session');
        expect(nodes.map(node => [node.destination, node.label, node.paused])).toEqual([
            ['Developer', 'Developer (1)', true],
            ['External', 'External (1)', false],
        ]);
    });

    it('uses a clear filtered empty state and emits refreshes as queue changes appear and disappear', () => {
        state.messages = [];
        state.paused = [];
        const provider = new MessageTreeProvider(() => '/messages', () => ['Architect']);
        const refreshes: Array<MessageNode | undefined> = [];
        const subscription = provider.onDidChangeTreeData(node => refreshes.push(node));
        provider.setFilterPending(true);

        const empty = provider.getChildren()[0];
        expect(provider.getTreeItem(empty).label).toBe('No pending messages (filter active)');

        state.messages = [
            { id: 'one.json', destination: 'Architect', sender: 'Sender', text: 'one', timestamp: 't1' },
        ];
        provider.reload();
        expect(provider.getChildren().filter(node => node.kind === 'session')).toHaveLength(1);
        expect(refreshes).toEqual([undefined, undefined]);

        state.messages = [];
        provider.reload();
        expect(provider.getTreeItem(provider.getChildren()[0]).label).toBe('No pending messages (filter active)');
        expect(refreshes).toEqual([undefined, undefined, undefined]);
        subscription.dispose();
    });

    it('restores the existing unfiltered empty state when the filter is turned off', () => {
        state.messages = [];
        const provider = new MessageTreeProvider(() => '/messages', () => []);

        provider.setFilterPending(true);
        provider.setFilterPending(false);

        expect(provider.getTreeItem(provider.getChildren()[0]).label).toBe('nothing to deliver');
    });
});

describe('SPEC_MSG_TREEPROVIDER: pending-messages toolbar filter', () => {
    const root = path.resolve(__dirname, '../..');
    const manifest = JSON.parse(fs.readFileSync(path.join(root, 'packages/core/package.json'), 'utf8'));
    const extension = fs.readFileSync(path.join(root, 'packages/core/src/extension.ts'), 'utf8');

    it('contributes mutually exclusive title commands with visible state and no palette entry', () => {
        const commands = manifest.contributes.commands;
        expect(commands).toContainEqual({
            command: 'jarvis.filterMessagesPendingOn',
            title: 'Show Only Pending Messages',
            icon: '$(filter)',
        });

        expect(commands).toContainEqual({
            command: 'jarvis.filterMessagesPendingOff',
            title: 'Show All Actors',
            icon: '$(filter-filled)',
        });
        expect(manifest.contributes.menus['view/title']).toEqual(expect.arrayContaining([
            {
                command: 'jarvis.filterMessagesPendingOn',
                when: 'view == jarvisMessages && !jarvis.messages.filterPending',
                group: 'navigation@1',
            },
            {
                command: 'jarvis.filterMessagesPendingOff',
                when: 'view == jarvisMessages && jarvis.messages.filterPending',
                group: 'navigation@1',
            },
        ]));
        expect(manifest.contributes.menus.commandPalette).toEqual(expect.arrayContaining([
            { command: 'jarvis.filterMessagesPendingOn', when: 'false' },
            { command: 'jarvis.filterMessagesPendingOff', when: 'false' },
        ]));
    });

    it('initializes context false and updates provider state with each toolbar command', () => {
        expect(extension).toContain("registerCommand('jarvis.filterMessagesPendingOn'");
        expect(extension).toContain('messageProvider.setFilterPending(true)');
        expect(extension).toContain("registerCommand('jarvis.filterMessagesPendingOff'");
        expect(extension).toContain('messageProvider.setFilterPending(false)');
        expect(extension.match(/setContext', 'jarvis\.messages\.filterPending', false/g)).not.toBeNull();
    });
});

describe('SPEC_MSG_TREEPROVIDER: message sender presentation', () => {
    it('puts the trimmed sender in the label, preview in description, and full text in a plain tooltip', () => {
        state.messages = [{
            id: 'one.json',
            destination: 'Developer',
            sender: '  Architect@lab:ws-other  ',
            text: `start-${'x'.repeat(100)}-end`,
            timestamp: 't1',
        }];
        state.paused = [];
        const provider = new MessageTreeProvider(() => '/messages', () => ['Developer']);
        const message = provider.getChildren(provider.getChildren()[0])[0];

        const item = provider.getTreeItem(message);

        expect(item.label).toBe('Architect@lab:ws-other');
        expect(item.description).toBe(`${state.messages[0].text.slice(0, 77)}...`);
        expect(item.tooltip).toBe(`From: Architect@lab:ws-other\n${state.messages[0].text}`);
    });

    it('normalizes blank sender references to unknown', () => {
        state.messages = [{
            id: 'one.json',
            destination: 'Developer',
            sender: '   ',
            text: 'hello',
            timestamp: 't1',
        }];
        state.paused = [];
        const provider = new MessageTreeProvider(() => '/messages', () => ['Developer']);
        const message = provider.getChildren(provider.getChildren()[0])[0];

        const item = provider.getTreeItem(message);

        expect(item.label).toBe('unknown');
        expect(item.description).toBe('hello');
        expect(item.tooltip).toBe('From: unknown\nhello');
    });

    it.each([
        [79, 79, false],
        [80, 80, false],
        [81, 80, true],
    ])('keeps preview length and ellipsis correct at %i text characters', (length, previewLength, truncated) => {
        const text = 'x'.repeat(length);
        state.messages = [{
            id: 'boundary.json',
            destination: 'Developer',
            sender: 'Architect:ws-other',
            text,
            timestamp: 't1',
        }];
        state.paused = [];
        const provider = new MessageTreeProvider(() => '/messages', () => ['Developer']);
        const message = provider.getChildren(provider.getChildren()[0])[0];

        const item = provider.getTreeItem(message);

        expect(String(item.description)).toHaveLength(previewLength);
        expect(String(item.description).endsWith('...')).toBe(truncated);
        expect(item.tooltip).toBe(`From: Architect:ws-other\n${text}`);
    });

    it('keeps arbitrary message text as a plain tooltip string without changing commands or context', () => {
        const text = '**markdown** <script>alert(1)</script>';
        state.messages = [{
            id: 'plain.json',
            destination: 'Developer',
            sender: 'Architect@lab:ws-other',
            text,
            timestamp: 't1',
        }];
        state.paused = [];
        const provider = new MessageTreeProvider(() => '/messages', () => ['Developer']);
        const message = provider.getChildren(provider.getChildren()[0])[0];

        const item = provider.getTreeItem(message);

        expect(typeof item.tooltip).toBe('string');
        expect(item.tooltip).toBe(`From: Architect@lab:ws-other\n${text}`);
        expect(item.contextValue).toBe('messageItem');
        expect(item.command).toEqual({
            command: 'jarvis.openMessageFile',
            title: 'Open in messages file',
            arguments: [message],
        });
    });
});
