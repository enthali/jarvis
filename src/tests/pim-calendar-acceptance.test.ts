// Verifies: REQ_PIM_CALENDAR AC-1 AC-4 AC-6 AC-7 AC-8, REQ_PIM_CALENDARTOOL AC-1 AC-2 AC-3 AC-4 AC-5, REQ_OLK_CALENDAR AC-2 AC-3 AC-5 AC-6 AC-8
// Written from the specification (K145); complements the Developer's tests in pim-calendar-requirements.test.ts.
// The Outlook scripts run for real in Windows PowerShell against fake COM objects.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { spawnSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { PimError, type CalendarEvent, type PimProvider } from '../../packages/pim/src/api';
import { PimProviderRegistry } from '../../packages/pim/src/PimProviderRegistry';
import { runCalendarTool } from '../../packages/pim/src/CalendarTool';
import { CALENDAR_SCRIPTS } from '../../packages/pim-outlook-com/src/OutlookCalendarFacet';

const win = process.platform === 'win32';
const NOW = new Date(2026, 11, 16, 15, 30);
let work: string;
beforeEach(() => { work = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-cal-')); });
afterEach(() => { vi.useRealTimers(); fs.rmSync(work, { recursive: true, force: true }); });

// ---------------------------------------------------------------------------------------------------------------------
// Tool level
// ---------------------------------------------------------------------------------------------------------------------

const event = (id: string, start: string, over: Partial<CalendarEvent> = {}): CalendarEvent => ({
    ref: { provider: 'p', account: 'acc', id }, calendar: '@Default', subject: id, start, end: start, allDay: false,
    location: '', organizer: null, recurring: false, busyStatus: 'busy', responseStatus: 'none', sensitivity: 'normal', ...over,
});

function provider(id: string, events: CalendarEvent[] = [], extra: Partial<PimProvider> = {}, accounts = ['acc']): PimProvider {
    return {
        id, displayName: id, capabilities: { calendar: ['calendars', 'list', 'get', 'reveal'] },
        accounts: vi.fn(async () => accounts.map(a => ({ id: a, displayName: a }))),
        calendar: {
            listCalendars: vi.fn(async account => [{ account: account ?? 'acc', calendar: '@Default', isDefault: true }]),
            listEvents: vi.fn(async () => ({ items: events, truncated: false })),
            getEvent: vi.fn(async ref => ({ ...event('x', '2026-12-16T10:00:00+01:00'), ref, body: '', bodyTruncated: false, attendees: [], attendeesTruncated: false })),
            revealEvent: vi.fn(async () => undefined),
        },
        ...extra,
    };
}
const listed = (p: PimProvider) => p.calendar!.listEvents as ReturnType<typeof vi.fn>;
const list = (registry: PimProviderRegistry, input: object = {}) =>
    runCalendarTool(registry, { action: 'list', from: '2026-12-16', to: '2026-12-17', ...input }, NOW) as
        Promise<{ items: CalendarEvent[]; truncated: boolean; errors: { provider: string; account?: string; code: string }[] }>;

describe('REQ_PIM_CALENDARTOOL AC-1/AC-2: parameter strictness and window edges', () => {
    it.each([
        ['limit as text', { limit: '5' }, 'limit'], ['limit NaN', { limit: Number.NaN }, 'limit'], ['limit null', { limit: null }, 'limit'],
        ['empty scope', { scope: '' }, 'scope'], ['numeric scope', { scope: 5 }, 'scope'], ['empty query', { query: '' }, 'query'],
        ['empty provider', { provider: '' }, 'provider'], ['empty calendar', { calendar: '' }, 'calendar'],
        ['impossible month', { from: '2026-13-01' }, 'from'], ['impossible leap day', { from: '2027-02-29' }, 'from'],
        ['time without date', { from: '10:00' }, 'from'], ['text', { to: 'tomorrow' }, 'to'], ['number', { to: 20261217 }, 'to'],
        ['hour 25', { from: '2026-12-16T25:00:00+01:00' }, 'from'], ['no offset in the middle', { from: '2026-12-16 10:00' }, 'from'],
        ['to before from', { from: '2026-12-17', to: '2026-12-16' }, 'from'],
    ])('%s is rejected, naming the parameter', async (_name, input, name) => {
        const registry = new PimProviderRegistry();
        const raw = provider('p');
        registry.add(raw);
        await expect(list(registry, input)).rejects.toThrow(name);
        expect(listed(raw)).not.toHaveBeenCalled();
    });

    it('accepts exactly 92 days and rejects 92 days and one minute, also across a daylight-saving change', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('p'));
        await expect(list(registry, { from: '2026-03-01', to: '2026-05-31' })).resolves.toBeTypeOf('object');       // 92 days over the March change
        await expect(list(registry, { from: '2026-10-01', to: '2026-12-31' })).resolves.toBeTypeOf('object');       // 92 days over the October change
        await expect(list(registry, { from: '2026-03-01', to: '2026-06-01' })).rejects.toThrow('to');
        await expect(list(registry, { from: '2026-03-01T00:00:00Z', to: '2026-06-01T00:01:00Z' })).rejects.toThrow('to');
    });

    it('accepts the limits 1 and 200 and nothing in between is clamped silently', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('p', Array.from({ length: 250 }, (_, i) => event(`e${i}`, '2026-12-16T09:00:00+01:00'))));
        expect((await list(registry, { limit: 1 })).items).toHaveLength(1);
        const all = await list(registry, { limit: 200 });
        expect(all.items).toHaveLength(200);
        expect(all.truncated).toBe(true);
        expect((await list(registry, {})).items).toHaveLength(50);
    });

    it('rejects a non-object input and prototype-named actions and parameters', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('p'));
        for (const action of ['toString', '__proto__', 'constructor', 'hasOwnProperty', '']) {
            await expect(runCalendarTool(registry, { action }, NOW)).rejects.toThrow(/Unknown action/);
        }
        await expect(runCalendarTool(registry, {}, NOW)).rejects.toThrow(/Unknown action/);
        await expect(runCalendarTool(registry, null, NOW)).rejects.toThrow(/Unknown action/);
        await expect(runCalendarTool(registry, { action: 'list', constructor: 1 }, NOW)).rejects.toThrow('constructor');
    });

    it.each(['create', 'update', 'delete', 'accept', 'decline', 'respond', 'freeBusy', 'assignScope', 'send'])('has no %s action', async action => {
        const registry = new PimProviderRegistry();
        const raw = provider('p');
        registry.add(raw);
        await expect(runCalendarTool(registry, { action }, NOW)).rejects.toThrow(action);
        expect(Object.keys(raw.calendar!).filter(k => /^(create|update|delete|save|send|move|respond|accept|decline|set|assign)/i.test(k))).toEqual([]);
    });
});

describe('REQ_PIM_CALENDARTOOL AC-3/AC-4: filters, order and failure isolation', () => {
    it('matches query as a plain, case-insensitive substring of subject or location, with no special characters', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('p', [
            event('a', '2026-12-16T09:00:00+01:00', { subject: 'Plan [Q4] (draft)' }),
            event('b', '2026-12-16T10:00:00+01:00', { subject: 'ab', location: 'Äpfel Straße' }),
            event('c', '2026-12-16T11:00:00+01:00', { subject: 'a.b*' }),
            event('d', '2026-12-16T12:00:00+01:00', { subject: 'axb' }),
            event('e', '2026-12-16T13:00:00+01:00', { subject: 'x.*y' }),
        ]));
        const ids = async (query: string) => (await list(registry, { query })).items.map(i => i.ref.id);
        expect(await ids('[q4]')).toEqual(['a']);
        expect(await ids('(DRAFT)')).toEqual(['a']);
        expect(await ids('a.b')).toEqual(['c']);
        expect(await ids('.*')).toEqual(['e']);
        expect(await ids('a?b')).toEqual([]);
        expect(await ids('STRASSE')).toEqual([]);
        expect(await ids('äpfel')).toEqual(['b']);
        expect(await ids('\\')).toEqual([]);
        expect(await ids('x'.repeat(200))).toEqual([]);
    });

    it('matches scope exactly: no case folding, no prefix, no trim; an event without scope never matches', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('p', [
            event('a', '2026-12-16T09:00:00+01:00', { scope: 'Test1' }), event('b', '2026-12-16T10:00:00+01:00', { scope: 'test1' }),
            event('c', '2026-12-16T11:00:00+01:00', { scope: 'Test10' }), event('d', '2026-12-16T12:00:00+01:00'),
        ]));
        expect((await list(registry, { scope: 'Test1' })).items.map(i => i.ref.id)).toEqual(['a']);
        expect((await list(registry, { scope: 'Test' })).items).toEqual([]);
        expect((await list(registry, { scope: 'Test1 ' })).items).toEqual([]);
    });

    it('orders by start, then end, across all-day and timed events, and does not reorder equal events between calls', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('p', [
            event('timed-late', '2026-12-16T13:00:00+01:00', { end: '2026-12-16T14:00:00+01:00' }),
            event('same-start-long', '2026-12-16T09:00:00+01:00', { end: '2026-12-16T12:00:00+01:00' }),
            event('same-start-short', '2026-12-16T09:00:00+01:00', { end: '2026-12-16T09:30:00+01:00' }),
            event('allday', '2026-12-16', { end: '2026-12-17', allDay: true }),
        ]));
        const first = (await list(registry)).items.map(i => i.ref.id);
        expect(first).toEqual(['allday', 'same-start-short', 'same-start-long', 'timed-late']);
        expect((await list(registry)).items.map(i => i.ref.id)).toEqual(first);
    });

    it('lets an Actor that failed on accounts() and one that failed on listing both show up while the healthy one answers', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('good', [event('ok', '2026-12-16T09:00:00+01:00')]));
        registry.add(provider('noaccounts', [], { accounts: async () => { throw new PimError('unavailable', 'no outlook'); } }));
        const failing = provider('failing', [], {}, ['a1', 'a2']);
        listed(failing).mockImplementation(async (q: { account: string }) => {
            if (q.account === 'a1') { throw new PimError('timeout', 'slow'); }
            return { items: [event('from-a2', '2026-12-16T10:00:00+01:00')], truncated: false };
        });
        registry.add(failing);
        const result = await list(registry);
        expect(result.items.map(i => i.ref.id)).toEqual(['ok', 'from-a2']);
        expect(result.errors).toEqual(expect.arrayContaining([
            expect.objectContaining({ provider: 'noaccounts', code: 'unavailable' }),
            expect.objectContaining({ provider: 'failing', account: 'a1', code: 'timeout' }),
        ]));
        expect(result.errors).toHaveLength(2);
        expect(result.truncated).toBe(false);
    });

    it('turns a non-PimError into a generic error without leaking its text', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('p', [], { calendar: { ...provider('p').calendar!, listEvents: async () => { throw new Error('C:\\secret\\path boom'); } } }));
        const result = await list(registry);
        expect(JSON.stringify(result)).not.toContain('secret');
        expect(result.errors).toHaveLength(1);
    });

    it('reports an unknown provider filter as an error and an empty, explicit result', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('p', [event('a', '2026-12-16T09:00:00+01:00')]));
        const result = await list(registry, { provider: 'zz' });
        expect(result.items).toEqual([]);
        expect(result.errors).toEqual([expect.objectContaining({ provider: 'zz', code: 'notFound' })]);
        const none = await list(registry, { scope: 'nobody' });
        expect(none).toMatchObject({ items: [], truncated: false, errors: [] });
    });

    it('reports truncated when a provider cut its own list, even if limit would not cut', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('p', [event('a', '2026-12-16T09:00:00+01:00')], {
            calendar: { ...provider('p').calendar!, listEvents: async () => ({ items: [event('a', '2026-12-16T09:00:00+01:00')], truncated: true }) },
        }));
        expect(await list(registry, { limit: 200 })).toMatchObject({ truncated: true });
    });

    it('does not mix the events of two accounts of one provider in the cache key', async () => {
        const registry = new PimProviderRegistry();
        const raw = provider('p', [], {}, ['a1', 'a2']);
        listed(raw).mockImplementation(async (q: { account: string }) => ({ items: [event(`of-${q.account}`, '2026-12-16T09:00:00+01:00')], truncated: false }));
        registry.add(raw);
        expect((await list(registry)).items.map(i => i.ref.id)).toEqual(['of-a1', 'of-a2']);
        expect((await list(registry, { account: 'a2' })).items.map(i => i.ref.id)).toEqual(['of-a2']);
        expect((await list(registry)).items).toHaveLength(2);
    });

    it('shares one read between two requests for the same window that run at the same time', async () => {
        const registry = new PimProviderRegistry();
        const raw = provider('p', [event('a', '2026-12-16T09:00:00+01:00')]);
        registry.add(raw);
        await Promise.all([list(registry), list(registry, { scope: 'x' }), list(registry, { query: 'a' })]);
        expect(listed(raw)).toHaveBeenCalledTimes(1);
    });
});

describe('REQ_PIM_CALENDAR AC-6 / REQ_PIM_CALENDARTOOL AC-5: get and reveal routing', () => {
    it.each([
        ['no ref', undefined], ['empty id', { provider: 'p', account: 'acc', id: '' }], ['number id', { provider: 'p', account: 'acc', id: 5 }],
        ['no account', { provider: 'p', id: 'c:1' }], ['array', []], ['text', 'c:1'],
    ])('rejects a ref with %s and reads nothing', async (_name, ref) => {
        const registry = new PimProviderRegistry();
        const raw = provider('p');
        registry.add(raw);
        await expect(runCalendarTool(registry, { action: 'get', ref }, NOW)).rejects.toThrow('ref');
        expect(raw.calendar!.getEvent).not.toHaveBeenCalled();
    });

    it('answers a prototype-named provider with notFound and never calls a facet', async () => {
        const registry = new PimProviderRegistry();
        const raw = provider('p');
        registry.add(raw);
        for (const name of ['__proto__', 'constructor', 'toString']) {
            expect(await runCalendarTool(registry, { action: 'get', ref: { provider: name, account: 'acc', id: 'c:1' } }, NOW))
                .toMatchObject({ error: { code: 'notFound' } });
        }
        expect(raw.calendar!.getEvent).not.toHaveBeenCalled();
    });

    it('answers unsupported for a provider with no calendar facet while another one offers it, and for a capability that is not advertised', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('cal'));
        registry.add({ id: 'mailonly', displayName: 'Mail Only', capabilities: {}, accounts: async () => [] });
        registry.add(provider('partial', [], { capabilities: { calendar: ['list'] } }));
        expect(await runCalendarTool(registry, { action: 'get', ref: { provider: 'mailonly', account: 'a', id: 'c:1' } }, NOW))
            .toMatchObject({ error: { code: 'unsupported' } });
        expect(await runCalendarTool(registry, { action: 'reveal', ref: { provider: 'partial', account: 'a', id: 'c:1' } }, NOW))
            .toMatchObject({ error: { code: 'unsupported' } });
    });

    it.each(['staleRef', 'notFound', 'unavailable', 'timeout'] as const)('hands %s of a reveal to the Actor as an error value, not as a revealed event', async code => {
        const registry = new PimProviderRegistry();
        const raw = provider('p');
        (raw.calendar!.revealEvent as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new PimError(code, 'msg'));
        registry.add(raw);
        expect(await runCalendarTool(registry, { action: 'reveal', ref: { provider: 'p', account: 'acc', id: 'c:1' } }, NOW))
            .toEqual({ error: { code, message: 'msg' } });
    });

    it('lets a get never come from the cache', async () => {
        const registry = new PimProviderRegistry();
        const raw = provider('p');
        registry.add(raw);
        const input = { action: 'get', ref: { provider: 'p', account: 'acc', id: 'c:1' } };
        await runCalendarTool(registry, input, NOW);
        await runCalendarTool(registry, input, NOW);
        expect(raw.calendar!.getEvent).toHaveBeenCalledTimes(2);
    });

    it('calendars with a provider filter and a failing provider lists the others and names the failure', async () => {
        const registry = new PimProviderRegistry();
        registry.add(provider('a'));
        registry.add(provider('b', [], { calendar: { ...provider('b').calendar!, listCalendars: async () => { throw new PimError('unavailable', 'down'); } } }));
        const all = await runCalendarTool(registry, { action: 'calendars' }, NOW) as { calendars: { provider: string }[]; errors: { provider: string }[] };
        expect(all.calendars.map(c => c.provider)).toEqual(['a']);
        expect(all.errors).toEqual([expect.objectContaining({ provider: 'b', code: 'unavailable' })]);
    });
});

// ---------------------------------------------------------------------------------------------------------------------
// The Outlook scripts run for real, against fake COM objects
// ---------------------------------------------------------------------------------------------------------------------

const FAKES = `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$global:LOG = New-Object System.Collections.ArrayList
$global:IDS = @{}
function D($s) { [datetime]::Parse($s, [Globalization.CultureInfo]::InvariantCulture) }
function NewItem($spec) {
    $o = [pscustomobject]@{ MessageClass = 'IPM.Appointment'; EntryID = 'E'; Subject = 'subj'; Location = ''; Organizer = 'Ann'; Start = (D '2026-12-16T10:00:00'); End = (D '2026-12-16T11:00:00');
        AllDayEvent = $false; RecurrenceState = 0; BusyStatus = 2; ResponseStatus = 0; Sensitivity = 0; Categories = ''; Body = ''; Recipients = @(); Parent = $null }
    foreach ($k in $spec.Keys) { $o.$k = $spec[$k] }
    $id = [string]$o.EntryID
    $o | Add-Member -MemberType ScriptMethod -Name Display -Value ([scriptblock]::Create('[void]$global:LOG.Add(''DISPLAY:' + $id + ''')'))
    $o | Add-Member -MemberType ScriptMethod -Name Save -Value ([scriptblock]::Create('[void]$global:LOG.Add(''SAVE:' + $id + ''')'))
    $o | Add-Member -MemberType ScriptMethod -Name GetOrganizer -Value { $null }
    $o | Add-Member -MemberType ScriptMethod -Name GetRecurrencePattern -Value ([scriptblock]::Create('[void]$global:LOG.Add(''PATTERN:' + $id + '''); $p = [pscustomobject]@{}; $p | Add-Member -MemberType ScriptMethod -Name GetOccurrence -Value { param($d) [void]$global:LOG.Add(''OCC:'' + $d.ToString(''s'')); if ($global:NOOCC) { throw ''no occurrence'' } NewItem @{ EntryID = ''OCC''; Subject = ''occurrence''; Start = $d; End = $d.AddHours(1) } }; $p'))
    $global:IDS[$id] = $o
    $o
}
function NewRecipient($n, $type) {
    $r = [pscustomobject]@{ Name = "R$n"; Type = $type; MeetingResponseStatus = 3; Address = "r$n@x.test"; AddressEntry = $null; PropertyAccessor = $null }
    $r
}
# A collection as Outlook gives it: Sort, IncludeRecurrences, Restrict and a cursor; Count is a trap
function NewItems($arr) {
    $c = [pscustomobject]@{ Arr = @($arr); Pos = 0; Inc = $false }
    $c | Add-Member -MemberType ScriptMethod -Name Sort -Value { param($p) [void]$global:LOG.Add('SORT:' + $p) }
    $c | Add-Member -MemberType ScriptProperty -Name IncludeRecurrences -Value { $this.Inc } -SecondValue { param($v) [void]$global:LOG.Add('INCLUDE:' + $v); $this.Inc = $v }
    $c | Add-Member -MemberType ScriptMethod -Name Restrict -Value { param($f) [void]$global:LOG.Add('RESTRICT:' + $f); $this }
    $c | Add-Member -MemberType ScriptMethod -Name GetFirst -Value { $this.Pos = 0; if ($this.Arr.Count -gt 0) { $this.Arr[0] } else { $null } }
    $c | Add-Member -MemberType ScriptMethod -Name GetNext -Value { $this.Pos++; if ($this.Pos -lt $this.Arr.Count) { $this.Arr[$this.Pos] } else { $null } }
    $c | Add-Member -MemberType ScriptProperty -Name Count -Value { throw 'COUNT USED' }
    $c
}
function NewFolder($name, $type, $items, $children) {
    [pscustomobject]@{ Name = $name; EntryID = "F-$name"; DefaultItemType = $type; Items = (NewItems $items); Folders = @($children) }
}
function NewStore($id, $default) {
    $s = [pscustomobject]@{ StoreID = $id; DisplayName = $id; Def = $default }
    $s | Add-Member -MemberType ScriptMethod -Name GetDefaultFolder -Value { param($n) if ($n -eq 9 -and $this.Def) { return $this.Def } throw 'no folder' }
    $s
}
function NewWorld($stores) {
    $ns = [pscustomobject]@{ Stores = @($stores) }
    $ns | Add-Member -MemberType ScriptMethod -Name GetItemFromID -Value { param($id, $sid) if ($global:IDS.ContainsKey($id)) { return $global:IDS[$id] } throw 'not found' }
    $global:ol = [pscustomobject]@{ Session = $ns }
}
function Local($s) { (D $s).ToString('s') }
function RunScript($text, $in) {
    $global:in = $in
    try { $r = & ([scriptblock]::Create($text)); if ($r) { return 'OK:' + ($r -join '') } return 'OK:' } catch {     return 'ERR:' + $_.Exception.Message + $(if ($env:CAL_DEBUG) { ' @@ ' + ($_.InvocationInfo.PositionMessage -replace '\\s+', ' ') }) }
}
function Emit($name, $result) { Write-Output ($name + '|' + $result + '|' + ($global:LOG -join ';')); $global:LOG.Clear() }
`;

function runPs(code: string): Record<string, { result: string; log: string[] }> {
    const file = path.join(work, 'harness.ps1');
    fs.writeFileSync(file, `\uFEFF${code}`, 'utf8');
    if (process.env.CAL_DEBUG) { fs.copyFileSync(file, path.join(os.tmpdir(), 'cal-debug.ps1')); }
    const res = spawnSync('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file], { encoding: 'utf8' });
    expect(res.stderr, res.stderr).toBe('');
    const out: Record<string, { result: string; log: string[] }> = {};
    for (const line of res.stdout.split(/\r?\n/).filter(l => l.includes('|'))) {
        const [name, result, log] = line.split('|');
        out[name] = { result, log: log ? log.split(';') : [] };
    }
    return out;
}
const lit = (s: string) => `@'\n${s}\n'@`;
const json = (r: { result: string }) => JSON.parse(r.result.replace(/^OK:/, ''));
/** The scripts as written use New-Object ...List[object], which the PowerShell of this host cannot wrap with @(); the behaviour tests run the same text with the constructor replaced. */
const hostSafe = (script: string) => script.replaceAll('New-Object System.Collections.Generic.List[object]', '[System.Collections.Generic.List[object]]::new()');
const scriptsOf = (pick: (s: string) => string) => `
$LIST = ${lit(pick(CALENDAR_SCRIPTS.list))}
$CALS = ${lit(pick(CALENDAR_SCRIPTS.calendars))}
$GET = ${lit(pick(CALENDAR_SCRIPTS.get))}
$REVEAL = ${lit(pick(CALENDAR_SCRIPTS.reveal))}
`;
const scripts = scriptsOf(hostSafe);
const asWritten = scriptsOf(script => script);

describe.skipIf(!win)('REQ_OLK_CALENDAR AC-1/AC-3/AC-6: the scripts as written run on the PowerShell of this host', () => {
    it('calendars, list and get answer JSON instead of an error', () => {
        const run = runPs(`${FAKES}${asWritten}
$it = NewItem @{ EntryID = 'X1'; Subject = 'x' }
$def = NewFolder 'Calendar' 1 @($it) @()
NewWorld @((NewStore 'S1' $def))
$in = [pscustomobject]@{ from = '2026-12-16T00:00:00'; to = '2026-12-17T00:00:00'; account = 'S1'; entryId = 'X1'; start = (Local '2026-12-16T10:00:00') }
Emit 'cals' (RunScript $CALS $in)
Emit 'list' (RunScript $LIST $in)
Emit 'get' (RunScript $GET $in)
`);
        for (const name of ['cals', 'list', 'get']) { expect(run[name].result, name).toMatch(/^OK:\S/); }
    });
});

describe.skipIf(!win)('REQ_PIM_CALENDAR AC-4 / REQ_OLK_CALENDAR AC-3: window edges in the list script (real PowerShell, fake COM)', () => {
    it('keeps what overlaps [from, to), treats a zero-length event by its start, and reads all-day events as whole days', () => {
        const run = runPs(`${FAKES}${scripts}
$items = @(
  (NewItem @{ EntryID = 'ends-at-from'; Subject = 'ends-at-from'; Start = (D '2026-12-15T23:00:00'); End = (D '2026-12-16T00:00:00') }),
  (NewItem @{ EntryID = 'starts-at-to'; Subject = 'starts-at-to'; Start = (D '2026-12-17T00:00:00'); End = (D '2026-12-17T01:00:00') }),
  (NewItem @{ EntryID = 'zero-at-from'; Subject = 'zero-at-from'; Start = (D '2026-12-16T00:00:00'); End = (D '2026-12-16T00:00:00') }),
  (NewItem @{ EntryID = 'zero-at-to'; Subject = 'zero-at-to'; Start = (D '2026-12-17T00:00:00'); End = (D '2026-12-17T00:00:00') }),
  (NewItem @{ EntryID = 'zero-before'; Subject = 'zero-before'; Start = (D '2026-12-15T23:59:00'); End = (D '2026-12-15T23:59:00') }),
  (NewItem @{ EntryID = 'spans'; Subject = 'spans'; Start = (D '2026-12-10T09:00:00'); End = (D '2026-12-20T09:00:00') }),
  (NewItem @{ EntryID = 'allday'; Subject = 'allday'; AllDayEvent = $true; Start = (D '2026-12-16T00:00:00'); End = (D '2026-12-17T00:00:00') }),
  (NewItem @{ EntryID = 'allday3'; Subject = 'allday3'; AllDayEvent = $true; Start = (D '2026-12-15T00:00:00'); End = (D '2026-12-18T00:00:00') }),
  (NewItem @{ EntryID = 'last-minute'; Subject = 'last-minute'; Start = (D '2026-12-16T23:59:00'); End = (D '2026-12-17T00:30:00') })
)
$def = NewFolder 'Calendar' 1 $items @()
NewWorld @((NewStore 'S1' $def))
Emit 'list' (RunScript $LIST ([pscustomobject]@{ from = '2026-12-16T00:00:00'; to = '2026-12-17T00:00:00' }))
`);
        const got = json(run.list) as { items: { subject: string; start: string; end: string; allDay: boolean }[]; truncated: boolean };
        expect(got.items.map(i => i.subject)).toEqual(['zero-at-from', 'spans', 'allday', 'allday3', 'last-minute']);
        expect(got.truncated).toBe(false);
        const byName = Object.fromEntries(got.items.map(i => [i.subject, i]));
        expect(byName.allday).toMatchObject({ allDay: true, start: '2026-12-16', end: '2026-12-17' });
        expect(byName.allday3).toMatchObject({ start: '2026-12-15', end: '2026-12-18' });
        expect(byName.spans.start).toMatch(/^2026-12-10T09:00:00[+-]\d{2}:\d{2}$/);
        expect(run.list.log.slice(0, 3)).toEqual(['SORT:[Start]', 'INCLUDE:True', expect.stringMatching(/^RESTRICT:\[Start\] < '.+' AND \[End\] > '.+'$/)]);
    });

    it('calls Sort, then IncludeRecurrences, then Restrict, per folder, never touches Count, and never saves or displays an item', () => {
        const run = runPs(`${FAKES}${scripts}
$a = NewFolder 'Team' 1 @((NewItem @{ EntryID = 'T1'; Subject = 't1' })) @()
$def = NewFolder 'Calendar' 1 @((NewItem @{ EntryID = 'D1'; Subject = 'd1' })) @($a)
NewWorld @((NewStore 'S1' $def))
Emit 'two' (RunScript $LIST ([pscustomobject]@{ from = '2026-12-16T00:00:00'; to = '2026-12-17T00:00:00' }))
`);
        expect(run.two.result).not.toMatch(/COUNT USED|ERR/);
        const names = run.two.log.map(l => l.split(':')[0]);
        expect(names).toEqual(['SORT', 'INCLUDE', 'RESTRICT', 'SORT', 'INCLUDE', 'RESTRICT']);
        expect(json(run.two).folders).toBe(2);
    });

    it('formats the Restrict window in the culture of the User, rounded outwards to whole minutes', () => {
        const run = runPs(`${FAKES}${scripts}
foreach ($c in 'de-DE', 'en-US', 'ja-JP') {
  [Threading.Thread]::CurrentThread.CurrentCulture = [Globalization.CultureInfo]::GetCultureInfo($c)
  $def = NewFolder 'Calendar' 1 @() @()
  NewWorld @((NewStore 'S1' $def))
  Emit $c (RunScript $LIST ([pscustomobject]@{ from = '2026-12-16T10:30:45'; to = '2026-12-17T08:15:10' }))
}
`);
        const filter = (c: string) => run[c].log.find(l => l.startsWith('RESTRICT:'))!;
        expect(filter('de-DE')).toContain("[Start] < '17.12.2026 08:16' AND [End] > '16.12.2026 10:30'");
        expect(filter('en-US')).toContain("[Start] < '12/17/2026 8:16 AM' AND [End] > '12/16/2026 10:30 AM'");
        expect(filter('ja-JP')).toContain("[Start] < '2026/12/17 8:16' AND [End] > '2026/12/16 10:30'");
    });

    it('reports exactly 500 as complete and 501 as truncated, in the script', () => {
        const run = runPs(`${FAKES}${scripts}
foreach ($n in 500, 501) {
  $items = 1..$n | ForEach-Object { NewItem @{ EntryID = "E$_"; Subject = "s$_" } }
  $def = NewFolder 'Calendar' 1 $items @()
  NewWorld @((NewStore 'S1' $def))
  Emit "n$n" (RunScript $LIST ([pscustomobject]@{ from = '2026-12-16T00:00:00'; to = '2026-12-17T00:00:00' }))
}
`);
        expect(json(run.n500).truncated).toBe(false);
        expect(json(run.n500).items).toHaveLength(500);
        expect(json(run.n501).truncated).toBe(true);
    });

    it('skips an item that raises while it is read instead of failing the whole list', () => {
        const run = runPs(`${FAKES}${scripts}
$bad = NewItem @{ EntryID = 'BAD'; Subject = 'bad' }
$bad.PSObject.Properties.Remove('Start')
$bad | Add-Member -MemberType ScriptProperty -Name Start -Value { throw 'corrupt item' }
$def = NewFolder 'Calendar' 1 @($bad, (NewItem @{ EntryID = 'OK'; Subject = 'ok' })) @()
NewWorld @((NewStore 'S1' $def))
Emit 'bad' (RunScript $LIST ([pscustomobject]@{ from = '2026-12-16T00:00:00'; to = '2026-12-17T00:00:00' }))
`);
        expect(json(run.bad).items.map((i: { subject: string }) => i.subject)).toEqual(['ok']);
    });
});

describe.skipIf(!win)('REQ_OLK_CALENDAR AC-2/AC-5: calendars and scope (real PowerShell, fake COM)', () => {
    it('offers @Default first and only appointment child folders, skips a store without a calendar, and honours account and calendar filters', () => {
        const run = runPs(`${FAKES}${scripts}
$team = NewFolder 'Team' 1 @() @()
$mailFolder = NewFolder 'Mail stuff' 0 @() @()
$tasks = NewFolder 'Tasks' 3 @() @()
$deep = NewFolder 'Deep' 1 @() @()
$nested = NewFolder 'Nested' 1 @() @($deep)
$def = NewFolder 'Calendar' 1 @() @($team, $mailFolder, $tasks, $nested)
NewWorld @((NewStore 'S1' $def), (NewStore 'S-NOCAL' $null))
Emit 'all' (RunScript $CALS ([pscustomobject]@{}))
Emit 'one' (RunScript $CALS ([pscustomobject]@{ account = 'S1' }))
Emit 'nocal' (RunScript $CALS ([pscustomobject]@{ account = 'S-NOCAL' }))
Emit 'unknown' (RunScript $CALS ([pscustomobject]@{ account = 'S-9' }))
Emit 'listTeam' (RunScript $LIST ([pscustomobject]@{ from = '2026-12-16T00:00:00'; to = '2026-12-17T00:00:00'; calendar = 'Team' }))
Emit 'listNone' (RunScript $LIST ([pscustomobject]@{ from = '2026-12-16T00:00:00'; to = '2026-12-17T00:00:00'; calendar = "'; throw 'injected'; '" }))
`);
        const names = (r: { result: string }) => json(r).map((c: { calendar: string }) => c.calendar);
        expect(names(run.all)).toEqual(['@Default', 'Team', 'Nested']);
        expect(json(run.all)[0]).toMatchObject({ account: 'S1', isDefault: true });
        expect(names(run.one)).toEqual(['@Default', 'Team', 'Nested']);
        expect(names(run.nocal)).toEqual([]);
        expect(run.unknown.result).toBe('ERR:PIM:notFound');
        expect(json(run.listTeam).folders).toBe(1);
        expect(json(run.listNone)).toMatchObject({ items: [], folders: 0 });
    });

    it.each([
        ['Jarvis: Test1', 'Test1'], ['Blue Category, Jarvis: Test1', 'Test1'], ['Jarvis: A, Jarvis: B', 'A'], ['Red,Jarvis: Test1,Green', 'Test1'],
        ['Jarvis:  Test 1  ', 'Test 1'], ['Jarvis:Test1', null], ['Jarvis: ', null], ['Jarvis:', null], ['NotJarvis: x', null], ['', null],
        ['Jarvis: Ä Ö', 'Ä Ö'],
    ])('categories "%s" give scope %j', (categories, expected) => {
        const run = runPs(`${FAKES}${scripts}
$it = NewItem @{ EntryID = 'C1'; Subject = 'c'; Categories = ${lit(categories)} }
$def = NewFolder 'Calendar' 1 @($it) @()
NewWorld @((NewStore 'S1' $def))
Emit 'cat' (RunScript $LIST ([pscustomobject]@{ from = '2026-12-16T00:00:00'; to = '2026-12-17T00:00:00' }))
`);
        const item = json(run.cat).items[0];
        expect(item.scope ?? null).toBe(expected);
        expect(run.cat.log.some(l => /SAVE|DISPLAY/.test(l))).toBe(false);
    });

    it('reads the category list with the separator of the culture of the User (semicolon in de-DE)', () => {
        const run = runPs(`${FAKES}${scripts}
[Threading.Thread]::CurrentThread.CurrentCulture = [Globalization.CultureInfo]::GetCultureInfo('de-DE')
$it = NewItem @{ EntryID = 'C1'; Subject = 'c'; Categories = 'Rot; Jarvis: Test1; Gruen' }
$def = NewFolder 'Calendar' 1 @($it) @()
NewWorld @((NewStore 'S1' $def))
Emit 'de' (RunScript $LIST ([pscustomobject]@{ from = '2026-12-16T00:00:00'; to = '2026-12-17T00:00:00' }))
`);
        expect(json(run.de).items[0].scope).toBe('Test1');
    });
});

describe.skipIf(!win)('REQ_PIM_CALENDAR AC-3/AC-6 / REQ_OLK_CALENDAR AC-6/AC-8: get and reveal (real PowerShell, fake COM)', () => {
    it('cuts the body at 20000 characters and the attendees at 100, and reports each cut only when something was cut', () => {
        const run = runPs(`${FAKES}${scripts}
function Meeting($id, $bodyLen, $n) {
  NewItem @{ EntryID = $id; Subject = 'm'; Body = ('x' * $bodyLen); Recipients = @($(if ($n -gt 0) { 1..$n }) | ForEach-Object { NewRecipient $_ 1 }) } | Out-Null
}
Meeting 'M-EDGE' 20000 100
Meeting 'M-OVER' 20001 101
Meeting 'M-EMPTY' 0 0
NewWorld @((NewStore 'S1' (NewFolder 'Calendar' 1 @() @())))
foreach ($id in 'M-EDGE', 'M-OVER', 'M-EMPTY') {
  Emit $id (RunScript $GET ([pscustomobject]@{ account = 'S1'; entryId = $id; start = (Local '2026-12-16T10:00:00') }))
}
`);
        const edge = json(run['M-EDGE']);
        expect(edge.body).toHaveLength(20000);
        expect(edge).toMatchObject({ bodyTruncated: false, attendeesTruncated: false });
        expect(edge.attendees).toHaveLength(100);
        const over = json(run['M-OVER']);
        expect(over.body).toHaveLength(20000);
        expect(over).toMatchObject({ bodyTruncated: true, attendeesTruncated: true });
        expect(over.attendees).toHaveLength(100);
        const empty = json(run['M-EMPTY']);
        expect(empty).toMatchObject({ body: '', bodyTruncated: false, attendeesTruncated: false });
        expect([].concat(empty.attendees)).toEqual([]);
    });

    it('resolves a stale or foreign handle to staleRef or notFound, and reveals only an item it could resolve', () => {
        const run = runPs(`${FAKES}${scripts}
NewItem @{ EntryID = 'MAIL'; MessageClass = 'IPM.Note' } | Out-Null
NewItem @{ EntryID = 'MOVED'; Start = (D '2026-12-16T12:00:00') } | Out-Null
NewItem @{ EntryID = 'FINE'; Start = (D '2026-12-16T10:00:00') } | Out-Null
NewItem @{ EntryID = 'SERIES'; RecurrenceState = 1; Start = (D '2026-12-01T10:00:00') } | Out-Null
NewWorld @((NewStore 'S1' (NewFolder 'Calendar' 1 @() @())))
$at = Local '2026-12-16T10:00:00'
Emit 'gone'   (RunScript $GET ([pscustomobject]@{ account = 'S1'; entryId = 'NOPE'; start = $at }))
Emit 'mail'   (RunScript $GET ([pscustomobject]@{ account = 'S1'; entryId = 'MAIL'; start = $at }))
Emit 'moved'  (RunScript $GET ([pscustomobject]@{ account = 'S1'; entryId = 'MOVED'; start = $at }))
Emit 'fine'   (RunScript $GET ([pscustomobject]@{ account = 'S1'; entryId = 'FINE'; start = $at }))
Emit 'badacc' (RunScript $GET ([pscustomobject]@{ account = 'S-9'; entryId = 'FINE'; start = $at }))
Emit 'rGone'  (RunScript $REVEAL ([pscustomobject]@{ account = 'S1'; entryId = 'NOPE'; start = $at }))
Emit 'rMail'  (RunScript $REVEAL ([pscustomobject]@{ account = 'S1'; entryId = 'MAIL'; start = $at }))
Emit 'rMoved' (RunScript $REVEAL ([pscustomobject]@{ account = 'S1'; entryId = 'MOVED'; start = $at }))
Emit 'rFine'  (RunScript $REVEAL ([pscustomobject]@{ account = 'S1'; entryId = 'FINE'; start = $at }))
Emit 'series' (RunScript $GET ([pscustomobject]@{ account = 'S1'; entryId = 'SERIES'; start = (Local '2026-12-16T10:00:00') }))
$global:NOOCC = $true
Emit 'noocc'  (RunScript $GET ([pscustomobject]@{ account = 'S1'; entryId = 'SERIES'; start = (Local '2026-12-16T10:00:00') }))
Emit 'rNoocc' (RunScript $REVEAL ([pscustomobject]@{ account = 'S1'; entryId = 'SERIES'; start = (Local '2026-12-16T10:00:00') }))
`);
        expect(run.gone.result).toBe('ERR:PIM:staleRef');
        expect(run.mail.result).toBe('ERR:PIM:notFound');
        expect(run.moved.result).toBe('ERR:PIM:staleRef');
        expect(json(run.fine).event.subject).toBe('subj');
        expect(run.badacc.result).toBe('ERR:PIM:notFound');
        expect(run.rGone.log).toEqual([]);
        expect(run.rMail.log).toEqual([]);
        expect(run.rMoved.log).toEqual([]);
        expect(run.rFine.log).toEqual(['DISPLAY:FINE']);
        expect(json(run.series).event.subject).toBe('occurrence');
        expect(run.series.log.filter(l => l.startsWith('OCC:'))).toHaveLength(1);
        expect(run.noocc.result).toBe('ERR:PIM:staleRef');
        expect(run.rNoocc.log.some(l => l.startsWith('DISPLAY'))).toBe(false);
    });

    it('never saves, displays or assigns anything in list, calendars and get', () => {
        const run = runPs(`${FAKES}${scripts}
$it = NewItem @{ EntryID = 'X1'; Subject = 'x'; Categories = 'Jarvis: A' }
$def = NewFolder 'Calendar' 1 @($it) @()
NewWorld @((NewStore 'S1' $def))
$in = [pscustomobject]@{ from = '2026-12-16T00:00:00'; to = '2026-12-17T00:00:00'; account = 'S1'; entryId = 'X1'; start = (Local '2026-12-16T10:00:00') }
Emit 'read' ((RunScript $LIST $in) + (RunScript $CALS $in) + (RunScript $GET $in))
`);
        expect(run.read.log.filter(l => /SAVE|DISPLAY/.test(l))).toEqual([]);
        expect(run.read.result).not.toMatch(/ERR/);
    });
});
