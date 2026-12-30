# Change Contract: k199-pim-attachment-test-and-vitest-defaults

**Status:** active<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Architect@Crew3<br>
**Current blocker:** none<br>
**Created:** 2026-12-30<br>
**Assigned crew:** Crew3<br>
**Branch:** feature/k199-pim-attachment-test-and-vitest-defaults<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-30T20:08Z | Project Manager | Architect@Crew3 | User released Intent & Release (approved via ask_user, Operation Mode autonomous). Run Architecture & Specification for K199 + vitest.config.ts defaults. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew3 | Project Manager | held |
| `development` | Project Manager | not held |

## Intent

**Intent:** Bundle two small test-hygiene items (Backlog **K199** + Retro #10 `vitest.config.ts` defaults): (1) diagnose and fix the single PIM attachment boundary test failure observed under a fresh `npm ci --no-audit --no-fund` lockfile install (Vitest `4.1.12`) during `ontology-step1-vc-specializes` review (base `b7b27359` and branch `693852fd` both had 2,312 passed, 3 skipped, 1 failed; existing Crew2 install on Vitest `4.1.7` passed 2,313); (2) evaluate and set sensible `testTimeout` / `maxWorkers` defaults in `vitest.config.ts` (Retro #10 proposal) so full-suite runs do not need ad-hoc CLI flags (`--testTimeout=120000 --maxWorkers=2`). Keep product behavior unchanged unless the PIM failure proves a real product bug.<br>
**Oracle:** From a fresh lockfile install, `npm test` (with no ad-hoc timeout/worker overrides) passes completely with 0 failures; `vitest.config.ts` documents/sets the agreed defaults if warranted; no unrelated changes.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ d3956196 |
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
