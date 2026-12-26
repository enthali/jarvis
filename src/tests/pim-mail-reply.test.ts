// Verifies: REQ_PIM_MAILREPLY, REQ_PIM_MAILTOOL, REQ_OLK_MAILWRITE
import { afterEach, describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'child_process';
import * as path from 'path';
import * as vm from 'vm';
import * as vscode from 'vscode';
import { buildSync } from 'esbuild';
import { PimError, type PimProvider } from '../../packages/pim/src/api';
import { PimProviderRegistry } from '../../packages/pim/src/PimProviderRegistry';
import { runMailTool } from '../../packages/pim/src/MailTool';
import { MailReplyPanel, MailReplySession, type MailReplyHostMessage } from '../../packages/pim/src/MailReplyPanel';
import { ActorMailReplyStatus } from '../../packages/pim/src/ActorMailReplyStatus';
import { MailReplyStore, replyProposalVersion } from '../../packages/pim/src/MailReplyStore';
import { REPLY_TEXT_FUNCTION } from '../../packages/pim-outlook-com/src/OutlookMailFacet';
import { replies } from './mailReplyIntake';

const ref = { provider: 'p', account: 'a', id: 'm:1' };
const original = {
    ref, accountName: 'A', subject: 'Budget', from: { name: 'Ada', address: 'ada@x.de' }, to: [], cc: [], recipientsTruncated: false,
    received: '2026-01-01T10:00:00+01:00', unread: true, flag: 'none' as const, dueDate: null, preview: '', status: 'ok' as const,
    scope: '@Inbox', body: 'the original text', attachments: [],
};

afterEach(() => { vi.useRealTimers(); });

function setup(mailOverrides: Record<string, unknown> = {}) {
    const mail = {
        listMessages: vi.fn(async () => []), listScopes: vi.fn(async () => []), getScopeStatus: vi.fn(async () => []),
        getMessage: vi.fn(async () => original),
        createReplyDraft: vi.fn(async () => ({ ...original, ref: { ...ref, id: 'e:draft' } })),
        reveal: vi.fn(async () => undefined),
        ...mailOverrides,
    };
    const registry = new PimProviderRegistry();
    registry.add({
        id: 'p', displayName: 'P', capabilities: { mail: ['list', 'get', 'scopes', 'createReplyDraft', 'reveal'] },
        accounts: async () => [], mail,
    } as unknown as PimProvider);
    return { mail, registry };
}

const propose = (registry: PimProviderRegistry, intake: ReturnType<typeof replies>, body = 'Actor text', extra: object = {}) =>
    runMailTool(registry, { action: 'createReplyDraft', ref, body, ...extra }, { replies: intake }) as Promise<{
        proposal?: { id: string; scope: string; version: string };
        error?: { code: string };
    }>;

const read = async (registry: PimProviderRegistry, intake: object) =>
    (await runMailTool(registry, { action: 'get', ref }, { replies: intake as never }) as {
        replyProposal?: { id: string; body: string; replyAll: boolean; cc: string[]; version: string };
    }).replyProposal;

describe('REQ_PIM_MAILREPLY AC-1/AC-5: createReplyDraft stores a proposal', () => {
    it('refuses a mail no Actor owns and stores nothing', async () => {
        const { mail, registry } = setup();
        for (const intake of [replies(['Proj'], ''), replies(['Proj'], 'Gone')]) {
            expect((await propose(registry, intake)).error).toMatchObject({ code: 'unsupported', message: expect.stringContaining('assignScope') });
            expect(intake.store.list()).toEqual([]);
        }
        expect(mail.createReplyDraft).not.toHaveBeenCalled();
    });

    it('takes the Actor of the mail before the default Actor, under the Actor\'s own spelling', async () => {
        const { registry } = setup({ getMessage: vi.fn(async () => ({ ...original, scope: 'proj' })) });
        const result = await propose(registry, replies(['Inbox', 'Proj'], 'Inbox'));
        expect(result.proposal!.scope).toBe('Proj');
    });

    it('refuses a protected mail', async () => {
        const { registry } = setup({ getMessage: vi.fn(async () => ({ ...original, status: 'needsUserInteraction' })) });
        const intake = replies();
        expect((await propose(registry, intake)).error!.code).toBe('needsUserInteraction');
        expect(intake.store.list()).toEqual([]);
    });

    it('keeps one proposal per mail and replaces it only against the version that was read', async () => {
        const { registry } = setup();
        const intake = replies();
        expect(await read(registry, intake)).toBeUndefined();
        const first = (await propose(registry, intake, 'v1')).proposal!;
        await expect(propose(registry, intake, 'blind')).rejects.toThrow(/expectedVersion/);

        await intake.store.setDraftText(first.id, 'mine');
        expect((await propose(registry, intake, 'stale', { expectedVersion: first.version })).error!.code).toBe('staleRef');
        expect(intake.store.list()).toMatchObject([{ draftText: 'mine' }]);

        const seen = (await read(registry, intake))!;
        expect(seen).toMatchObject({ id: first.id, body: 'mine', replyAll: false, cc: [] });
        const checked = (await propose(registry, intake, 'checked', { expectedVersion: seen.version })).proposal!;
        expect(checked).toMatchObject({ id: first.id });
        expect(checked.version).not.toBe(seen.version);
        expect(intake.store.list()).toMatchObject([{ draftText: 'checked' }]);
        expect(JSON.stringify(intake.store.list())).not.toContain('the original text');

        await intake.store.remove(first.id);
        expect((await propose(registry, intake, 'gone', { expectedVersion: checked.version })).error!.code).toBe('staleRef');
        expect(intake.store.list()).toEqual([]);
    });

    it('saves what the panel still holds back before a proposal is read or replaced', async () => {
        const { registry } = setup();
        const intake = replies();
        const { id, version } = (await propose(registry, intake, 'v1')).proposal!;
        let typed: string | undefined = 'typed';
        const flush = async (): Promise<void> => { if (typed) { await intake.store.setDraftText(id, typed); typed = undefined; } };
        expect(await read(registry, { ...intake, flush })).toMatchObject({ body: 'typed' });
        typed = 'typed more';
        const late = await propose(registry, { ...intake, flush }, 'Actor', { expectedVersion: version });
        expect(late.error!.code).toBe('staleRef');
        expect(intake.store.list()).toMatchObject([{ draftText: 'typed more' }]);
    });
});

describe('REQ_PIM_MAILREPLY AC-1: show', () => {
    const call = async (registry: PimProviderRegistry, intake: ReturnType<typeof replies> & { show?: unknown }, extra: object) => {
        for (const item of intake.store.list()) { await intake.store.remove(item.id); }
        return await runMailTool(registry, { action: 'createReplyDraft', ref, body: 'x', ...extra }, { replies: intake as never }) as {
            proposal: { id: string; storedOnly: boolean };
        };
    };

    it('shows the stored proposal only for show: true and never fails the call over it', async () => {
        const { registry } = setup();
        const intake = replies();
        const show = vi.fn(async (id: string) => { expect(intake.store.get(id)).toBeDefined(); });
        await call(registry, { ...intake, show }, {});
        await call(registry, { ...intake, show }, { show: false });
        expect(show).not.toHaveBeenCalled();
        const { proposal } = await call(registry, { ...intake, show }, { show: true });
        expect(show).toHaveBeenCalledWith(proposal.id);
        for (const failing of [vi.fn(async () => { throw new Error('no window'); }), vi.fn(() => { throw new Error('no window'); })]) {
            expect((await call(registry, { ...intake, show: failing }, { show: true })).proposal.storedOnly).toBe(true);
        }
        await expect(call(registry, intake, { show: 'yes' })).rejects.toThrow(/show/);
    });

    it('opens the panel beside the chat without taking the focus, and never covers the chat', async () => {
        const { registry } = setup();
        const intake = replies();
        const { proposal } = await call(registry, intake, {});
        const webviewPanel = {
            visible: true, viewColumn: 2 as number, reveal: vi.fn(), dispose: vi.fn(), onDidDispose: vi.fn(),
            webview: { html: '', cspSource: 'x', postMessage: vi.fn(), onDidReceiveMessage: vi.fn(), asWebviewUri: (uri: unknown) => uri },
        };
        const createWebviewPanel = vi.fn(() => webviewPanel);
        Object.assign(vscode.ViewColumn, { Active: -1, Beside: -2 });
        Object.assign(vscode.window, { createWebviewPanel });
        const panel = new MailReplyPanel(vscode.Uri.file('/ext'), { store: intake.store, registry, copy: vi.fn(), warn: vi.fn() });

        await panel.showBeside(proposal.id);
        expect((createWebviewPanel.mock.calls as unknown[][])[0][2]).toEqual({ viewColumn: -2, preserveFocus: true });
        expect(webviewPanel.reveal).not.toHaveBeenCalled();
        await panel.showBeside(proposal.id);
        webviewPanel.visible = false;
        await panel.showBeside(proposal.id);
        expect(webviewPanel.reveal.mock.calls).toEqual([[2, true], [-2, true]]);
        expect(createWebviewPanel).toHaveBeenCalledTimes(1);
        panel.dispose();
    });
});

describe('REQ_PIM_MAILREPLY AC-5: concurrent writes', () => {
    it('loses no edit and no proposal when a write is only visible once it has finished', async () => {
        let value: unknown;
        const writes: (() => void)[] = [];
        const store = new MailReplyStore({
            get: <T>() => value as T | undefined,
            update: (_key: string, next: unknown) => new Promise<void>(resolve => { writes.push(() => { value = next; resolve(); }); }),
        });
        const settle = async (work: Promise<unknown>): Promise<void> => {
            let done = false;
            void work.then(() => { done = true; });
            while (!done) {
                await new Promise(resolve => setImmediate(resolve));
                writes.shift()?.();
            }
        };
        const input = (id: string) => ({
            scope: 'Proj', originalRef: { ...ref, id }, originalSubject: id, originalFrom: original.from,
            replyAll: false, cc: [], draftText: 'Actor text',
        });
        const first = store.upsertForOriginal(input('m:1'));
        await settle(first);
        const proposal = await first;

        await settle(Promise.all([store.upsertForOriginal(input('m:2')), store.setDraftText(proposal.id, 'mine')]));

        expect(store.list().map(item => [item.originalSubject, item.draftText])).toEqual([['m:1', 'mine'], ['m:2', 'Actor text']]);
    });
});

async function panel(mailOverrides: Record<string, unknown> = {}) {
    const { mail, registry } = setup(mailOverrides);
    // A clock that never moves: freshness must not depend on timestamps.
    const intake = replies(['Proj'], 'Proj', () => new Date('2026-01-01T00:00:00Z'));
    const id = (await propose(registry, intake)).proposal!.id;
    const posted: MailReplyHostMessage[] = [];
    const deps = { store: intake.store, registry, copy: vi.fn(async () => undefined), warn: vi.fn() };
    const close = vi.fn();
    const session = new MailReplySession(deps, message => posted.push(message), close);
    await session.select(id);
    await session.handle({ type: 'ready' });
    const error = () => (posted.find(message => message.type === 'error') as { message: string } | undefined)?.message;
    return { mail, intake, id, posted, deps, close, session, error };
}

describe('REQ_PIM_MAILREPLY AC-3/AC-4/AC-6/AC-7: the panel', () => {
    it('shows the proposal and reads the original when opened', async () => {
        const { posted } = await panel();
        expect(posted[0]).toMatchObject({ type: 'proposal', subject: 'Budget', text: 'Actor text' });
        expect(posted[1]).toMatchObject({ type: 'original', original: { body: 'the original text' } });
    });

    it('saves the draft with the User\'s text before showing it, then drops the proposal', async () => {
        const order: string[] = [];
        const { intake, id, session, close } = await panel({
            createReplyDraft: vi.fn(async () => { order.push('save'); return { ...original, ref: { ...ref, id: 'e:draft' } }; }),
            reveal: vi.fn(async () => { order.push('show'); }),
        });
        await session.handle({ type: 'open', id, text: 'my text', revision: 0 });
        expect(order).toEqual(['save', 'show']);
        expect(intake.store.list()).toEqual([]);
        expect(close).toHaveBeenCalled();
    });

    it('passes text and recipient mode of the proposal to the provider', async () => {
        const { mail, id, session } = await panel();
        await session.handle({ type: 'open', id, text: 'my text', revision: 0 });
        expect(mail.createReplyDraft).toHaveBeenCalledWith(ref, { body: 'my text', replyAll: false }, undefined);
    });

    it('keeps the proposal when the draft cannot be created', async () => {
        for (const [failure, expected] of [
            [new PimError('staleRef', 'gone'), /can no longer be found/],
            [new PimError('timeout', 'slow'), /Check the Drafts folder/],
        ] as const) {
            const { intake, id, session, close, error } = await panel({ createReplyDraft: vi.fn(async () => { throw failure; }) });
            await session.handle({ type: 'open', id, text: 'x', revision: 0 });
            expect(error()).toMatch(expected);
            expect(intake.store.list()).toHaveLength(1);
            expect(close).not.toHaveBeenCalled();
        }
    });

    it('warns and still drops the proposal when the saved draft cannot be shown', async () => {
        const { intake, id, session, deps } = await panel({ reveal: vi.fn(async () => { throw new PimError('unavailable', 'no window'); }) });
        await session.handle({ type: 'open', id, text: 'x', revision: 0 });
        expect(deps.warn).toHaveBeenCalledWith(expect.stringMatching(/Drafts folder/));
        expect(intake.store.list()).toEqual([]);
    });

    it('keeps the panel open on a proposal the Actor replaced while the draft was being created', async () => {
        let finish: (() => void) | undefined;
        const { intake, id, session, posted, close } = await panel({
            createReplyDraft: vi.fn(() => new Promise(resolve => { finish = () => resolve(original); })),
        });
        intake.store.onDidReplace(replaced => session.replaced(replaced));
        const saving = session.handle({ type: 'open', id, text: 'x', revision: 0 });
        await vi.waitFor(() => expect(finish).toBeDefined());
        const proposal = intake.store.get(id)!;
        await intake.store.upsertForOriginal({ ...proposal, draftText: 'newer' }, replyProposalVersion(proposal));
        finish!();
        await saving;
        expect(intake.store.list()).toMatchObject([{ draftText: 'newer' }]);
        expect(posted.filter(message => message.type === 'proposal').at(-1)).toMatchObject({ text: 'newer', replace: true });
        expect(close).not.toHaveBeenCalled();
    });

    it('does not close the panel when the User switched to another proposal while saving', async () => {
        let during = async (): Promise<void> => undefined;
        const { intake, id, session, close } = await panel({ createReplyDraft: vi.fn(async () => { await during(); return original; }) });
        const other = await intake.store.upsertForOriginal({ ...intake.store.get(id)!, originalRef: { ...ref, id: 'm:2' } });
        during = () => session.select(other.id);
        await session.handle({ type: 'open', id, text: 'x', revision: 0 });
        expect(close).not.toHaveBeenCalled();
        expect(intake.store.list().map(proposal => proposal.id)).toEqual([other.id]);
    });

    it('saves typed text after a pause, or at once when somebody needs it', async () => {
        const { intake, id, session } = await panel();
        vi.useFakeTimers();
        await session.handle({ type: 'edit', id, text: 'A', revision: 0 });
        await session.handle({ type: 'edit', id, text: 'AB', revision: 0 });
        expect(intake.store.get(id)!.draftText).toBe('Actor text');
        await session.flush();
        expect(intake.store.get(id)!.draftText).toBe('AB');
        await session.handle({ type: 'edit', id, text: 'ABC', revision: 0 });
        await vi.advanceTimersByTimeAsync(300);
        expect(intake.store.get(id)!.draftText).toBe('ABC');
    });

    it('shows a checked Actor update over the User\'s text and ignores input from before it', async () => {
        const { mail, intake, id, session, posted } = await panel();
        intake.store.onDidChange(() => session.storeChanged());
        intake.store.onDidReplace(replaced => session.replaced(replaced));
        await session.handle({ type: 'edit', id, text: 'mine', revision: 0 });
        await session.flush();
        const seen = intake.store.get(id)!;
        await session.handle({ type: 'edit', id, text: 'mine, still typing', revision: 0 });
        await intake.store.upsertForOriginal({ ...seen, draftText: 'checked' }, replyProposalVersion(seen));
        expect(posted.at(-1)).toMatchObject({ type: 'proposal', text: 'checked', replace: true, revision: 1 });

        await session.flush();
        await session.handle({ type: 'edit', id, text: 'late keystroke', revision: 0 });
        await session.handle({ type: 'open', id, text: 'late click', revision: 0 });
        await session.flush();
        expect(intake.store.get(id)!.draftText).toBe('checked');
        expect(mail.createReplyDraft).not.toHaveBeenCalled();
        await session.handle({ type: 'open', id, text: 'checked', revision: 1 });
        expect(mail.createReplyDraft).toHaveBeenCalledWith(ref, { body: 'checked', replyAll: false }, undefined);
    });

    it('keeps the text copyable when the original is gone, and Discard removes only the proposal', async () => {
        const gone = vi.fn().mockResolvedValueOnce(original).mockRejectedValue(new PimError('staleRef', 'gone'));
        const { mail, intake, id, session, close, error, deps } = await panel({ getMessage: gone });
        expect(error()).toMatch(/reply text is kept/);
        await session.handle({ type: 'copy', text: 'Actor text' });
        expect(deps.copy).toHaveBeenCalledWith('Actor text');
        await session.handle({ type: 'discard', id });
        expect(intake.store.list()).toEqual([]);
        expect(close).toHaveBeenCalled();
        expect(mail.createReplyDraft).not.toHaveBeenCalled();
    });
});

describe('REQ_PIM_MAILREPLY AC-2: the Actor mark', () => {
    it('marks and tags the owning Actor until the proposal is gone', async () => {
        const { registry } = setup();
        const intake = replies(['Proj', 'Other']);
        const marked = new Set<string>();
        const tagged = new Set<string>();
        const status = new ActorMailReplyStatus({
            listActors: () => [{ id: '1', name: 'Proj' }, { id: '2', name: 'Other' }],
            markActor: (id: string) => { marked.add(id); return { dispose: () => marked.delete(id) }; },
            tagActorContext: (id: string, tag: string) => { tagged.add(`${id}:${tag}`); return { dispose: () => tagged.delete(`${id}:${tag}`) }; },
        } as never, intake.store, { warn: () => {} });
        const { proposal } = await propose(registry, intake);
        expect([...marked]).toEqual(['1']);
        expect([...tagged]).toEqual(['1:mailReplyWaiting']);
        await intake.store.remove(proposal!.id);
        expect([...marked, ...tagged]).toEqual([]);
        status.dispose();
    });
});

describe('REQ_PIM_MAILREPLY AC-5: the webview never replaces text the User is typing', () => {
    function webview() {
        const node = (tag: string): Record<string, unknown> => {
            const listeners: Record<string, () => void> = {};
            const children: unknown[] = [];
            let text = '';
            return {
                tag, value: '', listeners,
                appendChild: (child: unknown) => { children.push(child); return child; },
                setAttribute: () => {},
                addEventListener: (type: string, fn: () => void) => { listeners[type] = fn; },
                get childElementCount() { return children.length; },
                get textContent() { return text; },
                set textContent(next: string) { text = next; children.length = 0; },
            };
        };
        const nodes: Record<string, unknown>[] = [];
        const sent: Record<string, unknown>[] = [];
        let receive: (event: { data: unknown }) => void = () => {};
        const bundle = buildSync({
            entryPoints: [path.resolve(__dirname, '../../packages/pim/webview/mailReply.ts')],
            bundle: true, write: false, format: 'iife', platform: 'browser',
        }).outputFiles[0].text;
        vm.runInNewContext(bundle, {
            acquireVsCodeApi: () => ({ postMessage: (message: Record<string, unknown>) => sent.push(message) }),
            document: { getElementById: () => node('div'), createElement: (tag: string) => { const made = node(tag); nodes.push(made); return made; } },
            window: { addEventListener: (_type: string, fn: typeof receive) => { receive = fn; } },
        });
        const field = nodes.find(n => n.tag === 'textarea') as unknown as { value: string; listeners: { input(): void } };
        const proposal = (id: string, text: string, revision = 0, replace = false) => receive({ data: {
            type: 'proposal', id, subject: 's', from: { name: 'Ada', address: 'ada@x.de' }, replyAll: false, cc: [], text,
            revision, replace,
        } });
        return { field, proposal, sent };
    }

    it('keeps what the User types, until an Actor replaces it or another proposal is shown', () => {
        const { field, proposal, sent } = webview();
        proposal('1', 'v1');
        proposal('1', 'v2');
        expect(field.value).toBe('v2');
        field.value = 'typed';
        field.listeners.input();
        proposal('1', 'typ');
        expect(field.value).toBe('typed');
        expect(sent.at(-1)).toEqual({ type: 'edit', id: '1', text: 'typed', revision: 0 });
        proposal('1', 'checked', 1, true);
        expect(field.value).toBe('checked');
        field.value = 'checked!';
        field.listeners.input();
        expect(sent.at(-1)).toEqual({ type: 'edit', id: '1', text: 'checked!', revision: 1 });
        proposal('2', 'other', 1);
        expect(field.value).toBe('other');
    });
});

describe.skipIf(process.platform !== 'win32')('REQ_OLK_MAILWRITE AC-7: where the reply text goes (real PowerShell, fake draft)', () => {
    function put(draft: { BodyFormat: number; HTMLBody: string; Body: string }, text: string): { HTMLBody: string; Body: string } {
        const script = `${REPLY_TEXT_FUNCTION}
$in = $env:REPLY_TEST | ConvertFrom-Json
SetReplyText $in.draft ([string]$in.text)
[Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes((ConvertTo-Json -InputObject $in.draft -Compress)))`;
        const out = execFileSync('powershell', ['-NoProfile', '-NonInteractive', '-Command', script], {
            env: { ...process.env, REPLY_TEST: JSON.stringify({ draft, text }) }, encoding: 'utf8',
        });
        return JSON.parse(Buffer.from(out.trim(), 'base64').toString('utf8'));
    }
    const cursor = '<p class=MsoNormal><a name="_MailEndCompose"><span style=\'font-size:10.0pt\'><o:p>&nbsp;</o:p></span></a></p>';
    const rest = '<p class=MsoNormal><a name="_MailAutoSig">Signature</a></p><p><o:p>&nbsp;</o:p></p>';
    const reply = `<html><body lang=DE><div class=WordSection1>${cursor}${rest}</div></body></html>`;

    it('fills the empty cursor paragraph, encoded, with line breaks and indentation', () => {
        const { HTMLBody } = put({ BodyFormat: 2, HTMLBody: reply, Body: '' }, 'a <b> & $1\r\n  in\ndone');
        expect(HTMLBody).toBe(reply.replace('<o:p>&nbsp;</o:p>', 'a &lt;b&gt; &amp; $1<br>&#160; in<br>done<o:p></o:p>'));
    });

    it('inserts after the body tag without an empty first paragraph, never into a later one', () => {
        const html = `<html><body><div><p>quoted</p>${rest}</div></body></html>`;
        expect(put({ BodyFormat: 2, HTMLBody: html, Body: '' }, 'hi').HTMLBody)
            .toBe(html.replace('<body>', '<body><div>hi</div><br>'));
    });

    it('prepends plain text to a draft that is not HTML', () => {
        expect(put({ BodyFormat: 1, HTMLBody: '', Body: 'quoted' }, 'hi').Body).toBe('hi\r\n\r\nquoted');
    });
}, 60000);
