// Implementation: SPEC_COM_TOOLS
// Requirements: REQ_COM_CAPABILITY, US_COM_SENDER, US_COM_FIND
// No `vscode` import: the handlers run in the extension host but everything they reach arrives as arguments.
//
// The four message tools the Jarvis AHP client publishes to the chats of the Actors. The sender and the
// inbox of a call are the Actor of the calling chat, taken from the session title and working folder that the
// client read from the session state; no tool takes either from its input. Addresses are those of SPEC_ACTOR_ADDRESS.

import type { AhpToolSpec, ToolCallContext, ToolResult } from '../ahp';
import { ambiguousActorMessage, type ActorEntry, type ActorScanner } from '../actors/actorScanner';
import { getValidDestinations } from './sessionLookup';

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
    const addressable = (): [string, ActorEntry][] => {
        const byAddress = new Map(deps.scanner.actors.filter(a => a.address).map(a => [a.address!, a] as const));
        return getValidDestinations(deps.scanner)
            .filter(address => !address.endsWith('@'))
            .map(address => [address, byAddress.get(address)!] as [string, ActorEntry]);
    };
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

    return [
        {
            name: TOOL_SEND,
            title: 'Send Message to Actor',
            description: 'jarvis_core: Sends a text message to another Actor. The sender is the Actor of this chat. Fails with the list of valid Actor addresses when the Actor does not exist.',
            inputSchema: {
                type: 'object',
                required: ['session', 'text'],
                properties: {
                    session: { type: 'string', description: 'The address of the receiving Actor: a name (an Actor of your own location), name@ (the Actor of the workspace itself) or name@worktree.' },
                    text: { type: 'string', description: 'The message text.' },
                },
            },
            handler: async (ctx, input) => {
                const caller = callerActor(ctx);
                if (isResult(caller)) { return caller; }
                const to = textInput(input, 'session');
                const text = textInput(input, 'text');
                if (!to || !text) { return fail('"session" and "text" are required.'); }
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
            description: 'jarvis_core: Returns the Actors of this workspace with name and short description. The name is the address to pass as session.',
            inputSchema: { type: 'object', properties: {} },
            handler: async ctx => {
                const caller = callerActor(ctx);
                const from = isResult(caller) ? undefined : caller.worktree;
                const actors = addressable()
                    .map(([address, actor]) => ({ name: deps.scanner.relativeAddress(address, from), summary: actor.summary }))
                    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
                return ok(JSON.stringify({ actors }));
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
