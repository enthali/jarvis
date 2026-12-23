import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
    buildFileTree, extractRecentFileTouches, groupOlderDays, groupRecentFilesByDay,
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
        const actor = { id: 'a1', name: 'Alpha', localName: 'Alpha', summary: 'A', folder: '/actor', address: 'Alpha', worktree: undefined };
        const scanner: ActorTreeScanner = { actors: [actor], getActor: (id: string) => id === actor.id ? actor : undefined };
        const now = new Date(2026, 11, 9, 12, 0).getTime();
        const providerFor = (turns: unknown[], workingFolder: string, onRead?: () => void) =>
            new ActorTreeProvider(scanner, { state: () => 'idle' }, {
                readActorChatHistory: async () => { onRead?.(); return { chat: 'chat-1', turns }; },
                workingFolder: () => workingFolder,
                now: () => now,
            });
        const dayTurns = (count: number) => Array.from({ length: count }, (_, index) => ({
            startedAt: new Date(2026, 11, 9 - index, 12, 0).getTime(),
            parts: [{ toolName: 'view', toolInput: { path: __filename } }],
        }));

        it('renders the today node with file tooltips, resources and live refresh', async () => {
            const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-recent-tree-'));
            const workingFolder = path.join(root, 'workspace');
            const filePath = path.join(workingFolder, 'src', 'a.ts');
            fs.mkdirSync(path.dirname(filePath), { recursive: true });
            fs.writeFileSync(filePath, 'x');
            let reads = 0;
            let refreshed: unknown;
            const provider = providerFor(
                [{ startedAt: now, parts: [{ toolName: 'edit', toolInput: { path: filePath } }] }],
                workingFolder,
                () => { reads++; },
            );
            const actorNode = { kind: 'actor' as const, id: actor.id };
            provider.actorExpanded(actorNode, true);
            provider.onDidChangeTreeData(node => { refreshed = node; });

            const children = await provider.getChildren(actorNode);
            expect(children.map(node => (node.kind === 'actorFileCategory' ? node.category : node.kind))).toEqual([
                'context', 'actorRecentDay',
            ]);
            const today = children[1];
            const todayItem = provider.getTreeItem(today);
            expect(todayItem).toMatchObject({
                label: 'Today',
                description: '1 file',
                tooltip: '2026-12-09',
                collapsibleState: vscode.TreeItemCollapsibleState.Collapsed,
                contextValue: 'jarvisActorRecentDay',
            });
            expect((todayItem.iconPath as { id: string }).id).toBe('folder-library');
            const folder = (await provider.getChildren(today))[0];
            const file = (await provider.getChildren(folder))[0];
            const fileItem = provider.getTreeItem(file);
            expect(fileItem.contextValue).toBe('jarvisActorRecentFile');
            expect(fileItem.resourceUri!.fsPath).toBe(filePath);
            expect(fileItem.tooltip).toBe(`${filePath}\n12:00 edit`);
            expect(fileItem.command?.command).toBe('vscode.open');

            provider.refreshChat('chat-1');
            expect(refreshed).toBe(actorNode);
            expect(reads).toBe(1);
            fs.rmSync(root, { recursive: true, force: true });
        });

        it('has no Agent or Touched node and omits recent nodes when the chat has no history', async () => {
            const provider = new ActorTreeProvider(scanner, { state: () => 'idle' }, {
                readActorChatHistory: async () => undefined,
                workingFolder: () => '/ws',
                now: () => now,
            });
            const actorNode = { kind: 'actor' as const, id: actor.id };
            const actorItem = provider.getTreeItem(actorNode);
            expect(actorItem.command).toMatchObject({ command: 'jarvis.openActorSession', arguments: [actorNode] });

            const children = await provider.getChildren(actorNode);

            expect(children.map(node => node.kind)).toEqual(['actorFileCategory']);
            expect(provider.getTreeItem(children[0]).contextValue).toBe('jarvisActorFileCategory:context');
        });

        it('omits future-dated touches from Older and today at the provider level', async () => {
            const tomorrow = new Date(2026, 11, 10, 8, 0).getTime();
            const futureOnly = providerFor(
                [{ startedAt: tomorrow, parts: [{ toolName: 'view', toolInput: { path: __filename } }] }],
                path.dirname(__filename),
            );
            expect((await futureOnly.getChildren({ kind: 'actor', id: actor.id })).map(node => node.kind)).toEqual(['actorFileCategory']);

            const withTodayAndFuture = providerFor([
                { startedAt: tomorrow, parts: [{ toolName: 'view', toolInput: { path: __filename } }] },
                { startedAt: now, parts: [{ toolName: 'view', toolInput: { path: __filename } }] },
            ], path.dirname(__filename));
            expect((await withTodayAndFuture.getChildren({ kind: 'actor', id: actor.id })).map(node => node.kind)).toEqual([
                'actorFileCategory', 'actorRecentDay',
            ]);
        });

        it('shows no today node without today files and puts every earlier day under one collapsed Older node', async () => {
            const turns = dayTurns(8).slice(1);
            const children = await providerFor(turns, path.dirname(__filename)).getChildren({ kind: 'actor', id: actor.id });

            expect(children.map(node => node.kind)).toEqual(['actorFileCategory', 'actorRecentOlder']);
        });

        it('keeps every earlier day under Older without a day cap, grouped by month once crossing a boundary', async () => {
            const provider = providerFor(dayTurns(30), path.dirname(__filename));

            const children = await provider.getChildren({ kind: 'actor', id: actor.id });
            const recent = children.filter(node => node.kind !== 'actorFileCategory');
            const older = recent[1];

            expect(recent.map(node => node.kind)).toEqual(['actorRecentDay', 'actorRecentOlder']);
            const olderItem = provider.getTreeItem(older);
            expect(olderItem).toMatchObject({
                label: 'Older',
                description: '29 days',
                collapsibleState: vscode.TreeItemCollapsibleState.Collapsed,
                contextValue: 'jarvisActorRecentOlder',
            });
            expect((olderItem.iconPath as { id: string }).id).toBe('folder-library');
            const olderChildren = await provider.getChildren(older);
            // 2026-12-08..01 directly under Older, then 2026-11 month node holding 21 days (2026-11-30..10)
            expect(olderChildren.map(node => node.kind)).toEqual([
                'actorRecentDay', 'actorRecentDay', 'actorRecentDay', 'actorRecentDay',
                'actorRecentDay', 'actorRecentDay', 'actorRecentDay', 'actorRecentDay',
                'actorRecentMonth',
            ]);
            const decDays = olderChildren.slice(0, 8);
            expect(decDays.map(day => (day as { dayKey: string }).dayKey)).toEqual([
                '2026-12-08', '2026-12-07', '2026-12-06', '2026-12-05',
                '2026-12-04', '2026-12-03', '2026-12-02', '2026-12-01',
            ]);
            const dayItem = provider.getTreeItem(decDays[0]);
            expect(dayItem).toMatchObject({ label: '2026-12-08', description: '1 file', collapsibleState: vscode.TreeItemCollapsibleState.Collapsed });
            expect(dayItem.tooltip).toBeUndefined();
            expect((dayItem.iconPath as { id: string }).id).toBe('calendar');

            const novNode = olderChildren[8];
            const novItem = provider.getTreeItem(novNode);
            expect(novItem).toMatchObject({
                label: '2026-11',
                description: '21 days',
                collapsibleState: vscode.TreeItemCollapsibleState.Collapsed,
                contextValue: 'jarvisActorRecentMonth',
            });
            expect((novItem.iconPath as { id: string }).id).toBe('calendar');
            const novDays = await provider.getChildren(novNode);
            expect(novDays).toHaveLength(21);
            expect((novDays[0] as { dayKey: string }).dayKey).toBe('2026-11-30');
            expect((novDays[20] as { dayKey: string }).dayKey).toBe('2026-11-10');
        });

        it('groups older days into currentMonthDays, earlierMonths, and earlierYears across month/year boundaries', async () => {
            const makeDay = (dayKey: string) => ({ dayKey, isToday: false, files: [] });
            // Same-month only stays flat
            expect(groupOlderDays([makeDay('2026-12-01'), makeDay('2026-12-08')], now)).toEqual({
                currentMonthDays: [makeDay('2026-12-08'), makeDay('2026-12-01')],
                earlierMonths: [],
                earlierYears: [],
            });

            // Single-day earlier month + single-month prior year + multi-month older year
            const jan1Now = new Date(2027, 0, 1, 9, 0).getTime();
            const hierarchy = groupOlderDays([
                makeDay('2025-03-02'),
                makeDay('2025-11-15'),
                makeDay('2025-11-20'),
                makeDay('2026-12-31'),
            ], jan1Now);
            expect(hierarchy.currentMonthDays).toEqual([]);
            expect(hierarchy.earlierMonths).toEqual([]);
            expect(hierarchy.earlierYears).toEqual([
                {
                    kind: 'year',
                    yearKey: '2026',
                    months: [{ kind: 'month', monthKey: '2026-12', days: [makeDay('2026-12-31')] }],
                },
                {
                    kind: 'year',
                    yearKey: '2025',
                    months: [
                        { kind: 'month', monthKey: '2025-11', days: [makeDay('2025-11-20'), makeDay('2025-11-15')] },
                        { kind: 'month', monthKey: '2025-03', days: [makeDay('2025-03-02')] },
                    ],
                },
            ]);

            // TreeProvider rendering for no-today + year/month nodes (singular & plural descriptions)
            const turns = [
                { startedAt: new Date(2026, 11, 5, 12, 0).getTime(), parts: [{ toolName: 'view', toolInput: { path: __filename } }] },
                { startedAt: new Date(2026, 10, 30, 12, 0).getTime(), parts: [{ toolName: 'view', toolInput: { path: __filename } }] },
                { startedAt: new Date(2025, 11, 31, 12, 0).getTime(), parts: [{ toolName: 'view', toolInput: { path: __filename } }] },
            ];
            const provider = providerFor(turns, path.dirname(__filename));
            const children = await provider.getChildren({ kind: 'actor', id: actor.id });
            expect(children.map(n => n.kind)).toEqual(['actorFileCategory', 'actorRecentOlder']);
            const older = children[1];
            expect(provider.getTreeItem(older).description).toBe('3 days');
            const olderChildren = await provider.getChildren(older);
            expect(olderChildren.map(n => n.kind)).toEqual(['actorRecentDay', 'actorRecentMonth', 'actorRecentYear']);
            expect(provider.getTreeItem(olderChildren[1])).toMatchObject({
                label: '2026-11',
                description: '1 day',
                collapsibleState: vscode.TreeItemCollapsibleState.Collapsed,
                contextValue: 'jarvisActorRecentMonth',
            });
            const yearNode = olderChildren[2];
            expect(provider.getTreeItem(yearNode)).toMatchObject({
                label: '2025',
                description: '1 month',
                collapsibleState: vscode.TreeItemCollapsibleState.Collapsed,
                contextValue: 'jarvisActorRecentYear',
            });
            expect((provider.getTreeItem(yearNode).iconPath as { id: string }).id).toBe('calendar');
            const yearMonths = await provider.getChildren(yearNode);
            expect(yearMonths).toHaveLength(1);
            expect(provider.getTreeItem(yearMonths[0])).toMatchObject({
                label: '2025-12',
                description: '1 day',
                contextValue: 'jarvisActorRecentMonth',
            });
        });

        it('uses singular "1 day" on Older when exactly one earlier active day exists', async () => {
            const yesterday = new Date(2026, 11, 8, 9, 0).getTime();
            const provider = providerFor(
                [{ startedAt: yesterday, parts: [{ toolName: 'view', toolInput: { path: __filename } }] }],
                path.dirname(__filename),
            );

            const children = await provider.getChildren({ kind: 'actor', id: actor.id });
            const older = children.find(node => node.kind === 'actorRecentOlder')!;
            expect(children.map(node => node.kind)).toEqual(['actorFileCategory', 'actorRecentOlder']);
            expect(provider.getTreeItem(older)).toMatchObject({
                label: 'Older',
                description: '1 day',
                collapsibleState: vscode.TreeItemCollapsibleState.Collapsed,
                contextValue: 'jarvisActorRecentOlder',
            });
        });

        it('collapses multiple same-day touches into one file leaf with chronological HH:MM tooltip', async () => {
            const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-recent-dedup-'));
            const filePath = path.join(root, 'note.md');
            fs.writeFileSync(filePath, 'x');
            const t1 = new Date(2026, 11, 9, 9, 5).getTime();
            const t2 = new Date(2026, 11, 9, 14, 30).getTime();
            const provider = providerFor([
                { startedAt: t2, parts: [{ toolName: 'edit', toolInput: { path: filePath } }] },
                { startedAt: t1, parts: [{ toolName: 'view', toolInput: { path: filePath } }] },
            ], root);

            const children = await provider.getChildren({ kind: 'actor', id: actor.id });
            const today = children.find(node => node.kind === 'actorRecentDay')!;
            expect(provider.getTreeItem(today)).toMatchObject({
                label: 'Today',
                description: '1 file',
                tooltip: '2026-12-09',
            });
            const leaves = await provider.getChildren(today);
            expect(leaves).toHaveLength(1);
            expect(provider.getTreeItem(leaves[0]).tooltip).toBe(`${filePath}\n09:05 view\n14:30 edit`);
            fs.rmSync(root, { recursive: true, force: true });
        });

        it('shows files inside the Actor own context folder', async () => {
            const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-recent-context-'));
            const contextFolder = path.join(root, 'actor-ctx');
            fs.mkdirSync(contextFolder, { recursive: true });
            const contextFile = path.join(contextFolder, 'context.md');
            fs.writeFileSync(contextFile, 'x');
            const ctxActor = { ...actor, folder: contextFolder };
            const ctxScanner: ActorTreeScanner = { actors: [ctxActor], getActor: (id: string) => id === ctxActor.id ? ctxActor : undefined };
            const provider = new ActorTreeProvider(ctxScanner, { state: () => 'idle' }, {
                readActorChatHistory: async () => ({
                    chat: 'chat-1',
                    turns: [{ startedAt: now, parts: [{ toolName: 'edit', toolInput: { path: contextFile } }] }],
                }),
                workingFolder: () => root,
                now: () => now,
            });

            const children = await provider.getChildren({ kind: 'actor', id: ctxActor.id });
            const today = children.find(node => node.kind === 'actorRecentDay')!;
            expect(today).toBeDefined();
            const folder = (await provider.getChildren(today))[0];
            const files = await provider.getChildren(folder);
            expect(files.map(file => (file as { filePath: string }).filePath)).toEqual([contextFile]);
            fs.rmSync(root, { recursive: true, force: true });
        });

        it('removes all four recentFiles settings from the core manifest and drops retired exports', async () => {
            const manifest = JSON.parse(fs.readFileSync(
                path.resolve(__dirname, '..', '..', 'packages', 'core', 'package.json'), 'utf-8',
            ));
            const groups = Array.isArray(manifest.contributes.configuration)
                ? manifest.contributes.configuration
                : [manifest.contributes.configuration];
            const keys = new Set<string>(groups.flatMap((group: { properties?: Record<string, unknown> }) => Object.keys(group.properties ?? {})));
            expect(keys.has('jarvis.actors.openSessionOnCreate')).toBe(true);
            for (const retired of [
                'jarvis.actors.recentFilesDays',
                'jarvis.actors.recentFilesShowTouched',
                'jarvis.actors.recentFilesShowByDate',
                'jarvis.actors.recentFilesHideContext',
            ]) {
                expect(keys.has(retired)).toBe(false);
            }
            const coreMenus = JSON.stringify(manifest.contributes.menus ?? {});
            expect(coreMenus).not.toContain('jarvisActorRecentTouched');
            expect(coreMenus).not.toContain('jarvisActorFileCategory:agent');
            const actorFilesMod = await import('../../packages/core/src/engine/actors/actorFiles');
            const recentFilesMod = await import('../../packages/core/src/engine/ahp/recentFiles');
            expect('resolveAgentFile' in actorFilesMod).toBe(false);
            expect('groupRecentFilesFlat' in recentFilesMod).toBe(false);
        });

        it('refreshes a chat only while its Actor is expanded', async () => {
            const provider = providerFor(dayTurns(1), path.dirname(__filename));
            const refreshed: unknown[] = [];
            provider.onDidChangeTreeData(node => refreshed.push(node));

            provider.refreshChat('chat-1');
            expect(refreshed).toEqual([]);
            const actorNode = { kind: 'actor' as const, id: actor.id };
            provider.actorExpanded(actorNode, true);
            await provider.getChildren(actorNode);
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
    });

    describe('SPEC_ACTOR_RECENTFILES: AHP history bridge', () => {
        it('reads the newest non-archived Actor chat without creating or restoring and emits tool-complete chats', async () => {
            const path = new MessagePath({ actors: () => [], tools: [] }, () => undefined);
            path.listActorChatSessions = async () => [
                { session: 'old', title: 'Alpha', modifiedAt: 1, archived: false, folders: [] },
                { session: 'archived', title: 'Alpha', modifiedAt: 3, archived: true, folders: [] },
                { session: 'new', title: 'Alpha', modifiedAt: 2, archived: false, folders: [] },
            ];
            Object.assign(path, { snapshot: async (channel: string) => channel === 'new'
                ? { defaultChat: 'chat-new' }
                : channel === 'chat-new'
                ? { turns: [{ id: 'turn' }], activeTurn: { id: 'active' } }
                : { turns: [{ id: 'turn' }] } });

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

    it('groups by local day without a window, filters missing files, and deduplicates on Windows', () => {
        const now = new Date(2026, 11, 9, 12, 0).getTime();
        const yesterday = new Date(2026, 11, 8, 8, 0).getTime();
        const old = new Date(2026, 9, 1, 8, 0).getTime();
        const a = 'C:\\ws\\src\\A.ts';
        const duplicate = 'c:\\WS\\SRC\\a.ts';
        const context = 'C:\\ws\\actor\\context.md';
        const touches = [
            { filePath: a, kind: 'view' as const, timestampMs: yesterday },
            { filePath: duplicate, kind: 'edit' as const, timestampMs: yesterday + 1000 },
            { filePath: context, kind: 'view' as const, timestampMs: now },
            { filePath: 'C:\\ws\\missing.ts', kind: 'create' as const, timestampMs: now },
            { filePath: a, kind: 'view' as const, timestampMs: old },
        ];

        const days = groupRecentFilesByDay(touches, {
            nowMs: now,
            existingPaths: new Set([a, context]),
            platform: 'win32' as NodeJS.Platform,
        });

        expect(days.map(day => day.dayKey)).toEqual(['2026-12-09', '2026-12-08', '2026-10-01']);
        expect(days[0]).toMatchObject({ isToday: true });
        expect(days[0].files.map(file => file.filePath)).toEqual([context]);
        expect(days[1].files).toHaveLength(1);
        expect(days[1].files[0].touches).toHaveLength(2);
    });

    it('drops days after the local day of now, so today is never grouped as older', () => {
        const now = new Date(2026, 11, 9, 12, 0).getTime();
        const a = path.resolve('/ws/a.ts');
        const touches = [{ filePath: a, kind: 'view' as const, timestampMs: new Date(2026, 11, 10, 8, 0).getTime() }];

        expect(groupRecentFilesByDay(touches, { nowMs: now, existingPaths: new Set([a]) })).toEqual([]);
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