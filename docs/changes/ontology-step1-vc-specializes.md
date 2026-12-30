# Change Contract: ontology-step1-vc-specializes

**Status:** active<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Architect@Crew2<br>
**Current blocker:** none<br>
**Created:** 2026-12-30<br>
**Assigned crew:** Crew2<br>
**Branch:** feature/ontology-step1-vc-specializes<br>
**Operation Mode:** user-guided<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-30T15:52Z | Project Manager | Architect@Crew2 | User released Intent & Release (approved via ask_user, Operation Mode user-guided). Run Architecture & Specification for Ontology Step 1 (`vc`, `verifies`, `specializes`; no `adr`, no failing legacy warnings). |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew2 | Project Manager | held |
| `development` | Project Manager | not held |

## Intent

**Intent:** Execute Step 1 of the 2-step Jarvis Ontology update ahead of the sequential `0.46.0` spec rewrite (User decision 2026-12-30): extend `docs/Jarvis Ontology/ontology.toml` and `docs/Jarvis Ontology/ontology.md` with Verification Criterion (`vc`, prefix `VC_`), link `verifies` (`vc -> req` or `design`), and link `specializes` (`req -> req`), plus matching endpoint schemas and `[[syspilot.diagram_edges]]`. Keep `design` (`DES_`) as optional/sparse (no `adr` Need type; `design` covers that role when needed). Do **not** enable failing mandatory-link warnings for legacy Needs (`req_lacks_incoming_verifies`, `story_lacks_incoming_validates`) in Step 1 so the 620 existing Needs remain green; Step 2 enables strict warnings after the area-by-area spec rewrite. Do not rewrite existing spec files or change product code in this Contract.<br>
**Oracle:** `docs/Jarvis Ontology/ontology.toml` and `ontology.md` declare `vc` (`VC_`), `verifies`, and `specializes` with coherent endpoint schemas (without `adr`, without breaking legacy Needs); strict Sphinx-Needs build passes cleanly with zero new warnings; `Design` remains documented as optional/sparse.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ d90517aa |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | open / n/a (reason) |
| **Design Review** | Developer | One round before `Implementation` (independent of `Infrastructure Impact`, sequential under single-writer `Current responsibility`): `### Design Review` records up to 3 simpler alternatives (or one row reading `"none"` when none are proposed) with what each drops, and Architect records accept/reject decisions with reasons. `n/a (reason)` is reserved for skipping the Goal itself. Exception: checked by Architect rather than Quality. | Architect | open / n/a (reason) |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | open / n/a (reason) |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | open / n/a (reason) |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | open / n/a (reason) |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | open / n/a (reason) |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | open |

## Records

### Impact

Impact query: {start IDs; direction; depth}

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
