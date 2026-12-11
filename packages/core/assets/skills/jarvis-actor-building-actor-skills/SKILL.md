---
name: jarvis-actor-building-actor-skills
description: Create, refine, or cold-test an Actor-private skill under <actor>/skills/<name>/SKILL.md. Use when an Actor needs a repeatable role-specific workflow captured in its own memory.
---

# Building Actor Skills

Use this procedure only with the owning Actor. It records a private, standard
Copilot skill without changing shared product behavior.

## Walk through the work first

1. Agree the recurring workflow and one concrete example task with the User.
2. Perform the example step by step with the User. Ask when a step, decision,
   branch, or permission is unknown.
3. Record only observed prerequisites, inputs, outputs, URLs, sign-in paths, UI
   labels, commands, output locations, failures, and fallbacks.
4. Never guess, invent a missing step, or store credentials, session tokens, or
   personalized sign-in URLs. Mark every untested branch explicitly as untested.
5. Define one observable success criterion that can prove completion without
   interpreting a plausible but unverified outcome.

## Write the private skill

Create `<actor>/skills/<name>/SKILL.md`. Use standard Copilot skill frontmatter
and optional sibling folders such as `scripts/` or `references/`:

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

After the file exists, verify that it resolves, then add exactly one concise
line to `## Actor-Skills` in the owning Actor's `context.md`:

```markdown
- [<name>](skills/<name>/SKILL.md) — <the frontmatter description>
```

Mirror frontmatter `name` and `description`; do not add the index line before
the skill file exists. Only the owning Actor may edit its Actor directory.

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

Commit the skill and `context.md` index change together when the Actor memory
directory is tracked. Never include secrets or User-specific session data.

Keep shared multi-Actor capabilities under `.github/skills/`. Because private
and shared skills use the same `<name>/SKILL.md` plus YAML-frontmatter format,
migration is folder-only plus one index update: copy or move the directory, then
add the private `## Actor-Skills` line or remove it for a shared skill.
