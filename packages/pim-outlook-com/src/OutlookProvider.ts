// Implementation: SPEC_OLK_SETTINGS, SPEC_OLK_CALENDAR
// Requirements: REQ_OLK_ENABLE, REQ_OLK_CALENDAR

import type { PimProvider, ProviderCapabilities, SyncFindingsReport } from 'jarvis-pim';
import { OutlookCategoryProvider } from './OutlookCategoryProvider';
import { getScopeStatus } from './OutlookActorMail';
import { OutlookMailFacet, PROVIDER_ID, SCOPE_AUDIT_STEP_SCRIPT, SCOPE_SYNC_STEP_SCRIPT } from './OutlookMailFacet';
import { OutlookCalendarFacet } from './OutlookCalendarFacet';
import { OutlookTaskProvider } from './OutlookTaskProvider';
import { ComWorker, type Log } from './ComRunner';
import { DEFAULT_SCOPE_MODE, OutlookScopeSync, type ScopeMode } from './OutlookScopeSync';

export const DISPLAY_NAME = 'Jarvis PIM Outlook COM';

export interface EnabledFacets { mail: boolean; tasks: boolean; categories: boolean }

/** Identifies the facet set; the provider is registered again only when this changes. */
export function facetKey(enabled: EnabledFacets): string {
    return [enabled.mail && 'mail', enabled.tasks && 'tasks', enabled.categories && 'categories']
        .filter(Boolean).join('+');
}

export interface OutlookProviderOptions {
    getScopeMode?: () => ScopeMode;
    isEnabled?: () => boolean;
    reportSyncFindings?: (report: SyncFindingsReport) => void;
}

/** The provider owns the one worker of the mail operations; `dispose()` stops it (SPEC_OLK_WORKER). */
export function createOutlookProvider(
    enabled: EnabledFacets,
    log: Log,
    options: OutlookProviderOptions = {},
): PimProvider & { dispose(): void; markScopeSyncDirty(): void } {
    const getScopeMode = options.getScopeMode ?? (() => DEFAULT_SCOPE_MODE);
    const isEnabled = options.isEnabled ?? (() => enabled.mail);
    const worker = new ComWorker(log);
    const mailFacet = new OutlookMailFacet(log, worker, getScopeMode);
    const calendarFacet = new OutlookCalendarFacet(log, worker);
    const scopeSync = enabled.mail ? new OutlookScopeSync({
        getScopeMode,
        isEnabled,
        stepScript: SCOPE_SYNC_STEP_SCRIPT,
        auditScript: SCOPE_AUDIT_STEP_SCRIPT,
        reportSyncFindings: options.reportSyncFindings,
        mintHandle: entryId => mailFacet.mintEntryHandle(entryId),
        log,
        worker,
    }) : undefined;
    scopeSync?.markDirty();
    scopeSync?.start();
    const capabilities: ProviderCapabilities = {
        ...(enabled.mail ? { mail: [
            'list', 'get', 'scopes', 'scopeStatus',
            'setRead', 'setFlag', 'assignScope', 'ensureScope', 'createReplyDraft', 'createForwardDraft', 'reveal',
            'saveAttachment', 'search', 'thread',
        ] as const } : {}),
        // The calendar has no setting of its own: it exists while the provider is enabled (SPEC_OLK_CALENDAR).
        ...(enabled.mail ? { calendar: [
            'calendars', 'list', 'get', 'reveal', 'timeZones', 'resolveParticipants',
            'create', 'update', 'delete', 'setScope', 'setCategories',
        ] as const } : {}),
        ...(enabled.tasks ? { tasks: ['read', 'create', 'update', 'delete'] as const } : {}),
        ...(enabled.categories ? { categories: ['read', 'set', 'delete', 'rename'] as const } : {}),
    };
    const provider: PimProvider & { dispose(): void; markScopeSyncDirty(): void } = {
        id: PROVIDER_ID,
        displayName: DISPLAY_NAME,
        capabilities,
        accounts: options => mailFacet.accounts(options),
        ...(enabled.mail ? {
            mail: {
                listMessages: (query, options) => mailFacet.listMessages(query, options),
                getMessage: (ref, options) => mailFacet.getMessage(ref, options),
                listScopes: (account, options) => mailFacet.listScopes(account, options),
                getScopeStatus: (scopes, options) => getScopeStatus(scopes, options, worker, getScopeMode, names => scopeSync?.setNames(names)),
                setRead: (ref, read, options) => mailFacet.setRead(ref, read, options),
                setFlag: (ref, flag, options) => mailFacet.setFlag(ref, flag, options),
                assignScope: (ref, scope, options) => mailFacet.assignScope(ref, scope, options),
                ensureScope: (scope, params, options) => mailFacet.ensureScope(scope, params, options),
                createReplyDraft: (ref, params, options) => mailFacet.createReplyDraft(ref, params, options),
                createForwardDraft: (ref, params, options) => mailFacet.createForwardDraft(ref, params, options),
                reveal: (ref, params, options) => mailFacet.reveal(ref, params, options),
                saveAttachment: (ref, params, options) => mailFacet.saveAttachment(ref, params, options),
                searchMessages: (query, options) => mailFacet.searchMessages(query, options),
                getThread: (query, options) => mailFacet.getThread(query, options),
            },
        } : {}),
        ...(enabled.mail ? { calendar: calendarFacet } : {}),
        ...(enabled.tasks ? { tasks: new OutlookTaskProvider(log, worker) } : {}),
        ...(enabled.categories ? { categories: new OutlookCategoryProvider(log, worker) } : {}),
        markScopeSyncDirty: () => scopeSync?.markDirty(),
        dispose: () => {
            scopeSync?.stop();
            worker.dispose();
        },
    };
    if (enabled.mail) {
        Object.defineProperty(provider, Symbol.for('jarvis.pim.internal.calendarSendBridge'), {
            value: calendarFacet.createSendBridge(),
            enumerable: false,
            writable: false,
            configurable: false,
        });
    }
    return provider;
}
