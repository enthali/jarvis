import type { JarvisAutomationEntry } from '../../engine/ahp/automations';

export interface ActivityArchiveDependencies {
    messagesLogging(): boolean;
    logReminders(): boolean;
    logHeartbeats(): boolean;
    archive(
        destination: string,
        sender: string,
        text: string,
        timestamp: string,
        dedupeKey: string
    ): string;
}

export function archiveCompletedAutomation(
    entry: JarvisAutomationEntry,
    dependencies: ActivityArchiveDependencies
): boolean {
    if (!dependencies.messagesLogging() || entry.meta['jarvis.tombstone'] === true) { return false; }
    const timestamp = entry.lastRunCompletedAt ?? entry.runAt ?? new Date().toISOString();
    if (entry.kind === 'reminder' && dependencies.logReminders()) {
        dependencies.archive(
            entry.actor,
            'Reminder',
            entry.text,
            timestamp,
            `automation:${entry.resource}`
        );
        return true;
    }
    if (entry.kind === 'heartbeat' && dependencies.logHeartbeats()) {
        dependencies.archive(
            entry.actor,
            'Heartbeat',
            entry.title ? `[${entry.title}] ${entry.text}` : entry.text,
            timestamp,
            `automation:${entry.resource}`
        );
        return true;
    }
    return false;
}
