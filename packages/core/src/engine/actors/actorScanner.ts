// Implementation: DES_ACTOR_SCANNER
// Requirements: REQ_ACTOR_SCHEMA, REQ_ACTOR_ACTIVATION, REQ_ACTOR_TREE, REQ_EXP_REACTIVECACHE, REQ_CFG_SCANINTERVAL

import * as fs from 'fs';
import * as path from 'path';
import * as yaml from 'js-yaml';
import * as vscode from 'vscode';
import { getWorkspaceRoot } from '../core/configPaths';
import { actorWorkingFolder, folderComparisonKey } from './actorWorktree';

/** One Actor as discovered from `<actorsFolder>/<name>/actor.yaml` or `<actorsFolder>/<worktree>/<name>/actor.yaml`. */
export interface ActorEntry {
    id: string;      // absolute path of actor.yaml
    name: string;      // canonical name: bare for a root Actor, `<local>@<worktree>` for an addressable worktree Actor; the raw name when not addressable
    localName: string; // name within its location, without `@<worktree>`
    summary: string;   // "" when absent
    folder: string;    // absolute Actor folder
    worktree?: string; // worktree group folder name; absent for a root Actor (DES_ACTOR_WORKTREE)
    address?: string;  // canonical address (DES_ACTOR_ADDRESS); absent when the entry violates REQ_ACTOR_WORKTREE AC-9
}

/** Canonical address: the name for a root Actor, `name@worktree` otherwise; undefined when either part contains "@". */
export function canonicalAddress(name: string, worktree?: string): string | undefined {
    if (name.includes('@') || (worktree?.includes('@') ?? false)) { return undefined; }
    return worktree ? `${name}@${worktree}` : name;
}

export type CrossWorkspaceAddress =
    | { kind: 'local' }
    | { kind: 'cross'; actorPart: string; workspace: string }
    | { kind: 'invalid' };

/** DES_ACTOR_ADDRESS AC-9: `<actorPart>:<workspace>` with exactly one ":" and two non-empty parts; no ":" is a local address. */
export function parseCrossWorkspaceAddress(input: string): CrossWorkspaceAddress {
    const parts = (input ?? '').split(':');
    if (parts.length === 1) { return { kind: 'local' }; }
    if (parts.length !== 2 || !parts[0] || !parts[1]) { return { kind: 'invalid' }; }
    return { kind: 'cross', actorPart: parts[0], workspace: parts[1] };
}

export type ActorLookup =
    | { status: 'found'; actor: ActorEntry }
    | { status: 'unknown' }
    | { status: 'ambiguous'; matches: ActorEntry[] };

/** `Actor name "<name>" is ambiguous: <folder>, <folder>` (REQ_ACTOR_SCHEMA AC-7). */
export function ambiguousActorMessage(name: string, matches: ActorEntry[]): string {
    return `Actor name "${name}" is ambiguous: ${matches.map(m => m.folder).join(', ')}`;
}

/**
 * The single source of Actors. Every consumer — the ACTORS view, the Actor
 * tools, the injection primitive, destination validation for heartbeat,
 * reminders and messages, and JarvisCoreApi.listActors() — reads this cache.
 * No other component enumerates Actor folders (DES_ACTOR_SCANNER).
 */
export class ActorScanner {
    private _actors: ActorEntry[] = [];
    private _timer: ReturnType<typeof setInterval> | undefined;
    private _rescanPromise: Promise<void> | undefined;
    private _fallbackScanDue = true;
    private readonly _onDidScan = new vscode.EventEmitter<void>();

    /** Fired after every completed rescan, changed or not (DES_ENG_ACTORINDICATOR). */
    readonly onDidScan: vscode.Event<void> = this._onDidScan.event;

    constructor(
        private readonly _resolveRoot: () => string,
        private readonly _onDidChange: () => void,
        private readonly _resolveWorkspaceRoot: () => string | undefined = getWorkspaceRoot,
    ) {}

    /** Sorted like the tree (localeCompare, base sensitivity). */
    get actors(): ActorEntry[] {
        return this._actors;
    }

    getActor(id: string): ActorEntry | undefined {
        return this._actors.find(a => a.id === id);
    }

    /**
     * The one place that turns a name into an Actor: `found` for exactly one
     * matching entry, `unknown` for none, `ambiguous` (with every match) for
     * several. Never picks one of several (REQ_ACTOR_SCHEMA AC-7).
     */
    resolveName(name: string, worktree?: string): ActorLookup {
        const matches = this._actors.filter(a => a.localName === name && a.address !== undefined && a.worktree === worktree);
        if (matches.length === 0) { return { status: 'unknown' }; }
        if (matches.length > 1) { return { status: 'ambiguous', matches }; }
        return { status: 'found', actor: matches[0] };
    }

    /** DES_ACTOR_ADDRESS: `name` (location `from`), `name@` (root) or `name@worktree`; anything else is unknown. */
    resolveAddress(input: string, from?: string): ActorLookup {
        const parts = (input ?? '').split('@');
        if (parts.length > 2 || !parts[0]) { return { status: 'unknown' }; }
        if (parts.length === 1) { return this.resolveName(parts[0], from); }
        return this.resolveName(parts[0], parts[1] || undefined);
    }

    /** The spelling of `canonical` that an Actor in location `from` passes back as `session`: a worktree Actor always as `name@worktree`, a root Actor as `name@` from a worktree and bare from the root; `canonical` when unknown. */
    relativeAddress(canonical: string, from?: string): string {
        if (canonical.includes(':')) { return canonical; } // a sender of another workspace is already the address to reply to
        const actor = this._actors.find(a => a.address === canonical);
        if (!actor) { return canonical; }
        if (actor.worktree !== undefined) { return canonical; }
        return from === undefined ? actor.localName : `${actor.localName}@`;
    }

    /** The Actor whose name is `title` and whose working folder is `workingFolder`; undefined unless exactly one matches. */
    actorOfChat(title: string, workingFolder: string): ActorEntry | undefined {
        const root = this._resolveWorkspaceRoot();
        if (!root || !workingFolder) { return undefined; }
        const want = folderComparisonKey(workingFolder);
        const matches = this._actors.filter(a => a.name === title
            && folderComparisonKey(actorWorkingFolder(root, a)) === want);
        return matches.length === 1 ? matches[0] : undefined;
    }

    /** An event or on-demand scan: the next timer tick has nothing left to do. */
    rescan(): Promise<void> {
        this._fallbackScanDue = false;
        return this._startRescan();
    }

    /** A rescan already in flight is not started twice — returns the same promise. */
    private _startRescan(): Promise<void> {
        if (this._rescanPromise) { return this._rescanPromise; }
        const promise = this._doRescan().finally(() => {
            if (this._rescanPromise === promise) { this._rescanPromise = undefined; }
        });
        this._rescanPromise = promise;
        return promise;
    }

    private async _doRescan(): Promise<void> {
        const actors = await this._scanRoot(this._resolveRoot());
        if (!actorsEqual(actors, this._actors)) {
            this._actors = actors;
            this._onDidChange();
        }
        this._onDidScan.fire();
    }

    private async _scanRoot(folder: string): Promise<ActorEntry[]> {
        if (!folder) { return []; }
        let entries: fs.Dirent[];
        try {
            entries = await fs.promises.readdir(folder, { withFileTypes: true });
        } catch {
            return [];
        }

        const actors: ActorEntry[] = [];
        for (const entry of entries) {
            if (!entry.isDirectory() || entry.name.toLowerCase() === 'skills') { continue; }
            const actorFolder = path.join(folder, entry.name);
            const actorFile = path.join(actorFolder, 'actor.yaml');
            if (await exists(actorFile)) {
                actors.push(await readActor(actorFile, actorFolder, entry.name));
                continue;
            }
            // No actor.yaml: the folder is the group of the worktree of that name, scanned one level deep.
            let children: fs.Dirent[];
            try {
                children = await fs.promises.readdir(actorFolder, { withFileTypes: true });
            } catch {
                continue;
            }
            for (const child of children) {
                if (!child.isDirectory()) { continue; }
                const childFolder = path.join(actorFolder, child.name);
                const childFile = path.join(childFolder, 'actor.yaml');
                if (await exists(childFile)) {
                    actors.push(await readActor(childFile, childFolder, child.name, entry.name));
                }
            }
        }
        const byText = (x: string, y: string) => x.localeCompare(y, undefined, { sensitivity: 'base' });
        actors.sort((a, b) => (a.worktree === undefined ? 0 : 1) - (b.worktree === undefined ? 0 : 1)
            || byText(a.worktree ?? '', b.worktree ?? '')
            || byText(a.name, b.name));
        return actors;
    }

    private _timerTick(): void {
        const shouldScan = this._fallbackScanDue;
        this._fallbackScanDue = true;
        if (shouldScan) { void this._startRescan(); }
    }

    /** Owned fallback rescan — a plain setInterval, not a heartbeat job. */
    startTimer(minutes: number): void {
        this.stopTimer();
        if (minutes > 0) {
            this._timer = setInterval(() => { this._timerTick(); }, minutes * 60_000);
        }
    }

    stopTimer(): void {
        if (this._timer) {
            clearInterval(this._timer);
            this._timer = undefined;
        }
    }

    dispose(): void {
        this.stopTimer();
        this._onDidScan.dispose();
    }
}

async function exists(filePath: string): Promise<boolean> {
    try {
        await fs.promises.access(filePath);
        return true;
    } catch {
        return false;
    }
}

async function readActor(actorFile: string, folder: string, fallbackName: string, worktree?: string): Promise<ActorEntry> {
    const build = (rawName: string, summary: string): ActorEntry => {
        const entry: ActorEntry = { id: actorFile, name: rawName, localName: rawName, summary, folder };
        if (worktree === undefined) {
            if (!rawName.includes('@')) { entry.address = rawName; }
            return entry;
        }
        entry.worktree = worktree;
        if (worktree.includes('@')) { return entry; }
        const suffix = `@${worktree}`;
        const local = rawName.includes('@') ? (rawName.endsWith(suffix) ? rawName.slice(0, -suffix.length) : undefined) : rawName;
        if (local && !local.includes('@')) {
            entry.localName = local;
            entry.name = entry.address = `${local}${suffix}`;
        }
        return entry;
    };
    const fallback = worktree === undefined ? fallbackName : `${fallbackName}@${worktree}`;
    try {
        const document = yaml.load(await fs.promises.readFile(actorFile, 'utf8')) as Record<string, unknown> | undefined;
        const name = document?.['name'];
        const summary = document?.['summary'];
        // A legacy `agent` key, if present, is not read (REQ_ACTOR_SCHEMA AC-2).
        return build(typeof         name === 'string' && name ? name : fallback, typeof summary === 'string' ? summary : '');
    } catch {
                return build(fallback, '');
    }
}

function actorsEqual(a: ActorEntry[], b: ActorEntry[]): boolean {
    if (a.length !== b.length) { return false; }
    for (let i = 0; i < a.length; i++) {
        const x = a[i], y = b[i];
        if (x.id !== y.id || x.name !== y.name || x.localName !== y.localName || x.summary !== y.summary || x.folder !== y.folder
            || x.worktree !== y.worktree || x.address !== y.address) {
            return false;
        }
    }
    return true;
}