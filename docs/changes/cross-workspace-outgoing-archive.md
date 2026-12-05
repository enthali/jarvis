# Change Contract: cross-workspace-outgoing-archive

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager@<br>
**Assigned crew:** Crew2<br>
**Current blocker:** none<br>
**Created:** 2026-12-05<br>
- **Operation Mode**: **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-05 | 08:09 | Project Manager@ | Architect@Crew2 | User approved Intent and Outcome and Contract release (08:09 CET, mode autonomous). `Crew2` is granted and `feature/cross-workspace-outgoing-archive` is registered. Proceed with Product Specification (`REQ_MSG_AUDITLOG` AC-3, `SPEC_MSG_QUEUESTORE`, `SPEC_MSG_AUDITLOG`, `SPEC_MSG_LOGSETTING`, and Flow diagram/requeue handling for foreign destinations under `REQ_FLOW_REQUEUE`). |
| 2026-12-05 | 08:14 | Architect@Crew2 | Developer@Crew2 | Product specification updated (`REQ_MSG_LOGSETTING`, `REQ_MSG_AUDITLOG`, `REQ_FLOW_DATASOURCE`, `REQ_FLOW_REQUEUE`, `SPEC_MSG_QUEUESTORE`, `SPEC_MSG_LOGSETTING`, `SPEC_MSG_AUDITLOG`, `SPEC_COM_TOOLS`, `SPEC_FLOW_LOGVIEWER`, `SPEC_FLOW_REQUEUE`); strict Sphinx `-W --keep-going -E` and spec tests pass. Handing over for implementation and unit verification. |
| 2026-12-05 | 08:21 | Developer@Crew2 | Technical Writer@Crew2 | Implemented outgoing cross-workspace archiving, logging opt-out, own-workspace exclusion, exact timestamp reuse, and foreign-destination requeue protection at `ff66e902`; all 89 test files and 1,180 tests pass, all packages compile, and the Flow bundle passes. Handing over for documentation impact. |
| 2026-12-05 | 08:23 | Technical Writer@Crew2 | Tester@Crew2 | Updated Core and Flow user guides and Flow README for outgoing cross-workspace archiving, logging opt-out, own-workspace exclusion, and foreign-destination Requeue omission (`7dea16ee`); `docs/build.ps1 -Clean` passed. Handing over for test design. |
| 2026-12-05 | 08:34 | Tester@Crew2 | Quality@Crew2 | Added requirement-level publication-failure, logging-off, and bidirectional Flow cases; 38 focused tests pass. User validation journey is specified; handing over for review and execution. |
| 2026-12-05 | 08:38 | Quality@Crew2 | Architect@Crew2 | Verification blocked: a sender archive write failure is reported as a send error after queueing, and the archive/Requeue clauses disagree. Automated suites, strict docs and six-package build passed; User Validation remains pending. |
| 2026-12-05 | 08:39 | Architect@Crew2 | Developer@Crew2 | Resolved specification findings: specified non-error partial outcome on post-publication sender archive failure (`REQ_MSG_AUDITLOG`, `SPEC_MSG_AUDITLOG`, `SPEC_COM_TOOLS`) and reconciled archive/Requeue descriptions (`REQ_MSG_QUEUE`, `SPEC_FLOW_DATASERVICE`, `REQ_FLOW_REQUEUE`, `US_FLOW_LOGVIEWER`). Strict Sphinx and spec tests pass. Handing over for `actorMessageTools.ts` partial-outcome handling and Core `package.json` setting description alignment. |
| 2026-12-05 | 08:42 | Developer@Crew2 | Quality@Crew2 | Implemented non-error partial send outcomes when local archive publication fails and aligned the Core logging-setting description at `6e6a604f`; 89 files / 1,185 tests pass, all packages compile, and all six VSIX packages build. Handing over for re-review and re-execution. |
| 2026-12-05 | 08:45 | Quality@Crew2 | Tester@Crew2 | Confirmed the partial send outcome, Settings alignment, and actual Requeue render. The open test-design finding remains: the checked-in source assertion passes with the guard inverted. User Validation remains pending. |
| 2026-12-05 | 08:47 | Tester@Crew2 | Quality@Crew2 | Replaced the source regex with a behavioral Log Viewer render test that distinguishes local and foreign entries and rejects the inverted guard. Focused suite passes 41/41; handing over for finding confirmation. |
| 2026-12-05 | 08:48 | Quality@Crew2 | Architect@Crew2 | Verified the Requeue render test and corrected criterion links. Only the L0 redelivery wording finding remains; User Validation is pending. |
| 2026-12-05 | 08:49 | Architect@Crew2 | Quality@Crew2 | Rewrote `US_FLOW_LOGVIEWER` (`I want` and AC-5) as user-observable redelivery outcome without UI/queue mechanism (preserved in `REQ_FLOW_REQUEUE` and `SPEC_FLOW_REQUEUE`); strict Sphinx and spec tests pass. Handing back for finding confirmation. |
| 2026-12-05 | 09:12 | Quality@Crew2 | Project Manager@ | User accepted the live cross-workspace round trip and Flow result. Quality judgment is `proceed`; no open findings. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved intent and Contract release (2026-12-05 08:09 CET).

### Goal

A message an Actor sends to an Actor of another workspace (`<actor>[@<worktree>]:<workspace>`) appears in the sender's own message log (`.jarvis/messages/archive/`) at the moment it is sent, so the message log and the Message Flow diagram show both directions of a conversation.

### Value

Today a message is archived only when it is received, in the workspace that receives it. A message sent to another workspace never reaches the log of its sender, so the log is incomplete and the diagram shows replies from another workspace without the question that caused them. Users and Actors reading the log see the whole conversation.

### Scope

Decided with the User on 2026-12-05 08:01-08:05 CET:
- **Outgoing entry:** After `sendCrossWorkspace` (`packages/core/src/engine/sessions/actorMessageTools.ts`) has published the message into the inbox of the other workspace, it also writes one entry into the `archive/` of the sending workspace with `sender` the canonical address of the calling Actor and `destination` the full address including the workspace token (`<actor>:<workspace>`), the same `QueuedMessage` shape and the same text and timestamp as the delivered message.
- **Logging setting:** The entry follows `jarvis.messages.logging` like every archive entry: with the setting `false` nothing is written.
- **Own workspace:** A message addressed to the sender's own workspace through its workspace token is a local message; it is archived once, on receipt, and not additionally on send.
- **Offline target:** The entry is written when the message is sent, also when the other workspace is offline, because the log records the send.
- **Specification:** `REQ_MSG_AUDITLOG` AC-3 names receipt and legacy migration as the only writers to `archive/`; the Architect widens it by the outgoing cross-workspace send and decides the wording in `SPEC_MSG_QUEUESTORE`, `SPEC_MSG_AUDITLOG` and `SPEC_MSG_LOGSETTING`. The Architect also decides how the Message Flow diagram and log viewer treat an entry whose destination names another workspace, including the requeue of such an entry (`REQ_FLOW_REQUEUE`: a requeue redelivers an archived entry into the local inbox, which must not happen for a destination in another workspace).

Out of scope: delivery semantics, the message tree, auto-delivery, and archiving messages that are received from another workspace (they already arrive in the inbox and are archived on receipt).

### Observable Outcome

- After an Actor sends a message to `<actor>:<workspace>`, `.jarvis/messages/archive/` of the sending workspace holds one entry with the sender's address and the destination `<actor>:<workspace>`, and the Message Flow diagram draws the sent message and the reply on the same two nodes.
- With `jarvis.messages.logging` set to `false`, no entry is written.
- A message to the own workspace is archived exactly once.
- The requeue of an outgoing entry does not place it into the local inbox.
- Requirement-level tests and the validation journey cover these behaviors; the strict documentation build passes.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; set by the User only | approved (2026-12-05 08:09 CET) |
| Version control | yes | Project Manager | Local branch `feature/cross-workspace-outgoing-archive` in `Crew2`; squash-integrated into `development` at closure; the branch is retained | merged |
| Product specification | yes | Architect | 13 Needs updated across `us_flow.rst`, `req_msg.rst`, `req_flow.rst`, `spec_msg.rst`, `spec_com.rst`, `spec_flow.rst` (including post-publication archive failure partial outcome and archive/Requeue clause reconciliation); strict Sphinx `-W --keep-going -E` and 3 spec test suites pass | done |
| Infrastructure impact | not applicable: no workflow, CI, packaging or build change; confirmed by Admin when the Architect hands on | Admin | none | not applicable |
| Documentation impact | yes | Technical Writer | Updated `docs/user guides/core.md`, `docs/user guides/flow.md`, and `packages/flow/README.md` at `7dea16ee`; `docs/build.ps1 -Clean` passed | done |
| Implementation and unit verification | yes | Developer | Outgoing archive, requeue protection, and archive-failure partial outcomes implemented and verified at `ff66e902` / `6e6a604f`; 89 files / 1,185 tests pass, all packages compile, all six VSIX build | done |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | done (see Test Design) |
| Quality review and test execution | yes | Quality | `proceed`: partial outcome and Settings verified at `08c42008`, Requeue verification at `0b7eff29`, and observable redelivery wording at `0fcdb188`; no open findings | done |
| User validation | yes | User | User confirmed the live Alpha/Beta round trip and Message Flow result on 2026-12-05; separate verification coverage is recorded below | accepted |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | closed |

## Product Specification

**Status:** done

### Affected Artifacts

Built with the project's impact skill. Record the query and give every reported ID one row with its disposition; add by hand the artifacts the query cannot report, such as new ones. The query output is a candidate list, not a complete scope.

Impact query: `get_need_links.py <ID> --direction both --depth 2 --flat` for start IDs `REQ_MSG_AUDITLOG`, `SPEC_MSG_QUEUESTORE`, `SPEC_MSG_AUDITLOG`, `SPEC_MSG_LOGSETTING`, `REQ_FLOW_REQUEUE`

| Artifact | Change | Rationale |
|---|---|---|
| `REQ_MSG_LOGSETTING` (`docs/requirements/req_msg.rst`) | modified | Widened description and added AC-4 so `jarvis.messages.logging` governs outgoing cross-workspace archiving as well as receipt archiving. |
| `REQ_MSG_AUDITLOG` (`docs/requirements/req_msg.rst`) | modified | Widened AC-2/AC-3 to include outgoing cross-workspace sends (`sender = caller.address`, `destination = <actor>:<workspace>`, same `text`/`timestamp`, after target inbox write, including offline targets, excluding own-workspace token sends) and specified non-error partial outcome if local archiving fails after target publication; linked `REQ_ACTOR_ADDRESS` and `REQ_MSG_WSREGISTRY`. |
| `REQ_MSG_QUEUE` (`docs/requirements/req_msg.rst`) | modified | Delegated `archive/` scope wording to `REQ_MSG_AUDITLOG` ("archived messages") instead of restating "delivered messages". |
| `REQ_FLOW_DATASOURCE` (`docs/requirements/req_flow.rst`) | modified | Clarified that `archive/` includes outgoing cross-workspace entries so sent messages and replies share the same two nodes in the chord diagram. |
| `REQ_FLOW_REQUEUE` (`docs/requirements/req_flow.rst`) | modified | Scoped description to local log-viewer entries and added AC-7: entries whose `destination` contains `:` (foreign workspace) must not be requeued into the local `inbox/` — Log Viewer omits the Requeue button and `requeueToInbox` rejects before writing. |
| `US_FLOW_LOGVIEWER` (`docs/userstories/us_flow.rst`) | modified | Stated redelivery boundary as a user-observable outcome in `I want` and AC-5 (local entries can be redelivered without creating a new log entry; foreign-workspace entries cannot be redelivered from the log), leaving UI control and queue mechanism in `REQ_FLOW_REQUEUE` / `SPEC_FLOW_REQUEUE`. |
| `SPEC_MSG_QUEUESTORE` (`docs/design/spec_msg.rst`) | modified | Added `archiveMessage(messagesDir, destination, sender, text, timestamp?)` atomic publisher to `archive/` (AC-6) and updated `QueuedMessage.destination` comment for outgoing archive entries. |
| `SPEC_MSG_LOGSETTING` (`docs/design/spec_msg.rst`) | modified | Updated setting description to state that `jarvis.messages.logging` governs both received messages and outgoing cross-workspace messages. |
| `SPEC_MSG_AUDITLOG` (`docs/design/spec_msg.rst`) | modified | Specified outgoing cross-workspace archive write after `sendCrossWorkspace` succeeds (`target.entry.id !== self.id`, `jarvis.messages.logging === true`) and non-error partial outcome if `archiveMessage` throws after target publication; linked `SPEC_COM_TOOLS`. |
| `SPEC_COM_TOOLS` (`docs/design/spec_com.rst`) | modified | Specified outgoing archive call in `jarvis_sendMessage` cross-workspace branch (same `text`/`timestamp`, offline targets included, own-workspace token excluded) and catching post-publication `archiveMessage` failures to return a non-error queued result preserving online/offline wording plus archive warning; linked `SPEC_MSG_AUDITLOG`. |
| `SPEC_FLOW_DATASERVICE` (`docs/design/spec_flow.rst`) | modified | Delegated `archive/` content wording to `SPEC_MSG_AUDITLOG` ("archived message") instead of restating "delivered or migrated message". |
| `SPEC_FLOW_LOGVIEWER` (`docs/design/spec_flow.rst`) | modified | Added AC-7: entries whose `destination` contains `:` display normally without a Requeue button. |
| `SPEC_FLOW_REQUEUE` (`docs/design/spec_flow.rst`) | modified | Added AC-7 and defense-in-depth guard: `logviewer.ts` omits Requeue button on `destination.includes(':')`, and `requeueToInbox()` throws before any filesystem write. |
| `REQ_MSG_WSREGISTRY`, `SPEC_MSG_WSREGISTRY`, `REQ_ACTOR_ADDRESS`, `SPEC_ACTOR_ADDRESS` | no change | `inbox/` message shape and cross-workspace address rules (`REQ_ACTOR_ADDRESS` AC-10) already govern local inbox and `<actor>:<workspace>` syntax without change. |
| `REQ_FLOW_CHORDVIEW`, `REQ_FLOW_ACTORCLICK`, `REQ_FLOW_LOGVIEWER`, `SPEC_FLOW_WEBVIEW`, `SPEC_FLOW_CHORDRENDER`, `SPEC_FLOW_ACTORCLICK` | no change | `dataService.ts` and `chord.ts` already treat `sender`/`destination` as opaque strings (naturally pairing `<localActor>` and `<remoteActor>:<workspace>` on two nodes); clicking a foreign node already no-ops via `jarvis.openMessageActorChat` (`REQ_FLOW_ACTORCLICK` AC-3). |
| `US_MSG_LOGGING`, `US_FLOW_CHORDVIEW`, `US_COM_SEND`, `US_COM_SENDER`, `US_COM_FIND`, `US_COM_DELIVERY`, `AC_MSGLOG_JOURNEY` | no change | L0 stories remain valid; no mechanism belongs at story level. |
| Remaining depth-2 candidates (`MOD_*`, `REQ_CFG_*`, `REQ_AUT_*`, `REQ_EXP_*`, `REQ_MSG_AUTODELIVER_*`, `REQ_MSG_DELETE`, `REQ_MSG_MIGRATION`, `REQ_MSG_REMINDERS_*`, `REQ_MSG_EDITORPLACEMENT`, `REQ_REC_DISPATCH`, `REQ_REL_*`, `SPEC_AUT_*`, `SPEC_CFG_*`, `SPEC_COM_*` other than `SPEC_COM_TOOLS`, `SPEC_DEV_*`, `SPEC_ENG_*`, `SPEC_EXP_*`, `SPEC_FLOW_LOADMORE`, `SPEC_FLOW_TIMELENS`, `SPEC_MSG_*` other than modified) | no change | Outside change scope: delivery, auto-delivery, migration, reminders, editor placement, and tree views are unaffected. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| Shared atomic archive publisher `archiveMessage` in `messageQueue.ts` preserving supplied `timestamp` | Ensures outgoing cross-workspace entry uses atomic `.tmp` + `renameSync` (lazy `archive/` creation), omits `notified`, and records the exact same `timestamp` as the message published into the target workspace's `inbox/`. |
| Own-workspace check `target.entry.id !== self.id` in `sendCrossWorkspace` | Prevents double archiving when an Actor addresses its own workspace via `<actor>:<own-workspace>`: the message lands in the local `inbox/` and is archived once on receipt. |
| Flow diagram node pairing and foreign node click | Writing `sender = caller.address` and `destination = <actor>:<workspace>` mirrors incoming replies (`sender = <actor>:<workspace>`, `destination = caller.address`), so `dataService.ts` and `chord.ts` draw both directions on the same two nodes with zero code change; clicking `<actor>:<workspace>` is already a silent no-op (`SPEC_FLOW_ACTORCLICK` AC-2). |
| Defense-in-depth foreign-destination requeue guard (`destination.includes(':')`) | `REQ_ACTOR_ADDRESS` AC-10 guarantees local addresses never contain `:` and cross-workspace addresses always do. Omitting the Requeue button in `logviewer.ts` prevents dead clicks, while rejecting `destination.includes(':')` in `requeueToInbox()` before any filesystem write guarantees a foreign entry can never enter the local `inbox/` even via direct call. |
| Post-publication sender archive failure partial outcome | Once target `inbox/` publication has succeeded, delivery is irreversible; catching `archiveMessage` failures in `sendCrossWorkspace`, logging them, and returning a non-error queued result (preserving online/offline wording) plus a local archive warning prevents callers from retrying and creating duplicate target messages (`REQ_MSG_AUDITLOG` AC-3, `SPEC_MSG_AUDITLOG`, `SPEC_COM_TOOLS`). |
| Specification validation (strict Sphinx + vitest) | `sphinx-build -b html -W --keep-going -E docs docs/_build/html -q` passed with 0 warnings; `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` passed (3 files, 28 tests). |

## Infrastructure Impact

**Status:** not applicable

## Implementation And Unit Verification

**Status:** done

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Preserve the delivered timestamp | `appendMessageRecord` returns the persisted inbox record, whose timestamp is supplied to `archiveMessage` | Generate a second timestamp or read it back from the target filesystem | Reuses the authoritative published payload without a second clock read or file lookup. |
| Gate sender-side archive publication | Archive only after target inbox publication, only for another workspace entry, and only while `jarvis.messages.logging` is enabled | Archive before send or infer ownership from textual addresses | The post-publication ordering records successful sends, the registry entry ID excludes own-workspace sends, and the runtime setting governs all archive writes. |
| Protect requeue at both boundaries | Omit the Requeue action for `destination.includes(':')` and reject before filesystem creation in `requeueToInbox` | Rely on the UI check alone | The UI avoids dead actions and the service guard blocks direct calls. |
| Preserve successful-send semantics when sender archiving fails | Catch only the post-publication sender archive exception, log it, and append a local-archive failure note to the normal queued result | Return an error or roll back the target message | Target publication is irreversible; a non-error partial result prevents duplicate-causing retries while preserving online/offline wording and existing target-publication failure handling. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/core/src/engine/sessions/messageQueue.ts` | Added shared atomic archive publication and persisted inbox record return | `npm run compile:packages` @ `ff66e902`: all 6 workspaces compiled; `npm test` @ `ff66e902`: 89 files, 1,180 tests passed |
| `packages/core/src/engine/sessions/actorMessageTools.ts`, `packages/core/src/extension.ts` | Archived successful foreign cross-workspace sends with matching payload, respecting logging and own-workspace identity | `npm test` @ `ff66e902`: cross-workspace unit/system coverage passed; `npm run compile:packages` @ `ff66e902`: pass |
| `packages/flow/src/requeueService.ts`, `packages/flow/webview/logviewer.ts` | Rejected foreign destinations before inbox writes and hid their Requeue action | `npm run bundle --workspace packages/flow` @ `ff66e902`: extension and webviews bundled |
| `src/tests/cross-workspace-messaging.test.ts`, `src/tests/cross-workspace-messaging-system.test.ts`, `src/tests/flow-archive-requeue.test.ts` | Covered payload identity, opt-out, own-workspace, offline send, and foreign requeue | `npm test` @ `ff66e902`: 89 files, 1,180 tests passed |
| `packages/core/src/engine/sessions/actorMessageTools.ts`, `packages/core/package.json` | Reported post-publication archive failure as non-error partial success and described receipt plus outgoing-send logging scope | `npm test` @ `6e6a604f`: 89 files, 1,185 tests passed; `npm run compile:packages` and `Build-Vsix.ps1` @ `6e6a604f`: pass, all six VSIX built |

## Test Design

**Status:** done

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Foreign send publishes the target inbox first and writes one sender archive entry with the caller address, qualified destination, and exact delivered timestamp; offline targets are still archived | system | `REQ_MSG_AUDITLOG` AC-2/AC-3, `SPEC_COM_TOOLS` | `src/tests/cross-workspace-messaging.test.ts`, `src/tests/cross-workspace-messaging-system.test.ts` |
| Failed target publication and disabled `jarvis.messages.logging` both leave the sender archive absent while the target inbox behavior remains independently observable | system | `REQ_MSG_LOGSETTING` AC-4, `REQ_MSG_AUDITLOG` AC-3/AC-4 | `src/tests/cross-workspace-messaging.test.ts`, `src/tests/cross-workspace-messaging-system.test.ts` |
| An own-workspace token send queues locally and creates exactly one archive entry only when received | system | `REQ_MSG_AUDITLOG` AC-3, `REQ_FLOW_DATASOURCE` AC-1 | `src/tests/cross-workspace-messaging-system.test.ts` |
| A sent message and its received reply produce the same two Flow nodes and opposite directional edges | system | `REQ_FLOW_DATASOURCE` AC-1/AC-3, `REQ_MSG_AUDITLOG` AC-2/AC-3 | `src/tests/cross-workspace-messaging-system.test.ts` |
| A foreign-destination archive entry has no Requeue action, and direct requeue is rejected before creating `inbox/` or changing `archive/` | system | `SPEC_FLOW_LOGVIEWER` AC-7, `REQ_FLOW_REQUEUE` AC-7 | `src/tests/flow-archive-requeue.test.ts`, `src/tests/cross-workspace-messaging-system.test.ts` |
| Journey: send to another registered workspace, inspect sender Flow and archive payload, reply, disable logging and send again, then send through the own workspace token | validation | `US_MSG_LOGGING`, `US_FLOW_CHORDVIEW`, `US_FLOW_LOGVIEWER`, `US_COM_SEND`, `REQ_MSG_LOGSETTING` AC-4, `REQ_MSG_AUDITLOG` AC-2/AC-3, `REQ_FLOW_REQUEUE` AC-7 | User validation |

**Validation procedure:** Use two root workspaces with one Actor each and run Core plus Flow. Confirm the sender archive gains exactly the enabled foreign send with the same text and timestamp as the target inbox, sender Flow shows both Actors and both directions after the reply, and the disabled and own-workspace-token cases do not add an outgoing entry. In Message Log, confirm the foreign entry has no Requeue action. Pass only if no local inbox file is created from that entry and all observed counts and fields match.

**Evidence:** `npx vitest run src/tests/cross-workspace-messaging.test.ts src/tests/cross-workspace-messaging-system.test.ts src/tests/flow-archive-requeue.test.ts` passed 41 tests in 3 files. Mutation check: inverting `destination.includes(':')` in the Log Viewer made the render test fail with foreign index `0` instead of local index `1`; the production guard was restored before the passing run.

## Documentation Impact

**Status:** done

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/core.md` | Documented outgoing cross-workspace archive writes at send time (including offline targets), own-workspace single-archive behavior, and `jarvis.messages.logging` governing both received and outgoing cross-workspace sends | Updated at `7dea16ee`; `docs/build.ps1 -Clean` passed |
| `docs/user guides/flow.md` | Documented that `.jarvis/messages/archive/` includes outgoing cross-workspace sends and that entries addressed to another workspace omit **Requeue** | Updated at `7dea16ee`; `docs/build.ps1 -Clean` passed |
| `packages/flow/README.md` | Synchronized archive description, `jarvis.messages.logging` requirement, and foreign-destination **Requeue** omission with `docs/user guides/flow.md` | Updated at `7dea16ee` |
| Remaining owned user-facing docs (`README.md`, `packages/core/README.md`, `docs/user guides/getting-started.md`, `docs/user guides/index.md`, other package guides/READMEs, `docs/model-considerations.md`) | Swept for obsolete statements about `archive/`, `jarvis.messages.logging`, and **Requeue**; no updates needed | Grep sweep across all user-facing docs; no affected statements found |

## Quality Review

**Status:** done

**Current judgment:** proceed

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE | Ten modified Needs in Affected Artifacts; same-document, same-type peers | `analyze_mece.py <ID> --scope same-document` for each ID against strict Sphinx `needs_id` at `bf1ae92a`. Exact sets are reproduced by those commands: all requirements in `req_msg` (17) and `req_flow` (9); all specifications in `spec_msg` (16), `spec_com` (9) and `spec_flow` (8), including the start IDs (59 distinct). | No structural flags. Clause review found that the Requeue description still says every entry, contrary to AC-7, and the queue description still describes the archive as delivered-only. | No structured coverage data; the clause review focused on responsibilities touched by the change. |
| Trace | Same ten start IDs; both directions, depth 1 | `analyze_trace.py <ID> --direction both --depth 1` for each ID against the same `needs_id`. Exact named neighborhoods are reproduced by those commands: 50 distinct IDs including starts, 86 directed edge observations, zero unresolved targets. Compared relevant linked clauses and code. | `US_FLOW_LOGVIEWER` and `SPEC_FLOW_DATASERVICE` still describe the pre-change behavior. The successful-send trace says nothing about a failure of the second write; the tool reports an error even though the target can receive the message. | Direct linked neighbors only; no claim about deeper chains or historical discrepancies unrelated to the change. |
| MECE re-review | All 13 modified Needs; same-document, same-type peers | Same command at `08c42008`: 61 distinct IDs, including the two stories in `us_flow`; zero structural flags. | Archive ownership and local-only Requeue clauses now agree. The revised L0 criterion still describes the live message queue instead of only the observable redelivery. | No structured coverage data; semantic review focused on the revised clauses and touched boundaries. |
| Trace re-review | All 13 modified Needs; both directions, depth 1 | Same command at `08c42008`: 62 distinct IDs, 119 edge observations and zero unresolved targets. | Linked archive clauses now cover partial success; code and tests preserve queued/offline wording. The Test Design still cites `REQ_FLOW_LOGVIEWER` AC-6 rather than `SPEC_FLOW_LOGVIEWER` AC-7 for omission. | Direct linked neighbors only. |
| Final story re-review | `US_FLOW_LOGVIEWER`; same-document peers and both directions, depth 1 | Same commands at `0fcdb188`: horizontal peer `US_FLOW_CHORDVIEW`; Trace neighborhood includes both stories, `MOD_FLOW`, `REQ_FLOW_LOGVIEWER`, `REQ_FLOW_REQUEUE`, `US_COM_SEND` and `US_EXP_SIDEBAR`; six edges, zero unresolved. | The story now states who can be redelivered to and what the user sees in the log; UI and queue mechanisms remain in linked requirements/design. The story is consistent with the browsing, redelivery and Flow responsibilities. | Story-delta review; unrelated historical wording was not reopened. |

### Test Execution

Quality executes the tests the change affects (acquiring any required `hw-*` lock via `Admin@` and releasing it immediately after the run, always before `User Validation` or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

| Test or run | Command and commit | Result |
|---|---|---|
| Full automated suite | `npm test -- --testTimeout 15000` @ `bf1ae92a` | Pass: 89 files, 1,182 tests. The foreign Requeue UI check is source-only; the service guard and Flow edge pairing exercise real store files. |
| Compile and Flow bundle | `npm run compile:packages`, `npm run bundle --workspace packages/flow` @ `bf1ae92a` | Pass: all six workspaces compile; Flow host and both webviews bundle. |
| Strict documentation | `sphinx-build -b html -W --keep-going -E docs docs/_build/html -q` @ `bf1ae92a` | Pass; syntax and links do not establish semantic consistency. |
| Six VSIX and contents | `npm ci`; `npm run compile`; `node packages/core/build.js --minify`; `vsce package --no-dependencies` per package @ `bf1ae92a` | Pass: all six packages contain their manifest with repository URL, README and declared main; Flow also contains both webview bundles. VSCE normalizes README to `readme.md`; corrected the inspection to match. |
| Sender archive failure after target publication | `node -` fixture invoking compiled `jarvis_sendMessage` with the real queue store and a regular file at the sender's `archive` path @ `bf1ae92a` | Fail: `EEXIST` rejects the tool after one target inbox file is published. Retrying adds a second target inbox file and again rejects. AHP translates the rejection into `isError` without stating that queueing succeeded. |
| Corrected full suite and documentation | `npm test -- --testTimeout 15000`; `sphinx-build -b html -W --keep-going -E docs docs/_build/html -q` @ `08c42008` | Pass: 89 files, 1,185 tests; strict docs pass. Real-store archive failure test confirms one queued inbox file and a non-error result with an archive failure notice; unit cases cover diagnostic logging, offline wording and publication failure. |
| Corrected compile and six VSIX | `npm ci`; `npm run compile:packages`; `node packages/core/build.js --minify`; `vsce package --no-dependencies` per package @ `08c42008` | Pass: all six compile and package; manifests, repository metadata, README and declared mains verified. Flow contains both webview bundles; packaged Core describes the logging setting's outgoing scope. |
| Requeue independent render and mutation | `node -` fixture transpiles the actual Log Viewer and sends a `logData` event with local and foreign entries; repeat with the guard inverted in memory @ `08c42008` | Product behavior passes: only the local entry renders a Requeue button. Verification adequacy fails: the committed source regex accepts both the correct and inverted guard, while the behavioral probe detects the inversion. |
| Requeue test re-review | `npm test -- --testTimeout 15000`; incremental strict Sphinx @ `0b7eff29` | Pass: 89 files, 1,185 tests. Reviewed the real webview test: it renders foreign and local entries together, identifies the local action, and verifies the click payload. The Tester demonstrated failure with the inverted guard; the Test Design now cites the correct criteria. Package and Needs source inputs are unchanged from `08c42008`; compile, VSIX, MECE and Trace evidence carries forward. |
| Final story check | `sphinx-build -b html -W --keep-going docs docs/_build/html -q`; targeted Vitest story and specification checks @ `0fcdb188` | Pass: strict docs, 3 files / 28 tests. No program, test, or package input changed since `0b7eff29`; full test and package evidence carries forward. |

## Open Findings

Keep this table synchronized with currently open findings, including every failing test. For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | - | - |

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After `Quality@Crew2` records `proceed`, `Quality@Crew2` presents the observable outcome directly to the User (`ask_user`), and in that same step opens the Contract in the User's editor. The User executes the validation procedures and communicates the decision directly to `Quality@Crew2`, who records it here; the decision stays the User's. If the User accepts, `Quality@Crew2` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew2` transfers responsibility to the crew artifact owner who can produce the required outcome.

| Validation | Observation | Date |
|---|---|---|
| Live Alpha/Beta cross-workspace ping and reply, and sender Message Flow (`US_COM_SEND`, `US_MSG_LOGGING`, `US_FLOW_CHORDVIEW`; `REQ_MSG_AUDITLOG` AC-2/AC-3 and `REQ_FLOW_DATASOURCE` AC-1/AC-3 for the demonstrated behavior) | User reported “hat einwandfrei funktioniert” and shared a screenshot showing the reply in Alpha and both actors in Message Flow with two messages. The screenshot also shows one unspecified failed tool call before the successful round trip. Quality independently matched one outgoing and one received archive record per direction, with identical text and timestamps. Logging opt-out, own-workspace receipt, and Requeue visibility were verified separately by automated tests; no separate live user observation was reported for those cases. | 2026-12-05 |

**Decision:** accepted

## Closure

**Status:** closed

- [x] Every included artifact or gate has terminal status and completion evidence.
- [x] Intent and outcome are `approved`.
- [x] Quality has recorded `proceed`.
- [x] Open Findings contains `None`.
- [x] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [x] The feature branch is squash-integrated into `development`.
- [x] Current blocker is `none`.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`, committed on `development` before `RELEASE development`, `RELEASE Crew2` and `UNREGISTER feature/cross-workspace-outgoing-archive` are sent.

**Final outcome:** A message an Actor sends to an Actor of another workspace is written into the sender's own `.jarvis/messages/archive/` at send time, so the message log and the Message Flow diagram show both directions of a conversation. It follows `jarvis.messages.logging`, a message to the own workspace is archived once on receipt, and the requeue of an outgoing entry no longer places it into the local inbox. User accepted the live Alpha/Beta round trip and the Message Flow result on 2026-12-05. Squash `bf94c4fb` on `development`, rebuilt after the merge (compile exit 0, 115 tests in the six affected files pass); branch retained; unreleased.
