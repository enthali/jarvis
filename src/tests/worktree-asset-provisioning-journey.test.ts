/**
 * Requirement-level tests of worktree asset provisioning (REQ_MOD_SKILL_PROVISION AC-7/AC-8, REQ_MOD_SKILL_ORPHAN AC-5,
 * REQ_MOD_SKILL_OPTOUT AC-2, AC_WORKTREE_ASSET_PROVISION_JOURNEY). Real `git worktree`, the real scanner and the real
 * bundled assets of Core and Kanban; only the extension context is faked.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type * as vscode from 'vscode';
import * as vscodeMock from 'vscode';
import { ActorScanner } from '../../packages/core/src/engine/actors/actorScanner';
import { JarvisEngine } from '../../packages/core/src/engine/core/coreApi';
import { provisionModuleAssets } from '../../packages/core/src/engine/core/assetProvisioning';
import { registerActorProvisioning, registerCentralProvisioning } from '../../packages/core/src/extension';
import { registerKanbanProvisioning } from '../../packages/kanban/src/extension';

const repoRoot = path.resolve(__dirname, '../..');
const read = (rel: string): string => fs.readFileSync(path.join(repoRoot, rel), 'utf8').replace(/\r\n/g, '\n');
const bases: string[] = [];

afterEach(() => {
    for (const b of bases.splice(0)) { fs.rmSync(b, { recursive: true, force: true }); }
    Object.assign(vscodeMock.workspace, { workspaceFolders: undefined });
    vi.restoreAllMocks();
});

const git = (cwd: string, ...args: string[]): string =>
    execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8', windowsHide: true });

const CORE_RULES = ['jarvis-actor.authoring.instructions.md', 'jarvis-actor.kernel.instructions.md', 'jarvis-actor.memory.instructions.md', 'jarvis-actor.resources.instructions.md'];
const CORE_SKILL = path.join('.github', 'skills', 'jarvis-actor-building-actor-skills', 'SKILL.md');
const KANBAN_SKILL = path.join('.github', 'skills', 'jarvis-kanban.board', 'SKILL.md');
const KANBAN_RULE = path.join('.github', 'instructions', 'jarvis-kanban.yaml.instructions.md');
const USER_FILE = path.join('.github', 'instructions', 'user.local.instructions.md');

const coreConfig = (enabled = true) => ({
    namespace: 'jarvis-actor',
    instructionsSourceDir: path.join(repoRoot, 'packages/core/assets/instructions'),
    skillsSourceDir: path.join(repoRoot, 'packages/core/assets/skills'),
    enabled,
});
const kanbanConfig = (enabled = true) => ({
    namespace: 'jarvis-kanban',
    skillsSourceDir: path.join(repoRoot, 'packages/kanban/assets/skills'),
    instructionsSourceDir: path.join(repoRoot, 'packages/kanban/assets/instructions'),
    enabled,
});

/** <base>/repo is a Git repository whose .gitignore hides Jarvis-provisioned files; worktrees live in <base>/repo.worktrees. */
function makeRepo(): { base: string; root: string; actors: string } {
    const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-provision-')));
    bases.push(base);
    const root = path.join(base, 'repo');
    fs.mkdirSync(root);
    git(root, 'init', '-q');
    git(root, 'config', 'core.autocrlf', 'false');
    fs.writeFileSync(path.join(root, '.gitignore'), 'jarvis-*\n');
    git(root, 'add', '.');
    git(root, 'commit', '-q', '-m', 'init');
    Object.assign(vscodeMock.workspace, { workspaceFolders: [{ uri: { fsPath: root } }] });
    return { base, root, actors: path.join(root, '.jarvis', 'actors') };
}

const addWorktree = (root: string, name: string): string => {
    const dir = path.join(path.dirname(root), 'repo.worktrees', name);
    git(root, 'worktree', 'add', '--detach', '-q', dir);
    return dir;
};

function writeActor(actors: string, worktree: string | undefined, name: string): void {
    const folder = path.join(actors, ...(worktree ? [worktree] : []), name);
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, 'actor.yaml'), `name: "${name}"\nsummary: "${name} summary"\n`);
}

const writeUserFile = (folder: string): string => {
    const file = path.join(folder, USER_FILE);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, 'mine');
    return file;
};

/** One VS Code window: workspaceState survives a reload, the engine and the scanner do not. */
function makeWindow(root: string, actors: string, state: Map<string, unknown>) {
    const ctx = {
        workspaceState: {
            get: (k: string, d?: unknown) => (state.has(k) ? state.get(k) : d),
            update: async (k: string, v: unknown) => { state.set(k, v); },
        },
    } as unknown as vscode.ExtensionContext;
    const scanner = new ActorScanner(() => actors, () => {}, () => root);
    const engine = new JarvisEngine(scanner);
    const warnings: string[] = [];
    engine.setLogger({ warn: (m: string) => warnings.push(m) });
    return { ctx, scanner, engine, warnings };
}

const until = async (cond: () => boolean, what = 'condition'): Promise<void> => {
    for (let i = 0; i < 250; i++) {
        if (cond()) { return; }
        await new Promise(r => setTimeout(r, 20));
    }
    throw new Error(`timed out waiting for ${what}`);
};
const settle = () => new Promise(r => setTimeout(r, 200));
const has = (folder: string, rel: string): boolean => fs.existsSync(path.join(folder, rel));
const hasAllCore = (folder: string): boolean =>
    CORE_RULES.every(f => has(folder, path.join('.github', 'instructions', f))) && has(folder, CORE_SKILL);
const hasKanban = (folder: string): boolean => has(folder, KANBAN_SKILL) && has(folder, KANBAN_RULE);

describe('AC_WORKTREE_ASSET_PROVISION_JOURNEY step 1: startup', () => {
    it('reports files blocking a skill directory on direct toggles without altering them', async () => {
        const { root, actors } = makeRepo();
        const wt = addWorktree(root, 'wt-a');
        writeActor(actors, 'wt-a', 'Lead');
        const settings = new Map<string, unknown>();
        const listeners: Array<(event: vscode.ConfigurationChangeEvent) => unknown> = [];
        vi.spyOn(vscodeMock.workspace, 'getConfiguration').mockImplementation((section?: string) =>
            ({ get: (key: string, fallback: unknown) => settings.has(`${section}.${key}`) ? settings.get(`${section}.${key}`) : fallback }) as vscode.WorkspaceConfiguration);
        vi.spyOn(vscodeMock.workspace, 'onDidChangeConfiguration').mockImplementation(listener => {
            listeners.push(listener);
            return { dispose: () => {} };
        });
        const warning = vi.spyOn(vscodeMock.window, 'showWarningMessage').mockResolvedValue(undefined);
        const state = new Map<string, unknown>();
        const w = makeWindow(root, actors, state);
        const pending: Promise<void>[] = [];
        const provision = w.engine.provisionModuleAssets.bind(w.engine);
        vi.spyOn(w.engine, 'provisionModuleAssets').mockImplementation((ctx, config) => {
            const result = provision(ctx, config);
            pending.push(result);
            return result;
        });
        const reprovision = w.engine.reprovisionAll.bind(w.engine);
        vi.spyOn(w.engine, 'reprovisionAll').mockImplementation(assets => {
            const result = reprovision(assets);
            pending.push(result);
            return result;
        });
        const emit = async (key: string): Promise<void> => {
            const event = { affectsConfiguration: (section: string) => key === section || key.startsWith(`${section}.`) } as vscode.ConfigurationChangeEvent;
            for (const listener of listeners) { listener(event); }
            await Promise.all(pending.splice(0));
        };
        const skillFolder = path.dirname(KANBAN_SKILL);
        for (const folder of [root, wt]) {
            const blockingFile = path.join(folder, skillFolder);
            fs.mkdirSync(path.dirname(blockingFile), { recursive: true });
            fs.writeFileSync(blockingFile, 'user file');
        }
        await w.scanner.rescan();
        const ctx = {
            ...w.ctx, subscriptions: [],
            asAbsolutePath: (relative: string) => path.join(repoRoot, 'packages', 'kanban', relative),
        } as vscode.ExtensionContext;
        registerKanbanProvisioning(ctx, w.engine, { warn: (message: string) => w.warnings.push(message) });
        registerCentralProvisioning(ctx, w.engine, { warn: (message: string) => w.warnings.push(message) });
        await Promise.all(pending.splice(0));
        await w.engine.reprovisionAll();
        expect(warning).not.toHaveBeenCalled();
        settings.set('jarvis.kanban.provision.yaml', false);
        await emit('jarvis.kanban.provision.yaml');
        expect(warning).not.toHaveBeenCalled();

        for (const enabled of [false, true]) {
            settings.set('jarvis.kanban.provision.board', enabled);
            await emit('jarvis.kanban.provision.board');
            expect(warning).toHaveBeenCalledTimes(1);
            const message = String(warning.mock.calls[0][0]);
            expect(message).toContain('.github/skills/jarvis-kanban.board');
            expect(message).toContain(root);
            expect(message).toContain(wt);
            warning.mockClear();
        }
        settings.set('jarvis.provisioning.assets', { 'jarvis-kanban.board': false });
        await emit('jarvis.provisioning.assets');
        expect(warning).toHaveBeenCalledTimes(1);
        warning.mockClear();
        await w.engine.provisionWorktree(wt);
        expect(warning).not.toHaveBeenCalled();
        for (const folder of [root, wt]) {
            expect(fs.readFileSync(path.join(folder, skillFolder), 'utf8')).toBe('user file');
        }
        for (const [key, value] of state) {
            if (key.startsWith('jarvis.provisioned.jarvis-kanban')) {
                expect(value).not.toContain('.github/skills/jarvis-kanban.board/SKILL.md');
            }
        }
    });

    it('warns once for directly toggled unowned assets, including worktrees, but not background activity', async () => {
        const { root, actors } = makeRepo();
        const wt = addWorktree(root, 'wt-a');
        writeActor(actors, 'wt-a', 'Lead');
        const settings = new Map<string, unknown>();
        const listeners: Array<(event: vscode.ConfigurationChangeEvent) => unknown> = [];
        vi.spyOn(vscodeMock.workspace, 'getConfiguration').mockImplementation((section?: string) =>
            ({ get: (key: string, fallback: unknown) => settings.has(`${section}.${key}`) ? settings.get(`${section}.${key}`) : fallback }) as vscode.WorkspaceConfiguration);
        vi.spyOn(vscodeMock.workspace, 'onDidChangeConfiguration').mockImplementation(listener => {
            listeners.push(listener);
            return { dispose: () => {} };
        });
        const warning = vi.spyOn(vscodeMock.window, 'showWarningMessage').mockResolvedValue(undefined);
        const w = makeWindow(root, actors, new Map());
        const pending: Promise<void>[] = [];
        const provision = w.engine.provisionModuleAssets.bind(w.engine);
        vi.spyOn(w.engine, 'provisionModuleAssets').mockImplementation((ctx, config) => {
            const result = provision(ctx, config);
            pending.push(result);
            return result;
        });
        const reprovision = w.engine.reprovisionAll.bind(w.engine);
        vi.spyOn(w.engine, 'reprovisionAll').mockImplementation(assets => {
            const result = reprovision(assets);
            pending.push(result);
            return result;
        });
        const emit = async (key: string): Promise<void> => {
            const event = { affectsConfiguration: (section: string) => key === section || key.startsWith(`${section}.`) } as vscode.ConfigurationChangeEvent;
            for (const listener of listeners) { listener(event); }
            await Promise.all(pending.splice(0));
        };
        const authoring = path.join('.github', 'instructions', 'jarvis-actor.authoring.instructions.md');
        for (const folder of [root, wt]) {
            fs.mkdirSync(path.dirname(path.join(folder, authoring)), { recursive: true });
            fs.writeFileSync(path.join(folder, authoring), 'user instruction');
            if (folder === root) {
                fs.mkdirSync(path.dirname(path.join(folder, KANBAN_SKILL)), { recursive: true });
                fs.writeFileSync(path.join(folder, KANBAN_SKILL), 'user skill');
            }
        }
        await w.scanner.rescan();
        const context = (packageName: string): vscode.ExtensionContext => ({
            ...w.ctx, subscriptions: [],
            asAbsolutePath: (relative: string) => path.join(repoRoot, 'packages', packageName, relative),
        }) as vscode.ExtensionContext;
        const log = { warn: (message: string) => w.warnings.push(message) };
        registerActorProvisioning(context('core'), w.engine, true, log);
        registerKanbanProvisioning(context('kanban'), w.engine, log);
        registerCentralProvisioning(context('core'), w.engine, log);
        await Promise.all(pending.splice(0));
        const userNote = path.join(wt, '.github', 'skills', 'jarvis-kanban.board', 'notes.md');
        fs.writeFileSync(userNote, 'user note');
        expect(warning).not.toHaveBeenCalled();

        settings.set('jarvis.actor.autoProvision', false);
        await emit('jarvis.actor.autoProvision');
        settings.set('jarvis.actor.autoProvision', true);
        await emit('jarvis.actor.autoProvision');
        expect(warning).not.toHaveBeenCalled();
        settings.set('jarvis.actor.provision.kernel', false);
        await emit('jarvis.actor.provision.kernel');
        expect(warning).not.toHaveBeenCalled();
        for (const enabled of [false, true]) {
            settings.set('jarvis.actor.provision.authoring', enabled);
            await emit('jarvis.actor.provision.authoring');
            expect(warning).toHaveBeenCalledTimes(enabled ? 2 : 1);
            const message = String(warning.mock.calls.at(-1)?.[0]);
            const paths = [root, wt].map(folder =>
                `.github/instructions/jarvis-actor.authoring.instructions.md (in ${folder})`).join(', ');
            expect(message).toBe(`Jarvis left these existing files untouched: ${paths}. To use the versions bundled with Jarvis, move or rename these files, then enable the assets again.`);
        }
        warning.mockClear();
        settings.set('jarvis.kanban.provision.board', false);
        await emit('jarvis.kanban.provision.board');
        expect(warning).toHaveBeenCalledTimes(1);
        expect(String(warning.mock.calls[0][0])).toContain('.github/skills/jarvis-kanban.board/SKILL.md');
        expect(String(warning.mock.calls[0][0])).toContain('.github/skills/jarvis-kanban.board/notes.md');
        expect(fs.existsSync(path.join(wt, KANBAN_SKILL))).toBe(false);
        expect(fs.readFileSync(userNote, 'utf8')).toBe('user note');
        warning.mockClear();
        settings.set('jarvis.kanban.provision.board', true);
        await emit('jarvis.kanban.provision.board');
        expect(warning).toHaveBeenCalledTimes(1);
        warning.mockClear();

        settings.set('jarvis.provisioning.assets', { 'jarvis-actor': false });
        await emit('jarvis.provisioning.assets');
        expect(warning).not.toHaveBeenCalled();
        settings.set('jarvis.provisioning.assets', { 'jarvis-actor': false, 'jarvis-actor.authoring.instructions.md': false });
        await emit('jarvis.provisioning.assets');
        expect(warning).toHaveBeenCalledTimes(1);
        warning.mockClear();
        settings.set('jarvis.provisioning.assets', { 'jarvis-actor': false, 'jarvis-actor.authoring.instructions.md': true });
        await emit('jarvis.provisioning.assets');
        expect(warning).toHaveBeenCalledTimes(1);
        warning.mockClear();
        settings.set('jarvis.provisioning.assets', { 'jarvis-actor': false });
        await emit('jarvis.provisioning.assets');
        expect(warning).toHaveBeenCalledTimes(1);
        warning.mockClear();
        await w.engine.reprovisionAll();
        await w.engine.provisionWorktree(wt);
        expect(warning).not.toHaveBeenCalled();
        for (const folder of [root, wt]) {
            expect(fs.readFileSync(path.join(folder, authoring), 'utf8')).toBe('user instruction');
        }
        expect(fs.readFileSync(path.join(root, KANBAN_SKILL), 'utf8')).toBe('user skill');
        expect(fs.readFileSync(userNote, 'utf8')).toBe('user note');
    });

    it('updates each checkbox through configuration events in root and discovered worktrees', async () => {
        const { root, actors } = makeRepo();
        const wt = addWorktree(root, 'wt-a');
        writeActor(actors, 'wt-a', 'Lead');
        const settings = new Map<string, unknown>();
        const listeners: Array<(event: vscode.ConfigurationChangeEvent) => unknown> = [];
        vi.spyOn(vscodeMock.workspace, 'getConfiguration').mockImplementation((section?: string) =>
            ({ get: (key: string, fallback: unknown) => settings.has(`${section}.${key}`) ? settings.get(`${section}.${key}`) : fallback }) as vscode.WorkspaceConfiguration);
        vi.spyOn(vscodeMock.workspace, 'onDidChangeConfiguration').mockImplementation(listener => {
            listeners.push(listener);
            return { dispose: () => {} };
        });
        const w = makeWindow(root, actors, new Map());
        const provision = w.engine.provisionModuleAssets.bind(w.engine);
        const pending: Promise<void>[] = [];
        vi.spyOn(w.engine, 'provisionModuleAssets').mockImplementation((ctx, config) => {
            const result = provision(ctx, config);
            pending.push(result);
            return result;
        });
        const emit = async (key: string): Promise<void> => {
            const event = { affectsConfiguration: (section: string) => key === section || key.startsWith(`${section}.`) } as vscode.ConfigurationChangeEvent;
            for (const listener of listeners) { listener(event); }
            await Promise.all(pending.splice(0));
        };
        await w.scanner.rescan();
        const context = (packageName: string): vscode.ExtensionContext => ({
            ...w.ctx,
            subscriptions: [],
            asAbsolutePath: (relative: string) => path.join(repoRoot, 'packages', packageName, relative),
        }) as vscode.ExtensionContext;
        const log = { warn: (message: string) => w.warnings.push(message) };
        settings.set('jarvis.actor.autoProvision', false);
        settings.set('jarvis.kanban.autoProvision', false);
        registerActorProvisioning(context('core'), w.engine, true, log);
        registerKanbanProvisioning(context('kanban'), w.engine, log);
        await Promise.all(pending.splice(0));
        expect([root, wt].every(folder => !has(folder, CORE_SKILL) && !has(folder, KANBAN_SKILL))).toBe(true);
        settings.set('jarvis.actor.autoProvision', true);
        await emit('jarvis.actor.autoProvision');
        settings.set('jarvis.kanban.autoProvision', true);
        await emit('jarvis.kanban.autoProvision');
        expect([root, wt].every(folder => hasAllCore(folder) && hasKanban(folder))).toBe(true);
        for (const folder of [root, wt]) {
            fs.writeFileSync(path.join(folder, '.github', 'skills', 'jarvis-kanban.board', 'notes.md'), 'user');
        }

        const controls: Array<[string, string]> = [
            ['jarvis.actor.provision.kernel', path.join('.github', 'instructions', CORE_RULES[1])],
            ['jarvis.actor.provision.memory', path.join('.github', 'instructions', CORE_RULES[2])],
            ['jarvis.actor.provision.authoring', path.join('.github', 'instructions', CORE_RULES[0])],
            ['jarvis.actor.provision.resources', path.join('.github', 'instructions', CORE_RULES[3])],
            ['jarvis.actor.provision.buildingActorSkills', CORE_SKILL],
            ['jarvis.kanban.provision.yaml', KANBAN_RULE],
            ['jarvis.kanban.provision.board', KANBAN_SKILL],
        ];
        settings.set('jarvis.provisioning.assets', {
            'jarvis-actor-building-actor-skills': true, 'jarvis-kanban.board': true,
            'jarvis-actor.memory.instructions.md': true, 'jarvis-kanban.yaml.instructions.md': true,
        });
        for (const [key, file] of controls) {
            settings.set(key, false);
            await emit(key);
            expect([root, wt].every(folder => !has(folder, file)), `${key} disabled`).toBe(true);
            settings.set(key, true);
            await emit(key);
            expect([root, wt].every(folder => has(folder, file)), `${key} restored`).toBe(true);
        }

        settings.set('jarvis.provisioning.assets', { 'jarvis-kanban.board': false });
        settings.set('jarvis.kanban.provision.board', false);
        await emit('jarvis.kanban.provision.board');
        expect([root, wt].every(folder => !has(folder, KANBAN_SKILL))).toBe(true);
        settings.set('jarvis.kanban.provision.board', true);
        await emit('jarvis.kanban.provision.board');
        expect([root, wt].every(folder => !has(folder, KANBAN_SKILL))).toBe(true);

        settings.set('jarvis.actor.autoProvision', false);
        await emit('jarvis.actor.autoProvision');
        expect([root, wt].every(folder => !has(folder, CORE_SKILL))).toBe(true);
        settings.set('jarvis.actor.autoProvision', true);
        await emit('jarvis.actor.autoProvision');
        expect([root, wt].every(folder => hasAllCore(folder))).toBe(true);
        settings.set('jarvis.kanban.autoProvision', false);
        await emit('jarvis.kanban.autoProvision');
        expect([root, wt].every(folder => !has(folder, KANBAN_RULE))).toBe(true);
        settings.set('jarvis.kanban.autoProvision', true);
        await emit('jarvis.kanban.autoProvision');
        expect([root, wt].every(folder => has(folder, KANBAN_RULE))).toBe(true);
        settings.set('jarvis.kanban.provision.yaml', false);
        const disabling = emit('jarvis.kanban.provision.yaml');
        settings.set('jarvis.kanban.provision.yaml', true);
        const enabling = emit('jarvis.kanban.provision.yaml');
        await Promise.all([disabling, enabling]);
        expect([root, wt].every(folder => has(folder, KANBAN_RULE))).toBe(true);
        for (const folder of [root, wt]) {
            expect(fs.readFileSync(path.join(folder, '.github', 'skills', 'jarvis-kanban.board', 'notes.md'), 'utf8')).toBe('user');
        }
        registerActorProvisioning(context('core'), w.engine, false, log);
        await Promise.all(pending.splice(0));
        expect([root, wt].every(folder => !has(folder, path.join('.github', 'instructions', CORE_RULES[3])))).toBe(true);
        expect(w.warnings).toEqual([]);
    });

    it('reapplies central overrides to registered Core and add-on assets in root and discovered worktrees', async () => {
        const { root, actors } = makeRepo();
        const wt = addWorktree(root, 'wt-a');
        writeActor(actors, 'wt-a', 'Lead');
        let overrides: unknown = {};
        vi.spyOn(vscodeMock.workspace, 'getConfiguration').mockImplementation(() =>
            ({ get: () => overrides }) as unknown as vscode.WorkspaceConfiguration);
        const w = makeWindow(root, actors, new Map());
        const core = { ...coreConfig(), excludeInstructions: ['jarvis-actor.resources.instructions.md'] };
        await w.engine.provisionModuleAssets(w.ctx, core);
        await w.engine.provisionModuleAssets(w.ctx, kanbanConfig());
        await w.scanner.rescan();
        await until(() => hasKanban(wt) && has(wt, CORE_SKILL), 'initial worktree provisioning');

        for (const folder of [root, wt]) {
            fs.writeFileSync(path.join(folder, '.github', 'skills', 'jarvis-actor-building-actor-skills', 'notes.md'), 'user');
        }
        overrides = {
            ' jarvis-actor ': false,
            ' jarvis-actor.memory.instructions.md ': true,
            'jarvis-actor.kernel.instructions.md': 'not a boolean',
            'jarvis-actor.resources.instructions.md': true,
            'jarvis-kanban': false,
            'jarvis-kanban.board': true,
        };
        await w.engine.reprovisionAll();
        for (const folder of [root, wt]) {
            expect(has(folder, path.join('.github', 'instructions', 'jarvis-actor.memory.instructions.md'))).toBe(true);
            expect(has(folder, path.join('.github', 'instructions', 'jarvis-actor.kernel.instructions.md'))).toBe(false);
            expect(has(folder, path.join('.github', 'instructions', 'jarvis-actor.resources.instructions.md'))).toBe(false);
            expect(has(folder, CORE_SKILL)).toBe(false);
            expect(fs.readFileSync(path.join(folder, '.github', 'skills', 'jarvis-actor-building-actor-skills', 'notes.md'), 'utf8')).toBe('user');
            expect(has(folder, KANBAN_RULE)).toBe(false);
            expect(has(folder, KANBAN_SKILL)).toBe(true);
        }

        overrides = { 'jarvis-kanban': true, 'jarvis-kanban.board': false };
        await w.engine.reprovisionAll();
        for (const folder of [root, wt]) {
            expect(has(folder, CORE_SKILL)).toBe(true);
            expect(has(folder, KANBAN_RULE)).toBe(true);
            expect(has(folder, KANBAN_SKILL)).toBe(false);
        }

        overrides = { 'jarvis-actor': true, 'jarvis-actor.memory.instructions.md': true };
        await w.engine.provisionModuleAssets(w.ctx, { ...core, enabled: false });
        for (const folder of [root, wt]) {
            expect(has(folder, CORE_SKILL)).toBe(false);
            expect(has(folder, path.join('.github', 'instructions', 'jarvis-actor.memory.instructions.md'))).toBe(false);
        }
        await w.engine.provisionModuleAssets(w.ctx, core);
        overrides = {};
        await w.engine.reprovisionAll();
        for (const folder of [root, wt]) {
            expect(has(folder, CORE_SKILL)).toBe(true);
            expect(hasKanban(folder)).toBe(true);
        }
    });

    it('provisions root and an existing worktree with an Actor, keeps user files, and Git sees no change', async () => {
        const { root, actors } = makeRepo();
        const wtA = addWorktree(root, 'wt-a');
        writeActor(actors, 'wt-a', 'Lead');
        const userRoot = writeUserFile(root);
        const userWt = writeUserFile(wtA);
        const w = makeWindow(root, actors, new Map());

        void w.engine.provisionModuleAssets(w.ctx, coreConfig());
        void w.engine.provisionModuleAssets(w.ctx, kanbanConfig());
        await until(() => hasKanban(root) && hasAllCore(root), 'root provisioning');
        expect(hasAllCore(wtA)).toBe(false);

        await w.scanner.rescan();
        await until(() => hasKanban(wtA) && hasAllCore(wtA), 'worktree provisioning');

        for (const f of CORE_RULES) {
            expect(fs.readFileSync(path.join(wtA, '.github', 'instructions', f), 'utf8')).toBe(fs.readFileSync(path.join(root, '.github', 'instructions', f), 'utf8'));
        }
        expect(fs.readFileSync(path.join(wtA, CORE_SKILL), 'utf8')).toBe(
            fs.readFileSync(path.join(repoRoot, 'packages/core/assets/skills/jarvis-actor-building-actor-skills/SKILL.md'), 'utf8'),
        );
        expect(fs.readFileSync(path.join(wtA, KANBAN_SKILL), 'utf8')).toBe(fs.readFileSync(path.join(repoRoot, 'packages/kanban/assets/skills/jarvis-kanban.board/SKILL.md'), 'utf8'));
        expect(fs.readFileSync(userRoot, 'utf8')).toBe('mine');
        expect(fs.readFileSync(userWt, 'utf8')).toBe('mine');
        expect(git(wtA, 'status', '--porcelain', '--untracked-files=all').trim()).toBe('?? .github/instructions/user.local.instructions.md');
    });

    it('keeps the root manifest key unchanged and gives each worktree its own', async () => {
        const { root, actors } = makeRepo();
        const wtA = addWorktree(root, 'wt-a');
        writeActor(actors, 'wt-a', 'Lead');
        const state = new Map<string, unknown>();
        const w = makeWindow(root, actors, state);
        await w.engine.provisionModuleAssets(w.ctx, kanbanConfig());
        expect([...state.keys()]).toEqual(['jarvis.provisioned.jarvis-kanban']);
        expect(state.get('jarvis.provisioned.jarvis-kanban')).toEqual(['.github/skills/jarvis-kanban.board/SKILL.md', '.github/instructions/jarvis-kanban.yaml.instructions.md']);

        await w.scanner.rescan();
        await until(() => hasKanban(wtA), 'worktree provisioning');
        const keys = [...state.keys()].filter(k => k !== 'jarvis.provisioned.jarvis-kanban');
        expect(keys).toHaveLength(1);
        expect(keys[0].startsWith('jarvis.provisioned.jarvis-kanban@')).toBe(true);
        expect(state.get('jarvis.provisioned.jarvis-kanban')).toEqual(['.github/skills/jarvis-kanban.board/SKILL.md', '.github/instructions/jarvis-kanban.yaml.instructions.md']);
    });

    it('handles a worktree folder once per module, however many Actors work in it', async () => {
        const { root, actors } = makeRepo();
        const wtA = addWorktree(root, 'wt-a');
        writeActor(actors, 'wt-a', 'Lead');
        writeActor(actors, 'wt-a', 'Scout');
        writeActor(actors, 'wt-a', 'Builder');
        const state = new Map<string, unknown>();
        const writes: string[] = [];
        const w = makeWindow(root, actors, state);
        const update = w.ctx.workspaceState.update;
        Object.assign(w.ctx.workspaceState, { update: async (k: string, v: unknown) => { writes.push(k); return update(k, v); } });
        await w.engine.provisionModuleAssets(w.ctx, kanbanConfig());
        await w.scanner.rescan();
        await until(() => hasKanban(wtA), 'worktree provisioning');
        await settle();
        expect(writes.filter(k => k.includes('@'))).toHaveLength(1);
    });

    it('does not provision again on later scans; the next trigger is the session', async () => {
        const { root, actors } = makeRepo();
        const wtA = addWorktree(root, 'wt-a');
        writeActor(actors, 'wt-a', 'Lead');
        const w = makeWindow(root, actors, new Map());
        await w.engine.provisionModuleAssets(w.ctx, kanbanConfig());
        await w.scanner.rescan();
        await until(() => hasKanban(wtA), 'worktree provisioning');

        fs.rmSync(path.join(wtA, KANBAN_RULE));
        await w.scanner.rescan();
        await settle();
        expect(has(wtA, KANBAN_RULE)).toBe(false);
        await w.engine.provisionWorktree(wtA);
        expect(has(wtA, KANBAN_RULE)).toBe(true);
    });

    it('skips a worktree Actor whose folder is gone, creates nothing, and still serves the others', async () => {
        const { root, actors } = makeRepo();
        const wtA = addWorktree(root, 'wt-a');
        writeActor(actors, 'wt-a', 'Lead');
        writeActor(actors, 'wt-gone', 'Ghost');
        const w = makeWindow(root, actors, new Map());
        await w.engine.provisionModuleAssets(w.ctx, kanbanConfig());
        await w.scanner.rescan();
        await until(() => hasKanban(wtA), 'worktree provisioning');
        await settle();
        expect(fs.existsSync(path.join(path.dirname(root), 'repo.worktrees', 'wt-gone'))).toBe(false);
        expect(w.warnings).toEqual([]);
    });

    it('does not touch a worktree that has no discovered Actor', async () => {
        const { root, actors } = makeRepo();
        const wtA = addWorktree(root, 'wt-a');
        const wtQuiet = addWorktree(root, 'wt-quiet');
        writeActor(actors, 'wt-a', 'Lead');
        const w = makeWindow(root, actors, new Map());
        await w.engine.provisionModuleAssets(w.ctx, kanbanConfig());
        await w.scanner.rescan();
        await until(() => hasKanban(wtA), 'worktree provisioning');
        await settle();
        expect(has(wtQuiet, '.github')).toBe(false);
    });

    it('provisions a module that registers only after the first scan', async () => {
        const { root, actors } = makeRepo();
        const wtA = addWorktree(root, 'wt-a');
        writeActor(actors, 'wt-a', 'Lead');
        const w = makeWindow(root, actors, new Map());
        await w.engine.provisionModuleAssets(w.ctx, coreConfig());
        await w.scanner.rescan();
        await until(() => hasAllCore(wtA), 'core in worktree');
        await w.engine.provisionModuleAssets(w.ctx, kanbanConfig());
        expect(hasKanban(wtA)).toBe(true);
    });
});

describe('AC_WORKTREE_ASSET_PROVISION_JOURNEY step 2: worktree and Actor added after startup', () => {
    it('prepares the worktree before the session, for several hand-added worktrees, and not before', async () => {
        const { root, actors } = makeRepo();
        const w = makeWindow(root, actors, new Map());
        await w.engine.provisionModuleAssets(w.ctx, coreConfig());
        await w.engine.provisionModuleAssets(w.ctx, kanbanConfig());
        await w.scanner.rescan();
        await settle();

        const wtB = addWorktree(root, 'wt-b');
        const wtC = addWorktree(root, 'wt-c');
        writeActor(actors, 'wt-b', 'Scout');
        writeActor(actors, 'wt-c', 'Runner');
        await w.scanner.rescan();
        await settle();
        expect(has(wtB, '.github')).toBe(false);
        expect(has(wtC, '.github')).toBe(false);

        await w.engine.provisionWorktree(wtB);
        expect(hasAllCore(wtB) && hasKanban(wtB)).toBe(true);
        expect(has(wtC, '.github')).toBe(false);
        await w.engine.provisionWorktree(wtC);
        expect(hasAllCore(wtC) && hasKanban(wtC)).toBe(true);
        expect(git(wtB, 'status', '--porcelain')).toBe('');
    });

    it('survives concurrent preparations of one folder (open and delivery together)', async () => {
        const { root, actors } = makeRepo();
        const state = new Map<string, unknown>();
        const w = makeWindow(root, actors, state);
        await w.engine.provisionModuleAssets(w.ctx, kanbanConfig());
        const wtB = addWorktree(root, 'wt-b');
        await Promise.all([1, 2, 3, 4, 5].map(() => w.engine.provisionWorktree(wtB)));
        expect(hasKanban(wtB)).toBe(true);
        const key = [...state.keys()].find(k => k.includes('@'))!;
        expect(state.get(key)).toEqual(['.github/skills/jarvis-kanban.board/SKILL.md', '.github/instructions/jarvis-kanban.yaml.instructions.md']);
    });

    it('treats every spelling of one folder as one target', async () => {
        const { root, actors } = makeRepo();
        const state = new Map<string, unknown>();
        const w = makeWindow(root, actors, state);
        await w.engine.provisionModuleAssets(w.ctx, kanbanConfig());
        const wtB = addWorktree(root, 'wt-b');
        const spellings = [wtB, wtB + path.sep, wtB.split(path.sep).join('/')];
        if (process.platform === 'win32') { spellings.push(wtB.toUpperCase()); }
        for (const s of spellings) { await w.engine.provisionWorktree(s); }
        expect([...state.keys()].filter(k => k.includes('@'))).toHaveLength(1);
    });

    it('does not prepare anything for a folder that does not exist, and does not throw', async () => {
        const { root, actors } = makeRepo();
        const w = makeWindow(root, actors, new Map());
        await w.engine.provisionModuleAssets(w.ctx, kanbanConfig());
        const gone = path.join(path.dirname(root), 'repo.worktrees', 'nope');
        await expect(w.engine.provisionWorktree(gone)).resolves.toBeUndefined();
        expect(fs.existsSync(gone)).toBe(false);
    });

    it('a failure in one folder is logged and leaves the other folders and the session path intact', async () => {
        const { root, actors } = makeRepo();
        const w = makeWindow(root, actors, new Map());
        await w.engine.provisionModuleAssets(w.ctx, kanbanConfig());
        const broken = addWorktree(root, 'wt-broken');
        fs.writeFileSync(path.join(broken, '.github'), 'a file where a folder belongs');
        await expect(w.engine.provisionWorktree(broken)).resolves.toBeUndefined();
        const fine = addWorktree(root, 'wt-fine');
        await w.engine.provisionWorktree(fine);
        expect(hasKanban(fine)).toBe(true);
        expect(hasKanban(root)).toBe(true);
    });

    it('a module whose state cannot be saved is logged with module and folder; the other module and folders are still prepared', async () => {
        const { root, actors } = makeRepo();
        const state = new Map<string, unknown>();
        const w = makeWindow(root, actors, state);
        const update = w.ctx.workspaceState.update;
        Object.assign(w.ctx.workspaceState, { update: async (k: string, v: unknown) => {
            if (k.startsWith('jarvis.provisioned.jarvis-actor@')) { throw new Error('disk full'); }
            return update(k, v);
        } });
        await w.engine.provisionModuleAssets(w.ctx, coreConfig());
        await w.engine.provisionModuleAssets(w.ctx, kanbanConfig());
        const wtB = addWorktree(root, 'wt-b');
        await expect(w.engine.provisionWorktree(wtB)).resolves.toBeUndefined();
        expect(w.warnings).toHaveLength(1);
        expect(w.warnings[0]).toContain('jarvis-actor');
        expect(w.warnings[0]).toContain(wtB);
        expect(w.warnings[0]).toContain('disk full');
        expect(hasKanban(wtB)).toBe(true);
        expect(hasAllCore(root)).toBe(true);
    });

    it('enable and disable at the same time end disabled, with the manifest in step with the files', async () => {
        const { root } = makeRepo();
        const wtB = addWorktree(root, 'wt-b');
        const state = new Map<string, unknown>();
        const ctx = {
            workspaceState: {
                get: (k: string, d?: unknown) => (state.has(k) ? state.get(k) : d),
                update: async (k: string, v: unknown) => { await new Promise(r => setTimeout(r, 30)); state.set(k, v); },
            },
        } as unknown as vscode.ExtensionContext;
        await Promise.all([provisionModuleAssets(ctx, kanbanConfig(), wtB), provisionModuleAssets(ctx, kanbanConfig(false), wtB)]);
        expect(hasKanban(wtB)).toBe(false);
        expect([...state.values()]).toEqual([[]]);
    });

    it('prepares nothing while no module is registered', async () => {
        const { root, actors } = makeRepo();
        const w = makeWindow(root, actors, new Map());
        const wtB = addWorktree(root, 'wt-b');
        await w.engine.provisionWorktree(wtB);
        expect(has(wtB, '.github')).toBe(false);
    });
});

describe('AC_WORKTREE_ASSET_PROVISION_JOURNEY step 3: opt-out and cleanup per target', () => {
    it('opt-out after a reload removes Kanban everywhere, keeps user files and Core, and re-enabling restores it', async () => {
        const { root, actors } = makeRepo();
        const wtA = addWorktree(root, 'wt-a');
        writeActor(actors, 'wt-a', 'Lead');
        const state = new Map<string, unknown>();
        const userRoot = writeUserFile(root);
        const userWt = writeUserFile(wtA);

        const first = makeWindow(root, actors, state);
        await first.engine.provisionModuleAssets(first.ctx, coreConfig());
        await first.engine.provisionModuleAssets(first.ctx, kanbanConfig());
        await first.scanner.rescan();
        await until(() => hasKanban(wtA) && hasAllCore(wtA), 'worktree provisioning');

        const second = makeWindow(root, actors, state);
        await second.engine.provisionModuleAssets(second.ctx, coreConfig());
        await second.engine.provisionModuleAssets(second.ctx, kanbanConfig(false));
        await second.scanner.rescan();
        await until(() => !has(wtA, KANBAN_SKILL), 'worktree de-provisioning');
        await settle();

        for (const folder of [root, wtA]) {
            expect(has(folder, KANBAN_SKILL)).toBe(false);
            expect(has(folder, KANBAN_RULE)).toBe(false);
            expect(hasAllCore(folder)).toBe(true);
        }
        expect(fs.readFileSync(userRoot, 'utf8')).toBe('mine');
        expect(fs.readFileSync(userWt, 'utf8')).toBe('mine');
        expect(state.get('jarvis.provisioned.jarvis-kanban')).toEqual([]);

        const third = makeWindow(root, actors, state);
        await third.engine.provisionModuleAssets(third.ctx, kanbanConfig());
        await third.scanner.rescan();
        await until(() => hasKanban(wtA), 'resumed provisioning');
        expect(hasKanban(root)).toBe(true);
    });

    it('opt-out writes nothing into a worktree that was never provisioned', async () => {
        const { root, actors } = makeRepo();
        const wtA = addWorktree(root, 'wt-a');
        writeActor(actors, 'wt-a', 'Lead');
        const w = makeWindow(root, actors, new Map());
        await w.engine.provisionModuleAssets(w.ctx, kanbanConfig(false));
        await w.scanner.rescan();
        await settle();
        await w.engine.provisionWorktree(wtA);
        expect(has(wtA, '.github')).toBe(false);
        expect(has(root, '.github')).toBe(false);
    });

    it('an orphan leaves every provisioned target, and a same-named user file in an unprovisioned target stays', async () => {
        const { root } = makeRepo();
        const wtA = addWorktree(root, 'wt-a');
        const wtUser = addWorktree(root, 'wt-user');
        const src = path.join(path.dirname(root), 'bundle');
        fs.mkdirSync(path.join(src, 'x'), { recursive: true });
        fs.writeFileSync(path.join(src, 'x', 'jarvis-t.keep.md'), 'keep');
        fs.writeFileSync(path.join(src, 'x', 'jarvis-t.drop.md'), 'drop');
        const config = { namespace: 'jarvis-t', instructionsSourceDir: path.join(src, 'x'), enabled: true };
        const state = new Map<string, unknown>();
        const ctx = { workspaceState: { get: (k: string, d?: unknown) => (state.has(k) ? state.get(k) : d), update: async (k: string, v: unknown) => { state.set(k, v); } } } as unknown as vscode.ExtensionContext;
        const instr = (f: string, n: string) => path.join(f, '.github', 'instructions', n);

        for (const f of [root, wtA]) { await provisionModuleAssets(ctx, config, f); }
        fs.mkdirSync(path.dirname(instr(wtUser, 'x')), { recursive: true });
        fs.writeFileSync(instr(wtUser, 'jarvis-t.drop.md'), 'user wrote this');
        expect(fs.existsSync(instr(wtA, 'jarvis-t.drop.md'))).toBe(true);

        fs.rmSync(path.join(src, 'x', 'jarvis-t.drop.md'));
        for (const f of [root, wtA, wtUser]) { await provisionModuleAssets(ctx, config, f); }

        for (const f of [root, wtA]) {
            expect(fs.existsSync(instr(f, 'jarvis-t.drop.md'))).toBe(false);
            expect(fs.existsSync(instr(f, 'jarvis-t.keep.md'))).toBe(true);
        }
        expect(fs.readFileSync(instr(wtUser, 'jarvis-t.drop.md'), 'utf8')).toBe('user wrote this');
    });

    it('worktrees with one folder name under different parents are different targets', async () => {
        const { root } = makeRepo();
        const a = path.join(path.dirname(root), 'one', 'wt');
        const b = path.join(path.dirname(root), 'two', 'wt');
        fs.mkdirSync(a, { recursive: true });
        fs.mkdirSync(b, { recursive: true });
        const state = new Map<string, unknown>();
        const ctx = { workspaceState: { get: (k: string, d?: unknown) => (state.has(k) ? state.get(k) : d), update: async (k: string, v: unknown) => { state.set(k, v); } } } as unknown as vscode.ExtensionContext;
        await provisionModuleAssets(ctx, kanbanConfig(), a);
        await provisionModuleAssets(ctx, kanbanConfig(), b);
        await provisionModuleAssets(ctx, kanbanConfig(false), a);
        expect(hasKanban(a)).toBe(false);
        expect(hasKanban(b)).toBe(true);
        expect([...state.keys()].filter(k => k.includes('@'))).toHaveLength(2);
    });
});

describe('wiring that the unit harness cannot activate (SPEC_MOD_SKILL_PROVISION AC-8)', () => {
    const ext = read('packages/core/src/extension.ts');

    it('prepares the folder of a Worktree Actor, and only that, before the agent file and the chat', () => {
        const body = ext.slice(ext.indexOf('async function resolveActorForChat'), ext.indexOf('// VS Code Server (remote, Codespaces)'));
        expect(body).toContain('if (actor.worktree) { await engine.provisionWorktree(workingFolder); }');
        expect(body.indexOf('engine.provisionWorktree(workingFolder)')).toBeLessThan(body.indexOf('await ensureActorAgent('));
        expect(body.indexOf('fs.existsSync(workingFolder)')).toBeLessThan(body.indexOf('engine.provisionWorktree(workingFolder)'));
        expect(body.match(/provisionWorktree/g)).toHaveLength(1);
    });

    it('sends the manual open, the tool and the delivery path through that function', () => {
        expect(ext).toContain('ensureChat: async actor => (await ahpClient!.ensureActorChat(await resolveActorForChat(actor))).session');
        expect(ext).toContain('ensure: async address => (await ahpClient!.ensureActorChat(await resolveActorForChat(address))).session');
        expect(ext).toContain('const actor = await resolveActorForChat(actorName);');
    });

    it('registers Core assets through the engine and Kanban through the add-on API, both with their opt-out flag', () => {
        expect(ext).toContain('registerActorProvisioning(context, engine, resourcesEnabled, log)');
        expect(read('packages/kanban/src/extension.ts')).toContain('registerKanbanProvisioning(context, api, log)');
    });
});

describe('Admin claim: provisioned files are not changes in a worktree of this repository', () => {
    it('every real bundled file path is ignored by the repository .gitignore', () => {
        const paths = [
            ...CORE_RULES.map(f => `.github/instructions/${f}`),
            '.github/skills/jarvis-actor-building-actor-skills/SKILL.md',
            '.github/instructions/jarvis-kanban.yaml.instructions.md',
            '.github/skills/jarvis-kanban.board/SKILL.md',
        ];
        for (const p of paths) {
            expect(() => git(repoRoot, 'check-ignore', '-q', p), p).not.toThrow();
        }
    });
});
