// actor-worktrees CR, written from US_ACTOR_WORKTREES, REQ_ACTOR_WORKTREE, REQ_ACTOR_WORKTREECREATE and
// REQ_ACTOR_ADDRESS and from the journeys in docs/acceptance/ac_actor_worktrees.rst. Developer unit tests
// (actor-message-tools, ahp-message-path, ...) use fakes for Git; these run the real `git worktree` commands
// in a throw-away repository and replay the two journeys with the real scanner and the real tool handlers.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { execFileSync } from 'child_process';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import type * as vscode from 'vscode';
import * as vscodeMock from 'vscode';
import { LanguageModelTextPart } from './__mocks__/vscode';
import { ActorScanner } from '../../packages/core/src/engine/actors/actorScanner';
import { createActorHandler } from '../../packages/core/src/engine/actors/actorRuntime';
import { ensureActorAgent } from '../../packages/core/src/engine/actors/actorAgent';
import { ActorTreeProvider } from '../../packages/core/src/engine/actors/actorTreeProvider';
import { actorWorkingFolder, worktreeFolder } from '../../packages/core/src/engine/actors/actorWorktree';
import { createActorMessageTools } from '../../packages/core/src/engine/sessions/actorMessageTools';
import { getValidDestinations } from '../../packages/core/src/engine/sessions/sessionLookup';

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
const norm = (p: string): string => path.normalize(p).toLowerCase();
const worktreeList = (root: string): string[] =>
    git(root, 'worktree', 'list', '--porcelain').split(/\r?\n/).filter(l => l.startsWith('worktree ')).map(l => norm(l.slice(9)));

/** <base>/repo is a Git repository with one commit; worktrees belong at <base>/repo.worktrees/<name>. */
function makeRepo(): { root: string; actors: string } {
    const base = fs.realpathSync.native(fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-worktrees-')));
    bases.push(base);
    const root = path.join(base, 'repo');
    fs.mkdirSync(root);
    git(root, 'init', '-q');
    git(root, 'config', 'core.autocrlf', 'false');
    fs.writeFileSync(path.join(root, 'README.md'), 'x\n');
    git(root, 'add', '.');
    git(root, 'commit', '-q', '-m', 'init');
    Object.assign(vscodeMock.workspace, { workspaceFolders: [{ uri: { fsPath: root } }] });
    return { root, actors: path.join(root, '.jarvis', 'actors') };
}

function writeActor(actors: string, name: string, worktree?: string, folderName = name): string {
    const folder = path.join(actors, ...(worktree ? [worktree] : []), folderName);
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, 'actor.yaml'), `name: "${name}"\nsummary: "${name} summary"\n`);
    return folder;
}

const catalog = [{ vendor: 'copilot', model: 'gpt-x' }];

function rig(root: string, actors: string) {
    const scanner = new ActorScanner(() => actors, () => {}, () => root);
    const deps = {
        resolveActorsFolder: () => actors,
        appendMessage: vi.fn(),
        reloadMessages: vi.fn(),
        actorScanner: scanner,
        openActorSession: vi.fn(async () => {}),
        openSessionOnCreate: () => true,
        listModels: vi.fn(async () => catalog),
        log: { info: vi.fn(), warn: vi.fn() },
    };
    const handler = createActorHandler(deps);
    const call = (input: object) =>
        handler({ input } as vscode.LanguageModelToolInvocationOptions<unknown>, {} as vscode.CancellationToken);
    const payload = async (input: object) => JSON.parse(((await call(input)).content[0] as LanguageModelTextPart).value);
    return { scanner, deps, call, payload };
}

const agentFile = (folder: string, name: string) => path.join(folder, '.github', 'agents', `${name}.agent.md`);
const wtDir = (root: string, name: string) => worktreeFolder(root, name);

describe('REQ_ACTOR_WORKTREECREATE AC-3/8, REQ_ACTOR_WORKTREE AC-1/4/5: an Actor in an existing worktree (real Git)', () => {
    it('writes the Actor under the root actors folder, its agent in the worktree, and touches nothing else', async () => {
        const { root, actors } = makeRepo();
        git(root, 'worktree', 'add', '--detach', wtDir(root, 'existing-wt'));
        const before = worktreeList(root);
        const rootScout = writeActor(actors, 'Scout');
        const { payload, deps, scanner } = rig(root, actors);
        await ensureActorAgent({ name: 'Scout', folder: rootScout, summary: 'Scout summary' });
        const rootAgentBefore = fs.readFileSync(agentFile(root, 'Scout'), 'utf8');

        const result = await payload({ name: 'Scout', summary: 'Scout of the worktree', worktree: 'existing-wt', initialMessage: 'hello' });

        expect(result).toEqual({ created: true, path: expect.stringMatching(/existing-wt[\\/]Scout$/) });
        const folder = path.join(actors, 'existing-wt', 'Scout');
        expect(fs.readFileSync(path.join(folder, 'actor.yaml'), 'utf8')).toContain('name: "Scout@existing-wt"');
        expect(fs.existsSync(path.join(folder, 'context.md'))).toBe(true);
        const wtAgent = fs.readFileSync(agentFile(wtDir(root, 'existing-wt'), 'Scout@existing-wt'), 'utf8').replace(/\r\n/g, '\n');
        expect(wtAgent).toContain('\nYou act as Actor Scout@existing-wt\n');
        expect(wtAgent).toContain(`Your context memory is ${folder.split(path.sep).join('/')}/context.md.`);
        expect(fs.existsSync(path.join(root, '.github', 'agents', 'Scout.agent.md'))).toBe(true);
        expect(fs.readFileSync(agentFile(root, 'Scout'), 'utf8')).toBe(rootAgentBefore);
        expect(deps.appendMessage).toHaveBeenCalledWith('Scout@existing-wt', 'jarvis_createActor', 'hello');
        expect(deps.openActorSession).toHaveBeenCalledWith('Scout@existing-wt');
        expect(worktreeList(root)).toEqual(before);
        expect(scanner.actors.map(a => a.address)).toEqual(['Scout', 'Scout@existing-wt']);
    });

    it('createWorktree true with a worktree that exists uses it and does not run git worktree add', async () => {
        const { root, actors } = makeRepo();
        git(root, 'worktree', 'add', '--detach', wtDir(root, 'wt'));
        fs.writeFileSync(path.join(wtDir(root, 'wt'), 'keep.txt'), 'mine');
        const before = worktreeList(root);
        const { payload } = rig(root, actors);
        await expect(payload({ name: 'A', summary: 's', worktree: 'wt', createWorktree: true })).resolves.toMatchObject({ created: true });
        expect(worktreeList(root)).toEqual(before);
        expect(fs.readFileSync(path.join(wtDir(root, 'wt'), 'keep.txt'), 'utf8')).toBe('mine');
    });
});

describe('REQ_ACTOR_WORKTREECREATE AC-4/5: a missing worktree (real Git)', () => {
    it('without createWorktree: "worktree not found:" names the folder and nothing is created', async () => {
        const { root, actors } = makeRepo();
        const before = worktreeList(root);
        const { call } = rig(root, actors);
        const err = await call({ name: 'Lead', summary: 's', worktree: 'new-wt' }).catch((e: Error) => e) as Error;
        expect(err.message).toMatch(/^worktree not found: /);
        expect(norm(err.message)).toContain(norm(wtDir(root, 'new-wt')));
        expect(fs.existsSync(wtDir(root, 'new-wt'))).toBe(false);
        expect(fs.existsSync(path.join(actors, 'new-wt'))).toBe(false);
        expect(worktreeList(root)).toEqual(before);
    });

    it('createWorktree false behaves like the default', async () => {
        const { root, actors } = makeRepo();
        const { call } = rig(root, actors);
        await expect(call({ name: 'Lead', summary: 's', worktree: 'new-wt', createWorktree: false })).rejects.toThrow(/^worktree not found:/);
        expect(fs.existsSync(wtDir(root, 'new-wt'))).toBe(false);
    });

    it('createWorktree true makes a detached worktree at <root>.worktrees/<name> and the Actor in it', async () => {
        const { root, actors } = makeRepo();
        const { payload, scanner, deps } = rig(root, actors);
        await expect(payload({ name: 'Lead', summary: 's', worktree: 'new-wt', createWorktree: true })).resolves.toMatchObject({ created: true });
        expect(worktreeList(root)).toContain(norm(path.join(path.dirname(root), 'repo.worktrees', 'new-wt')));
        expect(git(wtDir(root, 'new-wt'), 'branch', '--show-current').trim()).toBe('');
        expect(git(wtDir(root, 'new-wt'), 'rev-parse', 'HEAD')).toBe(git(root, 'rev-parse', 'HEAD'));
        expect(fs.existsSync(agentFile(wtDir(root, 'new-wt'), 'Lead@new-wt'))).toBe(true);
        expect(scanner.actors.map(a => a.address)).toEqual(['Lead@new-wt']);
        expect(deps.openActorSession).toHaveBeenCalledWith('Lead@new-wt');
    });

    it('a folder that exists but is no worktree: "worktree creation failed:" with Git\'s reason, nothing else written', async () => {
        const { root, actors } = makeRepo();
        fs.mkdirSync(wtDir(root, 'wt'), { recursive: true });
        fs.writeFileSync(path.join(wtDir(root, 'wt'), 'x.txt'), 'x');
        const before = worktreeList(root);
        const { call, deps } = rig(root, actors);
        const err = await call({ name: 'A', summary: 's', worktree: 'wt', createWorktree: true, initialMessage: 'm' }).catch((e: Error) => e) as Error;
        expect(err.message).toMatch(/^worktree creation failed: \S+/);
        expect(fs.existsSync(path.join(actors, 'wt'))).toBe(false);
        expect(fs.existsSync(agentFile(wtDir(root, 'wt'), 'A'))).toBe(false);
        expect(deps.appendMessage).not.toHaveBeenCalled();
        expect(deps.openActorSession).not.toHaveBeenCalled();
        expect(worktreeList(root)).toEqual(before);
    });

    it('a root that is no Git repository: "worktree creation failed:" and nothing is created', async () => {
        const { root, actors } = makeRepo();
        fs.rmSync(path.join(root, '.git'), { recursive: true, force: true });
        const { call } = rig(root, actors);
        await expect(call({ name: 'A', summary: 's', worktree: 'wt', createWorktree: true })).rejects.toThrow(/^worktree creation failed:/);
        expect(fs.existsSync(wtDir(root, 'wt'))).toBe(false);
        expect(fs.existsSync(path.join(actors, 'wt'))).toBe(false);
    });
});

describe('REQ_ACTOR_WORKTREECREATE AC-1/2/6/7: refusals leave no worktree behind', () => {
    const nothing = (root: string, actors: string, before: string[], wt = 'new-wt') => {
        expect(worktreeList(root)).toEqual(before);
        expect(fs.existsSync(wtDir(root, wt))).toBe(false);
        expect(fs.existsSync(path.join(actors, wt))).toBe(false);
    };

    it('an unlisted model is refused before git worktree add', async () => {
        const { root, actors } = makeRepo();
        const before = worktreeList(root);
        const { call } = rig(root, actors);
        await expect(call({ name: 'A', summary: 's', worktree: 'new-wt', createWorktree: true, model: 'nope' })).rejects.toThrow(/model not available/);
        nothing(root, actors, before);
    });

    it('a blank summary and an invalid Actor name are refused before git worktree add', async () => {
        const { root, actors } = makeRepo();
        const before = worktreeList(root);
        const { call } = rig(root, actors);
        await expect(call({ name: 'A', summary: ' ', worktree: 'new-wt', createWorktree: true })).rejects.toThrow(/^invalid actor summary:/);
        await expect(call({ name: 'A@b', summary: 's', worktree: 'new-wt', createWorktree: true })).rejects.toThrow(/^invalid actor name:/);
        nothing(root, actors, before);
    });

    it('reserves the shared skills name before creating a worktree', async () => {
        const { root, actors } = makeRepo();
        const before = worktreeList(root);
        const { call } = rig(root, actors);
        await expect(call({ name: 'A', summary: 's', worktree: 'SKILLS', createWorktree: true }))
            .rejects.toThrow(/^invalid worktree name: .*reserved for shared Actor-Skills/);
        nothing(root, actors, before, 'SKILLS');
    });

    it.each(['bad@wt', '', '..', 'a/b', 'a\\b', 'NUL', 'x:y'])('worktree name %j is refused when it names something; blank means root', async (wt) => {
        const { root, actors } = makeRepo();
        const before = worktreeList(root);
        const { call, payload } = rig(root, actors);
        if (wt === '') {
            await expect(payload({ name: 'A', summary: 's', worktree: '' })).resolves.toMatchObject({ created: true });
            expect(fs.existsSync(path.join(actors, 'A', 'actor.yaml'))).toBe(true);
            return;
        }
        await expect(call({ name: 'A', summary: 's', worktree: wt, createWorktree: true })).rejects.toThrow(/^invalid worktree name: /);
        expect(worktreeList(root)).toEqual(before);
        expect(fs.existsSync(path.join(actors, 'A'))).toBe(false);
    });

    it('a worktree named like a root Actor is refused with the same error (AC-8 of REQ_ACTOR_WORKTREE)', async () => {
        const { root, actors } = makeRepo();
        writeActor(actors, 'Lead');
        const before = worktreeList(root);
        const { call } = rig(root, actors);
        await expect(call({ name: 'Scout', summary: 's', worktree: 'Lead', createWorktree: true })).rejects.toThrow(/^invalid worktree name: /);
        expect(worktreeList(root)).toEqual(before);
        expect(fs.existsSync(wtDir(root, 'Lead'))).toBe(false);
        expect(fs.existsSync(path.join(actors, 'Lead', 'Scout'))).toBe(false);
    });

    it('createWorktree true without worktree is "invalid worktree:" and not "invalid worktree name:"', async () => {
        const { root, actors } = makeRepo();
        const { call } = rig(root, actors);
        const err = await call({ name: 'A', summary: 's', createWorktree: true }).catch((e: Error) => e) as Error;
        expect(err.message).toMatch(/^invalid worktree: /);
        expect(err.message).not.toMatch(/^invalid worktree name/);
        expect(fs.existsSync(path.join(actors, 'A'))).toBe(false);
    });

    it('an Actor that exists in that worktree gives created:false with no side effect, also with createWorktree and initialMessage', async () => {
        const { root, actors } = makeRepo();
        git(root, 'worktree', 'add', '--detach', wtDir(root, 'wt'));
        const folder = writeActor(actors, 'Scout', 'wt');
        fs.writeFileSync(path.join(folder, 'context.md'), 'memory');
        const before = worktreeList(root);
        const { payload, deps } = rig(root, actors);
        const result = await payload({ name: 'Scout', summary: 'other', worktree: 'wt', createWorktree: true, initialMessage: 'm' });
        expect(result.created).toBe(false);
        expect(result.reason).toContain('Scout@wt');
        expect(fs.readFileSync(path.join(folder, 'context.md'), 'utf8')).toBe('memory');
        expect(fs.existsSync(agentFile(wtDir(root, 'wt'), 'Scout'))).toBe(false);
        expect(deps.appendMessage).not.toHaveBeenCalled();
        expect(deps.openActorSession).not.toHaveBeenCalled();
        expect(worktreeList(root)).toEqual(before);
    });

    it('created:false is answered also when the worktree folder is missing (an existing Actor wins over "not found")', async () => {
        const { root, actors } = makeRepo();
        writeActor(actors, 'Scout', 'gone');
        const { payload } = rig(root, actors);
        await expect(payload({ name: 'Scout', summary: 's', worktree: 'gone' })).resolves.toMatchObject({ created: false });
    });

    it('the same name in the root or in another worktree does not prevent creation (AC-7)', async () => {
        const { root, actors } = makeRepo();
        git(root, 'worktree', 'add', '--detach', wtDir(root, 'wt'));
        git(root, 'worktree', 'add', '--detach', wtDir(root, 'other'));
        writeActor(actors, 'Scout');
        writeActor(actors, 'Scout', 'other');
        const { payload, scanner } = rig(root, actors);
        await expect(payload({ name: 'Scout', summary: 's', worktree: 'wt' })).resolves.toMatchObject({ created: true });
        expect(scanner.actors.map(a => a.address).sort()).toEqual(['Scout', 'Scout@other', 'Scout@wt']);
    });

    it('a root Actor cannot take the folder name of a worktree group (AC-8 of REQ_ACTOR_WORKTREE)', async () => {
        const { root, actors } = makeRepo();
        writeActor(actors, 'Scout', 'wt');
        const { payload } = rig(root, actors);
        await expect(payload({ name: 'wt', summary: 's' })).resolves.toMatchObject({ created: false });
        expect(fs.existsSync(path.join(actors, 'wt', 'actor.yaml'))).toBe(false);
    });

    it('without worktree the Actor is created in the root as before (no git call needed)', async () => {
        const { root, actors } = makeRepo();
        fs.rmSync(path.join(root, '.git'), { recursive: true, force: true });
        const { payload, deps } = rig(root, actors);
        await expect(payload({ name: 'Plain', summary: 's', initialMessage: 'hi' })).resolves.toMatchObject({ created: true });
        expect(fs.existsSync(path.join(actors, 'Plain', 'actor.yaml'))).toBe(true);
        expect(fs.existsSync(agentFile(root, 'Plain'))).toBe(true);
        expect(deps.appendMessage).toHaveBeenCalledWith('Plain', 'jarvis_createActor', 'hi');
    });
});

describe('REQ_ACTOR_WORKTREE AC-2/3/9: discovery and the ACTORS tree', () => {
    it('a root Actor folder is not entered, a group is read one level deep, an empty group shows nothing', async () => {
        const { root, actors } = makeRepo();
        const lead = writeActor(actors, 'Lead');
        fs.mkdirSync(path.join(lead, 'nested', 'Hidden'), { recursive: true });
        fs.writeFileSync(path.join(lead, 'nested', 'Hidden', 'actor.yaml'), 'name: "Hidden"\n');
        writeActor(actors, 'Scout', 'wt');
        fs.mkdirSync(path.join(actors, 'wt', 'deep', 'Deeper'), { recursive: true });
        fs.writeFileSync(path.join(actors, 'wt', 'deep', 'Deeper', 'actor.yaml'), 'name: "Deeper"\n');
        fs.mkdirSync(path.join(actors, 'emptygroup', 'NoActor'), { recursive: true });
        fs.writeFileSync(path.join(actors, 'stray.txt'), 'x');
        const scanner = new ActorScanner(() => actors, () => {}, () => root);
        await scanner.rescan();
        expect(scanner.actors.map(a => a.address)).toEqual(['Lead', 'Scout@wt']);
        const tree = new ActorTreeProvider(scanner, { state: () => 'idle' });
        const top = await tree.getChildren();
        expect(top.map(n => n.kind)).toEqual(['actor', 'actorGroup']);
    });

    it('root Actors first, then groups; each level sorted case-insensitively by label', async () => {
        const { root, actors } = makeRepo();
        for (const n of ['beta', 'Alpha', 'Gamma']) { writeActor(actors, n); }
        for (const g of ['zeta', 'Eta']) { for (const n of ['b', 'A']) { writeActor(actors, n, g); } }
        const scanner = new ActorScanner(() => actors, () => {}, () => root);
        await scanner.rescan();
        const tree = new ActorTreeProvider(scanner, { state: () => 'idle' });
        const top = await tree.getChildren();
        const label = (n: Parameters<ActorTreeProvider['getTreeItem']>[0]) => tree.getTreeItem(n).label;
        expect(top.map(label)).toEqual(['Alpha', 'beta', 'Gamma', '@Eta', '@zeta']);
        const eta = top.find(n => n.kind === 'actorGroup' && n.worktree === 'Eta')!;
        expect((await tree.getChildren(eta)).map(label)).toEqual(['A@Eta', 'b@Eta']);
        const item = tree.getTreeItem(eta);
        expect(item.command).toBeUndefined();
    });

    it('a group node offers no Actor action: its context value differs from that of an Actor', async () => {
        const { root, actors } = makeRepo();
        writeActor(actors, 'Scout', 'wt');
        writeActor(actors, 'Lead');
        const scanner = new ActorScanner(() => actors, () => {}, () => root);
        await scanner.rescan();
        const tree = new ActorTreeProvider(scanner, { state: () => 'idle' });
        const [actor, group] = await tree.getChildren();
        expect(tree.getTreeItem(group).contextValue).not.toBe(tree.getTreeItem(actor).contextValue);
        expect(tree.getTreeItem(group).contextValue).toBe('jarvisActorGroup');
    });

    it('marks only .txt files under a transcripts path segment as transcript Actor files', async () => {
        const { root, actors } = makeRepo();
        const scanner = new ActorScanner(() => actors, () => {}, () => root);
        const tree = new ActorTreeProvider(scanner, { state: () => 'idle' });
        const item = (filePath: string) => tree.getTreeItem({ kind: 'actorFile', filePath, label: path.basename(filePath) }).contextValue;

        expect(item(path.join(root, 'Lead', 'transcripts', 'meeting.txt'))).toBe('jarvisActorFile:transcript');
        expect(item(path.join(root, 'Lead', 'TRANSCRIPTS', 'meeting.TXT'))).toBe('jarvisActorFile:transcript');
        expect(item(path.join(root, 'Lead', 'transcripts', 'meeting.md'))).toBe('jarvisActorFile');
        expect(item(path.join(root, 'Lead', 'notes', 'meeting.txt'))).toBe('jarvisActorFile');
    });

    it('names or worktree folders with "@" stay visible but have no address and no message reaches them', async () => {
        const { root, actors } = makeRepo();
        writeActor(actors, 'Odd@Name');
        writeActor(actors, 'Fine', 'we@ird');
        writeActor(actors, 'Good');
        const scanner = new ActorScanner(() => actors, () => {}, () => root);
        await scanner.rescan();
        expect(scanner.actors.map(a => a.name).sort()).toEqual(['Fine', 'Good', 'Odd@Name']);
        expect(scanner.actors.filter(a => a.address).map(a => a.address)).toEqual(['Good']);
        expect(getValidDestinations(scanner)).toEqual(['Good', 'Good@']);
        const tree = new ActorTreeProvider(scanner, { state: () => 'idle' });
        const top = await tree.getChildren();
        expect(top).toHaveLength(3);
    });

    it('the Actor name comes from actor.yaml, the location from the folder', async () => {
        const { root, actors } = makeRepo();
        writeActor(actors, 'Named', 'wt', 'folder-name');
        const scanner = new ActorScanner(() => actors, () => {}, () => root);
        await scanner.rescan();
        expect(scanner.actors[0]).toMatchObject({ name: 'Named@wt', localName: 'Named', worktree: 'wt', address: 'Named@wt' });
    });
});

describe('REQ_ACTOR_ADDRESS AC-1/3/4: resolveAddress and relativeAddress', () => {
    async function twoPlaces() {
        const { root, actors } = makeRepo();
        writeActor(actors, 'Scout');
        writeActor(actors, 'Scout', 'wt');
        writeActor(actors, 'Solo', 'wt');
        writeActor(actors, 'Rooted');
        const scanner = new ActorScanner(() => actors, () => {}, () => root);
        await scanner.rescan();
        return { root, actors, scanner };
    }
    const addr = (r: ReturnType<ActorScanner['resolveAddress']>) => r.status === 'found' ? r.actor.address : r.status;

    it('a bare name resolves in the location of the sender only, without fallback', async () => {
        const { scanner } = await twoPlaces();
        expect(addr(scanner.resolveAddress('Scout'))).toBe('Scout');
        expect(addr(scanner.resolveAddress('Scout', 'wt'))).toBe('Scout@wt');
        expect(addr(scanner.resolveAddress('Solo'))).toBe('unknown');
        expect(addr(scanner.resolveAddress('Rooted', 'wt'))).toBe('unknown');
    });

    it('name@ is the root, name@worktree that worktree, from every location', async () => {
        const { scanner } = await twoPlaces();
        for (const from of [undefined, 'wt', 'elsewhere']) {
            expect(addr(scanner.resolveAddress('Scout@', from))).toBe('Scout');
            expect(addr(scanner.resolveAddress('Scout@wt', from))).toBe('Scout@wt');
            expect(addr(scanner.resolveAddress('Solo@wt', from))).toBe('Solo@wt');
        }
    });

    it.each(['', '@', '@wt', 'Scout@wt@x', 'Scout@@', 'Scout@nowhere', 'scout', 'Scout@WT', ' Scout', 'Scout@ '])('%j is unknown', async (input) => {
        const { scanner } = await twoPlaces();
        expect(scanner.resolveAddress(input).status).toBe('unknown');
        expect(scanner.resolveAddress(input, 'wt').status).toBe('unknown');
    });

    it('two Actors of the same name in one location are ambiguous for that address and not listed as destinations', async () => {
        const { root, actors } = makeRepo();
        writeActor(actors, 'Twin', undefined, 'Twin');
        writeActor(actors, 'Twin', undefined, 'Twin-copy');
        writeActor(actors, 'Twin', 'wt');
        const scanner = new ActorScanner(() => actors, () => {}, () => root);
        await scanner.rescan();
        const r = scanner.resolveAddress('Twin');
        expect(r.status).toBe('ambiguous');
        expect(scanner.resolveAddress('Twin@').status).toBe('ambiguous');
        expect(addr(scanner.resolveAddress('Twin@wt'))).toBe('Twin@wt');
        expect(getValidDestinations(scanner)).toEqual(['Twin@wt']);
    });

    it('relativeAddress returns the spelling that works for the caller and resolves back to the same Actor', async () => {
        const { scanner } = await twoPlaces();
        expect(scanner.relativeAddress('Scout', undefined)).toBe('Scout');
        expect(scanner.relativeAddress('Scout@wt', undefined)).toBe('Scout@wt');
        expect(scanner.relativeAddress('Scout', 'wt')).toBe('Scout@');
        expect(scanner.relativeAddress('Scout@wt', 'wt')).toBe('Scout@wt');
        expect(scanner.relativeAddress('Scout@wt', 'other')).toBe('Scout@wt');
        expect(scanner.relativeAddress('Scout', 'other')).toBe('Scout@');
        expect(scanner.relativeAddress('Ghost@x', 'wt')).toBe('Ghost@x');
        for (const from of [undefined, 'wt', 'other']) {
            for (const a of scanner.actors) {
                expect(scanner.resolveAddress(scanner.relativeAddress(a.address!, from), from)).toMatchObject({ status: 'found', actor: { id: a.id } });
            }
        }
    });
});

describe('journeys of ac_actor_worktrees.rst replayed with the real scanner and the real tool handlers', () => {
    type Who = { name: string; wt?: string };
    async function world() {
        const { root, actors } = makeRepo();
        writeActor(actors, 'Lead');
        writeActor(actors, 'Scout');
        writeActor(actors, 'Lead', 'existing-wt');
        writeActor(actors, 'Scout', 'existing-wt');
        const scanner = new ActorScanner(() => actors, () => {}, () => root);
        await scanner.rescan();
        const queue: { destination: string; sender: string; text: string }[] = [];
        const tools = createActorMessageTools({
            scanner,
            appendMessage: (destination, sender, text) => { queue.push({ destination, sender, text }); },
            ensureChat: async actor => `chat:${actor.address}`,
            changed: () => {},
            log: () => {},
        });
        const as = (who: Who) => {
            const ctx = { session: 's', title: who.wt ? `${who.name}@${who.wt}` : who.name, workingFolder: actorWorkingFolder(root, { worktree: who.wt }), chat: 'c' };
            const tool = (n: string) => tools.find(t => t.name === n)!;
            return {
                send: (session: string, text: string) => tool('jarvis_sendMessage').handler(ctx, { session, text }),
                receive: async () => {
                    const dest = who.wt ? `${who.name}@${who.wt}` : who.name;
                    const i = queue.findIndex(m => m.destination === dest);
                    if (i < 0) { return { message: null, remaining: 0 }; }
                    const [m] = queue.splice(i, 1);
                    return { message: { sender: scanner.relativeAddress(m.sender, who.wt), text: m.text, timestamp: 't' }, remaining: queue.filter(x => x.destination === dest).length };
                },
                list: async () => (JSON.parse((await tool('jarvis_listActors').handler(ctx, {})).text).actors as { name: string }[]).map(a => a.name).sort(),
                chat: async (actor: string) => JSON.parse((await tool('jarvis_createActorSession').handler(ctx, { actor })).text),
            };
        };
        return { root, queue, as, scanner };
    }
    const rootLead: Who = { name: 'Lead' };
    const wtScout: Who = { name: 'Scout', wt: 'existing-wt' };
    const wtLead: Who = { name: 'Lead', wt: 'existing-wt' };

    it('step 1 and 4: each side lists exactly four addresses, in its own spelling', async () => {
        const w = await world();
        expect(await w.as(rootLead).list()).toEqual(['Lead', 'Lead@existing-wt', 'Scout', 'Scout@existing-wt']);
        expect(await w.as(wtScout).list()).toEqual(['Lead@', 'Lead@existing-wt', 'Scout@', 'Scout@existing-wt']);
    });

    it('step 2 and 3: a bare name stays in the location, name@worktree crosses, the reply reaches the true sender', async () => {
        const w = await world();
        await w.as(rootLead).send('Scout', 'ping 1');
        expect(w.queue).toEqual([{ destination: 'Scout', sender: 'Lead', text: 'ping 1' }]);
        expect((await w.as(wtScout).receive()).message).toBeNull();
        expect((await w.as({ name: 'Scout' }).receive()).message).toMatchObject({ sender: 'Lead', text: 'ping 1' });

        await w.as(rootLead).send('Scout@existing-wt', 'ping 2');
        expect((await w.as({ name: 'Scout' }).receive()).message).toBeNull();
        const got = await w.as(wtScout).receive();
        expect(got.message).toMatchObject({ sender: 'Lead@', text: 'ping 2' });
        expect(got.remaining).toBe(0);

        await w.as(wtScout).send(got.message.sender, 'pong');
        expect((await w.as(wtLead).receive()).message).toBeNull();
        expect((await w.as(rootLead).receive()).message).toMatchObject({ sender: 'Scout@existing-wt', text: 'pong' });
    });

    it('step 4: a bare "Lead" from the worktree reaches the Lead of the worktree and the queue holds canonical addresses', async () => {
        const w = await world();
        await w.as(wtScout).send('Lead', 'ping 3');
        expect(w.queue).toEqual([{ destination: 'Lead@existing-wt', sender: 'Scout@existing-wt', text: 'ping 3' }]);
        expect((await w.as(rootLead).receive()).message).toBeNull();
        expect((await w.as(wtLead).receive()).message).toMatchObject({ sender: 'Scout@existing-wt', text: 'ping 3' });
    });

    it('step 5: an unknown address names the value, lists the valid addresses of the sender and queues nothing', async () => {
        const w = await world();
        const res = await w.as(rootLead).send('Ghost', 'x');
        expect(res.isError).toBe(true);
        expect(res.text).toContain('"Ghost"');
        for (const a of await w.as(rootLead).list()) { expect(res.text).toContain(a); }
        expect(w.queue).toEqual([]);
    });

    it('a missing local recipient is refused even when another location has that name', async () => {
        const w = await world();
        const { actors } = { actors: path.join(w.root, '.jarvis', 'actors') };
        writeActor(actors, 'OnlyRoot');
        writeActor(actors, 'OnlyWt', 'existing-wt');
        await w.scanner.rescan();
        expect((await w.as(wtScout).send('OnlyRoot', 'x')).isError).toBe(true);
        expect((await w.as(rootLead).send('OnlyWt', 'x')).isError).toBe(true);
        expect(w.queue).toEqual([]);
        expect((await w.as(wtScout).send('OnlyRoot@', 'x')).isError).toBeUndefined();
        expect((await w.as(rootLead).send('OnlyWt@existing-wt', 'x')).isError).toBeUndefined();
    });

    it('step 6: a queue entry written by an earlier version (bare names) reaches the root Actor with the sender as stored', async () => {
        const w = await world();
        w.queue.push({ destination: 'Scout', sender: 'Lead', text: 'old' });
        expect((await w.as(wtScout).receive()).message).toBeNull();
        expect((await w.as({ name: 'Scout' }).receive()).message).toMatchObject({ sender: 'Lead', text: 'old' });
    });

    it('a sender that is no Actor is returned as stored, and a chat in an unknown folder is no Actor chat', async () => {
        const w = await world();
        w.queue.push({ destination: 'Scout', sender: 'heartbeat', text: 'tick' });
        expect((await w.as({ name: 'Scout' }).receive()).message).toMatchObject({ sender: 'heartbeat' });
        const stranger = w.as({ name: 'Scout', wt: 'unknown-wt' });
        expect((await stranger.send('Lead', 'x')).isError).toBe(true);
        expect(w.queue).toEqual([]);
    });

    it('jarvis_createActorSession opens the chat of the Actor of the named location', async () => {
        const w = await world();
        expect(await w.as(wtScout).chat('Lead')).toEqual({ actor: 'Lead@existing-wt', session: 'chat:Lead@existing-wt' });
        expect(await w.as(wtScout).chat('Lead@')).toEqual({ actor: 'Lead@', session: 'chat:Lead' });
        expect(await w.as(rootLead).chat('Scout@existing-wt')).toEqual({ actor: 'Scout@existing-wt', session: 'chat:Scout@existing-wt' });
    });

    it('two Actors of one name in one location give no chat identity: the call is refused, not given to the first', async () => {
        const { root, actors } = makeRepo();
        writeActor(actors, 'Twin', undefined, 'Twin');
        writeActor(actors, 'Twin', undefined, 'Twin-copy');
        const scanner = new ActorScanner(() => actors, () => {}, () => root);
        await scanner.rescan();
        expect(scanner.actorOfChat('Twin', root)).toBeUndefined();
    });

    it('the chat of a same-named Actor is told apart by its working folder', async () => {
        const w = await world();
        expect(w.scanner.actorOfChat('Lead', w.root)?.address).toBe('Lead');
        expect(w.scanner.actorOfChat('Lead@existing-wt', wtDir(w.root, 'existing-wt'))?.address).toBe('Lead@existing-wt');
        expect(w.scanner.actorOfChat('Lead@existing-wt', wtDir(w.root, 'other'))).toBeUndefined();
        expect(w.scanner.actorOfChat('Lead', '')).toBeUndefined();
        expect(w.scanner.actorOfChat('Nobody', w.root)).toBeUndefined();
    });
});

describe('REQ_ACTOR_WORKTREE AC-6: the folder of a worktree does not exist', () => {
    it('the Actor stays listed and can receive a message, and opening creates no agent file', async () => {
        const { root, actors } = makeRepo();
        const folder = writeActor(actors, 'Ghosty', 'gone');
        const scanner = new ActorScanner(() => actors, () => {}, () => root);
        await scanner.rescan();
        expect(scanner.actors.map(a => a.address)).toEqual(['Ghosty@gone']);
        expect(getValidDestinations(scanner)).toContain('Ghosty@gone');
        const result = await ensureActorAgent({ name: 'Ghosty', folder, worktree: 'gone', summary: 's' });
        expect(result).toEqual({ status: 'skipped', reason: 'noWorkingFolder' });
        expect(fs.existsSync(wtDir(root, 'gone'))).toBe(false);
        expect(fs.existsSync(path.join(root, '.github', 'agents', 'Ghosty.agent.md'))).toBe(false);
    });
});

describe('qualified identity of a worktree Actor (REQ_ACTOR_WHOAMI AC-2, REQ_ACTOR_WORKTREECREATE AC-8, REQ_ACTOR_ADDRESS AC-8, REQ_ACTOR_TREE AC-3)', () => {
    it('the agent file is <name>@<worktree>.agent.md next to a tracked <name>.agent.md that stays byte-identical', async () => {
        const { root, actors } = makeRepo();
        fs.mkdirSync(path.join(root, '.github', 'agents'), { recursive: true });
        const tracked = '---\nname: "Scout"\ndescription: "tracked"\n---\nYou act as Actor Scout\nTracked body\n';
        fs.writeFileSync(agentFile(root, 'Scout'), tracked);
        git(root, 'add', '.');
        git(root, 'commit', '-q', '-m', 'agent');
        git(root, 'worktree', 'add', '--detach', wtDir(root, 'wt'));
        const { payload } = rig(root, actors);

        await expect(payload({ name: 'Scout', summary: 'Scout of wt', worktree: 'wt' })).resolves.toMatchObject({ created: true });

        expect(fs.readFileSync(agentFile(wtDir(root, 'wt'), 'Scout'), 'utf8')).toBe(tracked);
        expect(fs.readFileSync(agentFile(root, 'Scout'), 'utf8')).toBe(tracked);
        const qualified = fs.readFileSync(agentFile(wtDir(root, 'wt'), 'Scout@wt'), 'utf8').replace(/\r\n/g, '\n');
        expect(qualified).toMatch(/^---\n(?:.*\n)*?name: "Scout@wt"\n/);
        expect(qualified).toContain('\nYou act as Actor Scout@wt\n');
        expect(fs.readdirSync(path.join(wtDir(root, 'wt'), '.github', 'agents')).sort()).toEqual(['Scout.agent.md', 'Scout@wt.agent.md']);
        expect(git(wtDir(root, 'wt'), 'status', '--porcelain', '--', '.github/agents/Scout.agent.md').trim()).toBe('');
    });

    it('actor.yaml and the heading of context.md carry the qualified name, the folder keeps the bare one', async () => {
        const { root, actors } = makeRepo();
        git(root, 'worktree', 'add', '--detach', wtDir(root, 'wt'));
        const { payload, scanner } = rig(root, actors);
        await payload({ name: 'Scout', summary: 'does scouting', worktree: 'wt' });
        const folder = path.join(actors, 'wt', 'Scout');
        expect(fs.readFileSync(path.join(folder, 'actor.yaml'), 'utf8')).toMatch(/^name: "Scout@wt"\nsummary: "does scouting"/);
        expect(fs.readFileSync(path.join(folder, 'context.md'), 'utf8').replace(/\r\n/g, '\n')).toBe(
            '# Scout@wt\n\ndoes scouting\n\n## Actor-Skills\n\nBefore acting, read a matching linked `SKILL.md` in full — never rely on the index summary alone.\n',
        );
        expect(scanner.actors[0]).toMatchObject({ name: 'Scout@wt', localName: 'Scout', address: 'Scout@wt' });
    });

    it('a second ensureActorAgent run changes nothing and creates no second agent file', async () => {
        const { root, actors } = makeRepo();
        git(root, 'worktree', 'add', '--detach', wtDir(root, 'wt'));
        const { payload } = rig(root, actors);
        await payload({ name: 'Scout', summary: 's', worktree: 'wt' });
        const file = agentFile(wtDir(root, 'wt'), 'Scout@wt');
        const before = fs.readFileSync(file, 'utf8');
        const folder = path.join(actors, 'wt', 'Scout');
        await expect(ensureActorAgent({ name: 'Scout@wt', folder, worktree: 'wt', summary: 's' })).resolves.toMatchObject({ status: 'ready' });
        expect(fs.readFileSync(file, 'utf8')).toBe(before);
        expect(fs.readdirSync(path.join(wtDir(root, 'wt'), '.github', 'agents'))).toEqual(['Scout@wt.agent.md']);
    });

    it('the Actor with the same local name in the root and in a worktree each keep their own agent file', async () => {
        const { root, actors } = makeRepo();
        git(root, 'worktree', 'add', '--detach', wtDir(root, 'wt'));
        const { payload } = rig(root, actors);
        await payload({ name: 'Scout', summary: 'root one' });
        await payload({ name: 'Scout', summary: 'wt one', worktree: 'wt' });
        expect(fs.readFileSync(agentFile(root, 'Scout'), 'utf8')).toContain('root one');
        expect(fs.readFileSync(agentFile(root, 'Scout'), 'utf8')).not.toContain('Scout@wt');
        expect(fs.readFileSync(agentFile(wtDir(root, 'wt'), 'Scout@wt'), 'utf8')).toContain('wt one');
        expect(fs.existsSync(agentFile(root, 'Scout@wt'))).toBe(false);
    });

    it('the chat of a worktree Actor is the one titled with the qualified name; the bare title is no Actor chat there', async () => {
        const { root, actors } = makeRepo();
        writeActor(actors, 'Scout');
        writeActor(actors, 'Scout', 'wt');
        const scanner = new ActorScanner(() => actors, () => {}, () => root);
        await scanner.rescan();
        const folder = wtDir(root, 'wt');
        expect(scanner.actorOfChat('Scout@wt', folder)?.address).toBe('Scout@wt');
        expect(scanner.actorOfChat('Scout', folder)).toBeUndefined();
        expect(scanner.actorOfChat('Scout@wt', root)).toBeUndefined();
        expect(scanner.actorOfChat('Scout', root)?.address).toBe('Scout');
    });

    it('tree labels: root Actor bare, group "@<worktree>", worktree Actor "<name>@<worktree>"; an unaddressable Actor keeps its raw name', async () => {
        const { root, actors } = makeRepo();
        writeActor(actors, 'Lead');
        writeActor(actors, 'Scout', 'wt');
        writeActor(actors, 'Other@Elsewhere', 'wt', 'Other');
        const scanner = new ActorScanner(() => actors, () => {}, () => root);
        await scanner.rescan();
        const tree = new ActorTreeProvider(scanner, { state: () => 'idle' });
        const top = await tree.getChildren();
        expect(top.map(n => tree.getTreeItem(n).label)).toEqual(['Lead', '@wt']);
        const children = await tree.getChildren(top[1]);
        expect(children.map(n => tree.getTreeItem(n).label)).toEqual(['Other@Elsewhere', 'Scout@wt']);
        expect(scanner.actors.find(a => a.name === 'Other@Elsewhere')?.address).toBeUndefined();
    });

    it('listings from the root and from a worktree both name a worktree Actor qualified, and each name can be sent to unchanged', async () => {
        const { root, actors } = makeRepo();
        writeActor(actors, 'Lead');
        writeActor(actors, 'Scout', 'wt');
        writeActor(actors, 'Lead', 'wt');
        const scanner = new ActorScanner(() => actors, () => {}, () => root);
        await scanner.rescan();
        for (const from of [undefined, 'wt', 'other']) {
            for (const a of scanner.actors) {
                const spelled = scanner.relativeAddress(a.address!, from);
                expect(scanner.resolveAddress(spelled, from)).toMatchObject({ status: 'found', actor: { id: a.id } });
                if (a.worktree) { expect(spelled).toBe(a.address); }
            }
        }
        expect(scanner.relativeAddress('Lead', undefined)).toBe('Lead');
        expect(scanner.relativeAddress('Lead', 'wt')).toBe('Lead@');
    });

    it('a worktree Actor that existed before the change (yaml name bare, old agent file) is found by its qualified address', async () => {
        const { root, actors } = makeRepo();
        git(root, 'worktree', 'add', '--detach', wtDir(root, 'wt'));
        const folder = writeActor(actors, 'Old', 'wt');
        const scanner = new ActorScanner(() => actors, () => {}, () => root);
        await scanner.rescan();
        expect(scanner.resolveAddress('Old@wt').status).toBe('found');
        expect(scanner.resolveAddress('Old', 'wt').status).toBe('found');
        await ensureActorAgent({ name: 'Old@wt', folder, worktree: 'wt', summary: 's' });
        expect(fs.existsSync(agentFile(wtDir(root, 'wt'), 'Old@wt'))).toBe(true);
    });
});

describe('specification, manifest and documents', () => {
    const manifest = JSON.parse(read('packages/core/package.json'));
    const tool = manifest.contributes.languageModelTools.find((t: { name: string }) => t.name === 'jarvis_createActor');

    it('jarvis_createActor takes worktree (string) and createWorktree (boolean), both optional', () => {
        expect(tool.inputSchema.properties.worktree.type).toBe('string');
        expect(tool.inputSchema.properties.createWorktree.type).toBe('boolean');
        expect(tool.inputSchema.required).toEqual(['name', 'summary']);
    });

    it('the message tools describe the three address forms', () => {
        const send = createActorMessageTools({ scanner: new ActorScanner(() => '', () => {}), appendMessage() {}, popMessage: () => ({ message: null, remaining: 0 }), ensureChat: async () => '', changed() {}, log() {} })
            .find(t => t.name === 'jarvis_sendMessage')!;
        const desc = (send.inputSchema as { properties: { session: { description: string } } }).properties.session.description;
        expect(desc).toContain('name@worktree');
        expect(desc).toContain('name@');
    });

    it('every new or changed Need of the change is implemented and both journeys are approved', () => {
        const ids = ['REQ_ACTOR_WORKTREE', 'REQ_ACTOR_WORKTREECREATE', 'REQ_ACTOR_ADDRESS'];
        const req = read('docs/requirements/req_actor.rst');
        for (const id of ids) { expect(req).toMatch(new RegExp(`:id: ${id}\\n\\s+:status: implemented`)); }
        const spec = read('docs/design/spec_actor.rst');
        for (const id of ['DES_ACTOR_WORKTREE', 'DES_ACTOR_ADDRESS']) { expect(spec).toMatch(new RegExp(`:id: ${id}\\n\\s+:status: implemented`)); }
        const ac = read('docs/acceptance/ac_actor_worktrees.rst');
        for (const id of ['AC_ACTOR_WORKTREE_CREATE_JOURNEY', 'AC_ACTOR_WORKTREE_ADDRESS_JOURNEY']) { expect(ac).toMatch(new RegExp(`:id: ${id}\\n\\s+:status: approved`)); }
    });

    it('the Core guide documents the inputs, the error prefixes and the three address forms', () => {
        const guide = read('docs/user guides/core.md');
        for (const phrase of ['createWorktree', 'worktree not found', 'worktree creation failed', 'invalid worktree name', 'name@worktree', '.worktrees']) {
            expect(guide, phrase).toContain(phrase);
        }
    });
});
