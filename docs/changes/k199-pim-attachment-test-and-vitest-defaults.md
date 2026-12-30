# Change Contract: k199-pim-attachment-test-and-vitest-defaults

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-30<br>
**Assigned crew:** Crew3<br>
**Branch:** feature/k199-pim-attachment-test-and-vitest-defaults<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-30T20:08Z | Project Manager | Architect@Crew3 | User released Intent & Release (approved via ask_user, Operation Mode autonomous). Run Architecture & Specification for K199 + vitest.config.ts defaults. |
| 2026-12-30T20:10Z | Architect | Developer@Crew3 | Architecture settled (K199 is a test-isolation bug when the repo sits under `os.tmpdir()`, not a Vitest 4.1.12 or product bug; set `testTimeout: 60000` and `maxWorkers: 2` in `vitest.config.ts`). Run Design Review, then proceed after Architect check. |
| 2026-12-30T20:10Z | Developer | Architect@Crew3 | Design Review `done @ e1282672`: recorded `none` in `### Design Review` (both ADR choices are already minimal: isolating `outside` from effective `os.tmpdir()` in `src/tests/pim-mail-attachment-requirements.test.ts` and setting `testTimeout: 60000` / `maxWorkers: 2` in `vitest.config.ts`). Next: Architect decides `Design Review` and routes onward. |
| 2026-12-30T20:11Z | Architect | Admin@Crew3 | Design Review `checked @ 3ee03481` (accepted `none`; both ADR choices are already minimal). Run Infrastructure Impact for K199 + `vitest.config.ts` defaults. |
| 2026-12-30T20:12Z | Admin | Developer@Crew3 | Infrastructure Impact `done @ 68ad3104`: confirmed no Admin-owned infra/workflow changes needed (`vitest.config.ts` and test file owned by Developer; `package.json`, `scripts/mutate-kanban-boardquery.mjs`, `.github/` no change). Run Implementation. |
| 2026-12-30T20:12Z | Developer | Technical Writer@Crew3 | Implementation `done @ 7be2d881`: scoped `os.tmpdir()` via `vi.hoisted` + `vi.mock` inside `src/tests/pim-mail-attachment-requirements.test.ts` (keeping `workspace`, `tmp`, and `outside` inside `work`; `vi.spyOn(os, 'tmpdir')` failed under Vitest ESM namespace rules) and set `testTimeout: 60000` / `maxWorkers: 2` in `vitest.config.ts`. Verified 61/61 normal `TEMP`, 45/45 with `TEMP`/`TMP` = `C:\workspace\jarvis.worktrees`, and ESLint exit 0 on the test file. Next: User Documentation. |
| 2026-12-30T20:13Z | Technical Writer | Tester@Crew3 | User Documentation `n/a` (test-isolation fix in `src/tests/pim-mail-attachment-requirements.test.ts` and `vitest.config.ts` defaults; no user-facing docs, `README.md`, `packages/` docs, or `doc` Needs reference them). Next: Acceptance Testing. |
| 2026-12-30T20:15Z | Tester | Quality@Crew3 | Acceptance Testing `done @ 7be2d881`: adversarial `TEMP`/`TMP = C:\workspace` run passed 61/61 across both PIM attachment test files; full `npm test` with no CLI flags passed 136/136 files (2313 passed, 3 skipped) in 97.15s with clean `git status`. Next: Quality review of active Goals. |
| 2026-12-30T20:16Z | Quality | Tester@Crew3 | Reopened Acceptance Testing: the no-flags pass is recorded, but the fresh lockfile install required by the Oracle is not. Supply that evidence; no code change requested. |
| 2026-12-30T20:19Z | Tester | Quality@Crew3 | Acceptance Testing `done @ 7be2d881`: resolved Finding 1 with isolated fresh-install run of `7be2d881` under `%TEMP%` (`npm ci --no-audit --no-fund` added 447 packages in 7s, exit 0; plain `npm test` passed 136/136 files, 2313 passed, 3 skipped in 100.11s, exit 0; temp worktree cleaned up). Next: Quality re-check. |
| 2026-12-30T20:19Z | Quality | Project Manager | Fresh-install evidence closes Finding 1. Infrastructure Impact, Implementation, and Acceptance Testing checked; no open findings. Next: Integration & Closure. |
| 2026-12-30T20:20Z | Project Manager | — | Squash-integrated as `cf8f485a` onto `development`, pushed, contract stats recorded (`.syspilot/stats/k199-pim-attachment-test-and-vitest-defaults-stat.md`), Crew3 detached and released. Closed. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew3 | Project Manager | released |
| `development` | Project Manager | released |

## Intent

**Intent:** Bundle two small test-hygiene items (Backlog **K199** + Retro #10 `vitest.config.ts` defaults): (1) diagnose and fix the single PIM attachment boundary test failure observed under a fresh `npm ci --no-audit --no-fund` lockfile install (Vitest `4.1.12`) during `ontology-step1-vc-specializes` review (base `b7b27359` and branch `693852fd` both had 2,312 passed, 3 skipped, 1 failed; existing Crew2 install on Vitest `4.1.7` passed 2,313); (2) evaluate and set sensible `testTimeout` / `maxWorkers` defaults in `vitest.config.ts` (Retro #10 proposal) so full-suite runs do not need ad-hoc CLI flags (`--testTimeout=120000 --maxWorkers=2`). Keep product behavior unchanged unless the PIM failure proves a real product bug.<br>
**Oracle:** From a fresh lockfile install, `npm test` (with no ad-hoc timeout/worker overrides) passes completely with 0 failures; `vitest.config.ts` documents/sets the agreed defaults if warranted; no unrelated changes.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ d3956196 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | n/a (no Need, requirement, or specification text changes; test-isolation fix and `vitest.config.ts` defaults only) |
| **Design Review** | Developer | One round before `Implementation` (independent of `Infrastructure Impact`, sequential under single-writer `Current responsibility`): `### Design Review` records up to 3 simpler alternatives (or one row reading `"none"` when none are proposed) with what each drops, and Architect records accept/reject decisions with reasons. `n/a (reason)` is reserved for skipping the Goal itself. Exception: checked by Architect rather than Quality. | Architect | checked @ 3ee03481 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ ff7f802b |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ ff7f802b |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | n/a (test-isolation fix in `src/tests/pim-mail-attachment-requirements.test.ts` and `vitest.config.ts` defaults; no user-facing docs, `README.md`, `packages/` docs, or `doc` Needs reference them) |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ ff7f802b |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ cf8f485a |

## Records

### Impact

Impact query: no start Needs changed; `docs/_build/html/needs.json` is not present in this worktree. Text search of `docs/` for `REQ_PIM_MAILATTACHMENT`, `vitest.config.ts`, `maxWorkers`, and `testTimeout` found `REQ_PIM_MAILATTACHMENT` AC-4 (`docs/requirements/req_pim.rst:930`) and historical release/change records using `--testTimeout=60000 --maxWorkers=2`.

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_PIM_MAILATTACHMENT` | no change | AC-4 (`docs/requirements/req_pim.rst:930`) specifies that `directory` may be inside a workspace folder or `os.tmpdir()`; matches `MailTool.ts:359` as implemented. | pending |
| `packages/pim/src/MailTool.ts` | no change | `resolveAttachmentDirectory` behaves correctly per AC-4; failure is not a product bug or Vitest `4.1.12` regression. | pending |
| `src/tests/pim-mail-attachment-requirements.test.ts` | change by Developer | Line 56 creates `outside` under `root` (`.tmp-att-outside-*`). When the repo is cloned under `os.tmpdir()`, `outside` is inside `os.tmpdir()` and is legitimately accepted. Reproduced locally on Vitest `4.1.12` by setting `TEMP`/`TMP` to `C:\workspace\jarvis.worktrees` (1 failed / 44 passed at line 62; 61/61 pass across both PIM attachment files outside `os.tmpdir()`). | `7be2d881` |
| `src/tests/pim-mail-attachment.test.ts` | no change | Line 60 already places `outside` under `os.homedir()` when `os.tmpdir()` is not the filesystem root; passes on Vitest `4.1.12`. | pending |
| `vitest.config.ts` | change by Developer | Currently omits `testTimeout` and `maxWorkers` (Vitest defaults: `5000` ms and host CPU count, 32 on this machine). Add `testTimeout: 60000` and `maxWorkers: 2` under `test`. | `7be2d881` |
| `.github/PULL_REQUEST_TEMPLATE.md` | no change | Already references `npm test` with no ad-hoc flags. | pending |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| Fix K199 strictly in `src/tests/pim-mail-attachment-requirements.test.ts`; leave `packages/pim/src/MailTool.ts` unchanged. | Root cause reproduced on Vitest `4.1.12`: the test assumes `path.join(root, '.tmp-att-outside-*')` is outside `os.tmpdir()`, which fails when a fresh clone sits inside `os.tmpdir()`. Isolate the test so `outside` is guaranteed outside both `workspace` and effective `os.tmpdir()` (prefer scoping/stubbing `os.tmpdir()` to a subdir of `work` so nothing is created outside `work`; otherwise place `outside` outside both roots). | `7be2d881` |
| Set `testTimeout: 60000` and `maxWorkers: 2` under `test` in `vitest.config.ts`, with a brief comment explaining why. | `60000` / `2` is the established setting across `v0.43.0`–`v0.45.2` release gates (0 timeout failures across 100–136 suites). It prevents host-load timeouts in git/PowerShell-spawning suites under high worker contention while catching hung tests twice as fast as `120000`. CLI flags remain able to override either default. | `7be2d881` |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| none | — | accepted | Both ADR choices are already the simplest fixes satisfying the Intent and Oracle without altering `packages/pim/src/MailTool.ts` or unrelated config. | `3ee03481` |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| `vitest.config.ts` | no change by Admin (owned by Developer per `### Impact` & ADR) | Confirmed `testTimeout` and `maxWorkers` are currently omitted; setting `testTimeout: 60000` and `maxWorkers: 2` under `test` applies to `npm test` while keeping CLI overrides working. | `68ad3104` |
| `src/tests/pim-mail-attachment-requirements.test.ts` | no change by Admin (owned by Developer per `### Impact` & ADR) | Confirmed line 56 creates `outside` via `fs.mkdtempSync(path.join(root, '.tmp-att-outside-'))`, which falls inside `os.tmpdir()` when the repo resides under `os.tmpdir()`. | `68ad3104` |
| `package.json` & `package-lock.json` | no change | Confirmed `"test": "vitest run"` (with K197 `pretest` already calling `compile:packages` and `bundle --workspace jarvis-core`) and `devDependencies.vitest: "^4.1.7"`; no dependency bump needed. | `68ad3104` |
| `scripts/mutate-kanban-boardquery.mjs` | no change | Confirmed it invokes `node_modules/vitest/vitest.mjs` directly with `--root <temp>` and intentionally no `vitest.config.ts` (temp dir cannot resolve `vitest/config`), so it is unaffected by `vitest.config.ts` defaults. | `68ad3104` |
| `.github/workflows/` & `.github/PULL_REQUEST_TEMPLATE.md` | no change | Confirmed no workflow file invokes `vitest`, `maxWorkers`, or `testTimeout`; PR template already references plain `npm test`. | `68ad3104` |
| Crew3 local toolchain | no change (ready) | Confirmed `node_modules/vitest/package.json` is installed at Vitest `4.1.12`. | `68ad3104` |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Developer | `npx vitest run src/tests/pim-mail-attachment-requirements.test.ts src/tests/pim-mail-attachment.test.ts` (normal `TEMP`, Vitest `4.1.12`) | exit 0; 2/2 files, 61/61 tests passed (2.02s) | `7be2d881` |
| Developer | `$env:TEMP = $env:TMP = "C:\workspace\jarvis.worktrees"; npx vitest run src/tests/pim-mail-attachment-requirements.test.ts` | exit 0; 1/1 file, 45/45 tests passed (2.02s) | `7be2d881` |
| Developer | `npx eslint --max-warnings=0 src/tests/pim-mail-attachment-requirements.test.ts` | exit 0 (0 errors, 0 warnings); `vitest.config.ts` is ignored by repo ESLint config | `7be2d881` |
| Technical Writer | Checked `docs/userdocs/`, `README.md`, and `packages/` for `vitest.config`, `maxWorkers`, `testTimeout`, and `pim-mail-attachment` | 0 matches; no user-facing doc or `doc` Need is affected; User Documentation is `n/a`. | `7be2d881` |
| Tester | Adversarial ancestor-temp run: `$env:TEMP = "C:\workspace"; $env:TMP = "C:\workspace"; npx vitest run src/tests/pim-mail-attachment-requirements.test.ts src/tests/pim-mail-attachment.test.ts` | exit 0; 2/2 files, 61/61 tests passed (1.85s); confirmed `MailTool.ts` uses `import * as os from 'os'` and `os.tmpdir()`, matching the `vi.mock('os', ...)` override, and `afterEach` resets `tmpdirOverride.value = undefined`. | `7be2d881` |
| Tester | Full-suite gate with no ad-hoc CLI flags: `npm test` (Vitest `4.1.12`, `vitest.config.ts` defaults `testTimeout: 60000`, `maxWorkers: 2`) + `git status --short` | exit 0; `pretest` compiled and bundled (`out/ahpWorker.js` 155.5kb, `out/extension.js` 918.2kb); 136/136 files, 2313 passed, 3 skipped (97.15s; 171.06s aggregate test time vs 252.32s uncapped in K197); `git status --short` empty. | `7be2d881` |
| Tester | Fresh lockfile install in isolated detached worktree under `%TEMP%` (`C:\Users\Georg\AppData\Local\Temp\jarvis-k199-fresh-c84c1bb6` at `7be2d881`): `npm ci --no-audit --no-fund`, then plain `npm test`, then `git worktree remove --force` | `npm ci`: exit 0 (`added 447 packages in 7s`). `npm test` (no CLI flags, Vitest `4.1.12`, fresh `pretest` compile + bundle from empty `out/`): exit 0; `out/ahpWorker.js` 155.5kb (115ms), `out/extension.js` 918.2kb (154ms); 136/136 files, 2313 passed, 3 skipped (100.11s). Cleanup: `CLEANUP_EXISTS: False`. | `7be2d881` |
| Quality | `python -m sphinx -q -W -b html docs <temp-output>`; MECE for `REQ_PIM_MAILATTACHMENT`, `--scope same-document` | Strict docs build passed. Compared the 22 requirements in `req_pim.rst` for overlap with AC-4: `REQ_PIM_MAILTOOL` delegates the path rule, `REQ_PIM_MAILPROVIDER` covers metadata, and the other peers add no competing directory rule. No structural findings; the analyzer has no structured coverage data. | `ff7f802b` |
| Quality | Trace for `REQ_PIM_MAILATTACHMENT`, `--direction both --depth 1`; compare AC-4 to the design, code, and test | All 10 edges resolved: `DES_PIM_MAILATTACHMENT`, `DES_OLK_MAILATTACHMENT`, `DOC_PIM`, `REQ_OLK_MAILATTACHMENT`, `REQ_PIM_API`, `REQ_PIM_MAILPROVIDER`, `REQ_PIM_MAILTOOL`, and `US_PIM_MAILATTACHMENT`. The tool checks both allowed roots before handing off to the provider; the design and guide describe the same boundary. The revised test keeps the rejection and no-write assertions, with the link target outside both test roots. Scope is AC-4 and direct links only; not a new Outlook acceptance run. | `ff7f802b` |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | major | Acceptance Testing | Tester | The reported `npm test` pass confirms the defaults on the installed tree, but matching the installed Vitest version to the lockfile does not prove a fresh install. Cite the install evidence for that run if available; otherwise run `npm ci --no-audit --no-fund` then plain `npm test` in an isolated checkout of the reviewed commit and record both results. No code change is needed for this finding. Waiving freshness would let the existing pass suffice but leave lockfile reproducibility unverified; that is a PM/User decision. `resolved @ ff7f802b`: Tester recorded both successful commands for `7be2d881`; only this Contract changed after that commit. | `8f143e37` |
| 2 | — | Infrastructure Impact, Implementation, Acceptance Testing | Quality | Approved. Fresh lockfile `npm ci` and plain `npm test` passed (136 files, 2313 passed, 3 skipped, 0 failures). The test isolates only its directory-boundary fixture, and Vitest defaults are 60 seconds and two workers as agreed. No product, dependency, infrastructure, or user-facing documentation changes were needed; reasoned `n/a` Goals stand. | `ff7f802b` |
