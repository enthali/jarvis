// Implementation: SPEC_PIM_CALENDARVIEW (auto-save K184, live overwrite, conflicts)
// Requirements: REQ_PIM_CALENDARVIEW
// Per-event editing session of the side panel: all form state belongs to one event and is never shared.

import type { LayoutEvent } from './calendarLayout';
import {
    applyEdit, changesBetween, formFromEvent, hasChanges, newForm, rangeOf,
    type PaneDetail, type PaneForm, type Participant,
} from './paneModel';

export const SAVE_DEBOUNCE_MS = 350;

export interface SessionHost {
    post(msg: Record<string, unknown>): void;
    setTimer(fn: () => void, ms: number): number;
    clearTimer(handle: number): void;
    render(): void;
    toast(text: string, isError: boolean): void;
    closed(session: PaneSession): void;
}

export interface WaitingLike {
    id: string;
    participants: Participant[];
    teamsMeeting?: boolean;
}

let requestCounter = 0;
export function nextRequestId(): number {
    requestCounter += 1;
    return requestCounter;
}

export class PaneSession {
    ev: LayoutEvent | undefined;
    detail: PaneDetail | undefined;
    detailError: string | undefined;
    base: PaneForm;
    form: PaneForm;
    calendarKey: string;
    expectedModified: string | undefined;
    seriesScope: 'occurrence' | 'series' | undefined;
    error: string | undefined;
    /** Why a send or delete did nothing; unlike `error` the item itself is saved. */
    notice: string | undefined;    conflict: PaneDetail | undefined;
    open = true;
    /** The User's own choice; without participants nothing else remembers it. */
    private wantsOnline: boolean | undefined;
    /** Set once the User changed something; closing such a pane may trigger an armed auto-send. */
    touched = false;
    private saving: { requestId: number; sent: PaneForm; after?: () => void } | undefined;
    private detailRequest: number | undefined;
    private detailPurpose: 'load' | 'conflict' = 'load';
    private timer: number | undefined;
    private queued: { action: () => void; abort: () => void } | undefined;

    private constructor(private readonly host: SessionHost, readonly isNew: boolean, form: PaneForm, calendarKey: string) {
        this.base = form;
        this.form = form;
        this.calendarKey = calendarKey;
    }

    static draft(host: SessionHost, day: string, fromTime: string, toTime: string, calendarKey: string): PaneSession {
        return new PaneSession(host, true, newForm(day, fromTime, toTime), calendarKey);
    }

    static forEvent(host: SessionHost, ev: LayoutEvent, waiting?: WaitingLike): PaneSession {
        const session = new PaneSession(host, false, formFromEvent(ev, undefined, waiting), '');
        session.ev = ev;
        session.expectedModified = ev.lastModified;
        session.calendarKey = `${ev.ref.provider}:${ev.ref.account}:${ev.calendar}`;
        session.requestDetail('load');
        return session;
    }

    get isDraft(): boolean { return this.ev === undefined; }
    get ref(): LayoutEvent['ref'] | undefined { return this.ev?.ref; }
    get isSaving(): boolean { return this.saving !== undefined || this.timer !== undefined; }
    get isDirty(): boolean { return hasChanges(changesBetween(this.base, this.form)); }
    get detailLoading(): boolean { return this.detailRequest !== undefined; }
    /** A rejected save waits for the User's choice, including while the current item is still being read. */
    get inConflict(): boolean {
        return this.conflict !== undefined || (this.detailPurpose === 'conflict' && this.detailRequest !== undefined);
    }

    private requestDetail(purpose: 'load' | 'conflict'): void {
        if (!this.ref) { return; }
        this.detailPurpose = purpose;
        this.detailRequest = nextRequestId();
        this.host.post({ type: 'detail', requestId: this.detailRequest, ref: this.ref });
    }

    /** True when the answer belongs to this session. */
    onDetail(msg: { requestId: number; event?: PaneDetail; error?: { code: string; message: string } }, waiting?: WaitingLike): boolean {
        if (msg.requestId !== this.detailRequest) { return false; }
        this.detailRequest = undefined;
        if (!msg.event) {
            this.detailError = msg.error ? `${msg.error.message} (${msg.error.code})` : 'Details are not available.';
            if (this.detailPurpose === 'conflict') { this.error = 'Not saved: the item changed in Outlook and cannot be read again.'; }
            this.host.render();
            return true;
        }
        this.detailError = undefined;
        if (this.detailPurpose === 'conflict') {
            this.conflict = msg.event;
        } else {
            this.adopt(msg.event, waiting);
        }
        this.host.render();
        return true;
    }

    private baseOf(ev: LayoutEvent, detail?: PaneDetail, waiting?: WaitingLike): PaneForm {
        const form = formFromEvent(ev, detail, waiting);
        return waiting || this.wantsOnline === undefined ? form : { ...form, teams: this.wantsOnline };
    }

    /** Takes the live item as the new truth and keeps local edits that are not yet saved. */
    private adopt(detail: PaneDetail, waiting?: WaitingLike): void {
        const pending = this.isDirty ? changesBetween(this.base, this.form) : undefined;
        const local = this.form;
        this.detail = detail;
        this.ev = { ...detail, attendees: detail.attendees.map(a => a.name || a.address) };
        this.expectedModified = detail.lastModified;
        this.base = this.baseOf(this.ev, detail, waiting);
        if (!pending) {
            this.form = this.base;
            return;
        }
        const keep: Partial<PaneForm> = {};
        for (const key of Object.keys(local) as (keyof PaneForm)[]) {
            if (local[key] !== undefined && key in pending.patch) { (keep as Record<string, unknown>)[key] = local[key]; }
        }
        if ('start' in pending.patch) {
            Object.assign(keep, {
                day: local.day, endDay: local.endDay, fromTime: local.fromTime, toTime: local.toTime,
                allDay: local.allDay, startZone: local.startZone, endZone: local.endZone,
            });
        }
        if (pending.participants) { keep.participants = local.participants; }
        if (pending.teamsMeeting !== undefined) { keep.teams = local.teams; }
        this.form = { ...this.base, ...keep };
    }

    /** A reload of the calendar: overwrite the panel live unless the User has unsaved input. */
    refresh(items: readonly LayoutEvent[], waiting?: WaitingLike, inRange: (ev: LayoutEvent) => boolean = () => true): void {
        if (!this.ref || this.isSaving) { return; }
        const id = this.ref.id;
        const fresh = items.find(i => i.ref.id === id && i.ref.provider === this.ref!.provider);
        if (!fresh) {
            // An item outside the loaded window is not gone
            if (!this.isDirty && inRange(this.ev!)) { this.close(false); }
            return;
        }
        if (fresh.lastModified === this.expectedModified && fresh.waitingKind === this.ev?.waitingKind) { return; }
        if (this.isDirty) { return; }
        this.ev = fresh;
        this.expectedModified = fresh.lastModified;
        // Keep participants and notes on screen until the fresh detail arrives
        const kept = this.detail && { ...this.detail, ...fresh, attendees: this.detail.attendees };
        this.base = this.baseOf(fresh, kept, waiting);
        this.form = this.base;
        this.requestDetail('load');
        this.host.render();
    }

    edit(patch: Partial<PaneForm>): void {
        this.form = applyEdit(this.form, patch);
        if (patch.teams !== undefined) { this.wantsOnline = patch.teams; }
        this.touched = true;
        this.error = undefined;
        this.notice = undefined;
        this.schedule();
        this.host.render();
    }

    /** Target calendar of a draft; it is fixed once the item exists. */
    setCalendar(key: string): void {
        if (!this.isDraft) { return; }
        this.calendarKey = key;
        this.schedule();
        this.host.render();
    }

    private schedule(): void {
        if (this.timer !== undefined) { this.host.clearTimer(this.timer); }
        this.timer = this.host.setTimer(() => {
            this.timer = undefined;
            this.flush();
        }, SAVE_DEBOUNCE_MS);
    }

    /** Sends the unsaved changes now; while a save runs, the next one follows its result. */
    flush(): void {
        if (this.timer !== undefined) {
            this.host.clearTimer(this.timer);
            this.timer = undefined;
        }
        if (this.saving || this.inConflict) { return; }
        const subject = this.form.subject.trim();
        if (!subject) {
            if (!this.isDraft && this.isDirty) {
                this.error = 'Title is required.';
                this.host.render();
            }
            return;
        }
        if (this.isDraft) {
            const [provider, account, ...rest] = this.calendarKey.split(':');
            if (!provider || !account || rest.length === 0) {
                this.error = 'No target calendar available.';
                this.host.render();
                return;
            }
            const f = this.form;
            const requestId = nextRequestId();
            this.saving = { requestId, sent: f };
            this.host.post({
                type: 'createEvent',
                requestId,
                input: {
                    provider, account, calendar: rest.join(':'), subject, ...rangeOf(f), allDay: f.allDay,
                    location: f.location, body: f.body, busyStatus: f.busyStatus, sensitivity: f.sensitivity,
                    reminderMinutes: f.reminderMinutes, categories: f.categories, scope: f.scope || null,
                    ...(!f.allDay && f.startZone ? { startTimeZone: f.startZone } : {}),
                    ...(!f.allDay && f.endZone ? { endTimeZone: f.endZone } : {}),
                },
                ...(f.participants.length > 0 ? { participants: f.participants } : {}),
                ...(f.teams ? { teamsMeeting: true } : {}),
            });
            this.host.render();
            return;
        }
        const changes = changesBetween(this.base, this.form);
        if (!hasChanges(changes)) { return; }
        const requestId = nextRequestId();
        this.saving = { requestId, sent: this.form };
        this.host.post({
            type: 'updateEvent',
            requestId,
            ref: this.ref,
            patch: changes.patch,
            ...(changes.participants ? { participants: changes.participants } : {}),
            // Only the User's own choice: a checkbox that merely shows an existing meeting asks for no link
            ...(this.wantsOnline !== undefined && (changes.teamsMeeting !== undefined || changes.participants)
                ? { teamsMeeting: this.wantsOnline }
                : {}),
            ...(this.seriesScope ? { seriesScope: this.seriesScope } : {}),
            ...(this.expectedModified ? { expectedModified: this.expectedModified } : {}),
        });
        this.host.render();
    }

    /** True when the result belongs to this session. */
    onWriteResult(msg: {
        requestId: number; ok: boolean; event?: PaneDetail; error?: { code: string; message: string };
    }, waiting?: WaitingLike): boolean {
        if (!this.saving || msg.requestId !== this.saving.requestId) { return false; }
        const { sent } = this.saving;
        this.saving = undefined;
        if (!msg.ok) {
            if (msg.error?.code === 'staleRef' && !this.isDraft) {
                this.requestDetail('conflict');
            } else {
                this.error = msg.error ? `${msg.error.message} (${msg.error.code})` : 'Save failed.';
            }
            this.queued?.abort();
            this.queued = undefined;
            this.host.toast(msg.error?.message ?? 'Save failed.', true);
            this.host.render();
            return true;
        }
        this.error = undefined;
        if (msg.event) {
            const local = this.form;
            this.base = sent;
            this.form = local;
            this.adopt(msg.event, waiting);
        } else {
            this.base = sent;
        }
        if (this.isDirty) {
            this.flush();
        } else if (this.queued) {
            const { action } = this.queued;
            this.queued = undefined;
            action();
        } else if (!this.open) {
            this.host.closed(this);
        }
        this.host.render();
        return true;
    }

    /** Saves the kept input again after a failed save. */
    retry(): void {
        this.error = undefined;
        this.flush();
        this.host.render();
    }

    /** Drops the input a failed save kept. */
    revert(): void {
        this.error = undefined;
        this.discardPending();
        this.host.render();
    }

    saveMine(): void {
        if (!this.conflict) { return; }
        const remote = this.conflict;
        this.conflict = undefined;
        this.expectedModified = remote.lastModified;
        this.flush();
    }

    takeTheirs(waiting?: WaitingLike): void {
        if (!this.conflict) { return; }
        const remote = this.conflict;
        this.conflict = undefined;
        this.error = undefined;
        this.form = this.base;
        this.adopt(remote, waiting);
        this.host.render();
    }

    /** Runs a destructive or sending action after pending edits are saved; `abort` when they cannot be. */
    afterSave(action: () => void, abort: () => void = () => {}): void {
        this.flush();
        if (this.saving) { this.queued = { action, abort }; }
        else if (this.inConflict || this.isDirty) { abort(); }
        else { action(); }
    }

    /** Cancels pending input, e.g. before a delete. */
    discardPending(): void {
        if (this.timer !== undefined) {
            this.host.clearTimer(this.timer);
            this.timer = undefined;
        }
        this.form = this.base;
    }

    close(save = true): void {
        if (!this.open) { return; }
        this.open = false;
        if (save) { this.flush(); }
        if (!this.saving) { this.host.closed(this); }
    }
}
