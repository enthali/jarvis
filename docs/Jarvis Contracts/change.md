# Change Process

Use this process for every modification to versioned source code, product specifications/Needs, tests, packaging/CI workflows, or user-facing documentation of the Jarvis repository, including mixed changes that combine those artifacts with process documents. Process-document-only work (`docs/Jarvis Contracts/`, `docs/Jarvis Actors/`, `docs/model-considerations.md`, `.github/instructions/`, `.github/skills/`, `.syspilot/project.toml`, with no product source code, product specifications/Needs, tests, packaging/CI workflows, or user-facing documentation) runs under [Process Change](process-change.md). Each modification needs a durable, checkable agreement about intent, owned artifacts, evidence, and closure. The Project Manager owns this process and runs it.

This process applies the [Contract Documents](contract-documents.md) method. The canonical Change Contract template lives here. A concrete change starts as a tailored copy at `docs/changes/<change>.md`.

## Process Owner

Project Manager

## Process Definition

- **Applicability:** Every modification to versioned source code, product specifications/Needs, tests, packaging/CI workflows, or user-facing documentation, including mixed changes that also touch process documents; process-document-only work runs under [Process Change](process-change.md).
- **Canonical template:** The `Canonical Change Contract Template` section in this document.
- **Concrete instances:** `docs/changes/<change>.md`.
- **Initial responsibility:** Project Manager, who creates the Change Contract, completes its intent and required fields, and prepares it for the User-owned `Contract release` gate.
- **First handoff:** `Architect@CrewN`, who determines the required specification work before further artifact owners proceed.
- **Closure responsibility:** `Project Manager@`.
- **Closure conditions:** The checklist in the template's `Closure` section.

Multiple Changes, Process Changes, and a Release may run concurrently in separate execution crews (`Crew1`, `Crew2`, …). Exclusive shared resources (crews, `development`, and any applicable host test environments) are coordinated through the Jarvis Resource Mutex (`jarvis-actor.resources.instructions.md`, Core's generated `jarvis-resources.catalog.instructions.md`, and runtime state in `.jarvis/resources.yaml`) according to the template's `Resources` table; each active `feature/*` branch is bound to its crew by the Contract header `Assigned crew`. Adding a new resource group or category to this template runs under [Process Change](process-change.md).

Artifact work starts once the User sets the `Contract release` gate to `approved`. Responsibility is held by exactly one actor at a time. Inside a crew, teammates address each other by bare `<Role>` and root actors as `Project Manager@` and `Admin@`. Before handing on, the responsible actor commits its artifacts and the current Contract state together, names the next owner in the Contract, and then notifies that owner. From then on it changes only its own memory.

A change runs until its tests pass: `Quality@CrewN` executes the tests (acquiring and releasing any required host test environment declared in the Contract's `Resources` table with `<change>` as the hold reason); every failing test caused by the change (or whose failure prevents verifying the changed behavior) becomes a row in `Open Findings`, responsibility goes to the owner of the affected artifact, and `Quality@CrewN` executes the affected tests again once the owner hands back. When a test failure appears unrelated to the change, `Quality@CrewN` verifies whether the identical failure reproduces on the actual original branch base (`<first-branch-commit>^`), records confirmed inherited baseline failures (base commit SHA, command, and matching failure) separately in `Test Execution`, and notifies `Project Manager@` for recorded scope and remediation disposition rather than routing them as Change regressions. When `Quality@CrewN` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released, presents the verified outcome directly to the User with a direct link to the concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request), records the User's validation decision in `User Validation`, and hands responsibility to `Project Manager@` for integration and closure (or to the affected crew artifact owner if the User requests changes).

## Ontology Binding

The Contract names artifacts by role; the project ontology defines how each role is realized. This section is the one place where the two meet, and it changes together with the ontology.

| Contract artifact | Realized in Jarvis today | Owner |
|---|---|---|
| Product specification | `root`, `mod`, `story`, `req`, `spec` Needs in `docs/product/`, `docs/userstories/`, `docs/requirements/`, `docs/design/`; every `story` is `tracked_by` one `mod`, every `mod` by `ROOT_JARVIS`; `req` and `spec` connect to the story by the untyped `:links:` | Architect |
| Requirement-level test (system test) | Vitest test files in `src/tests/`; the test title names the REQ or SPEC ID it verifies | Tester |
| Validation test | `ac` Needs in `docs/acceptance/`, each `:validates:` a feature story; the Tester or Quality executes the scenario and records it for `verified` | Tester |
| User-facing documentation | Documents listed in the Technical Writer's document map | Technical Writer |

Quality's review methods read the Needs graph. The untyped `:links:` between story, requirement and spec remain; Quality records the resulting analysis limits in its `Applied Review Methods` table. To scope a change, start the impact analysis at the `MOD_*` Need the change belongs to.

The User's validation is recorded only in the Contract's `User Validation` section, never as a Need status; Needs end at `verified`. The `Validation` rows name every changed `US_*` and `AC_*` ID the User judged, because the Needs check compares them before integration (`REQ_REL_NEEDSCHECK`).

The Jarvis ontology lives in `docs/Jarvis Ontology/ontology.toml`, with its reference in `docs/Jarvis Ontology/ontology.md`. The syspilot skill scripts (impact, MECE, trace) find it through `needs_from_toml` in `docs/conf.py`, so they need no `--ontology` argument; they read the built `docs/_build/html/needs_id/`, and `get_need_links.py` accepts `--no-build` once it exists.

## Change Contract Initialization

`Project Manager@` initializes a change as one consistent version-controlled state inside the assigned crew worktree without switching `@` off `development`:

1. Choose a lowercase, hyphenated change name, inspect live resource state, and acquire the first free execution crew (`<CrewN>`) with `<change>` as the hold reason. Because the Resource Mutex keys holds and queues by actor rather than `(actor, reason)`, a crew already held by `Project Manager` for another Contract's slug means busy with another Contract (never a grant and never queued; never release a crew held for another Contract) — when all crews are held, park `<change>` in portfolio state and dispatch it in the turn where `Project Manager@` releases a crew at closure. This crew lock authorizes `Project Manager@`'s dispatch writes inside `CrewN` and every later write on `feature/<change>` by the actor holding `Current responsibility`; `Project Manager@` holds it until closure.
2. Once `<CrewN>` is held, create the local feature branch directly inside `CrewN` (`git -C <CrewN> checkout -B feature/<change> development`, leaving `@` untouched on `development`, and running `npm ci` when needed and `npm run compile:packages` inside `C:\workspace\jarvis.worktrees\<CrewN>` with uppercase `C:\` when `development` advanced across `package-lock.json` or `packages/*`). Feature branches stay local and bind to `CrewN` through `Assigned crew`; `development` and `main` are the shared branches.
3. Copy the canonical template from `# Change Contract: {NAME}` through the end of this file to `docs/changes/<change>.md` inside `CrewN` and set `**Assigned crew:** <CrewN>`.
4. Select the agreed Operation Mode and keep its definition with the specifics agreed with the User, remove the template note and the two non-applicable mode rules, replace the remaining placeholders, tailor the artifact set, and complete the header and `Intent And Outcome` section.
5. Record evidence that the intent and outcome text is settled, and set its status to `approved`.
6. Ask the User to set the User-owned `Contract release` gate to `approved`, and in that same step open the Contract document in the User's editor, because the User reviews it before deciding; only the User sets this gate, and artifact work remains blocked until it reads `approved`.
7. Commit the initialized Change Contract on `feature/<change>` in `CrewN`.
8. Transfer current responsibility to `Architect@CrewN` as the first artifact owner.

## Canonical Change Contract Template

# Change Contract: {NAME}

**Status:** proposed | approved | active | blocked | review | accepted | closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew1 | Crew2 | {CrewN}<br>
**Current blocker:** none | {decision or action currently needed}<br>
**Created:** {DATE}<br>
**Related GitHub Issue(s):** {#n, …} — delete this line if not applicable<br>
- **Operation Mode**: {select one of the following modes and agree its specifics for this change with the User}
*(Template note - delete this line and the two non-applicable mode bullets once the mode is picked.)*

- **user-guided** - every actor involves the user in its decision-making before proceeding.
- **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.
- **unattended** - the user is away. When unsure, the actor flags `USER REVIEW REQUIRED` in this document, takes the simplest KISS path that is cheapest to reverse or amend, and keeps the change moving. The PM reviews flagged points once reachable again; decision ownership remains with the actor that made the decision.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|

## Intent And Outcome

**Status:** draft | approved<br>
**Approval evidence:** pending | {evidence that the intent and outcome text is settled}

### Goal

{What should become true?}

### Value

{Who benefits, and why does this matter?}

### Scope

{Which product behavior and artifacts may change?}

### Observable Outcome

{What evidence will demonstrate that the goal was achieved?}

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | draft / approved |
| Contract release | yes | User | User authorization to start the change; set by the User only | pending / approved |
| Version control | yes / not applicable: {reason} | Project Manager | Local branch `feature/<change>`; squash-integrated into `development` at closure; the branch is retained | active / merged / not applicable |
| Product specification | yes / not applicable: {reason; delete the corresponding section} | Architect | Changed specification artifacts are linked and checked | pending / complete / not applicable |
| Infrastructure impact | yes / not applicable: {reason; delete the corresponding section} | Admin | Affected infrastructure artifacts are updated, or none is affected; workflow, CI and packaging impacts are confirmed against the infrastructure, not inferred from a Needs-only impact query | pending / complete / not applicable |
| Documentation impact | yes / not applicable: {reason; delete the corresponding section} | Technical Writer | Affected user-facing documents are updated | pending / complete / not applicable |
| Implementation and unit verification | yes / not applicable: {reason; delete the corresponding section} | Developer | Changed code and passing unit tests are recorded | pending / complete / not applicable |
| Test design | yes / not applicable: {reason; delete the corresponding section} | Tester | Requirement-level tests and validation procedures trace to the changed specification | pending / complete / not applicable |
| Quality review and test execution | yes | Quality | Current judgment is `proceed` and `Open Findings` is `None` | pending |
| User validation | yes / not applicable: {explicit User delegation recorded in this row} | User | Observable outcome is accepted or changes are requested | pending / accepted / changes requested / not applicable |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | pending |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `<change>` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@CrewN` acquires `main` only during Release `Publication`). Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew1` \| `Crew2` \| `{CrewN}` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `<change>`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `<CrewN>` and all `Current responsibility` writes on `feature/<change>` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `<CrewN>` is verified clean (`git -C <CrewN> status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `<change>`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `<CrewN>` clean-tree + detach verification onto `development` before releasing `development` and `<CrewN>` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | Test-running crew actor (`Quality@CrewN`, `Tester@CrewN`, `Developer@CrewN`, or `Admin@CrewN`) | Acquire for `<change>` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `<change>`) and release immediately after the run — always before handoff, `User Validation`, or integration; or `not applicable: {reason}`. |
| `hw-win-sandbox` (Windows Sandbox VM) | Test-running crew actor (`Quality@CrewN`, `Tester@CrewN`, `Developer@CrewN`, or `Admin@CrewN`) | Acquire for `<change>` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `<change>`) and release immediately after the run — always before handoff, `User Validation`, or integration; or `not applicable: {reason}`. |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Quality@CrewN`, `Tester@CrewN`, `Developer@CrewN`, or `Admin@CrewN`) | Acquire for `<change>` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `<change>`) and release immediately after the run — always before handoff, `User Validation`, or integration; or `not applicable: {reason}`. |

## Product Specification

**Status:** pending | in progress | complete | not applicable

### Affected Artifacts

Built with the project's impact skill. Record the query and give every reported ID one row with its disposition; add by hand the artifacts the query cannot report, such as new ones. The query output is a candidate list, not a complete scope.

Impact query: {start IDs; direction; depth}

| Artifact | Change | Rationale |
|---|---|---|
| {specification ID or path} | {no change / modified / added / removed} | {why} |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| {architecture decision, consistency check, or impact analysis} | {link or result} |

## Infrastructure Impact

**Status:** pending | complete | not applicable

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| {build, test tooling, CI, workflow, configuration} | {what the change requires} | {action and evidence} |

## Implementation And Unit Verification

**Status:** pending | in progress | complete | not applicable

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| {implementation question} | {selected approach} | {alternatives considered} | {why this choice fits} |

| Artifact | Change | Unit test evidence |
|---|---|---|
| {path} | {what changed} | {command @ commit: result} |

## Test Design

**Status:** pending | in progress | complete | not applicable

| Test | Kind | Traces to | Location |
|---|---|---|---|
| {test ID or title} | system / validation | {REQ or US ID} | {test file or procedure} |

## Documentation Impact

**Status:** pending | complete | not applicable

| Document | Required update | Evidence |
|---|---|---|
| {path} | {what the change makes true or false in it} | {commit or review result} |

## Quality Review

**Status:** pending | in progress | proceed | blocked

**Current judgment:** {holistic assessment of the currently valid artifacts and evidence}

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| {review method} | {objects, peer scope, traversal depth} | {inputs and reproducible result} | {observed issues or no finding} | {data, semantic, or analysis limits} |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `<change>`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@CrewN` and `<change>`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds every VSIX that `.github/workflows/release.yml` packages from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package directory packaged in `.github/workflows/release.yml`; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| {test ID or suite} | {command @ sha} | pass / fail: {failing test, or confirmed inherited baseline failure @ base sha} |

When `Quality@CrewN` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/<change>`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test caused by the change, unconfirmed against the original branch base, or preventing verification of its changed behavior (see `Test Execution`; confirmed inherited baseline failures that do not mask verification are recorded there and referred to `Project Manager@` for disposition). For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| {artifact} | {observable finding} | {positive condition needed for proceed} |

## User Validation

**Recorded by:** Quality<br>
**Status:** pending | accepted | changes requested | not applicable

After `Quality@CrewN` records `proceed`, `Quality@CrewN` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User executes the validation procedures and communicates the decision directly to `Quality@CrewN`, who records it here. If the User accepts, `Quality@CrewN` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@CrewN` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| {procedure; every changed `US_*` and `AC_*` ID the User judged} | {what the User observed} | {date} |

**Decision:** {accepted | changes requested | explicit User delegation from the artifact row}

## Closure

**Status:** pending | closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `<change>`, and integrates `feature/<change>`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/<change>` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `CrewN` to merge `development` into `feature/<change>`, re-run affected tests, and perform a `Quality@CrewN` delta-check, then squash-merge `feature/<change>` into `development`.

After integration, `Project Manager@` runs `syspilot.contract-statistics`, completes the Closure checklist, sets the header Status `closed` and commits that closure on `development` while still holding `development`. Only after the closure commit exists does `Project Manager@` verify `git -C <CrewN> status --short` is empty and `git -C <CrewN> checkout --detach development` succeeds (keeping `<CrewN>` held and escalating if either check fails) before releasing `development` and `<CrewN>`, so another Contract never touches `development` or `<CrewN>` before closure is committed and the crew worktree is clean. When more than one crew is active, `Project Manager@` then triggers the two-stage crew Retro for participating roles (update own `context.md`, read same-role peer `context.md`, discuss/escalate contradictions; durable role rules are promoted later via `Admin@` under [Process Change](process-change.md)).

- [ ] Every included artifact or gate has terminal status and completion evidence.
- [ ] Intent and outcome are `approved`.
- [ ] Quality has recorded `proceed`.
- [ ] Open Findings contains `None`.
- [ ] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [ ] The feature branch is squash-integrated into `development`.
- [ ] Current blocker is `none`.
- [ ] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [ ] Header Status is `closed`, committed on `development`, and `<CrewN>` is verified clean (`git status --short` empty) and detached onto `development` before `development` and `<CrewN>` are released.

**Final outcome:** {accepted result and integration commit}
