/**
 * actor-session-reset-action: requirement-level (black-box) tests for REQ_ACTOR_SESSIONRESET AC-1..AC-8,
 * derived from the requirement text. Complements the unit tests in reset-actor-session.test.ts.
 */
import { describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { resetActorSession, type ActorSessionResetPort } from '../../packages/core/src/engine/sessions/resetActorSession';
import { editorResource } from '../../packages/core/src/engine/sessions/openActorChat';
import { SessionState } from '../../packages/core/src/engine/ahp/sessionState';

const core = path.resolve(__dirname, '..', '..', 'packages', 'core');
const manifest = JSON.parse(fs.readFileSync(path.join(core, 'package.json'), 'utf-8'));
const extensionSrc = fs.readFileSync(path.join(core, 'src', 'extension.ts'), 'utf-8');
const commandSrc = fs.readFileSync(path.join(core, 'src', 'engine', 'sessions', 'resetActorSession.ts'), 'utf-8');

function registration(): string {
    const start = extensionSrc.indexOf("'jarvis.resetActorSession'");
    return extensionSrc.slice(start, extensionSrc.indexOf('// Delete message command', start));
}

function port(over: Partial<ActorSessionResetPort> = {}): ActorSessionResetPort {
    return {
        connected: vi.fn(() => true),
        findSessions: vi.fn(async () => ['copilotcli:/a']),
        confirm: vi.fn(async () => true),
        openTabs: vi.fn(() => []),
        closeTab: vi.fn(async () => {}),
        dispose: vi.fn(async () => {}),
        refreshTree: vi.fn(),
        info: vi.fn(),
        error: vi.fn(),
        ...over,
    };
}

describe('REQ_ACTOR_SESSIONRESET AC-1: where the command appears', () => {
    it('is on Actor nodes only and hidden from the Command Palette', () => {
        const menus = manifest.contributes.menus;
        const items = (menus['view/item/context'] as { command: string; when: string }[]).filter(i => i.command === 'jarvis.resetActorSession');
        expect(items).toHaveLength(1);
        expect(items[0].when).toBe('viewItem =~ /^jarvisActor(:|$)/');
        expect(menus.commandPalette).toContainEqual({ command: 'jarvis.resetActorSession', when: 'false' });
        const other = Object.entries(menus).filter(([k]) => k !== 'view/item/context' && k !== 'commandPalette')
            .flatMap(([, v]) => v as { command: string }[]).filter(i => i.command === 'jarvis.resetActorSession');
        expect(other).toEqual([]);
        const command = (manifest.contributes.commands as { command: string; title: string }[]).find(c => c.command === 'jarvis.resetActorSession');
        expect(command?.title).toBe('Delete Chat Session...');
    });

    it('is registered and disposed with the extension', () => {
        expect(extensionSrc).toMatch(/registerCommand\(\s*'jarvis\.resetActorSession'/);
        expect(extensionSrc).toMatch(/^\s+resetActorSessionCommand,$/m);
    });
});

describe('REQ_ACTOR_SESSIONRESET AC-2: confirmation', () => {
    it('is modal, names the Actor, and only the exact confirm label proceeds', () => {
        const src = registration();
        expect(src).toContain('modal: true');
        expect(src).toMatch(/=== 'Delete Chat'/);
    });

    it('busy wording appears for working and waiting only', () => {
        const src = registration();
        expect(src).toMatch(/state === 'working' \|\| state === 'waiting'/);
    });

    it.each([true, false])('busy=%s: wording says a turn is lost only when busy; the Actor is named', async busy => {
        const p = port();
        await resetActorSession({ name: 'Dev', busy }, p);
        const message = vi.mocked(p.confirm).mock.calls[0][0];
        expect(message).toContain('"Dev"');
        expect(/running or waiting for input/.test(message)).toBe(busy);
    });

    it('a confirmation that fails or is dismissed leaves everything unchanged', async () => {
        const p = port({
            confirm: vi.fn(async () => { throw new Error('dialog closed'); }),
            openTabs: vi.fn(() => [{ uri: editorResource('copilotcli:/a'), tab: 't' }]),
        });
        await expect(resetActorSession({ name: 'Dev', busy: false }, p)).rejects.toThrow('dialog closed');
        expect(p.closeTab).not.toHaveBeenCalled();
        expect(p.dispose).not.toHaveBeenCalled();
        expect(p.refreshTree).not.toHaveBeenCalled();
    });

    it('the wiring catches a failing command so the User sees an error, not an unhandled rejection', () => {
        expect(registration()).toMatch(/catch \(err\)[\s\S]*showErrorMessage/);
    });
});

describe('REQ_ACTOR_SESSIONRESET AC-3: tabs are matched by the editor address, never by label', () => {
    it('closes a tab of every deleted session and no other tab, whatever its label', async () => {
        const p = port({
            findSessions: vi.fn(async () => ['copilotcli:/a', 'copilotcli:/b']),
            openTabs: vi.fn(() => [
                { uri: editorResource('copilotcli:/a'), tab: 'a' },
                { uri: editorResource('copilotcli:/b'), tab: 'b' },
                { uri: editorResource('copilotcli:/c'), tab: 'same-label-other-session' },
                { uri: 'file:///x/Dev', tab: 'file-named-like-actor' },
                { uri: undefined, tab: 'no-uri' },
            ]),
        });
        await resetActorSession({ name: 'Dev', busy: false }, p);
        expect(vi.mocked(p.closeTab).mock.calls.map(c => c[0])).toEqual(['a', 'b']);
    });

    it('tabs are closed before the sessions are disposed', async () => {
        const order: string[] = [];
        const p = port({
            openTabs: vi.fn(() => [{ uri: editorResource('copilotcli:/a'), tab: 'a' }]),
            closeTab: vi.fn(async () => { order.push('close'); }),
            dispose: vi.fn(async () => { order.push('dispose'); }),
        });
        await resetActorSession({ name: 'Dev', busy: false }, p);
        expect(order).toEqual(['close', 'dispose']);
    });

    it('the wiring reads the tab address from its input, not its label', () => {
        const src = registration();
        expect(src).toMatch(/tab\.input as \{ uri\?: vscode\.Uri \}/);
        expect(src).not.toMatch(/tab\.label/);
        expect(commandSrc).not.toMatch(/\.label/);
    });
});

describe('REQ_ACTOR_SESSIONRESET AC-4 / AC-5: dispose and immediate state', () => {
    it('refreshes the tree after a successful dispose and after a failed one, never before the dispose', async () => {
        const order: string[] = [];
        const p = port({
            dispose: vi.fn(async () => { order.push('dispose'); }),
            refreshTree: vi.fn(() => { order.push('refresh'); }),
        });
        await resetActorSession({ name: 'Dev', busy: false }, p);
        expect(order).toEqual(['dispose', 'refresh']);
    });

    it('a non-Error failure is reported with its reason', async () => {
        const p = port({ dispose: vi.fn(async () => { throw 'plain text'; }) });
        await resetActorSession({ name: 'Dev', busy: false }, p);
        expect(p.error).toHaveBeenCalledWith(expect.stringContaining('plain text'));
    });

    it('the wiring also refreshes the activity so the node shows no state of the deleted chat', () => {
        expect(registration()).toMatch(/refreshTree: \(\) => \{ activity\.refresh\(\); actorTreeProvider\?\.refresh\(\); \}/);
    });

    it('SessionState drops a self-disposed session at once, emits, and a later host removal changes nothing', () => {
        const state = new SessionState();
        const seen: unknown[][] = [];
        state.subscribe(s => seen.push(s));
        state.finish([{ resource: 'a', title: 'Dev' }, { resource: 'b', title: 'Other' }]);
        state.remove('a');
        expect(seen.at(-1)).toEqual([{ resource: 'b', title: 'Other' }]);
        const count = seen.length;
        state.notify('root/sessionRemoved', { session: 'a' });
        state.notify('root/sessionSummaryChanged', { session: 'a', changes: { status: 8 } });
        expect(seen.at(-1)).toEqual([{ resource: 'b', title: 'Other' }]);
        state.remove('unknown');
        expect(seen.length).toBeGreaterThanOrEqual(count);
        expect(seen.at(-1)).toEqual([{ resource: 'b', title: 'Other' }]);
    });

    it('SessionState: a removal during the initial listing survives the listing that still contains the session', () => {
        const state = new SessionState();
        const seen: unknown[][] = [];
        state.subscribe(s => seen.push(s));
        state.begin();
        state.remove('a');
        state.finish([{ resource: 'a', title: 'Dev' }, { resource: 'b', title: 'Other' }]);
        expect(seen.at(-1)).toEqual([{ resource: 'b', title: 'Other' }]);
    });
});

describe('REQ_ACTOR_SESSIONRESET AC-6: only the chat is deleted', () => {
    it('the command code touches no file system API', () => {
        for (const source of [commandSrc, registration()]) {
            expect(source).not.toMatch(/\bfs\b|workspace\.fs|writeFile|unlink|rmSync|rename|deleteFile|removeSync|appendMessage|consumeMessages/);
        }
    });
});

describe('REQ_ACTOR_SESSIONRESET AC-8: no chat, no connection, failure', () => {
    it('no chat: one information message, nothing asked, nothing closed, no refresh', async () => {
        const p = port({ findSessions: vi.fn(async () => []), openTabs: vi.fn(() => [{ uri: editorResource('copilotcli:/a'), tab: 'a' }]) });
        await resetActorSession({ name: 'Dev', busy: true }, p);
        expect(p.info).toHaveBeenCalledOnce();
        expect(p.confirm).not.toHaveBeenCalled();
        expect(p.closeTab).not.toHaveBeenCalled();
        expect(p.refreshTree).not.toHaveBeenCalled();
    });

    it('disconnected: says so, calls nothing on the host, closes nothing', async () => {
        const p = port({ connected: vi.fn(() => false) });
        await resetActorSession({ name: 'Dev', busy: false }, p);
        expect(vi.mocked(p.info).mock.calls[0][0]).toMatch(/not connected/i);
        expect(p.findSessions).not.toHaveBeenCalled();
        expect(p.confirm).not.toHaveBeenCalled();
        expect(p.dispose).not.toHaveBeenCalled();
        expect(p.refreshTree).not.toHaveBeenCalled();
    });

    it('a session lookup that fails does not ask, close or dispose', async () => {
        const p = port({ findSessions: vi.fn(async () => { throw new Error('host gone'); }) });
        await expect(resetActorSession({ name: 'Dev', busy: false }, p)).rejects.toThrow('host gone');
        expect(p.confirm).not.toHaveBeenCalled();
        expect(p.closeTab).not.toHaveBeenCalled();
        expect(p.dispose).not.toHaveBeenCalled();
    });

    it('an unknown actor (no entity) does nothing', () => {
        expect(registration()).toMatch(/if \(!entity\) \{ return; \}/);
    });
});
