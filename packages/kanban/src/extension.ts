// Implementation: DES_KAN_MODULE, DES_KAN_DISCOVER, DES_KAN_CREATE, DES_KAN_VERIFY, DES_KAN_OPEN, DES_KAN_UX, DES_KAN_UPDATE, DES_KAN_LIST, DES_KAN_FILTERVALUES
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
import {
    addBoardItem,
    computeBoardVersion,
    configureDefaultSchemaPath,
    deleteBoardItem,
    guardedWrite as guardedBoardWrite,
    loadSchemaFromPath,
    semanticValidate,
    staleRefFailure,
    updateBoardItem,
    ValidationFinding,
} from './boardMutations';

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

function errorResult(message: string): vscode.LanguageModelToolResult {
    return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(JSON.stringify({ error: message }))]);
}

function mutationErrorResult(result: { code: string; error: string; currentVersion?: string }): vscode.LanguageModelToolResult {
    if (result.code === 'staleRef') {
        return new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(JSON.stringify({
            error: result.error,
            code: result.code,
            currentVersion: result.currentVersion,
        }))]);
    }
    return errorResult(result.error);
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
    const schemaPath = vscode.Uri.joinPath(extensionUri, 'schemas', 'kanban.schema.json').fsPath;
    const loaded = loadSchemaFromPath(schemaPath);
    if (!('error' in loaded)) { kanbanSchema = loaded; }
    return loaded;
}

// ── Pre-write board guard (DES_KAN_SCHEMAGUARD) ───────────────────────

async function guardedWrite(boardPath: string, before: unknown, doc: import('yaml').Document): Promise<{ ok: true; version: string } | { ok: false; error: string }> {
    const schemaPath = extensionUri ? vscode.Uri.joinPath(extensionUri, 'schemas', 'kanban.schema.json').fsPath : undefined;
    return guardedBoardWrite(boardPath, before, doc, schemaPath);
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

    // Store extensionUri for schema resolution (DES_KAN_MODULE AC-8)
    extensionUri = context.extensionUri;
    configureDefaultSchemaPath(vscode.Uri.joinPath(context.extensionUri, 'schemas', 'kanban.schema.json').fsPath);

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

    // ── Asset provisioning (DES_MOD_SKILL_PROVISION) ──────────────────

    registerKanbanProvisioning(context, api, log);

    // ── Custom Editor ──────────────────────────────────────────────────

    context.subscriptions.push(
        vscode.window.registerCustomEditorProvider(
            'jarvis.kanbanEditor',
            new KanbanEditorProvider(context, log),
            { webviewOptions: { retainContextWhenHidden: true } }
        )
    );

    // ── Feature registration (DES_KAN_ENABLE) ─────────────────────────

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

        // Refresh command (DES_KAN_REFRESH): the Uri comes from the title bar; the Command Palette falls back to the active tab.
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
                    const initialYaml = skeletonYaml(title);
                    try {
                        await writeFileAtomic(boardPath, initialYaml);
                    } catch (error) {
                        return new vscode.LanguageModelToolResult([
                            new vscode.LanguageModelTextPart(JSON.stringify({ error: `write failed: ${error}` }))
                        ]);
                    }
                    rebuildIndex(api);
                    log.info(`[Kanban] created board: ${boardPath}`);
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ path: boardPath, version: computeBoardVersion(initialYaml) }))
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
                const input = options.input as { itemId: number; changes: Record<string, string | string[]>; expectedVersion: string; boardName?: string; ownerName?: string };
                const ownerResult = await resolveOwner(input.ownerName, api, token);
                if ('error' in ownerResult) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: ownerResult.error }))
                    ]);
                }

                const boardPath = resolveBoardPath(ownerResult.folder, input.boardName);
                const schemaPath = extensionUri ? vscode.Uri.joinPath(extensionUri, 'schemas', 'kanban.schema.json').fsPath : undefined;
                const result = await updateBoardItem(boardPath, {
                    itemId: input.itemId,
                    changes: input.changes,
                    expectedVersion: input.expectedVersion,
                }, { schemaPath });
                if (!result.ok) { return mutationErrorResult(result); }

                log.info(`[Kanban] updated item #${input.itemId} in ${boardPath}`);
                // Trigger 3: direct panel refresh after tool write
                refreshKanbanPanel(boardPath);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(JSON.stringify({ path: boardPath, updated: true, itemId: input.itemId, version: result.version }))
                ]);
            }
        ));

        // Tool: jarvis_addKanbanItem (DES_KAN_ADD)
        subs.push(api.registerTool(
            'jarvis_addKanbanItem',
            'Adds a new item to a kanban board. Auto-assigns id; validates values before writing.',
            async (options, token) => {
                const invalid = validateToolInput('jarvis_addKanbanItem', options.input);
                if (invalid) { return errorResult(invalid); }
                const input = options.input as {
                    id?: unknown; name: string; status?: string; labels?: string[]; notes?: string;
                    fields?: Record<string, string>; expectedVersion?: string; boardName?: string; ownerName?: string;
                };
                const ownerResult = await resolveOwner(input.ownerName, api, token);
                if ('error' in ownerResult) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: ownerResult.error }))
                    ]);
                }

                const boardPath = resolveBoardPath(ownerResult.folder, input.boardName);
                // Rule 6: top-level keys outside the input schema; id is excluded here and keeps rule 1's error.
                const schemaKeys = new Set(['name', 'status', 'labels', 'notes', 'fields', 'expectedVersion', 'boardName', 'ownerName']);
                const unknownTopKeys = Object.keys(input).filter(key => key !== 'id' && !schemaKeys.has(key));
                if (unknownTopKeys.length > 0) {
                    return lockedBoardTool(boardPath, async () => {
                        if (!fs.existsSync(boardPath)) { return errorResult('board not found'); }
                        let rawContent: string;
                        try { rawContent = fs.readFileSync(boardPath, 'utf-8'); }
                        catch (e) { return errorResult(`failed to read: ${e}`); }
                        const yaml = await import('yaml');
                        let data: { fields: Array<{ name: string }> };
                        try { data = yaml.parse(rawContent) as { fields: Array<{ name: string }> }; }
                        catch (e) { return errorResult(`YAML parse error: ${e}`); }
                        const declared = data.fields.map(f => f.name).join(', ');
                        return errorResult(`Unknown parameter "${unknownTopKeys[0]}". Declared fields: ${declared}. Field values go under "fields".`);
                    });
                }

                const schemaPath = extensionUri ? vscode.Uri.joinPath(extensionUri, 'schemas', 'kanban.schema.json').fsPath : undefined;
                const result = await addBoardItem(boardPath, {
                    item: {
                        ...('id' in input ? { id: input.id } : {}),
                        name: input.name,
                        status: input.status,
                        labels: input.labels,
                        notes: input.notes,
                        fields: input.fields,
                    },
                    expectedVersion: input.expectedVersion,
                }, { schemaPath });
                if (!result.ok) { return mutationErrorResult(result); }

                log.info(`[Kanban] added item #${result.itemId} to ${boardPath}`);
                refreshKanbanPanel(boardPath);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(JSON.stringify({ path: boardPath, added: true, itemId: result.itemId, version: result.version }))
                ]);
            }
        ));

        // Tool: jarvis_deleteKanbanItem (DES_KAN_DELETE)
        subs.push(api.registerTool(
            'jarvis_deleteKanbanItem',
            'Deletes a kanban board item by ID. Never reuses the deleted id.',
            async (options, token) => {
                const invalid = validateToolInput('jarvis_deleteKanbanItem', options.input);
                if (invalid) { return errorResult(invalid); }
                const input = options.input as { itemId: number; expectedVersion: string; boardName?: string; ownerName?: string };
                const ownerResult = await resolveOwner(input.ownerName, api, token);
                if ('error' in ownerResult) {
                    return new vscode.LanguageModelToolResult([
                        new vscode.LanguageModelTextPart(JSON.stringify({ error: ownerResult.error }))
                    ]);
                }

                const boardPath = resolveBoardPath(ownerResult.folder, input.boardName);
                const schemaPath = extensionUri ? vscode.Uri.joinPath(extensionUri, 'schemas', 'kanban.schema.json').fsPath : undefined;
                const result = await deleteBoardItem(boardPath, {
                    itemId: input.itemId,
                    expectedVersion: input.expectedVersion,
                }, { schemaPath });
                if (!result.ok) {
                    if (result.code === 'error' && result.error === 'item not found') {
                        return new vscode.LanguageModelToolResult([
                            new vscode.LanguageModelTextPart(JSON.stringify({ error: 'item not found', itemId: input.itemId }))
                        ]);
                    }
                    return mutationErrorResult(result);
                }

                log.info(`[Kanban] deleted item #${input.itemId} from ${boardPath}`);
                refreshKanbanPanel(boardPath);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(JSON.stringify({ path: boardPath, deleted: true, itemId: input.itemId, version: result.version }))
                ]);
            }
        ));

        // Shared by the read-only query tools (DES_KAN_LIST step 2-3, DES_KAN_FILTERVALUES step 1-2):
        // owner, board file and parsing; the query logic itself is in boardQuery.ts.
        async function loadBoardForQuery(
            api: JarvisCoreApi,
            input: { boardName?: string; ownerName?: string },
            token: vscode.CancellationToken
        ): Promise<{ error: string } | { boardPath: string; data: BoardData; version: string }> {
            const ownerResult = await resolveOwner(input.ownerName, api, token);
            if ('error' in ownerResult) { return { error: ownerResult.error }; }

            const boardPath = resolveBoardPath(ownerResult.folder, input.boardName);
            if (!fs.existsSync(boardPath)) { return { error: 'board not found' }; }

            let rawContent: string;
            try { rawContent = fs.readFileSync(boardPath, 'utf-8'); }
            catch (e) { return { error: `failed to read: ${e}` }; }

            const yaml = await import('yaml');
            try { return { boardPath, data: yaml.parse(rawContent) as BoardData, version: computeBoardVersion(rawContent) }; }
            catch (e) { return { error: `YAML parse error: ${e}` }; }
        }

        const asResult = (value: unknown) =>
            new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart(JSON.stringify(value))]);

        // Tool: jarvis_listKanbanItems (DES_KAN_LIST)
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

                return asResult({ path: loaded.boardPath, version: loaded.version, count: selected.items.length, items: selected.items });
            }
        ));

        // Tool: jarvis_listKanbanFilterValues (DES_KAN_FILTERVALUES)
        subs.push(api.registerTool(
            'jarvis_listKanbanFilterValues',
            'Lists the status values (columns, empty ones included), the options of the other single-select fields and the labels of a kanban board with the number of cards for each, to build list filters.',
            async (options, token) => {
                const input = options.input as { boardName?: string; ownerName?: string };

                const loaded = await loadBoardForQuery(api, input, token);
                if ('error' in loaded) { return asResult({ error: loaded.error }); }

                const values = filterValues(loaded.data);
                if ('error' in values) { return asResult({ error: values.error }); }

                return asResult({ path: loaded.boardPath, version: loaded.version, statuses: values.statuses, fields: values.fields, labels: values.labels });
            }
        ));

        // Tool: jarvis_updateKanbanFields (DES_KAN_FIELDS)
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
                    expectedVersion: string;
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

                const currentVersion = computeBoardVersion(rawContent);
                if (input.expectedVersion !== currentVersion) {
                    return mutationErrorResult(staleRefFailure(input.expectedVersion, currentVersion));
                }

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

                const written = await guardedWrite(boardPath, data, doc);
                if (!written.ok) { return makeError(written.error); }

                log.info(`[Kanban] ${input.operation} "${input.fieldName}" on ${boardPath}`);
                refreshKanbanPanel(boardPath);
                return new vscode.LanguageModelToolResult([
                    new vscode.LanguageModelTextPart(JSON.stringify({ path: boardPath, updated: true, operation: input.operation, version: written.version }))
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
