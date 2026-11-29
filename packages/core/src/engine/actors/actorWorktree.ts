// Implementation: SPEC_ACTOR_WORKTREE
// Requirements: REQ_ACTOR_WORKTREE, REQ_ACTOR_WORKTREECREATE
// The only module that knows where a worktree is and how Git is asked about it.

import { execFile } from 'child_process';
import * as path from 'path';

/** `<dirname(root)>/<basename(root)>.worktrees/<worktree>`; `root` is the first workspace folder. */
export function worktreeFolder(root: string, worktree: string): string {
    return path.join(path.dirname(root), `${path.basename(root)}.worktrees`, worktree);
}

/** Working folder of an Actor: the root for a root Actor, the folder of its worktree otherwise. */
export function actorWorkingFolder(root: string, actor: { worktree?: string }): string {
    return actor.worktree ? worktreeFolder(root, actor.worktree) : root;
}

/** Comparison key of a folder: normalised, no trailing separator, case-insensitive on Windows. */
export function folderComparisonKey(folder: string): string {
    const normalised = path.normalize(folder).replace(/[\\/]+$/, '');
    return process.platform === 'win32' ? normalised.toLowerCase() : normalised;
}

function git(root: string, args: string[]): Promise<string> {
    return new Promise((resolve, reject) => {
        execFile('git', args, { cwd: root, windowsHide: true, maxBuffer: 10 * 1024 * 1024 }, (error, stdout, stderr) => {
            if (error) {
                const firstLine = `${stderr}`.split(/\r?\n/).find(line => line.trim()) ?? error.message;
                reject(new Error(firstLine.trim()));
            } else {
                resolve(stdout);
            }
        });
    });
}

/** Absolute folders of `git worktree list --porcelain` in `root`; `[]` when Git fails. */
export async function listGitWorktrees(root: string): Promise<string[]> {
    try {
        const out = await git(root, ['worktree', 'list', '--porcelain']);
        return out.split(/\r?\n/)
            .filter(line => line.startsWith('worktree '))
            .map(line => path.normalize(line.slice('worktree '.length).trim()));
    } catch {
        return [];
    }
}

/** True when `folder` is one of the worktrees Git lists for `root`. */
export async function gitWorktreeExists(root: string, folder: string): Promise<boolean> {
    const want = folderComparisonKey(folder);
    return (await listGitWorktrees(root)).some(entry => folderComparisonKey(entry) === want);
}

/** `git worktree add --detach <folder>` in `root`. The parent folder is created by Git. */
export async function createGitWorktree(root: string, folder: string): Promise<void> {
    try {
        await git(root, ['worktree', 'add', '--detach', folder]);
    } catch (err) {
        throw new Error(`worktree creation failed: ${err instanceof Error ? err.message : err}`);
    }
}
