# Change Contract: autodelivery-opt-out

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-12-04<br>
- **Operation Mode**: **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-04 | 17:22 | Project Manager | Architect | Research verified steering (kind `steering`, idle chat starts a turn, busy chat accepted); User set mode autonomous and released the Contract at 17:21. Specification work on the REQ/SPEC_MSG_AUTODELIVER* set, REQ_COM_NOTIFY, AC_AUTODELIVERY_JOURNEY and the reminder acceptance is open. |
| 2026-12-04 | 17:27 | Architect | Developer | Specification complete and `approved` for opt-out auto-delivery (`delivery-paused.json` + legacy `autodelivery.json` retirement), flat Messages tree with play/pause toggle (`jarvis.pauseDelivery`/`jarvis.resumeDelivery`), count-free fixed notification text, `state.queuedMessages` deduplication, and `jarvis.messages.deliveryMode` (`queued` default / `steering`); strict Sphinx build and format/persona tests pass. |
| 2026-12-04 | 17:38 | Developer | Tester | Implemented and unit-verified opt-out state, flat Messages tree, pause/resume, exact fixed notification, queued-ID/prefix deduplication and queued/steering mode in `b692df69`, with the ID-path regression assertion in `efe6cb0c`; 87 files / 1166 tests pass, all package builds and strict Sphinx pass, lint has 0 errors. `check_contract_needs.py` now reports only the PM-owned User validation naming gap for `US_COM_DELIVERY`. |
| 2026-12-04 | 17:50 | Tester | Quality | Added requirement-level opt-out integration and wiring coverage; affected tests 67 passed, full suite 88 files / 1171 passed, lint 0 errors. No Tester finding. User executes `AC_AUTODELIVERY_JOURNEY` for `US_COM_DELIVERY` after `proceed`. |
| 2026-12-04 | 17:53 | Quality | Tester | Returned for routing: Documentation Impact and Infrastructure Impact are included and still pending. Test Design remains complete; Quality review has not started. |
| 2026-12-04 | 17:54 | Tester | Technical Writer | Test Design remains complete. Routed first to the pending Documentation Impact owner; Infrastructure Impact remains pending with Admin. |
| 2026-12-04 | 18:21 | Technical Writer | Admin | Core guide, Core README and root README updated for opt-out auto-delivery, flat Messages tree with play/pause toggle, delivery-paused.json, count-free deduplicated announcements and jarvis.messages.deliveryMode; strict docs build and 9 test suites pass. Infrastructure Impact row is pending with Admin. |
| 2026-12-04 | 18:24 | Admin | Quality | Infrastructure Impact complete: no workflow, CI, dependency, asset, or `.gitignore` changes required (`.jarvis/messages/delivery-paused.json` and `testdata/.jarvis/messages/delivery-paused.json` are already ignored, and `compile:packages`, minified core bundle, lint, and strict Sphinx build pass). Note: `packages/core/package.json` and `packages/core/README.md` changed, so the 6-VSIX clean-tree packaging check in `Test Execution` applies. |
| 2026-12-04 | 18:28 | Quality | Architect | `blocked` at `4f38bff8`: pause during an automatic sweep and ID-only deduplication across chats fail focused probes. The tree and notified-state specifications also overlap and disagree. Full suite and six VSIX builds pass. |
| 2026-12-04 | 18:31 | Architect | Developer | Reconciled overlapping specs (`SPEC_MSG_TREEPROVIDER` delegates layout/context/icons to `SPEC_MSG_AUTODELIVER_TREE`; `REQ/SPEC_MSG_AUTODELIVER_TAG` align with per-file `markNotified`) and made per-Actor pause re-check (`SPEC_COM_INBOX`) and per-chat ID retention (`SPEC_COM_INJECT`) explicit; strict Sphinx build and format/persona tests pass. Handing over for the two runtime fixes and regression tests. |
| 2026-12-04 | 18:40 | Developer | Quality | Fixed both interleavings in `f7ffc8f4` and isolated delivery-state tests from the live checkout in `8ac26691`: the mock now uses a temp workspace, explicit paused paths scope legacy retirement, and regression tests cover the live-root boundary. Full suite 89 files / 1175 tests, all package builds, strict Sphinx and lint (0 errors) pass. Needs checker has only the PM-owned `US_COM_DELIVERY` validation naming gap. |
| 2026-12-04 | 18:42 | Quality | Developer | Confirmed both runtime fixes and the spec reconciliation at `70fbf944`. Judgment remains `blocked`: an explicit paused-state path can delete an unrelated legacy-named file in its parent directory. |
| 2026-12-04 | 18:45 | Developer | Quality | Restricted legacy retirement in `c82be56e` to resolver-authoritative `delivery-paused.json` paths; an arbitrary explicit read/write path now never authorizes deletion beside or above that filename. Regression preserves genuine legacy migration while retaining unrelated sentinels and the live-checkout boundary. Full suite 89 files / 1175 tests, builds, strict Sphinx and lint (0 errors) pass. |
| 2026-12-04 | 18:47 | Quality | Project Manager | `proceed` at `bc58d0d7`: the cleanup boundary is verified and Open Findings is `None`. User validation of `AC_AUTODELIVERY_JOURNEY` remains pending. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User confirmed scope and observable outcome (2026-12-04 17:20 CET) and selected `autonomous` mode; `Contract release` granted conditionally on the `Research@Lab` steering verification, which came back green.

### Goal

Switch message auto-delivery from opt-in to opt-out (`delivery-paused.json` holding only paused exceptions, every discovered Actor active by default and visible in the Message Tree with play/pause toggle), eliminate duplicate queued notifications with a concise count-free notification text, and make the `MessagePath` delivery mode configurable between `queued` (default) and `steering` (subject to `Research@Lab` runtime verification).

### Value

Users no longer have to opt every Actor into auto-delivery manually, every Actor and its delivery state (active vs. paused) is visible and toggleable directly in the UI, queued notification noise and stale counts disappear, and workspaces can optionally enable steering so active turns receive incoming questions without waiting for turn completion.

### Scope

Settled by User (2026-12-04):
- **Opt-out persistence & migration:** The Actor list is the source of truth; `delivery-paused.json` stores only paused exceptions (opt-out). Legacy `autodelivery.json` (which listed *enabled* Actors) is migrated to `delivery-paused.json` with all Actors starting on `auto` (empty paused exceptions) and the legacy file removed/cleaned up so previously enabled Actors are never inverted into paused ones.
- **Default & queuing behavior:** Every Actor starts in `auto` state on creation; cross-workspace messages follow the same state. When paused, messages stay queued in the inbox and `notified` is not set.
- **Message Tree UI:** Show every discovered Actor in the Message Tree (even with 0 queued messages) without a separate "Auto Delivery" group; each Actor row shows a green play/deliver arrow when auto-delivery is active, or a pause icon when paused, toggling between the two states.
- **Reminders:** Remove auto-delivery-specific reminder assumptions/wording (reminders simply create a message in the inbox; delivery follows the Actor's play/pause state).
- **No duplicate queued notifications:** Before `MessagePath.deliverAnnouncement` sends a new `chat/pendingMessageSet`, it checks `state.queuedMessages` of the target chat for an already waiting Jarvis notification and queues none if one exists (runtime-verified by `Research@Lab` in `FI-2026-11-10-ahp-queued-notification-identity.md`: client-assigned `id` survives; after a restart, fall back to the fixed `[Jarvis Message Service]` prefix).
- **Count-free notification text:** `announcementText` in `packages/core/src/engine/ahp/messagePath.ts` uses the fixed text `[Jarvis Message Service] Call jarvis_receiveMessage to receive your new message(s).` (no count, no "inbox" to avoid confusion with PIM/Outlook mail, and no "until remaining is 0" since the tool description, `remaining`, and the Actor kernel already state it). Architect and Tester update `REQ_COM_NOTIFY` and any tests asserting the previous wording/count.
- **Delivery mode in `MessagePath`:** Configurable `queued` vs. `steering`, with **default `queued`** (`packages/core/src/engine/ahp/messagePath.ts`). Verified at runtime by `Research@Lab` against the local Agent Host (protocol 1.2.0, `copilotcli` provider; `FI-2026-12-04-ahp-steering-pending-message.md`, actor-context commit `7e6482a`): the `kind` value is `'steering'`; on an idle chat it starts a turn at once, so no fallback to `queued` is needed; on a busy chat it is accepted without destroying the running turn and appears in `state.queuedMessages` as `{ id, kind: "steering" }` and in `state.steeringMessage`, so the duplicate check on `state.queuedMessages` covers both kinds. A provider without `sendSteeringMessage` rejects it with "The session provider does not support steering messages."
- **Test isolation (User, 2026-12-04 18:36):** The test mock root in `src/tests/__mocks__/vscode.ts` no longer points at the live checkout, so tests never delete the real `.jarvis/messages/autodelivery.json`; regression tests cover the boundary.
- **Boundary:** Actor Tree UI remains unchanged in this Change (unifying Messages, Heartbeat, and Reminders into the Actor Tree is deferred as backlog item K85).

Open: none.

### Observable Outcome

- Every discovered Actor appears in the Message Tree (including with 0 messages) with an active (green arrow) or paused (pause icon) state toggle.
- Toggling an Actor to paused writes it to `delivery-paused.json`; incoming messages (local and cross-workspace) stay queued in the inbox without setting `notified` or delivering automatically.
- Toggling back to active removes the exception from `delivery-paused.json` and resumes auto-delivery.
- Newly created Actors default to active auto-delivery.
- Workspaces with a legacy opt-in `autodelivery.json` migrate cleanly to `delivery-paused.json` (all Actors active by default, legacy file removed) without inverting previously enabled Actors into paused ones.
- Reminder acceptance/specification no longer treats auto-delivery as a separate reminder mode.
- Sending multiple messages while a Jarvis notification is already queued in the target chat's `state.queuedMessages` does not queue duplicate notifications.
- `MessagePath` sends the exact notification text `[Jarvis Message Service] Call jarvis_receiveMessage to receive your new message(s).`.
- `MessagePath` delivery mode is configurable between `queued` (default) and `steering` per the verified AHP semantics (including idle-chat handling).
- Product specifications, system/validation tests, and user-facing documentation reflect all changed behaviors.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; set by the User only | approved (2026-12-04 17:21 CET, conditional release of 17:20 CET met by Research verification) |
| Version control | yes | Project Manager | Local branch `feature/autodelivery-opt-out`; squash-integrated into `development` at closure; the branch is retained | merged |
| Product specification | yes | Architect | Changed specification artifacts are linked and checked | complete (strict Sphinx build exit 0; format/persona tests 19 passed) |
| Infrastructure impact | yes | Admin | Affected infrastructure artifacts are updated, or none is affected; workflow, CI and packaging impacts are confirmed against the infrastructure, not inferred from a Needs-only impact query | complete |
| Documentation impact | yes | Technical Writer | Affected user-facing documents are updated | complete |
| Implementation and unit verification | yes | Developer | Changed code and passing unit tests are recorded at `b692df69`, `f7ffc8f4`, and `8ac26691` | complete |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | complete (see Test Design) |
| Quality review and test execution | yes | Quality | Current judgment is `proceed` and `Open Findings` is `None` | proceed |
| User validation | yes | User | Observable outcome is accepted or changes are requested | accepted |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | closed |

## Product Specification

**Status:** complete

### Affected Artifacts

Impact query: `REQ_MSG_AUTODELIVER_CONFIG`, `REQ_MSG_AUTODELIVER_TREE`, `REQ_MSG_AUTODELIVER_CMDS`, `REQ_COM_NOTIFY`, `REQ_MSG_EXPLORER`; direction `both`; depth `2`.

| Artifact | Change | Rationale |
|---|---|---|
| `US_COM_DELIVERY` (`us_com.rst`) | modified | L0 outcomes updated for opt-out default, pause/resume per Actor, restart persistence, and queued/steering mode without duplicates. |
| `REQ_MSG_AUTODELIVER_CONFIG` (`req_msg.rst`) | modified | Switch from opt-in `autodelivery.json` to opt-out `delivery-paused.json` + AC-8 retiring legacy `autodelivery.json` without inverting enabled Actors into paused ones. |
| `REQ_MSG_EXPLORER`, `REQ_MSG_AUTODELIVER_TREE`, `REQ_MSG_AUTODELIVER_CMDS` (`req_msg.rst`) | modified | Remove "Auto Delivery" group node; show every discovered Actor at root level (even with 0 messages) with green play arrow (`jarvisSessionAutoDeliver`) or pause icon (`jarvisSessionPaused`); replace enable/disable commands with `jarvis.pauseDelivery` / `jarvis.resumeDelivery`. |
| `REQ_MSG_REMINDERS_DELIVER` (`req_msg.rst`) | modified | Remove opt-in auto-delivery assumptions; reminders simply enqueue into `inbox/` and follow the Actor's active/paused state. |
| `REQ_COM_NOTIFY` (`req_com.rst`) | modified | Exact count-free text `[Jarvis Message Service] Call jarvis_receiveMessage to receive your new message(s).` (AC-1), paused semantics (AC-3), configurable `jarvis.messages.deliveryMode` (`queued` default / `steering`, AC-4), and `state.queuedMessages` deduplication (AC-6). |
| `REQ_CFG_MSGDIR` (`req_cfg.rst`), `SPEC_CFG_PATHRESOLVER` (`spec_cfg.rst`) | modified | Replace `.jarvis/messages/autodelivery.json` with `.jarvis/messages/delivery-paused.json` (`getDeliveryPausedPath()`), keeping legacy paths for retirement. |
| `SPEC_MSG_AUTODELIVER_STORE`, `SPEC_MSG_AUTODELIVER_TREE`, `SPEC_MSG_AUTODELIVER_CMDS` (`spec_msg.rst`) | modified | Concrete API (`readDeliveryPaused`, `pauseDelivery`, `resumeDelivery`), flat `MessageTreeProvider` backed by `actorScanner` + `inbox/`, green `play` vs `debug-pause` icons, and `jarvis.pauseDelivery` / `jarvis.resumeDelivery` handlers (resume triggers `runAuto` if connected). |
| `SPEC_COM_INBOX`, `SPEC_COM_INJECT` (`spec_com.rst`) | modified | Opt-out announcer selection, count-free announcement text, `state.queuedMessages` dedupe (retained client UUID + `[Jarvis Message Service]` restart fallback), and `jarvis.messages.deliveryMode` (`queued` / `steering`). |
| `AC_AUTODELIVERY_JOURNEY` (`ac_autodelivery.rst`), `AC_REMINDERS_JOURNEY`, `AC_REMINDERS_SURVIVE_RELOAD` (`ac_reminders.rst`) | modified | Acceptance journeys aligned to opt-out default, flat Messages tree, exact notification text, dedupe, and steering mode; reminder journeys drop opt-in setup. |
| `SPEC_MSG_TREEPROVIDER`, `REQ_MSG_AUTODELIVER_TAG`, `SPEC_MSG_AUTODELIVER_TAG` (`req_msg.rst`, `spec_msg.rst`) | modified | Reconciled Quality's MECE overlaps: `SPEC_MSG_TREEPROVIDER` now delegates root-node layout, icons, and `jarvisSessionAutoDeliver`/`jarvisSessionPaused` context values to `SPEC_MSG_AUTODELIVER_TREE` (removed obsolete `messageSession` and queue-only clauses); `REQ/SPEC_MSG_AUTODELIVER_TAG` now align with per-file `markNotified` in `SPEC_MSG_QUEUESTORE` and `SPEC_COM_INBOX` (removed obsolete `writeQueue` and poll-only clauses). |
| Other depth-2 candidates (`REQ_MSG_QUEUE`, `REQ_MSG_MIGRATION`, `REQ_MSG_WSREGISTRY`, `SPEC_MSG_QUEUESTORE`, `SPEC_COM_BINDING`, `SPEC_COM_OPEN`, `SPEC_COM_TOOLS`, `SPEC_ACTOR_SCANNER`, `REQ_FLOW_*`, `REQ_AUT_*`, `REQ_REC_*`) | no change | Inbox/archive store, cross-workspace addressing, and downstream producers/consumers remain compatible without spec changes. |

All modified Needs are `approved`; the Developer sets `implemented`.

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| Opt-out persistence & safe migration: `delivery-paused.json` holds only paused exceptions; reading it unlinks any legacy `autodelivery.json` (both `.jarvis/messages/autodelivery.json` and `.jarvis/autodelivery.json`) without copying entries, so previously enabled Actors stay active. | `REQ_MSG_AUTODELIVER_CONFIG` AC-8, `SPEC_MSG_AUTODELIVER_STORE`. |
| Resume triggers immediate `runAuto()`: toggling an Actor from paused back to active via `jarvis.resumeDelivery` invokes `announcer.runAuto()` when connected so messages queued while paused are announced right away without waiting for another file event. | `REQ_MSG_AUTODELIVER_CMDS` AC-4, `SPEC_MSG_AUTODELIVER_CMDS`. |
| Non-Actor pending destinations stay visible in Messages tree: root level lists all discovered addressable Actors (including `(0)`) plus any extra `inbox/` destinations not in the Actor set, so pending messages are never hidden and remain deletable. | `REQ_MSG_AUTODELIVER_TREE` AC-1, `SPEC_MSG_AUTODELIVER_TREE`. |
| Notification dedupe & exact text: `MessagePath.deliverAnnouncement` checks `state.queuedMessages` of the target chat (matching retained client-assigned UUIDs, or `[Jarvis Message Service]` prefix after a restart) before dispatching `chat/pendingMessageSet` with exact text `[Jarvis Message Service] Call jarvis_receiveMessage to receive your new message(s).`. | `FI-2026-11-10-ahp-queued-notification-identity.md`, `FI-2026-12-04-ahp-steering-pending-message.md`, `REQ_COM_NOTIFY` AC-1, AC-6, `SPEC_COM_INJECT`. |
| Configurable delivery mode (`jarvis.messages.deliveryMode`, default `"queued"`, optional `"steering"`): read live via injected callback; `kind: 'steering'` starts a turn on an idle chat (no idle fallback needed) and steers a busy chat, appearing in `state.queuedMessages` so one dedupe check covers both modes; `createChat` startup prompt stays `'queued'`. | `FI-2026-12-04-ahp-steering-pending-message.md` (`7e6482a`), `REQ_COM_NOTIFY` AC-4, `SPEC_COM_INJECT`. |
| Strict Sphinx build and format/persona tests. | `python -m sphinx -W --keep-going -E -b html . <tmp> -q`: exit 0; `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts`: 19 passed. |
| Quality finding reconciliation (2026-12-04): aligned `SPEC_MSG_TREEPROVIDER` and `REQ/SPEC_MSG_AUTODELIVER_TAG` with `SPEC_MSG_AUTODELIVER_TREE`, `SPEC_MSG_QUEUESTORE`, and `SPEC_COM_INBOX`; clarified per-Actor pause re-check during an ongoing sweep (`SPEC_COM_INBOX`) and per-chat ID retention (`Map<chatChannel, Set<id>>`, `SPEC_COM_INJECT`) for the Developer's two runtime fixes. | `docs/requirements/req_msg.rst`, `docs/design/spec_msg.rst`, `docs/design/spec_com.rst`; strict Sphinx build exit 0, format/persona tests 19 passed. |

**Notes for the next owners:** Developer: implement `getDeliveryPausedPath` in `configPaths.ts`, `readDeliveryPaused`/`pauseDelivery`/`resumeDelivery` + legacy `autodelivery.json` cleanup in `messageQueue.ts`, flat `MessageTreeProvider` with `actorScanner` + green `play` / `debug-pause` icons, `jarvis.pauseDelivery` / `jarvis.resumeDelivery` commands and `jarvis.messages.deliveryMode` setting in `packages/core/package.json` & `extension.ts`, count-free `ANNOUNCEMENT_TEXT` + `state.queuedMessages` dedupe + `deliveryMode` in `messagePath.ts`, and set modified Needs to `implemented`. Tester: update existing auto-delivery/notification/reminder tests and add requirement tests for opt-out default, legacy `autodelivery.json` retirement, pause/resume (incl. cross-workspace & immediate announce on resume), flat tree with `(0)` Actors, dedupe (ID + restart prefix), exact notification text, and `queued` vs `steering` mode. Technical Writer: update Core guide / README for opt-out auto-delivery, `delivery-paused.json`, play/pause toggle in Messages tree, and `jarvis.messages.deliveryMode`. Admin: none expected.

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| `.gitignore` (`.jarvis/messages/`, `testdata/.jarvis/messages/`) | New runtime file `.jarvis/messages/delivery-paused.json` replaces legacy `autodelivery.json` | None required: `git check-ignore -v .jarvis/messages/delivery-paused.json testdata/.jarvis/messages/delivery-paused.json` confirmed both are already ignored by `.gitignore` lines 34 and 44 |
| Provisioned assets, scripts, test environments (`packages/*/assets/`, `scripts/`, `test-environments/`) | Legacy `autodelivery.json` / `enableAutoDelivery` / `disableAutoDelivery` retirement | None required: `git grep` across `packages/*/assets`, `.github`, `test-environments`, and `scripts` returned 0 references |
| CI/CD workflows, dependencies, packaging (`.github/workflows/`, `package.json`, `packages/core/build.js`) | `packages/core/package.json` (commands/menus/setting `jarvis.messages.deliveryMode`) and `packages/core/README.md` changed; no new npm dependencies, packages, or bundled assets | None required on workflows/build scripts: `npm run compile:packages` (exit 0), `node packages/core/build.js --minify` (`288.0kb`, exit 0), `npm run lint` (0 errors, exit 0), and `python -m sphinx -b html docs docs/_build/html -W --keep-going -E -q` (exit 0) all pass at `37b9fa87`. Because `packages/core/package.json` and `packages/core/README.md` changed, Quality's 6-VSIX clean-tree build check in `Test Execution` applies |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Opt-out persistence | `delivery-paused.json` stores deduplicated paused canonical addresses; reads retire both legacy `autodelivery.json` paths without copying enabled entries; writes use tmp + rename | Copy legacy opt-in entries; retain the opt-in API | Copying would invert legacy enabled entries. The store defaults to `[]`, warns on malformed input and prevents old files from remaining a second source of truth. |
| Automatic Actor selection | The announcer selects every discovered addressable Actor not present in the paused set; the tree independently includes all Actors and extra pending destinations | Maintain an enabled-list cache; infer Actors from pending messages | ActorScanner is already the source of truth, so newly created Actors are active by default and zero-message Actors remain visible. |
| AHP delivery | Announcements use the fixed text, inspect the target chat's `queuedMessages`, retain/prune dispatched IDs, use the prefix fallback, and read `deliveryMode` live; chat startup stays `queued` | Count-bearing notifications; restart fallback only; read configuration once | This matches both Agent Host modes without replacing an existing turn, deduplicates same-process and restart cases, and propagates unsupported steering errors without silent fallback. |
| Pause interleaving | Automatic delivery still captures the current Actor list once, then re-checks each Actor's paused state immediately before reading pending messages and announcing it | Re-read the Actor list for every step; serialize pause commands with delivery passes | The live per-Actor check closes the pause-after-snapshot window without changing sweep ordering or manual delivery. `src/tests/actor-message-tools.test.ts` holds A, pauses and enqueues B, then proves B is neither announced nor marked. |
| Notification identity | Retained announcement IDs are stored and pruned in a `Map<chatChannel, Set<id>>`; restart-prefix matching is used when that chat's retained set is empty | Keep one global ID set and suppress prefix matching; never prune IDs | A snapshot of B cannot evict A's pending identity, while completed entries do not accumulate per chat. `src/tests/ahp-message-path.test.ts` exercises A → B → A with ID-only snapshots. |
| Test isolation | The shared VS Code mock resolves the first workspace to a fixed path under the OS temp directory; an explicit paused path is a read/write target only. Legacy retirement is enabled only when that path equals the central resolver's authoritative paused path (or no explicit path was supplied). | Continue pointing mocks at the checkout and infer deletion targets from an explicit filename; skip genuine migration on all explicit calls | Tests cannot unlink an installed extension's live checkout state or an unrelated parent sentinel, while production and resolver-authoritative migration still remove both genuine legacy files. The mock-root and explicit-path tests run that boundary. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `configPaths.ts`, `messageQueue.ts` | Added the paused-state path, opt-out read/pause/resume APIs, atomic persistence and safe legacy retirement | `npx vitest run` @ `b692df69`: 87 files / 1166 tests passed; store cases cover defaults, persistence, malformed state and legacy cleanup |
| `messageTreeProvider.ts`, `extension.ts`, `package.json` | Flattened the Messages tree, added active/paused icons and commands, refreshed on Actor scans, and wired `jarvis.messages.deliveryMode` | `src/tests/message-tree-delivery-state.test.ts` plus full Vitest run @ `b692df69`: passed; `npm run build` and minified core build @ `b692df69`: passed |
| `messagePath.ts`, `actorAnnouncements.ts` | Added fixed notification text, queued-state deduplication and live queued/steering mode selection | `src/tests/ahp-message-path.test.ts` @ `efe6cb0c`: 40 passed, including retained-ID, restart-prefix and both mode cases |
| modified REQ/SPEC/US Needs | Marked the implemented scope as `implemented`; strict docs remain valid | `python -m sphinx -W --keep-going -E -b html docs <tmp> -q` @ `b692df69`: exit 0 |
| repository | Cross-package type/build and lint verification | `npm run build` @ `b692df69`: passed for six workspaces; `npm run lint`: 0 errors / 220 warnings |
| `actorAnnouncements.ts`, `extension.ts` | Added the live pause re-check for every Actor in an automatic sweep | `npx vitest run` @ `f7ffc8f4`: 88 files / 1173 tests passed; focused interleaving in `actor-message-tools.test.ts` passed |
| `messagePath.ts` | Scoped retained notification IDs and pruning to each chat channel | `npx vitest run` @ `f7ffc8f4`: 88 files / 1173 tests passed; A → B → A ID-only regression passed |
| `messageQueue.ts`, `src/tests/__mocks__/vscode.ts` | Moved the default mock workspace under the OS temp directory and added cleanup-boundary regression coverage | `npx vitest run` @ `8ac26691`: 89 files / 1175 tests passed; `vscode-mock-root.test.ts` passed |
| repository after Quality fixes | Full build and static verification of both runtime fixes and test isolation | @ `8ac26691`: `npm run build` and minified core build passed; strict Sphinx passed; lint 0 errors / 220 warnings |
| `messageQueue.ts` legacy retirement | An explicit paused filename remains only a read/write target; only the central resolver's authoritative paused path authorizes cleanup of its two configured legacy files | `npx vitest run` @ `c82be56e`: 89 files / 1175 tests passed; genuine migration, unrelated-parent sentinel and live-workspace boundary cases pass |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Real store + announcer: paused Actor keeps local and qualified cross-workspace sends in `inbox/` with `notified` absent; resume announces all pending once and marks them; manual delivery leaves the paused exception intact; a newly discovered Actor is active with no opt-in | system | `REQ_MSG_AUTODELIVER_CONFIG` AC-3..AC-7, `REQ_MSG_AUTODELIVER_CMDS` AC-4, `REQ_COM_NOTIFY` AC-3 | `src/tests/autodelivery-opt-out-system.test.ts` |
| Pause/resume wiring invokes persistence and refresh; resume starts an auto pass only while connected; manifest exposes hidden commands on the right node states and defaults delivery mode to `queued` | system (source and manifest) | `REQ_MSG_AUTODELIVER_CMDS` AC-1..AC-5, `REQ_COM_NOTIFY` AC-4 | same file |
| Opt-out state persists deduplicated exceptions; missing or malformed state falls back to active; both legacy `autodelivery.json` paths are retired without copying former opt-ins | system | `REQ_MSG_AUTODELIVER_CONFIG` AC-1..AC-8 | `src/tests/message-queue-migration.test.ts` |
| Flat Messages tree lists every Actor including `(0)`, then extra destinations; active and paused rows carry the exact context values and icons | system | `REQ_MSG_AUTODELIVER_TREE` AC-1..AC-4 | `src/tests/message-tree-delivery-state.test.ts` |
| Existing and newly created chats receive the exact fixed count-free notification, retained-ID and restart-prefix dedupe, and the live `queued` / `steering` kind without replacing a running turn | system (fake Agent Host on the real transport) | `REQ_COM_NOTIFY` AC-1, AC-2, AC-4..AC-6 | `src/tests/ahp-message-path.test.ts` |
| Reminder enqueueing never changes paused state and follows the target's ordinary delivery policy | system | `REQ_MSG_REMINDERS_DELIVER` AC-2, AC-3, `US_COM_DELIVERY` | `src/tests/reminder-delivery-policy.test.ts` |
| User journey: flat tree and play/pause state across reload; pause queueing; manual Send; resume; duplicate suppression; idle/busy `steering` | validation | `US_COM_DELIVERY` AC-1..AC-4, `AC_AUTODELIVERY_JOURNEY` | `docs/acceptance/ac_autodelivery.rst` |

**Method:** the affected five test files passed 67/67 at the Tester handoff commit. The full suite passed 88 files / 1171 tests, and lint reported 0 errors / 220 warnings. The new integration suite uses the real delivery state, inbox store and announcer; only the Agent Host handoff is recorded. Two throwaway mutations (pause becoming a no-op and resume retaining the exception) were both caught.

**Limits:** The live Extension Development Host observation (editor focus, actual Agent Host queued/steering behavior while idle or busy, Messages-view interaction, and reload) remains User validation in `AC_AUTODELIVERY_JOURNEY`; command behavior is otherwise checked through the real store plus source/manifest wiring. The PM-owned naming gap for `US_COM_DELIVERY` remains outside Test Design.

## Documentation Impact

**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/core.md` | Replaced opt-in 'Enable Direct Delivery' and message-count announcement text with opt-out auto-delivery, count-free fixed announcement text and queued-chat deduplication, `.jarvis/messages/delivery-paused.json` (with automatic retirement of legacy `autodelivery.json`), `jarvis.messages.deliveryMode` (`queued` default / `steering`), flat Messages view listing all discovered addressable Actors (including `(0)`) and extra `inbox/` destinations with play/pause icons and **Pause Auto-Delivery** / **Resume Auto-Delivery** / **Jarvis: Send Messages to Chat Session**, Reminders and cross-workspace delivery wording without 'Direct Delivery', and `jarvis.messages.deliveryMode` row in Configuration | this commit; `docs/build.ps1 -Clean` succeeded |
| `packages/core/README.md` | Updated Messaging feature bullet and Actor Chats and Messaging paragraph for opt-out auto-delivery, flat Messages tree with play/pause actions, `delivery-paused.json`, count-free deduplicated announcements and `jarvis.messages.deliveryMode` | this commit; ships in Core VSIX (Quality builds all six VSIXs) |
| `README.md` | Updated Jarvis Core Messaging bullet to state automatic announcements are active by default and pauseable per Actor | this commit |
| `docs/user guides/getting-started.md` | Checked: `jarvis.messages.notificationTemplate` migration row already says 'fixed text' and stays accurate | checked, no edit |
| `docs/releasenotes.md` | Release's at release time (opt-out auto-delivery, `autodelivery.json` retirement, `jarvis.messages.deliveryMode`) | not edited |

**Not verified by me:** live Extension Development Host behavior (play/pause toggle across reload, idle/busy `steering` delivery, live duplicate suppression); descriptions follow the Needs, `messageTreeProvider.ts`, `messagePath.ts`, and `packages/core/package.json`.
## Quality Review

**Status:** proceed

**Current judgment:** `proceed` at `bc58d0d7`. Both original runtime findings passed independent rechecks at `70fbf944` and the spec conflicts were resolved there. Cleanup now uses only the central resolver's legacy paths, and an arbitrary explicit paused-state path cannot trigger retirement. The independent recheck preserved unrelated and configured sentinels during scratch reads and writes, then removed only the two configured legacy files during real migration without altering paused exceptions. The User still validates `AC_AUTODELIVERY_JOURNEY`; the Needs checker reports only the existing PM-owned `US_COM_DELIVERY` validation naming gap.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE | All 17 Need IDs in Affected Artifacts; same-document | `analyze_mece.py <ID> --scope same-document` at `4f38bff8`; exact per-ID sets in `peers`, 83 distinct peer IDs across results. Compared peer descriptions with the changed obligations and read the overlapping tree, store and announcement clauses. | No structural flags. Semantic overlaps: `SPEC_MSG_TREEPROVIDER` contradicts `SPEC_MSG_AUTODELIVER_TREE`; `SPEC_MSG_AUTODELIVER_TAG` contradicts `SPEC_MSG_QUEUESTORE` and `SPEC_COM_INBOX`. | `AC_AUTODELIVERY_JOURNEY` has no same-document peer; no conclusion for that empty set. Structural output does not assess prose. |
| Trace | Same 17 seeds, both directions, depth 1 | `analyze_trace.py <ID> --direction both --depth 1` at `4f38bff8`; 59 distinct IDs including seeds, exact sets in `neighborhood`, no unresolved targets. Inspected linked descriptions and followed the pause and dedupe obligations from `US_COM_DELIVERY` via `REQ_MSG_AUTODELIVER_CONFIG` and `REQ_COM_NOTIFY` to `SPEC_COM_INBOX` and `SPEC_COM_INJECT`, implementation and tests. | The links resolve; implementation fails the interleavings below. | Neighbors outside the affected behaviors were reviewed at description level only; no full semantic sign-off on those links or on untraversed depths. No live Agent Host or Extension Development Host run. |
| MECE and Trace recheck | `SPEC_MSG_TREEPROVIDER`, `SPEC_MSG_AUTODELIVER_TAG`, `REQ_MSG_AUTODELIVER_TAG`, `SPEC_COM_INBOX`, `SPEC_COM_INJECT`; same-document peers, both directions at depth 1 | Re-ran both analyzers at `70fbf944`, no unresolved targets. Read changed clauses against their peers: tree layout/context now delegates to `SPEC_MSG_AUTODELIVER_TREE`; notified state delegates to the per-file store and announcer. The pause and dedupe interleavings are now explicit. Separately traced `SPEC_MSG_AUTODELIVER_STORE` to `REQ_CFG_PATHSINGLESOURCE` for the new path behavior. | Original overlap findings resolved. New path derivation violates the central resolver contract; demonstrated below. | Recheck covers the changed clauses and linked obligations, not a new sign-off on unmodified neighbors. |
| Cleanup delta recheck | `SPEC_MSG_AUTODELIVER_STORE`, `REQ_CFG_PATHSINGLESOURCE`; same-document peers, both directions at depth 1 | `analyze_mece.py <ID> --scope same-document` returned 15 and 17 peers, respectively, and no structural flags; `analyze_trace.py <ID> --direction both --depth 1` returned 7 and 12 neighborhood IDs with no unresolved targets. Reviewed the cleanup change against the store, central resolver and configured path specifications. | Deletion authority is consistent with the resolver and the migration specification. No specification or link edits since the preceding review. | Focused delta; no live Extension Development Host run or new semantic sign-off on unmodified neighbors. |

### Test Execution

Quality executes the tests the change affects, and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

| Test or run | Command and commit | Result |
|---|---|---|
| Full suite | `npx vitest run --testTimeout 15000` at `4f38bff8` | Pass: 88 files, 1171 tests. |
| Build, lint, documentation and scripts | `npm run compile:packages`, `npm run lint`, `python -m sphinx -W --keep-going -b html docs docs/_build/html -E -q`, `python -m unittest discover scripts` at `4f38bff8` | Pass. Lint: 0 errors, 220 warnings. Script tests: 24 pass. |
| Clean-tree VSIX | Detached `4f38bff8`: `npm ci --ignore-scripts`, `npm run compile:packages`, `node packages/core/build.js --minify`, `vsce package --no-dependencies` in each of the six packages | Pass: six VSIX packages at 0.38.0, engine `^1.144.0`; Core contains both pause/resume command declarations. |
| Pause during automatic sweep | Transpile the real `actorAnnouncements.ts` with TypeScript and run with fake dependencies at `4f38bff8`: hold A's announcement; pause B; append B's message; release A | Fail: `calls=[A,B]`, `marks=[a,b]`; B should have neither an announcement nor a notified mark. |
| ID-only dedupe across chats | Transpile the real `messagePath.ts` at `4f38bff8` and run `deliverAnnouncement` with stubbed chat/host methods: return ID-only pending entries, announce A, announce B, then announce A again while the first A entry is pending | Fail: dispatches `A,B,A`; expected `A,B`. The existing prefix check can mask this eviction. |
| Contract Needs | `python scripts/check_contract_needs.py --contract docs/changes/autodelivery-opt-out.md` at `4f38bff8` | Exit 1: the only hit is `US_COM_DELIVERY` not named in the User Validation section (`REQ_REL_NEEDSCHECK` AC-4; PM-owned). |
| Remediation recheck | Same pause and ID-only dedupe probes at `70fbf944`; run the dedupe comparison with ES2022 on both revisions | Pass: only A is announced and marked in the pause probe; dedupe dispatches `A,B` versus `A,B,A` before the fix. |
| Cleanup boundary | At `70fbf944`, in an isolated temporary directory, place a sentinel `autodelivery.json` beside a scratch subdirectory; call `readDeliveryPaused` with an explicit paused path inside the scratch subdirectory and no configured legacy paths | Fail: the unrelated sentinel outside the selected state directory is deleted. |
| Full verification and six clean-tree VSIX, rerun | Same suite, compile, lint, strict Sphinx, script tests, and six-package recipe above at `70fbf944`; rerun Contract Needs checker | 89 files, 1175 tests; 24 script tests; compile, strict docs and all six VSIX pass; lint 0 errors, 220 warnings. Needs exit 1 only for the unchanged PM-owned User Validation naming gap. |
| Cleanup boundary and migration recheck | At `bc58d0d7`, transpile the real store to ES2022 and exercise explicit read, pause and resume with sentinels next to and above the scratch path and at both configured legacy paths; then read the configured paused path | Pass: all four sentinels survive scratch operations. The configured read retires exactly the two legacy files and retains the paused exception; unrelated sentinels remain intact. |
| Full verification and six clean-tree VSIX, final | Same suite, compile, lint, strict Sphinx, script tests and six-package recipe above at `bc58d0d7`; rerun Contract Needs checker | 89 files, 1175 tests; 24 script tests; compile, strict docs and six VSIX pass. Lint: 0 errors, 220 warnings. Needs exit 1 only for the unchanged PM-owned User Validation naming gap. |

Quality communicates its `proceed` judgment and supporting evidence directly to the Project Manager.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test. For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | None | None |

## User Validation

**Recorded by:** Project Manager<br>
**Status:** accepted

After Quality's `proceed`, the Project Manager presents the observable outcome, and in that same step opens the Contract in the User's editor. The User executes the validation procedures and communicates the decision directly to the Project Manager, who records it here. If the User requests changes, the Project Manager transfers responsibility to the artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's handoff until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| `AC_AUTODELIVERY_JOURNEY` for `US_COM_DELIVERY` in the Extension Development Host: flat Messages tree with all Actors active, pause queues without notifying, manual Send, resume, duplicate suppression, idle and busy `steering` | User executed the journey and accepted; the shortened notification works as intended | 2026-12-04 |
| `AC_REMINDERS_JOURNEY`, `AC_REMINDERS_SURVIVE_RELOAD`: reminders no longer need opt-in setup | User accepted | 2026-12-04 |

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
- [x] Header Status is `closed`.

**Final outcome:** Auto-delivery is opt-out (`delivery-paused.json`, flat Messages tree with all Actors and play/pause), notifications are deduplicated and count-free, `queued`/`steering` mode is configurable (default `queued`), and tests no longer touch the live checkout. User accepted 2026-12-04. Squash-integrated into `development`; branch retained; unreleased.
