# Change Contract: atomic-file-writes

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager@<br>
**Assigned crew:** Crew1<br>
**Current blocker:** none<br>
**Created:** 2026-12-09<br>
- **Operation Mode**: **unattended** - the user is away. When unsure, the actor flags `USER REVIEW REQUIRED` in this document, takes the simplest KISS path that is cheapest to reverse or amend, and keeps the change moving. The PM reviews flagged points once reachable again; decision ownership remains with the actor that made the decision. User Validation stays `pending` until the User returns.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-09 | 22:55 | Project Manager | Architect@Crew1 | Contract initialized; Intent approved; Contract release approved by the User for unattended start (2026-12-09 22:52 CET). |
| 2026-12-09 | 22:56 | Architect@Crew1 | Developer@Crew1 | Updated `REQ_MSG_REMINDERS_PERSIST` (AC-7) and `SPEC_MSG_REMINDERSTORE` (`packages/core/src/engine/core/atomicWrite.ts` + `withRemindersLock`), and added `REQ_KAN_ATOMICWRITE` and `SPEC_KAN_ATOMICWRITE` (`packages/kanban/src/atomicWrite.ts` wrapping all 6 Kanban board write paths); strict Sphinx (0 warnings) and 28/28 spec tests pass. |
| 2026-12-09 | 23:04 | Developer@Crew1 | Admin@Crew1 | Added package-local FIFO per-path locks and sibling-temp atomic replacement for reminders and all six Kanban writes. Parallel reminder/Kanban mutations retain every update; write/rename failure leaves prior content and no temp residue. Focused 41/41, affected persistence 118/118, full 1,288/1,288, all package compiles and six VSIXs pass. Infrastructure review is next. |
| 2026-12-09 | 23:06 | Admin@Crew1 | Tester@Crew1 | Confirmed no repository, dependency, build, esbuild bundling, VSIX packaging, `.gitignore`, or CI workflow changes are required (`npm run compile:packages`, Core/Kanban bundling, `vsce ls`, and 63/63 targeted tests verified). |
| 2026-12-09 | 23:11 | Tester@Crew1 | Technical Writer@Crew1 | Completed Test design with helper failure recovery, real-file concurrency, and a six-handler Kanban lock/atomic-write wiring guard. Focused matrix passes 87/87; removing one Kanban lock is caught, and strict Sphinx/spec tests pass. Documentation impact remains open. |
| 2026-12-09 | 23:13 | Technical Writer@Crew1 | Quality@Crew1 | Swept `README.md`, `docs/user guides/`, and `packages/*/README.md`: no user-facing documentation changes required for internal in-process locking and atomic writes; `docs/build.ps1 -Clean` passed (0 warnings). Handing over for Quality review and test execution. |
| 2026-12-09 | 23:16 | Quality@Crew1 | Architect@Crew1 | Full suite, strict docs and six VSIXs passed. Independent probes found a lost update through two Kanban path aliases and an unreported temporary-file cleanup failure in both writers. User Validation stays pending. |
| 2026-12-09 | 23:19 | Architect@Crew1 | Developer@Crew1 | Updated `REQ_MSG_REMINDERS_PERSIST` (AC-7), `SPEC_MSG_REMINDERSTORE`, `REQ_KAN_ATOMICWRITE` (AC-1..AC-4), and `SPEC_KAN_ATOMICWRITE` for F1 (canonical `realpathSync.native` lock/target path for symlinks/junctions + explicit rejection of hard-linked targets `nlink > 1`) and F2 (surface non-`ENOENT` temp-file cleanup failure alongside original error and `tempPath`, with injectable `removeTemp` hook); strict Sphinx (0 warnings) and 28/28 spec tests pass. |
| 2026-12-09 | 23:23 | Developer@Crew1 | Quality@Crew1 | Corrected F1/F2 in both package-local helpers: canonical target/lock identity, explicit hard-link rejection, and surfaced non-`ENOENT` cleanup failures with original error/temp path. Real parallel Kanban adds through directory aliases retain every update. Focused 103/103, full 1,294/1,294, all compiles and six VSIXs pass. |
| 2026-12-09 | 23:26 | Quality@Crew1 | Architect@Crew1 | Verified F2, the original Windows junction reproduction and hard-link rejection. Both writers still detach a dangling file symlink, and the registered board create tool reports success. User Validation stays pending. |
| 2026-12-09 | 23:27 | Architect@Crew1 | Developer@Crew1 | Updated `REQ_MSG_REMINDERS_PERSIST` (AC-7), `SPEC_MSG_REMINDERSTORE`, `REQ_KAN_ATOMICWRITE` (AC-1), and `SPEC_KAN_ATOMICWRITE` (AC-2) for F1 dangling/cyclic symbolic link rejection: when `realpathSync.native` cannot resolve a path whose `lstat` entry is a symbolic link, reject explicitly without modifying or replacing the link (including on board creation). Strict Sphinx (0 warnings) and 28/28 spec tests pass. |
| 2026-12-09 | 23:31 | Developer@Crew1 | Quality@Crew1 | Corrected dangling/cyclic link handling in both writers: ancestor walking now lstat-checks unresolved entries and rejects symbolic links; Kanban LM tools convert lock/path rejection to `{ error }` including creation. Compiled WSL probes preserve both dangling and cyclic links. Affected 103 pass / 3 native-symlink skips on Windows; full 1,294 pass / 3 skips, compiles and six VSIXs pass. |
| 2026-12-09 | 23:34 | Quality@Crew1 | User | Independently verified the final link rejection, ordinary writes and package regressions. Quality records `proceed` with no open findings. Direct User Validation is pending in unattended mode. |
| 2026-12-10 | 03:39 | Quality@Crew1 | Project Manager@ | Recorded the User's acceptance of the verified K26 outcome. No separate manual run was reported. Integration and closure remain pending. |
| 2026-12-10 | 03:50 | Project Manager | none | Squash-integrated as 74db51b6; Closure complete; Contract closed. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User decision "K26 ok können wir machen" (2026-12-09); K26 scope narrowed by the User on 2026-11-24 (Low priority).

### Goal

Jarvis-managed files written by more than one concurrent in-process call (Kanban boards, `reminders.yaml`) are written without lost updates and without a half-written file ever being visible: each write goes through a small in-process per-path mutex and an atomic temporary-file rename.

### Value

Users and actors who batch tool calls (for example several `jarvis_kanban_updateKanbanItem` calls in one turn) no longer risk a lost update or a truncated board file. The risk is low since AHP removed the old UI and hook races; the same-process parallel tool call is the remaining case.

### Scope

In scope: the write paths of Kanban boards (`packages/kanban/src/extension.ts`, which reads a board, edits it and writes it back) and of `reminders.yaml` (`packages/core/src/apps/session/reminders.ts`). Use a small in-process per-path mutex plus atomic `.tmp` rename, not a heavy framework; reuse an existing atomic-write helper in Core when one fits. Out of scope: cross-process locking, files that already write atomically (message queue, resource store, workspace registry), and any change to file formats or tool arguments. The Architect decides whether the specification needs a change and records the affected Needs.

### Observable Outcome

A test fires parallel read-modify-write updates against one board file and one reminders file in a single process and observes that every update is present afterwards and the file parses; a test observes that a failed write leaves the previous file content intact and no stray `.tmp` file behind. Existing Kanban and reminder tests still pass.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved (User 2026-12-09) | approved |
| Contract release | yes | User | User authorization to start the change; User authorized starting K26 in unattended mode including Contract release (2026-12-09 22:52 CET) | approved |
| Version control | yes | Project Manager | Local branch `feature/atomic-file-writes`; squash-integrated into `development` at closure; the branch is retained | merged |
| Product specification | yes | Architect | `REQ_MSG_REMINDERS_PERSIST` (AC-7), `SPEC_MSG_REMINDERSTORE`, `REQ_KAN_ATOMICWRITE`, and `SPEC_KAN_ATOMICWRITE` updated/added; strict Sphinx (0 warnings) and 28/28 spec tests pass | complete |
| Infrastructure impact | yes | Admin | Confirmed directly against `packages/core/*`, `packages/kanban/*`, `.gitignore`, and `.github/workflows/{release,docs}.yml`: no dependency, build, packaging, ignore, or CI workflow changes required (`npm run compile:packages`, Core/Kanban `build.js`, `npx vsce ls --no-dependencies`, and 63/63 targeted tests verified) | complete |
| Documentation impact | yes | Technical Writer | Swept `README.md`, `docs/user guides/`, and `packages/*/README.md`: internal persistence safety only, no user-facing doc changes needed; `docs/build.ps1 -Clean` passed (0 warnings) | not applicable |
| Implementation and unit verification | yes | Developer | Per-path locks plus atomic sibling-temp replacement cover reminders and all six Kanban write paths; concurrency/failure recovery, full suite, compiles and six VSIXs pass | complete |
| Test design | yes | Tester | Real-file concurrency/failure coverage, all six Kanban write paths, existing reminders/Kanban journeys and mutation evidence trace the changed requirements; 87 focused tests pass | complete |
| Quality review and test execution | yes | Quality | `proceed`: same-file serialization, explicit link rejection and cleanup diagnostics independently verified; no open findings | proceed |
| User validation | yes | User | User accepted the presented K26 outcome on 2026-12-10 | accepted |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | pending |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `atomic-file-writes` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@Crew1` acquires `main` only during Release `Publication`). Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew1` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `atomic-file-writes`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew1` and all `Current responsibility` writes on `feature/atomic-file-writes` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew1` is verified clean (`git -C Crew1 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `atomic-file-writes`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew1` clean-tree + detach verification onto `development` before releasing `development` and `Crew1` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | not applicable: K26 changes in-process file writes of Kanban and reminders and is tested with unit and fixture tests only. |
| `hw-win-sandbox` (Windows Sandbox VM) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | not applicable: K26 changes in-process file writes of Kanban and reminders and is tested with unit and fixture tests only. |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | Acquire for `atomic-file-writes` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `atomic-file-writes`) and release immediately after the run — always before handoff, `User Validation`, or integration; or `not applicable` when the change needs no live Extension Development Host run. |

## Product Specification

**Status:** complete

### Affected Artifacts

Built with the project's impact skill. Record the query and give every reported ID one row with its disposition; add by hand the artifacts the query cannot report, such as new ones. The query output is a candidate list, not a complete scope.

Impact query: `REQ_MSG_REMINDERS_PERSIST`, `SPEC_MSG_REMINDERSTORE`, `REQ_KAN_WRITEVALID`, and `SPEC_KAN_WRITEVALID`; `direction=both`; `depth=2` (`python .github/skills/syspilot.impact-python/scripts/get_need_links.py <ID> --direction both --depth 2 --flat`)

| Artifact | Change | Rationale |
|---|---|---|
| `REQ_MSG_REMINDERS_PERSIST` (`docs/requirements/req_msg.rst`) | modified | Added AC-7 requiring atomic sibling `.tmp` + rename writes with error cleanup and in-process per-path serialization for `reminders.yaml`. |
| `SPEC_MSG_REMINDERSTORE` (`docs/design/spec_msg.rst`) | modified | Specified `packages/core/src/engine/core/atomicWrite.ts` (`withPathLock`, `writeFileAtomicSync`), `writeReminders` delegation, `reminderRuntime.ts` / `withRemindersLock` per-path serialization, and AC-1..AC-3. |
| `REQ_KAN_ATOMICWRITE` (`docs/requirements/req_kan.rst`) | added | Dedicated L1 requirement governing in-process per-path serialization and atomic `.tmp` + rename across all six Kanban board write paths (`create`, `update`, `add`, `delete`, `fields`, and UI create command). |
| `SPEC_KAN_ATOMICWRITE` (`docs/design/spec_kan.rst`) | added | Dedicated L2 design specification for `packages/kanban/src/atomicWrite.ts` (`withPathLock`, `writeFileAtomic`) and its integration across all six board write paths in `packages/kanban/src/extension.ts`. |
| `REQ_KAN_CREATE`, `REQ_KAN_UPDATE`, `REQ_KAN_ADD`, `REQ_KAN_DELETE`, `REQ_KAN_FIELDS`, `SPEC_KAN_CREATE`, `SPEC_KAN_UPDATE`, `SPEC_KAN_ADD`, `SPEC_KAN_DELETE`, `SPEC_KAN_FIELDS` | no change | Tool schemas, arguments, and validation semantics are unchanged; atomic write & mutex behavior is specified once in `REQ_KAN_ATOMICWRITE` / `SPEC_KAN_ATOMICWRITE` and linked to all of them. |
| `REQ_KAN_WRITEVALID`, `SPEC_KAN_WRITEVALID` | no change | Covers item value validation only (explicitly excludes `delete` and `create`); kept MECE by placing file-write atomicity in `REQ_KAN_ATOMICWRITE` / `SPEC_KAN_ATOMICWRITE`. |
| `US_KAN_TOOLS`, `US_MSG_REMINDERS` | no change | File-write atomicity and in-process locking are L1/L2 persistence requirements (consistent with `REQ_MSG_QUEUE`, `REQ_MSG_WSREGISTRY`, `REQ_RES_STATE_LOG`); user-facing capabilities are unchanged. |
| `AC_REMINDERS_JOURNEY`, `AC_REMINDERS_SURVIVE_RELOAD`, `AC_KAN_MGMT_WRITE_JOURNEY`, `AC_KAN_UPDATE_VALID_JOURNEY` | no change | Existing manual acceptance journeys remain valid; Tester adds automated requirement-level concurrency and failure-recovery tests. |
| `MOD_AUTOMATION`, `MOD_KANBAN`, `REQ_KAN_MODULE` | no change | Module boundaries and responsibilities are unchanged. |
| `REQ_MSG_QUEUE`, `SPEC_MSG_QUEUESTORE`, `REQ_MSG_WSREGISTRY`, `REQ_RES_STATE_LOG` | no change | Explicitly out of scope (already write atomically via `.tmp` + rename). |
| `REQ_MSG_REMINDERS_DELIVER`, `REQ_MSG_REMINDERS_TOOLS`, `REQ_MSG_REMINDERS_VIEW`, `SPEC_MSG_REMINDERSLOOP`, `SPEC_MSG_REMINDERSTOOLS`, `SPEC_MSG_REMINDERSVIEW` | no change | Callers keep existing reminder tool/loop/view contracts; `reminderRuntime.ts` wraps tool mutations in `withPathLock` per `SPEC_MSG_REMINDERSTORE`. |
| `REQ_ACTOR_ACTIVATION`, `REQ_ACTOR_ADDRESS`, `REQ_ACTOR_WHOAMI`, `REQ_AUT_JOBCONFIG`, `REQ_AUT_JOBEXEC`, `REQ_CFG_FIXEDPATHS`, `REQ_CFG_IGNOREPATTERNS`, `REQ_CFG_MSGDIR`, `REQ_CFG_PATHSINGLESOURCE`, `REQ_COM_NOTIFY`, `REQ_ENG_TOOLREF`, `REQ_ENG_TOOLREGISTRY`, `REQ_EXP_HEARTBEAT_OPENFILE`, `REQ_EXP_MESSAGE_OPENFILE`, `REQ_EXP_REMINDER_OPENFILE`, `REQ_EXP_TREEVIEW`, `REQ_FLOW_DATASOURCE`, `REQ_FLOW_REQUEUE`, `REQ_KAN_INSTRUCTIONS`, `REQ_KAN_OPEN`, `REQ_KAN_SCHEMA`, `REQ_KAN_SKILLCONTENT`, `REQ_KAN_TEXTFIELD`, `REQ_KAN_VERIFY`, `REQ_MSG_AUDITLOG`, `REQ_MSG_AUTODELIVER_CONFIG`, `REQ_MSG_AUTODELIVER_TAG`, `REQ_MSG_DELETE`, `REQ_MSG_MIGRATION`, `REQ_REC_DISPATCH`, `REQ_REL_NOTESMARKER`, `REQ_RES_WAKEUP`, `SPEC_ACTOR_CREATETOOL`, `SPEC_ACTOR_WHOAMI`, `SPEC_AUT_QUEUEEXEC`, `SPEC_CFG_PATHRESOLVER`, `SPEC_CFG_STATEMIGRATION`, `SPEC_CFG_WORKSPACEFILES`, `SPEC_COM_INBOX`, `SPEC_ENG_REGISTER_TOOL`, `SPEC_EXP_MESSAGE_OPENFILE`, `SPEC_EXP_REMINDER_OPENFILE`, `SPEC_FLOW_REQUEUE`, `SPEC_KAN_INSTRUCTIONS`, `SPEC_KAN_RENDERER`, `SPEC_KAN_SCHEMA`, `SPEC_KAN_SKILLCONTENT`, `SPEC_KAN_VERIFY`, `SPEC_MOD_MCP_PKG`, `SPEC_MSG_AUDITLOG`, `SPEC_MSG_AUTODELIVER_STORE`, `SPEC_MSG_AUTODELIVER_TAG`, `SPEC_MSG_MIGRATION`, `SPEC_MSG_TREEPROVIDER`, `SPEC_REL_RELEASENOTES`, `US_ACTOR_ACTORS`, `US_ACTOR_WHOAMI`, `US_CFG_FIXEDPATHS`, `US_COM_DELIVERY`, `US_COM_SEND`, `US_KAN_BOARD`, `US_KAN_QUERY`, `US_KAN_SKILL`, `US_MSG_TREE` | no change | File paths, formats, schemas, discovery, rendering, and unrelated Core/Flow/Kanban features are unchanged by in-process write serialization and atomic rename. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| **USER REVIEW REQUIRED** — Package-local `atomicWrite.ts` in Core and Kanban instead of extending `JarvisCoreApi` | Core currently has no shared atomic-write utility (`messageQueue.ts`, `resourceStore.ts`, `workspaceRegistry.ts` inline `.tmp` + rename) and `packages/kanban/build.js` keeps `jarvis-core` strictly `external` (only type-importing `JarvisCoreApi`). Two tiny ~35-line pure Node helpers (`packages/core/src/engine/core/atomicWrite.ts` and `packages/kanban/src/atomicWrite.ts`) keep the VSIXs decoupled with zero `JarvisCoreApi` surface expansion; trivial to consolidate later if desired. |
| **USER REVIEW REQUIRED** — Specification placed at L1/L2 (`REQ_MSG_REMINDERS_PERSIST`, `SPEC_MSG_REMINDERSTORE`, `REQ_KAN_ATOMICWRITE`, `SPEC_KAN_ATOMICWRITE`), L0 stories unchanged | Matches existing Jarvis atomic-write specs (`REQ_MSG_QUEUE`, `REQ_MSG_WSREGISTRY`, `REQ_RES_STATE_LOG`) and keeps L0 stories free of persistence mechanics; new Needs carry `:status: implemented` per `settle-draft-specifications.test.ts` and `check_contract_needs.py`. |
| Preserve synchronous `reminders.ts` public API while adding `withPathLock` | `REQ_MSG_REMINDERS_PERSIST` AC-5/AC-6 and existing callers/tests (`reminderRuntime.ts`, `reminderDelivery.ts`, `extension.ts`) rely on synchronous `readReminders`/`writeReminders`/`addReminder`/`removeReminder`/`popDueReminders`. Using `writeFileAtomicSync` inside `writeReminders` and wrapping async callers (`reminderRuntime.ts` / `withRemindersLock`) in `withPathLock` satisfies both sync compatibility and parallel in-process mutation safety. |
| Strict Sphinx build & ontology/schema check | `python -m sphinx -b html -W --keep-going -E docs docs/_build/html`: 0 warnings, schema validation passed (`module_lacks_root`, `story_lacks_module`, `ac_lacks_validates` passed). |
| Specification format, L0 persona/AC, and settled-spec tests | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts`: 3 files, 28/28 passed. |
| Quality return F1 & F2 specification updates | Updated `REQ_MSG_REMINDERS_PERSIST` AC-7, `SPEC_MSG_REMINDERSTORE`, `REQ_KAN_ATOMICWRITE` AC-1..AC-4, and `SPEC_KAN_ATOMICWRITE`: resolve canonical real paths via `fs.realpathSync.native` (ancestor fallback for new files) for both locking and writing so symlink/junction aliases share one mutex and target; explicitly reject hard-linked targets (`lstat.nlink > 1`) rather than silently detaching them; on write/rename failure, remove the temp file and surface any non-`ENOENT` cleanup error alongside the original error and `tempPath` (adding `removeTemp` test hook). Re-verified strict Sphinx (0 warnings) and 28/28 spec tests. |
| Quality return 2 F1 dangling/cyclic symlink specification | Updated `REQ_MSG_REMINDERS_PERSIST` AC-7, `SPEC_MSG_REMINDERSTORE`, `REQ_KAN_ATOMICWRITE` AC-1, and `SPEC_KAN_ATOMICWRITE`: when `realpathSync.native` cannot resolve `filePath` (or the canonical parent + leaf) and `lstat` reports a symbolic link (dangling or cyclic), reject explicitly without modifying or replacing the link (including on board creation). Consistent with hard-link rejection, avoids unintended out-of-tree creation or symlink replacement, and retains existing-target symlink/junction alias behavior. Re-verified strict Sphinx (0 warnings) and 28/28 spec tests. |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| `packages/core/{package.json,tsconfig.json,build.js,.vscodeignore}` & `packages/kanban/{package.json,tsconfig.json,build.js,.vscodeignore}` | Not affected | Both `atomicWrite.ts` modules use only Node built-ins (`crypto`, `fs`, `path`) with zero new npm dependencies, keeping `jarvis-core` strictly `external` in `packages/kanban/build.js`. Verified via `npm run compile:packages`, `node packages/core/build.js`, `npm --workspace packages/kanban run bundle`, and `npx vsce ls --no-dependencies` in `packages/kanban`. |
| `.gitignore` & `SPEC_CFG_IGNOREMANAGER` (`WORKSPACE_PATHS`) | Not affected | Ephemeral sibling `.{basename}.{pid}.{uuid}.tmp` files are renamed immediately onto the target or unlinked on error (matching existing `messageQueue.ts`, `resourceStore.ts`, and `workspaceRegistry.ts`), introducing no new persistent `.jarvis/*` runtime path (`src/tests/gitignore-manager.test.ts` 22/22 pass). |
| `.github/workflows/release.yml`, `.github/workflows/docs.yml`, test tooling (`vitest.config.ts`) | Not affected | OIDC 6-extension Marketplace publishing, `core-gh` GitHub Release shim packaging, strict Sphinx Pages deployment, and Vitest require no modification (`npx vitest run src/tests/atomic-file-writes.test.ts src/tests/reminder-runtime.test.ts src/tests/kanban-write-handlers.test.ts src/tests/gitignore-manager.test.ts`: 4 files, 63/63 pass). |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Package ownership | Self-contained Core and Kanban helpers with the same contract | Widen `JarvisCoreApi`; shared external runtime import | Keeps independently bundled VSIXs decoupled and avoids public API expansion while remaining small and testable. |
| Critical-section boundary | Lock the complete board/reminder read-modify-write, atomically replace only at final write | Lock only final writes; retry on parse/read races | Serializing the full mutation prevents stale snapshots and lost `nextId`/reminder updates; unrelated paths remain concurrent. |
| Failure cleanup | Unique sibling `.tmp`; `ENOENT` cleanup is accepted, other cleanup failures are reported with the original error and temp path | Silent best-effort unlink; truncate target directly | A failed write or rename preserves the previous parseable file; cleanup failures remain observable instead of claiming residue was removed. |
| Canonical file identity | Resolve lock and write targets through `realpathSync.native` with nearest-existing-ancestor handling; reject hard links and unresolved symbolic-link entries | Literal resolved path only; silently detach hard links; treat `ENOENT` as always absent | Valid aliases share one FIFO lock and write the physical target; hard-linked, dangling, and cyclic targets fail explicitly without replacing a link. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/core/src/engine/core/atomicWrite.ts`, `packages/core/src/apps/session/reminders.ts`, `packages/core/src/apps/session/reminderRuntime.ts` | Added canonical sync atomic replacement, hard-link and unresolved-link rejection, and per-path async reminder mutation serialization while preserving sync reminder APIs | `atomic-file-writes.test.ts` and `reminder-runtime.test.ts`; alias, cleanup and recovery pass; WSL native dangling/cyclic probe passes |
| `packages/kanban/src/atomicWrite.ts`, `packages/kanban/src/extension.ts` | Added canonical async atomic replacement, hard-link/unresolved-link rejection, normal LM-tool error conversion and all six locked board write critical sections | `kanban-write-handlers.test.ts`; parallel aliases retain IDs 5–9; compiled WSL dangling/cyclic probe preserves links |
| `src/tests/atomic-file-writes.test.ts`, `src/tests/reminder-runtime.test.ts`, `src/tests/kanban-write-handlers.test.ts` | Added canonical alias identity, hard-link and symlink rejection, cleanup reporting/`ENOENT`, same-path FIFO, distinct-path concurrency and parallel mutation coverage | Affected 103 pass / 3 privilege skips; full 1,294 pass / 3 skips |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Same-path lock is FIFO and releases after rejection; distinct paths run concurrently | system (helper) | `REQ_MSG_REMINDERS_PERSIST` AC-7, `SPEC_MSG_REMINDERSTORE` AC-2; `REQ_KAN_ATOMICWRITE` AC-1/AC-4, `SPEC_KAN_ATOMICWRITE` AC-1 | `src/tests/atomic-file-writes.test.ts` |
| Reminder and Kanban atomic helpers preserve the previous parseable file and remove the sibling temp on write or rename failure, then permit recovery | system (real files) | `REQ_MSG_REMINDERS_PERSIST` AC-7, `SPEC_MSG_REMINDERSTORE` AC-1/AC-3; `REQ_KAN_ATOMICWRITE` AC-2/AC-3, `SPEC_KAN_ATOMICWRITE` AC-2/AC-3 | `src/tests/atomic-file-writes.test.ts` |
| All six Kanban command/tool paths wrap their complete check/read-modify-write and use the atomic writer | system (integration wiring) | `REQ_KAN_ATOMICWRITE` AC-1/AC-2, `SPEC_KAN_ATOMICWRITE` | `src/tests/atomic-file-writes.test.ts` |
| Five parallel `jarvis_addKanbanItem` calls retain all items and consecutive IDs | system (real board) | `REQ_KAN_ATOMICWRITE` AC-1, `SPEC_KAN_ATOMICWRITE` AC-1 | `src/tests/kanban-write-handlers.test.ts` |
| Five parallel reminder set calls retain every reminder | system (real YAML) | `REQ_MSG_REMINDERS_PERSIST` AC-7, `SPEC_MSG_REMINDERSTORE` AC-2 | `src/tests/reminder-runtime.test.ts` |
| Existing reminder and Kanban UAT journeys continue to create/update/cancel through the changed paths | validation (regression) | `AC_REMINDERS_JOURNEY`, `AC_KAN_MGMT_WRITE_JOURNEY` | `docs/acceptance/ac_reminders.rst`, `docs/acceptance/ac_kanban_mgmt.rst` |

**Method:** Real temporary files exercise complete serialized state replacement and failure cleanup. Helper tests prove FIFO/recovery and distinct-path concurrency; integration assertions anchor every Kanban handler to one lock/atomic-write pair; reminder and Kanban tool tests prove concurrent user-level mutations retain every update.

**Validation procedure:** No new live journey is required. Existing User validation may batch five board additions and five reminder creations, then inspect that all ten updates remain parseable; injected write/rename failures stay automated because VS Code exposes no safe live fault hook.

**Limits:** Cross-process locking is explicitly out of scope. Write-failure cases use injectable filesystem failure points; existing UAT journeys cover normal UI/tool behavior, not live fault injection.

**Evidence:** `npx vitest run` for `atomic-file-writes`, `reminder-runtime`, `kanban-write-handlers` and `kanban-board-query` passes 4 files / 87 tests. A throwaway mutation removing one of the six Kanban `withPathLock` sites made the wiring guard fail; production source was restored. Spec suites and strict Sphinx pass.

## Documentation Impact

**Status:** not applicable

| Document | Required update | Evidence |
|---|---|---|
| `README.md`, `docs/user guides/core.md`, `docs/user guides/kanban.md`, `packages/core/README.md`, `packages/kanban/README.md`, other guides and package READMEs | None: in-process per-path serialization and atomic sibling-temp writes for `reminders.yaml` and Kanban boards preserve all file paths, formats, and tool interfaces | `grep` sweep across `README.md`, `docs/user guides/`, and package READMEs; `docs/build.ps1 -Clean` passed (0 warnings) |

## Quality Review

**Status:** proceed

**Current judgment:** `proceed` at `00f449eb`. F1 is closed: resolved aliases still share the canonical target, and unresolved links are rejected without replacement. F2 remains closed: ordinary cleanup, secondary diagnostics and retry behavior were verified. No shared test host was used. User Validation stays pending in unattended mode.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE horizontal coverage | `same-document`; 16 peers of `REQ_MSG_REMINDERS_PERSIST` and 15 of `SPEC_MSG_REMINDERSTORE` | `analyze_mece.py <ID> --scope same-document`, strict build, zero structural findings. Requirement peers: `REQ_MSG_AUDITLOG`, `REQ_MSG_AUTODELIVER_CMDS`, `REQ_MSG_AUTODELIVER_CONFIG`, `REQ_MSG_AUTODELIVER_TAG`, `REQ_MSG_AUTODELIVER_TREE`, `REQ_MSG_DELETE`, `REQ_MSG_EDITORPLACEMENT`, `REQ_MSG_EXPLORER`, `REQ_MSG_LOGSETTING`, `REQ_MSG_MCPSERVER`, `REQ_MSG_MIGRATION`, `REQ_MSG_QUEUE`, `REQ_MSG_REMINDERS_DELIVER`, `REQ_MSG_REMINDERS_TOOLS`, `REQ_MSG_REMINDERS_VIEW`, `REQ_MSG_WSREGISTRY`. Design peers: `SPEC_MSG_AUDITLOG`, `SPEC_MSG_AUTODELIVER_CMDS`, `SPEC_MSG_AUTODELIVER_STORE`, `SPEC_MSG_AUTODELIVER_TAG`, `SPEC_MSG_AUTODELIVER_TREE`, `SPEC_MSG_EDITORPLACEMENT`, `SPEC_MSG_LOGSETTING`, `SPEC_MSG_MCPSERVER`, `SPEC_MSG_MIGRATION`, `SPEC_MSG_QUEUESTORE`, `SPEC_MSG_REMINDERSLOOP`, `SPEC_MSG_REMINDERSTOOLS`, `SPEC_MSG_REMINDERSVIEW`, `SPEC_MSG_TREEPROVIDER`, `SPEC_MSG_WSREGISTRY`. | Reminder persistence owns the YAML update, not its delivery, view, message archive or registry. Cleanup text conflicts with the remainder-free criterion (F2); criterion IDs are unique. | Peer structure does not establish what happens when unlink fails; no structured coverage data. |
| MECE horizontal coverage | `same-document`; 21 peers of `REQ_KAN_ATOMICWRITE` and 20 of `SPEC_KAN_ATOMICWRITE` | Same strict build and analyzer, zero structural findings. Requirement peers: `REQ_KAN_ADD`, `REQ_KAN_CREATE`, `REQ_KAN_DELETE`, `REQ_KAN_DISCOVER`, `REQ_KAN_FIELDS`, `REQ_KAN_FILEOPEN`, `REQ_KAN_FILTERVALUES`, `REQ_KAN_INSTRUCTIONS`, `REQ_KAN_LANES`, `REQ_KAN_LIST`, `REQ_KAN_MODULE`, `REQ_KAN_OPEN`, `REQ_KAN_REFRESH`, `REQ_KAN_RENDERER`, `REQ_KAN_SCHEMA`, `REQ_KAN_SKILLCONTENT`, `REQ_KAN_TEXTFIELD`, `REQ_KAN_UPDATE`, `REQ_KAN_UX`, `REQ_KAN_VERIFY`, `REQ_KAN_WRITEVALID`. Design peers: `SPEC_KAN_ADD`, `SPEC_KAN_CREATE`, `SPEC_KAN_DELETE`, `SPEC_KAN_DISCOVER`, `SPEC_KAN_FIELDS`, `SPEC_KAN_FILEOPEN`, `SPEC_KAN_FILTERVALUES`, `SPEC_KAN_INSTRUCTIONS`, `SPEC_KAN_LANES`, `SPEC_KAN_LIST`, `SPEC_KAN_MODULE`, `SPEC_KAN_OPEN`, `SPEC_KAN_REFRESH`, `SPEC_KAN_RENDERER`, `SPEC_KAN_SCHEMA`, `SPEC_KAN_SKILLCONTENT`, `SPEC_KAN_UPDATE`, `SPEC_KAN_UX`, `SPEC_KAN_VERIFY`, `SPEC_KAN_WRITEVALID`. | Validating item values remains separate from committing board changes. Neither the write tool peers nor board discovery establish a path-alias policy (F1). Best-effort unlink conflicts with AC-3 (F2); criterion IDs are unique. | The graph does not establish filesystem identity or error behavior. |
| Trace relationship review | Both directions, depth 1, on the four changed or added Needs | `analyze_trace.py <ID> --direction both --depth 1`: 9/9, 8/8, 7/7 and 6/6 edges resolve, no structural findings. Read the four seeds and resolved peers: `REQ_CFG_FIXEDPATHS`, `REQ_CFG_PATHSINGLESOURCE`, `REQ_MSG_QUEUE`, `REQ_MSG_REMINDERS_DELIVER`, `REQ_MSG_REMINDERS_TOOLS`, `REQ_MSG_REMINDERS_VIEW`, `SPEC_EXP_REMINDER_OPENFILE`, `SPEC_MSG_QUEUESTORE`, `SPEC_MSG_REMINDERSLOOP`, `SPEC_MSG_REMINDERSTOOLS`, `SPEC_MSG_REMINDERSVIEW`, `US_MSG_REMINDERS`, `US_KAN_TOOLS`, `REQ_KAN_ADD`, `REQ_KAN_CREATE`, `REQ_KAN_DELETE`, `REQ_KAN_FIELDS`, `REQ_KAN_UPDATE`, `SPEC_KAN_ADD`, `SPEC_KAN_CREATE`, `SPEC_KAN_DELETE`, `SPEC_KAN_FIELDS`, `SPEC_KAN_UPDATE`. | The stories still trace to existing tool outcomes; atomicity stays at L1/L2. The designated Kanban critical section is reached by all six entry points, but a resolved link cannot establish one mutex per actual board (F1) or error reporting (F2). | One-hop scope; no live VS Code, permissions matrix or cross-process tests. |
| Implementation and verification review | Complete branch delta `26f0022b..b8c0486f`; Core and Kanban callers, tests, specs and packaging | Compared all six Kanban writers and reminder tool, poll and tree callers. The poll and tree read-modify-write are synchronous and cannot interleave with the current synchronous store operations. Exercised the registered Kanban handler and both writer boundaries independently. | The wiring test counts locks but does not establish key identity; current failure tests permit unlink to succeed. See F1 and F2. Coding guideline 2 applies to the unrecorded alias boundary and contradictory cleanup contract. | No assertion about cross-process writers, manually edited files or physical durability after power loss. |
| MECE, Trace and correction delta | Same four seeds, `same-document` peers and both directions at depth 1; `79ddcbc1..132c8244` | Strict build and both analyzers confirm identical peer sets and 9/9, 8/8, 7/7 and 6/6 resolved edges; zero structural findings. Compared all revised clauses with unchanged peer boundaries and both writer implementations. | F2 criteria and runtime agree. F1 still needs a policy for an existing link whose target is missing: the absent-leaf rule must not silently overwrite the link (coding guideline 2). | Structural checks and the Developer's existing-target tests cannot distinguish a missing entry from a dangling link; native fixture probes below do. |
| MECE, Trace and final link delta | Same four seeds, `same-document` peers and both directions at depth 1; `21518568..00f449eb` | Strict build and analyzers confirmed unchanged peer sets and resolved relationships (9/9, 8/8, 7/7 and 6/6), no structural findings. Compared the revised path policy across the four Needs, the two helpers and the registered tool boundary. | Existing-target aliases resolve to the real file; a dangling or cyclic link is rejected before mutation. This preserves the file/format and tool-schema boundaries of the unchanged peers. | The graph does not establish filesystem behavior; supported cases were verified on real fixtures, not cross-process or remote filesystem races. |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `atomic-file-writes`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew1` and `atomic-file-writes`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Full Vitest suite and strict docs | `npm test -- --testTimeout 15000`; `python -m sphinx -q -b html docs docs/_build/html -W --keep-going -E`; `git diff --check 26f0022b b8c0486f` | Pass: 95 files, 1,289 tests, no Sphinx warnings or whitespace issues. |
| All package compiles and six VSIXs | Clean `b8c0486f`; `npm run compile:packages`, `node packages/core/build.js --minify`, and `vsce package --no-dependencies` for Core, PIM, Recorder, MCP, Flow and Kanban; reused installed dependencies because manifests and lockfile are unchanged | Pass: six manifests, README files and entry points verified. Core and Kanban packaged entry points match the build byte for byte; neither archive includes raw `atomicWrite.ts`. |
| Registered Kanban add tool, real Windows board | `b8c0486f`: bundled `packages/kanban/src/extension.ts`, stubbed the VS Code/Core boundaries, activated it, and invoked its registered add tool twice with real scratch YAML; compared literal same path and two paths joined by a directory junction | Same path passes: IDs 5 and 6, both items retained, `nextId` 7. Fail (F1): equivalent paths resolve to the same real path, both calls report ID 5 and success, only one item remains, and `nextId` is 6. A separate writer probe showed that replacement also detaches a hard-linked board name rather than updating both names as a direct write did. |
| Replacement and cleanup failure | `b8c0486f`: real temp files through both bundled writers, injected `EBUSY` during rename and `EACCES` during unlink | In both, the complete temp file exists at the rename boundary and the previous target bytes remain unchanged. Fail (F2): only `EBUSY` reaches the caller; cleanup was attempted once, but the `.tmp` remains and its failure is not reported. Scratch files removed. |
| Correction regression and packaging | Clean `132c8244`: same full Vitest command, strict Sphinx, package compiles, minified Core bundle and six VSIX checks | Pass: 95 files, 1,294 tests, strict docs, and all six VSIX manifests, README files and entry points. Core and Kanban packaged entry points are byte-identical to the build; manifests and lockfile unchanged. |
| Corrected alias and hard-link behavior | `132c8244`: repeated original registered add tool probe on Windows, then exercised creation through both paths and a hard-linked board | Pass: both literal and junction paths retain IDs 5 and 6 (`nextId` 7); parallel creation of one missing board produces exactly one success. A hard-linked board returns an error and neither name nor contents change. Existing file symlinks are also preserved by both writers on Ubuntu. |
| Corrected replacement and cleanup failures | `132c8244`: repeated real-file dual-failure injection with both writers, then tested `ENOENT` and a successful retry under the same lock | Pass (F2): reports the original error as cause, both error codes and the actual temp path on denied unlink; exact original error on `ENOENT`; old bytes preserved on failure and later write succeeds under the same lock. |
| Dangling file symlink | `132c8244`: ran compiled writers and the registered Kanban create tool in Ubuntu 26.04 under WSL, with a real relative file symlink to a missing sibling | Fail (F1): native realpath returned `ENOENT`; prior direct writing created the sibling and preserved the link. Both new writers instead replaced the link with a regular file and left the target missing. The registered tool returned success for that replaced link. |
| Final Windows regression, strict docs and packaging | Clean `00f449eb`: `npm test -- --testTimeout 15000`, strict Sphinx, all package compiles, Core minified bundle and six-package `vsce package --no-dependencies` recipe | Pass: 1,294 tests, 3 skipped on this Windows host for native file-symlink permissions; no failures. Strict Sphinx and six VSIX inspections passed. Core and Kanban entry points match the build byte for byte. |
| Native final link and tool verification | `00f449eb`: both compiled writers and the bundled registered Kanban write tools on real Ubuntu 26.04 fixtures under WSL | Pass (F1): both writers reject a dangling leaf, a two-link cycle and a dangling ancestor without changing links, creating targets or leaving temp files. Valid aliases still write through and hard links remain intact on rejection. All five Kanban write tools return only an error for dangling and cyclic boards; ordinary create and add still succeed. This covers the behaviors skipped on Windows, not a live VS Code journey. |

When `Quality@Crew1` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/atomic-file-writes`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test caused by the change, unconfirmed against the original branch base, or preventing verification of its changed behavior (see `Test Execution`; confirmed inherited baseline failures that do not mask verification are recorded there and referred to `Project Manager@` for disposition). For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | - | - |

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After `Quality@Crew1` records `proceed`, `Quality@Crew1` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User executes the validation procedures and communicates the decision directly to `Quality@Crew1`, who records it here. If the User accepts, `Quality@Crew1` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew1` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| User decision on the K26 outcome presented with the independent Quality evidence above. No User Story or manual acceptance journey was changed. | User replied "Approved". No separate manual journey execution was reported. | 2026-12-10 |

**Decision:** accepted

## Closure

**Status:** complete

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `atomic-file-writes`, and integrates `feature/atomic-file-writes`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/atomic-file-writes` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `CrewN` to merge `development` into `feature/atomic-file-writes`, re-run affected tests, and perform a `Quality@Crew1` delta-check, then squash-merge `feature/atomic-file-writes` into `development`.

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

**Final outcome:** Kanban board writes and `reminders.yaml` writes are serialized per canonical path and written atomically through a `.tmp` rename; unresolved links and cleanup failures are reported instead of hidden. Accepted by the User ("Approved") on the verified Quality evidence, with no separate manual run. Squash-integrated into `development` as `74db51b6`; statistics in `.syspilot/stats/atomic-file-writes-stat.md` (window overlaps other crews' sessions). PM review of the two `USER REVIEW REQUIRED` points: package-local `atomicWrite.ts` helpers and L1/L2 specification placement both follow existing patterns and stay as decided.
