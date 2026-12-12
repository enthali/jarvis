# Process Change Contract: change-vsix-list

**Status:** closed<br>
**Process owner:** Admin<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew1<br>
**Current blocker:** none<br>
**Created:** 2026-12-12<br>
**Operation Mode:** Autonomous as defined in the [Change template](change.md); `Contract release` and `User validation` stay User-owned. Nothing is published beyond `development`.

## Handover log

Format owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The handover goes to the next actor that follows from the logical flow of the Contract. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|--|--|--|--|--|
| 2026-12-12 | 16:27 | Project Manager | Admin | Contract released by the User; scope is change.md only (release.md has no VSIX list). Admin decides the release-set source. |
| 2026-12-12 | 16:26 | Admin | Quality@Crew1 | Updated `docs/Jarvis Contracts/change.md` Test Execution to derive the VSIX build set from `.github/workflows/release.yml` (8 packages today), confirmed no fixed VSIX lists remain in `release.md` or role cards, recorded `Project Manager@` and `Quality@Crew1` consultation confirmations (with `65/65` Vitest count), and verified Sphinx (`-W`) and `git diff --check`. Handing over for peer review. |
| 2026-12-12 | 16:38 | Quality@Crew1 | Project Manager | Quality judgment `proceed` with no open findings; User accepted the workflow-derived VSIX scope. Handing off for integration and closure. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** Project Manager confirmed the User approved Contract release before `41a96f72` (2026-12-12 16:24:22 CET); the exact approval time was not recorded. This supersedes the first handover row's erroneous 16:27 time; the handover commit records 16:24 CET.

**Goal and value:** The Change template no longer hard-codes the VSIX package list. Quality builds the VSIXs of the workspace release set, so a new or split package (such as the Outlook split, K106) cannot leave the Test Execution step stale. Origin: Quality@Crew1 finding in K108 (backlog K109).

**Scope:** `docs/Jarvis Contracts/change.md` (Test Execution paragraph, which lists six VSIX: core, pim, recorder, mcp, flow, kanban). `docs/Jarvis Contracts/release.md` is checked for the same list; the first search found none. Admin decides the derivation source of the release set (for example the packages that `release.yml` builds) and states it in the template.

**Observable outcome:** `change.md` names no fixed package list and states where Quality derives the release set; the derived set matches the packages `release.yml` publishes today; no other Contract document lists VSIX names.

## Artifacts, Ownership And Process Gates

**Ownership:** This table states each included artifact or gate owner once; section headings name no artifact owner.<br>
**Scope change:** If intent widens after a row is terminal, return intent to `draft` for renewed approval; each affected owner reopens its row or records why its evidence remains applicable.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, scope, and observable outcome approved | approved |
| Contract release | yes | User | Explicit authorization to start artifact work; Project Manager confirmed approval before `41a96f72` (2026-12-12 16:24:22 CET), exact time not recorded | approved |
| Version control | yes | Project Manager | Local branch `feature/process-change-change-vsix-list` squash-integrated into `development` at closure and commit recorded; integrated 486ca9f0 | integrated |
| Changed process documents | yes | Admin | Included documents, rationale, applicable checks (including `src/tests/` sweep on touched process documents), and affected process-owner and described-actor consultations are linked | complete |
| Quality review | yes | Quality | Same-kind comparison and independent checks recorded below at `4f54f07a`; no open findings | proceed |
| User validation | yes | User | Accepted the workflow-derived VSIX scope directly to Quality@Crew1 | accepted |
| Closure | yes | Project Manager | Closure checklist satisfied | complete |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `process-change-change-vsix-list` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `Crew1` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `Crew1` across the entire Contract, `release-slot` across a Release, and `development` during its declared closure/re-integration phases), and because holds and queues are keyed by actor, a crew actor acquiring `Crew1` queues behind `Project Manager@`'s hold and self-deadlocks. Process Change uses no host test environments.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew1` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `process-change-change-vsix-list`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew1` and all `Current responsibility` writes on `feature/process-change-change-vsix-list` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew1` is verified clean (`git -C Crew1 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `process-change-change-vsix-list`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew1` clean-tree + detach verification onto `development` before releasing `development` and `Crew1` as specified in `Closure`. |

## Version Control

**Status:** integrated<br>
**Integration target:** `development`<br>
**Working branch:** `feature/process-change-change-vsix-list`<br>
**Integration evidence:** `486ca9f0` on `development` (Fast Path, no overlap)

## Changed Process Documents

**Status:** complete

| Document | Change and rationale | Consultations | Check and evidence |
|---|---|---|---|
| `docs/Jarvis Contracts/change.md` | Replaced the hard-coded six-package VSIX list (`core, pim, recorder, mcp, flow, kanban`) in `Test Execution` with deriving the release set directly from `.github/workflows/release.yml` (`every VSIX that .github/workflows/release.yml packages`); verified `docs/Jarvis Contracts/release.md` and `docs/Jarvis Actors/` contain no fixed VSIX list. | `Project Manager@` (process owner of Change: confirmed 2026-12-12 16:25 CET, no findings), `Quality@Crew1` (executes the step: confirmed 2026-12-12 16:26 CET, no blockers; noted `release.yml` packages 8 VSIXs matching GitHub Release assets and corrected Vitest count to `65/65`) | Strict Sphinx HTML build (`python -m sphinx -b html docs docs/_build/html -W --keep-going -E`: 0 warnings, 106 files); `git diff --check development` clean; `src/tests/` sweep (`npx vitest run src/tests/legacy-change-generator-retired.test.ts src/tests/release-channel.test.ts src/tests/release-notes-publication-system.test.ts`: 3 files / 65 tests passed). |

## Quality Review

**Status:** proceed<br>
**Current judgment:** Proceed. The Change template uses the workflow's package steps instead of an embedded list; Clean-tree packaging and archive evidence remain required. No release publication or host testing was performed for this process-only change.

### Applied Review Methods

| Method | Affected document and kind | Selected peer set | Evidence | Findings | Limits |
|---|---|---|---|---|---|
| Manual same-kind comparison and relationship review: overlap/duplication, contradiction, coverage, responsibility boundaries | `docs/Jarvis Contracts/change.md`; template | `docs/Jarvis Contracts/release.md` and `docs/Jarvis Contracts/process-change.md`, the other canonical templates in the process registry | At `4f54f07a`, compared Change Test Execution with Release Preflight, Infrastructure Impact, Release Verification and Publication, and with Process Change's scope, Changed Process Documents and Quality Review. Traced Change's new reference to workflow packaging, GitHub draft assets and Marketplace publication, and checked the Quality and Admin role boundaries. | No new overlap, contradiction, coverage gap or ownership collision: Quality builds and inspects for a Change without publishing; Release preflight and publication stay Admin-owned; Process Change reviews process documents without product packaging. No fixed VSIX list in the peers or role cards. The Release introduction's pre-existing Marketplace generalization does not change this scope: `core-gh` is GitHub-only. | Reviewer-enumerated peers, not script-discovered; unlisted peers unexamined; reading-based judgment may differ between readers; clean result covers listed peers only. Needs-based discovery does not analyze these Markdown templates. |
| Automated supporting checks | `docs/Jarvis Contracts/change.md` | not applicable: build, test sweep and committed snapshot checks | At `4f54f07a`: `python -m sphinx -b html docs docs/_build/html -W --keep-going -E` passed (106 sources, zero warnings); `git diff --check development...4f54f07a` passed. `npx --no-install vitest run src/tests/legacy-change-generator-retired.test.ts src/tests/release-channel.test.ts src/tests/release-notes-publication-system.test.ts` passed 65/65; the wider workflow-reference sweep added `npx --no-install vitest run src/tests/extension-readiness-disclosure.test.ts src/tests/release-oidc-publishing.test.ts`, passed 21/21. | Native comparison of workflow steps and asset globs: 8 packages built and 8 GitHub assets, identical sets; Marketplace has 7 (excludes `core-gh`). The template has one changed paragraph. | Checks establish current package membership and document/test health, not semantic consistency or a live package build. |

Enumerate peers for every affected document, explain same-kind selection, and explicitly record when none are found. Needs-based tools read specification Needs rather than Markdown peers. The semantic comparison retains all four limits stated above alongside supporting checks.

### Open Findings

Keep only current findings; resolve each through its artifact owner, and let Quality confirm the outcome. An unresolved finding keeps the judgment `blocked`.

| Artifact | Current issue | Required outcome |
|---|---|---|
| None | None | None |

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After Quality's `proceed` (`Open Findings` is `None`), `Quality@Crew1` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User reviews the outcome and communicates the decision directly to `Quality@Crew1`, who records it here; a review judgment or forwarded claim from another actor does not replace this decision. Once `accepted`, `Quality@Crew1` hands responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew1` transfers responsibility to the artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's handoff until the decision is recorded.

**Decision and evidence:** The User explicitly selected `accepted` in the K109 User Validation prompt on 2026-12-12 at 16:38 CET. Quality presented the verified outcome: the Change template at `11e30255` derives the VSIX set from the release workflow, currently eight GitHub VSIXs, seven of which are also published to the Marketplace. No template changes followed the reviewed revision `4f54f07a`.

## Closure

**Status:** complete

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `process-change-change-vsix-list`, integrates `feature/process-change-change-vsix-list` via the Fast Path or Re-Integration Path (keeping `development` held while `Crew1` merges `development`, re-runs applicable checks, and `Quality@Crew1` performs a delta-check when `development` advanced with overlapping changes), runs `syspilot.contract-statistics`, completes the checklist below, sets header Status `closed` and Closure Status `complete`, and commits that closed Contract state on `development` while still holding `development`. Only after the closure commit exists on `development` does `Project Manager@` verify `git -C Crew1 status --short` is empty and `git -C Crew1 checkout --detach development` succeeds (keeping `Crew1` held and escalating if either check fails) before releasing `development` and `Crew1` (and triggering the two-stage crew Retro when more than one crew is active), so another Contract never touches `development` or `Crew1` before closure is committed and the crew worktree is clean.

- [x] Intent is approved and Contract release is approved.
- [x] Every included changed document has completion evidence.
- [x] Affected process-owner and described-actor consultations are recorded and addressed.
- [x] Quality recorded the peer sets, reading evidence, findings, and all four limits.
- [x] Quality's current judgment is `proceed` and Open Findings contains `None`.
- [x] The User accepted the observable outcome, or explicit User delegation is recorded in the artifact row.
- [x] Every included row is terminal and the current blocker is `none`.
- [x] The integration commit on `development` is recorded.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`, the final Contract state and owned artifacts are committed together on `development`, and `Crew1` is verified clean (`git status --short` empty) and detached onto `development` before `development` and `Crew1` are released.

**Final outcome:** The Change template derives the VSIX build set from `.github/workflows/release.yml` instead of a fixed six-package list; accepted by the User; squash-integrated into `development` at 486ca9f0 (Fast Path). Correction: the approval time recorded as 16:27 CET at release was an estimate; git shows approval before 16:24:22 (`41a96f72`), exact minute unknown. Quality superseded it without rewriting the append-only log.
