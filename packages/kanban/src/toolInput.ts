// Implementation: DES_KAN_INPUTVALID
// Requirements: REQ_KAN_INPUTVALID

type ParamType = 'string' | 'integer' | 'array' | 'object';

interface ToolTable {
    required: Record<string, ParamType>;
    optional: Record<string, ParamType>;
    /** Unknown keys are left to the handler, whose message names the board's declared fields (DES_KAN_WRITEVALID rule 6). */
    unknownByHandler?: boolean;
}

const BOARD: Record<string, ParamType> = { boardName: 'string' };
const OWNER: Record<string, ParamType> = { ownerName: 'string' };

/** Mirrors the `inputSchema` of each tool in packages/kanban/package.json. */
const TABLES: Record<string, ToolTable> = {
    jarvis_createKanbanBoard: { required: { ...OWNER }, optional: { ...BOARD } },
    jarvis_updateKanbanItem: { required: { itemId: 'integer', changes: 'object', expectedVersion: 'string', ...OWNER }, optional: { ...BOARD } },
    jarvis_addKanbanItem: {
        required: { name: 'string', ...OWNER },
        optional: { status: 'string', labels: 'array', notes: 'string', fields: 'object', expectedVersion: 'string', ...BOARD },
        unknownByHandler: true,
    },
    jarvis_deleteKanbanItem: { required: { itemId: 'integer', expectedVersion: 'string', ...OWNER }, optional: { ...BOARD } },
    jarvis_updateKanbanFields: {
        required: { operation: 'string', fieldName: 'string', expectedVersion: 'string', ...OWNER },
        optional: {
            fieldType: 'string', options: 'array', optionName: 'string', optionColor: 'string', ...BOARD,
        },
    },
};

const OPERATIONS = ['addField', 'removeField', 'addOption', 'removeOption'];

function typeOf(value: unknown): string {
    if (value === null) { return 'null'; }
    if (Array.isArray(value)) { return 'array'; }
    if (typeof value === 'number') { return Number.isInteger(value) ? 'integer' : 'number'; }
    return typeof value;
}

function matches(value: unknown, type: ParamType): boolean {
    switch (type) {
        case 'string': return typeof value === 'string';
        case 'integer': return typeof value === 'number' && Number.isInteger(value);
        case 'array': return Array.isArray(value);
        case 'object': return typeof value === 'object' && value !== null && !Array.isArray(value);
    }
}

function nestedProblem(tool: string, input: Record<string, unknown>): string | undefined {
    const changes = input.changes as Record<string, unknown> | undefined;
    if (changes) {
        for (const [key, value] of Object.entries(changes)) {
            const ok = typeof value === 'string' || (Array.isArray(value) && value.every(v => typeof v === 'string'));
            if (!ok) { return `Invalid parameter "changes.${key}": expected string or array of strings, got ${typeOf(value)}.`; }
        }
    }
    const fields = input.fields as Record<string, unknown> | undefined;
    if (fields) {
        for (const [key, value] of Object.entries(fields)) {
            if (typeof value !== 'string') { return `Invalid parameter "fields.${key}": expected string, got ${typeOf(value)}.`; }
        }
    }
    const labels = input.labels as unknown[] | undefined;
    if (labels) {
        for (let i = 0; i < labels.length; i++) {
            if (typeof labels[i] !== 'string') { return `Invalid parameter "labels[${i}]": expected string, got ${typeOf(labels[i])}.`; }
        }
    }
    const options = input.options as unknown[] | undefined;
    if (options && tool === 'jarvis_updateKanbanFields') {
        for (let i = 0; i < options.length; i++) {
            const entry = options[i];
            if (!matches(entry, 'object')) { return `Invalid parameter "options[${i}]": expected object, got ${typeOf(entry)}.`; }
            const { name, color } = entry as Record<string, unknown>;
            if (typeof name !== 'string') { return `Invalid parameter "options[${i}].name": expected string, got ${typeOf(name)}.`; }
            if (color !== undefined && typeof color !== 'string') {
                return `Invalid parameter "options[${i}].color": expected string, got ${typeOf(color)}.`;
            }
        }
    }
    return undefined;
}

function operationProblem(input: Record<string, unknown>): string | undefined {
    const operation = input.operation as string;
    if (!OPERATIONS.includes(operation)) {
        return `Invalid parameter "operation": expected one of ${OPERATIONS.join(', ')}.`;
    }
    const needs = operation === 'addField' ? 'fieldType'
        : operation === 'addOption' || operation === 'removeOption' ? 'optionName' : undefined;
    if (needs && (input[needs] === undefined || input[needs] === null)) {
        return `Missing required parameter "${needs}" for operation "${operation}".`;
    }
    return undefined;
}

/** Returns the first problem of a mutating tool call as a message, or `undefined` when the call is well-formed. No I/O. */
export function validateToolInput(tool: string, input: unknown): string | undefined {
    const table = TABLES[tool];
    if (!table) { return undefined; }
    if (typeof input !== 'object' || input === null || Array.isArray(input)) { return 'Tool input must be an object.'; }
    const record = input as Record<string, unknown>;
    const types = { ...table.required, ...table.optional };

    for (const key of Object.keys(table.required)) {
        if (record[key] === undefined || record[key] === null) { return `Missing required parameter "${key}".`; }
    }
    for (const key of Object.keys(record)) {
        if (!Object.hasOwn(types, key) && !table.unknownByHandler) {
            return `Unknown parameter "${key}". Valid parameters: ${Object.keys(types).join(', ')}.`;
        }
    }
    for (const [key, type] of Object.entries(types)) {
        const value = record[key];
        if (value !== undefined && !matches(value, type)) {
            return `Invalid parameter "${key}": expected ${type}, got ${typeOf(value)}.`;
        }
    }
    if (record.expectedVersion !== undefined && (record.expectedVersion as string).trim().length === 0) {
        return 'Invalid parameter "expectedVersion": must be a non-empty string.';
    }
    const nested = nestedProblem(tool, record);
    if (nested) { return nested; }
    return tool === 'jarvis_updateKanbanFields' ? operationProblem(record) : undefined;
}
