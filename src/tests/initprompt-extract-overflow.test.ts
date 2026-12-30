/**
 * Unit tests for DES_ACTOR_INITPROMPT / REQ_ACTOR_INITPROMPT (K200).
 *
 * TC-1: Short default preserves identity and memory path and omits duplicated memory bullets
 * TC-2: Actor-Skills self-alignment and read-in-full instruction
 * TC-3: No per-kind branching — identical default across kinds
 * TC-4: Custom-template override path unbroken
 * TC-5: package.json default equals DEFAULT_INIT_PROMPT verbatim
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'fs';
import * as path from 'path';
import { DEFAULT_INIT_PROMPT } from '@engine/sessions/actorStartupPrompt';

const coreSrcDir = path.resolve(__dirname, '..', '..', 'packages', 'core', 'src');
const injectPromptSrc = fs.readFileSync(
    path.join(coreSrcDir, 'engine', 'sessions', 'actorStartupPrompt.ts'), 'utf-8');
const extensionSrc = fs.readFileSync(path.join(coreSrcDir, 'extension.ts'), 'utf-8');
const packageJson = JSON.parse(fs.readFileSync(path.join(coreSrcDir, '..', 'package.json'), 'utf-8'));

const READ_IN_FULL_LINE = 'Before acting, read a matching linked `SKILL.md` in full — never rely on the index summary alone.';
const STRUCTURE_LINE = 'Store only long-lived items under Decision / Finding / Next.';

const REMOVED_MEMORY_BULLETS = [
    'Keep it minimal and action-oriented:',
    'One concise line per bullet. Prune aggressively.',
    'Replace outdated bullets — never append logs.',
    'Never store retries, raw tool output, or transient chatter.',
    'Before writing, ask: "Will this still matter in 2 weeks?" If no, skip.',
    'When a topic grows past ~5 bullets, move it to a dedicated file beside `context.md`',
];

const initPromptSetting = packageJson.contributes.configuration
    .find((section: { properties?: Record<string, unknown> }) => section.properties?.['jarvis.agentSession.initPromptTemplate'])
    ?.properties['jarvis.agentSession.initPromptTemplate'];
const packageDefault: string = initPromptSetting.default;

describe('TC-1: Short default preserves identity/path and omits duplicated memory bullets', () => {
    it('keeps ${name} identity and ${contextPath} inline code span with read-now instruction', () => {
        expect(DEFAULT_INIT_PROMPT).toContain('You are the Actor "${name}".');
        expect(DEFAULT_INIT_PROMPT).toContain('Use only `${contextPath}` as your persistent memory. Read it now.');
    });

    it('preserves the non-duplicated Decision / Finding / Next structure line', () => {
        expect(DEFAULT_INIT_PROMPT).toContain(STRUCTURE_LINE);
    });

    it('omits all 5 memory-discipline bullets duplicated in jarvis-actor.memory.instructions.md', () => {
        for (const oldText of REMOVED_MEMORY_BULLETS) {
            expect(DEFAULT_INIT_PROMPT, oldText).not.toContain(oldText);
        }
    });
});

describe('TC-2: Actor-Skills self-alignment and read-in-full instruction', () => {
    it('asks existing Actors to ensure ## Actor-Skills near the top (creating if missing) with the exact line', () => {
        expect(DEFAULT_INIT_PROMPT).toContain('`## Actor-Skills`');
        expect(DEFAULT_INIT_PROMPT).toContain('create one if missing');
        expect(DEFAULT_INIT_PROMPT).toContain('immediately under the heading and before any skill descriptions');
        expect(DEFAULT_INIT_PROMPT).toContain(READ_IN_FULL_LINE);
    });

    it('instructs preserving all existing skill links without losing or duplicating entries', () => {
        expect(DEFAULT_INIT_PROMPT).toContain('Preserve all existing skill links without losing or duplicating entries.');
    });
});

describe('TC-3: No per-kind branching — identical default across kinds', () => {
    it('actorStartupPrompt.ts has exactly one DEFAULT_INIT_PROMPT with one read-in-full line', () => {
        const matches = injectPromptSrc.match(/Before acting, read a matching linked/g) || [];
        expect(matches.length).toBe(1);
    });

    it('package.json default does not mention specific entity kinds', () => {
        expect(packageDefault).not.toMatch(/\bif\b.*\bkind\b/);
        expect(packageDefault).not.toContain('project:');
        expect(packageDefault).not.toContain('event:');
        expect(packageDefault).not.toContain('session:');
    });
});

describe('TC-4: Custom-template override path unbroken', () => {
    it('extension.ts checks rawTemplate.trim() before falling back to DEFAULT_INIT_PROMPT', () => {
        const pattern = /rawTemplate\.trim\(\)\s*\?\s*rawTemplate\s*:\s*DEFAULT_INIT_PROMPT/;
        const matches = extensionSrc.match(pattern);
        expect(matches).not.toBeNull();
        expect(matches!.length).toBeGreaterThanOrEqual(1);
    });

    it('package.json setting has type string and allows empty override', () => {
        expect(initPromptSetting.type).toBe('string');
        expect(initPromptSetting.description).toContain('Leave empty');
    });
});

describe('TC-5: package.json default is pinned to DEFAULT_INIT_PROMPT (DES_ACTOR_INITPROMPT)', () => {
    it('packageDefault equals the DEFAULT_INIT_PROMPT constant verbatim', () => {
        expect(packageDefault).toBe(DEFAULT_INIT_PROMPT);
    });
});
