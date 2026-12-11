# Process Change

Use this process as the governing workflow for process-document-only changes in Jarvis: changes touching only `docs/Jarvis Contracts/`, `docs/Jarvis Actors/`, `docs/model-considerations.md`, `.github/instructions/`, `.github/skills/`, or `.syspilot/project.toml`, with no product source code, product specifications/Needs, tests, packaging/CI workflows, or user-facing documentation. Mixed changes that combine process documents with any of those other artifacts run under the [Change process](change.md) instead.

This process applies the [Contract Documents](contract-documents.md) method. The Admin owns this process and maintains the changed process documents; Quality supplies an independent comparison with their same-kind peers.

## Process Definition

- **Applicability:** Process-document-only changes touching only `docs/Jarvis Contracts/`, `docs/Jarvis Actors/`, `docs/model-considerations.md`, `.github/instructions/`, `.github/skills/`, or `.syspilot/project.toml` (no product source code, product specifications/Needs, tests, packaging/CI workflows, or user-facing documentation; mixed changes use [Change](change.md)); enumerate the included paths in each instance.
- **Process owner:** Admin.
- **Canonical template:** The `Process Change Contract: {NAME}` section below.
- **Concrete instances:** `docs/changes/process-change-{name}.md`.
- **Initial responsibility:** Project Manager, who settles the intent, affected documents, and approval arrangements with the User.
- **First handoff:** `Admin@CrewN`, after the User approves `Contract release`.
- **Closure responsibility:** `Project Manager@`.
- **Closure conditions:** The template's Closure checklist.

Exclusive shared resources for a Process Change (an execution crew and `development`) are coordinated through the Jarvis Resource Mutex (`jarvis-actor.resources.instructions.md`, Core's generated `jarvis-resources.catalog.instructions.md`, and runtime state in `.jarvis/resources.yaml`) according to the template's `Resources` table; each active `feature/process-change-{name}` branch is bound to its crew by `Assigned crew`. Process-document-only work uses no host test environments. Adding a new resource group or category to any Contract template runs under this process with consultation of affected actors, Quality review, and User approval.

## Initialization And Handoffs

1. `Project Manager@` inspects live resource state and acquires the first free execution crew (`<CrewN>`) for `process-change-{name}` — or, when all crews are already held by `Project Manager@` for active Contracts (holds and queues are keyed by actor rather than `(actor, reason)`, so a crew held for another Contract's slug is neither a grant nor queued; never release a crew held for another Contract), parks `process-change-{name}` in portfolio state and dispatches it in the turn where `Project Manager@` releases a crew at closure. This single crew lock authorizes `Project Manager@`'s dispatch writes inside `<CrewN>` and every subsequent write on `feature/process-change-{name}` by the actor holding `Current responsibility` until `Project Manager@` releases `<CrewN>` at closure. Once `<CrewN>` is held, `Project Manager@` creates the local feature branch directly inside `<CrewN>` (`git -C <CrewN> checkout -B feature/process-change-{name} development`, leaving `@` untouched on `development`), tailors a copy of the canonical template at `docs/changes/process-change-{name}.md` with `**Assigned crew:** <CrewN>` (which binds the branch to `<CrewN>`), and records intent, affected documents, applicable checks, and the agreed Operation Mode definition.
2. Ask the User to set the User-owned `Contract release` gate to `approved`, and in that same step open the Contract document in the User's editor, because the User reviews it before deciding; only the User sets this gate, and artifact work remains blocked until it reads `approved`.
3. Commit the initialized instance on `feature/process-change-{name}` in `<CrewN>` and hand it to `Admin@<CrewN>`. Admin consults each affected process owner (`Project Manager@`, `Admin@`) and, for changed role cards, the actor whose domain the card describes, changes the included documents, sweeps `src/tests/` for assertions referencing the touched process documents and runs any matching test suites against the edited documents before handoff to confirm no existing assertion breaks (because Process Change stays strictly process-document-only, if any test file requires modification, `Admin@<CrewN>` escalates to `Project Manager@` to route the work as a mixed Change under [Change](change.md)), and records the consultation responses, rationale, and post-edit check results; consultation does not transfer current responsibility.
4. Hand the committed instance and artifacts to `Quality` (`Quality@<CrewN>`) for the peer comparison and applicable checks. Quality returns findings to the affected artifact owner for resolution, then reassesses them.
5. When `Quality@<CrewN>` reaches `proceed` (`Open Findings` is `None`), `Quality@<CrewN>` presents the verified outcome directly to the User with a direct link to the concrete Contract's `User Validation` section (opening or focusing the Contract document in the User's editor only on User request), records the User's validation decision in `User Validation`, and hands responsibility to `Project Manager@` (or to the affected crew artifact owner if the User requests changes). `Project Manager@` inspects live resource state (deferring in portfolio state if `development` is held for another Contract's Re-Integration delta-check), acquires `development` once free for `process-change-{name}`, integrates via the Fast Path or Re-Integration Path, squash-integrates `feature/process-change-{name}` into `development`, runs `syspilot.contract-statistics`, satisfies the Closure checklist, sets header Status `closed` (and Closure Status `complete`), and commits that closed Contract state on `development` while still holding `development`. Only after the closure commit exists on `development` does `Project Manager@` verify `git -C <CrewN> status --short` is empty and `git -C <CrewN> checkout --detach development` succeeds (keeping `<CrewN>` held and escalating if either check fails) before releasing `development` and `<CrewN>` (and triggering the two-stage crew Retro when more than one crew is active).

Each handoff commits the current Contract state, its Handover log entry, and related artifacts before sending the Contract path and the commit. The receiving actor reads its `context.md`, any `memory/contract-process-change.md` present in its memory graph, its role card, and the Contract, and verifies the committed `Current responsibility` before ACK.

## Manual Comparison Limits

Quality compares each affected document with peers of the same kind for overlapping or duplicated obligations, contradiction, missing coverage, and responsibility-boundary collisions. It records each peer set and reading in the review-methods table.

- The reviewer enumerates the peer set; a script does not discover it, because Needs-based analysis reads specification Needs rather than Markdown Contracts.
- A peer not listed by the reviewer is not examined.
- The judgment rests on a recorded reading; another reader may reach a different result.
- A clean result means nothing was found among the listed peers; it says nothing about documents outside that set.

Build, link, schema, and process-assertion checks (such as `python -m sphinx -b html docs docs/_build/html -W --keep-going -E`, `git check-ignore`, and sweeping `src/tests/` for references to touched process documents and running any matching test suites against the edited documents — escalating to `Project Manager@` to route under [Change](change.md) if a test file itself must change) support the review; semantic consistency still rests on the recorded reading. Record their commands and results separately from the reading-based judgment.

For a mechanical headings-and-fields inventory, substitute the selected peer paths in `git grep -n -E '^#{1,3} |^\*\*|^\|' -- '{peer-path-1}' '{peer-path-2}'`. Comparing this output can expose missing sections or fields cheaply; semantic consistency still rests on the recorded reading. Record the actual paths, command, result, and limits as an automated supporting check.

## Canonical Template

# Process Change Contract: {NAME}

**Status:** proposed | active | blocked | review | accepted | closed<br>
**Process owner:** Admin<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew1 | Crew2 | {CrewN}<br>
**Current blocker:** none | {needed decision or action}<br>
**Created:** {DATE}<br>
**Operation Mode:** {User-agreed mode as defined in the [Change template](change.md), and the specifics for this instance; User-owned gates remain User-owned}

## Handover log

Format owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The handover goes to the next actor that follows from the logical flow of the Contract. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|--|--|--|--|--|

## Intent And Outcome

**Status:** draft | approved<br>
**Approval evidence:** {User decision and reference}

**Goal and value:** {What becomes true, for whom, and why?}

**Scope:** {Affected Contract templates, registry entries, role cards, `docs/model-considerations.md`, and governing instructions and skills; enumerate the paths.}

**Observable outcome:** {Inspectable documents and evidence that demonstrate the intent.}

## Artifacts, Ownership And Process Gates

**Ownership:** This table states each included artifact or gate owner once; section headings name no artifact owner.<br>
**Scope change:** If intent widens after a row is terminal, return intent to `draft` for renewed approval; each affected owner reopens its row or records why its evidence remains applicable.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, scope, and observable outcome approved | draft / approved |
| Contract release | yes | User | Explicit authorization to start artifact work | pending / approved |
| Version control | yes | Project Manager | Local branch `feature/process-change-{name}` squash-integrated into `development` at closure and commit recorded | pending / integrated |
| Changed process documents | yes | Admin | Included documents, rationale, applicable checks (including `src/tests/` sweep on touched process documents), and affected process-owner and described-actor consultations are linked | pending / complete |
| Quality review | yes | Quality | Each affected document compared with listed same-kind peers; applicable checks verified; findings resolved; current judgment `proceed` | pending / proceed / blocked |
| User validation | yes / not applicable: {explicit User delegation recorded in this row} | User | Observable outcome accepted or changes requested | pending / accepted / changes requested / not applicable |
| Closure | yes | Project Manager | Closure checklist satisfied | pending / complete |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `process-change-{name}` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared closure/re-integration phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks. Process Change uses no host test environments.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew1` \| `Crew2` \| `{CrewN}` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `process-change-{name}`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `<CrewN>` and all `Current responsibility` writes on `feature/process-change-{name}` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `<CrewN>` is verified clean (`git -C <CrewN> status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `process-change-{name}`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `<CrewN>` clean-tree + detach verification onto `development` before releasing `development` and `<CrewN>` as specified in `Closure`. |

## Version Control

**Status:** pending | integrated<br>
**Integration target:** `development`<br>
**Working branch:** `feature/process-change-{name}`<br>
**Integration evidence:** {integrated commit on `development`; record once integrated}

## Changed Process Documents

**Status:** pending | in progress | complete

| Document | Change and rationale | Consultations | Check and evidence |
|---|---|---|---|
| {path} | {what changed and why} | {affected process owner; described actor for a role card; their responses and disposition} | {applicable build/link/schema/`src/tests/` assertion check command and result, or review evidence} |

## Quality Review

**Status:** pending | in progress | proceed | blocked<br>
**Current judgment:** {reasoned assessment of the currently valid documents and evidence}

### Applied Review Methods

| Method | Affected document and kind | Selected peer set | Evidence | Findings | Limits |
|---|---|---|---|---|---|
| Manual same-kind comparison: overlap/duplication, contradiction, coverage, responsibility boundaries | {path; template / registry / role card} | {explicit paths of every peer read} | {reviewed commit; recorded reading and reasoning for each comparison} | {issue references or no finding} | Reviewer-enumerated peers, not script-discovered; unlisted peers unexamined; reading-based judgment may differ between readers; clean result covers listed peers only |
| Automated supporting checks | {paths} | {not applicable: command scope} | {command, commit, exit status, result} | {failures or no finding} | {what the command establishes and its limits} |

Enumerate peers for every affected document, explain same-kind selection, and explicitly record when none are found. Needs-based tools read specification Needs rather than Markdown peers. The semantic comparison retains all four limits stated above alongside supporting checks.

### Open Findings

Keep only current findings; resolve each through its artifact owner, and let Quality confirm the outcome. An unresolved finding keeps the judgment `blocked`.

| Artifact | Current issue | Required outcome |
|---|---|---|
| {path} | {observable issue} | {checkable resolution} |

## User Validation

**Recorded by:** Quality<br>
**Status:** pending | accepted | changes requested | not applicable

After Quality's `proceed` (`Open Findings` is `None`), `Quality@CrewN` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User reviews the outcome and communicates the decision directly to `Quality@CrewN`, who records it here; a review judgment or forwarded claim from another actor does not replace this decision. Once `accepted`, `Quality@CrewN` hands responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@CrewN` transfers responsibility to the artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's handoff until the decision is recorded.

**Decision and evidence:** {User's decision on the observable outcome and its reference | explicit User delegation from the artifact row}

## Closure

**Status:** pending | complete

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `process-change-{name}`, integrates `feature/process-change-{name}` via the Fast Path or Re-Integration Path (keeping `development` held while `<CrewN>` merges `development`, re-runs applicable checks, and `Quality@<CrewN>` performs a delta-check when `development` advanced with overlapping changes), runs `syspilot.contract-statistics`, completes the checklist below, sets header Status `closed` and Closure Status `complete`, and commits that closed Contract state on `development` while still holding `development`. Only after the closure commit exists on `development` does `Project Manager@` verify `git -C <CrewN> status --short` is empty and `git -C <CrewN> checkout --detach development` succeeds (keeping `<CrewN>` held and escalating if either check fails) before releasing `development` and `<CrewN>` (and triggering the two-stage crew Retro when more than one crew is active), so another Contract never touches `development` or `<CrewN>` before closure is committed and the crew worktree is clean.

- [ ] Intent is approved and Contract release is approved.
- [ ] Every included changed document has completion evidence.
- [ ] Affected process-owner and described-actor consultations are recorded and addressed.
- [ ] Quality recorded the peer sets, reading evidence, findings, and all four limits.
- [ ] Quality's current judgment is `proceed` and Open Findings contains `None`.
- [ ] The User accepted the observable outcome, or explicit User delegation is recorded in the artifact row.
- [ ] Every included row is terminal and the current blocker is `none`.
- [ ] The integration commit on `development` is recorded.
- [ ] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [ ] Header Status is `closed`, the final Contract state and owned artifacts are committed together on `development`, and `<CrewN>` is verified clean (`git status --short` empty) and detached onto `development` before `development` and `<CrewN>` are released.

**Final outcome:** {accepted outcome and integrated commit, or reason closure remains blocked}
