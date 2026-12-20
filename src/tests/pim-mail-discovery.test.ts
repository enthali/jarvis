// Verifies: REQ_PIM_MAILDISCOVER, REQ_PIM_MAILTOOL, REQ_OLK_MAILDISCOVER, SPEC_PIM_MAILDISCOVER, SPEC_PIM_MAILTOOL, SPEC_OLK_MAILDISCOVER
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'fs';
import { resolve } from 'path';
import type { PimProvider } from '../../packages/pim/src/api';
import type { MailFacet, MailSummary } from '../../packages/pim/src/MailFacet';
import { PimProviderRegistry } from '../../packages/pim/src/PimProviderRegistry';
import { runMailTool } from '../../packages/pim/src/MailTool';
import { createOutlookProvider } from '../../packages/pim-outlook-com/src/OutlookProvider';

const summary = (id: string, received: string, extra: Partial<MailSummary> = {}): MailSummary => ({
    ref: { provider: 'p', account: 'a', id }, accountName: 'A', subject: 's', from: { name: 'n', address: 'n@x.test' },
    to: [], cc: [], recipientsTruncated: false, received, unread: false, flag: 'none', dueDate: null, preview: '', status: 'ok', ...extra,
});

function registryWith(mail: Partial<MailFacet>, capabilities: string[], id = 'p') {
    const registry = new PimProviderRegistry();
    registry.add({
        id, displayName: id, capabilities: { mail: capabilities }, accounts: async () => [{ id: 'a', displayName: 'A' }],
        mail: { listMessages: async () => [], getMessage: vi.fn(), listScopes: async () => [], getScopeStatus: async () => [], ...mail } as MailFacet,
    } as unknown as PimProvider);
    return registry;
}

describe('SPEC_PIM_MAILTOOL: search', () => {
    it('requires a criterion, rejects an inverted window and over-long text, before any provider call', async () => {
        const searchMessages = vi.fn(async () => []);
        const registry = registryWith({ searchMessages }, ['list', 'search']);
        await expect(runMailTool(registry, { action: 'search' })).rejects.toThrow(/query|subject|sender|since|until/);
        await expect(runMailTool(registry, { action: 'search', since: '2026-02-01', until: '2026-01-01' })).rejects.toThrow(/since/);
        await expect(runMailTool(registry, { action: 'search', query: 'x'.repeat(201) })).rejects.toThrow(/query/);
        expect(searchMessages).not.toHaveBeenCalled();
    });

    it('passes the query on unchanged (the provider widens a date-only until) and cuts the merged result to limit', async () => {
        const searchMessages = vi.fn(async () => [summary('1', '2026-01-01T10:00:00Z'), summary('2', '2026-01-03T10:00:00Z')]);
        const registry = registryWith({ searchMessages }, ['list', 'search']);
        const result = await runMailTool(registry, { action: 'search', subject: 'x', until: '2026-01-31', limit: 1 }) as { items: MailSummary[] };
        const query = (searchMessages.mock.calls[0] as unknown[])[0] as { until: string; subject: string };
        expect(query.subject).toBe('x');
        expect(Date.parse(query.until)).toBe(Date.parse('2026-01-31'));
        expect(result.items.map(i => i.ref.id)).toEqual(['2']);
    });

    it('reports a named provider without the search capability as unsupported', async () => {
        const result = await runMailTool(registryWith({}, ['list']), { action: 'search', query: 'x', provider: 'p' }) as { errors?: unknown[] };
        expect(JSON.stringify(result)).toMatch(/unsupported/);
    });
});

describe('SPEC_PIM_MAILTOOL: thread', () => {
    const ref = { provider: 'p', account: 'a', id: 'm:1' };

    it('needs exactly one of ref and conversationId and no provider or account beside a ref', async () => {
        const getThread = vi.fn(async () => ({ conversationId: 'c', items: [], truncated: false }));
        const registry = registryWith({ getThread }, ['list', 'thread']);
        await expect(runMailTool(registry, { action: 'thread' })).rejects.toThrow(/ref|conversationId/);
        await expect(runMailTool(registry, { action: 'thread', ref, conversationId: 'c' })).rejects.toThrow(/ref|conversationId/);
        await expect(runMailTool(registry, { action: 'thread', ref, provider: 'p' })).rejects.toThrow(/provider|ref/);
        expect(getThread).not.toHaveBeenCalled();
    });

    it('routes a ref to its provider with the default limit and returns the thread', async () => {
        const getThread = vi.fn(async () => ({ conversationId: 'c', items: [summary('1', '2026-01-01T10:00:00Z')], truncated: false }));
        const result = await runMailTool(registryWith({ getThread }, ['list', 'thread']), { action: 'thread', ref });
        expect((getThread.mock.calls[0] as unknown[])[0]).toMatchObject({ ref, limit: 50 });
        expect(result).toMatchObject({ conversationId: 'c', truncated: false });
    });
});

describe('SPEC_PIM_MAILTOOL: sent mail is read-only', () => {
    it('refuses to assign a mail to an @-scope', async () => {
        const assignScope = vi.fn();
        const registry = registryWith({ assignScope }, ['list', 'assignScope']);
        await expect(runMailTool(registry, { action: 'assignScope', ref: { provider: 'p', account: 'a', id: 'm:1' }, scope: '@Sent' })).rejects.toThrow();
        expect(assignScope).not.toHaveBeenCalled();
    });
});

describe('SPEC_OLK_MAILDISCOVER: provider wiring', () => {
    it('never passes a missing or unset date to Iso in the summary (F1)', () => {
        const text = readFileSync(resolve(__dirname, '../../packages/pim-outlook-com/src/OutlookMailFacet.ts'), 'utf8');
        const common = readFileSync(resolve(__dirname, '../../packages/pim-outlook-com/src/ComScriptCommon.ts'), 'utf8');
        expect(common).toMatch(/function Iso\(\$d\) \{ if \(-not \$d\) \{ return '' \}/);
        expect(text).toMatch(/'SentOn', 'ReceivedTime', 'CreationTime', 'LastModificationTime'/);
    });

    it('advertises search and thread and exposes both operations', () => {
        const provider = createOutlookProvider({ mail: true, tasks: false, categories: false }, { debug() {}, info() {}, warn() {}, error() {} } as never);
        expect(provider.capabilities.mail).toEqual(expect.arrayContaining(['search', 'thread']));
        expect(typeof provider.mail?.searchMessages).toBe('function');
        expect(typeof provider.mail?.getThread).toBe('function');
    });
});
