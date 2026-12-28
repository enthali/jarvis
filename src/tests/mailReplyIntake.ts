// Shared test double for the reply intake of jarvis_pim_mail (DES_PIM_MAILREPLY).
import { MailReplyStore } from '../../packages/pim/src/MailReplyStore';

export function memento(data = new Map<string, unknown>()) {
    return {
        get: <T>(key: string) => data.get(key) as T | undefined,
        update: async (key: string, value: unknown) => { data.set(key, value); },
    };
}

export function replies(actors: string[] = ['Proj'], defaultActor = actors[0] ?? '', now?: () => Date) {
    return { store: new MailReplyStore(memento(), now), listActorNames: () => actors, getDefaultActor: () => defaultActor };
}
