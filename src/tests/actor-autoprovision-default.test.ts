/**
 * REQ_MOD_ACTORRULES AC-3 / SPEC_MOD_ACTORRULES AC-1..AC-3: jarvis.actor.autoProvision defaults to true
 * in the runtime fallback; unset provisions the bundled files, explicit false removes them.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscode from 'vscode';
import { provisionModuleAssets, setAssetProvisioningLogger } from '../../packages/core/src/engine/core/assetProvisioning';

const unlinkFault = vi.hoisted(() => ({ target: undefined as string | undefined }));
const statFault = vi.hoisted(() => ({ target: undefined as string | undefined }));
const readdirFault = vi.hoisted(() => ({ target: undefined as string | undefined }));
vi.mock('fs', async importOriginal => {
    const actual = await importOriginal<typeof import('fs')>();
    return {
        ...actual,
        unlinkSync: (target: fs.PathLike) => {
            if (unlinkFault.target && path.resolve(String(target)) === unlinkFault.target) {
                throw Object.assign(new Error('denied'), { code: 'EACCES' });
            }
            return actual.unlinkSync(target);
        },
        statSync: (...args: Parameters<typeof actual.statSync>) => {
            const target = path.resolve(String(args[0]));
            if (statFault.target && target === statFault.target) {
                throw Object.assign(new Error('metadata denied'), { code: 'EACCES' });
            }
            return actual.statSync(...args);
        },
        readdirSync: (...args: Parameters<typeof actual.readdirSync>) => {
            const target = path.resolve(String(args[0]));
            if (readdirFault.target && target === readdirFault.target) {
                throw Object.assign(new Error('bundle denied'), { code: 'EACCES' });
            }
            return actual.readdirSync(...args);
        },
    };
});

const root = path.resolve(__dirname, '..', '..');
const coreDir = path.join(root, 'packages', 'core');
const manifest = JSON.parse(fs.readFileSync(path.join(coreDir, 'package.json'), 'utf-8'));
const extensionSrc = fs.readFileSync(path.join(coreDir, 'src', 'extension.ts'), 'utf-8');
const instructionSourceDir = path.join(coreDir, 'assets', 'instructions');
const skillSourceDir = path.join(coreDir, 'assets', 'skills');
const bundledInstructions = fs.readdirSync(instructionSourceDir).filter(n => n.startsWith('jarvis-actor.'));
const bundledSkills = fs.readdirSync(skillSourceDir).filter(n =>
    n.startsWith('jarvis-actor-') || n.startsWith('jarvis-actor.'));

afterEach(() => {
    unlinkFault.target = undefined;
    statFault.target = undefined;
    readdirFault.target = undefined;
    vi.restoreAllMocks();
});

function mockWorkspace(ws: string): void {
    vi.spyOn(vscode.workspace, 'workspaceFolders', 'get').mockReturnValue([
        { uri: { fsPath: ws } },
    ] as unknown as readonly vscode.WorkspaceFolder[]);
}

function fakeContext(): vscode.ExtensionContext {
    const state = new Map<string, unknown>();
    return {
        workspaceState: {
            get: (k: string, d?: unknown) => (state.has(k) ? state.get(k) : d),
            update: async (k: string, v: unknown) => { state.set(k, v); },
        },
    } as unknown as vscode.ExtensionContext;
}

describe('jarvis.actor.autoProvision defaults to true', () => {
    it('hides the legacy master setting while retaining its true runtime fallback', () => {
        expect(manifest.contributes.configuration.flatMap((c: { properties: Record<string, unknown> }) => Object.keys(c.properties)))
            .not.toContain('jarvis.actor.autoProvision');
        const kanban = JSON.parse(fs.readFileSync(path.join(root, 'packages', 'kanban', 'package.json'), 'utf8'));
        expect(kanban.contributes.configuration.properties['jarvis.kanban.autoProvision']).toBeUndefined();
        expect(extensionSrc).toMatch(/getConfiguration\('jarvis\.actor'\)\.get<boolean>\('autoProvision', true\)/);
        expect(extensionSrc).toContain("skillsSourceDir: context.asAbsolutePath('assets/skills')");
    });

    it('declares the central boolean map and wires its change event to reprovisioning', () => {
        const actors = manifest.contributes.configuration.find((c: { title: string }) => c.title === 'Actors');
        expect(actors.properties['jarvis.provisioning.assets']).toMatchObject({
            type: 'object', default: {}, additionalProperties: { type: 'boolean' },
        });
        expect(extensionSrc).toMatch(/affectsConfiguration\('jarvis\.provisioning\.assets'\)[\s\S]*?engine\.reprovisionAll\(changed\)/);
    });

    it('contributes one enabled checkbox for each Core and Kanban asset', () => {
        const actors = manifest.contributes.configuration.find((c: { title: string }) => c.title === 'Actors');
        for (const name of ['kernel', 'memory', 'authoring', 'resources', 'buildingActorSkills']) {
            expect(actors.properties[`jarvis.actor.provision.${name}`]).toMatchObject({ type: 'boolean', default: true });
        }
        const kanban = JSON.parse(fs.readFileSync(path.join(root, 'packages', 'kanban', 'package.json'), 'utf8'));
        for (const name of ['yaml', 'board']) {
            expect(kanban.contributes.configuration.properties[`jarvis.kanban.provision.${name}`])
                .toMatchObject({ type: 'boolean', default: true });
        }
        expect(actors.properties['jarvis.kanban.provision.yaml']).toBeUndefined();
        expect(actors.properties['jarvis.kanban.provision.board']).toBeUndefined();
    });

    it('ignores malformed and inherited central entries', async () => {
        const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'actor-provision-invalid-'));
        try {
            mockWorkspace(ws);
            let overrides: unknown = Object.create({ 'jarvis-actor': false });
            vi.spyOn(vscode.workspace, 'getConfiguration').mockImplementation(() =>
                ({ get: () => overrides }) as unknown as vscode.WorkspaceConfiguration);
            const ctx = fakeContext();
            const config = { namespace: 'jarvis-actor', instructionsSourceDir: instructionSourceDir };
            const rule = path.join(ws, '.github', 'instructions', 'jarvis-actor.memory.instructions.md');
            for (const value of [overrides, { 'jarvis-actor': 'false', 'jarvis-actor.memory.instructions.md': 0 }, [], null]) {
                overrides = value;
                await provisionModuleAssets(ctx, config);
                expect(fs.existsSync(rule)).toBe(true);
            }
        } finally {
            fs.rmSync(ws, { recursive: true, force: true });
        }
    });

    it('unset setting provisions the bundled files; explicit false removes exactly those and keeps others', async () => {
        const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'actor-provision-'));
        try {
            mockWorkspace(ws);
            const instructionTarget = path.join(ws, '.github', 'instructions');
            const skillTarget = path.join(ws, '.github', 'skills');
            const ctx = fakeContext();
            const unset = vscode.workspace.getConfiguration('jarvis.actor').get<boolean>('autoProvision', true);

            const config = {
                namespace: 'jarvis-actor',
                instructionsSourceDir: instructionSourceDir,
                skillsSourceDir: skillSourceDir,
                enabled: unset,
            };
            await provisionModuleAssets(ctx, config);
            expect(bundledInstructions).toHaveLength(4);
            expect(bundledSkills).toEqual(['jarvis-actor-building-actor-skills']);
            for (const n of bundledInstructions) {
                expect(fs.readFileSync(path.join(instructionTarget, n))).toEqual(fs.readFileSync(path.join(instructionSourceDir, n)));
            }
            for (const n of bundledSkills) {
                expect(fs.readFileSync(path.join(skillTarget, n, 'SKILL.md'))).toEqual(fs.readFileSync(path.join(skillSourceDir, n, 'SKILL.md')));
            }

            fs.writeFileSync(path.join(instructionTarget, 'mermaid.instructions.md'), 'foreign');
            fs.mkdirSync(path.join(skillTarget, 'user.custom-skill'), { recursive: true });
            fs.writeFileSync(path.join(skillTarget, 'user.custom-skill', 'SKILL.md'), 'foreign');
            await provisionModuleAssets(ctx, { ...config, enabled: false });
            expect(fs.readdirSync(instructionTarget)).toEqual(['mermaid.instructions.md']);
            expect(fs.readdirSync(skillTarget)).toEqual(['user.custom-skill']);
        } finally {
            fs.rmSync(ws, { recursive: true, force: true });
        }
    });

    it('excludeInstructions removes the Resources rule without affecting the other Actor instructions', async () => {
        const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'actor-provision-exclude-'));
        try {
            mockWorkspace(ws);
            const target = path.join(ws, '.github', 'instructions');
            const ctx = fakeContext();
            await provisionModuleAssets(ctx, {
                namespace: 'jarvis-actor',
                instructionsSourceDir: instructionSourceDir,
            });
            fs.writeFileSync(path.join(target, 'jarvis-actor.resources.instructions.md'), 'stale provisioned resources instruction');
            await provisionModuleAssets(ctx, {
                namespace: 'jarvis-actor',
                instructionsSourceDir: instructionSourceDir,
                excludeInstructions: ['jarvis-actor.resources.instructions.md'],
            });
            expect(fs.existsSync(path.join(target, 'jarvis-actor.resources.instructions.md'))).toBe(false);
            expect(fs.readdirSync(target).sort()).toEqual([
                'jarvis-actor.authoring.instructions.md',
                'jarvis-actor.kernel.instructions.md',
                'jarvis-actor.memory.instructions.md',
            ]);
        } finally {
            fs.rmSync(ws, { recursive: true, force: true });
        }
    });

    it('preserves an unowned same-name skill collision and removes only owned files on opt-out', async () => {
        const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'actor-skill-owner-'));
        try {
            mockWorkspace(ws);
            const skillDir = path.join(ws, '.github', 'skills', 'jarvis-actor-building-actor-skills');
            const skillFile = path.join(skillDir, 'SKILL.md');
            fs.mkdirSync(skillDir, { recursive: true });
            fs.writeFileSync(skillFile, 'user owned');
            const state = new Map<string, unknown>();
            const ctx = {
                workspaceState: {
                    get: (k: string, d?: unknown) => state.has(k) ? state.get(k) : d,
                    update: async (k: string, v: unknown) => { state.set(k, v); },
                },
            } as unknown as vscode.ExtensionContext;
            const config = {
                namespace: 'jarvis-actor',
                instructionsSourceDir: instructionSourceDir,
                skillsSourceDir: skillSourceDir,
                enabled: true,
            };

            await provisionModuleAssets(ctx, config);
            expect(fs.readFileSync(skillFile, 'utf8')).toBe('user owned');
            expect(state.get('jarvis.provisioned.jarvis-actor')).not.toContain('.github/skills/jarvis-actor-building-actor-skills/SKILL.md');

            let overrides = { 'jarvis-actor-building-actor-skills': false };
            vi.spyOn(vscode.workspace, 'getConfiguration').mockImplementation(() =>
                ({ get: () => overrides }) as unknown as vscode.WorkspaceConfiguration);
            await provisionModuleAssets(ctx, config);
            expect(fs.readFileSync(skillFile, 'utf8')).toBe('user owned');
            overrides = { 'jarvis-actor-building-actor-skills': true };
            fs.unlinkSync(skillFile);
            await provisionModuleAssets(ctx, config);
            fs.writeFileSync(path.join(skillDir, 'notes.md'), 'user sibling');
            await provisionModuleAssets(ctx, { ...config, enabled: false });

            expect(fs.existsSync(skillFile)).toBe(false);
            expect(fs.readFileSync(path.join(skillDir, 'notes.md'), 'utf8')).toBe('user sibling');
            expect(fs.existsSync(skillDir)).toBe(true);
        } finally {
            fs.rmSync(ws, { recursive: true, force: true });
        }
    });

    it('migrates a legacy skill directory manifest to owned file entries without deleting a sibling', async () => {
        const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'actor-skill-migrate-'));
        try {
            mockWorkspace(ws);
            const relDir = '.github/skills/jarvis-actor-building-actor-skills';
            const skillDir = path.join(ws, relDir);
            const skillFile = path.join(skillDir, 'SKILL.md');
            fs.mkdirSync(skillDir, { recursive: true });
            fs.writeFileSync(skillFile, 'old bundled');
            fs.writeFileSync(path.join(skillDir, 'notes.md'), 'user sibling');
            const state = new Map<string, unknown>([['jarvis.provisioned.jarvis-actor', [relDir]]]);
            const ctx = {
                workspaceState: {
                    get: (k: string, d?: unknown) => state.has(k) ? state.get(k) : d,
                    update: async (k: string, v: unknown) => { state.set(k, v); },
                },
            } as unknown as vscode.ExtensionContext;

            await provisionModuleAssets(ctx, {
                namespace: 'jarvis-actor',
                instructionsSourceDir: instructionSourceDir,
                skillsSourceDir: skillSourceDir,
            });

            expect(fs.readFileSync(skillFile, 'utf8')).not.toBe('old bundled');
            expect(fs.readFileSync(path.join(skillDir, 'notes.md'), 'utf8')).toBe('user sibling');
            expect(state.get('jarvis.provisioned.jarvis-actor')).toContain(`${relDir}/SKILL.md`);
        } finally {
            fs.rmSync(ws, { recursive: true, force: true });
        }
    });

    it('de-provisions only the bundle-matched file from a legacy directory manifest', async () => {
        const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'actor-skill-legacy-off-'));
        try {
            mockWorkspace(ws);
            const relDir = '.github/skills/jarvis-actor-building-actor-skills';
            const skillDir = path.join(ws, relDir);
            const skillFile = path.join(skillDir, 'SKILL.md');
            fs.mkdirSync(skillDir, { recursive: true });
            fs.writeFileSync(skillFile, 'old bundled');
            fs.writeFileSync(path.join(skillDir, 'notes.md'), 'user sibling');
            const state = new Map<string, unknown>([['jarvis.provisioned.jarvis-actor', [relDir]]]);
            const ctx = {
                workspaceState: {
                    get: (k: string, d?: unknown) => state.has(k) ? state.get(k) : d,
                    update: async (k: string, v: unknown) => { state.set(k, v); },
                },
            } as unknown as vscode.ExtensionContext;

            await provisionModuleAssets(ctx, {
                namespace: 'jarvis-actor',
                instructionsSourceDir: instructionSourceDir,
                skillsSourceDir: skillSourceDir,
                enabled: false,
            });

            expect(fs.existsSync(skillFile)).toBe(false);
            expect(fs.readFileSync(path.join(skillDir, 'notes.md'), 'utf8')).toBe('user sibling');
            expect(state.get('jarvis.provisioned.jarvis-actor')).toEqual([]);
        } finally {
            fs.rmSync(ws, { recursive: true, force: true });
        }
    });

    it('uses the full bundle to safely de-provision an excluded legacy skill despite a central true', async () => {
        const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'actor-skill-central-off-'));
        try {
            mockWorkspace(ws);
            const relDir = '.github/skills/jarvis-actor-building-actor-skills';
            const skillDir = path.join(ws, relDir);
            fs.mkdirSync(skillDir, { recursive: true });
            fs.writeFileSync(path.join(skillDir, 'SKILL.md'), 'old bundled');
            fs.writeFileSync(path.join(skillDir, 'notes.md'), 'user sibling');
            const state = new Map<string, unknown>([['jarvis.provisioned.jarvis-actor', [relDir]]]);
            const ctx = {
                workspaceState: {
                    get: (k: string, d?: unknown) => state.has(k) ? state.get(k) : d,
                    update: async (k: string, v: unknown) => { state.set(k, v); },
                },
            } as unknown as vscode.ExtensionContext;
            vi.spyOn(vscode.workspace, 'getConfiguration').mockReturnValue({
                get: () => ({ 'jarvis-actor-building-actor-skills': true }),
            } as unknown as vscode.WorkspaceConfiguration);
            await provisionModuleAssets(ctx, {
                namespace: 'jarvis-actor',
                skillsSourceDir: skillSourceDir,
                excludeSkills: ['jarvis-actor-building-actor-skills'],
            });
            expect(fs.existsSync(path.join(skillDir, 'SKILL.md'))).toBe(false);
            expect(fs.readFileSync(path.join(skillDir, 'notes.md'), 'utf8')).toBe('user sibling');
            expect(state.get('jarvis.provisioned.jarvis-actor')).toEqual([]);
        } finally {
            fs.rmSync(ws, { recursive: true, force: true });
        }
    });

    it('cleans a renamed legacy skill directory manifest without adopting unrelated targets', async () => {
        const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'actor-skill-rename-'));
        try {
            mockWorkspace(ws);
            const oldRel = '.github/skills/jarvis-actor.building-actor-skills';
            const oldDir = path.join(ws, oldRel);
            fs.mkdirSync(oldDir, { recursive: true });
            fs.writeFileSync(path.join(oldDir, 'SKILL.md'), 'old name');
            const state = new Map<string, unknown>([['jarvis.provisioned.jarvis-actor', [oldRel]]]);
            const ctx = {
                workspaceState: {
                    get: (k: string, d?: unknown) => state.has(k) ? state.get(k) : d,
                    update: async (k: string, v: unknown) => { state.set(k, v); },
                },
            } as unknown as vscode.ExtensionContext;

            await provisionModuleAssets(ctx, {
                namespace: 'jarvis-actor',
                instructionsSourceDir: instructionSourceDir,
                skillsSourceDir: skillSourceDir,
            });

            expect(fs.readFileSync(path.join(oldDir, 'SKILL.md'), 'utf8')).toBe('old name');
            expect(state.get('jarvis.provisioned.jarvis-actor')).toContain(
                '.github/skills/jarvis-actor-building-actor-skills/SKILL.md',
            );
            expect(state.get('jarvis.provisioned.jarvis-actor')).toContain(oldRel);
        } finally {
            fs.rmSync(ws, { recursive: true, force: true });
        }
    });

    it('continues de-provisioning after an unlink failure and retains only the failed entry', async () => {
        const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'actor-skill-failure-'));
        try {
            mockWorkspace(ws);
            const state = new Map<string, unknown>();
            const warnings: string[] = [];
            setAssetProvisioningLogger({
                info: () => {},
                warn: (line: string) => warnings.push(line),
            } as unknown as vscode.LogOutputChannel);
            const ctx = {
                workspaceState: {
                    get: (k: string, d?: unknown) => state.has(k) ? state.get(k) : d,
                    update: async (k: string, v: unknown) => { state.set(k, v); },
                },
            } as unknown as vscode.ExtensionContext;
            const config = {
                namespace: 'jarvis-actor',
                instructionsSourceDir: instructionSourceDir,
                skillsSourceDir: skillSourceDir,
            };
            await provisionModuleAssets(ctx, config);
            const owned = state.get('jarvis.provisioned.jarvis-actor') as string[];
            const blocked = owned.find(entry => entry.endsWith('/SKILL.md'))!;
            const later = owned.find(entry => entry.endsWith('.memory.instructions.md'))!;
            unlinkFault.target = path.resolve(ws, blocked.split('/').join(path.sep));

            await provisionModuleAssets(ctx, { ...config, enabled: false });

            expect(fs.existsSync(path.join(ws, blocked.split('/').join(path.sep)))).toBe(true);
            expect(fs.existsSync(path.join(ws, later.split('/').join(path.sep)))).toBe(false);
            expect(state.get('jarvis.provisioned.jarvis-actor')).toEqual([blocked]);
            expect(warnings.some(line => line.includes(blocked) && line.includes('denied'))).toBe(true);
        } finally {
            fs.rmSync(ws, { recursive: true, force: true });
        }
    });

    it.each([true, false])('continues after stat failure and retains the unresolved entry (enabled=%s)', async enabled => {
        const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'actor-skill-stat-failure-'));
        try {
            mockWorkspace(ws);
            const state = new Map<string, unknown>();
            const warnings: string[] = [];
            setAssetProvisioningLogger({
                info: () => {},
                warn: (line: string) => warnings.push(line),
            } as unknown as vscode.LogOutputChannel);
            const ctx = {
                workspaceState: {
                    get: (k: string, d?: unknown) => state.has(k) ? state.get(k) : d,
                    update: async (k: string, v: unknown) => { state.set(k, v); },
                },
            } as unknown as vscode.ExtensionContext;
            const config = {
                namespace: 'jarvis-actor',
                instructionsSourceDir: instructionSourceDir,
                skillsSourceDir: skillSourceDir,
            };
            await provisionModuleAssets(ctx, config);
            const owned = state.get('jarvis.provisioned.jarvis-actor') as string[];
            const blocked = owned.find(entry => entry.endsWith('/SKILL.md'))!;
            const later = owned.find(entry => entry.endsWith('.memory.instructions.md'))!;
            statFault.target = path.resolve(ws, blocked.split('/').join(path.sep));

            await provisionModuleAssets(ctx, { ...config, enabled });

            expect(fs.existsSync(path.join(ws, blocked.split('/').join(path.sep)))).toBe(true);
            expect(state.get('jarvis.provisioned.jarvis-actor')).toContain(blocked);
            expect((state.get('jarvis.provisioned.jarvis-actor') as string[]).filter(entry => entry === blocked)).toHaveLength(1);
            expect(fs.existsSync(path.join(ws, later.split('/').join(path.sep)))).toBe(enabled);
            expect(warnings.some(line => line.includes(blocked) && line.includes('metadata denied'))).toBe(true);

            statFault.target = undefined;
            await provisionModuleAssets(ctx, { ...config, enabled: false });
            expect(fs.existsSync(path.join(ws, blocked.split('/').join(path.sep)))).toBe(false);
            expect(state.get('jarvis.provisioned.jarvis-actor')).toEqual([]);
        } finally {
            fs.rmSync(ws, { recursive: true, force: true });
        }
    });

    it('isolates a bundled skill read failure and recovers on the next invocation', async () => {
        const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'actor-skill-read-failure-'));
        try {
            mockWorkspace(ws);
            const state = new Map<string, unknown>();
            const warnings: string[] = [];
            setAssetProvisioningLogger({
                info: () => {},
                warn: (line: string) => warnings.push(line),
            } as unknown as vscode.LogOutputChannel);
            const ctx = {
                workspaceState: {
                    get: (k: string, d?: unknown) => state.has(k) ? state.get(k) : d,
                    update: async (k: string, v: unknown) => { state.set(k, v); },
                },
            } as unknown as vscode.ExtensionContext;
            const config = {
                namespace: 'jarvis-actor',
                instructionsSourceDir: instructionSourceDir,
                skillsSourceDir: skillSourceDir,
            };
            await provisionModuleAssets(ctx, config);
            const owned = state.get('jarvis.provisioned.jarvis-actor') as string[];
            const skillEntry = owned.find(entry => entry.endsWith('/SKILL.md'))!;
            const later = owned.find(entry => entry.endsWith('.memory.instructions.md'))!;
            fs.writeFileSync(path.join(ws, later.split('/').join(path.sep)), 'stale');
            readdirFault.target = path.resolve(skillSourceDir, 'jarvis-actor-building-actor-skills');

            await provisionModuleAssets(ctx, config);

            expect(warnings.some(line => line.includes('jarvis-actor-building-actor-skills') && line.includes('bundle denied'))).toBe(true);
            expect(fs.readFileSync(path.join(ws, later.split('/').join(path.sep)), 'utf8')).toBe(
                fs.readFileSync(path.join(instructionSourceDir, path.basename(later)), 'utf8'),
            );
            expect(state.get('jarvis.provisioned.jarvis-actor')).toContain(skillEntry);
            expect((state.get('jarvis.provisioned.jarvis-actor') as string[]).filter(entry => entry === skillEntry)).toHaveLength(1);

            readdirFault.target = undefined;
            await provisionModuleAssets(ctx, config);
            expect((state.get('jarvis.provisioned.jarvis-actor') as string[]).filter(entry => entry === skillEntry)).toHaveLength(1);
        } finally {
            fs.rmSync(ws, { recursive: true, force: true });
        }
    });

    it('does not retain a successfully removed skill after consecutive opt-outs with an unreadable bundle', async () => {
        const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'actor-skill-optout-replacement-'));
        try {
            mockWorkspace(ws);
            const state = new Map<string, unknown>();
            const warnings: string[] = [];
            setAssetProvisioningLogger({
                info: () => {},
                warn: (line: string) => warnings.push(line),
            } as unknown as vscode.LogOutputChannel);
            const ctx = {
                workspaceState: {
                    get: (k: string, d?: unknown) => state.has(k) ? state.get(k) : d,
                    update: async (k: string, v: unknown) => { state.set(k, v); },
                },
            } as unknown as vscode.ExtensionContext;
            const config = {
                namespace: 'jarvis-actor',
                instructionsSourceDir: instructionSourceDir,
                skillsSourceDir: skillSourceDir,
            };
            await provisionModuleAssets(ctx, config);
            const owned = state.get('jarvis.provisioned.jarvis-actor') as string[];
            const skillEntry = owned.find(entry => entry.endsWith('/SKILL.md'))!;
            const skillFile = path.join(ws, skillEntry.split('/').join(path.sep));
            readdirFault.target = path.resolve(skillSourceDir, 'jarvis-actor-building-actor-skills');

            await provisionModuleAssets(ctx, { ...config, enabled: false });
            expect(fs.existsSync(skillFile)).toBe(false);
            expect(state.get('jarvis.provisioned.jarvis-actor')).toEqual([]);

            fs.mkdirSync(path.dirname(skillFile), { recursive: true });
            fs.writeFileSync(skillFile, 'user replacement');
            await provisionModuleAssets(ctx, { ...config, enabled: false });

            expect(fs.readFileSync(skillFile, 'utf8')).toBe('user replacement');
            expect(state.get('jarvis.provisioned.jarvis-actor')).toEqual([]);
            expect(warnings.some(line => line.includes('jarvis-actor-building-actor-skills'))).toBe(true);
        } finally {
            fs.rmSync(ws, { recursive: true, force: true });
        }
    });

    it('removes previously owned excluded skill files even if the bundle becomes unreadable', async () => {
        const ws = fs.mkdtempSync(path.join(os.tmpdir(), 'actor-skill-exclude-unreadable-'));
        try {
            mockWorkspace(ws);
            const ctx = fakeContext();
            const config = { namespace: 'jarvis-actor', skillsSourceDir: skillSourceDir };
            const skill = path.join(ws, '.github', 'skills', 'jarvis-actor-building-actor-skills', 'SKILL.md');
            await provisionModuleAssets(ctx, config);
            readdirFault.target = path.resolve(skillSourceDir, 'jarvis-actor-building-actor-skills');
            await provisionModuleAssets(ctx, { ...config, excludeSkills: ['jarvis-actor-building-actor-skills'] });
            expect(fs.existsSync(skill)).toBe(false);
            readdirFault.target = undefined;
            await provisionModuleAssets(ctx, config);
            expect(fs.existsSync(skill)).toBe(true);
        } finally {
            fs.rmSync(ws, { recursive: true, force: true });
        }
    });
});
