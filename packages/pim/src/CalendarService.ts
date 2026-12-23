// Implementation: SPEC_PIM_CALENDAR
// Requirements: REQ_PIM_CALENDAR

import type { PimProvider } from './api';
import {
    CALENDAR_CACHE_MAX, CALENDAR_CACHE_TTL_MS,
    type CalendarEventList, type CalendarEventsQuery,
} from './CalendarFacet';
import { DomainCache } from './DomainCache';

export const CALENDAR_VISIBLE_SETTING = 'jarvis.pim.calendar.visible';
export const DEFAULT_CALENDAR = '@Default';

export interface VisibleCalendarKey {
    provider: string;
    account: string;
    calendar: string;
}

export function formatVisibleCalendarKey(provider: string, account: string, calendar: string): string {
    return `${provider}:${account}:${calendar}`;
}

/** Splits `<provider>:<account>:<calendar>` on the first two colons so calendar names containing `:` stay intact. */
export function parseVisibleCalendarKey(key: unknown): VisibleCalendarKey | undefined {
    if (typeof key !== 'string') { return undefined; }
    const first = key.indexOf(':');
    if (first <= 0) { return undefined; }
    const second = key.indexOf(':', first + 1);
    if (second <= first + 1) { return undefined; }
    const provider = key.slice(0, first);
    const account = key.slice(first + 1, second);
    const calendar = key.slice(second + 1);
    if (!provider || !account || !calendar) { return undefined; }
    return { provider, account, calendar };
}

/**
 * Unset (`undefined`) shows `@Default` calendars only (shared calendars are opt-in).
 * An explicit empty array (`[]`) shows zero calendars. Non-empty arrays match exact keys.
 */
export function isCalendarVisible(
    allowlist: readonly string[] | undefined,
    provider: string,
    account: string,
    calendar: string,
    isDefault: boolean,
): boolean {
    if (allowlist === undefined) {
        return isDefault || calendar === DEFAULT_CALENDAR;
    }
    return allowlist.includes(formatVisibleCalendarKey(provider, account, calendar));
}

export interface CalendarUpdateEvent {
    provider: string;
    account: string | null;
    calendar: string | null;
    from: string;
    to: string;
}

export interface CalendarListOptions {
    staleWhileRevalidate?: boolean;
}

interface Entry {
    cache: DomainCache<CalendarEventList>;
    storedAt: number;
    fingerprint?: string;
    pending?: Promise<CalendarEventList>;
}

/**
 * Flat event lists per provider, account, calendar and window. `scope`, `query` and `limit` are never part of the
 * key: the tool applies them to the cached list.
 */
export class CalendarService {
    private entries = new Map<string, Entry>();
    private updateListeners = new Set<(event: CalendarUpdateEvent) => void>();

    onDidUpdate(listener: (event: CalendarUpdateEvent) => void): { dispose(): void } {
        this.updateListeners.add(listener);
        return {
            dispose: () => { this.updateListeners.delete(listener); },
        };
    }

    private emitUpdate(event: CalendarUpdateEvent): void {
        for (const listener of this.updateListeners) {
            try { listener(event); } catch { /* listener errors must not break caching */ }
        }
    }

    private cacheKey(providerId: string, query: CalendarEventsQuery): string {
        return JSON.stringify([providerId, query.account ?? null, query.calendar ?? null, query.from, query.to]);
    }

    /** Returns the cached list for this exact query without triggering any provider call. */
    getCached(provider: PimProvider, query: CalendarEventsQuery): CalendarEventList | undefined {
        const entry = this.entries.get(this.cacheKey(provider.id, query));
        return entry?.cache.get();
    }

    async list(provider: PimProvider, query: CalendarEventsQuery, options?: CalendarListOptions): Promise<CalendarEventList> {
        const facet = provider.calendar;
        if (!facet) { throw new Error(`${provider.displayName} offers no calendar`); }
        const key = this.cacheKey(provider.id, query);
        let entry = this.entries.get(key);
        if (entry) {
            this.entries.delete(key);
            this.entries.set(key, entry);
            const cached = entry.cache.get();
            if (cached && Date.now() - entry.storedAt < CALENDAR_CACHE_TTL_MS) { return cached; }
            if (cached && options?.staleWhileRevalidate) {
                if (!entry.pending) {
                    const current = entry;
                    const pending = current.cache.refresh().then(
                        list => {
                            if (this.entries.get(key) !== current) { return list; }
                            const nextFp = JSON.stringify(list);
                            const changed = current.fingerprint !== undefined && current.fingerprint !== nextFp;
                            current.fingerprint = nextFp;
                            current.storedAt = Date.now();
                            current.pending = undefined;
                            if (changed) {
                                this.emitUpdate({
                                    provider: provider.id,
                                    account: query.account ?? null,
                                    calendar: query.calendar ?? null,
                                    from: query.from,
                                    to: query.to,
                                });
                            }
                            return list;
                        },
                        () => {
                            if (this.entries.get(key) === current) { current.pending = undefined; }
                            return cached;
                        },
                    );
                    current.pending = pending;
                }
                return cached;
            }
            if (entry.pending) { return entry.pending; }
        } else {
            entry = { cache: new DomainCache(() => facet.listEvents(query)), storedAt: 0 };
            this.entries.set(key, entry);
            while (this.entries.size > CALENDAR_CACHE_MAX) {
                this.entries.delete(this.entries.keys().next().value as string);
            }
        }
        const current = entry;
        const pending = current.cache.refresh().then(
            list => {
                if (this.entries.get(key) !== current) { return list; }
                const nextFp = JSON.stringify(list);
                const changed = current.fingerprint !== undefined && current.fingerprint !== nextFp;
                current.fingerprint = nextFp;
                current.storedAt = Date.now();
                current.pending = undefined;
                if (changed) {
                    this.emitUpdate({
                        provider: provider.id,
                        account: query.account ?? null,
                        calendar: query.calendar ?? null,
                        from: query.from,
                        to: query.to,
                    });
                }
                return list;
            },
            err => {
                if (this.entries.get(key) === current) { this.entries.delete(key); }
                throw err;
            },
        );
        current.pending = pending;
        return pending;
    }

    /** Empties every cache; a read in flight does not store its result. */
    invalidate(): void {
        for (const entry of this.entries.values()) { entry.cache.invalidate(); }
        this.entries = new Map();
    }
}
