---
name: jarvis.model-costs
description: >
  Aggregates per-role average token profiles across .syspilot/stats/*-stat.md,
  reads live Copilot credit rates read-only from VS Code's state.vscdb, and
  outputs per-role model cost comparisons (including relative cost multipliers
  such as Neon vs. Sonnet). USE FOR: evaluating or updating actor model
  assignments under the Model Considerations Contract (docs/Jarvis Contracts/model-considerations.md).
---

# Jarvis Model Cost Evaluation

Run from the repository or any active crew worktree, passing `--alias` for any
confirmed unnamed root session so all eight canonical Jarvis roles are covered:

```bash
python .github/skills/jarvis.model-costs/scripts/model_costs.py --alias "(unnamed 535818df)=Project Manager"
```

Common options:

```bash
# Run without alias to inspect unmapped unnamed sessions and missing canonical roles
python .github/skills/jarvis.model-costs/scripts/model_costs.py

# Filter to specific roles, compare recorded split vs normalized, or switch baseline
python .github/skills/jarvis.model-costs/scripts/model_costs.py --role Architect --role Admin --bucket-mode recorded --baseline "Claude Sonnet 5.5"

# Emit machine-readable JSON or pass explicit paths
python .github/skills/jarvis.model-costs/scripts/model_costs.py --stats-dir .syspilot/stats --vscdb <path-to-state.vscdb> --format json
```

## Inputs

- **Historical actor token profiles (`.syspilot/stats/*-stat.md`):** Defaults to
  `.syspilot/stats` in the current checkout, falling back automatically to the
  parent repository's `.syspilot/stats` via `git rev-parse --git-common-dir`
  when invoked inside a Git worktree. Aggregates `<Role>` and `<Role>@<worktree>`
  rows per Contract into each canonical Jarvis role (`Research`, `Architect`,
  `Admin`, `Project Manager`, `Quality`, `Technical Writer`, `Developer`,
  `Tester`) and averages total `Input tokens`, reconstructed `cache_read`,
  `uncached_input`, `cache_write`, and `Output tokens` across the Contracts in
  which that role participated.
- **Live Copilot Credit rates (`state.vscdb`):** Opens VS Code's global storage
  SQLite database strictly **read-only** (`?mode=ro`) and reads `ItemTable` key
  `chat.cachedLanguageModels.v2` filtered to `metadata.vendor == "copilot"`,
  `isUserSelectable == true`, and numeric `inputCost`/`outputCost`. Excludes
  warning-flagged/deprecating models (`statusIcon.id == "warning"` or
  `"deprecation"` in `tooltip`) unless `--include-warnings` is passed.

## Cost Model

- **Normalized mode (`--bucket-mode normalized`, default):** Compares candidate
  models symmetrically across vendors by assuming all non-cached prompt tokens
  (`Input tokens - cache_read`) are billed at `cacheWriteCost` when
  `cacheWriteCost > 0` (such as Anthropic and OpenAI, whose multi-turn actor
  sessions classify `~96-100%` of non-cached prompt tokens as cache writes) and
  at `inputCost` when `cacheWriteCost == 0` (such as Google Gemini and Microsoft
  MAI, which report `0` `cache_write` tokens and charge `0` cache-write
  surcharge over `inputCost`, not free prompt tokens). When two candidates are
  close enough that `--bucket-mode normalized` and `--bucket-mode recorded`
  reverse their ranking, treat them as a near-tie and decide by non-monetary
  constraints and observed cache-write share.
- **Recorded mode (`--bucket-mode recorded`):** Uses the recorded
  `uncached_input` and `cache_write` split from `.syspilot/stats/*-stat.md`
  directly (pricing `uncached_input` at `inputCost` and `cache_write` at
  `cacheWriteCost`, or `inputCost` when `cacheWriteCost == 0`).
- **Role coverage:** When run without `--role`, the report lists any missing
  canonical roles (`missing_roles` in JSON) and unmapped `(unnamed ...)`
  sessions so missing coverage is never silent. `Subagents` (`explore` / `task`)
  are not tracked as a separate actor row in `.syspilot/stats/`.

## Failure Behavior

Exits non-zero without fabricating prices when `state.vscdb` or
`chat.cachedLanguageModels.v2` cannot be read, no active priced Copilot models
are present, `--stats-dir` contains no `*-stat.md` files, or no matching role
rows are found.
