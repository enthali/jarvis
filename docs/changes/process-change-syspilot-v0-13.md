# Process Change Contract: syspilot-v0-13

**Status:** active<br>
**Process owner:** Admin<br>
**Current responsibility:** Quality<br>
**Assigned crew:** Crew1<br>
**Current blocker:** none<br>
**Created:** 2026-12-17<br>
**Operation Mode:** **autonomous** — every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered (User-owned gates remain User-owned).

## Handover log

Format owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The handover goes to the next actor that follows from the logical flow of the Contract. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|--|--|--|--|--|
| 2026-12-17 | 23:49 | Project Manager | Admin | User approved Contract release (autonomous mode) at 23:49 CET; handing off to `Admin@Crew1`. Note: after K117 closes, `Project Manager:syspilot` requested concrete cases (1:1 vs. preserved tailoring, missing baseline/license/archive checks) for Syspilot `v0.14.0`'s Update Contract. |
| 2026-12-18 | 00:01 | Admin | Quality | Changed process documents complete: process documents, shared `syspilot.*` skills (actor-context `2833cde`, `7cf1bae`) and consultations recorded (all consultees answered, findings dispositioned in the table notes). `release.md` and release ownership shifts unchanged per Option A (known gaps recorded). Strict Sphinx, 4 matching Vitest suites (78 tests) and contract-needs script tests pass. |
| 2026-12-18 | 00:12 | Quality | Admin | Judgment proceed at 4bec47ad, then the User requested changes: remove the guide and keep one Model Considerations Contract (F1 in Open Findings). Other Goals unchanged. |
| 2026-12-18 | 00:17 | Admin | Quality | F1 resolved: `docs/model-considerations.md` deleted; the Model Considerations Contract is the single document (mapping, Min Index, rules, workflow); all references updated. Strict Sphinx, four pinned suites (78 tests) and contract-needs tests pass. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved all 5 design decisions on 2026-12-17 at 23:45 CET based on Research `FI-2026-12-17-syspilot-v0.13-diff.md` (K117: migrate Jarvis process documents, role cards, instructions, metadata, and skills to Syspilot `v0.13.0` `profiles/tool-dev` goal-oriented format).

**Goal and value:** Adopt Syspilot `v0.13.0` (`28fe097`, `profiles/tool-dev`) goal-oriented, two-part Contracts (`**Definitions:**` + compact `## Goals` table with Oracles + replace-in-place `## Records`), Verification Diet, `model-considerations.md`, and `syspilot.retro` across Jarvis while preserving Jarvis's essential multi-crew/Resource Mutex/Marketplace-OIDC/VSIX tailoring. Cuts Contract size from ~88 KB to ~20 KB, enables compact pre-drafted Contracts in PM's `actor-context` queue, moves `syspilot.*` skills cleanly into shared Actor-Skills, and keeps `scripts/check_contract_needs.py` passing until K116 updates its parser.

**Scope:** Process-document-only update grounded in `C:\workspace\syspilot` tag `v0.13.0` (`profiles/tool-dev`) and `C:\workspace\actor-context\jarvis\Lab\Research\FI-2026-12-17-syspilot-v0.13-diff.md`:
1. **Metadata & license:** Update `.syspilot/project.toml` to the `v0.13.0` schema (`schema_version = 1`, `source_repo`, `source_tag = "v0.13.0"`, `source_commit = "28fe097..."`, `flight_profile = "tool-dev"`, `project_name = "Jarvis"`, `release_branch = "main"`, `integration_branch = "development"`, `installed_contracts`, `baseline_status = "verified"`) and add `.syspilot/LICENSE` (preserving Jarvis's root `LICENSE`).
2. **Contracts (`docs/Jarvis Contracts/{index.md, contract-documents.md, change.md, process-change.md, release.md, model-considerations.md}`):**
   - Adopt the `v0.13.0` goal-oriented two-part format (`**Definitions:**`, single `## Goals` table with `done @ <sha>` / `checked @ <sha>` / `reopened` / `n/a`, `## Records`, Verification Diet, and new `model-considerations.md`).
   - Adopt `v0.13.0` ownership shifts (User decision Q1): `Technical Writer` owns `docs/releasenotes.md`; `Project Manager` owns the Release process and `User Validation` in Process Change; `Admin` owns `Decision` & `Agent files` in `model-considerations.md`.
   - Preserve Jarvis-specific tailoring: multi-crew `Crew1`/`Crew2` + Jarvis Resource Mutex (`CrewN`, `development`, `release-slot`, `main`, `hw-*`), Marketplace/pre-release OIDC + `scripts/release-notes-publication.mjs`, clean-tree VSIX packaging check, and confirmed inherited baseline failure rule.
   - **K116 compatibility shim (User decision Q2):** Keep `## User Validation` (or compatible `User Validation` / `Test Execution` headings) in `docs/Jarvis Contracts/change.md` so `scripts/check_contract_needs.py` stays green immediately until K116 updates the parser in a separate Product Change.
   - Leave historical closed Contracts under `docs/changes/v*/` and `docs/releases/v*.md` untouched.
3. **Role cards (`docs/Jarvis Actors/{index.md, Admin.md, Architect.md, Developer.md, Project Manager.md, Quality.md, Research.md, Technical Writer.md, Tester.md}`):** Adopt `v0.13.0` Verification Diet and updated Release / Process-Change / Model-Considerations ownership while preserving Jarvis multi-crew and root-vs-crew tailoring.
4. **Instructions (`.github/instructions/contract-handling.instructions.md`):** Adopt `v0.13.0` Goal statuses and `Definitions` re-read on ACK while **retaining** Jarvis's `Contract-Scoped Memory` (`memory/contract-<kind>.md`) section (User decision Q4).
5. **Skills migration to Shared Actor-Skills (User decision Q3):**
   - Move `syspilot.*` skills (`syspilot.contract-statistics`, `syspilot.impact-python`, `syspilot.mece`, `syspilot.ontology`, `syspilot.trace`) updated to `v0.13.0` PLUS the new **`syspilot.retro`** skill (one-round parallel crew retro + post-retro `/compact` via `list_sessions` + `send_message`) into shared Actor-Skills at `C:\workspace\actor-context\jarvis\skills\`, and remove the old copies from `.github/skills/syspilot.*` in the Jarvis repo (no test files in `src/tests/` modified; if any existing test in `src/tests/` asserts `.github/skills/syspilot.*` paths or old `release.md`/`change.md` headings, escalate to `Project Manager@` per Process Change rules).
   - Ensure every Actor that uses `syspilot.*` skills gets the matching frontmatter-mirrored index entry under `## Actor-Skills` in its own `context.md` (coordinating with each owning Actor so each Actor modifies only its own directory per memory discipline).
6. **Out of scope:** `docs/Jarvis Ontology/ontology.toml` stays untouched; `scripts/check_contract_needs.py` stays untouched (tracked in K116); no product code, product specs/Needs, or `src/tests/` files modified.

**Observable outcome:**
- `.syspilot/project.toml` reflects `v0.13.0` (`tool-dev`), `.syspilot/LICENSE` exists, `docs/Jarvis Contracts/` and `docs/Jarvis Actors/` reflect the goal-oriented `v0.13.0` baseline with Jarvis tailoring and `check_contract_needs.py` compatibility headings, `.github/instructions/contract-handling.instructions.md` retains `Contract-Scoped Memory`, and `syspilot.*` skills (including `syspilot.retro`) live under `actor-context/jarvis/skills/` and are indexed in the relevant Actors' `context.md`.
- Strict Sphinx build (`python -m sphinx -b html docs docs/_build/html -W --keep-going -E`), `git check-ignore` checks, and `src/tests/` process-assertion sweep pass with zero regressions.

## Artifacts, Ownership And Process Gates

**Ownership:** This table states each included artifact or gate owner once; section headings name no artifact owner.<br>
**Scope change:** If intent widens after a row is terminal, return intent to `draft` for renewed approval; each affected owner reopens its row or records why its evidence remains applicable.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, scope, and observable outcome approved | approved |
| Contract release | yes | User | Explicit authorization to start artifact work; approved 2026-12-17 23:49 CET | approved |
| Version control | yes | Project Manager | Local branch `feature/process-change-syspilot-v0-13` squash-integrated into `development` at closure and commit recorded | pending |
| Changed process documents | yes | Admin | Included documents, rationale, applicable checks (including `src/tests/` sweep on touched process documents), and affected process-owner and described-actor consultations are linked | complete |
| Quality review | yes | Quality | Each affected document compared with listed same-kind peers; applicable checks verified; findings resolved; current judgment `proceed` | blocked: F1 |
| User validation | yes | User | Observable outcome accepted or changes requested | changes requested |
| Closure | yes | Project Manager | Closure checklist satisfied | pending |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `process-change-syspilot-v0-13` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared closure/re-integration phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks. Process Change uses no host test environments.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew1` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `process-change-syspilot-v0-13`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew1` and all `Current responsibility` writes on `feature/process-change-syspilot-v0-13` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew1` is verified clean (`git -C Crew1 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `process-change-syspilot-v0-13`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew1` clean-tree + detach verification onto `development` before releasing `development` and `Crew1` as specified in `Closure`. |

## Version Control

**Status:** pending<br>
**Integration target:** `development`<br>
**Working branch:** `feature/process-change-syspilot-v0-13`<br>
**Integration evidence:** pending

## Changed Process Documents

**Status:** complete

**Known gaps (Option A, until the `release.md` migration Change with K116):** `release.md` keeps its previous artifact-table format and its phrase "two-stage crew Retro" (the Actors index and PM card say one-round `syspilot.retro`); `.syspilot/project.toml` lists `release` in `installed_contracts` with `baseline_status = "verified"` although `release.md` is not yet goal-oriented and the Release ownership shifts (release notes with Technical Writer, Release process with Project Manager) are not adopted. Consultation findings: Admin@ items 1–2 recorded here; item 3 fixed (`jarvis.model-costs` description now names the Model Considerations Contract). Developer@ finding on the role-card Domain wording ("Implementation, unit testing") is declined: upstream `v0.13.0` keeps that Domain, and the Responsibilities text carries the change; recorded as feedback for Syspilot. Project Manager@ findings: duplicate phrase in the PM card fixed; `model-considerations.md` Status values (`proposed | active | review | closed`) match upstream verbatim and stay; bytecode accidentally committed to `actor-context` removed (`7cf1bae`). Tester@: no findings. Quality@ findings fixed: "builds nothing" replaced by "produces no artifact" in the Quality card; redundant `### Supporting Checks` removed from the Process Change template (checks live in the `Check / evidence` column).

| Document | Change and rationale | Consultations | Check and evidence |
|---|---|---|---|
| `.syspilot/project.toml`, `.syspilot/LICENSE` | **1:1** v0.13.0 schema (tag `v0.13.0`, commit `28fe097`, `tool-dev`, `baseline_status = verified`) and upstream MIT text. Jarvis values only for `project_name`, branches. Old pin `c254ed3` was an untagged commit between v0.12.0 and v0.13.0. | PM@, Admin@ | `tomllib` load; `git check-ignore` exit 1 (not ignored); root `LICENSE` untouched. |
| `docs/Jarvis Contracts/contract-documents.md` | **1:1** upstream method (Goal statuses, replace-in-place Records, append-only Handover log). **Tailored:** local-clock `Date-Time` column, refresh-on-ACK, User-check presentation by link, note that `release.md` keeps its previous format. | PM@, Admin@ | Strict Sphinx build exit 0. |
| `docs/Jarvis Contracts/change.md` | Replaced by two-part Change (Definitions + Template). **1:1:** Goals table, Findings table, Verification Diet. **Tailored:** crew topology, Resource Mutex, ontology binding table, baseline-failure rule, infrastructure confirmation, Fast/Re-Integration, statistics, clean-tree + detach, Retro; clean-tree VSIX check moved to Tester's Acceptance Testing Goal; **K116 shim** keeps `### Test Execution` and `## User Validation` (parsed by `scripts/check_contract_needs.py`); `Related GitHub Issue(s)` header. | PM@, Admin@, Developer, Tester, Quality | Template parsed with `check_contract_needs.parse_user_validation` / `parse_test_execution`; `scripts/test_check_contract_needs*.py` 24 tests OK. |
| `docs/Jarvis Contracts/process-change.md` | Two-part form; Definitions keep applicability (incl. shared skills path), crew execution, consultation, `src/tests/` sweep with escalation to mixed Change, manual same-kind review with four limits and `git grep` inventory. Process Change `User Validation` Goal moves to Project Manager (Q1). | PM@, Admin@ | Strict Sphinx build exit 0. |
| `docs/Jarvis Contracts/model-considerations.md` (new, single document); `docs/model-considerations.md` **deleted** (F1, User request 2026-12-18) | New Contract kind (Q5), upstream template kept (Decision and Agent files Goals owned by Admin, User-checked; Records `### Decision` / `### Applied`). Single place for model information: its Definitions now hold the Min Index table, the current mapping (agreed 2026-12-11, folded from the guide), the selection and economy rules, the `jarvis.model-costs` workflow, and a Jarvis Execution line (a refresh runs in a crew per `change.md`; crew/`development` holds, integration and closure follow Change). Jarvis-only Resources/Integration rows dropped from the instance template. Min Index values are the lower bounds of the former Intelligence Ranges (bands kept in the cells); derived, open for User confirmation. A refresh updates the mapping in the Definitions; a change to the rules runs under Process Change. References updated: `docs/index.rst` toctree, `process-change.md`, `index.md`, `Admin.md`, `jarvis.model-costs` SKILL.md; the instruction and `project.toml` name only the Contract kind. | PM@, Admin@ | Strict Sphinx build exit 0 (no link to the guide remains); four pinned/matching Vitest suites 78 tests passed; `test_check_contract_needs*.py` OK; `git grep` finds no remaining `docs/model-considerations.md` reference outside this Contract and closed Contracts. |
| `docs/Jarvis Contracts/index.md` | Registry lists five processes, routing and toctree incl. Model Considerations. | PM@ | Strict Sphinx build exit 0. |
| `docs/Jarvis Contracts/release.md` | **Unchanged (Option A, approved by PM):** three suites pin its text verbatim (`docs-workflow`, `release-channel`, `release-notes-publication-system`). Migration, those tests, and release ownership shifts follow in a Change bundled with K116. | PM@ | Vitest of the four matching suites: 4 files, 78 tests passed. |
| `docs/Jarvis Actors/{Admin,Developer,Project Manager,Quality,Tester,index}.md` | **1:1:** Developer and Tester Diet text, Quality reviews recorded results first. **Tailored/kept:** Admin root vs. crew scope and `src/tests/` sweep, PM crew mutex/closure/back-merge, Quality baseline rule and release `Public content approval`. PM owns Process Change `User Validation`; Admin owns `Decision`/`Agent files`; Retro is one-round `syspilot.retro`. **Held (Option A):** Technical Writer owning `docs/releasenotes.md`, PM owning the Release process. Architect, Research, Technical Writer cards unchanged. | Admin@, PM@, Developer, Tester, Quality (described actors) | Strict Sphinx build exit 0; no test references `docs/Jarvis Actors`. |
| `.github/instructions/contract-handling.instructions.md` | **1:1:** Goal states, Definitions re-read on ACK. **Kept:** Contract-Scoped Memory (Q4), plus `model-considerations` kind. | PM@, Admin@ | Filename unchanged (`.gitignore` exception). |
| `.github/skills/syspilot.*` → `actor-context/jarvis/skills/` (commit `2833cde`) | **1:1** upstream v0.13.0 skills plus new `syspilot.retro` (only the Jarvis-authored `test_contract_stats.py` was added; 3 tests OK against upstream `contract_stats.py`). Old repo copies removed; no tracked file references the old path. Actors add their own `## Actor-Skills` entries. | PM@, Admin@ | Smoke runs of `get_need_links.py`, `analyze_mece.py`, `analyze_trace.py` from Crew1 exit 0; `contract_stats.py --help` OK. |

## Quality Review

**Status:** blocked<br>
**Current judgment:** `blocked` at `bfad59df`: `proceed` was reached at `4bec47ad` and the User then requested a change (F1). The three minor observations below stay as recorded.

### Applied Review Methods

| Method | Affected document and kind | Selected peer set | Evidence | Findings | Limits |
|---|---|---|---|---|---|
| Manual same-kind comparison: overlap/duplication, contradiction, coverage, responsibility boundaries | Templates: `docs/Jarvis Contracts/change.md`, `process-change.md`, `model-considerations.md` | Templates `change.md`, `process-change.md`, `model-considerations.md`, `release.md` (unchanged); registry/method `index.md`, `contract-documents.md`; upstream `profiles/tool-dev/contracts/{change,process-change}.md` at `v0.13.0` | `4bec47ad`: Goal tables, Status vocabulary, Handover-log columns, Findings table and Definitions read against each other and upstream. The `## User Validation` and `### Test Execution` headings that `scripts/check_contract_needs.py` parses are kept in `change.md`. | No finding. Observation 1: `model-considerations.md` Execution says the Contract "runs like a Process Change" but has no Quality Goal, so model refreshes lose the Quality peer review and `src/tests/` sweep that the old Process Change route gave; this follows User decision Q5 and upstream, and the User checks both Goals. Observation 2: this instance's `## Closure` text still names the "two-stage crew Retro" that the Actors index and Project Manager card replace with `syspilot.retro`. | Reviewer-enumerated peers, not script-discovered; unlisted peers unexamined; reading-based judgment may differ between readers; clean result covers listed peers only |
| Manual same-kind comparison: role cards | `docs/Jarvis Actors/{Admin,Developer,Project Manager,Quality,Tester,index}.md` | The same six cards plus `Architect.md`, `Research.md`, `Technical Writer.md` (unchanged); upstream `profiles/tool-dev/actors/Quality.md` | `4bec47ad`: ownership of `User Validation` (Process Change: Project Manager; Change: Quality), `Decision`/`Agent files` (Admin), Retro (`syspilot.retro`) and the Diet text agree across cards, the Contract definitions and the Actors index. Held shifts (Technical Writer owns release notes, Project Manager owns Release) are stated as Option A gaps in `index.md`, `contract-documents.md` and this Contract. | No finding. Observation 3: this instance's `## User Validation` text (written under the previous template) has Quality present to the User, while the migrated Quality and Project Manager cards give that to the Project Manager for later Process Changes. This Contract follows its own text. | As above |
| Manual same-kind comparison: instruction and shared skills | `.github/instructions/contract-handling.instructions.md`; `actor-context/jarvis/skills/syspilot.*` | Previous instruction text at `development`; upstream `profiles/tool-dev/skills/*` and `instructions/` at `v0.13.0` | Byte comparison of all ten upstream skill files against the shared folder after normalizing line endings: identical (`test_contract_stats.py` is the only local addition). Retained `Contract-Scoped Memory` section matches the `memory/contract-<kind>.md` convention. `git grep` for `.github/skills/syspilot` in the repository finds no reference outside closed Contracts. | No finding. | As above |
| Automated supporting checks | The changed documents and the four test suites that pin their text | not applicable: command scope | `4bec47ad`, run by Quality: `python -m sphinx -b html docs docs/_build/html -W --keep-going -E` exit 0; `npx vitest run` of `docs-workflow`, `legacy-change-generator-retired`, `release-channel`, `release-notes-publication-system` 4 files, 78 passed; `python -m unittest discover -s scripts -p "test_check_contract_needs*.py"` 24 OK; `analyze_mece.py` ran from the Crew1 working directory against the shared skill path. | No finding. | The build proves link and syntax integrity and the tests prove only their pinned phrases; neither proves semantic consistency. |

Enumerate peers for every affected document, explain same-kind selection, and explicitly record when none are found. Needs-based tools read specification Needs rather than Markdown peers. The semantic comparison retains all four limits stated above alongside supporting checks.

### Open Findings

Keep only current findings; resolve each through its artifact owner, and let Quality confirm the outcome. An unresolved finding keeps the judgment `blocked`.

| Artifact | Current issue | Required outcome |
|---|---|---|
| F1: docs/model-considerations.md, docs/Jarvis Contracts/model-considerations.md | The User wants one place for model information: the Contract kind is not adopted as upstream defines it, and the separate guide stays. The Contract now carries Jarvis-only Execution, Resources and Integration rows, derives Min Index from the guide's Intelligence Range and points to the guide for rules and the current mapping, so the information is split across two documents. | Simplest: adopt upstream model-considerations.md as the single document (Min Index table, Cost and Recommendation rules, Decision and Applied records in the instance) and delete docs/model-considerations.md; put what must survive of the guide (current mapping, selection rules) into the Contract's Definitions. Then update every reference (index.rst, Admin.md, index.md, process-change.md, contract-documents.md, contract-handling.instructions.md, jarvis.model-costs skill, .syspilot/project.toml), run the strict build and the pinned suites, and record it. Admin states where the current mapping lives and how the Contract runs in a crew without the Jarvis-only rows, or drops those rows. |

## User Validation

**Recorded by:** Quality<br>
**Status:** pending

After Quality's `proceed` (`Open Findings` is `None`), `Quality@Crew1` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User reviews the outcome and communicates the decision directly to `Quality@Crew1`, who records it here; a review judgment or forwarded claim from another actor does not replace this decision. Once `accepted`, `Quality@Crew1` hands responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew1` transfers responsibility to the artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's handoff until the decision is recorded.

**Decision and evidence:** changes requested by the User on 2026-12-18 (chat): the guide `docs/model-considerations.md` is to be removed and only the Model Considerations Contract is to apply, so the information sits in one place. Routed to Admin as F1.

## Closure

**Status:** pending

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `process-change-syspilot-v0-13`, integrates `feature/process-change-syspilot-v0-13` via the Fast Path or Re-Integration Path (keeping `development` held while `Crew1` merges `development`, re-runs applicable checks, and `Quality@Crew1` performs a delta-check when `development` advanced with overlapping changes), runs `syspilot.contract-statistics`, completes the checklist below, sets header Status `closed` and Closure Status `complete`, and commits that closed Contract state on `development` while still holding `development`. Only after the closure commit exists on `development` does `Project Manager@` verify `git -C Crew1 status --short` is empty and `git -C Crew1 checkout --detach development` succeeds (keeping `Crew1` held and escalating if either check fails) before releasing `development` and `Crew1` (and triggering the two-stage crew Retro when more than one crew is active), so another Contract never touches `development` or `Crew1` before closure is committed and the crew worktree is clean.

- [ ] Intent is approved and Contract release is approved.
- [ ] Every included changed document has completion evidence.
- [ ] Affected process-owner and described-actor consultations are recorded and addressed.
- [ ] Quality recorded the peer sets, reading evidence, findings, and all four limits.
- [ ] Quality's current judgment is `proceed` and Open Findings contains `None`.
- [ ] The User accepted the observable outcome, or explicit User delegation is recorded in the artifact row.
- [ ] Every included row is terminal and the current blocker is `none`.
- [ ] The integration commit on `development` is recorded.
- [ ] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [ ] Header Status is `closed`, the final Contract state and owned artifacts are committed together on `development`, and `Crew1` is verified clean (`git status --short` empty) and detached onto `development` before `development` and `Crew1` are released.

**Final outcome:** pending
