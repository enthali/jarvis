// Implementation: SPEC_ACTOR_SESSIONRESET. Requirements: REQ_ACTOR_SESSIONRESET.
// No `vscode` import: the extension supplies the editor, the dialog and the client through the port.
import { editorResource } from './openActorChat';

export interface ActorSessionResetPort {
    connected(): boolean;
    /** Addresses of every session of the Actor, archived ones too. */
    findSessions(): Promise<string[]>;
    /** Shows the modal confirmation; true when the User confirmed. */
    confirm(message: string, detail: string): Promise<boolean>;
    /** Editor addresses of every open tab. */
    openTabs(): { uri: string | undefined; tab: unknown }[];
    closeTab(tab: unknown): Promise<void>;
    dispose(sessions: string[]): Promise<void>;
    refreshTree(): void;
    info(text: string): void;
    error(text: string): void;
}

export interface ActorSessionResetActor { name: string; busy: boolean }

/** Deletes the chat of an Actor: confirmation, tabs, sessions, tree (REQ_ACTOR_SESSIONRESET AC-2..AC-8). */
export async function resetActorSession(actor: ActorSessionResetActor, port: ActorSessionResetPort): Promise<void> {
    if (!port.connected()) { port.info('Jarvis: Not connected to the Agent Host.'); return; }
    const sessions = await port.findSessions();
    if (sessions.length === 0) { port.info(`Jarvis: ${actor.name} has no chat.`); return; }
    const message = `Delete the chat of "${actor.name}"?`
        + (sessions.length > 1 ? ` (${sessions.length} sessions)` : '')
        + (actor.busy ? ' The Actor is busy: a turn is running or waiting for input, and it is lost.' : '');
    if (!await port.confirm(message, 'The Actor, its files and queued messages stay.')) { return; }

    const resources = new Set(sessions.map(editorResource));
    for (const { uri, tab } of port.openTabs()) {
        if (uri && resources.has(uri)) { await port.closeTab(tab); }
    }
    try {
        await port.dispose(sessions);
    } catch (err) {
        port.error(`Jarvis: Could not delete the chat of "${actor.name}": ${err instanceof Error ? err.message : err}`);
    } finally {
        port.refreshTree();
    }
}
