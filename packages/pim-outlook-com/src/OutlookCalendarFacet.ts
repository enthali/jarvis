// Implementation: SPEC_OLK_CALENDAR
// Requirements: REQ_OLK_CALENDAR, REQ_PIM_CALENDAR

import type {
    CallOptions, CalendarAttendee, CalendarEvent, CalendarEventCreateInput, CalendarEventDetail,
    CalendarEventList, CalendarEventsQuery, CalendarEventUpdatePatch, CalendarFacet, CalendarInfo,
    CalendarMeetingStatus, CalendarParticipantResolution, CalendarTimeZoneInfo, CalendarWaitingItem,
    CalendarWriteOptions, ItemRef,
} from 'jarvis-pim';
import { ComWorker, PimError, type Log } from './ComRunner';
import { COMMON_SCRIPT } from './ComScriptCommon';
import { accountHandle, CalendarHandles } from './Handles';
import { PROVIDER_ID } from './OutlookMailFacet';
import { CATEGORY_PREFIX } from './OutlookScopeSync';

/** Same value as CALENDAR_FETCH_CAP of `jarvis-pim` (external, so not importable at runtime). */
const FETCH_CAP = 500;
const BODY_MAX = 20_000;
const LIST_TIMEOUT_MS = 60_000;

/**
 * Read-only scripts (SPEC_OLK_CALENDAR): nothing here saves, sends, deletes, moves, answers or copies an item, and no
 * item property is assigned. Every input arrives as JSON in `$in`, never in the script text.
 */
const CALENDAR_HELPERS = `
$CAP = ${FETCH_CAP}
$inv = [Globalization.CultureInfo]::InvariantCulture
function ToDate($v) {
    if ($v -is [datetime]) { return $v }
    [DateTimeOffset]::Parse([string]$v, $inv).LocalDateTime
}
function UtcStamp($d) { ([datetime]$d).ToUniversalTime().ToString("yyyy-MM-dd'T'HH:mm:ss'Z'", $inv) }
function DayOf($d) { ([datetime]$d).ToString('yyyy-MM-dd', $inv) }
# Local time with the offset valid at that instant, so a daylight-saving change gives two offsets
function LocalIso($d) {
    $dt = [datetime]$d
    $off = [TimeZoneInfo]::Local.GetUtcOffset($dt)
    $sign = if ($off.Ticks -lt 0) { '-' } else { '+' }
    $dt.ToString('yyyy-MM-ddTHH:mm:ss', $inv) + $sign + $off.ToString('hh\\:mm')
}
# The default calendar of the store and its direct child folders that hold appointments
function CalendarsOf($store) {
    $def = $null
    try { $def = $store.GetDefaultFolder(9) } catch { }
    if (-not $def) { return }
    [pscustomobject]@{ name = '@Default'; folder = $def; isDefault = $true }
    try { foreach ($f in $def.Folders) { if ([int]$f.DefaultItemType -eq 1) { [pscustomobject]@{ name = [string]$f.Name; folder = $f; isDefault = $false } } } } catch { }
}
# The first category starting with CATEGORY_PREFIX gives the Actor scope X (list separator of the culture, and a comma)
function ScopeOf($it) {
    $cats = ''
    try { $cats = [string]$it.Categories } catch { }
    if (-not $cats) { return $null }
    $sep = [Globalization.CultureInfo]::CurrentCulture.TextInfo.ListSeparator.Trim()
    $pattern = if ($sep -and $sep -ne ',') { [regex]::Escape($sep) + '|,' } else { ',' }
    foreach ($c in [regex]::Split($cats, $pattern)) {
        $t = $c.Trim()
        if ($t.StartsWith('${CATEGORY_PREFIX.replace(/'/g, "''")}', [StringComparison]::Ordinal)) {
            $rest = $t.Substring(${CATEGORY_PREFIX.length}).Trim()
            if ($rest) { return $rest }
        }
    }
    return $null
}
function CategoriesOf($it) {
    $cats = ''
    try { $cats = [string]$it.Categories } catch { }
    if (-not $cats) { return @() }
    $sep = [Globalization.CultureInfo]::CurrentCulture.TextInfo.ListSeparator.Trim()
    $pattern = if ($sep -and $sep -ne ',') { [regex]::Escape($sep) + '|,|;' } else { '[,;]' }
    @([regex]::Split($cats, $pattern) | ForEach-Object { $_.Trim() } | Where-Object { $_ -ne '' })
}
function AttendeesOf($it) {
    $names = New-Object System.Collections.ArrayList
    foreach ($prop in @('RequiredAttendees', 'OptionalAttendees')) {
        $raw = ''
        try { $raw = [string]$it.$prop } catch { }
        if (-not $raw) { continue }
        foreach ($part in ($raw -split ';')) {
            $t = $part.Trim()
            if ($t) {
                [void]$names.Add($t)
                if ($names.Count -ge 10) { return @($names) }
            }
        }
    }
    @($names)
}
function IsOnlineLocation($loc) {
    if (-not $loc) { return $false }
    $text = [string]$loc
    return ($text -match '(?i)(https?://|teams|zoom|webex|\bmeet\b|skype)')
}
function HasOtherParticipants($it) {
    $ms = 0
    try { $ms = [int]$it.MeetingStatus } catch { }
    if ($ms -ne 0) { return $true }
    $rc = 0
    try { $rc = [int]$it.Recipients.Count } catch { return $false }
    if ($rc -eq 0) { return $false }
    if ($rc -gt 1) { return $true }
    $orgName = ''
    try { $orgName = ([string]$it.Organizer).Trim() } catch { }
    $orgAddr = ''
    try { $orgAddr = (Smtp ($it.GetOrganizer()) '').Trim() } catch { }
    foreach ($r in $it.Recipients) {
        $rName = ''
        try { $rName = ([string]$r.Name).Trim() } catch { }
        $rAddr = ''
        try { $rAddr = (RecipientSmtp $r).Trim() } catch { }
        $sameAddr = $orgAddr -and $rAddr -and ($rAddr -ieq $orgAddr)
        $sameName = $orgName -and $rName -and ($rName -ieq $orgName)
        if (-not $sameAddr -and -not $sameName) { return $true }
    }
    return $false
}
function EventOf($it, $store, $calName) {
    $st = [datetime]$it.Start
    $en = [datetime]$it.End
    $allDay = [bool]$it.AllDayEvent
    $from = if ($allDay) { DayOf $st } else { LocalIso $st }
    $until = if ($allDay) { DayOf $en } else { LocalIso $en }
    $cats = @(); try { $cats = @(CategoriesOf $it) } catch { }
    $hasAtt = $false; try { $hasAtt = ($it.Attachments.Count -gt 0) } catch { }
    $atts = @(); try { $atts = @(AttendeesOf $it) } catch { }
    $loc = [string]$it.Location
    $online = $false; try { $online = (IsOnlineLocation $loc) } catch { }
    $rem = $null; try { if ([bool]$it.ReminderSet) { $rem = [int]$it.ReminderMinutesBeforeStart } } catch { }
    $ms = 0; try { $ms = [int]$it.MeetingStatus } catch { }
    $hasParts = $false; try { $hasParts = [bool](HasOtherParticipants $it) } catch { }
    $mod = ''; try { $mod = UtcStamp $it.LastModificationTime } catch { }
    $stz = $null; $etz = $null; $swall = $null; $ewall = $null
    if (-not $allDay) {
        try { $stz = [string]$it.StartTimeZone.ID } catch { }
        try { $etz = [string]$it.EndTimeZone.ID } catch { }
        try { $swall = ([datetime]$it.StartInStartTimeZone).ToString('yyyy-MM-ddTHH:mm:ss', $inv) } catch { }
        try { $ewall = ([datetime]$it.EndInEndTimeZone).ToString('yyyy-MM-ddTHH:mm:ss', $inv) } catch { }
    }
    [pscustomobject]@{
        entryId = [string]$it.EntryID
        account = [string]$store.StoreID
        calendar = [string]$calName
        startUtc = (UtcStamp $st)
        subject = [string]$it.Subject
        location = $loc
        start = $from
        end = $until
        allDay = $allDay
        organizer = [string]$it.Organizer
        recurring = ([int]$it.RecurrenceState -ne 0)
        busyStatus = [int]$it.BusyStatus
        responseStatus = [int]$it.ResponseStatus
        sensitivity = [int]$it.Sensitivity
        scope = (ScopeOf $it)
        categories = @($cats)
        hasAttachments = [bool]$hasAtt
        attendees = @($atts)
        onlineMeeting = [bool]$online
        reminderMinutes = $rem
        meetingStatus = $ms
        hasParticipants = [bool]$hasParts
        lastModified = $mod
        startTimeZone = $stz
        endTimeZone = $etz
        startInStartTimeZone = $swall
        endInEndTimeZone = $ewall
    }
}
`;

const CALENDARS_SCRIPT = `${COMMON_SCRIPT}${CALENDAR_HELPERS}
if ($in.account) { $null = StoreOf $in.account }
$list = New-Object System.Collections.ArrayList
foreach ($s in $ns.Stores) {
    if ($in.account -and -not (IsStore $s $in.account)) { continue }
    foreach ($c in @(CalendarsOf $s)) {
        [void]$list.Add([pscustomobject]@{ account = [string]$s.StoreID; calendar = [string]$c.name; isDefault = [bool]$c.isDefault })
    }
}
ConvertTo-Json -InputObject @($list) -Compress
`;

/** Sort, IncludeRecurrences, then Restrict, in this order; enumerated without .Count, which is unbounded for a series without end. */
const LIST_SCRIPT = `${COMMON_SCRIPT}${CALENDAR_HELPERS}
$from = ToDate $in.from
$to = ToDate $in.to
$minute = 600000000
$lower = [datetime]::new($from.Ticks - ($from.Ticks % $minute), $from.Kind)
$upperTicks = $to.Ticks - ($to.Ticks % $minute)
if ($to.Ticks % $minute) { $upperTicks += $minute }
$upper = [datetime]::new($upperTicks, $to.Kind)
$cur = [Globalization.CultureInfo]::CurrentCulture
$filter = "[Start] < '" + $upper.ToString('g', $cur) + "' AND [End] > '" + $lower.ToString('g', $cur) + "'"
if ($in.account) { $null = StoreOf $in.account }
$acc = New-Object System.Collections.ArrayList
$more = $false
$folders = 0
foreach ($s in $ns.Stores) {
    if ($in.account -and -not (IsStore $s $in.account)) { continue }
    foreach ($c in @(CalendarsOf $s)) {
        if ($in.calendar -and ([string]$c.name -ne [string]$in.calendar)) { continue }
        $folders++
        $items = $c.folder.Items
        $items.Sort('[Start]')
        $items.IncludeRecurrences = $true
        $found = $items.Restrict($filter)
        $taken = 0
        $it = $found.GetFirst()
        while ($null -ne $it) {
            $keep = $false
            try {
                $st = [datetime]$it.Start
                $en = [datetime]$it.End
                $keep = if ($en -gt $st) { ($st -lt $to) -and ($en -gt $from) } else { ($st -ge $from) -and ($st -lt $to) }
            } catch { }
            if ($keep) {
                [void]$acc.Add((EventOf $it $s $c.name))
                $taken++
                if ($taken -gt $CAP) { $more = $true; break }
            }
            $it = $found.GetNext()
        }
    }
}
ConvertTo-Json -InputObject ([pscustomobject]@{ items = @($acc); truncated = $more; folders = $folders }) -Depth 4 -Compress
`;

/** A series master is read through its recurrence pattern; any other item must carry the stored start. */
const RESOLVE_HELPERS = `
function ResolveEvent($store, $entryId, $startText) {
    $item = $null
    try { $item = $ns.GetItemFromID([string]$entryId, [string]$store.StoreID) } catch { throw 'PIM:staleRef' }
    if (-not $item) { throw 'PIM:staleRef' }
    if (([string]$item.MessageClass) -notlike 'IPM.Appointment*') { throw 'PIM:notFound' }
    $want = ToDate $startText
    if ([int]$item.RecurrenceState -eq 1) {
        $occ = $null
        try { $occ = $item.GetRecurrencePattern().GetOccurrence($want) } catch { throw 'PIM:staleRef' }
        if (-not $occ) { throw 'PIM:staleRef' }
        return $occ
    }
    if ((UtcStamp $item.Start) -ne (UtcStamp $want)) { throw 'PIM:staleRef' }
    return $item
}
function CalendarNameOf($it, $store) {
    try {
        $def = $store.GetDefaultFolder(9)
        $parent = $it.Parent
        if ([string]$parent.EntryID -eq [string]$def.EntryID) { return '@Default' }
        return [string]$parent.Name
    } catch { return '' }
}
`;

const GET_SCRIPT = `${COMMON_SCRIPT}${CALENDAR_HELPERS}${RESOLVE_HELPERS}
$MAX_BODY = ${BODY_MAX}
$store = StoreOf $in.account
$it = ResolveEvent $store $in.entryId $in.start
$ev = EventOf $it $store (CalendarNameOf $it $store)
$organizerAddress = ''
try { $organizerAddress = Smtp ($it.GetOrganizer()) '' } catch { }
$body = ''
try { $body = [string]$it.Body } catch { }
$bodyCut = $body.Length -gt $MAX_BODY
if ($bodyCut) { $body = $body.Substring(0, $MAX_BODY) }
$att = New-Object System.Collections.ArrayList
$attCut = $false
foreach ($r in $it.Recipients) {
    if ($att.Count -ge 100) { $attCut = $true; break }
    [void]$att.Add([pscustomobject]@{ name = [string]$r.Name; address = (RecipientSmtp $r); type = [int]$r.Type; response = [int]$r.MeetingResponseStatus })
}
ConvertTo-Json -InputObject ([pscustomobject]@{
    event = $ev; organizerAddress = $organizerAddress; body = $body; bodyTruncated = $bodyCut
    attendees = @($att); attendeesTruncated = $attCut
}) -Depth 5 -Compress
`;

const REVEAL_SCRIPT = `${COMMON_SCRIPT}${CALENDAR_HELPERS}${RESOLVE_HELPERS}
$store = StoreOf $in.account
$it = ResolveEvent $store $in.entryId $in.start
$it.Display()
ConvertTo-Json -InputObject ([pscustomobject]@{ revealed = $true }) -Compress
`;

/** The read-only scripts as the tests inspect them. */
export const CALENDAR_SCRIPTS = { calendars: CALENDARS_SCRIPT, list: LIST_SCRIPT, get: GET_SCRIPT, reveal: REVEAL_SCRIPT };

/**
 * Slice A write helpers (SPEC_OLK_CALENDAR): Save() only — never Send(), Respond(), or Display().
 * All inputs come strictly from JSON `$in`.
 */
const WRITE_HELPERS = `
function CheckModified($it, $expected) {
    if ($expected) {
        $live = ''
        try { $live = UtcStamp $it.LastModificationTime } catch { }
        if ($live -ne [string]$expected) { throw 'PIM:staleRef' }
    }
}
function RequireNoParticipants($it) {
    if (HasOtherParticipants $it) { throw 'PIM:needsUserInteraction' }
}
function JoinCategories($list) {
    $sep = [Globalization.CultureInfo]::CurrentCulture.TextInfo.ListSeparator.Trim()
    if (-not $sep) { $sep = ',' }
    $delim = if ($sep -eq ',') { ', ' } else { $sep + ' ' }
    return (@($list) | Where-Object { $_ -ne '' }) -join $delim
}
function BusyCode($name) {
    switch ([string]$name) {
        'free' { return 0 }
        'tentative' { return 1 }
        'busy' { return 2 }
        'outOfOffice' { return 3 }
        'workingElsewhere' { return 4 }
        default { return 2 }
    }
}
function SensitivityCode($name) {
    switch ([string]$name) {
        'normal' { return 0 }
        'personal' { return 1 }
        'private' { return 2 }
        'confidential' { return 3 }
        default { return 0 }
    }
}
function DetailOf($it, $store) {
    $MAX_BODY = ${BODY_MAX}
    $ev = EventOf $it $store (CalendarNameOf $it $store)
    $organizerAddress = ''
    try { $organizerAddress = Smtp ($it.GetOrganizer()) '' } catch { }
    $body = ''
    try { $body = [string]$it.Body } catch { }
    $bodyCut = $body.Length -gt $MAX_BODY
    if ($bodyCut) { $body = $body.Substring(0, $MAX_BODY) }
    $att = New-Object System.Collections.ArrayList
    $attCut = $false
    foreach ($r in $it.Recipients) {
        if ($att.Count -ge 100) { $attCut = $true; break }
        [void]$att.Add([pscustomobject]@{ name = [string]$r.Name; address = (RecipientSmtp $r); type = [int]$r.Type; response = [int]$r.MeetingResponseStatus })
    }
    [pscustomobject]@{
        event = $ev; organizerAddress = $organizerAddress; body = $body; bodyTruncated = $bodyCut
        attendees = @($att); attendeesTruncated = $attCut
    }
}
function ApplyPatch($it, $patch) {
    $prefix = '${CATEGORY_PREFIX.replace(/'/g, "''")}'
    if ($null -ne $patch.subject) { $it.Subject = [string]$patch.subject }
    $isAllDay = if ($null -ne $patch.allDay) { [bool]$patch.allDay } else { [bool]$it.AllDayEvent }
    if ($null -ne $patch.allDay) { $it.AllDayEvent = [bool]$patch.allDay }
    # K185 zone-first COM write ordering (DDR-2): assign StartTimeZone/EndTimeZone BEFORE StartInStartTimeZone/EndInEndTimeZone
    $hasStartTz = (-not $isAllDay) -and ($null -ne $patch.startTimeZone) -and ([string]$patch.startTimeZone -ne '')
    $hasEndTz = (-not $isAllDay) -and ($null -ne $patch.endTimeZone) -and ([string]$patch.endTimeZone -ne '')
    if ($hasStartTz) {
        $tzStart = $ol.TimeZones.Item([string]$patch.startTimeZone)
        if ($tzStart) { $it.StartTimeZone = $tzStart }
    }
    if ($hasEndTz) {
        $tzEnd = $ol.TimeZones.Item([string]$patch.endTimeZone)
        if ($tzEnd) { $it.EndTimeZone = $tzEnd }
    }
    # A value with offset is an instant; without offset it is the wall clock in the given zone
    $offset = '(Z|[+-]\\d{2}:\\d{2})$'
    if ($null -ne $patch.start) {
        if ($hasStartTz -and [string]$patch.start -notmatch $offset) {
            $it.StartInStartTimeZone = [DateTimeOffset]::Parse([string]$patch.start, $inv).DateTime
        } else {
            $it.Start = ToDate $patch.start
        }
    }
    if ($null -ne $patch.end) {
        if ($hasEndTz -and [string]$patch.end -notmatch $offset) {
            $it.EndInEndTimeZone = [DateTimeOffset]::Parse([string]$patch.end, $inv).DateTime
        } else {
            $it.End = ToDate $patch.end
        }
    }
    if ($null -ne $patch.location) { $it.Location = [string]$patch.location }
    if ($null -ne $patch.body) { $it.Body = [string]$patch.body }
    if ($null -ne $patch.busyStatus) { $it.BusyStatus = BusyCode $patch.busyStatus }
    if ($null -ne $patch.sensitivity) { $it.Sensitivity = SensitivityCode $patch.sensitivity }
    if ($patch.PSObject.Properties.Name -contains 'reminderMinutes') {
        if ($null -eq $patch.reminderMinutes) {
            $it.ReminderSet = $false
        } else {
            $it.ReminderSet = $true
            $it.ReminderMinutesBeforeStart = [int]$patch.reminderMinutes
        }
    }
    if ($patch.PSObject.Properties.Name -contains 'categories' -or $patch.PSObject.Properties.Name -contains 'scope') {
        $cats = @(CategoriesOf $it)
        if ($patch.PSObject.Properties.Name -contains 'categories') {
            $existingScope = @($cats | Where-Object { $_.StartsWith($prefix, [StringComparison]::Ordinal) })
            $cats = @(@($patch.categories) | Where-Object { -not ([string]$_).StartsWith($prefix, [StringComparison]::Ordinal) }) + $existingScope
        }
        if ($patch.PSObject.Properties.Name -contains 'scope') {
            $cats = @($cats | Where-Object { -not $_.StartsWith($prefix, [StringComparison]::Ordinal) })
            if ($null -ne $patch.scope -and [string]$patch.scope -ne '') {
                $cats = @($cats) + @($prefix + [string]$patch.scope)
            }
        }
        $it.Categories = JoinCategories $cats
    }
}
function SeriesTarget($it, $scope) {
    if ([string]$scope -ne 'series') { return $it }
    if ([int]$it.RecurrenceState -ge 2) { return $it.Parent }
    return $it
}
# A whole series only changes its time of day; a date change would move or drop exceptions
function ApplySeries($occ, $patch) {
    $occStart = [datetime]$occ.Start
    $occEnd = [datetime]$occ.End
    $master = SeriesTarget $occ 'series'
    if ($null -ne $patch.allDay -and [bool]$patch.allDay -ne [bool]$occ.AllDayEvent) { throw 'PIM:unsupported' }
    $rest = $patch | Select-Object * -ExcludeProperty start, end, allDay, startTimeZone, endTimeZone
    $s = $occStart
    if ($null -ne $patch.start -or $null -ne $patch.end) {
        if ($null -ne $patch.start) { $s = ToDate $patch.start }
        $e = if ($null -ne $patch.end) { ToDate $patch.end } else { $occEnd }
        if ($s.Date -ne $occStart.Date) { throw 'PIM:unsupported' }
        $pattern = $master.GetRecurrencePattern()
        $pattern.StartTime = $s
        $pattern.Duration = [int]($e - $s).TotalMinutes
    }
    ApplyPatch $master $rest
    $master.Save()
    $again = $null
    try { $again = $master.GetRecurrencePattern().GetOccurrence($s) } catch { }
    if ($again) { return $again }
    return $master
}
function Reload($it, $store) {
    if ([int]$it.RecurrenceState -ne 0) { return $it }
    return $ns.GetItemFromID([string]$it.EntryID, [string]$store.StoreID)
}
`;

const CREATE_SCRIPT = `${COMMON_SCRIPT}${CALENDAR_HELPERS}${RESOLVE_HELPERS}${WRITE_HELPERS}
$store = StoreOf $in.account
$targetFolder = $null
$wantCal = if ($in.calendar) { [string]$in.calendar } else { '@Default' }
foreach ($c in @(CalendarsOf $store)) {
    if ([string]$c.name -eq $wantCal) { $targetFolder = $c.folder; break }
}
if (-not $targetFolder) { throw 'PIM:notFound' }
$it = $targetFolder.Items.Add(1)
ApplyPatch $it $in
$it.Save()
$reloaded = $ns.GetItemFromID([string]$it.EntryID, [string]$store.StoreID)
ConvertTo-Json -InputObject (DetailOf $reloaded $store) -Depth 5 -Compress
`;

const UPDATE_SCRIPT = `${COMMON_SCRIPT}${CALENDAR_HELPERS}${RESOLVE_HELPERS}${WRITE_HELPERS}
$store = StoreOf $in.account
$it = ResolveEvent $store $in.entryId $in.start
RequireNoParticipants $it
CheckModified $it $in.patch.expectedModified
if ([string]$in.patch.seriesScope -eq 'series') {
    $it = ApplySeries $it $in.patch
} else {
    ApplyPatch $it $in.patch
    $it.Save()
}
ConvertTo-Json -InputObject (DetailOf (Reload $it $store) $store) -Depth 5 -Compress
`;

const DELETE_SCRIPT = `${COMMON_SCRIPT}${CALENDAR_HELPERS}${RESOLVE_HELPERS}${WRITE_HELPERS}
$store = StoreOf $in.account
$it = ResolveEvent $store $in.entryId $in.start
RequireNoParticipants $it
CheckModified $it $in.expectedModified
$it = SeriesTarget $it $in.seriesScope
$it.Delete()
ConvertTo-Json -InputObject ([pscustomobject]@{ deleted = $true }) -Compress
`;

const SET_SCOPE_SCRIPT = `${COMMON_SCRIPT}${CALENDAR_HELPERS}${RESOLVE_HELPERS}${WRITE_HELPERS}
$prefix = '${CATEGORY_PREFIX.replace(/'/g, "''")}'
$store = StoreOf $in.account
$it = ResolveEvent $store $in.entryId $in.start
CheckModified $it $in.expectedModified
$cats = @(CategoriesOf $it | Where-Object { -not $_.StartsWith($prefix, [StringComparison]::Ordinal) })
if ($null -ne $in.scope -and [string]$in.scope -ne '') {
    $cats = @($cats) + @($prefix + [string]$in.scope)
}
$it.Categories = JoinCategories $cats
$it.Save()
$reloaded = $ns.GetItemFromID([string]$it.EntryID, [string]$store.StoreID)
ConvertTo-Json -InputObject (DetailOf $reloaded $store) -Depth 5 -Compress
`;

const SET_CATEGORIES_SCRIPT = `${COMMON_SCRIPT}${CALENDAR_HELPERS}${RESOLVE_HELPERS}${WRITE_HELPERS}
$prefix = '${CATEGORY_PREFIX.replace(/'/g, "''")}'
$store = StoreOf $in.account
$it = ResolveEvent $store $in.entryId $in.start
CheckModified $it $in.expectedModified
$existingScope = @(CategoriesOf $it | Where-Object { $_.StartsWith($prefix, [StringComparison]::Ordinal) })
$cats = @(@($in.categories) | Where-Object { -not ([string]$_).StartsWith($prefix, [StringComparison]::Ordinal) }) + $existingScope
$it.Categories = JoinCategories $cats
$it.Save()
$reloaded = $ns.GetItemFromID([string]$it.EntryID, [string]$store.StoreID)
ConvertTo-Json -InputObject (DetailOf $reloaded $store) -Depth 5 -Compress
`;

/** Slice A write scripts exported for static safety assertions in tests. */
export const CALENDAR_WRITE_SCRIPTS = {
    create: CREATE_SCRIPT,
    update: UPDATE_SCRIPT,
    delete: DELETE_SCRIPT,
    setScope: SET_SCOPE_SCRIPT,
    setCategories: SET_CATEGORIES_SCRIPT,
};

const TIME_ZONES_SCRIPT = `${COMMON_SCRIPT}
$zones = New-Object System.Collections.ArrayList
foreach ($tz in $ol.TimeZones) {
    [void]$zones.Add([pscustomobject]@{
        id = [string]$tz.ID
        name = [string]$tz.Name
        biasMinutes = [int]$tz.Bias
    })
}
ConvertTo-Json -InputObject @($zones) -Compress
`;

const RESOLVE_PARTICIPANTS_SCRIPT = `${COMMON_SCRIPT}
$out = New-Object System.Collections.ArrayList
foreach ($q in @($in.queries)) {
    $text = ([string]$q).Trim()
    if (-not $text) { continue }
    $r = $ns.CreateRecipient($text)
    $ok = $false
    try { $ok = [bool]$r.Resolve() } catch { $ok = $false }
    $name = ''
    $addr = ''
    if ($ok) {
        try { $name = [string]$r.Name } catch { }
        try { $addr = RecipientSmtp $r } catch { }
    }
    [void]$out.Add([pscustomobject]@{
        input = $text
        resolved = $ok
        name = if ($name) { $name } else { $text }
        address = if ($addr) { $addr } elseif ($text -match '^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$') { $text } else { '' }
    })
}
ConvertTo-Json -InputObject @($out) -Compress
`;

const BRIDGE_HELPERS = `
function OrganizerName($it) { try { return ([string]$it.Organizer).Trim() } catch { return '' } }
function OrganizerAddress($it) { try { return (Smtp ($it.GetOrganizer()) '').Trim() } catch { return '' } }
function IsOrganizer($r, $name, $address) {
    $ra = ''; try { $ra = (RecipientSmtp $r).Trim() } catch { }
    $rn = ''; try { $rn = ([string]$r.Name).Trim() } catch { }
    return (($address -and $ra -ieq $address) -or ($name -and $rn -ieq $name))
}
# Recipients become exactly the wanted list; the organizer entry stays untouched
function SyncRecipients($it, $wanted) {
    $orgName = OrganizerName $it
    $orgAddr = OrganizerAddress $it
    $want = @{}
    foreach ($p in @($wanted)) {
        $a = ([string]$p.address).Trim().ToLowerInvariant()
        if ($a) { $want[$a] = [string]$p.role }
    }
    $have = @{}
    for ($i = [int]$it.Recipients.Count; $i -ge 1; $i--) {
        $r = $it.Recipients.Item($i)
        if (IsOrganizer $r $orgName $orgAddr) { continue }
        $addr = ''; try { $addr = (RecipientSmtp $r).Trim().ToLowerInvariant() } catch { }
        if ($addr -and $want.ContainsKey($addr)) {
            $have[$addr] = $true
            $r.Type = RecipientType $want[$addr]
        } else { $it.Recipients.Remove($i) }
    }
    foreach ($a in @($want.Keys)) {
        if ($have.ContainsKey($a) -or ($orgAddr -and $a -ieq $orgAddr)) { continue }
        $rec = $it.Recipients.Add($a)
        $rec.Type = RecipientType $want[$a]
        $null = $rec.Resolve()
    }
}
function RecipientType($role) {
    switch ([string]$role) { 'optional' { 2 } 'resource' { 3 } default { 1 } }
}
function HasTeamsLink($it) {
    $b = ''; try { $b = [string]$it.Body } catch { }
    $l = ''; try { $l = [string]$it.Location } catch { }
    return ($b -match '(?i)teams\\.microsoft\\.com/(l/meetup-join|meet/)') -or ($l -match '(?i)Microsoft Teams')
}
# Display() adds no link to an existing item and the Teams add-in has no object model,
# so its ribbon button is pressed. The button has no id: only its localized name finds it.
# The installed add-in ships that name for every language it supports.
function TeamsButtonNames {
    $names = @('Teams Meeting', 'Teams-Besprechung')
    $roots = "$env:LOCALAPPDATA\\Microsoft\\TeamsMeetingAdd-in", "\${env:ProgramFiles(x86)}\\Microsoft\\TeamsMeetingAdd-in"
    $folder = Get-ChildItem $roots -Directory -ErrorAction SilentlyContinue |
        Sort-Object LastWriteTime -Descending |
        ForEach-Object { Join-Path $_.FullName 'x64'; Join-Path $_.FullName 'x86' } |
        Where-Object { Test-Path $_ } | Select-Object -First 1
    if (-not $folder) { return $names }
    foreach ($file in Get-ChildItem $folder -Recurse -Filter 'Microsoft.Teams.MeetingAddin*.dll') {
        try {
            $assembly = [Reflection.Assembly]::Load([IO.File]::ReadAllBytes($file.FullName))
            foreach ($set in $assembly.GetManifestResourceNames()) {
                if ($set -notlike '*.resources') { continue }
                $entries = (New-Object System.Resources.ResourceReader($assembly.GetManifestResourceStream($set))).GetEnumerator()
                while ($entries.MoveNext()) {
                    if ($entries.Key -eq 'Appointment_NewMeetingButton_Label') { $names += [string]$entries.Value }
                }
            }
        } catch { }
    }
    return $names | Select-Object -Unique
}
function PressTeamsButton([string]$subject) {
    Add-Type -AssemblyName UIAutomationClient, UIAutomationTypes
    $ae = [System.Windows.Automation.AutomationElement]
    $scope = [System.Windows.Automation.TreeScope]
    foreach ($window in $ae::RootElement.FindAll($scope::Children, [System.Windows.Automation.Condition]::TrueCondition)) {
        if ($window.Current.ClassName -ne 'rctrl_renwnd32' -or -not $window.Current.Name.Contains($subject)) { continue }
        foreach ($name in TeamsButtonNames) {
            $wanted = New-Object System.Windows.Automation.AndCondition(
                (New-Object System.Windows.Automation.PropertyCondition($ae::NameProperty, $name)),
                (New-Object System.Windows.Automation.PropertyCondition($ae::ControlTypeProperty, [System.Windows.Automation.ControlType]::Button)))
            $button = $window.FindFirst($scope::Descendants, $wanted)
            if ($button) {
                $button.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern).Invoke()
                return
            }
        }
    }
}
# Outlook moves this stamp with every submitted invitation or update, and not on "Don't Send" (tested)
function SentMark($item) {
    try { return ([datetime]$item.PropertyAccessor.GetProperty('http://schemas.microsoft.com/mapi/id/{6ED8DA90-450B-101B-98DA-00AA003F1305}/001A0040')).Ticks } catch { return 0 }
}
# What keystrokes into the open window could change; body and location carry the Teams block
function Snapshot($it) {
    $orgName = OrganizerName $it
    $orgAddr = OrganizerAddress $it
    $who = @()
    foreach ($r in $it.Recipients) {
        if (IsOrganizer $r $orgName $orgAddr) { continue }
        $a = ''; try { $a = (RecipientSmtp $r).ToLowerInvariant() } catch { }
        $who += $a
    }
    return ([string]$it.Subject) + '|' + (UtcStamp $it.Start) + '|' + (UtcStamp $it.End) + '|' + (($who | Sort-Object) -join ';')
}
function CopyAppointment($from, $to) {
    $to.Subject = $from.Subject
    $to.AllDayEvent = $from.AllDayEvent
    if (-not $from.AllDayEvent) {
        try { $to.StartTimeZone = $from.StartTimeZone; $to.EndTimeZone = $from.EndTimeZone } catch { }
    }
    $to.Start = $from.Start
    $to.End = $from.End
    $to.Location = $from.Location
    $to.Body = $from.Body
    $to.BusyStatus = $from.BusyStatus
    $to.Sensitivity = $from.Sensitivity
    $to.ReminderSet = $from.ReminderSet
    if ($from.ReminderSet) { $to.ReminderMinutesBeforeStart = $from.ReminderMinutesBeforeStart }
    $to.Categories = $from.Categories
}
`;

/**
 * Internal view-only send/cancel/respond scripts (ADR-1, SPEC_OLK_CALENDAR).
 * Never exposed on the public CalendarFacet, any LM tool, or any VS Code command.
 * They run in the persistent worker, so they never leave it with `exit`.
 */
const BRIDGE_SEND_MEETING_SCRIPT = `${COMMON_SCRIPT}${CALENDAR_HELPERS}${RESOLVE_HELPERS}${WRITE_HELPERS}${BRIDGE_HELPERS}
$store = StoreOf $in.account
$it = ResolveEvent $store $in.entryId $in.start
CheckModified $it $in.expectedModified
$it = SeriesTarget $it $in.seriesScope
# An occurrence cannot be reread by its EntryID, which names the whole series
$occurrence = [int]$it.RecurrenceState -ge 2
$placeholder = $null
if ($in.kind -eq 'newMeeting' -and [int]$it.RecurrenceState -eq 0) {
    # Teams adds its link reliably only to a new item (tested); a copy also leaves the placeholder untouched if nothing goes out.
    # A series is never copied: the copy would lose the recurrence.
    $placeholder = $it
    $it = $placeholder.Parent.Items.Add(1)
    CopyAppointment $placeholder $it
}
$it.MeetingStatus = 1
if ($in.patch) { ApplyPatch $it $in.patch }
SyncRecipients $it $in.participants
# Outlook asks before sending without a location, which would hang the send
if ($in.teamsMeeting -and -not ([string]$it.Location).Trim()) { $it.Location = 'Online meeting' }
$reason = ''
$shown = $false
if ($in.teamsMeeting -and -not (HasTeamsLink $it) -and $occurrence) {
    $reason = 'Jarvis cannot add a Teams link to a single occurrence; add it in Outlook, or switch "Online meeting" off and send again.'
} elseif ($in.teamsMeeting -and -not (HasTeamsLink $it)) {
    $before = Snapshot $it
    $subject = $it.Subject
    $start = $it.Start
    $end = $it.End
    $it.Display()
    $shown = $true
    $pressAt = (Get-Date).AddSeconds(4)
    $deadline = (Get-Date).AddSeconds(20)
    $pressed = $false
    $linked = $false
    while ((Get-Date) -lt $deadline) {
        Start-Sleep -Milliseconds 400
        if (HasTeamsLink $it) { $linked = $true; break }
        if (-not $pressed -and (Get-Date) -ge $pressAt) {
            $pressed = $true
            try { PressTeamsButton ([string]$subject) } catch { }
        }
    }
    if (-not $linked) {
        $reason = 'No Teams link appeared; nothing was sent. Add it in Outlook ("Teams Meeting" button), or switch "Online meeting" off and send again.'
    } elseif ((Snapshot $it) -ne $before) {
        $reason = 'The meeting changed while its window was open; nothing was sent.'
        # Close cannot reset the cached item (tested), so a retry must not find the stray input
        $it.Subject = $subject
        $it.Start = $start
        $it.End = $end
        SyncRecipients $it $in.participants
    }
    if ($reason) { try { $it.Close(1) } catch { } }
}
if (-not $reason -and $occurrence) {
    $it.Send()
} elseif (-not $reason) {
    # With its window open Send() asks questions and returns normally even after "Don't Send" (tested)
    $it.Save()
    $id = [string]$it.EntryID
    if ($shown) { $it.Close(0); Start-Sleep -Seconds 3 }
    $it = $ns.GetItemFromID($id, [string]$store.StoreID)
    $markBefore = SentMark $it
    $it.Send()
    $sent = $false
    for ($try = 0; $try -lt 6 -and -not $sent; $try++) {
        if ($try) { Start-Sleep -Milliseconds 500 }
        try { $sent = (SentMark ($ns.GetItemFromID($id, [string]$store.StoreID))) -ne $markBefore } catch { }
    }
    if (-not $sent -and $placeholder) {
        $reason = 'Outlook did not confirm the send; nothing was sent and the appointment is unchanged.'
        $ns.GetItemFromID($id, [string]$store.StoreID).Delete()
    } elseif (-not $sent) {
        $reason = 'Outlook did not confirm the send. The change is saved in Outlook: open the meeting there and check before sending again.'
    } elseif ($placeholder) {
        $placeholder.Delete()
    }
}
ConvertTo-Json -InputObject ([pscustomobject]@{ sent = (-not $reason); reason = $reason }) -Compress
`;
const BRIDGE_CANCEL_MEETING_SCRIPT = `${COMMON_SCRIPT}${CALENDAR_HELPERS}${RESOLVE_HELPERS}${WRITE_HELPERS}
$store = StoreOf $in.account
$it = ResolveEvent $store $in.entryId $in.start
CheckModified $it $in.expectedModified
$it = SeriesTarget $it $in.seriesScope
$it.MeetingStatus = 5
$it.Send()
$it.Delete()
ConvertTo-Json -InputObject ([pscustomobject]@{ canceled = $true }) -Compress
`;

const BRIDGE_RESPOND_INVITATION_SCRIPT = `${COMMON_SCRIPT}${CALENDAR_HELPERS}${RESOLVE_HELPERS}${WRITE_HELPERS}
$store = StoreOf $in.account
$it = ResolveEvent $store $in.entryId $in.start
$it = SeriesTarget $it $in.seriesScope
$code = switch ([string]$in.response) {
    'accept' { 3 }
    'tentative' { 2 }
    'decline' { 4 }
    default { throw 'PIM:unsupported' }
}
$resp = $it.Respond($code, $true)
if ($resp) { $null = $resp.Send() }
ConvertTo-Json -InputObject ([pscustomobject]@{ responded = $true }) -Compress
`;

const LOCAL_ZONE_SCRIPT = `${COMMON_SCRIPT}
ConvertTo-Json -InputObject ([pscustomobject]@{ id = [TimeZoneInfo]::Local.Id }) -Compress
`;

const TO_LOCAL_SCRIPT = `${COMMON_SCRIPT}${CALENDAR_HELPERS}
$tz = [TimeZoneInfo]::FindSystemTimeZoneById([string]$in.zone)
$wall = [datetime]::SpecifyKind([datetime]::Parse([string]$in.wall, $inv), [DateTimeKind]::Unspecified)
ConvertTo-Json -InputObject ([pscustomobject]@{ local = (LocalIso ([TimeZoneInfo]::ConvertTime($wall, $tz, [TimeZoneInfo]::Local))) }) -Compress
`;

export const CALENDAR_BRIDGE_SCRIPTS = {
    sendMeeting: BRIDGE_SEND_MEETING_SCRIPT,
    cancelMeeting: BRIDGE_CANCEL_MEETING_SCRIPT,
    respondInvitation: BRIDGE_RESPOND_INVITATION_SCRIPT,
};

export const CALENDAR_ZONE_SCRIPTS = { localZone: LOCAL_ZONE_SCRIPT, toLocal: TO_LOCAL_SCRIPT };

interface RawEvent {
    entryId: string; account: string; calendar: string; startUtc: string; subject: string; location: string;
    start: string; end: string; allDay: boolean; organizer: string; recurring: boolean;
    busyStatus: number; responseStatus: number; sensitivity: number; scope?: string | null;
    categories?: string[] | string; hasAttachments?: boolean; attendees?: string[] | string; onlineMeeting?: boolean;
    reminderMinutes?: number | null; meetingStatus?: number; hasParticipants?: boolean; lastModified?: string;
    startTimeZone?: string | null; endTimeZone?: string | null;
    startInStartTimeZone?: string | null; endInEndTimeZone?: string | null;
}
interface RawAttendee { name: string; address: string; type: number; response: number }

const TEAMS_JOIN_LINK = /teams\.microsoft\.com\/(l\/meetup-join|meet\/)/i;
const BUSY: CalendarEvent['busyStatus'][] = ['free', 'tentative', 'busy', 'outOfOffice', 'workingElsewhere'];
const RESPONSE: CalendarEvent['responseStatus'][] = ['none', 'organized', 'tentative', 'accepted', 'declined', 'notResponded'];
const SENSITIVITY: CalendarEvent['sensitivity'][] = ['normal', 'personal', 'private', 'confidential'];
const ROLES: CalendarAttendee['role'][] = ['required', 'optional', 'resource'];
const MEETING_STATUS: Record<number, CalendarMeetingStatus> = {
    0: 'nonMeeting',
    1: 'meeting',
    3: 'received',
    5: 'canceled',
    7: 'receivedAndCanceled',
};

function asArray<T>(value: unknown): T[] {
    if (Array.isArray(value)) { return value as T[]; }
    return value === null || value === undefined || value === '' ? [] : [value as T];
}

function parse(stdout: string): unknown {
    try {
        return JSON.parse(stdout.trim());
    } catch {
        throw new PimError('unavailable', 'Outlook returned unreadable output');
    }
}

/** Instant of a start or end; an all-day date counts as local midnight. */
function instant(value: string): number {
    const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    return day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])).getTime() : Date.parse(value);
}

function compareEvents(a: CalendarEvent, b: CalendarEvent): number {
    return instant(a.start) - instant(b.start) || instant(a.end) - instant(b.end);
}

export class OutlookCalendarFacet implements CalendarFacet {
    private readonly handles = new CalendarHandles();

    constructor(private readonly log: Log, private readonly worker: ComWorker) {}

    private async run(operation: string, script: string, input: object, options: CallOptions | undefined, minTimeout = 0): Promise<unknown> {
        const started = Date.now();
        try {
            const raw = parse(await this.worker.request(script, input, {
                background: options?.background === true, minTimeoutMs: minTimeout,
            }));
            this.log.debug?.(`[Outlook] calendar.${operation} ok in ${Date.now() - started} ms`);
            return raw;
        } catch (err) {
            this.log.debug?.(`[Outlook] calendar.${operation} ${err instanceof PimError ? err.code : 'error'} after ${Date.now() - started} ms`);
            if (err instanceof PimError && err.code === 'needsUserInteraction') {
                throw new PimError('needsUserInteraction', 'this appointment has participants and needs the User in Outlook');
            }
            if (err instanceof PimError && err.code === 'staleRef') {
                throw new PimError('staleRef', 'the appointment can no longer be resolved or was modified; list again');
            }
            throw err;
        }
    }

    private toEvent(raw: RawEvent, organizerAddress = ''): CalendarEvent {
        return {
            ref: { provider: PROVIDER_ID, account: accountHandle(raw.account), id: this.handles.mint(raw.entryId, raw.startUtc) },
            calendar: raw.calendar,
            subject: raw.subject,
            start: raw.start,
            end: raw.end,
            allDay: raw.allDay === true,
            location: raw.location,
            organizer: raw.organizer ? { name: raw.organizer, address: organizerAddress } : null,
            recurring: raw.recurring === true,
            busyStatus: BUSY[raw.busyStatus] ?? 'busy',
            responseStatus: RESPONSE[raw.responseStatus] ?? 'none',
            sensitivity: SENSITIVITY[raw.sensitivity] ?? 'normal',
            ...(raw.scope ? { scope: raw.scope } : {}),
            categories: asArray<string>(raw.categories).filter(c => typeof c === 'string' && c.length > 0),
            onlineMeeting: raw.onlineMeeting === true,
            hasAttachments: raw.hasAttachments === true,
            attendees: asArray<string>(raw.attendees).filter(a => typeof a === 'string' && a.length > 0).slice(0, 10),
            ...(raw.reminderMinutes !== undefined ? { reminderMinutes: raw.reminderMinutes } : {}),
            ...(raw.meetingStatus !== undefined ? { meetingStatus: MEETING_STATUS[raw.meetingStatus] ?? 'nonMeeting' } : {}),
            ...(raw.hasParticipants !== undefined ? { hasParticipants: raw.hasParticipants === true } : {}),
            ...(raw.lastModified ? { lastModified: raw.lastModified } : {}),
            ...(raw.startTimeZone ? { startTimeZone: raw.startTimeZone } : {}),
            ...(raw.endTimeZone ? { endTimeZone: raw.endTimeZone } : {}),
            ...(raw.startInStartTimeZone ? { startInStartTimeZone: raw.startInStartTimeZone } : {}),
            ...(raw.endInEndTimeZone ? { endInEndTimeZone: raw.endInEndTimeZone } : {}),
        };
    }

    private toDetail(raw: {
        event: RawEvent; organizerAddress?: string; body?: string; bodyTruncated?: boolean;
        attendees?: unknown; attendeesTruncated?: boolean;
    }): CalendarEventDetail {
        const event = this.toEvent(raw.event, raw.organizerAddress ?? '');
        return {
            ...event,
            // A join link in the text also makes it an online meeting, so its notes stay read-only
            onlineMeeting: event.onlineMeeting || TEAMS_JOIN_LINK.test(raw.body ?? ''),
            body: raw.body ?? '',
            bodyTruncated: raw.bodyTruncated === true,
            attendees: asArray<RawAttendee>(raw.attendees).map(attendee => ({
                name: attendee.name, address: attendee.address,
                role: ROLES[attendee.type - 1] ?? 'required',
                response: RESPONSE[attendee.response] ?? 'none',
            })),
            attendeesTruncated: raw.attendeesTruncated === true,
        };
    }

    /** The ref as the scripts take it: account and the EntryID and start behind the handle. */
    private refInput(ref: ItemRef): { account: string; entryId: string; start: string } {
        const { entryId, start } = this.handles.resolve(ref.id);
        return { account: ref.account, entryId, start };
    }

    async listCalendars(account: string | undefined, options?: CallOptions): Promise<CalendarInfo[]> {
        const raw = asArray<{ account: string; calendar: string; isDefault: boolean }>(
            await this.run('calendars', CALENDARS_SCRIPT, account === undefined ? {} : { account }, options));
        return raw.map(info => ({ account: accountHandle(info.account), calendar: info.calendar, isDefault: info.isDefault === true }));
    }

    async listEvents(query: CalendarEventsQuery, options?: CallOptions): Promise<CalendarEventList> {
        const started = Date.now();
        const raw = await this.run('list', LIST_SCRIPT, query, options, LIST_TIMEOUT_MS) as
            { items?: unknown; truncated?: boolean; folders?: number };
        const events = asArray<RawEvent>(raw.items).map(item => this.toEvent(item)).sort(compareEvents);
        this.log.debug?.(`[Outlook] calendar.list ${raw.folders ?? 0} folders, ${events.length} items in ${Date.now() - started} ms`);
        return { items: events.slice(0, FETCH_CAP), truncated: raw.truncated === true || events.length > FETCH_CAP };
    }

    async getEvent(ref: ItemRef, options?: CallOptions): Promise<CalendarEventDetail> {
        return this.toDetail(await this.run('get', GET_SCRIPT, this.refInput(ref), options) as Parameters<OutlookCalendarFacet['toDetail']>[0]);
    }

    async revealEvent(ref: ItemRef, options?: CallOptions): Promise<void> {
        await this.run('reveal', REVEAL_SCRIPT, this.refInput(ref), options);
    }

    async listTimeZones(options?: CallOptions): Promise<CalendarTimeZoneInfo[]> {
        const raw = asArray<{ id: string; name: string; biasMinutes: number }>(
            await this.run('timeZones', TIME_ZONES_SCRIPT, {}, options),
        );
        return raw.filter(tz => typeof tz?.id === 'string' && tz.id.length > 0).map(tz => ({
            id: tz.id,
            name: typeof tz.name === 'string' ? tz.name : tz.id,
            biasMinutes: typeof tz.biasMinutes === 'number' ? tz.biasMinutes : 0,
        }));
    }

    async resolveParticipants(queries: string[], options?: CallOptions): Promise<CalendarParticipantResolution[]> {
        const cleaned = queries.map(q => q.trim()).filter(Boolean).slice(0, 50);
        if (cleaned.length === 0) { return []; }
        const raw = asArray<{ input: string; resolved: boolean; name: string; address: string }>(
            await this.run('resolveParticipants', RESOLVE_PARTICIPANTS_SCRIPT, { queries: cleaned }, options),
        );
        return raw.map(item => ({
            input: String(item.input ?? ''),
            resolved: item.resolved === true,
            name: String(item.name ?? item.input ?? ''),
            address: String(item.address ?? ''),
        }));
    }

    /**
     * Internal view-only send/cancel/respond bridge (ADR-1).
     * Never exposed on the public CalendarFacet, any LM tool, or any VS Code command.
     */
    createSendBridge() {
        const run = (operation: string, script: string, input: object, minTimeout = 0): Promise<unknown> =>
            this.run(`bridge.${operation}`, script, input, undefined, minTimeout);
        const zones = new Map<string, string>();
        let localZone: string | undefined;
        return {
            sendMeeting: async (item: CalendarWaitingItem, target: ItemRef | undefined): Promise<{ sent: boolean; reason?: string }> => {
                if (!target) { throw new PimError('staleRef', 'the appointment can no longer be resolved; list again'); }
                const raw = await run('sendMeeting', BRIDGE_SEND_MEETING_SCRIPT, {
                    ...this.refInput(target),
                    kind: item.kind,
                    ...(item.expectedModified ? { expectedModified: item.expectedModified } : {}),
                    ...(item.kind === 'updateMeeting' && item.patch ? { patch: item.patch } : {}),
                    ...(item.seriesScope ? { seriesScope: item.seriesScope } : {}),
                    participants: item.participants,
                    teamsMeeting: item.teamsMeeting === true,
                }, LIST_TIMEOUT_MS) as { sent?: boolean; reason?: string };
                return { sent: raw?.sent === true, ...(raw?.reason ? { reason: raw.reason } : {}) };
            },
            cancelMeeting: async (ref: ItemRef, expectedModified?: string, seriesScope?: 'occurrence' | 'series'): Promise<{ canceled: boolean }> => {
                const raw = await run('cancelMeeting', BRIDGE_CANCEL_MEETING_SCRIPT, {
                    ...this.refInput(ref),
                    ...(expectedModified ? { expectedModified } : {}),
                    ...(seriesScope ? { seriesScope } : {}),
                }) as { canceled?: boolean };
                return { canceled: raw?.canceled === true };
            },
            respondToInvitation: async (ref: ItemRef, response: 'accept' | 'tentative' | 'decline', seriesScope?: 'occurrence' | 'series'): Promise<{ responded: boolean }> => {
                const raw = await run('respondInvitation', BRIDGE_RESPOND_INVITATION_SCRIPT, {
                    ...this.refInput(ref),
                    response,
                    ...(seriesScope ? { seriesScope } : {}),
                }) as { responded?: boolean };
                return { responded: raw?.responded === true };
            },
            durableKey: (ref: ItemRef) => {
                try {
                    const { entryId, start } = this.handles.resolve(ref.id);
                    return { provider: PROVIDER_ID, account: ref.account, nativeId: entryId, occurrenceStart: start };
                } catch {
                    return undefined;
                }
            },
            refOf: (key: { account: string; nativeId: string; occurrenceStart?: string }): ItemRef => (
                { provider: PROVIDER_ID, account: key.account, id: this.handles.mint(key.nativeId, key.occurrenceStart ?? '') }
            ),
            localTimeZoneId: async (): Promise<string> => {
                if (localZone === undefined) {
                    localZone = String((await run('localZone', LOCAL_ZONE_SCRIPT, {}) as { id?: string }).id ?? '');
                }
                return localZone;
            },
            toLocalIso: async (wall: string, zone: string): Promise<string> => {
                const key = `${zone}|${wall}`;
                let local = zones.get(key);
                if (local === undefined) {
                    local = String((await run('toLocal', TO_LOCAL_SCRIPT, { wall, zone }) as { local?: string }).local ?? wall);
                    zones.set(key, local);
                }
                return local;
            },
        };
    }

    async createEvent(input: CalendarEventCreateInput, options?: CallOptions): Promise<CalendarEventDetail> {
        const raw = await this.run('create', CREATE_SCRIPT, input, options) as {
            event: RawEvent; organizerAddress?: string; body?: string; bodyTruncated?: boolean;
            attendees?: unknown; attendeesTruncated?: boolean;
        };
        return this.toDetail(raw);
    }

    async updateEvent(ref: ItemRef, patch: CalendarEventUpdatePatch, options?: CalendarWriteOptions): Promise<CalendarEventDetail> {
        const expectedModified = requireToken(options?.expectedModified ?? patch.expectedModified);
        const raw = await this.run('update', UPDATE_SCRIPT, {
            ...this.refInput(ref),
            patch: {
                ...patch,
                expectedModified,
                ...(options?.seriesScope ? { seriesScope: options.seriesScope } : {}),
            },
        }, options) as {
            event: RawEvent; organizerAddress?: string; body?: string; bodyTruncated?: boolean;
            attendees?: unknown; attendeesTruncated?: boolean;
        };
        return this.toDetail(raw);
    }

    async deleteEvent(ref: ItemRef, options?: CalendarWriteOptions): Promise<void> {
        await this.run('delete', DELETE_SCRIPT, {
            ...this.refInput(ref),
            expectedModified: requireToken(options?.expectedModified),
            ...(options?.seriesScope ? { seriesScope: options.seriesScope } : {}),
        }, options);
    }

    async setEventScope(ref: ItemRef, scope: string | null, options?: CalendarWriteOptions): Promise<CalendarEventDetail> {
        const raw = await this.run('setScope', SET_SCOPE_SCRIPT, {
            ...this.refInput(ref),
            scope,
            expectedModified: requireToken(options?.expectedModified),
        }, options) as {
            event: RawEvent; organizerAddress?: string; body?: string; bodyTruncated?: boolean;
            attendees?: unknown; attendeesTruncated?: boolean;
        };
        return this.toDetail(raw);
    }

    async setEventCategories(ref: ItemRef, categories: string[], options?: CalendarWriteOptions): Promise<CalendarEventDetail> {
        const raw = await this.run('setCategories', SET_CATEGORIES_SCRIPT, {
            ...this.refInput(ref),
            categories,
            expectedModified: requireToken(options?.expectedModified),
        }, options) as {
            event: RawEvent; organizerAddress?: string; body?: string; bodyTruncated?: boolean;
            attendees?: unknown; attendeesTruncated?: boolean;
        };
        return this.toDetail(raw);
    }
}

/** No write of an existing event without the version the caller read (REQ_ENG_OPTIMISTIC). */
function requireToken(expectedModified: string | undefined): string {
    if (!expectedModified) {
        throw new PimError('unsupported', 'expectedModified is required: read the event first and pass its lastModified.');
    }
    return expectedModified;
}
