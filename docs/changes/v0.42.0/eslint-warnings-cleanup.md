# Change Contract: eslint-warnings-cleanup

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew2<br>
**Current blocker:** none<br>
**Created:** 2026-12-11<br>
- **Operation Mode**: **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-11 | 18:22 | Project Manager@ | Developer@Crew2 | User approved Contract release (2026-12-11, 18:22 CET); handoff to Developer@Crew2 to clear all 212 ESLint warnings across packages/* and src/tests/. |
| 2026-12-11 | 19:05 | Developer@Crew2 | Admin@Crew2 | Cleared all lint warnings and verified compilation, tests and packaging; the zero-warning script gate remains with Admin. |
| 2026-12-11 | 19:07 | Admin@Crew2 | Quality@Crew2 | Updated `package.json` `lint` script to `eslint --max-warnings=0` and verified 0-warning lint, workspace compiles, Core bundle (`340.1kb`), full Vitest (`1,326` passed / `3` skipped), and strict Sphinx (`0` warnings); handing over for Quality review. |
| 2026-12-11 | 19:10 | Quality@Crew2 | User | Recorded `proceed`: independently confirmed zero-warning lint and that a single warning in a test file fails the gate. Compiles, full suite, strict docs and six VSIX checks pass. |
| 2026-12-11 | 19:25 | Quality@Crew2 | Project Manager@ | Recorded the User's explicit acceptance of K104; handed over for integration and closure. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User direction in chat (2026-12-11, K104): clean up all inherited ESLint warnings across both product code and tests without disabling `no-explicit-any` for tests.

### Goal

Resolve all ~212 inherited ESLint warnings (`174× @typescript-eslint/no-explicit-any`, `38× @typescript-eslint/no-unused-vars` across 37 files in `packages/*` and `src/tests/`) without relaxing ESLint rules, and enforce a 0-warning lint gate (`eslint --max-warnings=0`) going forward.

### Value

Developers and Quality get a clean, binary `npm run lint` gate (0 errors, 0 warnings) without maintaining per-file warning-ratchet exceptions or noise in IDE/CI output, while preserving strict TypeScript typing in both production code and test mocks.

### Scope

- Fix all existing `@typescript-eslint/no-explicit-any` and `@typescript-eslint/no-unused-vars` warnings across `packages/*` (39 warnings) and `src/tests/` (173 warnings) by introducing proper types/interfaces/unknown casts or removing/prefixing genuinely unused variables, preserving all runtime and test behavior.
- Do **not** disable or relax ESLint rules (including for `src/tests/**`) and do **not** suppress warnings with blanket `eslint-disable` comments where clean typing is feasible.
- Update the `lint` script in `package.json` from `"eslint"` to `"eslint --max-warnings=0"` once warnings reach 0 so future Changes cannot reintroduce warnings.
- Out of scope: functional behavior changes, specification/Needs changes, user-facing documentation changes.

### Observable Outcome

- `npm run lint` passes with **0 errors and 0 warnings** (enforced via `--max-warnings=0` in `package.json`).
- `npm run compile` and the full automated test suite (`npm test`) pass without regressions.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change (approved 2026-12-11, 18:22 CET) | approved |
| Version control | yes | Project Manager | Local branch `feature/eslint-warnings-cleanup`; squash-integrated into `development` as `af5b9f5e`; the branch is retained | merged |
| Product specification | not applicable: pure code/test lint hygiene and `lint` script hardening with no product behavior, API, or specification change | Architect | not applicable | not applicable |
| Infrastructure impact | yes | Admin | Updated `package.json` `lint` script from `eslint` to `eslint --max-warnings=0` (`0` errors, `0` warnings); verified `npm run compile:packages`, minified Core bundle (`340.1kb`), `npm test` (`91` files, `1,326` passed / `3` skipped), and strict Sphinx (`0` warnings) | complete |
| Documentation impact | not applicable: no user-facing documentation is affected by internal lint cleanup | Technical Writer | not applicable | not applicable |
| Implementation and unit verification | yes | Developer | All 212 lint warnings cleared; compilation, 1,326 tests and six VSIX builds pass | complete |
| Test design | not applicable: no new or changed requirements; existing test assertions remain unchanged while test mocks are typed | Tester | not applicable | not applicable |
| Quality review and test execution | yes | Quality | Verified zero warnings and warning-only rejection, compiles, 1,326 passing tests (three skipped), strict docs and six VSIXs at `bc89d0bb`. `Open Findings`: `None`. | proceed |
| User validation | yes | User | User explicitly approved K104 in chat on 2026-12-11 at 19:25 CET. | accepted |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `eslint-warnings-cleanup` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@CrewN` acquires `main` only during Release `Publication`). Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew2` | `Project Manager@` | Held by `Project Manager@` for `eslint-warnings-cleanup`. Authorizes dispatch writes in `Crew2` and all `Current responsibility` writes on `feature/eslint-warnings-cleanup` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew2` is verified clean (`git -C Crew2 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `eslint-warnings-cleanup`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew2` clean-tree + detach verification onto `development` before releasing `development` and `Crew2` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | not applicable: pure static lint cleanup and unit/Vitest verification; no host test environment required | not applicable |
| `hw-win-sandbox` (Windows Sandbox VM) | not applicable: pure static lint cleanup and unit/Vitest verification; no host test environment required | not applicable |
| `hw-edh` (shared-profile Extension Development Host) | not applicable: pure static lint cleanup and unit/Vitest verification; no host test environment required | not applicable |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| Root `lint` script (`package.json`) | Updated `"lint": "eslint"` to `"lint": "eslint --max-warnings=0"` so any future ESLint warning fails `npm run lint` with a non-zero exit code. | Edited `package.json`; `npm run lint` passed with `0` errors and `0` warnings. |
| ESLint config, CI workflows, build & packaging (`eslint.config.js`, `.github/workflows/{release,docs}.yml`, `packages/*/package.json`, `src/tests/__mocks__/vscode.ts`) | None — `eslint.config.js` rules stay unchanged as scoped (`--max-warnings=0` in `package.json` enforces the 0-warning gate without altering rule definitions), no versioned `.github/workflows/*` or `package-lock.json` changes are needed, and `vscode.ts` already reflects the current mock surface. | Verified `npm run compile:packages`, `node packages/core/build.js --minify` (`340.1kb`), `npm test` (`91` files, `1,326` passed / `3` skipped), and `python -m sphinx -b html docs docs/_build/html -W --keep-going -E -q` (exit `0`). |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Warning cleanup | Type host shapes and fixtures, preserve ignored API arguments, and remove unused bindings | Relax rules or blanket suppression | Keeps existing runtime behavior and lint rules; `npm run lint` and `npx eslint --max-warnings=0` both report zero warnings. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/*/src`, `src/tests` | Production and test warning cleanup, including AHP wire types and typed test mocks | Final working tree: `npm run compile` and `npm run compile:packages` pass; `npm test` passes 91 files, 1,326 tests, with 3 skipped. |
| Six extension packages | Build verification | `test-environments/windows-sandbox/Build-Vsix.ps1` built Core, PIM, Recorder, MCP, Flow and Kanban successfully from the implementation working tree. |
| Needs | No specification changes | `python scripts/check_contract_needs.py --contract docs/changes/eslint-warnings-cleanup.md` passes against committed `f66f8aa0`; subsequent changes are TypeScript-only. |

An additional ad hoc strict TypeScript check of test files is not a configured project gate: 15 selected changed test files pass, while a wider selection reports existing fixture typing issues in AHP, Actor recent-files and heartbeat tests; the corresponding fixture declarations are present at `f66f8aa0`.

## Quality Review

**Status:** proceed

**Current judgment:** At `bc89d0bb`, the 212 inherited warnings are cleared without changing ESLint rules or adding suppression directives. The root lint command now rejects warnings in `src/tests/` as well as running successfully on the clean tree. Compiles, tests, docs and packages support the scoped no-regression outcome. User acceptance remains pending.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE / Trace | No impacted Needs; Product Specification not applicable | Compared `08677d2f` to `bc89d0bb`; the Contract is the only changed document, and the integration Needs check passes | No changed Need or trace edge to analyze | No graph-run claim; reviewed runtime and fixture deltas directly |
| Scope and behavior review | Production and test delta and root lint script | Compared to the original branch base; examined AHP input handling, task fields, shared mocks and assertion changes | No rules relaxed or suppressions added; the changed typing and fixtures retain the tested scenarios | Automated checks do not claim native host execution |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `eslint-warnings-cleanup`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew2` and `eslint-warnings-cleanup`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Lint and warning-only negative control | `npm run lint` at `bc89d0bb`; pipe `const qualityUnused = 1;` into `npm.cmd run lint -- --stdin --stdin-filename src/tests/actorRuntime.test.ts` | `full`: clean run exits 0 with zero errors and warnings; the test-path input emits one warning, zero errors and exits 1. No test file was modified. |
| Lint baseline | ESLint `lintText` on the 37 changed TypeScript files from `08677d2f` using their original filenames and the unchanged config | `full`: 212 warnings (174 `no-explicit-any`, 38 `no-unused-vars`), zero errors. |
| Clean build and full configured regression suite | `npm ci`, `npm run compile:packages`, `npm run compile`, `node packages/core/build.js --minify`, `npm test -- --testTimeout 15000`; additionally `tsc --noEmit -p packages/core-gh/tsconfig.json` at `bc89d0bb` | `full`: build and migration shim type-check pass; 91 suites, 1,326 tests passed, three skipped. |
| Documentation and Needs | `python -m sphinx -W --keep-going -E -b html docs docs/_build/html -q` and `python scripts/check_contract_needs.py --base 08677d2f --contract docs/changes/eslint-warnings-cleanup.md` at `bc89d0bb` | `full`: both pass; no changed Needs. |
| Six clean VSIX builds and inspection | `vsce package --no-dependencies` on Core, PIM, Recorder, MCP, Flow and Kanban at `bc89d0bb` after the clean build | `full`: 6/6 built; verified VSIX and extension manifest identities, versions, READMEs and executable entries. |
| Supplemental test type diagnostics | TypeScript compiler API with the root options, loading the 25 changed test and mock files explicitly at `bc89d0bb` and `08677d2f` | `partial`: 35 diagnostics at base, 33 at head, none added in the checked files. The root project does not configure test-source type-checking; this is not a full test-tree check. |
| Native host checks | No EDH, Outlook or Sandbox resource used | `not run`: no native host scenario required for the lint gate or scoped refactor. |

When `Quality@Crew2` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/eslint-warnings-cleanup`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test caused by the change, unconfirmed against the original branch base, or preventing verification of its changed behavior (see `Test Execution`; confirmed inherited baseline failures that do not mask verification are recorded there and referred to `Project Manager@` for disposition). For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | — | — |

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After `Quality@Crew2` records `proceed`, `Quality@Crew2` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User executes the validation procedures and communicates the decision directly to `Quality@Crew2`, who records it here. If the User accepts, `Quality@Crew2` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew2` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| K104 observable outcome presented after Quality verification: zero errors and warnings, with a single warning failing the lint gate | User replied “approved” in chat at 19:25 CET. No separate User-run result was reported. | 2026-12-11 |

**Decision:** accepted

## Closure

**Status:** closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `eslint-warnings-cleanup`, and integrates `feature/eslint-warnings-cleanup`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/eslint-warnings-cleanup` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew2` to merge `development` into `feature/eslint-warnings-cleanup`, re-run affected tests, and perform a `Quality@Crew2` delta-check, then squash-merge `feature/eslint-warnings-cleanup` into `development`.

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

**Final outcome:** Accepted by the User (2026-12-11, 19:25 CET). All 212 ESLint warnings cleared without relaxing rules; `lint` enforces `--max-warnings=0`. Squash-integrated into `development` as `af5b9f5e`.
