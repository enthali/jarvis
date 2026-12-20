// Implementation: SPEC_PIM_CALENDAR
// Requirements: REQ_PIM_CALENDAR

import type { PimProvider } from './api';
import {
    CALENDAR_CACHE_MAX, CALENDAR_CACHE_TTL_MS,
    type CalendarEventList, type CalendarEventsQuery,
} from './CalendarFacet';
import { DomainCache } from './DomainCache';

interface Entry {
    cache: DomainCache<CalendarEventList>;
    storedAt: number;
    pending?: Promise<CalendarEventList>;
}

/**
 * Flat event lists per provider, account, calendar and window. `scope`, `query` and `limit` are never part of the
 * key: the tool applies them to the cached list.
 */
export class CalendarService {
    private entries = new Map<string, Entry>();

    async list(provider: PimProvider, query: CalendarEventsQuery): Promise<CalendarEventList> {
        const facet = provider.calendar;
        if (!facet) { throw new Error(`${provider.displayName} offers no calendar`); }
        const key = JSON.stringify([provider.id, query.account ?? null, query.calendar ?? null, query.from, query.to]);
        let entry = this.entries.get(key);
        if (entry) {
            this.entries.delete(key);
            this.entries.set(key, entry);
            const cached = entry.cache.get();
            if (cached && Date.now() - entry.storedAt < CALENDAR_CACHE_TTL_MS) { return cached; }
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
                current.storedAt = Date.now();
                current.pending = undefined;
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
