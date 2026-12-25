// Tests for Slice A calendar appointment writes & K182 title-bar button
// (REQ_PIM_CALENDAR, REQ_PIM_CALENDARTOOL, REQ_PIM_CALENDARVIEW, REQ_OLK_CALENDAR).
import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execFileSync } from 'child_process';
import { CalendarWriteQueue, findDuplicateEvent } from '../../packages/pim/src/CalendarService';
import { CalendarWaitingStore, type MementoLike } from '../../packages/pim/src/CalendarWaitingStore';
import { runCalendarTool } from '../../packages/pim/src/CalendarTool';
import { createCalendarHostState, handleCalendarMessage } from '../../packages/pim/src/CalendarViewProvider';
import { PimProviderRegistry } from '../../packages/pim/src/PimProviderRegistry';
import { PimError, type CalendarEvent, type CalendarEventDetail, type ItemRef, type PimProvider } from '../../packages/pim/src/api';
import { CALENDAR_BRIDGE_SCRIPTS, CALENDAR_WRITE_SCRIPTS } from '../../packages/pim-outlook-com/src/OutlookCalendarFacet';

const root = path.resolve(__dirname, '..', '..');

function makeDetail(over: Partial<CalendarEventDetail> = {}): CalendarEventDetail {
    return {
        ref: { provider: 'p1', account: 'a1', id: 'c:1' },
        calendar: '@Default',
        subject: 'Focus block',
        start: '2026-12-24T10:00:00+01:00',
        end: '2026-12-24T11:00:00+01:00',
        allDay: false,
        location: '',
        organizer: null,
        recurring: false,
        busyStatus: 'busy',
        responseStatus: 'none',
        sensitivity: 'normal',
        categories: [],
        onlineMeeting: false,
        hasAttachments: false,
        body: 'Deep work',
        bodyTruncated: false,
        attendees: [],
        attendeesTruncated: false,
        lastModified: '2026-12-23T14:00:00Z',
        hasParticipants: false,
        meetingStatus: 'nonMeeting',
        ...over,
    };
}

function makeWritableRegistry() {
    const store = new Map<string, CalendarEventDetail>();
    let seq = 1;
    const provider: PimProvider = {
        id: 'p1',
        displayName: 'Test Calendar',
        capabilities: {
            calendar: ['calendars', 'list', 'get', 'reveal', 'create', 'update', 'delete', 'setScope', 'setCategories'],
        },
        accounts: async () => [{ id: 'a1', displayName: 'Main' }],
        calendar: {
            listCalendars: async () => [{ account: 'a1', calendar: '@Default', isDefault: true }],
            listEvents: async () => ({
                items: [...store.values()].map(d => ({ ...d, attendees: [] as string[] })),
                truncated: false,
            }),
            getEvent: async (ref: ItemRef) => {
                const found = store.get(ref.id);
                if (!found) { throw new PimError('notFound', 'missing'); }
                return found;
            },
            revealEvent: async () => { /* noop */ },
            createEvent: async input => {
                const id = `c:${seq++}`;
                const created = makeDetail({
                    ref: { provider: 'p1', account: input.account ?? 'a1', id },
                    calendar: input.calendar ?? '@Default',
                    subject: input.subject,
                    start: input.start,
                    end: input.end,
                    allDay: input.allDay ?? false,
                    location: input.location ?? '',
                    body: input.body ?? '',
                    categories: input.categories ?? [],
                    scope: input.scope ?? undefined,
                    reminderMinutes: input.reminderMinutes,
                });
                store.set(id, created);
                return created;
            },
            updateEvent: async (ref, patch) => {
                const existing = store.get(ref.id);
                if (!existing) { throw new PimError('staleRef', 'missing'); }
                if (existing.hasParticipants) { throw new PimError('needsUserInteraction', 'has participants'); }
                if (patch.expectedModified && patch.expectedModified !== existing.lastModified) {
                    throw new PimError('staleRef', 'modified');
                }
                const updated: CalendarEventDetail = {
                    ...existing,
                    ...(patch.subject !== undefined ? { subject: patch.subject } : {}),
                    ...(patch.location !== undefined ? { location: patch.location } : {}),
                    ...(patch.scope !== undefined ? { scope: patch.scope ?? undefined } : {}),
                    ...(patch.categories !== undefined ? { categories: patch.categories } : {}),
                    lastModified: '2026-12-23T15:00:00Z',
                };
                store.set(ref.id, updated);
                return updated;
            },
            deleteEvent: async (ref, options) => {
                const existing = store.get(ref.id);
                if (!existing) { throw new PimError('staleRef', 'missing'); }
                if (existing.hasParticipants) { throw new PimError('needsUserInteraction', 'has participants'); }
                if (options?.expectedModified && options.expectedModified !== existing.lastModified) {
                    throw new PimError('staleRef', 'modified');
                }
                store.delete(ref.id);
            },
            setEventScope: async (ref, scope) => {
                const existing = store.get(ref.id);
                if (!existing) { throw new PimError('staleRef', 'missing'); }
                const updated = { ...existing, scope: scope ?? undefined };
                store.set(ref.id, updated);
                return updated;
            },
            setEventCategories: async (ref, categories) => {
                const existing = store.get(ref.id);
                if (!existing) { throw new PimError('staleRef', 'missing'); }
                const updated = { ...existing, categories };
                store.set(ref.id, updated);
                return updated;
            },
        },
    };
    const registry = new PimProviderRegistry();
    registry.add(provider);
    return { registry, store };
}

describe('Q3-3: Calendar Undo is completely removed', () => {
    it('deletes CalendarUndo.ts and rejects undo action and undoId parameter', async () => {
        expect(fs.existsSync(path.join(root, 'packages/pim/src/CalendarUndo.ts'))).toBe(false);
        const { registry } = makeWritableRegistry();
        await expect(runCalendarTool(registry, { action: 'undo' })).rejects.toThrow(/Unknown action: undo/);
        await expect(runCalendarTool(registry, { action: 'delete', ref: { provider: 'p1', account: 'a1', id: 'c:1' }, undoId: 'u1' }))
            .rejects.toThrow(/undoId/);
    });
});

describe('findDuplicateEvent (SPEC_PIM_CALENDAR)', () => {
    const existing: CalendarEvent = {
        ...makeDetail(),
        attendees: [],
    };
    it('matches normalized subject and overlapping window only', () => {
        expect(findDuplicateEvent([existing], '  focus BLOCK ', '2026-12-24T10:30:00+01:00', '2026-12-24T11:30:00+01:00')).toBeDefined();
        expect(findDuplicateEvent([existing], 'Focus block', '2026-12-24T11:00:00+01:00', '2026-12-24T12:00:00+01:00')).toBeUndefined();
        expect(findDuplicateEvent([existing], 'Other', '2026-12-24T10:00:00+01:00', '2026-12-24T11:00:00+01:00')).toBeUndefined();
    });
});

describe('runCalendarTool Slice A writes & undo (SPEC_PIM_CALENDARTOOL)', () => {
    it('rejects participants, attendees, send, and invite parameters', async () => {
        const { registry } = makeWritableRegistry();
        for (const bad of ['attendees', 'participants', 'send', 'invite']) {
            await expect(runCalendarTool(registry, { action: 'create', subject: 'X', start: '2026-12-24T10:00:00+01:00', end: '2026-12-24T11:00:00+01:00', [bad]: true }))
                .rejects.toThrow(new RegExp(bad));
        }
    });

    it('creates, detects duplicates, overrides with allowDuplicate, updates, and deletes without undoId', async () => {
        const { registry, store } = makeWritableRegistry();
        let notified = 0;
        registry.calendar.onDidUpdate(() => { notified++; });

        const created = await runCalendarTool(registry, {
            action: 'create',
            subject: 'Focus block',
            start: '2026-12-24T10:00:00+01:00',
            end: '2026-12-24T11:00:00+01:00',
            scope: 'Jarvis',
        }) as { event: CalendarEventDetail; undoId?: string };
        expect(created.event.scope).toBe('Jarvis');
        expect(created.undoId).toBeUndefined();
        expect(notified).toBe(1);

        const dup = await runCalendarTool(registry, {
            action: 'create',
            subject: 'focus block',
            start: '2026-12-24T10:30:00+01:00',
            end: '2026-12-24T11:30:00+01:00',
        }) as { duplicate: boolean };
        expect(dup.duplicate).toBe(true);

        const forced = await runCalendarTool(registry, {
            action: 'create',
            subject: 'focus block',
            start: '2026-12-24T10:30:00+01:00',
            end: '2026-12-24T11:30:00+01:00',
            allowDuplicate: true,
        }) as { event: CalendarEventDetail };
        expect(forced.event.ref.id).not.toBe(created.event.ref.id);

        const stale = await runCalendarTool(registry, {
            action: 'update',
            ref: created.event.ref,
            subject: 'Renamed',
            expectedModified: '2020-01-01T00:00:00Z',
        }) as { error: { code: string } };
        expect(stale.error.code).toBe('staleRef');

        await expect(runCalendarTool(registry, {
            action: 'setScope',
            ref: created.event.ref,
            scope: 'Crew1',
        })).rejects.toThrow(/expectedModified is required for setScope/i);

        const scoped = await runCalendarTool(registry, {
            action: 'setScope',
            ref: created.event.ref,
            scope: 'Crew1',
            expectedModified: created.event.lastModified,
        }) as { event: CalendarEventDetail; undoId?: string };
        expect(scoped.event.scope).toBe('Crew1');
        expect(scoped.undoId).toBeUndefined();

        await expect(runCalendarTool(registry, {
            action: 'delete',
            ref: created.event.ref,
        })).rejects.toThrow(/expectedModified is required for delete/i);

        const del = await runCalendarTool(registry, {
            action: 'delete',
            ref: created.event.ref,
            expectedModified: scoped.event.lastModified,
        }) as { deleted: boolean; undoId?: string };
        expect(del.deleted).toBe(true);
        expect(del.undoId).toBeUndefined();
        expect(store.has(created.event.ref.id)).toBe(false);
    });
});

describe('CalendarViewProvider Slice A host handlers (Q1-1, Q1-3)', () => {
    it('Q1-1: createEvent fills default account and calendar when omitted', async () => {
        let receivedInput: Record<string, unknown> | undefined;
        const provider: PimProvider = {
            id: 'p1',
            displayName: 'Test',
            capabilities: { calendar: ['calendars', 'list', 'get', 'reveal', 'create'] },
            accounts: async () => [{ id: 'acc-1', displayName: 'Main' }],
            calendar: {
                listCalendars: async () => [{ account: 'acc-1', calendar: '@Default', isDefault: true }],
                listEvents: async () => ({ items: [], truncated: false }),
                getEvent: async () => makeDetail(),
                revealEvent: async () => { /* noop */ },
                createEvent: async input => {
                    receivedInput = input as unknown as Record<string, unknown>;
                    return makeDetail({ ref: { provider: 'p1', account: input.account ?? '', id: 'c:new' } });
                },
            },
        };
        const registry = new PimProviderRegistry();
        registry.add(provider);
        const posted: unknown[] = [];
        await handleCalendarMessage(
            registry,
            new Map(),
            { type: 'createEvent', requestId: 1, input: { subject: 'New', start: '2026-12-24T10:00', end: '2026-12-24T11:00' } },
            msg => posted.push(msg),
            {},
            createCalendarHostState(),
        );
        expect(receivedInput).toMatchObject({ account: 'acc-1', calendar: '@Default' });
        expect(posted[0]).toMatchObject({ type: 'writeResult', action: 'create', ok: true });
    });

    it('Q1-3: setEventMetadata sequences scope then categories with fresh lastModified and emits one writeResult', async () => {
        const seenExpected: (string | undefined)[] = [];
        const provider: PimProvider = {
            id: 'p1',
            displayName: 'Test',
            capabilities: { calendar: ['calendars', 'list', 'get', 'reveal', 'setScope', 'setCategories'] },
            accounts: async () => [{ id: 'a1', displayName: 'Main' }],
            calendar: {
                listCalendars: async () => [{ account: 'a1', calendar: '@Default', isDefault: true }],
                listEvents: async () => ({ items: [], truncated: false }),
                getEvent: async () => makeDetail(),
                revealEvent: async () => { /* noop */ },
                setEventScope: async (ref, scope, opts) => {
                    seenExpected.push(opts?.expectedModified);
                    return makeDetail({ ref, scope: scope ?? undefined, lastModified: '2026-12-23T16:00:00Z' });
                },
                setEventCategories: async (ref, categories, opts) => {
                    seenExpected.push(opts?.expectedModified);
                    return makeDetail({ ref, categories, lastModified: '2026-12-23T16:00:01Z' });
                },
            },
        };
        const registry = new PimProviderRegistry();
        registry.add(provider);
        let notifications = 0;
        registry.calendar.onDidUpdate(() => { notifications++; });
        const posted: unknown[] = [];
        await handleCalendarMessage(
            registry,
            new Map(),
            {
                type: 'setEventMetadata',
                requestId: 2,
                ref: { provider: 'p1', account: 'a1', id: 'c:1' },
                scope: 'Jarvis',
                categories: ['Focus'],
                expectedModified: '2026-12-23T14:00:00Z',
            },
            msg => posted.push(msg),
            {},
            createCalendarHostState(),
        );
        expect(seenExpected).toEqual(['2026-12-23T14:00:00Z', '2026-12-23T16:00:00Z']);
        expect(notifications).toBe(1);
        expect(posted).toHaveLength(1);
        expect(posted[0]).toMatchObject({ type: 'writeResult', requestId: 2, ok: true });
    });
    it('every view write of an existing event needs the current version, also when canceling a waiting change', async () => {
        const { registry, store } = makeWritableRegistry();
        store.set('c:1', makeDetail());
        const memory = new Map<string, unknown>();
        const waitingStore = new CalendarWaitingStore({
            get: <T>(key: string) => memory.get(key) as T | undefined,
            update: async (key: string, value: unknown) => { memory.set(key, value); },
        });
        const state = createCalendarHostState();
        const delivered = new Map<string, CalendarEvent>();
        const ref = makeDetail().ref;
        const write = async (message: Record<string, unknown>) => {
            const posted: Array<{ ok: boolean; error?: { code: string; message: string }; event?: CalendarEventDetail }> = [];
            await handleCalendarMessage(registry, delivered, { requestId: 1, ref, ...message }, out => posted.push(out as never), { waitingStore }, state);
            return posted[0];
        };
        const rename = (expectedModified?: string) => write({ type: 'updateEvent', patch: { subject: 'Renamed' }, ...(expectedModified ? { expectedModified } : {}) });

        for (const type of ['updateEvent', 'deleteEvent', 'setEventScope', 'setEventCategories']) {
            const missing = await write({ type, patch: { subject: 'x' }, scope: 'x', categories: ['x'] });
            expect([missing.ok, missing.error?.message], type).toEqual([false, expect.stringContaining('expectedModified')]);
        }
        expect((await rename('2020-01-01T00:00:00Z')).error?.code).toBe('staleRef');
        const saved = await rename(makeDetail().lastModified);
        expect(saved.ok).toBe(true);
        expect((await rename(makeDetail().lastModified)).error?.code).toBe('staleRef');
        expect((await rename(saved.event!.lastModified)).ok).toBe(true);

        store.set('c:1', { ...store.get('c:1')!, hasParticipants: true, meetingStatus: 'meeting' });
        const staged = await write({ type: 'updateEvent', patch: { location: 'Room' }, expectedModified: store.get('c:1')!.lastModified });
        const waitingRef = staged.event!.ref;
        const unchanged = store.get('c:1')!;
        store.set('c:1', { ...unchanged, lastModified: 'changed on the phone' });
        expect((await write({ type: 'deleteEvent', ref: waitingRef })).error?.code).toBe('staleRef');
        expect(waitingStore.list().map(item => item.kind)).toEqual(['updateMeeting']);
        store.set('c:1', unchanged);
        expect((await write({ type: 'deleteEvent', ref: waitingRef })).ok).toBe(true);
        expect(waitingStore.list().map(item => item.kind)).toEqual(['cancelMeeting']);
    });
});

describe.skipIf(process.platform !== 'win32')('Send script: the placeholder goes only after a confirmed send (real PowerShell, fake COM)', () => {
    const fakes = `
function NewItem($id) {
    $item = [pscustomobject]@{ EntryID = $id; MeetingStatus = 0; Location = ''; Body = ''; RecurrenceState = 0; Mark = 0; Parent = $folder; Recipients = NewRecipients }
    $item | Add-Member ScriptProperty PropertyAccessor { $p = [pscustomobject]@{ item = $this }; $p | Add-Member ScriptMethod GetProperty { param($n) [datetime]::new([long]$this.item.Mark) } -PassThru }
    $item | Add-Member ScriptMethod Save { $items[$this.EntryID] = $this }
    $item | Add-Member ScriptMethod Close { param($mode) [void]$calls.Add("close $($this.EntryID)") }
    $item | Add-Member ScriptMethod Display { $this.Body = 'https://teams.microsoft.com/meet/1' }
    $item | Add-Member ScriptMethod Send { $who = ($this.Recipients.list | ForEach-Object { " $($_.Address)=$($_.Type)" }) -join ''; [void]$calls.Add("send $($this.EntryID)$who"); if ($accepts) { $this.Mark = 5 } }
    $item | Add-Member ScriptMethod Delete { [void]$calls.Add("delete $($this.EntryID)") }
    $items[$id] = $item
    $item
}
function NewRecipient($address, $type) {
    [pscustomobject]@{ Address = $address; Type = $type } | Add-Member ScriptMethod Resolve { $true } -PassThru
}
function NewRecipients {
    $list = [pscustomobject]@{ list = New-Object System.Collections.ArrayList }
    $list | Add-Member ScriptProperty Count { $this.list.Count }
    $list | Add-Member ScriptMethod Item { param($i) $this.list[$i - 1] }
    $list | Add-Member ScriptMethod Remove { param($i) $this.list.RemoveAt($i - 1) }
    $list | Add-Member ScriptMethod Add { param($address) $r = NewRecipient $address 1; [void]$this.list.Add($r); $r }
    $list
}
$items = @{}
$folder = [pscustomobject]@{ Items = [pscustomobject]@{} }
$folder.Items | Add-Member ScriptMethod Add { param($type) NewItem 'copy' }
$null = NewItem 'placeholder'
function StoreOf($a) { [pscustomobject]@{ StoreID = 'S1' } }
function ResolveEvent($s, $e, $t) { $items[$e] }
function CheckModified {}
function SeriesTarget($i, $s) { $i }
function CopyAppointment($from, $to) {}
function OrganizerName($i) { '' }
function OrganizerAddress($i) { '' }
function IsOrganizer($r, $n, $a) { $false }
function RecipientSmtp($r) { $r.Address }
function Snapshot($i) { 'same' }
function HasOtherParticipants($i) { $false }
`;

    function send(teamsMeeting: boolean, accepts: boolean, recurrence = 0, kind = 'newMeeting', participant = ''): { result: { sent: boolean; reason: string }; calls: string } {
        const [address, was, wanted] = participant.split(':');
        const script = [
            `$accepts = $${accepts}`,
            `$calls = New-Object System.Collections.ArrayList`,
            `$ns = [pscustomobject]@{}`,
            `$ns | Add-Member ScriptMethod GetItemFromID { param($id, $store) $items[$id] }`,
            `$ol = [pscustomobject]@{ Session = $ns }`,
            `$in = [pscustomobject]@{ account = 'S1'; entryId = 'placeholder'; start = ''; kind = '${kind}'; teamsMeeting = $${teamsMeeting}; participants = @(${participant ? `[pscustomobject]@{ address = '${address}'; role = '${wanted}' }` : ''}) }`,
            CALENDAR_BRIDGE_SCRIPTS.sendMeeting.replace('$store = StoreOf $in.account', () => [
                fakes,
                `$items['placeholder'].RecurrenceState = ${recurrence}`,
                participant ? `[void]$items['placeholder'].Recipients.list.Add((NewRecipient '${address}' ${was}))` : '',
                '$store = StoreOf $in.account',
            ].join('\n')),
            `$calls -join ','`,
        ].join('\n');
        const file = path.join(os.tmpdir(), `jarvis-send-${process.pid}-${teamsMeeting}-${accepts}-${recurrence}-${kind}.ps1`);
        fs.writeFileSync(file, '\ufeff' + script);
        try {
            const [json, calls] = execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', file], { encoding: 'utf8' })
                .trim().split(/\r?\n/);
            return { result: JSON.parse(json), calls };
        } finally {
            fs.rmSync(file, { force: true });
        }
    }

    it.each([false, true])('new meeting, Online meeting %s', teams => {
        const closed = teams ? 'close copy,' : '';
        expect(send(teams, true)).toEqual({ result: { sent: true, reason: '' }, calls: `${closed}send copy,delete placeholder` });
        const refused = send(teams, false);
        expect(refused.result.sent).toBe(false);
        expect(refused.calls).toBe(`${closed}send copy,delete copy`);
    }, 60_000);

    it('never copies a series, so its recurrence survives', () => {
        expect(send(true, true, 1)).toEqual({ result: { sent: true, reason: '' }, calls: 'close placeholder,send placeholder' });
    }, 60_000);

    it('sends a changed participant role', () => {
        expect(send(false, true, 0, 'updateMeeting', 'alex@example.com:1:optional').calls).toBe('send placeholder alex@example.com=2');
    }, 60_000);
});

describe('CALENDAR_WRITE_SCRIPTS safety & K182 manifest button', () => {
    it('write scripts use Save() only, never Send/Respond/Display, and guard update/delete on participants', () => {
        for (const [name, script] of Object.entries(CALENDAR_WRITE_SCRIPTS)) {
            expect(script, name).not.toMatch(/\.(Send|Respond|Display)\s*\(/);
            if (name !== 'delete') {
                expect(script, name).toContain('$it.Save()');
            }
            if (name === 'update' || name === 'delete') {
                expect(script, name).toContain('RequireNoParticipants');
                expect(script, name).toContain('function HasOtherParticipants($it)');
            }
            if (name !== 'create') {
                expect(script, name).toContain('CheckModified');
            }
        }
    });

    it('contributes jarvis.openCalendar in ACTORS view/title at navigation@3 next to Tasks (K182)', () => {
        const manifest = JSON.parse(fs.readFileSync(path.join(root, 'packages/pim/package.json'), 'utf8'));
        const cmd = manifest.contributes.commands.find((c: { command: string }) => c.command === 'jarvis.openCalendar');
        expect(cmd.icon).toBe('$(calendar)');
        const titleEntries = manifest.contributes.menus['view/title'];
        expect(titleEntries).toContainEqual({
            command: 'jarvis.openCalendar',
            when: 'view == jarvisActors && jarvis.pim.hasCalendarProviders',
            group: 'navigation@3',
        });
    });

    it('K184: CalendarWriteQueue serializes per-provider writes in FIFO order even after rejection', async () => {
        const queue = new CalendarWriteQueue();
        const order: string[] = [];
        let releaseFirst!: () => void;
        const firstGate = new Promise<void>(resolve => { releaseFirst = resolve; });

        const p1 = queue.enqueue('outlook', async () => {
            order.push('1-start');
            await firstGate;
            order.push('1-fail');
            throw new Error('boom');
        });
        const p2 = queue.enqueue('outlook', async () => {
            order.push('2-start');
            order.push('2-end');
            return 'ok';
        });
        await Promise.resolve();
        expect(order).toEqual(['1-start']);
        releaseFirst();
        await expect(p1).rejects.toThrow('boom');
        await expect(p2).resolves.toBe('ok');
        expect(order).toEqual(['1-start', '1-fail', '2-start', '2-end']);
    });

    it('K185: write scripts assign StartTimeZone/EndTimeZone before StartInStartTimeZone/EndInEndTimeZone', () => {
        const createScript = CALENDAR_WRITE_SCRIPTS.create;
        const startTzPos = createScript.indexOf('$it.StartTimeZone = $tzStart');
        const startInTzPos = createScript.indexOf('$it.StartInStartTimeZone =');
        const endTzPos = createScript.indexOf('$it.EndTimeZone = $tzEnd');
        const endInTzPos = createScript.indexOf('$it.EndInEndTimeZone =');
        expect(startTzPos).toBeGreaterThan(-1);
        expect(startInTzPos).toBeGreaterThan(startTzPos);
        expect(endTzPos).toBeGreaterThan(-1);
        expect(endInTzPos).toBeGreaterThan(endTzPos);
    });

    it('K186: CalendarTool stages participant meetings in CalendarWaitingStore and overlays them in list', async () => {
        const memData = new Map<string, unknown>();
        const memento: MementoLike = {
            get: <T>(k: string) => memData.get(k) as T | undefined,
            update: async (k: string, v: unknown) => { memData.set(k, v); },
        };
        const waitingStore = new CalendarWaitingStore(memento);
        await waitingStore.setAutoSendEnabled('p1', false);
        expect(waitingStore.isAutoSendEnabled('p1')).toBe(false);

        let createCalls = 0;
        const registry = new PimProviderRegistry();
        registry.add({
            id: 'p1',
            displayName: 'TestCal',
            capabilities: { calendar: ['calendars', 'list', 'get', 'reveal', 'create'] },
            accounts: async () => [{ id: 'a1', displayName: 'Primary' }],
            calendar: {
                listCalendars: async () => [{ account: 'a1', calendar: '@Default', isDefault: true }],
                listEvents: async () => ({ items: [], truncated: false }),
                getEvent: async () => makeDetail({ subject: 'Design Sync' }),
                revealEvent: async () => {},
                createEvent: async input => {
                    createCalls++;
                    return makeDetail({ subject: input.subject, start: input.start, end: input.end });
                },
            },
        });

        const staged = await runCalendarTool(registry, {
            action: 'create',
            subject: 'Design Sync',
            start: '2026-12-24T14:00:00+01:00',
            end: '2026-12-24T15:00:00+01:00',
            scope: 'Team',
            participants: [{ address: 'alex@example.com', role: 'required' }],
            teamsMeeting: true,
        }, new Date('2026-12-24T08:00:00+01:00'), { waitingStore }) as { waiting?: boolean; waitingItem?: { id: string } };

        expect(staged.waiting).toBe(true);
        // The appointment is saved as a personal placeholder; only the invitation waits
        expect(createCalls).toBe(1);
        expect(waitingStore.list()).toHaveLength(1);

        const listed = await runCalendarTool(registry, {
            action: 'list',
            from: '2026-12-24',
            to: '2026-12-24',
        }, new Date('2026-12-24T08:00:00+01:00'), { waitingStore }) as { items: CalendarEvent[] };

        expect(listed.items).toHaveLength(1);
        expect(listed.items[0].waiting).toBe(true);
        expect(listed.items[0].subject).toBe('Design Sync');
        expect(Object.keys(CALENDAR_BRIDGE_SCRIPTS)).toEqual(['sendMeeting', 'cancelMeeting', 'respondInvitation']);
    });
});
