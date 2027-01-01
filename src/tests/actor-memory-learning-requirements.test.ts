import { describe, expect, it } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';

const root = path.resolve(__dirname, '..', '..');
const read = (...parts: string[]): string => fs.readFileSync(path.join(root, ...parts), 'utf8').replace(/\r\n/g, '\n');
const memory = read('packages', 'core', 'assets', 'instructions', 'jarvis-actor.memory.instructions.md');
const bullets = memory.split('\n').filter(line => line.startsWith('- '));

const EXISTING = [
    '- Memory first: check `context.md` and the files it references directly before other project sources; open deeper links only when needed; add a qualifying answer that is missing before relying on it later.',
    '- Store only durable facts that would impair work if lost or remain useful for at least two weeks: commitments, watch items, open decisions, non-obvious rationale, lessons/patterns that change future work, constraints, and routing pointers.',
    '- Keep one concise line per entry where possible; replace outdated entries, never append stale history.',
    '- `context.md` roots the graph. Treat roughly 3–5 related items or obscured scanability as a cue to move a topic to `memory/`; use routing files when companion nodes grow numerous, but do not turn the cue into a quota.',
    '- Keep every node reachable from `context.md`. Links may reference documents outside the actor directory (relative links recommended, resolved against the file containing the link).',
    '- When extracting, move rather than copy; replace the parent entry with one descriptive link and verify it. Delete obsolete child files and their links.',
    '- Only the owning actor may modify its own directory; change nothing outside it except under a Contract or on explicit User instruction.',
    '- Actor-Skills: use private `skills/<name>/SKILL.md` or shared `<actors-folder>/skills/<name>/SKILL.md`, indexed under `## Actor-Skills` in `context.md` as the single source (mirroring frontmatter; duplicate names resolved by the link; observed steps only, no secrets; `.github/skills/` for workspace-wide Copilot skills).',
];
const LEARN = '- Learn from outcomes: identify which decision would have produced a better outcome, why, and under which conditions it applies. Preserve actionable insights that improve future decisions, not descriptions of what went wrong.';
const CONSOLIDATE = '- When new learning supersedes or generalizes existing knowledge, consolidate the affected entries into the simplest actionable guidance.';

describe('REQ_ACTOR_MEMORYLEARNING AC-1/AC-2, DES_ACTOR_MEMORYLEARNING AC-1: the memory rule file', () => {
    it('ends with the two rules verbatim, in order, after the eight existing bullets', () => {
        expect(bullets).toEqual([...EXISTING, LEARN, CONSOLIDATE]);
    });

    it('keeps the frontmatter, the title and the eight existing bullets byte-identical and adds nothing else', () => {
        expect(memory.startsWith('---\napplyTo: "**"\n---\n# Actor Memory Discipline\n\n')).toBe(true);
        const body = memory.slice(memory.indexOf('# Actor Memory Discipline'));
        expect(body.trim()).toBe(['# Actor Memory Discipline', '', ...EXISTING, LEARN, CONSOLIDATE].join('\n'));
    });

    it('stays Git-agnostic: the whole file has no git, pull, push or commit word', () => {
        expect(memory).not.toMatch(/\b(git|pull|push|commit)\b/i);
    });

    it('adds no workflow: neither new rule names a tool, a file, a command, a template or a step list', () => {
        for (const rule of [LEARN, CONSOLIDATE]) {
            expect(rule).not.toMatch(/`|\bstep\b|\btemplate\b|\bchecklist\b|\bjarvis_|\bcommit\b|\bpush\b/i);
            expect(rule.split('\n')).toHaveLength(1);
        }
    });
});

describe('REQ_MOD_ACTORRULES AC-9 / DES_ACTOR_MEMORYLEARNING AC-2: the size cap of the three Actor rule files', () => {
    const dir = ['packages', 'core', 'assets', 'instructions'];
    const files = ['kernel', 'memory', 'authoring'].map(n => fs.readFileSync(path.join(root, ...dir, `jarvis-actor.${n}.instructions.md`), 'utf8'));
    const total = Buffer.byteLength(files.join(''));

    it('stays within 5,000 bytes but is no longer below the old cap, so the raise is needed', () => {
        expect(total).toBeLessThanOrEqual(5000);
        expect(total).toBeGreaterThan(4500);
    });

    it('is stated as 5,000 and no longer as 4,500 in the active specifications', () => {
        for (const file of [['docs', 'design', 'spec_mod.rst'], ['docs', 'design', 'spec_actor.rst']]) {
            const text = read(...file);
            expect(text, file.join('/')).toContain('5,000');
        }
        const rules = read('docs', 'design', 'spec_mod.rst');
        const ac7 = rules.slice(rules.indexOf('DES_MOD_ACTORRULES'));
        expect(ac7).not.toMatch(/at most 4,500|<= 4,500|≤ ?4,500/);
        const skills = read('docs', 'design', 'spec_actor.rst');
        expect(skills).not.toMatch(/``<= 4,500``/);
    });

    it('leaves the kernel and authoring files free of the new rules', () => {
        expect(files[0]).not.toContain('Learn from outcomes');
        expect(files[2]).not.toContain('Learn from outcomes');
        expect(files[0] + files[2]).not.toContain('supersedes or generalizes');
    });
});

describe('REQ_ACTOR_MEMORYLEARNING AC-3: delivery and packaging', () => {
    it('ships the file through the unchanged Core asset folder, which the VSIX includes', () => {
        const ignore = fs.readFileSync(path.join(root, 'packages', 'core', '.vscodeignore'), 'utf8');
        expect(ignore).not.toMatch(/^\s*(assets|\*\*\/assets)/m);
        expect(fs.existsSync(path.join(root, 'packages', 'core', 'assets', 'instructions', 'jarvis-actor.memory.instructions.md'))).toBe(true);
    });
});
