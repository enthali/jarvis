# Change Contract: gitignore-package-resources

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew1<br>
**Current blocker:** none<br>
**Created:** 2026-12-12<br>
- **Operation Mode**: **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-12 | 15:55 | Project Manager | Admin | Contract release approved by User; no specification or documentation impact, so Infrastructure impact is first: choose the narrowest rule and any check. |
| 2026-12-12 | 15:56 | Admin | Developer | Added `!packages/*/resources/**` outside `# BEGIN JARVIS MANAGED` in `.gitignore` so existing and future `packages/*/resources/` assets stay tracked despite `jarvis-*` while surviving `gitignoreManager` rewrites. Verified `git check-ignore --no-index -v`, `gitignore-manager.test.ts` (22/22), and `npm run lint`. Handing over for any packaging/tracking check in `src/tests/` and unit verification. |
| 2026-12-12 | 16:01 | Developer | Admin | Added tracking and ignore regressions; they expose ignored `packages/jarvis-*` parents and unignored build/cache paths. Lint passes; the targeted suites have 25 passes and one failure pending the infrastructure correction. |
| 2026-12-12 | 16:02 | Admin | Developer | Replaced `!packages/*/resources/**` with `!packages/jarvis-*/`, `!packages/*/resources/**/jarvis-*`, `packages/*/resources/**/*.vsix`, and `packages/*/resources/**/*.pyc` after `# END JARVIS MANAGED` in `.gitignore`. Verified `gitignore-manager.test.ts` + `manifest-invariant.test.ts` (`26/26` passed) and `npm run lint` (`0` warnings). Handing back for final Developer verification and handoff to Tester. |
| 2026-12-12 | 16:07 | Developer | Tester | Tracking and ignore checks pass, including two untracked-resource mutations. A fresh clone built all eight VSIXs without icon generation; all declared icons were tracked, unignored and packaged unchanged. |
| 2026-12-12 | 16:09 | Tester | Quality | Completed Test Design: verified real Git staging after a managed rewrite and authored fresh-clone validation. The validation procedure has not been run by the User. |
| 2026-12-12 | 16:10 | Quality | Tester | Returned the handoff at the entry gate: Product specification and Documentation impact are marked not applicable but still pending. No technical judgment recorded. |
| 2026-12-12 | 16:11 | Tester | Quality | Project Manager corrected the excluded predecessor statuses and duplicate row; returning for Quality review. |
| 2026-12-12 | 16:14 | Quality | User | Independently verified Git staging and all eight VSIXs from a fresh clone without icon generation. No open findings; User Validation is pending. |
| 2026-12-12 | 16:17 | Quality | Project Manager | Completed the explicitly delegated fresh-clone validation: all eight VSIXs passed without icon generation. Integration and closure remain. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** Text approved with `Contract release` 2026-12-12 15:55 CET; origin K111 (K106 Re-Integration, Developer/Admin 2026-12-12).

### Goal

A package resource that a VSIX requires (such as `resources/jarvis-128.png`) cannot be silently omitted from version control by the `.gitignore` rule `jarvis-*`; a fresh checkout contains everything every package needs to build and package.

### Value

K105 shipped `packages/pim-outlook-com` without its icon because `.gitignore:41` hid it and CI does not generate icons; packaging only worked in a working tree. Maintainers and CI get reproducible packaging from a fresh checkout.

### Scope

`.gitignore` (exception for package resources), and, where the Architect or Admin see a need, the icon generation or a packaging check that fails when a required package resource is untracked. No product behavior changes. Admin decides the narrowest rule that covers future packages.

### Observable Outcome

From a fresh clone of the branch, all workspace packages build and package to VSIX without running icon generation, and `git check-ignore` reports no required package resource as ignored.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; approved 2026-12-12 15:55 CET | approved |
| Version control | yes | Project Manager | Local branch `feature/gitignore-package-resources`; squash-integrated into `development` as `6954b692`; the branch is retained | merged 6954b692 |
| Product specification | not applicable: no product behavior changes | Architect | Changed specification artifacts are linked and checked | not applicable |
| Infrastructure impact | yes | Admin | Narrowed `.gitignore` exception after `# END JARVIS MANAGED` to `!packages/jarvis-*/`, `!packages/*/resources/**/jarvis-*`, `packages/*/resources/**/*.vsix`, and `packages/*/resources/**/*.pyc`; verified `gitignore-manager.test.ts` + `manifest-invariant.test.ts` (`26/26`) and `npm run lint` (`0` warnings) | complete |
| Documentation impact | not applicable: no user-facing change | Technical Writer | Affected user-facing documents are updated | not applicable |
| Implementation and unit verification | yes | Developer | Tracking and ignore regressions pass; fresh-clone build and eight VSIXs verified without icon generation. | complete |
| Test design | yes | Tester | Real Git staging, manifest tracking checks and fresh-clone validation procedure trace to the approved outcome | complete |
| Quality review and test execution | yes | Quality | `proceed` at `bf4c2941`: real Git staging and all eight fresh-clone VSIXs verified; 1,388 tests passed, 3 skipped; lint and strict docs/Needs checks passed. | proceed |
| User validation | not applicable: explicit User delegation to Quality to run the fresh-clone validation (2026-12-12 16:16 CET, “ja bitte teste das”) | User | Quality executed the delegated procedure at `8d5023ce`; all eight VSIXs passed. | not applicable |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `gitignore-package-resources` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `Crew1` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `Crew1` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `Crew1` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@Crew1` acquires `main` only during Release `Publication`). Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew1` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `gitignore-package-resources`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew1` and all `Current responsibility` writes on `feature/gitignore-package-resources` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew1` is verified clean (`git -C Crew1 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `gitignore-package-resources`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew1` clean-tree + detach verification onto `development` before releasing `development` and `Crew1` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | not applicable: no host test environment is needed. |
| `hw-win-sandbox` (Windows Sandbox VM) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | not applicable: no host test environment is needed. |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | not applicable: no host test environment is needed. |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| `.gitignore` (package resources exception) | `jarvis-*` inside `# BEGIN JARVIS MANAGED` hid `packages/*/resources/jarvis-128.png` and `packages/jarvis-*` package parents; broad `!packages/*/resources/**` exposed `*.vsix`, `*.pyc`, `node_modules/`, and `out/` | Replaced `!packages/*/resources/**` after `# END JARVIS MANAGED` with `!packages/jarvis-*/`, `!packages/*/resources/**/jarvis-*`, `packages/*/resources/**/*.vsix`, and `packages/*/resources/**/*.pyc` (surviving `gitignoreManager.ts` rewrites without touching `configPaths.ts`). Verified `npx vitest run src/tests/gitignore-manager.test.ts src/tests/manifest-invariant.test.ts --testTimeout 15000` (`26/26` passed) and `npm run lint` (`0` warnings). |
| `scripts/generate-icons.mjs` & packaging check | Icon generation already targets all 6 Marketplace PNG packages (`packages/{core,core-gh,mcp,pim,pim-outlook-com,recorder}/resources/jarvis-128.png`); a test/check that fails when any `packages/*/package.json` `icon` (or `resources/` asset) is untracked or ignored belongs in `src/tests/` | No `scripts/generate-icons.mjs` edit needed; `Developer` to add a focused tracking/ignore check in `src/tests/` for `packages/*/package.json` `icon` / `resources/` assets. |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Package resource tracking | Inspect package manifests dynamically; check declared resources exist, are indexed and are not ignored; reject untracked nonignored files in package resource directories. | Hard-code known icon filenames or package names. | New package icons and other declared resources are checked without another list, and a resource left out of version control is visible before packaging. |
| Ignore boundary | Use real Git against the repository ignore rules before and after a managed-block rewrite in an isolated temporary repository. | Match `.gitignore` strings without exercising Git. | Covers future `jarvis-*` package directories and nested resources while preserving build/cache ignores and manager rewrites. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `src/tests/manifest-invariant.test.ts` | Checks manifest-declared resources and untracked resource files for every package with a manifest. | The targeted suite passes; in an isolated clone, removing a declared icon from the index and creating a separate untracked resource both make their corresponding checks fail. |
| `src/tests/gitignore-manager.test.ts` | Exercises ordinary and `jarvis-*` package names, nested resources, build/cache artifacts and the managed-block rewrite with native Git. | `npm test -- src/tests/gitignore-manager.test.ts src/tests/manifest-invariant.test.ts --testTimeout 15000`: 26/26 pass at `58ab5883`; the same regression failed against `30e104e1`. |
| Fresh-clone build and packaging | Locally cloned `feature/gitignore-package-resources` at `58ab5883`, installed missing dependencies with `npm ci`, then ran `npm run compile:packages` and `vsce package --no-dependencies` for every package. | All eight packages, including the legacy shim, built without icon generation. Every declared icon was present, tracked and unignored; every VSIX contained the matching icon bytes and entrypoint. `npm run lint`, strict TypeScript for the two changed tests and the Contract Needs check also pass. |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Ignore boundary and managed rewrite | system | Approved observable outcome; `SPEC_CFG_IGNOREMANAGER` AC-4 | `src/tests/gitignore-manager.test.ts`: real Git checks before and after rewrite and stages real future-package resource files while excluding build/cache files. |
| Resource tracking | system | Approved goal and observable outcome | `src/tests/manifest-invariant.test.ts`: checks manifest resource paths for existence, index tracking and ignore status, plus nonignored untracked resources. It does not discover undeclared runtime references. |
| Fresh-clone packaging | validation | Approved observable outcome | Procedure below; not yet run by the User. |

Targeted verification: `npx vitest run src/tests/gitignore-manager.test.ts src/tests/manifest-invariant.test.ts --testTimeout 15000` passed 26/26; targeted ESLint and strict TypeScript checks passed. Developer's separate fresh-clone evidence is recorded above.

### Fresh-clone validation procedure

1. Clone the `feature/gitignore-package-resources` branch into a new disposable directory. Do not copy ignored files or run icon generation.
2. In that clone, run `npm ci` and `npm run compile:packages`, then run `npx vsce package --no-dependencies` in each package directory: `core`, `core-gh`, `flow`, `kanban`, `mcp`, `pim`, `pim-outlook-com`, and `recorder`. Each command must succeed.
3. For each manifest-declared icon, verify the file exists, `git ls-files --error-unmatch` succeeds, and `git check-ignore --no-index` reports it is not ignored (exit 1). Inspect the corresponding VSIX and confirm it contains that icon with matching bytes.
4. Confirm the packaged extensions have their declared entrypoints. Report the observed results and acceptance or requested changes to Quality.

## Quality Review

**Status:** proceed

**Current judgment:** `proceed` at `bf4c2941`. Git stages required package resources, including in future `jarvis-*` package directories, after a managed rewrite. The exception leaves the tested build and cache artifacts ignored. All eight workspace packages build from a fresh clone without regenerating icons. No host test resource was needed; User Validation remains pending.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE | `SPEC_CFG_IGNOREMANAGER` and `SPEC_REL_PKGCONTRACT`, same-document peers. | Fresh Needs export at `bf4c2941`: 32 distinct Needs, no structural findings. | The repository exception belongs outside the runtime-managed region. The package resource rule preserves the existing package contract without changing product behavior. | Same-document scope only; native Git checks rule precedence. |
| Trace | Same starts, both directions, depth 1. | 17 distinct Needs and 15 link triples, no unresolved targets. Compared the region and ignore requirements with the package and icon obligations. | Managed rewrite and packaging checks cover separate obligations: preserving the exception and including the tracked assets. The Needs gate confirms no changed Needs. | No link analysis beyond depth 1 or discovery of undeclared runtime resources. |

### Test Execution

Quality executes the affected tests and reviews whether they verify the approved behavior. This Change's fresh-clone packaging scope includes all eight workspace packages, including Outlook COM and the legacy Core shim. It requires no exclusive test host or icon generation.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Native Git staging and managed rewrite (`full` for the ignore boundary) | Real `git add --all` and `git ls-files` on isolated fixtures using the ignore rules at `4065190e` and `bf4c2941`; the managed rewrite regression ran in the full suite. | The three future-package resource fixtures were absent from the baseline index and staged at the reviewed revision. VSIXs, bytecode, build output and `jarvis-*` paths outside the exception remained ignored. |
| Confirmed inherited pre-compilation failures | Initial `npm test -- --testTimeout 15000` on a fresh clone at `bf4c2941`; reran `entity-parity.test.ts` and `recorder-build.test.ts` with the same timeout before compilation in a fresh clone at branch base `4065190e`. | Both revisions failed at the same sites: the Core parity test could not read the compiled output and the Recorder worker suite's TypeScript setup failed. Both suites passed on `bf4c2941` when workspace packages were compiled first; these failures do not mask the resource checks. |
| Compilation and automated verification (`full`) | Fresh clone of `bf4c2941`; `npm ci`; `npm run compile:packages`; Flow webview type check; then `npm test -- --testTimeout 15000` and `npm run lint`. | Seven workspace compile scripts and Flow webview type check passed; 94 suites, 1,388 tests passed, 3 skipped; lint produced zero warnings or errors. |
| Fresh-clone VSIXs (`full` for eight packages) | `vsce package --no-dependencies` in each package at `bf4c2941`, without icon generation. | All eight archives passed integrity and entrypoint checks. Every declared icon was tracked and unignored, and its packaged bytes matched the checked-out source file. |
| Strict docs and Contract Needs (`full` for structural checks) | `.\docs\build.ps1 -Clean`; `python scripts/check_contract_needs.py --contract docs/changes/gitignore-package-resources.md --base 4065190e` at `bf4c2941`. | Sphinx and Needs checks passed. No changed Need requires a User Validation table reference. |

When `Quality@Crew1` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/gitignore-package-resources`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test caused by the change, unconfirmed against the original branch base, or preventing verification of its changed behavior (see `Test Execution`; confirmed inherited baseline failures that do not mask verification are recorded there and referred to `Project Manager@` for disposition). For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | — | — |

## User Validation

**Recorded by:** Quality<br>
**Status:** not applicable: explicit User delegation to Quality

After `Quality@Crew1` records `proceed`, `Quality@Crew1` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User executes the validation procedures and communicates the decision directly to `Quality@Crew1`, who records it here. If the User accepts, `Quality@Crew1` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew1` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| Fresh-clone validation delegated to Quality (`full` for the authored procedure) at `8d5023ce` | All eight workspace packages compiled and packaged without icon generation. Each declared icon existed in the clone, was tracked and unignored, and matched the archived bytes. Each VSIX passed the archive and entrypoint checks. | 2026-12-12 |

**Decision:** explicit User delegation from the artifact row; the delegated validation passed.

## Closure

**Status:** closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `gitignore-package-resources`, and integrates `feature/gitignore-package-resources`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/gitignore-package-resources` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew1` to merge `development` into `feature/gitignore-package-resources`, re-run affected tests, and perform a `Quality@Crew1` delta-check, then squash-merge `feature/gitignore-package-resources` into `development`.

After integration, `Project Manager@` runs `syspilot.contract-statistics`, completes the Closure checklist, sets the header Status `closed` and commits that closure on `development` while still holding `development`. Only after the closure commit exists does `Project Manager@` verify `git -C Crew1 status --short` is empty and `git -C Crew1 checkout --detach development` succeeds (keeping `Crew1` held and escalating if either check fails) before releasing `development` and `Crew1`, so another Contract never touches `development` or `Crew1` before closure is committed and the crew worktree is clean. When more than one crew is active, `Project Manager@` then triggers the two-stage crew Retro for participating roles (update own `context.md`, read same-role peer `context.md`, discuss/escalate contradictions; durable role rules are promoted later via `Admin@` under [Process Change](process-change.md)).

- [x] Every included artifact or gate has terminal status and completion evidence.
- [x] Intent and outcome are `approved`.
- [x] Quality has recorded `proceed`.
- [x] Open Findings contains `None`.
- [x] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [x] The feature branch is squash-integrated into `development`.
- [x] Current blocker is `none`.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`, committed on `development`, and `Crew1` is verified clean (`git status --short` empty) and detached onto `development` before `development` and `Crew1` are released.

**Final outcome:** Validated by Quality under explicit User delegation (fresh-clone build, eight VSIXs without icon generation). Squash-integrated into `development` as `6954b692`. Package resources (icons) can no longer be hidden by the `jarvis-*` ignore rule. Two pre-compilation test failures are inherited from the base and need a prior compile (not remediated).
