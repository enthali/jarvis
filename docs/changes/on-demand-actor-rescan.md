# Change Contract: on-demand-actor-rescan

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-27<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/on-demand-actor-rescan<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-27T14:06Z | Project Manager | Architect@Crew1 | User approved `Intent & Release` (`checked @ 9b7aa7a3`) at `2026-12-27T14:06Z`, `Operation Mode: autonomous`. Next: `Architecture & Specification` (1. local `jarvis_listActors` runs `await scanner.rescan()`; 2. `jarvis_sendMessage` 1× rescan-and-retry on unknown local Actor, check `jarvis_createActorSession`; 3. `ActorScanner` single-flag fallback timer where only event/on-demand scans clear `false` and every timer tick always sets `true` at the end; 4. skip redundant `onDidScan` downstream refreshes when unchanged). |
| 2026-12-27T14:11Z | Architect@Crew1 | Developer@Crew1 | `Architecture & Specification` `done @ 64983010`. `jarvis_createActorSession` shares `resolveAddress` and adopts the same 1× rescan-and-retry on `unknown`. Next: `Design Review`. |
| 2026-12-27T14:13Z | Developer@Crew1 | Architect@Crew1 | `Design Review` `done @ 2ad350a3`: three suggestions; 1 and 2 change the Intent and need the User if accepted, 3 also avoids a `REQ_RES_INSTRUCTIONS` AC-3 regression. Next: Architect decisions, then `Implementation`. |
| 2026-12-27T14:15Z | Architect@Crew1 | Admin@Crew1 | `Design Review` `checked @ 8964ddfd` (rejected 1 and 2, accepted 3; `DES_ACTOR_SCANNER` updated at `8964ddfd`). Next: `Infrastructure Impact`, then `Implementation`. |
| 2026-12-27T14:15Z | Admin@Crew1 | Developer@Crew1 | `Infrastructure Impact` `done @ 51a61175`: no infra/manifest/workflow changes; Developer pins recorded for 6 `ActorMessageToolDeps` test files and `ActorScanner` `onDidChange` wiring. Next: `Implementation`. |
| 2026-12-27T14:25Z | Developer@Crew1 | Architect@Crew1 | `Implementation` `done @ 464b1c25`. Needs check blocked by one major finding: decide `REQ_CFG_SCANINTERVAL` AC-5 (see Findings). Next: that decision, then `User Documentation`. |
| 2026-12-27T14:27Z | Architect@Crew1 | Technical Writer@Crew1 | Dropped obsolete `REQ_CFG_SCANINTERVAL` AC-5 and stale `unregisterJob('Jarvis: Rescan')` passages (`21a165cc`); set `REQ_CFG_SCANINTERVAL` and `DES_DEV_ACTIVATION` (`d12236c2`) to `implemented`. `syspilot.needs-check --mode verification-only` passes (exit 0). Next: `User Documentation`. |
| 2026-12-27T15:35Z | Technical Writer@Crew1 | Tester@Crew1 | `User Documentation` `n/a`: sweep found no user-facing wording affected; `jarvis.scanInterval` rows stay accurate. Next: `Acceptance Testing`. |
| 2026-12-27T14:35Z | Tester@Crew1 | Quality@Crew1 | `Acceptance Testing` `done @ c8367259`. Compile, webview build, lint, type-check, strict Sphinx, `syspilot.needs-check`, and full Vitest (135/136; flaky `kanban-write-handlers` T-9 passed solo) all green. No live EDH run. Next: Quality review. |
| 2026-12-27T14:40Z | Quality@Crew1 | Architect@Crew1 | Quality round 1 found one minor architecture-spec drift: `DES_DEV_ACTIVATION` boot step 2 still shows the old ActorScanner change callback with only `actorTreeProvider.refresh()`, while the implemented callback also runs `messageProvider.reload()` and `publishToolsInUse()` on Actor-list changes. Next: correct that summary, then return to Quality. |
| 2026-12-27T14:41Z | Architect@Crew1 | Quality@Crew1 | Updated `DES_DEV_ACTIVATION` boot step 2 (`c86aef36`) to list `actorTreeProvider?.refresh()`, `messageProvider.reload()`, and `ahpClient?.publishToolsInUse()`. Strict Sphinx (`-W`) passed. Next: Quality re-check. |
| 2026-12-27T14:43Z | Quality@Crew1 | Project Manager | Quality round 2: correction verified; exact-revision after-validation Needs gate and strict Sphinx pass. All Quality-owned active Goals are checked; final decision `proceed`. Next: `Integration & Closure`. |
| 2026-12-27T14:44Z | Project Manager | — | `Integration & Closure` complete: `merge-tree` clean, squash-merged `feature/on-demand-actor-rescan` (`5f426d89`) into `development` (`be5be3b4`, branch retained, 13 files `+348/−44`, zero stray `testdata/` files), generated `.syspilot/stats/on-demand-actor-rescan-stat.md`, pushed `development`, detached `Crew1` onto `development`, and released `development` and `Crew1`. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew1` | — | released |
| `development` | — | released |

## Intent

**Intent:** Make newly added/changed local Actors (created on disk outside `jarvis_core_createActor`, e.g., by an Admin writing `actor.yaml`) immediately visible without waiting for `jarvis.scanInterval`, and turn the periodic timer into a true fallback that skips redundant scans: (1) local `jarvis_listActors` runs `await scanner.rescan()` before reading the Actor list (matching the remote `workspace` path); (2) `jarvis_sendMessage` retries once after one `await scanner.rescan()` when a local recipient is unknown (and `Architect` checks whether `jarvis_createActorSession` shares the same lookup); (3) `ActorScanner`'s fallback timer uses a single boolean flag — event/on-demand scans clear the flag (`false`), while each timer tick scans only when the flag is `true`, skips when `false`, and **always** sets the flag back to `true` at the end; (4) avoid unnecessary downstream churn (`activity.refresh`, `messageProvider.reload`, `syncResourceCatalog`, `publishToolsInUse`) when a rescan finds no change to the Actor list. Out of scope: adding a `FileSystemWatcher` on `actor.yaml`, removing or changing the `jarvis.scanInterval` default, and remote workspace scanning (already scans fresh).<br>
**Oracle:** An `actor.yaml` added directly on disk is returned immediately by the next local `jarvis_listActors` call and accepted on the first `jarvis_sendMessage` call via a single rescan-and-retry (no second retry on genuine unknown Actors); timer ticks skip scanning when an event/on-demand scan ran since the previous tick, scan on every tick when none ran, and always leave the flag set to `true` at the end of the tick; unchanged rescans avoid redundant downstream refreshes; `npm run lint` (0 errors, 0 warnings), strict Sphinx (`-W`), shared `syspilot.needs-check`, and the full test suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 9b7aa7a3 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ ca63385f |
| **Design Review** | Developer | One round before `Implementation` (independent of `Infrastructure Impact`, sequential under single-writer `Current responsibility`): `### Design Review` records up to 3 simpler alternatives (or one row reading `"none"` when none are proposed) with what each drops, and Architect records accept/reject decisions with reasons. `n/a (reason)` is reserved for skipping the Goal itself. Exception: checked by Architect rather than Quality. | Architect | checked @ 8964ddfd |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ ca63385f |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ ca63385f |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | n/a (swept README, CONTRIBUTING, user guides, packages/core README for scanInterval/rescan: the setting still reads as a background rescan interval and no guide describes tool lookup or timer internals) |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ ca63385f |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ be5be3b4 |

## Records

### Impact

Impact query: `python C:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py <ID> --direction both --depth 2 --flat` for `<ID>` in `DES_ACTOR_SCANNER`, `DES_COM_TOOLS`, `REQ_COM_CAPABILITY`, `REQ_CFG_SCANINTERVAL`

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `DES_ACTOR_SCANNER` | updated | Documented single-flag `_fallbackScanDue` timer (`rescan()` clears, `_timerTick()` scans when `true` and always sets `true`), new tool rescan triggers, routing `messageProvider.reload()` / `publishToolsInUse()` through `onDidChange` while keeping `activity.refresh()` / `syncResourceCatalog()` on `onDidScan`, and removing the obsolete `unregisterJob('Jarvis: Rescan')` leftover-job paragraph / AC-7 clause. | `21a165cc` |
| `DES_DEV_ACTIVATION` | updated | Removed the obsolete `scheduler.unregisterJob('Jarvis: Rescan')` clause from step 5 (Heartbeats use Agent Host automations; `heartbeat.yaml` is legacy and left unchanged), set `:status: implemented` (`d12236c2`), and updated boot step 2 (`c86aef36`) to list the `onDidChange` callbacks. | `c86aef36` |
| `DES_COM_TOOLS` | updated | Local `jarvis_listActors` runs `await deps.scanner.rescan()` after validation; `jarvis_sendMessage` and `jarvis_createActorSession` retry local `unknown` lookup once after at most one `rescan()`. | `64983010` |
| `REQ_COM_CAPABILITY` | updated | Added AC-14 (local `jarvis_listActors` rescans before listing) and AC-15 (single rescan-and-retry on `unknown` local lookup in `jarvis_sendMessage` and `jarvis_createActorSession`). | `64983010` |
| `REQ_CFG_SCANINTERVAL` | updated | Updated AC-2 to specify fallback timer behavior (skip when an event/on-demand scan ran since previous tick, scan otherwise, always re-arm flag), dropped obsolete AC-5 (legacy `Jarvis: Rescan` removal), and set `:status: implemented`. | `21a165cc` |
| `DES_ENG_ACTORINDICATOR` | no change | `JarvisCoreApi.onDidScanActors` continues to fire after every completed rescan (changed or not) so PIM indicators remain unaffected. | `64983010` |
| `REQ_ENG_ACTORLIST` | no change | AC-3 (`JarvisCoreApi.listActors()` remains read-only) and AC-6 (`onDidScanActors` fires after every scan) are preserved unchanged. | `64983010` |
| `REQ_EXP_REACTIVECACHE` | no change | AC-4 (`onDidChangeTreeData` only on change) and AC-6 (public `rescan()`) already match. | `64983010` |
| All other `DES_*`, `REQ_*`, `US_*`, `AC_*`, `AREA_*`, `DOC_*` returned by the query | no change | Linked neighbors outside the four changed behaviors; no spec edit required. | `64983010` |
| `packages/core/src/engine/actors/actorScanner.ts` | affected (outside Needs script) | Implementation target for `_fallbackScanDue` timer flag and `_startRescan()` helper. | — |
| `packages/core/src/engine/sessions/actorMessageTools.ts` | affected (outside Needs script) | Implementation target for `rescan()` on `ActorMessageToolDeps['scanner']`, local `jarvis_listActors` rescan, and 1× retry in `jarvis_sendMessage` / `jarvis_createActorSession`. | — |
| `packages/core/src/extension.ts` | affected (outside Needs script) | Implementation target for moving `messageProvider.reload()` and `ahpClient?.publishToolsInUse()` into `ActorScanner`'s `onDidChange` callback (keeping `activity.refresh()` and `syncResourceCatalog()` on `onDidScan`). | — |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| Include `jarvis_createActorSession` in the 1× `rescan()`-and-retry on `unknown` | It shares the exact same `deps.scanner.resolveAddress(value, from)` lookup as `jarvis_sendMessage`, so an `actor.yaml` just added on disk is immediately usable across all three local message tools. | `64983010` |
| Move `messageProvider.reload()` and `publishToolsInUse()` to `onDidChange`; keep `activity.refresh()`, `syncResourceCatalog()`, and `onDidScanActors` on `onDidScan` | Both `activity.refresh()` and `syncResourceCatalog()` are already diff-gated in source, and keeping `syncResourceCatalog()` on `onDidScan` preserves `REQ_RES_INSTRUCTIONS` AC-3 when the Actor list is empty on activation or a catalog file is lost. `REQ_ENG_ACTORLIST` AC-6 and `DES_ENG_ACTORINDICATOR` require `onDidScanActors` after every completed scan for PIM mail/task indicators. | `8964ddfd` |
| Separate `rescan()` from internal `_startRescan()` in `ActorScanner` | `rescan()` clears `_fallbackScanDue = false`, while `_timerTick()` captures `shouldScan = this._fallbackScanDue`, always sets `_fallbackScanDue = true`, and invokes `_startRescan()` so a concurrent on-demand scan is not overwritten back to `true`. | `64983010` |
| Drop obsolete `REQ_CFG_SCANINTERVAL` AC-5 and set `implemented` | `packages/core` no longer calls `unregisterJob('Jarvis: Rescan')` anywhere (`api.unregisterJob` is a no-op and `heartbeat.yaml` is legacy and left unchanged since Heartbeats use Agent Host automations). Removing AC-5 and the matching stale passages in `DES_ACTOR_SCANNER` and `DES_DEV_ACTIVATION` aligns the spec with reality and unblocks `syspilot.needs-check`. | `21a165cc` |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| 1. Timer: `rescan()` calls `this._timer?.refresh()` and the interval keeps calling the scan directly, so a fallback scan runs only after one full interval without any scan. Probed: `refresh()` works on `setInterval` in Node and in Vitest fake timers. Changes Intent (3) and `REQ_CFG_SCANINTERVAL` AC-2, so it needs the User. | `_fallbackScanDue`, `_timerTick()`, the `_startRescan()` split; also the up to two intervals without a scan when a scan lands just after a tick. | reject | Changes the approved Intent (3) and Oracle wording, which specify the single boolean flag; the flag design is already minimal and deterministic. | `8964ddfd` |
| 2. Lookup: all three local tools `await scanner.rescan()` once before resolving, as `jarvis_listActors` does, instead of retrying on `unknown`. Costs one folder scan per call. Changes Intent (2) and the Oracle wording, so it needs the User. | The retry branch, the once-per-call state and the conditions of `REQ_COM_CAPABILITY` AC-15; also sends to an Actor already removed from disk but still cached. | reject | Changes the approved Intent (2) and Oracle wording, which specify a single rescan-and-retry on `unknown`; keeping the retry avoids unnecessary scans on the common cached path. | `8964ddfd` |
| 3. Listeners: move only `messageProvider.reload()` and `publishToolsInUse()` to `onDidChange`; keep `activity.refresh()` and `syncResourceCatalog()` on `onDidScan`. Both already notify or write only on a difference, so Intent (4) holds. As specified, an empty Actor list never fires `onDidChange`, so the catalog is neither synced on activation nor removed when resources are disabled (`REQ_RES_INSTRUCTIONS` AC-3), and a lost catalog file (re-created worktree) is no longer restored by a later scan. | Two of the four moves and the regression they cause. | accept | Verified in `actorActivity.ts` and `resourceStore.ts`: both are already diff-gated, and moving `syncResourceCatalog()` off `onDidScan` would regress `REQ_RES_INSTRUCTIONS` AC-3 when the Actor list is empty on activation or a catalog file is lost. Updated `DES_ACTOR_SCANNER`. | `8964ddfd` |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| `.github/`, `.gitignore`, `packages/`, `scripts/` | none | `git diff 9b7aa7a3..HEAD --stat -- .github .gitignore packages scripts` is empty. Planned edits touch only existing tracked files (`packages/core/src/engine/actors/actorScanner.ts`, `packages/core/src/engine/sessions/actorMessageTools.ts`, `packages/core/src/extension.ts`); no new tracked paths, packages, manifest entries, settings, workflows, or build steps. | — |
| Developer pin: `ActorMessageToolDeps['scanner']` | update test fakes | Adding `rescan` to `ActorMessageToolDeps['scanner']` in `packages/core/src/engine/sessions/actorMessageTools.ts` affects all 6 test files calling `createActorMessageTools(...)`: `src/tests/actor-message-tools.test.ts`, `src/tests/actor-worktrees.test.ts`, `src/tests/ahp-interface-surface.test.ts`, `src/tests/cross-workspace-messaging-system.test.ts`, `src/tests/cross-workspace-messaging.test.ts`, `src/tests/list-actors-include-yaml-requirements.test.ts`. | — |
| Developer pin: `ActorScanner` `onDidChange` | note wiring | `ActorScanner` currently exposes change notifications only via its constructor callback (`_onDidChange: () => void`), not a `vscode.Event<void>` (unlike `onDidScan`). Moving `messageProvider.reload()` and `ahpClient?.publishToolsInUse()` onto `onDidChange` in `packages/core/src/extension.ts` either adds an event emitter or wires them inside the constructor callback (note `ahpClient` is created after `actorScanner`). | — |
| Worktree hygiene | note only | Pre-existing untracked `testdata/.jarvis/actors/Jarvis/` in `Crew1` was left untouched. | — |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `sphinx-build -b html -W docs docs/_build/html` | Passed (0 warnings, schema validation passed). | `64983010` |
| Architect | `npx vitest run src/tests/settle-draft-specifications.test.ts src/tests/docs-workflow.test.ts` | Passed (2/2 files, 17/17 tests). | `64983010` |
| Architect | `sphinx-build -b html -W docs docs/_build/html` (post-Design Review) | Passed (0 warnings, schema validation passed). | `8964ddfd` |
| Admin | `npm run lint` (`eslint --max-warnings=0`) | Passed (exit 0). | `ef5c56ff` |
| Admin | `python -m sphinx -b html docs $tmp -W --keep-going -E -q` | Passed (`SPHINX_EXIT=0`, temp output deleted). | `ef5c56ff` |
| Developer | `npm run build`; `npm run lint`; `npx tsc -p packages/core --noEmit`; `npx vitest run` (full suite) | Build, lint and type-check passed. Full suite ran twice with 5 and 3 failures (5 s timeouts under load in `pim-calendar-acceptance`, `pim-task-lists`, `gitignore-manager`, `kanban-write-handlers`); those four files alone passed 133, 1 skipped with `--testTimeout 60000`. No live Extension Host run. | `464b1c25` |
| Developer | `syspilot.needs-check --mode verification-only`, clean detached worktree of `b25526ac` against merge base `2253b63c` | Failed (exit 1): one finding, `REQ_CFG_SCANINTERVAL: status-mismatch`; see Findings. | `b25526ac` |
| Architect | `sphinx-build -b html -W docs docs/_build/html` (post-AC-5 cleanup) | Passed (0 warnings, schema validation passed). | `21a165cc` |
| Architect | `sphinx-build -b html -W docs docs/_build/html`; `syspilot.needs-check --mode verification-only` | Passed (exit 0, 0 warnings). | `d12236c2` |
| Architect | `sphinx-build -b html -W docs docs/_build/html` (post-Quality round 1) | Passed (exit 0, 0 warnings). | `c86aef36` |
| Technical Writer | grep `scanInterval\|rescan` over README, CONTRIBUTING, user guides, core README | No wording needs change; docs untouched, no build needed. | — |
| Tester | `npm run compile:packages`; `node packages/pim/webview-build.js`; `npm run lint`; `npx tsc -p packages/core --noEmit` | Passed (exit 0; 0 errors, 0 warnings). | `c8367259` |
| Tester | `python -m sphinx -b html docs $tmp -W --keep-going -E -q` | Passed (`SPHINX_EXIT=0`, temp output deleted). | `c8367259` |
| Tester | `syspilot.needs-check --contract docs/changes/on-demand-actor-rescan.md --base 2253b63c --mode verification-only` (clean detached worktree of `c8367259`) | Passed (`NEEDS_EXIT=0`). | `c8367259` |
| Tester | `npx vitest run --testTimeout=120000 --maxWorkers=2`; rerun `npx vitest run src/tests/kanban-write-handlers.test.ts` | Full suite: 135/136 files passed (`2301 passed, 3 skipped, 1 failed`, `191.05s`); lone failure was `kanban-write-handlers.test.ts` T-9 (known Windows load flake). Rerun passed (`27 passed, 1 skipped`, `830ms`). | `c8367259` |
| Tester | Code/spec walkthrough (`actorScanner.ts`, `actorMessageTools.ts`, `extension.ts`, `spec_actor.rst`, `spec_com.rst`, `spec_dev.rst`, `req_cfg.rst`, `req_com.rst`) | Confirmed `_fallbackScanDue` flag lifecycle (including on-demand `rescan()` joining an in-flight timer scan), 1× per-call `localLookup()` across `jarvis_sendMessage` / `jarvis_createActorSession`, `jarvis_listActors` rescan after arg validation, `messageProvider.reload()` + `publishToolsInUse()` on `onDidChange` with `activity.refresh()` + `syncResourceCatalog()` kept on `onDidScan`, and zero `unregisterJob('Jarvis: Rescan')` callers in `packages/core/src`. No live EDH run. | `c8367259` |
| Quality | Fresh strict Sphinx build; Trace (`direction=both`, `depth=2`) and same-document MECE for `DES_ACTOR_SCANNER`, `DES_DEV_ACTIVATION`, `DES_COM_TOOLS`, `REQ_COM_CAPABILITY`, `REQ_CFG_SCANINTERVAL`, `DES_ENG_ACTORINDICATOR`, `REQ_ENG_ACTORLIST`, and `REQ_EXP_REACTIVECACHE`; reproduced all four recorded Impact queries | Strict build passed. Analyzers reported no structural findings; semantic review of the full direct neighborhoods and peer sets found one stale `DES_DEV_ACTIVATION` boot-sequence summary (round 1 finding). The broad depth-2 neighborhoods remain limited by `semantic-content-review-required`; Quality performed that judgment rather than treating clean graph output as proof. | `35ba6c3e` |
| Quality | `npx vitest run src/tests/actorScanner.test.ts src/tests/actor-message-tools.test.ts --testTimeout=120000 --maxWorkers=2`; `npx tsc -p packages/core --noEmit`; `npm run lint` | Passed: 2/2 files, 41/41 tests; type-check exit 0; lint exit 0 with 0 warnings. Source review confirmed invalid and ambiguous local addresses do not rescan, each send call shares at most one retry scan, list validation precedes its scan, timer/on-demand overlap preserves the skip flag, and unchanged Actor lists do not invoke the callback that reloads Messages or republishes tools. | `35ba6c3e` |
| Quality | `python -m sphinx -b html docs docs/_build/html -W --keep-going -E -q`; shared `syspilot.needs-check --contract docs/changes/on-demand-actor-rescan.md --base 2253b63c --mode after-validation` on exact committed revision; `git diff 35ba6c3e..ca63385f -- packages src` | Passed: strict Sphinx exit 0; Needs gate exit 0; implementation/test delta empty, so the focused round-1 behavior checks remain valid after the architecture-only correction. | `ca63385f` |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 0 | major | Architecture & Specification | Architect | Needs check fails (`REQ_CFG_SCANINTERVAL: status-mismatch`): the requirement changed on this branch but stays `approved`. AC-2 is delivered; no code fulfils AC-5 (on heartbeat start remove a legacy `Jarvis: Rescan` job), and `heartbeat.yaml` is a legacy file that is left unchanged since Heartbeats use automations. AC-5 is also named in `DES_ACTOR_SCANNER` and `spec_dev.rst` (`unregisterJob`). Resolved at `21a165cc`: dropped AC-5 and stale `unregisterJob('Jarvis: Rescan')` passages in `DES_ACTOR_SCANNER` and `DES_DEV_ACTIVATION`; set `REQ_CFG_SCANINTERVAL` to `implemented`. | `21a165cc` |
| 1 | minor | Architecture & Specification | Architect | `DES_DEV_ACTIVATION` boot step 2 still shows `new ActorScanner(configPaths.getActorsDir, () => actorTreeProvider.refresh())`, but `extension.ts` now also runs `messageProvider.reload()` and `ahpClient?.publishToolsInUse()` in that change callback. Simplest fix: make the boot summary name those change-only listeners (or defer callback detail to `DES_ACTOR_SCANNER`) so the implemented design no longer contradicts its own activation summary. Resolved at `c86aef36`. | `c86aef36` |
| 2 | approval | All Quality-owned Goals | — | `proceed`: the corrected activation design matches the implementation; focused behavior checks, lint, type-check, strict Sphinx, Trace/MECE semantic review, reproduced Impact queries, full-suite Acceptance Testing, and the exact-revision after-validation Needs gate support integration. User Documentation and User Validation remain reasoned `n/a` as recorded. | `ca63385f` |
