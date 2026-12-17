# Change Contract

This Contract follows the [Contract Documents](contract-documents.md) method.
It governs every versioned source, specification, test, packaging/CI workflow,
or user-facing documentation change of the Jarvis repository, including mixed
changes that also touch process documents. Process-document-only work runs
under [Process Change](process-change.md).

## Definitions

- **Operation Mode:** `user-guided` involves the User in decisions;
  `autonomous` pauses only when genuinely unsure; `unattended` records
  `USER REVIEW REQUIRED`, takes the simplest reversible path, leaves User
  checks open, and keeps decision ownership with the deciding actor. The User
  agrees one mode before start.
- **Start gate:** no other Goal starts before `Intent & Release` is
  `checked @ <sha>` by User. Project Manager presents the Contract to the User
  when requesting release.
- **User checks:** the User states each decision directly to the requesting
  actor, who records it in Records (and, for `User Validation`, in
  `## User Validation`) and writes `checked @ <sha>` for the User. A review
  judgment or forwarded claim from another actor does not replace it.
  `User Validation` is `n/a` only on explicit User delegation recorded in its
  Goal row; operation mode never delegates it, and in unattended mode it stays
  open until the User returns.
- **Execution topology:** Jarvis runs Contracts in parallel in execution crews
  `Crew1`, `Crew2`, … (worktrees `C:\workspace\jarvis.worktrees\<CrewN>`).
  `Project Manager@` inspects live Resource state, acquires the first free
  crew with the Contract slug (`<change>`) as hold reason, creates
  `feature/<change>` inside the crew
  (`git -C <CrewN> checkout -B feature/<change> development`, running `npm ci`
  and `npm run compile:packages` there, uppercase `C:\`, when `development`
  advanced across `package-lock.json` or `packages/*`), and leaves the main
  checkout on `development`. Feature branches stay local, bound to the crew by
  `Assigned crew`.
- **Resource Mutex:** exclusive resources follow
  `jarvis-actor.resources.instructions.md`, the generated
  `jarvis-resources.catalog.instructions.md`, and the runtime state in
  `.jarvis/resources.yaml`. Holds and queues are keyed by actor, not
  `(actor, reason)`: a crew already held by `Project Manager` for another
  Contract's slug means busy (park the Contract in portfolio state, dispatch
  it when a crew is released, never release another Contract's hold), and a
  crew actor acquiring its own `CrewN`, `development`, or `release-slot` would
  self-deadlock. `Project Manager@` holds `CrewN` from dispatch until the
  closed Contract is committed on `development` and the crew is verified
  clean and detached; the crew lock authorizes every write on
  `feature/<change>` by the actor holding `Current responsibility`. Crew
  actors acquire only declared host test environments (`hw-outlook-com`,
  `hw-win-sandbox`, `hw-edh`) for `<change>`, release them immediately after
  the run and always before handoff, `User Validation`, or integration, and on
  a `Resource` wake-up verify in live state that the hold belongs to the
  calling actor and `<change>`; when queued, end the turn without polling.
  Adding a resource group or category to any Contract runs under
  [Process Change](process-change.md).
- **Addressing:** inside a crew, teammates address each other by bare
  `<Role>` and root actors as `Project Manager@` and `Admin@`.
- **Ontology binding:** the Contract names artifacts by role; Jarvis realizes
  them as follows.

  | Contract artifact | Realized in Jarvis | Owner |
  |---|---|---|
  | Product specification | `root`, `mod`, `story`, `req`, `spec` Needs in `docs/product/`, `docs/userstories/`, `docs/requirements/`, `docs/design/`; every `story` is `tracked_by` one `mod`, every `mod` by `ROOT_JARVIS`; `req` and `spec` connect to the story by the untyped `:links:` | Architect |
  | Requirement-level test | Vitest files in `src/tests/`; the test title names the REQ or SPEC ID it verifies | Tester |
  | Validation test | `ac` Needs in `docs/acceptance/`, each `:validates:` a feature story | Tester |
  | User-facing documentation | Documents in the Technical Writer's document map | Technical Writer |

  The Jarvis ontology lives in `docs/Jarvis Ontology/ontology.toml`; the
  Syspilot skill scripts find it through `needs_from_toml` in `docs/conf.py`
  and read the built `docs/_build/html/needs_id/` (`get_need_links.py
  --no-build` once it exists). Start impact analysis at the `MOD_*` Need the
  change belongs to. Quality records the analysis limits of the untyped
  `:links:` in `### Findings & Final Approval`.
- **User validation record:** the User's validation is recorded only in
  `## User Validation`, never as a Need status; Needs end at `verified`. Its
  table names every changed `US_*` and `AC_*` ID the User judged, because the
  Needs check compares them before integration (`REQ_REL_NEEDSCHECK`).
  `### Test Execution` and `## User Validation` keep their headings and fields
  because `scripts/check_contract_needs.py` parses them until the Change that
  updates that script (K116) lets this template move to `### Verification`
  and the Goal rows alone.
- **Verification Diet:** Developer runs targeted checks while iterating;
  Tester runs domain checks, adversarial walkthroughs, and the single
  full-suite gate, including the clean-tree VSIX check when packages,
  manifests, READMEs, or build files changed (`npm ci`, `npm run compile`,
  `node packages/core/build.js --minify`, `vsce package --no-dependencies` for
  every package packaged in `.github/workflows/release.yml`; contents
  inspected); Quality reviews the recorded commands and results first and runs
  a check itself only when the record cannot support its judgment.
- **Inherited baseline failure:** when a failure appears unrelated to the
  Change, re-run the same test with equivalent inputs and environment on
  `<first-branch-commit>^` (not the moving `development` tip). An unconfirmed
  or verification-masking failure is a finding routed to the affected Goal's
  owner. A confirmed inherited failure that does not mask changed behavior is
  recorded in `### Test Execution` (base SHA, command, matching failure) and
  referred to `Project Manager@` for scope and remediation disposition, not
  routed as a Change regression. Release preflight stays strict zero-failure.
- **Infrastructure confirmation:** workflow, CI, and packaging claims are
  confirmed against the infrastructure itself, not inferred from a Needs-only
  impact query.
- **Integration:** `Project Manager@` inspects live state (deferring if
  `development` is held for another Contract), acquires `development` for
  `<change>`, and integrates by the Fast Path (no overlapping advance of
  `development`: squash-merge) or the Re-Integration Path (while holding
  `development`, `<CrewN>` merges `development` into the feature branch,
  re-runs affected tests, and Quality delta-checks, then squash-merge). It
  runs `syspilot.contract-statistics`, sets `Status: closed`, commits the closed
  Contract on `development`, pushes, verifies `git -C <CrewN> status --short`
  is empty and `git -C <CrewN> checkout --detach development` succeeds
  (keeping `<CrewN>` held and escalating otherwise), then releases
  `development` and `<CrewN>` and, when more than one crew is active, starts
  the crew Retro (`syspilot.retro`). Durable role rules found there are
  promoted through `Admin@` under [Process Change](process-change.md).
- **Initialization:** Project Manager copies Part 2 to
  `docs/changes/<change>.md` in the crew, fills crew, branch, mode, Resources,
  and Intent, tailors the Goals (marking non-applicable ones `n/a` with a
  reason), presents the Contract to the User for `Intent & Release`, commits it
  on `feature/<change>`, and hands responsibility to `Architect@<CrewN>`.

## Template (Part 2)

# Change Contract: {NAME}

**Status:** active | blocked | closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none | {action needed}<br>
**Created:** {DATE}<br>
**Assigned crew:** Crew1 | Crew2 | {CrewN}<br>
**Branch:** feature/{change} | n/a ({reason})<br>
**Operation Mode:** user-guided | autonomous | unattended<br>
**Related GitHub Issue(s):** {#n, …} — delete this line if not applicable<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|

## Resources

| Resource | Held by | Status |
|---|---|---|
| {CrewN} | Project Manager@ | held / released |
| `development` | Project Manager@ | not held / held at closure / released |
| `hw-outlook-com` / `hw-win-sandbox` / `hw-edh` | test-running crew actor | held for `{change}` / released / n/a ({reason}) |

## Intent

**User story:** {who needs which changed truth, and why}.<br>
**Scope:** {included boundary}.<br>
**Observable outcome:** {observable result proving the shared Intent}.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | open |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | open / n/a (reason) |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | open / n/a (reason) |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | open / n/a (reason) |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | open / n/a (reason) |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate (plus the clean-tree VSIX check when packaging inputs changed) prove the outcome. | Quality | open / n/a (reason) |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User; the decision is recorded in `## User Validation`. | User | open |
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

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|

### Test Execution

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|

## User Validation

**Recorded by:** Quality<br>
**Status:** pending | accepted | not applicable (explicit User delegation recorded in this section)<br>
**Decision:** {accepted | changes requested | explicit User delegation}

| Validation | Observation | Date |
|---|---|---|
| {procedure; every changed `US_*` and `AC_*` ID the User judged} | {what the User observed} | {date} |
