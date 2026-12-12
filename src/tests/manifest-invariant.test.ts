// Invariant: every command ID contributed in package.json must be registered
// via registerCommand() in source. Catches dead contributions like GH #64 root cause.
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { spawnSync } from 'child_process';

const ROOT = path.resolve(__dirname, '../..');

function contributedCommandIds(): string[] {
    const pkgDir = path.join(ROOT, 'packages');
    const ids: string[] = [];
    for (const pkg of fs.readdirSync(pkgDir)) {
        const pkgJson = path.join(pkgDir, pkg, 'package.json');
        if (!fs.existsSync(pkgJson)) { continue; }
        const manifest = JSON.parse(fs.readFileSync(pkgJson, 'utf8'));
        for (const cmd of manifest?.contributes?.commands ?? []) {
            if (cmd.command) { ids.push(cmd.command); }
        }
    }
    return ids;
}

function registeredCommandIds(): Set<string> {
    const ids = new Set<string>();
    const queue: string[] = [path.join(ROOT, 'packages')];
    while (queue.length) {
        const dir = queue.pop()!;
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
            const full = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                // skip compiled output
                if (entry.name === 'out' || entry.name === 'node_modules') { continue; }
                queue.push(full);
            } else if (entry.name.endsWith('.ts') && !entry.name.endsWith('.d.ts')) {
                const src = fs.readFileSync(full, 'utf8');
                // command IDs appear as string literals regardless of line structure
                for (const m of src.matchAll(/['"`](jarvis\.[\w.]+)['"`]/g)) {
                    ids.add(m[1]);
                }
            }
        }
    }
    return ids;
}

function resourceReferences(value: unknown): string[] {
    if (typeof value === 'string') { return /^resources[\\/]/.test(value) ? [value] : []; }
    if (Array.isArray(value)) { return value.flatMap(resourceReferences); }
    if (value && typeof value === 'object') { return Object.values(value).flatMap(resourceReferences); }
    return [];
}

describe('manifest invariant', () => {
    it('every contributed command ID has a matching registerCommand() call', () => {
        const contributed = contributedCommandIds();
        const registered = registeredCommandIds();
        const dead = contributed.filter(id => !registered.has(id));
        expect(dead, `Contributed but never registered: ${dead.join(', ')}`).toEqual([]);
    });

    it('keeps manifest-declared resources present, tracked and unignored', () => {
        const packages = path.join(ROOT, 'packages');
        const resources = new Set<string>();
        for (const name of fs.readdirSync(packages)) {
            const dir = path.join(packages, name);
            const manifestPath = path.join(dir, 'package.json');
            if (!fs.existsSync(manifestPath)) { continue; }
            const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8')) as { icon?: unknown };
            const refs = resourceReferences(manifest);
            if (typeof manifest.icon === 'string') { refs.push(manifest.icon); }
            for (const ref of refs) { resources.add(path.relative(ROOT, path.resolve(dir, ref))); }
        }
        expect(resources.size).toBeGreaterThan(0);
        for (const resource of resources) {
            const file = path.join(ROOT, resource);
            expect(fs.existsSync(file), `${resource} is missing`).toBe(true);
            expect(fs.statSync(file).isFile(), `${resource} is not a file`).toBe(true);
        }
        const tracked = spawnSync('git', ['--literal-pathspecs', 'ls-files', '--error-unmatch', '--', ...resources], {
            cwd: ROOT, encoding: 'utf8',
        });
        expect(tracked.status, `Untracked manifest resource: ${tracked.stderr || tracked.error?.message}`).toBe(0);
        const ignored = spawnSync('git', [
            '-c', `core.excludesFile=${os.devNull}`, 'check-ignore', '--no-index', '--', ...resources,
        ], { cwd: ROOT, encoding: 'utf8' });
        expect(ignored.status, `Ignored manifest resources: ${ignored.stdout || ignored.stderr || ignored.error?.message}`).toBe(1);
    });

    it('does not leave package resource files untracked', () => {
        const packages = path.join(ROOT, 'packages');
        const dirs = fs.readdirSync(packages).flatMap(name => {
            const dir = path.join(packages, name);
            const resources = path.join(dir, 'resources');
            return fs.existsSync(path.join(dir, 'package.json')) && fs.existsSync(resources)
                ? [path.relative(ROOT, resources)] : [];
        });
        expect(dirs.length).toBeGreaterThan(0);
        const untracked = spawnSync('git', [
            '-c', `core.excludesFile=${os.devNull}`, 'ls-files', '--others', '--exclude-standard', '--', ...dirs,
        ], { cwd: ROOT, encoding: 'utf8' });
        expect(untracked.status, untracked.stderr || untracked.error?.message).toBe(0);
        expect(untracked.stdout, `Untracked package resources:\n${untracked.stdout}`).toBe('');
    });
});
