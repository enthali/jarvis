import { modifiedTime, sessionHasFolder, type SessionSummary } from '../ahp/protocol';

/** An Actor as the activity needs it: the id keys the state, the name and the working folder find its chats. */
export interface ActivityActor { id: string; name: string; workingFolder: string }

export type ActorActivityState = 'idle' | 'working' | 'waiting' | 'error';

const priority: Record<ActorActivityState, number> = { idle: 0, working: 1, waiting: 2, error: 3 };

export function activityForStatus(status: number): ActorActivityState {
    if ((status & 24) === 24) { return 'waiting'; }
    if (status & 8) { return 'working'; }
    if (status & 2) { return 'error'; }
    return 'idle';
}

export class ActorActivity {
    private sessions: SessionSummary[] = [];
    private states = new Map<string, ActorActivityState>();
    private lastActive = new Map<string, number>();
    private readonly failedSessions = new Map<string, boolean>();

    constructor(private readonly actors: () => ActivityActor[], private readonly changed: () => void) {}

    /** State of the Actor with this id (ActorEntry.id). */
    state(id: string): ActorActivityState { return this.states.get(id) ?? 'idle'; }

    /** Most recent matching session activity for this Actor, or zero when none exists. */
    lastActiveAt(id: string): number { return this.lastActive.get(id) ?? 0; }

    /** Records whether a session's last turn ended in error (REQ_COM_STATE AC-9, K190). */
    setSessionFailed(session: string, failed: boolean): void {
        if ((this.failedSessions.get(session) ?? false) === failed) { return; }
        if (failed) { this.failedSessions.set(session, true); }
        else { this.failedSessions.delete(session); }
        this.refresh();
    }

    update(sessions: SessionSummary[]): void {
        // A running or waiting turn ends the error of the last one (REQ_COM_STATE AC-9, K192).
        for (const session of sessions) {
            const state = activityForStatus(session.status ?? 0);
            if (session.resource && (state === 'working' || state === 'waiting')) { this.failedSessions.delete(session.resource); }
        }
        this.sessions = sessions;
        this.refresh();
    }

    refresh(): void {
        const actors = this.actors();
        const next = new Map<string, ActorActivityState>();
        const nextLastActive = new Map<string, number>();
        for (const session of this.sessions) {
            if (!session.title) { continue; }
            // A session belongs to the Actor of that name and working folder (DES_COM_STATE); ambiguity within one location gives no state.
            const owners = actors.filter(a => a.name === session.title && sessionHasFolder(session, a.workingFolder));
            if (owners.length !== 1) { continue; }
            const id = owners[0].id;
            const raw = activityForStatus(session.status ?? 0);
            const state = raw === 'idle' && session.resource && this.failedSessions.get(session.resource) === true ? 'error' : raw;
            if (priority[state] > priority[next.get(id) ?? 'idle']) { next.set(id, state); }
            const modifiedAt = modifiedTime(session);
            if (modifiedAt > (nextLastActive.get(id) ?? 0)) { nextLastActive.set(id, modifiedAt); }
        }
        const statesUnchanged = next.size === this.states.size
            && [...next].every(([id, state]) => this.states.get(id) === state);
        const lastActiveUnchanged = nextLastActive.size === this.lastActive.size
            && [...nextLastActive].every(([id, time]) => this.lastActive.get(id) === time);
        if (statesUnchanged && lastActiveUnchanged) { return; }
        this.states = next;
        this.lastActive = nextLastActive;
        this.changed();
    }
}