import { describe, expect, it, vi } from 'vitest';
import { resetActorSession, type ActorSessionResetPort } from '../../packages/core/src/engine/sessions/resetActorSession';
import { editorResource } from '../../packages/core/src/engine/sessions/openActorChat';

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

describe('SPEC_ACTOR_SESSIONRESET', () => {
    it('not connected: informs and calls nothing on the host', async () => {
        const p = port({ connected: vi.fn(() => false) });
        await resetActorSession({ name: 'Dev', busy: false }, p);
        expect(p.info).toHaveBeenCalledOnce();
        expect(p.findSessions).not.toHaveBeenCalled();
    });

    it('no chat: informs and asks nothing', async () => {
        const p = port({ findSessions: vi.fn(async () => []) });
        await resetActorSession({ name: 'Dev', busy: false }, p);
        expect(p.info).toHaveBeenCalledWith('Jarvis: Dev has no chat.');
        expect(p.confirm).not.toHaveBeenCalled();
        expect(p.dispose).not.toHaveBeenCalled();
    });

    it('cancel changes nothing', async () => {
        const p = port({ confirm: vi.fn(async () => false), openTabs: vi.fn(() => [{ uri: editorResource('copilotcli:/a'), tab: 't' }]) });
        await resetActorSession({ name: 'Dev', busy: false }, p);
        expect(p.closeTab).not.toHaveBeenCalled();
        expect(p.dispose).not.toHaveBeenCalled();
        expect(p.refreshTree).not.toHaveBeenCalled();
    });

    it('confirms with count and busy wording, closes only matching tabs, disposes, refreshes', async () => {
        const p = port({
            findSessions: vi.fn(async () => ['copilotcli:/a', 'copilotcli:/b']),
            openTabs: vi.fn(() => [
                { uri: editorResource('copilotcli:/a'), tab: 'a' },
                { uri: editorResource('copilotcli:/z'), tab: 'z' },
                { uri: undefined, tab: 'n' },
            ]),
        });
        await resetActorSession({ name: 'Dev', busy: true }, p);
        const message = vi.mocked(p.confirm).mock.calls[0][0];
        expect(message).toContain('Delete the chat of "Dev"?');
        expect(message).toContain('(2 sessions)');
        expect(message).toContain('busy');
        expect(p.closeTab).toHaveBeenCalledTimes(1);
        expect(p.closeTab).toHaveBeenCalledWith('a');
        expect(p.dispose).toHaveBeenCalledWith(['copilotcli:/a', 'copilotcli:/b']);
        expect(p.refreshTree).toHaveBeenCalledOnce();
    });

    it('a failure shows an error, keeps the tabs closed and still refreshes', async () => {
        const p = port({
            dispose: vi.fn(async () => { throw new Error('boom'); }),
            openTabs: vi.fn(() => [{ uri: editorResource('copilotcli:/a'), tab: 'a' }]),
        });
        await resetActorSession({ name: 'Dev', busy: false }, p);
        expect(p.closeTab).toHaveBeenCalledOnce();
        expect(p.error).toHaveBeenCalledWith(expect.stringContaining('boom'));
        expect(p.refreshTree).toHaveBeenCalledOnce();
    });
});
