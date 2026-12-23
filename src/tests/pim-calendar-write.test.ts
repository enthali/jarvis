// Tests for Slice A calendar appointment writes & K182 title-bar button
// (REQ_PIM_CALENDAR, REQ_PIM_CALENDARTOOL, REQ_PIM_CALENDARVIEW, REQ_OLK_CALENDAR).
import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { findDuplicateEvent } from '../../packages/pim/src/CalendarService';
import { runCalendarTool } from '../../packages/pim/src/CalendarTool';
import { createCalendarHostState, handleCalendarMessage } from '../../packages/pim/src/CalendarViewProvider';
import { shouldIncludeBodyPatch } from '../../packages/pim/webview/calendarLayout';
import { PimProviderRegistry } from '../../packages/pim/src/PimProviderRegistry';
import { PimError, type CalendarEvent, type CalendarEventDetail, type ItemRef, type PimProvider } from '../../packages/pim/src/api';
import { CALENDAR_WRITE_SCRIPTS } from '../../packages/pim-outlook-com/src/OutlookCalendarFacet';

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

describe('Q3-1: shouldIncludeBodyPatch (executable body-preservation rule)', () => {
    it('includes body only when loaded, non-truncated, and actually modified', () => {
        // Unloaded
        expect(shouldIncludeBodyPatch({ bodyLoaded: false, bodyTruncated: false, body: 'edited', initialBody: '' })).toBe(false);
        // Unchanged
        expect(shouldIncludeBodyPatch({ bodyLoaded: true, bodyTruncated: false, body: 'same', initialBody: 'same' })).toBe(false);
        // Truncated (even if body differs)
        expect(shouldIncludeBodyPatch({ bodyLoaded: true, bodyTruncated: true, body: 'changed', initialBody: 'long' })).toBe(false);
        // Loaded, non-truncated, and changed
        expect(shouldIncludeBodyPatch({ bodyLoaded: true, bodyTruncated: false, body: 'new text', initialBody: 'old text' })).toBe(true);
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

        const scoped = await runCalendarTool(registry, {
            action: 'setScope',
            ref: created.event.ref,
            scope: 'Crew1',
        }) as { event: CalendarEventDetail; undoId?: string };
        expect(scoped.event.scope).toBe('Crew1');
        expect(scoped.undoId).toBeUndefined();

        const del = await runCalendarTool(registry, {
            action: 'delete',
            ref: created.event.ref,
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

    it('Q2-1 / Q3-1: context-menu Edit waits for fetched detail and guards body updates with shouldIncludeBodyPatch', () => {
        const src = fs.readFileSync(path.join(root, 'packages/pim/webview/calendar.ts'), 'utf8');
        expect(src).toContain('pendingEditAfterDetail = refKey(ev.ref)');
        expect(src).toContain('selectEvent(ev)');
        expect(src).toContain('bodyLoaded: detail !== undefined');
        expect(src).toContain('shouldIncludeBodyPatch(draft)');
        expect(src).toContain('Edit in Outlook');
    });
});
