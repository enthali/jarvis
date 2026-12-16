// Implementation: SPEC_OLK_ACTORMAIL
// Requirements: REQ_ACTOR_MAIL, REQ_OLK_ENABLE

import type { CallOptions, ScopeStatus } from 'jarvis-pim';
import { ATTACH_SNIPPET, BACKGROUND_TIMEOUT_MS, execPowershell, PimError, timeoutFor, type Log } from './ComRunner';

export type { Log };

/** The flag lookup stops here, so the unread counts still arrive before the 60 s limit of the whole read. */
export const FLAG_BUDGET_MS = 50_000;

export interface FolderStatus { account: string; name: string; unread: number; flagged: boolean; checked: boolean }

function readScript(background: boolean): string {
    return `
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$ErrorActionPreference = 'Stop'   # without it a failed attach exits 0 and prints []
$background = $${background}
$clock = [Diagnostics.Stopwatch]::StartNew()
$wanted = @(ConvertFrom-Json $env:JARVIS_ACTOR_NAMES | ForEach-Object { $_ })
${ATTACH_SNIPPET}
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
}

/**
 * Attach to a running Outlook only (never start it); read the direct Inbox subfolders (SPEC_OLK_ACTORMAIL).
 * Candidate names arrive in JARVIS_ACTOR_NAMES as data and are never part of this text (REQ_ACTOR_MAIL AC-18).
 */
export const READ_SCRIPT = readScript(true);
const READ_SCRIPT_START = readScript(false);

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
export async function getScopeStatus(scopes: string[], options: CallOptions | undefined, log: Log): Promise<ScopeStatus[]> {
    const background = options?.background === true;
    const timeout = background ? BACKGROUND_TIMEOUT_MS : await timeoutFor(false);
    const stdout = await execPowershell(
        background ? READ_SCRIPT : READ_SCRIPT_START,
        { JARVIS_ACTOR_NAMES: JSON.stringify(scopes) },
        timeout,
        log,
    );
    const folders = parseFolderMail(stdout);
    if (!folders) { throw new PimError('unavailable', 'output is not a JSON array'); }
    const wanted = new Set(scopes);
    return folders
        .filter(folder => wanted.has(folder.name))
        .map(({ account, name, unread, flagged, checked }) => ({ account, scope: name, unread, flagged, checked }));
}
