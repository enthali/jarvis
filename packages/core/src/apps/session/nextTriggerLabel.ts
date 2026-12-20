// Implementation: SPEC_UI_NEXTTRIGGER
// Requirements: REQ_AUT_HEARTBEATVIEW, REQ_MSG_REMINDERS_VIEW

function pad2(n: number): string {
    return n < 10 ? `0${n}` : String(n);
}

function isSameLocalDay(a: Date, b: Date): boolean {
    return a.getFullYear() === b.getFullYear()
        && a.getMonth() === b.getMonth()
        && a.getDate() === b.getDate();
}

/**
 * Prefix for HEARTBEAT and REMINDERS tree labels:
 * - Same local day: `HH:MM · `
 * - Another local day: `<weekday short> <day> <month short> HH:MM · `
 * - Missing or invalid date: `''`
 */
export function nextTriggerPrefix(iso: string | undefined, now: Date = new Date()): string {
    if (!iso) { return ''; }
    const dt = new Date(iso);
    if (!Number.isFinite(dt.getTime())) { return ''; }
    const time = dt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (isSameLocalDay(dt, now)) {
        return `${time} \u00b7 `;
    }
    const datePart = dt.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
    return `${datePart} ${time} \u00b7 `;
}

/** Full local timestamp with seconds and UTC offset (`YYYY-MM-DD HH:MM:SS UTC±HH:MM`); `iso` itself when invalid. */
export function formatFullTimestamp(iso: string): string {
    const dt = new Date(iso);
    if (!Number.isFinite(dt.getTime())) { return iso; }
    const offsetMin = -dt.getTimezoneOffset();
    const sign = offsetMin >= 0 ? '+' : '-';
    const abs = Math.abs(offsetMin);
    const offH = pad2(Math.floor(abs / 60));
    const offM = pad2(abs % 60);
    return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())} `
        + `${pad2(dt.getHours())}:${pad2(dt.getMinutes())}:${pad2(dt.getSeconds())} `
        + `UTC${sign}${offH}:${offM}`;
}
