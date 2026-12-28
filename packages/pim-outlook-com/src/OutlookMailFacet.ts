// Implementation: DES_OLK_MAILREAD, DES_OLK_MAILWRITE, DES_OLK_MAILDISCOVER
// Requirements: REQ_OLK_MAILREAD, REQ_OLK_MAILWRITE, REQ_OLK_MAILDISCOVER

import type {
    CallOptions, EnsureScopeParams, EnsureScopeResult, ItemRef, MailAddress, MailFlagChange, MailMessage, MailQuery,
    MailScopeInfo, MailSummary, MailMeeting, PimAccount, ReplyDraftParams, ForwardDraftParams, RevealParams, SaveAttachmentParams, SavedAttachment, MailAttachment,
    MailSearchQuery, MailThread, ThreadQuery,
} from 'jarvis-pim';
import { ComWorker, PimError, type Log } from './ComRunner';
import { accountHandle, EntryHandles } from './Handles';
import { COMMON_SCRIPT } from './ComScriptCommon';
import {
    assertCategorySafeScope, DEFAULT_SCOPE_MODE, SCOPE_AUDIT_STEP_BODY, SCOPE_HELPERS, SCOPE_SYNC_STEP_BODY,
    SCOPE_WRITE_HELPERS, type ScopeMode,
} from './OutlookScopeSync';

export const INBOX_SCOPE = '@Inbox';
export const PROVIDER_ID = 'outlook';
const PREVIEW_MAX = 300;
const RECIPIENT_CAP = 10;
const SAVE_TIMEOUT_MS = 60_000;
const DISCOVERY_TIMEOUT_MS = 60_000;
/** Same set as RUN_CODE_EXTENSIONS of `jarvis-pim` (external, so not importable at runtime). */
const RUN_CODE_EXTENSIONS = [
    '.exe', '.com', '.scr', '.bat', '.cmd', '.ps1', '.psm1', '.vbs', '.vbe', '.js', '.jse', '.wsf', '.wsh',
    '.msi', '.msp', '.lnk', '.jar', '.hta', '.cpl', '.reg', '.dll', '.pif',
];

/**
 * Shared PowerShell helpers. The worker (DES_OLK_WORKER) provides the input as `$in` and the Outlook session as
 * `$ol`; nothing is concatenated into script text (DES_OLK_MAILREAD). The read scripts only read: the one write
 * is restoring UnRead (see GET).
 */
const PRELUDE = `${COMMON_SCRIPT}
$MSGID = 'http://schemas.microsoft.com/mapi/proptag/0x1035001F'
function Key($it) { if ($it.EntryID) { [string]$it.EntryID } else { [string]$it.Subject + "|" + (Iso $it.ReceivedTime) } }    # S/MIME items can have an empty EntryID
# DES_OLK_MAILREAD unlock probe: a protected mail that an Outlook window shows is unlocked. The windows are listed once per call and only
# on the first protected mail; the probe never displays or opens the candidate.
$unlockCache = @{ ready = $false; ids = @{}; mids = @{} }
function IsProtectedClass($it) { $c = [string]$it.MessageClass; $c -like 'IPM.Note.SMIME*' -or $c -like 'IPM.Note.Secure*' }
# A window item can differ from the listed one in EntryID (empty or changed after decryption) or Message-ID, so both are kept; a mail with neither stays locked
function IsUnlocked($it) {
    $id = ''
    try { $id = [string]$it.EntryID } catch { }
    $mid = ''
    try { $mid = [string]$it.PropertyAccessor.GetProperty($MSGID) } catch { }
    if (-not $unlockCache.ready) {
        $unlockCache.ready = $true
        try {
            foreach ($w in @($ol.Inspectors)) {
                try {
                    $c = $w.CurrentItem
                    try { $e = [string]$c.EntryID; if ($e) { $unlockCache.ids[$e] = $true } } catch { }
                    try { $m = [string]$c.PropertyAccessor.GetProperty($MSGID); if ($m) { $unlockCache.mids[$m] = $true } } catch { }
                } catch { }
            }
        } catch { }
    }
    return (($id -ne '') -and $unlockCache.ids.ContainsKey($id)) -or (($mid -ne '') -and $unlockCache.mids.ContainsKey($mid))
}
# Mail and meeting invitations or cancellations (DES_OLK_MAILREAD); meeting responses and reports stay out
function IsMailClass($c) { $c = [string]$c; ($c -like 'IPM.Note*') -or ($c -like 'IPM.Schedule.Meeting.Request*') -or ($c -like 'IPM.Schedule.Meeting.Canceled*') }
$PRCLASS = '"http://schemas.microsoft.com/mapi/proptag/0x001A001F"'
$MAILFILTER = '(' + $PRCLASS + ' like ''IPM.Note%'' OR ' + $PRCLASS + ' like ''IPM.Schedule.Meeting.Request%'' OR ' + $PRCLASS + ' like ''IPM.Schedule.Meeting.Canceled%'')'
function InboxOf($store) { try { $store.GetDefaultFolder(6) } catch { $null } }    # olFolderInbox
function SentOf($store) { try { $store.GetDefaultFolder(5) } catch { $null } }    # olFolderSentMail, never found by name
$folderIds = @{}
function FolderId($store, $kind) {
    $k = $kind + [string]$store.StoreID
    if (-not $folderIds.ContainsKey($k)) {
        $f = if ($kind -eq 'sent') { SentOf $store } else { InboxOf $store }
        $folderIds[$k] = if ($f) { [string]$f.EntryID } else { '' }
    }
    $folderIds[$k]
}
function IsSentItem($it, $store) {
    $id = FolderId $store 'sent'
    return (($id -ne '') -and ([string]$it.Parent.EntryID -eq $id))
}
function Stores($account) {
    if ($account) { $null = StoreOf $account }    # an unknown account is notFound, not an empty result
    foreach ($s in $ns.Stores) {
        if ($account -and -not (IsStore $s $account)) { continue }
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
# The folders a mail can live in for refs, search and thread: Inbox, its direct child folders (or full hierarchy when categories are on) and the Sent Items folder
function ScopeSet($store) {
    $all = if (-not $in.useCategories) { @(Folders (InboxOf $store) $null) } else { @((InboxHierarchy $store).folders) }
    $sent = SentOf $store
    if ($sent) { $all += $sent }
    return $all
}
# DES_OLK_SCOPEMODE: with folders on, @Inbox never reads the direct child folders of the Inbox; their uncategorized mail has the scope of its folder
function HierarchyFor($store, $scope, $useFld) {
    $h = InboxHierarchy $store
    if ($scope -eq '@Inbox' -and $useFld) { return @($h.folders | Where-Object { -not $h.direct.ContainsKey([string]$_.EntryID) }) }
    return @($h.folders)
}
function FoldersIn($store, $scope) {
    if ($scope -eq '@Sent') {
        $sent = SentOf $store
        if ($sent) { return ,$sent } else { return @() }
    }
    return Folders (InboxOf $store) $scope
}
${SCOPE_HELPERS}
`;

const ITEM_FIELDS = `
$PR_MIME = 'http://schemas.microsoft.com/mapi/proptag/0x370E001F'
$PR_HIDDEN = 'http://schemas.microsoft.com/mapi/proptag/0x7FFE000B'
$PR_CID = 'http://schemas.microsoft.com/mapi/proptag/0x3712001F'
$MIME_BY_EXT = @{
    '.pdf' = 'application/pdf'; '.txt' = 'text/plain'; '.csv' = 'text/csv'; '.htm' = 'text/html'; '.html' = 'text/html'
    '.png' = 'image/png'; '.jpg' = 'image/jpeg'; '.jpeg' = 'image/jpeg'; '.gif' = 'image/gif'; '.bmp' = 'image/bmp'
    '.doc' = 'application/msword'; '.xls' = 'application/vnd.ms-excel'; '.ppt' = 'application/vnd.ms-powerpoint'
    '.docx' = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    '.xlsx' = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    '.pptx' = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    '.zip' = 'application/zip'; '.msg' = 'application/vnd.ms-outlook'; '.ics' = 'text/calendar'; '.json' = 'application/json'; '.xml' = 'application/xml'
}
function ContentTypeOf($a, $name) {
    try { $t = [string]$a.PropertyAccessor.GetProperty($PR_MIME); if ($t) { return $t } } catch { }
    if ([string]$name -match '(\\.[^.\\\\/]+)$') {
        $ext = $matches[1].ToLowerInvariant()
        if ($MIME_BY_EXT.ContainsKey($ext)) { return $MIME_BY_EXT[$ext] }
    }
    return $null
}
# Metadata only: an attachment is never saved, opened or displayed here
function AttachmentInfos($it) {
    $list = @()
    $n = 0
    foreach ($a in $it.Attachments) {
        $n++
        $name = [string]$a.FileName
        if (-not $name) { $name = [string]$a.DisplayName }
        $inline = $false
        try { if ([bool]$a.PropertyAccessor.GetProperty($PR_HIDDEN)) { $inline = $true } } catch { }
        try { if ([string]$a.PropertyAccessor.GetProperty($PR_CID)) { $inline = $true } } catch { }
        $type = ContentTypeOf $a $name
        # Mail programs flag embedded documents hidden or with a Content-ID too, so only an image can be decoration
        $isImage = if ($type) { $type -like 'image/*' } else { [string]$name -match '\\.(png|jpe?g|gif|bmp|tiff?|webp|svg|emf|wmf)$' }
        $list += [pscustomobject]@{ id = [string]$n; fileName = $name; size = [int64]$a.Size; contentType = $type; isInline = ($inline -and $isImage) }
    }
    ,$list
}
function Summary($it, $store, $withBody) {
    if (-not (IsProtectedClass $it)) { return SummaryOf $it $store $withBody $false }
    if (-not (IsUnlocked $it)) { return SummaryOf $it $store $withBody $true }
    # An unlocked mail is read like any other; a read that fails or finds no text ends as locked
    try {
        $r = SummaryOf $it $store $withBody $false
        if (-not ([string]$r.preview)) { throw 'no text' }
        return $r
    } catch { return SummaryOf $it $store $withBody $true }
}
function SummaryOf($it, $store, $withBody, $locked) {
    $class = [string]$it.MessageClass
    $secure = $class -like 'IPM.Note.SMIME*' -or $class -like 'IPM.Note.Secure*'
    $mid = ''
    try { $mid = [string]$it.PropertyAccessor.GetProperty($MSGID) } catch { }
    # A protected mail can lack both ids; 's:' keeps such mails apart and get reports them as needing the User
    $ref = if ($mid) { 'm:' + $mid } elseif ($it.EntryID) { 'e:' + $it.EntryID } elseif ($secure) { 's:' + (Key $it) } else { 'e:' }
    $parent = $null; try { $parent = $it.Parent } catch { }
    $parentId = if ($parent) { [string]$parent.EntryID } else { '' }
    $isSent = ($parentId -ne '') -and ($parentId -eq (FolderId $store 'sent'))
    $inboxId = FolderId $store 'inbox'
    $isDirectChild = $false
    if ($in.useCategories -and -not $isSent -and $parentId -ne '' -and $parentId -ne $inboxId) {
        try { $isDirectChild = ([string]$parent.Parent.EntryID -eq $inboxId) } catch { }
    }
    $folderScope = if ($isSent) { '@Sent' } elseif ($parentId -ne '' -and $parentId -eq $inboxId) { '@Inbox' } elseif ($in.useCategories -and -not $isDirectChild) { '@Inbox' } elseif ($in.useCategories -and -not [bool]$in.useFolders) { '@Inbox' } elseif ($parent) { [string]$parent.Name } else { '' }
    if ($in.useCategories) {
        $catScope = ''
        try { $catScope = FirstJarvisScope ([string]$it.Categories) } catch { }
        if ($catScope) { $folderScope = $catScope }
    }
    $when = $null
    $times = if ($isSent) { @('SentOn', 'ReceivedTime', 'CreationTime', 'LastModificationTime') } else { @('ReceivedTime', 'CreationTime', 'LastModificationTime') }
    foreach ($tn in $times) { try { $t = $it.$tn; if ($t -and $t.Year -gt 1900 -and $t.Year -lt 4000) { $when = $t; break } } catch { } }    # unset dates are null or year 4501
    $conv = ''; try { $conv = [string]$it.ConversationID } catch { }
    $o = [ordered]@{
        entryId = [string]$it.EntryID
        account = [string]$store.StoreID
        accountName = [string]$store.DisplayName
        id = $ref
        subject = [string]$it.Subject
        received = (Iso $when)
        conversationId = $conv
        scope = $folderScope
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
        attachments = @()
        meeting = $null
    }
    $kind = if ($class -like 'IPM.Schedule.Meeting.Request*') { 'request' } elseif ($class -like 'IPM.Schedule.Meeting.Canceled*') { 'cancellation' } else { '' }
    if ($kind) { $o.meeting = [pscustomobject]@{ kind = $kind; start = $null; end = $null; organizer = $null; responseStatus = $null } }
    if ($it.FlagStatus -eq 2) {
        $o.flag = 'open'
        try { if ($it.TaskDueDate.Year -lt 4000) { $o.dueDate = $it.TaskDueDate.ToString('yyyy-MM-dd') } } catch { }
    } elseif ($it.FlagStatus -eq 1) { $o.flag = 'complete' }
    if ($locked) { $o.status = 'needsUserInteraction'; return [pscustomobject]$o }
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
    if ($withBody) { $o.body = $text; $o.attachments = AttachmentInfos $it }
    if ($withBody -and $kind) {
        # false: reading never adds the meeting to the calendar; a failing or empty call leaves the fields null
        try {
            $ap = $it.GetAssociatedAppointment($false)
            if ($ap) {
                $m = $o.meeting
                $m.start = Iso $ap.Start; $m.end = Iso $ap.End
                $orgName = [string]$ap.Organizer
                $orgAddr = ''; try { $orgAddr = Smtp ($ap.GetOrganizer()) '' } catch { }
                if ($orgName -or $orgAddr) { $m.organizer = [pscustomobject]@{ name = $orgName; address = $orgAddr } }
                $m.responseStatus = switch ([int]$ap.ResponseStatus) { 0 { 'none' } 1 { 'organized' } 2 { 'tentative' } 3 { 'accepted' } 4 { 'declined' } 5 { 'notResponded' } default { $null } }
            }
        } catch { }
    }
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
    $useCat = [bool]$in.useCategories
    $useFld = if ($in.PSObject.Properties.Name -contains 'useFolders') { [bool]$in.useFolders } else { $true }
    $isActorScope = [bool]($in.scope -and $in.scope -ne '@Inbox' -and $in.scope -ne '@Sent')
    $listFolders = @()
    if ($useCat) {
        if ($in.scope -eq '@Sent') { $listFolders = @(FoldersIn $store '@Sent') }
        else { $listFolders = @(HierarchyFor $store $in.scope $useFld) }
    } else {
        if ($isActorScope) {
            $known = $false
            foreach ($f in $inbox.Folders) { if ($f.Name -eq $in.scope) { $known = $true } }
            if (-not $known) { continue }    # a scope without a folder lists nothing
        }
        $listFolders = @(FoldersIn $store $in.scope)
    }
    foreach ($folder in $listFolders) {
        $seen = @{}
        $field = if ($in.scope -eq '@Sent') { 'SentOn' } else { 'ReceivedTime' }    # sent mail is ordered by the time it was sent
        $isDirectMatch = $useFld -and $isActorScope -and ([string]$folder.Name -eq [string]$in.scope) -and ([string]$folder.Parent.EntryID -eq [string]$inbox.EntryID)
        $catFilter = if ($useCat -and $isActorScope -and -not $isDirectMatch) { CatLike $in.scope } else { '' }
        if ($in.openFlag) {
            # Open flags are never cut by limit, so they are read through a server-side restriction without scanning the folder
            $flagged = $folder.Items.Restrict('[FlagStatus] >= 2')    # '= 2' matches nothing on some stores
            foreach ($it in $flagged) {
                if (-not (IsMailClass $it.MessageClass)) { continue }
                if ($since -and $it.$field -lt $since) { continue }
                if ($useCat -and $in.scope -eq '@Inbox' -and (HasAnyJarvisCat ([string]$it.Categories))) { continue }
                if ($useCat -and $isActorScope) {
                    $sc = FirstJarvisScope ([string]$it.Categories)
                    if ($sc) { if ($sc -cne [string]$in.scope) { continue } }
                    elseif (-not $isDirectMatch) { continue }
                }
                $seen[(Key $it)] = $true
                $flaggedOut += Summary $it $store $false
            }
        }
        # Restricting to mail keeps non-mail items out of the folder counts the cutoff below relies on
        $items = @(); if ($in.unread) { $items = $folder.Items.Restrict('[UnRead] = true') } elseif (-not $filtered) { $items = $folder.Items }
        $sqlFilter = $MAILFILTER
        if ($catFilter) { $sqlFilter = '(' + $MAILFILTER + ' AND ' + $catFilter + ')' }
        if ($items.Count -gt 0) { $items = $items.Restrict('@SQL=' + $sqlFilter); }
        if ($items.Count -gt 0) {
            $items.Sort('[' + $field + ']', $true)
            $work += [pscustomobject]@{ Store = $store; Items = $items; Seen = $seen; Field = $field; DirectMatch = $isDirectMatch }
        }
    }
}
# The limit-th newest item of a folder bounds the cutoff: nothing older can be among the newest $limit overall
$cutoff = $null
foreach ($w in $work) {
    if ($w.Items.Count -lt $limit) { continue }
    $f = $w.Field
    $edge = $w.Items.Item($limit).$f
    if (-not $cutoff -or $edge -gt $cutoff) { $cutoff = $edge }
}
foreach ($w in $work) {
    $kept = 0
    $f = $w.Field
    foreach ($it in $w.Items) {
        if ($kept -ge $limit) { break }
        $time = $it.$f
        if ($since -and $time -lt $since) { break }
        if ($cutoff -and $time -lt $cutoff) { break }
        if ($w.Seen.Count -gt 0 -and $w.Seen.ContainsKey((Key $it))) { continue }
        if ([bool]$in.useCategories) {
            if ($in.scope -eq '@Inbox' -and (HasAnyJarvisCat ([string]$it.Categories))) { continue }
            if ($in.scope -and $in.scope -ne '@Inbox' -and $in.scope -ne '@Sent') {
                $sc = FirstJarvisScope ([string]$it.Categories)
                if ($sc) { if ($sc -cne [string]$in.scope) { continue } }
                elseif (-not $w.DirectMatch) { continue }
            }
        }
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
$store = StoreOf $in.account
$item = $null
if ($in.id.StartsWith('s:')) { throw 'PIM:needsUserInteraction' }
if ($in.id.StartsWith('e:')) {
    try { $item = $ns.GetItemFromID($in.id.Substring(2), $store.StoreID) } catch { throw 'PIM:staleRef' }
} elseif ($in.id.StartsWith('m:')) {
    $mid = $in.id.Substring(2).Replace("'", "''")
    if (-not (InboxOf $store)) { throw 'PIM:staleRef' }
    foreach ($folder in @(ScopeSet $store)) {
        $hit = $folder.Items.Find('@SQL="' + $MSGID + '" = ''' + $mid + '''')
        if ($hit) { $item = $hit; break }
    }
}
if (-not $item) { throw 'PIM:staleRef' }
if ((IsProtectedClass $item) -and -not (IsUnlocked $item)) { throw 'PIM:needsUserInteraction' }
$wasUnread = [bool]$item.UnRead
$result = Summary $item $store $true
if ([bool]$item.UnRead -ne $wasUnread) { $item.UnRead = $wasUnread; $item.Save() }    # reading must not mark the mail read
if ($result.status -ne 'ok') { throw 'PIM:needsUserInteraction' }
ConvertTo-Json -InputObject $result -Depth 6 -Compress
`;

const SEARCH_SCRIPT = `${PRELUDE}${ITEM_FIELDS}
$limit = [int]$in.limit
$since = if ($in.since) { [DateTime]::Parse($in.since) } else { $null }
$until = if ($in.until) { [DateTime]::Parse($in.until) } else { $null }
if ($until -and ([string]$in.until) -match '^\\d{4}-\\d{2}-\\d{2}$') { $until = $until.AddDays(1).AddTicks(-1) }    # a date without time covers the whole day
function DaslText($t) { ([string]$t).Replace("'", "''") }
function Has($hay, $needle) { ([string]$hay).IndexOf([string]$needle, [StringComparison]::OrdinalIgnoreCase) -ge 0 }
# The DASL filter narrows the candidates; % and _ keep their wildcard meaning there, so every candidate is re-checked as plain text below
$parts = @($MAILFILTER)
if ($in.subject) { $parts += '"urn:schemas:httpmail:subject" LIKE ''%' + (DaslText $in.subject) + '%''' }
# An address is stored as X.500 for Exchange-internal senders, so DASL cannot narrow by it; such terms are matched in the loop only
if ($in.sender -and ([string]$in.sender) -notmatch '@') { $s = DaslText $in.sender; $parts += '("urn:schemas:httpmail:fromname" LIKE ''%' + $s + '%'' OR "urn:schemas:httpmail:fromemail" LIKE ''%' + $s + '%'')' }
if ($in.query -and ([string]$in.query) -notmatch '@') { $q = DaslText $in.query; $parts += '("urn:schemas:httpmail:subject" LIKE ''%' + $q + '%'' OR "urn:schemas:httpmail:fromname" LIKE ''%' + $q + '%'' OR "urn:schemas:httpmail:fromemail" LIKE ''%' + $q + '%'')' }
$filter = '@SQL=' + ($parts -join ' AND ')
function SenderHas($it, $needle) {
    if ((Has $it.SenderName $needle) -or (Has $it.SenderEmailAddress $needle)) { return $true }
    $smtp = ''
    try { $smtp = Addr ([string]$it.SenderEmailAddress) { Smtp $it.Sender $it.SenderEmailAddress } } catch { }
    Has $smtp $needle
}
function Matches($it) {
    $subj = [string]$it.Subject
    if ($in.subject -and -not (Has $subj $in.subject)) { return $false }
    if ($in.sender -and -not (SenderHas $it $in.sender)) { return $false }
    if ($in.query -and -not ((Has $subj $in.query) -or (SenderHas $it $in.query))) { return $false }
    return $true
}
$cand = @()
foreach ($store in @(Stores $in.account)) {
    $useCat = [bool]$in.useCategories
    $useFld = if ($in.PSObject.Properties.Name -contains 'useFolders') { [bool]$in.useFolders } else { $true }
    $inbox = InboxOf $store
    $isActorScope = [bool]($in.scope -and $in.scope -ne '@Inbox' -and $in.scope -ne '@Sent')
    $folders = if ($useCat) {
        if ($in.scope -eq '@Sent') { @(FoldersIn $store '@Sent') }
        elseif ($in.scope) { @(HierarchyFor $store $in.scope $useFld) }
        else { @(ScopeSet $store) }
    } elseif ($in.scope) { @(FoldersIn $store $in.scope) } else { @(ScopeSet $store) }
    $sentId = FolderId $store 'sent'
    foreach ($folder in $folders) {
        $field = if ($sentId -ne '' -and [string]$folder.EntryID -eq $sentId) { 'SentOn' } else { 'ReceivedTime' }
        $isDirectMatch = $useFld -and $isActorScope -and $inbox -and ([string]$folder.Name -eq [string]$in.scope) -and ([string]$folder.Parent.EntryID -eq [string]$inbox.EntryID)
        $folderFilter = if ($useCat -and $isActorScope -and -not $isDirectMatch) { $filter + ' AND ' + (CatLike $in.scope) } else { $filter }
        $items = $folder.Items.Restrict($folderFilter)
        $items.Sort('[' + $field + ']', $true)
        $kept = 0
        foreach ($it in $items) {
            if ($kept -ge $limit) { break }
            $time = $it.$field
            if ($until -and $time -gt $until) { continue }
            if ($since -and $time -lt $since) { break }
            if (-not (Matches $it)) { continue }
            if ($useCat) {
                if ($in.scope -eq '@Inbox' -and (HasAnyJarvisCat ([string]$it.Categories))) { continue }
                if ($isActorScope) {
                    $sc = FirstJarvisScope ([string]$it.Categories)
                    if ($sc) { if ($sc -cne [string]$in.scope) { continue } }
                    elseif (-not $isDirectMatch) { continue }
                }
            }
            $cand += [pscustomobject]@{ Item = $it; Store = $store; Time = $time }
            $kept++
        }
    }
}
$out = @()
foreach ($c in @($cand | Sort-Object Time -Descending | Select-Object -First $limit)) { $out += Summary $c.Item $c.Store $false }
ConvertTo-Json -InputObject @($out) -Depth 6 -Compress
`;

// The thread script body follows the write helpers (resolving a ref and the sent-folder check); THREAD_SCRIPT joins them below.
const THREAD_BODY = `
$limit = [int]$in.limit
$start = $null
if ($in.id) {
    $store = StoreOf $in.account
    $start = Locate $store $in.id 'read'
} else {
    $store = if ($in.account) { StoreOf $in.account } else { $ns.DefaultStore }
    if (-not (InboxOf $store)) { throw 'PIM:notFound' }
    # A DASL Find on the binary conversation id never matches live, so the newest items of each folder are compared instead
    $cid = [string]$in.conversationId
    foreach ($folder in @(ScopeSet $store)) {
        $items = $folder.Items
        $items.Sort('[ReceivedTime]', $true)
        $n = 0
        foreach ($cand in $items) {
            if (++$n -gt 1500) { break }
            $c = ''
            try { $c = [string]$cand.ConversationID } catch { continue }
            if ($c -eq $cid) { $start = $cand; break }
        }
        if ($start) { break }
    }
    if (-not $start) { throw 'PIM:notFound' }
}
$convId = ''
try { $convId = [string]$start.ConversationID } catch { }
$conv = $null
if ($convId) { try { $conv = $start.GetConversation() } catch { } }
function TimeOf($it) {
    if ((IsSentItem $it $store) -and $it.SentOn.Year -gt 1900) { return $it.SentOn }
    return $it.ReceivedTime
}
$rows = @()
if ($conv) {
    $inSet = @{}
    foreach ($f in @(ScopeSet $store)) { $inSet[[string]$f.EntryID] = $true }
    $table = $conv.GetTable()
    while (-not $table.EndOfTable) {
        $row = $table.GetNextRow()
        $it = $null
        try { $it = $ns.GetItemFromID([string]$row['EntryID'], $store.StoreID) } catch { continue }
        if (-not $inSet.ContainsKey([string]$it.Parent.EntryID)) { continue }
        if (-not (IsMailClass $it.MessageClass)) { continue }
        $rows += [pscustomobject]@{ Item = $it; Time = (TimeOf $it) }
    }
}
if ($rows.Count -eq 0) { $rows = @([pscustomobject]@{ Item = $start; Time = (TimeOf $start) }) }
if (-not $conv) { $convId = '' }
$sorted = @($rows | Sort-Object Time)
$truncated = $false
if ($sorted.Count -gt $limit) { $truncated = $true; $sorted = @($sorted | Select-Object -Last $limit) }
$items = @()
foreach ($r in $sorted) {
    $it = $r.Item
    $sum = Summary $it $store $false
    if ($sum.status -eq 'ok' -and [bool]$it.UnRead -ne [bool]$sum.unread) { $it.UnRead = [bool]$sum.unread; $it.Save() }    # reading must not mark the mail read
    $items += $sum
}
ConvertTo-Json -InputObject ([pscustomobject]@{ conversationId = $convId; items = @($items); truncated = $truncated }) -Depth 7 -Compress
`;

const SCOPES_SCRIPT = `${PRELUDE}
$store = StoreOf $in.account
$inbox = InboxOf $store
if (-not $inbox) { throw 'PIM:notFound' }
$useCat = [bool]$in.useCategories
$useFld = if ($in.PSObject.Properties.Name -contains 'useFolders') { [bool]$in.useFolders } else { $true }
$names = @('@Inbox')
if (SentOf $store) { $names += '@Sent' }
$seen = @{ '@Inbox' = $true; '@Sent' = $true }
if ($useFld) {
    foreach ($f in $inbox.Folders) {
        $n = [string]$f.Name
        if ($n -and -not $seen.ContainsKey($n)) { $seen[$n] = $true; $names += $n }
    }
}
if ($useCat) {
    try {
        foreach ($c in $store.Categories) {
            $cn = [string]$c.Name
            if ($cn.StartsWith($CAT_PREFIX, [StringComparison]::Ordinal)) {
                $n = $cn.Substring($CAT_PREFIX.Length)
                if ($n -and -not $seen.ContainsKey($n)) { $seen[$n] = $true; $names += $n }
            }
        }
    } catch { }
}
ConvertTo-Json -InputObject @($names) -Compress
`;

const ACCOUNTS_SCRIPT = `${PRELUDE}
$list = @(foreach ($s in @(Stores $null)) { [pscustomobject]@{ id = [string]$s.StoreID; displayName = [string]$s.DisplayName } })
ConvertTo-Json -InputObject @($list) -Compress
`;

/**
 * Write scripts (DES_OLK_MAILWRITE). Every input arrives as JSON in $in, never in the script text.
 * Each change is made on a freshly opened item, saved and closed discarding, then read back and compared.
 */
const WRITE_HELPERS = `
function Protected($it) { IsProtectedClass $it }
function Fresh($entryId, $store) {
    if (-not $entryId) { throw 'PIM:staleRef' }
    try { $ns.GetItemFromID($entryId, $store.StoreID) } catch { throw 'PIM:staleRef' }
}
# Resolves the mail of a ref and refuses a protected mail before anything else touches it; mode 'read' lets an unlocked mail through,
# mode 'reveal' also a locked one when the input says unlock (DES_OLK_MAILWRITE)
function Locate($store, $id, $mode) {
    $item = $null
    if ($id.StartsWith('s:')) { throw 'PIM:needsUserInteraction' }
    if ($id.StartsWith('e:')) {
        $item = Fresh $id.Substring(2) $store
    } elseif ($id.StartsWith('m:')) {
        $mid = $id.Substring(2).Replace("'", "''")
        if (-not (InboxOf $store)) { throw 'PIM:staleRef' }
        foreach ($folder in @(ScopeSet $store)) {
            $hit = $folder.Items.Find('@SQL="' + $MSGID + '" = ''' + $mid + '''')
            if ($hit) { $item = $hit; break }
        }
    }
    if (-not $item) { throw 'PIM:staleRef' }
    if (Protected $item) {
        $pass = $false
        if ($mode -eq 'read') { $pass = IsUnlocked $item }
        elseif ($mode -eq 'reveal') { $pass = ([bool]$in.unlock) -or (IsUnlocked $item) }
        if (-not $pass) { throw 'PIM:needsUserInteraction' }
    }
    $item
}
# Adds the recipients of a draft and returns 'to' or 'cc' for the first list with an address Outlook does not resolve, else ''
function AddRecipients($draft, $to, $cc) {
    $added = @()
    if ($to) { foreach ($a in @($to)) { $r = $draft.Recipients.Add([string]$a); $r.Type = 1; $added += [pscustomobject]@{ R = $r; Part = 'to' } } }
    if ($cc) { foreach ($a in @($cc)) { $r = $draft.Recipients.Add([string]$a); $r.Type = 2; $added += [pscustomobject]@{ R = $r; Part = 'cc' } } }
    if ($added.Count -gt 0) { $null = $draft.Recipients.ResolveAll() }
    # ResolveAll alone leaves plain SMTP addresses unresolved on some profiles; Resolve() per recipient settles them
    foreach ($x in $added) { if (-not $x.R.Resolved -and -not $x.R.Resolve()) { return $x.Part } }
    ''
}
function RecipientsOf($item, $type) {
    $set = @()
    foreach ($r in $item.Recipients) { if ($r.Type -eq $type) { $set += ([string](RecipientSmtp $r)).ToLowerInvariant() } }
    $set
}
# True when the item has exactly the wanted addresses of that recipient type
function SameRecipients($item, $type, $want) {
    $have = @(RecipientsOf $item $type)
    $wanted = if ($want) { @($want) } else { @() }
    if ($have.Count -ne $wanted.Count) { return $false }
    foreach ($a in $wanted) { if ($have -notcontains ([string]$a).ToLowerInvariant()) { return $false } }
    $true
}
function HasRecipients($item, $type, $want) {
    if (-not $want) { return $true }
    $have = @(RecipientsOf $item $type)
    foreach ($a in @($want)) { if ($have -notcontains ([string]$a).ToLowerInvariant()) { return $false } }
    $true
}
function FlagName($status) { if ($status -eq 2) { 'open' } elseif ($status -eq 1) { 'complete' } else { 'none' } }
`;

const THREAD_SCRIPT = `${PRELUDE}${ITEM_FIELDS}${WRITE_HELPERS}${THREAD_BODY}`;

const PROPERTY_SCRIPT = `${PRELUDE}${ITEM_FIELDS}${WRITE_HELPERS}
$store = StoreOf $in.account
$found = Locate $store $in.id
if (IsSentItem $found $store) { throw 'PIM:unsupported' }    # sent mail is read-only
$entry = [string]$found.EntryID
$wasFlag = FlagName $found.FlagStatus
$it = Fresh $entry $store
$wasUnread = [bool]$it.UnRead
if ($in.op -eq 'setRead') {
    $it.UnRead = -not [bool]$in.read
} elseif ($in.flag -eq 'open') {
    $it.FlagStatus = 2
    if ($in.dueDate) {
        $due = [DateTime]::ParseExact([string]$in.dueDate, 'yyyy-MM-dd', [Globalization.CultureInfo]::InvariantCulture)
        $it.TaskStartDate = $due
        $it.TaskDueDate = $due
    }
} elseif ($in.flag -eq 'complete') {
    $it.FlagStatus = 1
} else {
    $it.ClearTaskFlag()
}
$it.Save()
$it.Close(1)
$back = Fresh $entry $store
# Flagging must not change the read state
if ($in.op -eq 'setFlag' -and [bool]$back.UnRead -ne $wasUnread) {
    $back.UnRead = $wasUnread
    $back.Save()
    $back.Close(1)
    $back = Fresh $entry $store
}
$sum = Summary $back $store $false
if ($in.op -eq 'setRead') {
    if ($sum.unread -ne (-not [bool]$in.read) -or $sum.flag -ne $wasFlag) { throw 'PIM:unavailable' }
} else {
    $want = if ($in.flag -eq 'clear') { 'none' } else { [string]$in.flag }
    if ($sum.flag -ne $want -or $sum.unread -ne $wasUnread) { throw 'PIM:unavailable' }
    if ($in.flag -eq 'open' -and $in.dueDate -and $sum.dueDate -ne [string]$in.dueDate) { throw 'PIM:unavailable' }
}
ConvertTo-Json -InputObject $sum -Depth 6 -Compress
`;

const ASSIGN_SCRIPT = `${PRELUDE}${ITEM_FIELDS}${WRITE_HELPERS}
$store = StoreOf $in.account
$found = Locate $store $in.id
if (IsSentItem $found $store) { throw 'PIM:unsupported' }    # sent mail is read-only
$inbox = InboxOf $store
if (-not $inbox) { throw 'PIM:staleRef' }
$useCat = [bool]$in.useCategories
$useFld = if ($in.PSObject.Properties.Name -contains 'useFolders') { [bool]$in.useFolders } else { $true }
$catName = $CAT_PREFIX + [string]$in.scope
$target = $null
if ($useFld) {
    try { $target = $inbox.Folders.Item([string]$in.scope) } catch { }
    if (-not $target) { throw 'PIM:notFound' }
}
if ($useCat -and -not (MasterHasCat $store $catName)) { throw 'PIM:notFound' }
$entry = [string]$found.EntryID
$fresh = Fresh $entry $store
if ($useCat) {
    $wantCats = SetJarvisCat ([string]$fresh.Categories) ([string]$in.scope)
    if ([string]$fresh.Categories -cne $wantCats) {
        $fresh.Categories = $wantCats
        $fresh.Save()
        $fresh.Close(1)
        $fresh = Fresh $entry $store
        if (-not (HasExactCat ([string]$fresh.Categories) ([string]$in.scope))) { throw 'PIM:unavailable' }
    }
}
if ($useFld) {
    if ([string]$fresh.Parent.EntryID -eq [string]$target.EntryID) {
        $back = $fresh
    } else {
        $moved = $null
        for ($try = 0; $try -lt 4; $try++) {
            try { $moved = $fresh.Move($target); break }
            catch {
                if (([string]$_.Exception.Message) -notmatch 'changed' -or $try -ge 3) { throw 'PIM:unavailable' }
                Start-Sleep -Milliseconds 500
                $fresh = Fresh $entry $store
            }
        }
        if (-not $moved) { throw 'PIM:unavailable' }
        # The move changes the EntryID: the new ref comes from the moved item
        $back = Fresh ([string]$moved.EntryID) $store
        if ([string]$back.Parent.EntryID -ne [string]$target.EntryID) { throw 'PIM:unavailable' }
    }
} else {
    $back = $fresh
}
ConvertTo-Json -InputObject (Summary $back $store $false) -Depth 6 -Compress
`;

const ENSURE_SCRIPT = `${PRELUDE}${WRITE_HELPERS}${SCOPE_WRITE_HELPERS}
$store = if ($in.account) { StoreOf $in.account } else { $ns.DefaultStore }
if (-not $store) { throw 'PIM:notFound' }
$inbox = InboxOf $store
if (-not $inbox) { throw 'PIM:notFound' }
$useCat = [bool]$in.useCategories
$useFld = if ($in.PSObject.Properties.Name -contains 'useFolders') { [bool]$in.useFolders } else { $true }
$folderExists = $true; $folderCreated = $false
if ($useFld) {
    $existing = $null
    try { $existing = $inbox.Folders.Item([string]$in.scope) } catch { }
    $folderExists = [bool]$existing
    if (-not $folderExists -and -not [bool]$in.dryRun) {
        $null = $inbox.Folders.Add([string]$in.scope, 6)    # olFolderInbox: a folder for mail items
        $check = $null
        try { $check = $inbox.Folders.Item([string]$in.scope) } catch { }
        if (-not $check) { throw 'PIM:unavailable' }
        $folderCreated = $true
    }
}
$catExists = $true; $catCreated = $false
if ($useCat) {
    $res = MasterEnsureCat $store ($CAT_PREFIX + [string]$in.scope) ([bool]$in.dryRun)
    $catExists = [bool]$res.exists
    $catCreated = [bool]$res.created
}
$exists = $folderExists -and $catExists
$created = $folderCreated -or $catCreated
ConvertTo-Json -InputObject ([pscustomobject]@{ account = [string]$store.StoreID; scope = [string]$in.scope; exists = $exists; created = $created }) -Compress
`;

export const SCOPE_SYNC_STEP_SCRIPT = `${PRELUDE}${WRITE_HELPERS}${SCOPE_SYNC_STEP_BODY}`;
export const SCOPE_AUDIT_STEP_SCRIPT = `${PRELUDE}${SCOPE_AUDIT_STEP_BODY}`;

// Puts the reply text into the draft. In an HTML draft it fills the empty cursor paragraph of the new reply, so it
// gets the User's reply font; signature and quoted original stay as they are.
export const REPLY_TEXT_FUNCTION = `
function SetReplyText($draft, $text) {
    $html = ''
    if ([int]$draft.BodyFormat -eq 2) { $html = [string]$draft.HTMLBody }
    $body = [regex]::Match($html, '(?i)<body\\b[^>]*>')
    if (-not $body.Success) {
        $nl = [Environment]::NewLine
        $draft.Body = $text + $nl + $nl + [string]$draft.Body
        return
    }
    $encoded = [System.Net.WebUtility]::HtmlEncode(($text -replace '\\r\\n?', [string][char]10))
    $encoded = $encoded -replace '\\t', '    ' -replace '(?m)^ ', '&#160;' -replace '  ', ' &#160;' -replace '\\n', '<br>'
    $gap = [regex]::Match($html, '(?is)<body\\b[^>]*>\\s*(?:<div\\b[^>]*>\\s*)?<p\\b[^>]*>(?:\\s*<(?:a|span)\\b[^>]*>)*\\s*(?<gap><o:p>(?:&nbsp;|\\s|\\u00a0)*</o:p>)').Groups['gap']
    if ($gap.Success) {
        $draft.HTMLBody = $html.Substring(0, $gap.Index) + $encoded + '<o:p></o:p>' + $html.Substring($gap.Index + $gap.Length)
    } else {
        $at = $body.Index + $body.Length
        $draft.HTMLBody = $html.Substring(0, $at) + '<div>' + $encoded + '</div><br>' + $html.Substring($at)
    }
}
`;

const REPLY_SCRIPT = `${PRELUDE}${ITEM_FIELDS}${WRITE_HELPERS}
${REPLY_TEXT_FUNCTION}
$store = StoreOf $in.account
$found = Locate $store $in.id
$entry = [string]$found.EntryID
$wasUnread = [bool]$found.UnRead
$fresh = Fresh $entry $store
$draft = if ([bool]$in.replyAll) { $fresh.ReplyAll() } else { $fresh.Reply() }
$bad = AddRecipients $draft $null $in.cc
if ($bad) { $draft.Close(1); ConvertTo-Json -InputObject ([pscustomobject]@{ unresolved = $bad }) -Compress; return }
SetReplyText $draft ([string]$in.body)
$draft.Save()
$draftEntry = [string]$draft.EntryID
$draft.Close(1)
# The original keeps its read state
$orig = Fresh $entry $store
if ([bool]$orig.UnRead -ne $wasUnread) { $orig.UnRead = $wasUnread; $orig.Save(); $orig.Close(1) }
$back = Fresh $draftEntry $store
$norm = { param($t) ([string]$t -replace '\\s+', ' ').Trim() }
if ($back.Sent -or -not (& $norm $back.Body).Contains((& $norm $in.body))) { throw 'PIM:unavailable' }
if (-not (HasRecipients $back 2 $in.cc)) { throw 'PIM:unavailable' }
ConvertTo-Json -InputObject (Summary $back $store $false) -Depth 6 -Compress
`;

const FORWARD_SCRIPT = `${PRELUDE}${ITEM_FIELDS}${WRITE_HELPERS}
$store = StoreOf $in.account
$found = Locate $store $in.id
$entry = [string]$found.EntryID
$wasUnread = [bool]$found.UnRead
$attachments = [int]$found.Attachments.Count
$fresh = Fresh $entry $store
$draft = $fresh.Forward()
$bad = AddRecipients $draft $in.to $in.cc
if ($bad) { $draft.Close(1); ConvertTo-Json -InputObject ([pscustomobject]@{ unresolved = $bad }) -Compress; return }
if ($in.body) {
    $nl = [Environment]::NewLine
    $draft.Body = [string]$in.body + $nl + $nl + [string]$draft.Body
}
$draft.Save()
$draftEntry = [string]$draft.EntryID
$draft.Close(1)
# The original keeps its read state
$orig = Fresh $entry $store
if ([bool]$orig.UnRead -ne $wasUnread) { $orig.UnRead = $wasUnread; $orig.Save(); $orig.Close(1) }
$back = Fresh $draftEntry $store
if ($back.Sent -or [int]$back.Attachments.Count -ne $attachments) { throw 'PIM:unavailable' }
if (-not (SameRecipients $back 1 $in.to) -or -not (SameRecipients $back 2 $in.cc)) { throw 'PIM:unavailable' }
ConvertTo-Json -InputObject (Summary $back $store $false) -Depth 6 -Compress
`;

const REVEAL_SCRIPT = `${PRELUDE}${WRITE_HELPERS}
$store = StoreOf $in.account
$found = Locate $store $in.id 'reveal'
$wasUnread = [bool]$found.UnRead
$found.Display()
if ($wasUnread) {
    $again = Fresh $found.EntryID $store
    if (-not [bool]$again.UnRead) { $again.UnRead = $true; $again.Save() }    # Display marks the mail read; the inspector must stay open
}
ConvertTo-Json -InputObject ([pscustomobject]@{ revealed = $true }) -Compress
`;
const SAVE_ATTACHMENT_SCRIPT = `${PRELUDE}${ITEM_FIELDS}${WRITE_HELPERS}
$RUN_CODE = @(${RUN_CODE_EXTENSIONS.map(ext => `'${ext}'`).join(',')})
function SafeName($raw, $isMail) {
    $n = [string]$raw
    $n = @($n -split '[\\\\/]')[-1]
    $n = [regex]::Replace([string]$n, '[\\x00-\\x1f<>:"/\\\\|?*]', '_')
    $n = $n.TrimEnd('.', ' ')
    if (-not $n) { $n = 'attachment' }
    $dot = $n.LastIndexOf('.')
    if ($dot -gt 0) { $stem = $n.Substring(0, $dot); $ext = $n.Substring($dot) } else { $stem = $n; $ext = '' }
    if ($isMail -and $ext -ne '.msg') { $stem = $n; $ext = '.msg' }
    if ($ext.Length -gt 20) { $ext = $ext.Substring(0, 20) }
    if ($stem -match '^(?i:CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])$') { $stem = '_' + $stem }
    if ($stem.Length + $ext.Length -gt 120) { $stem = $stem.Substring(0, 120 - $ext.Length) }
    @($stem, $ext)
}
$dir = [string]$in.directory
if (-not [IO.Path]::IsPathRooted($dir) -or -not (Test-Path -LiteralPath $dir -PathType Container)) { throw 'PIM:unavailable' }
$store = StoreOf $in.account
$found = Locate $store $in.id
$entry = [string]$found.EntryID
$it = Fresh $entry $store
$wasUnread = [bool]$it.UnRead
$idx = 0
if (-not [int]::TryParse([string]$in.attachmentId, [ref]$idx) -or $idx -lt 1 -or $idx -gt $it.Attachments.Count) { throw 'PIM:notFound' }
$att = $it.Attachments.Item($idx)
$type = [int]$att.Type
if ($type -eq 4 -or $type -eq 6) { throw 'PIM:unsupported' }
if ([int64]$att.Size -gt [int64]$in.maxBytes) { throw 'PIM:unsupported' }
$rawName = [string]$att.FileName
if (-not $rawName) { $rawName = [string]$att.DisplayName }
$parts = SafeName $rawName ($type -eq 5)
$stem = [string]$parts[0]; $ext = [string]$parts[1]
if ($RUN_CODE -contains $ext.ToLowerInvariant()) { throw 'PIM:unsupported' }
$name = $stem + $ext
$target = Join-Path $dir $name
$k = 2
while (Test-Path -LiteralPath $target) { $name = $stem + ' (' + $k + ')' + $ext; $target = Join-Path $dir $name; $k++ }
$att.SaveAsFile($target)
if (-not (Test-Path -LiteralPath $target -PathType Leaf)) { throw 'PIM:unavailable' }
$size = (Get-Item -LiteralPath $target).Length
$contentType = ContentTypeOf $att $name
$it.Close(1)
if ($wasUnread) {
    $again = Fresh $entry $store
    if (-not [bool]$again.UnRead) { $again.UnRead = $true; $again.Save(); $again.Close(1) }
}
ConvertTo-Json -InputObject ([pscustomobject]@{ path = [string]$target; fileName = $name; size = [int64]$size; contentType = $contentType }) -Compress
`;

interface RawAddress { name?: string; address?: string }
interface RawAttachment { id: string; fileName: string; size: number; contentType?: string | null; isInline: boolean }
interface RawMail {
    account: string; accountName: string; id: string; subject: string; received: string; unread: boolean;
    flag: 'none' | 'open' | 'complete'; dueDate: string | null; status: 'ok' | 'needsUserInteraction';
    preview: string; body: string; from: RawAddress | null; to: unknown; cc: unknown; recipientsTruncated?: boolean;
    attachments?: unknown; conversationId?: string; scope?: string; meeting?: RawMeeting | null;
}
interface RawMeeting {
    kind: 'request' | 'cancellation'; start?: string | null; end?: string | null;
    organizer?: RawAddress | null; responseStatus?: MailMeeting['responseStatus'];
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

function toAttachment(raw: RawAttachment): MailAttachment {
    return {
        id: String(raw.id), fileName: raw.fileName ?? '', size: Number(raw.size) || 0,
        ...(raw.contentType ? { contentType: raw.contentType } : {}),
        isInline: raw.isInline === true,
    };
}

function toMeeting(raw: RawMeeting): MailMeeting {
    return {
        kind: raw.kind,
        start: raw.start || null,
        end: raw.end || null,
        organizer: raw.organizer ? address(raw.organizer) : null,
        responseStatus: raw.responseStatus ?? null,
    };
}

function toSummary(raw: RawMail, handles: EntryHandles): MailSummary {
    const secure = raw.status === 'needsUserInteraction';
    return {
        ref: { provider: PROVIDER_ID, account: accountHandle(raw.account), id: handles.mint(raw.id) },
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
        ...(raw.conversationId ? { conversationId: raw.conversationId } : {}),
        ...(raw.scope ? { scope: raw.scope } : {}),
        ...(raw.meeting ? { meeting: toMeeting(raw.meeting) } : {}),
    };
}

export class OutlookMailFacet {
    private readonly handles = new EntryHandles();

    mintEntryHandle(entryId: string): string {
        return this.handles.mint(`e:${entryId}`);
    }

    constructor(
        private readonly log: Log,
        private readonly worker: ComWorker = new ComWorker(log),
        private readonly getScopeMode: () => ScopeMode = () => DEFAULT_SCOPE_MODE,
    ) {}

    private modeInput(): { useFolders: boolean; useCategories: boolean } {
        const mode = this.getScopeMode();
        return { useFolders: mode.folders, useCategories: mode.categories };
    }

    private async run(script: string, input: object, options: CallOptions | undefined, minTimeout = 0): Promise<unknown> {
        const stdout = await this.worker.request(script, input, {
            background: options?.background === true, minTimeoutMs: minTimeout,
        });
        return parse(stdout);
    }

    private summary(raw: unknown): MailSummary { return toSummary(raw as RawMail, this.handles); }

    /** The ref as the scripts take it: the fallback handle is turned back into its EntryID. */
    private refInput(ref: ItemRef): { account: string; id: string } {
        return { account: ref.account, id: this.handles.resolve(ref.id) };
    }

    async accounts(options?: CallOptions): Promise<PimAccount[]> {
        return asArray<PimAccount>(await this.run(ACCOUNTS_SCRIPT, {}, options))
            .map(account => ({ ...account, id: accountHandle(account.id) }));
    }

    async listMessages(query: MailQuery, options?: CallOptions): Promise<MailSummary[]> {
        const raw = asArray<RawMail>(await this.run(LIST_SCRIPT, { ...query, ...this.modeInput() }, options));
        const mails = raw.map(item => this.summary(item));
        // Open flags first by due date, then the rest newest first (DES_PIM_MAILTOOL order, applied per provider).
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
        const raw = await this.run(GET_SCRIPT, { ...this.refInput(ref), ...this.modeInput() }, options) as RawMail;
        const ok = raw.status === 'ok';
        return {
            ...this.summary(raw), body: ok ? raw.body ?? '' : '',
            attachments: ok ? asArray<RawAttachment>(raw.attachments).map(toAttachment) : [],
        };
    }

    async searchMessages(query: MailSearchQuery, options?: CallOptions): Promise<MailSummary[]> {
        const raw = asArray<RawMail>(await this.runDiscovery('search', SEARCH_SCRIPT, { ...query, ...this.modeInput() }, options));
        return raw.map(item => this.summary(item))
            .sort((a, b) => Date.parse(b.received) - Date.parse(a.received))
            .slice(0, query.limit);
    }

    async getThread(query: ThreadQuery, options?: CallOptions): Promise<MailThread> {
        const input = query.ref
            ? { ...this.refInput(query.ref), limit: query.limit, ...this.modeInput() }
            : { conversationId: query.conversationId, limit: query.limit, ...(query.account !== undefined && { account: query.account }), ...this.modeInput() };
        const raw = await this.runDiscovery('thread', THREAD_SCRIPT, input, options) as
            { conversationId?: string; items?: unknown; truncated?: boolean };
        return {
            conversationId: raw.conversationId ?? '',
            items: asArray<RawMail>(raw.items).map(item => this.summary(item)),
            truncated: raw.truncated === true,
        };
    }

    private async runDiscovery(operation: string, script: string, input: object, options: CallOptions | undefined): Promise<unknown> {
        const started = Date.now();
        try {
            const result = await this.run(script, input, options, DISCOVERY_TIMEOUT_MS);
            this.log.debug?.(`[Outlook] mail.${operation} ok in ${Date.now() - started} ms`);
            return result;
        } catch (err) {
            this.log.debug?.(`[Outlook] mail.${operation} ${err instanceof PimError ? err.code : 'error'} after ${Date.now() - started} ms`);
            throw err;
        }
    }

    async saveAttachment(ref: ItemRef, params: SaveAttachmentParams, options?: CallOptions): Promise<SavedAttachment> {
        const raw = await this.runWrite(
            'saveAttachment', SAVE_ATTACHMENT_SCRIPT,
            { ...this.refInput(ref), attachmentId: params.attachmentId, directory: params.directory, maxBytes: params.maxBytes },
            options, SAVE_TIMEOUT_MS,
        ) as SavedAttachment;
        return {
            path: raw.path, fileName: raw.fileName, size: raw.size,
            ...(raw.contentType ? { contentType: raw.contentType } : {}),
        };
    }

    async listScopes(account: string, options?: CallOptions): Promise<MailScopeInfo[]> {
        const names = asArray<string>(await this.run(SCOPES_SCRIPT, { account, ...this.modeInput() }, options));
        return names.map(scope => ({ account, scope }));
    }

    private async runWrite(operation: string, script: string, input: object, options: CallOptions | undefined, minTimeout = 0): Promise<unknown> {
        const started = Date.now();
        try {
            const result = await this.run(script, input, options, minTimeout);
            this.log.debug?.(`[Outlook] mail.${operation} ok in ${Date.now() - started} ms`);
            return result;
        } catch (err) {
            const code = err instanceof PimError ? err.code : 'error';
            this.log.debug?.(`[Outlook] mail.${operation} ${code} after ${Date.now() - started} ms`);
            if (err instanceof PimError && err.code === 'timeout') {
                throw new PimError('timeout', `${err.message}; the change may have been applied`);
            }
            throw err;
        }
    }

    async setRead(ref: ItemRef, read: boolean, options?: CallOptions): Promise<MailSummary> {
        const raw = await this.runWrite('setRead', PROPERTY_SCRIPT, { op: 'setRead', ...this.refInput(ref), read, ...this.modeInput() }, options);
        return this.summary(raw);
    }

    async setFlag(ref: ItemRef, flag: MailFlagChange, options?: CallOptions): Promise<MailSummary> {
        const input = {
            op: 'setFlag', ...this.refInput(ref), flag: flag.state,
            ...(flag.state === 'open' && flag.dueDate !== undefined && { dueDate: flag.dueDate }),
            ...this.modeInput(),
        };
        return this.summary(await this.runWrite('setFlag', PROPERTY_SCRIPT, input, options));
    }

    async assignScope(ref: ItemRef, scope: string, options?: CallOptions): Promise<MailSummary> {
        if (scope.startsWith('@')) { throw new PimError('unsupported', 'a mail cannot be assigned to a reserved scope such as @Inbox or @Sent'); }
        const mode = this.getScopeMode();
        if (mode.categories) { assertCategorySafeScope(scope); }
        const raw = await this.runWrite('assignScope', ASSIGN_SCRIPT, { ...this.refInput(ref), scope, useFolders: mode.folders, useCategories: mode.categories }, options);
        return this.summary(raw);
    }

    async ensureScope(scope: string, params?: EnsureScopeParams, options?: CallOptions): Promise<EnsureScopeResult> {
        if (scope === '' || scope.startsWith('@') || /[\\/]/.test(scope)) {
            throw new PimError('unsupported', 'a scope name must be an Actor name without @ prefix or path separator');
        }
        const mode = this.getScopeMode();
        if (mode.categories) { assertCategorySafeScope(scope); }
        const raw = await this.runWrite(
            'ensureScope', ENSURE_SCRIPT,
            { scope, ...(params?.account !== undefined && { account: params.account }), dryRun: params?.dryRun === true, useFolders: mode.folders, useCategories: mode.categories },
            options,
        ) as EnsureScopeResult;
        return { account: accountHandle(raw.account), scope: raw.scope, exists: raw.exists === true, created: raw.created === true };
    }

    async createReplyDraft(ref: ItemRef, params: ReplyDraftParams, options?: CallOptions): Promise<MailSummary> {
        const input = { ...this.refInput(ref), body: params.body, replyAll: params.replyAll === true, ...(params.cc !== undefined && { cc: params.cc }), ...this.modeInput() };
        return this.draft(await this.runWrite('createReplyDraft', REPLY_SCRIPT, input, options));
    }

    async createForwardDraft(ref: ItemRef, params: ForwardDraftParams, options?: CallOptions): Promise<MailSummary> {
        const input = {
            ...this.refInput(ref), to: params.to,
            ...(params.cc !== undefined && { cc: params.cc }), ...(params.body !== undefined && { body: params.body }),
            ...this.modeInput(),
        };
        return this.draft(await this.runWrite('createForwardDraft', FORWARD_SCRIPT, input, options));
    }

    /** A draft whose recipient Outlook could not resolve was discarded by the script: no address in the message. */
    private draft(raw: unknown): MailSummary {
        const unresolved = (raw as { unresolved?: string }).unresolved;
        if (unresolved) { throw new PimError('unsupported', `a recipient in ${unresolved} could not be resolved; no draft was saved`); }
        return this.summary(raw);
    }

    async reveal(ref: ItemRef, params?: RevealParams, options?: CallOptions): Promise<void> {
        const unlock = params?.unlock === true;
        try {
            await this.runWrite('reveal', REVEAL_SCRIPT, { ...this.refInput(ref), unlock }, options);
        } catch (err) {
            if (unlock && err instanceof PimError && err.code === 'timeout') {
                throw new PimError('timeout', `${err.message}; the unlock dialog may still be open in Outlook`);
            }
            throw err;
        }
    }
}