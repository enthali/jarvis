import { afterEach, describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { MessageTreeProvider, type SessionGroupNode } from '../../packages/core/src/apps/session/messageTreeProvider';
import {
    appendMessageRecord, setMessageStoreLogger,
} from '../../packages/core/src/engine/sessions/messageQueue';

const roots: string[] = [];

afterEach(() => {
    setMessageStoreLogger(() => undefined);
    for (const root of roots.splice(0)) {
        fs.rmSync(root, { recursive: true, force: true });
    }
});

describe('SPEC_MSG_TREEPROVIDER: real inbox-to-tree sender presentation', () => {
    it('preserves qualified and blank string senders, while rejecting a missing sender field', () => {
        const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-message-tree-'));
        roots.push(root);
        const messagesDir = path.join(root, '.jarvis', 'messages');
        const qualified = appendMessageRecord(
            messagesDir,
            'Project Manager',
            '  Project Manager:syspilot  ',
            'qualified',
            '2026-12-08T18:00:00.000Z',
        )!;
        const blank = appendMessageRecord(
            messagesDir,
            'Project Manager',
            '   ',
            'blank',
            '2026-12-08T18:00:01.000Z',
        )!;
        const inbox = path.join(messagesDir, 'inbox');
        fs.writeFileSync(path.join(inbox, '2026-12-08T18-00-02.000Z-missing.json'), JSON.stringify({
            destination: 'Project Manager',
            text: 'missing sender',
            timestamp: '2026-12-08T18:00:02.000Z',
        }));
        const warnings: string[] = [];
        setMessageStoreLogger(message => warnings.push(message));
        const provider = new MessageTreeProvider(() => messagesDir, () => ['Project Manager']);

        const group = provider.getChildren().find(
            (node): node is SessionGroupNode => node.kind === 'session' && node.destination === 'Project Manager',
        )!;
        const leaves = provider.getChildren(group);
        const items = leaves.map(leaf => provider.getTreeItem(leaf));

        expect(leaves).toHaveLength(2);
        expect(leaves.map(leaf => leaf.id)).toEqual([qualified.id, blank.id]);
        expect(items.map(item => [item.label, item.description])).toEqual([
            ['Project Manager:syspilot', 'qualified'],
            ['unknown', 'blank'],
        ]);
        expect(items.map(item => item.tooltip)).toEqual([
            'From: Project Manager:syspilot\nqualified',
            'From: unknown\nblank',
        ]);
        expect(warnings).toEqual([
            expect.stringContaining('2026-12-08T18-00-02.000Z-missing.json: not a message'),
        ]);
    });
});
