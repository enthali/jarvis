// Verifies: REQ_ENG_ACTORCONTEXTTAG, SPEC_ENG_ACTORCONTEXTTAG, REQ_ACTOR_MAIL AC-21, SPEC_ACTOR_MAIL (K161)
import { describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { ActorTreeProvider } from '../../packages/core/src/engine/actors/actorTreeProvider';
import {
    ActorMailQuickSend, focusAndSendActorMail,
    type MailQuickSendKind,
} from '../../packages/pim/src/ActorMailQuickSend';

const root = path.resolve(__dirname, '../..');

describe('SPEC_ENG_ACTORCONTEXTTAG: tagActorContext and base-rule regex migration', () => {
    it('keeps untagged Actors as jarvisActor, sorts/dedups sub-tags, validates tags, and disposes idempotently', () => {
        const actor = { id: 'a1', name: 'Dev', summary: 'Developer', folder: 'C:/actors/Dev' };
        const scanner = { actors: [actor], getActor: (id: string) => id === 'a1' ? actor : undefined };
        const tree = new ActorTreeProvider(scanner as never, { state: () => 'idle' as const });

        expect(tree.getTreeItem({ kind: 'actor', id: 'a1' }).contextValue).toBe('jarvisActor');
        expect(() => tree.tagContext('a1', 'bad:tag')).toThrow(/bad:tag/);
        expect(() => tree.tagContext('a1', '')).toThrow(/Invalid Actor context tag/);

        const d1 = tree.tagContext('a1', 'mailUnread');
        const d2 = tree.tagContext('a1', 'alpha');
        const d3 = tree.tagContext('a1', 'mailUnread');
        expect(tree.getTreeItem({ kind: 'actor', id: 'a1' }).contextValue).toBe('jarvisActor:alpha:mailUnread');

        // Disposing one duplicate handle keeps the tag until the last handle is disposed
        d1.dispose();
        d1.dispose(); // idempotent
        expect(tree.getTreeItem({ kind: 'actor', id: 'a1' }).contextValue).toBe('jarvisActor:alpha:mailUnread');

        d3.dispose();
        expect(tree.getTreeItem({ kind: 'actor', id: 'a1' }).contextValue).toBe('jarvisActor:alpha');

        d2.dispose();
        expect(tree.getTreeItem({ kind: 'actor', id: 'a1' }).contextValue).toBe('jarvisActor');
    });

    it('declares inline mailUnread and mailFlagged menus in pim manifest matching only their sub-tags', () => {
        const pim = JSON.parse(fs.readFileSync(path.join(root, 'packages/pim/package.json'), 'utf8'));
        const items = pim.contributes.menus['view/item/context'] as { command: string; when: string; group?: string }[];
        const unread = items.find(i => i.command === 'jarvis.sendActorMailUnread')!;
        const flagged = items.find(i => i.command === 'jarvis.sendActorMailFlagged')!;
        expect(unread).toMatchObject({ when: 'view == jarvisActors && viewItem =~ /:mailUnread(:|$)/', group: 'inline@1' });
        expect(flagged).toMatchObject({ when: 'view == jarvisActors && viewItem =~ /:mailFlagged(:|$)/', group: 'inline@1' });

        const palette = pim.contributes.menus.commandPalette as { command: string; when: string }[];
        expect(palette).toContainEqual({ command: 'jarvis.sendActorMailUnread', when: 'false' });
        expect(palette).toContainEqual({ command: 'jarvis.sendActorMailFlagged', when: 'false' });
        expect(/:mailUnread(:|$)/.test('jarvisActor:mailUnread')).toBe(true);
        expect(/:mailUnread(:|$)/.test('jarvisActor:mailUnreadExtra')).toBe(false);
        expect(/:mailFlagged(:|$)/.test('jarvisActor:mailFlagged')).toBe(true);
    });
});

describe('SPEC_ACTOR_MAIL AC-21: ActorMailQuickSend and focusAndSendActorMail', () => {
    it('syncs mailFlagged / mailUnread tags and disposes when state clears', () => {
        const disposed: string[] = [];
        const tagActorContext = vi.fn((actorId: string, tag: string) => ({
            dispose: () => { disposed.push(`${actorId}:${tag}`); },
        }));
        const qs = new ActorMailQuickSend({ tagActorContext } as never, { warn: vi.fn() });

        qs.update(new Map<string, MailQuickSendKind>([['a1', 'mail']]));
        expect(tagActorContext).toHaveBeenCalledWith('a1', 'mailUnread');

        qs.update(new Map<string, MailQuickSendKind>([['a1', 'flag']]));
        expect(disposed).toEqual(['a1:mailUnread']);
        expect(tagActorContext).toHaveBeenCalledWith('a1', 'mailFlagged');

        qs.update(new Map());
        expect(disposed).toEqual(['a1:mailUnread', 'a1:mailFlagged']);
        qs.dispose();
    });

    it('warns once and does nothing when core lacks tagActorContext', () => {
        const warn = vi.fn();
        const qs = new ActorMailQuickSend({} as never, { warn });
        qs.update(new Map<string, MailQuickSendKind>([['a1', 'mail']]));
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('focuses session and sends trimmed configured text; warns and sends nothing when empty', async () => {
        const actor = { id: 'a1', name: 'Dev', address: 'Dev@Crew1', summary: '', agent: 'Dev', folder: '' };
        const openSession = vi.fn(async () => undefined);
        const sendMessage = vi.fn();
        const warn = vi.fn();
        const error = vi.fn();

        const ok = await focusAndSendActorMail('mail', { id: 'a1' }, {
            api: { listActors: () => [actor], sendMessage },
            getText: () => '  new emails  ',
            openSession, warn, error,
        });
        expect(ok).toBe(true);
        expect(openSession).toHaveBeenCalledWith('a1');
        expect(sendMessage).toHaveBeenCalledWith('Dev@Crew1', 'Mail', 'new emails');

        sendMessage.mockClear();
        openSession.mockClear();
        const empty = await focusAndSendActorMail('flag', { id: 'a1' }, {
            api: { listActors: () => [actor], sendMessage },
            getText: () => '   ',
            openSession, warn, error,
        });
        expect(empty).toBe(false);
        expect(openSession).not.toHaveBeenCalled();
        expect(sendMessage).not.toHaveBeenCalled();
        expect(warn).toHaveBeenCalledTimes(1);
    });
});
