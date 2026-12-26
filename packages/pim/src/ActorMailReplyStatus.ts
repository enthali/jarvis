// Implementation: DES_PIM_MAILREPLY
// Requirements: REQ_PIM_MAILREPLY, REQ_ENG_ACTORMARK

import type { JarvisCoreApi } from 'jarvis-core';
import { ActorWaitingMark, type WaitingMarkLog, type WaitingMarkSource } from './ActorWaitingMark';

export const MAIL_REPLY_MARK_PRIORITY = 11;
export const MAIL_REPLY_CONTEXT_TAG = 'mailReplyWaiting';

/** Red mail icon and inline row button on every Actor with a waiting reply proposal. */
export class ActorMailReplyStatus extends ActorWaitingMark {
    constructor(api: JarvisCoreApi, store: WaitingMarkSource, log: WaitingMarkLog) {
        super(api, store, log, {
            icon: 'mail', priority: MAIL_REPLY_MARK_PRIORITY, contextTag: MAIL_REPLY_CONTEXT_TAG, name: 'mail reply',
        });
    }
}
