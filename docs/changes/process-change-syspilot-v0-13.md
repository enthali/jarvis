# Process Change Contract: syspilot-v0-13

**Status:** active<br>
**Process owner:** Admin<br>
**Current responsibility:** Admin<br>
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
| Changed process documents | yes | Admin | Included documents, rationale, applicable checks (including `src/tests/` sweep on touched process documents), and affected process-owner and described-actor consultations are linked | pending |
| Quality review | yes | Quality | Each affected document compared with listed same-kind peers; applicable checks verified; findings resolved; current judgment `proceed` | pending |
| User validation | yes | User | Observable outcome accepted or changes requested | pending |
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

**Status:** pending

| Document | Change and rationale | Consultations | Check and evidence |
|---|---|---|---|
| {path} | {what changed and why} | {affected process owner; described actor for a role card; their responses and disposition} | {applicable build/link/schema/`src/tests/` assertion check command and result, or review evidence} |

## Quality Review

**Status:** pending<br>
**Current judgment:** pending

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
**Status:** pending

After Quality's `proceed` (`Open Findings` is `None`), `Quality@Crew1` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User reviews the outcome and communicates the decision directly to `Quality@Crew1`, who records it here; a review judgment or forwarded claim from another actor does not replace this decision. Once `accepted`, `Quality@Crew1` hands responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew1` transfers responsibility to the artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's handoff until the decision is recorded.

**Decision and evidence:** pending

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
