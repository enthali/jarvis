// Implementation: SPEC_OLK_MAILREAD
// Requirements: REQ_OLK_MAILREAD

import type {
    CallOptions, ItemRef, MailAddress, MailMessage, MailQuery, MailScopeInfo, MailSummary, PimAccount,
} from 'jarvis-pim';
import { ATTACH_SNIPPET, execPowershell, PimError, timeoutFor, type Log } from './ComRunner';

export const INBOX_SCOPE = '@Inbox';
export const PROVIDER_ID = 'outlook';
const PREVIEW_MAX = 300;
const RECIPIENT_CAP = 10;

/**
 * Shared PowerShell helpers. Every input arrives as JSON in JARVIS_PIM_INPUT; nothing is concatenated
 * into script text (SPEC_OLK_MAILREAD). Scripts only read: the one write is restoring UnRead (see GET).
 */
const PRELUDE = `
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$ErrorActionPreference = 'Stop'
$in = ConvertFrom-Json $env:JARVIS_PIM_INPUT
$background = [bool]$in.background
${ATTACH_SNIPPET}
$ns = $ol.Session
$MSGID = 'http://schemas.microsoft.com/mapi/proptag/0x1035001F'
function Key($it) { if ($it.EntryID) { [string]$it.EntryID } else { [string]$it.Subject + "|" + (Iso $it.ReceivedTime) } }    # S/MIME items can have an empty EntryID
function Iso($d) { ([DateTimeOffset]$d).ToString('o') }
$addrCache = @{}
# Resolving an Exchange address entry is slow, so repeated senders and recipients are answered from a per-call cache
function Addr($key, $resolve) {
    if ($key -and $addrCache.ContainsKey($key)) { return $addrCache[$key] }
    $res = & $resolve
    if ($key) { $addrCache[$key] = $res }
    $res
}
function Smtp($ae, $fallback) {
    try {
        if ($ae -and $ae.Type -eq 'EX') {
            $u = $ae.GetExchangeUser()
            if ($u -and $u.PrimarySmtpAddress) { return [string]$u.PrimarySmtpAddress }
        }
        if ($ae -and $ae.Address) { return [string]$ae.Address }
    } catch { }
    if ($fallback -and $fallback -match '@') { return [string]$fallback }
    return ''
}
# PR_SMTP_ADDRESS through the property accessor is several times cheaper than resolving the address entry
function RecipientSmtp($r) {
    try { $p = [string]$r.PropertyAccessor.GetProperty('http://schemas.microsoft.com/mapi/proptag/0x39FE001E'); if ($p) { return $p } } catch { }
    Smtp $r.AddressEntry $r.Address
}
function InboxOf($store) { try { $store.GetDefaultFolder(6) } catch { $null } }    # olFolderInbox
function Stores($account) {
    foreach ($s in $ns.Stores) {
        if ($account -and $s.StoreID -ne $account) { continue }
        if (InboxOf $s) { $s }
    }
}
function Folders($inbox, $scope) {
    if ($scope -eq '@Inbox') { return ,$inbox }
    if ($scope) {
        try { return ,$inbox.Folders.Item($scope) } catch { return @() }
    }
    $all = @($inbox)
    foreach ($f in $inbox.Folders) { $all += $f }
    return $all
}
`;

const ITEM_FIELDS = `
function Summary($it, $store, $withBody) {
    $class = [string]$it.MessageClass
    $secure = $class -like 'IPM.Note.SMIME*' -or $class -like 'IPM.Note.Secure*'
    $mid = ''
    try { $mid = [string]$it.PropertyAccessor.GetProperty($MSGID) } catch { }
    # A protected mail can lack both ids; 's:' keeps such mails apart and get reports them as needing the User
    $ref = if ($mid) { 'm:' + $mid } elseif ($it.EntryID) { 'e:' + $it.EntryID } elseif ($secure) { 's:' + (Key $it) } else { 'e:' }
    $o = [ordered]@{
        entryId = [string]$it.EntryID
        account = [string]$store.StoreID
        accountName = [string]$store.DisplayName
        id = $ref
        subject = [string]$it.Subject
        received = (Iso $it.ReceivedTime)
        unread = [bool]$it.UnRead
        flag = 'none'
        dueDate = $null
        status = 'ok'
        preview = ''
        body = ''
        from = $null
        to = @()
        cc = @()
        recipientsTruncated = $false
    }
    if ($it.FlagStatus -eq 2) {
        $o.flag = 'open'
        try { if ($it.TaskDueDate.Year -lt 4000) { $o.dueDate = $it.TaskDueDate.ToString('yyyy-MM-dd') } } catch { }
    } elseif ($it.FlagStatus -eq 1) { $o.flag = 'complete' }
    if ($secure) { $o.status = 'needsUserInteraction'; return [pscustomobject]$o }
    $o.from = [pscustomobject]@{ name = [string]$it.SenderName; address = (Addr ([string]$it.SenderEmailAddress) { Smtp $it.Sender $it.SenderEmailAddress }) }
    $to = @(); $cc = @()
    $cap = if ($withBody) { [int]::MaxValue } else { ${RECIPIENT_CAP} }    # list cuts long recipient lists; resolving each costs ~2.5 ms
    # Walking hundreds of recipients is slow; the display strings tell how many there are and when to stop
    $toWant = $cap; $ccWant = $cap
    if (-not $withBody) {
        $toN = if ($it.To) { @(([string]$it.To) -split ';').Count } else { 0 }
        $ccN = if ($it.CC) { @(([string]$it.CC) -split ';').Count } else { 0 }
        if ($toN -gt $cap -or $ccN -gt $cap) { $o.recipientsTruncated = $true }
        $toWant = [Math]::Min($cap, $toN); $ccWant = [Math]::Min($cap, $ccN)
    }
    foreach ($r in $it.Recipients) {
        if (-not $withBody -and $to.Count -ge $toWant -and $cc.Count -ge $ccWant) { break }
        $type = $r.Type
        if (($type -eq 1 -and $to.Count -ge $cap) -or ($type -eq 2 -and $cc.Count -ge $cap)) { continue }
        if ($type -ne 1 -and $type -ne 2) { continue }
        $a = [pscustomobject]@{ name = [string]$r.Name; address = (Addr ([string]$r.Address) { RecipientSmtp $r }) }
        if ($type -eq 1) { $to += $a } else { $cc += $a }
    }
    $o.to = $to; $o.cc = $cc
    $text = [string]$it.Body
    if ($withBody) { $o.body = $text }
    $head = if ($text.Length -gt ${PREVIEW_MAX} * 4) { $text.Substring(0, ${PREVIEW_MAX} * 4) } else { $text }    # whitespace-heavy bodies need a longer head than the preview
    $o.preview = ($head -replace '\\s+', ' ').Trim()
    if ($o.preview.Length -gt ${PREVIEW_MAX}) { $o.preview = $o.preview.Substring(0, ${PREVIEW_MAX}) }
    [pscustomobject]$o
}
`;

const LIST_SCRIPT = `${PRELUDE}${ITEM_FIELDS}
$limit = [int]$in.limit
$since = if ($in.since) { [DateTime]::Parse($in.since) } else { $null }
$filtered = [bool]($in.unread -or $in.openFlag)
$cand = @()
$flaggedOut = @()
$work = @()
foreach ($store in @(Stores $in.account)) {
    $inbox = InboxOf $store
    if ($in.scope -and $in.scope -ne '@Inbox') {
        $known = $false
        foreach ($f in $inbox.Folders) { if ($f.Name -ceq $in.scope) { $known = $true } }
        if (-not $known) { continue }    # a scope without a folder lists nothing
    }
    foreach ($folder in @(Folders $inbox $in.scope)) {
        $seen = @{}
        if ($in.openFlag) {
            # Open flags are never cut by limit, so they are read through a server-side restriction without scanning the folder
            $flagged = $folder.Items.Restrict('[FlagStatus] >= 2')    # '= 2' matches nothing on some stores
            foreach ($it in $flagged) {
                if ($it.MessageClass -notlike 'IPM.Note*') { continue }
                if ($since -and $it.ReceivedTime -lt $since) { continue }
                $seen[(Key $it)] = $true
                $flaggedOut += Summary $it $store $false
            }
        }
        # Restricting to mail keeps non-mail items out of the folder counts the cutoff below relies on
        $items = @(); if ($in.unread) { $items = $folder.Items.Restrict('[UnRead] = true') } elseif (-not $filtered) { $items = $folder.Items }
        if ($items.Count -gt 0) { $items = $items.Restrict('@SQL="http://schemas.microsoft.com/mapi/proptag/0x001A001F" like ''IPM.Note%'''); }
        if ($items.Count -gt 0) {
            $items.Sort('[ReceivedTime]', $true)
            $work += [pscustomobject]@{ Store = $store; Items = $items; Seen = $seen }
        }
    }
}
# The limit-th newest item of a folder bounds the cutoff: nothing older can be among the newest $limit overall
$cutoff = $null
foreach ($w in $work) {
    if ($w.Items.Count -lt $limit) { continue }
    $edge = $w.Items.Item($limit).ReceivedTime
    if (-not $cutoff -or $edge -gt $cutoff) { $cutoff = $edge }
}
foreach ($w in $work) {
    $kept = 0
    foreach ($it in $w.Items) {
        if ($kept -ge $limit) { break }
        $time = $it.ReceivedTime
        if ($since -and $time -lt $since) { break }
        if ($cutoff -and $time -lt $cutoff) { break }
        if ($w.Seen.Count -gt 0 -and $w.Seen.ContainsKey((Key $it))) { continue }
        $cand += [pscustomobject]@{ Item = $it; Store = $w.Store; Time = $time }
        $kept++
    }
}
# Only the newest $limit other candidates pay for recipients and preview
$out = @($flaggedOut)
foreach ($c in @($cand | Sort-Object Time -Descending | Select-Object -First $limit)) { $it = $c.Item; $store = $c.Store; $out += Summary $it $store $false }
ConvertTo-Json -InputObject @($out) -Depth 6 -Compress
`;

const GET_SCRIPT = `${PRELUDE}${ITEM_FIELDS}
$store = $null
foreach ($s in $ns.Stores) { if ($s.StoreID -eq $in.account) { $store = $s } }
if (-not $store) { throw 'PIM:staleRef' }
$item = $null
if ($in.id.StartsWith('s:')) { throw 'PIM:needsUserInteraction' }
if ($in.id.StartsWith('e:')) {
    try { $item = $ns.GetItemFromID($in.id.Substring(2), $store.StoreID) } catch { throw 'PIM:staleRef' }
} elseif ($in.id.StartsWith('m:')) {
    $mid = $in.id.Substring(2).Replace("'", "''")
    $inbox = InboxOf $store
    if (-not $inbox) { throw 'PIM:staleRef' }
    foreach ($folder in @(Folders $inbox $null)) {
        $hit = $folder.Items.Find('@SQL="' + $MSGID + '" = ''' + $mid + '''')
        if ($hit) { $item = $hit; break }
    }
}
if (-not $item) { throw 'PIM:staleRef' }
if (([string]$item.MessageClass) -like 'IPM.Note.SMIME*' -or ([string]$item.MessageClass) -like 'IPM.Note.Secure*') { throw 'PIM:needsUserInteraction' }
$wasUnread = [bool]$item.UnRead
$result = Summary $item $store $true
if ([bool]$item.UnRead -ne $wasUnread) { $item.UnRead = $wasUnread; $item.Save() }    # reading must not mark the mail read
ConvertTo-Json -InputObject $result -Depth 6 -Compress
`;

const SCOPES_SCRIPT = `${PRELUDE}
$store = $null
foreach ($s in $ns.Stores) { if ($s.StoreID -eq $in.account) { $store = $s } }
if (-not $store) { throw 'PIM:notFound' }
$inbox = InboxOf $store
if (-not $inbox) { throw 'PIM:notFound' }
$names = @('@Inbox')
foreach ($f in $inbox.Folders) { $names += [string]$f.Name }
ConvertTo-Json -InputObject @($names) -Compress
`;

const ACCOUNTS_SCRIPT = `${PRELUDE}
$list = @(foreach ($s in @(Stores $null)) { [pscustomobject]@{ id = [string]$s.StoreID; displayName = [string]$s.DisplayName } })
ConvertTo-Json -InputObject @($list) -Compress
`;

interface RawAddress { name?: string; address?: string }
interface RawMail {
    account: string; accountName: string; id: string; subject: string; received: string; unread: boolean;
    flag: 'none' | 'open' | 'complete'; dueDate: string | null; status: 'ok' | 'needsUserInteraction';
    preview: string; body: string; from: RawAddress | null; to: unknown; cc: unknown; recipientsTruncated?: boolean;
}

function asArray<T>(value: unknown): T[] {
    if (Array.isArray(value)) { return value as T[]; }
    return value === null || value === undefined || value === '' ? [] : [value as T];
}

function address(raw: RawAddress | null | undefined): MailAddress {
    return { name: raw?.name ?? '', address: raw?.address ?? '' };
}

function parse(stdout: string): unknown {
    try {
        return JSON.parse(stdout.trim());
    } catch {
        throw new PimError('unavailable', 'Outlook returned unreadable output');
    }
}

function toSummary(raw: RawMail): MailSummary {
    const secure = raw.status === 'needsUserInteraction';
    return {
        ref: { provider: PROVIDER_ID, account: raw.account, id: raw.id },
        accountName: raw.accountName,
        subject: raw.subject,
        from: address(raw.from),
        to: asArray<RawAddress>(raw.to).map(address),
        cc: asArray<RawAddress>(raw.cc).map(address),
        recipientsTruncated: raw.recipientsTruncated === true,
        received: raw.received,
        unread: raw.unread,
        flag: raw.flag,
        dueDate: raw.dueDate ?? null,
        preview: secure ? '' : raw.preview,
        status: raw.status,
    };
}

export class OutlookMailFacet {
    constructor(private readonly log: Log) {}

    private async run(script: string, input: object, options: CallOptions | undefined): Promise<unknown> {
        const background = options?.background === true;
        const timeout = await timeoutFor(background);
        const stdout = await execPowershell(
            script, { JARVIS_PIM_INPUT: JSON.stringify({ ...input, background }) }, timeout, this.log,
        );
        return parse(stdout);
    }

    async accounts(options?: CallOptions): Promise<PimAccount[]> {
        return asArray<PimAccount>(await this.run(ACCOUNTS_SCRIPT, {}, options));
    }

    async listMessages(query: MailQuery, options?: CallOptions): Promise<MailSummary[]> {
        const raw = asArray<RawMail>(await this.run(LIST_SCRIPT, query, options));
        const mails = raw.map(toSummary);
        // Open flags first by due date, then the rest newest first (SPEC_PIM_MAILTOOL order, applied per provider).
        mails.sort((a, b) => {
            const aOpen = a.flag === 'open', bOpen = b.flag === 'open';
            if (aOpen !== bOpen) { return aOpen ? -1 : 1; }
            if (aOpen && a.dueDate !== b.dueDate) {
                if (!a.dueDate) { return 1; }
                if (!b.dueDate) { return -1; }
                return a.dueDate < b.dueDate ? -1 : 1;
            }
            return Date.parse(b.received) - Date.parse(a.received);
        });
        return mails.slice(0, query.limit);
    }

    async getMessage(ref: ItemRef, options?: CallOptions): Promise<MailMessage> {
        const raw = await this.run(GET_SCRIPT, { account: ref.account, id: ref.id }, options) as RawMail;
        return { ...toSummary(raw), body: raw.status === 'ok' ? raw.body ?? '' : '' };
    }

    async listScopes(account: string, options?: CallOptions): Promise<MailScopeInfo[]> {
        const names = asArray<string>(await this.run(SCOPES_SCRIPT, { account }, options));
        return names.map(scope => ({ account, scope }));
    }
}
