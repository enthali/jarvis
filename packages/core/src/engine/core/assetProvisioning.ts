// Implementation: SPEC_MOD_SKILL_PROVISION, SPEC_MOD_SKILL_MANIFEST
// Requirements: REQ_MOD_SKILL_PROVISION, REQ_MOD_SKILL_ORPHAN, REQ_MOD_SKILL_OPTOUT

import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import { getWorkspaceRoot } from './configPaths';
import type { ModuleAssetConfig } from './types';

const MANIFEST_KEY_PREFIX = 'jarvis.provisioned.';

let log: vscode.LogOutputChannel | undefined;

export function setAssetProvisioningLogger(logger: vscode.LogOutputChannel): void {
    log = logger;
}

export function readAssetProvisioningOverrides(): Record<string, boolean> {
    const raw = vscode.workspace.getConfiguration('jarvis.provisioning').get<unknown>('assets', {});
    const overrides: Record<string, boolean> = Object.create(null);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) { return overrides; }
    for (const [key, value] of Object.entries(raw)) {
        const name = key.trim();
        if (name && typeof value === 'boolean') { overrides[name] = value; }
    }
    return overrides;
}

export function warnUnownedAssets(paths: ReadonlySet<string>): void {
    if (paths.size === 0) { return; }
    void vscode.window.showWarningMessage(
        `Jarvis left these existing files untouched: ${[...paths].join(', ')}. To use the versions bundled with Jarvis, move or rename these files, then enable the assets again.`,
    ).then(undefined, err => log?.warn(`[AssetProvisioning] Cannot show collision warning: ${err instanceof Error ? err.message : err}`));
}

function isAssetEnabled(name: string, namespace: string, overrides: Record<string, boolean>): boolean {
    if (Object.hasOwn(overrides, name)) { return overrides[name]; }
    if (Object.hasOwn(overrides, namespace)) { return overrides[namespace]; }
    return true;
}

/** Workspace-relative POSIX path from an absolute path. */
function toRelPosix(absPath: string, root: string): string {
    return path.relative(root, absPath).split(path.sep).join('/');
}

/** Compare two files byte-for-byte. */
function filesEqual(a: string, b: string): boolean {
    try {
        const bufA = fs.readFileSync(a);
        const bufB = fs.readFileSync(b);
        return bufA.equals(bufB);
    } catch {
        return false;
    }
}

/** List regular files recursively beneath `dir`, with relative paths. */
function listFilesRecursive(dir: string, relative = '', includeSymlinks = false): string[] {
    const files: string[] = [];
    let entries: fs.Dirent[];
    try { entries = fs.readdirSync(path.join(dir, relative), { withFileTypes: true }); }
    catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') { return files; }
        throw err;
    }
    for (const entry of entries) {
        const child = path.join(relative, entry.name);
        if (entry.isDirectory()) {
            files.push(...listFilesRecursive(dir, child, includeSymlinks));
        } else if (entry.isFile() || (includeSymlinks && entry.isSymbolicLink())) {
            files.push(child);
        }
    }
    return files;
}

function isUnder(parent: string, child: string): boolean {
    const rel = path.relative(parent, child);
    return rel !== '' && !rel.startsWith(`..${path.sep}`) && rel !== '..' && !path.isAbsolute(rel);
}

function manifestOwnsFile(previousManifest: readonly string[], root: string, target: string): boolean {
    return previousManifest.some(rel => {
        const owned = path.resolve(root, rel.split('/').join(path.sep));
        if (owned === target) { return true; }
        return isUnder(owned, target);
    });
}

function ownedManifestFiles(
    previousManifest: readonly string[],
    root: string,
    bundleTargets: ReadonlySet<string>,
): { files: Set<string>; retained: string[] } {
    const owned = new Set<string>();
    const retained: string[] = [];
    for (const rel of previousManifest) {
        const abs = path.resolve(root, rel.split('/').join(path.sep));
        let stat: fs.Stats;
        try { stat = fs.statSync(abs); }
        catch (err) {
            if ((err as NodeJS.ErrnoException).code === 'ENOENT') { continue; }
            log?.warn(`[AssetProvisioning] Cannot inspect ${rel}: ${err instanceof Error ? err.message : String(err)}`);
            retained.push(rel);
            continue;
        }
        if (stat.isDirectory()) {
            const migratedTargets = [...bundleTargets].filter(target => isUnder(abs, target));
            if (migratedTargets.length === 0) {
                log?.warn(`[AssetProvisioning] Cannot verify legacy directory ownership at ${rel}; leaving its files untouched.`);
                retained.push(rel);
                continue;
            }
            for (const target of migratedTargets) { owned.add(target); }
        } else if (stat.isFile()) {
            owned.add(abs);
        }
    }
    return { files: owned, retained };
}

function pruneEmptySkillParents(start: string, root: string): void {
    const boundary = path.resolve(root, '.github', 'skills');
    let current = path.dirname(start);
    while (isUnder(boundary, current)) {
        try {
            if (fs.readdirSync(current).length > 0) { return; }
            fs.rmdirSync(current);
        } catch (err) {
            if ((err as NodeJS.ErrnoException).code !== 'ENOENT') { throw err; }
        }
        current = path.dirname(current);
    }
}

function removeOwnedFile(root: string, target: string): boolean {
    try {
        fs.unlinkSync(target);
    } catch (err) {
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') { return true; }
        log?.warn(`[AssetProvisioning] Cannot remove ${toRelPosix(target, root)}: ${err instanceof Error ? err.message : String(err)}`);
        return false;
    }
    try {
        pruneEmptySkillParents(target, root);
    } catch (err) {
        log?.warn(`[AssetProvisioning] Cannot prune empty skill parent for ${toRelPosix(target, root)}: ${err instanceof Error ? err.message : String(err)}`);
    }
    return true;
}

/** Recursively provision only files that are new or already manifest-owned. */
function copySkillFiles(
    src: string,
    dest: string,
    root: string,
    previousManifest: readonly string[],
): string[] {
    const written: string[] = [];
    for (const relative of listFilesRecursive(src)) {
        const srcPath = path.join(src, relative);
        const destPath = path.join(dest, relative);
        if (fs.existsSync(destPath) && !manifestOwnsFile(previousManifest, root, destPath)) {
            log?.warn(`[AssetProvisioning] Skipping unowned collision at ${toRelPosix(destPath, root)}.`);
            continue;
        }
        fs.mkdirSync(path.dirname(destPath), { recursive: true });
        if (!filesEqual(srcPath, destPath)) {
            fs.copyFileSync(srcPath, destPath);
        }
        written.push(toRelPosix(destPath, root));
    }
    return written;
}

/** Enumerate immediate subdirectories of a directory. Returns [] if missing. */
function listSubdirs(dir: string): string[] {
    try {
        return fs.readdirSync(dir, { withFileTypes: true })
            .filter(e => e.isDirectory())
            .map(e => e.name);
    } catch {
        return [];
    }
}

/** Enumerate immediate files of a directory. Returns [] if missing. */
function listFiles(dir: string): string[] {
    try {
        return fs.readdirSync(dir, { withFileTypes: true })
            .filter(e => e.isFile())
            .map(e => e.name);
    } catch {
        return [];
    }
}

/** Normalised absolute path, POSIX slashes, no trailing slash, lowercased on Windows. */
function normalizedTargetKey(folder: string): string {
    const normalised = path.resolve(folder).split(path.sep).join('/').replace(/\/+$/, '');
    return process.platform === 'win32' ? normalised.toLowerCase() : normalised;
}

/** Runs calls with the same key one after the other (SPEC_MOD_SKILL_PROVISION AC-10). */
const chains = new Map<string, Promise<void>>();

function serialized(key: string, work: () => Promise<void>): Promise<void> {
    const run = (chains.get(key) ?? Promise.resolve()).then(work, work);
    const tail = run.catch(() => undefined);
    chains.set(key, tail);
    void tail.then(() => { if (chains.get(key) === tail) { chains.delete(key); } });
    return run;
}

/** Provisions `config` into `targetDir`, or into the workspace root when omitted. */
export async function provisionModuleAssets(
    ctx: vscode.ExtensionContext,
    config: ModuleAssetConfig,
    targetDir?: string,
    collisionPaths?: Set<string>,
): Promise<void> {
    // Step 1: target folder
    const workspaceRoot = getWorkspaceRoot();
    const root = targetDir ?? workspaceRoot;
    if (!root) {
        log?.warn(`[AssetProvisioning] No workspace folder open — skipping provisioning for "${config.namespace}".`);
        return;
    }
    const isRootTarget = !workspaceRoot || normalizedTargetKey(root) === normalizedTargetKey(workspaceRoot);
    if (!isRootTarget && !fs.existsSync(root)) {
        log?.info(`[AssetProvisioning] Target folder ${root} does not exist — skipping "${config.namespace}".`);
        return;
    }

    const manifestKey = MANIFEST_KEY_PREFIX + config.namespace + (isRootTarget ? '' : '@' + normalizedTargetKey(root));
    const collisions = collisionPaths ?? new Set<string>();
    await serialized(manifestKey, () => provisionTarget(ctx, config, root, manifestKey, collisions));
    if (!collisionPaths) { warnUnownedAssets(collisions); }
}

async function provisionTarget(
    ctx: vscode.ExtensionContext,
    config: ModuleAssetConfig,
    root: string,
    manifestKey: string,
    collisions: Set<string>,
): Promise<void> {
    const previousManifest: string[] = ctx.workspaceState.get(manifestKey, []);
    const skillPrefixes = [`${config.namespace}-`, `${config.namespace}.`];
    const instructionPrefix = `${config.namespace}.`;
    const skillsTargetDir = path.join(root, '.github', 'skills');
    const instrTargetDir = path.join(root, '.github', 'instructions');
    const overrides = readAssetProvisioningOverrides();
    const skillEntries = config.skillsSourceDir ? listSubdirs(config.skillsSourceDir) : [];
    const instrEntries = config.instructionsSourceDir ? listFiles(config.instructionsSourceDir) : [];
    const bundleTargets = new Set<string>();
    const bundleReadRetained = new Set<string>();
    for (const name of skillEntries) {
        if (!skillPrefixes.some(prefix => name.startsWith(prefix))) { continue; }
        const skillRoot = path.join(skillsTargetDir, name);
        try {
            for (const relative of listFilesRecursive(path.join(config.skillsSourceDir!, name))) {
                bundleTargets.add(path.resolve(skillRoot, relative));
            }
        } catch (err) {
            log?.warn(`[AssetProvisioning] Cannot read bundled skill "${name}": ${err instanceof Error ? err.message : String(err)}`);
            if (!config.excludeSkills?.includes(name) && isAssetEnabled(name, config.namespace, overrides)) {
                for (const rel of previousManifest) {
                    const owned = path.resolve(root, rel.split('/').join(path.sep));
                    if (owned === skillRoot || isUnder(skillRoot, owned)) { bundleReadRetained.add(rel); }
                }
            }
        }
    }
    for (const name of instrEntries) {
        if (config.excludeInstructions?.includes(name) || !name.startsWith(instructionPrefix)) { continue; }
        bundleTargets.add(path.resolve(instrTargetDir, name));
    }
    const inspection = ownedManifestFiles(previousManifest, root, bundleTargets);
    const previousOwnedFiles = inspection.files;
    const notified = new Set(config.notifyUnownedAssets ?? []);
    const collectUnowned = (file: string): void => {
        const absolute = path.resolve(file);
        const uncertain = inspection.retained.some(rel => {
            const retained = path.resolve(root, rel.split('/').join(path.sep));
            return retained === absolute || isUnder(retained, absolute);
        });
        if (uncertain || previousOwnedFiles.has(absolute)) { return; }
        try {
            fs.lstatSync(absolute);
            collisions.add(`${toRelPosix(absolute, root)} (in ${root})`);
        } catch (err) {
            if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
                log?.warn(`[AssetProvisioning] Cannot inspect ${toRelPosix(absolute, root)} for collisions: ${err instanceof Error ? err.message : err}`);
            }
        }
    };
    for (const name of instrEntries) {
        if (notified.has(name) && name.startsWith(instructionPrefix)) {
            collectUnowned(path.join(instrTargetDir, name));
        }
    }
    for (const name of skillEntries) {
        if (!notified.has(name) || !skillPrefixes.some(prefix => name.startsWith(prefix))) { continue; }
        const skillRoot = path.join(skillsTargetDir, name);
        try {
            if (fs.lstatSync(skillRoot).isDirectory()) {
                for (const relative of listFilesRecursive(skillRoot, '', true)) {
                    collectUnowned(path.join(skillRoot, relative));
                }
            } else {
                collectUnowned(skillRoot);
            }
        } catch (err) {
            if ((err as NodeJS.ErrnoException).code !== 'ENOENT') {
                log?.warn(`[AssetProvisioning] Cannot inspect skill "${name}" for collisions: ${err instanceof Error ? err.message : err}`);
            }
        }
    }
    const retainedManifest = [...new Set([
        ...inspection.retained,
        ...(config.enabled === false ? [] : bundleReadRetained),
    ])];

    // Step 2: enabled === false → de-provision
    if (config.enabled === false) {
        const failed = [...retainedManifest];
        for (const file of previousOwnedFiles) {
            if (!removeOwnedFile(root, file)) { failed.push(toRelPosix(file, root)); }
        }
        await ctx.workspaceState.update(manifestKey, [...new Set(failed)]);
        log?.info(`[AssetProvisioning] De-provisioned ${previousOwnedFiles.size - failed.length} asset(s) for "${config.namespace}".`);
        return;
    }

    // Step 3: enumerate the bundle
    const currentManifest: string[] = [...retainedManifest];

    // -- Skills (subdirectories) --
    for (const name of skillEntries) {
        // Step 4: validate namespace prefix
        if (!skillPrefixes.some(prefix => name.startsWith(prefix))) {
            log?.warn(`[AssetProvisioning] Skipping skill "${name}" — does not start with "${skillPrefixes.join('" or "')}".`);
            continue;
        }
        if (config.excludeSkills?.includes(name) || !isAssetEnabled(name, config.namespace, overrides)) { continue; }
        const srcDir = path.join(config.skillsSourceDir!, name);
        const destDir = path.join(skillsTargetDir, name);
        try {
            currentManifest.push(...copySkillFiles(srcDir, destDir, root, previousManifest));
        } catch (e) {
            log?.warn(`[AssetProvisioning] Failed to provision skill "${name}": ${e}`);
        }
    }

    // -- Instructions (files) --
    for (const name of instrEntries) {
        if (config.excludeInstructions?.includes(name)) { continue; }
        if (!name.startsWith(instructionPrefix)) {
            log?.warn(`[AssetProvisioning] Skipping instruction "${name}" — does not start with "${instructionPrefix}".`);
            continue;
        }
        if (!isAssetEnabled(name, config.namespace, overrides)) { continue; }
        const srcFile = path.join(config.instructionsSourceDir!, name);
        const destFile = path.join(instrTargetDir, name);
        const relPosix = toRelPosix(destFile, root);
        try {
            if (fs.existsSync(destFile) && !manifestOwnsFile(previousManifest, root, destFile)) {
                log?.warn(`[AssetProvisioning] Skipping unowned collision at ${relPosix}.`);
                continue;
            }
            fs.mkdirSync(instrTargetDir, { recursive: true });
            if (!filesEqual(srcFile, destFile)) {
                fs.copyFileSync(srcFile, destFile);
            }
            currentManifest.push(relPosix);
        } catch (e) {
            log?.warn(`[AssetProvisioning] Failed to provision instruction "${name}": ${e}`);
        }
    }

    // Step 6: cleanup orphans — entries in previous manifest not in current
    const currentSet = new Set(currentManifest);
    for (const file of previousOwnedFiles) {
        const rel = toRelPosix(file, root);
        if (currentSet.has(rel)) { continue; }
        if (!removeOwnedFile(root, file)) { currentManifest.push(rel); }
    }

    // Persist manifest
    const finalManifest = [...new Set(currentManifest)];
    await ctx.workspaceState.update(manifestKey, finalManifest);
    log?.info(`[AssetProvisioning] Provisioned ${finalManifest.length} asset(s) for "${config.namespace}".`);
}
