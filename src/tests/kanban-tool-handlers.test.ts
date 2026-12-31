/**
 * Handler-level scenarios for jarvis_listKanbanItems, jarvis_listKanbanFilterValues and the verify tool
 * (kanban-list-details). The existing kanban tests call the pure module or assert source text; this file
 * drives the real tool handlers of packages/kanban/src/extension.ts with a fake core API and temp boards.
 *
 * Expectations come from the specifications (DES_KAN_LIST, DES_KAN_FILTERVALUES, REQ_KAN_LIST AC-9,
 * REQ_KAN_FILTERVALUES AC-1..AC-8) and from the protocol cases T-27 steps 4 and 5, not from observed output.
 * It runs against a fake host: it shows what the handlers do with the inputs they receive, not what
 * VS Code passes to them (protocol cases T-22..T-27 stay NOT RUN until run in the Development Host).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import * as crypto from 'crypto';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { activate } from '../../packages/kanban/src/extension';

type Handler = (options: { input: unknown }, token: unknown) => Promise<{ content: Array<{ value: string }> }>;
type Json = Record<string, unknown> & { items?: Array<Record<string, unknown>>; statuses?: unknown; labels?: unknown; errors?: Array<{ message: string }> };

const handlers = new Map<string, Handler>();
const actors: Array<{ name: string; folder?: string }> = [];
const kanbanPackage = path.resolve(__dirname, '../../packages/kanban');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'kanban-handlers-'));
const sample = fs.readFileSync(path.resolve(__dirname, '../../testdata/kanban/sample.kanban.yaml'), 'utf8').replace(/\r\n/g, '\n');

function writeBoard(owner: string, text: string, fileName = 'kanban.yaml'): string {
    const folder = path.join(tmp, owner);
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, fileName), text, 'utf8');
    if (!actors.some(a => a.name === owner)) { actors.push({ name: owner, folder }); }
    return path.join(folder, fileName);
}

function sha256(file: string): string {
    return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

async function call(tool: string, input: Record<string, unknown>): Promise<Json> {
    const handler = handlers.get(tool);
    if (!handler) { throw new Error(`tool not registered: ${tool}`); }
    const result = await handler({ input }, {});
    return JSON.parse(result.content[0].value) as Json;
}

/** A text replacement that silently changes nothing would make a scenario pass for the wrong reason. */
function replaceOnce(text: string, from: string | RegExp, to: string): string {
    const out = text.replace(from, to);
    expect(out, `replacement did not change the board: ${String(from)}`).not.toBe(text);
    return out;
}

const SAMPLE_STATUSES = [{ name: 'Backlog', count: 2 }, { name: 'In Progress', count: 1 }, { name: 'Done', count: 1 }];

beforeAll(() => {
    const api = {
        version: 2,
        listActors: () => actors,
        markActor: () => undefined,
        provisionModuleAssets: async () => undefined,
        registerTool: (name: string, _description: string, handler: Handler) => { handlers.set(name, handler); return { dispose() { /* nothing */ } }; },
    };
    Object.assign(vscode.extensions, { getExtension: () => ({ exports: api }) });
    Object.assign(vscode.workspace, { getConfiguration: () => ({ get: (_key: string, fallback: unknown) => fallback }) });
    Object.assign(vscode.window, { registerCustomEditorProvider: () => ({ dispose() { /* nothing */ } }) });
    activate({
        subscriptions: [],
        extensionUri: vscode.Uri.file(kanbanPackage),
        asAbsolutePath: (p: string) => path.join(kanbanPackage, p),
    } as unknown as vscode.ExtensionContext);
});

afterAll(() => {
    fs.rmSync(tmp, { recursive: true, force: true });
});

describe('jarvis_listKanbanItems: the real handler (DES_KAN_LIST, REQ_KAN_LIST AC-9, AC-10)', () => {
    it('default list: { path, count, items }, each item exactly id, name, status, labels; no notes', async () => {
        const file = writeBoard('Alpha', sample);
        const r = await call('jarvis_listKanbanItems', { ownerName: 'Alpha' });
        expect(Object.keys(r).sort()).toEqual(['count', 'items', 'path', 'version']);
        expect(r.path).toBe(file);
        expect(r.count).toBe(4);
        for (const item of r.items ?? []) { expect(Object.keys(item).sort()).toEqual(['id', 'labels', 'name', 'status']); }
        expect(JSON.stringify(r)).not.toContain('very long note');
        expect(r.items?.[1].labels).toEqual([]);
    });

    it('details true: full items with notes and declared-field values, same keys and count; false equals the default', async () => {
        const full = await call('jarvis_listKanbanItems', { ownerName: 'Alpha', details: true });
        expect(Object.keys(full).sort()).toEqual(['count', 'items', 'path', 'version']);
        expect(full.count).toBe(4);
        expect(full.items?.[0].notes).toContain('very long note');
        expect(full.items?.[0].priority).toBe('High');
        expect(full.items?.[1].labels).toEqual([]);
        expect(await call('jarvis_listKanbanItems', { ownerName: 'Alpha', details: false })).toEqual(await call('jarvis_listKanbanItems', { ownerName: 'Alpha' }));
    });

    it('filters give the same matches with and without details (REQ_KAN_LIST AC-10)', async () => {
        const compact = await call('jarvis_listKanbanItems', { ownerName: 'Alpha', status: 'Backlog', labels: ['urgent'] });
        const full = await call('jarvis_listKanbanItems', { ownerName: 'Alpha', status: 'Backlog', labels: ['urgent'], details: true });
        expect(compact.count).toBe(2);
        expect(full.count).toBe(2);
        expect(compact.items?.map(i => i.id)).toEqual(full.items?.map(i => i.id));
        expect(await call('jarvis_listKanbanItems', { ownerName: 'Alpha', status: 'Done', labels: ['urgent'], details: true })).toMatchObject({ count: 0, items: [] });
    });

    it('an invalid details value is the error with no items, and is refused before the owner is resolved', async () => {
        for (const bad of ['true', 'yes', 1, 0, null, {}, []]) {
            expect(await call('jarvis_listKanbanItems', { ownerName: 'Alpha', details: bad })).toEqual({ error: 'details must be true or false' });
        }
        expect(await call('jarvis_listKanbanItems', { ownerName: 'Nobody', details: 'true' })).toEqual({ error: 'details must be true or false' });
        expect(await call('jarvis_listKanbanItems', { details: 'x' })).toEqual({ error: 'details must be true or false' });
    });

    it('owner, board and status errors are the unchanged ones', async () => {
        expect((await call('jarvis_listKanbanItems', { ownerName: 'Alpha', status: 'Nope' })).error).toBe('Unknown status "Nope". Valid: Backlog, In Progress, Done');
        expect(await call('jarvis_listKanbanItems', {})).toEqual({ error: 'ownerName required' });
        expect(await call('jarvis_listKanbanItems', { ownerName: 'Nobody' })).toEqual({ error: 'actor unknown' });
        fs.mkdirSync(path.join(tmp, 'NoBoard'), { recursive: true });
        actors.push({ name: 'NoBoard', folder: path.join(tmp, 'NoBoard') });
        expect(await call('jarvis_listKanbanItems', { ownerName: 'NoBoard' })).toEqual({ error: 'board not found' });
        writeBoard('Broken', 'title: [unclosed\n  - : :');
        expect((await call('jarvis_listKanbanItems', { ownerName: 'Broken' })).error).toMatch(/^YAML parse error/);
    });
});

describe('jarvis_listKanbanFilterValues: the real handler (DES_KAN_FILTERVALUES AC-1..AC-9)', () => {
    it('sample board: declared order with counts, labels once, no card content', async () => {
        const file = writeBoard('Sample', sample);
        const r = await call('jarvis_listKanbanFilterValues', { ownerName: 'Sample' });
        expect(Object.keys(r).sort()).toEqual(['fields', 'labels', 'path', 'statuses', 'version']);
        expect(r.path).toBe(file);
        expect(r.statuses).toEqual(SAMPLE_STATUSES);
        expect(r.labels).toEqual([{ name: 'urgent', count: 2 }]);
        expect(JSON.stringify(r)).not.toMatch(/First Task|very long note|"id"/);
    });

    it('AC-8 (statuses): a card whose status is not a declared option is not counted; an empty declared column is listed with 0', async () => {
        const board = [
            'title: V', 'fields:', '  - name: status', '    type: single_select', '    options:',
            '      - name: Todo', '      - name: Review', '      - name: Done',
            'items:',
            '  - { id: 1, name: a, status: Todo }',
            '  - { id: 2, name: b, status: Ghost }',
            '  - { id: 3, name: c, status: Done }',
        ].join('\n');
        writeBoard('Columns', board);
        const r = await call('jarvis_listKanbanFilterValues', { ownerName: 'Columns' });
        expect(r.statuses).toEqual([{ name: 'Todo', count: 1 }, { name: 'Review', count: 0 }, { name: 'Done', count: 1 }]);
        expect(JSON.stringify(r)).not.toContain('Ghost');
    });

    it('AC-8 (labels), T-27 step 4 as written by the Test Designer: item 4 undeclared Archived plus label ghostlabel', async () => {
        const variant = replaceOnce(
            replaceOnce(sample, 'name: Another Urgent\n    status: Backlog', 'name: Another Urgent\n    status: Archived'),
            /(name: Another Urgent\n {4}status: Archived\n {4}priority: High\n {4}labels:\n {6}- urgent)/, '$1\n      - ghostlabel');
        const file = writeBoard('Step4', variant);
        const before = sha256(file);
        const r = await call('jarvis_listKanbanFilterValues', { ownerName: 'Step4', boardName: 'kanban' });
        expect(r.statuses).toEqual([{ name: 'Backlog', count: 1 }, { name: 'In Progress', count: 1 }, { name: 'Done', count: 1 }]);
        expect(r.labels).toEqual([{ name: 'urgent', count: 1 }]);
        expect(JSON.stringify(r)).not.toContain('ghostlabel');
        const verify = await call('jarvis_verifyKanbanSchema', { ownerName: 'Step4', boardName: 'kanban' });
        expect(verify.errors?.map(e => e.message)).toContain('Value "Archived" is not a defined status option.');
        expect(sha256(file)).toBe(before);
    });

    it('AC-8 (labels): a label carried only by an undeclared-status card does not appear; shared labels count the declared cards only', async () => {
        writeBoard('OnlyUndeclared', [
            'title: T', 'fields:', '  - name: status', '    type: single_select', '    options:', '      - name: Backlog', '      - name: Done',
            'items:',
            '  - { id: 1, name: a, status: Backlog, labels: [urgent] }',
            '  - { id: 2, name: b, status: Archived, labels: [urgent, only-on-undeclared] }',
        ].join('\n'));
        const r = await call('jarvis_listKanbanFilterValues', { ownerName: 'OnlyUndeclared' });
        expect(r.statuses).toEqual([{ name: 'Backlog', count: 1 }, { name: 'Done', count: 0 }]);
        expect(r.labels).toEqual([{ name: 'urgent', count: 1 }]);
        // the list tool is not changed by this rule: it still returns the card
        expect((await call('jarvis_listKanbanItems', { ownerName: 'OnlyUndeclared', labels: ['only-on-undeclared'] })).count).toBe(1);
    });

    it('AC-8 (labels): a card with no status, a non-string status or an undeclared status counts no labels', async () => {
        writeBoard('NoneDeclared', [
            'title: T', 'fields:', '  - name: status', '    type: single_select', '    options:', '      - name: A',
            'items:',
            '  - { id: 1, name: a, status: X, labels: [l1] }',
            '  - { id: 2, name: b, labels: [l2] }',
            '  - { id: 3, name: c, status: 5, labels: [l3] }',
        ].join('\n'));
        expect(await call('jarvis_listKanbanFilterValues', { ownerName: 'NoneDeclared' })).toMatchObject({ statuses: [{ name: 'A', count: 0 }], labels: [] });
    });

    it('AC-5/AC-6/AC-8: exact names, once per card, code-point order, non-string entries ignored; only declared-status cards count', async () => {
        writeBoard('Variant', [
            'title: V', 'fields:', '  - name: status', '    type: single_select', '    options:',
            '      - name: Todo', '      - name: Review', '      - name: Done',
            'items:',
            '  - { id: 1, name: a, status: Todo, labels: [Urgent, urgent, urgent, "b c", "\\U0001F600", "\\uFF5E"] }',
            '  - { id: 2, name: b, status: Todo, labels: [urgent, 42, null] }',
            '  - { id: 3, name: c, status: Ghost, labels: [urgent] }',
            '  - { id: 4, name: d, status: Done, labels: not-a-list }',
            '  - { id: 5, name: e, status: Done }',
        ].join('\n'), 'sprint.kanban.yaml');
        const r = await call('jarvis_listKanbanFilterValues', { ownerName: 'Variant', boardName: 'sprint' });
        expect(r.labels).toEqual([
            { name: 'Urgent', count: 1 }, { name: 'b c', count: 1 }, { name: 'urgent', count: 2 },
            { name: '\uFF5E', count: 1 }, { name: '\u{1F600}', count: 1 },
        ]);
        // a name copied from the result is accepted by the list filter (REQ_KAN_FILTERVALUES AC-5)
        expect((await call('jarvis_listKanbanItems', { ownerName: 'Variant', boardName: 'sprint.kanban.yaml', labels: ['Urgent'] })).count).toBe(1);
    });

    it('T-27 step 5 as written by the Test Designer: labels [urgent, 42] on item 2; the non-string entry is reported by verify and not counted', async () => {
        const variant = replaceOnce(sample, 'name: Second Task\n    status: In Progress\n    priority: Medium', 'name: Second Task\n    status: In Progress\n    priority: Medium\n    labels: [urgent, 42]');
        writeBoard('Step5', variant);
        expect((await call('jarvis_listKanbanFilterValues', { ownerName: 'Step5' })).labels).toEqual([{ name: 'urgent', count: 3 }]);
        const verify = await call('jarvis_verifyKanbanSchema', { ownerName: 'Step5' });
        expect(verify.errors?.some(e => /must be string/.test(e.message))).toBe(true);
    });

    it('a scalar labels value is ignored by the overview and reported by verify', async () => {
        const variant = replaceOnce(sample, 'name: Third Task\n    status: Done\n    priority: Low', 'name: Third Task\n    status: Done\n    priority: Low\n    labels: malformed');
        writeBoard('Scalar', variant);
        expect((await call('jarvis_listKanbanFilterValues', { ownerName: 'Scalar' })).labels).toEqual([{ name: 'urgent', count: 2 }]);
        expect(((await call('jarvis_verifyKanbanSchema', { ownerName: 'Scalar' })).errors ?? []).length).toBeGreaterThanOrEqual(1);
    });

    it('error cases: no status field, owner, board, parse; an empty board is not an error', async () => {
        writeBoard('NoStatus', 'title: X\nfields:\n  - name: priority\n    type: single_select\n    options:\n      - name: Low\nitems: []\n');
        expect(await call('jarvis_listKanbanFilterValues', { ownerName: 'NoStatus' })).toEqual({ error: 'board has no status field' });
        expect(await call('jarvis_listKanbanFilterValues', {})).toEqual({ error: 'ownerName required' });
        expect(await call('jarvis_listKanbanFilterValues', { ownerName: 'Nobody' })).toEqual({ error: 'actor unknown' });
        expect(await call('jarvis_listKanbanFilterValues', { ownerName: 'NoBoard' })).toEqual({ error: 'board not found' });
        expect(await call('jarvis_listKanbanFilterValues', { ownerName: 'Sample', boardName: 'no-such-board' })).toEqual({ error: 'board not found' });
        expect((await call('jarvis_listKanbanFilterValues', { ownerName: 'Broken' })).error).toMatch(/^YAML parse error/);
        writeBoard('Empty', 'title: Y\nfields:\n  - name: status\n    type: single_select\n    options:\n      - name: A\n      - name: B\nitems: []\n');
        expect(await call('jarvis_listKanbanFilterValues', { ownerName: 'Empty' })).toMatchObject({ statuses: [{ name: 'A', count: 0 }, { name: 'B', count: 0 }], labels: [] });
        expect(await call('jarvis_listKanbanItems', { ownerName: 'Empty', details: true })).toMatchObject({ count: 0, items: [] });
    });

    it('read-only (DES_KAN_FILTERVALUES AC-9, DES_KAN_LIST AC-6): no call changes or adds a file', async () => {
        const file = writeBoard('ReadOnly', sample);
        const before = sha256(file);
        await call('jarvis_listKanbanItems', { ownerName: 'ReadOnly', details: true });
        await call('jarvis_listKanbanItems', { ownerName: 'ReadOnly', status: 'Done' });
        await call('jarvis_listKanbanFilterValues', { ownerName: 'ReadOnly' });
        expect(sha256(file)).toBe(before);
        expect(fs.readFileSync(file, 'utf8')).toBe(sample);
        expect(fs.readdirSync(path.dirname(file))).toEqual(['kanban.yaml']);
    });
});

describe('kanban-tool-validation: non-string labels in list projection (REQ_KAN_LIST AC-11, DES_KAN_LIST AC-12)', () => {
    const board = 'title: L\nfields:\n  - name: status\n    type: single_select\n    options:\n      - name: A\nitems:\n'
        + '  - id: 1\n    name: Mixed\n    status: A\n    labels:\n      - urgent\n      - 5\n      - ~\n      - {k: v}\n      - later\n'
        + '  - id: 2\n    name: Scalar\n    status: A\n    labels: urgent\n';

    it('both shapes return only the string entries in stored order, and filter-values counts the same set', async () => {
        writeBoard('Mixed', board);
        const compact = await call('jarvis_listKanbanItems', { ownerName: 'Mixed' });
        const full = await call('jarvis_listKanbanItems', { ownerName: 'Mixed', details: true });
        expect(compact.items?.[0].labels).toEqual(['urgent', 'later']);
        expect(full.items?.[0].labels).toEqual(['urgent', 'later']);
        expect(compact.items?.[1].labels).toEqual([]);
        expect((await call('jarvis_listKanbanFilterValues', { ownerName: 'Mixed' })).labels)
            .toEqual([{ name: 'later', count: 1 }, { name: 'urgent', count: 1 }]);
        expect((await call('jarvis_listKanbanItems', { ownerName: 'Mixed', labels: ['later'] })).count).toBe(1);
    });
});

describe('kanban-tool-validation: owner resolution through the real handler (K62, REQ_KAN_CREATE AC-3, AC-4)', () => {
    it('missing or empty ownerName, unknown name and an ambiguous name are all refused; one match resolves', async () => {
        writeBoard('Solo', sample);
        actors.push({ name: 'Twin', folder: path.join(tmp, 'Twin1') }, { name: 'Twin', folder: path.join(tmp, 'Twin2') });
        expect(await call('jarvis_listKanbanItems', {})).toEqual({ error: 'ownerName required' });
        expect(await call('jarvis_listKanbanItems', { ownerName: '' })).toEqual({ error: 'ownerName required' });
        expect(await call('jarvis_listKanbanItems', { ownerName: 'No Such Actor' })).toEqual({ error: 'actor unknown' });
        expect(await call('jarvis_listKanbanItems', { ownerName: 'Twin' })).toEqual({ error: 'actor unknown' });
        expect((await call('jarvis_listKanbanItems', { ownerName: 'Solo' })).count).toBe(4);
    });
});

describe('kanban-swimlanes-and-filters: fields filter through the real handlers (REQ_KAN_LIST AC-12..AC-14, REQ_KAN_FILTERVALUES AC-9, AC-10)', () => {
    const FIELDS = ['title: F', 'fields:', '  - name: status', '    type: single_select', '    options:', '      - name: Todo', '      - name: Done',
        '  - name: priority', '    type: single_select', '    options:', '      - name: High', '      - name: Low',
        '  - name: team', '    type: single_select', '    options:', '      - name: Core', '      - name: Edge', '      - name: Idle',
        '  - name: rationale', '    type: text', 'items:'];
    const board = FIELDS.concat([
        '  - { id: 1, name: A, status: Todo, priority: High, team: Core, rationale: "Caused by Cache", labels: [x] }',
        '  - { id: 2, name: B, status: Done, priority: High, team: Edge }',
        '  - { id: 3, name: C, status: Todo, priority: Low, team: Core, rationale: "cache again", labels: [x, y] }',
        '  - { id: 4, name: D, status: Todo }',
        '  - { id: 5, name: E, status: Ghost, priority: Low, team: Edge }',
        '  - { id: 6, name: F, status: Done, priority: Mystery, team: Core }',
    ]).join('\n') + '\n';
    const ids = (r: Json): unknown[] => (r.items ?? []).map(i => i.id);

    it('matches single_select exactly, text by part ignoring case, entries AND-combined with status and labels; a miss is an empty list', async () => {
        const file = writeBoard('Fields', board);
        const before = sha256(file);
        expect(ids(await call('jarvis_listKanbanItems', { ownerName: 'Fields', fields: { priority: 'High' } }))).toEqual([1, 2]);
        const wrongCase = String((await call('jarvis_listKanbanItems', { ownerName: 'Fields', fields: { priority: 'high' } })).error);
        expect(wrongCase).toContain('High');
        expect(wrongCase).toContain('Low');
        expect(ids(await call('jarvis_listKanbanItems', { ownerName: 'Fields', fields: { rationale: 'CACHE' } }))).toEqual([1, 3]);
        expect(ids(await call('jarvis_listKanbanItems', { ownerName: 'Fields', fields: { priority: 'Low', team: 'Core' } }))).toEqual([3]);
        expect(ids(await call('jarvis_listKanbanItems', { ownerName: 'Fields', status: 'Todo', labels: ['x'], fields: { team: 'Core', rationale: 'again' } }))).toEqual([3]);
        expect(await call('jarvis_listKanbanItems', { ownerName: 'Fields', fields: { team: 'Idle' } })).toMatchObject({ count: 0, items: [] });
        expect(ids(await call('jarvis_listKanbanItems', { ownerName: 'Fields', fields: {} }))).toEqual([1, 2, 3, 4, 5, 6]);
        expect(sha256(file)).toBe(before);
    });

    it('an item without a value for a text field does not match; details change nothing about the matches', async () => {
        const compact = await call('jarvis_listKanbanItems', { ownerName: 'Fields', fields: { rationale: 'a' } });
        const full = await call('jarvis_listKanbanItems', { ownerName: 'Fields', fields: { rationale: 'a' }, details: true });
        expect(ids(compact)).toEqual([1, 3]);
        expect(ids(full)).toEqual([1, 3]);
        expect(full.count).toBe(compact.count);
        expect(full.items?.[0].rationale).toBe('Caused by Cache');
    });

    it('invalid filters are errors that name the key and the accepted fields, never an empty list', async () => {
        const bad = async (fields: unknown): Promise<string> => String((await call('jarvis_listKanbanItems', { ownerName: 'Fields', fields })).error);
        for (const f of ['priority', 7, true, ['priority'], null]) { expect(await bad(f), JSON.stringify(f)).toMatch(/fields/i); }
        for (const key of ['status', 'nope', 'title', 'id']) {
            const msg = await bad({ [key]: 'x' });
            expect(msg, key).toContain(key);
            expect(msg, key).toMatch(/priority/);
            expect(msg, key).toMatch(/rationale/);
        }
        expect(await bad({ priority: 3 })).toContain('priority');
        expect(await bad({ priority: null })).toContain('priority');
        const option = await bad({ priority: 'Urgent' });
        expect(option).toContain('High');
        expect(option).toContain('Low');
        expect(await bad({ rationale: '' })).toContain('rationale');
        expect(await bad({ priority: 'High ', })).toContain('High');
    });

    it('filterValues lists every other single_select field with all options in declared order, no text field, one set of cards', async () => {
        const r = await call('jarvis_listKanbanFilterValues', { ownerName: 'Fields' });
        expect(r.fields).toEqual([
            { name: 'priority', options: [{ name: 'High', count: 2 }, { name: 'Low', count: 1 }] },
            { name: 'team', options: [{ name: 'Core', count: 3 }, { name: 'Edge', count: 1 }, { name: 'Idle', count: 0 }] },
        ]);
        const statuses = r.statuses as Array<{ name: string; count: number }>;
        expect(statuses.reduce((n, s) => n + s.count, 0)).toBe(5);
    });

    it('a board with only a status field returns fields: []', async () => {
        writeBoard('OnlyStatus', ['title: S', 'fields:', '  - name: status', '    type: single_select', '    options:', '      - name: A', 'items:', '  - { id: 1, name: x, status: A }'].join('\n') + '\n');
        expect((await call('jarvis_listKanbanFilterValues', { ownerName: 'OnlyStatus' })).fields).toEqual([]);
    });

    it('a name copied from filterValues matches in the list filter (REQ_KAN_FILTERVALUES AC-5)', async () => {
        const r = await call('jarvis_listKanbanFilterValues', { ownerName: 'Fields' });
        for (const f of r.fields as Array<{ name: string; options: Array<{ name: string; count: number }> }>) {
            for (const o of f.options) {
                const listed = await call('jarvis_listKanbanItems', { ownerName: 'Fields', fields: { [f.name]: o.name } });
                expect(listed.error, `${f.name}=${o.name}`).toBeUndefined();
            }
        }
    });
});