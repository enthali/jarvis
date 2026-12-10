import { describe, expect, it, vi } from 'vitest';
import { archiveCompletedAutomation } from '../../packages/core/src/apps/session/messageActivity';
import type { JarvisAutomationEntry } from '../../packages/core/src/engine/ahp/automations';

function entry(kind: JarvisAutomationEntry['kind'], runCount = 0): JarvisAutomationEntry {
    return {
        resource: `ahp-automation:/scheduled-chat-${kind}`,
        id: kind,
        kind,
        workspace: 'c:/workspace',
        title: 'Review',
        text: 'Check the work',
        rawText: kind === 'reminder'
            ? '[Jarvis Reminder] Check the work'
            : '[Jarvis Heartbeat] Check the work',
        actor: 'Developer',
        session: 'copilotcli:/session',
        chat: 'agent-host-session://chat',
        provider: 'copilotcli',
        workingDirectories: ['file:///workspace'],
        runAt: '2026-12-10T12:00:00.000Z',
        lastRunCompletedAt: '2026-12-10T12:01:00.000Z',
        enabled: true,
        meta: { 'jarvis.runCount': runCount },
    };
}

describe('AHP completed automation capture', () => {
    it('archives reminders and heartbeats with stable source-specific text and dedupe keys', () => {
        const archive = vi.fn(() => 'id');
        const deps = {
            messagesLogging: () => true,
            logReminders: () => true,
            logHeartbeats: () => true,
            archive,
        };

        expect(archiveCompletedAutomation(entry('reminder'), deps)).toBe(true);
        expect(archiveCompletedAutomation(entry('heartbeat', 2), deps)).toBe(true);
        expect(archive.mock.calls).toEqual([
            ['Developer', 'Reminder', 'Check the work', '2026-12-10T12:01:00.000Z', 'automation:ahp-automation:/scheduled-chat-reminder'],
            ['Developer', 'Heartbeat', '[Review] Check the work', '2026-12-10T12:01:00.000Z', 'automation:ahp-automation:/scheduled-chat-heartbeat'],
        ]);
    });

    it('honors the master and per-source toggles and excludes tombstones', () => {
        const archive = vi.fn(() => 'id');
        const reminder = entry('reminder');
        const heartbeat = entry('heartbeat');
        heartbeat.meta['jarvis.tombstone'] = true;
        const deps = {
            messagesLogging: () => false,
            logReminders: () => true,
            logHeartbeats: () => true,
            archive,
        };

        expect(archiveCompletedAutomation(reminder, deps)).toBe(false);
        deps.messagesLogging = () => true;
        deps.logReminders = () => false;
        expect(archiveCompletedAutomation(reminder, deps)).toBe(false);
        expect(archiveCompletedAutomation(heartbeat, deps)).toBe(false);
        expect(archive).not.toHaveBeenCalled();
    });
});
