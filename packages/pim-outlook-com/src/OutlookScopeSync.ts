// Implementation: SPEC_OLK_SCOPEMODE, SPEC_OLK_SCOPESYNC
// Requirements: REQ_OLK_SCOPEMODE, REQ_OLK_SCOPESYNC

import { PimError, type ComWorker, type Log } from './ComRunner';
import type { SyncFinding, SyncFindingsReport } from 'jarvis-pim';
import { accountHandle } from './Handles';

export const CATEGORY_PREFIX = '* ';
export const CHUNK_MAX_CHANGES = 10;
export const CHUNK_MAX_MS = 5_000;
export const AUDIT_MAX_FINDINGS = 200;
export const PASS_INTERVAL_MS = 600_000;
export const PAUSE_BETWEEN_CHUNKS_MS = 1_000;
export const SCHEDULER_INTERVAL_MS = 30_000;
export const MAX_HIERARCHY_DEPTH = 10;
export const MAX_HIERARCHY_FOLDERS = 500;

export interface ScopeMode {
    folders: boolean;
    categories: boolean;
}

export const DEFAULT_SCOPE_MODE: ScopeMode = { folders: true, categories: false };

/**
 * Resolves the two scope settings. When both are false, falls back to folders only
 * and invokes `onBothOff` without changing any setting (SPEC_OLK_SCOPEMODE AC-2).
 */
export function resolveScopeMode(
    raw: { useFolders?: boolean; useCategories?: boolean },
    onBothOff?: () => void,
): ScopeMode {
    const folders = raw.useFolders !== false;
    const categories = raw.useCategories === true;
    if (!folders && !categories) {
        onBothOff?.();
        return { folders: true, categories: false };
    }
    return { folders, categories };
}

/** Rejects scope names that cannot be stored cleanly in Outlook's delimited Categories string. */
export function assertCategorySafeScope(scope: string): void {
    if (scope.includes(',') || scope.includes(';')) {
        throw new PimError('unsupported', 'a scope name with a comma or semicolon is not supported in categories mode');
    }
}

/**
 * Shared PowerShell helpers for Outlook category-based scope mapping (SPEC_OLK_SCOPEMODE).
 * Every read of `.Categories` or `$store.Categories` is guarded by `$in.useCategories` at call sites
 * so folders-only mode never touches Outlook categories (SPEC_OLK_SCOPEMODE AC-1).
 */
export const SCOPE_HELPERS = `
$CAT_PREFIX = '${CATEGORY_PREFIX.replace(/'/g, "''")}'
function DaslEscape($t) { ([string]$t).Replace("'", "''") }
function SplitCats($raw) {
    $text = [string]$raw
    if (-not $text) { return @() }
    @($text -split '[,;]' | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' })
}
function JarvisCats($raw) {
    @(SplitCats $raw | Where-Object { $_.StartsWith($CAT_PREFIX, [StringComparison]::Ordinal) } | ForEach-Object { $_.Substring($CAT_PREFIX.Length) })
}
function FirstJarvisScope($raw) {
    $jc = @(JarvisCats $raw)
    if ($jc.Count -gt 0) { return [string]$jc[0] }
    return ''
}
function HasExactCat($raw, $scopeName) {
    $want = $CAT_PREFIX + [string]$scopeName
    foreach ($c in @(SplitCats $raw)) {
        if ([string]::Equals($c, $want, [StringComparison]::Ordinal)) { return $true }
    }
    return $false
}
function HasAnyJarvisCat($raw) {
    @(JarvisCats $raw).Count -gt 0
}
function SetJarvisCat($raw, $scopeName) {
    $kept = @(SplitCats $raw | Where-Object { -not $_.StartsWith($CAT_PREFIX, [StringComparison]::Ordinal) })
    $kept += ($CAT_PREFIX + [string]$scopeName)
    $kept -join ', '
}
function CatLike($scopeName) {
    '"urn:schemas-microsoft-com:office:office#Keywords" LIKE ''%' + (DaslEscape ($CAT_PREFIX + [string]$scopeName)) + '%'''
}
function MasterHasCat($store, $name) {
    $cats = $null; try { $cats = $store.Categories } catch { return $false }
    if (-not $cats) { return $false }
    foreach ($c in $cats) {
        if ([string]::Equals([string]$c.Name, [string]$name, [StringComparison]::Ordinal)) { return $true }
    }
    return $false
}
function InboxHierarchy($store) {
    $inbox = InboxOf $store
    if (-not $inbox) { return [pscustomobject]@{ folders = @(); direct = @{}; truncated = $false } }
    $list = @($inbox)
    $direct = @{}
    $truncated = $false
    $stack = New-Object System.Collections.Stack
    foreach ($child in $inbox.Folders) {
        try {
            if ([int]$child.DefaultItemType -eq 0) {
                $direct[[string]$child.EntryID] = $true
                $stack.Push([pscustomobject]@{ folder = $child; depth = 1 })
            }
        } catch { }
    }
    while ($stack.Count -gt 0) {
        if ($list.Count -ge ${MAX_HIERARCHY_FOLDERS}) { $truncated = $true; break }
        $node = $stack.Pop()
        $list += $node.folder
        if ($node.depth -ge ${MAX_HIERARCHY_DEPTH}) { $truncated = $true; continue }
        try {
            foreach ($sub in $node.folder.Folders) {
                if ([int]$sub.DefaultItemType -eq 0) {
                    $stack.Push([pscustomobject]@{ folder = $sub; depth = ($node.depth + 1) })
                }
            }
        } catch { }
    }
    [pscustomobject]@{ folders = $list; direct = $direct; truncated = $truncated }
}
function DerivedScope($it, $store, $parentId, $parentName, $directIds, $useFolders, $useCategories) {
    if ($useCategories) {
        $cs = ''
        try { $cs = FirstJarvisScope ([string]$it.Categories) } catch { }
        if ($cs) { return $cs }
    }
    $sentId = FolderId $store 'sent'
    if ($sentId -ne '' -and $parentId -eq $sentId) { return '@Sent' }
    if ($useFolders -and $directIds -and $directIds.ContainsKey($parentId)) { return $parentName }
    return '@Inbox'
}
`;

/** Write-only category helper; kept out of read scripts so they contain no mutating calls. */
export const SCOPE_WRITE_HELPERS = `
function MasterEnsureCat($store, $name, $dryRun) {
    $exists = MasterHasCat $store $name
    $created = $false
    if (-not $exists -and -not [bool]$dryRun) {
        $null = $store.Categories.Add([string]$name, 0, 0)    # olCategoryColorNone = 0, no shortcut
        if (-not (MasterHasCat $store $name)) { throw 'PIM:unavailable' }
        $created = $true
    }
    [pscustomobject]@{ exists = $exists; created = $created }
}
`;

/**
 * Worker script for one chunked step of background scope sync (SPEC_OLK_SCOPESYNC).
 * Expects `PRELUDE` and `WRITE_HELPERS` prepended; never deletes, sends, or removes categories.
 */
export const SCOPE_SYNC_STEP_BODY = `${SCOPE_HELPERS}${SCOPE_WRITE_HELPERS}
$clock = [Diagnostics.Stopwatch]::StartNew()
$names = @($in.names | Where-Object { $_ -and -not (([string]$_).StartsWith('@')) -and ([string]$_).IndexOfAny([char[]]@(',', ';')) -lt 0 })
$useFolders = [bool]$in.folders
$skip = @{}
foreach ($e in @($in.skip)) { if ($e) { $skip[[string]$e] = $true } }
$labelled = 0; $moved = 0; $skipped = 0
$failed = @()
$more = $false
$maxChanges = ${CHUNK_MAX_CHANGES}
$maxMs = ${CHUNK_MAX_MS}

function SyncDone { ($labelled + $moved) -ge $maxChanges -or $clock.ElapsedMilliseconds -ge $maxMs }
function IsSyncableNote($it) {
    $c = [string]$it.MessageClass
    ($c -like 'IPM.Note*') -and -not ($c -like 'IPM.Note.SMIME*') -and -not ($c -like 'IPM.Note.Secure*')
}

foreach ($store in @(Stores $null)) {
    if (SyncDone) { $more = $true; break }
    $inbox = InboxOf $store
    if (-not $inbox) { continue }
    $directByName = @{}
    foreach ($f in $inbox.Folders) {
        try { if ([int]$f.DefaultItemType -eq 0) { $directByName[[string]$f.Name] = $f } } catch { }
    }
    # 1. Label: direct child folder X for mails missing <prefix>X (and having no other scope category)
    foreach ($name in $names) {
        if (SyncDone) { $more = $true; break }
        if (-not $directByName.ContainsKey($name)) { continue }
        $folder = $directByName[$name]
        $catName = $CAT_PREFIX + $name
        $filter = '@SQL=NOT (' + (CatLike $name) + ')'
        $items = @()
        try { $items = $folder.Items.Restrict($filter) } catch { $items = $folder.Items }
        foreach ($cand in @($items)) {
            if (SyncDone) { $more = $true; break }
            $entry = ''
            try { $entry = [string]$cand.EntryID } catch { continue }
            if (-not $entry -or $skip.ContainsKey($entry)) { continue }
            if (-not (IsSyncableNote $cand)) { $skipped++; continue }
            $rawCats = ''
            try { $rawCats = [string]$cand.Categories } catch { }
            if (HasExactCat $rawCats $name) { continue }
            $existing = @(JarvisCats $rawCats)
            if ($existing.Count -ge 1) { $skipped++; continue }    # another scope category wins (or conflict -> K144)
            try {
                $it = Fresh $entry $store
                if (-not (IsSyncableNote $it)) { $it.Close(1); $skipped++; continue }
                $curCats = [string]$it.Categories
                if (@(JarvisCats $curCats).Count -ge 1) { $it.Close(1); $skipped++; continue }
                $null = MasterEnsureCat $store $catName $false
                $it.Categories = SetJarvisCat $curCats $name
                $it.Save()
                $it.Close(1)
                $labelled++
            } catch {
                $failed += $entry
                $skip[$entry] = $true
            }
        }
    }
    if (SyncDone) { $more = $true; break }
    # 2. File (only when folders are on): Inbox and other direct child folders for mails whose only scope category is X
    if ($useFolders) {
        $searchFolders = @($inbox) + @($directByName.Values)
        foreach ($name in $names) {
            if (SyncDone) { $more = $true; break }
            $filter = '@SQL=' + (CatLike $name)
            foreach ($folder in $searchFolders) {
                if (SyncDone) { $more = $true; break }
                if ([string]$folder.Name -ceq $name -and [string]$folder.EntryID -ne [string]$inbox.EntryID) { continue }
                $items = @()
                try { $items = $folder.Items.Restrict($filter) } catch { continue }
                foreach ($cand in @($items)) {
                    if (SyncDone) { $more = $true; break }
                    $entry = ''
                    try { $entry = [string]$cand.EntryID } catch { continue }
                    if (-not $entry -or $skip.ContainsKey($entry)) { continue }
                    if (-not (IsSyncableNote $cand)) { $skipped++; continue }
                    $rawCats = ''
                    try { $rawCats = [string]$cand.Categories } catch { }
                    $jc = @(JarvisCats $rawCats)
                    if ($jc.Count -ne 1 -or [string]$jc[0] -cne $name) { continue }    # 0 or >=2 categories never moved
                    try {
                        $target = $directByName[$name]
                        if (-not $target) {
                            $target = $inbox.Folders.Add([string]$name, 6)    # olFolderInbox
                            $directByName[$name] = $target
                        }
                        $it = Fresh $entry $store
                        if ([string]$it.Parent.EntryID -eq [string]$target.EntryID) { $it.Close(1); continue }
                        $null = $it.Move($target)
                        $moved++
                    } catch {
                        $failed += $entry
                        $skip[$entry] = $true
                    }
                }
            }
        }
    }
}
ConvertTo-Json -InputObject ([pscustomobject]@{
    changed = ($labelled + $moved)
    labelled = $labelled
    moved = $moved
    skipped = $skipped
    failed = @($failed)
    more = [bool]$more
}) -Compress
`;

export interface ScopeSyncStepResult {
    changed: number;
    labelled: number;
    moved: number;
    skipped: number;
    failed: string[];
    more: boolean;
}

/**
 * Read-only chunked audit step (SPEC_OLK_SCOPESYNC): finds conflict (>=2 scope categories)
 * and orphan (scope name not in `$in.names`) mails across the Inbox hierarchy.
 * Never reads subject, sender, or body, and never mutates any mail, folder, or category.
 */
export const SCOPE_AUDIT_STEP_BODY = `${SCOPE_HELPERS}
$clock = [Diagnostics.Stopwatch]::StartNew()
$known = @{}
foreach ($n in @($in.names)) { if ($n) { $known[[string]$n] = $true } }
$seen = @{}
foreach ($e in @($in.seen)) { if ($e) { $seen[[string]$e] = $true } }
$maxFindings = if ($in.max) { [int]$in.max } else { ${AUDIT_MAX_FINDINGS} }
$findings = @()
$omitted = 0
$more = $false
$filter = '@SQL="urn:schemas-microsoft-com:office:office#Keywords" LIKE ''%' + (DaslEscape $CAT_PREFIX) + '%'''

foreach ($store in @(Stores $null)) {
    if ($clock.ElapsedMilliseconds -ge ${CHUNK_MAX_MS}) { $more = $true; break }
    $hier = InboxHierarchy $store
    $storeId = [string]$store.StoreID
    foreach ($folder in @($hier.folders)) {
        if ($clock.ElapsedMilliseconds -ge ${CHUNK_MAX_MS}) { $more = $true; break }
        $items = @()
        try { $items = $folder.Items.Restrict($filter) } catch { continue }
        foreach ($it in @($items)) {
            if ($clock.ElapsedMilliseconds -ge ${CHUNK_MAX_MS}) { $more = $true; break }
            $eid = ''
            try { $eid = [string]$it.EntryID } catch { continue }
            if (-not $eid -or $seen.ContainsKey($eid)) { continue }
            $seen[$eid] = $true
            $rawCats = ''
            try { $rawCats = [string]$it.Categories } catch { continue }
            $jc = @(JarvisCats $rawCats)
            if ($jc.Count -ge 2) {
                if ($findings.Count -lt $maxFindings) {
                    $findings += [pscustomobject]@{ account = $storeId; entryId = $eid; kind = 'conflict'; scopes = @($jc) }
                } else { $omitted++ }
            } elseif ($jc.Count -eq 1 -and -not $known.ContainsKey([string]$jc[0])) {
                if ($findings.Count -lt $maxFindings) {
                    $findings += [pscustomobject]@{ account = $storeId; entryId = $eid; kind = 'orphan'; scopes = @([string]$jc[0]) }
                } else { $omitted++ }
            }
        }
    }
}
ConvertTo-Json -InputObject ([pscustomobject]@{
    findings = @($findings)
    seen = @($seen.Keys)
    omitted = $omitted
    more = [bool]$more
}) -Depth 4 -Compress
`;

export interface ScopeAuditFindingRaw {
    account: string;
    entryId: string;
    kind: 'conflict' | 'orphan';
    scopes: string[];
}

export interface ScopeAuditStepResult {
    findings: ScopeAuditFindingRaw[];
    seen: string[];
    omitted?: number;
    more: boolean;
}

export interface ScopeSyncOptions {
    getScopeMode: () => ScopeMode;
    isEnabled: () => boolean;
    stepScript: string;
    auditScript?: string;
    reportSyncFindings?: (report: SyncFindingsReport) => void;
    mintHandle?: (entryId: string) => string;
    log: Log;
    worker: ComWorker;
    now?: () => number;
    sleep?: (ms: number) => Promise<void>;
    schedulerIntervalMs?: number;
    pauseBetweenChunksMs?: number;
    passIntervalMs?: number;
}

/** Deterministic fingerprint of audit findings so unchanged sets are not re-reported. */
export function auditFingerprint(findings: readonly SyncFinding[]): string {
    return findings
        .map(f => {
            const scopes = f.kind === 'conflict' ? [...f.candidateScopes].sort().join(',') : f.orphanedScope;
            return `${f.kind}|${f.ref.account}|${f.ref.id}|${scopes}`;
        })
        .sort()
        .join('\n');
}

/**
 * Chunked async background sync for Outlook scope mapping (SPEC_OLK_SCOPESYNC).
 * Lives strictly inside `packages/pim-outlook-com`; PIM and Actors never call or know it.
 */
export class OutlookScopeSync {
    private names = new Set<string>();
    private dirty = false;
    private running = false;
    private lastPassAt = 0;
    private lastAuditFingerprint: string | undefined;
    private stopped = false;
    private timer: NodeJS.Timeout | undefined;
    private readonly now: () => number;
    private readonly sleep: (ms: number) => Promise<void>;
    private readonly schedulerIntervalMs: number;
    private readonly pauseBetweenChunksMs: number;
    private readonly passIntervalMs: number;

    constructor(private readonly options: ScopeSyncOptions) {
        this.now = options.now ?? (() => Date.now());
        this.sleep = options.sleep ?? (ms => new Promise(resolve => setTimeout(resolve, ms)));
        this.schedulerIntervalMs = options.schedulerIntervalMs ?? SCHEDULER_INTERVAL_MS;
        this.pauseBetweenChunksMs = options.pauseBetweenChunksMs ?? PAUSE_BETWEEN_CHUNKS_MS;
        this.passIntervalMs = options.passIntervalMs ?? PASS_INTERVAL_MS;
    }

    start(): void {
        if (this.stopped || this.timer) { return; }
        this.timer = setInterval(() => { void this.tick(); }, this.schedulerIntervalMs);
        this.timer.unref?.();
    }

    stop(): void {
        this.stopped = true;
        if (this.timer) {
            clearInterval(this.timer);
            this.timer = undefined;
        }
    }

    markDirty(): void {
        this.dirty = true;
    }

    /** Replaces the known Actor scope names (from the latest `getScopeStatus` call). */
    setNames(next: string[]): void {
        const nextSet = new Set(next.filter(n => n && !n.startsWith('@')));
        if (nextSet.size === this.names.size && [...nextSet].every(n => this.names.has(n))) {
            return;
        }
        this.names = nextSet;
        this.dirty = true;
    }

    isRunning(): boolean { return this.running; }
    isDirty(): boolean { return this.dirty; }
    getLastPassAt(): number { return this.lastPassAt; }

    /** One scheduler check; runs a pass when enabled, categories on, names non-empty, and dirty or due. */
    async tick(): Promise<boolean> {
        if (this.stopped || this.running) { return false; }
        if (this.names.size === 0) { return false; }
        if (!this.options.isEnabled()) { return false; }
        if (!this.options.getScopeMode().categories) { return false; }
        const due = this.dirty || (this.lastPassAt === 0) || (this.now() - this.lastPassAt >= this.passIntervalMs);
        if (!due) { return false; }
        await this.runPass();
        return true;
    }

    private async runPass(): Promise<void> {
        this.running = true;
        this.dirty = false;
        const skip = new Set<string>();
        let labelled = 0;
        let moved = 0;
        let skipped = 0;
        let failedCount = 0;
        try {
            while (!this.stopped) {
                if (!this.options.isEnabled()) { return; }
                const mode = this.options.getScopeMode();
                if (!mode.categories) { return; }
                const stdout = await this.options.worker.request(
                    this.options.stepScript,
                    { names: [...this.names], folders: mode.folders, skip: [...skip] },
                    { background: true },
                );
                let step: ScopeSyncStepResult;
                try {
                    step = JSON.parse(stdout.trim()) as ScopeSyncStepResult;
                } catch {
                    throw new PimError('unavailable', 'scope sync returned unreadable output');
                }
                labelled += Number(step.labelled) || 0;
                moved += Number(step.moved) || 0;
                skipped += Number(step.skipped) || 0;
                for (const id of Array.isArray(step.failed) ? step.failed : []) {
                    if (typeof id === 'string' && !skip.has(id)) {
                        skip.add(id);
                        failedCount++;
                    }
                }
                if (!step.more) {
                    if (this.options.auditScript && this.options.reportSyncFindings) {
                        const completed = await this.runAudit();
                        if (!completed) { return; }
                    }
                    this.lastPassAt = this.now();
                    this.options.log.info?.(`[Outlook] scope sync done: labelled=${labelled} moved=${moved} skipped=${skipped} failed=${failedCount}`);
                    return;
                }
                if (this.pauseBetweenChunksMs > 0) {
                    await this.sleep(this.pauseBetweenChunksMs);
                }
                if (this.dirty || !this.options.getScopeMode().categories || !this.options.isEnabled()) {
                    return;
                }
            }
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            this.options.log.warn?.(`[Outlook] scope sync stopped: ${msg}`);
        } finally {
            this.running = false;
        }
    }

    /**
     * Read-only conflict & orphan audit after a clean sync pass (SPEC_OLK_SCOPESYNC).
     * Reports only when the pass finishes cleanly and the fingerprint changed.
     */
    private async runAudit(): Promise<boolean> {
        const seen = new Set<string>();
        const findings: SyncFinding[] = [];
        const mint = this.options.mintHandle ?? (entryId => `e:${entryId}`);
        while (!this.stopped) {
            if (this.dirty || !this.options.isEnabled() || !this.options.getScopeMode().categories) {
                return false;
            }
            const remaining = Math.max(0, AUDIT_MAX_FINDINGS - findings.length);
            const stdout = await this.options.worker.request(
                this.options.auditScript!,
                { names: [...this.names], seen: [...seen], max: remaining },
                { background: true },
            );
            let step: ScopeAuditStepResult;
            try {
                step = JSON.parse(stdout.trim()) as ScopeAuditStepResult;
            } catch {
                throw new PimError('unavailable', 'scope audit returned unreadable output');
            }
            for (const id of Array.isArray(step.seen) ? step.seen : []) {
                if (typeof id === 'string' && id) { seen.add(id); }
            }
            for (const raw of Array.isArray(step.findings) ? step.findings : []) {
                if (findings.length >= AUDIT_MAX_FINDINGS) { break; }
                const ref = { provider: 'outlook', account: accountHandle(raw.account), id: mint(raw.entryId) };
                if (raw.kind === 'conflict' && Array.isArray(raw.scopes) && raw.scopes.length >= 2) {
                    findings.push({ kind: 'conflict', ref, candidateScopes: raw.scopes });
                } else if (raw.kind === 'orphan' && Array.isArray(raw.scopes) && raw.scopes[0]) {
                    findings.push({ kind: 'orphan', ref, orphanedScope: raw.scopes[0] });
                }
            }
            if (!step.more) {
                if (this.dirty || this.stopped || !this.options.isEnabled() || !this.options.getScopeMode().categories) {
                    return false;
                }
                const fp = auditFingerprint(findings);
                if (fp !== this.lastAuditFingerprint) {
                    this.lastAuditFingerprint = fp;
                    this.options.reportSyncFindings!({ provider: 'outlook', findings });
                }
                return true;
            }
            if (this.pauseBetweenChunksMs > 0) {
                await this.sleep(this.pauseBetweenChunksMs);
            }
        }
        return false;
    }
}
