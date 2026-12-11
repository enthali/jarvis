// Implementation: SPEC_ACTOR_TREE, SPEC_ACTOR_FILES, SPEC_COM_STATE, SPEC_ENG_ACTORMARK, SPEC_ENG_ACTORINDICATOR
// Requirements: REQ_ACTOR_TREE, REQ_ACTOR_FILES_TREE, REQ_COM_STATE, REQ_ENG_ACTORMARK, REQ_ENG_ACTORINDICATOR

import * as fs from 'fs';
import * as vscode from 'vscode';
import { ActorScanner, ActorEntry } from './actorScanner';
import { resolveAgentFile, listFolder, ActorFileNode, ActorFileFolderNode } from './actorFiles';
import type { ActorActivityState } from './actorActivity';
import {
    buildFileTree, extractRecentFileTouches, groupRecentFilesByDay, groupRecentFilesFlat,
    type RecentFileEntry, type RecentFileLeaf, type RecentFolderNode,
} from '../ahp/recentFiles';
import { isScheduledHeartbeat, type AhpAutomationsPort, type JarvisAutomationEntry } from '../ahp/automations';

export interface ActorNode {
    kind: 'actor';
    id: string;
}

export interface ActorFileCategoryNode {
    kind: 'actorFileCategory';
    category: 'agent' | 'context';
    actorId: string;
    actorName: string;
    actorFolder: string;
}

export interface ActorGroupNode {
    kind: 'actorGroup';
    worktree: string;
}

export interface ActorRecentTouchedNode {
    kind: 'actorRecentTouched';
    children: ActorRecentContentNode[];
    count: number;
}

export interface ActorRecentDayNode {
    kind: 'actorRecentDay';
    dayKey: string;
    isToday: boolean;
    children: ActorRecentContentNode[];
    count: number;
}

export interface ActorRecentOlderNode {
    kind: 'actorRecentOlder';
    children: ActorRecentDayNode[];
    count: number;
}

export interface ActorRecentFolderNode {
    kind: 'actorRecentFolder';
    label: string;
    isExternal: boolean;
    children: ActorRecentContentNode[];
}

export interface ActorRecentFileNode {
    kind: 'actorRecentFile';
    filePath: string;
    label: string;
    touches: RecentFileLeaf['touches'];
    includeDate: boolean;
}

export interface ActorAutomationsNode {
    kind: 'actorAutomations';
    actorId: string;
    actorAddress: string;
    entries: JarvisAutomationEntry[];
}

export interface ActorAutomationItemNode {
    kind: 'actorAutomationItem';
    entry: JarvisAutomationEntry;
}

type ActorRecentContentNode = ActorRecentFolderNode | ActorRecentFileNode;

export type ActorTreeNode =
    | ActorNode
    | ActorGroupNode
    | ActorFileCategoryNode
    | ActorFileNode
    | ActorFileFolderNode
    | ActorRecentTouchedNode
    | ActorRecentDayNode
    | ActorRecentOlderNode
    | ActorRecentContentNode
    | ActorAutomationsNode
    | ActorAutomationItemNode;

export type ActorTreeScanner = Pick<ActorScanner, 'actors' | 'getActor'>;

export interface ActivityLike {
    state(id: string): ActorActivityState;
    lastActiveAt?(id: string): number;
}

export type ActorSortMode = 'alphabetical' | 'priority-alpha' | 'priority-recent';

export function actorSortMode(value: unknown, legacy: unknown): ActorSortMode {
    if (value === 'alphabetical' || value === 'priority-alpha' || value === 'priority-recent') { return value; }
    return legacy === true ? 'priority-alpha' : 'alphabetical';
}

const RECENT_DAYS_DIRECT_LIMIT = 5;

export interface RecentFilesDeps {
    readActorChatHistory(actorName: string, workingFolder: string): Promise<{ chat: string; turns: unknown[] } | undefined>;
    workingFolder(actor: ActorEntry): string;
    days(): number;
    showTouched(): boolean;
    showByDate(): boolean;
    hideContext(): boolean;
    now(): number;
}

export class ActorTreeProvider implements vscode.TreeDataProvider<ActorTreeNode>, vscode.Disposable {
    private readonly _onDidChangeTreeData = new vscode.EventEmitter<ActorTreeNode | undefined>();
    readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

    /** Icon marks per Actor id, oldest first; the last one still set is shown (SPEC_ENG_ACTORMARK). */
    private readonly _marks = new Map<string, { icon: vscode.ThemeIcon; priority: number }[]>();
    /** Add-on indicators per Actor id, oldest first; weaker than marks (SPEC_ENG_ACTORINDICATOR). */
    private readonly _indicators = new Map<string, { icon: vscode.ThemeIcon; priority: number }[]>();
    private _sortMode: ActorSortMode = 'alphabetical';
    private readonly _expandedActors = new Set<string>();
    private readonly _actorChats = new Map<string, string>();
    private readonly _actorNodes = new Map<string, ActorNode>();
    private _automations?: AhpAutomationsPort;
    private _stopAutomationsChanged?: () => void;

    constructor(
        private readonly _scanner: ActorTreeScanner,
        private readonly _activity: ActivityLike,
        private readonly _recent?: RecentFilesDeps,
        private readonly _automationVisibility: {
            showReminders: () => boolean;
            showHeartbeats: () => boolean;
        } = {
            showReminders: () => true,
            showHeartbeats: () => true,
        },
    ) {}

    setAutomations(automations: AhpAutomationsPort): void {
        this._stopAutomationsChanged?.();
        this._automations = automations;
        this._stopAutomationsChanged = automations.onChanged(() => this.refresh());
        this.refresh();
    }

    refresh(): void {
        this._onDidChangeTreeData.fire(undefined);
    }

    /**
     * Icon mark of an add-on on one Actor node. Marks on the same id stack; the node
     * shows the most recent one still set (SPEC_ENG_ACTORMARK AC-1, AC-2, AC-3).
     */
    mark(actorId: string, icon: vscode.ThemeIcon, priority?: number): vscode.Disposable {
        return this._stack(this._marks, actorId, icon, priority);
    }

    /** Status indicator of an add-on; shown only below activity and marks (SPEC_ENG_ACTORINDICATOR). */
    indicate(actorId: string, icon: vscode.ThemeIcon, priority?: number): vscode.Disposable {
        return this._stack(this._indicators, actorId, icon, priority);
    }

    private _stack(
        store: Map<string, { icon: vscode.ThemeIcon; priority: number }[]>,
        actorId: string,
        icon: vscode.ThemeIcon,
        priority?: number,
    ): vscode.Disposable {
        const entry = { icon, priority: typeof priority === 'number' && Number.isFinite(priority) ? priority : 0 };
        store.set(actorId, [...(store.get(actorId) ?? []), entry]);
        this.refresh();
        let disposed = false;
        return new vscode.Disposable(() => {
            if (disposed) { return; }
            disposed = true;
            const rest = (store.get(actorId) ?? []).filter(e => e !== entry);
            if (rest.length > 0) { store.set(actorId, rest); } else { store.delete(actorId); }
            this.refresh();
        });
    }

    dispose(): void {
        this._stopAutomationsChanged?.();
        this._onDidChangeTreeData.dispose();
    }

    get sortMode(): ActorSortMode { return this._sortMode; }

    setSortMode(mode: ActorSortMode): void {
        if (mode === this._sortMode) { return; }
        this._sortMode = mode;
        this.refresh();
    }

    actorExpanded(node: ActorNode, expanded: boolean): void {
        if (expanded) {
            this._expandedActors.add(node.id);
            this._actorNodes.set(node.id, node);
        }
        else {
            this._expandedActors.delete(node.id);
            this._actorChats.delete(node.id);
            this._actorNodes.delete(node.id);
        }
    }

    refreshChat(chat: string): void {
        for (const [actorId, actorChat] of this._actorChats) {
            if (actorChat === chat && this._expandedActors.has(actorId)) {
                const node = this._actorNodes.get(actorId);
                if (node) { this._onDidChangeTreeData.fire(node); }
            }
        }
    }

    async getChildren(element?: ActorTreeNode): Promise<ActorTreeNode[]> {
        if (!element) {
            // Root Actors first, then one group per worktree that has an Actor, in scanner order (SPEC_ACTOR_TREE).
            const actors = this._scanner.actors;
            const groups = [...new Set(actors.filter(a => a.worktree !== undefined).map(a => a.worktree!))];
            const rootNodes = this._orderedActors(actors.filter(a => a.worktree === undefined))
                .map(a => ({ kind: 'actor' as const, id: a.id }));
            for (const node of rootNodes) {
                if (this._expandedActors.has(node.id)) { this._actorNodes.set(node.id, node); }
            }
            return [
                ...rootNodes,
                ...groups.map(worktree => ({ kind: 'actorGroup' as const, worktree })),
            ];
        }
        if (element.kind === 'actorGroup') {
            const nodes = this._orderedActors(this._scanner.actors.filter(a => a.worktree === element.worktree))
                .map(a => ({ kind: 'actor' as const, id: a.id }));
            for (const node of nodes) {
                if (this._expandedActors.has(node.id)) { this._actorNodes.set(node.id, node); }
            }
            return nodes;
        }

        if (element.kind === 'actor') {
            const actor = this._scanner.getActor(element.id);
            if (!actor) { return []; }
            return this._actorChildren(actor);
        }
        if (element.kind === 'actorFileCategory') {
            if (element.category === 'agent') {
                const actor = this._scanner.getActor(element.actorId);
                const agentFile = actor ? await resolveAgentFile(actor) : undefined;
                if (!agentFile) { return []; }
                const label = agentFile.split(/[\\/]/).pop() ?? agentFile;
                return [{ kind: 'actorFile', filePath: agentFile, label }];
            }
            if (element.category === 'context') {
                return listFolder(element.actorFolder);
            }
            return [];
        }
        if (element.kind === 'actorFileFolder') {
            return listFolder(element.folderPath);
        }
        if (element.kind === 'actorRecentTouched'
            || element.kind === 'actorRecentDay'
            || element.kind === 'actorRecentOlder'
            || element.kind === 'actorRecentFolder') {
            return element.children;
        }
        if (element.kind === 'actorAutomations') {
            return element.entries.map(entry => ({ kind: 'actorAutomationItem' as const, entry }));
        }
        return [];
    }

    private _orderedActors(actors: ActorEntry[]): ActorEntry[] {
        return this._sortMode !== 'alphabetical'
            ? [...actors].sort((a, b) => {
                const left = this._sortKey(a.id);
                const right = this._sortKey(b.id);
                return left.tier - right.tier
                    ? right.tier - left.tier
                    : left.priority - right.priority
                        ? right.priority - left.priority
                        : this._sortMode === 'priority-recent'
                            && this._activity.lastActiveAt?.(a.id) !== this._activity.lastActiveAt?.(b.id)
                            ? (this._activity.lastActiveAt?.(b.id) ?? 0) - (this._activity.lastActiveAt?.(a.id) ?? 0)
                            : a.name.localeCompare(b.name, undefined, { sensitivity: 'base' });
            })
            : actors;
    }

    private _sortKey(actorId: string): { tier: number; priority: number } {
        const state = this._activity.state(actorId);
        if (state === 'error') { return { tier: 5, priority: 0 }; }
        if (state === 'waiting') { return { tier: 4, priority: 0 }; }
        if (state === 'working') { return { tier: 3, priority: 0 }; }
        const mark = this._marks.get(actorId)?.at(-1);
        if (mark) { return { tier: 2, priority: mark.priority }; }
        const indicator = this._indicators.get(actorId)?.at(-1);
        if (indicator) { return { tier: 1, priority: indicator.priority }; }
        return { tier: 0, priority: 0 };
    }

    private async _actorChildren(actor: ActorEntry): Promise<ActorTreeNode[]> {
        const categories: ActorTreeNode[] = [];
        const agentFile = await resolveAgentFile(actor);
        if (agentFile) {
            categories.push({ kind: 'actorFileCategory', category: 'agent', actorId: actor.id, actorName: actor.name, actorFolder: actor.folder });
        }
        categories.push({ kind: 'actorFileCategory', category: 'context', actorId: actor.id, actorName: actor.name, actorFolder: actor.folder });
        const actorAddress = actor.address ?? actor.name;
        const entries = (this._automations?.list({ actor: actorAddress }) ?? [])
            .filter(entry => entry.kind === 'reminder'
                ? this._automationVisibility.showReminders()
                : isScheduledHeartbeat(entry) && this._automationVisibility.showHeartbeats());
        if (entries.length > 0) {
            categories.push({ kind: 'actorAutomations', actorId: actor.id, actorAddress, entries });
        }
        categories.push(...await this._recentNodes(actor));
        return categories;
    }

    private async _recentNodes(actor: ActorEntry): Promise<ActorTreeNode[]> {
        if (!this._recent || (!this._recent.showTouched() && !this._recent.showByDate())) { return []; }
        const workingFolder = this._recent.workingFolder(actor);
        const history = await this._recent.readActorChatHistory(actor.name, workingFolder);
        if (!history) { this._actorChats.delete(actor.id); return []; }
        this._actorChats.set(actor.id, history.chat);
        const touches = extractRecentFileTouches(history.turns, workingFolder);
        const existingPaths = new Set<string>();
        await Promise.all([...new Set(touches.map(touch => touch.filePath))].map(async filePath => {
            try { await fs.promises.access(filePath); existingPaths.add(filePath); } catch { /* missing */ }
        }));
        const options = {
            nowMs: this._recent.now(),
            days: this._recent.days(),
            existingPaths,
            hideFolder: this._recent.hideContext() ? actor.folder : undefined,
            platform: process.platform,
        };
        const result: ActorTreeNode[] = [];
        if (this._recent.showTouched()) {
            const files = groupRecentFilesFlat(touches, options);
            if (files.length > 0) {
                result.push({ kind: 'actorRecentTouched', count: files.length, children: this._recentTree(files, workingFolder, true) });
            }
        }
        if (this._recent.showByDate()) {
            const days = groupRecentFilesByDay(touches, options).map(day => ({
                kind: 'actorRecentDay' as const,
                dayKey: day.dayKey,
                isToday: day.isToday,
                count: day.files.length,
                children: this._recentTree(day.files, workingFolder, false),
            }));
            result.push(...days.slice(0, RECENT_DAYS_DIRECT_LIMIT));
            const older = days.slice(RECENT_DAYS_DIRECT_LIMIT);
            if (older.length > 0) {
                result.push({
                    kind: 'actorRecentOlder',
                    count: older.length,
                    children: older,
                });
            }
        }
        return result;
    }

    private _recentTree(files: readonly RecentFileEntry[], workingFolder: string, includeDate: boolean): ActorRecentContentNode[] {
        const convert = (node: RecentFolderNode | RecentFileLeaf): ActorRecentContentNode =>
            node.kind === 'folder'
                ? { kind: 'actorRecentFolder', label: node.label, isExternal: node.isExternal, children: node.children.map(convert) }
                : { kind: 'actorRecentFile', label: node.label, filePath: node.filePath, touches: node.touches, includeDate };
        return buildFileTree(files, workingFolder).map(convert);
    }

    getTreeItem(element: ActorTreeNode): vscode.TreeItem {
        if (element.kind === 'actorGroup') {
            const item = new vscode.TreeItem(`@${element.worktree}`, vscode.TreeItemCollapsibleState.Collapsed);
            item.contextValue = 'jarvisActorGroup';
            return item;
        }
        if (element.kind === 'actor') {
            const actor = this._scanner.getActor(element.id);
            const item = new vscode.TreeItem(actor?.name ?? '', vscode.TreeItemCollapsibleState.Collapsed);
            item.tooltip = actor?.summary ?? '';
            item.contextValue = 'jarvisActor';
            item.command = { command: 'jarvis.openActorSession', title: 'Open Actor Session', arguments: [element] };
            const marks = this._marks.get(element.id);
            const mark = marks?.[marks.length - 1];
            const indicators = this._indicators.get(element.id);
            const indicator = indicators?.[indicators.length - 1];
            const state = actor ? this._activity.state(actor.id) : 'idle';
            if (state === 'error') {
                item.iconPath = new vscode.ThemeIcon('error', new vscode.ThemeColor('charts.red'));
            } else if (state === 'waiting') {
                item.iconPath = new vscode.ThemeIcon('question', new vscode.ThemeColor('charts.blue'));
            } else if (state === 'working') {
                item.iconPath = new vscode.ThemeIcon('loading~spin');
            } else if (mark) {
                item.iconPath = mark.icon;
            } else if (indicator) {
                item.iconPath = indicator.icon;
            }
            return item;
        }
        if (element.kind === 'actorFileCategory') {
            const label = element.category === 'agent' ? 'Agent' : 'Context';
            const item = new vscode.TreeItem(label, vscode.TreeItemCollapsibleState.Collapsed);
            item.contextValue = `jarvisActorFileCategory:${element.category}`;
            return item;
        }
        if (element.kind === 'actorFile') {
            const item = new vscode.TreeItem(element.label, vscode.TreeItemCollapsibleState.None);
            item.resourceUri = vscode.Uri.file(element.filePath);
            item.contextValue = isTranscriptFile(element.filePath) ? 'jarvisActorFile:transcript' : 'jarvisActorFile';
            item.command = { command: 'jarvis.openActorFile', title: 'Open File', arguments: [element] };
            return item;
        }
        if (element.kind === 'actorRecentTouched') {
            const item = new vscode.TreeItem('Touched', vscode.TreeItemCollapsibleState.Collapsed);
            item.description = `${element.count} ${element.count === 1 ? 'file' : 'files'}`;
            item.iconPath = new vscode.ThemeIcon('history');
            item.contextValue = 'jarvisActorRecentTouched';
            return item;
        }
        if (element.kind === 'actorRecentDay') {
            const item = new vscode.TreeItem(
                element.dayKey,
                element.isToday ? vscode.TreeItemCollapsibleState.Expanded : vscode.TreeItemCollapsibleState.Collapsed,
            );
            item.description = `${element.isToday ? 'Today · ' : ''}${element.count} ${element.count === 1 ? 'file' : 'files'}`;
            item.iconPath = new vscode.ThemeIcon('calendar');
            item.contextValue = 'jarvisActorRecentDay';
            return item;
        }
        if (element.kind === 'actorRecentOlder') {
            const item = new vscode.TreeItem('Older', vscode.TreeItemCollapsibleState.Collapsed);
            item.description = `${element.count} ${element.count === 1 ? 'day' : 'days'}`;
            item.iconPath = vscode.ThemeIcon.Folder;
            item.contextValue = 'jarvisActorRecentOlder';
            return item;
        }
        if (element.kind === 'actorRecentFolder') {
            const item = new vscode.TreeItem(element.label, vscode.TreeItemCollapsibleState.Collapsed);
            item.contextValue = element.isExternal ? 'jarvisActorRecentExternal' : 'jarvisActorRecentFolder';
            return item;
        }
        if (element.kind === 'actorRecentFile') {
            const uri = vscode.Uri.file(element.filePath);
            const item = new vscode.TreeItem(element.label, vscode.TreeItemCollapsibleState.None);
            item.resourceUri = uri;
            item.contextValue = 'jarvisActorRecentFile';
            item.command = { command: 'vscode.open', title: 'Open', arguments: [uri] };
            const details = element.touches.map(touch => {
                const date = new Date(touch.timestampMs);
                const time = `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
                const when = element.includeDate
                    ? `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${time}`
                    : time;
                return `${when} ${touch.kind}`;
            });
            item.tooltip = [element.filePath, ...details].join('\n');
            return item;
        }
        if (element.kind === 'actorAutomations') {
            const item = new vscode.TreeItem('Automations', vscode.TreeItemCollapsibleState.Collapsed);
            item.description = String(element.entries.length);
            item.iconPath = new vscode.ThemeIcon('clock');
            item.contextValue = 'jarvisActorAutomations';
            return item;
        }
        if (element.kind === 'actorAutomationItem') {
            const entry = element.entry;
            const item = new vscode.TreeItem(
                entry.kind === 'reminder' ? truncateText(entry.text, 60) : entry.title,
                vscode.TreeItemCollapsibleState.None,
            );
            item.description = formatAutomationTime(entry.nextRunAt ?? entry.runAt, entry.enabled);
            item.iconPath = new vscode.ThemeIcon(
                entry.kind === 'reminder' ? 'bell' : entry.enabled ? 'pulse' : 'debug-pause'
            );
            item.contextValue = entry.kind === 'reminder'
                ? 'jarvisReminder'
                : entry.enabled ? 'heartbeatJob' : 'heartbeatJobPaused';
            item.command = {
                command: 'jarvis.openMessageActorChat',
                title: 'Open Actor chat',
                arguments: [{ destination: entry.actor }],
            };
            return item;
        }
        // actorFileFolder
        const item = new vscode.TreeItem(element.label, vscode.TreeItemCollapsibleState.Collapsed);
        item.resourceUri = vscode.Uri.file(element.folderPath);
        item.contextValue = 'jarvisActorFileFolder';
        return item;
    }

}

function truncateText(text: string, max: number): string {
    return text.length > max ? text.slice(0, max - 3) + '...' : text;
}

function formatAutomationTime(runAt: string, enabled: boolean): string {
    if (!enabled) { return 'paused'; }
    const ms = new Date(runAt).getTime() - Date.now();
    if (!Number.isFinite(ms)) { return runAt; }
    if (ms < 0) { return 'overdue'; }
    if (ms < 60_000) { return `in ${Math.round(ms / 1000)}s`; }
    return `in ${Math.round(ms / 60_000)} min`;
}

function isTranscriptFile(filePath: string): boolean {
    if (!filePath.toLowerCase().endsWith('.txt')) { return false; }
    const segments = filePath.replace(/\\/g, '/').toLowerCase().split('/');
    return segments.slice(0, -1).includes('transcripts');
}
