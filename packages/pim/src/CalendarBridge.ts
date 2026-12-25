// Implementation: SPEC_PIM_CALENDAR (internal view-only provider bridge, ADR-1)
// Requirements: REQ_PIM_CALENDAR

import type { ItemRef } from './api';
import type { CalendarDurableKey, CalendarWaitingItem } from './CalendarFacet';

/** Internal non-exported symbol under which a provider carries its bridge; never part of `JarvisPimApi`. */
export const INTERNAL_CALENDAR_SEND_BRIDGE_KEY = Symbol.for('jarvis.pim.internal.calendarSendBridge');

export interface CalendarSendBridge {
    sendMeeting(item: CalendarWaitingItem, target: ItemRef | undefined): Promise<{ sent: boolean; reason?: string }>;
    cancelMeeting(ref: ItemRef, expectedModified?: string, seriesScope?: 'occurrence' | 'series'): Promise<{ canceled: boolean }>;
    respondToInvitation(ref: ItemRef, response: 'accept' | 'tentative' | 'decline', seriesScope?: 'occurrence' | 'series'): Promise<{ responded: boolean }>;
    durableKey(ref: ItemRef): CalendarDurableKey | undefined;
    refOf(key: CalendarDurableKey): ItemRef;
    localTimeZoneId(): Promise<string>;
    /** Local ISO-8601 (with offset) of a wall-clock time in a provider time zone. */
    toLocalIso(wallClock: string, zoneId: string): Promise<string>;
}
