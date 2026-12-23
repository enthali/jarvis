# Change Contract: actor-memory-learning-rules

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew2<br>
**Current blocker:** none<br>
**Created:** 2026-12-17<br>
- **Operation Mode**: **autonomous** — every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-17 | 22:47 | Project Manager | Architect | User approved Contract release (autonomous mode) at 22:47 CET; handing off for Product Specification. |
| 2026-12-17 | 22:58 | Architect | Developer | Specified the two rules verbatim (`SPEC_ACTOR_MEMORYLEARNING`); the combined size becomes 4,757 bytes, above the 4,500 cap, so the cap is raised to 5,000 in spec and test; edits needed in `actorAgent.test.ts`, the memory asset and the packaging check. |
| 2026-12-17 | 22:55 | Developer | Technical Writer | Appended the two bullets to the memory asset (4,757 bytes), raised the test cap to 5,000 and added the two invariants; 6 Needs set `implemented`; 283 tests, lint, compile and strict docs pass. No packaging check exists beyond the provisioning tests (Admin confirms). |
| 2026-12-17 | 22:55 | Technical Writer | Admin | Swept user-facing docs (`README.md`, `docs/user guides/core.md`, `docs/user guides/getting-started.md`, `packages/core/README.md`, `CONTRIBUTING.md`): all reference `jarvis-actor.memory.instructions.md` by file and intent only, with no rule count or 4,500-byte cap stated; Documentation impact set to `not applicable`. |
| 2026-12-17 | 22:57 | Admin | Tester | No infrastructure change; lint, compile, 7 provisioning/manifest suites (93/93) and `vsce package` for `packages/core` pass at `5d42ca1e`; no separate packaging size check exists; Needs check shows only the Project Manager section finding for `US_ACTOR_MEMORYLEARNING`. |
| 2026-12-17 | 22:59 | Tester | Quality | Test design complete: 7 requirement tests in `src/tests/actor-memory-learning-requirements.test.ts` and `AC_ACTOR_MEMORYLEARNING_JOURNEY`; no findings. Check yourself that kernel and authoring files are unchanged on the branch. |
| 2026-12-17 | 23:02 | Quality | User | Quality review `proceed` (`Open Findings`: `None`) at `be701b61`: verified via `git diff` that only `jarvis-actor.memory.instructions.md` changed in `packages/` (+2 verbatim rules; kernel, authoring, and runtime untouched), MECE/Trace clean (0 findings / 0 unresolved across 7 Needs), 9 suites (113/113), lint (0 warnings), compile, strict docs (0 warnings), and `jarvis-core` VSIX (61 files, both rules verified) passed. Handing off for User Validation (`US_ACTOR_MEMORYLEARNING` / `AC_ACTOR_MEMORYLEARNING_JOURNEY`). |
| 2026-12-17 | 23:33 | Quality | Project Manager | User accepted `US_ACTOR_MEMORYLEARNING` (review-only decision, 2026-12-17 23:33 CET). `check_contract_needs.py` and strict docs build verified. Handing off for integration and closure. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved adding the two outcome-learning and consolidation rules to `jarvis-actor.memory.instructions.md` and starting K135 on `Crew2` on 2026-12-17 at 22:15 CET.

### Goal

Improve the quality and generalization of Actor memory (K135) by adding two concise learning and consolidation rules to the bundled Core asset `packages/core/assets/instructions/jarvis-actor.memory.instructions.md` (and aligning the corresponding specifications/tests), so Actors capture actionable decision-level insights and consolidate superseded rules rather than accumulating incident descriptions.

### Value

- Raises the signal-to-noise ratio of every Actor's persistent memory across all Jarvis workspaces (automatically rolled out via `provisionModuleAssets`).
- Prevents rule accumulation and symptom logging by explicitly instructing Actors to derive the better decision, its applicability conditions, and to consolidate existing entries when a newer insight generalizes or supersedes them — without adding any extra workflow or ceremony.

### Scope

- **Bundled Core memory instruction (`packages/core/assets/instructions/jarvis-actor.memory.instructions.md`):** Add exactly these two rules (preserving all eight existing rules unchanged):
  - `- Learn from outcomes: identify which decision would have produced a better outcome, why, and under which conditions it applies. Preserve actionable insights that improve future decisions, not descriptions of what went wrong.`
  - `- When new learning supersedes or generalizes existing knowledge, consolidate the affected entries into the simplest actionable guidance.`
- **Specifications/Needs, tests, and documentation:** Update active specifications/Needs describing `jarvis-actor.memory.instructions.md` (e.g. `REQ_MOD_ACTORRULES` / `SPEC_MOD_ACTORRULES` if they specify memory-instruction clauses), add/update automated tests verifying the bundled instruction content and provisioning, and check whether user-facing documentation needs any note.
- **Scope boundary:** No changes to `jarvis-actor.kernel.instructions.md`, `jarvis-actor.authoring.instructions.md`, `assetProvisioning.ts`, runtime TypeScript behavior, or add-on packages.

### Observable Outcome

- `packages/core/assets/instructions/jarvis-actor.memory.instructions.md` contains both new rules verbatim alongside the existing eight rules, and the packaged `jarvis-core` VSIX carries the updated file.
- Automated tests, zero-warning lint (`npm run lint` — 0 errors and 0 warnings), strict Sphinx/Needs build (`docs/build.ps1 -Clean`), and clean VSIX packaging pass.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; approved 2026-12-17 22:47 CET | approved |
| Version control | yes | Project Manager | Local branch `feature/actor-memory-learning-rules`; squash-integrated into `development` at `56bb5040`; the branch is retained | merged 56bb5040 |
| Product specification | yes | Architect | Changed specification artifacts are linked and checked | complete |
| Infrastructure impact | yes | Admin | Affected infrastructure artifacts are updated, or none is affected; workflow, CI and packaging impacts are confirmed against the infrastructure, not inferred from a Needs-only impact query | complete |
| Documentation impact | yes | Technical Writer | User-facing docs swept (`README.md`, `docs/user guides/core.md`, `docs/user guides/getting-started.md`, `packages/core/README.md`, `CONTRIBUTING.md`); none list individual memory rules, rule count, or the 4,500-byte cap; no user-facing doc update needed | not applicable |
| Implementation and unit verification | yes | Developer | Changed code and passing unit tests are recorded | complete |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | complete |
| Quality review and test execution | yes | Quality | Current judgment is `proceed` and `Open Findings` is `None` | complete |
| User validation | yes | User | User accepted `US_ACTOR_MEMORYLEARNING` (review-only decision, 2026-12-17) | accepted |
| Closure | yes | Project Manager | Final outcome, integration commit `56bb5040`, and contract statistics (`.syspilot/stats/actor-memory-learning-rules-stat.md`) are recorded | closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `actor-memory-learning-rules` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@CrewN` acquires `main` only during Release `Publication`). Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew2` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `actor-memory-learning-rules`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew2` and all `Current responsibility` writes on `feature/actor-memory-learning-rules` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew2` is verified clean (`git -C Crew2 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `actor-memory-learning-rules`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew2` clean-tree + detach verification onto `development` before releasing `development` and `Crew2` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | not applicable: Core instruction asset change only; no Outlook COM interaction | not applicable: Core instruction asset change only; no Outlook COM interaction |
| `hw-win-sandbox` (Windows Sandbox VM) | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change |
| `hw-edh` (shared-profile Extension Development Host) | not applicable: instruction asset content and VSIX packaging are verified via automated tests and VSIX inspection | not applicable: instruction asset content and VSIX packaging are verified via automated tests and VSIX inspection |

## Product Specification

**Status:** complete

### Affected Artifacts

Impact query: `get_need_links.py REQ_MOD_ACTORRULES --depth 2 --direction both --flat --no-build` (candidate list; dispositions below).

| Artifact | Change | Rationale |
|---|---|---|
| `US_ACTOR_MEMORYLEARNING` | added | Outcome-only story for the two behaviors (ACs 1-3). |
| `REQ_ACTOR_MEMORYLEARNING` | added | Two rules in `jarvis-actor.memory.instructions.md`; existing eight rules, kernel and authoring files unchanged. |
| `SPEC_ACTOR_MEMORYLEARNING` | added | Verbatim bullets, size decision and checks. |
| `REQ_MOD_ACTORRULES` | modified (AC-9) | Memory file baseline names the new rules; combined size `~3-5 KB`. Set to `approved` until the Developer confirms. |
| `SPEC_MOD_ACTORRULES` | modified (AC-7) | Cap raised from 4,500 to 5,000 bytes. Set to `approved`. |
| `SPEC_ACTOR_SKILLS` | modified | Two statements of the 4,500 cap now say 5,000. Set to `approved`. |
| `REQ_ACTOR_SKILLS` | no change | Refers to the budget only via `REQ_MOD_ACTORRULES` AC-9, without a number. |
| `US_MOD_ACTORRULES`, `REQ_MOD_ACTORRULES_MIGRATE`, `REQ_MOD_SKILL_PROVISION`, `REQ_MOD_SKILL_OPTOUT`, `SPEC_MOD_SKILL_PROVISION`, `SPEC_MOD_SKILL_MANIFEST`, `SPEC_MOD_CORE_PKG`, `REQ_RES_INSTRUCTIONS`, `SPEC_RES_INSTRUCTIONS`, other impact hits | no change | Delivery mechanism, opt-out and other rule files are untouched. |
| `AC_MOD_ACTORRULES_JOURNEY` | no change by Architect | Tester decides in Test Design whether it needs a step. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| New US/REQ/SPEC trio instead of only editing `REQ_MOD_ACTORRULES`: the rules are a separate behavior (memory quality) from file delivery. | `US_ACTOR_MEMORYLEARNING`, `REQ_ACTOR_MEMORYLEARNING`, `SPEC_ACTOR_MEMORYLEARNING` in `docs/*/*_actor.rst`. |
| Raise the 4,500-byte cap to 5,000 rather than shorten existing rules. Reason: the current total is 4,391 bytes and the two verbatim rules add about 366 bytes (4,757 total), and the Contract keeps the eight existing rules unchanged. Cheap to reverse. | Computed from `packages/core/assets/instructions/jarvis-actor.{kernel,memory,authoring}.instructions.md`; test cap at `src/tests/actorAgent.test.ts` (`toBeLessThanOrEqual(4500)`). |
| New Needs `approved`; modified `implemented` Needs set to `approved` for the Developer to return to `implemented`. | `settle-draft-specifications.test.ts` rules. |
| `.\docs\build.ps1` passes (0 warnings, sphinx-needs checks); spec Vitest suites (`acceptance-criteria-format`, `user-story-personas-and-acs`, `settle-draft-specifications`) 24/24. | Run at this commit. |
| No User review points: no behavior, interface or setting changes. | - |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| CI, workflow, scripts, `.gitignore`, `.vscode`, test environments, manifests | none | Diff `ad17bb1e..5d42ca1e` touches none of them; the asset stays tracked under `packages/core/assets/`; `git status --short` empty. |
| Lint and build | none | `npm run lint` 0 warnings; `npm run compile:packages` ok. |
| Test tooling | none | `npx vitest run` of `actorAgent`, `actor-autoprovision-default`, `worktree-asset-provisioning`, `worktree-asset-provisioning-journey`, `ahp-interface-surface`, `resource-tree-provider`, `manifest-invariant` (`--testTimeout=60000 --maxWorkers=2`) @ `5d42ca1e`: 7 files, 93 passed. |
| Packaging | none | `npx vsce package --no-dependencies` for `packages/core` ok (61 files); `vsce ls` lists `assets/instructions/jarvis-actor.memory.instructions.md`; temp VSIX deleted. No separate packaging size check exists beyond the provisioning tests. |
| Needs check | none | `check_contract_needs.py --base 2500378b~1`: only `US_ACTOR_MEMORYLEARNING` not named in User validation section (Project Manager's section). |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Where the two rules go | Appended verbatim after the Actor-Skills bullet of `jarvis-actor.memory.instructions.md`; the file keeps its CRLF line endings. | Shortening existing rules to stay under 4,500 bytes. | Out of scope per `SPEC_ACTOR_MEMORYLEARNING`; the combined size is 4,757 bytes as the spec states (kernel + memory + authoring), so the cap is 5,000. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/core/assets/instructions/jarvis-actor.memory.instructions.md` | Two bullets appended. | `npx vitest run src/tests/actor src/tests/asset src/tests/provision --testTimeout=60000`: 11 files, 283 passed; `npm run lint` 0 warnings; `npm run compile:packages` ok. |
| `src/tests/actorAgent.test.ts` | Size assertion 4500 to 5000; invariants `Learn from outcomes` and `supersedes or generalizes` added. | Same run (provisioning tests compare the provisioned file with the bundled asset). |
| `docs/userstories/us_actor.rst`, `docs/requirements/req_actor.rst`, `req_mod.rst`, `docs/design/spec_actor.rst`, `spec_mod.rst` | `US_`/`REQ_`/`SPEC_ACTOR_MEMORYLEARNING`, `REQ_MOD_ACTORRULES`, `SPEC_MOD_ACTORRULES`, `SPEC_ACTOR_SKILLS` set `approved` to `implemented`. | `docs\build.ps1 -Clean`: no warnings. |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Both rules verbatim, in order, after the eight existing bullets; frontmatter, title and the eight bullets pinned byte-for-byte; file has exactly ten bullets and nothing else | system | `REQ_ACTOR_MEMORYLEARNING` AC-1, AC-2; `SPEC_ACTOR_MEMORYLEARNING` AC-1 | `src/tests/actor-memory-learning-requirements.test.ts` |
| No added workflow: the new rules are single lines without tool, file, command, template or step wording | system | `REQ_ACTOR_MEMORYLEARNING` description; `US_ACTOR_MEMORYLEARNING` AC-3 | same file |
| `kernel + memory + authoring` is at most 5,000 and above the old 4,500 (the raise is needed); both specs state 5,000; kernel and authoring do not carry the new rules | system | `REQ_MOD_ACTORRULES` AC-9; `SPEC_ACTOR_MEMORYLEARNING` AC-2; `SPEC_MOD_ACTORRULES` AC-7 | same file |
| The asset folder is not excluded by `packages/core/.vscodeignore` and the file exists | system | `REQ_ACTOR_MEMORYLEARNING` AC-3 | same file |
| Provisioned copy equals the bundled file (workspace root and worktrees); developer invariants and the cap in `actorAgent.test.ts` | system | `SPEC_ACTOR_MEMORYLEARNING` AC-3 | existing `src/tests/actor-autoprovision-default.test.ts`, `worktree-asset-provisioning-journey.test.ts`, `actorAgent.test.ts` (not duplicated) |
| `AC_ACTOR_MEMORYLEARNING_JOURNEY` (4 steps: lesson as guidance, consolidation, no new procedure, restored file) | validation | `US_ACTOR_MEMORYLEARNING` AC-1..3 | `docs/acceptance/ac_actor_memorylearning.rst`, registered in `docs/acceptance/index.rst` |

Result: `npx vitest run src/tests/actor-memory-learning-requirements.test.ts`: 7 passed; ESLint 0 warnings; `docs/build.ps1 -Clean` 0 warnings; changing "which decision" in the asset fails 2 tests. `AC_MOD_ACTORRULES_JOURNEY` needs no step (delivery and opt-out are unchanged). Not tested offline: that an Actor really follows the rules (journey steps 1-3, User validation); that kernel and authoring are byte-unchanged (no stable baseline in a test; Quality can check `git diff` of the branch).

## Documentation Impact

**Status:** not applicable

| Document | Required update | Evidence |
|---|---|---|
| `README.md`, `docs/user guides/core.md`, `docs/user guides/getting-started.md`, `packages/core/README.md`, `CONTRIBUTING.md` | None. All user-facing documents reference `jarvis-actor.memory.instructions.md` by file name and intent (`Actor Memory Discipline rules`, Git-agnostic, provisioned by default, controllable via `jarvis.actor.provision.memory` / `jarvis.provisioning.assets`) and do not list individual rules, a rule count, or the 4,500-byte cap. No setting, command, tool, or UI changed. | Verified via workspace grep against `48573001`; no user-facing document made obsolete or inaccurate. |

## Quality Review

**Status:** proceed

**Current judgment:** Independent Quality Review at `be701b61` is `proceed` with `Open Findings` `None`. Verified via `git diff ad17bb1e..be701b61 -- packages/` that only `packages/core/assets/instructions/jarvis-actor.memory.instructions.md` changed (+2 verbatim rules appended after the 8 existing rules; `jarvis-actor.kernel.instructions.md`, `jarvis-actor.authoring.instructions.md`, `assetProvisioning.ts`, and all runtime TypeScript and add-on packages are completely untouched). Combined size cap raised cleanly from 4,500 to 5,000 bytes across specs and `src/tests/actorAgent.test.ts` (actual combined size: 4,757 bytes). MECE (0 structural findings across 7 Needs), Trace (0 unresolved targets), L0 User Story check (`US_ACTOR_MEMORYLEARNING`), 9 affected Vitest suites (113/113 passed), `npm run lint` (0 warnings), `npm run compile:packages`, strict Sphinx/Needs build (0 warnings), and `jarvis-core` VSIX archive inspection (61 files; both new rules confirmed inside packaged `extension/assets/instructions/jarvis-actor.memory.instructions.md`) all passed.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| `syspilot.mece` | 7 impacted Needs (`US_ACTOR_MEMORYLEARNING`, `REQ_ACTOR_MEMORYLEARNING`, `SPEC_ACTOR_MEMORYLEARNING`, `REQ_MOD_ACTORRULES`, `SPEC_MOD_ACTORRULES`, `SPEC_ACTOR_SKILLS`, `AC_ACTOR_MEMORYLEARNING_JOURNEY`), `--scope same-document` | `analyze_mece.py` @ `be701b61` after clean Sphinx build: 0 structural findings across all 7 Needs (`peers`: 0–18 per Need) | None | `AC_ACTOR_MEMORYLEARNING_JOURNEY` has 0 same-document peers |
| `syspilot.trace` | Same 7 impacted Needs, `--direction both --depth 2` | `analyze_trace.py` @ `be701b61`: 5–50 edges per Need, 0 unresolved targets | None; `US_ACTOR_MEMORYLEARNING` confirmed L0 technology-independent | Semantic review completed on all changed specs, asset, and tests |
| Full branch diff, asset, and VSIX review | `ad17bb1e..be701b61` (`jarvis-actor.memory.instructions.md`, `actorAgent.test.ts`, `actor-memory-learning-requirements.test.ts`, `ac_actor_memorylearning.rst`, `packages/core` VSIX) | `git diff ad17bb1e..be701b61 -- packages/` + packaged VSIX archive inspection | Confirmed verbatim 2-rule addition and zero changes to kernel, authoring, or runtime code | In-place VSIX packaging (`partial`, offline environment; `npm ci` not run from fresh clone) |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `actor-memory-learning-rules`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew2` and `actor-memory-learning-rules`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds every VSIX that `.github/workflows/release.yml` packages from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package directory packaged in `.github/workflows/release.yml`; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Strict Sphinx/Needs build (`full`) | `.\docs\build.ps1 -Clean` @ `be701b61` | pass: 0 warnings, 6131 needs/s, all sphinx-needs checks passed |
| Lint (`full`) | `npm run lint` @ `be701b61` | pass: 0 errors, 0 warnings |
| Workspace compile (`full`) | `npm run compile:packages` @ `be701b61` | pass: all 7 workspace packages compiled cleanly |
| Affected Vitest suites (`full`) | `npx vitest run src/tests/actor-memory-learning-requirements.test.ts src/tests/actorAgent.test.ts src/tests/actor-autoprovision-default.test.ts src/tests/worktree-asset-provisioning.test.ts src/tests/worktree-asset-provisioning-journey.test.ts src/tests/manifest-invariant.test.ts src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts --testTimeout=60000 --maxWorkers=2` @ `be701b61` | pass: 9 files, 113 passed, 0 failed |
| Needs status check (`partial`, pre-validation) | `python scripts/check_contract_needs.py --contract docs/changes/actor-memory-learning-rules.md --base 3d4f3d1f~1` @ `be701b61` | expected pre-validation only: `US_ACTOR_MEMORYLEARNING` not yet named in `User Validation` |
| VSIX packaging & archive inspection (`partial`, in-place offline) | `npx vsce package --no-dependencies` for `packages/core` @ `be701b61` (temp VSIX inspected and deleted) | pass: `jarvis-core` (61 files; both new rules verified inside `extension/assets/instructions/jarvis-actor.memory.instructions.md`) |

When `Quality@Crew2` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/actor-memory-learning-rules`.

## Open Findings

None.

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After `Quality@Crew2` records `proceed`, `Quality@Crew2` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User executes the validation procedures and communicates the decision directly to `Quality@Crew2`, who records it here. If the User accepts, `Quality@Crew2` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew2` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| `US_ACTOR_MEMORYLEARNING` (review-only decision; live acceptance journey not executed) | User reviewed the verified verbatim addition of the two rules to `packages/core/assets/instructions/jarvis-actor.memory.instructions.md`, the raised 5,000-byte budget, and the VSIX/test evidence and replied `accept`. | 2026-12-17 |

**Decision:** accepted (review-only decision; live journey not executed)

## Closure

**Status:** closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `actor-memory-learning-rules`, and integrates `feature/actor-memory-learning-rules`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/actor-memory-learning-rules` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew2` to merge `development` into `feature/actor-memory-learning-rules`, re-run affected tests, and perform a `Quality@Crew2` delta-check, then squash-merge `feature/actor-memory-learning-rules` into `development`.

After integration, `Project Manager@` runs `syspilot.contract-statistics`, completes the Closure checklist, sets the header Status `closed` and commits that closure on `development` while still holding `development`. Only after the closure commit exists does `Project Manager@` verify `git -C Crew2 status --short` is empty and `git -C Crew2 checkout --detach development` succeeds (keeping `Crew2` held and escalating if either check fails) before releasing `development` and `Crew2`, so another Contract never touches `development` or `Crew2` before closure is committed and the crew worktree is clean. When more than one crew is active, `Project Manager@` then triggers the two-stage crew Retro for participating roles (update own `context.md`, read same-role peer `context.md`, discuss/escalate contradictions; durable role rules are promoted later via `Admin@` under [Process Change](process-change.md)).

- [x] Every included artifact or gate has terminal status and completion evidence.
- [x] Intent and outcome are `approved`.
- [x] Quality has recorded `proceed`.
- [x] Open Findings contains `None`.
- [x] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [x] The feature branch is squash-integrated into `development`.
- [x] Current blocker is `none`.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`, committed on `development`, and `Crew2` is verified clean (`git status --short` empty) and detached onto `development` before `development` and `Crew2` are released.

**Final outcome:** Quality `proceed`, User accepted review-only validation (`US_ACTOR_MEMORYLEARNING`, 2026-12-17); squash-integrated into `development` at `56bb5040` (feature branch `feature/actor-memory-learning-rules` retained); contract statistics recorded at `.syspilot/stats/actor-memory-learning-rules-stat.md`.
