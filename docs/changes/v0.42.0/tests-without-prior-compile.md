# Change Contract: tests-without-prior-compile

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew2<br>
**Current blocker:** none<br>
**Created:** 2026-12-12<br>
- **Operation Mode**: autonomous - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered. `Contract release` and `User validation` stay User-owned. Nothing is published beyond `development`.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-12 | 16:59 | Project Manager | Developer | Contract released by the User; Developer chooses and implements the approach. |
| 2026-12-12 | 17:04 | Developer@Crew2 | Quality@Crew2 | Added a workspace pretest compile; fresh-clone and compiled-tree full suites pass, with existing test coverage retained. |
| 2026-12-12 | 17:08 | Quality@Crew2 | User | Independently reproduced both baseline failures and verified exact `npm test` before and after build output exists. Lint, strict Sphinx and all eight release VSIX checks pass; no findings. User acceptance remains pending. |
| 2026-12-12 | 17:09 | Quality@Crew2 | Project Manager | User accepted K114 by review. Handing over for integration into `development`. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved via ask_user at 16:59 on 2026-12-12

### Goal

`npm test` passes on a fresh clone without a prior `npm run compile`. Two tests (`src/tests/entity-parity.test.ts`, `src/tests/recorder-build.test.ts`) read compiled output and fail without it; the fix lets the test run provide what they need (for example a `pretest` compile, or tests that build what they read). The Developer chooses the approach.

### Value

A contributor who clones the repository and runs `npm test` (as `CONTRIBUTING.md` asks) gets a green run instead of two failures that look like regressions. Found in K111 as inherited baseline failures at `4065190e` (Quality@Crew1).

### Scope

`package.json` test scripts and the two test files named above; `CONTRIBUTING.md` only if its listed check commands change. No product behavior, specification or release packaging changes.

### Observable Outcome

On a fresh clone without `out/` directories, `npm test` passes, including both tests; lint and the strict Sphinx build pass; the full suite on a compiled tree still passes.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; set by the User only | approved |
| Version control | yes | Project Manager | Local branch `feature/tests-without-prior-compile`; squash-integrated into `development` at closure; the branch is retained | merged 6bb5e95e |
| Product specification | not applicable: no product behavior or specification changes | Architect | Changed specification artifacts are linked and checked | not applicable |
| Infrastructure impact | not applicable: the test scripts are part of the Developer's artifact; no CI or workflow file changes (the Developer re-opens this row if one must change) | Admin | Affected infrastructure artifacts are updated, or none is affected; workflow, CI and packaging impacts are confirmed against the infrastructure, not inferred from a Needs-only impact query | not applicable |
| Documentation impact | not applicable: `CONTRIBUTING.md` changes only if its check commands change (the Developer re-opens this row then) | Technical Writer | Affected user-facing documents are updated | not applicable |
| Implementation and unit verification | yes | Developer | Fresh clone and compiled-tree `npm test` both pass `1,392` tests (`3` skipped); lint, strict Sphinx and seven sandbox VSIX builds pass | complete |
| Test design | not applicable: the change makes two existing tests independent of a prior compile; it adds no requirement-level test | Tester | Requirement-level tests and validation procedures trace to the changed specification | not applicable |
| Quality review and test execution | yes | Quality | At `c8d93b8e`, exact `npm test` passes in a fresh clone without `out/` and again with compiled output; lint, strict Sphinx and all eight release VSIX inspections pass. | proceed |
| User validation | yes | User | User accepted the fresh-clone result and the compile-on-test approach by review. | accepted |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `tests-without-prior-compile` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `Crew2` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations, and because holds and queues are keyed by actor, a crew actor acquiring `Crew2` queues behind `Project Manager@`'s hold and self-deadlocks.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew2` | `Project Manager@` | Acquired for `tests-without-prior-compile`. Authorizes dispatch writes in `Crew2` and all `Current responsibility` writes on `feature/tests-without-prior-compile` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew2` is verified clean (`git -C Crew2 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Acquired once free for `tests-without-prior-compile` at `Closure`; held across the squash-merge (Fast Path or Re-Integration), `syspilot.contract-statistics`, the `closed` Contract commit, and the `Crew2` clean-tree and detach verification before releasing `development` and `Crew2`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | not applicable | not applicable: no runtime behavior changes. |
| `hw-win-sandbox` (Windows Sandbox VM) | not applicable | not applicable: no runtime behavior changes. |
| `hw-edh` (shared-profile Extension Development Host) | not applicable | not applicable: no runtime behavior changes. |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| How the two tests get their compiled input | `pretest` runs `npm run compile:packages` | Build within tests; skip missing output | Existing workspace compilation provides Core output and declarations before Vitest starts, preserves both tests and their build checks, and fails explicitly if compilation fails. Every `npm test`, including filtered runs, now recompiles packages. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `package.json` | Added `"pretest": "npm run compile:packages"`; existing tests are unchanged. | Before the change, a fresh clone after `npm ci` reproduced the missing Core JS and Recorder TS compile failures. With the change, exact `npm test` on a separate fresh clone verified to have no package `out/` directories passed `94` suites, `1,392` tests, `3` skipped; a second exact `npm test` on that compiled tree passed the same counts. |
| Other checks | `npm run lint`; `python -m sphinx -b html docs docs/_build/html -W --keep-going -E -q`; fresh-clone `test-environments/windows-sandbox/Build-Vsix.ps1` | All pass; seven sandbox VSIXs built. Fresh-clone `npm ci` also reported `29` dependency audit advisories (13 moderate, 14 high, 2 critical), not assessed or changed in this scope. Quality's independent clean-tree release-package checks remain. |

## Quality Review

**Status:** proceed

**Current judgment:** Proceed at `c8d93b8e`. The only change outside this Contract is the npm `pretest` hook, which supplies compiled inputs before Vitest and stops the test invocation if compilation fails. Both existing tests run unchanged and pass. The contributor command and release packaging paths are unchanged; filtered `npm test` runs also compile all workspaces.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| pending | MECE (scope comparison) | Contract intent, root npm scripts, and the two affected tests | `git diff --check a8a94a85 c8d93b8e` passes; the only non-Contract hunk adds `pretest`. | Setup supplies output without replacing test assertions, changing product behavior, or changing the documented command. | No changed Needs or Need peer set. |
| Trace (execution path) | `npm test` through `pretest`, workspace compilation and Vitest; compare contributor guide and release build steps | Both failing test paths reproduced on the uncompiled baseline; both pass with the hook. The release workflow does not call `npm test`. | The compile provides Core output for the parity and Recorder checks without changing packaging. | No changed Need edges; checks ran locally on Windows, not in the release runner. |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `tests-without-prior-compile`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew2` and `tests-without-prior-compile`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds every VSIX that `.github/workflows/release.yml` packages from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package directory packaged in `.github/workflows/release.yml`; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row. For this change Quality also runs `npm test` from a fresh clone without compiled output.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Baseline failure reproduction | At `a8a94a85`, separate fresh clone, `npm ci --no-audit --no-fund`, no package `out/`, then `npm test -- src/tests/entity-parity.test.ts src/tests/recorder-build.test.ts` | `full` for the targeted baseline: expected failure in both files; Core `sessionLookup.js` is absent and Recorder's TypeScript setup fails. |
| Fresh-clone and compiled-tree full suites | At `c8d93b8e`, fresh clone, `npm ci --no-audit --no-fund`, verify no package `out/`, then exact `npm test` twice; check Core JS and declarations before the second run | `full`: both runs pass 94 suites and 1,392 tests with three skipped. The npm hook runs on both; the tracked tree stays clean. |
| Lint and documentation | At `c8d93b8e`, `npm run lint` and `python -m sphinx -b html docs docs/_build/html -W --keep-going -E -q` | `full`: both pass with zero warnings. |
| Release VSIX verification | At `c8d93b8e`, separate fresh clone, `npm ci --no-audit --no-fund`, `npm run compile`, `node packages/core/build.js --minify`, and `vsce package --no-dependencies` for every packaging directory in `.github/workflows/release.yml` | `full`: all eight packages build; archive identity, repository URL, entry point, README, and declared icon checks pass. No generated resource preparation or publication. |

When `Quality@Crew2` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/tests-without-prior-compile`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test caused by the change, unconfirmed against the original branch base, or preventing verification of its changed behavior (see `Test Execution`; confirmed inherited baseline failures that do not mask verification are recorded there and referred to `Project Manager@` for disposition). For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | None | None |

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After `Quality@Crew2` records `proceed`, `Quality@Crew2` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User executes the validation procedures and communicates the decision directly to `Quality@Crew2`, who records it here. If the User accepts, `Quality@Crew2` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew2` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| Review the approach: `npm test` on a fresh clone without prior compile is green. | The User selected “Per Review freigeben” after seeing the independent results and the trade-off for filtered test invocations. No separate User execution was reported. | 2026-12-12 |

**Decision:** Accepted by review; integration is limited to `development`.

## Closure

**Status:** closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `tests-without-prior-compile`, and integrates `feature/tests-without-prior-compile`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/tests-without-prior-compile` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew2` to merge `development` into `feature/tests-without-prior-compile`, re-run affected tests, and perform a `Quality@Crew2` delta-check, then squash-merge `feature/tests-without-prior-compile` into `development`.

After integration, `Project Manager@` runs `syspilot.contract-statistics`, completes the Closure checklist, sets the header Status `closed` and commits that closure on `development` while still holding `development`. Only after the closure commit exists does `Project Manager@` verify `git -C Crew2 status --short` is empty and `git -C Crew2 checkout --detach development` succeeds (keeping `Crew2` held and escalating if either check fails) before releasing `development` and `Crew2`.

- [x] Every included artifact or gate has terminal status and completion evidence.
- [x] Intent and outcome are `approved`.
- [x] Quality has recorded `proceed`.
- [x] Open Findings contains `None`.
- [x] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [x] The feature branch is squash-integrated into `development`.
- [x] Current blocker is `none`.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`, committed on `development`, and `Crew2` is verified clean (`git status --short` empty) and detached onto `development` before `development` and `Crew2` are released.

**Final outcome:** Accepted by the User through Quality's review (proceed, no findings). 
pm test passes from a fresh clone without prior compile and on a compiled tree (1,392 passed / 3 skipped each). Squash-integrated into `development` as `6bb5e95e` (Fast Path, closed 17:09). Quality noted a separate dependency-audit report outside this delta; triage is open with the User.
