// Implementation: SPEC_MSG_WSREGISTRY
// Requirements: REQ_MSG_WSREGISTRY, REQ_ACTOR_ADDRESS
// No `vscode` import: the extension passes the workspace facts in.
//
// Per-user local registry of the open Jarvis workspaces under ~/.jarvis/workspaces/, one file per root
// workspace. It is how a workspace finds another one to message; a workspace is online while its heartbeat is fresh.

import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as crypto from 'crypto';

export interface WorkspaceRegistryEntry {
    id: string;           // `${slug}-${sha256(normalizedRoot).slice(0, 8)}`
    name: string;         // path.basename(rootPath)
    rootPath: string;     // normalised absolute path
    actorsFolder: string; // resolved absolute path of jarvis.actors.folder
    messagesDir: string;  // resolved absolute path of <rootPath>/.jarvis/messages
    lastSeen: string;     // ISO 8601 UTC
}

export type WorkspaceLookup =
    | { status: 'found'; entry: WorkspaceRegistryEntry; online: boolean }
    | { status: 'unknown'; known: WorkspaceRegistryEntry[] }
    | { status: 'ambiguous'; matches: WorkspaceRegistryEntry[] };

export const HEARTBEAT_INTERVAL_MS = 60_000;
export const ONLINE_THRESHOLD_MS = 150_000;

export function defaultRegistryDir(): string {
    return process.env.JARVIS_WORKSPACE_REGISTRY_DIR || path.join(os.homedir(), '.jarvis', 'workspaces');
}

export function normalizeRoot(rootPath: string): string {
    const resolved = path.resolve(rootPath).replace(/[\\/]+$/, '');
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

export function workspaceId(rootPath: string): string {
    const slug = path.basename(rootPath).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'workspace';
    const hash = crypto.createHash('sha256').update(normalizeRoot(rootPath)).digest('hex').slice(0, 8);
    return `${slug}-${hash}`;
}

/** A linked Git worktree has a `.git` file pointing into `<repo>/.git/worktrees/`; it never registers. */
export function isGitWorktree(rootPath: string): boolean {
    const gitPath = path.join(rootPath, '.git');
    try {
        if (!fs.statSync(gitPath).isFile()) { return false; }
        const text = fs.readFileSync(gitPath, 'utf8').trim();
        return text.startsWith('gitdir:') && /[\\/]worktrees[\\/]/.test(text);
    } catch {
        return false;
    }
}

export interface WorkspaceFacts {
    rootPath: string;
    actorsFolder: string;
    messagesDir: string;
}

/** Writes (or refreshes) the entry of a root workspace atomically; returns undefined for a linked Git worktree. */
export function registerWorkspace(facts: WorkspaceFacts, registryDir: string = defaultRegistryDir(), now: Date = new Date()): WorkspaceRegistryEntry | undefined {
    if (isGitWorktree(facts.rootPath)) { return undefined; }
    const rootPath = path.resolve(facts.rootPath);
    const entry: WorkspaceRegistryEntry = {
        id: workspaceId(rootPath),
        name: path.basename(rootPath),
        rootPath,
        actorsFolder: path.resolve(facts.actorsFolder),
        messagesDir: path.resolve(facts.messagesDir),
        lastSeen: now.toISOString(),
    };
    fs.mkdirSync(registryDir, { recursive: true });
    const tmp = path.join(registryDir, `.${entry.id}.json.tmp`);
    fs.writeFileSync(tmp, JSON.stringify(entry, null, 2));
    fs.renameSync(tmp, path.join(registryDir, `${entry.id}.json`));
    return entry;
}

/**
 * Starts the heartbeat of a workspace: registers now and refreshes `lastSeen` every minute.
 * `facts` is read on every beat, so a changed `jarvis.actors.folder` is picked up. Returns a disposer.
 */
export function startWorkspaceHeartbeat(facts: () => WorkspaceFacts, registryDir: string = defaultRegistryDir(), onError: (err: unknown) => void = () => undefined): () => void {
    const beat = (): void => { try { registerWorkspace(facts(), registryDir); } catch (err) { onError(err); } };
    beat();
    const timer = setInterval(beat, HEARTBEAT_INTERVAL_MS);
    timer.unref?.();
    return () => clearInterval(timer);
}

function parseEntry(filePath: string): WorkspaceRegistryEntry | undefined {
    try {
        const raw = JSON.parse(fs.readFileSync(filePath, 'utf8')) as Partial<WorkspaceRegistryEntry>;
        if (typeof raw.id !== 'string' || typeof raw.name !== 'string' || typeof raw.rootPath !== 'string'
            || typeof raw.actorsFolder !== 'string' || typeof raw.messagesDir !== 'string' || typeof raw.lastSeen !== 'string') { return undefined; }
        return raw as WorkspaceRegistryEntry;
    } catch {
        return undefined;
    }
}

/** All registered workspaces; malformed files are skipped, entries whose root no longer exists are pruned. */
export function listWorkspaces(registryDir: string = defaultRegistryDir()): WorkspaceRegistryEntry[] {
    let names: string[];
    try { names = fs.readdirSync(registryDir); } catch { return []; }
    const entries: WorkspaceRegistryEntry[] = [];
    for (const name of names.filter(n => !n.startsWith('.') && n.endsWith('.json')).sort()) {
        const filePath = path.join(registryDir, name);
        const entry = parseEntry(filePath);
        if (!entry) { continue; }
        if (!fs.existsSync(entry.rootPath)) {
            try { fs.unlinkSync(filePath); } catch { /* best-effort */ }
            continue;
        }
        entries.push(entry);
    }
    return entries;
}

export function isOnline(entry: WorkspaceRegistryEntry, now: Date = new Date()): boolean {
    const seen = Date.parse(entry.lastSeen);
    return Number.isFinite(seen) && now.getTime() - seen <= ONLINE_THRESHOLD_MS;
}

/** Resolves a workspace token: the exact `id` first, then the exact `name`; several names are ambiguous. */
export function resolveWorkspace(token: string, registryDir: string = defaultRegistryDir(), now: Date = new Date()): WorkspaceLookup {
    const all = listWorkspaces(registryDir);
    const byId = all.find(e => e.id === token);
    if (byId) { return { status: 'found', entry: byId, online: isOnline(byId, now) }; }
    const byName = all.filter(e => e.name === token);
    if (byName.length === 1) { return { status: 'found', entry: byName[0], online: isOnline(byName[0], now) }; }
    if (byName.length > 1) { return { status: 'ambiguous', matches: byName }; }
    return { status: 'unknown', known: all };
}

/** The token that names a workspace in an address: its basename when unique among the registered ones, else its `id`. */
export function workspaceToken(entry: WorkspaceRegistryEntry, all: WorkspaceRegistryEntry[]): string {
    return all.filter(e => e.name === entry.name).length > 1 ? entry.id : entry.name;
}
