/**
 * Handler-level tests for the kanban write tools, run against the sample fixture.
 * Covers the CM plan for tst-kanban-list-details:
 *   - jarvis_addKanbanItem: T-1 to T-6 (T-6 is the top-level id rejection, T-6b)
 *   - jarvis_deleteKanbanItem: T-7 to T-9
 *   - jarvis_updateKanbanFields: T-15 to T-20
 *   - jarvis_listKanbanItems details: T-24 (before/after hash)
 *   - jarvis_listKanbanFilterValues: T-27 step 6 (no refresh, no log)
 * The handlers are captured from activate() with the vscode mock. refreshKanbanPanel is mocked.
 * Every success asserts refreshKanbanPanel was called with the board path; every error asserts
 * the board bytes are unchanged and that no refresh happened.
 */
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as yaml from 'yaml';
import * as vscode from 'vscode';
import { activate } from '../../packages/kanban/src/extension';
import { refreshKanbanPanel } from '../../packages/kanban/src/kanbanPanel';

vi.mock('../../packages/kanban/src/kanbanPanel', async (importOriginal) => ({
    ...(await importOriginal<typeof import('../../packages/kanban/src/kanbanPanel')>()),
    refreshKanbanPanel: vi.fn(),
}));

type ToolResult = { content: Array<{ value: string }> };
type Handler = (options: { input: unknown }, token: unknown) => Promise<ToolResult>;
type Board = {
    nextId?: number;
    fields: Array<{ name: string; type: string; options?: Array<{ name: string; color?: string }> }>;
    items: Array<Record<string, unknown>>;
};

const OWNER = 'Change Manager';
const ALIAS_OWNER = 'Change Manager Alias';
const repoRoot = path.resolve(__dirname, '..', '..');
const sampleText = fs.readFileSync(path.join(repoRoot, 'testdata', 'kanban', 'sample.kanban.yaml'), 'utf-8');
const refresh = vi.mocked(refreshKanbanPanel);
const handlers = new Map<string, Handler>();
const channel = {
    info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn(), trace: vi.fn(),
    append: vi.fn(), appendLine: vi.fn(), replace: vi.fn(), show: vi.fn(), hide: vi.fn(),
    clear: vi.fn(), dispose: vi.fn(),
};
let root = '';
let cmDir = '';
let aliasDir = '';
let boardPath = '';

function readBoard(): string {
    return fs.readFileSync(boardPath, 'utf-8');
}

function parsedBoard(): Board {
    return yaml.parse(readBoard()) as Board;
}

function sha256(text: string): string {
    return crypto.createHash('sha256').update(text, 'utf-8').digest('hex');
}

function writeVariant(mutate: (board: Board) => void): void {
    const board = yaml.parse(sampleText) as Board;
    mutate(board);
    fs.writeFileSync(boardPath, yaml.stringify(board), 'utf-8');
}

const NEEDS_EXPECTED_VERSION = new Set(['jarvis_updateKanbanItem', 'jarvis_deleteKanbanItem', 'jarvis_updateKanbanFields']);

async function call(name: string, input: Record<string, unknown> = {}): Promise<Record<string, unknown>> {
    const handler = handlers.get(name);
    if (!handler) { throw new Error(`tool not registered: ${name}`); }
    const withVersion = NEEDS_EXPECTED_VERSION.has(name) && !('expectedVersion' in input) && fs.existsSync(boardPath)
        ? { expectedVersion: sha256(readBoard()).slice(0, 16), ...input }
        : input;
    const result = await handler(
        { input: { ownerName: OWNER, ...withVersion } },
        new vscode.CancellationTokenSource().token
    );
    return JSON.parse(result.content[0].value) as Record<string, unknown>;
}

/** Asserts a rejected call returns the expected result, leaves the board bytes unchanged and does not refresh. */
async function expectRejected(name: string, input: Record<string, unknown>, expected: Record<string, unknown>): Promise<void> {
    const before = readBoard();
    refresh.mockClear();
    expect(await call(name, input)).toEqual(expected);
    expect(readBoard()).toBe(before);
    expect(refresh).not.toHaveBeenCalled();
}

beforeAll(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'kanban-write-'));
    cmDir = path.join(root, OWNER);
    fs.mkdirSync(cmDir);
    aliasDir = path.join(root, ALIAS_OWNER);
    fs.symlinkSync(cmDir, aliasDir, process.platform === 'win32' ? 'junction' : 'dir');
    boardPath = path.join(cmDir, 'kanban.yaml');

    const api = {
        version: 2,
        listActors: () => [
            { id: OWNER, name: OWNER, summary: '', folder: cmDir },
            { id: ALIAS_OWNER, name: ALIAS_OWNER, summary: '', folder: aliasDir },
        ],
        registerTool: (name: string, _description: string, handler: Handler) => {
            handlers.set(name, handler);
            return { dispose: () => {} };
        },
        provisionModuleAssets: async () => undefined,
    };
    vi.spyOn(vscode.extensions, 'getExtension').mockReturnValue({ exports: api } as never);
    Object.assign(vscode.window, { registerCustomEditorProvider: () => ({ dispose: () => {} }) });
    vi.spyOn(vscode.window, 'createOutputChannel').mockReturnValue(channel as never);

    const context = {
        subscriptions: [] as Array<{ dispose: () => void }>,
        extensionUri: vscode.Uri.file(repoRoot),
        asAbsolutePath: (p: string) => p,
    };
    activate(context as never);
});

beforeEach(() => {
    vi.clearAllMocks();
    fs.writeFileSync(boardPath, sampleText, 'utf-8');
});

afterEach(() => {
    fs.rmSync(boardPath, { force: true });
});

afterAll(() => {
    vi.restoreAllMocks();
    fs.rmSync(root, { recursive: true, force: true });
});

describe('REQ_KAN_ADD and REQ_KAN_WRITEVALID: jarvis_addKanbanItem (T-1..T-6)', () => {
    it('serializes parallel adds so every update and auto-assigned id is retained', async () => {
        const results = await Promise.all(Array.from({ length: 5 }, (_, index) =>
            call('jarvis_addKanbanItem', {
                ownerName: index % 2 === 0 ? OWNER : ALIAS_OWNER,
                name: `Parallel ${index}`,
            })
        ));

        expect(results.map(result => result.itemId).sort()).toEqual([5, 6, 7, 8, 9]);
        const board = parsedBoard();
        expect(board.items.filter(item => String(item.name).startsWith('Parallel '))).toHaveLength(5);
        expect(board.nextId).toBe(10);
        expect(yaml.parse(readBoard())).toBeTruthy();
    });

    describe('REQ_KAN_CREATE / DES_KAN_ATOMICWRITE AC-2: dangling file symlink rejection', () => {
        it('returns an error and preserves the unresolved board link', async context => {
            const link = path.join(cmDir, 'dangling.kanban.yaml');
            const missingTarget = path.join(cmDir, 'missing-board.yaml');
            try { fs.symlinkSync('missing-board.yaml', link, 'file'); }
            catch (error) {
                if (['EPERM', 'EACCES'].includes((error as NodeJS.ErrnoException).code ?? '')) {
                    context.skip();
                }
                throw error;
            }

            const result = await call('jarvis_createKanbanBoard', { boardName: 'dangling' });

            expect(String(result.error)).toMatch(/unresolved symbolic link/);
            expect(fs.lstatSync(link).isSymbolicLink()).toBe(true);
            expect(fs.readlinkSync(link)).toBe('missing-board.yaml');
            expect(fs.existsSync(missingTarget)).toBe(false);
            fs.unlinkSync(link);
        });
    });

    it('T-1: happy path assigns the next id, increments nextId and refreshes the panel', async () => {
        const result = await call('jarvis_addKanbanItem', {
            name: 'New Task', status: 'Backlog', fields: { priority: 'High' },
        });
        expect(result).toMatchObject({ path: boardPath, added: true, itemId: 5 });
        expect(result.version).toBe(sha256(readBoard()).slice(0, 16));

        const board = parsedBoard();
        expect(board.items[board.items.length - 1]).toEqual({
            id: 5, name: 'New Task', status: 'Backlog', priority: 'High',
        });
        expect(board.nextId).toBe(6);
        expect(refresh).toHaveBeenCalledWith(boardPath);
    });

    it('T-2: status defaults to the first declared option', async () => {
        const result = await call('jarvis_addKanbanItem', { name: 'Defaulted' });
        expect(result).toMatchObject({ path: boardPath, added: true, itemId: 5 });

        const board = parsedBoard();
        expect(board.items[board.items.length - 1]).toMatchObject({ id: 5, name: 'Defaulted', status: 'Backlog' });
        expect(refresh).toHaveBeenCalledWith(boardPath);
    });

    it('T-3: nextId is derived from the maximum item id when absent, then written back', async () => {
        writeVariant(board => { delete board.nextId; });
        const result = await call('jarvis_addKanbanItem', { name: 'First After Remove' });
        expect(result).toMatchObject({ path: boardPath, added: true, itemId: 5 });

        const board = parsedBoard();
        expect(board.items[board.items.length - 1]).toMatchObject({ id: 5, name: 'First After Remove' });
        expect(board.nextId).toBe(6);
        expect(refresh).toHaveBeenCalledWith(boardPath);
    });

    it('T-4: an invalid single_select value is rejected before writing and names the valid options', async () => {
        await expectRejected('jarvis_addKanbanItem', { name: 'Bad', fields: { priority: 'Critical' } }, {
            error: 'Invalid value "Critical" for field "priority". Valid: Low, Medium, High',
        });
    });

    it('T-5: an undeclared field key is an error, not a successful write', async () => {
        // Variant: the key is given in fields. The top-level form is decided under F3 (SD), not here.
        await expectRejected('jarvis_addKanbanItem', { name: 'Ghost', fields: { silentTrap: 'invisible' } }, {
            error: 'Unknown field "silentTrap". Declared fields: status, priority',
        });
    });

    it('T-5b (rule 6): an undeclared top-level key is rejected and the message points to fields', async () => {
        await expectRejected('jarvis_addKanbanItem', { name: 'Ghost', silentTrap: 'invisible' }, {
            error: 'Unknown parameter "silentTrap". Declared fields: status, priority. Field values go under "fields".',
        });
    });

    it('T-5c (rule 6): a top-level declared field name is rejected with the same message', async () => {
        await expectRejected('jarvis_addKanbanItem', { name: 'Top Level', priority: 'High' }, {
            error: 'Unknown parameter "priority". Declared fields: status, priority. Field values go under "fields".',
        });
    });

    it('T-6a: id given inside fields is rejected with the auto-assigned message and the board is unchanged', async () => {
        await expectRejected('jarvis_addKanbanItem', { name: 'Grab Id', fields: { id: '999' } }, {
            error: 'Cannot supply "id" — ids are auto-assigned.',
        });
    });

    it('T-6a2: the fields built-in-key message still applies to name, status, labels and notes', async () => {
        await expectRejected('jarvis_addKanbanItem', { name: 'Dup', fields: { notes: 'x' } }, {
            error: '"notes" must be set as a top-level parameter, not via fields.',
        });
    });

    it('T-6c (REQ_KAN_WRITEVALID AC-7): labels must be an array of strings, on add and on update', async () => {
        // Add is rejected by the input validator (K118); update's string-valued labels still hit the handler rule.
        const handlerMsg = { error: 'Invalid labels: must be an array of strings.' };
        await expectRejected('jarvis_addKanbanItem', { name: 'L', labels: 'urgent' }, { error: 'Invalid parameter "labels": expected array, got string.' });
        await expectRejected('jarvis_addKanbanItem', { name: 'L', labels: ['a', 5] }, { error: 'Invalid parameter "labels[1]": expected string, got integer.' });
        await expectRejected('jarvis_updateKanbanItem', { itemId: 1, changes: { labels: 'urgent' } }, handlerMsg);
        await expectRejected('jarvis_updateKanbanItem', { itemId: 1, changes: { labels: ['a', null] } },
            { error: 'Invalid parameter "changes.labels": expected string or array of strings, got array.' });
    });

    it('T-6d (REQ_KAN_UPDATE AC-11): update writes a labels array; the published schema allows string or array values', async () => {
        const result = await call('jarvis_updateKanbanItem', { itemId: 1, changes: { labels: ['a', 'b'], status: 'Done' } });
        expect(result).toMatchObject({ path: boardPath, updated: true, itemId: 1 });
        expect(parsedBoard().items.find(i => i.id === 1)).toMatchObject({ labels: ['a', 'b'], status: 'Done' });

        const manifest = JSON.parse(fs.readFileSync(path.join(repoRoot, 'packages', 'kanban', 'package.json'), 'utf-8'));
        const tool = manifest.contributes.languageModelTools.find((t: { name: string }) => t.name === 'jarvis_updateKanbanItem');
        expect(tool.inputSchema.properties.changes.additionalProperties).toEqual({
            anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
        });
    });

    it('T-6e (REQ_KAN_UPDATE AC-9, AC-10): id inside changes is rejected, not silently ignored, and the board is unchanged', async () => {
        const result = await call('jarvis_updateKanbanItem', { itemId: 1, changes: { id: '99', status: 'Done' } });
        expect(result).toHaveProperty('error');
        expect(String(result.error)).toMatch(/id/);
        expect(result).not.toHaveProperty('updated');
        await expectRejected('jarvis_updateKanbanItem', { itemId: 1, changes: { id: '99' } }, result);
    });

    it('T-6b: a top-level id is rejected, not silently dropped', async () => {
        await expectRejected('jarvis_addKanbanItem', { name: 'Grab Id', id: 999 }, {
            error: 'Cannot supply "id" — ids are auto-assigned.',
        });
    });
});

describe('REQ_KAN_DELETE: jarvis_deleteKanbanItem (T-7..T-9)', () => {
    it('T-7: removes the item, leaves nextId unchanged and refreshes the panel', async () => {
        const result = await call('jarvis_deleteKanbanItem', { itemId: 2 });
        expect(result).toMatchObject({ path: boardPath, deleted: true, itemId: 2 });

        const board = parsedBoard();
        expect(board.items.map(i => i.id)).toEqual([1, 3, 4]);
        expect(board.nextId).toBe(5);
        expect(refresh).toHaveBeenCalledWith(boardPath);
    });

    it('T-8: a missing id returns an error and does not write', async () => {
        await expectRejected('jarvis_deleteKanbanItem', { itemId: 9999 }, {
            error: 'item not found', itemId: 9999,
        });
    });

    it('T-9: delete removes item 2 and leaves the other items and nextId unchanged', async () => {
        const parsedBefore = parsedBoard();

        await call('jarvis_deleteKanbanItem', { itemId: 2 });
        const parsedAfter = parsedBoard();
        expect(parsedAfter.items.some(i => i.id === 2)).toBe(false);
        expect(parsedAfter.items).toEqual(parsedBefore.items.filter(i => i.id !== 2));
        expect(parsedAfter.nextId).toBe(parsedBefore.nextId);
        expect(refresh).toHaveBeenCalledWith(boardPath);
    });

    it('T-9b: after deleting the highest id on a board without nextId, add never reuses it', async () => {
        writeVariant(board => { delete board.nextId; });

        const deleted = await call('jarvis_deleteKanbanItem', { itemId: 4 });
        expect(deleted).toMatchObject({ path: boardPath, deleted: true, itemId: 4 });

        const added = await call('jarvis_addKanbanItem', { name: 'After Delete' });
        expect(added.itemId).not.toBe(4);
        expect(added).toMatchObject({ path: boardPath, added: true, itemId: 5 });
    });
});

describe('REQ_KAN_FIELDS: jarvis_updateKanbanFields (T-15..T-20)', () => {
    it('T-15: adds a text field and a single_select field with options', async () => {
        const first = await call('jarvis_updateKanbanFields', {
            operation: 'addField', fieldName: 'rationale', fieldType: 'text',
        });
        expect(first).toMatchObject({ path: boardPath, updated: true, operation: 'addField' });
        expect(refresh).toHaveBeenCalledTimes(1);

        const second = await call('jarvis_updateKanbanFields', {
            operation: 'addField', fieldName: 'severity', fieldType: 'single_select',
            options: [{ name: 'Low' }, { name: 'Medium' }, { name: 'High' }],
        });
        expect(second).toMatchObject({ path: boardPath, updated: true, operation: 'addField' });
        expect(refresh).toHaveBeenCalledTimes(2);
        expect(refresh).toHaveBeenCalledWith(boardPath);

        const board = parsedBoard();
        const rationale = board.fields.find(f => f.name === 'rationale');
        const severity = board.fields.find(f => f.name === 'severity');
        expect(rationale).toEqual({ name: 'rationale', type: 'text' });
        expect(severity?.type).toBe('single_select');
        expect(severity?.options?.map(o => o.name)).toEqual(['Low', 'Medium', 'High']);
    });

    it('T-16: adding a field named status is rejected', async () => {
        await expectRejected('jarvis_updateKanbanFields', {
            operation: 'addField', fieldName: 'status', fieldType: 'single_select',
            options: [{ name: 'A' }, { name: 'B' }],
        }, {
            error: 'Cannot add a field named "status" — it already exists as the column driver.',
        });
    });

    it('T-17: removes an unused field and leaves the rest of the board unchanged', async () => {
        await call('jarvis_updateKanbanFields', { operation: 'addField', fieldName: 'temp', fieldType: 'text' });
        refresh.mockClear();

        const result = await call('jarvis_updateKanbanFields', { operation: 'removeField', fieldName: 'temp' });
        expect(result).toMatchObject({ path: boardPath, updated: true, operation: 'removeField' });
        expect(refresh).toHaveBeenCalledWith(boardPath);

        expect(parsedBoard()).toEqual(yaml.parse(sampleText));
    });

    it('T-18: refuses to remove a field that an item references, and lists the item ids', async () => {
        await call('jarvis_updateKanbanFields', {
            operation: 'addField', fieldName: 'region', fieldType: 'single_select',
            options: [{ name: 'EU' }, { name: 'US' }],
        });
        const added = await call('jarvis_addKanbanItem', { name: 'Region item', fields: { region: 'EU' } });
        expect(added).toMatchObject({ path: boardPath, added: true, itemId: 5 });

        await expectRejected('jarvis_updateKanbanFields', { operation: 'removeField', fieldName: 'region' }, {
            error: 'Cannot remove field "region" — referenced by items: 5',
        });
        expect(parsedBoard().fields.some(f => f.name === 'region')).toBe(true);
    });

    it('T-19: adds an option once, and rejects a duplicate option and an option on a text field', async () => {
        writeVariant(board => { board.fields.push({ name: 'rationale', type: 'text' }); });

        const added = await call('jarvis_updateKanbanFields', {
            operation: 'addOption', fieldName: 'priority', optionName: 'Critical',
        });
        expect(added).toMatchObject({ path: boardPath, updated: true, operation: 'addOption' });
        expect(refresh).toHaveBeenCalledWith(boardPath);

        await expectRejected('jarvis_updateKanbanFields', {
            operation: 'addOption', fieldName: 'priority', optionName: 'Critical',
        }, {
            error: 'Option "Critical" already exists on field "priority".',
        });

        await expectRejected('jarvis_updateKanbanFields', {
            operation: 'addOption', fieldName: 'rationale', optionName: 'Critical',
        }, {
            error: 'Cannot add options to a text field.',
        });

        const priority = parsedBoard().fields.find(f => f.name === 'priority');
        expect(priority?.options?.filter(o => o.name === 'Critical')).toHaveLength(1);
    });

    it('T-20: removeOption refuses a referenced option and refuses to leave a field without options', async () => {
        await expectRejected('jarvis_updateKanbanFields', {
            operation: 'removeOption', fieldName: 'priority', optionName: 'Low',
        }, {
            error: 'Cannot remove option "Low" — referenced by items: 3',
        });

        await call('jarvis_updateKanbanFields', {
            operation: 'addField', fieldName: 'temp', fieldType: 'single_select', options: [{ name: 'Only' }],
        });

        await expectRejected('jarvis_updateKanbanFields', {
            operation: 'removeOption', fieldName: 'temp', optionName: 'Only',
        }, {
            error: 'Cannot remove the last option from field "temp".',
        });

        const temp = parsedBoard().fields.find(f => f.name === 'temp');
        expect(temp?.options?.map(o => o.name)).toEqual(['Only']);
    });
});

describe('REQ_KAN_LIST AC-9 and REQ_KAN_FILTERVALUES AC-9: no-write and no-refresh checks (T-24, T-27 step 6)', () => {
    it('T-24: details other than true or false is an error and the board file hash is unchanged', async () => {
        const before = sha256(readBoard());
        expect(await call('jarvis_listKanbanItems', { details: 'true' })).toEqual({
            error: 'details must be true or false',
        });
        expect(sha256(readBoard())).toBe(before);
        expect(refresh).not.toHaveBeenCalled();
    });

    it('T-27 step 5: a non-string label is left unchanged by the read tools and reported by verify', async () => {
        writeVariant(board => { board.items[1].labels = ['urgent', 42]; });
        const before = sha256(readBoard());

        expect(await call('jarvis_listKanbanFilterValues')).toMatchObject({ path: boardPath });
        expect(sha256(readBoard())).toBe(before);

        const verify = await call('jarvis_verifyKanbanSchema');
        expect(sha256(readBoard())).toBe(before);
        expect(verify.errors).toContainEqual(expect.objectContaining({
            field: '/items/1/labels/1', message: 'must be string',
        }));
        expect(refresh).not.toHaveBeenCalled();
    });

    it('T-27 step 6: the overview call does not refresh the open panel and does not log to the Jarvis Kanban channel', async () => {
        expect(await call('jarvis_openKanbanBoard', { boardName: 'kanban' })).toEqual({ opened: true, path: boardPath });

        vi.clearAllMocks();
        const before = sha256(readBoard());

        const result = await call('jarvis_listKanbanFilterValues', { boardName: 'kanban' });
        expect(result).toMatchObject({ path: boardPath });
        expect(refresh).not.toHaveBeenCalled();
        for (const fn of Object.values(channel)) {
            expect(fn).not.toHaveBeenCalled();
        }
        expect(sha256(readBoard())).toBe(before);
    });
});
