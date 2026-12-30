# Change Contract: k197-pretest-ahp-worker-bundle

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-30<br>
**Assigned crew:** Crew3<br>
**Branch:** feature/k197-pretest-ahp-worker-bundle<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-30T16:07Z | Project Manager | Architect@Crew3 | User released Intent & Release (approved via ask_user, Operation Mode autonomous). Run Architecture & Specification for K197. |
| 2026-12-30T17:20Z | Architect | Developer@Crew3 | Architecture settled (extend `pretest` with the core bundle); no Needs affected. Run Design Review, then Implementation. |
| 2026-12-30T16:08Z | Developer | Architect@Crew3 | Design Review `done @ c9919c46`: recorded `none` in `### Design Review` (extending root `pretest` with `npm run bundle --workspace jarvis-core` is already the simplest change satisfying the Intent and Oracle without altering tests or `build.js`). Next: Architect decides `Design Review` and routes onward. |
| 2026-12-30T16:09Z | Architect | Admin@Crew3 | Design Review `checked @ 4beadf0e` (accepted `none`; root `pretest` extension is already minimal). Run Infrastructure Impact for K197. |
| 2026-12-30T16:10Z | Admin | Developer@Crew3 | Infrastructure Impact `done @ cea03d2b`: confirmed no Admin-owned infra/workflow changes needed (`package.json` owned by Developer; `build.js`, `release.yml`, `docs.yml`, `vitest.config.ts`, `.gitignore` no change). Run Implementation. |
| 2026-12-30T16:11Z | Developer | Technical Writer@Crew3 | Implementation `done @ 198944e3`: extended root `pretest` in `package.json` to `npm run compile:packages && npm run bundle --workspace jarvis-core`. Verified from absent `packages/core/out/ahpWorker.js`: `npm test -- src/tests/ahp-worker-stall.test.ts` compiled, bundled (`out/ahpWorker.js` 155.5kb in 61ms, `out/extension.js` 918.2kb in 114ms), and passed 4/4. Next: User Documentation. |
| 2026-12-30T16:12Z | Technical Writer | Tester@Crew3 | User Documentation `n/a` (internal root `package.json` `pretest` fix; no user-facing docs, `README.md`, or `doc` Needs describe `pretest`, `compile:packages`, or `ahpWorker` bundling). Next: Acceptance Testing. |
| 2026-12-30T16:14Z | Tester | Quality@Crew3 | Acceptance Testing `done @ 198944e3`: from absent `packages/core/out/ahpWorker.js` (and `.map`), full `npm test` ran `pretest` (`compile:packages` + `bundle --workspace jarvis-core`), regenerated `out/ahpWorker.js` and `out/extension.js`, and passed 136/136 files (2313 passed, 3 skipped) with clean `git status`. Next: Quality review of active Goals. |
| 2026-12-30T16:15Z | Quality | Project Manager | Quality review: Infrastructure Impact, Implementation, Acceptance Testing checked @ d02af11a; Architecture & Specification and User Documentation n/a accepted. No findings. Next: Integration & Closure. |
| 2026-12-30T16:14Z | Project Manager | — | Squash-integrated as `829f6830` onto `development`, pushed, contract stats recorded (`.syspilot/stats/k197-pretest-ahp-worker-bundle-stat.md`), Crew3 detached and released. Closed. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew3 | Project Manager | released |
| `development` | Project Manager | released |

## Intent

**Intent:** Fix Backlog **K197** — from a clean tree where `packages/core/out/ahpWorker.js` does not yet exist, `npm test` fails 2 worker-startup tests (`src/tests/ahp-worker-stall.test.ts`) because root `pretest` only runs `npm run compile:packages` (`tsc`) and never invokes `jarvis-core`'s `bundle` script (`node build.js`). Ensure `npm test` produces or guarantees `packages/core/out/ahpWorker.js` cleanly before running tests.<br>
**Oracle:** From a tree where `packages/core/out/ahpWorker.js` has been removed, running `npm test` (including `src/tests/ahp-worker-stall.test.ts`) succeeds without manually running `npm run bundle --workspace jarvis-core` first; existing tests and build behavior remain green.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 79a92909 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ d02af11a (n/a accepted: no Need, requirement, or specification text describes `npm test`, `pretest`, or the worker bundle; build-script-only fix) |
| **Design Review** | Developer | One round before `Implementation` (independent of `Infrastructure Impact`, sequential under single-writer `Current responsibility`): `### Design Review` records up to 3 simpler alternatives (or one row reading `"none"` when none are proposed) with what each drops, and Architect records accept/reject decisions with reasons. `n/a (reason)` is reserved for skipping the Goal itself. Exception: checked by Architect rather than Quality. | Architect | checked @ 4beadf0e |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ d02af11a |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ d02af11a |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ d02af11a (n/a accepted: internal root `package.json` `pretest` fix; no user-facing docs, `README.md`, or `doc` Needs describe `pretest`, `compile:packages`, or `ahpWorker` bundling) |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ d02af11a |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 829f6830 |

## Records

### Impact

Impact query: no start Needs; a text search of `docs` for `pretest`, `npm test`, `bundle --workspace` and `ahpWorker` finds no Need or specification, only historical Contracts and release notes.

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| Sphinx-Needs | no change | No Need covers the test script or the worker bundle. | pending |
| `package.json` (root `pretest`) | change by Developer | Currently `npm run compile:packages` only; `tsc` never runs `packages/core/build.js`, which emits `out/ahpWorker.js`. | `198944e3` |
| `docs/changes/v0.42.0/tests-without-prior-compile.md` | no change | Historical Contract that introduced `pretest`. | pending |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| Extend root `pretest` to `npm run compile:packages && npm run bundle --workspace jarvis-core`. | Reuses existing workspace scripts and the v0.42.0 precedent of building test inputs in `pretest`; no test or product code changes. Building inside the test is rejected because it changes tests. Every `npm test` run, filtered ones included, now also bundles. | `198944e3` |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| none | — | accepted | Extending root `pretest` with `npm run bundle --workspace jarvis-core` is already the simplest change satisfying the Intent and Oracle without modifying tests or `packages/core/build.js`. | `4beadf0e` |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| `package.json` (root `pretest`) | no change by Admin (owned by Developer per `### Impact` & ADR) | Confirmed `"pretest": "npm run compile:packages"` does not run `jarvis-core`'s `bundle` script, leaving `packages/core/out/ahpWorker.js` absent on a clean tree. | `cea03d2b` |
| `packages/core/package.json` & `packages/core/build.js` | no change | Confirmed package name is `jarvis-core` and `"bundle": "node build.js"` emits `out/extension.js` and `out/ahpWorker.js` (with sourcemaps) via root `devDependency` `esbuild`; `vscode:prepublish` runs `node build.js --minify` and overwrites both outputs on package. | `cea03d2b` |
| `.github/workflows/release.yml` | no change | Confirmed release workflow runs `npm ci`, `npm run compile`, `node packages/core/build.js --minify`, and `vsce package`; it never invokes `npm test` or `pretest`. | `cea03d2b` |
| `.github/workflows/docs.yml` | no change | Confirmed docs workflow only installs `docs/requirements.txt` and runs Sphinx; it never invokes `npm test`, `pretest`, or `build.js`. | `cea03d2b` |
| `vitest.config.ts` | no change | Confirmed it only configures `include: ['src/tests/**/*.test.ts']` and module aliases (`vscode`, `@engine`, `@session`), with no build or bundle hook. | `cea03d2b` |
| `.gitignore` | no change | Confirmed `out/` is already gitignored, so unminified `packages/core/out/ahpWorker.js` / `extension.js` generated by `pretest` stay untracked. | `cea03d2b` |
| Crew3 local toolchain | no change (ready) | Confirmed `node_modules` is present and `packages/core/out/ahpWorker.js` is currently absent, matching the K197 clean-tree precondition. | `cea03d2b` |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Developer | With `packages/core/out/ahpWorker.js` absent (`before: False`), `npm test -- src/tests/ahp-worker-stall.test.ts` | exit 0; `pretest` ran `compile:packages` and `bundle --workspace jarvis-core` (`out/ahpWorker.js` 155.5kb in 61ms, `out/extension.js` 918.2kb in 114ms); 1/1 file, 4/4 tests passed (32.83s); `after: True` | `198944e3` |
| Technical Writer | Checked `docs/userdocs/`, `README.md`, and `.github/` for `pretest`, `ahpWorker`, `compile:packages`, `vitest`, `bundle --workspace`, and `npm test` | No user-facing doc, `README.md`, or `doc` Need describes `pretest`, `compile:packages`, or worker bundling (`.github/PULL_REQUEST_TEMPLATE.md` only checks `npm test` passes); User Documentation is `n/a`. | `198944e3` |
| Tester | With `packages/core/out/ahpWorker.js` and `.map` removed (`before: False`), ran full `npm test` and checked `git status --short` | exit 0; `pretest` compiled all workspaces and bundled `jarvis-core` (`out/ahpWorker.js` 155.5kb in 21ms, `out/extension.js` 918.2kb in 49ms); 136/136 files, 2313 passed, 3 skipped (36.20s); `after: True`; `git status --short` empty | `198944e3` |
| Tester | Adversarial walkthrough of `package.json` `pretest`, `packages/core/build.js`, and `src/tests/ahp-worker-stall.test.ts` | `&&` short-circuits `vitest run` on compile or bundle failure; `esbuild.build` (and preceding `tsc`) creates `out/` if absent; unminified `out/*.js` stay untracked under gitignored `out/`; `ahp-worker-stall.test.ts` resolves `packages/core/out/ahpWorker.js`. | `198944e3` |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | none | Architecture & Specification, Infrastructure Impact, Implementation, User Documentation, Acceptance Testing | Quality | Approved. One-line `pretest` change matches the ADR and Oracle; Verification shows a clean-tree full `npm test` pass and clean `git status`; no Needs affected, so MECE/Trace scope is empty. | `d02af11a` |
