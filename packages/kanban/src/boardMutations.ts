// Implementation: DES_KAN_OPTIMISTIC, DES_KAN_EDIT, DES_KAN_WRITEVALID, DES_KAN_SCHEMAGUARD
// Requirements: REQ_KAN_OPTIMISTIC, REQ_KAN_EDIT, REQ_KAN_WRITEVALID, REQ_KAN_SCHEMAGUARD

import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import type { Document, YAMLMap, YAMLSeq } from 'yaml';
import { withPathLock, writeFileAtomic } from './atomicWrite';

export interface BoardFieldDef {
    name: string;
    type: string;
    options?: Array<{ name: string; color?: string }>;
}

export interface BoardFields {
    fields: BoardFieldDef[];
}

export interface ValidationFinding {
    field: string;
    message: string;
    item?: string;
}

export interface ValidationResult {
    board: string;
    errors: ValidationFinding[];
    warnings: ValidationFinding[];
}

export type MutationErrorCode = 'staleRef' | 'validation' | 'error';

export interface MutationSuccess {
    ok: true;
    version: string;
    itemId?: number;
}

export interface MutationFailure {
    ok: false;
    code: MutationErrorCode;
    error: string;
    currentVersion?: string;
}

export type MutationResult = MutationSuccess | MutationFailure;

export interface BoardMutationOptions {
    schemaPath?: string;
}

export interface UpdateItemRequest {
    itemId: number;
    changes: Record<string, string | string[]>;
    unsetFields?: string[];
    expectedVersion: string;
}

export interface AddItemRequest {
    item: {
        id?: unknown;
        name: string;
        status?: string;
        labels?: string[];
        notes?: string;
        fields?: Record<string, string>;
    };
    expectedVersion?: string;
}

export interface DeleteItemRequest {
    itemId: number;
    expectedVersion: string;
}

export interface WebviewMutationMessage {
    type: 'updateItem' | 'addItem' | 'deleteItem';
    requestId: string;
    itemId?: number;
    changes?: Record<string, string | string[]>;
    unsetFields?: string[];
    item?: AddItemRequest['item'];
    expectedVersion?: string;
}

/** DES_KAN_OPTIMISTIC: deterministic 16-hex-char SHA-256 prefix of raw UTF-8 board content. */
export function computeBoardVersion(rawUtf8: string): string {
    return crypto.createHash('sha256').update(rawUtf8, 'utf8').digest('hex').slice(0, 16);
}

export function staleRefFailure(expected: string, current: string): MutationFailure {
    return {
        ok: false,
        code: 'staleRef',
        error: `Board was modified externally (expected version ${expected}, found ${current}). Reload and retry.`,
        currentVersion: current,
    };
}

/** lineWidth 0: yaml would otherwise re-fold long scalars at 80 columns. */
export function serializeBoard(doc: Document): string {
    return doc.toString({ lineWidth: 0 });
}

// ── Schema cache & validation ──────────────────────────────────────────

type SchemaValidator = { (data: unknown): boolean; errors?: Array<{ instancePath: string; message?: string }> | null };
const schemaValidators = new Map<string, SchemaValidator>();
let defaultSchemaPath: string = path.resolve(__dirname, '..', 'schemas', 'kanban.schema.json');

export function configureDefaultSchemaPath(schemaPath: string): void {
    defaultSchemaPath = schemaPath;
}

export function loadSchemaFromPath(schemaPath: string = defaultSchemaPath): object | { error: string } {
    try {
        return JSON.parse(fs.readFileSync(schemaPath, 'utf-8')) as object;
    } catch {
        return { error: 'Schema file not found in extension package' };
    }
}

async function compiledValidator(schemaPath: string = defaultSchemaPath): Promise<SchemaValidator | undefined> {
    const cached = schemaValidators.get(schemaPath);
    if (cached) { return cached; }
    const schema = loadSchemaFromPath(schemaPath);
    if ('error' in schema) { return undefined; }
    const Ajv = (await import('ajv')).default;
    const compiled = new Ajv({ allErrors: true }).compile(schema) as SchemaValidator;
    schemaValidators.set(schemaPath, compiled);
    return compiled;
}

// ── Write-side validation helper (DES_KAN_WRITEVALID) ─────────────────

export function validateItemValues(
    values: Record<string, unknown>,
    board: BoardFields
): string | undefined {
    if ('id' in values) {
        return 'Cannot supply "id" — ids are auto-assigned.';
    }

    const fieldMap = new Map<string, { type: string; options?: Set<string> }>();
    for (const field of board.fields) {
        fieldMap.set(field.name, {
            type: field.type,
            options: field.options ? new Set(field.options.map(o => o.name)) : undefined,
        });
    }

    const builtins = new Set(['name', 'status', 'labels', 'notes']);
    for (const [key, value] of Object.entries(values)) {
        if (builtins.has(key)) {
            if (key === 'labels' && !(Array.isArray(value) && value.every(l => typeof l === 'string'))) {
                return 'Invalid labels: must be an array of strings.';
            }
            if (key === 'status' && typeof value === 'string') {
                const statusEntry = fieldMap.get('status');
                if (statusEntry?.options && !statusEntry.options.has(value)) {
                    return `Invalid status "${value}". Valid: ${[...statusEntry.options].join(', ')}`;
                }
            }
            continue;
        }
        const fieldEntry = fieldMap.get(key);
        if (!fieldEntry) {
            const declared = board.fields.map(f => f.name).join(', ');
            return `Unknown field "${key}". Declared fields: ${declared}`;
        }
        if (fieldEntry.type === 'single_select' && fieldEntry.options && typeof value === 'string') {
            if (!fieldEntry.options.has(value)) {
                return `Invalid value "${value}" for field "${key}". Valid: ${[...fieldEntry.options].join(', ')}`;
            }
        }
    }
    return undefined;
}

// ── Read-side semantic validation (DES_KAN_VERIFY) ────────────────────

export function semanticValidate(data: {
    title: string;
    fields: BoardFieldDef[];
    items: Array<Record<string, unknown>>;
}, boardPath: string): ValidationResult {
    const errors: ValidationFinding[] = [];
    const warnings: ValidationFinding[] = [];

    const statusFields = data.fields.filter(f => f.name === 'status');
    if (statusFields.length === 0) {
        errors.push({ field: 'fields', message: "No field named 'status' found. Exactly one is required." });
    } else if (statusFields.length > 1) {
        errors.push({ field: 'fields', message: `Found ${statusFields.length} fields named 'status'. Exactly one is required.` });
    }

    if (statusFields.length === 1 && statusFields[0].type !== 'single_select') {
        errors.push({ field: 'fields', message: "The 'status' field must be of type 'single_select'." });
    }

    const fieldMap = new Map<string, { type: string; options?: Set<string> }>();
    for (const field of data.fields) {
        fieldMap.set(field.name, {
            type: field.type,
            options: field.options ? new Set(field.options.map(o => o.name)) : undefined,
        });
    }

    const statusEntry = fieldMap.get('status');
    const statusOptions = statusEntry?.options;

    for (const item of data.items) {
        const itemName = (item.name as string) ?? '<unnamed>';

        if (statusOptions && typeof item.status === 'string') {
            if (!statusOptions.has(item.status)) {
                errors.push({
                    field: 'status',
                    message: `Value "${item.status}" is not a defined status option.`,
                    item: itemName,
                });
            }
        }

        const knownKeys = new Set(['id', 'name', 'status', 'labels', 'notes']);
        for (const [key, value] of Object.entries(item)) {
            if (knownKeys.has(key)) { continue; }
            const fieldEntry = fieldMap.get(key);
            if (!fieldEntry) {
                warnings.push({
                    field: key,
                    message: `Unknown field "${key}" — not defined in fields[].`,
                    item: itemName,
                });
            } else if (fieldEntry.type === 'single_select' && fieldEntry.options) {
                if (typeof value === 'string' && !fieldEntry.options.has(value)) {
                    errors.push({
                        field: key,
                        message: `Value "${value}" is not a defined option for field "${key}".`,
                        item: itemName,
                    });
                }
            }
        }
    }

    return { board: boardPath, errors, warnings };
}

// ── Pre-write board guard (DES_KAN_SCHEMAGUARD) ───────────────────────

async function boardFindings(data: unknown, boardPath: string, schemaPath?: string): Promise<Map<string, string>> {
    const found = new Map<string, string>();
    const validate = await compiledValidator(schemaPath);
    if (validate && !validate(data)) {
        for (const err of validate.errors ?? []) {
            const field = err.instancePath || '/';
            const message = err.message ?? 'validation error';
            found.set(`${field} |  | ${message}`, `${field}: ${message}`);
        }
    }
    const board = data as { fields?: unknown; items?: unknown } | null;
    if (found.size === 0 && board && Array.isArray(board.fields) && Array.isArray(board.items)) {
        for (const err of semanticValidate(data as Parameters<typeof semanticValidate>[0], boardPath).errors) {
            found.set(`${err.field} | ${err.item ?? ''} | ${err.message}`, `${err.item ? `${err.item}: ` : ''}${err.field}: ${err.message}`);
        }
    }
    return found;
}

/**
 * Serializes once via serializeBoard(doc) (lineWidth: 0), writes atomically unless the change
 * introduces a new board error, and returns the resulting content version.
 */
export async function guardedWrite(
    boardPath: string,
    before: unknown,
    doc: Document,
    schemaPath?: string
): Promise<MutationResult> {
    const beforeFindings = await boardFindings(before, boardPath, schemaPath);
    const afterFindings = await boardFindings(doc.toJSON(), boardPath, schemaPath);
    const fresh = [...afterFindings].filter(([key]) => !beforeFindings.has(key)).map(([, text]) => text);
    if (fresh.length > 0) {
        return { ok: false, code: 'validation', error: `board would be invalid, nothing written: ${fresh.join('; ')}` };
    }
    const nextYaml = serializeBoard(doc);
    try {
        await writeFileAtomic(boardPath, nextYaml);
    } catch (e) {
        return { ok: false, code: 'error', error: `write failed: ${e}` };
    }
    return { ok: true, version: computeBoardVersion(nextYaml) };
}

// ── Shared board mutators (DES_KAN_OPTIMISTIC, DES_KAN_EDIT) ──────────

const PROTECTED_KEYS = new Set(['id', 'name', 'status']);

export async function updateBoardItem(
    boardPath: string,
    req: UpdateItemRequest,
    opts: BoardMutationOptions = {}
): Promise<MutationResult> {
    return withPathLock<MutationResult>(boardPath, async () => {
        if (!fs.existsSync(boardPath)) {
            return { ok: false, code: 'error', error: 'board not found' };
        }

        let rawContent: string;
        try {
            rawContent = fs.readFileSync(boardPath, 'utf-8');
        } catch (e) {
            return { ok: false, code: 'error', error: `failed to read file: ${e}` };
        }

        const currentVersion = computeBoardVersion(rawContent);
        if (req.expectedVersion !== currentVersion) {
            return staleRefFailure(req.expectedVersion, currentVersion);
        }

        const yaml = await import('yaml');
        let doc: Document;
        try {
            doc = yaml.parseDocument(rawContent);
        } catch (e) {
            return { ok: false, code: 'error', error: `YAML parse error: ${e}` };
        }

        const data = doc.toJSON() as {
            items: Array<Record<string, unknown>>;
            fields: BoardFieldDef[];
        };

        const itemIndex = data.items.findIndex(i => i.id === req.itemId);
        if (itemIndex === -1) {
            return { ok: false, code: 'error', error: `item with id ${req.itemId} not found` };
        }

        const validationErr = validateItemValues(req.changes, data);
        if (validationErr) {
            return { ok: false, code: 'validation', error: validationErr };
        }

        if (req.unsetFields) {
            for (const key of req.unsetFields) {
                if (PROTECTED_KEYS.has(key)) {
                    return { ok: false, code: 'validation', error: `Cannot unset required field "${key}".` };
                }
            }
        }

        const itemsSeq = doc.get('items') as YAMLSeq;
        const itemNode = itemsSeq.get(itemIndex) as YAMLMap;
        for (const [key, value] of Object.entries(req.changes)) {
            itemNode.set(key, value);
        }
        if (req.unsetFields) {
            for (const key of req.unsetFields) {
                itemNode.delete(key);
            }
        }

        const written = await guardedWrite(boardPath, data, doc, opts.schemaPath);
        if (!written.ok) { return written; }
        return { ok: true, version: written.version, itemId: req.itemId };
    }).catch(error => ({ ok: false as const, code: 'error' as const, error: `board operation failed: ${error}` }));
}

export async function addBoardItem(
    boardPath: string,
    req: AddItemRequest,
    opts: BoardMutationOptions = {}
): Promise<MutationResult> {
    return withPathLock<MutationResult>(boardPath, async () => {
        if (!fs.existsSync(boardPath)) {
            return { ok: false, code: 'error', error: 'board not found' };
        }

        let rawContent: string;
        try {
            rawContent = fs.readFileSync(boardPath, 'utf-8');
        } catch (e) {
            return { ok: false, code: 'error', error: `failed to read: ${e}` };
        }

        if (req.expectedVersion !== undefined) {
            const currentVersion = computeBoardVersion(rawContent);
            if (req.expectedVersion !== currentVersion) {
                return staleRefFailure(req.expectedVersion, currentVersion);
            }
        }

        const yaml = await import('yaml');
        let doc: Document;
        try {
            doc = yaml.parseDocument(rawContent);
        } catch (e) {
            return { ok: false, code: 'error', error: `YAML parse error: ${e}` };
        }

        const data = doc.toJSON() as {
            nextId?: number;
            fields: BoardFieldDef[];
            items: Array<Record<string, unknown>>;
        };

        const input = req.item;
        const builtinProps = new Set(['name', 'status', 'labels', 'notes']);
        if (input.fields) {
            for (const key of Object.keys(input.fields)) {
                if (builtinProps.has(key)) {
                    return {
                        ok: false,
                        code: 'validation',
                        error: `"${key}" must be set as a top-level parameter, not via fields.`,
                    };
                }
            }
        }

        const values: Record<string, unknown> = { ...(input.fields || {}) };
        if ('id' in input) { values.id = input.id; }
        if (input.status !== undefined) { values.status = input.status; }
        if (input.labels !== undefined) { values.labels = input.labels; }
        if (input.notes !== undefined) { values.notes = input.notes; }
        if (input.name !== undefined) { values.name = input.name; }

        const err = validateItemValues(values, data);
        if (err) {
            return { ok: false, code: 'validation', error: err };
        }

        let itemId: number;
        if (data.nextId != null) {
            itemId = data.nextId;
        } else {
            const ids = data.items.map(i => (i.id as number) || 0);
            itemId = ids.length > 0 ? Math.max(...ids) + 1 : 1;
        }

        const statusField = data.fields.find(f => f.name === 'status');
        const itemStatus = input.status ?? (statusField?.options?.[0]?.name ?? 'Backlog');

        const newItem: Record<string, unknown> = { id: itemId, name: input.name, status: itemStatus };
        if (input.labels) { newItem.labels = input.labels; }
        if (input.notes) { newItem.notes = input.notes; }
        if (input.fields) {
            for (const [k, v] of Object.entries(input.fields)) {
                newItem[k] = v;
            }
        }

        const itemsSeq = doc.get('items') as YAMLSeq;
        itemsSeq.add(doc.createNode(newItem));
        doc.set('nextId', itemId + 1);

        const written = await guardedWrite(boardPath, data, doc, opts.schemaPath);
        if (!written.ok) { return written; }
        return { ok: true, version: written.version, itemId };
    }).catch(error => ({ ok: false as const, code: 'error' as const, error: `board operation failed: ${error}` }));
}

export async function deleteBoardItem(
    boardPath: string,
    req: DeleteItemRequest,
    opts: BoardMutationOptions = {}
): Promise<MutationResult> {
    return withPathLock<MutationResult>(boardPath, async () => {
        if (!fs.existsSync(boardPath)) {
            return { ok: false, code: 'error', error: 'board not found' };
        }

        let rawContent: string;
        try {
            rawContent = fs.readFileSync(boardPath, 'utf-8');
        } catch (e) {
            return { ok: false, code: 'error', error: `failed to read: ${e}` };
        }

        const currentVersion = computeBoardVersion(rawContent);
        if (req.expectedVersion !== currentVersion) {
            return staleRefFailure(req.expectedVersion, currentVersion);
        }

        const yaml = await import('yaml');
        let doc: Document;
        try {
            doc = yaml.parseDocument(rawContent);
        } catch (e) {
            return { ok: false, code: 'error', error: `YAML parse error: ${e}` };
        }

        const data = doc.toJSON() as { items: Array<Record<string, unknown>>; nextId?: number };
        const itemIndex = data.items.findIndex(i => i.id === req.itemId);
        if (itemIndex === -1) {
            return { ok: false, code: 'error', error: 'item not found', itemId: req.itemId } as MutationFailure;
        }

        // Without this, a later add re-derives the deleted id as max(existing ids) + 1.
        if (data.nextId == null) {
            doc.set('nextId', Math.max(...data.items.map(i => (i.id as number) || 0)) + 1);
        }

        const itemsSeq = doc.get('items') as YAMLSeq;
        itemsSeq.delete(itemIndex);

        const written = await guardedWrite(boardPath, data, doc, opts.schemaPath);
        if (!written.ok) { return written; }
        return { ok: true, version: written.version, itemId: req.itemId };
    }).catch(error => ({ ok: false as const, code: 'error' as const, error: `board operation failed: ${error}` }));
}

function isNonEmptyString(value: unknown): value is string {
    return typeof value === 'string' && value.trim().length > 0;
}

/** Shared webview mutation message dispatcher used by KanbanEditorProvider and kanbanPanel. */
export async function handleWebviewMutation(
    raw: unknown,
    boardPath: string,
    postMessage: (message: unknown) => Thenable<boolean> | void,
    postBoard: () => void,
    opts: BoardMutationOptions = {}
): Promise<void> {
    if (typeof raw !== 'object' || raw === null) { return; }
    const msg = raw as Partial<WebviewMutationMessage>;
    if (msg.type !== 'updateItem' && msg.type !== 'addItem' && msg.type !== 'deleteItem') { return; }
    const requestId = typeof msg.requestId === 'string' ? msg.requestId : '';

    const reply = (result: MutationResult): void => {
        if (result.ok) {
            void postMessage({ type: 'mutationResult', requestId, ok: true, version: result.version, ...(result.itemId !== undefined ? { itemId: result.itemId } : {}) });
        } else {
            void postMessage({
                type: 'mutationResult',
                requestId,
                ok: false,
                code: result.code,
                error: result.error,
                ...(result.currentVersion !== undefined ? { currentVersion: result.currentVersion } : {}),
            });
            if (result.code === 'staleRef') {
                postBoard();
            }
        }
    };

    if (msg.type === 'updateItem') {
        if (!Number.isInteger(msg.itemId) || typeof msg.changes !== 'object' || msg.changes === null || Array.isArray(msg.changes) || !isNonEmptyString(msg.expectedVersion)) {
            reply({ ok: false, code: 'validation', error: 'Invalid updateItem message.' });
            return;
        }
        const unsetFields = Array.isArray(msg.unsetFields) ? msg.unsetFields.filter((f): f is string => typeof f === 'string') : undefined;
        const result = await updateBoardItem(boardPath, {
            itemId: msg.itemId as number,
            changes: msg.changes,
            unsetFields,
            expectedVersion: msg.expectedVersion,
        }, opts);
        reply(result);
        return;
    }

    if (msg.type === 'addItem') {
        if (typeof msg.item !== 'object' || msg.item === null || !isNonEmptyString(msg.item.name)) {
            reply({ ok: false, code: 'validation', error: 'Item name is required.' });
            return;
        }
        if (msg.expectedVersion !== undefined && !isNonEmptyString(msg.expectedVersion)) {
            reply({ ok: false, code: 'validation', error: 'Invalid expectedVersion: must be a non-empty string.' });
            return;
        }
        const result = await addBoardItem(boardPath, {
            item: msg.item,
            expectedVersion: msg.expectedVersion,
        }, opts);
        reply(result);
        return;
    }

    if (msg.type === 'deleteItem') {
        if (!Number.isInteger(msg.itemId) || !isNonEmptyString(msg.expectedVersion)) {
            reply({ ok: false, code: 'validation', error: 'Invalid deleteItem message.' });
            return;
        }
        const result = await deleteBoardItem(boardPath, {
            itemId: msg.itemId as number,
            expectedVersion: msg.expectedVersion,
        }, opts);
        reply(result);
    }
}
