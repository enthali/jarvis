# Change Contract: fix-multiroot-actor-agent-file

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-27<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/fix-multiroot-actor-agent-file<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-27T15:40Z | Project Manager | Architect@Crew1 | User approved `Intent & Release` (`checked @ 98f31ee8`) at `2026-12-27T15:40Z`, `Operation Mode: autonomous`. Next: `Root Cause` + `Architecture & Specification` (verify the causal chain incl. row `D` in `### Root Cause Analysis` and check `DES_ACTOR_AGENT_DISCOVERY` AC-5; stale `context.md` path after `jarvis.actors.folder` move is out of scope). **Per `root-cause` skill:** return the completed causal chain and proposed fix to Project Manager/User in plain chat **before `Implementation` starts** (`Root Cause` is `Checked by: User`). |
| 2026-12-27T15:42Z | Architect@Crew1 | Project Manager@ | `Root Cause` and `Architecture & Specification` `done @ c2e5031a`. Verified root cause at `actorAgent.ts:135` (`actor.worktree ? workingFolder : undefined`, from `1950d116`); proposed fix is passing `workingFolder` unconditionally (matching `DES_ACTOR_AGENT_DISCOVERY` AC-5). Returning for User check of `Root Cause` before `Implementation`. |
| 2026-12-28T09:02Z | Project Manager | Developer@Crew1 | User accepted `Root Cause` (`checked @ c2e5031a`). Next: `Design Review`, then `Infrastructure Impact` (`Admin@Crew1`) and `Implementation` (1-line fix `discoverAgentModes(workingFolder)` + failing-first multi-root regression tests). |
| 2026-12-28T09:05Z | Developer@Crew1 | Architect@Crew1 | `Design Review` `done @ 9798118d`: one suggestion (make `workingFolder` required, dropping the unused multi-folder branch). Next: Architect decision, then `Infrastructure Impact` and `Implementation`. |
| 2026-12-28T09:06Z | Architect@Crew1 | Admin@Crew1 | `Design Review` `checked @ 6ff80238`: accepted #1 (make `workingFolder: string` required in `discoverAgentModes`, updated `DES_ACTOR_AGENT_DISCOVERY` at `6ff80238`). Strict Sphinx (`-W`) passed. Next: `Infrastructure Impact`, then `Implementation`. |
| 2026-12-28T09:07Z | Admin@Crew1 | Developer@Crew1 | `Infrastructure Impact` `done @ 377d1a48`: no infra/manifest/workflow changes; Developer pin recorded for `actorAgent.ts:141`, `agentdiscovery-refresh.test.ts:18`, and `actorAgent.test.ts:128-150`. Next: `Implementation`. |
| 2026-12-28T09:13Z | Developer@Crew1 | Technical Writer@Crew1 | `Implementation` `done @ 079d665a` (failing reproduction first at `b6de96b5`; Needs check exit 0). Full suite is not green for a reason outside this Contract (date-dependent calendar harness, see Findings, escalated to Project Manager@). Next: `User Documentation`. |
| 2026-12-28T10:20Z | Technical Writer@Crew1 | Tester@Crew1 | `User Documentation` `n/a`: sweep found no wording affected (core.md Identity line stays accurate). Next: `Acceptance Testing`. |
| 2026-12-28T09:17Z | Tester@Crew1 | Quality@Crew1 | `Acceptance Testing` `done @ 5e0ac974`. Compile, webview build, lint, type-check, strict Sphinx, `syspilot.needs-check`, and code/spec walkthrough passed. Full Vitest: 135/136 (`2302 passed, 3 skipped, 2 failed`); both failures are unrelated date-dependent `pim-calendar-webview-harness.test.ts` cases already fixed on `origin/development` at `d408a0ae`. No live multi-root EDH run. Next: Quality review. |
| 2026-12-28T09:22Z | Quality@Crew1 | Architect@Crew1 | Quality round 1 found one minor design-text contradiction: `DES_ACTOR_AGENT_DISCOVERY` still says the module finds agents “of the workspace, or of one working folder,” although the accepted design and implementation removed the optional all-workspace mode. Next: correct that sentence, then return to Quality. |
| 2026-12-28T09:23Z | Architect@Crew1 | Quality@Crew1 | Updated `DES_ACTOR_AGENT_DISCOVERY` description (`99627e83`) to say it finds the agents of one working folder. Strict Sphinx (`-W`) passed. Next: Quality re-check. |
| 2026-12-28T09:25Z | Quality@Crew1 | Project Manager | Quality round 2: correction verified; exact-revision after-validation Needs gate and strict Sphinx pass. All Quality-owned active Goals are checked; final decision `proceed`. Next: `Integration & Closure`. |
| 2026-12-28T09:26Z | Project Manager | — | `Integration & Closure` complete: `merge-tree` clean, squash-merged `feature/fix-multiroot-actor-agent-file` (`1feeec68`) into `development` (`c08d31eb`, branch retained, 6 files `+223/−55`, preserving `d408a0ae` test-only `Date` pin for `pim-calendar-webview-harness.test.ts`), generated `.syspilot/stats/fix-multiroot-actor-agent-file-stat.md`, pushed `development`, detached `Crew1` onto `development`, and released `development` and `Crew1`. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew1` | — | released |
| `development` | — | released |

## Intent

**Intent:** Fix K191 (reported by `Project Manager:mycelium-update`, 2026-12-26, Jarvis core `0.45.1`): in a multi-root workspace where folder 1 hosts root Actors (`Project Manager`, `Admin`) and a later workspace folder already contains `.github/agents/<Name>.agent.md`, folder 1 gets no `.github/agents/` files at all (while worktree Actors get theirs). Suspected cause from source: `actorAgent.ts` passes `undefined` to `discoverAgentModes(...)` for root Actors, scanning every workspace folder and returning a relative `filePath` that is then joined to `workingFolder` (folder 1), failing `readFile` with `ENOENT` (`writeFailed`) — or colliding as `duplicateAgent` when both folders carry the same agent name. Expected: a root Actor's agent file is searched and created in its own working folder only (matching worktree Actors). Out of scope: changing how existing Actor chats retain their old absolute `context.md` path in the startup prompt after `jarvis.actors.folder` moves (separate runtime-prompt / session-reset concern, noted in K191).<br>
**Oracle:** The root cause is traced with verified evidence before implementing (including why it was not noticed earlier); a failing reproduction precedes each fix; the verified root causes are eliminated (or explicitly bounded by an approved upstream decision); and the reported symptom no longer reproduces.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 98f31ee8 |
| **Root Cause** | Architect | Causal chain traced with verified evidence to the root cause (or a verified upstream boundary) plus why it was not noticed earlier; fix removes the verified cause or explicitly justifies containment; failing repro precedes the fix. | User | checked @ c2e5031a |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 09a161b9 |
| **Design Review** | Developer | One round before `Implementation` (independent of `Infrastructure Impact`, sequential under single-writer `Current responsibility`): `### Design Review` records up to 3 simpler alternatives (or one row reading `"none"` when none are proposed) with what each drops, and Architect records accept/reject decisions with reasons. `n/a (reason)` is reserved for skipping the Goal itself. Exception: checked by Architect rather than Quality. | Architect | checked @ 6ff80238 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 09a161b9 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 09a161b9 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | n/a (swept README, CONTRIBUTING, user guides, packages/core README for agent.md, .github/agents, multi-root: bug fix restores documented per-working-folder agent file; no guide describes the multi-root lookup) |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 09a161b9 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ c08d31eb |

## Records

### Root Cause Analysis

| # | Why? | Verified answer | Evidence |
|---|---|---|---|
| 1 | Why does folder 1 get no `.github/agents/<Name>.agent.md` for a root Actor when a later folder in a multi-root workspace has an agent file with the same name? | `ensureActorAgent` treats the later folder's agent file as a candidate for the root Actor: if only the later folder has it, `fs.promises.readFile(path.join(workingFolder, match.filePath), 'utf8')` fails with `ENOENT` and returns `{ status: 'skipped', reason: 'writeFailed' }`; if both folders have it, `candidates.length > 1` returns `{ status: 'skipped', reason: 'duplicateAgent' }`. | `packages/core/src/engine/actors/actorAgent.ts:141-166` |
| 2 | Why did (1) happen? | `discoverAgentModes(undefined)` scans every folder in `vscode.workspace.workspaceFolders` and returns `{ name: agentName, filePath: path.relative(folder, agentPath) }` without recording which workspace folder owned the match, so joining the relative `filePath` to `workingFolder` (folder 1) targets a non-existent path when the file lives in a later folder. | `packages/core/src/engine/sessions/agentDiscovery.ts:42-73` |
| 3 | Why did (2) happen? (root cause) | `_ensureActorAgent` passes `actor.worktree ? workingFolder : undefined` instead of `workingFolder` to `discoverAgentModes(...)`, matching the old `DES_ACTOR_WHOAMI` step 3 wording (`discoverAgentModes()` for root Actors, `discoverAgentModes(<working folder>)` for worktree Actors). | `packages/core/src/engine/actors/actorAgent.ts:135`; `docs/design/spec_actor.rst` (`DES_ACTOR_WHOAMI` step 3) |
| D | Why wasn't it noticed earlier? | Commit `1950d116` ("Support Actors in Git worktrees") introduced the optional `workingFolder` parameter on `discoverAgentModes` specifically for worktree Actors and preserved the prior single-root `undefined` argument for root Actors; `src/tests/agentdiscovery-refresh.test.ts` covers only a single workspace folder (`workspaceFolders: [{ uri: { fsPath: root } }]`), so multi-root collisions were never exercised. | `git log -S "actor.worktree ? workingFolder : undefined" -p` (`1950d116`); `src/tests/agentdiscovery-refresh.test.ts:34,50` |

### Impact

Impact query: `python C:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py <ID> --direction both --depth 2 --flat` for `<ID>` in `DES_ACTOR_WHOAMI`, `DES_ACTOR_AGENT_DISCOVERY`

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `DES_ACTOR_WHOAMI` | updated | Step 3 now calls `discoverAgentModes(<working folder>)` for every Actor (root and worktree alike) so root Actors are scoped to their own working folder in multi-root workspaces. | `c2e5031a` |
| `DES_ACTOR_AGENT_DISCOVERY` | updated | Generalized AC-5 wording (`c2e5031a`), made `workingFolder: string` required (`6ff80238`), and aligned description to "one working folder" (`99627e83`). | `99627e83` |
| All other `DES_*`, `REQ_*`, `US_*`, `DOC_*` returned by the query | no change | Linked neighbors are unaffected by scoping root Actor agent discovery to `workingFolder`. | `c2e5031a` |
| `packages/core/src/engine/actors/actorAgent.ts` | affected (outside Needs script) | Pass `workingFolder` unconditionally to `discoverAgentModes(workingFolder)` at line 135; drop unused `path.isAbsolute(match.filePath)` branch. | — |
| `packages/core/src/engine/sessions/agentDiscovery.ts` | affected (outside Needs script) | Make `workingFolder: string` required and drop the unused every-workspace-folder branch and `vscode` import (Design Review #1). | — |
| `src/tests/agentdiscovery-refresh.test.ts` or Actor-agent test suite | affected (outside Needs script) | Pass `workingFolder` in existing tests and add failing-first multi-root reproduction covering root Actor with matching `<Name>.agent.md` in folder 2 (only in folder 2 -> creates in folder 1; in both -> updates folder 1 without `duplicateAgent`). | — |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| Pass `workingFolder` unconditionally and make `discoverAgentModes(workingFolder: string)` required | `actorAgent.ts` is the sole production caller and `REQ_ACTOR_AGENT_DISCOVERY` AC-1 asks only for the working folder it is asked for; removing the optional multi-folder branch eliminates the exact trap that allowed K191 while simplifying `agentDiscovery.ts` and dropping its `vscode` import. | `6ff80238` |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| 1. Besides the one-line fix, make `workingFolder` a required parameter of `discoverAgentModes`. `actorAgent.ts` is its only production caller, and `REQ_ACTOR_AGENT_DISCOVERY` AC-1 asks only for the working folder. Changes `DES_ACTOR_AGENT_DISCOVERY` (signature, discovery text, AC-5) and one test that omits the argument. | The every-workspace-folder branch, its `vscode` import and the never-true `path.isAbsolute(match.filePath)` case in `actorAgent.ts`; the optional argument that let K191 pass unnoticed. | accept | `actorAgent.ts` is the only production caller and `REQ_ACTOR_AGENT_DISCOVERY` AC-1 specifies scanning only the requested working folder. Making `workingFolder: string` required removes the dead multi-folder fallback and `vscode` import and eliminates the exact mistake that caused K191. Updated `DES_ACTOR_AGENT_DISCOVERY`. | `6ff80238` |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| `.github/`, `.gitignore`, `packages/`, `scripts/` | none | `git diff 98f31ee8..HEAD --stat -- .github .gitignore packages scripts` is empty. Planned edits touch only existing tracked files (`packages/core/src/engine/actors/actorAgent.ts`, `packages/core/src/engine/sessions/agentDiscovery.ts`, and tests); no new tracked paths, packages, manifest entries, settings, workflows, or build steps. | — |
| Developer pin: `discoverAgentModes(workingFolder: string)` | update caller & tests | Making `workingFolder: string` required (per accepted Design Review #1) affects its sole production caller `packages/core/src/engine/actors/actorAgent.ts:141` (note: line 141 in current HEAD, shifted from 135) and its sole test caller omitting the argument `src/tests/agentdiscovery-refresh.test.ts:18`. `src/tests/actorAgent.test.ts:128-150` pins `ensureActorAgent` `duplicateAgent` behavior. | — |
| Worktree hygiene | note only | Pre-existing untracked `testdata/.jarvis/actors/Jarvis/` in `Crew1` was left untouched. | — |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `sphinx-build -b html -W docs docs/_build/html` | Passed (0 warnings, schema validation passed). | `c2e5031a` |
| Architect | `npx vitest run src/tests/settle-draft-specifications.test.ts src/tests/docs-workflow.test.ts` | Passed (2/2 files, 17/17 tests). | `c2e5031a` |
| Architect | `sphinx-build -b html -W docs docs/_build/html` (post-Design Review) | Passed (0 warnings, schema validation passed). | `6ff80238` |
| Architect | `sphinx-build -b html -W docs docs/_build/html` (post-Quality round 1) | Passed (0 warnings, schema validation passed). | `99627e83` |
| Admin | `npm run lint` (`eslint --max-warnings=0`) | Passed (exit 0). | `33dc005c` |
| Admin | `python -m sphinx -b html docs $tmp -W --keep-going -E -q` | Passed (`SPHINX_EXIT=0`, temp output deleted). | `33dc005c` |
| Developer | `npx vitest run src/tests/actorAgent.test.ts -t "multi-root"` before the fix | Failed as traced: `writeFailed` (agent only in the later folder) and `duplicateAgent` (agent in both). | `b6de96b5` |
| Developer | `npm run build`; `npm run lint`; `npx vitest run`; the files with failures plus the agent test files again with `--testTimeout=60000 --maxWorkers=2` | Build and lint passed. Full suite: 2298 passed, 6 failed, 3 skipped. Rerun: 280 passed, 2 failed, both in `pim-calendar-webview-harness` (date-dependent, see Findings); the other four were load timeouts. No live multi-root Extension Host run. | `079d665a` |
| Developer | `syspilot.needs-check --mode verification-only`, clean detached worktree of `f62c533c` against merge base `48296d04` | Passed (exit 0); temporary worktree removed. | `f62c533c` |
| Technical Writer | grep agent.md, .github/agents, multi-root over README, CONTRIBUTING, user guides, core README | No wording needs change; docs untouched, no build needed. | — |
| Tester | `npm run compile:packages`; `node packages/pim/webview-build.js`; `npm run lint`; `npx tsc -p packages/core --noEmit` | Passed (exit 0; 0 errors, 0 warnings). | `5e0ac974` |
| Tester | `python -m sphinx -b html docs $tmp -W --keep-going -E -q` | Passed (`SPHINX_EXIT=0`, temp output deleted). | `5e0ac974` |
| Tester | `syspilot.needs-check --contract docs/changes/fix-multiroot-actor-agent-file.md --base 48296d04 --mode verification-only` (clean detached worktree of `5e0ac974`) | Passed (`NEEDS_EXIT=0`). | `5e0ac974` |
| Tester | `npx vitest run --testTimeout=120000 --maxWorkers=2` | 135/136 files passed (`2302 passed, 3 skipped, 2 failed`, `205.18s`). Both failures are the unrelated date-dependent `pim-calendar-webview-harness.test.ts` cases already fixed on `origin/development` at `d408a0ae` (left untouched on this branch per PM). | `5e0ac974` |
| Tester | Code/spec walkthrough (`actorAgent.ts`, `agentDiscovery.ts`, `spec_actor.rst`) and `discoverAgentModes` caller grep | Confirmed `discoverAgentModes(workingFolder: string)` is required with zero other callers across `packages/` and `src/`, `vscode` import and `path.isAbsolute` branch removed, `_ensureActorAgent` passes `workingFolder` unconditionally (preserving `noWorkspace`, `noWorkingFolder`, and same-folder `duplicateAgent` guards), and both multi-root regression tests leave the later folder untouched. No live multi-root EDH run. | `5e0ac974` |
| Quality | Fresh strict Sphinx build; Trace (`direction=both`, `depth=2`) and same-document MECE for `DES_ACTOR_WHOAMI` and `DES_ACTOR_AGENT_DISCOVERY`; reproduced both recorded Impact queries | Strict build passed. Analyzers reported no structural findings; semantic review of the direct neighborhoods and complete same-document peer set found one stale `DES_ACTOR_AGENT_DISCOVERY` description (round 1 finding). The depth-2 neighborhoods remain limited by `semantic-content-review-required`; Quality performed that judgment rather than treating clean graph output as proof. | `312904d7` |
| Quality | `npx vitest run src/tests/actorAgent.test.ts src/tests/agentdiscovery-refresh.test.ts --testTimeout=120000 --maxWorkers=2`; `npx tsc -p packages/core --noEmit`; `npm run lint`; shared `syspilot.needs-check --contract docs/changes/fix-multiroot-actor-agent-file.md --base 48296d04 --mode after-validation` | Passed: 2/2 files, 27/27 tests; type-check exit 0; lint exit 0 with 0 warnings; exact-revision Needs gate exit 0. Review also confirmed the failing-first commit precedes the implementation and `d408a0ae` changes only the unrelated calendar harness on `development`. | `312904d7` |
| Quality | `python -m sphinx -b html docs docs/_build/html -W --keep-going -E -q`; shared `syspilot.needs-check --contract docs/changes/fix-multiroot-actor-agent-file.md --base 48296d04 --mode after-validation` on exact committed revision; `git diff 312904d7..09a161b9 -- packages src` | Passed: strict Sphinx exit 0; Needs gate exit 0; implementation/test delta empty, so the focused round-1 behavior checks remain valid after the design-only correction. | `09a161b9` |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 0 | major | Acceptance Testing | Project Manager | Not caused by K191: from 2026-12-28 two tests in `pim-calendar-webview-harness.test.ts` fail on any branch. Fixture events are dated 2026-12-23, the harness passes the real `Date` to the view and the view shows the current week. With the clock pinned to 2026-12-23 a temporary copy passed 18/18. Proposed test-only fix: pin `Date` in that file (`vi.useFakeTimers({ toFake: ['Date'] })`, `vi.setSystemTime`). Outside this Contract's scope; Project Manager decides where it goes. | `079d665a` |
| 1 | minor | Architecture & Specification | Architect | `DES_ACTOR_AGENT_DISCOVERY` says `agentDiscovery.ts` “finds the agents of the workspace, or of one working folder,” but its signature, discovery algorithm, AC-5, and implementation now require exactly one `workingFolder` and removed the all-workspace branch. Simplest fix: say it finds agents of one working folder, so the design description agrees with the accepted simplification. Resolved at `99627e83`. | `99627e83` |
| 2 | approval | All Quality-owned Goals | — | `proceed`: the verified root cause, failing-first reproduction, working-folder-only implementation, focused regression tests, lint, type-check, strict Sphinx, Trace/MECE semantic review, reproduced Impact queries, and exact-revision after-validation Needs gate support integration. The two full-suite failures are inherited calendar-fixture failures already fixed on `development` at `d408a0ae`; User Documentation and User Validation remain reasoned `n/a` as recorded. | `09a161b9` |
