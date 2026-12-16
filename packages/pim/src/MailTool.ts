// Implementation: SPEC_PIM_MAILTOOL
// Requirements: REQ_PIM_MAILTOOL

import { PimError, type ItemRef, type MailSummary, type PimProvider } from './api';
import { INBOX_SCOPE, type MailFlagChange } from './MailFacet';
import type { PimProviderRegistry } from './PimProviderRegistry';

export const NO_MAIL_PROVIDERS =
    'No mail providers registered. Install and enable a Jarvis PIM provider extension.';

/** Parameters each action accepts besides `action`; everything else is rejected. */
const ACTION_PARAMETERS: Record<string, readonly string[]> = {
    list: ['provider', 'account', 'scope', 'unread', 'openFlag', 'since', 'limit'],
    get: ['ref'],
    accounts: ['provider'],
    scopes: ['provider', 'account'],
    setRead: ['ref', 'read'],
    setFlag: ['ref', 'flag', 'dueDate'],
    assignScope: ['ref', 'scope'],
    ensureScope: ['scope', 'provider', 'account', 'dryRun'],
    createReplyDraft: ['ref', 'body', 'replyAll'],
    reveal: ['ref'],
};
const ALL_PARAMETERS = new Set(['action', ...Object.values(ACTION_PARAMETERS).flat()]);
const MAX_BODY = 20000;
const WRITE_ACTIONS = new Set(['setRead', 'setFlag', 'assignScope', 'ensureScope', 'createReplyDraft', 'reveal']);
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
function isCalendarDate(value: string): boolean {
    const date = new Date(value);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}
const FLAGS = ['open', 'complete', 'clear'] as const;
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 200;
const ISO_SINCE = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:\d{2}))?$/;

export interface MailToolError { provider: string; account?: string; code: string; message: string }

function failure(provider: string, account: string | undefined, err: unknown): MailToolError {
    const pim = err instanceof PimError ? err : new PimError('unavailable', 'request failed');
    return { provider, ...(account !== undefined && { account }), code: pim.code, message: pim.message };
}

function requireString(input: Record<string, unknown>, key: string): string | undefined {
    const value = input[key];
    if (value === undefined) { return undefined; }
    if (typeof value !== 'string' || value === '') { throw new Error(`${key} must be a non-empty string`); }
    return value;
}

function requireBoolean(input: Record<string, unknown>, key: string): boolean | undefined {
    const value = input[key];
    if (value === undefined) { return undefined; }
    if (typeof value !== 'boolean') { throw new Error(`${key} must be a boolean`); }
    return value;
}

function parseRef(value: unknown, action: string): ItemRef {
    const ref = value as Record<string, unknown> | undefined;
    if (!ref || typeof ref !== 'object' || ['provider', 'account', 'id'].some(key => typeof ref[key] !== 'string' || ref[key] === '')) {
        throw new Error(`ref ({ provider, account, id }) required for ${action}`);
    }
    return { provider: ref.provider as string, account: ref.account as string, id: ref.id as string };
}

/** Open follow-up flags first by ascending due date, then the rest by descending received time. */
export function compareMail(a: MailSummary, b: MailSummary): number {
    const aOpen = a.flag === 'open';
    const bOpen = b.flag === 'open';
    if (aOpen !== bOpen) { return aOpen ? -1 : 1; }
    if (aOpen) {
        const due = (a.dueDate ?? '9999-12-31').localeCompare(b.dueDate ?? '9999-12-31');
        if (due !== 0) { return due; }
    }
    return Date.parse(b.received) - Date.parse(a.received);
}

interface Target { provider: PimProvider; account: string }

function requireDefined<T>(value: T | undefined, key: string, action: string): T {
    if (value === undefined) { throw new Error(`${key} required for ${action}`); }
    return value;
}

/** Validates the parameters of a write action before any provider is called; the error names the parameter. */
function parseWrite(action: string, input: Record<string, unknown>): {
    ref?: ItemRef; read?: boolean; flag?: MailFlagChange; scope?: string;
    body?: string; replyAll?: boolean; provider?: string; account?: string; dryRun?: boolean;
} {
    switch (action) {
        case 'setRead':
            return { ref: parseRef(input.ref, action), read: requireDefined(requireBoolean(input, 'read'), 'read', action) };
        case 'setFlag': {
            const flag = input.flag;
            if (typeof flag !== 'string' || !(FLAGS as readonly string[]).includes(flag)) {
                throw new Error('flag must be "open", "complete" or "clear"');
            }
            const dueDate = input.dueDate;
            if (dueDate !== undefined) {
                if (flag !== 'open') { throw new Error('dueDate is allowed only with flag "open"'); }
                if (typeof dueDate !== 'string' || !ISO_DATE.test(dueDate) || !isCalendarDate(dueDate)) {
                    throw new Error('dueDate must be an ISO date (YYYY-MM-DD)');
                }
            }
            const change: MailFlagChange = flag === 'open'
                ? { state: 'open', ...(dueDate !== undefined && { dueDate: dueDate as string }) }
                : { state: flag as 'complete' | 'clear' };
            return { ref: parseRef(input.ref, action), flag: change };
        }
        case 'assignScope': {
            const scope = requireDefined(requireString(input, 'scope'), 'scope', action);
            if (scope === INBOX_SCOPE) { throw new Error('scope must be an Actor name, not @Inbox'); }
            return { ref: parseRef(input.ref, action), scope };
        }
        case 'ensureScope':
            return {
                scope: requireDefined(requireString(input, 'scope'), 'scope', action),
                provider: requireString(input, 'provider'), account: requireString(input, 'account'),
                dryRun: requireBoolean(input, 'dryRun'),
            };
        case 'createReplyDraft': {
            const body = input.body;
            if (typeof body !== 'string' || body === '' || body.length > MAX_BODY) {
                throw new Error(`body must be a text of 1 to ${MAX_BODY} characters`);
            }
            return { ref: parseRef(input.ref, action), body, replyAll: requireBoolean(input, 'replyAll') };
        }
        default:
            return { ref: parseRef(input.ref, action) };
    }
}

/** Runs a write action; a provider failure is returned as `{ error }`. */
async function runWrite(
    registry: PimProviderRegistry, mailProviders: PimProvider[], action: string, input: Record<string, unknown>,
): Promise<object> {
    const params = parseWrite(action, input);
    let provider: PimProvider | undefined;
    let providerId: string;
    if (params.ref) {
        providerId = params.ref.provider;
        provider = registry.get(providerId);
    } else if (params.provider !== undefined) {
        providerId = params.provider;
        provider = mailProviders.find(candidate => candidate.id === providerId);
    } else if (mailProviders.length > 1) {
        throw new Error('provider required for ensureScope when several mail providers are registered');
    } else {
        provider = mailProviders[0];
        providerId = provider.id;
    }
    if (!provider) { return { error: { code: 'notFound', message: `Unknown provider: ${providerId}` } }; }
    try {
        const mail = provider.mail;
        if (!mail) { throw new PimError('unsupported', `${provider.displayName} offers no mail`); }
        switch (action) {
            case 'setRead': return { item: await mail.setRead!(params.ref!, params.read!) };
            case 'setFlag': return { item: await mail.setFlag!(params.ref!, params.flag!) };
            case 'assignScope': return { item: await mail.assignScope!(params.ref!, params.scope!) };
            case 'createReplyDraft':
                return { item: await mail.createReplyDraft!(params.ref!, { body: params.body!, ...(params.replyAll !== undefined && { replyAll: params.replyAll }) }) };
            case 'reveal':
                await mail.reveal!(params.ref!);
                return { revealed: true };
            default:
                return await mail.ensureScope!(params.scope!, {
                    ...(params.account !== undefined && { account: params.account }),
                    ...(params.dryRun !== undefined && { dryRun: params.dryRun }),
                });
        }
    } catch (err) {
        const { code, message } = failure(providerId, undefined, err);
        return { error: { code, message } };
    }
}

/** Handler of `jarvis_pim_mail`; returns a plain string for the informational message, else a JSON-able object. */
export async function runMailTool(registry: PimProviderRegistry, rawInput: unknown): Promise<string | object> {
    const input = (rawInput ?? {}) as Record<string, unknown>;
    const unknownKey = Object.keys(input).find(key => !ALL_PARAMETERS.has(key));
    if (unknownKey) { throw new Error(`Unknown parameter: ${unknownKey}`); }
    const action = input.action;
    if (typeof action !== 'string' || !Object.hasOwn(ACTION_PARAMETERS, action)) {
        throw new Error(`Unknown action: ${String(action)}`);
    }
    const foreignKey = Object.keys(input).find(key => key !== 'action' && !ACTION_PARAMETERS[action].includes(key));
    if (foreignKey) { throw new Error(`Parameter ${foreignKey} does not belong to action ${action}`); }
    const mailProviders = registry.mailProviders();
    if (mailProviders.length === 0) { return NO_MAIL_PROVIDERS; }

    if (WRITE_ACTIONS.has(action)) { return runWrite(registry, mailProviders, action, input); }

    if (action === 'get') {

        const ref = parseRef(input.ref, action);
        const provider = registry.get(ref.provider);
        if (!provider) {
            return { error: { code: 'notFound', message: `Unknown provider: ${ref.provider}` } };
        }
        try {
            if (!provider.mail) { throw new PimError('unsupported', `${provider.displayName} offers no mail`); }
            return await provider.mail.getMessage(ref);
        } catch (err) {
            const { code, message } = failure(ref.provider, undefined, err);
            return { error: { code, message } };
        }
    }

    const providerId = requireString(input, 'provider');
    const accountId = requireString(input, 'account');
    const errors: MailToolError[] = [];
    const providers = providerId ? mailProviders.filter(provider => provider.id === providerId) : mailProviders;
    if (providerId && providers.length === 0) {
        errors.push({ provider: providerId, code: 'notFound', message: `No mail provider: ${providerId}` });
    }

    // With an explicit provider and account the provider answers an unknown account itself.
    const targets: Target[] = [];
    const accounts: { provider: string; account: string; displayName: string }[] = [];
    await Promise.all(providers.map(async provider => {
        if (providerId && accountId && action !== 'accounts') {
            targets.push({ provider, account: accountId });
            return;
        }
        try {
            for (const account of await provider.accounts()) {
                accounts.push({ provider: provider.id, account: account.id, displayName: account.displayName });
                if (!accountId || account.id === accountId) { targets.push({ provider, account: account.id }); }
            }
        } catch (err) {
            errors.push(failure(provider.id, undefined, err));
        }
    }));
    const order = (a: { provider: string; account: string }, b: { provider: string; account: string }): number =>
        a.provider.localeCompare(b.provider) || a.account.localeCompare(b.account);
    targets.sort((a, b) => order({ provider: a.provider.id, account: a.account }, { provider: b.provider.id, account: b.account }));
    accounts.sort(order);
    if (accountId && !providerId && targets.length === 0 && errors.length === 0) {
        errors.push({ provider: '*', account: accountId, code: 'notFound', message: `No account: ${accountId}` });
    }

    if (action === 'accounts') {
        return { accounts: accounts.filter(entry => !accountId || entry.account === accountId), errors };
    }

    if (action === 'scopes') {
        const scopes: { provider: string; account: string; scope: string }[] = [];
        await Promise.all(targets.map(async ({ provider, account }) => {
            try {
                const infos = await provider.mail!.listScopes(account);
                // The main inbox is always a scope, whatever the provider lists.
                if (!infos.some(info => info.scope === INBOX_SCOPE)) { infos.unshift({ account, scope: INBOX_SCOPE }); }
                for (const info of infos) {
                    scopes.push({ provider: provider.id, account: info.account, scope: info.scope });
                }
            } catch (err) {
                errors.push(failure(provider.id, account, err));
            }
        }));
        scopes.sort((a, b) => order(a, b) || a.scope.localeCompare(b.scope));
        return { scopes, errors };
    }

    const scope = requireString(input, 'scope');
    const unread = requireBoolean(input, 'unread');
    const openFlag = requireBoolean(input, 'openFlag');
    const since = requireString(input, 'since');
    if (since !== undefined && (!ISO_SINCE.test(since) || Number.isNaN(Date.parse(since)))) {
        throw new Error('since must be an ISO-8601 date or date-time');
    }
    const rawLimit = input.limit;
    if (rawLimit !== undefined && (!Number.isInteger(rawLimit) || (rawLimit as number) < 1 || (rawLimit as number) > MAX_LIMIT)) {
        throw new Error(`limit must be an integer from 1 to ${MAX_LIMIT}`);
    }
    const limit = (rawLimit as number | undefined) ?? DEFAULT_LIMIT;

    const items: MailSummary[] = [];
    await Promise.all(targets.map(async ({ provider, account }) => {
        try {
            items.push(...await provider.mail!.listMessages({
                account, limit,
                ...(scope !== undefined && { scope }),
                ...(unread !== undefined && { unread }),
                ...(openFlag !== undefined && { openFlag }),
                ...(since !== undefined && { since }),
            }));
        } catch (err) {
            errors.push(failure(provider.id, account, err));
        }
    }));
    items.sort(compareMail);
    return { items: items.slice(0, limit), errors };
}
