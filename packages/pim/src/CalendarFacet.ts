// Implementation: SPEC_PIM_CALENDAR
// Requirements: REQ_PIM_CALENDAR

import type { CallOptions, ItemRef } from './api';
import type { MailAddress } from './MailFacet';

/** Reserved calendar name: the default calendar of an account. */
export const DEFAULT_CALENDAR = '@Default';
/** Events per `listEvents` call. */
export const CALENDAR_FETCH_CAP = 500;
export const CALENDAR_CACHE_TTL_MS = 60_000;
/** Cached windows. */
export const CALENDAR_CACHE_MAX = 16;
/** Longest window the tool accepts. */
export const CALENDAR_MAX_DAYS = 92;

export interface CalendarInfo { account: string; calendar: string; isDefault: boolean }

/** Window `[from, to)`; both are ISO-8601 date-times with offset. */
export interface CalendarEventsQuery {
    account?: string;       // omitted: every account of the provider
    calendar?: string;      // DEFAULT_CALENDAR or a calendar name; omitted: every calendar of the account
    from: string;
    to: string;
}

export interface CalendarEvent {
    ref: ItemRef;
    calendar: string;
    subject: string;
    start: string;          // ISO-8601 with local offset; all-day: YYYY-MM-DD
    end: string;            // all-day: YYYY-MM-DD of the first day after the event
    allDay: boolean;
    location: string;
    organizer: MailAddress | null;     // address '' in lists, resolved by getEvent
    recurring: boolean;     // the event is an occurrence of a series
    busyStatus: 'free' | 'tentative' | 'busy' | 'outOfOffice' | 'workingElsewhere';
    responseStatus: 'none' | 'organized' | 'tentative' | 'accepted' | 'declined' | 'notResponded';
    sensitivity: 'normal' | 'personal' | 'private' | 'confidential';
    scope?: string;         // Actor name the User assigned; omitted when none
    categories?: string[];  // category names of the event (also 'Jarvis: X'); [] when none
    onlineMeeting?: boolean; // provider recognises an online meeting
    hasAttachments?: boolean;
    attendees?: string[];   // at most 10 display names (required and optional); [] when none
}

export interface CalendarAttendee {
    name: string;
    address: string;        // '' when unresolved
    role: 'required' | 'optional' | 'resource';
    response: CalendarEvent['responseStatus'];
}

export interface CalendarEventDetail extends Omit<CalendarEvent, 'attendees'> {
    body: string;           // plain text, at most 20 000 characters
    bodyTruncated: boolean;
    attendees: CalendarAttendee[];     // at most 100
    attendeesTruncated: boolean;
}

export interface CalendarEventList { items: CalendarEvent[]; truncated: boolean }

/** Read-only by design: no member writes, answers or sends. */
export interface CalendarFacet {
    listCalendars(account: string | undefined, options?: CallOptions): Promise<CalendarInfo[]>;
    listEvents(query: CalendarEventsQuery, options?: CallOptions): Promise<CalendarEventList>;
    getEvent(ref: ItemRef, options?: CallOptions): Promise<CalendarEventDetail>;
    revealEvent(ref: ItemRef, options?: CallOptions): Promise<void>;
}
