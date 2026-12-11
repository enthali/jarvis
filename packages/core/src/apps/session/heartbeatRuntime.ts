import * as vscode from 'vscode';
import { CronExpressionParser } from 'cron-parser';
import { randomUUID } from 'crypto';
import type { ToolHandler } from '../../engine/core/types';
import { isScheduledHeartbeat } from '../../engine/ahp/automations';
import type {
    AhpAutomationsPort,
    JarvisAutomationEntry,
    JarvisAutomationTarget,
} from '../../engine/ahp/automations';

export interface HeartbeatOptions {
    automations(): AhpAutomationsPort | undefined;
    resolveTarget(actor: string): Promise<JarvisAutomationTarget>;
    defaultIntervalSec(): number;
    now?(): Date;
    warn?(message: string): void;
    info?(message: string): void;
}

export function computeNextHeartbeatRunAt(
    opts: { schedule?: string; intervalSec?: number },
    now: Date
): string {
    if (opts.schedule) {
        const next = CronExpressionParser.parse(opts.schedule, { currentDate: now }).next().toISOString();
        if (!next) { throw new Error(`schedule has no next run: ${opts.schedule}`); }
        return next;
    }
    return new Date(now.getTime() + (opts.intervalSec ?? 60) * 1000).toISOString();
}

export class HeartbeatController implements vscode.Disposable {
    private readonly stopCompleted: () => void;
    private readonly cancellingIds = new Set<string>();
    private readonly pendingRearArm = new Map<string, Promise<void>>();

    constructor(private readonly options: HeartbeatOptions) {
        const automations = options.automations();
        this.stopCompleted = automations?.onCompleted(entry => {
            this.trackRearm(entry);
        }) ?? (() => undefined);
    }

    dispose(): void { this.stopCompleted(); }

    async runNow(entry: JarvisAutomationEntry): Promise<JarvisAutomationEntry> {
        const automations = this.requireAvailable();
        const now = this.now().toISOString();
        const suffix = randomUUID();
        return automations.schedule({
            ...requestFrom(entry),
            id: `${entry.id}-run-${suffix}`,
            resource: `ahp-automation:/scheduled-chat-hb-${entry.id}-run-${suffix}`,
            creationId: `${entry.id}-run-${suffix}`,
            runAt: now,
            enabled: true,
            meta: { ...entry.meta, 'jarvis.runNow': true },
        });
    }

    async pause(entry: JarvisAutomationEntry): Promise<void> {
        const automations = this.requireAvailable();
        await automations.update(entry.resource, {
            enabled: false,
            _meta: { ...entry.meta, 'jarvis.paused': true },
        });
        this.options.info?.(`[Heartbeat] paused "${entry.title}"`);
    }

    async resume(entry: JarvisAutomationEntry): Promise<void> {
        const automations = this.requireAvailable();
        const runAt = computeNextHeartbeatRunAt(metadata(entry, this.options.defaultIntervalSec()), this.now());
        await automations.update(entry.resource, {
            enabled: true,
            triggers: [{ id: 'once', kind: 'oneTime', runAt }],
            _meta: { ...entry.meta, 'jarvis.paused': false },
        });
        this.options.info?.(`[Heartbeat] resumed "${entry.title}" for ${runAt}`);
    }

    async cancel(entry: JarvisAutomationEntry): Promise<boolean> {
        return this.cancelAll([entry]);
    }

    async cancelMatching(name: string): Promise<number> {
        const automations = this.requireAvailable();
        const entries = matchingHeartbeatEntries(automations, name);
        if (entries.length === 0) { return 0; }
        await this.cancelAll(entries);
        return entries.length;
    }

    private async onCompleted(entry: JarvisAutomationEntry): Promise<void> {
        try {
            const automations = this.requireAvailable();
            if (entry.kind !== 'heartbeat') { return; }
            if (entry.meta['jarvis.runNow'] === true || entry.meta['jarvis.tombstone'] === true) {
                await automations.remove(entry.resource);
                return;
            }
            if (!entry.enabled) { return; }
            const runCount = numberMeta(entry.meta, 'jarvis.runCount') + 1;
            const runAt = computeNextHeartbeatRunAt(metadata(entry, this.options.defaultIntervalSec()), this.now());
            const successorId = `${entry.id}-r${runCount}`;
            const successorResource = `ahp-automation:/scheduled-chat-hb-${successorId}`;
            const predecessorRunCount = numberMeta(entry.meta, 'jarvis.runCount');
            const laterGenerationExists = automations.list({ kind: 'heartbeat' })
                .some(candidate => candidate.resource === successorResource
                    || (candidate.id === entry.id
                        && numberMeta(candidate.meta, 'jarvis.runCount') > predecessorRunCount));
            if (this.cancellingIds.has(entry.id)) {
                return;
            }
            if (!laterGenerationExists) {
                const successor = await automations.schedule({
                    ...requestFrom(entry),
                    runAt,
                    enabled: true,
                    resource: successorResource,
                    creationId: successorId,
                    meta: { ...entry.meta, 'jarvis.runCount': runCount, 'jarvis.paused': false },
                });
                if (this.cancellingIds.has(entry.id)) {
                    await automations.remove(successor.resource);
                }
            }
            await automations.remove(entry.resource);
            this.options.info?.(`[Heartbeat] re-armed "${entry.title}" for ${runAt}`);
        } catch (error) {
            this.options.warn?.(`[Heartbeat] could not re-arm "${entry.title}": ${error instanceof Error ? error.message : error}`);
        }
    }

    private trackRearm(entry: JarvisAutomationEntry): void {
        if (entry.kind !== 'heartbeat') { return; }
        const prior = this.pendingRearArm.get(entry.id) ?? Promise.resolve();
        const run = prior.catch(() => undefined).then(() => this.onCompleted(entry));
        this.pendingRearArm.set(entry.id, run);
        const clear = (): void => {
            if (this.pendingRearArm.get(entry.id) === run) { this.pendingRearArm.delete(entry.id); }
        };
        run.then(clear, clear);
    }

    private async cancelAll(entries: JarvisAutomationEntry[]): Promise<boolean> {
        const automations = this.requireAvailable();
        const states = new Map<string, {
            maxRunCount: number;
            entry: JarvisAutomationEntry;
            burned: boolean;
            hadNonTombstone: boolean;
        }>();
        for (const entry of entries) {
            const existing = states.get(entry.id);
            const runCount = numberMeta(entry.meta, 'jarvis.runCount');
            if (!existing || runCount > existing.maxRunCount) {
                states.set(entry.id, {
                    maxRunCount: runCount,
                    entry,
                    burned: false,
                    hadNonTombstone: entry.meta['jarvis.tombstone'] !== true,
                });
            } else if (entry.meta['jarvis.tombstone'] !== true) {
                existing.hadNonTombstone = true;
            }
        }
        for (const id of states.keys()) { this.cancellingIds.add(id); }
        try {
            for (;;) {
                const pending = [...states.keys()].map(id => this.pendingRearArm.get(id))
                    .filter((run): run is Promise<void> => run !== undefined);
                if (pending.length > 0) {
                    await Promise.all(pending);
                    if (!automations.isAvailable()) {
                        throw new Error(`AHP automations unavailable after awaiting Heartbeat re-arm: ${automations.unavailableReason() ?? 'disconnected'}`);
                    }
                    continue;
                }
                const matching = automations.list({ kind: 'heartbeat' });
                for (const entry of matching) {
                    const state = states.get(entry.id);
                    if (!state) { continue; }
                    if (entry.meta['jarvis.tombstone'] !== true) {
                        state.maxRunCount = Math.max(state.maxRunCount, numberMeta(entry.meta, 'jarvis.runCount'));
                        state.entry = entry;
                        state.hadNonTombstone = true;
                        state.burned = false;
                    }
                }
                const removable = matching.filter(entry => states.has(entry.id));
                for (const entry of removable) {
                    const removed = await automations.remove(entry.resource);
                    if (!removed) { throw new Error(`Could not confirm removal of ${entry.resource}`); }
                }

                for (const [id, state] of states) {
                    if (state.burned || !state.hadNonTombstone) { continue; }
                    const runCount = state.maxRunCount + 1;
                    const successorId = `${id}-r${runCount}`;
                    const successorResource = `ahp-automation:/scheduled-chat-hb-${successorId}`;
                    try {
                        const tombstone = await automations.schedule({
                            ...requestFrom(state.entry),
                            runAt: new Date(this.now().getTime() + 10 * 365 * 24 * 60 * 60 * 1000).toISOString(),
                            enabled: true,
                            id,
                            resource: successorResource,
                            creationId: successorId,
                            meta: {
                                ...state.entry.meta,
                                'jarvis.runCount': runCount,
                                'jarvis.paused': false,
                                'jarvis.tombstone': true,
                            },
                        });
                        const removed = await automations.remove(tombstone.resource);
                        if (!removed) { throw new Error(`Could not remove tombstone ${tombstone.resource}`); }
                        state.burned = true;
                    } catch (error) {
                        const message = error instanceof Error ? error.message : String(error);
                        if (/already been used/i.test(message)) {
                            state.burned = true;
                            continue;
                        }
                        if (/already exists/i.test(message)) {
                            const concurrent = automations.list({ kind: 'heartbeat' })
                                .find(candidate => candidate.resource === successorResource
                                    || (candidate.id === id
                                        && numberMeta(candidate.meta, 'jarvis.runCount') >= runCount));
                            if (concurrent) {
                                state.maxRunCount = Math.max(
                                    state.maxRunCount,
                                    numberMeta(concurrent.meta, 'jarvis.runCount')
                                );
                                state.entry = concurrent;
                                const removed = await automations.remove(concurrent.resource);
                                if (!removed) { throw new Error(`Could not remove concurrent successor ${concurrent.resource}`); }
                            }
                            state.maxRunCount = Math.max(state.maxRunCount, runCount);
                            state.burned = false;
                            continue;
                        }
                        throw error;
                    }
                }
                if (!automations.isAvailable()) {
                    throw new Error(`AHP automations unavailable during Heartbeat cancellation: ${automations.unavailableReason() ?? 'disconnected'}`);
                }
                const stillMatching = automations.list({ kind: 'heartbeat' })
                    .filter(entry => states.has(entry.id));
                const allBurned = [...states.values()].every(state =>
                    !state.hadNonTombstone || state.burned
                );
                if (stillMatching.length === 0 && allBurned) {
                    break;
                }
            }
            return true;
        } finally {
            for (const id of states.keys()) { this.cancellingIds.delete(id); }
        }
    }

    private now(): Date { return this.options.now?.() ?? new Date(); }

    private requireAvailable(): AhpAutomationsPort {
        const automations = this.options.automations();
        if (!automations?.isAvailable()) {
            throw new Error(`AHP automations unavailable: ${automations?.unavailableReason() ?? 'not connected to the Agent Host'}`);
        }
        return automations;
    }
}

export function createRegisterJobHandler(options: HeartbeatOptions): ToolHandler {
    return async invocation => {
        const input = invocation.input as {
            name?: string;
            actor?: string;
            text?: string;
            schedule?: string;
            intervalSec?: number;
        };
        try {
            const name = input.name?.trim();
            const actor = input.actor?.trim();
            const text = input.text;
            if (!name) { throw new Error('name is required'); }
            if (!actor) { throw new Error('actor is required'); }
            if (!text?.trim()) { throw new Error('text is required'); }
            validateSchedule(input.schedule, input.intervalSec);
            const automations = requireAutomations(options);
            const target = await options.resolveTarget(actor);
            const existing = automations.list({ kind: 'heartbeat' })
                .find(entry => entry.meta['jarvis.heartbeatName'] === name || entry.id === name);
            if (existing) { await automations.remove(existing.resource); }
            const intervalSec = input.intervalSec ?? options.defaultIntervalSec();
            const runAt = computeNextHeartbeatRunAt({ schedule: input.schedule, intervalSec }, options.now?.() ?? new Date());
            const id = randomUUID();
            const entry = await automations.schedule({
                kind: 'heartbeat',
                title: name,
                text,
                target,
                runAt,
                enabled: true,
                id,
                meta: {
                    'jarvis.kind': 'heartbeat',
                    'jarvis.actor': target.actor,
                    'jarvis.id': id,
                    'jarvis.heartbeatName': name,
                    ...(input.schedule ? { 'jarvis.schedule': input.schedule } : {}),
                    'jarvis.intervalSec': intervalSec,
                    'jarvis.runCount': 0,
                    'jarvis.paused': false,
                },
            });
            options.info?.(`[Heartbeat] registered "${name}" for ${entry.runAt}`);
            return result({ id, name, actor: target.actor, nextRunAt: entry.runAt });
        } catch (error) {
            return result({ error: error instanceof Error ? error.message : String(error) });
        }
    };
}

export function createRemoveJobHandler(
    options: HeartbeatOptions,
    controller?: HeartbeatController
): ToolHandler {
    return async invocation => {
        const name = (invocation.input as { name?: string }).name?.trim() ?? '';
        try {
            const automations = requireAutomations(options);
            const entries = matchingHeartbeatEntries(automations, name);
            if (entries.length === 0) { return result({ status: 'not_found' }); }
            if (controller) {
                await controller.cancelMatching(name);
            } else {
                await Promise.all(entries.map(entry => automations.remove(entry.resource)));
                const remaining = matchingHeartbeatEntries(automations, name);
                if (remaining.length > 0) {
                    throw new Error(`Heartbeat removal left ${remaining.length} generation(s) enabled`);
                }
            }
            options.info?.(`[Heartbeat] removed "${name}"`);
            return result({ status: 'removed' });
        } catch (error) {
            return result({ error: error instanceof Error ? error.message : String(error) });
        }

    };
}

function matchingHeartbeatEntries(automations: AhpAutomationsPort, name: string): JarvisAutomationEntry[] {
    return automations.list({ kind: 'heartbeat' })
        .filter(item => item.meta['jarvis.heartbeatName'] === name || item.id === name);
}

export function createListJobsHandler(options: HeartbeatOptions): ToolHandler {
    return async () => result({
        jobs: (options.automations()?.list({ kind: 'heartbeat' }) ?? []).filter(isScheduledHeartbeat).map(entry => ({
            id: entry.id,
            name: heartbeatName(entry),
            actor: entry.actor,
            schedule: stringMeta(entry.meta, 'jarvis.schedule'),
            intervalSec: numberMeta(entry.meta, 'jarvis.intervalSec'),
            enabled: entry.enabled,
            nextRunAt: entry.nextRunAt ?? entry.runAt,
            runCount: numberMeta(entry.meta, 'jarvis.runCount'),
        })),
    });
}

export function heartbeatName(entry: JarvisAutomationEntry): string {
    return stringMeta(entry.meta, 'jarvis.heartbeatName') ?? entry.title;
}

function requestFrom(entry: JarvisAutomationEntry) {
    return {
        kind: 'heartbeat' as const,
        title: entry.title,
        text: entry.text,
        target: {
            actor: entry.actor,
            session: entry.session,
            chat: entry.chat,
            provider: entry.provider,
            workingDirectories: entry.workingDirectories,
        } satisfies JarvisAutomationTarget,
        runAt: entry.nextRunAt ?? entry.runAt,
        enabled: entry.enabled,
        id: entry.id,
    };
}

function metadata(entry: JarvisAutomationEntry, fallbackIntervalSec: number): { schedule?: string; intervalSec: number } {
    return {
        schedule: stringMeta(entry.meta, 'jarvis.schedule'),
        intervalSec: numberMeta(entry.meta, 'jarvis.intervalSec') || fallbackIntervalSec,
    };
}

function validateSchedule(schedule: string | undefined, intervalSec: number | undefined): void {
    if (schedule !== undefined) {
        if (schedule.trim() === '') { throw new Error('schedule must not be blank'); }
        if (schedule === 'manual') { throw new Error('manual schedule is retired; use run now'); }
        CronExpressionParser.parse(schedule);
    }
    if (intervalSec !== undefined && (!Number.isInteger(intervalSec) || intervalSec < 10)) {
        throw new Error('intervalSec must be an integer >= 10');
    }
}

function requireAutomations(options: HeartbeatOptions): AhpAutomationsPort {
    const automations = options.automations();
    if (!automations?.isAvailable()) {
        throw new Error(`AHP automations unavailable: ${automations?.unavailableReason() ?? 'not connected to the Agent Host'}`);
    }
    return automations;
}

function numberMeta(meta: Record<string, unknown>, key: string): number {
    return typeof meta[key] === 'number' ? meta[key] as number : 0;
}

function stringMeta(meta: Record<string, unknown>, key: string): string | undefined {
    return typeof meta[key] === 'string' ? meta[key] as string : undefined;
}

function result(payload: unknown): vscode.LanguageModelToolResult {
    return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(JSON.stringify(payload)),
    ]);
}
