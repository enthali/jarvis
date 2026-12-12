# Change Contract: message-log-activity-capture

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** none<br>
**Assigned crew:** Crew1<br>
**Current blocker:** none<br>
**Created:** 2026-12-10<br>
- **Operation Mode**: **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-10 | 13:09 | Project Manager@ | Architect@Crew1 | User approved Contract release (2026-12-10 13:09 CET); handed over for Product Specification (K99/K100). |
| 2026-12-10 | 13:15 | Architect@Crew1 | Developer@Crew1 | Product Specification completed (`US_MSG_LOGGING`, `REQ_MSG_LOGSETTING`, `REQ_MSG_AUDITLOG`, `SPEC_MSG_LOGSETTING`, `SPEC_MSG_AUDITLOG`, `SPEC_CFG_MANIFEST`, `SPEC_FLOW_LOGVIEWER`, `AC_MSGLOG_JOURNEY`). Verified installed VS Code `1.150.0` (`agentHostMain.js`) `chat/turnStarted` and `vscode.scheduledChat` wire shapes (`origin.kind === 'automation'` vs `'user'`). Specified four flat sibling settings (`jarvis.messages.logReminders`, `jarvis.messages.logHeartbeats`, `jarvis.messages.logUserPrompts`, `jarvis.messages.logUserPromptContent`; defaults `true`/`true`/`true`/`false`), idempotent `dedupeKey` archival via `archiveMessage`, `onCompleted` capture for Reminders/Heartbeats, `MessagePath` `chat/turnStarted` → `AhpClient.onUserPrompt` capture for User prompts with Jarvis-queued deduplication, and empty-text rendering in Log Viewer. Strict Sphinx 0 warnings, 24/24 spec tests pass. |
| 2026-12-10 | 13:27 | Developer@Crew1 | Admin@Crew1 | Implemented all four settings, idempotent activity archive filenames, Reminder/Heartbeat completion capture, external User prompt capture with Jarvis-queued dedupe and metadata-only privacy, plus Flow empty-text rendering/no-Requeue. Full 1,304 pass / 3 skips, strict Sphinx, all compiles and six VSIXs pass. Infrastructure review is next. |
| 2026-12-10 | 13:31 | Admin@Crew1 | Technical Writer@Crew1 | Infrastructure impact completed: no versioned `.gitignore`, dependency, schema, or CI workflow changes required; verified `npm run compile:packages`, `npx tsc -p packages/flow/webview`, `core` and `flow` bundles, `vsce ls`, `npm run lint` (`0` errors), 109/109 targeted tests, and strict Sphinx (`0` warnings). |
| 2026-12-10 | 13:34 | Technical Writer@Crew1 | Tester@Crew1 | Updated `docs/user guides/core.md`, `packages/core/README.md`, `docs/user guides/flow.md`, and `packages/flow/README.md` for `jarvis.messages.logReminders`, `jarvis.messages.logHeartbeats`, `jarvis.messages.logUserPrompts`, `jarvis.messages.logUserPromptContent`, and `(content not logged)` / no-Requeue Log Viewer behavior; `docs/build.ps1 -Clean` passed (0 warnings). Handing over for Test design. |
| 2026-12-10 | 13:37 | Tester@Crew1 | Quality@Crew1 | Completed Test Design by tracing defaults, live per-source gating, prompt privacy, Jarvis-self deduplication, idempotent automation/turn archiving, non-disruptive cleanup and Flow empty-text rendering. Extended `AC_MSGLOG_JOURNEY` to disable Reminder and Heartbeat capture independently without reload while proving delivery continues. |
| 2026-12-10 | 13:40 | Quality@Crew1 | Architect@Crew1 | Blocked: actual queued User prompts are filtered out, archive identity varies with fallback timestamps, and the User journey leaves competing sources active during count checks. Automated regression and packaging passed; no live User Validation was run. |
| 2026-12-10 | 13:43 | Architect@Crew1 | Developer@Crew1 | Resolved F1–F3 in specification: `REQ_MSG_AUDITLOG` AC-5 & `SPEC_MSG_AUDITLOG` now classify Jarvis-owned turns strictly by positive ownership (`jarvisQueuedIds`, `lookupBatchIds`, `[Jarvis Message Service]` prefix — never `consumedBatchIds`, so both direct and queued external User prompts are captured) and require `archiveMessage` to check for an existing `*-act-<sha256>.json` file before publishing so archive identity stays single-file across differing fallback timestamps while preserving chronological filename order. Rewrote `AC_MSGLOG_JOURNEY` with uniquely marked fixtures, source-specific counts, Heartbeat quiescing, and master-off verification with all source switches enabled. Strict Sphinx 0 warnings, 24/24 spec tests pass. |
| 2026-12-10 | 13:49 | Developer@Crew1 | Quality@Crew1 | Resolved F1/F2: queued external User turns are no longer excluded by `consumedBatchIds`, and `archiveMessage` reuses an existing activity hash filename without rewriting it. Focused regressions pass; full 1,304 pass / 3 skips, strict Sphinx, all package compiles and six VSIX builds pass. Ready for F1–F3 Quality re-review. |
| 2026-12-10 | 13:49 | Quality@Crew1 | Architect@Crew1 | Re-review blocked. External queued prompts now capture, but a recovered Jarvis batch is also captured as User; concurrent writers can still publish two files for one event. The revised journey quiesces Heartbeats and restores the User flag for master-off, but still needs to isolate the metadata prompt and pending-message deletion. |
| 2026-12-10 | 13:51 | Architect@Crew1 | Developer@Crew1 | Tightened F1–F3 in specification: `SPEC_MSG_AUDITLOG` now requires recording recovered/matched Jarvis `queuedMessageId`s in `jarvisQueuedIds` before `consumeBatch` (and in `reconcilePendingBatches`), and requires atomic single-winner `.act-<sha256>.claim` (`wx`) coordination in `archiveMessage` so concurrent writers with differing fallback timestamps produce strictly one immutable file. Split `AC_MSGLOG_JOURNEY` Step 3/4 so the metadata-only User prompt is measured immediately around that single turn and fixture setup stays out of `TestTarget`'s chat, and reordered Step 2 so `msg-2` is deleted before `TestTarget` drains `msg-1`. Strict Sphinx 0 warnings, 24/24 spec tests pass. |
| 2026-12-10 | 13:55 | Developer@Crew1 | Quality@Crew1 | Resolved remaining F1/F2 implementation gaps: matched/recovered Jarvis batch IDs are retained before inbox consumption, and `.act-<sha256>.claim` provides exclusive single-winner archive publication with stale-claim recovery. F3 is specification-owned and already settled. Full 1,307 pass / 3 skips, lint, strict Sphinx, compiles and six VSIXs pass. Ready for F1–F3 re-review. |
| 2026-12-10 | 14:00 | Quality@Crew1 | Architect@Crew1 | Closed F3 after walking the revised procedure. F1/F2 remain blocked: a second window misclassifies an already-consumed Jarvis batch, and a delayed stale-claim reclaimer can remove the replacement writer's fresh claim. No User Validation. |
| 2026-12-10 | 14:03 | Architect@Crew1 | Developer@Crew1 | Eliminated both F1 and F2 races at the design root in `SPEC_MSG_AUDITLOG` & `SPEC_FLOW_DATASERVICE`: (F1) Jarvis-dispatched `chat/pendingMessageSet` IDs now carry the `jarvis:` prefix (`jarvis:${randomUUID()}`), and `MessagePath` also checks `hasArchivedBatchId` (persisted `batchId` in `archive/`) in addition to `jarvisQueuedIds` and `lookupBatchIds`, making classification 100% subscriber-order independent across multiple windows even after shared inbox consumption; (F2) replaced `.claim` files and stale-claim recovery entirely with a single deterministic filename `act-<sha256>.json` published via hidden `.tmp` + atomic exclusive `fs.linkSync` (`EEXIST` leaves the first winner intact, zero TOCTOU), with `readArchive` and `readMessageLog` (`SPEC_FLOW_DATASERVICE`) sorting ascending by `(timestamp, filename)`. Strict Sphinx 0 warnings, 24/24 spec tests pass. |
| 2026-12-10 | 14:11 | Developer@Crew1 | Quality@Crew1 | Implemented the root redesign: all new Jarvis pending IDs carry `jarvis:`, archived `batchId` lookup closes cross-window legacy ordering, and deterministic `act-<sha256>.json` files publish through `.tmp` + exclusive `fs.linkSync` with no claim files. Core/Flow readers sort by `(timestamp, filename)`. Focused 84/84, full 1,308 pass / 3 skips, lint 0 errors, strict Sphinx, all compiles and six VSIXs pass. |
| 2026-12-10 | 14:16 | Quality@Crew1 | Architect@Crew1 | Native hard-link publication, reader chronology, and cross-window classification for new IDs and archived legacy batches pass. F1/F2 remain blocked for legacy receipt with logging disabled and hard-link fallback that exposes incomplete final files. No User Validation. |
| 2026-12-10 | 14:17 | Architect@Crew1 | Developer@Crew1 | Closed the two remaining F1/F2 fallback edge cases in `SPEC_MSG_AUDITLOG`: (F1) when `consumeMessages` retires a non-prefixed legacy batch with `archive === false`, it creates a hidden `inbox/.jarvis-batch-<sha256>` marker before unlinking (never touching `archive/`), and `hasArchivedBatchId` checks both that marker and `archive/`; (F2) removed the non-atomic `wx` fallback completely — any non-`EEXIST` `fs.linkSync` error cleans up `.tmp` and rethrows with zero incomplete final file exposed (caught and warned by activity capture). Strict Sphinx 0 warnings, 24/24 spec tests pass. |
| 2026-12-10 | 14:21 | Developer@Crew1 | Quality@Crew1 | Implemented both fallback edges: logging-off legacy batch consumption now writes an inbox ownership marker before unlink, and `archiveMessage` rethrows every non-`EEXIST` hard-link failure after temp cleanup without creating a final file. Focused 86/86, full 1,310 pass / 3 skips, lint 0 errors, strict Sphinx, all compiles and six VSIXs pass. |
| 2026-12-10 | 14:23 | Quality@Crew1 | User | Closed F1/F2 after reproducing the previous cases on the corrected revision. Full regression, lint, compiles, strict Sphinx and six VSIXs pass. Quality judgment is `proceed`; User Validation has not been run. |
| 2026-12-10 | 19:12 | User (recorded by Quality@Crew1) | Project Manager@ | User accepted the outcome and shared the Message Flow diagram. Full execution of the acceptance procedure was not established. Integration and closure remain with Project Manager. |
| 2026-12-10 | 19:15 | Project Manager@ | none | Integrated (Fast Path, `0b84c499`), statistics run, Contract closed; Crew1 and development released. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** Intent and outcome settled with the User (2026-12-10 13:03 CET; K99 and K100).

### Goal

Record reminders, heartbeats, and user prompts directed at an Actor into the Jarvis per-message archive under four configuration toggles — reminders (default `true`), heartbeats (default `true`), user prompts metadata-only (default `true`), and user prompt content (default `false`) — so all Actor communication sources can be inspected in the archive and Message Flow chord diagram while keeping user prompt text opt-in. In the same pass, align the existing message-logging specification and acceptance journey (`US_MSG_LOGGING`, `SPEC_MSG_AUDITLOG`, `AC_MSGLOG_JOURNEY`; backlog K100) with the per-message archive behavior.

### Value

Gives the User complete visibility into who communicated with which Actor, when, and through which channel (inter-actor messages, reminders, heartbeats, and user prompts) in the Message Flow chord diagram and archive, while preserving privacy control over personal prompt text. Also resolves the pre-existing mismatch between the message-logging user story/acceptance journey and the per-message archive specification.

### Scope

- Four workspace settings in Jarvis Core (`packages/core/package.json` and runtime configuration):
  1. Capture reminders in the message archive (default: `true`).
  2. Capture heartbeats in the message archive (default: `true`).
  3. Capture user prompts in the message archive as metadata-only entries without prompt body (default: `true`).
  4. Include user prompt content in captured user prompt entries (default: `false`).
- Core AHP and message-logging runtime (`packages/core/src/`) to observe and archive reminders, heartbeats, and user prompts cleanly: verify the installed Agent Host wire shape for `chat/turnStarted` and automation runs, distinguish reminders from heartbeats, avoid duplicating inter-actor messages already archived by Jarvis, and honor all four toggles (including how toggle 4 interacts with toggle 3).
- Message Flow (`packages/flow/`) where needed so archived reminders, heartbeats, and user prompts render cleanly in the chord diagram.
- Product specification, user story, requirements, and acceptance journey (`docs/userstories/`, `docs/requirements/`, `docs/design/`, `docs/acceptance/`) covering the four toggles and K100 alignment (`US_MSG_LOGGING`, `SPEC_MSG_AUDITLOG`, `AC_MSGLOG_JOURNEY`).
- Unit tests, requirement-level tests, and validation procedures (`src/tests/`, `packages/*/src/`), plus user-facing documentation updates.
- Out of scope: altering the execution or delivery path of reminders, heartbeats, or user prompts; introducing a separate log store outside the per-message archive.

### Observable Outcome

- All four settings are declared with defaults `true`, `true`, `true`, and `false`, and control archiving of reminders, heartbeats, user-prompt metadata, and user-prompt text as specified.
- Enabled sources appear in the per-message archive without duplicating inter-actor messages, and render cleanly in the Message Flow chord diagram.
- `US_MSG_LOGGING`, `SPEC_MSG_AUDITLOG`, and `AC_MSGLOG_JOURNEY` accurately reflect the per-message archive behavior and the new toggles; Needs checks, unit and system tests, lint, and clean-tree VSIX builds pass.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change (approved 2026-12-10 13:09 CET) | approved |
| Version control | yes | Project Manager | Local branch `feature/message-log-activity-capture`; squash-integrated into `development` at closure; the branch is retained | active |
| Product specification | yes | Architect | Updated `US_MSG_LOGGING`, `REQ_MSG_LOGSETTING`, `REQ_MSG_AUDITLOG`, `SPEC_MSG_LOGSETTING`, `SPEC_MSG_AUDITLOG`, `SPEC_CFG_MANIFEST`, `SPEC_FLOW_LOGVIEWER`, and `AC_MSGLOG_JOURNEY`; verified installed VS Code `1.150.0` wire shapes; strict Sphinx 0 warnings, 24/24 spec tests pass | approved |
| Infrastructure impact | yes | Admin | Verified no `.gitignore`, `WORKSPACE_PATHS`, dependency, schema, or CI workflow changes needed; confirmed `npm run compile:packages`, `npx tsc -p packages/flow/webview`, `core` and `flow` esbuild bundles, `vsce ls`, `npm run lint` (`0` errors), 109/109 targeted tests, and strict Sphinx (`0` warnings) | complete |
| Documentation impact | yes | Technical Writer | Updated `docs/user guides/core.md`, `packages/core/README.md`, `docs/user guides/flow.md`, and `packages/flow/README.md`; `docs/build.ps1 -Clean` passed (0 warnings) | complete |
| Implementation and unit verification | yes | Developer | `jarvis:` IDs plus inbox-marker/archive lookup make User-turn classification subscriber-order independent even with logging off; deterministic hard-link publication is strict and immutable; readers preserve timestamp order; full/build verification passes | complete |
| Test design | yes | Tester | Defaults, live per-source gating, prompt privacy/filtering, idempotent archive identity, non-disruptive source behavior and Flow rendering trace to requirement-level tests and the expanded `AC_MSGLOG_JOURNEY`; focused tests pass | complete |
| Quality review and test execution | yes | Quality | `proceed` at `3fafdfcd`; F1/F2 verified, F3 closed on procedure review, no open findings | complete |
| User validation | yes | User | User explicitly approved the outcome presented at `0e70025d` and shared Message Flow evidence; full procedure execution was not established | accepted |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | complete |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `message-log-activity-capture` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@CrewN` acquires `main` only during Release `Publication`).

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew1` | `Project Manager@` | Acquired for `message-log-activity-capture`. Authorizes dispatch writes in `Crew1` and all `Current responsibility` writes on `feature/message-log-activity-capture` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew1` is verified clean (`git -C Crew1 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `message-log-activity-capture`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew1` clean-tree + detach verification onto `development` before releasing `development` and `Crew1` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | not applicable: message-log capture does not touch Outlook COM/MAPI | not applicable |
| `hw-win-sandbox` (Windows Sandbox VM) | not applicable: no Windows Sandbox VM test required | not applicable |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | Acquire for `message-log-activity-capture` before any EDH run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `message-log-activity-capture`) and release immediately after the run — always before handoff, `User Validation`, or integration. |

## Product Specification

**Status:** approved

### Affected Artifacts

Built with `syspilot.impact-python` (`get_need_links.py`).

Impact query: `US_MSG_LOGGING`, `REQ_MSG_AUDITLOG`, `REQ_COM_AUTOMATIONS`; direction: `both`; depth: `2`.

| Artifact | Change | Rationale |
|---|---|---|
| `US_MSG_LOGGING` (`docs/userstories/us_msg.rst`) | modified | K100 alignment with per-message archive (on by default, delivered + cross-workspace sends, deleted pending messages excluded) + K99 activity-capture outcomes (reminders, heartbeats, user prompts metadata-only by default, prompt text opt-in). |
| `REQ_MSG_LOGSETTING` (`docs/requirements/req_msg.rst`) | modified | Adds AC-5..AC-7 specifying `jarvis.messages.logReminders` (`true`), `jarvis.messages.logHeartbeats` (`true`), `jarvis.messages.logUserPrompts` (`true`), and `jarvis.messages.logUserPromptContent` (`false`), master gating by `jarvis.messages.logging`, toggle 3/4 interaction, and live non-blocking behavior. |
| `REQ_MSG_AUDITLOG` (`docs/requirements/req_msg.rst`) | modified | Extends archive schema & writers for `"Reminder"`, `"Heartbeat"`, and `"User"` entries, non-duplication of inter-actor messages, idempotency across reconnects/multi-window workspaces, and warning-only error handling. |
| `SPEC_MSG_LOGSETTING` (`docs/design/spec_msg.rst`) & `SPEC_CFG_MANIFEST` (`docs/design/spec_cfg.rst`) | modified | Declares the four flat sibling boolean settings in the `Messages` group of `packages/core/package.json`. |
| `SPEC_MSG_AUDITLOG` (`docs/design/spec_msg.rst`) | modified | Specifies `archiveMessage(..., dedupeKey?)` idempotent filename, `ahpClient.automations.onCompleted` capture for Reminders & Heartbeats, and `MessagePath` `chat/turnStarted` → `AhpClient.onUserPrompt` capture for User prompts with `origin.kind` and `jarvisQueuedIds`/`lookupBatchIds` deduplication. |
| `SPEC_FLOW_DATASERVICE` & `SPEC_FLOW_LOGVIEWER` (`docs/design/spec_flow.rst`) | modified | `SPEC_FLOW_DATASERVICE` orders valid archive entries ascending by `(timestamp, filename)` so deterministic `act-<sha256>.json` entries interleave chronologically with timestamp-prefixed files; `SPEC_FLOW_LOGVIEWER` specifies muted italic `(content not logged)` placeholder and omitted Requeue button for metadata-only (`text === ""`) entries. |
| `AC_MSGLOG_JOURNEY` (`docs/acceptance/ac_messagelogging.rst`) | modified | K100 + K99 end-to-end validation journey covering all five settings, delivered/deleted inter-actor messages, reminders, heartbeats, metadata-only and content-enabled user prompts, and Message Flow rendering (`:status: approved`). |
| `REQ_FLOW_DATASOURCE`, `REQ_FLOW_CHORDVIEW`, `REQ_FLOW_ACTORCLICK`, `REQ_COM_AUTOMATIONS`, `SPEC_COM_AUTOMATIONS` | no change | Verified compatible: `dataService.ts` already accepts `text: ""`, `chord.ts` omits blank sample lines, `actorClick` safely ignores non-Actor node names (`REQ_FLOW_ACTORCLICK` AC-3), and `JarvisAutomationEntry` already exposes `kind`, `actor`, `title`, `text`, `resource`, and `lastRunCompletedAt`. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| **Installed Host (`1.150.0`) wire verification:** Audited `agentHostMain.js` for `chat/turnStarted`, `chat/pendingMessageSet`, and `vscode.scheduledChat` (`prepareSessionMessage`). Confirmed: (1) scheduled automation turns carry `message.origin.kind === 'automation'`, (2) user turns carry `message.origin.kind === 'user'` (or absent) with `{ turnId, startedAt, queuedMessageId?, message: { text, origin } }`, (3) internal turns carry `'agent'` / `'tool'` / `'systemNotification'`. | Inspected `C:\Users\Georg\AppData\Local\Programs\Microsoft VS Code\c1c08d4bc3\resources\app\out\vs\platform\agentHost\node\agentHostMain.js`. |
| **Flat sibling setting keys:** Chose `jarvis.messages.logReminders`, `jarvis.messages.logHeartbeats`, `jarvis.messages.logUserPrompts`, `jarvis.messages.logUserPromptContent` (not `jarvis.messages.logging.*`) to avoid JSON key-prefix collisions with existing boolean `jarvis.messages.logging`. | `SPEC_MSG_LOGSETTING`, `SPEC_CFG_MANIFEST`. |
| **Dual capture hooks, single archive store:** Reminders & Heartbeats are captured from `ahpClient.automations.onCompleted(entry)` (workspace-scoped, tombstone-excluded, always subscribed even when an Actor's chat is not yet tracked); User prompts are captured from `MessagePath` `chat/turnStarted` → `AhpClient.onUserPrompt`, excluding non-`'user'` origins and Jarvis-owned turns via positive ownership evidence (`jarvis:`/`jarvisQueuedIds`, inbox/archive/marker lookup and `[Jarvis Message Service]` prefix; never `consumedBatchIds`, so queued external User turns are captured). Both write via deterministic `archiveMessage(..., dedupeKey)` hard-link publication and readers sort by `(timestamp, filename)`. | `REQ_MSG_AUDITLOG` AC-5, `SPEC_MSG_AUDITLOG`; `packages/core/src/engine/ahp/automations.ts`, `messagePath.ts`, `messageQueue.ts`. |
| **F1–F3 remediation (`REQ_MSG_AUDITLOG`, `SPEC_MSG_AUDITLOG`, `SPEC_FLOW_DATASERVICE`, `AC_MSGLOG_JOURNEY`):** (1) F1: every Jarvis-dispatched `chat/pendingMessageSet` uses `jarvis:${randomUUID()}`, `MessagePath` records matched/recovered IDs in `jarvisQueuedIds` before `consumeBatch`, `consumeMessages` writes a hidden `inbox/.jarvis-batch-<sha256>` marker before unlinking any non-prefixed legacy batch when `archive === false` (never touching `archive/`), and `hasArchivedBatchId` checks both that marker and `archive/`. (2) F2: `archiveMessage` publishes deterministic `act-<sha256>.json` exclusively via hidden `.tmp` + atomic `fs.linkSync` (verified `EEXIST` on Windows NTFS); any non-`EEXIST` error cleans up `.tmp` and rethrows without creating `finalPath` (no non-atomic `wx` fallback); `readArchive` and `readMessageLog` sort ascending by `(timestamp, filename)`. (3) F3: closed by Quality. | `docs/requirements/req_msg.rst`, `docs/design/spec_msg.rst`, `docs/design/spec_flow.rst`, `docs/acceptance/ac_messagelogging.rst`; strict Sphinx 0 warnings, 24/24 spec tests pass. |
| **Toggle 3 & Toggle 4 interaction:** `jarvis.messages.logging` is the master gate; `logUserPromptContent` (`false` by default) only controls whether `text` is populated vs `""` when `logUserPrompts` is `true` — setting `logUserPrompts: false` suppresses User prompt archiving even if `logUserPromptContent: true`. | `REQ_MSG_LOGSETTING` AC-6. |
| **Strict Sphinx & spec tests:** `python -m sphinx -b html -W --keep-going -E docs docs/_build/html` passed (0 warnings, 0 schema warnings); `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` passed (3 files, 24/24 tests). | Verified locally on `feature/message-log-activity-capture`. |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| `.gitignore` and `WORKSPACE_PATHS` (`packages/core/src/engine/core/configPaths.ts`) | None | Deterministic activity archive files (`*-act-<sha256>.json`) and atomic temp markers (`.<filename>.<pid>.<uuid>.tmp`) write exclusively inside `.jarvis/messages/archive/`, which is already ignored under `.jarvis/messages/` in `WORKSPACE_PATHS`, `# BEGIN JARVIS MANAGED`, and `testdata/.jarvis/messages/` (`src/tests/gitignore-manager.test.ts` passes). |
| TypeScript compiles, webview type-checking, and esbuild bundles (`packages/core`, `packages/flow`) | None | No new runtime or dev dependencies. Verified `npm run compile:packages`, `npx tsc -p packages/flow/webview` (checking `packages/flow/webview/logviewer.ts`, which `packages/flow/tsconfig.json` excludes), `node packages/core/build.js --minify` (`335.6kb`), and `npm --workspace packages/flow run bundle` (`node build.js && node webview-build.js`). |
| VSIX manifests and packaged contents (`packages/core/package.json`, `packages/{core,flow}/.vscodeignore`) | None | Four flat sibling boolean settings (`jarvis.messages.logReminders`, `jarvis.messages.logHeartbeats`, `jarvis.messages.logUserPrompts`, `jarvis.messages.logUserPromptContent`) are declared under `Messages` in `packages/core/package.json` without colliding with `jarvis.messages.logging`. `npx vsce ls --no-dependencies` in `packages/core` and `packages/flow` confirms `out/extension.js`, `out/apps/session/messageActivity.js`, and `out/webview/logviewer.js` ship cleanly (`Quality@Crew1`'s clean-tree 6-VSIX verification applies during `Quality Review`). |
| ESLint, test harness (`src/tests/__mocks__/vscode.ts`), and CI workflows (`.github/workflows/{release,docs}.yml`) | None | `src/tests/__mocks__/vscode.ts` requires no updates; `npm run lint` passed (`0` errors, `211` baseline warnings); `npx vitest run src/tests/ahp-message-path.test.ts src/tests/flow-archive-requeue.test.ts src/tests/heartbeat-and-reminder-cleanup.test.ts src/tests/message-activity-capture.test.ts src/tests/message-flow-dataservice.test.ts src/tests/gitignore-manager.test.ts` passed (`6` files, `109/109` tests); `python -m sphinx -b html -W --keep-going docs docs/_build/html` passed (`0` warnings). `.github/workflows/{release,docs}.yml` are unaffected. |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|
| Activity identity | Publish one deterministic `act-<sha256>.json` from a hidden temp through atomic exclusive `fs.linkSync`; `EEXIST` retains the winner and every other error rethrows after cleanup | Timestamped deterministic files plus claim files; non-atomic `wx` fallback; random files plus scans | Concurrent writers cannot create, overwrite or expose an incomplete identity, and unsupported hard-link filesystems fail observably. |
| User prompt privacy | Metadata entry by default (`text: ""`), full text only when content setting is true | Always store prompt text; skip User prompts entirely | Preserves source visibility while requiring explicit opt-in for private prompt content. |
| Jarvis-self prompt exclusion | Prefix new Jarvis IDs with `jarvis:` and check `jarvisQueuedIds`, inbox membership, archived `batchId`, logging-off inbox markers, and announcement prefix | Treat every `queuedMessageId` as Jarvis-owned; rely only on in-memory state that another window can retire first | Direct and Host-queued external User turns are captured while legacy and new Jarvis batches remain excluded independent of subscriber order or receipt logging. |
| Failure policy | Capture errors warn and never affect automation cleanup, re-arm or prompt delivery | Make capture failures fatal | Logging is observational and must not disrupt the source behavior it records. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `messageQueue.ts` | Added deterministic hard-link publication, logging-off ownership markers, archive/marker lookup and timestamp-aware ordering | `message-flow-dataservice.test.ts` covers immutable identity; `message-store-concurrency.test.ts` proves overlapping writes, marker retention and non-atomic-error cleanup |
| `messageActivity.ts`, `extension.ts` | Captures completed Reminder/Heartbeat events under live toggles without disrupting cleanup/re-arm | `message-activity-capture.test.ts` covers master/per-source toggles and tombstone exclusion |
| `messagePath.ts`, `client.ts`, `extension.ts` | Prefixes Jarvis-dispatched IDs and classifies using in-memory, inbox or archive ownership evidence while emitting external User prompts | `ahp-message-path.test.ts` covers direct/queued external User, prefixed IDs, recovered active batches and archive-backed legacy observations |
| `logviewer.ts`, manifest | Adds four settings, empty-text placeholder and no Requeue for metadata-only entries | `flow-archive-requeue.test.ts` and `heartbeat-and-reminder-cleanup.test.ts` |
| Overall | Full automated/build evidence | 1,310 pass / 3 skips; lint 0 errors; strict Sphinx; all package compiles and six VSIXs |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Four activity settings are boolean with the required `true`/`true`/`true`/`false` defaults and remain flat siblings of `jarvis.messages.logging` | system (manifest contract) | `REQ_MSG_LOGSETTING` AC-1/AC-5, `SPEC_MSG_LOGSETTING`, `SPEC_CFG_MANIFEST` | `src/tests/heartbeat-and-reminder-cleanup.test.ts` |
| Completed Reminder and Heartbeat runs archive their source-specific text only under the master and matching per-source settings; tombstones are excluded | system (capture policy) | `REQ_MSG_LOGSETTING` AC-5/AC-6/AC-7, `REQ_MSG_AUDITLOG` AC-2/AC-3/AC-5 | `src/tests/message-activity-capture.test.ts` |
| A real-shape `chat/turnStarted` emits external User prompts but excludes automation turns, Jarvis queued/batch messages and startup/announcement prompts | system (host wire/filtering) | `REQ_MSG_LOGSETTING` AC-5/AC-6, `REQ_MSG_AUDITLOG` AC-5, `SPEC_MSG_AUDITLOG` | `src/tests/ahp-message-path.test.ts` |
| Repeated automation observations overwrite the same deterministic archive entry; captured Reminder/Heartbeat/User entries remain valid Flow inputs including metadata-only empty text | system (idempotency/data path) | `REQ_MSG_AUDITLOG` AC-2/AC-4/AC-5, `SPEC_MSG_AUDITLOG`, `SPEC_FLOW_LOGVIEWER` | `src/tests/message-flow-dataservice.test.ts` |
| Metadata-only User entries render `(content not logged)` and do not expose Requeue, while ordinary archived messages remain requeueable | system (Log Viewer) | `REQ_MSG_AUDITLOG` AC-2, `SPEC_FLOW_LOGVIEWER` | `src/tests/flow-archive-requeue.test.ts` |
| Defaults, delivered/deleted inter-actor behavior, one copy per enabled source, metadata-only and opt-in prompt text, independent live disable of Reminder/Heartbeat capture, master off, cleanup and Flow rendering form one User journey | validation | `US_MSG_LOGGING`, `REQ_MSG_LOGSETTING`, `REQ_MSG_AUDITLOG`, `AC_MSGLOG_JOURNEY` | `docs/acceptance/ac_messagelogging.rst` |

**Method:** Reuse the Developer's production-path tests as requirement evidence instead of duplicating their implementation setup. Deterministic checks cover manifest shape, completed-automation policy, Host event filtering, archive identity and Flow rendering. The manual journey covers the live Extension Development Host boundary, all five settings, independent source suppression without reload, delivery continuity, User-prompt privacy, cleanup and User-visible rendering.

**Validation procedure:** Execute `AC_MSGLOG_JOURNEY` once in `testdata` with an empty archive and open `TestSender` / `TestTarget` chats. Establish pending and delivered inter-actor baselines, then observe metadata-only and content-enabled User prompts, one Reminder, one Heartbeat, and Message Flow / Log Viewer output. Disable `logUserPrompts` while `logUserPromptContent` remains enabled, disable Reminder and Heartbeat capture one at a time, and disable the master logging switch; each source must continue executing/delivering while its logging effect is suppressed. Remove test automations and verify no cleanup-generated records.

**Limits:** Deterministic capture tests do not prove Extension Development Host delivery timing or that a real User turn arrives with the installed Host shape. The User executes those boundaries in the acceptance journey. Archive-write failures are observed as warning-only behavior in source/quality review; they are not intentionally induced in the User journey.

**Evidence:** Focused F1/F2 regression and concurrency coverage passes 86/86 tests. Full Developer verification passes 1,310 tests / 3 platform skips, lint with 0 errors, strict Sphinx, all package compiles and six VSIX builds.

## Documentation Impact

**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/core.md` | Documented activity capture (`jarvis.messages.logReminders`, `jarvis.messages.logHeartbeats`, `jarvis.messages.logUserPrompts`, `jarvis.messages.logUserPromptContent`) under `Messaging` and added all four settings to `Configuration` | Updated in this commit; `docs/build.ps1 -Clean` passed (0 warnings) |
| `packages/core/README.md` | Updated `Messaging` feature bullet to cover archived Reminders, Heartbeats, and metadata-only / opt-in User prompts | Updated in this commit; triggers clean-tree VSIX build in Quality review |
| `docs/user guides/flow.md` | Documented archived Reminders, Heartbeats, and User prompts in the intro and `(content not logged)` + omitted **Requeue** for metadata-only entries in `Read the message log (archive)` | Updated in this commit; `docs/build.ps1 -Clean` passed (0 warnings) |
| `packages/flow/README.md` | Synced intro and `Message log viewer` bullet with `docs/user guides/flow.md` | Updated in this commit; triggers clean-tree VSIX build in Quality review |
| `README.md`, `docs/user guides/getting-started.md`, and other guides/READMEs | Checked for message-logging / archive descriptions; no obsolete statements found | Review sweep |

## Quality Review

**Status:** complete

**Current judgment:** `proceed` at `3fafdfcd` (base `c58f5922`). A second client recognizes legacy Jarvis ownership even when receipt logging is off, while ordinary queued User prompts still capture metadata by default. Unsupported activity publication fails visibly in the logs without exposing a partial file; concurrent supported publication retains one complete record. F3 remains closed on procedure review. No shared host was acquired; User Validation is pending.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE and Trace | Eight changed Needs in Affected Artifacts plus `REQ_COM_AUTOMATIONS`; `same-document` and both directions at depth 1 | 61 distinct peers, 59 examined Needs and 63 relationships; no structural findings or unresolved targets. Compared the changed story, archive requirements, gating, Host lifecycle and acceptance steps. | Inbox batch retirement and external prompt capture need distinct ownership checks. A repeat observation must preserve archive identity even when event data falls back to a local clock. | Semantic review focused on the changed capture boundaries; graph results do not establish Host behavior. |
| MECE and Trace re-review | Same scope and depth at `1af5d3f1` | Strict Sphinx and both analyzers pass; no structural findings. Walked revised `US_MSG_LOGGING` → `REQ_MSG_AUDITLOG` AC-5 → `SPEC_MSG_AUDITLOG` → code/tests and `AC_MSGLOG_JOURNEY`. | A scan followed by an independent rename does not enforce one file across writers. The spec requires retaining batch ownership, but the implementation can consume the only evidence before classification. See F1–F3. | The live User journey was not run; the ownership and publication failures were reproduced at the protocol and filesystem boundaries. |
| MECE and Trace re-review | Same-document peers; both directions at depth 1 for the same nine Needs at `cfc84a81` | Strict Sphinx and both analyzers pass with zero structural findings; reviewed revised ownership, archive and journey clauses against code and tests. | Per-client batch ownership does not establish cross-window ownership; removing a stale pathname without binding it to the observed claim does not establish exclusivity. Revised fixture sequence resolves F3. | Controlled protocol and filesystem probes; no live User journey. |
| MECE and Trace re-review | Same-document peers, both directions at depth 1; previous nine Needs plus `SPEC_MSG_QUEUESTORE` and `SPEC_FLOW_DATASERVICE` at `352ee652` | Both analyzers pass with zero structural findings. Reviewed privacy, master switch, ownership and both archive readers against the revised design. | `SPEC_MSG_AUDITLOG` treats fallback `EEXIST` as proof of a complete file, but the fallback exposes that path before the write; this also contradicts the atomic publication invariant in `SPEC_MSG_QUEUESTORE` AC-6. Archived ownership is conditional on the consuming client's master switch. | Controlled Host-shaped event sequence and simulated hard-link error; independent native publication run on the review host. |
| MECE and Trace re-review | Same eleven Needs at `3fafdfcd`, same-document peers and both directions at depth 1 | Both analyzers report zero structural findings. Compared master gating, legacy receipt, atomic publication, reader chronology, and the unchanged User procedure. | A hidden inbox marker preserves legacy ownership without an archive write; activity publication is either atomic or fails and is logged, with no incomplete final file. F1/F2 closed. | Host-shaped event sequence and injected filesystem error; no live User journey. |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `message-log-activity-capture`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew1` and `message-log-activity-capture`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Full regression, lint and builds | Clean `0ce73ebe`: `npm test -- --testTimeout 15000`, `npm run lint`, `npm run compile:packages`, Flow webview type-check, strict Sphinx, Needs gate with base `c58f5922` | 91 files, 1,304 pass, 3 platform skips. Lint has zero errors and 211 warnings; compiles and strict docs passed. Needs gate reports only `US_MSG_LOGGING` not yet named in User Validation. |
| VSIX packaging | Clean `0ce73ebe`: minified Core and six `vsce package --no-dependencies` builds | All six archives passed manifest, repository and entry-point checks; Core ships the four expected defaults and Flow ships its bundled Log Viewer. |
| Compiled capture and archive probes | `0ce73ebe` compiled `MessagePath` and `archiveMessage`; installed VS Code `1.150.0` Host turn-start shape inspected | Direct external User turn emitted; external User turn with the Host's `queuedMessageId` did not. Two observations with the same turn key and different fallback timestamps produced two archive files. Controlled protocol boundary, not a live User run. |
| Full regression, lint and builds | Clean `1af5d3f1`: `npm test -- --testTimeout 15000`, `npm run lint`, `npm run compile:packages`, Flow webview type-check and strict Sphinx | 91 files, 1,304 pass, 3 platform skips. Lint: zero errors, 211 warnings. Compiles, Flow type-check and strict docs pass. |
| VSIX packaging re-check | Clean `1af5d3f1`: minified Core and six `vsce package --no-dependencies` builds | Six archives pass repository, manifest and entry-point checks; Core ships the four expected defaults and Flow ships its bundled Log Viewer. |
| Durable batch and concurrent archive probes | `1af5d3f1`: compiled `MessagePath` with real `lookupBatchIds`/`consumeMessages`; two independent workers through production `archiveMessage`, synchronized after reading the same empty archive | F1: two external prompts and one recovered Jarvis batch produced three User rows plus the original TestSender row. F2: same activity key with different observation times produced two files sharing the activity suffix. These failures are missed by a lookup stub that never retires the batch and a sequential archive test. |
| Full regression, lint and builds | Clean `cfc84a81`: `npm test -- --testTimeout 15000`, `npm run lint`, `npm run compile:packages`, Flow webview type-check and strict Sphinx | 91 files, 1,307 pass, 3 platform skips. Lint: zero errors, 216 warnings. Compiles, Flow type-check and strict docs pass. |
| VSIX packaging re-check | Clean `cfc84a81`: minified Core and six `vsce package --no-dependencies` builds | Six archives pass repository, manifest and entry-point checks; Core ships the four expected defaults and Flow ships its bundled Log Viewer. |
| Cross-window ownership and stale-claim probes | `cfc84a81`: two independent `MessagePath` clients using the real shared inbox/archive; two workers using production `archiveMessage` with a barrier between stale observation and takeover | F1: the consuming window suppressed the replay, but the second window emitted a User archive row in addition to the original TestSender row. An externally queued prompt still emitted. F2: the delayed reclaimer removed the fresh claim after the first winner had rescanned; both wrote a visible file for the same key. |
| Full regression, lint and builds | Clean `352ee652`: `npm test -- --testTimeout 15000`, `npm run lint`, `npm run compile:packages`, Flow webview type-check and strict Sphinx | 91 files, 1,308 pass, 3 platform skips. Lint: zero errors, 217 warnings. Compiles, Flow type-check and strict docs pass. |
| VSIX packaging re-check | Clean `352ee652`: minified Core and six `vsce package --no-dependencies` builds | Six archives pass repository, manifest and entry-point checks; Core ships the four expected activity defaults and Flow ships its bundled Log Viewer. |
| Ownership and atomicity controls | `352ee652`: compiled `MessagePath`, real shared inbox/archive; barrier immediately before simultaneous native hard links; production Core and Flow readers | The second client suppresses prefixed and archived legacy IDs and captures ordinary external queued User turns. Both native writers return one immutable file despite different timestamp/text; Core and Flow interleave it correctly with ordinary archive records. |
| Fallback probes | `352ee652`: controlled clients with receipt logging off/on; real filesystem with `linkSync` returning `EPERM` in a worker paused before writing to its exclusive final descriptor | The second client emits the unarchived legacy batch as User. On the write fallback a competitor reports success while the final file is empty and neither reader returns a record. After the writer exits before the payload write, a repeated observation again reports success without repairing the empty file. |
| Full regression, lint and builds | Clean `3fafdfcd`: `npm test -- --testTimeout 15000`, `npm run lint`, `npm run compile:packages`, Flow webview type-check and strict Sphinx | 91 files, 1,310 pass, 3 platform skips. Lint: zero errors, 217 warnings. Compiles, Flow type-check and strict docs pass. |
| VSIX packaging re-check | Clean `3fafdfcd`: minified Core and six `vsce package --no-dependencies` builds | Six archives pass repository, manifest and entry-point checks; Core ships the four expected activity defaults and Flow ships its bundled Log Viewer. |
| Fallback re-check | `3fafdfcd`: two `MessagePath` clients using one real inbox/archive; injected `EPERM` before hard link with expiry-free retry and a competing native publisher; production Core and Flow readers | A logging-off receipt does not create `archive/`; the logging-on client ignores the same legacy batch and its replay, and archives a genuine queued prompt with empty `text`. Failed hard links leave no final or temp file, do not block a later successful observation, and do not disturb the competing winner. |

When `Quality@Crew1` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/message-log-activity-capture`.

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
| Message archive and Flow outcome (`US_MSG_LOGGING`) | User shared a rendered Message Flow diagram showing TestSender, TestTarget, User, Reminder, and Heartbeat, and accepted the outcome. The [full procedure](../acceptance/ac_messagelogging.rst) is not recorded as executed; the screenshot does not establish the settings or prompt-content checks. | 2026-12-10 |

**Decision:** accepted (User, 2026-12-10 19:11 CET): "approved" for the outcome presented at `0e70025d`.

## Closure

**Status:** closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `message-log-activity-capture`, and integrates `feature/message-log-activity-capture`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/message-log-activity-capture` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew1` to merge `development` into `feature/message-log-activity-capture`, re-run affected tests, and perform a `Quality@Crew1` delta-check, then squash-merge `feature/message-log-activity-capture` into `development`.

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

**Final outcome:** Accepted by the User (2026-12-10 19:11 CET). Squash-integrated into `development` as `0b84c499` (Fast Path; `development` had only moved by the removal of nine archived v0.40.0 Contracts); compile and 1,310 tests pass (3 platform skips). Statistics: `.syspilot/stats/message-log-activity-capture-stat.md`.
