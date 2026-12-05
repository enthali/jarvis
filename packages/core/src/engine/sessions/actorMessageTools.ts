// Implementation: SPEC_COM_TOOLS
// Requirements: REQ_COM_CAPABILITY, US_COM_SENDER, US_COM_FIND
// No `vscode` import: the handlers run in the extension host but everything they reach arrives as arguments.
//
// The four message tools the Jarvis AHP client publishes to the chats of the Actors. The sender and the
// inbox of a call are the Actor of the calling chat, taken from the session title and working folder that the
// client read from the session state; no tool takes either from its input. Addresses are those of SPEC_ACTOR_ADDRESS.

import type { AhpToolSpec, ToolCallContext, ToolResult } from '../ahp';
import { ambiguousActorMessage, parseCrossWorkspaceAddress, type ActorEntry, type ActorScanner } from '../actors/actorScanner';
import { getValidDestinations } from './sessionLookup';
import { isOnline, workspaceToken, type WorkspaceLookup, type WorkspaceRegistryEntry } from '../core/workspaceRegistry';

/** The workspace registry and the read-only access to other workspaces (SPEC_MSG_WSREGISTRY). */
export interface CrossWorkspaceDeps {
    /** The entry of this workspace; undefined when it does not register (a linked Git worktree). */
    self(): WorkspaceRegistryEntry | undefined;
    list(): WorkspaceRegistryEntry[];
    resolve(token: string): WorkspaceLookup;
    /** Scans the Actors folder of another workspace without writing to it. */
    scanActors(actorsFolder: string): Promise<Pick<ActorScanner, 'actors' | 'resolveAddress'>>;
    /** Publishes into the inbox of another workspace and returns the persisted timestamp. */
    appendMessage(messagesDir: string, destination: string, sender: string, text: string): { timestamp: string } | undefined;
    /** Publishes the outgoing entry into this workspace's audit archive. */
    archiveMessage(destination: string, sender: string, text: string, timestamp: string): void;
    /** Reads the setting that governs archive writes. */
    messagesLogging(): boolean;
}

export interface ActorMessageToolDeps {
    scanner: Pick<ActorScanner, 'actors' | 'resolveAddress' | 'relativeAddress' | 'actorOfChat'>;
    /** `destination` and `sender` are canonical addresses. */
    appendMessage(destination: string, sender: string, text: string): void;
    popMessage(destination: string): { message: { sender: string; text: string; timestamp: string } | null; remaining: number };
    /** Finds or creates the chat of an Actor and returns its session address. */
    ensureChat(actor: ActorEntry): Promise<string>;
    /** The inbox changed: the Messages view reads it again. */
    changed(): void;
    log(text: string): void;
    /** Absent when there is no registry: addresses of other workspaces then fail. */
    workspaces?: CrossWorkspaceDeps;
}

export const TOOL_CREATE_SESSION = 'jarvis_createActorSession';
export const TOOL_SEND = 'jarvis_sendMessage';
export const TOOL_RECEIVE = 'jarvis_receiveMessage';
export const TOOL_FIND = 'jarvis_listActors';

const fail = (text: string): ToolResult => ({ text, isError: true });
const ok = (text: string): ToolResult => ({ text });

function textInput(input: Record<string, unknown>, key: string): string | undefined {
    const v = input[key];
    return typeof v === 'string' && v.trim() !== '' ? v : undefined;
}

export function createActorMessageTools(deps: ActorMessageToolDeps): AhpToolSpec[] {
    /** Actors with an address that resolves uniquely, without the `name@` spellings, as [canonical address, entry]. */
    const addressesOf = (scanner: Pick<ActorScanner, 'actors'>): [string, ActorEntry][] => {
        const byAddress = new Map(scanner.actors.filter(a => a.address).map(a => [a.address!, a] as const));
        return getValidDestinations(scanner)
            .filter(address => !address.endsWith('@'))
            .map(address => [address, byAddress.get(address)!] as [string, ActorEntry]);
    };
    const addressable = (): [string, ActorEntry][] => addressesOf(deps.scanner);
    const sortedAddresses = (from?: string): string => {
        const names = addressable().map(([address]) => deps.scanner.relativeAddress(address, from))
            .sort((a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' }));
        return names.length > 0 ? names.join(', ') : '(none)';
    };

    /** The Actor of the calling session: title and working folder match exactly one entry (SPEC_COM_BINDING). */
    const callerActor = (ctx: ToolCallContext): { address: string; worktree?: string } | ToolResult => {
        const actor = deps.scanner.actorOfChat(ctx.title, ctx.workingFolder);
        if (actor?.address) { return { address: actor.address, worktree: actor.worktree }; }
        return fail('This chat is not the chat of an Actor, so it cannot use the message tools.');
    };
    const isResult = (v: { address: string } | ToolResult): v is ToolResult => 'text' in v;
    const unknownActor = (value: string, from?: string): ToolResult =>
        fail(`Actor "${value}" does not exist.\nValid Actors: ${sortedAddresses(from)}`);

    const describe = (e: WorkspaceRegistryEntry): string => `${e.name} (id ${e.id}, ${e.rootPath})`;
    /** Resolves a workspace token; a failure names the known workspaces or the colliding ones. */
    const findWorkspace = (token: string): { entry: WorkspaceRegistryEntry; online: boolean; token: string } | ToolResult => {
        const lookup = deps.workspaces!.resolve(token);
        if (lookup.status === 'ambiguous') {
            return fail(`Workspace "${token}" is ambiguous: ${lookup.matches.map(describe).join('; ')}. Use the id.`);
        }
        if (lookup.status === 'unknown') {
            const known = lookup.known.map(e => `${e.name} (id ${e.id})`).join(', ') || '(none)';
            return fail(`Workspace "${token}" is not registered.\nKnown workspaces: ${known}`);
        }
        return { entry: lookup.entry, online: lookup.online, token: workspaceToken(lookup.entry, deps.workspaces!.list()) };
    };
    const isFound = (v: { entry: WorkspaceRegistryEntry } | ToolResult): v is { entry: WorkspaceRegistryEntry; online: boolean; token: string } => 'entry' in v;

    async function sendCrossWorkspace(caller: { address: string }, actorPart: string, workspace: string, text: string): Promise<ToolResult> {
        if (!deps.workspaces) { return fail('Messages to other workspaces are not available here.'); }
        const target = findWorkspace(workspace);
        if (!isFound(target)) { return target; }
        const self = deps.workspaces.self();
        if (!self) { return fail('This workspace is not registered (a linked Git worktree does not register), so a reply could not reach it.'); }
        const remote = await deps.workspaces.scanActors(target.entry.actorsFolder);
        // `from` is undefined on purpose: both `name` and `name@` address the root Actor of the other workspace.
        const dest = remote.resolveAddress(actorPart, undefined);
        if (dest.status === 'ambiguous') { return fail(ambiguousActorMessage(dest.matches[0].name, dest.matches)); }
        if (dest.status === 'unknown' || !dest.actor.address) {
            const valid = addressesOf(remote).map(([address]) => `${address}:${target.token}`).join(', ') || '(none)';
            return fail(`Actor "${actorPart}" does not exist in workspace "${target.token}".\nValid Actors: ${valid}`);
        }
        const sender = `${caller.address}:${workspaceToken(self, deps.workspaces.list())}`;
        const address = `${dest.actor.address}:${target.token}`;
        const published = deps.workspaces.appendMessage(target.entry.messagesDir, dest.actor.address, sender, text);
        if (!published) { return fail('The message could not be queued because the target workspace has no message directory.'); }
        let archiveFailure: string | undefined;
        if (target.entry.id !== self.id && deps.workspaces.messagesLogging()) {
            try {
                deps.workspaces.archiveMessage(address, caller.address, text, published.timestamp);
            } catch (err) {
                archiveFailure = err instanceof Error ? err.message : String(err);
                deps.log(`sendMessage: "${sender}" to "${address}" queued, but outgoing archive failed: ${archiveFailure}`);
            }
        }
        const result = target.online
            ? `Message queued for "${address}" from "${sender}".`
            : `Message queued for "${address}" from "${sender}", but workspace "${target.token}" appears offline: it is not delivered to the Actor until that workspace is open.`;
        if (archiveFailure) {
            return ok(`${result} The outgoing message could not be archived locally: ${archiveFailure}`);
        }
        deps.log(`sendMessage: "${sender}" to "${address}"`);
        return ok(result);
    }

    return [
        {
            name: TOOL_SEND,
            title: 'Send Message to Actor',
            description: 'jarvis_core: Sends a text message to another Actor. The sender is the Actor of this chat. Fails with the list of valid Actor addresses when the Actor does not exist.',
            inputSchema: {
                type: 'object',
                required: ['session', 'text'],
                properties: {
                    session: { type: 'string', description: 'The address of the receiving Actor: a name (an Actor of your own location), name@ (the Actor of the workspace itself), name@worktree, or name[@worktree]:workspace for an Actor of another workspace.' },
                    text: { type: 'string', description: 'The message text.' },
                },
            },
            handler: async (ctx, input) => {
                const caller = callerActor(ctx);
                if (isResult(caller)) { return caller; }
                const to = textInput(input, 'session');
                const text = textInput(input, 'text');
                if (!to || !text) { return fail('"session" and "text" are required.'); }
                const parsed = parseCrossWorkspaceAddress(to);
                if (parsed.kind === 'invalid') { return fail(`"${to}" is not a valid address: a workspace address is <actor>[@<worktree>]:<workspace> with exactly one ":".`); }
                if (parsed.kind === 'cross') { return sendCrossWorkspace(caller, parsed.actorPart, parsed.workspace, text); }
                const dest = deps.scanner.resolveAddress(to, caller.worktree);
                if (dest.status === 'ambiguous') { return fail(ambiguousActorMessage(dest.matches[0].name, dest.matches)); }
                if (dest.status === 'unknown' || !dest.actor.address) { return unknownActor(to, caller.worktree); }
                deps.appendMessage(dest.actor.address, caller.address, text);
                deps.changed();
                deps.log(`sendMessage: "${caller.address}" to "${dest.actor.address}"`);
                return ok(`Message queued for "${dest.actor.address}" from "${caller.address}".`);
            },
        },
        {
            name: TOOL_RECEIVE,
            title: 'Receive Message from Inbox',
            description: 'jarvis_core: Returns and removes the oldest message waiting for the Actor of this chat, with sender and time, and the number of messages still waiting. Call it until remaining is 0.',
            inputSchema: { type: 'object', properties: {} },
            handler: async ctx => {
                const caller = callerActor(ctx);
                if (isResult(caller)) { return caller; }
                const got = deps.popMessage(caller.address);
                deps.changed();
                deps.log(`receiveMessage: "${caller.address}", remaining=${got.remaining}`);
                return ok(JSON.stringify(got.message
                    ? { message: { sender: deps.scanner.relativeAddress(got.message.sender, caller.worktree), text: got.message.text, timestamp: got.message.timestamp }, remaining: got.remaining }
                    : { message: null, remaining: 0 }));
            },
        },
        {
            name: TOOL_FIND,
            title: 'Find Actors',
            description: 'jarvis_core: Returns the Actors of this workspace with name and short description. The name is the address to pass as session. With workspace, returns the Actors of that other workspace instead.',
            inputSchema: {
                type: 'object',
                properties: { workspace: { type: 'string', description: 'Optional name or id of another workspace, as listed in the workspaces of a call without it.' } },
            },
            handler: async (ctx, input) => {
                const workspace = textInput(input, 'workspace');
                if (workspace) {
                    if (!deps.workspaces) { return fail('Other workspaces are not available here.'); }
                    const target = findWorkspace(workspace);
                    if (!isFound(target)) { return target; }
                    const remote = await deps.workspaces.scanActors(target.entry.actorsFolder);
                    const actors = addressesOf(remote)
                        .map(([address, actor]) => ({ name: `${address}:${target.token}`, summary: actor.summary }))
                        .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
                    return ok(JSON.stringify({ workspace: target.token, online: target.online, actors }));
                }
                const caller = callerActor(ctx);
                const from = isResult(caller) ? undefined : caller.worktree;
                const actors = addressable()
                    .map(([address, actor]) => ({ name: deps.scanner.relativeAddress(address, from), summary: actor.summary }))
                    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
                const selfId = deps.workspaces?.self()?.id;
                const others = (deps.workspaces?.list() ?? []).filter(e => e.id !== selfId)
                    .map(e => ({ name: e.name, id: e.id, online: isOnline(e) }));
                return ok(JSON.stringify(others.length > 0 ? { actors, workspaces: others } : { actors }));
            },
        },
        {
            name: TOOL_CREATE_SESSION,
            title: 'Create Actor Chat',
            description: 'jarvis_core: Finds the chat of an Actor, or creates it, and returns its session address.',
            inputSchema: {
                type: 'object',
                required: ['actor'],
                properties: { actor: { type: 'string', description: 'The address of the Actor, as for session of jarvis_sendMessage.' } },
            },
            handler: async (ctx, input) => {
                const value = textInput(input, 'actor');
                if (!value) { return fail('"actor" is required.'); }
                if (value.includes(':')) { return fail('An Actor chat can only be created in this workspace: the address of another workspace is not accepted here.'); }
                const caller = callerActor(ctx);
                const from = isResult(caller) ? undefined : caller.worktree;
                const found = deps.scanner.resolveAddress(value, from);
                if (found.status === 'ambiguous') { return fail(ambiguousActorMessage(found.matches[0].name, found.matches)); }
                if (found.status === 'unknown') { return unknownActor(value, from); }
                const session = await deps.ensureChat(found.actor);
                return ok(JSON.stringify({ actor: deps.scanner.relativeAddress(found.actor.address ?? found.actor.name, from), session }));
            },
        },
    ];
}
