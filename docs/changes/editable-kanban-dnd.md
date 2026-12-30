# Change Contract: editable-kanban-dnd

**Status:** active<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Architect@Crew2<br>
**Current blocker:** none<br>
**Created:** 2026-12-30<br>
**Assigned crew:** Crew2<br>
**Branch:** feature/editable-kanban-dnd<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-30T20:08Z | Project Manager | Architect@Crew2 | User released Intent & Release (approved via ask_user, widened scope to consider broader drag-and-drop e.g. swimlanes when filtered). Architecture & Specification runs user-guided; downstream Goals run autonomous. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew2 | Project Manager | held |
| `development` | Project Manager | not held |

## Intent

**Intent:** Turn the currently read-only Jarvis Kanban board webview into an editable Kanban board including drag-and-drop (not limited to columns — e.g. also across swimlanes when a filter/grouping is active, exact scope to be agreed with the User), backed by `REQ_ENG_OPTIMISTIC` (Backlog **K187**: hash/`expectedVersion`/`staleRef` optimistic concurrency guard, already implemented in Calendar K186 and Mail Reply K163). **Operation mode split (User decision 2026-12-30):** `Architecture & Specification` runs **user-guided** so Architect@Crew2 and the User align and settle the exact scope, UX, and concurrency contract first; downstream Goals proceed **autonomous** once the scope is agreed.<br>
**Oracle:** Settled editable-Kanban scope (including drag-and-drop and `REQ_ENG_OPTIMISTIC` stale-write protection) is specified, implemented, documented, and verified (automated tests + conflict/stale-ref edge cases) with strict docs and full-suite checks green.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 6c3994a5 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. **(user-guided with User)** | Quality | open / n/a (reason) |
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
