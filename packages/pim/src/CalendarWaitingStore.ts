// Implementation: SPEC_PIM_CALENDAR
// Requirements: REQ_PIM_CALENDAR

import * as vscode from 'vscode';
import type {
    CalendarEvent, CalendarParticipantInput, CalendarWaitingItem, CalendarWaitingKind,
} from './CalendarFacet';

export const CALENDAR_WAITING_STORAGE_KEY = 'jarvis.pim.calendar.waitingItems';
export const CALENDAR_AUTOSEND_KEY_PREFIX = 'jarvis.pim.calendar.autoSend.';

export interface MementoLike {
    get<T>(key: string): T | undefined;
    update(key: string, value: unknown): Thenable<void>;
}

export interface WaitingItemDraft {
    kind: CalendarWaitingKind;
    provider: string;
    account: string;
    calendar: string;
    targetKey?: CalendarWaitingItem['targetKey'];
    targetRef?: CalendarWaitingItem['targetRef'];
    startInStartTimeZone?: string;
    endInEndTimeZone?: string;
    previousStart?: string;
    previousEnd?: string;
    expectedModified?: string;
    scope?: string | null;
    subject: string;
    start: string;
    end: string;
    allDay?: boolean;
    location?: string;
    body?: string;
    busyStatus?: CalendarEvent['busyStatus'];
    sensitivity?: CalendarEvent['sensitivity'];
    reminderMinutes?: number | null;
    categories?: string[];
    startTimeZone?: string;
    endTimeZone?: string;
    patch?: CalendarWaitingItem['patch'];
    participants: CalendarParticipantInput[];
    teamsMeeting?: boolean;
    seriesScope?: 'occurrence' | 'series';
    source: 'actor' | 'user';
}

let idCounter = 0;

function nextWaitingId(now: Date): string {
    idCounter += 1;
    return `w-${now.getTime().toString(36)}-${idCounter.toString(36)}`;
}

/** Converts a waiting store entry into an overlaid `CalendarEvent` for list/calendar views. */
export function waitingItemToCalendarEvent(item: CalendarWaitingItem): CalendarEvent {
    return {
        ref: { provider: item.provider, account: item.account, id: `waiting:${item.id}` },
        calendar: item.calendar,
        subject: item.subject,
        start: item.start,
        end: item.end,
        allDay: Boolean(item.allDay),
        location: item.location ?? '',
        organizer: null,
        recurring: item.seriesScope === 'series' || item.seriesScope === 'occurrence',
        busyStatus: item.busyStatus ?? 'busy',
        responseStatus: 'organized',
        sensitivity: item.sensitivity ?? 'normal',
        ...(item.scope ? { scope: item.scope } : {}),
        ...(item.categories ? { categories: [...item.categories] } : {}),
        ...(item.teamsMeeting ? { onlineMeeting: true } : {}),
        attendees: item.participants.slice(0, 10).map(p => p.name || p.address),
        hasParticipants: item.participants.length > 0,
        ...(item.reminderMinutes !== undefined ? { reminderMinutes: item.reminderMinutes } : {}),
        ...(item.startTimeZone ? { startTimeZone: item.startTimeZone } : {}),
        ...(item.endTimeZone ? { endTimeZone: item.endTimeZone } : {}),
        ...(item.startInStartTimeZone ? { startInStartTimeZone: item.startInStartTimeZone } : {}),
        ...(item.endInEndTimeZone ? { endInEndTimeZone: item.endInEndTimeZone } : {}),
        ...(item.previousStart ? { previousStart: item.previousStart } : {}),
        ...(item.previousEnd ? { previousEnd: item.previousEnd } : {}),
        meetingStatus: 'meeting',
        lastModified: item.updatedAt,
        waiting: true,
        waitingId: item.id,
        waitingKind: item.kind,
    };
}

function eventInstantMs(value: string): number {
    const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    return day ? new Date(Number(day[1]), Number(day[2]) - 1, Number(day[3])).getTime() : Date.parse(value);
}

/** Returns true if the waiting item overlaps `[fromIso, toIso)`. */
export function waitingItemOverlapsWindow(item: CalendarWaitingItem, fromIso: string, toIso: string): boolean {
    const s = eventInstantMs(item.start);
    const e = eventInstantMs(item.end);
    const from = eventInstantMs(fromIso);
    const to = eventInstantMs(toIso);
    if (Number.isNaN(s) || Number.isNaN(e) || Number.isNaN(from) || Number.isNaN(to)) { return false; }
    if (s === e) { return s >= from && s < to; }
    return s < to && from < e;
}

/**
 * Persists waiting meeting proposals, changes, and cancellations in extension `globalState`
 * (never `settings.json`, per ADR-2 and accepted Design Review `0a25854c`).
 * Also stores per-provider auto-send flags in `globalState` (ADR-4).
 */
export class CalendarWaitingStore implements vscode.Disposable {
    private readonly _onDidChange = new vscode.EventEmitter<void>();
    readonly onDidChange = this._onDidChange.event;

    constructor(
        private readonly _storage: MementoLike,
        private readonly _now: () => Date = () => new Date(),
    ) {}

    list(): CalendarWaitingItem[] {
        const raw = this._storage.get<unknown>(CALENDAR_WAITING_STORAGE_KEY);
        if (!Array.isArray(raw)) { return []; }
        return (raw as CalendarWaitingItem[]).filter(
            item => item && typeof item === 'object' && typeof item.id === 'string' && typeof item.kind === 'string',
        );
    }

    get(id: string): CalendarWaitingItem | undefined {
        return this.list().find(item => item.id === id);
    }

    findByTargetRef(provider: string, account: string, id: string): CalendarWaitingItem | undefined {
        return this.list().find(item =>
            item.targetRef
            && item.targetRef.provider === provider
            && item.targetRef.account === account
            && item.targetRef.id === id,
        );
    }

    listForWindow(
        fromIso: string,
        toIso: string,
        filter?: { provider?: string; account?: string; calendar?: string; scope?: string },
    ): CalendarWaitingItem[] {
        return this.list().filter(item => {
            if (filter?.provider && item.provider !== filter.provider) { return false; }
            if (filter?.account && item.account !== filter.account) { return false; }
            if (filter?.calendar && item.calendar !== filter.calendar) { return false; }
            if (filter?.scope && item.scope !== filter.scope) { return false; }
            return waitingItemOverlapsWindow(item, fromIso, toIso);
        });
    }

    async add(draft: WaitingItemDraft): Promise<CalendarWaitingItem> {
        const now = this._now();
        const iso = now.toISOString();
        const items = this.list();
        const entry: CalendarWaitingItem = {
            ...draft,
            id: nextWaitingId(now),
            participants: draft.participants.map(p => ({ ...p })),
            createdAt: iso,
            updatedAt: iso,
        };
        items.push(entry);
        await this._storage.update(CALENDAR_WAITING_STORAGE_KEY, items);
        this._onDidChange.fire();
        return entry;
    }

    async upsertForTarget(draft: WaitingItemDraft): Promise<CalendarWaitingItem> {
        if (!draft.targetRef) {
            return this.add(draft);
        }
        const existing = this.findByTargetRef(draft.targetRef.provider, draft.targetRef.account, draft.targetRef.id);
        if (!existing) {
            return this.add(draft);
        }
        return (await this.update(existing.id, draft)) ?? this.add(draft);
    }

    async update(id: string, patch: Partial<Omit<CalendarWaitingItem, 'id' | 'createdAt'>>): Promise<CalendarWaitingItem | undefined> {
        const items = this.list();
        const index = items.findIndex(item => item.id === id);
        if (index < 0) { return undefined; }
        const updated: CalendarWaitingItem = {
            ...items[index],
            ...patch,
            id: items[index].id,
            createdAt: items[index].createdAt,
            updatedAt: this._now().toISOString(),
        };
        if (patch.participants) {
            updated.participants = patch.participants.map(p => ({ ...p }));
        }
        items[index] = updated;
        await this._storage.update(CALENDAR_WAITING_STORAGE_KEY, items);
        this._onDidChange.fire();
        return updated;
    }

    async remove(id: string): Promise<boolean> {
        const items = this.list();
        const next = items.filter(item => item.id !== id);
        if (next.length === items.length) { return false; }
        await this._storage.update(CALENDAR_WAITING_STORAGE_KEY, next);
        this._onDidChange.fire();
        return true;
    }

    /** Per-provider auto-send flag (stored in globalState, never settings.json; ADR-4). */
    isAutoSendEnabled(providerId: string): boolean {
        return this._storage.get<boolean>(`${CALENDAR_AUTOSEND_KEY_PREFIX}${providerId}`) === true;
    }

    async setAutoSendEnabled(providerId: string, enabled: boolean): Promise<void> {
        await this._storage.update(`${CALENDAR_AUTOSEND_KEY_PREFIX}${providerId}`, Boolean(enabled));
        this._onDidChange.fire();
    }

    dispose(): void {
        this._onDidChange.dispose();
    }
}
