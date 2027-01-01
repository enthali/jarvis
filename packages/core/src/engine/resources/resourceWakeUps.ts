// Implementation: DES_RES_STORE
// Requirements: REQ_RES_WAKEUP

import { appendMessage, consumeMessages, readArchive, readQueue } from '../sessions/messageQueue';
import type { ResourcePromotion } from './resourceStore';

export function createResourceWakeUps(resolveMessagesPath: () => string, changed: () => void) {
    return {
        onPromote: (promotion: ResourcePromotion) => {
            const messagesDir = resolveMessagesPath();
            const alreadyPublished = [...readQueue(messagesDir), ...readArchive(messagesDir)]
                .some(message => message.resourceWakeUpId === promotion.wakeUpId);
            if (alreadyPublished) { return; }
            appendMessage(
                messagesDir,
                promotion.actor,
                'Resource',
                `You were granted resource "${promotion.resource}"${promotion.reason ? ` for "${promotion.reason}"` : ''}. Check jarvis_listResources once. Ignore this message if you are no longer the holder. If you still hold it, release it with jarvis_releaseResource as soon as it is no longer needed. Ask the User if the current request is unclear.`,
                undefined,
                promotion.wakeUpId,
            );
            changed();
        },
        onRevoke: (actor: string, wakeUpId: string) => {
            const messagesDir = resolveMessagesPath();
            const ids = readQueue(messagesDir)
                .filter(m => m.resourceWakeUpId === wakeUpId && m.destination === actor && !m.notified && !m.batchId)
                .map(m => m.id);
            // Never archive a withdrawn grant as received or disturb a host-owned batch.
            if (consumeMessages(messagesDir, ids, false).length) { changed(); }
        },
    };
}
