// Implementation: DES_OLK_ACTORMAIL
// Requirements: REQ_ACTOR_MAIL, REQ_OLK_ENABLE

import type { CallOptions, ScopeStatus } from 'jarvis-pim';
import { PimError, type ComWorker, type Log } from './ComRunner';
import { accountHandle } from './Handles';
import { DEFAULT_SCOPE_MODE, SCOPE_HELPERS, type ScopeMode } from './OutlookScopeSync';

export type { Log };

/** The flag lookup stops here, so the unread counts still arrive before the 60 s limit of the whole read. */
export const FLAG_BUDGET_MS = 50_000;

export interface FolderStatus { account: string; name: string; unread: number; flagged: boolean; checked: boolean }

/**
 * Read the direct Inbox subfolders (DES_OLK_ACTORMAIL) in the persistent worker, which provides `$ol` (attach-only
 * for background calls, never starting Outlook). Candidate names arrive as `$in.names`, never in this text
 * (REQ_ACTOR_MAIL AC-18).
 */
export const READ_SCRIPT = `
$ErrorActionPreference = 'Stop'
$clock = [Diagnostics.Stopwatch]::StartNew()
$wanted = @($in.names)
$rows = @(foreach ($store in $ol.Session.Stores) {
    $inbox = $null
    try { $inbox = $store.GetDefaultFolder(6) } catch { continue }              # olFolderInbox; skip stores without one
    if (-not $inbox) { continue }
    $account = [string]$store.StoreID
    foreach ($f in $inbox.Folders) {
        [pscustomobject]@{ account = $account; f = $f; name = $f.Name; unread = $f.UnReadItemCount }
    }
})
$list = @(foreach ($r in $rows) {
    $flagged = $false; $checked = $true
    if ($wanted -ccontains $r.name) {
        if ($clock.ElapsedMilliseconds -lt ${FLAG_BUDGET_MS}) {
            try { $t = $r.f.GetTable('[FlagStatus] >= 2'); $flagged = -not $t.EndOfTable }   # 2 = olFlagMarked; '= 2' matches nothing on some stores, '>= 2' does
            catch { $checked = $false }
        } else { $checked = $false }
    }
    [pscustomobject]@{ account = $r.account; name = $r.name; unread = $r.unread; flagged = $flagged; checked = $checked }
})
ConvertTo-Json -InputObject $list -Compress
`;

/**
 * Category-aware scope status read (DES_OLK_SCOPEMODE). Walks the Inbox hierarchy, restricts each folder
 * to unread or flagged items, derives each mail's scope (category wins over folder), and counts each EntryID once.
 */
export const READ_SCRIPT_CATEGORIES = `
$ErrorActionPreference = 'Stop'
$clock = [Diagnostics.Stopwatch]::StartNew()
$ns = $ol.Session
function InboxOf($store) { try { $store.GetDefaultFolder(6) } catch { $null } }
function SentOf($store) { try { $store.GetDefaultFolder(5) } catch { $null } }
$folderIds = @{}
function FolderId($store, $kind) {
    $k = $kind + [string]$store.StoreID
    if (-not $folderIds.ContainsKey($k)) {
        $f = if ($kind -eq 'sent') { SentOf $store } else { InboxOf $store }
        $folderIds[$k] = if ($f) { [string]$f.EntryID } else { '' }
    }
    $folderIds[$k]
}
${SCOPE_HELPERS}
$useFolders = [bool]$in.useFolders
$useCategories = [bool]$in.useCategories
$wanted = @($in.names)
$wantedSet = @{}
foreach ($w in $wanted) { if ($w) { $wantedSet[[string]$w] = $true } }
$overBudget = $false
$list = @(foreach ($store in $ns.Stores) {
    $inbox = InboxOf $store
    if (-not $inbox) { continue }                                               # skip stores without an Inbox
    $account = [string]$store.StoreID
    $counts = @{}
    $flags = @{}
    foreach ($w in $wanted) {
        if ($w) { $counts[[string]$w] = 0; $flags[[string]$w] = $false }
    }
    if ($clock.ElapsedMilliseconds -ge ${FLAG_BUDGET_MS}) { $overBudget = $true }
    $storeOver = $overBudget
    if (-not $storeOver) {
        $hier = InboxHierarchy $store
        $direct = $hier.direct
        $seen = @{}
        foreach ($f in @($hier.folders)) {
            if ($clock.ElapsedMilliseconds -ge ${FLAG_BUDGET_MS}) { $overBudget = $true; $storeOver = $true; break }
            $fid = [string]$f.EntryID
            $fname = [string]$f.Name
            $items = @()
            try { $items = $f.Items.Restrict('[UnRead] = true OR [FlagStatus] >= 2') } catch { $storeOver = $true; continue }
            foreach ($it in @($items)) {
                if ($clock.ElapsedMilliseconds -ge ${FLAG_BUDGET_MS}) { $overBudget = $true; $storeOver = $true; break }
                $eid = ''
                try { $eid = [string]$it.EntryID } catch { }
                if ($eid -and $seen.ContainsKey($eid)) { continue }
                if ($eid) { $seen[$eid] = $true }
                $scope = DerivedScope $it $store $fid $fname $direct $useFolders $useCategories
                if (-not $wantedSet.ContainsKey($scope)) { continue }
                try { if ([bool]$it.UnRead) { $counts[$scope] = $counts[$scope] + 1 } } catch { }
                try { if ([int]$it.FlagStatus -ge 2) { $flags[$scope] = $true } } catch { }
            }
        }
    }
    foreach ($w in $wanted) {
        if (-not $w) { continue }
        $k = [string]$w
        [pscustomobject]@{ account = $account; name = $k; unread = [int]$counts[$k]; flagged = [bool]$flags[$k]; checked = (-not $storeOver) }
    }
})
ConvertTo-Json -InputObject $list -Compress
`;

/** Parses the read output; `undefined` when it is not a JSON array (DES_OLK_ACTORMAIL). */
export function parseFolderMail(stdout: string): FolderStatus[] | undefined {
    let parsed: unknown;
    try {
        parsed = JSON.parse(stdout.trim());
    } catch {
        return undefined;
    }
    if (!Array.isArray(parsed)) { return undefined; }
    const folders: FolderStatus[] = [];
    for (const entry of parsed) {
        if (entry && typeof entry === 'object') {
            const { account, name, unread, flagged, checked } = entry as Record<string, unknown>;
            if (typeof name === 'string' && typeof unread === 'number') {
                folders.push({
                    account: typeof account === 'string' ? account : '',
                    name, unread, flagged: flagged === true, checked: checked !== false,
                });
            }
        }
    }
    return folders;
}

/**
 * Stateless read of the Inbox subfolders (DES_OLK_ACTORMAIL). Rejects with PimError on any failure:
 * non-Windows platform, Outlook not reachable, timeout or output that is not a JSON array.
 */
export async function getScopeStatus(
    scopes: string[],
    options: CallOptions | undefined,
    worker: ComWorker,
    getScopeMode: () => ScopeMode = () => DEFAULT_SCOPE_MODE,
    onNames?: (names: string[]) => void,
): Promise<ScopeStatus[]> {
    onNames?.(scopes);
    const mode = getScopeMode();
    const script = mode.categories ? READ_SCRIPT_CATEGORIES : READ_SCRIPT;
    const input = mode.categories
        ? { names: scopes, useFolders: mode.folders, useCategories: true }
        : { names: scopes };
    const stdout = await worker.request(script, input, { background: options?.background === true });
    const folders = parseFolderMail(stdout);
    if (!folders) { throw new PimError('unavailable', 'output is not a JSON array'); }
    const wanted = new Set(scopes);
    return folders
        .filter(folder => wanted.has(folder.name))
        .map(({ account, name, unread, flagged, checked }) => ({ account: accountHandle(account), scope: name, unread, flagged, checked }));
}
