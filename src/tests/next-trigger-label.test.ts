// Verifies: SPEC_UI_NEXTTRIGGER
import { describe, expect, it } from 'vitest';
import { formatFullTimestamp, nextTriggerPrefix } from '../../packages/core/src/apps/session/nextTriggerLabel';

describe('SPEC_UI_NEXTTRIGGER: nextTriggerPrefix and formatFullTimestamp', () => {
    it('prefixes same-day times with HH:MM · and no date', () => {
        const now = new Date(2026, 11, 20, 10, 0, 0);
        const sameDayFuture = new Date(2026, 11, 20, 14, 30, 0);
        const sameDayPast = new Date(2026, 11, 20, 8, 5, 0);
        expect(nextTriggerPrefix(sameDayFuture.toISOString(), now)).toBe(
            `${sameDayFuture.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} \u00b7 `,
        );
        expect(nextTriggerPrefix(sameDayPast.toISOString(), now)).toBe(
            `${sameDayPast.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} \u00b7 `,
        );
        expect(nextTriggerPrefix(sameDayPast.toISOString(), now)).not.toMatch(/overdue/i);
    });

    it('prefixes other-day times (future and past) with short date and time', () => {
        const now = new Date(2026, 11, 20, 10, 0, 0);
        const nextDay = new Date(2026, 11, 22, 9, 15, 0);
        const prevDay = new Date(2026, 11, 19, 18, 0, 0);
        expect(nextTriggerPrefix(nextDay.toISOString(), now)).toBe(
            `${nextDay.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })} ${nextDay.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} \u00b7 `,
        );
        expect(nextTriggerPrefix(prevDay.toISOString(), now)).toBe(
            `${prevDay.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' })} ${prevDay.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} \u00b7 `,
        );
    });

    it('returns empty string for missing, empty, or invalid dates', () => {
        expect(nextTriggerPrefix(undefined)).toBe('');
        expect(nextTriggerPrefix('')).toBe('');
        expect(nextTriggerPrefix('not-a-date')).toBe('');
    });

    it('formats full local timestamps with seconds and UTC offset, falling back to raw input when invalid', () => {
        const dt = new Date(2026, 11, 20, 14, 5, 9);
        const formatted = formatFullTimestamp(dt.toISOString());
        expect(formatted).toMatch(/^2026-12-20 14:05:09 UTC[+-]\d{2}:\d{2}$/);
        expect(formatFullTimestamp('invalid')).toBe('invalid');
    });
});
