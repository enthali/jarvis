// SPEC_REC_DISPATCH: persisted independent pending recording notifications.

import { describe, expect, it, vi } from 'vitest';
import {
    PendingNotification, PendingNotificationDispatcher, PendingNotificationStore, PendingStorage, sendPendingNotification,
} from '../../packages/recorder/src/pendingNotifications';
import { retryPendingCleanup } from '../../packages/recorder/src/extension';

function storage(initial: unknown[] = []): PendingStorage & { entries: unknown[] } {
    return {
        entries: initial,
        load: function () { return this.entries as PendingNotification[]; },
        save: async function (entries) { this.entries = entries.map(entry => ({ ...entry })); },
    };
}

describe('PendingNotificationStore', () => {
    it('loads valid entries in chronological order and filters malformed records', () => {
        const validOld = { id: 'old', actorId: 'a', actorName: 'A', transcriptPath: '/a.txt', startedAt: 10 };
        const validNew = { id: 'new', actorId: 'b', actorName: 'B', transcriptPath: '/b.txt', startedAt: 20 };
        const store = new PendingNotificationStore(storage([validNew, { ...validOld, startedAt: NaN }, validOld]));

        expect(store.all().map(entry => entry.id)).toEqual(['old', 'new']);
        expect(store.count).toBe(2);
    });

    it('persists independent additions and removes only the selected entry', async () => {
        const state = storage();
        const store = new PendingNotificationStore(state);
        const events = vi.fn();
        store.onDidChange(events);

        const first = await store.add({ actorId: 'a', actorName: 'Alpha', transcriptPath: '/one.txt', startedAt: 20 });
        const second = await store.add({ actorId: 'b', actorName: 'Beta', transcriptPath: '/two.txt', startedAt: 10 });
        expect(store.all().map(entry => entry.id)).toEqual([second, first]);
        expect(state.entries).toHaveLength(2);

        await store.remove(first, true);
        expect(store.all().map(entry => entry.id)).toEqual([second]);
        expect(store.wasSent(first)).toBe(true);
        expect(events).toHaveBeenCalledTimes(3);
    });

    it('does not mutate memory when persistence fails', async () => {
        const state = storage();
        state.save = async () => { throw new Error('state unavailable'); };
        const store = new PendingNotificationStore(state);

        await expect(store.add({ actorId: 'a', actorName: 'Alpha', transcriptPath: '/one.txt', startedAt: 10 })).rejects.toThrow('state unavailable');
        expect(store.count).toBe(0);
    });

    it('survives reload through the persisted storage', async () => {
        const state = storage();
        const first = new PendingNotificationStore(state);
        const id = await first.add({ actorId: 'a', actorName: 'Alpha', transcriptPath: '/one.txt', startedAt: 10 });

        const reloaded = new PendingNotificationStore(state);

        expect(reloaded.all().map(entry => entry.id)).toEqual([id]);
    });

    it('finds pending entries by normalized transcript path only', () => {
        const store = new PendingNotificationStore(storage([
            { id: 'p1', actorId: 'a', actorName: 'Nora', transcriptPath: '/actors/Nora/transcripts/meeting.txt', startedAt: 10 },
        ]));

        expect(store.findByTranscriptPath('/actors/Nora/transcripts/meeting.txt')?.id).toBe('p1');
        expect(store.findByTranscriptPath('/actors/Nora/transcripts/other.txt')).toBeUndefined();
    });

    it('serializes an add behind a removal and preserves both the persisted and live snapshots', async () => {
        let releaseRemove: (() => void) | undefined;
        const first = { id: 'first', actorId: 'a', actorName: 'Alpha', transcriptPath: '/one.txt', startedAt: 10 };
        let persisted: PendingNotification[] = [first];
        let saves = 0;
        const state: PendingStorage = {
            load: () => persisted,
            save: async entries => {
                saves++;
                if (saves === 1) {
                    await new Promise<void>(resolve => { releaseRemove = resolve; });
                }
                persisted = entries.map(entry => ({ ...entry }));
            },
        };
        const store = new PendingNotificationStore(state);
        const removing = store.remove(first.id);
        await Promise.resolve();
        const adding = store.add({ actorId: 'b', actorName: 'Beta', transcriptPath: '/two.txt', startedAt: 20 });
        await Promise.resolve();

        expect(saves).toBe(1);
        releaseRemove?.();
        await removing;
        await adding;

        expect(store.all().map(entry => entry.actorName)).toEqual(['Beta']);
        expect(persisted.map(entry => entry.actorName)).toEqual(['Beta']);
        expect(new PendingNotificationStore(state).all().map(entry => entry.actorName)).toEqual(['Beta']);
    });

    it('keeps the mutation chain usable after a failed save', async () => {
        const state = storage();
        let fail = true;
        const original = state.save.bind(state);
        state.save = async entries => {
            if (fail) { fail = false; throw new Error('first save failed'); }
            await original(entries);
        };
        const store = new PendingNotificationStore(state);

        await expect(store.add({ actorId: 'a', actorName: 'Alpha', transcriptPath: '/one.txt', startedAt: 10 })).rejects.toThrow();
        const id = await store.add({ actorId: 'b', actorName: 'Beta', transcriptPath: '/two.txt', startedAt: 20 });

        expect(store.all().map(entry => entry.id)).toEqual([id]);
    });
});

describe('sendPendingNotification', () => {
    const entry: PendingNotification = {
        id: 'p1', actorId: 'a', actorName: 'Alpha', transcriptPath: '/one.txt', startedAt: 10,
    };

    it('sends the original Actor address and full transcript path', () => {
        const send = vi.fn();

        expect(sendPendingNotification(entry, [{ id: 'a', name: 'Alpha', address: 'Alpha@lab' }], () => true, send)).toBeUndefined();
        expect(send).toHaveBeenCalledWith('Alpha@lab', 'Recorder', 'A new meeting transcript is available: /one.txt');
    });

    it('reports every pre-send failure without sending or throwing', () => {
        const send = vi.fn();

        expect(sendPendingNotification(entry, [], () => false, send)).toBe('missing transcript file; Actor no longer exists');
        expect(send).not.toHaveBeenCalled();
    });

    it('reports a send error without dropping or retrying', () => {
        const send = vi.fn(() => { throw new Error('ambiguous Actor'); });

        expect(sendPendingNotification(entry, [{ id: 'a', name: 'Alpha', address: 'Alpha' }], () => true, send)).toBe('send error: ambiguous Actor');
        expect(send).toHaveBeenCalledTimes(1);
    });
});

describe('PendingNotificationDispatcher', () => {
    const entry: PendingNotification = {
        id: 'p1', actorId: 'a', actorName: 'Alpha', transcriptPath: '/one.txt', startedAt: 10,
    };

    it('claims an entry before publication so competing actions skip the duplicate', async () => {
        const state = storage([entry]);
        const store = new PendingNotificationStore(state);
        let releaseSend: (() => void) | undefined;
        const send = vi.fn(() => { void new Promise<void>(resolve => { releaseSend = resolve; }); });
        const dispatcher = new PendingNotificationDispatcher(
            store,
            () => [{ id: 'a', name: 'Alpha', address: 'Alpha' }],
            () => true,
            send,
        );

        const first = dispatcher.notify(entry.id);
        const second = await dispatcher.notify(entry.id);
        releaseSend?.();
        expect(second).toEqual({ kind: 'skipped', id: entry.id });
        await first;
        expect(send).toHaveBeenCalledTimes(1);
    });

    it('retries only cleanup after the send succeeded and removal failed', async () => {
        const state = storage([entry]);
        const original = state.save.bind(state);
        let fail = true;
        state.save = async entries => {
            if (fail) { fail = false; throw new Error('workspace state unavailable'); }
            await original(entries);
        };
        const store = new PendingNotificationStore(state);
        const send = vi.fn();
        const dispatcher = new PendingNotificationDispatcher(
            store,
            () => [{ id: 'a', name: 'Alpha', address: 'Alpha' }],
            () => true,
            send,
        );

        const first = await dispatcher.notify(entry.id);
        const retry = await dispatcher.notify(entry.id);

        expect(first.kind).toBe('cleanup-failed');
        expect(retry.kind).toBe('sent');
        expect(send).toHaveBeenCalledTimes(1);
        expect(store.has(entry.id)).toBe(false);
    });

    it('keeps reporting cleanup failure without resending when persistence keeps failing', async () => {
        const state = storage([entry]);
        state.save = async () => { throw new Error('workspace state unavailable'); };
        const store = new PendingNotificationStore(state);
        const send = vi.fn();
        const dispatcher = new PendingNotificationDispatcher(
            store,
            () => [{ id: 'a', name: 'Alpha', address: 'Alpha' }],
            () => true,
            send,
        );

        const first = await dispatcher.notify(entry.id);
        const retry = await retryPendingCleanup(dispatcher, [entry.id]);

        expect(first.kind).toBe('cleanup-failed');
        expect(retry).toEqual([{ entry, reason: 'workspace state unavailable' }]);
        expect(send).toHaveBeenCalledTimes(1);
        expect(store.has(entry.id)).toBe(true);
    });
});
