# Change Contract: actor-tree-cleanup-touched-and-agent

**Status:** active<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-12-22<br>
**Assigned crew:** Crew2<br>
**Branch:** feature/actor-tree-cleanup-touched-and-agent<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-22T08:36Z | Project Manager | Architect | User approved `Intent & Release` (`checked @ cd6e7459`) in `unattended` mode. Next: Architecture & Specification (verify `resolveAgentFile` / `jarvisActorFileCategory:agent` / `groupRecentFilesFlat` and all 4 `recentFiles*` settings via Impact). |
| 2026-12-22T09:50Z | Architect | Developer | Architecture & Specification `done @ 9007ba34`: eight Needs set `approved`, one journey changed; `resolveAgentFile` removed (DDR). Next: Implementation. |
| 2026-12-22T10:00Z | Developer | Tester | Implementation `done @ a4f62d4c`: today + uncapped Older nodes (calendar, collapsed), no Agent/Touched node, four settings and `resolveAgentFile` removed, eight Needs `implemented`. Next: Acceptance Testing. |
| 2026-12-22T08:53Z | Tester | Technical Writer | Acceptance Testing `done @ b31adef8`: strengthened `actor-recent-files.test.ts` (singular `1 day`, descending 29-day `Older`, same-day dedup tooltip, context-folder file visibility, retired manifest/export absence); lint, build, and full Vitest (130 files, 2167 passed, 3 skipped) pass. Repo-wide grep clean in `packages/`, `src/tests/`, `test-environments/`. Next: User Documentation (then Infrastructure Impact / Quality). |
| 2026-12-22T08:57Z | Technical Writer | Admin | User Documentation `done @ 6c8967ae`: updated `docs/user guides/core.md`, `docs/user guides/getting-started.md`, and `packages/core/README.md` for two-node collapsed calendar recent files, `Agent`/`Touched` removal, and removal of all four `jarvis.actors.recentFiles*` settings (root `README.md` and `DOC_CORE` verified unchanged). Next: Infrastructure Impact. |
| 2026-12-22T09:05Z | Admin | Quality | Infrastructure Impact `done @ e7c2024c`: verdict `none` (empty infra diff, manifest only loses the four settings, no script or sandbox guest writes a removed key); lint, compile, 6 suites (52 tests), strict Sphinx, `vsce package` core (63 files) and Needs gate exit 0; repaired two 3-column table separators. Next: Quality review of all Goals. |
| 2026-12-22T09:03Z | Quality | Architect | Round 1 blocked (F1–F3). Reconcile Impact and the earlier-day boundary, then route to Developer and Tester before returning to Quality. |
| 2026-12-22T10:15Z | Architect | Developer | Architecture & Specification `done @ 4bb3d8d0`: F1 Impact scope clarified (depth-two query exploratory); F2 spec/story/REQ now drop future-dated days and keep Older to earlier days. Next: Developer implements the future-day filter and test, then Tester F3. |
| 2026-12-22T10:20Z | Developer | Tester | F2 implemented `done @ 5c822a00`: `groupRecentFilesByDay` drops days after the local day of `nowMs`; future-only fixture test added; gate green (130 files). Next: F3 live identity journey, then Quality. |
| 2026-12-22T09:09Z | Tester | Quality | Round 1 F2 verified & F3 resolved by PM waiver Option (a); `Implementation` Goal updated to `done @ 5c822a00` (per Developer), `Acceptance Testing` `done @ 17a459f4` (added provider-level future-day omission and `jarvis.openActorSession` click-command checks; lint, build, and full Vitest 130/130 files, 2169 passed, 3 skipped pass). Live EDH identity journey deferred to pre-`v0.45.0-pre` Release User Validation. Next: Quality Round 2 review. |
| 2026-12-22T09:12Z | Quality | Architect | Round 2: F1-F3 addressed, with EDH still not run per the recorded PM deferral. Reopened Architecture for F4; reconcile the child order in the changed Needs without moving existing tree nodes. |
| 2026-12-22T10:30Z | Architect | Quality | F4 resolved @ `25dffe39`: one placement rule (Context, Automations, add-on folders, then Today, Older); story drops adjacency; `REQ_ENG_ACTORCHILDREN`/`SPEC_ENG_ACTORCHILDREN` recorded as unchanged peers. Architecture & Specification `done @ 25dffe39`; no code change needed. |
| 2026-12-22T10:40Z | Architect | Quality | Round 3 F4 resolved @ `3f15af98`: SPEC_ACTOR_FILES description and SPEC_ACTOR_RECENTFILES AC-5 refer to AC-1 order; Impact count corrected to 20. Architecture & Specification `done @ 3f15af98`. |
| 2026-12-22T09:15Z | Quality | Architect | Round 3: F4 remains open because the Actor File Children description still contradicts its updated AC-1. Refer to AC-1 from that description and the recent-files criteria; no product change is needed. |
| 2026-12-22T09:18Z | Quality | Project Manager | Round 4: proceed to Integration & Closure. F1–F4 dispositioned and all five Quality-checked Goals verified. Carry the deferred live identity check into pre-`v0.45.0-pre` Release User Validation. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew2` | Project Manager | held |
| `development` | Project Manager | not held |

## Intent

**User story:** As a Jarvis user browsing the Actors tree, I want each Actor's child list to stay calm and uncluttered — showing only today's date (`YYYY-MM-DD` `Today · x files`) and `Older` (`n days`, containing all earlier days from history, no configuration needed), both collapsed with the `calendar` icon, instead of the flat `Touched` row, 5 direct day rows, and 4 settings, and without the rarely used `Agent` folder — so `Context`, tasks, automations, and recent files are immediately scannable (K170).<br>
**Scope:** Included (K170): `packages/core` — (1) in `src/engine/actors/actorTreeProvider.ts` (and `src/engine/ahp/recentFiles.ts`), remove the flat `Touched` node (`actorRecentTouched`, `groupRecentFilesFlat` if unused elsewhere) and `RECENT_DAYS_DIRECT_LIMIT` so each Actor shows at most two recent-file nodes, both **`Collapsed`** with **`ThemeIcon('calendar')`**: today's date node (`YYYY-MM-DD`, description `Today · x files`, shown only when today has at least one touched file) and **`Older`** (description `n days`, containing all earlier days descending from the Actor's chat history without any day cap); (2) remove **all 4** `jarvis.actors.recentFiles*` settings from `packages/core/package.json` and `extension.ts`/deps (`recentFilesDays`, `recentFilesShowTouched`, `recentFilesShowByDate`, `recentFilesHideContext`), always showing all touched files (one entry per file per day, not per touch — including context files); (3) remove the `Agent` category node (`category: 'agent'`) from `_actorChildren` in `actorTreeProvider.ts` (keeping `resolveAgentFile` / any non-tree uses intact if referenced elsewhere — Architect to verify via Impact, and check any context menu / `when` clause referencing `jarvisActorFileCategory:agent`); (4) repo-wide `git grep` for all 4 removed settings, `actorRecentTouched`, and `jarvisActorRecentTouched` (incl. `test-environments/`, docs, READMEs, and tests); matching specs (`docs/`), user docs (`docs/user guides/core.md`, `packages/core/README.md`, root `README.md`), and updated/new unit & acceptance tests. Excluded: `packages/pim`, `packages/kanban`, `Context` folder behavior, or changing Actor agent resolution outside the tree.<br>
**Observable outcome:** Under an Actor node, the `Agent` folder and the flat `Touched` node no longer appear, and recent files appear as at most two collapsed nodes, both with the `calendar` icon: today's date (`YYYY-MM-DD`, `Today · x files`, only when today has files) and `Older` (`n days`, expanding to every earlier day descending with no day cap). None of the 4 `jarvis.actors.recentFiles*` settings remain in manifest, code, tests, scripts, or docs. All existing `Context`, automation, and add-on child nodes (`Tasks`, etc.) remain unchanged. Strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `npm run build`, `scripts/check_contract_needs.py` (exit 0 with `User Validation: n/a`), and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ cd6e7459 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 1c542e88 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 1c542e88 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 1c542e88 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ 1c542e88 |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 1c542e88 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | open |

## Records

### Impact

Impact query: `get_need_links.py <id> --flat --depth 1 --direction both` on a fresh docs build for `REQ_ACTOR_FILES_TREE` (built first), then depth 1 for `REQ_ACTOR_FILES_TREE`, `SPEC_ACTOR_FILES`, `REQ_ACTOR_RECENTFILES` and `SPEC_ACTOR_RECENTFILES` (`--no-build`); the union of 20 IDs is the authoritative scope and is dispositioned below, plus artifacts found by repository search. An earlier depth-two query on `REQ_ACTOR_FILES_TREE` was exploratory only (it reached 87 further IDs through shared hubs such as `REQ_ACTOR_TREE`); it is not the declared scope and none of those IDs is affected.

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `US_ACTOR_FILES_TREE`, `REQ_ACTOR_FILES_TREE`, `SPEC_ACTOR_FILES` | changed (approved) | The Agent category is gone: Actor children are Context, then the recent-file nodes; `jarvisActorFileCategory:agent`, the Agent expansion and `resolveAgentFile` leave the tree and the file module. | 9007ba34 |
| `US_ACTOR_RECENTFILES`, `REQ_ACTOR_RECENTFILES`, `SPEC_ACTOR_RECENTFILES` | changed (approved) | Flat Touched node, five direct day rows, day window and context-hide filter removed; today node plus one uncapped Older node, both collapsed with the calendar icon; no settings. | 9007ba34 |
| `REQ_CFG_GROUPS`, `SPEC_CFG_MANIFEST` | changed (approved) | The four recent-files settings leave the Actors group and the manifest example. | 9007ba34 |
| `SPEC_ACTOR_CONTEXTMENU`, `REQ_ACTOR_TREE`, `SPEC_ACTOR_TREE`, `REQ_ACTOR_AUTOMATIONS`, `SPEC_ACTOR_AUTOMATIONS`, `REQ_COM_CLIENT`, `SPEC_COM_CLIENTMODULE` | unchanged | Only the recent-file leaf menu (`jarvisActorRecentFile`), tree ordering rules, and the read-only history read are involved; none of them names the removed nodes or settings. | 9007ba34 |
| `REQ_ENG_ACTORCHILDREN`, `SPEC_ENG_ACTORCHILDREN` | unchanged (directly identified peers, outside the query) | Add-on child folders such as Tasks keep their place before the recent-file nodes; Quality F4. | 25dffe39 |
| `REQ_ACTOR_AGENT_DISCOVERY`, `SPEC_ACTOR_AGENT_DISCOVERY`, `REQ_ACTOR_WHOAMI` | unchanged | Discovery, the no-cache rule and agent identity stay; only the tree stops listing the agent file. | 9007ba34 |
| `REQ_MSG_EDITORPLACEMENT`, `SPEC_MSG_EDITORPLACEMENT`, `SPEC_REC_BUTTON`, `US_ACTOR_TREE`, `US_ACTOR_ACTORS`, `US_ACTOR_WHOAMI`, `US_AUT_HEARTBEAT`, `US_COM_NAME`, `US_EXP_SIDEBAR`, `US_MSG_EDITORPLACEMENT`, `US_MSG_REMINDERS`, `US_REC_TRANSCRIPT` | unchanged | Context-file opening and transcript placement are untouched; the Agent child was the only removed file child. | 9007ba34 |
| `DOC_CORE` | unchanged (content: Technical Writer) | Include list is unchanged; `docs/user guides/core.md` text and the settings table need the update. | 9007ba34 |
| `AC_ACTOR_FILES_JOURNEY` | changed | Step 2 now checks that the Actor has no Agent child and that clicking the node opens its chat in the Actor's own agent. | 9007ba34 |
| `docs/user guides/core.md`, `docs/user guides/getting-started.md`, `packages/core/README.md`, root `README.md` | to update (Technical Writer) | Describe Agent node, Touched, five direct days, and the four settings; the two 0.32.0 migration notes name Touched and per-day nodes. | 9007ba34 |
| `packages/core/src/engine/actors/actorTreeProvider.ts`, `packages/core/src/engine/ahp/recentFiles.ts`, `packages/core/src/engine/actors/actorFiles.ts`, `packages/core/src/extension.ts`, `packages/core/package.json` | to change (Developer) | Remove the Touched node and its interface, the direct-day cap, the settings reads and deps, the Agent category and `resolveAgentFile`, and the four manifest entries; show Today and Older collapsed with the calendar icon. | 9007ba34 |
| `src/tests/actor-recent-files.test.ts`, `src/tests/agentdiscovery-refresh.test.ts`, `src/tests/kanban-actor-menu-when.test.ts` | to change (Developer, Tester) | Pins on Touched, the settings toggles and the Agent context value; the discovery no-cache test calls `discoverAgentModes` directly once `resolveAgentFile` is gone; add cases for Older with more than five days and for context files now shown. | 9007ba34 |
| `src/tests` and `test-environments` search for the four setting names, the Touched node kind and its context value | clean except the tests above | `git grep` finds no further use in scripts, `test-environments`, menus or other packages; `docs/releasenotes.md` keeps its historical line. | 9007ba34 |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| `resolveAgentFile` is removed, not kept; the discovery no-cache test moves to `discoverAgentModes`. | The tree was its only production caller; keeping it would leave dead code. Agent discovery and agent resolution for chats (`actorAgent.ts`) are untouched, so the Intent's exclusion holds. Reversible: re-add the function if a caller appears. | 9007ba34 |
| The Older node uses the `calendar` icon and its day children are plain collapsed day nodes (`N file(s)`, no Today marker). | Intent: both top nodes use the calendar icon; child days already use it. | 9007ba34 |
| Days dated after today are dropped from the view (history untouched); today is never under Older. | Quality F2: keeps the Older boundary at earlier days only, so a clock change cannot misplace a day. | 4bb3d8d0 |
| Context files appear in recent-file nodes; one entry per file per day. | Intent: always show all touched files; the context-hide setting is removed. | 9007ba34 |
| Removed settings are not migrated; users' old keys become unknown keys. | Settings only toggled or narrowed the view; there is no data to carry over. | 9007ba34 |
| No new acceptance journey for recent files; the unit tests and `AC_ACTOR_FILES_JOURNEY` carry the check. | Recent files had none before; `User Validation` is `n/a` in `unattended` mode. | 9007ba34 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| `.github`, `.gitignore`, `scripts`, `test-environments`, `.vscode`, `docs/conf.py`, `docs/requirements.txt` | none | Empty `git diff 734de1ff HEAD --stat` over these paths: no new tracked path, package, build or workflow step. No new files, so no `git check-ignore` risk. | c15b9a8c |
| `packages/core/package.json` manifest | none | Only the four `jarvis.actors.recentFiles*` settings leave `contributes.configuration`; no command, menu, tool or `when` is added. `manifest-invariant` and `ahp-interface-surface` pass; `vsce package` for core succeeds (63 files). | c15b9a8c |
| Scripts and `test-environments` writing removed settings | none | `git grep` of the four settings, `actorRecentTouched`, `jarvisActorRecentTouched`, `groupRecentFilesFlat`, `resolveAgentFile`, `jarvisActorFileCategory:agent` and `RECENT_DAYS_DIRECT_LIMIT` finds only the negative pins in `src/tests/actor-recent-files.test.ts` and the removal notes in `docs/design/spec_actor.rst`; no script or sandbox guest writes a removed key. | c15b9a8c |
| `.github/instructions/` project-owned files | none | No claim about the Agent node, Touched or the recent-file settings. | c15b9a8c |


### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `npx vitest run` on `acceptance-criteria-format`, `user-story-personas-and-acs`, `settle-draft-specifications`, `purge-deprecated-and-stale-specs` | 4 files, 38 tests pass | 9007ba34 |
| Architect | `cd docs; .\build.ps1` (strict Sphinx) | build succeeded, all graph checks passed | 9007ba34 |
| Developer | `npm run lint`, `npm run build`, strict Sphinx, `npx vitest run src/tests` (130 files), `check_contract_needs.py` | lint/build/Sphinx clean; Vitest all pass; Needs gate exit 0 | a4f62d4c |
| Tester | `git grep -n -E` for retired settings/identifiers (`recentFilesDays`, `recentFilesShowTouched`, `recentFilesShowByDate`, `recentFilesHideContext`, `actorRecentTouched`, `jarvisActorRecentTouched`, `groupRecentFilesFlat`, `resolveAgentFile`, `jarvisActorFileCategory:agent`, `RECENT_DAYS_DIRECT_LIMIT`) | 0 matches in `packages/` code/manifest, `src/tests/`, `test-environments/`; remaining active user-doc hits (`docs/user guides/core.md`, `packages/core/README.md`) routed to Technical Writer | b31adef8 |
| Tester | `npx vitest run src/tests/actor-recent-files.test.ts src/tests/agentdiscovery-refresh.test.ts src/tests/kanban-actor-menu-when.test.ts` | 3 files, 27 tests pass (after fixing `contributes.configuration` array scan in new manifest test) | b31adef8 |
| Tester | `npm run lint && npm run build && npx vitest run src/tests --testTimeout=60000` | lint 0 errors/0 warnings; build exit 0; Vitest 130/130 files, 2167 passed, 3 skipped (83.47s); live UI walkthrough in `docs/acceptance/ac_actor_identity.rst` not run (no EDH host in unattended mode) | b31adef8 |
| Technical Writer | `git grep` for retired settings/identifiers in `docs/user guides/`, `docs/userdocs/`, `packages/`, `README.md`; `.\docs\build.ps1 -Clean`; strict Sphinx (`-W --keep-going -E`); `python scripts/check_contract_needs.py --contract docs/changes/actor-tree-cleanup-touched-and-agent.md` | 0 matches; `build.ps1` and strict Sphinx exit 0 (0 warnings, `doc_lacks_includes: passed`); Needs gate exit 0; `DOC_CORE` `includes` verified | 6c8967ae |
| Admin | `git diff 734de1ff HEAD --stat` over `.github .gitignore scripts test-environments .vscode docs/conf.py docs/requirements.txt`; repo-wide `git grep` for the removed settings and identifiers | Empty diff; only the intended negative pins and spec removal notes remain | c15b9a8c |
| Admin | `npm run lint`; `npm run compile:packages`; `npx vitest run` on `actor-recent-files`, `agentdiscovery-refresh`, `kanban-actor-menu-when`, `purge-deprecated-and-stale-specs`, `manifest-invariant`, `ahp-interface-surface` | lint 0 warnings; compile exit 0; 6 files, 52 tests pass | c15b9a8c |
| Admin | `python -m sphinx -b html docs <tmp> -W --keep-going -E`; `npx vsce package --no-dependencies` in `packages/core`; `python scripts/check_contract_needs.py --contract docs/changes/actor-tree-cleanup-touched-and-agent.md --base 734de1ff` | Sphinx build succeeded; VSIX packaged (63 files, deleted afterwards); Needs gate exit 0 | c15b9a8c |
| Quality | `python scripts/check_contract_needs.py --contract docs/changes/actor-tree-cleanup-touched-and-agent.md --base development`; clean `python -m sphinx -q -b html -W --keep-going -E docs <tmp>`; replayed the recorded Impact roots and depths with `get_need_links.py --flat --direction both` against the fresh export | Needs gate and strict Sphinx passed; 119 distinct query results, 87 without dispositions (for example `MOD_ACTOR`, `REQ_ACTOR_CONTEXTACTIONS`, and `SPEC_ACTOR_WHOAMI`). Depth-one queries alone yield 20 IDs, all dispositioned. Full MECE/Trace review deferred until the Impact inventory is reconciled. | a8c9e651 |
| Quality | Called the compiled `groupRecentFilesByDay` with one existing-file entry dated Dec 23 and a local clock set to Dec 22, then applied the provider's `!day.isToday` partition | Failed: the partition contains Dec 23, so the provider would show a one-day Older node even though there were no earlier days. This was a targeted boundary probe, not a live walkthrough. | a8c9e651 |
| Tester | Round 1 F2 & F3 re-verification: `npx vitest run src/tests/actor-recent-files.test.ts src/tests/actorAgent.test.ts src/tests/actorRuntime.test.ts`; added provider-level future-day omission (future-only and today+future) and `jarvis.openActorSession` click-command check with `Context`-only children; `npm run lint && npm run build && npx vitest run src/tests --testTimeout=60000` | Targeted 3/3 files, 47 passed; lint 0 errors/0 warnings; build exit 0; full Vitest 130/130 files, 2169 passed, 3 skipped (79.81s). PM approved Option (a) for F3: live EDH run of `docs/acceptance/ac_actor_identity.rst` step 2 waived inside K170 (`unattended` mode) and deferred to pre-`v0.45.0-pre` Release User Validation. | 17a459f4 |
| Quality | Strict Sphinx from scratch; four declared depth-one Impact queries; MECE `same-document` and Trace `both`, depth 1, for 33 dispositioned Needs, from the changed Needs through the documented unchanged peers | Strict Sphinx passed; 20 query results, all dispositioned (correct the stated 21). No structural findings; `DOC_CORE` and `US_EXP_SIDEBAR` have no same-document peers, and the analyzers do not verify prose or behavior. Semantic comparison of the changed child-order clauses, automation and add-on peers, and `_actorChildren` found F4. | 60812ee8 |
| Quality | `python scripts/check_contract_needs.py --contract docs/changes/actor-tree-cleanup-touched-and-agent.md --base development`; `npx --no-install vitest run src/tests/actor-recent-files.test.ts src/tests/actorAgent.test.ts src/tests/actorRuntime.test.ts` | Needs gate passed; 3 files, 48 tests passed, including provider-level future-date exclusion. Live EDH identity not run; the PM deferral is not live evidence. | 60812ee8 |
| Quality | Fresh strict Sphinx and four depth-one Impact queries; MECE `same-document` and Trace `both`, depth 1, for the five Needs touched by F4 and the two add-on peers; committed Needs gate and diff against Tester evidence for product code, tests, and journey | Sphinx and Needs gate passed; 20 query results, all dispositioned; no structural graph findings across seven reviewed Needs. The runtime evidence still applies (empty product/test/journey diff), but the semantic wording check found the remaining F4 contradiction. Live EDH not run. | 9e3529a8 |
| Quality | Fresh `python -m sphinx -q -b html -W --keep-going -E docs <tmp>`; replayed all four declared Impact queries; MECE `same-document` and Trace `both`, depth 1 on `SPEC_ACTOR_FILES` and `SPEC_ACTOR_RECENTFILES`; committed Needs gate; `git diff --exit-code 17a459f4 1c542e88 -- packages src docs/acceptance` | Passed: 20/20 Impact dispositions, no structural findings for either wording update, and the shared order agrees with the production provider and add-on requirements. Empty product/test/journey diff preserves the prior automated evidence. Live EDH not run. | 1c542e88 |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 — F1 | major | Architecture & Specification | Architect | The recorded depth-two query leaves 87 IDs without dispositions. The simplest fix is to explain and record the depth-two query as exploratory if the authoritative depth-one scope is sufficient; otherwise disposition every result in the declared scope. This changes review evidence, not the UI or stored history. | a8c9e651 |
| 1 — F2 | major | Architecture & Specification / Implementation | Architect, then Developer | `REQ_ACTOR_RECENTFILES` AC-3b limits Older to earlier local days; `SPEC_ACTOR_RECENTFILES` and `_recentNodes` route all non-today groups there. Also, `US_ACTOR_RECENTFILES` AC-2 literally promises every day under Older, including today. Follow coding guideline 1: align the story and spec with the earlier-day boundary, filter out future dates from the view without changing history, and cover a future-only fixture. | a8c9e651 |
| 1 — F3 | major | Acceptance Testing | Tester | The changed live identity journey was not run. The suite does not establish that an existing Actor opens its own agent after its tree entry loses the Agent child. Run the existing journey in EDH or obtain an explicit Acceptance Testing scope decision from PM/User; the User Validation waiver does not establish this evidence. No new journey or product change is needed for this finding. PM decision (2026-12-22): Option (a) approved — waive live EDH run of step 2 in `docs/acceptance/ac_actor_identity.rst` inside K170 (`unattended` mode), defer to pre-`v0.45.0-pre` Release User Validation, and accept automated proof (`17a459f4`, `actorAgent.test.ts`, full suite). | a8c9e651 |
| 2 — F4 | major | Architecture & Specification | Architect | `US_ACTOR_RECENTFILES` AC-1 promises direct adjacency to Context; `REQ_ACTOR_FILES_TREE` AC-2 allows Automations but omits contributed children from its ordered list, and `REQ_ACTOR_RECENTFILES` repeats the adjacency. The provider preserves Context, optional Automations, contributed folders (such as Tasks), then recent files. Follow coding guidelines 1 and 3: remove the adjacency claim from the story and make the requirement/specification reference one rule that preserves the existing placements and the Today-before-Older sequence. Record the add-on child requirement as a directly identified unchanged peer. No UI move or stored-data change is needed. | 60812ee8 |
| 3 — F4 | major | Architecture & Specification | Architect | The story and requirement now agree with the code, and `SPEC_ACTOR_FILES` AC-1 is correct. Its Description still says Context is "followed directly by recent-file nodes," contradicting AC-1. Use AC-1 as the placement rule and refer to it from the Description and `SPEC_ACTOR_RECENTFILES` AC-5, which still names Context and Automations but omits add-on children. This changes neither UI ordering nor history. Also correct the Impact count from 21 to 20; all 20 already have dispositions. | 9e3529a8 |
| 4 | — | Final approval | Quality | Proceed. F1: 20/20 declared results dispositioned. F2: future dates excluded. F3: automated evidence accepted within the recorded PM waiver; **USER REVIEW REQUIRED** at pre-`v0.45.0-pre` Release User Validation: run the existing-Actor live EDH identity check, which was not run for K170. F4: the description and criterion now reference the same child order, matching the provider. | 1c542e88 |
