import * as vscode from 'vscode';
import type { ToolHandler } from '../../engine/core/types';
import type {
    AhpAutomationsPort,
    JarvisAutomationTarget,
} from '../../engine/ahp/automations';

export interface ReminderToolDependencies {
    automations(): AhpAutomationsPort | undefined;
    resolveTarget(session: string): Promise<JarvisAutomationTarget>;
    info(message: string): void;
    now(): Date;
}

export function createSetReminderHandler(dependencies: ReminderToolDependencies): ToolHandler {
    return async options => {
        const { text, session, deliverAt } = options.input as { text: string; session: string; deliverAt: string };
        if (new Date(deliverAt) <= dependencies.now()) {
            return result({ error: 'deliverAt must be in the future' });
        }
        if (!Number.isFinite(new Date(deliverAt).getTime())) {
            return result({ error: 'deliverAt must be a valid ISO 8601 timestamp' });
        }
        try {
            const automations = dependencies.automations();
            if (!automations?.isAvailable()) {
                return result({ error: `AHP automations unavailable: ${automations?.unavailableReason() ?? 'not connected to the Agent Host'}` });
            }
            const target = await dependencies.resolveTarget(session);
            const entry = await automations.schedule({
                kind: 'reminder',
                title: `Reminder for ${target.actor}`,
                text,
                target,
                runAt: deliverAt,
            });
            dependencies.info(`[MSG] setReminder: id="${entry.id}", session="${target.actor}", deliverAt="${entry.runAt}"`);
            return result({ id: entry.id, deliverAt: entry.runAt });
        } catch (error) {
            return result({ error: error instanceof Error ? error.message : String(error) });
        }
    };
}

export function createListRemindersHandler(dependencies: ReminderToolDependencies): ToolHandler {
    return async () => {
        const now = dependencies.now().getTime();
        const reminders = dependencies.automations()?.list({ kind: 'reminder' }) ?? [];
        return result({
            reminders: reminders.map(reminder => ({
                id: reminder.id,
                text: reminder.text,
                session: reminder.actor,
                deliverAt: reminder.runAt,
                remainingMs: new Date(reminder.runAt).getTime() - now,
            })),
        });
    };
}

export function createCancelReminderHandler(dependencies: ReminderToolDependencies): ToolHandler {
    return async options => {
        const { id } = options.input as { id: string };
        try {
            const automations = dependencies.automations();
            if (!automations?.isAvailable()) {
                return result({ error: `AHP automations unavailable: ${automations?.unavailableReason() ?? 'not connected to the Agent Host'}` });
            }
            const removed = await automations.remove(id);
            dependencies.info(`[MSG] cancelReminder: id="${id}", removed=${removed}`);
            return result({ status: removed ? 'cancelled' : 'not_found' });
        } catch (error) {
            return result({ error: error instanceof Error ? error.message : String(error) });
        }
    };
}

function result(payload: unknown): vscode.LanguageModelToolResult {
    return new vscode.LanguageModelToolResult([
        new vscode.LanguageModelTextPart(JSON.stringify(payload)),
    ]);
}