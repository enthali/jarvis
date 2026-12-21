// Implementation: SPEC_KAN_MODULE, SPEC_KAN_DISCOVER, SPEC_KAN_CREATE, SPEC_KAN_VERIFY, SPEC_KAN_OPEN, SPEC_KAN_UX, SPEC_KAN_UPDATE, SPEC_KAN_LIST, SPEC_KAN_FILTERVALUES
// Requirements: REQ_KAN_MODULE, REQ_KAN_DISCOVER, REQ_KAN_CREATE, REQ_KAN_VERIFY, REQ_KAN_OPEN, REQ_KAN_UX, REQ_KAN_UPDATE, REQ_KAN_LIST, REQ_KAN_FILTERVALUES

import * as vscode from 'vscode';
import * as path from 'path';
import * as fs from 'fs';
import type { JarvisCoreApi } from 'jarvis-core';
import { openKanbanPanel, refreshKanbanPanel } from './kanbanPanel';
import { KanbanEditorProvider, refreshKanbanEditors, activeKanbanEditorUri, isKanbanEnabled } from './kanbanEditorProvider';
import { BoardData, detailsError, filterValues, selectItems } from './boardQuery';
import { withPathLock, writeFileAtomic } from './atomicWrite';
import { validateToolInput } from './toolInput';

// ── Board index ────────────────────────────────────────────────────────

interface BoardEntry {
    owner: string;
    folder: string;
    files: string[];
}

/** In-memory index of discovered kanban boards. */
const boardIndex = new Map<string, BoardEntry>();

/** Scan a single entity folder for kanban board files. */
function scanEntityFolder(folder: string): string[] {
    try {
        const entries = fs.readdirSync(folder);
        return entries.filter(e => e === 'kanban.yaml' || e.endsWith('.kanban.yaml'));
    } catch {
        return [];
    }
}

/** Rebuild the board index from all Actors. */
function rebuildIndex(api: JarvisCoreApi): void {
    boardIndex.clear();
    const actors = api.listActors();
    for (const actor of actors) {
        if (!actor.folder) { continue; }
        const files = scanEntityFolder(actor.folder);
        if (files.length > 0) {
            boardIndex.set(actor.name, { owner: actor.name, folder: actor.folder, files });
        }
    }
}

// ── Owner resolution ───────────────────────────────────────────────────

interface ResolvedOwner {
    name: string;
    folder: string;
}

function resolveOwnerByName(name: string, api: JarvisCoreApi): ResolvedOwner | undefined {
    const actors = api.listActors();
    const matches = actors.filter(a => a.name === name);
    if (matches.length !== 1 || !matches[0].folder) { return undefined; }
    return { name: matches[0].name, folder: matches[0].folder };
}

async function resolveOwner(
    ownerName: string | undefined,
    api: JarvisCoreApi,
    _token: vscode.CancellationToken
): Promise<ResolvedOwner | { error: string }> {
    void _token;
    if (!ownerName) { return { error: 'ownerName required' }; }
    const owner = resolveOwnerByName(ownerName, api);
    if (!owner) { return { error: 'actor unknown' }; }
    return owner;
}

function resolveBoardPath(folder: string, boardName: string | undefined): string {
    if (!boardName) { return path.join(folder, 'kanban.yaml'); }
    // Accept full filenames — strip known suffixes so both "sprint" and "sprint.kanban.yaml" resolve correctly
    let stem = boardName;
    if (stem.endsWith('.kanban.yaml')) { stem = stem.slice(0, -'.kanban.yaml'.length); }
    else if (stem.endsWith('.yaml')) { stem = stem.slice(0, -'.yaml'.length); }
    // "kanban" (or empty) maps to the default board
    if (!stem || stem === 'kanban') { return path.join(folder, 'kanban.yaml'); }
    return path.join(folder, `${stem}.kanban.yaml`);
}

// lineWidth 0: yaml would otherwise re-fold long scalars at 80 columns.
function serializeBoard(doc: import('yaml').Document): string {
    return doc.toString({ lineWidth: 0 });
}

function errorResult(message: string): vscode.LanguageModelToolResult {
    return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(JSON.stringify({ error: message }))]);
}

async function lockedBoardTool(
    boardPath: string,
    operation: () => Promise<vscode.LanguageModelToolResult>
): Promise<vscode.LanguageModelToolResult> {
    try {
        return await withPathLock(boardPath, operation);
    } catch (error) {
        return new vscode.LanguageModelToolResult([
            new vscode.LanguageModelTextPart(JSON.stringify({ error: `board operation failed: ${error}` })),
        ]);
    }
}

// ── Skeleton board template ────────────────────────────────────────────

function skeletonYaml(title: string): string {
    return `title: ${title}
nextId: 1
fields:
  - name: status
    type: single_select
    options:
      - name: Backlog
      - name: In Progress
      - name: Done
  - name: priority
    type: single_select
    options:
      - name: Low
      - name: Medium
      - name: High
items: []
`;
}

// ── JSON Schema validation ─────────────────────────────────────────────

// Load the schema once at activation, resolved from extension package
let kanbanSchema: object | undefined;
let extensionUri: vscode.Uri | undefined;

function loadSchema(): object | { error: string } {
    if (kanbanSchema) { return kanbanSchema; }
    if (!extensionUri) { return { error: 'Extension URI not initialized' }; }
    const schemaUri = vscode.Uri.joinPath(extensionUri, 'schemas', 'kanban.schema.json');
    try {
        kanbanSchema = JSON.parse(fs.readFileSync(schemaUri.fsPath, 'utf-8'));
        return kanbanSchema!;
    } catch {
        return { error: 'Schema file not found in extension package' };
    }
}

interface ValidationFinding {
    field: string;
    message: string;
    item?: string;
}

interface ValidationResult {
    board: string;
    errors: ValidationFinding[];
    warnings: ValidationFinding[];
}

// ── Write-side validation helper (SPEC_KAN_WRITEVALID) ─────────────────

interface BoardFields {
    fields: Array<{ name: string; type: string; options?: Array<{ name: string }> }>;
}

function validateItemValues(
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

// ── Read-side semantic validation (SPEC_KAN_VERIFY) ────────────────────

function semanticValidate(data: {
    title: string;
    fields: Array<{ name: string; type: string; options?: Array<{ name: string }> }>;
    items: Array<Record<string, unknown>>;
}, boardPath: string): ValidationResult {
    const errors: ValidationFinding[] = [];
    const warnings: ValidationFinding[] = [];

    // Check exactly one status field
    const statusFields = data.fields.filter(f => f.name === 'status');
    if (statusFields.length === 0) {
        errors.push({ field: 'fields', message: "No field named 'status' found. Exactly one is required." });
    } else if (statusFields.length > 1) {
        errors.push({ field: 'fields', message: `Found ${statusFields.length} fields named 'status'. Exactly one is required.` });
    }

    // Status must be single_select
    if (statusFields.length === 1 && statusFields[0].type !== 'single_select') {
        errors.push({ field: 'fields', message: "The 'status' field must be of type 'single_select'." });
    }

    // Build field map: name → { type, options? }
    const fieldMap = new Map<string, { type: string; options?: Set<string> }>();
    for (const field of data.fields) {
        fieldMap.set(field.name, {
            type: field.type,
            options: field.options ? new Set(field.options.map(o => o.name)) : undefined,
        });
    }

    const statusEntry = fieldMap.get('status');
    const statusOptions = statusEntry?.options;

    // Validate each item
    for (const item of data.items) {
        const itemName = (item.name as string) ?? '<unnamed>';

        // Check status value
        if (statusOptions && typeof item.status === 'string') {
            if (!statusOptions.has(item.status)) {
                errors.push({
                    field: 'status',
                    message: `Value "${item.status}" is not a defined status option.`,
                    item: itemName,
                });
            }
        }

        // Check additional properties against defined fields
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
            // text fields: any string accepted, no check
        }
    }

    return { board: boardPath, errors, warnings };
}

// ── Pre-write board guard (SPEC_KAN_SCHEMAGUARD) ───────────────────────

type SchemaValidator = { (data: unknown): boolean; errors?: Array<{ instancePath: string; message?: string }> | null };
let schemaValidator: SchemaValidator | undefined;

async function compiledValidator(): Promise<SchemaValidator | undefined> {
    if (schemaValidator) { return schemaValidator; }
    const schema = loadSchema();
    if ('error' in schema) { return undefined; }
    const Ajv = (await import('ajv')).default;
    schemaValidator = new Ajv({ allErrors: true }).compile(schema) as SchemaValidator;
    return schemaValidator;
}

/** Schema errors plus semantic errors (warnings dropped), keyed `field | item | message`. */
async function boardFindings(data: unknown, boardPath: string): Promise<Map<string, string>> {
    const found = new Map<string, string>();
    const validate = await compiledValidator();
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
 * Writes the changed Document unless it carries an error the board did not have before; a refusal writes nothing.
 * Returns the error text, or `undefined` once the file is written.
 */
async function guardedWrite(boardPath: string, before: unknown, doc: import('yaml').Document): Promise<string | undefined> {
    const beforeFindings = await boardFindings(before, boardPath);
    const afterFindings = await boardFindings(doc.toJSON(), boardPath);
    const fresh = [...afterFindings].filter(([key]) => !beforeFindings.has(key)).map(([, text]) => text);
    if (fresh.length > 0) { return `board would be invalid, nothing written: ${fresh.join('; ')}`; }
    try {
        await writeFileAtomic(boardPath, serializeBoard(doc));
    } catch (e) {
        return `write failed: ${e}`;
    }
    return undefined;
}

// ── Activation ─────────────────────────────────────────────────────────

export function registerKanbanProvisioning(
    context: vscode.ExtensionContext,
    api: Pick<JarvisCoreApi, 'provisionModuleAssets'>,
    log: Pick<vscode.LogOutputChannel, 'warn'>,
): void {
    const assets = [
        ['yaml', 'jarvis-kanban.yaml.instructions.md'],
        ['board', 'jarvis-kanban.board'],
    ] as const;
    const readSettings = (): Map<string, boolean> => {
        const settings = vscode.workspace.getConfiguration('jarvis.kanban.provision');
        return new Map(assets.map(([key]) => [key, settings.get<boolean>(key, true) !== false]));
    };
    let settings = readSettings();
    const provision = (notifyUnownedAssets: readonly string[] = []): void => {
        void api.provisionModuleAssets(context, {
            namespace: 'jarvis-kanban',
            skillsSourceDir: context.asAbsolutePath('assets/skills'),
            instructionsSourceDir: context.asAbsolutePath('assets/instructions'),
            enabled: isKanbanEnabled(),
            excludeInstructions: !settings.get('yaml') ? ['jarvis-kanban.yaml.instructions.md'] : [],
            excludeSkills: !settings.get('board') ? ['jarvis-kanban.board'] : [],
            notifyUnownedAssets,
        }).catch(err => log.warn(`[Kanban] Asset provisioning failed: ${err instanceof Error ? err.message : err}`));
    };
    provision();
    context.subscriptions.push(vscode.workspace.onDidChangeConfiguration(event => {
        if (event.affectsConfiguration('jarvis.kanban.enabled') || event.affectsConfiguration('jarvis.kanban.provision')) {
            const next = readSettings();
            const changed = assets.filter(([key]) => settings.get(key) !== next.get(key)).map(([, name]) => name);
            settings = next;
            provision(changed);
        }
    }));
}

export function activate(context: vscode.ExtensionContext): void {
    const log = vscode.window.createOutputChannel('Jarvis Kanban', { log: true });
    context.subscriptions.push(log);

    // Store extensionUri for schema resolution (SPEC_KAN_MODULE AC-8)
    extensionUri = context.extensionUri;

    // Core API guard (same pattern as flow/pim)
    const coreExt = vscode.extensions.getExtension('enthali.jarvis-core');
    const api = coreExt?.exports as JarvisCoreApi | undefined;
    if (!api || api.version !== 2) {
        log.error('[Kanban] Jarvis core API not available or version mismatch — Kanban will not activate.');
        return;
    }

    // Build initial board index
    rebuildIndex(api);
    log.info(`[Kanban] activated — ${boardIndex.size} owner(s) with boards`);

    // ── Asset provisioning (SPEC_MOD_SKILL_PROVISION) ──────────────────

    registerKanbanProvisioning(context, api, log);

    // ── Custom Editor ──────────────────────────────────────────────────

    context.subscriptions.push(
        vscode.window.registerCustomEditorProvider(
            'jarvis.kanbanEditor',
            new KanbanEditorProvider(context, log),
            { webviewOptions: { retainContextWhenHidden: true } }
        )
    );

    // ── Feature registration (SPEC_KAN_ENABLE) ─────────────────────────

    const registerFeature = (): vscode.Disposable => {
        const subs: vscode.Disposable[] = [];

        // ── Commands ───────────────────────────────────────────────────────

        subs.push(vscode.commands.registerCommand(
            'jarvis.openKanbanBoard',
            async (arg?: { folder?: string; filePath?: string }) => {
                if (arg?.filePath) {
                    // Direct file path — open it
                    openKanbanPanel(context, log, arg.filePath);
                    return;
                }

                if (arg?.folder) {
                    // From tree node — check folder
                    const files = scanEntityFolder(arg.folder);
                    if (files.length === 0) {
                        vscode.window.showInformationMessage('No kanban boards found for this entity.');
                        return;
                    }
                    if (files.length === 1) {
                        openKanbanPanel(context, log, path.join(arg.folder, files[0]));
                        return;
                    }
                    const pick = await vscode.window.showQuickPick(files, { placeHolder: 'Select a kanban board' });
                    if (pick) {
                        openKanbanPanel(context, log, path.join(arg.folder, pick));
                    }
                    return;
                }

                // Command palette — show all owners
                rebuildIndex(api);
                if (boardIndex.size === 0) {
                    vscode.window.showInformationMessage('No kanban boards found in any entity folder.');
                    return;
                }

                const owners = Array.from(boardIndex.entries()).map(([name, entry]) => ({
                    label: name,
                    description: `${entry.files.length} board(s)`,
                    entry,
                }));
                const ownerPick = await vscode.window.showQuickPick(owners, { placeHolder: 'Select an owner' });
                if (!ownerPick) { return; }

                if (ownerPick.entry.files.length === 1) {
                    openKanbanPanel(context, log, path.join(ownerPick.entry.folder, ownerPick.entry.files[0]));
                    return;
                }

                const boardPick = await vscode.window.showQuickPick(ownerPick.entry.files, { placeHolder: 'Select a board' });
                if (boardPick) {
                    openKanbanPanel(context, log, path.join(ownerPick.entry.folder, boardPick));
                }
            }
        ));

        subs.push(vscode.commands.registerCommand(
            'jarvis.createKanbanBoard',
            async (node?: { kind: string; id: string }) => {
                rebuildIndex(api);

                let ownerFolder: string;
                let ownerLabel: string;

                if (node?.kind === 'actor' && node.id) {
                    // Invoked from tree context menu — entity folder from node
                    ownerFolder = path.dirname(node.id);
                    ownerLabel = path.basename(ownerFolder);
                } else {
                    // Command palette — pick owner
                    const actors = api.listActors();
                    if (actors.length === 0) {
                        vscode.window.showInformationMessage('No Actors found.');
                        return;
                    }
                    const pick = await vscode.window.showQuickPick(
                        actors.map(a => ({ label: a.name, description: a.summary, folder: a.folder })),
                        { placeHolder: 'Select an owner for the new kanban board' }
                    );
                    if (!pick?.folder) { return; }
                    ownerFolder = pick.folder;
                    ownerLabel = pick.label;
                }

                const nameInput = await vscode.window.showInputBox({
                    prompt: 'Board name (leave empty for default kanban.yaml, or enter e.g. "sprint" for sprint.kanban.yaml)',
                    placeHolder: 'kanban',
                    validateInput: v => {
                        if (!v) { return undefined; }
                        if (/[/\\:*?"<>|]/.test(v)) { return 'Board name must not contain path separators or special characters.'; }
                        return undefined;
                    }
                });
                if (nameInput === undefined) { return; } // cancelled

                const boardPath = resolveBoardPath(ownerFolder, nameInput || undefined);
                return withPathLock(boardPath, async () => {
                    if (fs.existsSync(boardPath)) {
                        vscode.window.showWarningMessage(`Board "${path.basename(boardPath)}" already exists for this entity.`);
                        return;
                    }

                    const title = nameInput ? `${ownerLabel} — ${nameInput}` : ownerLabel;
                    await writeFileAtomic(boardPath, skeletonYaml(title));
                    vscode.window.showInformationMessage(`Created "${path.basename(boardPath)}" for "${ownerLabel}".`);
                    rebuildIndex(api);
                });
            }
        ));

        // "Open as Text" command — invoked from the editor title bar button
        // (activeCustomEditorId == jarvis.kanbanEditor). Arg is a vscode.Uri
        // provided by VS Code when launched from editor/title.
        subs.push(vscode.commands.registerCommand(
            'jarvis.openKanbanAsText',
            (arg?: vscode.Uri) => {
                const target = arg instanceof vscode.Uri ? arg : vscode.window.activeTextEditor?.document.uri;
                if (target) {
                    vscode.commands.executeCommand('vscode.openWith', target, 'default');
                }
            }
        ));

        // Refresh command (SPEC_KAN_REFRESH): the Uri comes from the title bar; the Command Palette falls back to the active tab.
        subs.push(vscode.commands.registerCommand(
            'jarvis.refreshKanbanBoard',
            (arg?: vscode.Uri) => {
                const target = arg instanceof vscode.Uri ? arg : activeKanbanEditorUri();
                if (target) { refreshKanbanEditors(target); }
            }
        ));

        // ── LM Tools ──────────────────────────────────────────────────────

        // Tool: jarvis_createKanbanBoard
        subs.push(api.registerTool(
            'jarvis_createKanbanBoard',
            'Creates a new kanban board YAML file for an actor, project, or event.',
            async (options, token) => {
                const invalid = validateToolInput('jarvis_createKanbanBoard', options.input);
                if (invalid) { return errorResult(invalid); }
                const input = options.input as { boardName?: string; ownerName?: string };
                const ownerResult = await resolveOwner(input.ownerName, api, token);
                if ('error' in ownerResult) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: ownerResult.error }))
                    ]);
                }

                const boardPath = resolveBoardPath(ownerResult.folder, input.boardName);
                return lockedBoardTool(boardPath, async () => {
                    if (fs.existsSync(boardPath)) {
                        return new vscode.LanguageModelToolResult([
                            new vscode.LanguageModelTextPart(JSON.stringify({
                                error: 'board already exists',
                                path: boardPath,
                            }))
                        ]);
                    }

                    const title = input.boardName || 'Board';
                    try {
                        await writeFileAtomic(boardPath, skeletonYaml(title));
                    } catch (error) {
                        return new vscode.LanguageModelToolResult([
                            new vscode.LanguageModelTextPart(JSON.stringify({ error: `write failed: ${error}` }))
                        ]);
                    }
                    rebuildIndex(api);
                    log.info(`[Kanban] created board: ${boardPath}`);
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ path: boardPath }))
                    ]);
                });
            }
        ));

        // Tool: jarvis_verifyKanbanSchema
        subs.push(api.registerTool(
            'jarvis_verifyKanbanSchema',
            'Validates a kanban board YAML file against the schema and semantic rules.',
            async (options, token) => {
                const input = options.input as { boardName?: string; ownerName?: string };
                const ownerResult = await resolveOwner(input.ownerName, api, token);
                if ('error' in ownerResult) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: ownerResult.error }))
                    ]);
                }

                const boardPath = resolveBoardPath(ownerResult.folder, input.boardName);
                if (!fs.existsSync(boardPath)) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: 'board not found' }))
                    ]);
                }

                // Read and parse YAML
                let rawContent: string;
                try {
                    rawContent = fs.readFileSync(boardPath, 'utf-8');
                } catch (e) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: `failed to read file: ${e}` }))
                    ]);
                }

                let data: unknown;
                try {
                    // Use dynamic import for yaml parser at runtime
                    const yaml = await import('yaml');
                    data = yaml.parse(rawContent);
                } catch (e) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({
                            board: boardPath,
                            errors: [{ field: '', message: `YAML parse error: ${e}` }],
                            warnings: [],
                        }))
                    ]);
                }

                // Structural validation with JSON Schema
                const schemaResult = loadSchema();
                const structuralErrors: ValidationFinding[] = [];

                if ('error' in (schemaResult as object)) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({
                            board: boardPath,
                            errors: [{ field: 'schema', message: (schemaResult as { error: string }).error }],
                            warnings: [],
                        }))
                    ]);
                }

                const schema = schemaResult as object;
                if (schema) {
                    try {
                        const Ajv = (await import('ajv')).default;
                        const ajv = new Ajv({ allErrors: true });
                        const validate = ajv.compile(schema);
                        const valid = validate(data);
                        if (!valid && validate.errors) {
                            for (const err of validate.errors) {
                                structuralErrors.push({
                                    field: err.instancePath || '/',
                                    message: err.message ?? 'validation error',
                                });
                            }
                        }
                    } catch (e) {
                        structuralErrors.push({
                            field: '',
                            message: `Schema validation engine error: ${e}`,
                        });
                    }
                }

                if (structuralErrors.length > 0) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({
                            board: boardPath,
                            errors: structuralErrors,
                            warnings: [],
                        }))
                    ]);
                }

                // Semantic validation
                const result = semanticValidate(
                    data as { title: string; fields: Array<{ name: string; type: string; options: Array<{ name: string }> }>; items: Array<Record<string, unknown>> },
                    boardPath
                );
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(JSON.stringify(result))
                ]);
            }
        ));

        // Tool: jarvis_updateKanbanItem
        subs.push(api.registerTool(
            'jarvis_updateKanbanItem',
            'Updates fields on an existing kanban board item by ID.',
            async (options, token) => {
                const invalid = validateToolInput('jarvis_updateKanbanItem', options.input);
                if (invalid) { return errorResult(invalid); }
                const input = options.input as { itemId: number; changes: Record<string, string | string[]>; boardName?: string; ownerName?: string };
                const ownerResult = await resolveOwner(input.ownerName, api, token);
                if ('error' in ownerResult) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: ownerResult.error }))
                    ]);
                }

                const boardPath = resolveBoardPath(ownerResult.folder, input.boardName);
                return lockedBoardTool(boardPath, async () => {
                if (!fs.existsSync(boardPath)) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: 'board not found' }))
                    ]);
                }

                // 2. Read file and parse into round-trip representation (SPEC_KAN_UPDATE)
                let rawContent: string;
                try {
                    rawContent = fs.readFileSync(boardPath, 'utf-8');
                } catch (e) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: `failed to read file: ${e}` }))
                    ]);
                }

                const yaml = await import('yaml');
                let doc: import('yaml').Document;
                try {
                    doc = yaml.parseDocument(rawContent);
                } catch (e) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: `YAML parse error: ${e}` }))
                    ]);
                }

                // Read plain data from the document for lookup and validation
                const data = doc.toJSON() as {
                    items: Array<Record<string, unknown>>;
                    fields: Array<{ name: string; type: string; options?: Array<{ name: string }> }>;
                };

                // 3. Find item by id
                const itemIndex = data.items.findIndex(i => i.id === input.itemId);
                if (itemIndex === -1) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: `item with id ${input.itemId} not found` }))
                    ]);
                }

                // Validate all changes via shared helper (SPEC_KAN_WRITEVALID)
                const validationErr = validateItemValues(input.changes, data);
                if (validationErr) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: validationErr }))
                    ]);
                }

                // 4. Apply changes to the round-trip representation (Document node)
                const itemsSeq = doc.get('items') as import('yaml').YAMLSeq;
                const itemNode = itemsSeq.get(itemIndex) as import('yaml').YAMLMap;
                for (const [key, value] of Object.entries(input.changes)) {
                    itemNode.set(key, value);
                }

                // 6. Serialize round-trip representation back to file, unless the change breaks the board
                const writeError = await guardedWrite(boardPath, data, doc);
                if (writeError) { return errorResult(writeError); }

                log.info(`[Kanban] updated item #${input.itemId} in ${boardPath}`);
                // Trigger 3: direct panel refresh after tool write
                refreshKanbanPanel(boardPath);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(JSON.stringify({ path: boardPath, updated: true, itemId: input.itemId }))
                ]);
                });
            }
        ));

        // Tool: jarvis_addKanbanItem (SPEC_KAN_ADD)
        subs.push(api.registerTool(
            'jarvis_addKanbanItem',
            'Adds a new item to a kanban board. Auto-assigns id; validates values before writing.',
            async (options, token) => {
                const invalid = validateToolInput('jarvis_addKanbanItem', options.input);
                if (invalid) { return errorResult(invalid); }
                const input = options.input as {
                    id?: unknown; name: string; status?: string; labels?: string[]; notes?: string;
                    fields?: Record<string, string>; boardName?: string; ownerName?: string;
                };
                const ownerResult = await resolveOwner(input.ownerName, api, token);
                if ('error' in ownerResult) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: ownerResult.error }))
                    ]);
                }

                const boardPath = resolveBoardPath(ownerResult.folder, input.boardName);
                return lockedBoardTool(boardPath, async () => {
                if (!fs.existsSync(boardPath)) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: 'board not found' }))
                    ]);
                }

                let rawContent: string;
                try { rawContent = fs.readFileSync(boardPath, 'utf-8'); }
                catch (e) { return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(JSON.stringify({ error: `failed to read: ${e}` }))]); }

                const yaml = await import('yaml');
                let doc: import('yaml').Document;
                try { doc = yaml.parseDocument(rawContent); }
                catch (e) { return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(JSON.stringify({ error: `YAML parse error: ${e}` }))]); }

                const data = doc.toJSON() as {
                    nextId?: number;
                    fields: Array<{ name: string; type: string; options?: Array<{ name: string }> }>;
                    items: Array<Record<string, unknown>>;
                };

                // Rule 6: top-level keys outside the input schema; id is excluded here and keeps rule 1's error.
                const schemaKeys = new Set(['name', 'status', 'labels', 'notes', 'fields', 'boardName', 'ownerName']);
                for (const key of Object.keys(input)) {
                    if (key !== 'id' && !schemaKeys.has(key)) {
                        const declared = data.fields.map(f => f.name).join(', ');
                        return new vscode.LanguageModelToolResult([
                            new vscode.LanguageModelTextPart(JSON.stringify({
                                error: `Unknown parameter "${key}". Declared fields: ${declared}. Field values go under "fields".`,
                            }))
                        ]);
                    }
                }

                // Reject builtin property names in input.fields
                // id is left to validateItemValues, which owns its error (SPEC_KAN_WRITEVALID rule 1).
                const builtinProps = new Set(['name', 'status', 'labels', 'notes']);
                if (input.fields) {
                    for (const key of Object.keys(input.fields)) {
                        if (builtinProps.has(key)) {
                            return new vscode.LanguageModelToolResult([
                                new vscode.LanguageModelTextPart(JSON.stringify({
                                    error: `"${key}" must be set as a top-level parameter, not via fields.`,
                                }))
                            ]);
                        }
                    }
                }

                // Build values to validate
                const values: Record<string, unknown> = { ...(input.fields || {}) };
                if ('id' in input) { values.id = input.id; }
                if (input.status !== undefined) { values.status = input.status; }
                if (input.labels !== undefined) { values.labels = input.labels; }
                if (input.notes !== undefined) { values.notes = input.notes; }
                if (input.name !== undefined) { values.name = input.name; }

                const err = validateItemValues(values, data);
                if (err) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: err }))
                    ]);
                }

                // Determine id
                let itemId: number;
                if (data.nextId != null) {
                    itemId = data.nextId;
                } else {
                    const ids = data.items.map(i => (i.id as number) || 0);
                    itemId = ids.length > 0 ? Math.max(...ids) + 1 : 1;
                }

                // Default status
                const statusField = data.fields.find(f => f.name === 'status');
                const itemStatus = input.status ?? (statusField?.options?.[0]?.name ?? 'Backlog');

                // Build item
                const newItem: Record<string, unknown> = { id: itemId, name: input.name, status: itemStatus };
                if (input.labels) { newItem.labels = input.labels; }
                if (input.notes) { newItem.notes = input.notes; }
                if (input.fields) {
                    for (const [k, v] of Object.entries(input.fields)) {
                        newItem[k] = v;
                    }
                }

                // Append to items sequence
                const itemsSeq = doc.get('items') as import('yaml').YAMLSeq;
                itemsSeq.add(doc.createNode(newItem));

                // Set nextId
                doc.set('nextId', itemId + 1);

                const writeError = await guardedWrite(boardPath, data, doc);
                if (writeError) { return errorResult(writeError); }

                log.info(`[Kanban] added item #${itemId} to ${boardPath}`);
                refreshKanbanPanel(boardPath);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(JSON.stringify({ path: boardPath, added: true, itemId }))
                ]);
                });
            }
        ));

        // Tool: jarvis_deleteKanbanItem (SPEC_KAN_DELETE)
        subs.push(api.registerTool(
            'jarvis_deleteKanbanItem',
            'Deletes a kanban board item by ID. Never reuses the deleted id.',
            async (options, token) => {
                const invalid = validateToolInput('jarvis_deleteKanbanItem', options.input);
                if (invalid) { return errorResult(invalid); }
                const input = options.input as { itemId: number; boardName?: string; ownerName?: string };
                const ownerResult = await resolveOwner(input.ownerName, api, token);
                if ('error' in ownerResult) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: ownerResult.error }))
                    ]);
                }

                const boardPath = resolveBoardPath(ownerResult.folder, input.boardName);
                return lockedBoardTool(boardPath, async () => {
                if (!fs.existsSync(boardPath)) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: 'board not found' }))
                    ]);
                }

                let rawContent: string;
                try { rawContent = fs.readFileSync(boardPath, 'utf-8'); }
                catch (e) { return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(JSON.stringify({ error: `failed to read: ${e}` }))]); }

                const yaml = await import('yaml');
                let doc: import('yaml').Document;
                try { doc = yaml.parseDocument(rawContent); }
                catch (e) { return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(JSON.stringify({ error: `YAML parse error: ${e}` }))]); }

                const data = doc.toJSON() as { items: Array<Record<string, unknown>>; nextId?: number };
                const itemIndex = data.items.findIndex(i => i.id === input.itemId);
                if (itemIndex === -1) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: 'item not found', itemId: input.itemId }))
                    ]);
                }

                // Without this, a later add re-derives the deleted id as max(existing ids) + 1.
                if (data.nextId == null) {
                    doc.set('nextId', Math.max(...data.items.map(i => (i.id as number) || 0)) + 1);
                }

                const itemsSeq = doc.get('items') as import('yaml').YAMLSeq;
                itemsSeq.delete(itemIndex);

                const writeError = await guardedWrite(boardPath, data, doc);
                if (writeError) { return errorResult(writeError); }

                log.info(`[Kanban] deleted item #${input.itemId} from ${boardPath}`);
                refreshKanbanPanel(boardPath);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(JSON.stringify({ path: boardPath, deleted: true, itemId: input.itemId }))
                ]);
                });
            }
        ));

        // Shared by the read-only query tools (SPEC_KAN_LIST step 2-3, SPEC_KAN_FILTERVALUES step 1-2):
        // owner, board file and parsing; the query logic itself is in boardQuery.ts.
        async function loadBoardForQuery(
            api: JarvisCoreApi,
            input: { boardName?: string; ownerName?: string },
            token: vscode.CancellationToken
        ): Promise<{ error: string } | { boardPath: string; data: BoardData }> {
            const ownerResult = await resolveOwner(input.ownerName, api, token);
            if ('error' in ownerResult) { return { error: ownerResult.error }; }

            const boardPath = resolveBoardPath(ownerResult.folder, input.boardName);
            if (!fs.existsSync(boardPath)) { return { error: 'board not found' }; }

            let rawContent: string;
            try { rawContent = fs.readFileSync(boardPath, 'utf-8'); }
            catch (e) { return { error: `failed to read: ${e}` }; }

            const yaml = await import('yaml');
            try { return { boardPath, data: yaml.parse(rawContent) as BoardData }; }
            catch (e) { return { error: `YAML parse error: ${e}` }; }
        }

        const asResult = (value: unknown) =>
            new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(JSON.stringify(value))]);

        // Tool: jarvis_listKanbanItems (SPEC_KAN_LIST)
        subs.push(api.registerTool(
            'jarvis_listKanbanItems',
            'Lists kanban board items, optionally filtered by status, labels or declared field values. Returns a compact projection (id, name, status, labels) per item; details: true returns the full items.',
            async (options, token) => {
                const input = options.input as { status?: string; labels?: string[]; fields?: unknown; details?: unknown; boardName?: string; ownerName?: string };

                // The board is not read for an invalid `details` (REQ_KAN_LIST AC-9).
                const badDetails = detailsError(input.details);
                if (badDetails) { return asResult({ error: badDetails }); }

                const loaded = await loadBoardForQuery(api, input, token);
                if ('error' in loaded) { return asResult({ error: loaded.error }); }

                const selected = selectItems(loaded.data, { status: input.status, labels: input.labels, fields: input.fields, details: input.details === true });
                if ('error' in selected) { return asResult({ error: selected.error }); }

                return asResult({ path: loaded.boardPath, count: selected.items.length, items: selected.items });
            }
        ));

        // Tool: jarvis_listKanbanFilterValues (SPEC_KAN_FILTERVALUES)
        subs.push(api.registerTool(
            'jarvis_listKanbanFilterValues',
            'Lists the status values (columns, empty ones included), the options of the other single-select fields and the labels of a kanban board with the number of cards for each, to build list filters.',
            async (options, token) => {
                const input = options.input as { boardName?: string; ownerName?: string };

                const loaded = await loadBoardForQuery(api, input, token);
                if ('error' in loaded) { return asResult({ error: loaded.error }); }

                const values = filterValues(loaded.data);
                if ('error' in values) { return asResult({ error: values.error }); }

                return asResult({ path: loaded.boardPath, statuses: values.statuses, fields: values.fields, labels: values.labels });
            }
        ));

        // Tool: jarvis_updateKanbanFields (SPEC_KAN_FIELDS)
        subs.push(api.registerTool(
            'jarvis_updateKanbanFields',
            'Adds or removes field definitions or options on a kanban board.',
            async (options, token) => {
                const invalid = validateToolInput('jarvis_updateKanbanFields', options.input);
                if (invalid) { return errorResult(invalid); }
                const input = options.input as {
                    operation: 'addField' | 'removeField' | 'addOption' | 'removeOption';
                    fieldName: string;
                    fieldType?: 'single_select' | 'text';
                    options?: Array<{ name: string; color?: string }>;
                    optionName?: string;
                    optionColor?: string;
                    boardName?: string;
                    ownerName?: string;
                };
                const ownerResult = await resolveOwner(input.ownerName, api, token);
                if ('error' in ownerResult) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: ownerResult.error }))
                    ]);
                }

                const boardPath = resolveBoardPath(ownerResult.folder, input.boardName);
                return lockedBoardTool(boardPath, async () => {
                if (!fs.existsSync(boardPath)) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: 'board not found' }))
                    ]);
                }

                let rawContent: string;
                try { rawContent = fs.readFileSync(boardPath, 'utf-8'); }
                catch (e) { return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(JSON.stringify({ error: `failed to read: ${e}` }))]); }

                const yaml = await import('yaml');
                let doc: import('yaml').Document;
                try { doc = yaml.parseDocument(rawContent); }
                catch (e) { return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(JSON.stringify({ error: `YAML parse error: ${e}` }))]); }

                const data = doc.toJSON() as {
                    fields: Array<{ name: string; type: string; options?: Array<{ name: string; color?: string }> }>;
                    items: Array<Record<string, unknown>>;
                };

                const fieldsSeq = doc.get('fields') as import('yaml').YAMLSeq;

                const makeError = (msg: string) => new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(JSON.stringify({ error: msg }))
                ]);

                switch (input.operation) {
                    case 'addField': {
                        if (input.fieldName === 'status') {
                            return makeError('Cannot add a field named "status" — it already exists as the column driver.');
                        }
                        if (data.fields.some(f => f.name === input.fieldName)) {
                            return makeError(`Field "${input.fieldName}" already exists.`);
                        }
                        const ftype = input.fieldType ?? 'text';
                        if (ftype === 'single_select' && (!input.options || input.options.length === 0)) {
                            return makeError('A single_select field requires at least one option.');
                        }
                        if (ftype === 'text' && input.options && input.options.length > 0) {
                            return makeError('A text field must not have options.');
                        }
                        const newField: Record<string, unknown> = { name: input.fieldName, type: ftype };
                        if (ftype === 'single_select') { newField.options = input.options; }
                        fieldsSeq.add(doc.createNode(newField));
                        break;
                    }
                    case 'removeField': {
                        if (input.fieldName === 'status') {
                            return makeError('Cannot remove the "status" field.');
                        }
                        const fieldIdx = data.fields.findIndex(f => f.name === input.fieldName);
                        if (fieldIdx === -1) {
                            return makeError(`Field "${input.fieldName}" not found.`);
                        }
                        // Reference guard
                        const referencingIds = data.items
                            .filter(i => input.fieldName in i)
                            .map(i => i.id);
                        if (referencingIds.length > 0) {
                            return makeError(`Cannot remove field "${input.fieldName}" — referenced by items: ${referencingIds.join(', ')}`);
                        }
                        fieldsSeq.delete(fieldIdx);
                        break;
                    }
                    case 'addOption': {
                        const field = data.fields.find(f => f.name === input.fieldName);
                        if (!field) { return makeError(`Field "${input.fieldName}" not found.`); }
                        if (field.type === 'text') { return makeError(`Cannot add options to a text field.`); }
                        if (!input.optionName) { return makeError('optionName is required.'); }
                        if (field.options?.some(o => o.name === input.optionName)) {
                            return makeError(`Option "${input.optionName}" already exists on field "${input.fieldName}".`);
                        }
                        const fieldIdx2 = data.fields.indexOf(field);
                        const fieldNode = fieldsSeq.get(fieldIdx2) as import('yaml').YAMLMap;
                        let optionsSeq = fieldNode.get('options') as import('yaml').YAMLSeq | undefined;
                        if (!optionsSeq) {
                            fieldNode.set('options', doc.createNode([]));
                            optionsSeq = fieldNode.get('options') as import('yaml').YAMLSeq;
                        }
                        const optNode: Record<string, string> = { name: input.optionName };
                        if (input.optionColor) { optNode.color = input.optionColor; }
                        optionsSeq.add(doc.createNode(optNode));
                        break;
                    }
                    case 'removeOption': {
                        const field2 = data.fields.find(f => f.name === input.fieldName);
                        if (!field2) { return makeError(`Field "${input.fieldName}" not found.`); }
                        if (field2.type === 'text') { return makeError(`Cannot remove options from a text field.`); }
                        if (!input.optionName) { return makeError('optionName is required.'); }
                        if (!field2.options || field2.options.length === 0) {
                            return makeError(`Field "${input.fieldName}" has no options.`);
                        }
                        const optIdx = field2.options.findIndex(o => o.name === input.optionName);
                        if (optIdx === -1) {
                            return makeError(`Option "${input.optionName}" not found on field "${input.fieldName}".`);
                        }
                        if (field2.options.length === 1) {
                            return makeError(`Cannot remove the last option from field "${input.fieldName}".`);
                        }
                        // Reference guard
                        const refIds = data.items
                            .filter(i => i[input.fieldName] === input.optionName)
                            .map(i => i.id);
                        if (refIds.length > 0) {
                            return makeError(`Cannot remove option "${input.optionName}" — referenced by items: ${refIds.join(', ')}`);
                        }
                        const fIdx = data.fields.indexOf(field2);
                        const fNode = fieldsSeq.get(fIdx) as import('yaml').YAMLMap;
                        const oSeq = fNode.get('options') as import('yaml').YAMLSeq;
                        oSeq.delete(optIdx);
                        break;
                    }
                    default:
                        return makeError(`Unknown operation "${input.operation}".`);
                }

                const writeError = await guardedWrite(boardPath, data, doc);
                if (writeError) { return makeError(writeError); }

                log.info(`[Kanban] ${input.operation} "${input.fieldName}" on ${boardPath}`);
                refreshKanbanPanel(boardPath);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(JSON.stringify({ path: boardPath, updated: true, operation: input.operation }))
                ]);
                });
            }
        ));

        // Tool: jarvis_openKanbanBoard
        subs.push(api.registerTool(
            'jarvis_openKanbanBoard',
            'Opens a kanban board in the webview renderer.',
            async (options, token) => {
                const input = options.input as { boardName?: string; ownerName?: string };
                const ownerResult = await resolveOwner(input.ownerName, api, token);
                if ('error' in ownerResult) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: ownerResult.error }))
                    ]);
                }

                const boardPath = resolveBoardPath(ownerResult.folder, input.boardName);
                if (!fs.existsSync(boardPath)) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: 'board not found' }))
                    ]);
                }

                await vscode.commands.executeCommand('jarvis.openKanbanBoard', { filePath: boardPath });
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(JSON.stringify({ opened: true, path: boardPath }))
                ]);
            }
        ));
        return vscode.Disposable.from(...subs);
    };

    let featureHandle: vscode.Disposable | undefined;
    const applyEnabled = (): void => {
        if (isKanbanEnabled() && !featureHandle) {
            rebuildIndex(api);
            featureHandle = registerFeature();
        } else if (!isKanbanEnabled() && featureHandle) {
            featureHandle.dispose();
            featureHandle = undefined;
        }
    };
    context.subscriptions.push(
        { dispose: () => { featureHandle?.dispose(); featureHandle = undefined; } },
        vscode.workspace.onDidChangeConfiguration(event => {
            if (event.affectsConfiguration('jarvis.kanban.enabled')) { applyEnabled(); }
        }),
    );
    applyEnabled();
}

export function deactivate(): void {
    // no-op: panel disposal handled by kanbanPanel.ts
}
