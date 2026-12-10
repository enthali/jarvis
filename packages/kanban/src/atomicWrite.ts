import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const pathLocks = new Map<string, Promise<void>>();

function failureText(error: unknown): string {
    const code = (error as NodeJS.ErrnoException)?.code;
    return code ? `${String(error)} [${code}]` : String(error);
}

export function canonicalPath(filePath: string): string {
    const resolved = path.resolve(filePath);
    const missing: string[] = [];
    let current = resolved;
    while (true) {
        try {
            const canonical = fs.realpathSync.native(current);
            return path.join(canonical, ...missing);
        } catch (error) {
            const code = (error as NodeJS.ErrnoException).code;
            if (code !== 'ENOENT' && code !== 'ELOOP') { throw error; }
            try {
                if (fs.lstatSync(current).isSymbolicLink()) {
                    throw new Error(`Refusing unresolved symbolic link: ${current}`);
                }
            } catch (linkError) {
                const linkCode = (linkError as NodeJS.ErrnoException).code;
                if (!linkCode && String(linkError).includes('Refusing unresolved symbolic link')) {
                    throw linkError;
                }
                if (linkCode !== 'ENOENT' && linkCode !== 'ELOOP') { throw linkError; }
            }
            const parent = path.dirname(current);
            if (parent === current) { throw error; }
            missing.unshift(path.basename(current));
            current = parent;
        }
    }
}

function lockKey(filePath: string): string {
    const canonical = canonicalPath(filePath);
    return process.platform === 'win32' ? canonical.toLowerCase() : canonical;
}

export function withPathLock<T>(
    filePath: string,
    operation: () => Promise<T> | T
): Promise<T> {
    const key = lockKey(filePath);
    const previous = pathLocks.get(key) ?? Promise.resolve();
    const run = previous.then(operation, operation);
    const settled = run.then(() => undefined, () => undefined);
    pathLocks.set(key, settled);

    return run.finally(() => {
        if (pathLocks.get(key) === settled) { pathLocks.delete(key); }
    });
}

export async function writeFileAtomic(
    filePath: string,
    content: string,
    options: {
        replaceFile?: (source: string, target: string) => Promise<void>;
        removeTemp?: (tempPath: string) => Promise<void>;
    } = {}
): Promise<void> {
    const targetPath = canonicalPath(filePath);
    try {
        if ((await fs.promises.lstat(targetPath)).nlink > 1) {
            throw new Error(`Refusing to replace hard-linked file: ${targetPath}`);
        }
    } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT') { throw error; }
    }
    await fs.promises.mkdir(path.dirname(targetPath), { recursive: true });
    const tempPath = path.join(
        path.dirname(targetPath),
        `.${path.basename(targetPath)}.${process.pid}.${crypto.randomUUID()}.tmp`
    );
    try {
        await fs.promises.writeFile(tempPath, content, 'utf8');
        await (options.replaceFile ?? fs.promises.rename)(tempPath, targetPath);
    } catch (error) {
        try {
            await (options.removeTemp ?? fs.promises.unlink)(tempPath);
        } catch (cleanupError) {
            if ((cleanupError as NodeJS.ErrnoException).code !== 'ENOENT') {
                throw new Error(
                    `Atomic write failed (${failureText(error)}); cleanup failed for ${tempPath}: ${failureText(cleanupError)}`,
                    { cause: error }
                );
            }
        }
        throw error;
    }
}
