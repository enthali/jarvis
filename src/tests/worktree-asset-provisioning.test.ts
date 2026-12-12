/**
 * SPEC_MOD_SKILL_PROVISION AC-8..AC-10, SPEC_MOD_SKILL_MANIFEST (per-target manifest):
 * assets reach worktree folders at the first scan and before a session, and one target never touches another.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { provisionModuleAssets } from '../../packages/core/src/engine/core/assetProvisioning';
import { JarvisEngine } from '../../packages/core/src/engine/core/coreApi';

let tmp: string;
let root: string;
let src: string;
let state: Map<string, unknown>;

const NAME = 'jarvis-test.rule.md';
const wt = (name: string) => path.join(tmp, 'ws.worktrees', name);
const provisioned = (folder: string) => path.join(folder, '.github', 'instructions', NAME);

function fakeContext(): vscode.ExtensionContext {
    return {
        workspaceState: {
            get: (k: string, d?: unknown) => (state.has(k) ? state.get(k) : d),
            update: async (k: string, v: unknown) => { state.set(k, v); },
        },
    } as unknown as vscode.ExtensionContext;
}

const config = (enabled?: boolean) => ({ namespace: 'jarvis-test', instructionsSourceDir: src, enabled });

beforeEach(() => {
    tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'wt-provision-'));
    root = path.join(tmp, 'ws');
    src = path.join(tmp, 'src');
    fs.mkdirSync(root);
    fs.mkdirSync(src);
    fs.writeFileSync(path.join(src, NAME), 'rule');
    state = new Map();
    vi.spyOn(vscode.workspace, 'workspaceFolders', 'get').mockReturnValue([{ uri: { fsPath: root } }] as unknown as readonly vscode.WorkspaceFolder[]);
});

afterEach(() => {
    vi.restoreAllMocks();
    fs.rmSync(tmp, { recursive: true, force: true });
});

describe('provisionModuleAssets with a target folder', () => {
    it('keeps one manifest per target: de-provisioning one leaves the others and their customizations', async () => {
        fs.mkdirSync(wt('a'), { recursive: true });
        fs.mkdirSync(wt('b'), { recursive: true });
        const ctx = fakeContext();
        for (const folder of [root, wt('a'), wt('b')]) { await provisionModuleAssets(ctx, config(), folder); }
        expect(state.get('jarvis.provisioned.jarvis-test')).toEqual([`.github/instructions/${NAME}`]);
        expect([...state.keys()].filter(k => k.includes('@'))).toHaveLength(2);

        fs.writeFileSync(path.join(wt('a'), '.github', 'instructions', 'mine.md'), 'custom');
        await provisionModuleAssets(ctx, config(false), wt('a'));

        expect(fs.existsSync(provisioned(wt('a')))).toBe(false);
        expect(fs.existsSync(path.join(wt('a'), '.github', 'instructions', 'mine.md'))).toBe(true);
        expect(fs.existsSync(provisioned(wt('b')))).toBe(true);
        expect(fs.existsSync(provisioned(root))).toBe(true);
    });

    it('skips a worktree folder that does not exist without creating it', async () => {
        await provisionModuleAssets(fakeContext(), config(), wt('missing'));
        expect(fs.existsSync(wt('missing'))).toBe(false);
        expect(state.size).toBe(0);
    });

    it('treats the workspace root given as targetDir as the root target', async () => {
        await provisionModuleAssets(fakeContext(), config(), root + path.sep);
        expect([...state.keys()]).toEqual(['jarvis.provisioned.jarvis-test']);
    });

    it('serializes concurrent calls for one target', async () => {
        fs.mkdirSync(wt('a'), { recursive: true });
        const ctx = fakeContext();
        await Promise.all([provisionModuleAssets(ctx, config(), wt('a')), provisionModuleAssets(ctx, config(false), wt('a'))]);
        expect(fs.existsSync(provisioned(wt('a')))).toBe(false);
        expect(state.get(`jarvis.provisioned.jarvis-test@${[...state.keys()][0].split('@')[1]}`)).toEqual([]);
    });
});

describe('JarvisEngine worktree provisioning triggers', () => {
    function engineWith(actors: { worktree?: string }[]) {
        let fire: () => void = () => undefined;
        const scanner = { actors, onDidScan: (l: () => void) => { fire = l; return { dispose() { /* none */ } }; } };
        return { engine: new JarvisEngine(scanner as ConstructorParameters<typeof JarvisEngine>[0]), scan: () => fire() };
    }
    const settle = () => new Promise(resolve => setTimeout(resolve, 50));

    it('provisions the root at once and each discovered worktree once after the first scan', async () => {
        fs.mkdirSync(wt('a'), { recursive: true });
        fs.mkdirSync(wt('b'), { recursive: true });
        const { engine, scan } = engineWith([{ worktree: 'a' }, { worktree: 'a' }, {}]);
        await engine.provisionModuleAssets(fakeContext(), config());
        expect(fs.existsSync(provisioned(root))).toBe(true);
        expect(fs.existsSync(provisioned(wt('a')))).toBe(false);

        scan();
        await settle();
        expect(fs.existsSync(provisioned(wt('a')))).toBe(true);
        expect(fs.existsSync(provisioned(wt('b')))).toBe(false);
    });

    it('provisions worktrees immediately for a module that registers after the first scan', async () => {
        fs.mkdirSync(wt('a'), { recursive: true });
        const { engine, scan } = engineWith([{ worktree: 'a' }]);
        scan();
        await engine.provisionModuleAssets(fakeContext(), config());
        expect(fs.existsSync(provisioned(wt('a')))).toBe(true);
    });

    it('provisionWorktree prepares a worktree the scan did not know and never throws', async () => {
        fs.mkdirSync(wt('late'), { recursive: true });
        const { engine } = engineWith([]);
        await engine.provisionModuleAssets(fakeContext(), config());
        await engine.provisionWorktree(wt('late'));
        expect(fs.existsSync(provisioned(wt('late')))).toBe(true);
        await expect(engine.provisionWorktree(wt('gone'))).resolves.toBeUndefined();
    });

    it.each([
        ['root', 'exclude'], ['worktree', 'exclude'], ['root', 'disabled'], ['worktree', 'disabled'],
    ] as const)(
        'preserves newer %s-target changes for %s when an older central refresh pauses',
        async (pauseAt, change) => {
            fs.mkdirSync(wt('a'), { recursive: true });
            const skillName = 'jarvis-addon.board';
            const skillSource = path.join(tmp, 'skills');
            fs.mkdirSync(path.join(skillSource, skillName), { recursive: true });
            fs.writeFileSync(path.join(skillSource, skillName, 'SKILL.md'), 'board');
            const addon = { namespace: 'jarvis-addon', skillsSourceDir: skillSource };
            const relative = `.github/skills/${skillName}/SKILL.md`;
            let armed = false;
            let release = (): void => {};
            let entered = (): void => {};
            const paused = new Promise<void>(resolve => { entered = resolve; });
            const resume = new Promise<void>(resolve => { release = resolve; });
            const ctx = {
                workspaceState: {
                    get: (key: string, fallback?: unknown) => state.has(key) ? state.get(key) : fallback,
                    update: async (key: string, value: unknown) => {
                        const rootKey = 'jarvis.provisioned.jarvis-test';
                        if (armed && (pauseAt === 'root' ? key === rootKey : key.startsWith(`${rootKey}@`))) {
                            armed = false;
                            entered();
                            await resume;
                        }
                        state.set(key, value);
                    },
                },
            } as unknown as vscode.ExtensionContext;
            vi.spyOn(vscode.workspace, 'getConfiguration').mockReturnValue({
                get: () => ({ [skillName]: true }),
            } as unknown as vscode.WorkspaceConfiguration);
            const { engine, scan } = engineWith([{ worktree: 'a' }]);
            await engine.provisionModuleAssets(ctx, config());
            await engine.provisionModuleAssets(ctx, addon);
            scan();
            await engine.provisionWorktree(wt('a'));
            armed = true;
            const older = engine.reprovisionAll();
            try {
                await paused;
                await engine.provisionModuleAssets(ctx, change === 'exclude'
                    ? { ...addon, excludeSkills: [skillName] } : { ...addon, enabled: false });
            } finally {
                release();
                await older;
            }
            for (const folder of [root, wt('a')]) {
                expect(fs.existsSync(path.join(folder, relative))).toBe(false);
            }
            const addonManifests = [...state.entries()].filter(([key]) => key.startsWith('jarvis.provisioned.jarvis-addon'));
            expect(addonManifests).toHaveLength(2);
            for (const [, manifest] of addonManifests) { expect(manifest).not.toContain(relative); }
        },
    );

    it('reapplies a newer registration to a worktree already being provisioned before the first scan', async () => {
        fs.mkdirSync(wt('late'), { recursive: true });
        let armed = false;
        let entered = (): void => {};
        let release = (): void => {};
        const paused = new Promise<void>(resolve => { entered = resolve; });
        const resume = new Promise<void>(resolve => { release = resolve; });
        const ctx = {
            workspaceState: {
                get: (key: string, fallback?: unknown) => state.has(key) ? state.get(key) : fallback,
                update: async (key: string, value: unknown) => {
                    if (armed && key.startsWith('jarvis.provisioned.jarvis-test@')) {
                        armed = false;
                        entered();
                        await resume;
                    }
                    state.set(key, value);
                },
            },
        } as unknown as vscode.ExtensionContext;
        const { engine } = engineWith([]);
        await engine.provisionModuleAssets(ctx, config());
        armed = true;
        const older = engine.provisionWorktree(wt('late'));
        try {
            await paused;
            await engine.provisionModuleAssets(ctx, config(false));
        } finally {
            release();
            await older;
        }
        expect(fs.existsSync(provisioned(wt('late')))).toBe(false);
        const entry = [...state.entries()].find(([key]) => key.startsWith('jarvis.provisioned.jarvis-test@'));
        expect(entry?.[1]).toEqual([]);
    });
});
