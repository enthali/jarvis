// Implementation: SPEC_PIM_DEFAULTACTOR
// Requirements: REQ_PIM_DEFAULTACTOR
// Strictly provider-agnostic default PIM Actor provisioning; never starts a chat session or writes under .github/skills.

import * as fs from 'fs';
import * as path from 'path';

export const DEFAULT_ACTOR_SETTING = 'jarvis.pim.defaultActor';
export const DEFAULT_ACTOR_NAME = 'Jarvis';
export const DEFAULT_ACTORS_FOLDER = '.jarvis/actors';
export const DEFAULT_ACTOR_SUMMARY = 'Default PIM mail triage and catch-all Actor.';

const RESERVED_WINDOWS_NAMES = /^(CON|PRN|AUX|NUL|COM[1-9]|LPT[1-9])(\..*)?$/i;

export interface DefaultActorLog {
    warn(message: string): void;
    info?(message: string): void;
}

export interface DefaultActorDeps {
    getDefaultActorSetting: () => string;
    getActorsFolderSetting: () => string;
    resolveWorkspaceRoot: () => string | undefined;
    listActors: () => readonly { name: string }[];
    seedDir: string;
    log: DefaultActorLog;
}

export type EnsureDefaultActorResult =
    | { status: 'disabled' }
    | { status: 'invalid'; rule: string }
    | { status: 'noWorkspace' }
    | { status: 'exists'; name: string }
    | { status: 'created'; name: string; createdFiles: string[] };

/**
 * Mirrors core Actor-name rules (`validateActorName`).
 * Returns a short description of the violated rule, or `undefined` when valid.
 */
export function validateDefaultActorName(name: string): string | undefined {
    if (name.includes('@')) { return 'must not contain @'; }
    if (/[\\/:*?"<>|]/.test(name)) { return 'must not contain path or forbidden characters'; }
    if (/[\x00-\x1f\x7f]/.test(name)) { return 'must not contain control characters'; }
    if (/^\.+$/.test(name)) { return 'must not consist only of dots'; }
    if (RESERVED_WINDOWS_NAMES.test(name)) { return 'must not be a reserved device name'; }
    if (name.toLowerCase() === 'skills') { return 'must not be named "skills"'; }
    return undefined;
}

/** Writes a file exclusively (`wx`), leaving any existing file untouched. */
function writeExclusive(filePath: string, content: string): boolean {
    try {
        fs.writeFileSync(filePath, content, { encoding: 'utf8', flag: 'wx' });
        return true;
    } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'EEXIST') { return false; }
        throw err;
    }
}

function buildActorYaml(name: string): string {
    const safeName = JSON.stringify(name);
    const safeSummary = JSON.stringify(DEFAULT_ACTOR_SUMMARY);
    return `name: ${safeName}\nsummary: ${safeSummary}\n`;
}

/**
 * Idempotently provisions the default PIM Actor on disk without starting a chat session,
 * sending a message, or registering a heartbeat job (SPEC_PIM_DEFAULTACTOR).
 */
export function ensureDefaultActor(deps: DefaultActorDeps): EnsureDefaultActorResult {
    const name = deps.getDefaultActorSetting().trim();
    if (!name) { return { status: 'disabled' }; }

    const rule = validateDefaultActorName(name);
    if (rule) {
        deps.log.warn(`[PIM] default Actor name "${name}" rejected: ${rule}`);
        return { status: 'invalid', rule };
    }

    const workspaceRoot = deps.resolveWorkspaceRoot();
    if (!workspaceRoot) { return { status: 'noWorkspace' }; }

    const configuredFolder = deps.getActorsFolderSetting().trim() || DEFAULT_ACTORS_FOLDER;
    const actorsDir = path.isAbsolute(configuredFolder)
        ? configuredFolder
        : path.join(workspaceRoot, configuredFolder);
    const actorDir = path.join(actorsDir, name);
    const actorYamlPath = path.join(actorDir, 'actor.yaml');

    const existsInScan = deps.listActors().some(actor => actor.name.toLowerCase() === name.toLowerCase());
    if (existsInScan || fs.existsSync(actorYamlPath)) {
        return { status: 'exists', name };
    }

    const seedContextPath = path.join(deps.seedDir, 'context.md');
    const seedRoutingPath = path.join(deps.seedDir, 'memory', 'routing-rules.md');
    const seedContext = fs.readFileSync(seedContextPath, 'utf8');
    const seedRouting = fs.readFileSync(seedRoutingPath, 'utf8');

    const memoryDir = path.join(actorDir, 'memory');
    fs.mkdirSync(memoryDir, { recursive: true });

    const createdFiles: string[] = [];
    if (writeExclusive(actorYamlPath, buildActorYaml(name))) { createdFiles.push('actor.yaml'); }
    if (writeExclusive(path.join(actorDir, 'context.md'), seedContext)) { createdFiles.push('context.md'); }
    if (writeExclusive(path.join(memoryDir, 'routing-rules.md'), seedRouting)) { createdFiles.push('memory/routing-rules.md'); }

    if (createdFiles.length > 0) {
        deps.log.info?.(`[PIM] provisioned default Actor "${name}" (${createdFiles.join(', ')})`);
    }
    return { status: 'created', name, createdFiles };
}
