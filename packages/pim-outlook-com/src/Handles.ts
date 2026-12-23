// Implementation: SPEC_OLK_MAILREAD, SPEC_OLK_CALENDAR
// Requirements: REQ_OLK_MAILREAD, REQ_OLK_CALENDAR

import { createHash } from 'crypto';
import { PimError } from './ComRunner';

const ENTRY_HANDLE_PREFIX = 'h:';
const CALENDAR_HANDLE_PREFIX = 'c:';
const ENTRY_DIGITS = 10;
const ENTRY_MAP_MAX = 2_000;

function sha256Hex(text: string): string {
    return createHash('sha256').update(text, 'utf8').digest('hex');
}

/** `a` plus the first 8 hex digits of the SHA-256 of the StoreID: stateless and stable across sessions. */
export function accountHandle(storeId: string): string {
    return `a${sha256Hex(storeId).slice(0, 8)}`;
}

/**
 * Handles of calendar occurrences (SPEC_OLK_CALENDAR): occurrences of one series can share the EntryID of the master,
 * so the handle hashes EntryID and occurrence start. It resolves through a bounded in-memory map, separate from the
 * mail handles; after an extension reload or eviction it is unknown (`staleRef`).
 */
export class CalendarHandles {
    private readonly entries = new Map<string, { entryId: string; start: string }>();

    /** `start` is the occurrence start in UTC, `Z` form. */
    mint(entryId: string, start: string): string {
        const hash = sha256Hex(`${entryId}|${start}`);
        let digits = ENTRY_DIGITS;
        for (; digits < hash.length; digits += 2) {
            const known = this.entries.get(hash.slice(0, digits));
            if (known === undefined || (known.entryId === entryId && known.start === start)) { break; }
        }
        const handle = hash.slice(0, digits);
        this.entries.delete(handle);
        this.entries.set(handle, { entryId, start });
        if (this.entries.size > ENTRY_MAP_MAX) {
            this.entries.delete(this.entries.keys().next().value as string);
        }
        return CALENDAR_HANDLE_PREFIX + handle;
    }

    /** A calendar handle gives its pair; another id (a mail ref) is `notFound`, an unknown calendar handle `staleRef`. */
    resolve(id: string): { entryId: string; start: string } {
        if (!id.startsWith(CALENDAR_HANDLE_PREFIX)) { throw new PimError('notFound', 'the ref is not a calendar event'); }
        const pair = this.entries.get(id.slice(CALENDAR_HANDLE_PREFIX.length));
        if (pair === undefined) { throw new PimError('staleRef', 'the event can no longer be resolved; list again'); }
        return pair;
    }
}

/**
 * Short stand-ins for the long EntryID of a mail without Message-ID. A hash cannot be reversed, so the handle
 * resolves through a bounded in-memory map; after an extension reload or eviction it is unknown (`staleRef`).
 */
export class EntryHandles {
    private readonly entries = new Map<string, string>();

    /** Replaces an `e:<EntryID>` id by its handle; every other id is returned unchanged. */
    mint(id: string): string {
        if (!id.startsWith('e:') || id.length === 2) { return id; }
        const entryId = id.slice(2);
        const hash = sha256Hex(entryId);
        let digits = ENTRY_DIGITS;
        for (; digits < hash.length; digits += 2) {
            const known = this.entries.get(hash.slice(0, digits));
            if (known === undefined || known === entryId) { break; }
        }
        const handle = hash.slice(0, digits);
        this.entries.delete(handle);
        this.entries.set(handle, entryId);
        if (this.entries.size > ENTRY_MAP_MAX) {
            this.entries.delete(this.entries.keys().next().value as string);
        }
        return ENTRY_HANDLE_PREFIX + handle;
    }

    /** Turns a fallback handle back into the `e:<EntryID>` id the scripts resolve; other ids pass through. */
    resolve(id: string): string {
        if (!id.startsWith(ENTRY_HANDLE_PREFIX)) { return id; }
        const entryId = this.entries.get(id.slice(ENTRY_HANDLE_PREFIX.length));
        if (entryId === undefined) { throw new PimError('staleRef', 'the mail can no longer be resolved; list again'); }
        return `e:${entryId}`;
    }
}
