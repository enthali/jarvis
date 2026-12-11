import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

describe('REQ_MSG_REMINDERS_DELIVER: Agent Host owns reminder delivery', () => {
    it('retires local reminder files and polling from extension.ts', () => {
        const root = path.resolve(__dirname, '..', '..');
        const extension = fs.readFileSync(path.join(root, 'packages/core/src/extension.ts'), 'utf8');
        expect(extension).not.toContain('processDueReminders');
        expect(extension).not.toContain('removeReminder(');
        expect(fs.existsSync(path.join(root, 'packages/core/src/apps/session/reminderDelivery.ts'))).toBe(false);
        expect(fs.existsSync(path.join(root, 'packages/core/src/apps/session/reminders.ts'))).toBe(false);
    });

    it('subscribes completed reminders to catalog removal', () => {
        const extension = fs.readFileSync(
            path.resolve(__dirname, '../../packages/core/src/extension.ts'),
            'utf8'
        );
        expect(extension).toContain('ahpClient.automations.onCompleted');
        expect(extension).toContain('automations.remove(entry.resource)');
    });
});
