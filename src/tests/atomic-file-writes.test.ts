import { afterEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import {
    canonicalPath as canonicalCorePath,
    withPathLock as withCorePathLock,
    writeFileAtomicSync,
} from '../../packages/core/src/engine/core/atomicWrite';
import {
    canonicalPath as canonicalKanbanPath,
    withPathLock as withKanbanPathLock,
    writeFileAtomic,
} from '../../packages/kanban/src/atomicWrite';

function tempDirectory(): string {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-atomic-write-'));
}

function tempFiles(directory: string): string[] {
    return fs.readdirSync(directory).filter(name => name.endsWith('.tmp'));
}

afterEach(() => vi.restoreAllMocks());

describe('atomic write helpers', () => {
    it('serializes same-path synchronous reminder mutations and releases after a rejection', async () => {
        const root = tempDirectory();
        const target = path.join(root, 'reminders.yaml');
        const order: number[] = [];
        try {
            await expect(withCorePathLock(target, () => { throw new Error('first'); })).rejects.toThrow('first');
            await Promise.all([1, 2, 3].map(value =>
                withCorePathLock(target, async () => {
                    await new Promise(resolve => setTimeout(resolve, 10 - value));
                    order.push(value);
                })
            ));
            expect(order).toEqual([1, 2, 3]);
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });

    it('does not serialize distinct Kanban board paths', async () => {
        const root = tempDirectory();
        const entered: string[] = [];
        let releaseFirst: () => void = () => {};
        const held = new Promise<void>(resolve => { releaseFirst = resolve; });
        try {
            const first = withKanbanPathLock(path.join(root, 'one.yaml'), async () => {
                entered.push('one');
                await held;
            });
            await Promise.resolve();
            await withKanbanPathLock(path.join(root, 'two.yaml'), () => {
                entered.push('two');
            });
            expect(entered).toEqual(['one', 'two']);
            releaseFirst();
            await first;
        } finally {
            releaseFirst();
            fs.rmSync(root, { recursive: true, force: true });
        }
    });

    it('canonicalizes directory aliases to the same lock identity', async () => {
        const root = tempDirectory();
        const realDirectory = path.join(root, 'real');
        const aliasDirectory = path.join(root, 'alias');
        fs.mkdirSync(realDirectory);
        fs.symlinkSync(realDirectory, aliasDirectory, process.platform === 'win32' ? 'junction' : 'dir');
        const realTarget = path.join(realDirectory, 'kanban.yaml');
        const aliasTarget = path.join(aliasDirectory, 'kanban.yaml');
        fs.writeFileSync(realTarget, '0');
        let release: () => void = () => {};
        const held = new Promise<void>(resolve => { release = resolve; });
        try {
            expect(canonicalKanbanPath(aliasTarget)).toBe(canonicalKanbanPath(realTarget));
            const first = withKanbanPathLock(realTarget, async () => { await held; });
            await Promise.resolve();
            let secondEntered = false;
            const second = withKanbanPathLock(aliasTarget, () => { secondEntered = true; });
            await new Promise(resolve => setTimeout(resolve, 10));
            expect(secondEntered).toBe(false);
            release();
            await Promise.all([first, second]);
            expect(secondEntered).toBe(true);
            expect(canonicalCorePath(aliasTarget)).toBe(canonicalCorePath(realTarget));
        } finally {
            release();
            fs.rmSync(root, { recursive: true, force: true });
        }
    });

    it('preserves reminders.yaml and removes the temp file when synchronous replacement fails', () => {
        const root = tempDirectory();
        const target = path.join(root, 'reminders.yaml');
        try {
            fs.writeFileSync(target, 'before');
            expect(() => writeFileAtomicSync(target, 'after', {
                replaceFile: () => { throw new Error('rename failed'); },
            })).toThrow('rename failed');
            expect(fs.readFileSync(target, 'utf8')).toBe('before');
            expect(tempFiles(root)).toEqual([]);
            writeFileAtomicSync(target, 'recovered');
            expect(fs.readFileSync(target, 'utf8')).toBe('recovered');
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });

    it('preserves a Kanban board and removes the temp file when asynchronous replacement fails', async () => {
        const root = tempDirectory();
        const target = path.join(root, 'kanban.yaml');
        try {
            fs.writeFileSync(target, 'before');
            await expect(writeFileAtomic(target, 'after', {
                replaceFile: async () => { throw new Error('rename failed'); },
            })).rejects.toThrow('rename failed');
            expect(fs.readFileSync(target, 'utf8')).toBe('before');
            expect(tempFiles(root)).toEqual([]);
            await writeFileAtomic(target, 'recovered');
            expect(fs.readFileSync(target, 'utf8')).toBe('recovered');
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });

    it('reports synchronous cleanup failure with the original error and temp path', () => {
        const root = tempDirectory();
        const target = path.join(root, 'reminders.yaml');
        fs.writeFileSync(target, 'before');
        try {
            expect(() => writeFileAtomicSync(target, 'after', {
                replaceFile: () => { throw new Error('rename failed'); },
                removeTemp: tempPath => {
                    throw Object.assign(new Error(`cannot remove ${tempPath}`), { code: 'EPERM' });
                },
            })).toThrow(/rename failed.*cleanup failed for .*\.tmp.*EPERM/s);
            expect(fs.readFileSync(target, 'utf8')).toBe('before');
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });

    it('reports asynchronous cleanup failure with the original error and temp path', async () => {
        const root = tempDirectory();
        const target = path.join(root, 'kanban.yaml');
        fs.writeFileSync(target, 'before');
        try {
            await expect(writeFileAtomic(target, 'after', {
                replaceFile: async () => { throw new Error('rename failed'); },
                removeTemp: async tempPath => {
                    throw Object.assign(new Error(`cannot remove ${tempPath}`), { code: 'EPERM' });
                },
            })).rejects.toThrow(/rename failed.*cleanup failed for .*\.tmp.*EPERM/s);
            expect(fs.readFileSync(target, 'utf8')).toBe('before');
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });

    it('treats ENOENT cleanup as successfully handled and rethrows the original failure', async () => {
        const root = tempDirectory();
        const target = path.join(root, 'kanban.yaml');
        fs.writeFileSync(target, 'before');
        try {
            await expect(writeFileAtomic(target, 'after', {
                replaceFile: async () => { throw new Error('rename failed'); },
                removeTemp: async () => { throw Object.assign(new Error('already gone'), { code: 'ENOENT' }); },
            })).rejects.toThrow('rename failed');
            expect(fs.readFileSync(target, 'utf8')).toBe('before');
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });

    it('rejects hard-linked targets without detaching either name', async () => {
        const root = tempDirectory();
        const target = path.join(root, 'reminders.yaml');
        const alias = path.join(root, 'reminders-link.yaml');
        fs.writeFileSync(target, 'before');
        fs.linkSync(target, alias);
        try {
            expect(() => writeFileAtomicSync(target, 'after')).toThrow(/hard-linked file/);
            await expect(writeFileAtomic(alias, 'after')).rejects.toThrow(/hard-linked file/);
            expect(fs.readFileSync(target, 'utf8')).toBe('before');
            expect(fs.readFileSync(alias, 'utf8')).toBe('before');
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });

    it('rejects dangling symbolic links without replacing them', async context => {
        const root = tempDirectory();
        const target = path.join(root, 'missing.yaml');
        const link = path.join(root, 'link.yaml');
        try {
            try { fs.symlinkSync('missing.yaml', link, 'file'); }
            catch (error) {
                if (['EPERM', 'EACCES'].includes((error as NodeJS.ErrnoException).code ?? '')) {
                    context.skip();
                }
                throw error;
            }

            expect(() => canonicalCorePath(link)).toThrow(/unresolved symbolic link/);
            expect(() => writeFileAtomicSync(link, 'replacement')).toThrow(/unresolved symbolic link/);
            await expect(writeFileAtomic(link, 'replacement')).rejects.toThrow(/unresolved symbolic link/);
            expect(fs.lstatSync(link).isSymbolicLink()).toBe(true);
            expect(fs.readlinkSync(link)).toBe('missing.yaml');
            expect(fs.existsSync(target)).toBe(false);
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });

    it('rejects cyclic symbolic links without replacing either entry', async context => {
        const root = tempDirectory();
        const first = path.join(root, 'first.yaml');
        const second = path.join(root, 'second.yaml');
        try {
            try {
                fs.symlinkSync('second.yaml', first, 'file');
                fs.symlinkSync('first.yaml', second, 'file');
            } catch (error) {
                if (['EPERM', 'EACCES'].includes((error as NodeJS.ErrnoException).code ?? '')) {
                    context.skip();
                }
                throw error;
            }

            expect(() => writeFileAtomicSync(first, 'replacement')).toThrow(/unresolved symbolic link/);
            await expect(writeFileAtomic(first, 'replacement')).rejects.toThrow(/unresolved symbolic link/);
            expect(fs.lstatSync(first).isSymbolicLink()).toBe(true);
            expect(fs.lstatSync(second).isSymbolicLink()).toBe(true);
            expect(fs.readlinkSync(first)).toBe('second.yaml');
            expect(fs.readlinkSync(second)).toBe('first.yaml');
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });

    it('preserves a Kanban board when the temporary write fails', async () => {
        const root = tempDirectory();
        const target = path.join(root, 'kanban.yaml');
        try {
            fs.writeFileSync(target, 'before');
            vi.spyOn(fs.promises, 'writeFile').mockRejectedValueOnce(new Error('write failed'));
            await expect(writeFileAtomic(target, 'after')).rejects.toThrow('write failed');
            expect(fs.readFileSync(target, 'utf8')).toBe('before');
            expect(tempFiles(root)).toEqual([]);
        } finally {
            fs.rmSync(root, { recursive: true, force: true });
        }
    });

    it('locks every Kanban write command and tool around its board critical section', () => {
        const extension = fs.readFileSync(
            path.resolve(__dirname, '../../packages/kanban/src/extension.ts'),
            'utf8'
        );
        const mutations = fs.readFileSync(
            path.resolve(__dirname, '../../packages/kanban/src/boardMutations.ts'),
            'utf8'
        );
        const handlers = [
            'jarvis.createKanbanBoard',
            'jarvis_createKanbanBoard',
            'jarvis_updateKanbanItem',
            'jarvis_addKanbanItem',
            'jarvis_deleteKanbanItem',
            'jarvis_updateKanbanFields',
        ];
        for (const handler of handlers) {
            expect(extension, handler).toContain(handler);
        }
        // extension.ts holds create command (withPathLock), create/add-check/updateFields tools (lockedBoardTool),
        // and delegates update/add/delete item mutations to boardMutations.ts.
        expect(extension.match(/withPathLock\(boardPath,\s*async/g)).toHaveLength(1);
        expect(extension.match(/lockedBoardTool\(boardPath,\s*async/g)).toHaveLength(3);
        expect(extension.match(/writeFileAtomic\(boardPath/g)).toHaveLength(2);
        expect(extension.match(/await guardedWrite\(boardPath/g)).toHaveLength(1);
        expect(extension).toContain('await updateBoardItem(boardPath');
        expect(extension).toContain('await addBoardItem(boardPath');
        expect(extension).toContain('await deleteBoardItem(boardPath');

        // boardMutations.ts locks updateBoardItem, addBoardItem, and deleteBoardItem (shared by tools and webviews).
        expect(mutations.match(/withPathLock<MutationResult>\(boardPath,\s*async/g)).toHaveLength(3);
        expect(mutations.match(/writeFileAtomic\(boardPath/g)).toHaveLength(1);
        expect(mutations.match(/await guardedWrite\(boardPath/g)).toHaveLength(3);
    });
});
