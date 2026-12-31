/**
 * K118 kanban-tool-validation, Tester acceptance suite, written from REQ_KAN_INPUTVALID / DES_KAN_INPUTVALID,
 * REQ_KAN_SCHEMAGUARD / DES_KAN_SCHEMAGUARD and US_KAN_TOOLS (AC-11..13) alone.
 */
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { activate } from '../../packages/kanban/src/extension';
import { computeBoardVersion } from '../../packages/kanban/src/boardMutations';
import { refreshKanbanPanel } from '../../packages/kanban/src/kanbanPanel';
import { validateToolInput } from '../../packages/kanban/src/toolInput';

vi.mock('../../packages/kanban/src/kanbanPanel', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../packages/kanban/src/kanbanPanel')>()),
    refreshKanbanPanel: vi.fn(),
}));

type Schema = { properties: Record<string, { type: string; enum?: string[] }>; required: string[] };
type Tool = { name: string; modelDescription: string; inputSchema: Schema };
const repoRoot = path.resolve(__dirname, '..', '..');
const sampleText = fs.readFileSync(path.join(repoRoot, 'testdata', 'kanban', 'sample.kanban.yaml'), 'utf-8');
const manifest = JSON.parse(fs.readFileSync(path.join(repoRoot, 'packages', 'kanban', 'package.json'), 'utf-8')) as {
    contributes: { languageModelTools: Tool[] };
};
const MUTATING = ['jarvis_createKanbanBoard', 'jarvis_updateKanbanItem', 'jarvis_addKanbanItem',
    'jarvis_deleteKanbanItem', 'jarvis_updateKanbanFields'];
const tool = (name: string): Tool => manifest.contributes.languageModelTools.find(t => t.name === name)!;

const SAMPLE_VALUE: Record<string, unknown> = {
    string: 'x', integer: 1, array: [], object: {},
};

describe('validateToolInput: manifest parity (AC-5, AC-3)', () => {
    it.each(MUTATING)('%s accepts the minimal and the full input its inputSchema declares', (name) => {
        const { properties, required } = tool(name).inputSchema;
        const valueFor = (key: string): unknown => {
            if (key === 'operation') { return 'addField'; }
            if (key === 'fieldType') { return 'text'; }
            return SAMPLE_VALUE[properties[key].type];
        };
        const minimal = Object.fromEntries(required.map(k => [k, k === 'operation' ? 'removeField' : valueFor(k)]));
        const full = Object.fromEntries(Object.keys(properties).map(k => [k, valueFor(k)]));
        expect(validateToolInput(name, minimal)).toBeUndefined();
        expect(validateToolInput(name, full)).toBeUndefined();
    });

    it.each(MUTATING.filter(n => n !== 'jarvis_addKanbanItem'))('%s names exactly the manifest properties as valid', (name) => {
        const { properties, required } = tool(name).inputSchema;
        const valid = Object.fromEntries(required.map(k => [k, k === 'operation' ? 'addField' : k === 'fieldType' ? 'text' : SAMPLE_VALUE[properties[k].type]]));
        const message = validateToolInput(name, { ...valid, bogusKey: 1 })!;
        expect(message).toContain('Unknown parameter "bogusKey"');
        expect(message.split('Valid parameters: ')[1].replace(/\.$/, '').split(', ').sort()).toEqual(Object.keys(properties).sort());
    });

    // Defect K118-T1: the key test uses `in` on a plain object, so inherited names pass as declared.
    it.each(['constructor', 'toString', 'hasOwnProperty', 'valueOf', '__proto__'])(
        'an inherited Object property name "%s" is still an unknown parameter',
        (key) => {
            const input = JSON.parse(`{"itemId": 1, "changes": {}, "expectedVersion": "0123456789abcdef", "ownerName": "A", ${JSON.stringify(key)}: "x"}`);
            expect(validateToolInput('jarvis_updateKanbanItem', input)).toContain(`Unknown parameter "${key}"`);
        },
    );

    it('does not mutate its input', () => {
        const input = { itemId: '1', changes: { a: 'b' }, expectedVersion: '0123456789abcdef', ownerName: 'A' };
        const copy = JSON.parse(JSON.stringify(input));
        validateToolInput('jarvis_updateKanbanItem', input);
        expect(input).toEqual(copy);
    });

    it('answers undefined for a tool outside the table', () => {
        expect(validateToolInput('jarvis_listKanbanItems', { anything: 1 })).toBeUndefined();
    });
});

describe('validateToolInput: edge cases (AC-1, AC-2, AC-4)', () => {
    const update = 'jarvis_updateKanbanItem';
    const add = 'jarvis_addKanbanItem';
    const fieldsTool = 'jarvis_updateKanbanFields';
    const ok = { itemId: 1, changes: {}, expectedVersion: '0123456789abcdef', ownerName: 'A' };

    it.each([
        ['NaN', NaN, 'number'], ['Infinity', Infinity, 'number'], ['-Infinity', -Infinity, 'number'],
        ['a boolean', true, 'boolean'], ['an object', {}, 'object'], ['an array', [1], 'array'],
    ])('itemId %s is refused with the received type', (_label, value, got) => {
        expect(validateToolInput(update, { ...ok, itemId: value })).toBe(`Invalid parameter "itemId": expected integer, got ${got}.`);
    });

    it.each([[0], [-3], [Number.MAX_SAFE_INTEGER]])('integer itemId %s passes the shape check', (id) => {
        expect(validateToolInput(update, { ...ok, itemId: id })).toBeUndefined();
    });

    it.each([
        ['null', null, 'null'], ['a number', 3, 'integer'], ['an array', [], 'array'], ['a string', 'x', 'string'],
    ])('changes as %s is refused', (_l, value, got) => {
        expect(validateToolInput(update, { ...ok, changes: value })).toBe(
            value === null ? 'Missing required parameter "changes".' : `Invalid parameter "changes": expected object, got ${got}.`);
    });

    it.each([
        ['null', null, 'null'], ['an object', {}, 'object'], ['a number', 1.5, 'number'], ['a boolean', false, 'boolean'],
        ['a nested array', [['a']], 'array'], ['a mixed array', ['a', 2], 'array'],
    ])('a changes value that is %s is refused with its path', (_l, value) => {
        expect(validateToolInput(update, { ...ok, changes: { k: value } })).toMatch(/^Invalid parameter "changes\.k": expected string or array of strings, got /);
    });

    it('accepts empty strings and empty arrays inside changes, fields and labels', () => {
        expect(validateToolInput(update, { ...ok, changes: { a: '', labels: [] } })).toBeUndefined();
        expect(validateToolInput(add, { name: '', fields: { a: '' }, labels: [], ownerName: 'A' })).toBeUndefined();
    });

    it('names the index of the first bad label and the first bad option', () => {
        expect(validateToolInput(add, { name: 'n', labels: ['a', 'b', 3], ownerName: 'A' })).toBe('Invalid parameter "labels[2]": expected string, got integer.');
        expect(validateToolInput(fieldsTool, { operation: 'addField', fieldName: 'f', fieldType: 'single_select', options: [{ name: 'a' }, null], expectedVersion: '0123456789abcdef', ownerName: 'A' }))
            .toBe('Invalid parameter "options[1]": expected object, got null.');
        expect(validateToolInput(fieldsTool, { operation: 'addField', fieldName: 'f', fieldType: 'single_select', options: [['a']], expectedVersion: '0123456789abcdef', ownerName: 'A' }))
            .toBe('Invalid parameter "options[0]": expected object, got array.');
        expect(validateToolInput(fieldsTool, { operation: 'addField', fieldName: 'f', fieldType: 'single_select', options: [{ name: 'a', color: 5 }], expectedVersion: '0123456789abcdef', ownerName: 'A' }))
            .toBe('Invalid parameter "options[0].color": expected string, got integer.');
    });

    it('reports a missing key before an unknown key before a wrong type (check order)', () => {
        expect(validateToolInput(update, { changes: 'x', zzz: 1, expectedVersion: '0123456789abcdef', ownerName: 'A' })).toBe('Missing required parameter "itemId".');
        expect(validateToolInput(update, { itemId: 'x', zzz: 1, changes: {}, expectedVersion: '0123456789abcdef', ownerName: 'A' })).toContain('Unknown parameter "zzz"');
        expect(validateToolInput(update, { itemId: 'x', changes: { a: 1 }, expectedVersion: '0123456789abcdef', ownerName: 'A' })).toContain('"itemId"');
    });

    it('treats an optional null as a wrong type, not as absent', () => {
        expect(validateToolInput(fieldsTool, { operation: 'addField', fieldName: 'f', fieldType: null, expectedVersion: '0123456789abcdef', ownerName: 'A' }))
            .toBe('Invalid parameter "fieldType": expected string, got null.');
        expect(validateToolInput('jarvis_createKanbanBoard', { ownerName: 'A', boardName: null })).toContain('"boardName"');
    });

    it.each([
        ['a string', 'x'], ['a number', 1], ['undefined', undefined], ['an array', []], ['null', null],
    ])('tool input %s is refused as not an object', (_l, value) => {
        expect(validateToolInput(update, value)).toBe('Tool input must be an object.');
    });

    it('requires the operand of the chosen operation and ignores an unused one', () => {
        expect(validateToolInput(fieldsTool, { operation: 'removeOption', fieldName: 'f', expectedVersion: '0123456789abcdef', ownerName: 'A' }))
            .toBe('Missing required parameter "optionName" for operation "removeOption".');
        expect(validateToolInput(fieldsTool, { operation: 'removeField', fieldName: 'f', expectedVersion: '0123456789abcdef', ownerName: 'A' })).toBeUndefined();
        expect(validateToolInput(fieldsTool, { operation: 'addOption', fieldName: 'f', optionName: 'o', fieldType: 'text', options: [], expectedVersion: '0123456789abcdef', ownerName: 'A' })).toBeUndefined();
        expect(validateToolInput(fieldsTool, { operation: 'removeField', fieldName: 'f', fieldType: 5, expectedVersion: '0123456789abcdef', ownerName: 'A' })).toContain('"fieldType"');
    });

    it.each(['addfield', 'ADDFIELD', '', ' addField', 'add'])('operation "%s" is not one of the four values', (op) => {
        expect(validateToolInput(fieldsTool, { operation: op, fieldName: 'f', expectedVersion: '0123456789abcdef', ownerName: 'A' }))
            .toBe('Invalid parameter "operation": expected one of addField, removeField, addOption, removeOption.');
    });

    it('a non-string operation is a type error, not an unknown-operation error', () => {
        expect(validateToolInput(fieldsTool, { operation: 5, fieldName: 'f', expectedVersion: '0123456789abcdef', ownerName: 'A' })).toBe('Invalid parameter "operation": expected string, got integer.');
    });
});

describe('manifest examples (AC-7)', () => {
    it.each(MUTATING)('%s description ends with a JSON Example that passes validateToolInput', (name) => {
        const text = tool(name).modelDescription;
        expect(text.length).toBeLessThanOrEqual(400);
        const at = text.lastIndexOf('Example: ');
        expect(at).toBeGreaterThan(0);
        const parsed = JSON.parse(text.slice(at + 'Example: '.length));
        expect(validateToolInput(name, parsed)).toBeUndefined();
        expect(parsed.ownerName).toBeTruthy();
    });

    it('keeps the earlier description text in front of the example', () => {
        for (const name of MUTATING) {
            const text = tool(name).modelDescription;
            expect(text.slice(0, text.lastIndexOf('Example: ')).trim().length).toBeGreaterThan(20);
        }
    });

    it('the read-only tools are left without an example requirement', () => {
        for (const name of ['jarvis_listKanbanItems', 'jarvis_verifyKanbanSchema', 'jarvis_openKanbanBoard', 'jarvis_listKanbanFilterValues']) {
            expect(tool(name).modelDescription.length).toBeGreaterThan(0);
        }
    });
});

describe('handlers (AC-6, DES_KAN_SCHEMAGUARD)', () => {
    type Handler = (options: { input: unknown }, token: unknown) => Promise<{ content: Array<{ value: string }> }>;
    const OWNER = 'Accept Owner';
    const handlers = new Map<string, Handler>();
    const listActors = vi.fn();
    const refresh = vi.mocked(refreshKanbanPanel);
    let root = '';
    let dir = '';
    let boardPath = '';

    const NEEDS_EXPECTED_VERSION = new Set(['jarvis_updateKanbanItem', 'jarvis_deleteKanbanItem', 'jarvis_updateKanbanFields']);
    const call = async (name: string, input: Record<string, unknown>, owner: string | null = OWNER): Promise<Record<string, unknown>> => {
        const withVersion = NEEDS_EXPECTED_VERSION.has(name) && !('expectedVersion' in input) && fs.existsSync(boardPath)
            ? { expectedVersion: computeBoardVersion(read()), ...input }
            : input;
        const payload = owner === null ? withVersion : { ownerName: owner, ...withVersion };
        const result = await handlers.get(name)!({ input: payload }, new vscode.CancellationTokenSource().token);
        return JSON.parse(result.content[0].value) as Record<string, unknown>;
    };
    const read = (): string => fs.readFileSync(boardPath, 'utf-8');
    const leftovers = (): string[] => fs.readdirSync(dir).filter(f => f !== 'kanban.yaml');
    const boardWith = (edit: (t: string) => string): void => fs.writeFileSync(boardPath, edit(sampleText), 'utf-8');

    beforeAll(() => {
        root = fs.mkdtempSync(path.join(os.tmpdir(), 'kanban-accept-'));
        dir = path.join(root, OWNER);
        fs.mkdirSync(dir);
        boardPath = path.join(dir, 'kanban.yaml');
        listActors.mockImplementation(() => [{ id: OWNER, name: OWNER, summary: '', folder: dir }]);
        const api = {
            version: 2,
            listActors,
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
    beforeEach(() => {
        fs.writeFileSync(boardPath, sampleText, 'utf-8');
        for (const f of leftovers()) { fs.rmSync(path.join(dir, f), { recursive: true, force: true }); }
        listActors.mockClear();
        refresh.mockClear();
    });
    afterAll(() => { fs.rmSync(root, { recursive: true, force: true }); });

    it.each([
        ['jarvis_createKanbanBoard', { boardName: 5 }],
        ['jarvis_updateKanbanItem', { itemId: 'x', changes: {} }],
        ['jarvis_addKanbanItem', { name: 5 }],
        ['jarvis_deleteKanbanItem', {}],
        ['jarvis_updateKanbanFields', { operation: 'nope', fieldName: 'f' }],
    ])('%s refuses a malformed call before resolving the owner', async (name, input) => {
        const result = await call(name, input, 'No Such Owner');
        expect(Object.keys(result)).toEqual(['error']);
        expect(String(result.error)).not.toMatch(/owner|actor/i);
        expect(listActors).not.toHaveBeenCalled();
        expect(read()).toBe(sampleText);
        expect(refresh).not.toHaveBeenCalled();
    });

    it.each(MUTATING)('%s refuses a missing ownerName and a non-string ownerName by name', async (name) => {
        const base: Record<string, unknown> = name === 'jarvis_updateKanbanItem' ? { itemId: 1, changes: {} }
            : name === 'jarvis_addKanbanItem' ? { name: 'n' }
                : name === 'jarvis_deleteKanbanItem' ? { itemId: 1 }
                    : name === 'jarvis_updateKanbanFields' ? { operation: 'removeField', fieldName: 'f' } : {};
        expect((await call(name, base, null)).error).toBe('Missing required parameter "ownerName".');
        expect((await call(name, base, 7 as never)).error).toBe('Invalid parameter "ownerName": expected string, got integer.');
        expect(listActors).not.toHaveBeenCalled();
    });

    it('a null input object is refused without throwing', async () => {
        const result = await handlers.get('jarvis_deleteKanbanItem')!({ input: null }, new vscode.CancellationTokenSource().token);
        expect(JSON.parse(result.content[0].value)).toEqual({ error: 'Tool input must be an object.' });
    });

    it('an unknown top-level key on updateKanbanItem is refused and nothing is written', async () => {
        const result = await call('jarvis_updateKanbanItem', { itemId: 1, changes: { notes: 'z' }, status: 'Done' });
        expect(String(result.error)).toContain('Unknown parameter "status"');
        expect(read()).toBe(sampleText);
    });

    it('an unknown top-level key on addKanbanItem is refused naming the key and writes nothing', async () => {
        const result = await call('jarvis_addKanbanItem', { name: 'n', priority: 'High' });
        expect(String(result.error)).toContain('priority');
        expect(read()).toBe(sampleText);
        expect(refresh).not.toHaveBeenCalled();
    });

    describe.each([
        ['name as an array', { name: ['a', 'b'] }],
        ['notes as an array', { notes: ['a'] }],
        ['an empty name', { name: '' }],
    ])('guard: updateKanbanItem with %s', (_label, changes) => {
        it('is refused with the finding, byte-identical, no temp file, no refresh, and the next call works', async () => {
            const result = await call('jarvis_updateKanbanItem', { itemId: 1, changes });
            expect(String(result.error)).toMatch(/^board would be invalid, nothing written: /);
            expect(read()).toBe(sampleText);
            expect(leftovers()).toEqual([]);
            expect(refresh).not.toHaveBeenCalled();
            const next = await call('jarvis_updateKanbanItem', { itemId: 1, changes: { notes: 'fine' } });
            expect(next.error).toBeUndefined();
            expect(read()).toContain('fine');
        });
    });

    it.each([
        ['an unknown fieldType', { operation: 'addField', fieldName: 'size', fieldType: 'bogus' }],
        ['an empty fieldName', { operation: 'addField', fieldName: '', fieldType: 'text' }],
        ['an option with an empty name', { operation: 'addField', fieldName: 'size', fieldType: 'single_select', options: [{ name: '' }] }],
    ])('guard: updateKanbanFields with %s is refused and the file is byte-identical', async (_l, input) => {
        const result = await call('jarvis_updateKanbanFields', input);
        expect(String(result.error)).toMatch(/nothing written|already|required|must/i);
        expect(read()).toBe(sampleText);
        expect(leftovers()).toEqual([]);
        expect(refresh).not.toHaveBeenCalled();
    });

    it('a refusal names the finding when the guard stops it', async () => {
        const result = await call('jarvis_updateKanbanFields', { operation: 'addField', fieldName: 'size', fieldType: 'bogus' });
        expect(String(result.error)).toMatch(/^board would be invalid, nothing written: .*type/);
    });

    it('a board with an existing error is still changed by a change that adds no new finding, and the repair works', async () => {
        boardWith(t => t.replace('status: Done', 'status: Nonexistent'));
        const before = read();
        const added = await call('jarvis_addKanbanItem', { name: 'Extra' });
        expect(added.error).toBeUndefined();
        expect(read()).toContain('Extra');
        const repaired = await call('jarvis_updateKanbanItem', { itemId: 3, changes: { status: 'Done' } });
        expect(repaired.error).toBeUndefined();
        expect(read()).not.toContain('Nonexistent');
        expect(read()).not.toBe(before);
    });

    it('a board that is already schema-invalid in an unrelated place still accepts a valid update', async () => {
        boardWith(t => t.replace('nextId: 5', 'nextId: 0'));
        const result = await call('jarvis_updateKanbanItem', { itemId: 2, changes: { notes: 'ok' } });
        expect(result.error).toBeUndefined();
        expect(read()).toContain('notes: ok');
    });

    it('a second, different error on an already invalid board is still refused', async () => {
        boardWith(t => t.replace('nextId: 5', 'nextId: 0'));
        const before = read();
        const result = await call('jarvis_updateKanbanItem', { itemId: 2, changes: { name: ['x'] } });
        expect(String(result.error)).toMatch(/^board would be invalid, nothing written/);
        expect(read()).toBe(before);
    });

    it('an unknown-field warning never blocks a change', async () => {
        boardWith(t => t.replace('priority: Low', 'priority: Low\n    stray: value'));
        const result = await call('jarvis_updateKanbanItem', { itemId: 3, changes: { notes: 'n' } });
        expect(result.error).toBeUndefined();
        expect(read()).toContain('stray: value');
    });

    it('writes a valid change with comments and formatting preserved', async () => {
        const commented = '# board header comment\n' + sampleText.replace('  - id: 2', '  # second item comment\n  - id: 2');
        fs.writeFileSync(boardPath, commented, 'utf-8');
        const result = await call('jarvis_updateKanbanItem', { itemId: 2, changes: { notes: 'hello' } });
        expect(result.error).toBeUndefined();
        const after = read();
        expect(after).toContain('# board header comment');
        expect(after).toContain('# second item comment');
        expect(after.replace(/ *notes: hello\r?\n/, '').replace(/\r\n/g, '\n')).toBe(commented.replace(/\r\n/g, '\n'));
    });

    it('a valid delete and a valid option add still work through the guard', async () => {
        expect((await call('jarvis_addKanbanItem', { name: 'Temp' })).error).toBeUndefined();
        expect((await call('jarvis_deleteKanbanItem', { itemId: 5 })).error).toBeUndefined();
        expect((await call('jarvis_updateKanbanFields', { operation: 'addOption', fieldName: 'priority', optionName: 'Urgent' })).error).toBeUndefined();
        expect(read()).toContain('Urgent');
        expect(read()).not.toContain('Temp');
    });

    it('parallel refused and valid calls on one board leave a consistent board and no temp file', async () => {
        const results = await Promise.all([
            ...Array.from({ length: 4 }, (_, i) => call('jarvis_addKanbanItem', { name: `Par ${i}` })),
            ...Array.from({ length: 4 }, () => call('jarvis_updateKanbanItem', { itemId: 1, changes: { name: ['bad'] } })),
            call('jarvis_updateKanbanItem', { itemId: 'x', changes: {} }),
        ]);
        expect(results.slice(0, 4).every(r => r.error === undefined)).toBe(true);
        expect(results.slice(4).every(r => typeof r.error === 'string')).toBe(true);
        const text = read();
        for (let i = 0; i < 4; i++) { expect(text).toContain(`Par ${i}`); }
        expect(text).toContain('name: First Task');
        expect(leftovers()).toEqual([]);
    });

    it('jarvis_createKanbanBoard still creates the skeleton and refuses a second create', async () => {
        const name = 'second';
        const first = await call('jarvis_createKanbanBoard', { boardName: name });
        expect(first.error).toBeUndefined();
        expect(fs.existsSync(path.join(dir, `${name}.kanban.yaml`))).toBe(true);
        const again = await call('jarvis_createKanbanBoard', { boardName: name });
        expect(typeof again.error).toBe('string');
    });
});
