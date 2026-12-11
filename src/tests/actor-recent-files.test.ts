import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
    buildFileTree, extractRecentFileTouches, groupRecentFilesByDay, groupRecentFilesFlat,
} from '../../packages/core/src/engine/ahp/recentFiles';
import { ActorTreeProvider } from '../../packages/core/src/engine/actors/actorTreeProvider';
import type { ActorTreeScanner } from '../../packages/core/src/engine/actors/actorTreeProvider';
import { MessagePath } from '../../packages/core/src/engine/ahp/messagePath';
import * as vscode from 'vscode';

describe('SPEC_ACTOR_RECENTFILES: pure extraction and grouping', () => {
    it('extracts only view/edit/create paths and resolves relatives', () => {
        const turns = [{
            startedAt: '2026-12-09T10:00:00.000Z',
            parts: [
                { toolName: 'view', toolInput: JSON.stringify({ path: 'src/a.ts' }) },
                { toolName: 'edit', toolInput: { path: path.join('/ws', 'src', 'b.ts') }, timestamp: '2026-12-09T10:01:00.000Z' },
                { toolName: 'create', toolInput: { path: '' } },
                { toolName: 'run', toolInput: { path: 'src/c.ts' } },
                { toolName: 'view', toolInput: '{bad' },
            ],
        }];

        expect(extractRecentFileTouches(turns, '/ws')).toEqual([
            { filePath: path.resolve('/ws', 'src/a.ts'), kind: 'view', timestampMs: Date.parse('2026-12-09T10:00:00.000Z') },
            { filePath: path.resolve('/ws', 'src/b.ts'), kind: 'edit', timestampMs: Date.parse('2026-12-09T10:01:00.000Z') },
        ]);
    });

    it('reads completed nested Agent Host tool calls and skips in-flight calls', () => {
        const now = '2026-12-09T10:00:00.000Z';
        const turns = [{
            startedAt: now,
            responseParts: [
                {
                    kind: 'toolCall',
                    toolCall: {
                        toolName: 'edit',
                        toolInput: JSON.stringify({ path: 'src/a.ts' }),
                        status: 'completed',
                        completedAt: '2026-12-09T10:01:00.000Z',
                    },
                },
                {
                    kind: 'toolCall',
                    toolCall: {
                        toolName: 'create',
                        toolInput: { path: 'src/b.ts' },
                        status: 'running',
                    },
                },
            ],
        }];

        expect(extractRecentFileTouches(turns, '/ws')).toEqual([{
            filePath: path.resolve('/ws', 'src/a.ts'),
            kind: 'edit',
            timestampMs: Date.parse('2026-12-09T10:01:00.000Z'),
        }]);
    });

    describe('SPEC_ACTOR_RECENTFILES: Actor tree integration', () => {
        it('renders Touched/day nodes with file tooltips, resources and live refresh', async () => {
            const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-recent-tree-'));
            const actorFolder = path.join(root, 'actor');
            const workingFolder = path.join(root, 'workspace');
            const filePath = path.join(workingFolder, 'src', 'a.ts');
            fs.mkdirSync(actorFolder, { recursive: true });
            fs.mkdirSync(path.dirname(filePath), { recursive: true });
            fs.writeFileSync(filePath, 'x');
            const actor = { id: 'a1', name: 'Alpha', summary: 'A', folder: actorFolder, address: 'Alpha', worktree: undefined };
            const scanner: any = {
                actors: [actor],
                getActor: (id: string) => id === actor.id ? actor : undefined,
            };
            let reads = 0;
            let refreshed: unknown;
            const now = new Date(2026, 11, 9, 12, 0).getTime();
            const provider = new ActorTreeProvider(scanner, { state: () => 'idle' }, {
                readActorChatHistory: async () => {
                    reads++;
                    return {
                        chat: 'chat-1',
                        turns: [{ startedAt: now, parts: [{ toolName: 'edit', toolInput: { path: filePath } }] }],
                    };
                },
                workingFolder: () => workingFolder,
                days: () => 7,
                showTouched: () => true,
                showByDate: () => true,
                hideContext: () => true,
                now: () => now,
            });
            const actorNode = { kind: 'actor' as const, id: actor.id };
            provider.actorExpanded(actorNode, true);
            provider.onDidChangeTreeData(node => { refreshed = node; });

            const children = await provider.getChildren(actorNode);
            expect(children.map(node => (node.kind === 'actorFileCategory' ? node.category : node.kind))).toEqual([
                'context', 'actorRecentTouched', 'actorRecentDay',
            ]);
            const touched = children.find(node => node.kind === 'actorRecentTouched')!;
            const touchedItem = provider.getTreeItem(touched);
            expect(touchedItem).toMatchObject({ label: 'Touched', description: '1 file', contextValue: 'jarvisActorRecentTouched' });
            const folder = (await provider.getChildren(touched))[0];
            const file = (await provider.getChildren(folder))[0];
            const fileItem = provider.getTreeItem(file);
            expect(fileItem.contextValue).toBe('jarvisActorRecentFile');
            expect((fileItem.resourceUri as any).fsPath).toBe(filePath);
            expect(fileItem.tooltip).toContain(filePath);
            expect(fileItem.tooltip).toContain('edit');
            expect(fileItem.command?.command).toBe('vscode.open');

            provider.refreshChat('chat-1');
            expect(refreshed).toBe(actorNode);
            expect(reads).toBe(1);
            fs.rmSync(root, { recursive: true, force: true });
        });

        it('does not query history when both display toggles are disabled', async () => {
            const actor = { id: 'a1', name: 'Alpha', summary: 'A', folder: '/actor', address: 'Alpha', worktree: undefined };
            let reads = 0;
            const scanner: ActorTreeScanner = { actors: [actor], getActor: (id: string) => id === actor.id ? actor : undefined };
            const provider = new ActorTreeProvider(scanner, { state: () => 'idle' }, {
                readActorChatHistory: async () => { reads++; return undefined; },
                workingFolder: () => '/ws',
                days: () => 7,
                showTouched: () => false,
                showByDate: () => false,
                hideContext: () => true,
                now: () => Date.now(),
            });

            const children = await provider.getChildren({ kind: 'actor', id: actor.id });

            expect(reads).toBe(0);
            expect(children.map(node => node.kind)).toEqual(['actorFileCategory']);
        });

        it.each([
            [true, false, ['actorRecentTouched']],
            [false, true, ['actorRecentDay']],
        ])('applies independent recent-file visibility toggles', async (showTouched, showByDate, expected) => {
            const actor = { id: 'a1', name: 'Alpha', summary: 'A', folder: '/actor', address: 'Alpha', worktree: undefined };
            const scanner: ActorTreeScanner = { actors: [actor], getActor: (id: string) => id === actor.id ? actor : undefined };
            const now = Date.now();
            const provider = new ActorTreeProvider(scanner, { state: () => 'idle' }, {
                readActorChatHistory: async () => ({
                    chat: 'chat-1',
                    turns: [{ startedAt: now, parts: [{ toolName: 'view', toolInput: { path: __filename } }] }],
                }),
                workingFolder: () => path.dirname(__filename),
                days: () => 7,
                showTouched: () => showTouched,
                showByDate: () => showByDate,
                hideContext: () => false,
                now: () => now,
            });

            const recent = (await provider.getChildren({ kind: 'actor', id: actor.id }))
                .filter(node => node.kind === 'actorRecentTouched' || node.kind === 'actorRecentDay');

            expect(recent.map(node => node.kind)).toEqual(expected);
        });

        it('expands today, collapses older days, and refreshes a chat only while its Actor is expanded', async () => {
            const actor = { id: 'a1', name: 'Alpha', summary: 'A', folder: '/actor', address: 'Alpha', worktree: undefined };
            const scanner: ActorTreeScanner = { actors: [actor], getActor: (id: string) => id === actor.id ? actor : undefined };
            const now = new Date(2026, 11, 9, 12, 0).getTime();
            const file = __filename;
            const provider = new ActorTreeProvider(scanner, { state: () => 'idle' }, {
                readActorChatHistory: async () => ({
                    chat: 'chat-1',
                    turns: [
                        { startedAt: now, parts: [{ toolName: 'view', toolInput: { path: file } }] },
                        { startedAt: new Date(2026, 11, 8, 12, 0).getTime(), parts: [{ toolName: 'edit', toolInput: { path: file } }] },
                    ],
                }),
                workingFolder: () => path.dirname(file),
                days: () => 7,
                showTouched: () => false,
                showByDate: () => true,
                hideContext: () => false,
                now: () => now,
            });
            const refreshed: unknown[] = [];
            provider.onDidChangeTreeData(node => refreshed.push(node));

            provider.refreshChat('chat-1');
            expect(refreshed).toEqual([]);
            const actorNode = { kind: 'actor' as const, id: actor.id };
            provider.actorExpanded(actorNode, true);
            const days = (await provider.getChildren(actorNode))
                .filter(node => node.kind === 'actorRecentDay');
            expect(days.map(node => provider.getTreeItem(node).collapsibleState)).toEqual([
                vscode.TreeItemCollapsibleState.Expanded,
                vscode.TreeItemCollapsibleState.Collapsed,
            ]);
            provider.refreshChat('chat-1');
            expect(refreshed).toEqual([actorNode]);
            const replacement = (await provider.getChildren()).find(node => node.kind === 'actor' && node.id === actor.id)!;
            expect(replacement).not.toBe(actorNode);
            provider.refreshChat('chat-1');
            expect(refreshed).toHaveLength(2);
            expect(refreshed[0]).toBe(actorNode);
            expect(refreshed[1]).toBe(replacement);
            provider.actorExpanded(actorNode, false);
            provider.refreshChat('chat-1');
            expect(refreshed).toHaveLength(2);
        });

        it('shows five newest days directly and groups older active days under a collapsed Older node', async () => {
            const actor = { id: 'a1', name: 'Alpha', summary: 'A', folder: '/actor', address: 'Alpha', worktree: undefined };
            const scanner: ActorTreeScanner = { actors: [actor], getActor: (id: string) => id === actor.id ? actor : undefined };
            const now = new Date(2026, 11, 9, 12, 0).getTime();
            const file = __filename;
            const turns = Array.from({ length: 7 }, (_, index) => ({
                startedAt: new Date(2026, 11, 9 - index, 12, 0).getTime(),
                parts: [{ toolName: 'view', toolInput: { path: file } }],
            }));
            const provider = new ActorTreeProvider(scanner, { state: () => 'idle' }, {
                readActorChatHistory: async () => ({ chat: 'chat-1', turns }),
                workingFolder: () => path.dirname(file),
                days: () => 14,
                showTouched: () => false,
                showByDate: () => true,
                hideContext: () => false,
                now: () => now,
            });

            const children = await provider.getChildren({ kind: 'actor', id: actor.id });
            const directDays = children.filter(node => node.kind === 'actorRecentDay');
            const older = children.find(node => node.kind === 'actorRecentOlder');

            expect(directDays.map(node => node.dayKey)).toEqual([
                '2026-12-09', '2026-12-08', '2026-12-07', '2026-12-06', '2026-12-05',
            ]);
            expect(provider.getTreeItem(older!)).toMatchObject({
                label: 'Older',
                description: '2 days',
                collapsibleState: vscode.TreeItemCollapsibleState.Collapsed,
                contextValue: 'jarvisActorRecentOlder',
            });
            expect((await provider.getChildren(older!)).map(node => node.kind === 'actorRecentDay' ? node.dayKey : node.kind))
                .toEqual(['2026-12-04', '2026-12-03']);
        });

        it.each([[5, false], [6, true]])('applies the direct-day boundary at %i active days', async (dayCount, hasOlder) => {
            const actor = { id: 'a1', name: 'Alpha', summary: 'A', folder: '/actor', address: 'Alpha', worktree: undefined };
            const scanner: ActorTreeScanner = { actors: [actor], getActor: (id: string) => id === actor.id ? actor : undefined };
            const now = new Date(2026, 11, 9, 12, 0).getTime();
            const turns = Array.from({ length: dayCount }, (_, index) => ({
                startedAt: new Date(2026, 11, 9 - index, 12, 0).getTime(),
                parts: [{ toolName: 'view', toolInput: { path: __filename } }],
            }));
            const provider = new ActorTreeProvider(scanner, { state: () => 'idle' }, {
                readActorChatHistory: async () => ({
                    chat: 'chat-1',
                    turns,
                }),
                workingFolder: () => path.dirname(__filename),
                days: () => 14,
                showTouched: () => false,
                showByDate: () => true,
                hideContext: () => false,
                now: () => now,
            });

            const children = await provider.getChildren({ kind: 'actor', id: actor.id });
            expect(children.filter(node => node.kind === 'actorRecentDay')).toHaveLength(5);
            expect(children.some(node => node.kind === 'actorRecentOlder')).toBe(hasOlder);
            if (hasOlder) {
                const older = children.find(node => node.kind === 'actorRecentOlder')!;
                expect(provider.getTreeItem(older).description).toBe('1 day');
            }
        });
    });

    describe('SPEC_ACTOR_RECENTFILES: AHP history bridge', () => {
        it('reads the newest non-archived Actor chat without creating or restoring and emits tool-complete chats', async () => {
            const path = new MessagePath({ actors: () => [], tools: [] }, () => undefined);
            const instance = path as any;
            instance.listActorChatSessions = async () => [
                { session: 'old', title: 'Alpha', modifiedAt: 1, archived: false, folders: [] },
                { session: 'archived', title: 'Alpha', modifiedAt: 3, archived: true, folders: [] },
                { session: 'new', title: 'Alpha', modifiedAt: 2, archived: false, folders: [] },
            ];
            instance.snapshot = async (channel: string) => channel === 'new'
                ? { defaultChat: 'chat-new' }
                : channel === 'chat-new'
                ? { turns: [{ id: 'turn' }], activeTurn: { id: 'active' } }
                : { turns: [{ id: 'turn' }] };

            await expect(path.readActorChatHistory('Alpha', '/ws')).resolves.toEqual({
                chat: 'chat-new',
                turns: [{ id: 'turn' }, { id: 'active' }],
            });

            const chats: string[] = [];
            path.onToolCallComplete(chat => chats.push(chat));
            path.attach({ clientId: 'client', request: async () => ({}), dispatch: () => 1 });
            path.handleNotification('action', {
                channel: 'chat-new',
                action: { type: 'chat/toolCallComplete', toolCallId: 'tool' },
            });
            expect(chats).toEqual(['chat-new']);
        });
    });

    it('groups by local day, filters the window/existence/context, and deduplicates on Windows', () => {
        const now = new Date(2026, 11, 9, 12, 0).getTime();
        const inWindow = new Date(2026, 11, 8, 8, 0).getTime();
        const old = new Date(2026, 11, 1, 8, 0).getTime();
        const a = 'C:\\ws\\src\\A.ts';
        const duplicate = 'c:\\WS\\SRC\\a.ts';
        const hidden = 'C:\\ws\\actor\\context.md';
        const missing = 'C:\\ws\\missing.ts';
        const touches = [
            { filePath: a, kind: 'view' as const, timestampMs: inWindow },
            { filePath: duplicate, kind: 'edit' as const, timestampMs: inWindow + 1000 },
            { filePath: hidden, kind: 'view' as const, timestampMs: now },
            { filePath: missing, kind: 'create' as const, timestampMs: now },
            { filePath: a, kind: 'view' as const, timestampMs: old },
        ];
        const options = {
            nowMs: now,
            days: 2,
            existingPaths: new Set([a, hidden, missing]),
            hideFolder: 'C:\\ws\\actor',
            platform: 'win32' as NodeJS.Platform,
        };
        void options.existingPaths.delete(missing);

        const days = groupRecentFilesByDay(touches, options);
        const flat = groupRecentFilesFlat(touches, options);

        expect(days).toHaveLength(1);
        expect(days[0].dayKey).toBe('2026-12-08');
        expect(days[0].files).toHaveLength(1);
        expect(days[0].files[0].touches).toHaveLength(2);
        expect(flat).toHaveLength(1);
        expect(flat[0].touches).toHaveLength(2);
    });

    it('builds compact relative folder trees and an External bucket', () => {
        const inside = { filePath: '/ws/src/engine/actors/a.ts', touches: [{ kind: 'view' as const, timestampMs: 2 }] };
        const direct = { filePath: '/ws/package.json', touches: [{ kind: 'edit' as const, timestampMs: 1 }] };
        const outside = { filePath: '/other/b.ts', touches: [{ kind: 'create' as const, timestampMs: 3 }] };

        const tree = buildFileTree([inside, direct, outside], '/ws', 'linux');

        expect(tree).toEqual(expect.arrayContaining([
            expect.objectContaining({ kind: 'folder', label: 'src/engine/actors' }),
            expect.objectContaining({ kind: 'file', label: 'package.json' }),
            expect.objectContaining({ kind: 'folder', label: 'External', isExternal: true }),
        ]));
    });
});
