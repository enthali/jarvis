# Model Considerations Contract

This Contract follows the [Contract Documents](contract-documents.md) method.
It keeps model recommendations aligned with actor minimum-index requirements
and the current GitHub Copilot offering. Refresh regularly, especially when
the offering changes. This document is the single place for the selection
rules and the current actor-model mapping.

## Definitions

- **Min Index:** Artificial Analysis Intelligence Index required for each
  actor. It is set or changed only by the User. The index is a soft
  qualification band, not a rigid gate or a proof that one model fits every
  task, and it does not ban task-specific escalation; a model without an
  index qualifies only when observed project performance satisfies the role's
  constraints.
- **Index:** recorded headline Artificial Analysis index at highest effort
  (see the
  [leaderboard](https://artificialanalysis.ai/leaderboards/models)). A model
  without an index is ineligible by default; no API key is committed.
- **Offering:** User-selectable GitHub Copilot models and Copilot Credit rates
  per million tokens, read from VS Code's `state.vscdb` (`ItemTable` key
  `chat.cachedLanguageModels.v2`, `metadata.vendor == "copilot"`) by the
  `jarvis.model-costs` skill. Models carrying deprecation warnings
  (`statusIcon.id == "warning"` or deprecation notices), superseded
  generations, and unpriced routing entries (`Auto`) are excluded. Provider
  API dollar prices are never substituted; keep sessions within default
  context where `longContext*Cost` surcharges apply.
- **Cost:** observed per-actor token-mix cost from Contract statistics
  (`.syspilot/stats/*-stat.md`; `Input tokens` is total prompt tokens and
  `Cached` is the `cache_read` share), evaluated with
  `python .github/skills/jarvis.model-costs/scripts/model_costs.py` over all
  eight canonical roles (`Research`, `Architect`, `Project Manager`, `Quality`,
  `Admin`, `Technical Writer`, `Developer`, `Tester`). Resolve missing roles or
  unnamed sessions with `--alias "<raw>=<Role>"` and never conclude a cost
  comparison for a role from missing data. Use list rates and say so when
  statistics are unavailable; Subagents have no tracked profile, so judge them
  from benchmark tier and published rates.

  ```text
  credits = (uncached_input * inputCost
           + cache_read * cacheCost
           + cache_write * effective_cacheWriteCost
           + output * outputCost) / 1,000,000
  ```

  Vendors with `cacheWriteCost == 0` (Google Gemini, Microsoft MAI) report `0`
  `cache_write` and bill all non-cached prompt tokens at `inputCost`; vendors
  with `cacheWriteCost > 0` (Anthropic, OpenAI) bill newly cached prefixes at
  `cacheWriteCost`. `--bucket-mode normalized` (default) prices all non-cached
  prompt tokens at `cacheWriteCost` when positive, otherwise at `inputCost`, so
  vendors compare symmetrically; `--bucket-mode recorded` prices the recorded
  split. When the two modes reverse the rank of close candidates, treat them as
  a near-tie and decide by the role's non-monetary constraints and observed
  cache-write share instead of claiming a strict cost winner.
- **Recommendation:** lowest-cost eligible model per actor that also meets the
  role's non-monetary constraints; higher index on ties. Quality uses a
  different family from Architect, Developer, and Tester, or the User accepts
  the overlap and the acceptance is recorded.
- **Decision:** one Recommendation row per actor for the refresh. The current
  mapping below is updated to match it before the User checks the Goal.
- **Applied:** before/after `model:` values of the git-ignored
  `.github/agents/*.agent.md` files across `@`, `@Lab`, and `@CrewN`
  (an unversioned operational step), set only after the User checks the
  Decision. Subagents are set via `/subagents`. Editing an agent file does not
  switch a running session's model; bindings take effect at the next session
  start.
- **Execution:** the Contract runs in a crew like a Change: Project Manager
  initializes `docs/changes/model-considerations-{date}.md` on
  `feature/model-considerations-{date}` with `Admin@<CrewN>` first; the crew
  and `development` holds, integration, statistics, and closure follow the
  [Change](change.md) definition. The instance adds no rows for them. A change
  to these selection rules runs under [Process Change](process-change.md);
  only the current mapping and Applied records change in a refresh.

### Current mapping (agreed 2026-12-11)

`Admin@CrewN` executes Release Contracts alongside infrastructure and process
work, so there is no separate `Release` actor row. Each Min Index is the lower
bound of the actor's band as agreed with the User; the User confirms any
change.

| Actor | Min Index | Non-monetary constraints | Current model | Rationale |
|---|---|---|---|---|
| **Research** (`@Lab`) | 60 *(open spikes; lower for simple lookups)* | Comfort with open-ended ambiguity, unfamiliar APIs, and uncertain external evidence before a specification exists | `Gemini 4 Neon` | Lowest-cost active model in the frontier `~60+` band, with `0` cache-write surcharge on exploratory cold-cache spikes. |
| **Architect** (`@CrewN`) | 58 *(band `~58–62`)* | Formal specification precision, crisp responsibility boundaries, and ontology consistency across product modules | `Gemini 4 Neon` | Lowest-cost active model in the `~58–62` band on Architect's `~94%`-cached specification profile. |
| **Project Manager** (`@`) | 55 | Responsive interactive turn latency for synchronous User dialogue, readable scoping, and portfolio triage | `Claude Sonnet 5.5` | Meets `~55+` with fast interactive turn latency and lower per-Contract cost than `Gemini 4 Neon` on `~89%`-cached root sessions. |
| **Quality** (`@CrewN`) | 55 *(band `~55–58`)* | Concrete, holistic adversarial review; explicit assessment of vendor-family overlap against reviewed roles | `GPT-6.2 Sol` | Independent from Google `Gemini 4` specification/documentation/admin roles with concrete defect-finding rigor; OpenAI overlap with `Developer`/`Tester` on `GPT-6.1 Terra` explicitly accepted by the User (2026-12-11). |
| **Admin** (`@` and `@CrewN`) | 54 *(band `~54–56`)* | Methodical infrastructure, process/tooling maintenance, and multi-step Release preflight and publication | `Gemini 4 Hydrogen` | Lowest-cost active model in the `~54–56` band on Admin's `~91%`-cached profile, with `0` cache-write surcharge. |
| **Technical Writer** (`@CrewN`) | 54 *(band `~54–56`)* | Clear audience-focused prose and strict fidelity to authoritative product sources without invention | `Gemini 4 Hydrogen` | Lowest-cost active model in the `~54–56` band on Technical Writer's `~92%`-cached profile, with `0` cache-write surcharge. |
| **Developer** (`@CrewN`) | 50 *(band `~50–53`)* | Reliable handoff, tool-protocol, and edit/test discipline across high-context multi-turn implementation runs | `GPT-6.1 Terra` | Lowest-cost benchmarked model meeting reliable protocol and handoff adherence on Developer's `~98%`-cached profile (escalate isolated complex concurrency or stateful bugs when needed). |
| **Tester** (`@CrewN`) | 50 *(band `~50–53`)* | Reliable handoff, tool-protocol, and black-box requirement/acceptance verification discipline | `GPT-6.1 Terra` | Lowest-cost benchmarked model meeting reliable protocol and handoff adherence on Tester's `~96%`-cached profile. |
| *Subagents (`explore` / `task`)* | 35 *(band `~35–40`)* | Fast, predictable instruction adherence on bounded 1–4 turn helper runs within default context | `Claude Haiku 5.5` | No tracked Subagents profile; selected from benchmarked lightweight-tier capability and published Copilot Credit rates (`10` input / `50` output credits per 1M tokens), not a measured per-Contract profile. |

## Template (Part 2)

# Model Considerations Contract: {DATE}

**Status:** proposed | active | review | closed<br>
**Definitions:** `docs/Jarvis Contracts/model-considerations.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Project Manager | Admin | User<br>
**Current blocker:** none | {decision or action currently needed}<br>
**Created:** {DATE}<br>
**Assigned crew:** Crew1 | Crew2 | {CrewN}<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|

## Intent

Keep every actor on the most cost-effective current GitHub Copilot option that
meets its Min Index. Refresh regularly, especially when the offering changes.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Decision:** every actor has the eligible lowest-cost Recommendation with index and prices. | Admin | Each model meets Min Index and cost rules; Quality uses a different family or the User's acceptance is recorded; the current mapping in the Definitions matches `### Decision`. | User | open |
| **Agent files:** every `<actor>.agent.md` holds its Decision model and Applied records each edit; Subagents are set via `/subagents`. | Admin | Each `model:` line matches Applied and Decision. | User | open |

## Records

### Decision

| Actor | Model | Index | Input | Output | Cache read | Cache write | Notes |
|---|---|---:|---:|---:|---:|---:|---|

### Applied

| Agent file | Before | After |
|---|---|---|
