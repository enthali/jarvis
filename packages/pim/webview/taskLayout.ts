// Implementation: SPEC_PIM_TASKEDITOR
// Requirements: REQ_PIM_TASKEDITOR
// Pure DOM-free helpers for the Task View webview (urgency, filtering, grouping, scope/category separation).

import { categoryKey, isScopeCategory } from './calendarLayout';

export type TaskStatusValue =
    | 'notStarted' | 'inProgress' | 'completed'
    | 'deferred' | 'waitingOnOther';

export type TaskPriorityValue = 'low' | 'normal' | 'high';

export type TaskStatusFilter = 'all' | 'open' | 'overdue' | 'soon' | 'completed';

export interface LayoutTask {
    id: string;
    subject: string;
    dueDate?: string;
    status: TaskStatusValue;
    priority: TaskPriorityValue;
    isComplete: boolean;
    completedDate?: string;
    body?: string;
    categories: string[];
    scope?: string;
    source: string;
}

export type UrgencyKind = 'overdue' | 'today' | 'soon' | 'later' | 'none' | 'done';

export interface TaskUrgency {
    kind: UrgencyKind;
    label: string;
}

export function todayLocalDate(now: Date = new Date()): string {
    const pad = (n: number): string => String(n).padStart(2, '0');
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function addDays(day: string, delta: number): string {
    const [y, m, d] = day.split('-').map(Number);
    const dt = new Date(y, m - 1, d + delta);
    return todayLocalDate(dt);
}

function dayDiff(fromDay: string, toDay: string): number {
    const [fy, fm, fd] = fromDay.split('-').map(Number);
    const [ty, tm, td] = toDay.split('-').map(Number);
    return Math.round((Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
}

export function taskUrgency(task: Pick<LayoutTask, 'dueDate' | 'isComplete' | 'status'>, today: string): TaskUrgency {
    if (task.isComplete || task.status === 'completed') {
        return { kind: 'done', label: 'Completed' };
    }
    if (!task.dueDate) {
        return { kind: 'none', label: 'No due date' };
    }
    const due = task.dueDate.slice(0, 10);
    const diff = dayDiff(today, due);
    if (diff < 0) {
        return { kind: 'overdue', label: `Overdue by ${Math.abs(diff)}d` };
    }
    if (diff === 0) {
        return { kind: 'today', label: 'Due Today' };
    }
    if (diff <= 3) {
        return { kind: 'soon', label: `Due in ${diff}d` };
    }
    return { kind: 'later', label: `Due ${due}` };
}

export function personalCategoriesOf(task: Pick<LayoutTask, 'categories'>): string[] {
    return (task.categories ?? []).filter(c => !isScopeCategory(c));
}

export function scopeOfTask(task: Pick<LayoutTask, 'scope' | 'categories'>): string {
    if (task.scope) { return task.scope; }
    for (const c of task.categories ?? []) {
        if (isScopeCategory(c)) {
            const rest = c.slice(2).trim();
            if (rest) { return rest; }
        }
    }
    return '';
}

export interface TaskViewFilter {
    categories: Set<string> | null;
    actors: Set<string> | null;
    status: TaskStatusFilter;
    text: string;
}

export function matchesTaskFilter(task: LayoutTask, filter: TaskViewFilter, today: string): boolean {
    const cats = personalCategoriesOf(task);
    if (filter.categories !== null) {
        const hit = cats.length === 0
            ? filter.categories.has('')
            : cats.some(c => filter.categories!.has(categoryKey(c)));
        if (!hit) { return false; }
    }
    if (filter.actors !== null) {
        const scope = scopeOfTask(task);
        if (!filter.actors.has(scope)) { return false; }
    }
    const urgency = taskUrgency(task, today);
    if (filter.status === 'open' && urgency.kind === 'done') { return false; }
    if (filter.status === 'overdue' && urgency.kind !== 'overdue') { return false; }
    if (filter.status === 'soon' && urgency.kind !== 'today' && urgency.kind !== 'soon') { return false; }
    if (filter.status === 'completed' && urgency.kind !== 'done') { return false; }

    const q = filter.text.trim().toLowerCase();
    if (q) {
        const haystack = [
            task.subject,
            task.body ?? '',
            scopeOfTask(task),
            ...cats,
        ].join(' ').toLowerCase();
        if (!haystack.includes(q)) { return false; }
    }
    return true;
}

const URGENCY_RANK: Record<UrgencyKind, number> = {
    overdue: 0,
    today: 1,
    soon: 2,
    later: 3,
    none: 4,
    done: 5,
};

const PRIO_RANK: Record<TaskPriorityValue, number> = {
    high: 0,
    normal: 1,
    low: 2,
};

export function compareTasks(a: LayoutTask, b: LayoutTask, today: string): number {
    const ua = taskUrgency(a, today);
    const ub = taskUrgency(b, today);
    if (URGENCY_RANK[ua.kind] !== URGENCY_RANK[ub.kind]) {
        return URGENCY_RANK[ua.kind] - URGENCY_RANK[ub.kind];
    }
    const da = a.dueDate?.slice(0, 10) ?? '9999-99-99';
    const db = b.dueDate?.slice(0, 10) ?? '9999-99-99';
    if (da !== db) { return da.localeCompare(db); }
    if (PRIO_RANK[a.priority] !== PRIO_RANK[b.priority]) {
        return PRIO_RANK[a.priority] - PRIO_RANK[b.priority];
    }
    return a.subject.localeCompare(b.subject);
}

export interface TaskGroup {
    key: string;       // '' for Personal (no scope)
    label: string;     // '* <Actor>' or 'Personal (no scope)'
    tasks: LayoutTask[];
    overdueCount: number;
}

export function groupTasksByActor(tasks: readonly LayoutTask[], today: string): TaskGroup[] {
    const buckets = new Map<string, LayoutTask[]>();
    for (const task of tasks) {
        const key = scopeOfTask(task);
        const list = buckets.get(key);
        if (list) { list.push(task); }
        else { buckets.set(key, [task]); }
    }
    const groups: TaskGroup[] = [];
    for (const [key, list] of buckets) {
        const sorted = [...list].sort((a, b) => compareTasks(a, b, today));
        const overdueCount = sorted.filter(t => taskUrgency(t, today).kind === 'overdue').length;
        groups.push({
            key,
            label: key ? `* ${key}` : 'Personal (no scope)',
            tasks: sorted,
            overdueCount,
        });
    }
    groups.sort((a, b) => {
        if (a.key === '' && b.key !== '') { return 1; }
        if (b.key === '' && a.key !== '') { return -1; }
        return a.key.localeCompare(b.key);
    });
    return groups;
}

export function statusCounts(tasks: readonly LayoutTask[], today: string): Record<TaskStatusFilter, number> {
    const out: Record<TaskStatusFilter, number> = { all: tasks.length, open: 0, overdue: 0, soon: 0, completed: 0 };
    for (const t of tasks) {
        const kind = taskUrgency(t, today).kind;
        if (kind === 'done') {
            out.completed++;
        } else {
            out.open++;
            if (kind === 'overdue') { out.overdue++; }
            if (kind === 'today' || kind === 'soon') { out.soon++; }
        }
    }
    return out;
}

export function formatAskTaskMessage(task: Pick<LayoutTask, 'subject' | 'dueDate' | 'status' | 'priority' | 'isComplete'>, today: string): string {
    const urg = taskUrgency(task, today);
    const parts = [urg.label, `priority: ${task.priority}`, `status: ${task.status}`];
    return `Review task: ${task.subject || '(No subject)'} (${parts.join(', ')})`;
}

/** Collapses literal line breaks (CRLF/CR/LF) to single spaces so task subjects remain single-line strings. */
export function normalizeTaskSubject(raw: string): string {
    return raw.replace(/(?:\r\n|\r|\n)+/g, ' ');
}

/** Computes a non-negative auto-size textarea height in pixels from scrollHeight. */
export function autoSizeHeightPx(scrollHeight: number, minHeight = 0): number {
    if (!Number.isFinite(scrollHeight) || scrollHeight <= 0) {
        return Math.max(0, minHeight);
    }
    return Math.max(minHeight, Math.ceil(scrollHeight));
}

export { categoryKey, isScopeCategory };
