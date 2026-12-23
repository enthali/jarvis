// Implementation: SPEC_OLK_CALENDAR
// Requirements: REQ_OLK_CALENDAR, REQ_PIM_CALENDAR

import type {
    CallOptions, CalendarAttendee, CalendarEvent, CalendarEventDetail, CalendarEventList, CalendarEventsQuery,
    CalendarFacet, CalendarInfo, ItemRef,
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

/** The scripts as the tests inspect them. */
export const CALENDAR_SCRIPTS = { calendars: CALENDARS_SCRIPT, list: LIST_SCRIPT, get: GET_SCRIPT, reveal: REVEAL_SCRIPT };

interface RawEvent {
    entryId: string; account: string; calendar: string; startUtc: string; subject: string; location: string;
    start: string; end: string; allDay: boolean; organizer: string; recurring: boolean;
    busyStatus: number; responseStatus: number; sensitivity: number; scope?: string | null;
    categories?: string[] | string; hasAttachments?: boolean; attendees?: string[] | string; onlineMeeting?: boolean;
}
interface RawAttendee { name: string; address: string; type: number; response: number }

const BUSY: CalendarEvent['busyStatus'][] = ['free', 'tentative', 'busy', 'outOfOffice', 'workingElsewhere'];
const RESPONSE: CalendarEvent['responseStatus'][] = ['none', 'organized', 'tentative', 'accepted', 'declined', 'notResponded'];
const SENSITIVITY: CalendarEvent['sensitivity'][] = ['normal', 'personal', 'private', 'confidential'];
const ROLES: CalendarAttendee['role'][] = ['required', 'optional', 'resource'];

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
        const raw = await this.run('get', GET_SCRIPT, this.refInput(ref), options) as {
            event: RawEvent; organizerAddress?: string; body?: string; bodyTruncated?: boolean;
            attendees?: unknown; attendeesTruncated?: boolean;
        };
        return {
            ...this.toEvent(raw.event, raw.organizerAddress ?? ''),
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

    async revealEvent(ref: ItemRef, options?: CallOptions): Promise<void> {
        await this.run('reveal', REVEAL_SCRIPT, this.refInput(ref), options);
    }
}
