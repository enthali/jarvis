---
name: jarvis-actor-building-actor-skills
description: Create, refine, or cold-test a private Actor skill under <actor>/skills/<name>/SKILL.md, a shared Actor skill under <actors-folder>/skills/<name>/SKILL.md, or a workspace-wide Copilot skill under .github/skills/<name>/SKILL.md. Use when an Actor and User need a repeatable workflow.
---

# Building Actor Skills

Use this procedure with the owning Actor to record a standard Copilot skill.
Only the owning Actor may modify its own directory. Change shared skills or
other files outside it only under a Contract or on explicit User instruction.

## Skill tiers

- **Private Actor-Skill**: `<actor>/skills/<name>/SKILL.md`. Index it under
  `## Actor-Skills` in the owning Actor's `context.md` as
  `skills/<name>/SKILL.md`; it is discovered only through that index.
- **Shared Actor-Skill**: `<actors-folder>/skills/<name>/SKILL.md`; each using Actor
  indexes it under `## Actor-Skills` in its `context.md`. It is discovered
  only through that index, not auto-discovered into `<available_skills>`.
  From a root Actor use `../skills/<name>/SKILL.md`; from a worktree Actor use
  `../../skills/<name>/SKILL.md`.
- **Workspace-wide Copilot skill**: `.github/skills/<name>/SKILL.md`; no
  `context.md` index is required. Copilot auto-discovers it into
  `<available_skills>` for every chat in the workspace.

## Walk through the work first

1. Agree with the User which of the three tiers to target before creating or
   editing `SKILL.md`.
2. Agree the recurring workflow and one concrete example task with the User.
3. Perform the example step by step with the User. Ask when a step, decision,
   branch, or permission is unknown.
4. Record only observed prerequisites, inputs, outputs, URLs, sign-in paths, UI
   labels, commands, output locations, failures, and fallbacks.
5. Never guess, invent a missing step, or store credentials, session tokens, or
   personalized sign-in URLs. Mark every untested branch explicitly as untested.
6. Define one observable success criterion that can prove completion without
   interpreting a plausible but unverified outcome.

## Write the skill and index Actor-Skills

Create or update `SKILL.md` at the agreed tier's path. Use standard Copilot
skill frontmatter and optional sibling folders such as `scripts/` or `references/`:

```markdown
---
name: <name>
description: <what the skill does and when to invoke it>
---

# <Title>

## Prerequisites
## Inputs and outputs
## Procedure
## Failures and fallbacks
## Success criterion
```

Keep the procedure action-oriented. Include exact observed details only, and
label any branch not exercised during the walkthrough as untested.

For a private or shared Actor-Skill, after the file exists, verify that it
resolves, then add exactly one concise line to `## Actor-Skills` in the using
Actor's own `context.md`:

```markdown
- [<name>](skills/<name>/SKILL.md) — <the frontmatter description>
```

Mirror frontmatter `name` and `description`; do not add the index line before
the skill file exists. For a shared skill, use `../skills/<name>/SKILL.md`
from a root Actor's `context.md` or `../../skills/<name>/SKILL.md` from a
worktree Actor's `context.md`. Relative links are recommended and resolved
against the file containing the link. The index is the single source for the
Actor's private and shared skills; if they have duplicate names, the index
link selects the target.

A workspace-wide skill does not require a `context.md` index entry.

## Optional cold test

A cold test is optional and requires explicit User agreement to both the test
and the real example task.

Give a fresh subagent only `SKILL.md` and the agreed task. Do not provide
walkthrough notes, conversation history, hidden hints, or coaching.

Report exactly one outcome:

- `skipped` — the User did not agree to the test, or the test was not run.
- `blocked` — required tools, permissions, data, or environment are unavailable.
- `failed` — the subagent completed the run but did not meet the stated success criterion.
- `passed` — the success criterion was met without coaching.

If the procedure has a gap, fix `SKILL.md`, then repeat with another fresh
subagent. A rerun by the same coached agent is not a cold test.

## Commit and share deliberately

Commit a private or shared Actor-Skill and its `context.md` index change
together when the Actor memory directory is tracked. Never include secrets or
User-specific session data.

All three tiers use the same `<name>/SKILL.md` plus YAML-frontmatter format.
To migrate, copy or move the folder and have each affected owning Actor update
its `## Actor-Skills` index line when entering or leaving a `context.md`-indexed tier.
