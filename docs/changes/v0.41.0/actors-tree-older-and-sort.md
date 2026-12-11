# Change Contract: actors-tree-older-and-sort

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** none<br>
**Assigned crew:** Crew2<br>
**Current blocker:** none<br>
**Created:** 2026-12-11<br>
- **Operation Mode**: **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-11 | 12:27 | Project Manager@ | Architect@Crew2 | User approved Contract release (2026-12-11 12:27 CET); handed over for Product Specification (K102+K103). |
| 2026-12-11 | 12:32 | Architect@Crew2 | Admin@Crew2 | Completed Product Specification across 8 Needs (`US_ACTOR_TREE`, `US_ACTOR_RECENTFILES`, `REQ_ACTOR_TREE`, `REQ_ACTOR_FILES_TREE`, `REQ_ACTOR_RECENTFILES`, `SPEC_ACTOR_TREE`, `SPEC_ACTOR_RECENTFILES`, `SPEC_COM_STATE`); strict Sphinx (`-W --keep-going -E -q`) exit 0 and 3 spec lint suites (24/24) pass. Handing over for Infrastructure impact confirmation. |
| 2026-12-11 | 12:36 | Admin@Crew2 | Developer@Crew2 | Completed Infrastructure impact: added `ThemeIcon.File` and `ThemeIcon.Folder` to `src/tests/__mocks__/vscode.ts` so `actorRecentOlder` (`vscode.ThemeIcon.Folder` in `SPEC_ACTOR_RECENTFILES`) resolves under Vitest; confirmed no build, `.vscodeignore`, `.gitignore`, `WORKSPACE_PATHS`, or CI workflow changes are needed, and flagged Quality's 6-VSIX check. |
| 2026-12-11 | 12:41 | Developer@Crew2 | Technical Writer@Crew2 | Implemented the five-direct-day `Older` group and the persisted three-mode Actor sort cycle with `SessionSummary.modifiedAt` tie-breaking. Focused 45/45, full 1,315/1,315 (3 skipped), strict specs 24/24, packages/ESLint, and six VSIX pass; handing over for user-facing documentation. |
| 2026-12-11 | 12:42 | Technical Writer@Crew2 | Tester@Crew2 | Updated `README.md`, `packages/core/README.md`, `docs/user guides/core.md`, and `docs/user guides/pim.md` for the 5-day direct cap + collapsed `Older` node and the persisted 3-mode Actor sort cycle (`dc3ac55a`); `docs/build.ps1 -Clean` passed. Handing over for test design. |
| 2026-12-11 | 12:44 | Tester@Crew2 | Quality@Crew2 | Completed Test Design for the 5/6-day `Older` boundary, recent-day ordering/state, three-mode cycle/persistence/migration, `modifiedAt` tie-breaking, command/menu semantics, and EDH reload journey. Focused suite passes 46/46. |
| 2026-12-11 | 12:49 | Quality@Crew2 | Architect@Crew2 | Confirmed 46 focused tests, strict docs and compilation. Returned the Contract with three Needs status failures, two added lint warnings and a missing reproducible User-validation setup. |
| 2026-12-11 | 12:51 | Architect@Crew2 | Developer@Crew2 | Resolved F1: updated `:status:` of `US_ACTOR_RECENTFILES`, `REQ_ACTOR_RECENTFILES`, and `SPEC_ACTOR_RECENTFILES` from `approved` to `implemented`; strict Sphinx (exit 0) and 3 spec lint suites (24/24) pass. Handing over to Developer@Crew2 for F2. |
| 2026-12-11 | 12:54 | Developer@Crew2 | Tester@Crew2 | Resolved F2 with a typed `ActorTreeScanner` seam: the Older boundary fixtures preserve their assertions; recent-files ESLint drops from 6 warnings at `f3a7b0c8` to 3, with 13/13 focused tests and package compile passing. F1 now has no AC-3 violations (only expected User AC-4 citations remain); handing over F3. |
| 2026-12-11 | 12:56 | Tester@Crew2 | Quality@Crew2 | Supplied runnable isolated fixture commands for 5/6/7 active-day buckets and separate synthetic sort migration; documented native EDH rendering/persistence separately. Boundary fixture 3/3 and migration 1/1 pass; handing F3 back for confirmation. |
| 2026-12-11 | 13:00 | Quality@Crew2 | Tester@Crew2 | Verified F1/F2, 5/6/7-day fixtures, synthetic migration, full suite and six VSIXs. The named launch configuration is unavailable in the test workspace; the live validation procedure still needs a runnable setup. Inherited lint warnings go to the Project Manager for disposition. |
| 2026-12-11 | 13:02 | Tester@Crew2 | Quality@Crew2 | Corrected the live procedure: launch `Run Core` from the checkout root, switch that same Extension Development Host to `testdata/test.code-workspace`, establish a known sort mode, and either observe a same-tier recency tie with real chat `modifiedAt` or mark it not observed. |
| 2026-12-11 | 13:06 | Quality@Crew2 | User | Recorded `proceed`: the corrected launch procedure and lint disposition resolve the remaining verification blockers. Live observations and the User's decision remain pending. |
| 2026-12-11 | 13:10 | User | Project Manager@ | User accepted K102/K103 based on review for `0.41.0-pre`; live EDH/project testing and field feedback deferred to pre-release usage in Jarvis and Pantheon (feeding into `0.42`). |
| 2026-12-11 | 13:14 | Project Manager@ | none | Squash-integrated `feature/actors-tree-older-and-sort` into `development` (`70a53964`), updated the dispositioned ESLint Observable Outcome wording, verified combined compile, 1,326 tests (91 suites) and strict Sphinx, ran `syspilot.contract-statistics`, and closed the Contract. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved bundled K102 + K103 scope on 2026-12-11 12:24 CET.

### Goal

Improve usability of the Jarvis Actors tree view for long-running sessions and multi-actor workflows by:
1. **K102 (`Older` folder for recent-file days):** Showing at most the 5 most recent active days directly under each Actor node (keeping `Today` expanded as before) and grouping all older days within `jarvis.actors.recentFilesDays` into a single collapsed `Older` folder node.
2. **K103 (3-mode Actor sort cycle):** Replacing the 2-state priority sort toggle with a single cycling view/title button that rotates through three sort modes — `alphabetical`, `priority + alphabetical`, and `priority + last active` — persisted in `workspaceState`.

### Value

- Keeps the first level under each Actor compact even when sessions span weeks or `recentFilesDays` is large, without introducing transient filter state or hiding older days.
- Supports both structured workspaces like PIM (`priority + alphabetical`) and active multi-actor workflows like Syspilot (`priority + last active`, bringing recently active Actors to the top within each icon/priority tier) from one toolbar button.

### Scope

- **K102 — Recent-files `Older` folder (`jarvis.actors.recentFilesShowByDate`):**
  - When `groupRecentFilesByDay` yields more than 5 active days for an Actor, render the 5 most recent days directly under the Actor node (preserving existing `Today` expanded state) and group all remaining older days (still ordered newest-first) under one collapsed `Older` node (displaying the older-day count, e.g. `N days`).
  - When 5 or fewer active days exist, render them directly with no `Older` node.
  - No transient filter state and no new setting required.
- **K103 — 3-mode Actor sort cycle:**
  - Replace the 2-state `sortByPriority` toggle with a 3-mode sort state cycling via a single `view/title` slot (`navigation@3`):
    1. `alphabetical` (A–Z)
    2. `priority-alpha` (existing icon/activity tier & priority, tie-breaker A–Z)
    3. `priority-recent` (existing icon/activity tier & priority, tie-breaker most recent session activity descending using `SessionSummary.modifiedAt` tracked per Actor in `ActorActivity`, then A–Z for missing/equal timestamps)
  - Persist the active sort mode in `workspaceState` with clean migration from the previous boolean `sortByPriority` key (`true` → `priority-alpha`, `false`/unset → `alphabetical`).
  - Expose distinct icons and clear tooltips per mode indicating the active mode and what clicking switches to.
- **Affected artifacts:** Product specification / Needs (`REQ_ACTOR_TREE`, `REQ_ACTOR_FILES_TREE`, `SPEC_ACTOR_TREE`, `SPEC_ACTOR_FILES`, acceptance docs), Core implementation (`packages/core/src/engine/actors/actorTreeProvider.ts`, `actorActivity.ts`, `packages/core/src/extension.ts`, `packages/core/package.json`), unit/system tests, and user-facing documentation (`docs/user guides/core.md`, `packages/core/README.md`).
- **Out of scope:** Changing how recent file touches are extracted, adding a new user setting for the 5-day cap, or changing worktree group ordering.

### Observable Outcome

- An Actor with >5 active recent-file days shows the 5 newest days directly under the Actor and all older days inside a single collapsed `Older` node; an Actor with <=5 days shows no `Older` node.
- The Actors tree view title button cycles cleanly across `alphabetical` → `priority-alpha` → `priority-recent` → `alphabetical`, persists across reloads (migrating legacy boolean state), and orders Actors within each priority tier by newest `SessionSummary.modifiedAt` in `priority-recent` mode.
- Product specification, user documentation, unit tests, strict Sphinx docs build, Needs checks, and clean-tree VSIX builds pass with zero errors or warnings; ESLint passes with zero errors and no new warnings or warning increases in changed files (inherited warnings tracked separately in K104).

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved (2026-12-11 12:24 CET) | approved |
| Contract release | yes | User | User authorization to start the change (approved 2026-12-11 12:27 CET) | approved |
| Version control | yes | Project Manager | Local branch `feature/actors-tree-older-and-sort`; squash-integrated into `development` at `70a53964`; the branch is retained | integrated |
| Product specification | yes | Architect | 8 Needs updated (`US_ACTOR_TREE`, `US_ACTOR_RECENTFILES`, `REQ_ACTOR_TREE`, `REQ_ACTOR_FILES_TREE`, `REQ_ACTOR_RECENTFILES`, `SPEC_ACTOR_TREE`, `SPEC_ACTOR_RECENTFILES`, `SPEC_COM_STATE`); strict Sphinx exit 0, 3 spec lint suites 24/24 pass | approved |
| Infrastructure impact | yes | Admin | Added `ThemeIcon.File` and `ThemeIcon.Folder` to `src/tests/__mocks__/vscode.ts` (`SPEC_ACTOR_RECENTFILES`); confirmed against live `Crew2` infrastructure that no build, `.vscodeignore`, `.gitignore`, `WORKSPACE_PATHS`, dependency, or CI workflow changes are needed; workspace compiles, minified Core bundle (`336.8kb`), ESLint (`0` errors), 9 Vitest suites (`167/167`), and strict Sphinx (`0` warnings) pass | complete |
| Documentation impact | yes | Technical Writer | Updated `README.md`, `packages/core/README.md`, `docs/user guides/core.md`, and `docs/user guides/pim.md` at `dc3ac55a`; `docs/build.ps1 -Clean` passed | done |
| Implementation and unit verification | yes | Developer | Five-direct-day `Older` grouping, three-mode sort state with legacy migration and `modifiedAt` tie-breaking, command/menu contributions, and unit evidence are complete | done |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | done (see Test Design) |
| Quality review and test execution | yes | Quality | At `b9e31f27`, live setup is reviewable and no findings remain. The unchanged executable passed 1,316 tests (three skipped), strict docs, builds, six VSIXs and isolated fixtures at `66595857`. No lint regressions under the PM's scope ruling. | proceed |
| User validation | yes | User | User accepted based on review for `0.41.0-pre` (2026-12-11 13:10 CET); live project validation and field feedback deferred to pre-release use in Jarvis and Pantheon (for `0.42`) | accepted |
| Closure | yes | Project Manager | Squash-integrated at `70a53964`, statistics recorded in `.syspilot/stats/actors-tree-older-and-sort-stat.md`, Contract closed on `development` | closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `actors-tree-older-and-sort` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@CrewN` acquires `main` only during Release `Publication`).

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew2` | `Project Manager@` | Acquired for `actors-tree-older-and-sort`. Authorizes dispatch writes in `Crew2` and all `Current responsibility` writes on `feature/actors-tree-older-and-sort` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew2` is verified clean (`git -C Crew2 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `actors-tree-older-and-sort`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew2` clean-tree + detach verification onto `development` before releasing `development` and `Crew2` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | not applicable: Actors tree view change does not touch Outlook COM/MAPI | not applicable |
| `hw-win-sandbox` (Windows Sandbox VM) | not applicable: no Windows Sandbox VM test required | not applicable |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | Acquire for `actors-tree-older-and-sort` before any EDH run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `actors-tree-older-and-sort`) and release immediately after the run — always before handoff, `User Validation`, or integration. |

## Product Specification

**Status:** approved

### Affected Artifacts

Built with the project's impact skill. Record the query and give every reported ID one row with its disposition; add by hand the artifacts the query cannot report, such as new ones. The query output is a candidate list, not a complete scope.

Impact query: `python .github/skills/syspilot.impact-python/scripts/get_need_links.py <START_ID> --direction both --depth 2 --flat --no-build` for start IDs `REQ_ACTOR_TREE`, `REQ_ACTOR_RECENTFILES`, and `REQ_ACTOR_FILES_TREE` (127 unique IDs across the union).

| Artifact | Change | Rationale |
|---|---|---|
| `US_ACTOR_TREE` (`docs/userstories/us_actor.rst`) | modified | Updated AC-10 from session-only 2-state toggle to 3-mode ordering cycle (`alphabetical`, priority-first + alphabetical, priority-first + most recently active) remembered per workspace across restarts (outcome-only L0 wording). |
| `US_ACTOR_RECENTFILES` (`docs/userstories/us_actor.rst`) | modified | Updated AC-1 so >5 active days show the 5 newest days directly under the Actor and group all earlier days under a collapsed Older node showing the count of older days (<=5 days show no Older node). |
| `REQ_ACTOR_TREE` (`docs/requirements/req_actor.rst`) | modified | Updated AC-4 and AC-14 for the single cycling `view/title` sort button rotating `alphabetical` → `priority-alpha` → `priority-recent` → `alphabetical`, `SessionSummary.modifiedAt` tie-breaking in `priority-recent`, distinct icons and active/next-mode tooltips, and `workspaceState` persistence with legacy boolean `sortByPriority` migration. |
| `REQ_ACTOR_FILES_TREE` (`docs/requirements/req_actor.rst`) | modified | Updated AC-2 child order to reflect up to 5 direct per-day date nodes followed by an optional collapsed "Older" node (`REQ_ACTOR_RECENTFILES`). |
| `REQ_ACTOR_RECENTFILES` (`docs/requirements/req_actor.rst`) | modified | Updated AC-3b for the fixed 5-day direct cap, collapsed `Older` node (`N day` / `N days`, newest-first collapsed day children), omission when <=5 active days exist, and no new setting or transient filter state. |
| `SPEC_ACTOR_TREE` (`docs/design/spec_actor.rst`) | modified | Specified `ActorSortMode`, `setSortMode`, 3-mode comparator using `ActorActivity.lastActiveAt`, `workspaceState` persistence under `jarvis.actors.sortMode` with legacy `jarvis.actors.sortByPriority` boolean migration, 3 mutually exclusive `view/title` commands in `navigation@3` (`jarvis.sortActorsPriorityAlpha`, `jarvis.sortActorsPriorityRecent`, `jarvis.sortActorsAlphabetical`) gated by `jarvis.actors.sortMode` context key, retiring `jarvis.sortActorsByPriorityOn`/`Off` and `jarvis.actors.sortByPriority`; updated AC-3 and AC-7. |
| `SPEC_ACTOR_RECENTFILES` (`docs/design/spec_actor.rst`) | modified | Added `actorRecentOlder` node (`jarvisActorRecentOlder`, `label = "Older"`, `description = "N day" / "N days"`, `vscode.ThemeIcon.Folder`, `Collapsed`), `RECENT_DAYS_DIRECT_LIMIT = 5`, updated `buildRecentNodes` and AC-5. |
| `SPEC_COM_STATE` (`docs/design/spec_com.rst`) | modified | Extended `Source`, `Actor`, and `Tree` to cover `SessionSummary.modifiedAt` and `ActorActivity.lastActiveAt(id)` (max `modifiedTime(session)` per Actor, refreshing when state or `lastActiveAt` changes) for `priority-recent` sorting. |
| `SPEC_ACTOR_FILES` (`docs/design/spec_actor.rst`) | no change | Delegates recent-file child construction directly to `SPEC_ACTOR_RECENTFILES` (`buildRecentNodes`); Agent/Context folder behavior unchanged. |
| `AC_ACTOR_FILES_JOURNEY` (`docs/acceptance/ac_actor_identity.rst`) | no change | Validates `jarvis_createActor` and Agent category file opening; unaffected by `Older` grouping or sort cycle. |
| `MOD_ACTOR`, `US_ACTOR_ACTIVITY`, `US_ACTOR_ACTORS`, `US_ACTOR_CONTEXTACTIONS`, `US_ACTOR_CREATE`, `US_ACTOR_CREATETOOL`, `US_ACTOR_FILES_TREE`, `US_ACTOR_MAIL`, `US_ACTOR_WORKTREES`, `US_ACTOR_WHOAMI` | no change | Adjacent Actor module/stories unaffected by `Older` day grouping or 3-mode sort cycle (priority tiers for activity, marks, and mail/flag indicators remain unchanged). |
| `REQ_ACTOR_ACTIVATION`, `REQ_ACTOR_ADDRESS`, `REQ_ACTOR_AGENT_DISCOVERY`, `REQ_ACTOR_AUTOMATIONS`, `REQ_ACTOR_BINDING`, `REQ_ACTOR_CONTEXTACTIONS`, `REQ_ACTOR_CREATE`, `REQ_ACTOR_CREATETOOL`, `REQ_ACTOR_INITPROMPT`, `REQ_ACTOR_MAIL`, `REQ_ACTOR_SCHEMA`, `REQ_ACTOR_WHOAMI`, `REQ_ACTOR_WORKTREE`, `REQ_ACTOR_WORKTREECREATE` | no change | Adjacent Actor requirements unaffected (worktree group ordering, Actor creation, context menus, automations, and mark/indicator priorities unchanged). |
| `SPEC_ACTOR_ADDRESS`, `SPEC_ACTOR_AGENT_DISCOVERY`, `SPEC_ACTOR_AUTOMATIONS`, `SPEC_ACTOR_CONTEXTMENU`, `SPEC_ACTOR_CREATE`, `SPEC_ACTOR_CREATETOOL`, `SPEC_ACTOR_MAIL`, `SPEC_ACTOR_SCANNER`, `SPEC_ACTOR_SCHEMA`, `SPEC_ACTOR_WHOAMI`, `SPEC_ACTOR_WORKTREE` | no change | Adjacent Actor design specs unaffected; scanner continues returning root Actors and worktree groups in alphabetical order. |
| `REQ_COM_AGENTHOST`, `REQ_COM_AUTOMATIONS`, `REQ_COM_CLIENT`, `REQ_COM_LOG`, `REQ_COM_OPEN`, `REQ_COM_STATE`, `SPEC_COM_BINDING`, `SPEC_COM_CLIENTMODULE`, `SPEC_COM_OPEN`, `US_COM_NAME`, `US_COM_SEND` | no change | AHP client/session protocol already exposes `SessionSummary.modifiedAt` and `modifiedTime()`; `REQ_COM_STATE` activity states are unchanged (only L2 `SPEC_COM_STATE` records `lastActiveAt` tracking). |
| `REQ_ENG_ACTORINDICATOR`, `REQ_ENG_ACTORLIST`, `REQ_ENG_ACTORMARK`, `REQ_ENG_CONTRACT`, `SPEC_ENG_ACTORINDICATOR`, `SPEC_ENG_ACTORLIST`, `SPEC_ENG_ACTORMARK`, `SPEC_ENG_API` | no change | Add-on mark/indicator priority APIs are unchanged and reused directly by both `priority-alpha` and `priority-recent`. |
| `REQ_CFG_FOLDERPATHS`, `REQ_CFG_GROUPS`, `REQ_CFG_MCPDEFAULTOFF`, `REQ_CFG_RENAMES`, `REQ_CFG_SCANINTERVAL`, `REQ_CFG_TOGGLES`, `SPEC_CFG_IGNOREMANAGER`, `SPEC_CFG_MANIFEST`, `SPEC_CFG_PATHRESOLVER`, `US_CFG_GROUPS` | no change | No new user setting introduced (5-day cap is fixed; sort mode persists in `workspaceState`). |
| `REQ_EXP_ACTIVITYBAR`, `REQ_EXP_REACTIVECACHE`, `REQ_EXP_TREEVIEW`, `SPEC_EXP_COLLAPSEALL`, `SPEC_EXP_EXTENSION`, `US_EXP_SIDEBAR`, `SPEC_DEV_ACTIVATION`, `US_DEV_LOGGING` | no change | Explorer sidebar container, reactive cache, Collapse All, and activation framework unchanged. |
| `AC_HEARTBEAT_REGISTER_JOURNEY`, `REQ_AUT_HEARTBEATVIEW`, `REQ_AUT_JOBREG`, `REQ_AUT_LISTMODELS`, `SPEC_AUT_HEARTBEAT_RESOLVER_REUSE`, `SPEC_AUT_JOBREG`, `SPEC_AUT_SCHEDULERLOOP`, `US_AUT_HEARTBEAT`, `US_AUT_HEARTBEATTREE`, `REQ_MSG_EDITORPLACEMENT`, `REQ_MSG_EXPLORER`, `REQ_MSG_LOGSETTING`, `REQ_MSG_REMINDERS_VIEW`, `SPEC_MSG_EDITORPLACEMENT`, `SPEC_MSG_TREEPROVIDER`, `US_MSG_EDITORPLACEMENT`, `US_MSG_REMINDERS`, `US_MSG_TREE`, `REQ_RES_VIEW`, `US_RES_VIEW` | no change | Transitive depth-2 links via shared Explorer/Actors dependencies; untouched by Actors tree recent-file `Older` grouping or sort cycle. |
| `REQ_FLOW_LOGVIEWER`, `REQ_FLOW_WEBVIEWPANEL`, `US_FLOW_CHORDVIEW`, `US_FLOW_LOGVIEWER`, `REQ_KAN_ADD`, `REQ_KAN_CREATE`, `REQ_KAN_DELETE`, `REQ_KAN_FIELDS`, `REQ_KAN_FILTERVALUES`, `REQ_KAN_LIST`, `REQ_KAN_OPEN`, `REQ_KAN_UPDATE`, `REQ_KAN_VERIFY`, `SPEC_KAN_CREATE`, `REQ_OLK_CATENABLE`, `REQ_OLK_ENABLE`, `REQ_OLK_TASKENABLE`, `SPEC_OLK_SETTINGS`, `REQ_PIM_CATVIEW`, `US_PIM_CATVIEW`, `REQ_REC_BUTTON`, `REQ_REC_LIVEVIEW`, `SPEC_REC_BUTTON`, `US_REC_CAPTURE`, `US_REC_TRANSCRIPT` | no change | Transitive depth-2 add-on links (Flow, Kanban, Outlook/PIM, Recorder); no add-on API or UI contract changes. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| Fixed 5-day direct cap with collapsed `Older` folder (`actorRecentOlder`, `jarvisActorRecentOlder`, `vscode.ThemeIcon.Folder`) | Keeps first-level Actor expansion compact without adding a user setting or transient filter state (`REQ_ACTOR_RECENTFILES` AC-3b, `SPEC_ACTOR_RECENTFILES`). `Today` is always index 0 when present, so it stays directly under the Actor with `Expanded` state while all days inside `Older` are `Collapsed` newest-first. |
| 3 mutually exclusive `view/title` commands in `navigation@3` gated by string context key `jarvis.actors.sortMode` | VS Code command icons and titles are static in `package.json`; binding `jarvis.sortActorsPriorityAlpha` (`$(case-sensitive)`), `jarvis.sortActorsPriorityRecent` (`$(sort-precedence)`), and `jarvis.sortActorsAlphabetical` (`$(clock)`) to `navigation@3` gives distinct active-mode icons and active+next tooltips in one toolbar slot (`SPEC_ACTOR_TREE`). |
| Per-workspace persistence in `workspaceState` (`jarvis.actors.sortMode`) with legacy boolean migration (`jarvis.actors.sortByPriority`) | Preserves workspace-appropriate sort preference across reloads while cleanly migrating legacy `true` → `priority-alpha` and `false`/unset → `alphabetical` and clearing the legacy key (`REQ_ACTOR_TREE` AC-14, `SPEC_ACTOR_TREE`). |
| `ActorActivity.lastActiveAt(id)` tracking `modifiedTime(session)` from `SessionSummary.modifiedAt` | Reuses existing `onSessionsChanged` stream and `protocol.ts` `modifiedTime()` without extra AHP calls; refreshing on state or `lastActiveAt` change keeps `priority-recent` live (`SPEC_COM_STATE`, `SPEC_ACTOR_TREE`). |
| Strict Sphinx HTML build & specification lint suites | `sphinx-build -b html -W --keep-going -E -q docs docs/_build/html` (exit 0) and `npx vitest run src/tests/settle-draft-specifications.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/acceptance-criteria-format.test.ts` (3 files, 24/24 passed). |
| F1 Needs lifecycle status reconciliation (`REQ_REL_NEEDSCHECK` AC-3) | Updated `US_ACTOR_RECENTFILES`, `REQ_ACTOR_RECENTFILES`, and `SPEC_ACTOR_RECENTFILES` from `:status: approved` to `:status: implemented` to match implementation and verification evidence; strict Sphinx (exit 0), 3 spec lint suites (24/24), and `check_contract_needs.py --base f3a7b0c8` (0 AC-3 violations; only expected pending User Validation AC-4 citations remain). |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| Vitest VS Code mock (`src/tests/__mocks__/vscode.ts`) | `SPEC_ACTOR_RECENTFILES` specifies `iconPath = vscode.ThemeIcon.Folder` for `actorRecentOlder`, whereas `ThemeIcon` in `src/tests/__mocks__/vscode.ts` lacked the static `File` and `Folder` constants declared in `@types/vscode` (`index.d.ts:949-954`) and would evaluate to `undefined` in unit tests. | Added `static readonly File = new ThemeIcon('file')` and `static readonly Folder = new ThemeIcon('folder')` to `ThemeIcon` in `src/tests/__mocks__/vscode.ts`. Verified with `npx eslint src/tests/__mocks__/vscode.ts` (`0` errors) and 9 targeted Vitest suites (`167/167` passed). |
| Build, bundling, dependencies, and VSIX packaging (`package.json`, `packages/core/{tsconfig.json,build.js,.vscodeignore}`) | None to build scripts, `.vscodeignore`, or npm dependencies — `workspaceState` uses VS Code's built-in `ExtensionContext.workspaceState` `Memento`, `SessionSummary.modifiedAt` / `modifiedTime()` already exist in `packages/core/src/engine/ahp/protocol.ts`, and no Core source files are deleted or renamed (no stale `packages/core/out/` artifacts). `packages/core/package.json` command/menu updates belong to `Implementation`. | Verified `npm run compile:packages` and `node packages/core/build.js --minify` (`336.8kb`). Because `packages/core` runtime code, `packages/core/package.json`, and `packages/core/README.md` change, `Quality@Crew2`'s clean-tree 6-VSIX build check (`core`, `pim`, `recorder`, `mcp`, `flow`, `kanban`) applies during `Quality Review`. |
| Workspace paths, `.gitignore`, CI workflows, and cross-package static guards (`packages/core/src/engine/core/configPaths.ts`, `.gitignore`, `.github/workflows/{release,docs}.yml`, `src/tests/kanban-actor-menu-when.test.ts`) | None — `RECENT_DAYS_DIRECT_LIMIT = 5` introduces no new setting, `jarvis.actors.sortMode` persists in VS Code's internal `workspaceState` storage rather than `.jarvis/*`, and `jarvisActorRecentOlder` stays excluded from `jarvis.createKanbanBoard`'s `when` clause (`viewItem == jarvisActor || viewItem == jarvisProject || viewItem == jarvisSession`). | No changes required. Verified `npx vitest run src/tests/kanban-actor-menu-when.test.ts` (`pass`) and `python -m sphinx -b html docs docs/_build/html -W --keep-going -E -q` (exit `0`). |

## Implementation And Unit Verification

**Status:** done

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Older-day grouping | Keep five newest date nodes direct and place remaining newest-first day nodes below one collapsed `actorRecentOlder` folder | A fixed date offset or a new setting | Preserves the requested active-day count while keeping grouping independent of calendar gaps and configuration. |
| Actor ordering mode | Persist a typed three-value mode and migrate the previous boolean before registering sort commands | Keep separate toggles or infer priority/recent mode from settings | A single state drives the cycling commands, comparator, tooltip state, and restart restoration without competing flags. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/core/src/engine/actors/actorTreeProvider.ts` | Added `actorRecentOlder`, five-day direct limit, `ActorSortMode`, three-mode comparator, and strict migration helper | Focused Actor tree suites 45/45; full Vitest 1,315 passed, 3 skipped |
| `packages/core/src/engine/actors/actorActivity.ts` | Tracks the maximum parsed `SessionSummary.modifiedAt` per Actor and refreshes on timestamp-only changes | `src/tests/ahp-session-state.test.ts` passes, including timestamp-only refresh |
| `packages/core/src/extension.ts`, `packages/core/package.json` | Restores/persists/migrates sort mode; contributes the three mutually exclusive cycling commands | Package compile and strict spec/build gates pass; six VSIX build |
| `packages/core/src/engine/actors/actorTreeProvider.ts`, `src/tests/actor-recent-files.test.ts` | Exposed the provider's exact scanner dependency (`actors` + `getActor`) and typed the Older fixtures without weakening boundary assertions | ESLint: 3 warnings now vs 6 at `f3a7b0c8`; focused recent-files suite 13/13; Core compile passes |

## Test Design

**Status:** done

| Test | Kind | Traces to | Location |
|---|---|---|---|
| At 5 active days all days remain direct; at 6 active days the 5 newest remain direct and the sixth is in one collapsed `Older` node; older children keep newest-first order and singular/plural count | system | `US_ACTOR_RECENTFILES` AC-1, `REQ_ACTOR_RECENTFILES` AC-3b, `SPEC_ACTOR_RECENTFILES` AC-5 | `src/tests/actor-recent-files.test.ts` |
| Three modes preserve existing priority tiers and use A–Z tie-breaking in `priority-alpha`; `priority-recent` uses newest non-missing `lastActiveAt`, then A–Z on ties/missing | system | `US_ACTOR_TREE` AC-10, `REQ_ACTOR_TREE` AC-14, `SPEC_ACTOR_TREE`, `SPEC_COM_STATE` | `src/tests/actor-mark.test.ts`, `src/tests/ahp-session-state.test.ts` |
| Valid stored mode wins over legacy state, legacy `true` migrates to `priority-alpha`, legacy `false`/unset to `alphabetical`, and invalid values fall back safely | system | `REQ_ACTOR_TREE` AC-14, `SPEC_ACTOR_TREE` sort-state migration | `src/tests/actor-mark.test.ts` |
| Exactly one cycling title command is visible for each mode, with distinct active/next tooltip and icon, and all three command IDs are hidden from the Command Palette | system | `REQ_ACTOR_TREE` AC-14, `SPEC_ACTOR_TREE` command/menu AC | `src/tests/actor-mark.test.ts` |
| `ActorActivity` binds session `modifiedAt` to the scanned Actor's exact title/folder, keeps the maximum timestamp, and refreshes when only activity time changes | system | `SPEC_COM_STATE`, `REQ_COM_CLIENT`, `REQ_ACTOR_TREE` AC-14 | `src/tests/ahp-session-state.test.ts` |
| Journey: an Actor with 5 then 6 active days shows no `Older`, then shows one collapsed `Older`; cycle through all three sort modes and reload to verify the exact mode/order persist and legacy boolean migration is observable in a controlled workspace | validation | `US_ACTOR_RECENTFILES` AC-1, `US_ACTOR_TREE` AC-10, `REQ_ACTOR_RECENTFILES` AC-3b, `REQ_ACTOR_TREE` AC-14 | User validation |

**Validation procedure:**

1. **Exact history buckets (isolated AHP host fixture):** From the repository root, run `npx vitest run src/tests/actor-recent-files.test.ts -t "shows five newest days directly|direct-day boundary" --testTimeout 15000`. The fixture supplies real `startedAt` turns for five, six and seven local calendar days and loads them through the production `extractRecentFileTouches` and `ActorTreeProvider` path. Observe the assertions: five active days produce no `Older`; six/seven produce exactly five direct newest-first days, then a collapsed `Older` node with `1 day`/`2 days`. This is the reproducible isolation step; creating files or running file tools today cannot substitute because it does not create distinct history dates.
2. **Live EDH rendering:** Open the repository checkout root in the primary VS Code window, run `npm run compile --workspace packages/core`, and launch **Run Core (enthali.jarvis)** from the checkout-root `.vscode/launch.json`. In the resulting Extension Development Host, use **File → Open Workspace from File…** to open `C:\workspace\jarvis.worktrees\Crew2\testdata\test.code-workspace`; accept the window reload. Confirm the checkout-built Core remains the active development extension (`C:\workspace\jarvis.worktrees\Crew2\packages\core`). Expand an Actor with current AHP history and verify its actual date nodes are expanded/collapsed as specified; expand/hover/open a file and confirm the native VS Code resource/action behavior. If the Actor has fewer than six qualifying days, record the live result as **not observed** and retain step 1 as the evidence for the five/`Older` boundary; do not report a live bucket pass.
3. **Sort persistence and recency:** In that same EDH, click the one ACTORS title control until its tooltip reads `Sort: Alphabetical — Click for Priority + Alphabetical`; this establishes the known starting mode even if `workspaceState` restored another mode. Cycle once through `Priority + Alphabetical` and `Priority + Last Active`. For the recency observation, temporarily set `jarvis.outlook.enabled` to `false`, choose two idle same-tier Actors (for example `Test1` and `Test2`), open the first Actor chat, then wait until the second is newer and open the second; verify the newer chat's Actor appears first in `Priority + Last Active`. If the AHP host does not expose two matching Actor sessions with distinct `modifiedAt`, record the recency comparison as **not observed** rather than substituting a synthetic result. Reload the EDH while `Priority + Last Active` is active and verify the same title/mode and the live order return after the session list reloads.
4. **Synthetic migration only:** Run the `migrates valid current state and legacy boolean state into the three-mode model` case in `src/tests/actor-mark.test.ts` with a disposable `actorSortMode` input. Assert `true` → `priority-alpha`, `false`/unset → `alphabetical`, invalid current state → safe default, and that a valid current mode takes precedence. Separately inspect the activation wiring that deletes `jarvis.actors.sortByPriority` after writing `jarvis.actors.sortMode`. Label this as migration compatibility, not evidence that the branch-base release wrote the key.

**Evidence:** `npx vitest run src/tests/actor-recent-files.test.ts src/tests/actor-mark.test.ts src/tests/ahp-session-state.test.ts` passed 46 tests in 3 files, covering the exact 5/6 boundary, Older count/order/state, visible priority-tier semantics, modifiedAt tie-breaking, migration helper, and command/menu identity.

## Documentation Impact

**Status:** done

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/core.md` | Documented the persisted 3-mode ACTORS sort cycle (`Alphabetical` → `Priority + Alphabetical` → `Priority + Last Active` → `Alphabetical`, with exact command titles and `modifiedAt` tie-breaking) and the 5-day direct cap with collapsed `Older` node under `Actor Context and recent files` | Updated at `dc3ac55a`; `docs/build.ps1 -Clean` passed |
| `packages/core/README.md` | Synchronized the persisted 3-mode Actor sort cycle and 5-day direct + collapsed `Older` node summary with `docs/user guides/core.md` | Updated at `dc3ac55a` |
| `docs/user guides/pim.md` | Updated the priority-sort reference from **Sort Actors by Priority** to **Priority + Alphabetical** or **Priority + Last Active** | Updated at `dc3ac55a`; `docs/build.ps1 -Clean` passed |
| `README.md` | Updated the Jarvis Core **Actors & sessions** feature bullet from the session-only toggle to the persisted 3-mode sort cycle | Updated at `dc3ac55a` |
| Remaining owned user-facing docs (`docs/user guides/getting-started.md`, `docs/user guides/index.md`, other package guides/READMEs, `docs/model-considerations.md`) | Swept for obsolete statements about Actor sorting or recent-file day nodes; no updates needed | Grep sweep across all user-facing docs; no affected statements found |

## Quality Review

**Status:** proceed

**Current judgment:** The three Needs statuses and added lint warnings are corrected. The automated 5/6/7-day cases and synthetic migration pass independently. At `b9e31f27`, the native procedure starts at the checkout root, specifies how to recognize the initial and restored sort modes, and separates the observations that need suitable real history from fixture evidence. Quality checked the setup and activation wiring, not a live interaction. By Project Manager disposition (2026-12-11 13:01 CET, confirmed 13:04 CET), the lint target is zero errors, no new warnings and no warning increase in changed files. The 214 inherited warnings are out of scope (K104); the Project Manager will update the Observable Outcome wording at closure.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE | Eight modified Needs in Affected Artifacts; same-document, same-type peers | `analyze_mece.py <ID> --scope same-document` on strict-built Needs at `66595857`: 49 distinct peer IDs, no structural findings | Compared the changed clauses with the peer responsibilities for file children, date retention, Actor identity, priority and lifecycle. The five-day presentation cap is independent of the existing retention window; priority sorting changes neither Actor identity nor scanner/group order. | Semantic judgment applies to changed obligations, not unchanged criteria outside the change scope. |
| Trace | Same eight Needs; both directions, depth 1 | `analyze_trace.py <ID> --direction both --depth 1` at `66595857`: 53 distinct neighborhood IDs, 78 typed edges, no structural findings | Followed applicable tree, activity, icon, configuration and file-opening clauses through the provider and Agent Host lifecycle. Existing mark/indicator precedence is retained. The old toggle never wrote `workspaceState`; the helper verifies a synthetic legacy value, not upgrade data from the branch base. | Structural links do not prove native rendering or live reload. User observations are pending. |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `actors-tree-older-and-sort`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew2` and `actors-tree-older-and-sort`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Focused Actor tree, recent history and AHP state | `npm exec -- vitest run src/tests/actor-recent-files.test.ts src/tests/actor-mark.test.ts src/tests/ahp-session-state.test.ts --testTimeout 15000` at `013d7b2a` | 46 passed |
| Documentation and build | `python -m sphinx -W -E -b html docs docs/_build/html -q`, `npm run compile:packages`, `node packages/core/build.js --minify` at `013d7b2a` | All pass; no `hw-edh` acquired |
| Lint | `npm run lint` at `013d7b2a`; also ran the same ESLint config on modified files from branch base `f3a7b0c8` via stdin with their real filenames | 0 errors, 219 warnings. The recent-files test file rises from six to eight warnings; other modified TS files have unchanged counts. New warnings: `no-explicit-any` at lines 215 and 251 |
| F2 lint and branch-base verification | `npm run lint` at `66595857`; full ESLint on `git archive f3a7b0c8` with the same unchanged config and dependencies; per-file comparison with `eslint --stdin --stdin-filename` for the base | 0 errors, 214 warnings (base: 217). The changed recent-files test drops from six to three warnings, and the other changed TypeScript files add none. Pass under the PM's 13:01 CET scope ruling; inherited warning cleanup is K104. |
| Integration Needs gate | `python scripts/check_contract_needs.py --base f3a7b0c8 --contract docs/changes/actors-tree-older-and-sort.md` at `66595857` | No AC-3 status violations. Exit 1 only for the two AC-4 story citations awaiting User Validation. |
| Isolated history and migration | The two focused Test Design selectors at `66595857` | 3/3 boundary cases (5, 6, 7 active days), 1/1 synthetic migration. Uses production history extraction and tree provider with injected timestamps; no native EDH or live upgrade claimed. |
| Clean build and full regression | `npm ci`, `npm run compile:packages`, `npm run compile`, `node packages/core/build.js --minify`, `npm exec -- vitest run --testTimeout 15000`, and strict Sphinx at `66595857` | All compile and docs gates pass; 91 suites, 1,316 tests passed, three skipped. |
| Six clean VSIX builds and inspection | `vsce package --no-dependencies` for Core, PIM, Recorder, MCP, Flow and Kanban at `66595857` | 6/6 built; verified identities, versions, READMEs and executables. Core ships the three sort commands and a bundle with `jarvisActorRecentOlder` and `jarvis.actors.sortMode`. |
| F3 procedure and delta | `git diff --exit-code 66595857 b9e31f27 -- packages src .vscode testdata`; checked checkout-root launch and compile task, test workspace path, installed VS Code workspace-open routing, and sort restore/cycle wiring | Executable and fixtures unchanged. Reusing the EDH on workspace open preserves its extension development path; do not request a new window (`window.openFoldersInNewWindow` must not force one). Initial mode, same-tier data dependency and non-default reload are explicit. No interactive EDH or live recency result claimed; `hw-edh` released before User Validation. |

When `Quality@Crew2` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/actors-tree-older-and-sort`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test caused by the change, unconfirmed against the original branch base, or preventing verification of its changed behavior (see `Test Execution`; confirmed inherited baseline failures that do not mask verification are recorded there and referred to `Project Manager@` for disposition). For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | — | — |

## User Validation

**Recorded by:** Project Manager (per direct User decision)<br>
**Status:** accepted

After `Quality@Crew2` records `proceed`, `Quality@Crew2` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User executes the validation procedures and communicates the decision directly to `Quality@Crew2`, who records it here. If the User accepts, `Quality@Crew2` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew2` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| `US_ACTOR_TREE`, `US_ACTOR_RECENTFILES` (review-based acceptance for `0.41.0-pre`) | User accepted based on review for `0.41.0-pre`; live project validation and field feedback will be collected in real project use (Jarvis and Pantheon) and fed into `0.42`. | 2026-12-11 |

**Decision:** accepted

## Closure

**Status:** closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `actors-tree-older-and-sort`, and integrates `feature/actors-tree-older-and-sort`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/actors-tree-older-and-sort` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew2` to merge `development` into `feature/actors-tree-older-and-sort`, re-run affected tests, and perform a `Quality@Crew2` delta-check, then squash-merge `feature/actors-tree-older-and-sort` into `development`.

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

**Final outcome:** Accepted based on User review for `0.41.0-pre` (live project validation and field feedback deferred to pre-release usage in Jarvis and Pantheon for `0.42`). Squash-integrated onto `development` at `70a53964` (combined with K101: 91 test files / 1,326 tests, compile, and strict Sphinx pass); statistics recorded in `.syspilot/stats/actors-tree-older-and-sort-stat.md`.
