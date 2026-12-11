---
applyTo: "**"
---
# Actor Context Sync (`actor-context` repo)

These rules apply **only** to the external `actor-context` Git repository (actor memory `context.md`, `memory/`, `skills/`, and Kanban boards) and override the generic `Never push unless instructed.` rule in `jarvis-actor.memory.instructions.md` for that repository. They do **not** change push rules for product repositories.

- **Before reading or editing** your files in `actor-context`, run `git pull --no-rebase` on `main`.
- **Stage and commit only your own actor directory** (never `git add -A` or another actor's uncommitted files).
- **Push immediately after committing** (`git push`). If rejected because another machine pushed in the meantime, run `git pull --no-rebase` and `git push` again; resolve conflicts only within your own actor directory and escalate if an external file conflicts.
