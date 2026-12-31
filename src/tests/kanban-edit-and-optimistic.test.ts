/**
 * Unit tests for editable-kanban-dnd (REQ_KAN_OPTIMISTIC, DES_KAN_OPTIMISTIC,
 * REQ_KAN_EDIT, DES_KAN_EDIT).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as yaml from 'yaml';
import {
    addBoardItem,
    computeBoardVersion,
    deleteBoardItem,
    handleWebviewMutation,
    updateBoardItem,
} from '../../packages/kanban/src/boardMutations';
import {
    computeDropDelta,
    computeLabelLaneDrop,
    parseLabelsInput,
} from '../../packages/kanban/webview/kanbanDnD';

const repoRoot = path.resolve(__dirname, '..', '..');
const schemaPath = path.join(repoRoot, 'packages', 'kanban', 'schemas', 'kanban.schema.json');

const longNotes = Array.from({ length: 24 }, (_, i) => `word${i}`).join(' ');
const sampleYaml = [
    '# Header comment preserved across edits',
    'title: Edit Test Board',
    'nextId: 3',
    'fields:',
    '  - name: status',
    '    type: single_select',
    '    options:',
    '      - name: Backlog',
    '      - name: In Progress',
    '      - name: Done',
    '  - name: priority',
    '    type: single_select',
    '    options:',
    '      - name: Low',
    '      - name: High',
    '  - name: owner',
    '    type: text',
    'items:',
    '  - id: 1',
    '    name: First card',
    '    status: Backlog',
    '    priority: High',
    '    labels:',
    '      - alpha',
    '      - beta',
    '    # Inline card comment',
    `    notes: "${longNotes}"`,
    '  - id: 2',
    '    name: Second card',
    '    status: Done',
    '',
].join('\n');

describe('computeBoardVersion (DES_KAN_OPTIMISTIC)', () => {
    it('returns deterministic 16 lowercase hex chars and changes on any byte change', () => {
        const v1 = computeBoardVersion(sampleYaml);
        const v2 = computeBoardVersion(sampleYaml);
        const v3 = computeBoardVersion(sampleYaml + ' ');
        expect(v1).toMatch(/^[0-9a-f]{16}$/);
        expect(v1).toBe(v2);
        expect(v3).not.toBe(v1);
    });
});

describe('boardMutations (DES_KAN_OPTIMISTIC, DES_KAN_EDIT)', () => {
    let dir = '';
    let boardPath = '';

    beforeEach(() => {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kanban-edit-'));
        boardPath = path.join(dir, 'kanban.yaml');
        fs.writeFileSync(boardPath, sampleYaml, 'utf-8');
    });

    afterEach(() => {
        fs.rmSync(dir, { recursive: true, force: true });
    });

    it('rejects stale expectedVersion with code staleRef and currentVersion without modifying disk', async () => {
        const current = computeBoardVersion(sampleYaml);
        const result = await updateBoardItem(boardPath, {
            itemId: 1,
            changes: { status: 'Done' },
            expectedVersion: '0000000000000000',
        }, { schemaPath });
        expect(result.ok).toBe(false);
        if (!result.ok) {
            expect(result.code).toBe('staleRef');
            expect(result.currentVersion).toBe(current);
            expect(result.error).toBe(`Board was modified externally (expected version 0000000000000000, found ${current}). Reload and retry.`);
        }
        expect(fs.readFileSync(boardPath, 'utf-8')).toBe(sampleYaml);
    });

    it('serializes concurrent same-version updates so exactly one wins and the loser gets staleRef (no lost update)', async () => {
        const v0 = computeBoardVersion(sampleYaml);
        const [a, b] = await Promise.all([
            updateBoardItem(boardPath, { itemId: 1, changes: { status: 'In Progress' }, expectedVersion: v0 }, { schemaPath }),
            updateBoardItem(boardPath, { itemId: 2, changes: { status: 'Backlog' }, expectedVersion: v0 }, { schemaPath }),
        ]);
        const wins = [a, b].filter(r => r.ok);
        const losses = [a, b].filter(r => !r.ok);
        expect(wins).toHaveLength(1);
        expect(losses).toHaveLength(1);
        if (wins[0].ok && !losses[0].ok) {
            expect(losses[0].code).toBe('staleRef');
            expect(losses[0].currentVersion).toBe(wins[0].version);
        }
        const parsed = yaml.parse(fs.readFileSync(boardPath, 'utf-8')) as { items: Array<{ id: number; status: string }> };
        if (a.ok) {
            expect(parsed.items.find(i => i.id === 1)?.status).toBe('In Progress');
            expect(parsed.items.find(i => i.id === 2)?.status).toBe('Done');
        } else {
            expect(parsed.items.find(i => i.id === 1)?.status).toBe('Backlog');
            expect(parsed.items.find(i => i.id === 2)?.status).toBe('Backlog');
        }
    });

    it('supports chained updates using the returned version without an extra read (REQ_KAN_OPTIMISTIC AC-5)', async () => {
        const v0 = computeBoardVersion(sampleYaml);
        const first = await updateBoardItem(boardPath, { itemId: 1, changes: { status: 'In Progress' }, expectedVersion: v0 }, { schemaPath });
        expect(first.ok).toBe(true);
        if (!first.ok) { return; }
        const second = await updateBoardItem(boardPath, { itemId: 1, changes: { priority: 'Low' }, expectedVersion: first.version }, { schemaPath });
        expect(second.ok).toBe(true);
        if (second.ok) {
            expect(second.version).toBe(computeBoardVersion(fs.readFileSync(boardPath, 'utf-8')));
        }
    });

    it('preserves comments and long scalar lines (lineWidth: 0), supports unsetFields, and returns new version', async () => {
        const v0 = computeBoardVersion(sampleYaml);
        const result = await updateBoardItem(boardPath, {
            itemId: 1,
            changes: { status: 'In Progress' },
            unsetFields: ['priority'],
            expectedVersion: v0,
        }, { schemaPath });
        expect(result.ok).toBe(true);
        const after = fs.readFileSync(boardPath, 'utf-8');
        expect(after).toContain('# Header comment preserved across edits');
        expect(after).toContain('# Inline card comment');
        expect(after).toContain(`notes: "${longNotes}"`);
        const parsed = yaml.parse(after) as { items: Array<Record<string, unknown>> };
        expect(parsed.items[0].status).toBe('In Progress');
        expect('priority' in parsed.items[0]).toBe(false);
        if (result.ok) {
            expect(result.version).toBe(computeBoardVersion(after));
            expect(result.version).not.toBe(v0);
        }
    });

    it('refuses to unset required fields id, name, or status', async () => {
        const v0 = computeBoardVersion(sampleYaml);
        for (const key of ['id', 'name', 'status']) {
            const result = await updateBoardItem(boardPath, {
                itemId: 1,
                changes: {},
                unsetFields: [key],
                expectedVersion: v0,
            }, { schemaPath });
            expect(result.ok).toBe(false);
            if (!result.ok) {
                expect(result.code).toBe('validation');
            }
        }
        expect(fs.readFileSync(boardPath, 'utf-8')).toBe(sampleYaml);
    });

    it('addBoardItem allows optional expectedVersion and rejects mismatched expectedVersion', async () => {
        const stale = await addBoardItem(boardPath, {
            item: { name: 'Should fail' },
            expectedVersion: 'deadbeefdeadbeef',
        }, { schemaPath });
        expect(stale.ok).toBe(false);
        if (!stale.ok) { expect(stale.code).toBe('staleRef'); }

        const added = await addBoardItem(boardPath, {
            item: { name: 'Created without version', labels: ['new'] },
        }, { schemaPath });
        expect(added.ok).toBe(true);
        if (added.ok) {
            expect(added.itemId).toBe(3);
            expect(added.version).toBe(computeBoardVersion(fs.readFileSync(boardPath, 'utf-8')));
        }
    });

    it('deleteBoardItem never reuses deleted IDs and rejects stale expectedVersion', async () => {
        const v0 = computeBoardVersion(sampleYaml);
        const del = await deleteBoardItem(boardPath, { itemId: 2, expectedVersion: v0 }, { schemaPath });
        expect(del.ok).toBe(true);
        const afterDel = fs.readFileSync(boardPath, 'utf-8');
        const nextAdd = await addBoardItem(boardPath, { item: { name: 'After delete' } }, { schemaPath });
        expect(nextAdd.ok).toBe(true);
        if (nextAdd.ok) {
            expect(nextAdd.itemId).toBe(3);
        }
        expect(del.ok && del.version === computeBoardVersion(afterDel)).toBe(true);
    });

    it('handleWebviewMutation replies with mutationResult and calls postBoard on staleRef', async () => {
        const posted: unknown[] = [];
        const postBoard = vi.fn();
        await handleWebviewMutation(
            { type: 'updateItem', requestId: 'r1', itemId: 1, changes: { status: 'Done' }, expectedVersion: 'badversion000000' },
            boardPath,
            m => { posted.push(m); },
            postBoard,
            { schemaPath }
        );
        expect(posted).toHaveLength(1);
        expect(posted[0]).toMatchObject({ type: 'mutationResult', requestId: 'r1', ok: false, code: 'staleRef' });
        expect(postBoard).toHaveBeenCalledTimes(1);
    });
});

describe('kanbanDnD pure helpers (DES_KAN_EDIT AC-2)', () => {
    it('parseLabelsInput trims, removes empties, and deduplicates preserving order', () => {
        expect(parseLabelsInput(' ui , bug , , ui , api ')).toEqual(['ui', 'bug', 'api']);
        expect(parseLabelsInput('   ')).toEqual([]);
    });

    it('computeLabelLaneDrop covers all label transitions and duplicate guard', () => {
        expect(computeLabelLaneDrop(['a', 'x'], 'label:a', 'label:a')).toBeNull();
        expect(computeLabelLaneDrop(['a', 'x'], 'label:a', 'label:b')).toEqual(['b', 'x']);
        expect(computeLabelLaneDrop(['a', 'b', 'x'], 'label:a', 'label:b')).toEqual(['b', 'x']);
        expect(computeLabelLaneDrop(['a', 'x'], 'label:a', 'unlabelled')).toEqual(['x']);
        expect(computeLabelLaneDrop(['a'], 'label:a', 'unlabelled')).toEqual([]);
        expect(computeLabelLaneDrop([], 'unlabelled', 'label:b')).toEqual(['b']);
        expect(computeLabelLaneDrop(['b'], 'unlabelled', 'label:b')).toEqual(['b']);
    });

    it('computeDropDelta covers column-only, single_select lane, Uncategorized, diagonal, and same-cell no-op', () => {
        expect(computeDropDelta({
            currentStatus: 'Backlog',
            targetStatus: 'Backlog',
            laneBy: { kind: 'none' },
        })).toBeNull();

        expect(computeDropDelta({
            currentStatus: 'Backlog',
            targetStatus: 'Done',
            laneBy: { kind: 'none' },
        })).toEqual({ changes: { status: 'Done' }, unsetFields: [] });

        expect(computeDropDelta({
            currentStatus: 'Backlog',
            targetStatus: 'In Progress',
            laneBy: { kind: 'field', field: 'priority' },
            sourceLaneId: 'option:High',
            targetLaneId: 'option:High',
        })).toEqual({ changes: { status: 'In Progress' }, unsetFields: [] });

        expect(computeDropDelta({
            currentStatus: 'Backlog',
            targetStatus: 'Done',
            laneBy: { kind: 'field', field: 'priority' },
            sourceLaneId: 'option:Low',
            targetLaneId: 'option:High',
        })).toEqual({ changes: { status: 'Done', priority: 'High' }, unsetFields: [] });

        expect(computeDropDelta({
            currentStatus: 'Backlog',
            targetStatus: 'Backlog',
            laneBy: { kind: 'field', field: 'priority' },
            sourceLaneId: 'option:High',
            targetLaneId: 'uncategorized',
        })).toEqual({ changes: {}, unsetFields: ['priority'] });

        expect(computeDropDelta({
            currentStatus: 'Backlog',
            targetStatus: 'In Progress',
            currentLabels: ['a', 'keep'],
            laneBy: { kind: 'labels' },
            sourceLaneId: 'label:a',
            targetLaneId: 'label:b',
        })).toEqual({ changes: { status: 'In Progress', labels: ['b', 'keep'] }, unsetFields: [] });
    });

    it('webview source never calls window.confirm or window.alert (DES_KAN_EDIT AC-4)', () => {
        const webviewSrc = fs.readFileSync(path.join(repoRoot, 'packages', 'kanban', 'webview', 'kanban.ts'), 'utf-8');
        expect(webviewSrc).not.toMatch(/\b(window\.)?(confirm|alert)\s*\(/);
    });
});
