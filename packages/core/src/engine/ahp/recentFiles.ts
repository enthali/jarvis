// Implementation: SPEC_ACTOR_RECENTFILES
// Requirements: REQ_ACTOR_RECENTFILES

import * as path from 'path';

export type RecentFileKind = 'view' | 'edit' | 'create';

export interface RecentFileTouch {
    filePath: string;
    kind: RecentFileKind;
    timestampMs: number;
}

export interface RecentFileEntry {
    filePath: string;
    touches: { timestampMs: number; kind: RecentFileKind }[];
}

export interface RecentDayGroup {
    dayKey: string;
    isToday: boolean;
    files: RecentFileEntry[];
}

export interface RecentMonthGroup {
    kind: 'month';
    monthKey: string;
    days: RecentDayGroup[];
}

export interface RecentYearGroup {
    kind: 'year';
    yearKey: string;
    months: RecentMonthGroup[];
}

export interface OlderHierarchy {
    currentMonthDays: RecentDayGroup[];
    earlierMonths: RecentMonthGroup[];
    earlierYears: RecentYearGroup[];
}

export interface RecentFolderNode {
    kind: 'folder';
    label: string;
    isExternal: boolean;
    children: (RecentFolderNode | RecentFileLeaf)[];
}

export interface RecentFileLeaf {
    kind: 'file';
    label: string;
    filePath: string;
    touches: { timestampMs: number; kind: RecentFileKind }[];
}

const fileTools = new Set<RecentFileKind>(['view', 'edit', 'create']);

function timestamp(value: unknown): number | undefined {
    if (typeof value === 'number' && Number.isFinite(value)) { return value; }
    if (typeof value === 'string') {
        const parsed = Date.parse(value);
        if (Number.isFinite(parsed)) { return parsed; }
    }
    return undefined;
}

function partsOf(turn: Record<string, unknown>): Record<string, unknown>[] {
    const candidates = [
        ...(Array.isArray(turn.responseParts) ? turn.responseParts : []),
        ...(Array.isArray(turn.parts) ? turn.parts : []),
        ...(Array.isArray(turn.content) ? turn.content : []),
        ...(Array.isArray(turn.toolCalls) ? turn.toolCalls : []),
    ];
    if (typeof turn.toolName === 'string') { candidates.push(turn); }
    return candidates.filter((part): part is Record<string, unknown> => !!part && typeof part === 'object');
}

function toolCallOf(part: Record<string, unknown>): Record<string, unknown> {
    return part.kind === 'toolCall' && part.toolCall && typeof part.toolCall === 'object'
        ? part.toolCall as Record<string, unknown>
        : part;
}

export function extractRecentFileTouches(turns: readonly unknown[], workingFolder?: string): RecentFileTouch[] {
    if (!workingFolder) { return []; }
    const result: RecentFileTouch[] = [];
    for (const rawTurn of turns) {
        if (!rawTurn || typeof rawTurn !== 'object') { continue; }
        const turn = rawTurn as Record<string, unknown>;
        const turnTimestamp = timestamp(turn.startedAt);
        for (const part of partsOf(turn)) {
            const call = toolCallOf(part);
            if (call.status !== undefined && call.status !== 'completed') { continue; }
            const kind = call.toolName;
            if (typeof kind !== 'string' || !fileTools.has(kind as RecentFileKind)) { continue; }
            let input = call.toolInput;
            if (typeof input === 'string') {
                try { input = JSON.parse(input); } catch { continue; }
            }
            if (!input || typeof input !== 'object') { continue; }
            const rawPath = (input as { path?: unknown }).path;
            if (typeof rawPath !== 'string' || rawPath.trim() === '') { continue; }
            const timestampMs = timestamp(call.completedAt ?? call.startedAt ?? part.timestamp ?? part.startedAt) ?? turnTimestamp;
            if (timestampMs === undefined) { continue; }
            result.push({
                filePath: path.isAbsolute(rawPath) ? path.resolve(rawPath) : path.resolve(workingFolder, rawPath),
                kind: kind as RecentFileKind,
                timestampMs,
            });
        }
    }
    return result;
}

function pathKey(filePath: string, platform: NodeJS.Platform): string {
    const resolved = path.resolve(filePath);
    return platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function dayKey(timestampMs: number): string {
    const value = new Date(timestampMs);
    return `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`;
}

export function groupRecentFilesByDay(
    touches: readonly RecentFileTouch[],
    options: { nowMs: number; existingPaths: ReadonlySet<string>; platform?: NodeJS.Platform },
): RecentDayGroup[] {
    const platform = options.platform ?? process.platform;
    const todayKey = dayKey(options.nowMs);
    const existing = new Set([...options.existingPaths].map(file => pathKey(file, platform)));
    const groups = new Map<string, Map<string, RecentFileEntry>>();
    for (const touch of touches) {
        const key = pathKey(touch.filePath, platform);
        if (!key || !existing.has(key)) { continue; }
        const day = dayKey(touch.timestampMs);
        if (day > todayKey) { continue; }
        const files = groups.get(day) ?? new Map<string, RecentFileEntry>();
        const entry = files.get(key) ?? { filePath: touch.filePath, touches: [] };
        entry.touches.push({ timestampMs: touch.timestampMs, kind: touch.kind });
        files.set(key, entry);
        groups.set(day, files);
    }
    return [...groups].sort(([a], [b]) => b.localeCompare(a)).map(([day, files]) => ({
        dayKey: day,
        isToday: day === todayKey,
        files: [...files.values()]
            .map(file => ({ ...file, touches: [...file.touches].sort((a, b) => a.timestampMs - b.timestampMs) }))
            .sort((a, b) => a.filePath.localeCompare(b.filePath, undefined, { sensitivity: 'base' })),
    }));
}

export function groupOlderDays(
    olderDays: readonly RecentDayGroup[],
    nowMs: number,
): OlderHierarchy {
    const now = new Date(nowMs);
    const currentYear = String(now.getFullYear());
    const currentMonth = `${currentYear}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const sorted = [...olderDays].sort((a, b) => b.dayKey.localeCompare(a.dayKey));
    const currentMonthDays: RecentDayGroup[] = [];
    const earlierMonthsMap = new Map<string, RecentDayGroup[]>();
    const earlierYearsMap = new Map<string, Map<string, RecentDayGroup[]>>();

    for (const day of sorted) {
        const yearKey = day.dayKey.slice(0, 4);
        const monthKey = day.dayKey.slice(0, 7);
        if (monthKey === currentMonth) {
            currentMonthDays.push(day);
        } else if (yearKey === currentYear) {
            const list = earlierMonthsMap.get(monthKey) ?? [];
            list.push(day);
            earlierMonthsMap.set(monthKey, list);
        } else {
            const months = earlierYearsMap.get(yearKey) ?? new Map<string, RecentDayGroup[]>();
            const list = months.get(monthKey) ?? [];
            list.push(day);
            months.set(monthKey, list);
            earlierYearsMap.set(yearKey, months);
        }
    }

    const earlierMonths: RecentMonthGroup[] = [...earlierMonthsMap.entries()]
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([monthKey, days]) => ({ kind: 'month', monthKey, days }));

    const earlierYears: RecentYearGroup[] = [...earlierYearsMap.entries()]
        .sort(([a], [b]) => b.localeCompare(a))
        .map(([yearKey, monthsMap]) => ({
            kind: 'year',
            yearKey,
            months: [...monthsMap.entries()]
                .sort(([a], [b]) => b.localeCompare(a))
                .map(([monthKey, days]) => ({ kind: 'month', monthKey, days })),
        }));

    return { currentMonthDays, earlierMonths, earlierYears };
}

export function buildFileTree(
    files: readonly RecentFileEntry[],
    workingFolder: string,
    platform: NodeJS.Platform = process.platform,
): (RecentFolderNode | RecentFileLeaf)[] {
    const rootKey = pathKey(workingFolder, platform);
    const inside = files.filter(file => {
        const key = pathKey(file.filePath, platform);
        return key === rootKey || key.startsWith(`${rootKey}${path.sep}`);
    });
    const external = files.filter(file => !inside.includes(file));
    const roots: (RecentFolderNode | RecentFileLeaf)[] = [];
    const relativeRoot: RecentFolderNode = { kind: 'folder', label: '', isExternal: false, children: [] };
    for (const file of inside) {
        const relative = path.relative(workingFolder, file.filePath);
        const segments = relative.split(/[\\/]/);
        let children = relativeRoot.children;
        for (const segment of segments.slice(0, -1)) {
            let folder = children.find(node => node.kind === 'folder' && node.label === segment) as RecentFolderNode | undefined;
            if (!folder) {
                folder = { kind: 'folder', label: segment, isExternal: false, children: [] };
                children.push(folder);
            }
            children = folder.children;
        }
        children.push({ kind: 'file', label: segments.at(-1)!, filePath: file.filePath, touches: file.touches });
    }
    if (relativeRoot.children.length) { roots.push(...relativeRoot.children); }
    if (external.length) {
        roots.push({
            kind: 'folder',
            label: 'External',
            isExternal: true,
            children: external.map(file => ({
                kind: 'file' as const,
                label: path.basename(file.filePath),
                filePath: file.filePath,
                touches: file.touches,
            })).sort((a, b) => a.label.localeCompare(b.label, undefined, { sensitivity: 'base' })
                || a.filePath.localeCompare(b.filePath, undefined, { sensitivity: 'base' })),
        });
    }
    const compact = (nodes: (RecentFolderNode | RecentFileLeaf)[]): void => {
        for (const node of nodes) {
            if (node.kind !== 'folder') { continue; }
            compact(node.children);
            while (node.children.length === 1 && node.children[0].kind === 'folder') {
                const child = node.children[0];
                node.label = `${node.label}/${child.label}`;
                node.children = child.children;
            }
        }
    };
    compact(roots);
    const sort = (nodes: (RecentFolderNode | RecentFileLeaf)[]): void => {
        nodes.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === 'folder' ? -1 : 1)
            || a.label.localeCompare(b.label, undefined, { sensitivity: 'base' }));
        for (const node of nodes) { if (node.kind === 'folder') { sort(node.children); } }
    };
    sort(roots);
    return roots;
}
