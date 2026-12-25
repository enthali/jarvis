// Implementation: SPEC_PIM_API
// Requirements: REQ_PIM_API

import {
    PIM_ERROR_CODES, PimError,
    type CallOptions, type CategoryFacet, type PimProvider, type TaskFacet,
} from './api';
import type { MailFacet } from './MailFacet';
import type { CalendarFacet } from './CalendarFacet';
import { CalendarService } from './CalendarService';

export interface ProviderLog { warn(message: string): void; debug?(message: string): void }

/**
 * PimError of this or another bundle: a provider extension cannot import the class at runtime,
 * so a rejection with `name: 'PimError'` and a known `code` counts as one.
 */
function toPimError(err: unknown, provider: PimProvider, log: ProviderLog | undefined): PimError {
    if (err instanceof PimError) { return err; }
    if (err instanceof Error && err.name === 'PimError') {
        const code = (err as { code?: unknown }).code;
        if (typeof code === 'string' && (PIM_ERROR_CODES as readonly string[]).includes(code)) {
            return new PimError(code as PimError['code'], err.message);
        }
    }
    // The raw reason may carry process output: log it, never pass it on.
    const reason = err instanceof Error ? err.message : String(err);
    log?.debug?.(`[PIM] ${provider.id} operation failed: ${reason}`);
    return new PimError('unavailable', `${provider.displayName} is unavailable`);
}

/** A facet operation of `capability` rejects with `unsupported` before the provider is called when unlisted. */
function gate<A extends unknown[], R>(
    provider: PimProvider, facet: 'mail' | 'calendar' | 'tasks' | 'categories', capability: string, log: ProviderLog | undefined,
    operation: (...args: A) => Promise<R>,
): (...args: A) => Promise<R> {
    return async (...args: A): Promise<R> => {
        const listed = provider.capabilities[facet] as ReadonlyArray<string> | undefined;
        if (!listed?.includes(capability)) {
            throw new PimError('unsupported', `${provider.displayName} does not support ${facet}.${capability}`);
        }
        try {
            return await operation(...args);
        } catch (err) {
            throw toPimError(err, provider, log);
        }
    };
}

/** A capability listed without its member counts as unsupported. */
function implemented<F extends (...args: never[]) => unknown>(provider: PimProvider, member: F | undefined): F {
    if (!member) { throw new PimError('unsupported', `${provider.displayName} lists a mail operation it does not implement`); }
    return member;
}

/** Wraps a registered provider so that every facet operation is capability-gated and fails only with PimError. */
export function guardProvider(provider: PimProvider, log?: ProviderLog): PimProvider {
    const mail = provider.mail;
    const tasks = provider.tasks;
    const calendar = provider.calendar;
    const categories = provider.categories;
    const guardedCalendar: CalendarFacet | undefined = calendar && {
        listCalendars: gate(provider, 'calendar', 'calendars', log, (a, o) => calendar.listCalendars(a, o)),
        listEvents: gate(provider, 'calendar', 'list', log, (q, o) => calendar.listEvents(q, o)),
        getEvent: gate(provider, 'calendar', 'get', log, (r, o) => calendar.getEvent(r, o)),
        revealEvent: gate(provider, 'calendar', 'reveal', log, (r, o) => calendar.revealEvent(r, o)),
        listTimeZones: gate(provider, 'calendar', 'timeZones', log, o => implemented(provider, calendar.listTimeZones?.bind(calendar))(o)),
        resolveParticipants: gate(provider, 'calendar', 'resolveParticipants', log, (q, o) => implemented(provider, calendar.resolveParticipants?.bind(calendar))(q, o)),
        createEvent: gate(provider, 'calendar', 'create', log, (i, o) => implemented(provider, calendar.createEvent?.bind(calendar))(i, o)),
        updateEvent: gate(provider, 'calendar', 'update', log, (r, p, o) => implemented(provider, calendar.updateEvent?.bind(calendar))(r, p, o)),
        deleteEvent: gate(provider, 'calendar', 'delete', log, (r, o) => implemented(provider, calendar.deleteEvent?.bind(calendar))(r, o)),
        setEventScope: gate(provider, 'calendar', 'setScope', log, (r, s, o) => implemented(provider, calendar.setEventScope?.bind(calendar))(r, s, o)),
        setEventCategories: gate(provider, 'calendar', 'setCategories', log, (r, c, o) => implemented(provider, calendar.setEventCategories?.bind(calendar))(r, c, o)),
    };
    const guardedMail: MailFacet | undefined = mail && {
        listMessages: gate(provider, 'mail', 'list', log, (q, o) => mail.listMessages(q, o)),
        getMessage: gate(provider, 'mail', 'get', log, (r, o) => mail.getMessage(r, o)),
        listScopes: gate(provider, 'mail', 'scopes', log, (a, o) => mail.listScopes(a, o)),
        getScopeStatus: gate(provider, 'mail', 'scopeStatus', log, (s, o) => mail.getScopeStatus(s, o)),
        setRead: gate(provider, 'mail', 'setRead', log, (r, v, o) => implemented(provider, mail.setRead?.bind(mail))(r, v, o)),
        setFlag: gate(provider, 'mail', 'setFlag', log, (r, f, o) => implemented(provider, mail.setFlag?.bind(mail))(r, f, o)),
        assignScope: gate(provider, 'mail', 'assignScope', log, (r, s, o) => implemented(provider, mail.assignScope?.bind(mail))(r, s, o)),
        ensureScope: gate(provider, 'mail', 'ensureScope', log, (s, p, o) => implemented(provider, mail.ensureScope?.bind(mail))(s, p, o)),
        createReplyDraft: gate(provider, 'mail', 'createReplyDraft', log, (r, p, o) => implemented(provider, mail.createReplyDraft?.bind(mail))(r, p, o)),
        createForwardDraft: gate(provider, 'mail', 'createForwardDraft', log, (r, p, o) => implemented(provider, mail.createForwardDraft?.bind(mail))(r, p, o)),
        reveal: gate(provider, 'mail', 'reveal', log, (r, p, o) => implemented(provider, mail.reveal?.bind(mail))(r, p, o)),
        saveAttachment: gate(provider, 'mail', 'saveAttachment', log, (r, p, o) => implemented(provider, mail.saveAttachment?.bind(mail))(r, p, o)),
                searchMessages: gate(provider, 'mail', 'search', log, (q, o) => implemented(provider, mail.searchMessages?.bind(mail))(q, o)),
                getThread: gate(provider, 'mail', 'thread', log, (q, o) => implemented(provider, mail.getThread?.bind(mail))(q, o)),
    };
    const guardedTasks: TaskFacet | undefined = tasks && {
        ...(tasks.listTaskLists ? { listTaskLists: gate(provider, 'tasks', 'read', log, () => tasks.listTaskLists!()) } : {}),
        getTasks: gate(provider, 'tasks', 'read', log, query => tasks.getTasks(query)),
        setTask: gate(provider, 'tasks', 'create', log, t => tasks.setTask(t)),
        modifyTask: gate(provider, 'tasks', 'update', log, (id, c) => tasks.modifyTask(id, c)),
        deleteTask: gate(provider, 'tasks', 'delete', log, id => tasks.deleteTask(id)),
    };
    const guardedCategories: CategoryFacet | undefined = categories && {
        getCategories: gate(provider, 'categories', 'read', log, () => categories.getCategories()),
        setCategory: gate(provider, 'categories', 'set', log, (n, c) => categories.setCategory(n, c)),
        deleteCategory: gate(provider, 'categories', 'delete', log, n => categories.deleteCategory(n)),
        renameCategory: gate(provider, 'categories', 'rename', log, (o, n) => categories.renameCategory(o, n)),
    };
    return {
        id: provider.id,
        displayName: provider.displayName,
        capabilities: provider.capabilities,
        accounts: async (options?: CallOptions) => {
            try {
                return await provider.accounts(options);
            } catch (err) {
                throw toPimError(err, provider, log);
            }
        },
        ...(guardedMail && { mail: guardedMail }),
        ...(guardedCalendar && { calendar: guardedCalendar }),
        ...(guardedTasks && { tasks: guardedTasks }),
        ...(guardedCategories && { categories: guardedCategories }),
    };
}

/** Registered providers by `id`; entries are the guarded wrappers. */
export class PimProviderRegistry {
    private readonly _providers = new Map<string, PimProvider>();
    /** Cache of calendar reads; emptied when a calendar provider registers or is disposed (SPEC_PIM_CALENDAR). */
    readonly calendar = new CalendarService();

    constructor(private readonly _log?: ProviderLog) {}

    /** Adds the guarded provider and returns it; throws when the `id` is registered. */
    add(provider: PimProvider): PimProvider {
        if (this._providers.has(provider.id)) {
            throw new Error(`A PIM provider with id '${provider.id}' is already registered.`);
        }
        const guarded = guardProvider(provider, this._log);
        this._providers.set(provider.id, guarded);
        if (guarded.calendar) { this.calendar.invalidateAndNotify({ provider: guarded.id, account: null, calendar: null, from: '', to: '' }); }
        return guarded;
    }

    remove(provider: PimProvider): boolean {
        if (this._providers.get(provider.id) !== provider) { return false; }
        const removed = this._providers.delete(provider.id);
        if (provider.calendar) { this.calendar.invalidateAndNotify({ provider: provider.id, account: null, calendar: null, from: '', to: '' }); }
        return removed;
    }

    get(id: string): PimProvider | undefined {
        return this._providers.get(id);
    }

    all(): PimProvider[] {
        return [...this._providers.values()];
    }

    mailProviders(): PimProvider[] {
        return this.all().filter(provider => provider.mail !== undefined);
    }

    calendarProviders(): PimProvider[] {
        return this.all().filter(provider => provider.calendar !== undefined);
    }
}
