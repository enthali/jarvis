/**
 * JarvisEngine (DES_ENG_API) unit tests — Actor-only core API contract.
 *
 * Covers: registerTool namespacing/uniqueness, listActors projection,
 * heartbeat job delegation, tool registry introspection/invocation,
 * cross-actor sendMessage, dispose. Also asserts the legacy kind-machinery
 * surface (registerEntityKind/registerDecorator/refreshKind) is gone
 * (REQ_ENG_CONTRACT, retire-legacy-actor-kinds).
 */
import { describe, it, expect, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { execFileSync } from 'child_process';
import * as vscode from 'vscode';
import { JarvisEngine } from '../../packages/core/src/engine/core/coreApi';
import { ActorScanner } from '../../packages/core/src/engine/actors/actorScanner';

// Git writes a relative commondir with the separators of the platform; git itself reports real paths (macOS: /private/var).
const COMMONDIR_TWO_UP = path.join('..', '..');
const realTmpDir = (): string => fs.realpathSync(os.tmpdir());

vi.mock('child_process', async (importOriginal) => {
    const childProcess = await importOriginal<typeof import('child_process')>();
    return { ...childProcess, execFileSync: vi.fn(childProcess.execFileSync) };
});

function makeEngine(actors: { name: string; summary: string; folder: string; id: string }[] = []) {
    const scanner = new ActorScanner(() => '', () => {});
    // @ts-expect-error — poke the private cache directly; no filesystem needed for these tests
    scanner['_actors'] = actors;
    return { engine: new JarvisEngine(scanner), scanner };
}

describe('DES_ENG_API: JarvisEngine.registerTool', () => {
    it('requires the jarvis_ prefix', () => {
        const { engine } = makeEngine();
        expect(() => engine.registerTool('bad_name', 'desc', async () => new vscode.LanguageModelToolResult([])))
            .toThrow(/must start with 'jarvis_'/);
    });

    it('rejects a duplicate registration', () => {
        const { engine } = makeEngine();
        engine.registerTool('jarvis_test', 'desc', async () => new vscode.LanguageModelToolResult([]));
        expect(() => engine.registerTool('jarvis_test', 'desc', async () => new vscode.LanguageModelToolResult([])))
            .toThrow(/already registered/);
    });

    it('dispose() removes the tool, allowing re-registration', () => {
        const { engine } = makeEngine();
        const disposable = engine.registerTool('jarvis_test', 'desc', async () => new vscode.LanguageModelToolResult([]));
        disposable.dispose();
        expect(() => engine.registerTool('jarvis_test', 'desc', async () => new vscode.LanguageModelToolResult([])))
            .not.toThrow();
    });
});

describe('DES_ENG_ACTORLIST: JarvisEngine.listActors', () => {
    it('projects the Actor scanner cache to the public shape, agent equal to name', () => {
        const actor = { name: 'A', summary: 'S', folder: '/f', id: '/f/actor.yaml' };
        const { engine } = makeEngine([actor]);
        expect(engine.listActors()).toEqual([{ ...actor, agent: 'A', address: '' }]);
    });
});

describe('DES_ENG_HEARTBEAT_JOBAPI: JarvisEngine job delegation', () => {
    it('throws when no scheduler is wired', async () => {
        const { engine } = makeEngine();
        await expect(engine.registerJob({ name: 'j', schedule: '* * * * *', steps: [] })).rejects.toThrow(/retired/);
        await expect(engine.unregisterJob('j')).resolves.toBeUndefined();
        expect(engine.listJobs()).toEqual([]);
    });

    it('keeps v2 cleanup safe while rejecting legacy registration', async () => {
        const { engine } = makeEngine();
        await expect(engine.registerJob({ name: 'j', schedule: '* * * * *', steps: [] })).rejects.toThrow(/retired/);
        await engine.unregisterJob('j');
        expect(engine.listJobs()).toEqual([]);
    });
});

describe('DES_ENG_TOOLREGISTRY: JarvisEngine tool introspection/invocation', () => {
    it('lists registered tools and invokes by name', async () => {
        const { engine } = makeEngine();
        const handler = vi.fn(async () => new vscode.LanguageModelToolResult([new vscode.LanguageModelTextPart('ok')]));
        engine.registerTool('jarvis_test', 'desc', handler);

        expect(engine.getRegisteredTools()).toEqual([{ name: 'jarvis_test', description: 'desc' }]);

        const result = await engine.invokeTool('jarvis_test', {} as vscode.LanguageModelToolInvocationOptions<unknown>, {} as vscode.CancellationToken);
        expect(handler).toHaveBeenCalledOnce();
        expect((result.content[0] as vscode.LanguageModelTextPart).value).toBe('ok');
    });

    it('throws for an unregistered tool name', () => {
        const { engine } = makeEngine();
        expect(() => engine.invokeTool('jarvis_missing', {} as vscode.LanguageModelToolInvocationOptions<unknown>, {} as vscode.CancellationToken))
            .toThrow(/not registered/);
    });
});

describe('DES_ENG_API AC-8: JarvisEngine.sendMessage', () => {
    it('throws when messaging is not wired', () => {
        const { engine } = makeEngine();
        expect(() => engine.sendMessage('dest', 'sender', 'text')).toThrow(/Messaging is not available/);
    });

    describe('DES_ENG_API AC-13: JarvisEngine.resolveWorkspaceRoot', () => {
        it.each([
            'plain folder',
            'normal repository',
            'corrupt gitdir',
            'submodule admin dir',
        ])('returns the normalized folder for a %s', kind => {
            const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-root-'));
            try {
                if (kind === 'normal repository') { fs.mkdirSync(path.join(dir, '.git')); }
                if (kind === 'corrupt gitdir') { fs.writeFileSync(path.join(dir, '.git'), 'not a gitdir'); }
                if (kind === 'submodule admin dir') {
                    const admin = path.join(dir, '.jarvis-test', 'modules', 'child');
                    fs.mkdirSync(admin, { recursive: true });
                    fs.writeFileSync(path.join(dir, '.git'), `gitdir: ${admin}\n`);
                }
                const { engine } = makeEngine();
                expect(engine.resolveWorkspaceRoot(dir)).toBe(path.normalize(path.resolve(dir)));
            } finally {
                fs.rmSync(dir, { recursive: true, force: true });
            }
        });

        it.each(['ancestor modules directory', 'blank commondir'])('returns the target for %s metadata', kind => {
            const base = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-main-'));
            const main = kind === 'ancestor modules directory' ? path.join(base, 'modules', 'repo') : base;
            const worktree = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-worktree-'));
            const common = path.join(main, '.git');
            const admin = path.join(common, 'worktrees', 'Crew1');
            try {
                fs.mkdirSync(admin, { recursive: true });
                if (kind === 'ancestor modules directory') {
                    fs.writeFileSync(path.join(admin, 'commondir'), COMMONDIR_TWO_UP);
                } else {
                    fs.writeFileSync(path.join(admin, 'commondir'), '');
                }
                fs.writeFileSync(path.join(worktree, '.git'), `gitdir: ${admin}\n`);
                const { engine } = makeEngine();
                expect(engine.resolveWorkspaceRoot(worktree)).toBe(
                    kind === 'ancestor modules directory' ? path.normalize(main) : path.normalize(worktree),
                );
            } finally {
                fs.rmSync(base, { recursive: true, force: true });
                fs.rmSync(worktree, { recursive: true, force: true });
            }
        });

        it('resolves a linked worktree gitdir and commondir to the main repository', () => {
            const main = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-main-'));
            const worktree = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-worktree-'));
            const common = path.join(main, '.git');
            const admin = path.join(common, 'worktrees', 'Crew1');
            try {
                fs.mkdirSync(admin, { recursive: true });
                fs.writeFileSync(path.join(admin, 'commondir'), COMMONDIR_TWO_UP);
                fs.writeFileSync(path.join(worktree, '.git'), `gitdir: ${admin}\n`);
                const { engine } = makeEngine();
                expect(engine.resolveWorkspaceRoot(worktree)).toBe(path.normalize(main));
            } finally {
                fs.rmSync(main, { recursive: true, force: true });
                fs.rmSync(worktree, { recursive: true, force: true });
            }
        });

        it('REQ_ENG_WORKTREEROOT AC-3: keeps the target for a .git-named bare repository', () => {
            const main = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-main-'));
            const worktree = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-worktree-'));
            const common = path.join(main, '.git');
            const admin = path.join(common, 'worktrees', 'Crew1');
            try {
                fs.mkdirSync(admin, { recursive: true });
                fs.writeFileSync(path.join(admin, 'commondir'), COMMONDIR_TWO_UP);
                fs.writeFileSync(path.join(common, 'config'), '[core]\n\trepositoryformatversion = 0\n\tbare = true\n');
                fs.writeFileSync(path.join(worktree, '.git'), `gitdir: ${admin}\n`);
                const { engine } = makeEngine();
                expect(engine.resolveWorkspaceRoot(worktree)).toBe(path.normalize(worktree));
            } finally {
                fs.rmSync(main, { recursive: true, force: true });
                fs.rmSync(worktree, { recursive: true, force: true });
            }
        });

        it('resolves a linked worktree when the common config declares a non-bare repository', () => {
            const main = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-main-'));
            const worktree = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-worktree-'));
            const common = path.join(main, '.git');
            const admin = path.join(common, 'worktrees', 'Crew1');
            try {
                fs.mkdirSync(admin, { recursive: true });
                fs.writeFileSync(path.join(admin, 'commondir'), COMMONDIR_TWO_UP);
                fs.writeFileSync(path.join(common, 'config'), '[core]\n\tbare = false\n');
                fs.writeFileSync(path.join(worktree, '.git'), `gitdir: ${admin}\n`);
                const { engine } = makeEngine();
                expect(engine.resolveWorkspaceRoot(worktree)).toBe(path.normalize(main));
            } finally {
                fs.rmSync(main, { recursive: true, force: true });
                fs.rmSync(worktree, { recursive: true, force: true });
            }
        });

        it('distinguishes an absent bare key from config errors or unexpected output', () => {
            const base = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-config-'));
            const main = path.join(base, 'main');
            const worktree = path.join(base, 'worktree');
            const common = path.join(main, '.git');
            const admin = path.join(common, 'worktrees', 'test');
            const git = vi.mocked(execFileSync);
            try {
                fs.mkdirSync(admin, { recursive: true });
                fs.mkdirSync(worktree);
                fs.writeFileSync(path.join(admin, 'commondir'), '../..');
                fs.writeFileSync(path.join(common, 'config'), '[core]\n\trepositoryformatversion = 0\n');
                fs.writeFileSync(path.join(worktree, '.git'), `gitdir: ${admin}\n`);
                const { engine } = makeEngine();
                git.mockClear();
                expect(engine.resolveWorkspaceRoot(worktree)).toBe(path.normalize(main));
                expect(git).toHaveBeenCalledOnce();

                const outcomes = [
                    { stdout: ' \n', stderr: ' \n', expected: main },
                    { stdout: '', stderr: 'error: could not read config file: Permission denied\n', expected: worktree },
                    { stdout: 'unexpected', stderr: '', expected: worktree },
                ];
                for (const { stdout, stderr, expected } of outcomes) {
                    git.mockImplementationOnce(() => {
                        throw Object.assign(new Error('git config failed'), { status: 1, stdout, stderr });
                    });
                    expect(engine.resolveWorkspaceRoot(worktree)).toBe(path.normalize(expected));
                }
                expect(git).toHaveBeenCalledTimes(1 + outcomes.length);
            } finally {
                git.mockReset();
                fs.rmSync(base, { recursive: true, force: true });
            }
        });

        it.each(['matching', 'mismatched'])('checks the %s worktree admin directory before running Git', kind => {
            const base = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-admin-'));
            const main = path.join(base, 'main');
            const worktree = path.join(base, 'worktree');
            const common = path.join(main, '.git');
            const adminParent = kind === 'matching' ? common : path.join(base, 'unrelated');
            const admin = path.join(adminParent, 'worktrees', 'test');
            const git = vi.mocked(execFileSync);
            try {
                fs.mkdirSync(admin, { recursive: true });
                fs.mkdirSync(common, { recursive: true });
                fs.mkdirSync(worktree);
                fs.writeFileSync(path.join(admin, 'commondir'), path.relative(admin, common));
                fs.writeFileSync(path.join(common, 'config'), '[core]\n\tbare = false\n');
                fs.writeFileSync(path.join(worktree, '.git'), `gitdir: ${admin}\n`);
                const { engine } = makeEngine();
                git.mockClear();
                const resolved = engine.resolveWorkspaceRoot(worktree);
                expect(git).toHaveBeenCalledTimes(kind === 'matching' ? 1 : 0);
                expect(resolved).toBe(path.normalize(kind === 'matching' ? main : worktree));
            } finally {
                fs.rmSync(base, { recursive: true, force: true });
            }
        });

        it.each([
            { name: 'last value across core sections', config: '[core]\nbare = true\n[other]\nbare = true\n[CORE]\nbare = false\n', fallback: false },
            { name: 'empty value', config: '[core]\nbare =\n', fallback: false },
            { name: 'nonzero integer', config: '[core]\nbare = -2\n', fallback: true },
            { name: 'unrecognized value', config: '[core]\nbare = invalid\n', fallback: true },
        ])('DES_ENG_API AC-13: handles $name in worktree config', ({ config, fallback }) => {
            const base = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-config-'));
            const main = path.join(base, 'main');
            const worktree = path.join(base, 'worktree');
            const common = path.join(main, '.git');
            const admin = path.join(common, 'worktrees', 'test');
            try {
                fs.mkdirSync(admin, { recursive: true });
                fs.mkdirSync(worktree);
                fs.writeFileSync(path.join(admin, 'commondir'), COMMONDIR_TWO_UP);
                fs.writeFileSync(path.join(common, 'config'), config);
                fs.writeFileSync(path.join(worktree, '.git'), `gitdir: ${admin}\n`);
                const { engine } = makeEngine();
                expect(engine.resolveWorkspaceRoot(worktree)).toBe(path.normalize(fallback ? worktree : main));
            } finally {
                fs.rmSync(base, { recursive: true, force: true });
            }
        });

        it.each([
            { name: 'hexadecimal zero', bareLine: '\tbare = 0x0\n' },
            { name: 'continued false', bareLine: '\tbare = fal\\\nse\n' },
        ])('REQ_ENG_WORKTREEROOT AC-2: resolves a real worktree for Git-valid $name', ({ bareLine }) => {
            const base = fs.mkdtempSync(path.join(realTmpDir(), 'jarvis-nonbare-'));
            const main = path.join(base, 'main');
            const worktree = path.join(base, 'worktree');
            const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
            try {
                git('init', main);
                git('-C', main, '-c', 'user.name=Tester', '-c', 'user.email=tester@example.invalid', 'commit', '--allow-empty', '-m', 'fixture');
                git('-C', main, 'worktree', 'add', '--detach', worktree, 'HEAD');
                const config = path.join(main, '.git', 'config');
                fs.appendFileSync(config, bareLine);
                expect(git('-C', main, 'config', '--type=bool', '--get', 'core.bare')).toBe('false');
                const { engine } = makeEngine();
                expect(engine.resolveWorkspaceRoot(worktree)).toBe(path.normalize(main));
            } finally {
                fs.rmSync(base, { recursive: true, force: true });
            }
        });

        it('REQ_ENG_WORKTREEROOT AC-3: ignores a comment ending in a backslash before bare = true', () => {
            const base = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-bare-'));
            const common = path.join(base, '.git');
            const worktree = path.join(base, 'worktree');
            const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
            try {
                git('init', '--bare', common);
                const tree = execFileSync('git', ['--git-dir', common, 'mktree'], { input: '', encoding: 'utf8' }).trim();
                const commit = git('--git-dir', common, '-c', 'user.name=Tester', '-c', 'user.email=tester@example.invalid', 'commit-tree', tree, '-m', 'fixture');
                git('--git-dir', common, 'worktree', 'add', '--detach', worktree, commit);
                const config = path.join(common, 'config');
                fs.writeFileSync(
                    config,
                    fs.readFileSync(config, 'utf8').replace(/^[ \t]*bare[ \t]*=.*$/im, '\tbare = false # C:\\worktree\\\n\tbare = true')
                );
                expect(git('--git-dir', common, 'config', '--type=bool', '--get', 'core.bare')).toBe('true');
                const { engine } = makeEngine();
                expect(engine.resolveWorkspaceRoot(worktree)).toBe(path.normalize(worktree));
            } finally {
                fs.rmSync(base, { recursive: true, force: true });
            }
        });

        function expectRealBareWorktree(syntax: 'yes' | 'implicit' | 'quoted'): void {
            const base = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-bare-'));
            const common = path.join(base, '.git');
            const worktree = path.join(base, 'worktree');
            const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
            try {
                git('init', '--bare', common);
                const tree = execFileSync('git', ['--git-dir', common, 'mktree'], { input: '', encoding: 'utf8' }).trim();
                const commit = git('--git-dir', common, '-c', 'user.name=Tester', '-c', 'user.email=tester@example.invalid', 'commit-tree', tree, '-m', 'fixture');
                git('--git-dir', common, 'worktree', 'add', '--detach', worktree, commit);
                git('config', '--file', path.join(common, 'config'), 'core.bare', 'yes');
                if (syntax !== 'yes') {
                    const config = path.join(common, 'config');
                    const bareLine = syntax === 'implicit' ? '\tbare' : '\tbare = "true"';
                    fs.writeFileSync(config, fs.readFileSync(config, 'utf8').replace(/^[ \t]*bare[ \t]*=.*$/im, bareLine));
                }
                expect(git('--git-dir', common, 'rev-parse', '--is-bare-repository')).toBe('true');
                const { engine } = makeEngine();
                expect(engine.resolveWorkspaceRoot(worktree)).toBe(path.normalize(worktree));
            } finally {
                fs.rmSync(base, { recursive: true, force: true });
            }
        }

        it('REQ_ENG_WORKTREEROOT AC-3: keeps a real bare worktree when Git config uses yes', () => {
            expectRealBareWorktree('yes');
        });

        it('REQ_ENG_WORKTREEROOT AC-3: keeps a real bare worktree when bare is implicitly true', () => {
            expectRealBareWorktree('implicit');
        });

        it('REQ_ENG_WORKTREEROOT AC-3: keeps a real bare worktree when bare is quoted', () => {
            expectRealBareWorktree('quoted');
        });

        it('REQ_ENG_WORKTREEROOT AC-2: resolves a real worktree when the last bare value is false', () => {
            const base = fs.mkdtempSync(path.join(realTmpDir(), 'jarvis-nonbare-'));
            const main = path.join(base, 'main');
            const worktree = path.join(base, 'worktree');
            const git = (...args: string[]) => execFileSync('git', args, { encoding: 'utf8' }).trim();
            try {
                git('init', main);
                git('-C', main, '-c', 'user.name=Tester', '-c', 'user.email=tester@example.invalid', 'commit', '--allow-empty', '-m', 'fixture');
                git('-C', main, 'worktree', 'add', '--detach', worktree, 'HEAD');
                const config = path.join(main, '.git', 'config');
                git('config', '--file', config, '--add', 'core.bare', 'true');
                git('config', '--file', config, '--add', 'core.bare', 'false');
                expect(git('-C', main, 'rev-parse', '--is-bare-repository')).toBe('false');
                const { engine } = makeEngine();
                expect(engine.resolveWorkspaceRoot(worktree)).toBe(path.normalize(main));
            } finally {
                fs.rmSync(base, { recursive: true, force: true });
            }
        });

        it('REQ_ENG_WORKTREEROOT AC-3: keeps the target when the linked worktree administrative directory is missing', () => {
            const main = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-main-'));
            const worktree = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-worktree-'));
            try {
                fs.mkdirSync(path.join(main, '.git', 'worktrees'), { recursive: true });
                fs.writeFileSync(path.join(worktree, '.git'), `gitdir: ${path.join(main, '.git', 'worktrees', 'missing')}\n`);
                const { engine } = makeEngine();
                expect(engine.resolveWorkspaceRoot(worktree)).toBe(path.normalize(worktree));
            } finally {
                fs.rmSync(main, { recursive: true, force: true });
                fs.rmSync(worktree, { recursive: true, force: true });
            }
        });

        it('returns undefined when no folder is supplied or open', () => {
            const current = vi.spyOn(vscode.workspace, 'workspaceFolders', 'get').mockReturnValue(undefined);
            const { engine } = makeEngine();
            expect(engine.resolveWorkspaceRoot()).toBeUndefined();
            current.mockRestore();
        });
    });

    it('refuses an ambiguous destination with an error notification, without queuing (finding 5)', () => {
        const actor = { name: 'S', localName: 'S', address: 'S', summary: '', folder: '/f', id: '/f/actor.yaml' };
        const dup = { name: 'S', localName: 'S', address: 'S', summary: '', folder: '/g', id: '/g/actor.yaml' };
        const { engine } = makeEngine([actor, dup]);
        const queuePath = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-sendmsg-')), 'messages.json');
        engine.setMessaging(() => queuePath, () => {});

        expect(() => engine.sendMessage('S', 'sender', 'text')).toThrow(/ambiguous/);
        expect(fs.existsSync(queuePath)).toBe(false);
    });

    it('queues a message for an unknown destination unchanged (module senders pre-provision)', () => {
        const { engine } = makeEngine();
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-sendmsg-'));
        const queuePath = path.join(dir, 'messages.json');
        const onQueued = vi.fn();
        engine.setMessaging(() => queuePath, onQueued);

        expect(() => engine.sendMessage('No Such Actor', 'jarvis-pim', 'text')).not.toThrow();
        expect(onQueued).toHaveBeenCalledOnce();
        expect(fs.existsSync(queuePath)).toBe(true);
    });

    it('does not validate the sender name (skipped for module-internal senders)', () => {
        const actor = { name: 'S', summary: '', folder: '/f', id: '/f/actor.yaml' };
        const { engine } = makeEngine([actor]);
        const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-sendmsg-'));
        const queuePath = path.join(dir, 'messages.json');
        engine.setMessaging(() => queuePath, () => {});

        expect(() => engine.sendMessage('S', 'jarvis-pim', 'text')).not.toThrow();
    });
});

describe('REQ_ENG_CONTRACT: legacy kind machinery is absent (retire-legacy-actor-kinds)', () => {
    it('has no registerEntityKind, registerDecorator, or refreshKind members', () => {
        const { engine } = makeEngine();
        expect((engine as unknown as Record<string, unknown>).registerEntityKind).toBeUndefined();
        expect((engine as unknown as Record<string, unknown>).registerDecorator).toBeUndefined();
        expect((engine as unknown as Record<string, unknown>).refreshKind).toBeUndefined();
        expect((engine as unknown as Record<string, unknown>).listJarvisSessions).toBeUndefined();
    });

    it('version is 2', () => {
        const { engine } = makeEngine();
        expect(engine.version).toBe(2);
    });
});

describe('DES_ACTOR_SCANNER: JarvisEngine.dispose() cascades to actorScanner.dispose() (finding 9)', () => {
    it('stops the scanner-owned rescan timer on dispose', () => {
        const { engine, scanner } = makeEngine();
        const disposeSpy = vi.spyOn(scanner, 'dispose');
        engine.dispose();
        expect(disposeSpy).toHaveBeenCalledOnce();
    });

    it('the timer set by startTimer no longer fires after engine.dispose()', () => {
        vi.useFakeTimers();
        try {
            const { engine, scanner } = makeEngine();
            const rescanSpy = vi.spyOn(scanner, 'rescan').mockResolvedValue(undefined);
            scanner.startTimer(1);
            engine.dispose();
            vi.advanceTimersByTime(5 * 60_000);
            expect(rescanSpy).not.toHaveBeenCalled();
        } finally {
            vi.useRealTimers();
        }
    });
});
