# Change Contract: actors-tree-sort-toggle

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager@<br>
**Assigned crew:** Crew2<br>
**Current blocker:** none<br>
**Created:** 2026-12-08<br>
- **Operation Mode**: **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-08 | 11:48 | Project Manager | Architect@Crew2 | User approved Contract release (2026-12-08 11:48 CET); `Crew2` held via Resource Mutex. Determine specification impact and update Needs before handing on. |
| 2026-12-08 | 11:59 | Architect@Crew2 | Admin@Crew2 | Completed Product Specification across 10 Needs (`US_ACTOR_TREE`, `REQ_ACTOR_TREE`, `SPEC_ACTOR_TREE`, `REQ_ENG_ACTORMARK`, `REQ_ENG_ACTORINDICATOR`, `SPEC_ENG_API`, `SPEC_ENG_ACTORMARK`, `SPEC_ENG_ACTORINDICATOR`, `REQ_ACTOR_MAIL`, `SPEC_ACTOR_MAIL`): session-only toolbar toggle (`jarvis.sortActorsByPriorityOn`/`Off` gated by `jarvis.actors.sortByPriority`), two-level priority comparator (`error` > `waiting` > `working` > `mark` > `indicator` > `idle`, then case-insensitive alphabetical), optional `priority?: number` (default `0`) on `markActor`/`indicateActor`, and PIM passing `2` for `flag` / `1` for `mail`. Strict Sphinx (`-W --keep-going -E -q`) exit 0 and 3 spec vitest suites (28/28) pass. Handing over for Infrastructure impact confirmation. |
| 2026-12-08 | 12:06 | Admin@Crew2 | Developer@Crew2 | Confirmed Infrastructure impact (`complete`): no repository infrastructure, build script, `.gitignore`, dependency, or CI/release workflow edits are needed; cross-package Core `.d.ts` compile order before PIM and local `Crew2` toolchain health are verified, and Quality's 6-VSIX check applies because `packages/core/package.json` changes. |
| 2026-12-08 | 12:12 | Developer@Crew2 | Technical Writer@Crew2 | Implemented session-only priority/alphabetical toggle, two-level Actor sorting, additive mark/indicator priority, and PIM `flag=2` / `mail=1` at `5d2b559d`. Focused tests 125/125, all packages compile, and six VSIX build; full suite is 1,256/1,257 with one unrelated Release Contract template wording failure. Handing over for documentation impact. |
| 2026-12-08 | 12:15 | Technical Writer@Crew2 | Tester@Crew2 | Updated `README.md`, `packages/core/README.md`, `docs/user guides/core.md`, and `docs/user guides/pim.md` for the session-only ACTORS priority sort toggle (`1ac084f7`); `docs/build.ps1 -Clean` passed. Handing over for test design. |
| 2026-12-08 | 12:18 | Tester@Crew2 | Quality@Crew2 | Added provider-level worktree-boundary and real PIM priority evidence, completed requirement/validation trace, and ran 79/79 focused tests. Handing over for Quality review and test execution. |
| 2026-12-08 | 12:21 | Quality@Crew2 | Architect@Crew2 | Verification blocked at `af0f90c3`: two different obligations share `REQ_ACTOR_TREE` AC-12, and the live reset sequence starts the restart in alphabetical mode. The unrelated Release Contract assertion also fails on the branch baseline and needs separate routing. |
| 2026-12-08 | 12:23 | Architect@Crew2 | Tester@Crew2 | Resolved Quality's `REQ_ACTOR_TREE` criterion collision: restored existing `AC-12` (empty state) and `AC-13`, renumbered the new sort-toggle criterion to `AC-14`, and aligned all specification references (`REQ_ACTOR_TREE` AC-4, `REQ_ENG_ACTORMARK` AC-1, `REQ_ENG_ACTORINDICATOR` AC-1, `REQ_ACTOR_MAIL` AC-20). Strict Sphinx (`-W --keep-going -E -q`) exit 0 and 3 spec vitest suites (28/28) pass. Handing over to align Test Design traces to `REQ_ACTOR_TREE` AC-14 and fix the live validation reset sequence. |
| 2026-12-08 | 12:24 | Tester@Crew2 | Quality@Crew2 | Aligned all Test Design traces to `REQ_ACTOR_TREE` AC-14 and made restart evidence discriminating: priority mode is confirmed immediately before reload and alphabetical mode/toggle state are required afterward. |
| 2026-12-08 | 12:37 | Quality@Crew2 | Project Manager@ | Recorded `proceed` at `0d82a807` and the User's acceptance of the ACTORS sorting journey. No open Change findings; the baseline Release assertion is routed to K91. |
| 2026-12-08 | 12:45 | Project Manager | - | Integrated by squash 6e209d54; statistics recorded; Contract closed. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User settled K92 UX (single toggle button, session-only, default alphabetical) and authorized initializing `actors-tree-sort-toggle` on `Crew2` (2026-12-08 11:44 CET).

### Goal

Add a single toggle button in the `ACTORS` view title bar (`view == jarvisActors`, analogous to K89's Messages pending-filter toggle) that switches Actor tree sorting between:
1. **Mode 1 (default, session-only — toggle state must not be persisted and may be lost on VS Code restart; KISS implementation):** Alphabetical, as today.
2. **Mode 2 (two-level):** 1st priority by icon/status priority (`error` > `waiting` > `working` > `mark` > `indicator` > `idle`, with an optional `priority?: number` parameter on `indicateActor`/`markActor` so add-ons such as PIM can rank `flag` > `mail` while Core stays PIM-agnostic), 2nd priority alphabetical.

Sorting applies within root Actors and within each worktree group (`@CrewN`).

### Value

Users managing many Actors (especially with PIM active for projects/events carrying `flag` or `mail` indicators, or with error/waiting/active Actors) can switch to priority-first triage with one click while retaining stable alphabetical order by default.

### Scope

- `packages/core/package.json` (toggle commands and `view/title` menu entries on `view == jarvisActors` using a context key).
- `packages/core/src/engine/actors/actorTreeProvider.ts` (two-level comparator, session-only sort mode toggle, optional priority on marks/indicators).
- `packages/core/src/engine/core/coreApi.ts`, `packages/core/src/engine/core/types.ts`, `packages/core/src/extension.ts` (optional `priority?: number` parameter on `markActor`/`indicateActor` and command wiring).
- `packages/pim/src/ActorMailStatus.ts` (pass explicit priority to `indicateActor` so `flag` ranks above `mail` while Core remains PIM-agnostic).
- Product specification/Needs (`docs/userstories/`, `docs/requirements/`, `docs/design/`, `docs/acceptance/`), unit and system tests, and user-facing documentation.

### Observable Outcome

- The `ACTORS` view title bar displays one toggle button switching between Mode 1 (alphabetical, default on session start; toggle state is not persisted and resets on VS Code restart — KISS implementation) and Mode 2 (two-level: icon/status priority, then alphabetical).
- In Mode 2, Actors sort by `error` > `waiting` > `working` > `mark` > `indicator` > `idle`, within marks/indicators by higher optional `priority` first, and alphabetically on ties; root Actors remain above worktree groups and each worktree group sorts its members with the same rule.
- PIM passes priority on `indicateActor` so `flag` sorts above `mail` without Core knowing about PIM.
- Strict Sphinx build, unit/system tests, and clean 6-VSIX packaging checks pass with Quality judgment `proceed` and User acceptance.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User approved Contract release (2026-12-08 11:48 CET) | approved |
| Version control | yes | Project Manager | Local branch `feature/actors-tree-sort-toggle`; squash-integrated into `development` at closure; the branch is retained | active |
| Product specification | yes | Architect | 10 Needs updated across `us_actor.rst`, `req_actor.rst`, `spec_actor.rst`, `req_eng.rst`, `spec_eng.rst`, `req_pim.rst`, `spec_pim.rst`; strict Sphinx (`-W --keep-going -E -q`) exit 0 and 3 spec vitest suites 28/28 pass | complete |
| Infrastructure impact | yes | Admin | Confirmed against infrastructure at `04695355`: no workflow, CI, build-script, dependency, or `.gitignore` changes needed; Core-before-PIM `.d.ts` declaration build order and local `Crew2` toolchain verified (`compile:packages`, Core/PIM minify bundles, ESLint 0 errors) | complete |
| Documentation impact | yes | Technical Writer | Updated `README.md`, `packages/core/README.md`, `docs/user guides/core.md`, and `docs/user guides/pim.md` at `1ac084f7`; `docs/build.ps1 -Clean` passed | done |
| Implementation and unit verification | yes | Developer | Priority toggle and API priorities implemented and verified at `5d2b559d`; focused 125/125 pass, all packages compile, six VSIX build; full suite has one unrelated release-template failure (1,256/1,257) | done |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | done (see Test Design) |
| Quality review and test execution | yes | Quality | `proceed` at `825a91e4`: criterion identity and trace corrected, 107 affected tests pass, and Windows EDH confirms reset from active priority mode; prior compile and six-VSIX evidence still applies | proceed |
| User validation | yes | User | User explicitly accepted the presented ACTORS sorting journey on 2026-12-08; see User Validation | accepted |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | pending |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `actors-tree-sort-toggle` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire `development`. Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew2` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `actors-tree-sort-toggle`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew2` and all `Current responsibility` writes on `feature/actors-tree-sort-toggle` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew2` is verified clean (`git -C Crew2 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `actors-tree-sort-toggle`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew2` clean-tree + detach verification onto `development` before releasing `development` and `Crew2` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | not applicable: PIM indicator priority is verified via unit/system tests without requiring live Outlook COM/MAPI. |
| `hw-win-sandbox` (Windows Sandbox VM) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | not applicable: change does not require Windows Sandbox VM. |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | Acquire for `actors-tree-sort-toggle` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `actors-tree-sort-toggle`) and release immediately after the run — always before handoff, `User Validation`, or integration. |

## Product Specification

**Status:** complete

### Affected Artifacts

Built with the project's impact skill. Record the query and give every reported ID one row with its disposition; add by hand the artifacts the query cannot report, such as new ones. The query output is a candidate list, not a complete scope.

Impact query: `REQ_ACTOR_TREE`, `REQ_ENG_ACTORINDICATOR`, `REQ_ENG_ACTORMARK`, `REQ_ACTOR_MAIL`; `--direction both`; `--depth 2`; `--flat`

| Artifact | Change | Rationale |
|---|---|---|
| `US_ACTOR_TREE` (`docs/userstories/us_actor.rst`) | modified | Updated AC-10 (pure L0 outcome wording): alphabetical by default, switchable for the current session to priority-first ordering within root Actors and each worktree group, returning to alphabetical in a new session |
| `REQ_ACTOR_TREE` (`docs/requirements/req_actor.rst`) | modified | Updated AC-4 and added AC-14 (retaining existing AC-12 empty-state and AC-13 setting criteria) for the single session-only title-bar toggle switching between alphabetical order and two-level priority order (`error` > `waiting` > `working` > `mark` > `indicator` > `idle`, higher optional `priority` first within marks/indicators, then case-insensitive alphabetical) within root Actors and each worktree group |
| `SPEC_ACTOR_TREE` (`docs/design/spec_actor.rst`) | modified | Specified session-only `_sortByPriority` + `setSortByPriority(value)` on `ActorTreeProvider`, two-level comparator (`error` 5 > `waiting` 4 > `working` 3 > `mark` 2 > `indicator` 1 > `idle` 0, active entry `priority` descending, `localeCompare` base ascending), context key `jarvis.actors.sortByPriority`, paired `view/title` commands `jarvis.sortActorsByPriorityOn` (`$(sort-precedence)`) / `jarvis.sortActorsByPriorityOff` (`$(case-sensitive)`) in `navigation@3` (hidden from Command Palette), updated AC-3, added AC-7 |
| `REQ_ENG_ACTORMARK` (`docs/requirements/req_eng.rst`) | modified | Updated AC-1 to add optional `priority?: number` (default `0` when omitted or non-finite) to `markActor` for ranking marks in priority sort |
| `REQ_ENG_ACTORINDICATOR` (`docs/requirements/req_eng.rst`) | modified | Updated AC-1 to add optional `priority?: number` (default `0` when omitted or non-finite) to `indicateActor` for ranking indicators in priority sort |
| `SPEC_ENG_API` (`docs/design/spec_eng.rst`) | modified | Updated `JarvisCoreApi.markActor` and `JarvisCoreApi.indicateActor` type signatures with optional `priority?: number` (additive; `version` stays `2`) |
| `SPEC_ENG_ACTORMARK` (`docs/design/spec_eng.rst`) | modified | Updated `mark(actorId, icon, priority?)` and stored entry `{ icon, priority }` with finite-number normalization (default `0`); added AC-6 |
| `SPEC_ENG_ACTORINDICATOR` (`docs/design/spec_eng.rst`) | modified | Updated `indicate(actorId, icon, priority?)` and stored entry `{ icon, priority }` with finite-number normalization (default `0`); added AC-8 |
| `REQ_ACTOR_MAIL` (`docs/requirements/req_pim.rst`) | modified | Added AC-20: PIM supplies a higher `priority` for follow-up flag than for unread mail on `indicateActor` so flagged Actors rank ahead of unread-mail Actors when priority sort is active while Core remains PIM-agnostic |
| `SPEC_ACTOR_MAIL` (`docs/design/spec_pim.rst`) | modified | Updated Reconcile step 6 and added AC-15: `ActorMailStatus` passes priority `2` for `flag` and `1` for `mail` to `api.indicateActor` |
| `AC_ACTOR_MAIL_FLAG_JOURNEY`, `AC_ACTOR_MAIL_MARKS_JOURNEY`, `AC_ACTOR_MAIL_OUTLOOK_JOURNEY`, `AC_HEARTBEAT_REGISTER_JOURNEY`, `MOD_ACTOR`, `MOD_PIM`, `MOD_RECORDER`, `REQ_ACTOR_ACTIVATION`, `REQ_ACTOR_ADDRESS`, `REQ_ACTOR_AGENT_DISCOVERY`, `REQ_ACTOR_BINDING`, `REQ_ACTOR_CONTEXTACTIONS`, `REQ_ACTOR_CREATE`, `REQ_ACTOR_CREATETOOL`, `REQ_ACTOR_FILES_TREE`, `REQ_ACTOR_SCHEMA`, `REQ_ACTOR_WHOAMI`, `REQ_ACTOR_WORKTREE`, `REQ_ACTOR_WORKTREECREATE`, `REQ_AUT_JOBREG`, `REQ_AUT_LISTMODELS`, `REQ_CFG_FOLDERPATHS`, `REQ_CFG_GROUPS`, `REQ_CFG_SCANINTERVAL`, `REQ_CFG_TOGGLES`, `REQ_COM_CHATNAME`, `REQ_COM_CLIENT`, `REQ_COM_OPEN`, `REQ_COM_STATE`, `REQ_ENG_ACTORLIST`, `REQ_ENG_CONTRACT`, `REQ_EXP_ACTIVITYBAR`, `REQ_EXP_REACTIVECACHE`, `REQ_EXP_TREEVIEW`, `REQ_FLOW_WEBVIEWPANEL`, `REQ_KAN_DISCOVER`, `REQ_MOD_SKILL_PROVISION`, `REQ_MSG_EDITORPLACEMENT`, `REQ_MSG_EXPLORER`, `REQ_MSG_REMINDERS_VIEW`, `REQ_OLK_CATENABLE`, `REQ_OLK_ENABLE`, `REQ_OLK_TASKENABLE`, `REQ_PIM_CATVIEW`, `REQ_REC_BUTTON`, `REQ_REC_DISPATCH`, `REQ_REC_ENABLE`, `REQ_REC_LIVEVIEW`, `REQ_REC_STATUSBAR`, `SPEC_ACTOR_ADDRESS`, `SPEC_ACTOR_AGENT_DISCOVERY`, `SPEC_ACTOR_CONTEXTMENU`, `SPEC_ACTOR_CREATE`, `SPEC_ACTOR_CREATETOOL`, `SPEC_ACTOR_FILES`, `SPEC_ACTOR_SCANNER`, `SPEC_ACTOR_SCHEMA`, `SPEC_ACTOR_WHOAMI`, `SPEC_ACTOR_WORKTREE`, `SPEC_AUT_HEARTBEAT_RESOLVER_REUSE`, `SPEC_AUT_JOBREG`, `SPEC_CFG_MANIFEST`, `SPEC_CFG_PATHRESOLVER`, `SPEC_COM_BINDING`, `SPEC_COM_OPEN`, `SPEC_COM_STATE`, `SPEC_DEV_ACTIVATION`, `SPEC_ENG_ACTORLIST`, `SPEC_ENG_REGISTER_TOOL`, `SPEC_EXP_COLLAPSEALL`, `SPEC_EXP_EXTENSION`, `SPEC_KAN_CREATE`, `SPEC_MOD_FLOW_PKG`, `SPEC_MOD_PIM_PKG`, `SPEC_MOD_SKILL_PROVISION`, `SPEC_MSG_TREEPROVIDER`, `SPEC_OLK_SETTINGS`, `SPEC_REC_BUTTON`, `SPEC_REC_DISPATCH`, `SPEC_REC_LIVEVIEW`, `SPEC_REC_SESSION`, `US_ACTOR_ACTIVITY`, `US_ACTOR_ACTORS`, `US_ACTOR_CONTEXTACTIONS`, `US_ACTOR_CREATE`, `US_ACTOR_CREATETOOL`, `US_ACTOR_FILES_TREE`, `US_ACTOR_MAIL`, `US_ACTOR_WORKTREES`, `US_AUT_HEARTBEATTREE`, `US_COM_FIND`, `US_DEV_LOGGING`, `US_EXP_SIDEBAR`, `US_FLOW_CHORDVIEW`, `US_FLOW_LOGVIEWER`, `US_MOD_INSTALL`, `US_MSG_EDITORPLACEMENT`, `US_MSG_TREE`, `US_PIM_CATEGORIES`, `US_PIM_CATVIEW`, `US_PIM_TASKS`, `US_REC_CAPTURE`, `US_REC_ENABLE`, `US_REC_LIVEVIEW` | no change | Out of scope: scanner discovery, worktree grouping, activity states, Recorder marks (default priority `0`), Outlook read mechanics, and other views/packages are unchanged; `US_ACTOR_MAIL` AC-4 already states flag > mail priority |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| Paired `view/title` commands gated by session-only context key `jarvis.actors.sortByPriority` | Follows the established K89 pattern (`SPEC_MSG_TREEPROVIDER`): VS Code command metadata is static, so `jarvis.sortActorsByPriorityOn` (`$(sort-precedence)`, `"Sort Actors by Priority"`) and `jarvis.sortActorsByPriorityOff` (`$(case-sensitive)`, `"Sort Actors Alphabetically"`) swap in `navigation@3` via `jarvis.actors.sortByPriority` (initialized `false` at activation, never persisted). Both commands are hidden from `commandPalette` (`"when": "false"`). |
| Active-entry `priority` for sub-ranking marks and indicators | `markActor` and `indicateActor` accept optional `priority?: number` (normalized to `0` when omitted or non-finite; additive on `JarvisCoreApi` v2). Mode 2 ranks by the tier and `priority` of the entry visibly rendered on the node (`marks.at(-1)` / `indicators.at(-1)`), keeping visual icon and sort position consistent while Core remains agnostic to add-on semantics. |
| PIM priority values (`flag` = `2`, `mail` = `1`) | Ranks `flag` > `mail` > unprioritized indicators (`0`) > `idle` without exposing mail concepts to Core; older Core versions ignore the extra 3rd argument safely (`SPEC_ACTOR_MAIL`). |
| Spec build & validation tests | `sphinx-build -b html -W --keep-going -E -q docs docs/_build/html`: exit 0, 0 warnings. `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts`: 3 files, 28/28 passed. |
| Quality finding fix (`REQ_ACTOR_TREE` AC-12 collision) | Moved the new sort-toggle criterion to `REQ_ACTOR_TREE` AC-14 after existing AC-12 (empty state) and AC-13 (setting), and updated all references in `REQ_ACTOR_TREE` AC-4, `REQ_ENG_ACTORMARK` AC-1, `REQ_ENG_ACTORINDICATOR` AC-1, and `REQ_ACTOR_MAIL` AC-20. Re-verified strict Sphinx (exit 0) and 3 spec vitest suites (28/28). |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| Cross-package TypeScript declaration build order (`packages/core/tsconfig.json`, `packages/pim/tsconfig.json`, `package.json`, `.vscode/tasks.json`) | `packages/pim` calls the 3-argument `api.indicateActor(id, icon, priority)` typed via `jarvis-core` (`"types": "./out/engine/index.d.ts"`) | None required: `packages/core/tsconfig.json` emits `.d.ts` declarations (`declaration: true`), `npm run compile:packages` compiles workspaces alphabetically (`core` before `pim`), `.vscode/tasks.json` (`compile core+pim`, `compile all`) runs `tsc -p packages/core` before `tsc -p packages/pim`, and `node_modules\jarvis-core` in `Crew2` resolves locally to `C:\workspace\jarvis.worktrees\Crew2\packages\core`; `npm run compile:packages` exits 0 at `04695355` |
| Bundling, VSIX packaging, and legacy shim (`packages/core/build.js`, `packages/core/.vscodeignore`, `packages/pim/build.js`, `packages/pim/.vscodeignore`, `packages/core-gh/package.json`) | `packages/core/package.json` adds `jarvis.sortActorsByPriorityOn`/`Off` commands and `view/title` / `commandPalette` menu entries; Core and PIM sources change without new runtime dependencies or static assets | None required on build/ignore configs or `core-gh` (`packages/core-gh/package.json` contributes `{}` as migration shim only): `node packages/core/build.js --minify` (`308.6kb`, exit 0), `node packages/pim/build.js --minify` (`27.0kb`, exit 0), and `npm run lint` (0 errors, exit 0) pass at `04695355`. Because `packages/core/package.json` and package sources change, Quality's clean-tree 6-VSIX build check in `Test Execution` applies |
| CI/CD workflows (`.github/workflows/release.yml`, `.github/workflows/docs.yml`) | Release workflow packages `jarvis-core` before `jarvis-pim`; docs workflow builds Sphinx | None required: `.github/workflows/release.yml` runs `npm run compile` (`tsc -p packages/core`, writing `packages/core/out/engine/*.d.ts`) and `node packages/core/build.js --minify` (preserving `out/engine/*.d.ts` on disk while `.vscodeignore` excludes `**/*.d.ts` from the VSIX) before `cd packages/pim && npx vsce package --no-dependencies` runs `vscode:prepublish` (`npm run compile && npm run bundle`); `.github/workflows/docs.yml` is unaffected |
| `.gitignore` and workspace runtime paths | `jarvis.actors.sortByPriority` context key and `_sortByPriority` sort state | None required: toggle state is strictly session-only in memory (`SPEC_ACTOR_TREE`) and writes no files to `.jarvis/` or the workspace |

## Implementation And Unit Verification

**Status:** done

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Session-only toggle state | `ActorTreeProvider._sortByPriority` defaults `false`; paired commands update it and the context key without persistence | Workspace/global configuration | Matches reset-on-restart behavior and the paired title-bar toggle pattern. |
| Visible-state comparator | Sort by the effective activity/active mark/active indicator tier, then active-entry priority descending, then case-insensitive Actor name | Sort independently of the displayed icon | Sort position follows the node users see; root Actors remain above worktree groups. |
| Additive priority transport | Optional finite priority on Core v2 mark/indicator APIs, normalized to `0`, with PIM `flag=2` and `mail=1` | PIM-specific fields in Core or a breaking API version | Preserves API version 2 and keeps Core agnostic to PIM semantics. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/core/src/engine/actors/actorTreeProvider.ts`, `packages/core/src/extension.ts`, `packages/core/package.json` | Added priority/alphabetical sorting, session-only toggle/context, and title-bar commands | Focused Actor tests @ `5d2b559d`: 125/125 passed |
| `packages/core/src/engine/core/coreApi.ts`, `packages/core/src/engine/core/types.ts` | Added optional finite priority to Core mark/indicator APIs | `npm run compile:packages` @ `5d2b559d`: all workspaces compiled |
| `packages/pim/src/ActorMailStatus.ts` | Ranked flag indicators above mail indicators | Focused PIM/Actor tests @ `5d2b559d`: passed |
| Full repository and packaging | Verified direct behavior and package outputs | `npm test` @ `5d2b559d`: 1,256/1,257; only unrelated `release-notes-publication-system.test.ts` wording assertion failed. `Build-Vsix.ps1`: six VSIX built |

## Test Design

**Status:** done

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Default alphabetical mode is restored by switching off priority mode; a new provider starts alphabetical because toggle state is session-only | system | `US_ACTOR_TREE` AC-10, `REQ_ACTOR_TREE` AC-4/AC-14, `SPEC_ACTOR_TREE` AC-7 | `src/tests/actor-mark.test.ts` |
| Priority mode orders visible `error`, `waiting`, `working`, mark, indicator and idle tiers; higher active mark/indicator priority wins, with alphabetical ties and normalized non-finite priority `0` | system | `REQ_ACTOR_TREE` AC-14, `REQ_ENG_ACTORMARK` AC-1, `REQ_ENG_ACTORINDICATOR` AC-1, `SPEC_ACTOR_TREE` AC-7 | `src/tests/actor-mark.test.ts` |
| Root Actors remain above worktree groups and priority sorting is applied independently within each worktree group | system | `REQ_ACTOR_TREE` AC-14, `SPEC_ACTOR_TREE` AC-7 | `src/tests/actor-mark.test.ts` |
| The title bar contributes one mutually exclusive priority/alphabetical toggle, hides both commands from the palette, and repeated toggles add no refresh | system | `REQ_ACTOR_TREE` AC-14, `SPEC_ACTOR_TREE` AC-7 | `src/tests/actor-mark.test.ts` |
| PIM passes `flag=2` and `mail=1` through the real indicator call while Core remains PIM-agnostic and API version 2 compatible | system | `REQ_ACTOR_MAIL` AC-20, `SPEC_ACTOR_MAIL` AC-15, `REQ_ENG_ACTORINDICATOR` AC-1 | `src/tests/actor-mail.test.ts`, `src/tests/pim-actor-mail-indicators.test.ts` |
| Journey: prepare error/waiting/working, flagged, unread-mail and idle Actors across roots and a worktree group; verify alphabetical default, priority order, root/group boundaries, toggle-back, and reset on Extension Development Host restart from active priority mode | validation | `US_ACTOR_TREE` AC-10, `US_ACTOR_MAIL` AC-4, `REQ_ACTOR_TREE` AC-14, `REQ_ACTOR_MAIL` AC-20 | User validation |

**Validation procedure:** In an Extension Development Host, prepare root Actors with Error, Waiting, Working, flagged-mail, unread-mail and idle states plus a worktree group containing the same mix. At session start verify one ACTORS title-bar toggle and case-insensitive alphabetical order within roots and the group. Click **Sort Actors by Priority** and verify Error > Waiting > Working > flagged > unread mail > idle, with alphabetical tie-breaking and roots still above all worktree groups. Click again to verify toggle-back restores alphabetical order. Enable **Sort Actors by Priority** a second time and confirm the non-alphabetical priority order and priority-mode toggle state immediately before reloading. Reload/restart the Extension Development Host and verify both the alphabetical order and alphabetical-mode toggle state return. A run that reloads after explicit toggle-back does not prove reset and is invalid.

**Evidence:** `npx vitest run src/tests/actor-mark.test.ts src/tests/actor-mail.test.ts src/tests/pim-actor-mail-indicators.test.ts` passed 79 tests in 3 files. Coverage includes provider sorting, visible-state precedence, mark/indicator priority normalization, root/worktree boundaries, PIM `2`/`1` calls, and manifest toggle contribution; User validation covers the live title-bar UX and session-only reset.

## Documentation Impact

**Status:** done

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/core.md` | Documented default alphabetical order, session-only **Sort Actors by Priority** / **Sort Actors Alphabetically** toggle in the ACTORS title bar, two-level priority order (Error, Waiting, Working, marks, indicators, Idle, then alphabetical on ties) within root Actors and worktree groups, and reset on restart | Updated at `1ac084f7`; `docs/build.ps1 -Clean` passed |
| `packages/core/README.md` | Synchronized ACTORS title-bar session-only priority sort toggle description with `docs/user guides/core.md` | Updated at `1ac084f7` |
| `docs/user guides/pim.md` | Documented that under **Sort Actors by Priority**, flagged Actors sort ahead of unread-mail-only Actors and both sort ahead of idle Actors without indicators | Updated at `1ac084f7`; `docs/build.ps1 -Clean` passed |
| `README.md` | Added concise mention of the session-only **Sort Actors by Priority** toggle under Jarvis Core **Actors & sessions** | Updated at `1ac084f7` |
| Remaining owned user-facing docs (`docs/user guides/getting-started.md`, `docs/user guides/index.md`, other package guides/READMEs, `docs/model-considerations.md`) | Swept for obsolete statements about ACTORS sorting or icon priority; no updates needed | Grep sweep across all user-facing docs; no affected statements found |

## Quality Review

**Status:** proceed

**Current judgment:** proceed at `825a91e4`. The correction commits change only requirements and the Contract; the runtime, test sources, and packaging inputs are identical to `af0f90c3`. Both Change findings are resolved. The Project Manager confirmed at 12:33 CET on 2026-12-08 that the Release assertion inherited from `11f1e25b` is non-blocking for K92 and that the User chose to include the repair in K91 (`resources-feature-toggle`); no fix to that test is claimed here.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE | All ten modified Needs in Affected Artifacts; same-document, same-type peers | `analyze_mece.py <ID> --scope same-document` against strict Sphinx data at `825a91e4`: 70 distinct objects including starts; no structural flags. Prior semantic peer review stands except for the corrected criterion identity. | The duplicate criterion at `af0f90c3` is resolved: AC-12 still covers empty state, AC-13 still covers the setting, and the single new AC-14 covers the sort toggle. | Structural analysis is at Need level; criterion identity was verified in RST. Structured coverage data is unavailable. |
| Trace | Same ten starts, both directions, depth 1 | `analyze_trace.py <ID> --direction both --depth 1` at `825a91e4`: 53 distinct objects including starts; 128 edge observations, no unresolved targets. Checked the corrected references against the previously reviewed Actor tree, Engine API, PIM implementation and tests. | Scanner design still references AC-12 for empty state; Actor tree, Engine/PIM ranking and Test Design point to AC-14 for sorting. The revised restart procedure requires a non-alphabetical order and priority toggle state immediately before restart. | Need-level graph; criterion links and the restart procedure required manual verification. |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `actors-tree-sort-toggle`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew2` and `actors-tree-sort-toggle`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

| Test or run | Command and commit | Result |
|---|---|---|
| Full automated suite | `npm test -- --testTimeout 15000` @ `af0f90c3` | 91 files passed, one failed; 1,257 tests passed and one failed. The sole failure is the Release Contract template assertion for an exact phrase naming `ask_user`; both the test and its template input are unchanged from `051fcf31`, which fails the same exact assertion. No sort-related test failed. |
| Strict docs and criterion identity | `sphinx-build -b html -W --keep-going docs docs/_build/html -q` and manual `REQ_ACTOR_TREE` criterion check @ `825a91e4` | Pass. The original AC-12 and AC-13 text matches the branch baseline, AC-14 occurs once, and sorting traces resolve to the new criterion. |
| Affected automated tests | Spec-format, user-story, specification-settlement, Actor sort, Actor mail and PIM indicator suites via `npx --no-install vitest run` with `--testTimeout 15000` @ `825a91e4` | 107/107 in six files. |
| Compilation and six VSIX | `npm run compile:packages`; `node packages/core/build.js --minify`; `vsce package --no-dependencies` per package using installed dependencies @ `af0f90c3` | Pass: all six compiled and packaged. Checked manifests, repository metadata, mains, READMEs, and the two packaged Core ACTORS toggle contributions in `navigation@3`. |
| Windows EDH toolbar and process restart | Local Windows EDH using the unchanged Core bundle @ `825a91e4`; clicked the rendered title-bar actions with isolated root and worktree fixtures | Pass: one action per mode, alphabetical default, mark > flag > mail > idle independently in root and worktree, roots above the group, and manual toggle-back. Re-enabled and observed priority order and the inverse action before closing; a new extension host in the same profile and workspace restored alphabetical order and the priority-enabling action. Activity tiers and real PIM calls are covered by automated tests, not the EDH fixture. `hw-edh` released before User validation. |

When `Quality@Crew2` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/actors-tree-sort-toggle`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test. For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | | |

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After `Quality@Crew2` records `proceed`, `Quality@Crew2` presents the observable outcome directly to the User, and in that same step opens the Contract in the User's editor. The User executes the validation procedures and communicates the decision directly to `Quality@Crew2`, who records it here. If the User accepts, `Quality@Crew2` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew2` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| `US_ACTOR_TREE` AC-10, `US_ACTOR_MAIL` AC-4 | User selected `accepted` for the presented journey: alphabetical default, toolbar priority sort (including flag above unread mail), roots above the worktree group, alphabetical toggle-back, and alphabetical reset on reload from active priority mode. No additional observations or requested changes were supplied. | 2026-12-08 |

**Decision:** accepted

## Closure

**Status:** pending

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `actors-tree-sort-toggle`, and integrates `feature/actors-tree-sort-toggle`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/actors-tree-sort-toggle` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew2` to merge `development` into `feature/actors-tree-sort-toggle`, re-run affected tests, and perform a `Quality@Crew2` delta-check, then squash-merge `feature/actors-tree-sort-toggle` into `development`.

After integration, `Project Manager@` runs `syspilot.contract-statistics`, completes the Closure checklist, sets the header Status `closed` and commits that closure on `development` while still holding `development`. Only after the closure commit exists does `Project Manager@` verify `git -C Crew2 status --short` is empty and `git -C Crew2 checkout --detach development` succeeds (keeping `Crew2` held and escalating if either check fails) before releasing `development` and `Crew2`, so another Contract never touches `development` or `Crew2` before closure is committed and the crew worktree is clean. When more than one crew is active, `Project Manager@` then triggers the two-stage crew Retro for participating roles (update own `context.md`, read same-role peer `context.md`, discuss/escalate contradictions; durable role rules are promoted later via `Admin@` under [Process Change](process-change.md)).

- [ ] Every included artifact or gate has terminal status and completion evidence.
- [ ] Intent and outcome are `approved`.
- [ ] Quality has recorded `proceed`.
- [ ] Open Findings contains `None`.
- [ ] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [ ] The feature branch is squash-integrated into `development`.
- [ ] Current blocker is `none`.
- [ ] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [ ] Header Status is `closed`, committed on `development`, and `Crew2` is verified clean (`git status --short` empty) and detached onto `development` before `development` and `Crew2` are released.

**Final outcome:** pending
