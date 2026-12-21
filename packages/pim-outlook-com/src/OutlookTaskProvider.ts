// Implementation: SPEC_OLK_TASKPROVIDER
// Requirements: REQ_OLK_TASKPROVIDER

import type { Task, TaskFacet, TaskListInfo, TaskPriority, TaskQuery, TaskStatus } from 'jarvis-pim';
import type { ComWorker, Log } from './ComRunner';
import { accountHandle } from './Handles';
import { CATEGORY_PREFIX } from './OutlookScopeSync';

function mapStatus(outlookStatus: number): TaskStatus {
    switch (outlookStatus) {
        case 0:  return 'notStarted';
        case 1:  return 'inProgress';
        case 2:  return 'completed';
        case 3:  return 'waitingOnOther';
        case 4:  return 'deferred';
        default: return 'notStarted';
    }
}

function mapStatusToOutlook(status: TaskStatus): number {
    switch (status) {
        case 'notStarted':     return 0;
        case 'inProgress':     return 1;
        case 'completed':      return 2;
        case 'waitingOnOther': return 3;
        case 'deferred':       return 4;
    }
}

function mapPriority(outlookImportance: number): TaskPriority {
    switch (outlookImportance) {
        case 0:  return 'low';
        case 1:  return 'normal';
        case 2:  return 'high';
        default: return 'normal';
    }
}

function mapPriorityToOutlook(priority: TaskPriority): number {
    switch (priority) {
        case 'low':    return 0;
        case 'normal': return 1;
        case 'high':   return 2;
    }
}

export function extractTaskScope(categories: readonly string[]): string | undefined {
    for (const c of categories) {
        if (c.startsWith(CATEGORY_PREFIX)) {
            const rest = c.slice(CATEGORY_PREFIX.length).trim();
            if (rest) { return rest; }
        }
    }
    return undefined;
}

export function applyTaskScope(categories: readonly string[], scope: string): string[] {
    const kept = categories.filter(c => !c.startsWith(CATEGORY_PREFIX));
    const trimmed = scope.trim();
    if (trimmed) {
        return [`${CATEGORY_PREFIX}${trimmed}`, ...kept];
    }
    return kept;
}

function splitCategories(raw: unknown): string[] {
    if (!raw) { return []; }
    return String(raw)
        .split(/[,;]/)
        .map(c => c.trim())
        .filter(c => c.length > 0);
}

const PATCH_TASK_HELPERS = `
function ApplyTaskPatch($task, $patch) {
    if ($null -ne $patch.subject) { $task.Subject = [string]$patch.subject }
    if ($null -ne $patch.dueDate) {
        $d = [string]$patch.dueDate
        if ($d -eq '') { $task.DueDate = [DateTime]::MaxValue }
        else { $task.DueDate = [DateTime]::Parse($d, [Globalization.CultureInfo]::InvariantCulture) }
    }
    if ($null -ne $patch.status) { $task.Status = [int]$patch.status }
    if ($null -ne $patch.priority) { $task.Importance = [int]$patch.priority }
    if ($null -ne $patch.isComplete) { $task.Complete = [bool]$patch.isComplete }
    if ($null -ne $patch.body) { $task.Body = [string]$patch.body }
    if ($null -ne $patch.categories) {
        $task.Categories = (@($patch.categories) -join ', ')
    }
    $task.Save()
}
`;

const TASK_FOLDERS_HELPERS = `
function TaskFoldersOf($store) {
    $def = $null
    try { $def = $store.GetDefaultFolder(13) } catch { return @() }
    if (-not $def) { return @() }
    $out = New-Object System.Collections.ArrayList
    [void]$out.Add([pscustomobject]@{ list = '@Default'; folder = $def; isDefault = $true })
    try {
        foreach ($f in $def.Folders) {
            try {
                if ([int]$f.DefaultItemType -eq 3) {
                    [void]$out.Add([pscustomobject]@{ list = [string]$f.Name; folder = $f; isDefault = $false })
                }
            } catch { }
        }
    } catch { }
    @($out)
}
`;

export const LIST_TASK_LISTS_SCRIPT = `${TASK_FOLDERS_HELPERS}
$ns = $ol.GetNamespace('MAPI')
$result = New-Object System.Collections.ArrayList
foreach ($s in $ns.Stores) {
    $storeId = ''
    try { $storeId = [string]$s.StoreID } catch { continue }
    if (-not $storeId) { continue }
    foreach ($tf in @(TaskFoldersOf $s)) {
        [void]$result.Add([pscustomobject]@{
            storeId   = $storeId
            list      = [string]$tf.list
            isDefault = [bool]$tf.isDefault
        })
    }
}
ConvertTo-Json -InputObject @($result) -Compress`;

export const GET_TASKS_SCRIPT = `${TASK_FOLDERS_HELPERS}
$ns = $ol.GetNamespace('MAPI')
$filterAccount = if ($in -and $in.account) { [string]$in.account } else { '' }
$filterList = if ($in -and $in.list) { [string]$in.list } else { '' }
$storeMap = if ($in -and $in.storeHandles) { $in.storeHandles } else { $null }
$allowed = if ($in -and $null -ne $in.allowedPairs) { @($in.allowedPairs) } else { $null }
$result = New-Object System.Collections.ArrayList
$skipped = 0
foreach ($s in $ns.Stores) {
    $storeId = ''
    try { $storeId = [string]$s.StoreID } catch { continue }
    if (-not $storeId) { continue }
    $acct = if ($storeMap -and $storeMap.PSObject.Properties[$storeId]) { [string]$storeMap.$storeId } else { '' }
    if ($filterAccount -and $acct -ne $filterAccount) { continue }
    foreach ($tf in @(TaskFoldersOf $s)) {
        $listName = [string]$tf.list
        if ($filterList -and $listName -ne $filterList) { continue }
        if ($null -ne $allowed) {
            $pair = $acct + ':' + $listName
            if ($allowed -notcontains $pair) { continue }
        }
        $items = $null
        try { $items = $tf.folder.Items } catch { $skipped++; continue }
        foreach ($t in $items) {
            try {
                $due = if ($t.DueDate -and $t.DueDate.Year -ne 4501) {
                    $t.DueDate.ToString('yyyy-MM-dd')
                } else { $null }
                $completed = if ($t.DateCompleted -and $t.Complete) {
                    $t.DateCompleted.ToString('yyyy-MM-dd')
                } else { $null }
                [void]$result.Add([pscustomobject]@{
                    Id            = $t.EntryID
                    Subject       = $t.Subject
                    DueDate       = $due
                    Status        = [int]$t.Status
                    Priority      = [int]$t.Importance
                    IsComplete    = [bool]$t.Complete
                    CompletedDate = $completed
                    Categories    = $t.Categories
                    Body          = $t.Body
                    StoreId       = $storeId
                    List          = $listName
                })
            } catch {
                $skipped++
            }
        }
    }
}
ConvertTo-Json -InputObject ([pscustomobject]@{ items = @($result); skipped = $skipped }) -Compress`;

export const SET_TASK_SCRIPT = `${TASK_FOLDERS_HELPERS}${PATCH_TASK_HELPERS}
$ns = $ol.GetNamespace('MAPI')
$targetFolder = $null
$wantStore = if ($in -and $in.storeId) { [string]$in.storeId } else { '' }
$wantList = if ($in -and $in.list) { [string]$in.list } else { '' }
if ($wantStore -or $wantList) {
    foreach ($s in $ns.Stores) {
        $sid = ''
        try { $sid = [string]$s.StoreID } catch { continue }
        if ($wantStore -and $sid -ne $wantStore) { continue }
        foreach ($tf in @(TaskFoldersOf $s)) {
            if (-not $wantList -and [bool]$tf.isDefault) { $targetFolder = $tf.folder; break }
            if ($wantList -and [string]$tf.list -eq $wantList) { $targetFolder = $tf.folder; break }
        }
        if ($targetFolder) { break }
    }
}
$task = if ($targetFolder) { $targetFolder.Items.Add('IPM.Task') } else { $ol.CreateItem(3) }
ApplyTaskPatch $task $in
[string]$task.EntryID`;

export const MODIFY_TASK_SCRIPT = `${PATCH_TASK_HELPERS}
$ns = $ol.GetNamespace('MAPI')
$task = $ns.GetItemFromID([string]$in.id)
if ($null -ne $in.patch.scope -and $null -eq $in.patch.categories) {
    $raw = [string]$task.Categories
    $cats = @()
    if ($raw) { $cats = @($raw -split '[,;]' | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' }) }
    $prefix = [string]$in.prefix
    $kept = @($cats | Where-Object { -not $_.StartsWith($prefix, [StringComparison]::Ordinal) })
    $s = ([string]$in.patch.scope).Trim()
    if ($s) { $kept = @($prefix + $s) + $kept }
    $task.Categories = ($kept -join ', ')
}
ApplyTaskPatch $task $in.patch`;

export const DELETE_TASK_SCRIPT = `
$ns = $ol.GetNamespace('MAPI')
$task = $ns.GetItemFromID([string]$in.id)
if ($task) { $task.Delete() }`;

function buildPatchPayload(changes: Partial<Task>): Record<string, unknown> {
    const patch: Record<string, unknown> = {};
    // completedDate is never written
    if (changes.subject !== undefined) { patch.subject = changes.subject; }
    if (changes.dueDate !== undefined) { patch.dueDate = changes.dueDate; }
    if (changes.status !== undefined) { patch.status = mapStatusToOutlook(changes.status); }
    if (changes.priority !== undefined) { patch.priority = mapPriorityToOutlook(changes.priority); }
    if (changes.isComplete !== undefined) { patch.isComplete = changes.isComplete; }
    if (changes.body !== undefined) { patch.body = changes.body; }
    if (changes.categories !== undefined) {
        patch.categories = changes.scope !== undefined
            ? applyTaskScope(changes.categories, changes.scope)
            : [...changes.categories];
    } else if (changes.scope !== undefined) {
        patch.scope = changes.scope;
    }
    return patch;
}

export class OutlookTaskProvider implements TaskFacet {
    readonly source = 'outlook';
    private readonly _storeIdByAccount = new Map<string, string>();

    constructor(private _log: Log, private _worker: ComWorker) {}

    async listTaskLists(): Promise<TaskListInfo[]> {
        if (process.platform !== 'win32') {
            return [];
        }
        const output = await this._worker.request(LIST_TASK_LISTS_SCRIPT, {});
        const trimmed = output.trim();
        if (!trimmed || trimmed === 'null') {
            return [];
        }
        const raw = JSON.parse(trimmed);
        const items: Array<{ storeId?: unknown; account?: unknown; list: unknown; isDefault: unknown }> =
            Array.isArray(raw) ? raw : [raw];
        return items.map(item => {
            let account: string;
            if (typeof item.storeId === 'string' && item.storeId) {
                account = accountHandle(item.storeId);
                this._storeIdByAccount.set(account, item.storeId);
            } else {
                account = String(item.account ?? '');
            }
            return {
                account,
                list: String(item.list ?? '@Default'),
                isDefault: Boolean(item.isDefault),
            };
        });
    }

    async getTasks(query?: TaskQuery): Promise<Task[]> {
        if (process.platform !== 'win32') {
            return [];
        }
        if ((query?.account || query?.listKeys) && this._storeIdByAccount.size === 0) {
            await this.listTaskLists();
        }
        const input: Record<string, unknown> = {};
        if (query?.account) { input.account = query.account; }
        if (query?.list) { input.list = query.list; }
        if (query?.listKeys) {
            const prefix = `${this.source}:`;
            input.allowedPairs = query.listKeys
                .filter(k => k.startsWith(prefix))
                .map(k => k.slice(prefix.length));
        }
        if (this._storeIdByAccount.size > 0) {
            const storeHandles: Record<string, string> = {};
            for (const [acct, sid] of this._storeIdByAccount) { storeHandles[sid] = acct; }
            input.storeHandles = storeHandles;
        }
        const output = await this._worker.request(GET_TASKS_SCRIPT, input);
        const trimmed = output.trim();
        if (!trimmed || trimmed === 'null') {
            return [];
        }
        // PowerShell ConvertTo-Json does not escape all control characters;
        // strip U+0000–U+001F except tab (\x09), LF (\x0A), CR (\x0D)
        const sanitized = trimmed.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ' ');
        const raw = JSON.parse(sanitized);
        const isEnvelope = raw !== null && typeof raw === 'object' && !Array.isArray(raw) && Array.isArray((raw as { items?: unknown }).items);
        const skipped = isEnvelope ? Number((raw as { skipped?: unknown }).skipped ?? 0) : 0;
        if (skipped > 0) {
            this._log.warn(`[Outlook] getTasks: skipped ${skipped} unreadable task/folder item(s)`);
        }
        const sourceItems = isEnvelope ? (raw as { items: unknown[] }).items : (Array.isArray(raw) ? raw : [raw]);
        const items: Array<{
            Id: unknown; Subject: unknown; DueDate: unknown;
            Status: unknown; Priority: unknown; IsComplete: unknown;
            CompletedDate: unknown; Categories: unknown; Body: unknown;
            StoreId?: unknown; List?: unknown;
        }> = sourceItems as Array<{
            Id: unknown; Subject: unknown; DueDate: unknown;
            Status: unknown; Priority: unknown; IsComplete: unknown;
            CompletedDate: unknown; Categories: unknown; Body: unknown;
            StoreId?: unknown; List?: unknown;
        }>;

        const tasks = items.map(item => {
            const categories = splitCategories(item.Categories);
            const scope = extractTaskScope(categories);
            let account: string | undefined;
            if (typeof item.StoreId === 'string' && item.StoreId) {
                account = accountHandle(item.StoreId);
                this._storeIdByAccount.set(account, item.StoreId);
            }
            const list = typeof item.List === 'string' && item.List ? item.List : undefined;
            return {
                id: String(item.Id),
                subject: String(item.Subject ?? ''),
                dueDate: item.DueDate ? String(item.DueDate) : undefined,
                status: mapStatus(Number(item.Status)),
                priority: mapPriority(Number(item.Priority)),
                isComplete: Boolean(item.IsComplete),
                completedDate: item.CompletedDate ? String(item.CompletedDate) : undefined,
                categories,
                ...(scope !== undefined ? { scope } : {}),
                ...(account !== undefined ? { account } : {}),
                ...(list !== undefined ? { list } : {}),
                source: this.source,
                body: item.Body ? String(item.Body) : '',
            };
        });
        this._log.info?.(`[Outlook] getTasks: ${tasks.length} tasks loaded`);
        return tasks;
    }

    async setTask(task: Partial<Task>): Promise<Task> {
        if (process.platform !== 'win32') {
            throw new Error('Windows + Outlook Classic required');
        }
        const baseCats = task.categories ?? [];
        const finalCats = task.scope !== undefined ? applyTaskScope(baseCats, task.scope) : [...baseCats];
        const patch = buildPatchPayload({ ...task, categories: finalCats });
        if (task.account) {
            const storeId = this._storeIdByAccount.get(task.account);
            if (storeId) { patch.storeId = storeId; }
        }
        if (task.list) { patch.list = task.list; }
        const output = await this._worker.request(SET_TASK_SCRIPT, patch);
        const id = output.trim();
        const scope = extractTaskScope(finalCats);
        return {
            id,
            subject: String(task.subject ?? ''),
            dueDate: task.dueDate,
            status: task.status ?? 'notStarted',
            priority: task.priority ?? 'normal',
            isComplete: task.isComplete ?? false,
            categories: finalCats,
            ...(scope !== undefined ? { scope } : {}),
            ...(task.account !== undefined ? { account: task.account } : {}),
            ...(task.list !== undefined ? { list: task.list } : {}),
            source: this.source,
        };
    }

    async modifyTask(id: string, changes: Partial<Task>): Promise<void> {
        if (process.platform !== 'win32') {
            throw new Error('Windows + Outlook Classic required');
        }
        const patch = buildPatchPayload(changes);
        if (Object.keys(patch).length === 0) {
            this._log.info?.('[Outlook] modifyTask: no changes to apply');
            return;
        }
        this._log.info?.(`[Outlook] modifyTask: applying changes: ${JSON.stringify(Object.keys(changes))}`);
        await this._worker.request(MODIFY_TASK_SCRIPT, { id, patch, prefix: CATEGORY_PREFIX });
        this._log.info?.('[Outlook] modifyTask: done');
    }

    async deleteTask(id: string): Promise<void> {
        if (process.platform !== 'win32') {
            throw new Error('Windows + Outlook Classic required');
        }
        await this._worker.request(DELETE_TASK_SCRIPT, { id });
    }
}
