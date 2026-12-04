import { describe, expect, it, vi } from 'vitest';
import { ThemeColor, ThemeIcon } from 'vscode';

const state = vi.hoisted(() => ({
    messages: [] as Array<{ id: string; destination: string; sender: string; text: string; timestamp: string }>,
    paused: [] as string[],
}));

vi.mock('../../packages/core/src/engine/sessions/messageQueue', () => ({
    readQueue: () => state.messages,
    readDeliveryPaused: () => state.paused,
}));

import { MessageTreeProvider, type SessionGroupNode } from '../../packages/core/src/apps/session/messageTreeProvider';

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
});
