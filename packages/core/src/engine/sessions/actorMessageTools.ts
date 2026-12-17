// Implementation: SPEC_COM_TOOLS
// Requirements: REQ_COM_CAPABILITY, US_COM_SENDER, US_COM_FIND
// No `vscode` import: the handlers run in the extension host but everything they reach arrives as arguments.
//
// The four message tools the Jarvis AHP client publishes to the chats of the Actors. The sender and the
// inbox of a call are the Actor of the calling chat, taken from the session title and working folder that the
// client read from the session state; no tool takes either from its input. Addresses are those of SPEC_ACTOR_ADDRESS.

import * as fs from 'fs';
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

function rejectUnexpectedArguments(tool: string, input: Record<string, unknown>, allowed: string[]): ToolResult | undefined {
    const unexpected = Object.keys(input).filter(key => !allowed.includes(key));
    if (unexpected.length === 0) { return undefined; }
    const keys = unexpected.map(key => JSON.stringify(key)).join(', ');
    if (allowed.length === 0) {
        return fail(`Unexpected argument${unexpected.length === 1 ? '' : 's'} ${keys}. ${tool} takes no arguments; call it with {}.`);
    }
    return fail(`Unexpected argument${unexpected.length === 1 ? '' : 's'} ${keys}. Allowed parameters: ${allowed.join(', ')}.`);
}

type ValidatedLocalRecipient = {
    kind: 'local';
    input: string;
    key: string;
    address: string;
    targetAddress: string;
};

type ValidatedCrossRecipient = {
    kind: 'cross';
    input: string;
    key: string;
    address: string;
    targetAddress: string;
    sender: string;
    target: WorkspaceRegistryEntry;
    online: boolean;
    workspaceToken: string;
    archive: boolean;
};

type ValidatedRecipient = ValidatedLocalRecipient | ValidatedCrossRecipient;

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

    const recipientInputs = (value: unknown): string[] | ToolResult => {
        if (typeof value === 'string') {
            return value.trim() === '' ? fail('"session" and "text" are required.') : [value];
        }
        if (!Array.isArray(value) || value.length === 0) {
            return fail('"session" must be a non-empty recipient address or a non-empty array of recipient addresses.');
        }
        for (let i = 0; i < value.length; i++) {
            if (typeof value[i] !== 'string' || value[i].trim() === '') {
                return fail(`"session[${i}]" must be a non-empty recipient address; offending input: ${JSON.stringify(value[i])}.`);
            }
        }
        return value;
    };

    const isRecipientInputs = (v: string[] | ToolResult): v is string[] => Array.isArray(v);
    const crossScannerCache = new Map<string, Promise<Pick<ActorScanner, 'actors' | 'resolveAddress'>>>();
    async function validateCrossRecipient(caller: { address: string }, input: string, actorPart: string, workspace: string): Promise<ValidatedCrossRecipient | ToolResult> {
        if (!deps.workspaces) { return fail('Messages to other workspaces are not available here.'); }
        const target = findWorkspace(workspace);
        if (!isFound(target)) { return target; }
        const self = deps.workspaces.self();
        if (!self) { return fail('This workspace is not registered (a linked Git worktree does not register), so a reply could not reach it.'); }
        let scan = crossScannerCache.get(target.entry.id);
        if (!scan) {
            scan = deps.workspaces.scanActors(target.entry.actorsFolder);
            crossScannerCache.set(target.entry.id, scan);
        }
        const remote = await scan;
        // `from` is undefined on purpose: both `name` and `name@` address the root Actor of the other workspace.
        const dest = remote.resolveAddress(actorPart, undefined);
        if (dest.status === 'ambiguous') { return fail(ambiguousActorMessage(dest.matches[0].name, dest.matches)); }
        if (dest.status === 'unknown' || !dest.actor.address) {
            const valid = addressesOf(remote).map(([address]) => `${address}:${target.token}`).join(', ') || '(none)';
            return fail(`Actor "${actorPart}" does not exist in workspace "${target.token}".\nValid Actors: ${valid}`);
        }
        const sender = `${caller.address}:${workspaceToken(self, deps.workspaces.list())}`;
        const address = `${dest.actor.address}:${target.token}`;
        return {
            kind: 'cross',
            input,
            key: `${target.entry.id}\0${dest.actor.address}`,
            address: dest.actor.address,
            targetAddress: address,
            sender,
            target: target.entry,
            online: target.online,
            workspaceToken: target.token,
            archive: target.entry.id !== self.id && deps.workspaces.messagesLogging(),
        };
    }

    async function validateRecipient(caller: { address: string; worktree?: string }, input: string): Promise<ValidatedRecipient | ToolResult> {
        const parsed = parseCrossWorkspaceAddress(input);
        if (parsed.kind === 'invalid') {
            return fail(`"${input}" is not a valid address: a workspace address is <actor>[@<worktree>]:<workspace> with exactly one ":".`);
        }
        if (parsed.kind === 'cross') {
            return validateCrossRecipient(caller, input, parsed.actorPart, parsed.workspace);
        }
        const dest = deps.scanner.resolveAddress(input, caller.worktree);
        if (dest.status === 'ambiguous') { return fail(ambiguousActorMessage(dest.matches[0].name, dest.matches)); }
        if (dest.status === 'unknown' || !dest.actor.address) { return unknownActor(input, caller.worktree); }
        return {
            kind: 'local',
            input,
            key: `${deps.workspaces?.self()?.id ?? '<local>'}\0${dest.actor.address}`,
            address: dest.actor.address,
            targetAddress: dest.actor.address,
        };
    }

    const isValidatedRecipient = (v: ValidatedRecipient | ToolResult): v is ValidatedRecipient => 'kind' in v;
    async function publishCrossRecipient(recipient: ValidatedCrossRecipient, caller: { address: string }, text: string): Promise<{ text: string; failed: boolean; localWrite: boolean }> {
        let published: { timestamp: string } | undefined;
        try {
            published = deps.workspaces!.appendMessage(recipient.target.messagesDir, recipient.address, recipient.sender, text);
        } catch (err) {
            const reason = err instanceof Error ? err.message : String(err);
            deps.log(`sendMessage: "${recipient.sender}" to "${recipient.targetAddress}" failed: ${reason}`);
            return { text: `Failed for "${recipient.targetAddress}": ${reason}`, failed: true, localWrite: false };
        }
        if (!published) {
            const reason = 'The message could not be queued because the target workspace has no message directory.';
            deps.log(`sendMessage: "${recipient.sender}" to "${recipient.targetAddress}" failed: ${reason}`);
            return { text: `Failed for "${recipient.targetAddress}": ${reason}`, failed: true, localWrite: false };
        }
        let archiveFailure: string | undefined;
        if (recipient.archive) {
            try {
                deps.workspaces!.archiveMessage(recipient.targetAddress, caller.address, text, published.timestamp);
            } catch (err) {
                archiveFailure = err instanceof Error ? err.message : String(err);
                deps.log(`sendMessage: "${recipient.sender}" to "${recipient.targetAddress}" queued, but outgoing archive failed: ${archiveFailure}`);
            }
        }
        const result = recipient.online
            ? `Message queued for "${recipient.targetAddress}" from "${recipient.sender}".`
            : `Message queued for "${recipient.targetAddress}" from "${recipient.sender}", but workspace "${recipient.workspaceToken}" appears offline: it is not delivered to the Actor until that workspace is open.`;
        if (archiveFailure) {
            return { text: `${result} The outgoing message could not be archived locally: ${archiveFailure}`, failed: false, localWrite: recipient.target.id === deps.workspaces!.self()?.id };
        }
        deps.log(`sendMessage: "${recipient.sender}" to "${recipient.targetAddress}"`);
        return { text: result, failed: false, localWrite: recipient.target.id === deps.workspaces!.self()?.id };
    }

    function publishLocalRecipient(recipient: ValidatedLocalRecipient, caller: { address: string }, text: string): { text: string; failed: boolean; localWrite: boolean } {
        try {
            deps.appendMessage(recipient.address, caller.address, text);
        } catch (err) {
            const reason = err instanceof Error ? err.message : String(err);
            deps.log(`sendMessage: "${caller.address}" to "${recipient.address}" failed: ${reason}`);
            return { text: `Failed for "${recipient.targetAddress}": ${reason}`, failed: true, localWrite: false };
        }
        deps.log(`sendMessage: "${caller.address}" to "${recipient.address}"`);
        return { text: `Message queued for "${recipient.address}" from "${caller.address}".`, failed: false, localWrite: true };
    }

    return [
        {
            name: TOOL_SEND,
            title: 'Send Message to Actor',
            description: 'jarvis_core: Sends one text message to another Actor. Use one recipient for a HANDOFF or CONSULT, or an array of recipients for the same note or ping to several Actors. The sender is the Actor of this chat. Validation failures list valid Actor addresses when the Actor does not exist.',
            inputSchema: {
                type: 'object',
                required: ['session', 'text'],
                additionalProperties: false,
                properties: {
                    session: {
                        anyOf: [
                            { type: 'string', minLength: 1 },
                            { type: 'array', items: { type: 'string', minLength: 1 }, minItems: 1 },
                        ],
                        description: 'One receiving Actor address, or a non-empty array of addresses: a name, name@, name@worktree, or name[@worktree]:workspace. Every recipient must be valid before any message is queued.',
                    },
                    text: { type: 'string', description: 'The message text.' },
                },
            },
            handler: async (ctx, input) => {
                const unexpected = rejectUnexpectedArguments(TOOL_SEND, input, ['session', 'text']);
                if (unexpected) { return unexpected; }
                const caller = callerActor(ctx);
                if (isResult(caller)) { return caller; }
                const text = textInput(input, 'text');
                const isRecipientList = Array.isArray(input.session);
                const inputs = recipientInputs(input.session);
                if (!text || !isRecipientInputs(inputs)) {
                    return !isRecipientInputs(inputs) ? inputs : fail('"session" and "text" are required.');
                }

                const validated: ValidatedRecipient[] = [];
                const seen = new Map<string, ValidatedRecipient>();
                crossScannerCache.clear();
                for (const value of inputs) {
                    const recipient = await validateRecipient(caller, value);
                    if (!isValidatedRecipient(recipient)) {
                        return isRecipientList
                            ? fail(`Recipient "${value}" is invalid.\n${recipient.text}`)
                            : recipient;
                    }
                    const duplicate = seen.get(recipient.key);
                    if (duplicate) {
                        return fail(`Duplicate recipient "${recipient.targetAddress}" resolves from inputs "${duplicate.input}" and "${recipient.input}".`);
                    }
                    seen.set(recipient.key, recipient);
                    validated.push(recipient);
                }

                const outcomes: string[] = [];
                let localWrite = false;
                let failed = false;
                for (const recipient of validated) {
                    const result = recipient.kind === 'local'
                        ? publishLocalRecipient(recipient, caller, text)
                        : await publishCrossRecipient(recipient, caller, text);
                    outcomes.push(result.text);
                    failed ||= result.failed;
                    localWrite ||= result.localWrite;
                }
                if (localWrite) { deps.changed(); }
                return failed ? fail(outcomes.join('\n')) : ok(outcomes.join('\n'));
            },
        },
        {
            name: TOOL_RECEIVE,
            title: 'Receive Message from Inbox',
            description: 'jarvis_core: Takes no arguments; call it with {}. Returns and removes the oldest message waiting for the Actor of this chat, with sender and time, and the number of messages still waiting. Call it until remaining is 0.',
            inputSchema: { type: 'object', additionalProperties: false, properties: {} },
            handler: async (ctx, input) => {
                const unexpected = rejectUnexpectedArguments(TOOL_RECEIVE, input, []);
                if (unexpected) { return unexpected; }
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
            description: 'jarvis_core: Returns the Actors of this workspace with name and short description. The name is the address to pass as session. With workspace, returns the Actors of that other workspace instead. includeYaml returns the full actor.yaml of each local Actor; use it only when more than name and summary is needed.',
            inputSchema: {
                type: 'object',
                additionalProperties: false,
                properties: {
                    workspace: { type: 'string', description: 'Optional name or id of another workspace, as listed in the workspaces of a call without it.' },
                    includeYaml: { type: 'boolean', description: 'Optional. true adds the full actor.yaml text of each Actor of this workspace (not combinable with workspace).' },
                },
            },
            handler: async (ctx, input) => {
                const unexpected = rejectUnexpectedArguments(TOOL_FIND, input, ['workspace', 'includeYaml']);
                if (unexpected) { return unexpected; }
                const includeYaml = input.includeYaml;
                if (includeYaml !== undefined && typeof includeYaml !== 'boolean') { return fail('includeYaml must be a boolean (true or false).'); }
                const workspace = textInput(input, 'workspace');
                if (workspace && includeYaml === true) { return fail('includeYaml is available for the local workspace only: the content of actor.yaml is not returned for another workspace.'); }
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
                const entries = await Promise.all(addressable().map(async ([address, actor]) => {
                    const entry: { name: string; summary: string | undefined; yaml?: string; yamlError?: string } = { name: deps.scanner.relativeAddress(address, from), summary: actor.summary };
                    if (includeYaml === true) {
                        try { entry.yaml = await fs.promises.readFile(actor.id, 'utf8'); }
                        catch (error) { entry.yamlError = `actor.yaml could not be read (${(error as NodeJS.ErrnoException).code ?? 'read error'})`; }
                    }
                    return entry;
                }));
                const actors = entries.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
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
                additionalProperties: false,
                properties: { actor: { type: 'string', description: 'The address of the Actor, as for session of jarvis_sendMessage.' } },
            },
            handler: async (ctx, input) => {
                const unexpected = rejectUnexpectedArguments(TOOL_CREATE_SESSION, input, ['actor']);
                if (unexpected) { return unexpected; }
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
