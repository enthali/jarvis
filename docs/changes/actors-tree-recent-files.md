# Change Contract: actors-tree-recent-files

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager@<br>
**Assigned crew:** Crew2<br>
**Current blocker:** none<br>
**Created:** 2026-12-09<br>
- **Operation Mode**: **unattended** - the user is away. When unsure, the actor flags `USER REVIEW REQUIRED` in this document, takes the simplest KISS path that is cheapest to reverse or amend, and keeps the change moving. The PM reviews flagged points once reachable again; decision ownership remains with the actor that made the decision. User Validation stays `pending` until the User returns.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-09 | 23:20 | Project Manager | Architect@Crew2 | Contract initialized; Intent approved; Contract release approved by the User for an unattended start (2026-12-09 23:15 CET). |
| 2026-12-09 | 23:26 | Architect@Crew2 | Admin@Crew2 | Product Specification completed, incorporating User decisions (Context rename, Touched + per-day date nodes directly under Actor with history/calendar icons and independent toggles); strict Sphinx and 3 spec lint suites pass. |
| 2026-12-09 | 23:30 | Admin@Crew2 | Developer@Crew2 | Infrastructure Impact assessed (no build, bundling, `.vscodeignore`, `core-gh`, CI workflow, or `.gitignore`/`WORKSPACE_PATHS` changes required; `Crew2` local toolchain verified clean; noted `TreeItem.resourceUri` mock constructor overload in `src/tests/__mocks__/vscode.ts` and clean-tree 6-VSIX check at Quality Review). |
| 2026-12-09 | 23:42 | Developer@Crew2 | Technical Writer@Crew2 | Implemented `Context` plus lazy Touched/day recent-file trees, AHP history/live updates, filtering, compact relative/External grouping, file metadata/actions, and manifest settings at `cc168833`; 95 files / 1,292 tests pass, all packages compile, lint exits 0, and all six VSIX build. Handing over for documentation impact. |
| 2026-12-09 | 23:43 | Technical Writer@Crew2 | Tester@Crew2 | Updated `README.md`, `packages/core/README.md`, `docs/user guides/core.md`, and `docs/user guides/kanban.md` for the `Context` rename, `Touched` and per-day recent-file nodes, structured-file-tools-only limit, and `jarvis.actors.recentFiles*` settings (`62dc3d2e`); `docs/build.ps1 -Clean` passed. Handing over for test design. |
| 2026-12-09 | 23:45 | Tester@Crew2 | Quality@Crew2 | Completed requirement/system and live validation design for extraction, lazy history, independent toggles, grouping, metadata/actions, expanded-only refresh, and restart persistence. Focused suite passes 37/37. |
| 2026-12-09 | 23:48 | Quality@Crew2 | Architect@Crew2 | Blocked at `ba83921c`: the installed Agent Host's turn format yields no recent files, and the VS Code host ignores the refresh target by object identity. Independent build and 1,296 tests passed but did not cover these boundaries. |
| 2026-12-09 | 23:49 | Architect@Crew2 | Developer@Crew2 | Updated `SPEC_ACTOR_RECENTFILES` for F1 (Agent Host `responseParts[]` with nested completed `toolCall` + `chatState.activeTurn`) and F2 (reference-identity `ActorNode` refresh); strict Sphinx and 3 spec lint suites pass. |
| 2026-12-09 | 23:52 | Developer@Crew2 | Quality@Crew2 | Fixed F1/F2 at `49ccd038`: completed nested host tool calls and `activeTurn` are extracted, and live refresh fires the registered expanded `ActorNode` by reference. Affected 176/176 and full 95 files / 1,297 tests pass; all packages compile/lint and all six VSIX build. Handing over for re-review. |
| 2026-12-09 | 23:54 | Quality@Crew2 | Developer@Crew2 | F1 passed the corrected history boundary probe. F2 still blocks at `3bdc8620`: a full view refresh re-registers the expanded Actor with a new object, but tool completion targets the old reference. |
| 2026-12-09 | 23:57 | Developer@Crew2 | Quality@Crew2 | Fixed post-full-refresh F2 at `cf91da0d`: root/group re-enumeration updates the stored reference for expanded Actors, and live refresh emits the currently registered object. Full 95 files / 1,297 tests pass; all packages compile/lint and six VSIX build. |
| 2026-12-09 | 23:58 | Quality@Crew2 | Developer@Crew2 | Independently verified the F2 production fix for root and worktree Actors. The regression assertion also passes with the old, broken provider; only the reference check distinguishes the revisions. Six VSIX passed inspection. |
| 2026-12-10 | 00:00 | Developer@Crew2 | Quality@Crew2 | Tightened the F2 regression to compare the emitted post-refresh ActorNode to the replacement with `toBe`; control run on the stale-reference mutation failed at that assertion, while the restored fix passed 10/10 (`48e02a37`). No production rework. |
| 2026-12-10 | 00:03 | Quality@Crew2 | Architect@Crew2 | Confirmed F1/F2 technical evidence, including the native VS Code tree probe and the strict reference test. F3 blocks on L0 wording only; keep the visible restart outcome and the existing L1/L2 implementation constraints. |
| 2026-12-10 | 00:04 | Architect@Crew2 | Quality@Crew2 | Resolved F3 in `US_ACTOR_RECENTFILES` AC-2 (L0 retains observable restart outcome; no-hooks/no-Jarvis-store constraint remains at L1/L2); strict Sphinx and 3 spec lint suites pass. |
| 2026-12-10 | 00:05 | Quality@Crew2 | User | Recorded `proceed` at `86a9b2d8`; F3 is closed and prior technical evidence still applies. User Validation remains pending in unattended mode. |
| 2026-12-10 | 03:47 | User | Project Manager@ | Quality recorded the User's direct acceptance of the K95 outcome after the Crew2 Extension Development Host was opened. Integration and closure remain pending. |
| 2026-12-10 | 03:55 | Project Manager | none | Squash-integrated as 8d67d74d; Closure complete; Contract closed. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User decision "ich würde das schon gerne heute starten" (2026-12-09 23:15) after the proposal from Research@Lab (backlog K95); one Contract with two goals, as the User suggested.

### Goal

Two goals in one Contract. (1) The Actors tree lists the files an actor touched, read lazily from its AHP session history: one node per day (today expanded), the files below it, only files that still exist, within a configurable number of days, with a tooltip listing time and kind of each action (`view`, `edit`, `create`), opening through `vscode.open` on a `resourceUri` so icons, Git decorations and custom editors work. (2) The Actors tree node now called `Files` is renamed to `Context` (the actor context folder), and the day nodes sit in their own node beside it.

### Value

Users reviewing what an actor did, for example after an unattended night, open the touched files and Contracts directly instead of searching for them; the history comes from the Agent Host, with no hooks and no own cache, and survives a VS Code restart.

### Scope

In scope: the Actors tree provider, the AHP session-history reader (`subscribe(chat)` snapshot `turns[]` with `startedAt`, and `toolCall` parts with `toolName` and `toolInput` JSON `path`, read when the node is expanded and updated live through `chat/toolCallComplete` while a subscription is open), the existence and day-window filters, the day nodes, the tooltip, the open action and the `Files` to `Context` rename, with matching specification, tests and user documentation. First delivery is a flat file list per day. In scope as the second step of this Contract: a relative folder tree from the actor working folder with compact folders, an `External` group, optionally hiding actor-context files (they are under `Context`), and the context-menu actions Open With, Reveal in Explorer and Reveal in File Explorer. Known limit to state in documentation: only file tools are recorded, so a file changed through a shell command does not appear; the Architect decides whether best-effort recognition of shell commands is worth adding, and records the decision. Out of scope: hooks and any own cache or store.

### Observable Outcome

Tests show that tool calls in a recorded session snapshot become the right day nodes and files, that missing files and files outside the window are dropped, and that malformed `toolInput` is skipped without failing the tree. Validation by the User in a live Extension Development Host: expand an actor with real history, see today expanded, hover for the actions, open a file and a Contract, and see the renamed `Context` node.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved (User 2026-12-09) | approved |
| Contract release | yes | User | User authorization to start the change; User authorized starting the change in unattended mode including Contract release (2026-12-09 23:15 CET) | approved |
| Version control | yes | Project Manager | Local branch `feature/actors-tree-recent-files`; squash-integrated into `development` at closure; the branch is retained | merged |
| Product specification | yes | Architect | Added `US_ACTOR_RECENTFILES`, `REQ_ACTOR_RECENTFILES`, `SPEC_ACTOR_RECENTFILES`; updated `US_ACTOR_FILES_TREE`, `REQ_ACTOR_FILES_TREE`, `SPEC_ACTOR_FILES`, `SPEC_ACTOR_CONTEXTMENU`, `REQ_CFG_GROUPS`, `SPEC_CFG_MANIFEST`, `SPEC_COM_CLIENTMODULE`; strict Sphinx exit 0 and 3 spec lint suites 28/28 pass | done |
| Infrastructure impact | yes | Admin | Confirmed no build/bundling, `.vscodeignore`, `core-gh`, CI workflow, or `.gitignore`/`WORKSPACE_PATHS` changes required; `Crew2` local `compile:packages`, `core/build.js --minify`, `lint`, and baseline Vitest suites verified at `aa8372db` | done |
| Documentation impact | yes | Technical Writer | Updated `README.md`, `packages/core/README.md`, `docs/user guides/core.md`, and `docs/user guides/kanban.md` at `62dc3d2e`; `docs/build.ps1 -Clean` passed | done |
| Implementation and unit verification | yes | Developer | Recent-file tree implementation and AHP bridge verified at `cc168833`; 95 files / 1,292 tests pass, all workspaces compile, lint exits 0, and six VSIX build | done |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | done (see Test Design) |
| Quality review and test execution | yes | Quality | `proceed` at `86a9b2d8`: all findings resolved; 1,297 tests, strict docs, six inspected VSIX and isolated Windows EDH evidence apply | proceed |
| User validation | yes | User | User approved K95 directly in chat on 2026-12-10 at 03:47 CET after the Crew2 Extension Development Host was opened | accepted |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | pending |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `actors-tree-recent-files` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@Crew2` acquires `main` only during Release `Publication`). Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew2` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `actors-tree-recent-files`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew2` and all `Current responsibility` writes on `feature/actors-tree-recent-files` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew2` is verified clean (`git -C Crew2 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `actors-tree-recent-files`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew2` clean-tree + detach verification onto `development` before releasing `development` and `Crew2` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | not applicable: the change reads AHP history and renders a tree, tested with unit and fixture tests and the isolated EDH. |
| `hw-win-sandbox` (Windows Sandbox VM) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | not applicable: the change reads AHP history and renders a tree, tested with unit and fixture tests and the isolated EDH. |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | Acquire for `actors-tree-recent-files` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `actors-tree-recent-files`) and release immediately after the run — always before handoff, `User Validation`, or integration; or `not applicable` when no shared-profile run is needed (an isolated EDH needs no hold). |

## Product Specification

**Status:** done

### Affected Artifacts

Built with the project's impact skill (`get_need_links.py`). Record the query and give every reported ID one row with its disposition; add by hand the artifacts the query cannot report, such as new ones. The query output is a candidate list, not a complete scope.

Impact query: `REQ_ACTOR_FILES_TREE`, `REQ_ACTOR_TREE`, `REQ_COM_CLIENT` (pre-edit) and `REQ_ACTOR_RECENTFILES` (post-edit); direction `both`; depth `2`.

| Artifact | Change | Rationale |
|---|---|---|
| `US_ACTOR_FILES_TREE` (`docs/userstories/us_actor.rst`) | modified | Renamed `Files` category to `Context` in story text and AC-1, AC-7, AC-8. |
| `US_ACTOR_RECENTFILES` (`docs/userstories/us_actor.rst`) | added | New L0 user story for Actor `Touched` and per-day recent-file nodes, independent toggles, compact relative folders + `External`, tooltips, opening via VS Code standard handling, live refresh, and structured-file-tools-only boundary. |
| `REQ_ACTOR_FILES_TREE` (`docs/requirements/req_actor.rst`) | modified | Renamed `Files` -> `Context` (`jarvisActorFileCategory:context`); Actor children order is `Agent` (conditional), `Context` (always), `Touched` (optional), per-day date nodes (optional). |
| `REQ_ACTOR_RECENTFILES` (`docs/requirements/req_actor.rst`) | added | Requirements for lazy read-only AHP history, structured file tools (`view`, `edit`, `create`), `jarvis.actors.recentFilesDays` (7), `jarvis.actors.recentFilesShowTouched` (`true`), `jarvis.actors.recentFilesShowByDate` (`true`), `jarvis.actors.recentFilesHideContext` (`true`), calendar/history icons, file-count descriptions, compact folder tree + `External`, tooltips, `resourceUri` + `vscode.open`, `jarvisActorRecentFile` context menu, and live refresh on `chat/toolCallComplete`. |
| `REQ_CFG_GROUPS` (`docs/requirements/req_cfg.rst`) | modified | Added `jarvis.actors.recentFilesDays`, `jarvis.actors.recentFilesShowTouched`, `jarvis.actors.recentFilesShowByDate`, and `jarvis.actors.recentFilesHideContext` to AC-6 (Actors group). |
| `SPEC_ACTOR_FILES` (`docs/design/spec_actor.rst`) | modified | Renamed category `'files'` -> `'context'` (`jarvisActorFileCategory:context`) and wired `buildRecentNodes(actor)` directly under `actorChildren`. |
| `SPEC_ACTOR_RECENTFILES` (`docs/design/spec_actor.rst`) | added | Design spec for `packages/core/src/engine/ahp/recentFiles.ts` (`extractRecentFileTouches`, `groupRecentFilesByDay`, `groupRecentFilesFlat`, `buildFileTree`, no `vscode` import), `AhpClient.readActorChatHistory` + `onToolCallComplete`, and `ActorTreeProvider` nodes (`actorRecentTouched`, `actorRecentDay`, `actorRecentFolder`, `actorRecentFile`). |
| `SPEC_ACTOR_CONTEXTMENU` (`docs/design/spec_actor.rst`) | modified | Added `jarvisActorRecentFile` context menu (`jarvis.openActorRecentFileWith`, `jarvis.revealInExplorer`, `jarvis.revealInOS`) and generalized `itemUri(n)` for `ActorRecentFileNode`. |
| `SPEC_CFG_MANIFEST` (`docs/design/spec_cfg.rst`) | modified | Added the four `jarvis.actors.recentFiles*` settings to the `Actors` group schema and linked `REQ_ACTOR_RECENTFILES`. |
| `SPEC_COM_CLIENTMODULE` (`docs/design/spec_com.rst`) | modified | Documented `readActorChatHistory(actorName, workingFolder)` and `onToolCallComplete(listener)` on `AhpClient` (retaining strict no-`vscode` boundary in `engine/ahp/`). |
| `MOD_ACTOR`, `US_ACTOR_TREE`, `REQ_ACTOR_TREE`, `REQ_ACTOR_AGENT_DISCOVERY`, `REQ_ACTOR_CONTEXTACTIONS`, `REQ_ACTOR_CREATE`, `REQ_ACTOR_CREATETOOL`, `REQ_ACTOR_INITPROMPT`, `REQ_ACTOR_MAIL`, `REQ_ACTOR_SCHEMA`, `REQ_ACTOR_WHOAMI`, `REQ_ACTOR_WORKTREE`, `REQ_COM_AGENTHOST`, `REQ_COM_CLIENT`, `REQ_COM_LOG`, `REQ_COM_STATE`, `REQ_CFG_FOLDERPATHS`, `REQ_CFG_MCPDEFAULTOFF`, `REQ_CFG_RENAMES`, `REQ_CFG_SCANINTERVAL`, `REQ_CFG_TOGGLES`, `REQ_ENG_ACTORINDICATOR`, `REQ_ENG_ACTORMARK`, `REQ_EXP_REACTIVECACHE`, `REQ_EXP_TREEVIEW`, `REQ_MSG_EDITORPLACEMENT`, `REQ_MSG_LOGSETTING`, `REQ_OLK_CATENABLE`, `REQ_OLK_ENABLE`, `REQ_OLK_TASKENABLE`, `SPEC_ACTOR_AGENT_DISCOVERY`, `SPEC_ACTOR_SCANNER`, `SPEC_ACTOR_TREE`, `SPEC_AUT_SCHEDULERLOOP`, `SPEC_CFG_IGNOREMANAGER`, `SPEC_COM_OPEN`, `SPEC_OLK_SETTINGS`, `US_CFG_GROUPS`, `US_COM_NAME`, `US_COM_SEND`, `US_EXP_SIDEBAR` | no change | Neighboring Needs reported at depth 2; behavior and contracts remain unchanged and compatible. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| Node hierarchy under each Actor (User decisions 2026-12-09 23:19, 23:20, 23:24) | Decided: under each Actor node, children are `Agent` (conditional), `Context` (renamed from `Files`), then `Touched` (codicon `history`, `Collapsed`, compact relative folder tree + `External`), then per-day date nodes (`YYYY-MM-DD`, codicon `calendar`, today `Expanded`, older `Collapsed`, compact relative folder tree + `External`). Both `Touched` and date nodes share the same data source and filters and are independently toggleable via `jarvis.actors.recentFilesShowTouched` (default `true`) and `jarvis.actors.recentFilesShowByDate` (default `true`) so Pantheon can turn date nodes off. Date nodes and `Touched` show a file-count description (`Today · N file(s)` / `N file(s)`) so they stand apart from `Context`. |
| Shell-command recognition (`USER REVIEW REQUIRED`) | Decision: **no** best-effort shell-command recognition. Shell commands have arbitrary quoting, redirections, pipelines, and working directories; heuristic parsing produces false positives and false negatives, violating KISS and eroding trust. Extraction stays strictly to structured file tools (`view`, `edit`, `create` with a valid string `path` in `toolInput`), and Technical Writer states this limit in user documentation. |
| Default for `jarvis.actors.recentFilesHideContext` (`USER REVIEW REQUIRED`) | Decision: default `true`. Files inside `actor.folder` are already directly browsable under `Context`; hiding them by default keeps `Touched` and date nodes focused on workspace work, and toggling the boolean is trivial to reverse. |
| Read-only AHP history & no-`vscode` boundary | `readActorChatHistory` uses `listActorChatSessions(workingFolder)` + `subscribe(session)` + `subscribe(chat)` without creating a session or restoring archived chats. Pure extraction/grouping/tree logic lives in `packages/core/src/engine/ahp/recentFiles.ts` with zero `vscode` imports (`REQ_COM_CLIENT` AC-2). No hooks and no persistent cache/store are introduced. |
| Test landmark for Developer | `src/tests/kanban-actor-menu-when.test.ts` asserts `category: 'agent' | 'files'` and `jarvisActorFileCategory:files`; Developer must update it for `'context'` and confirm Kanban's `when` clause remains scoped to `jarvisActor`. |
| Specification validation | Strict Sphinx (`sphinx-build -b html -W --keep-going -E -q docs docs/_build/html`) exited 0; `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` passed 3/3 files, 28/28 tests. |
| F1/F2 specification alignment (2026-12-09 23:49) | Updated `SPEC_ACTOR_RECENTFILES` (AC-1, AC-4, AC-6) so `readActorChatHistory` includes `chatState.activeTurn` alongside `chatState.turns[]`, `extractRecentFileTouches` reads the installed Agent Host's `responseParts[]` (`kind === 'toolCall'` with nested completed `toolCall`), and `refreshChat` targets the exact registered `ActorNode` object reference returned by `getChildren()`. Re-validated with strict Sphinx (exit 0) and 3 spec lint suites (28/28). |
| F3 L0 wording cleanup (2026-12-10 00:04) | Removed the implementation mechanism ("without hooks or a Jarvis-owned cache") from `US_ACTOR_RECENTFILES` AC-2 so L0 states only the observable restart outcome ("qualifying history remains available after a VS Code restart"), while preserving the no-hooks/no-Jarvis-store constraint in `REQ_ACTOR_RECENTFILES` and `SPEC_ACTOR_RECENTFILES`. Re-validated with strict Sphinx (exit 0) and 3 spec lint suites (28/28). |

## Infrastructure Impact

**Status:** done

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| Build, TypeScript compilation & bundling (`package.json`, `packages/core/tsconfig.json`, `packages/core/build.js`, `.vscode/tasks.json`, `packages/core/src/engine/index.ts`) | None — `packages/core/src/engine/ahp/recentFiles.ts` (pure TS, no `vscode` import) and updates to `packages/core/src/engine/ahp/{client.ts,messagePath.ts}`, `actorTreeProvider.ts`, and `extension.ts` stay internal to `packages/core` with no new npm dependencies or cross-package `.d.ts` API changes, and bundle into `packages/core/out/extension.js` via esbuild (`entryPoints: ['src/extension.ts']`). | No infrastructure change required. Verified in `C:\workspace\jarvis.worktrees\Crew2` at `aa8372db`: `node_modules\jarvis-core` resolves locally to `C:\workspace\jarvis.worktrees\Crew2\packages\core`, `npm run compile:packages` exits `0` across all 6 workspaces, and `node packages/core/build.js --minify` succeeds (`310.4kb`, exit `0`). |
| Extension manifests & VSIX packaging (`packages/core/package.json`, `packages/core/.vscodeignore`, `packages/core-gh/package.json`, `packages/kanban/package.json`) | No packaging/ignore/shim infrastructure change — `packages/core/.vscodeignore` already excludes `src/**`, `**/*.d.ts`, `**/*.map`, `packages/core-gh/package.json` contributes `{}` as migration shim, and `packages/kanban/package.json` scopes `jarvis.createKanbanBoard` to `viewItem == jarvisActor` (unaffected by `jarvisActorFileCategory:context` or `jarvisActorRecent*`). `Developer@Crew2` adds the specified `contributes.configuration`, `contributes.commands`, and `contributes.menus` entries in `packages/core/package.json`. | No infrastructure change required. Because `packages/core/package.json` and `packages/core` sources change, Quality's clean-tree 6-VSIX packaging check in `Test Execution` applies at `Quality Review`. |
| Linting & test runner (`eslint`, `vitest.config.ts`, `src/tests/__mocks__/vscode.ts`) | ESLint and `vitest.config.ts` (`@engine` -> `packages/core/src/engine`, `'vscode'` -> `src/tests/__mocks__/vscode.ts`) cover the new module and tests without config edits. Note for `Developer@Crew2`: mock `TreeItem` in `src/tests/__mocks__/vscode.ts` currently takes `(label: string | undefined, collapsibleState?)` without handling the `new vscode.TreeItem(resourceUri: vscode.Uri, collapsibleState?)` overload or declaring `resourceUri`; extend the mock alongside unit tests if that constructor overload or typed field is used. | No runner/linter config change required. Verified `npm run lint` (`0` errors, `273` pre-existing warnings, exit `0`) and `npx vitest run src/tests/kanban-actor-menu-when.test.ts src/tests/ui-improvements.test.ts src/tests/ahp-client.test.ts` (`3/3` files, `58/58` passed) at `aa8372db`. |
| CI/CD workflows & repository ignore rules (`.github/workflows/release.yml`, `.github/workflows/docs.yml`, `.gitignore`, `packages/core/src/engine/core/configPaths.ts`) | None — recent-file history is read lazily over AHP WebSocket with only an in-memory `Set<string>` of subscribed chat IDs; zero hooks, zero persistent cache/store, and zero new `.jarvis/` runtime files are created. | No change required. Inspected `.github/workflows/release.yml`, `.github/workflows/docs.yml`, `.gitignore` (`# BEGIN JARVIS MANAGED` and `testdata/.jarvis/`), and `WORKSPACE_PATHS` in `configPaths.ts`. |

## Implementation And Unit Verification

**Status:** done

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Pure history transformation | `recentFiles.ts` owns extraction, calendar-window filtering/deduplication, and folder-tree compaction without importing VS Code | Implement transformation inside the tree provider | The rules are deterministic and directly unit-testable without a live Agent Host or DOM. |
| Lazy AHP history | `readActorChatHistory` reads the newest non-archived matching session and its default chat snapshot without creation/restoration | Use `findActorChat` or create a chat | Reuses existing session discovery while preserving the read-only/no-create requirement. |
| Live refresh scope | Remember expanded Actor-to-chat mappings in memory and refresh the Actor on `chat/toolCallComplete` | Persistent cache or global refresh on every tool call | Matches expanded-state UX without storing recent files or refreshing unrelated Actors. |
| File identity and actions | Recent leaves carry `resourceUri`, `vscode.open`, plain tooltip metadata, and dedicated context values for Open With/Reveal actions | Reuse plain Actor file nodes and `openActorFile` | VS Code receives native file identity and the specified recent-file action semantics. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/core/src/engine/ahp/recentFiles.ts` | Added structured-tool extraction, local-day grouping, existence/context filtering, Windows dedup, and compact relative/External trees | `src/tests/actor-recent-files.test.ts` and full `npm test` @ `cc168833`: 95 files / 1,292 tests passed |
| `packages/core/src/engine/ahp/client.ts`, `packages/core/src/engine/ahp/messagePath.ts` | Added read-only Actor history and tool-complete listener bridge | AHP/recent integration tests and `npm run compile:packages` @ `cc168833`: pass |
| `packages/core/src/engine/actors/actorTreeProvider.ts`, `packages/core/src/extension.ts`, `packages/core/package.json` | Added Context rename, lazy Touched/day/file nodes, settings, live refresh, `resourceUri`, and recent-file actions | Focused Actor-tree set 171/171; full suite 95 files / 1,292 tests; six VSIX built |
| `packages/core/src/engine/ahp/recentFiles.ts`, `packages/core/src/engine/ahp/messagePath.ts`, `src/tests/actor-recent-files.test.ts` | Added Agent Host `responseParts`/nested `toolCall`/completed-status and `activeTurn` extraction with wire-faithful fixtures | `npm test` @ `49ccd038`: 95 files / 1,297 tests passed |
| `packages/core/src/engine/actors/actorTreeProvider.ts`, `packages/core/src/extension.ts`, `src/tests/actor-recent-files.test.ts` | Stored exact expanded Actor node references and refreshed only that matching expanded node | Affected 176/176 and full 1,297 tests @ `49ccd038` passed; six VSIX built |

## Test Design

**Status:** done

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Structured `view`/`edit`/`create` calls with valid string paths extract once; relative paths resolve against the Actor working folder; malformed input, invalid/blank paths, shell tools, and missing timestamps are skipped without throwing | system | `US_ACTOR_RECENTFILES` AC-7, `REQ_ACTOR_RECENTFILES` AC-2, `SPEC_ACTOR_RECENTFILES` extraction AC | `src/tests/actor-recent-files.test.ts` |
| History is read lazily/read-only from the newest non-archived matching Actor session, never creates/restores a chat, and `chat/toolCallComplete` reports the chat for live refresh | system | `REQ_ACTOR_RECENTFILES` AC-1/AC-8, `SPEC_COM_CLIENTMODULE`, `SPEC_ACTOR_RECENTFILES` AHP bridge | `src/tests/actor-recent-files.test.ts` |
| `Touched` and date views apply independent toggles to the same data, use file counts and history/calendar icons, omit missing/out-of-window/context files, deduplicate case-insensitively on Windows, and expand today while collapsing older dates | system | `US_ACTOR_RECENTFILES` AC-1/AC-2, `REQ_ACTOR_RECENTFILES` AC-3..AC-5 | `src/tests/actor-recent-files.test.ts` |
| Relative files compact single-child folders, retain direct files, group external files, and sort folders/files deterministically under both `Touched` and date nodes | system | `US_ACTOR_RECENTFILES` AC-5, `REQ_ACTOR_RECENTFILES` AC-6, `SPEC_ACTOR_RECENTFILES` tree-building AC | `src/tests/actor-recent-files.test.ts` |
| Recent leaves carry `resourceUri`, native `vscode.open`, full path plus chronological touch tooltip, recent-file context value, and Open With/Reveal context menus hidden from the palette | system | `US_ACTOR_RECENTFILES` AC-3/AC-4, `REQ_ACTOR_RECENTFILES` AC-5/AC-7, `SPEC_ACTOR_CONTEXTMENU` | `src/tests/actor-recent-files.test.ts`, `src/tests/entity-tree-context-menu.test.ts` |
| Live completion refreshes only an expanded Actor whose remembered chat matches; collapsing it stops refresh, with no persistent file cache introduced | system | `US_ACTOR_RECENTFILES` AC-6, `REQ_ACTOR_RECENTFILES` AC-8, `SPEC_ACTOR_RECENTFILES` live notification | `src/tests/actor-recent-files.test.ts` |
| Journey: expand an Actor with existing AHP history, inspect today's expanded day and older collapsed days, hover/open a `view`/`edit`/`create` file, verify compact relative and External grouping, then perform a new structured file action and see the expanded Actor refresh; restart and confirm history remains visible | validation | `US_ACTOR_RECENTFILES` AC-1..AC-7, `REQ_ACTOR_RECENTFILES` AC-1..AC-8 | User validation |

**Validation procedure:** In a real Extension Development Host with an Actor chat that has recent `view`, `edit`, and `create` calls, first verify the Actor children order: Agent when present, `Context`, `Touched`, then date nodes newest first. Confirm today is expanded and prior dates collapsed, only existing/in-window files appear, and Actor-context files follow the `recentFilesHideContext` setting. Hover file leaves to verify the full path and chronological `HH:MM kind` / `YYYY-MM-DD HH:MM kind` records. Open a file, then use Open With, Reveal in Explorer, and Reveal in File Explorer. Verify compact relative folders and `External`, then make one more structured file call while the Actor is expanded and confirm the tree updates; collapse it and confirm later unrelated tool completion does not refresh it. Restart VS Code and confirm the same history is read again. Separately verify a shell-only file change is not shown.

**Evidence:** `npx vitest run src/tests/actor-recent-files.test.ts src/tests/entity-tree-context-menu.test.ts src/tests/kanban-actor-menu-when.test.ts` passed 37 tests in 3 files. Coverage includes malformed/unsupported extraction, independent toggles, today/older expansion, expanded-only live refresh, compact/External grouping, native open/resource URI, and recent-file menu wiring.
| {test ID or title} | system / validation | {REQ or US ID} | {test file or procedure} |

## Documentation Impact

**Status:** done

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/core.md` | Documented `Context` rename (from `Files`), `Touched` and per-day `YYYY-MM-DD` recent-file nodes, lazy AHP history + live updates, compact relative folder tree + `External`, tooltips, context actions, structured-file-tools-only limit (`view`/`edit`/`create`, no shell-command tracking), `jarvis.actors.recentFiles*` settings, and updated 0.32.0 hook-removal notes | Updated at `62dc3d2e`; `docs/build.ps1 -Clean` passed |
| `packages/core/README.md` | Synchronized `Context` rename, `Touched` and per-day recent-file nodes, structured-file-tools-only limit, settings, and hook-removal notes with `docs/user guides/core.md` | Updated at `62dc3d2e` |
| `docs/user guides/kanban.md` | Updated Actor **Files** category reference to **Context** category | Updated at `62dc3d2e`; `docs/build.ps1 -Clean` passed |
| `README.md` | Updated Actor **Files** category references under Jarvis Kanban to **Context** category | Updated at `62dc3d2e` |
| Remaining owned user-facing docs (`docs/user guides/getting-started.md`, `docs/user guides/index.md`, other package guides/READMEs, `docs/model-considerations.md`) | Swept for obsolete statements about `Files` category and Recently Touched Files; no further updates needed | Grep sweep across all user-facing docs; no affected statements found |

## Quality Review

**Status:** proceed

**Current judgment:** `proceed` at `86a9b2d8`. F1/F2 are covered by the history and strict reference probes, the full suite and the isolated Windows EDH. F3 is closed: L0 now describes the visible restart outcome, while L1/L2 keep the no-hook/no-Jarvis-store constraints. This wording change does not affect the prior build, packaging or runtime evidence. The EDH used wire-shaped history, not an authenticated Actor chat; the User still validates the real Actor journey and restart.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE | `same-document` for the ten changed or added Needs in Affected Artifacts | `analyze_mece.py <ID> --scope same-document` @ `e3d7f4a5`: no structural findings across 70 distinct peer IDs. Screened peers by responsibility and compared relevant clauses on Context, Actor actions, settings, and AHP session ownership. Rechecked the sole clause change at `86a9b2d8`. | Context owns actor-folder browsing; recent history is separate and limited to its two presentation choices. F3 is closed: L0 states the outcome, not the mechanism. | Structural coverage claims are unavailable; semantic assessment concerns obligations affected by the Change, not a re-review of unrelated peer clauses. |
| Trace | Same ten starting Needs, both directions, depth 1 | `analyze_trace.py <ID> --direction both --depth 1` @ `e3d7f4a5`: 49 distinct examined IDs, 68 distinct directed edges, no unresolved targets. Reviewed the recent-files story, requirement and design chain and read linked boundaries for the Actor tree, configuration, AHP, Context actions and file opening. At `86a9b2d8`, only the L0 wording changed; links, L1 and L2 are unchanged. | Native recent-file opening does not change `jarvis.openActorFile` or its Content-column policy. F1/F2 technical evidence aligns with the corrected design; F3 preserves both the restart outcome at L0 and the implementation constraints at L1/L2. | Graph evidence does not replace a runtime test; authenticated Agent Host transport and a user's actual restart were not exercised. |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `actors-tree-recent-files`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew2` and `actors-tree-recent-files`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Full Vitest suite | `npx --no-install vitest run --testTimeout 15000` @ `ba83921c` | Pass: 95 files, 1,296 tests. Neither blocker is caught by the current fixtures. |
| Strict Sphinx and package compilation | `python -m sphinx -b html docs docs/_build/html -W --keep-going -E -q`; `npm run compile:packages` @ `ba83921c` | Both exit 0. |
| Production extractor and TreeDataProvider probes | Compiled modules from `ba83921c`; wire shape verified against the installed VS Code 1.150.0 Agent Host (`c1c08d4bc3`); refresh lookup confirmed in its `ExtHostTreeView._getHandlesToRefresh` | F1: existing `README.md`, `responseParts: [{kind: 'toolCall', toolCall: {status: 'completed', toolName: 'edit', toolInput: '{"path":"README.md"}'}}]` extracts 0; same tool in flattened `parts` extracts 1. F2: remember an expanded Actor returned by `getChildren()`, load its history, then invoke `refreshChat` for its chat; the emitted object is not the registered object and resolves no handle. |
| Corrected revision checks | `npx --no-install vitest run src/tests/actor-recent-files.test.ts src/tests/ahp-message-path.test.ts src/tests/ui-improvements.test.ts --testTimeout 15000`; strict Sphinx and `npm run compile:packages` @ `3bdc8620` | 66/66 targeted tests pass; strict Sphinx and package compilation exit 0. |
| Corrected production probes | Compiled `MessagePath`, extractor and provider @ `3bdc8620`; VS Code 1.150.0 `ExtHostTreeView` and main-thread tree identity code @ `c1c08d4bc3` | History: 2 expected files (persisted and completed active call); running call omitted. Refresh: first registered object resolves; after `refresh()` and root/Actor `getChildren()` without collapse, the emitted object is still the first one and the current registration resolves no handle. VS Code refreshes and retains expansion by handle, not by the provider object's identity. |
| F2 strict differential probe | Compiled `cf116ceb` provider versus the `3bdc8620` provider transpiled from git; root and worktree Actors, full refresh and re-fetch without collapsing | Strict reference check fails on `3bdc8620` and passes on `cf116ceb` for both paths; unrelated chat and collapsed Actor do not refresh. The submitted structural assertion passes on both revisions. |
| Strict Sphinx and six-VSIX check | `python -m sphinx -b html docs docs/_build/html -W --keep-going -E -q`; clean `npm ci`, `npm run compile`, Core minified bundle, `vsce package --no-dependencies` for all six packages @ `cf116ceb` | Pass. Verified each archive CRC, package identity, repository manifest field, README and extension entry point. Temporary archives removed. |
| Final regression and full suite | `npx --no-install vitest run --testTimeout 15000` @ `e3d7f4a5` | 95 files, 1,297 tests pass. Verified that `refreshed[1]` now uses `toBe(replacement)`; the stale production control is rejected by strict identity as independently demonstrated above. Production package inputs are unchanged from `cf116ceb`; the six-VSIX evidence still applies. |
| Isolated Windows EDH | VS Code 1.150.0 with disposable profile/workspace, compiled Core `ActorTreeProvider` and `MessagePath` @ `e3d7f4a5`, and wire-shaped Agent Host responses | Pass: Context and today's node were present; a full refresh replaced the element without collapsing the Actor; the next completion added the existing file from the active turn; its tooltip identified the action and `vscode.open` opened the correct file. Requests were read-only. Profile removed; no shared-profile lock acquired. This is not an authenticated Actor session or User Validation. |
| F3 wording recheck | Strict Sphinx; `npx --no-install vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts --testTimeout 15000` @ `86a9b2d8` | Both pass; 28/28 assertions. Only the story wording and Contract changed since technical verification; package, test, requirement and design inputs did not change. |

When `Quality@Crew2` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/actors-tree-recent-files`.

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
| Overall K95 outcome: recent files in ACTORS (`US_ACTOR_RECENTFILES`) and the Context rename (`US_ACTOR_FILES_TREE`); Crew2 Extension Development Host opened at `ffaecc78` | The User replied “Perfekt freue mich schon auf die Release - Approved” directly to Quality. No per-criterion observations, restart result, or requested changes were supplied. | 2026-12-10 03:47 CET |

**Decision:** accepted

## Closure

**Status:** complete

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `actors-tree-recent-files`, and integrates `feature/actors-tree-recent-files`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/actors-tree-recent-files` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `CrewN` to merge `development` into `feature/actors-tree-recent-files`, re-run affected tests, and perform a `Quality@Crew2` delta-check, then squash-merge `feature/actors-tree-recent-files` into `development`.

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

**Final outcome:** The Actors tree shows `Context` (renamed from `Files`), a `Touched` node and calendar-icon date nodes (today expanded) built from the actor's AHP session history, filtered to existing files within a configurable window, with both views switchable by settings. Accepted directly by the User in the Crew2 Extension Development Host. Squash-integrated into `development` as `8d67d74d` after merging `K26` into the branch (1,310 tests passed); statistics in `.syspilot/stats/actors-tree-recent-files-stat.md` (window overlaps other crews' sessions). PM review of the two `USER REVIEW REQUIRED` points: no shell-command recognition (limit documented, consistent with the User's remark on hooks) and `recentFilesHideContext` default `true` both stay as decided.
