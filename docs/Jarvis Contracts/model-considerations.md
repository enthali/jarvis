# Model Considerations Contract

This Contract follows the [Contract Documents](contract-documents.md) method.
It keeps model recommendations aligned with actor minimum-index requirements
and the current GitHub Copilot offering. Refresh regularly, especially when
the offering changes. It replaces the former use of a Process Change for the
actor-model mapping; its selection rules and current mapping live in
[Model Considerations](../model-considerations.md).

## Definitions

- **Min Index:** Artificial Analysis Intelligence Index required for each
  actor, taken as the lower bound of the actor's `Intelligence Range` in
  `docs/model-considerations.md`. It is set or changed only by the User.
- **Index:** recorded headline Artificial Analysis index at highest effort.
  A model without an index is ineligible; no API key is committed.
- **Offering:** User-selectable GitHub Copilot models and Copilot Credit rates
  per million tokens, read from VS Code's `state.vscdb` by the
  `jarvis.model-costs` skill; deprecated, superseded, and unpriced entries
  (`Auto`) are excluded. Provider API dollar prices are never substituted.
- **Cost:** observed per-role token-mix cost from Contract statistics
  (`.syspilot/stats/*-stat.md`), evaluated with
  `.github/skills/jarvis.model-costs/` over all eight canonical roles (resolve
  missing or unnamed sessions with `--alias`), comparing `normalized` and
  `recorded` bucket modes whenever candidates are close; use list rates when
  statistics are unavailable and say so.
- **Recommendation:** lowest-cost eligible model per actor, higher index on
  ties and decided by the role's non-monetary constraints on near-ties.
  Quality uses a different family from Architect, Developer, and Tester, or
  the User accepts the overlap and the acceptance is recorded.
- **Decision:** one Recommendation row per actor for the refresh.
- **Applied:** before/after `model:` values of the git-ignored
  `.github/agents/*.agent.md` files across `@`, `@Lab`, and `@CrewN`, set only
  after the User checks the Decision; running sessions keep their model until
  the next session start.
- **Execution:** the Contract runs like a [Process Change](process-change.md)
  because it edits the versioned `docs/model-considerations.md`: instance
  `docs/changes/model-considerations-{date}.md`, branch
  `feature/model-considerations-{date}` in a crew, `Admin@<CrewN>` as Owner,
  integration and closure by `Project Manager@` under the Change definition.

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

## Resources

| Resource | Held by | Status |
|---|---|---|
| {CrewN} | Project Manager@ | held / released |
| `development` | Project Manager@ | not held / held at closure / released |

## Intent

Keep every actor on the most cost-effective current GitHub Copilot option that
meets its Min Index. Refresh regularly, especially when the offering changes.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Decision:** every actor has the eligible lowest-cost Recommendation with index and prices. | Admin | Each model meets Min Index and cost rules; Quality uses a different family or the User's acceptance is recorded; `docs/model-considerations.md` current mapping matches `### Decision`. | User | open |
| **Agent files:** every `<actor>.agent.md` holds its Decision model and Applied records each edit; Subagents are set via `/subagents`. | Admin | Each `model:` line matches Applied and Decision. | User | open |
| **Integration & Closure** | Project Manager | The guide update is squash-integrated, statistics recorded, and locks released. | — | open |

## Records

### Decision

| Actor | Model | Index | Input | Output | Cache read | Cache write | Notes |
|---|---|---:|---:|---:|---:|---:|---|

### Applied

| Agent file | Before | After |
|---|---|---|
