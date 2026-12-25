// Implementation: SPEC_PIM_API
// Requirements: REQ_PIM_API

import type * as vscode from 'vscode';
import type { Category, ICategoryProvider } from './ICategoryProvider';
import { DEFAULT_TASK_LIST, type ITaskProvider, type Task, type TaskListInfo, type TaskPriority, type TaskQuery, type TaskStatus } from './ITaskProvider';
import type { MailFacet } from './MailFacet';
import type { CalendarFacet } from './CalendarFacet';

export { DEFAULT_TASK_LIST };
export type { Category, Task, TaskListInfo, TaskPriority, TaskQuery, TaskStatus };
export type {
    CalendarFacet, CalendarInfo, CalendarEventsQuery, CalendarEvent, CalendarAttendee, CalendarEventDetail, CalendarEventList,
    CalendarMeetingStatus, CalendarWaitingKind, CalendarTimeZoneInfo, CalendarParticipantResolution,
    CalendarParticipantInput, CalendarWaitingItem,
    CalendarWriteOptions, CalendarEventCreateInput, CalendarEventUpdatePatch,
} from './CalendarFacet';
export type {
    MailFacet, MailQuery, MailAddress, MailSummary, MailMessage, MailScopeInfo, ScopeStatus,
    MailFlagChange, EnsureScopeParams, EnsureScopeResult, ReplyDraftParams, ForwardDraftParams, MailMeeting, RevealParams,
    MailAttachment, SaveAttachmentParams, SavedAttachment,
    MailSearchQuery, ThreadQuery, MailThread,
} from './MailFacet';

export type PimErrorCode =
    'unsupported' | 'notFound' | 'staleRef' | 'unavailable' | 'needsUserInteraction' | 'timeout';

export const PIM_ERROR_CODES: readonly PimErrorCode[] =
    ['unsupported', 'notFound', 'staleRef', 'unavailable', 'needsUserInteraction', 'timeout'];

export class PimError extends Error {
    constructor(readonly code: PimErrorCode, message: string) {
        super(message);
        this.name = 'PimError';
    }
}

/** `id` is opaque outside the issuing provider. */
export interface ItemRef { provider: string; account: string; id: string }
export interface PimAccount { id: string; displayName: string }
/** `background: true` means the provider never starts its backend application. */
export interface CallOptions { background?: boolean }
/** Generic read-before-write optimistic concurrency options (REQ_ENG_OPTIMISTIC, REQ_PIM_API AC-11). */
export interface VersionedCallOptions extends CallOptions {
    expectedModified?: string;
    expectedVersion?: string;
}

export type CategoryFacet = Omit<ICategoryProvider, 'source'>;
export type TaskFacet = Omit<ITaskProvider, 'source'>;

export interface ProviderCapabilities {
    readonly mail?: ReadonlyArray<
        'list' | 'get' | 'scopes' | 'scopeStatus' |
        'setRead' | 'setFlag' | 'assignScope' | 'ensureScope' | 'createReplyDraft' | 'createForwardDraft' | 'reveal' | 'saveAttachment' |
        'search' | 'thread'>;
    readonly calendar?: ReadonlyArray<
        'calendars' | 'list' | 'get' | 'reveal' | 'timeZones' | 'resolveParticipants'
        | 'create' | 'update' | 'delete' | 'setScope' | 'setCategories'>;
    readonly tasks?: ReadonlyArray<'read' | 'create' | 'update' | 'delete'>;
    readonly categories?: ReadonlyArray<'read' | 'set' | 'delete' | 'rename'>;
}

export interface PimProvider {
    readonly id: string;                 // unique; source tag of categories and tasks
    readonly displayName: string;
    readonly capabilities: ProviderCapabilities;
    accounts(options?: CallOptions): Promise<PimAccount[]>;
    readonly mail?: MailFacet;
    readonly calendar?: CalendarFacet;
    readonly tasks?: TaskFacet;
    readonly categories?: CategoryFacet;
}

export type SyncFinding =
    | { kind: 'conflict'; ref: ItemRef; candidateScopes: string[] }   // two or more scopes claim the item
    | { kind: 'orphan'; ref: ItemRef; orphanedScope: string };        // the scope names no known Actor

export interface SyncFindingsReport {
    provider: string;          // the id of a registered provider
    findings: SyncFinding[];   // at most the provider's own cap; PIM cuts at 50
}

export interface JarvisPimApi {
    readonly version: 2;
    registerProvider(provider: PimProvider): vscode.Disposable;
    /** Additive member (version stays 2): never throws, never rejects (SPEC_PIM_SYNCFINDINGS). */
    reportSyncFindings?(report: SyncFindingsReport): void;
}
