/**
 * K118 kanban-tool-validation: DES_KAN_INPUTVALID (validateToolInput, manifest examples)
 * and DES_KAN_SCHEMAGUARD (pre-write board guard in the mutating handlers).
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as yaml from 'yaml';
import * as vscode from 'vscode';
import { activate } from '../../packages/kanban/src/extension';
import { validateToolInput } from '../../packages/kanban/src/toolInput';

vi.mock('../../packages/kanban/src/kanbanPanel', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../packages/kanban/src/kanbanPanel')>()),
    refreshKanbanPanel: vi.fn(),
}));

const repoRoot = path.resolve(__dirname, '..', '..');
const sampleText = fs.readFileSync(path.join(repoRoot, 'testdata', 'kanban', 'sample.kanban.yaml'), 'utf-8');
const manifest = JSON.parse(fs.readFileSync(path.join(repoRoot, 'packages', 'kanban', 'package.json'), 'utf-8')) as {
    contributes: { languageModelTools: Array<{ name: string; modelDescription: string }> };
};

describe('validateToolInput (DES_KAN_INPUTVALID)', () => {
    const update = 'jarvis_updateKanbanItem';
    const fieldsTool = 'jarvis_updateKanbanFields';
    const ver = '0123456789abcdef';

    it.each([
        [update, null, 'Tool input must be an object.'],
        [update, [], 'Tool input must be an object.'],
        [update, { itemId: 1, expectedVersion: ver, ownerName: 'A' }, 'Missing required parameter "changes".'],
        [update, { itemId: null, changes: {}, expectedVersion: ver, ownerName: 'A' }, 'Missing required parameter "itemId".'],
        [update, { itemId: 1, changes: {}, expectedVersion: ver, ownerName: 'A', x: 1 },
            'Unknown parameter "x". Valid parameters: itemId, changes, expectedVersion, ownerName, boardName.'],
        [update, { itemId: '3', changes: {}, expectedVersion: ver, ownerName: 'A' }, 'Invalid parameter "itemId": expected integer, got string.'],
        [update, { itemId: 1.5, changes: {}, expectedVersion: ver, ownerName: 'A' }, 'Invalid parameter "itemId": expected integer, got number.'],
        [update, { itemId: 1, changes: [], expectedVersion: ver, ownerName: 'A' }, 'Invalid parameter "changes": expected object, got array.'],
        [update, { itemId: 1, changes: { priority: 2 }, expectedVersion: ver, ownerName: 'A' },
            'Invalid parameter "changes.priority": expected string or array of strings, got integer.'],
        [update, { itemId: 1, changes: {}, expectedVersion: '   ', ownerName: 'A' },
            'Invalid parameter "expectedVersion": must be a non-empty string.'],
        ['jarvis_addKanbanItem', { name: 'n', fields: { a: 1 }, ownerName: 'A' },
            'Invalid parameter "fields.a": expected string, got integer.'],
        [fieldsTool, { operation: 'x', fieldName: 'f', expectedVersion: ver, ownerName: 'A' },
            'Invalid parameter "operation": expected one of addField, removeField, addOption, removeOption.'],
        [fieldsTool, { operation: 'addField', fieldName: 'f', expectedVersion: ver, ownerName: 'A' },
            'Missing required parameter "fieldType" for operation "addField".'],
        [fieldsTool, { operation: 'addOption', fieldName: 'f', expectedVersion: ver, ownerName: 'A' },
            'Missing required parameter "optionName" for operation "addOption".'],
        [fieldsTool, { operation: 'addField', fieldName: 'f', fieldType: 'text', options: [{ color: 'red' }], expectedVersion: ver, ownerName: 'A' },
            'Invalid parameter "options[0].name": expected string, got undefined.'],
    ])('%s %j -> message', (tool, input, message) => {
        expect(validateToolInput(tool, input)).toBe(message);
    });

    it('accepts well-formed input and unused operands', () => {
        expect(validateToolInput(fieldsTool, { operation: 'removeField', fieldName: 'f', optionName: 'o', expectedVersion: ver, ownerName: 'A' })).toBeUndefined();
        expect(validateToolInput('jarvis_createKanbanBoard', { ownerName: 'A' })).toBeUndefined();
    });

    it.each(['jarvis_createKanbanBoard', 'jarvis_updateKanbanItem', 'jarvis_addKanbanItem',
        'jarvis_deleteKanbanItem', 'jarvis_updateKanbanFields'])('%s modelDescription example is valid and <= 400 chars', (tool) => {
        const description = manifest.contributes.languageModelTools.find(t => t.name === tool)!.modelDescription;
        expect(description.length).toBeLessThanOrEqual(400);
        const example = description.split('Example: ')[1];
        expect(example).toBeDefined();
        expect(validateToolInput(tool, JSON.parse(example))).toBeUndefined();
    });
});

describe('guarded write (DES_KAN_SCHEMAGUARD)', () => {
    type Handler = (options: { input: unknown }, token: unknown) => Promise<{ content: Array<{ value: string }> }>;
    const OWNER = 'Guard Owner';
    const handlers = new Map<string, Handler>();
    let root = '';
    let boardPath = '';

    const call = async (name: string, input: Record<string, unknown>): Promise<Record<string, unknown>> => {
        const result = await handlers.get(name)!({ input: { ownerName: OWNER, ...input } }, new vscode.CancellationTokenSource().token);
        return JSON.parse(result.content[0].value) as Record<string, unknown>;
    };
    const readBoard = (): string => fs.readFileSync(boardPath, 'utf-8');
    const leftovers = (): string[] => fs.readdirSync(path.dirname(boardPath)).filter(f => f !== 'kanban.yaml');

    beforeAll(() => {
        root = fs.mkdtempSync(path.join(os.tmpdir(), 'kanban-guard-'));
        const dir = path.join(root, OWNER);
        fs.mkdirSync(dir);
        boardPath = path.join(dir, 'kanban.yaml');
        const api = {
            version: 2,
            listActors: () => [{ id: OWNER, name: OWNER, summary: '', folder: dir }],
            registerTool: (name: string, _d: string, handler: Handler) => { handlers.set(name, handler); return { dispose: () => {} }; },
            provisionModuleAssets: async () => undefined,
        };
        vi.spyOn(vscode.extensions, 'getExtension').mockReturnValue({ exports: api } as never);
        Object.assign(vscode.window, { registerCustomEditorProvider: () => ({ dispose: () => {} }) });
        vi.spyOn(vscode.window, 'createOutputChannel').mockReturnValue({
            info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), trace: vi.fn(), appendLine: vi.fn(), dispose: vi.fn(),
        } as never);
        activate({ subscriptions: [], extensionUri: vscode.Uri.file(repoRoot), asAbsolutePath: (p: string) => p } as never);
    });

    beforeEach(() => { fs.writeFileSync(boardPath, sampleText, 'utf-8'); });
    afterAll(() => { fs.rmSync(root, { recursive: true, force: true }); });

    it('rejects malformed input before touching the file', async () => {
        const result = await call('jarvis_deleteKanbanItem', { itemId: 'x', expectedVersion: '0123456789abcdef' });
        expect(result).toEqual({ error: 'Invalid parameter "itemId": expected integer, got string.' });
        expect(readBoard()).toBe(sampleText);
    });

    it('refuses a change that introduces a semantic error and leaves the file byte-identical', async () => {
        // Removing the option still used by items is refused by the handler; adding a second status field breaks the board.
        const result = await call('jarvis_updateKanbanFields', { operation: 'addField', fieldName: 'status', fieldType: 'text', expectedVersion: '0123456789abcdef' });
        expect(String(result.error)).toBeTruthy();
        expect(readBoard()).toBe(sampleText);
        expect(leftovers()).toEqual([]);
    });

    it('does not block a change on a board that was already invalid, and the next call proceeds', async () => {
        const board = yaml.parse(sampleText) as { items: Array<Record<string, unknown>> };
        board.items[0].status = 'Nonexistent';
        fs.writeFileSync(boardPath, yaml.stringify(board), 'utf-8');
        const added = await call('jarvis_addKanbanItem', { name: 'Extra item' });
        expect(added.error).toBeUndefined();
        expect(readBoard()).toContain('Extra item');
        expect(leftovers()).toEqual([]);
    });

    it('writes valid changes as before', async () => {
        const added = await call('jarvis_addKanbanItem', { name: 'Guarded add' });
        expect(added.error).toBeUndefined();
        expect(readBoard()).toContain('Guarded add');
    });
});
