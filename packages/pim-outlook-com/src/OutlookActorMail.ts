// Implementation: SPEC_OLK_ACTORMAIL
// Requirements: REQ_ACTOR_MAIL, REQ_OLK_ENABLE

import type { CallOptions, ScopeStatus } from 'jarvis-pim';
import { PimError, type ComWorker, type Log } from './ComRunner';
import { accountHandle } from './Handles';

export type { Log };

/** The flag lookup stops here, so the unread counts still arrive before the 60 s limit of the whole read. */
export const FLAG_BUDGET_MS = 50_000;

export interface FolderStatus { account: string; name: string; unread: number; flagged: boolean; checked: boolean }

/**
 * Read the direct Inbox subfolders (SPEC_OLK_ACTORMAIL) in the persistent worker, which provides `$ol` (attach-only
 * for background calls, never starting Outlook). Candidate names arrive as `$in.names`, never in this text
 * (REQ_ACTOR_MAIL AC-18).
 */
export const READ_SCRIPT = `
$ErrorActionPreference = 'Stop'
$clock = [Diagnostics.Stopwatch]::StartNew()
$wanted = @($in.names)
$inbox = $ol.Session.GetDefaultFolder(6)                                        # olFolderInbox
$account = $inbox.StoreID
$rows = @(foreach ($f in $inbox.Folders) {
    [pscustomobject]@{ f = $f; name = $f.Name; unread = $f.UnReadItemCount }
})
$list = @(foreach ($r in $rows) {
    $flagged = $false; $checked = $true
    if ($wanted -ccontains $r.name) {
        if ($clock.ElapsedMilliseconds -lt ${FLAG_BUDGET_MS}) {
            try { $t = $r.f.GetTable('[FlagStatus] >= 2'); $flagged = -not $t.EndOfTable }   # 2 = olFlagMarked; '= 2' matches nothing on some stores, '>= 2' does
            catch { $checked = $false }
        } else { $checked = $false }
    }
    [pscustomobject]@{ account = $account; name = $r.name; unread = $r.unread; flagged = $flagged; checked = $checked }
})
ConvertTo-Json -InputObject $list -Compress
`;

/** Parses the read output; `undefined` when it is not a JSON array (SPEC_OLK_ACTORMAIL). */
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
 * Stateless read of the Inbox subfolders (SPEC_OLK_ACTORMAIL). Rejects with PimError on any failure:
 * non-Windows platform, Outlook not reachable, timeout or output that is not a JSON array.
 */
export async function getScopeStatus(scopes: string[], options: CallOptions | undefined, worker: ComWorker): Promise<ScopeStatus[]> {
    const stdout = await worker.request(READ_SCRIPT, { names: scopes }, { background: options?.background === true });
    const folders = parseFolderMail(stdout);
    if (!folders) { throw new PimError('unavailable', 'output is not a JSON array'); }
    const wanted = new Set(scopes);
    return folders
        .filter(folder => wanted.has(folder.name))
        .map(({ account, name, unread, flagged, checked }) => ({ account: accountHandle(account), scope: name, unread, flagged, checked }));
}
