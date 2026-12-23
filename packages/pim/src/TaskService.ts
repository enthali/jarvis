// Implementation: SPEC_PIM_TASKSERVICE
// Requirements: REQ_PIM_TASKSERVICE

import {
    DEFAULT_TASK_LIST, type ITaskProvider, type Task, type TaskListInfo, type TaskQuery,
} from './ITaskProvider';
import { DomainCache } from './DomainCache';

export const TASKS_VISIBLE_SETTING = 'jarvis.pim.tasks.visible';

export interface VisibleTaskListKey {
    provider: string;
    account: string;
    list: string;
}

export function formatVisibleTaskListKey(provider: string, account: string, list: string): string {
    return `${provider}:${account}:${list}`;
}

/** Splits `<provider>:<account>:<list>` on the first two colons so list names containing `:` stay intact. */
export function parseVisibleTaskListKey(key: unknown): VisibleTaskListKey | undefined {
    if (typeof key !== 'string') { return undefined; }
    const first = key.indexOf(':');
    if (first <= 0) { return undefined; }
    const second = key.indexOf(':', first + 1);
    if (second <= first + 1) { return undefined; }
    const provider = key.slice(0, first);
    const account = key.slice(first + 1, second);
    const list = key.slice(second + 1);
    if (!provider || !account || !list) { return undefined; }
    return { provider, account, list };
}

/**
 * Unset (`undefined`) shows ALL discovered task lists (unlike Calendar's `@Default`-only default).
 * An explicit empty array (`[]`) shows zero lists. Non-empty arrays match exact keys.
 */
export function isTaskListVisible(
    allowlist: readonly string[] | undefined,
    provider: string,
    account: string,
    list: string,
): boolean {
    if (allowlist === undefined) { return true; }
    return allowlist.includes(formatVisibleTaskListKey(provider, account, list));
}

export interface DiscoveredTaskList extends TaskListInfo {
    key: string;
    provider: string;
    visible: boolean;
}

export interface TaskFilter {
    category?: string;
    status?: string;
    dueBefore?: string;       // ISO date string
    scope?: string;           // exact Actor name match
    account?: string;         // short provider account handle
    list?: string;            // explicit list name (bypasses jarvis.pim.tasks.visible)
    unassignedOnly?: boolean; // true => only tasks with !scope
}

export class TaskService {
    private _providers: ITaskProvider[] = [];
    private _cache: DomainCache<Task[]>;
    private _listCache = new Map<string, TaskListInfo[]>();
    private _updateListeners = new Set<() => void>();
    private _getVisibleLists: () => readonly string[] | undefined = () => undefined;

    constructor() {
        this._cache = new DomainCache<Task[]>(
            () => this._fetchAll()
        );
    }

    setVisibleListsReader(reader: () => readonly string[] | undefined): void {
        this._getVisibleLists = reader;
    }

    /** vscode-free update event fired after refresh, setTask, modifyTask, deleteTask, or provider change. */
    onDidUpdate(listener: () => void): { dispose(): void } {
        this._updateListeners.add(listener);
        return {
            dispose: () => { this._updateListeners.delete(listener); },
        };
    }

    private _emitUpdate(): void {
        for (const listener of this._updateListeners) {
            try { listener(); } catch { /* listener errors must not break caching */ }
        }
    }

    addProvider(p: ITaskProvider): void {
        this._providers.push(p);
        this._listCache.delete(p.source);
        this._cache.invalidate();
        this._emitUpdate();
    }

    removeProvider(p: ITaskProvider): boolean {
        const index = this._providers.indexOf(p);
        if (index < 0) { return false; }
        this._providers.splice(index, 1);
        this._listCache.delete(p.source);
        this._cache.invalidate();
        this._emitUpdate();
        return true;
    }

    hasProviders(): boolean {
        return this._providers.length > 0;
    }

    async listTaskLists(options?: { force?: boolean }): Promise<{ lists: DiscoveredTaskList[]; errors: { provider: string; message: string }[] }> {
        if (options?.force) { this._listCache.clear(); }
        const allowlist = this._getVisibleLists();
        const lists: DiscoveredTaskList[] = [];
        const errors: { provider: string; message: string }[] = [];
        for (const p of this._providers) {
            let infos = this._listCache.get(p.source);
            if (!infos) {
                if (!p.listTaskLists) {
                    infos = [];
                } else {
                    try {
                        infos = await p.listTaskLists();
                        this._listCache.set(p.source, infos);
                    } catch (e) {
                        errors.push({ provider: p.source, message: e instanceof Error ? e.message : String(e) });
                        infos = [];
                    }
                }
            }
            for (const info of infos) {
                const key = formatVisibleTaskListKey(p.source, info.account, info.list);
                lists.push({
                    ...info,
                    key,
                    provider: p.source,
                    visible: isTaskListVisible(allowlist, p.source, info.account, info.list),
                });
            }
        }
        lists.sort((a, b) =>
            Number(b.isDefault) - Number(a.isDefault)
            || a.list.localeCompare(b.list)
            || a.account.localeCompare(b.account)
            || a.provider.localeCompare(b.provider),
        );
        return { lists, errors };
    }

    async getTasks(filter?: TaskFilter): Promise<Task[]> {
        const allowlist = this._getVisibleLists();
        const hasExplicitList = filter?.list !== undefined;
        let tasks: Task[];
        if (hasExplicitList || filter?.account !== undefined) {
            const query: TaskQuery = {
                ...(filter?.account !== undefined ? { account: filter.account } : {}),
                ...(filter?.list !== undefined ? { list: filter.list } : {}),
            };
            tasks = await this._fetchAll(query);
        } else if (allowlist !== undefined && allowlist.length === 0) {
            return [];
        } else {
            let cached = this._cache.get();
            if (!cached) { cached = await this._cache.refresh(); }
            tasks = cached;
        }
        if (!hasExplicitList && allowlist !== undefined) {
            tasks = tasks.filter(t => isTaskListVisible(allowlist, t.source, t.account ?? '', t.list ?? DEFAULT_TASK_LIST));
        }
        if (!filter) { return tasks; }
        const catLower = filter.category?.toLowerCase();
        return tasks.filter(t => {
            if (catLower && !t.categories.some(c => c.toLowerCase().startsWith(catLower))) {
                return false;
            }
            if (filter.status && t.status !== filter.status) { return false; }
            if (filter.dueBefore && (!t.dueDate || t.dueDate > filter.dueBefore)) {
                return false;
            }
            if (filter.scope !== undefined && t.scope !== filter.scope) { return false; }
            if (filter.unassignedOnly && t.scope) { return false; }
            if (filter.account !== undefined && t.account !== filter.account) { return false; }
            if (filter.list !== undefined && t.list !== filter.list) { return false; }
            return true;
        });
    }

    async setTask(task: Partial<Task>, provider?: string): Promise<Task> {
        const targets = this._targets(provider);
        const result = await targets[0].setTask(task);
        this._cache.invalidate();
        await this._cache.refresh();
        this._emitUpdate();
        return result;
    }

    async modifyTask(
        id: string, changes: Partial<Task>, provider?: string
    ): Promise<void> {
        for (const p of this._targets(provider)) {
            await p.modifyTask(id, changes);
        }
        // Invalidate synchronously so next get() re-fetches; refresh in background
        this._cache.invalidate();
        this._cache.refresh().then(
            () => this._emitUpdate(),
            e => console.error(`[TaskService] background refresh after modifyTask failed: ${e}`),
        );
    }

    async deleteTask(id: string, provider?: string): Promise<void> {
        for (const p of this._targets(provider)) {
            await p.deleteTask(id);
        }
        this._cache.invalidate();
        this._cache.refresh().then(
            () => this._emitUpdate(),
            e => console.error(`[TaskService] background refresh after deleteTask failed: ${e}`),
        );
    }

    invalidate(): void {
        this._cache.invalidate();
        this._emitUpdate();
    }

    async refresh(): Promise<void> {
        this._listCache.clear();
        await this._cache.refresh();
        this._emitUpdate();
    }

    private _targets(provider?: string): ITaskProvider[] {
        if (!provider) { return this._providers; }
        const t = this._providers.find(p => p.source === provider);
        if (!t) { throw new Error(`Unknown provider: ${provider}`); }
        return [t];
    }

    private async _fetchAll(explicitQuery?: TaskQuery): Promise<Task[]> {
        const allowlist = explicitQuery ? undefined : this._getVisibleLists();
        if (allowlist !== undefined && allowlist.length === 0) { return []; }
        const results: Task[] = [];
        for (const p of this._providers) {
            try {
                const query: TaskQuery | undefined = explicitQuery
                    ?? (allowlist !== undefined ? { listKeys: [...allowlist] } : undefined);
                results.push(...await p.getTasks(query));
            } catch (e) {
                // log via console — TaskService has no logger injected
                console.error(`[TaskService] provider "${p.source}" getTasks failed: ${e}`);
            }
        }
        return results;
    }
}
