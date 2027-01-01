/**
 * Unit tests for ensureActorAgent (DES_ACTOR_WHOAMI, actor-identity-via-agent-file).
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import * as vscodeMock from 'vscode';
import { ensureActorAgent } from '../../packages/core/src/engine/actors/actorAgent';

const roots: string[] = [];

afterEach(() => {
    for (const root of roots.splice(0)) {
        fs.rmSync(root, { recursive: true, force: true });
    }
    Object.assign(vscodeMock.workspace, { workspaceFolders: undefined });
    vi.restoreAllMocks();
});

function makeRoot(): string {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'jarvis-actor-agent-'));
    roots.push(root);
    Object.assign(vscodeMock.workspace, { workspaceFolders: [{ uri: { fsPath: root } }] });
    return root;
}

function agentsDir(root: string): string {
    return path.join(root, '.github', 'agents');
}

describe('ensureActorAgent: noWorkspace', () => {
    it('returns skipped/noWorkspace when there is no workspace folder', async () => {
        Object.assign(vscodeMock.workspace, { workspaceFolders: [] });
        const result = await ensureActorAgent({ name: 'Solo Actor', folder: '/does/not/matter' });
        expect(result).toEqual({ status: 'skipped', reason: 'noWorkspace' });
    });
});

describe('ensureActorAgent: create path (no matching agent discovered)', () => {
    it('creates <name>.agent.md with front matter and the two Jarvis lines, returns ready', async () => {
        const root = makeRoot();
        const actorFolder = path.join(root, '.jarvis', 'actors', 'Fresh Actor');

        const result = await ensureActorAgent({ name: 'Fresh Actor', folder: actorFolder });

        expect(result).toEqual({ status: 'ready', mode: 'Fresh Actor' });
        const written = fs.readFileSync(path.join(agentsDir(root), 'Fresh Actor.agent.md'), 'utf8');
        expect(written).toContain('name: "Fresh Actor"');
        expect(written).toContain('You act as Actor Fresh Actor');
        expect(written).toContain(
            'Your context memory is .jarvis/actors/Fresh Actor/context.md. Read it and the files it references directly if you did not do that already or after a compaction; open deeper links only when needed.'
        );
    }, 10_000);

    it('is idempotent under concurrent calls for the same Actor name (AC-9 serialization)', async () => {
        const root = makeRoot();
        const actorFolder = path.join(root, '.jarvis', 'actors', 'Racer');

        const [a, b] = await Promise.all([
            ensureActorAgent({ name: 'Racer', folder: actorFolder }),
            ensureActorAgent({ name: 'Racer', folder: actorFolder }),
        ]);

        expect(a).toEqual({ status: 'ready', mode: 'Racer' });
        expect(b).toEqual({ status: 'ready', mode: 'Racer' });
        const written = fs.readFileSync(path.join(agentsDir(root), 'Racer.agent.md'), 'utf8');
        expect(written.match(/You act as Actor Racer/g)?.length).toBe(1);
    }, 10_000);
});

describe('ensureActorAgent: multi-root workspace (K191)', () => {
    const foreign = '---\nname: "Project Manager"\n---\nBody of the other folder.\n';

    function twoFolders(): { root: string; other: string; otherFile: string } {
        const root = makeRoot();
        const other = makeRoot();
        Object.assign(vscodeMock.workspace, { workspaceFolders: [{ uri: { fsPath: root } }, { uri: { fsPath: other } }] });
        fs.mkdirSync(agentsDir(other), { recursive: true });
        const otherFile = path.join(agentsDir(other), 'Project Manager.agent.md');
        fs.writeFileSync(otherFile, foreign, 'utf8');
        return { root, other, otherFile };
    }

    it('creates the agent of a root Actor in the first folder when only a later folder has that agent', async () => {
        const { root, otherFile } = twoFolders();

        const result = await ensureActorAgent({ name: 'Project Manager', folder: path.join(root, 'Project Manager') });

        expect(result).toEqual({ status: 'ready', mode: 'Project Manager' });
        expect(fs.readFileSync(path.join(agentsDir(root), 'Project Manager.agent.md'), 'utf8')).toContain('You act as Actor Project Manager');
        expect(fs.readFileSync(otherFile, 'utf8')).toBe(foreign);
    });

    it('updates the agent of the first folder when a later folder has one of the same name', async () => {
        const { root, otherFile } = twoFolders();
        fs.mkdirSync(agentsDir(root), { recursive: true });
        const ownFile = path.join(agentsDir(root), 'Project Manager.agent.md');
        fs.writeFileSync(ownFile, '---\nname: "Project Manager"\n---\nOwn body.\n', 'utf8');

        const result = await ensureActorAgent({ name: 'Project Manager', folder: path.join(root, 'Project Manager') });

        expect(result).toEqual({ status: 'ready', mode: 'Project Manager' });
        expect(fs.readFileSync(ownFile, 'utf8')).toContain('You act as Actor Project Manager');
        expect(fs.readFileSync(otherFile, 'utf8')).toBe(foreign);
    });
});

describe('ensureActorAgent: restore path (exactly one agent discovered by identity)', () => {
    it('inserts the two lines after existing front matter, preserving the rest of the file', async () => {
        const root = makeRoot();
        fs.mkdirSync(agentsDir(root), { recursive: true });
        const filePath = path.join(agentsDir(root), 'custom-file-name.agent.md');
        fs.writeFileSync(filePath, '---\nname: "Existing Actor"\n---\n# Persona\n\nSome body text.\n', 'utf8');

        const result = await ensureActorAgent({ name: 'Existing Actor', folder: path.join(root, 'Existing Actor') });

        expect(result).toEqual({ status: 'ready', mode: 'Existing Actor' });
        const written = fs.readFileSync(filePath, 'utf8');
        expect(written).toContain('You act as Actor Existing Actor');
        expect(written).toContain('Your context memory is');
        expect(written).toContain('# Persona');
        expect(written).toContain('Some body text.');
    });

    it('replaces previously-restored lines in place rather than duplicating them', async () => {
        const root = makeRoot();
        fs.mkdirSync(agentsDir(root), { recursive: true });
        const filePath = path.join(agentsDir(root), 'Existing Actor.agent.md');
        fs.writeFileSync(
            filePath,
            '---\nname: "Existing Actor"\n---\nYou act as Actor Existing Actor\nYour context memory is stale/path.md. Read it.\nBody.\n',
            'utf8'
        );

        await ensureActorAgent({ name: 'Existing Actor', folder: path.join(root, 'Existing Actor') });

        const written = fs.readFileSync(filePath, 'utf8');
        expect(written.match(/You act as Actor Existing Actor/g)?.length).toBe(1);
        expect(written).not.toContain('stale/path.md');
        expect(written).toContain('Body.');
    });

    it('does not rewrite the file when the restored content is unchanged', async () => {
        const root = makeRoot();
        fs.mkdirSync(agentsDir(root), { recursive: true });
        const filePath = path.join(agentsDir(root), 'Existing Actor.agent.md');
        const actorFolder = path.join(root, 'Existing Actor');
        const content =
            '---\nname: "Existing Actor"\ndescription: "Already described"\n---\n' +
            'You act as Actor Existing Actor\n' +
            `Your context memory is ${path.join('Existing Actor', 'context.md').split(path.sep).join('/')}` +
            '. Read it and the files it references directly if you did not do that already or after a compaction; open deeper links only when needed.\n';
        fs.writeFileSync(filePath, content, 'utf8');
        const before = fs.statSync(filePath).mtimeMs;

        await new Promise(resolve => setTimeout(resolve, 5));
        await ensureActorAgent({ name: 'Existing Actor', folder: actorFolder });

        const after = fs.statSync(filePath).mtimeMs;
        expect(after).toBe(before);
    });

    it('replaces the previous line 2 with the refined one exactly once across repeated Setup', async () => {
        const root = makeRoot();
        fs.mkdirSync(agentsDir(root), { recursive: true });
        const filePath = path.join(agentsDir(root), 'Existing Actor.agent.md');
        const actorFolder = path.join(root, 'Existing Actor');
        fs.writeFileSync(
            filePath,
            '---\nname: "Existing Actor"\n---\nYou act as Actor Existing Actor\n' +
            'Your context memory is Existing Actor/context.md. Read it and the files it links if you did not do that already or after a compaction.\n',
            'utf8'
        );

        await ensureActorAgent({ name: 'Existing Actor', folder: actorFolder });
        await ensureActorAgent({ name: 'Existing Actor', folder: actorFolder });

        const written = fs.readFileSync(filePath, 'utf8');
        expect(written.match(/Your context memory is /g)?.length).toBe(1);
        expect(written).not.toContain('files it links');
        expect(written.match(/open deeper links only when needed/g)?.length).toBe(1);
    });

    it('leaves the Actor\'s learned context.md content untouched', async () => {
        const root = makeRoot();
        fs.mkdirSync(agentsDir(root), { recursive: true });
        const actorFolder = path.join(root, 'Existing Actor');
        fs.mkdirSync(actorFolder, { recursive: true });
        const contextFile = path.join(actorFolder, 'context.md');
        const learned = '# Existing Actor\n\n## Decision\n- Keep the release slot for v0.45.3.\n';
        fs.writeFileSync(contextFile, learned, 'utf8');

        await ensureActorAgent({ name: 'Existing Actor', folder: actorFolder });

        expect(fs.readFileSync(contextFile, 'utf8')).toBe(learned);
    });
});

describe('ensureActorAgent: nameMismatch and duplicateAgent', () => {
    it('returns skipped/nameMismatch when <name>.agent.md exists but is not the Actor\'s agent', async () => {
        const root = makeRoot();
        fs.mkdirSync(agentsDir(root), { recursive: true });
        fs.writeFileSync(path.join(agentsDir(root), 'Mismatched.agent.md'), '---\nname: "Someone Else"\n---\nBody.\n', 'utf8');
        const warnSpy = vi.spyOn(vscodeMock.window, 'showWarningMessage').mockResolvedValue(undefined);

        const result = await ensureActorAgent({ name: 'Mismatched', folder: path.join(root, 'Mismatched') });

        expect(result).toEqual({ status: 'skipped', reason: 'nameMismatch' });
        expect(warnSpy).toHaveBeenCalledOnce();
    });

    it('returns skipped/duplicateAgent when more than one agent shares the identity', async () => {
        const root = makeRoot();
        fs.mkdirSync(agentsDir(root), { recursive: true });
        fs.writeFileSync(path.join(agentsDir(root), 'one.agent.md'), '---\nname: "Dup Actor"\n---\nBody.\n', 'utf8');
        fs.writeFileSync(path.join(agentsDir(root), 'two.agent.md'), '---\nname: "Dup Actor"\n---\nBody.\n', 'utf8');
        const warnSpy = vi.spyOn(vscodeMock.window, 'showWarningMessage').mockResolvedValue(undefined);

        const result = await ensureActorAgent({ name: 'Dup Actor', folder: path.join(root, 'Dup Actor') });

        expect(result).toEqual({ status: 'skipped', reason: 'duplicateAgent' });
        expect(warnSpy).toHaveBeenCalledOnce();
    });

    it('leaves every candidate file unchanged in the mismatch case', async () => {
        const root = makeRoot();
        fs.mkdirSync(agentsDir(root), { recursive: true });
        const filePath = path.join(agentsDir(root), 'Mismatched2.agent.md');
        const content = '---\nname: "Someone Else"\n---\nBody.\n';
        fs.writeFileSync(filePath, content, 'utf8');
        vi.spyOn(vscodeMock.window, 'showWarningMessage').mockResolvedValue(undefined);

        await ensureActorAgent({ name: 'Mismatched2', folder: path.join(root, 'Mismatched2') });

        expect(fs.readFileSync(filePath, 'utf8')).toBe(content);
    });

    it('shows a given warning at most once per window session (AC-6)', async () => {
        const root = makeRoot();
        fs.mkdirSync(agentsDir(root), { recursive: true });
        fs.writeFileSync(path.join(agentsDir(root), 'Repeat.agent.md'), '---\nname: "Someone Else"\n---\nBody.\n', 'utf8');
        const warnSpy = vi.spyOn(vscodeMock.window, 'showWarningMessage').mockResolvedValue(undefined);

        await ensureActorAgent({ name: 'Repeat', folder: path.join(root, 'Repeat') });
        await ensureActorAgent({ name: 'Repeat', folder: path.join(root, 'Repeat') });

        expect(warnSpy).toHaveBeenCalledOnce();
    });
});

describe('ensureActorAgent: line-ending and front-matter edge cases (AC-3)', () => {
    it('preserves CRLF line endings when restoring the two lines', async () => {
        const root = makeRoot();
        fs.mkdirSync(agentsDir(root), { recursive: true });
        const filePath = path.join(agentsDir(root), 'CRLF Actor.agent.md');
        fs.writeFileSync(filePath, '---\r\nname: "CRLF Actor"\r\n---\r\nBody.\r\n', 'utf8');

        const result = await ensureActorAgent({ name: 'CRLF Actor', folder: path.join(root, 'CRLF Actor') });

        expect(result).toEqual({ status: 'ready', mode: 'CRLF Actor' });
        const written = fs.readFileSync(filePath, 'utf8');
        expect(written).toContain('\r\nYou act as Actor CRLF Actor\r\n');
        expect(written).not.toMatch(/[^\r]\n/); // every \n is preceded by \r
    });

    it('inserts the two lines at the start of a file with no front matter', async () => {
        const root = makeRoot();
        fs.mkdirSync(agentsDir(root), { recursive: true });
        const filePath = path.join(agentsDir(root), 'No Frontmatter.agent.md');
        fs.writeFileSync(filePath, '# Just a heading\n\nSome body.\n', 'utf8');

        const result = await ensureActorAgent({ name: 'No Frontmatter', folder: path.join(root, 'No Frontmatter') });

        expect(result).toEqual({ status: 'ready', mode: 'No Frontmatter' });
        const written = fs.readFileSync(filePath, 'utf8');
        expect(written.startsWith('---\ndescription: "No Frontmatter"\n---\nYou act as Actor No Frontmatter\n')).toBe(true);
        expect(written).toContain('# Just a heading');
        expect(written).toContain('Some body.');
    });
});

describe('ensureActorAgent: description (REQ_COM_CHATNAME AC-5)', () => {
    it('writes the Actor summary as the description of a new agent file', async () => {
        const root = makeRoot();
        await ensureActorAgent({ name: 'Described', folder: path.join(root, 'Described'), summary: 'Does the "things"' });
        const written = fs.readFileSync(path.join(agentsDir(root), 'Described.agent.md'), 'utf8');
        expect(written).toContain('name: "Described"\ndescription: "Does the \\"things\\""\n---');
    }, 10_000);

    it('falls back to a description with the name when the Actor has no summary', async () => {
        const root = makeRoot();
        await ensureActorAgent({ name: 'Bare', folder: path.join(root, 'Bare'), summary: '  ' });
        expect(fs.readFileSync(path.join(agentsDir(root), 'Bare.agent.md'), 'utf8')).toContain('description: "Bare"');
    }, 10_000);

    it('writes a model line only into a new file and keeps an existing one (REQ_ACTOR_WHOAMI AC-14)', async () => {
        const root = makeRoot();
        await ensureActorAgent({ name: 'Modeled', folder: path.join(root, 'Modeled'), summary: 'S', model: 'gpt-x' });
        await ensureActorAgent({ name: 'Plain', folder: path.join(root, 'Plain'), summary: 'S' });
        expect(fs.readFileSync(path.join(agentsDir(root), 'Modeled.agent.md'), 'utf8'))
            .toContain('description: "S"\nmodel: "gpt-x"\n---');
        expect(fs.readFileSync(path.join(agentsDir(root), 'Plain.agent.md'), 'utf8')).not.toContain('model:');

        await ensureActorAgent({ name: 'Modeled', folder: path.join(root, 'Modeled'), summary: 'S', model: 'other' });
        expect(fs.readFileSync(path.join(agentsDir(root), 'Modeled.agent.md'), 'utf8')).toContain('model: "gpt-x"');
    }, 10_000);

    it('adds the description to an existing agent file that has none, after the name line', async () => {
        const root = makeRoot();
        fs.mkdirSync(agentsDir(root), { recursive: true });
        const filePath = path.join(agentsDir(root), 'Old.agent.md');
        fs.writeFileSync(filePath, '---\nname: "Old"\nmodel: x\n---\nBody.\n', 'utf8');
        await ensureActorAgent({ name: 'Old', folder: path.join(root, 'Old'), summary: 'Old actor' });
        const written = fs.readFileSync(filePath, 'utf8');
        expect(written.startsWith('---\nname: "Old"\ndescription: "Old actor"\nmodel: x\n---\n')).toBe(true);
        expect(written).toContain('Body.');
    });

    it('keeps a description that is there and replaces an empty one', async () => {
        const root = makeRoot();
        fs.mkdirSync(agentsDir(root), { recursive: true });
        const kept = path.join(agentsDir(root), 'Kept.agent.md');
        fs.writeFileSync(kept, '---\nname: "Kept"\ndescription: \'Mine\'\n---\nBody.\n', 'utf8');
        const empty = path.join(agentsDir(root), 'Empty.agent.md');
        fs.writeFileSync(empty, '---\nname: "Empty"\ndescription: ""\n---\nBody.\n', 'utf8');
        await ensureActorAgent({ name: 'Kept', folder: path.join(root, 'Kept'), summary: 'Summary' });
        await ensureActorAgent({ name: 'Empty', folder: path.join(root, 'Empty'), summary: 'Summary' });
        expect(fs.readFileSync(kept, 'utf8')).toContain("description: 'Mine'");
        expect(fs.readFileSync(kept, 'utf8')).not.toContain('Summary');
        expect(fs.readFileSync(empty, 'utf8')).toContain('description: "Summary"');
        expect(fs.readFileSync(empty, 'utf8').match(/description:/g)).toHaveLength(1);
    });

    it('keeps CRLF line endings when it adds the description', async () => {
        const root = makeRoot();
        fs.mkdirSync(agentsDir(root), { recursive: true });
        const filePath = path.join(agentsDir(root), 'Crlf.agent.md');
        fs.writeFileSync(filePath, '---\r\nname: "Crlf"\r\n---\r\nBody.\r\n', 'utf8');
        await ensureActorAgent({ name: 'Crlf', folder: path.join(root, 'Crlf'), summary: 'S' });
        const written = fs.readFileSync(filePath, 'utf8');
        expect(written).toContain('name: "Crlf"\r\ndescription: "S"\r\n---');
        expect(written).not.toMatch(/[^\r]\n/);
    });
});

describe('REQ_ACTOR_WHOAMI AC-10/AC-11: jarvis_whoAmI fully removed', () => {
    it('is absent from packages/core/package.json languageModelTools', () => {
        const pkg = JSON.parse(fs.readFileSync(
            path.resolve(__dirname, '..', '..', 'packages', 'core', 'package.json'), 'utf8'
        ));
        const names: string[] = pkg.contributes.languageModelTools.map((t: { name: string }) => t.name);
        expect(names).not.toContain('jarvis_whoAmI');
    });

    it('the kernel instructions asset does not mention jarvis_whoAmI', () => {
        const kernelAsset = fs.readFileSync(path.resolve(
            __dirname, '..', '..', 'packages', 'core', 'assets', 'instructions', 'jarvis-actor.kernel.instructions.md'
        ), 'utf8');
        expect(kernelAsset).not.toContain('jarvis_whoAmI');
    });

    it('DES_ACTOR_WHOAMI AC-10: no identity section; sections 1 to 4 keep their numbers', () => {
        const kernelAsset = fs.readFileSync(path.resolve(
            __dirname, '..', '..', 'packages', 'core', 'assets', 'instructions', 'jarvis-actor.kernel.instructions.md'
        ), 'utf8');
        expect(kernelAsset).not.toContain('## 0.');
        expect(kernelAsset).not.toMatch(/^#{1,6}\s+.*\bIdentity\b/im);
        expect(kernelAsset).toContain('## 1. Local Memory');
        expect(kernelAsset).toContain('## 2. Messaging');
        expect(kernelAsset).toContain('## 3. Escalation');
        expect(kernelAsset).toContain('## 4. Culture');
    });

    it('keeps the streamlined Core instruction set concise and preserves each file invariant', () => {
        const dir = path.resolve(__dirname, '..', '..', 'packages', 'core', 'assets', 'instructions');
        const kernel = fs.readFileSync(path.join(dir, 'jarvis-actor.kernel.instructions.md'), 'utf8');
        const memory = fs.readFileSync(path.join(dir, 'jarvis-actor.memory.instructions.md'), 'utf8');
        const authoring = fs.readFileSync(path.join(dir, 'jarvis-actor.authoring.instructions.md'), 'utf8');

        expect(Buffer.byteLength(kernel + memory + authoring)).toBeLessThanOrEqual(5000);
        for (const text of [kernel, memory, authoring]) { expect(text).toContain('applyTo: "**"'); }

        for (const invariant of [
            'jarvis_sendMessage', '**RECEIVE:**',
            'preserve each sender', '**SEND:**', '**RESPOND:**',
            'Escalate blockers', 'Do not improvise',
            "Never change another actor's state directly",
            'involve the user', 'No blame', 'Respect collaborators', 'Reflect before responding',
            'potentially stale context', 'constructive dissent', 'reasoning and evidence', 'even without certainty',
            'jarvis_*', 'tool_search_tool',
        ]) {
            expect(kernel, invariant).toContain(invariant);
        }
        const messagingSection = kernel.slice(kernel.indexOf('## 2. Messaging'), kernel.indexOf('## 3. Escalation'));
        const toolSearchBullets = messagingSection.split(/\r?\n/).filter(line => line.startsWith('- ') && line.includes('tool_search_tool') && line.includes('jarvis_*'));
        expect(toolSearchBullets).toHaveLength(1);
        expect(toolSearchBullets[0].indexOf('tool_search_tool')).toBeLessThan(toolSearchBullets[0].indexOf('unavailable'));
        expect(kernel.split('tool_search_tool')).toHaveLength(2);
        for (const invariant of [
            'Memory first', 'add a qualifying answer that is missing', 'at least two weeks',
            'watch items', 'lessons/patterns that change future work', 'one concise line', 'replace outdated entries',
            'companion nodes', 'routing files', 'reachable from `context.md`', 'relative links',
            'outside the actor directory', 'resolved against the file containing the link', 'move rather than copy',
            'Delete obsolete child files', 'cue to move a topic', 'do not turn the cue into a quota',
            'Only the owning actor', 'except under a Contract or on explicit User instruction',
            'skills/<name>/SKILL.md', '## Actor-Skills', 'mirroring frontmatter', 'observed steps only',
            '<actors-folder>/skills/<name>/SKILL.md', 'single source', 'duplicate names resolved by the link',
            'no secrets', '`.github/skills/`', 'Learn from outcomes', 'supersedes or generalizes',
        ]) {
            expect(memory, invariant).toContain(invariant);
        }
        expect(kernel).not.toMatch(/\b(commit|push)\b/i);
        expect(memory).not.toMatch(/\b(commit|push)\b/i);
        for (const invariant of [
            'settled facts', 'open points as open', 'who decides',
            'reason beside each material claim', 'Make an artifact before claiming it exists',
            'find the reason first or record the conclusion as open',
            'governing specification', 'Keep empty template sections empty',
            'Define a boundary by what belongs inside it', 'When genuinely unsure',
        ]) {
            expect(authoring, invariant).toContain(invariant);
        }
    });

    it('ships the Actor-Skills meta-skill with three-tier guidance', () => {
        const file = path.resolve(
            __dirname, '..', '..', 'packages', 'core', 'assets', 'skills',
            'jarvis-actor-building-actor-skills', 'SKILL.md',
        );
        const skill = fs.readFileSync(file, 'utf8');
        const folderName = path.basename(path.dirname(file));
        const declaredName = skill.match(/^name:\s*(\S+)\s*$/m)?.[1];

        expect(declaredName).toBe(folderName);
        expect(declaredName).toMatch(/^[a-z0-9-]+$/);
        for (const invariant of [
            'name: jarvis-actor-building-actor-skills',
            'description:',
            '<actor>/skills/<name>/SKILL.md',
            '<actors-folder>/skills/<name>/SKILL.md',
            '../skills/<name>/SKILL.md',
            '../../skills/<name>/SKILL.md',
            'single source',
            'duplicate',
            'under a Contract or on explicit User instruction',
            'walkthrough',
            'Never guess',
            'credentials',
            'session tokens',
            'untested',
            '## Actor-Skills',
            'fresh subagent',
            'explicit User agreement',
            '`skipped`', '`blocked`', '`failed`', '`passed`',
            '.github/skills/',
            'Commit',
        ]) {
            expect(skill, invariant).toContain(invariant);
        }

        const description = skill.match(/^description:\s*(.+)$/m)?.[1];
        for (const tierPath of [
            '<actor>/skills/<name>/SKILL.md',
            '<actors-folder>/skills/<name>/SKILL.md',
            '.github/skills/<name>/SKILL.md',
        ]) {
            expect(description, tierPath).toContain(tierPath);
        }

        const tiersStart = skill.indexOf('## Skill tiers');
        const walkthroughStart = skill.indexOf('## Walk through the work first');
        const writingStart = skill.indexOf('## Write the skill and index Actor-Skills');
        const coldTestStart = skill.indexOf('## Optional cold test');
        expect(tiersStart).toBeGreaterThanOrEqual(0);
        expect(walkthroughStart).toBeGreaterThan(tiersStart);
        expect(writingStart).toBeGreaterThan(walkthroughStart);
        expect(coldTestStart).toBeGreaterThan(writingStart);

        const tiers = skill.slice(tiersStart, walkthroughStart)
            .split(/(?=^- \*\*)/m)
            .map(tier => tier.replace(/\s+/g, ' '));
        const privateTier = tiers.find(tier => tier.startsWith('- **Private Actor-Skill**'));
        const sharedTier = tiers.find(tier => tier.startsWith('- **Shared Actor-Skill**'));
        const workspaceTier = tiers.find(tier => tier.startsWith('- **Workspace-wide Copilot skill**'));

        for (const invariant of [
            '<actor>/skills/<name>/SKILL.md', '`## Actor-Skills`',
            "owning Actor's `context.md`", 'discovered only through that index',
        ]) {
            expect(privateTier, invariant).toContain(invariant);
        }
        for (const invariant of [
            '<actors-folder>/skills/<name>/SKILL.md', '`## Actor-Skills`',
            "each using Actor", '`context.md`', 'discovered only through that index',
            'not auto-discovered', '<available_skills>',
            '../skills/<name>/SKILL.md', '../../skills/<name>/SKILL.md',
        ]) {
            expect(sharedTier, invariant).toContain(invariant);
        }
        for (const invariant of [
            '.github/skills/<name>/SKILL.md', 'no `context.md` index is required',
            'auto-discovers', '<available_skills>', 'every chat in the workspace',
        ]) {
            expect(workspaceTier, invariant).toContain(invariant);
        }

        const walkthrough = skill.slice(walkthroughStart, writingStart).replace(/\s+/g, ' ');
        expect(walkthrough).toMatch(
            /Agree with the User which of the three tiers to target before creating or editing `SKILL\.md`/,
        );
        const writing = skill.slice(writingStart, coldTestStart).replace(/\s+/g, ' ');
        expect(writing).toContain('For a private or shared Actor-Skill,');
        expect(writing).toContain('A workspace-wide skill does not require a `context.md` index entry.');
        expect(skill.replace(/\s+/g, ' ')).toContain('when entering or leaving a `context.md`-indexed tier');
    });
});
