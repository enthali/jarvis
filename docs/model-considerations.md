# Model Considerations

**Owner:** Admin<br>
**Mapping agreed:** 2026-12-11

Choose an actor's model from durable role criteria and observed workload costs
rather than leaderboard rank alone or static price tables. This guide defines
the selection rules for Jarvis actors and records the current User-agreed
starting mapping; it is neither a proof that one model fits every task nor a
ban on task-specific escalation.

`Admin` owns this document and updates it on demand under
[Model Considerations](Jarvis%20Contracts/model-considerations.md); a change to
the selection rules themselves runs under
[Process Change](Jarvis%20Contracts/process-change.md). Because `.github/agents/*`
is git-ignored (`.gitignore`), updating the `model:` lines across `@`, `@Lab`,
and `@CrewN` is an unversioned operational step recorded in the Contract's
`Applied` records: `Admin@` applies the matching `model:` lines only after the
User checks the `Decision` Goal for the changed mapping in
`docs/model-considerations.md`. Editing this document or an agent file does not
switch a running session's model; updated bindings take effect on the next
session start.

## Selection Rules

1. **Intelligence Range (soft floor / band):** Each role declares the reasoning
   band its work requires, referenced against the
   [Artificial Analysis Intelligence Index](https://artificialanalysis.ai/leaderboards/models)
   across tested effort levels. Treat the band as a soft qualification range for
   comparing candidates rather than a rigid gate; unbenchmarked models qualify
   only when observed project performance satisfies the role's constraints.
   Exclude models carrying deprecation warnings (`statusIcon.id == "warning"` or
   deprecation notices in VS Code metadata), superseded generations, and
   unpriced routing entries (`Auto`).
2. **Non-monetary role constraints:** Filter candidates by operational
   properties that lower token cost cannot replace:
   - **Project Manager:** responsive interactive turn latency for synchronous
     User dialogue, readable scoping, and portfolio coordination.
   - **Quality:** concrete, independent defect-finding style and explicit
     evaluation of vendor-family diversity relative to reviewed roles (recording
     User acceptance whenever Quality shares a vendor family with reviewed
     roles).
   - **Developer, Tester, and bounded subagents:** reliable handoff,
     tool-protocol, and schema adherence across sustained multi-step execution
     and black-box verification runs.
   - **Technical Writer:** clear expository prose and strict factual fidelity to
     authoritative source owners without invention.
   - **Context discipline:** keep sessions within default context where
     `longContext*Cost` surcharges apply in VS Code model metadata.
3. **Economy rule (multi-Contract actor token profile + live Copilot rates):**
   Among active models that meet a role's Intelligence Range and non-monetary
   constraints, pick the **lowest-cost model evaluated against that actor's
   average per-Contract token profile** across `.syspilot/stats/*-stat.md`,
   combined with live **Copilot Credit** rates read-only from VS Code's
   `state.vscdb` (`ItemTable` key `chat.cachedLanguageModels.v2`,
   `metadata.vendor == "copilot"` — never provider API dollar prices):

   ```text
   credits = (uncached_input * inputCost
            + cache_read * cacheCost
            + cache_write * effective_cacheWriteCost
            + output * outputCost) / 1,000,000
   ```

   In `.syspilot/stats/*-stat.md`, `Input tokens` is total prompt tokens
   (`uncached_input + cache_read + cache_write`) and `Cached` is the
   `cache_read` share. Vendors that do not charge for cache writes
   (`cacheWriteCost == 0`, such as Google Gemini and Microsoft MAI) report `0`
   `cache_write` tokens and bill all non-cached prompt tokens
   (`Input tokens - cache_read`) at `inputCost` (`0` cache-write surcharge over
   `inputCost`, not free prompt tokens). Vendors that charge for cache writes
   (`cacheWriteCost > 0`, such as Anthropic and OpenAI) classify newly cached
   prompt prefixes (`~96–100%` of non-cached prompt tokens in multi-turn actor
   sessions) as `cache_write` at `cacheWriteCost`.

   To compare vendors symmetrically without penalizing `cacheWriteCost > 0`
   models on histories recorded on `cacheWriteCost == 0` models,
   `model_costs.py` defaults to `--bucket-mode normalized`, which prices all
   non-cached prompt tokens (`Input tokens - cache_read`) at `cacheWriteCost`
   when `cacheWriteCost > 0` and at `inputCost` when `cacheWriteCost == 0`.
   Use `--bucket-mode recorded` to price the recorded `uncached_input` and
   `cache_write` split directly under the formula above. Whenever two
   candidates are close enough that `--bucket-mode normalized` and
   `--bucket-mode recorded` reverse their rank, treat them as a near-tie and
   decide by the role's non-monetary constraints and observed cache-write share
   rather than claiming a strict cost winner. Use the
   `.github/skills/jarvis.model-costs/` skill to evaluate candidate models
   consistently across vendors without storing static price tables here.

## Role Requirements and Current Mapping

`Admin@CrewN` executes Release Contracts alongside infrastructure and process
work, so there is no separate `Release` actor row.

| Actor | Intelligence Range | Non-Monetary Constraints | Current Model (2026-12-11) | Selection Rationale |
|---|---|---|---|---|
| **Research** (`@Lab`) | `~60+` *(open spikes; lower for simple lookups)* | Comfort with open-ended ambiguity, unfamiliar APIs, and uncertain external evidence before a specification exists | `Gemini 4 Neon` | Lowest-cost active model in the frontier `~60+` band, with `0` cache-write surcharge on exploratory cold-cache spikes. |
| **Architect** (`@CrewN`) | `~58–62` | Formal specification precision, crisp responsibility boundaries, and ontology consistency across product modules | `Gemini 4 Neon` | Lowest-cost active model in the `~58–62` reasoning band on Architect's `~94%`-cached specification profile. |
| **Project Manager** (`@`) | `~55+` | Responsive interactive turn latency for synchronous User dialogue, scoping, and portfolio triage | `Claude Sonnet 5.5` | Meets `~55+` with fast interactive turn latency and lower per-Contract cost than `Gemini 4 Neon` on `~89%`-cached root sessions. |
| **Quality** (`@CrewN`) | `~55–58` | Concrete, holistic adversarial review; explicit assessment of vendor-family overlap against reviewed roles | `GPT-6.2 Sol` | Independent from Google `Gemini 4` specification/documentation/admin roles with concrete defect-finding rigor; OpenAI overlap with `Developer`/`Tester` on `GPT-6.1 Terra` explicitly accepted by the User (2026-12-11). |
| **Admin** (`@` and `@CrewN`) | `~54–56` | Methodical infrastructure, process/tooling maintenance, and multi-step Release preflight and publication | `Gemini 4 Hydrogen` | Lowest-cost active model in the `~54–56` band on Admin's `~91%`-cached profile, with `0` cache-write surcharge. |
| **Technical Writer** (`@CrewN`) | `~54–56` | Clear audience-focused prose and strict fidelity to authoritative product sources without invention | `Gemini 4 Hydrogen` | Lowest-cost active model in the `~54–56` band on Technical Writer's `~92%`-cached profile, with `0` cache-write surcharge. |
| **Developer** (`@CrewN`) | `~50–53` | Reliable handoff, tool-protocol, and edit/test discipline across high-context multi-turn implementation runs | `GPT-6.1 Terra` | Lowest-cost benchmarked model meeting reliable protocol and handoff adherence on Developer's `~98%`-cached profile (escalate isolated complex concurrency or stateful bugs when needed). |
| **Tester** (`@CrewN`) | `~50–53` | Reliable handoff, tool-protocol, and black-box requirement/acceptance verification discipline | `GPT-6.1 Terra` | Lowest-cost benchmarked model meeting reliable protocol and handoff adherence on Tester's `~96%`-cached profile. |
| *Subagents (`explore` / `task`)* | `~35–40` | Fast, predictable instruction adherence on bounded 1–4 turn helper runs within default context | `Claude Haiku 5.5` | `.syspilot/stats/` does not track a separate Subagents profile; selected from benchmarked lightweight-tier capability and published Copilot Credit rates (`Claude Haiku 5.5` at `10` input / `50` output credits per 1M tokens), not a measured per-Contract profile (keep within default context to avoid long-context surcharges). |

## Updating the Mapping Under a Model Considerations Contract

1. **Evaluate live rates and multi-Contract profiles on demand:** Run
   `python .github/skills/jarvis.model-costs/scripts/model_costs.py`
   (`jarvis.model-costs` skill) to aggregate per-role token profiles from
   `.syspilot/stats/*-stat.md` against live `state.vscdb` Copilot Credit rates.
   Verify that all eight canonical Jarvis roles (`Research`, `Architect`,
   `Project Manager`, `Quality`, `Admin`, `Technical Writer`, `Developer`,
   `Tester`) are covered in the output: if the report lists any missing
   canonical roles or unmapped `(unnamed ...)` sessions, resolve the confirmed
   actor alias via `--alias "<raw>=<Role>"` (for example,
   `python .github/skills/jarvis.model-costs/scripts/model_costs.py --alias "(unnamed 535818df)=Project Manager"`)
   and never conclude a cost comparison for a role from missing data. When two
   candidates are close, also compare `--bucket-mode recorded` against default
   `--bucket-mode normalized`, and check current benchmark bands and
   retirement notices on
   [Artificial Analysis](https://artificialanalysis.ai/leaderboards/models). If
   `state.vscdb` or cost metadata cannot be read, report what is missing and
   never substitute provider API dollar prices for Copilot Credits.
2. **Propose and review under a Model Considerations Contract:** Route any
   change to this document or the actor-model mapping through
   [Model Considerations](Jarvis%20Contracts/model-considerations.md), recording
   how candidate models compare against each affected role's Intelligence Range
   (its lower bound is the role's Min Index),
   non-monetary constraints (including Quality vendor-diversity implications),
   and multi-Contract workload cost (or benchmark/rate judgment where no
   measured profile exists, such as Subagents), followed by the User's check of
   the `Decision` Goal.
3. **Apply unversioned `.github/agents/*.agent.md` updates after the User checks
   the Decision:**
   Only after the User checks the `Decision` Goal, `Admin@` applies the
   matching `model:` lines to the
   git-ignored `.github/agents/*.agent.md` files across `@`, `@Lab`, and
   `@CrewN` as an operational step using the
   environment's exact Copilot model completions (see
   [Custom agent model preferences](https://code.visualstudio.com/docs/agents/reference/custom-agent-file-reference#_model-preferences)),
   and records each edit in the Contract's `Applied` records. Running sessions
   keep their existing model until a new session starts.
