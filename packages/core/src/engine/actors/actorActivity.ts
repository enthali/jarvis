import { sessionHasFolder, type SessionSummary } from '../ahp/protocol';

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

    constructor(private readonly actors: () => ActivityActor[], private readonly changed: () => void) {}

    /** State of the Actor with this id (ActorEntry.id). */
    state(id: string): ActorActivityState { return this.states.get(id) ?? 'idle'; }

    update(sessions: SessionSummary[]): void {
        this.sessions = sessions;
        this.refresh();
    }

    refresh(): void {
        const actors = this.actors();
        const next = new Map<string, ActorActivityState>();
        for (const session of this.sessions) {
            if (!session.title) { continue; }
            // A session belongs to the Actor of that name and working folder (SPEC_COM_STATE); ambiguity within one location gives no state.
            const owners = actors.filter(a => a.name === session.title && sessionHasFolder(session, a.workingFolder));
            if (owners.length !== 1) { continue; }
            const id = owners[0].id;
            const state = activityForStatus(session.status ?? 0);
            if (priority[state] > priority[next.get(id) ?? 'idle']) { next.set(id, state); }
        }
        if (next.size === this.states.size && [...next].every(([id, state]) => this.states.get(id) === state)) { return; }
        this.states = next;
        this.changed();
    }
}