// Implementation: DES_PIM_CALENDAR
// Requirements: REQ_PIM_CALENDAR, REQ_ENG_ACTORMARK

import type { JarvisCoreApi } from 'jarvis-core';
import { ActorWaitingMark, type WaitingMarkLog, type WaitingMarkSource } from './ActorWaitingMark';

/**
 * Mark-tier priority for Actors with waiting calendar items (ADR-3):
 * sits in the `mark` tier below error/waiting/working and above mail/task indicators.
 */
export const CALENDAR_WAITING_MARK_PRIORITY = 10;
export const CALENDAR_WAITING_CONTEXT_TAG = 'calendarWaiting';

/**
 * Marks Actors that have waiting calendar proposals/changes/cancellations using `markActor`
 * (red `calendar` ThemeIcon) and tags their contextValue for the inline `inline@0` jump button.
 */
export class ActorCalendarStatus extends ActorWaitingMark {
    constructor(api: JarvisCoreApi, store: WaitingMarkSource, log: WaitingMarkLog) {
        super(api, store, log, {
            icon: 'calendar', priority: CALENDAR_WAITING_MARK_PRIORITY,
            contextTag: CALENDAR_WAITING_CONTEXT_TAG, name: 'calendar',
        });
    }
}
