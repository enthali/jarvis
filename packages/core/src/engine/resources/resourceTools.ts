// Implementation: SPEC_RES_TOOLS
// Requirements: REQ_RES_TOOLS, REQ_RES_WAKEUP

import type { AhpToolSpec, ToolCallContext, ToolResult } from '../ahp';
import type { ActorScanner } from '../actors/actorScanner';
import { ResourceStore } from './resourceStore';

export interface ResourceToolDeps {
    scanner: Pick<ActorScanner, 'actorOfChat'>;
    store: ResourceStore;
    messagesChanged(): void;
    resourcesChanged(): void;
    syncCatalog(): void;
}

export const RESOURCE_TOOL_NAMES = [
    'jarvis_acquireResource',
    'jarvis_releaseResource',
    'jarvis_listResources',
    'jarvis_createResource',
    'jarvis_deleteResource',
] as const;

const fail = (text: string): ToolResult => ({ text, isError: true });
const okJson = (value: unknown): ToolResult => ({ text: JSON.stringify(value) });

function unexpected(tool: string, input: Record<string, unknown>, allowed: string[]): ToolResult | undefined {
    const keys = Object.keys(input).filter(key => !allowed.includes(key));
    if (keys.length === 0) { return undefined; }
    const detail = keys.map(key => JSON.stringify(key)).join(', ');
    return fail(allowed.length === 0
        ? `Unexpected argument${keys.length === 1 ? '' : 's'} ${detail}. ${tool} takes no arguments; call it with {}.`
        : `Unexpected argument${keys.length === 1 ? '' : 's'} ${detail}. Allowed parameters: ${allowed.join(', ')}.`);
}

function callerActor(deps: ResourceToolDeps, ctx: ToolCallContext): string | ToolResult {
    const actor = deps.scanner.actorOfChat(ctx.title, ctx.workingFolder);
    return actor?.address
        ? actor.address
        : fail('This chat is not the chat of an Actor, so it cannot use the resource tools.');
}

function requiredText(input: Record<string, unknown>, key: string): string | undefined {
    const value = input[key];
    return typeof value === 'string' ? value.trim() : undefined;
}

export function createResourceTools(deps: ResourceToolDeps): AhpToolSpec[] {
    function withActor(ctx: ToolCallContext, action: (actor: string) => ToolResult): ToolResult {
        const caller = callerActor(deps, ctx);
        return typeof caller === 'string' ? action(caller) : caller;
    }

    return [
        {
            name: 'jarvis_acquireResource',
            title: 'Acquire Resource',
            description: 'jarvis_core: Acquires an exclusive declared resource for the calling Actor, or joins its FIFO queue.',
            inputSchema: {
                type: 'object',
                required: ['resource'],
                additionalProperties: false,
                properties: {
                    resource: { type: 'string', minLength: 1 },
                    reason: { type: 'string' },
                },
            },
            handler: async (ctx, input) => {
                const invalid = unexpected('jarvis_acquireResource', input, ['resource', 'reason']);
                if (invalid) { return invalid; }
                const resource = requiredText(input, 'resource');
                if (!resource) { return fail('"resource" must be a non-empty string.'); }
                return withActor(ctx, actor => {
                    const result = deps.store.acquire(actor, resource, typeof input.reason === 'string' ? input.reason : undefined);
                    deps.resourcesChanged();
                    return result.status === 'rejected' ? fail(result.message!) : okJson(result);
                });
            },
        },
        {
            name: 'jarvis_releaseResource',
            title: 'Release Resource',
            description: 'jarvis_core: Releases the calling Actor from a resource hold or removes it from the FIFO queue.',
            inputSchema: {
                type: 'object',
                required: ['resource'],
                additionalProperties: false,
                properties: { resource: { type: 'string', minLength: 1 } },
            },
            handler: async (ctx, input) => {
                const invalid = unexpected('jarvis_releaseResource', input, ['resource']);
                if (invalid) { return invalid; }
                const resource = requiredText(input, 'resource');
                if (!resource) { return fail('"resource" must be a non-empty string.'); }
                return withActor(ctx, actor => {
                    let result;
                    try {
                        result = deps.store.release(actor, resource);
                    } finally {
                        deps.resourcesChanged();
                    }
                    if (result.status === 'rejected') { return fail(result.message!); }
                    if (result.wakeUpsDelivered) { deps.messagesChanged(); }
                    return okJson(result);
                });
            },
        },
        {
            name: 'jarvis_listResources',
            title: 'List Resources',
            description: 'jarvis_core: Takes no arguments; lists declared resources, current holders, and FIFO waiters.',
            inputSchema: { type: 'object', additionalProperties: false, properties: {} },
            handler: async (ctx, input) => {
                const invalid = unexpected('jarvis_listResources', input, []);
                if (invalid) { return invalid; }
                return withActor(ctx, actor => okJson({ resources: deps.store.list(actor) }));
            },
        },
        {
            name: 'jarvis_createResource',
            title: 'Create Resource',
            description: 'jarvis_core: Declares a free named resource with a description.',
            inputSchema: {
                type: 'object',
                required: ['name', 'description'],
                additionalProperties: false,
                properties: {
                    name: { type: 'string', minLength: 1 },
                    description: { type: 'string', minLength: 1 },
                },
            },
            handler: async (ctx, input) => {
                const invalid = unexpected('jarvis_createResource', input, ['name', 'description']);
                if (invalid) { return invalid; }
                const name = requiredText(input, 'name');
                const description = requiredText(input, 'description');
                if (!name || !description) { return fail('"name" and "description" must be non-empty strings.'); }
                return withActor(ctx, actor => {
                    const result = deps.store.create(actor, name, description);
                    if (result.status === 'rejected') { return fail(result.message!); }
                    deps.syncCatalog();
                    deps.resourcesChanged();
                    return okJson(result);
                });
            },
        },
        {
            name: 'jarvis_deleteResource',
            title: 'Delete Resource',
            description: 'jarvis_core: Deletes a declared resource when it is free and has no waiters.',
            inputSchema: {
                type: 'object',
                required: ['name'],
                additionalProperties: false,
                properties: { name: { type: 'string', minLength: 1 } },
            },
            handler: async (ctx, input) => {
                const invalid = unexpected('jarvis_deleteResource', input, ['name']);
                if (invalid) { return invalid; }
                const name = requiredText(input, 'name');
                if (!name) { return fail('"name" must be a non-empty string.'); }
                return withActor(ctx, actor => {
                    const result = deps.store.delete(actor, name);
                    if (result.status === 'rejected') { return fail(result.message!); }
                    deps.syncCatalog();
                    deps.resourcesChanged();
                    return okJson(result);
                });
            },
        },
    ];
}
