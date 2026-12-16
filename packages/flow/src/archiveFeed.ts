// Implementation: SPEC_FLOW_ARCHIVEWATCH (ArchiveFeed, cache registry)
// Requirements: REQ_FLOW_DATASOURCE, REQ_FLOW_WEBVIEWPANEL, REQ_FLOW_LOGVIEWER

import * as vscode from 'vscode';
import * as path from 'path';
import { ArchiveCache } from './dataService';

export const WATCH_DEBOUNCE_MS = 150;

export interface ArchiveFeed {
    /** Cache of the resolved root's archive; undefined while no workspace root resolves. */
    readonly cache: ArchiveCache | undefined;
    /** Fires once per coalesced burst of archive/*.json create/change/delete events. */
    onDidChange(listener: () => void): vscode.Disposable;
    /** Re-resolves the root; when its comparison key changed, swaps cache lease and watcher. Returns whether it changed. */
    rebind(): boolean;
    dispose(): void;
}

/** Folder-resolution of a workspace root, injected by extension.ts (coreApi.resolveWorkspaceRoot). */
export interface RootResolver {
    resolveRoot(): string | undefined;
}

export function rootKey(root: string | undefined): string | undefined {
    if (!root) { return undefined; }
    return process.platform === 'win32' ? path.normalize(root).toLowerCase() : path.normalize(root);
}

const registry = new Map<string, { cache: ArchiveCache; leases: number }>();

/** AC-3: one ArchiveCache per archive directory, dropped with its last lease. */
function acquireCache(archiveDir: string): { cache: ArchiveCache; release: () => void } {
    const key = rootKey(archiveDir)!;
    let slot = registry.get(key);
    if (!slot) {
        slot = { cache: new ArchiveCache(archiveDir), leases: 0 };
        registry.set(key, slot);
    }
    slot.leases++;
    const held = slot;
    let released = false;
    return {
        cache: held.cache,
        release: () => {
            if (released) { return; }
            released = true;
            if (--held.leases === 0) { registry.delete(key); }
        },
    };
}

export function createArchiveFeed(resolver: RootResolver): ArchiveFeed {
    const listeners = new Set<() => void>();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let key: string | undefined;
    let lease: ReturnType<typeof acquireCache> | undefined;
    let watcher: vscode.FileSystemWatcher | undefined;
    let watcherSubscriptions: vscode.Disposable[] = [];

    function notify(uri: vscode.Uri): void {
        if (path.basename(uri.fsPath).startsWith('.')) { return; }
        if (timer) { clearTimeout(timer); }
        timer = setTimeout(() => {
            timer = undefined;
            for (const listener of [...listeners]) { listener(); }
        }, WATCH_DEBOUNCE_MS);
    }

    function release(): void {
        for (const s of watcherSubscriptions) { s.dispose(); }
        watcherSubscriptions = [];
        watcher?.dispose();
        watcher = undefined;
        lease?.release();
        lease = undefined;
        if (timer) { clearTimeout(timer); timer = undefined; }
    }

    function acquire(root: string | undefined): void {
        key = rootKey(root);
        if (!root) { return; }
        lease = acquireCache(path.join(root, '.jarvis', 'messages', 'archive'));
        // The base is the messages folder, so a not yet existing archive/ needs no separate handling (AC-1).
        watcher = vscode.workspace.createFileSystemWatcher(
            new vscode.RelativePattern(vscode.Uri.file(path.join(root, '.jarvis', 'messages')), 'archive/*.json')
        );
        watcherSubscriptions = [watcher.onDidCreate(notify), watcher.onDidChange(notify), watcher.onDidDelete(notify)];
    }

    acquire(resolver.resolveRoot());

    return {
        get cache(): ArchiveCache | undefined { return lease?.cache; },
        onDidChange(listener: () => void): vscode.Disposable {
            listeners.add(listener);
            return new vscode.Disposable(() => { listeners.delete(listener); });
        },
        rebind(): boolean {
            const root = resolver.resolveRoot();
            if (rootKey(root) === key) { return false; }
            release();
            acquire(root);
            return true;
        },
        dispose(): void {
            release();
            listeners.clear();
        },
    };
}
