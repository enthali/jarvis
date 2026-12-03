# Change Contract: cross-workspace-messaging

**Status:** closed<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-12-02<br>
- **Operation Mode**: autonomous

- **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Append one line as the last act before handing over, in the same commit that changes Current responsibility. The note says what you did and states facts that change the next owner's situation; evidence stays in your own section.

| Commit date | Commit time (CET, minute precision) | From | To | Note |
|---|---|---|---|---|
| 2026-12-02 | 11:32 | Project Manager | Architect | User approved autonomous start at 11:32 CET. Scan-time migration is in scope. |
| 2026-12-02 | 11:41 | Architect | Developer | Specification complete and `approved` for lock-free file-per-message `inbox/` + `archive/`, scan-time legacy migration (`REQ/SPEC_MSG_MIGRATION`), per-user workspace registry (`REQ/SPEC_MSG_WSREGISTRY`), cross-workspace addressing (`actor[@worktree]:workspace`), offline validation, and Flow `archive/`/`inbox/` updates; strict Sphinx build and format/persona tests pass. |
| 2026-12-02 | 11:51 | Developer | Technical Writer | Implemented store, migration, registry, cross-workspace addressing and Flow changes; 25 Needs `implemented`, journey stays `approved`. Facts: `SPEC_EXP_MESSAGE_OPENFILE` (`spec_exp.rst`, still `approved`) describes opening the JSON file and revealing the Nth `"text":`; the code now opens `inbox/<id>` directly, so the Architect should amend it. A sender in a linked-worktree window is refused cross-workspace because it is not registered (own reading, not spec text). `packages/flow/README.md` and `webview/chord.ts` still say "message log". |
| 2026-12-02 | 11:54 | Technical Writer | Admin | Core guide (new section 'Messages to other workspaces', store, archive, migration, tool rows, settings row), Flow guide and README (archive instead of log), Core README and root README updated; strict docs build passes. Your Infrastructure row is undecided (the Architect expects none) and the Test design row follows; please hand to the Tester after yours. |
| 2026-12-02 | 11:59 | Admin | Tester | Infrastructure impact complete (none affected; wall clock 11:59 CET). Fact: commit `d648789e` also updated `REQ_EXP_MESSAGE_OPENFILE` and `SPEC_EXP_MESSAGE_OPENFILE` after the Product Specification table was written. |
| 2026-12-02 | 12:11 | Tester | Quality | Test design complete; full suite and lint green. Three store defects found on Windows (F1 receive is not exclusive across processes, F2 same-millisecond order, F3 `markNotified` EPERM), documented by five `it.fails` tests; the Developer has not seen them. |
| 2026-12-02 | 12:15 | Quality | Developer | `blocked` at `6e20871e`: F1 to F3 are real defects of the store on Windows and the multi-process test file is unstable inside the full suite; four rows in Open Findings. After the fix, hand back to the Tester for the `it.fails` marks, then to me. |
| 2026-12-02 | 12:20 | Developer | Tester | F1-F3 and the unstable file fixed in `messageQueue.ts`; I turned the five `it.fails` marks into `it`; `message-store-concurrency.test.ts` 12 passed, full suite 86 files / 1160 passed three times in a row, lint 0 errors, build ok. `SPEC_MSG_QUEUESTORE` still prescribes rename as the claim: Architect asked to amend. Please confirm, then to Quality. |
| 2026-12-02 | 12:21 | Tester | Quality | Confirmed at `f848a5ea`: concurrency and system files 24 passed in three runs, full suite 1160 passed, lint 0 errors; Test Design updated. The `SPEC_MSG_QUEUESTORE` amendment is still open with the Architect. |
| 2026-12-02 | 12:27 | Quality | Project Manager | `proceed` at `cc29c07e`: F1 to F3 fixed and specified (`wx` claim marker, monotonic timestamps), concurrency tests stable (full suite 1160 x3), seven clean-tree VSIX, Open Findings `None`. Extension Development Host journey stays with User validation. |
| 2026-12-02 | 12:28 | Project Manager | Quality | Runtime verification of the extension wiring is still open; the system tests exercise the store and routing below that boundary. The live user-facing journey remains User validation. |
| 2026-12-02 | 12:31 | Quality | Project Manager | Extension wiring verified at runtime at `4ee85165` with the real `activate()` (heartbeat, migration, cross-workspace send and receive, inbox watcher, startup announcement, worktree not registered); five mutations caught; judgment stays `proceed`, Open Findings `None`. The live Extension Development Host journey stays with User validation. |

## Intent And Outcome

**Owner:** Project Manager<br>
**Status:** approved<br>
**Approval evidence:** 2026-12-02 11:32 CET

### Goal

Let Jarvis Actors send messages and reply across root workspaces on the same machine, including when the recipient workspace is closed.

### Value

Actors in separate projects can coordinate without sharing a repository or running another service. A file per message avoids concurrent rewrites of a shared JSON array.

### Scope

- Replace the legacy queue and message log with one file per message under `.jarvis/messages/inbox/` and `.jarvis/messages/archive/`, for local and cross-workspace messages. Use atomic publication into the inbox and an atomic move to the archive on receipt. Preserve existing announcements, history and Flow behavior. The Architect specifies concurrent receipt, notification updates and recovery after interruption.
- Keep migration in one function invoked during the message store scan. If `message-log.json` exists, migrate its entries to the archive; if `queue.json` exists, migrate pending entries to the inbox. Retire each legacy file from active use only after its entries have been migrated. Re-running after interruption must not duplicate messages. Core and Flow use the new store after migration; no separate migration command or permanent dual-read mode.
- Register root workspaces in a per-user local registry with a last-seen heartbeat. Worktrees keep using their parent workspace's queue and do not register separately. A known closed workspace can receive queued messages; a successful enqueue must not be reported as delivery to the Actor.
- Use `actor[@worktree]:workspace` for cross-workspace sends. Return a qualified `sender` usable unchanged for replies. Preserve existing local resolution for `actor`, `actor@`, and `actor@worktree`. Workspace identity and name collisions, stale registry entries, destination validation while offline and `jarvis_listActors` scope remain open for the Architect to specify.
- Impact discovery starts at `MOD_MESSAGING` and `MOD_FLOW`. The links from `REQ_MSG_QUEUE` and `US_COM_SEND` identify queue and audit history, inbox and announcements, Messages view, Flow history and requeue, reminder and job producers, Recorder dispatch, and existing worktree addressing as candidates for review. Existing producer and consumer behavior remains in scope where it depends on the legacy store; linked artifacts do not automatically require edits.
- Scope is same-machine workspaces with a shared local filesystem. Cross-machine and local-to-Codespaces transport are outside this Change.

### Observable Outcome

- An Actor in one workspace sends to an Actor in another, including a Worktree Actor. The receiver replies using the returned sender address, and existing local addresses still route as before.
- A message queued for a known closed workspace is available when it reopens. Concurrent sends do not overwrite each other, and concurrent receives cannot both claim the same message.
- A workspace with legacy queue and log data starts without a manual migration step. Pending messages remain pending, history is visible in Messages and Flow, and an interrupted migration can resume without duplicating entries.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; set by the User only | approved (2026-12-02 11:32 CET) |
| Version control | yes | Project Manager | Local branch `feature/cross-workspace-messaging`; squash-integrated into `development` at `b59f860a`; the branch is retained | merged |
| Product specification | yes | Architect | Changed specification artifacts are linked and checked | complete (strict Sphinx build exit 0; format/persona tests 19 passed) |
| Infrastructure impact | yes | Admin | Affected infrastructure artifacts are updated, or none is affected | complete (none affected) |
| Documentation impact | yes | Technical Writer | Affected user-facing documents are updated | complete |
| Implementation and unit verification | yes | Developer | Changed code and passing unit tests are recorded | complete (`npx vitest run` 84 files / 1136 tests passed; tsc core/pim/flow clean; lint 0 errors; `node packages/core/build.js --minify` ok) |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | complete (see Test Design) |
| Quality review and test execution | yes | Quality | Current judgment is `proceed` and `Open Findings` is `None` | proceed |
| User validation | yes | User | Observable outcome is accepted or changes are requested | accepted (2026-12-03 16:23 CET; live partial test and technical evidence) |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | closed |

## Product Specification

**Owner:** Architect<br>
**Status:** complete

| Artifact | Change | Rationale |
|---|---|---|
| `US_COM_SEND` AC-8, `US_COM_SENDER` AC-3, `US_COM_FIND` AC-2 (`us_com.rst`) | modify | L0 outcomes for cross-workspace send/reply, offline queuing vs delivery honesty, concurrent send/receive safety, and cross-workspace discovery. |
| `REQ_MSG_QUEUE`, `REQ_MSG_DELETE`, `REQ_MSG_LOGSETTING`, `REQ_MSG_AUDITLOG` (`req_msg.rst`) | modify | Lock-free file-per-message `inbox/` + `archive/`, atomic publish/claim, concurrent `ENOENT` retry, per-file `notified`, delete by file ID, archive on receipt (`jarvis.messages.logging` default `true`). |
| `REQ_MSG_MIGRATION`, `REQ_MSG_WSREGISTRY` (`req_msg.rst`) | add | Single scan-time migration function with deterministic filenames; per-user local workspace registry (`~/.jarvis/workspaces/`), root-only registration, heartbeat, stale pruning, offline hint, basename collision disambiguation. |
| `REQ_ACTOR_ADDRESS` AC-10 (`req_actor.rst`) | modify | Cross-workspace address grammar `<actor>[@<worktree>]:<workspace>`, offline target validation, qualified cross-workspace `sender`, unchanged return on receive. |
| `REQ_CFG_MSGDIR` (`req_cfg.rst`), `REQ_FLOW_DATASOURCE` & `REQ_FLOW_REQUEUE` (`req_flow.rst`) | modify | Update `.jarvis/messages/` layout to `inbox/` + `archive/`; Flow reads `archive/` (no permanent dual-read) and requeues atomically into `inbox/`. |
| `SPEC_MSG_QUEUESTORE`, `SPEC_MSG_TREEPROVIDER`, `SPEC_MSG_LOGSETTING`, `SPEC_MSG_AUDITLOG`, `SPEC_MSG_MIGRATION`, `SPEC_MSG_WSREGISTRY` (`spec_msg.rst`) | modify / add | Concrete filenames (`<timestampSafe>-<uuid>.json`, `<timestampSafe>-mig-<sha256-16hex>.json`, `.<name>.tmp`), atomic rename/unlink race handling, `MessageLeafNode.id`, migration algorithm, `workspaceRegistry.ts` contract. |
| `SPEC_ACTOR_ADDRESS` AC-9 (`spec_actor.rst`), `SPEC_COM_TOOLS` & `SPEC_COM_INBOX` (`spec_com.rst`), `SPEC_CFG_PATHRESOLVER` (`spec_cfg.rst`), `SPEC_FLOW_DATASERVICE` & `SPEC_FLOW_REQUEUE` (`spec_flow.rst`) | modify | Tool handlers for cross-workspace `sendMessage` / `receiveMessage` / `listActors` (optional `workspace` param) / local-only `createActorSession`; `inbox/*.json` watcher + startup check; `getInboxDir`/`getArchiveDir`; Flow archive reader + atomic inbox requeue. |
| `AC_CROSS_WORKSPACE_MESSAGING_JOURNEY` (`ac_cross_workspace_messaging.rst`, `index.rst`) | add | Approved journey covering cross-workspace send/reply (including worktree Actor), closed-workspace offline queuing, and automatic scan-time migration. |

All new or modified Needs are `approved`; the Developer sets `implemented`.

| Decision or check | Evidence |
|---|---|
| Concurrent receipt & notification updates: `popMessage` claims by atomic `renameSync` (`inbox/` → `archive/`, or `unlinkSync` if `logging === false`) and advances on `ENOENT`; `markNotified(messagesDir, ids)` updates individual files via `.tmp` + `renameSync` only while still in `inbox/` (no whole-queue rewrite, no resurrection of received messages). | `REQ_MSG_QUEUE` AC-4, AC-6, AC-7; `SPEC_MSG_QUEUESTORE`. |
| Scan-time migration covers all four legacy files (`messages/log.json`, `message-log.json` → `archive/`; `messages/queue.json`, `messages.json` → `inbox/`) with deterministic `-mig-<sha256-16hex>.json` filenames so interrupted runs never duplicate; each legacy file is retired only after its entries are written (malformed files renamed to `.corrupt`). No permanent dual-read mode. | `REQ_MSG_MIGRATION`, `SPEC_MSG_MIGRATION`; `configPaths.ts` verified to hold both GH #59 and flat legacy paths. |
| Workspace identity & basename collisions: `id = <slug>-<sha256(normalizedRoot).slice(0,8)>`, `name = path.basename(rootPath)`. `resolveWorkspace(token)` matches `id` first, then unique `name`; colliding basenames fail as `ambiguous` listing `id` + `rootPath` so callers address `actor:<id>`. Cross-workspace `sender` uses `name` when unique, else `id`. Linked Git worktrees (`.git` file pointing into `/worktrees/`) do not register. | `REQ_MSG_WSREGISTRY` AC-2, AC-3, AC-6; `SPEC_MSG_WSREGISTRY`. |
| Offline validation & honest queuing: target `actorsFolder` is scanned read-only on send even when target workspace is offline (`now - lastSeen > 150s`), catching typos immediately; successful offline enqueue explicitly reports queued + offline (never delivered). Stale entries whose `rootPath` no longer exists are pruned on read. | `REQ_MSG_WSREGISTRY` AC-4, AC-5; `REQ_ACTOR_ADDRESS` AC-10; `SPEC_COM_TOOLS`. |
| `jarvis_listActors` scope: omitted `workspace` keeps local `{ actors }` unchanged (plus optional `workspaces: [{ name, id, online }]` only when other workspaces are registered); `workspace` param scans that workspace read-only and returns `{ workspace, online, actors }` with `name = <canonical>:<ws>` usable unchanged as `session`. `jarvis_createActorSession` stays local-only. | `SPEC_COM_TOOLS`. |
| Depth-2 impact discovery from `REQ_MSG_QUEUE`, `US_COM_SEND`, `REQ_ACTOR_ADDRESS`, `MOD_FLOW`. | `get_need_links.py --direction both --depth 2 --flat --no-build`; confirmed Recorder (`api.sendMessage`), Heartbeat, and Reminders work via `appendMessage` into `inbox/` with no contract break. |
| Strict Sphinx build and format/persona tests. | `python -m sphinx -W --keep-going -E -b html . <tmp> -q`: exit 0; `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts`: 19 passed. |

**Notes for the next owners:** Developer: implement `inbox/` + `archive/` + `migrateLegacyMessageStore` in `messageQueue.ts`, `workspaceRegistry.ts` (injectable registry dir / `JARVIS_WORKSPACE_REGISTRY_DIR` for hermetic tests), `MessageLeafNode.id`, `inbox/*.json` watcher + startup check in `extension.ts`, cross-workspace support in `actorMessageTools.ts`, and `archive/` reader + atomic `inbox/` requeue in `packages/flow`; update `jarvis.messages.logging` description in `packages/core/package.json`; set modified Needs to `implemented`. Tester: add requirement tests for concurrent send/receive (`ENOENT` race), interrupted migration idempotency, workspace registry (worktree exclusion, stale pruning, basename collision, offline hint), cross-workspace send/reply (including worktree Actor), and Flow archive/requeue. Technical Writer: update Core and Flow guides for `inbox/` + `archive/`, `~/.jarvis/workspaces/`, `actor[@worktree]:workspace`, and `jarvis_listActors({ workspace })`. Admin: none expected.

## Infrastructure Impact

**Owner:** Admin<br>
**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| Build, packaging, `release.yml`, `docs.yml` | None. `workspaceRegistry.ts` uses Node built-ins only; edits stay in existing `packages/core` and `packages/flow` sources plus the `jarvis.messages.logging` description in `packages/core/package.json`. No package, dependency, secret, build step or workflow changes; `jarvis_sendMessage` and `jarvis_listActors` schemas live in AHP session code, not `contributes.languageModelTools`. | No edit. At `229f1416`: `npm run compile:packages` exit 0, `node packages/core/build.js --minify` ok, `vsce package --no-dependencies` succeeded for Core (77 files) and Flow (18 files); temporary VSIXs removed. |
| Test, lint and docs baseline | None. `cross-workspace-messaging.test.ts` and `flow-archive-requeue.test.ts` match `src/tests/**/*.test.ts` in `vitest.config.ts`; two obsolete Flow migration test files were removed. Registry tests pass isolated temp directories and do not create `~/.jarvis/workspaces/` on the host. | At `229f1416`: `npx vitest run` 84 files / 1136 passed (`~/.jarvis/workspaces` absent afterwards); `npm run lint` 0 errors, 221 warnings; `python -m unittest discover scripts` OK; strict Sphinx build (`-W --keep-going -E`) exit 0. |
| Repository `.gitignore` and host state | None. `.gitignore` ignores `.jarvis/messages/` and `testdata/.jarvis/messages/` as directories, covering `inbox/`, `archive/`, `.tmp` and `.corrupt` files; `~/.jarvis/workspaces/` lives outside the repository. | Read; no action. |
| Actor instructions and Contract templates | None. `jarvis-actor.kernel.instructions.md` and `contract-handling.instructions.md` refer to session addresses generically; the AHP tool descriptions carry the `:workspace` form. | Read; no action. |

## Implementation And Unit Verification

**Owner:** Developer<br>
**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Lock-free store | One file per message, hidden tmp + rename to publish, receive claims by `renameSync` into `archive/` (`unlinkSync` when logging is off), `ENOENT` advances to the next message | Lock file around `queue.json` | Rename is atomic and a loser sees `ENOENT`; no lock to go stale (`SPEC_MSG_QUEUESTORE`) |
| Migration | `migrateLegacyMessageStore` runs at activation and at the start of every store call; target name carries a content hash, legacy file is retired only after all entries exist, malformed files become `.corrupt` | Migrate once at activation only | A hash name makes an interrupted run resume without duplicates; no legacy file means zero writes |
| Registry | `~/.jarvis/workspaces/<id>.json`, heartbeat 60 s, online within 150 s, linked Git worktrees never register; `JARVIS_WORKSPACE_REGISTRY_DIR` overrides the folder | Single shared registry file | One file per workspace needs no cross-process write coordination |
| Cross-workspace send | Target `actorsFolder` is scanned read-only with a throwaway scanner; message is written to the target `messagesDir`; sender is `<caller>:<own workspace token>` | Route through the other window | The other window may be offline; the file store needs no running peer |
| Receive claim (F1) | Receive and `markNotified` first create `inbox/.<id>.claim` with `wx`, then move/unlink/rewrite, then remove the marker; a marker older than 30 s is stale and taken over; migration skips an entry already in `archive/` | Rely on `renameSync`; `wx` on the archive file | `renameSync` of one source succeeded in several processes on Windows (Tester); `wx` (CREATE_NEW) is exclusive; a hidden marker is ignored by scans |
| Order (F2) and cost | `appendMessage` timestamps strictly increase within a process (previous + 1 ms at least); `popMessage` caches destinations per file so a receive reads one file | Sequence number in the file name (spec change) | File name format unchanged; 200 sends + 200 receives no longer time out |
| `markNotified` (F3) | Under the claim; EPERM/EACCES/EBUSY on the replace leaves the message unmarked for a later pass | Throw | A reader in another process blocks the replace on Windows; announcement is retried by the next pass |
| Flow | `archive/` reader (one file per entry, malformed skipped) and `requeueToInbox` (atomic publish, archive untouched), local to flow because the bundles are separate | Import core's `appendMessage` | Core and flow are bundled separately |
| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/core/src/engine/sessions/messageQueue.ts` | Rewritten: inbox/archive store, `markNotified`, `deleteMessage`, migration | `npx vitest run src/tests/message-queue-migration.test.ts`: 17 passed |
| `packages/core/src/engine/core/workspaceRegistry.ts` (new), `configPaths.ts` | Registry; `getInboxDir`, `getArchiveDir` | `src/tests/cross-workspace-messaging.test.ts`: 14 passed |
| `packages/core/src/engine/sessions/actorMessageTools.ts`, `actorScanner.ts` | Cross-workspace send, `workspace` parameter of `jarvis_listActors`, `createActorSession` rejects `:` | `cross-workspace-messaging.test.ts`, `actor-message-tools.test.ts`: 24 passed |
| `actorAnnouncements.ts`, `messageTreeProvider.ts`, `extension.ts`, `package.json` | `markNotified` and ids; `inbox/*.json` watcher; startup check; registry heartbeat; logging description | `actor-message-tools.test.ts`, `reminder-runtime.test.ts`, `settle-draft-specifications.test.ts` |
| `packages/flow/src/dataService.ts`, `requeueService.ts`, `extension.ts` | Archive reader; `requeueToInbox` | `src/tests/flow-archive-requeue.test.ts`, `message-flow-dataservice.test.ts`: 12 passed |
| Needs in `docs/` (`req_*`, `spec_*`, `us_com.rst`) | 25 Needs set to `implemented` | `python scripts/check_contract_needs.py` run after the commit |
## Test Design

**Owner:** Tester<br>
**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Journey: list workspaces and their Actors (worktree Actor included), names usable as `session`; send to `Scout@lab:ws-beta`, receive with sender `Lead:ws-alpha`, file moves to `archive/`, reply arrives as `Scout@lab:ws-beta` | system | `REQ_MSG_WSREGISTRY`, `REQ_ACTOR_AGENT_DISCOVERY` AC-10, `US_COM_SEND`, `US_COM_FIND`, `US_COM_SENDER`, `AC_CROSS_WORKSPACE_MESSAGING_JOURNEY` | `src/tests/cross-workspace-messaging-system.test.ts` |
| Offline workspace: queued with "offline" and "not delivered", Actor still validated, received after reopen; bare address never falls back; `Analyst@:ws` equals `Analyst:ws`, `Scout:ws` does not reach `Scout@lab`; `createActorSession` rejects `:`; scanning writes nothing into the other workspace; same-name workspaces need the id and the sender carries it | system | `REQ_MSG_WSREGISTRY`, `REQ_ACTOR_ADDRESS` AC-10, `US_COM_SEND` | same file |
| Registry with a real linked `git worktree` (no entry), submodule-style `.git` file and plain folder (entry), heartbeat refresh and re-read of facts, disposer | system | `REQ_MSG_WSREGISTRY` | same file |
| Flow reads a Core-produced archive including migrated history; requeued copy is received again and the archive keeps both | system | `REQ_FLOW_REQUEUE`, `REQ_MSG_AUDITLOG` | same file |
| `extension.ts` wiring as source text: heartbeat guarded by `isGitWorktree`, read-only scan of other workspaces | system | `REQ_MSG_WSREGISTRY` | same file |
| Several Node processes send, receive, mark announced and migrate against one store: unique ids, no stray tmp files, no loss, no message back in `inbox/` after migration, legacy files retired, invalid entries skipped, corrupt files renamed | system | `REQ_MSG_QUEUE` AC-2 to AC-6, `REQ_MSG_LOGSETTING`, `REQ_MSG_MIGRATION` | `src/tests/message-store-concurrency.test.ts` |
| Five tests that documented defects F1 to F3 below, now plain `it` after the Developer's fix at `f848a5ea` | system | `REQ_MSG_QUEUE` AC-2, AC-4, AC-6; `REQ_MSG_MIGRATION` | same file |
| Two real windows in the Extension Development Host: registration, announcement when the target workspace opens, Messages view, Flow | validation | `AC_CROSS_WORKSPACE_MESSAGING_JOURNEY` | User |

**Method:** real components instead of mocks: real Git repositories and linked worktree, real scanner, registry (temp dir), store and tool handlers; concurrency by esbuild-bundled worker processes started at a shared instant. Mutation checks on the offline wording, the online threshold, the `worktrees` pattern, the requeue sender, and the `ENOENT` claim handling: all caught.

**Findings, fixed at `f848a5ea` and re-verified by me (concurrency and system files 24 passed in three runs; full suite 1160 passed; lint 0 errors). Found on Windows 10/11, NTFS; F1 reproduced with plain `fs.renameSync`, no Jarvis code:**
- F1: `renameSync` and `unlinkSync` are not an exclusive claim between processes. Four processes renaming the same 200 files all report success 717 times. Four receivers drain 60 messages and return 63 to 68; a message reaches an Actor more than once. `REQ_MSG_QUEUE` AC-4 is not met across processes.
- F2: within one millisecond the order is random, because the name is timestamp plus UUID. 200 sends in a loop are received out of order (`REQ_MSG_QUEUE` AC-2).
- F3: `markNotified` racing a receive throws `EPERM` on the rename (AC-6 asks that a received message stays received). A receive racing a migration also duplicates entries; that case also contains F1.
- Open: a fix needs an exclusive claim (for example `openSync(archive/<id>, 'wx')` before removing the source, or a sequence in the name). The Developer decides; the Architect if the specification changes.

**Limits:** Extension Development Host behavior (registry heartbeat in a live window, inbox watcher, announcement, chat sessions) is User validation; wiring in `extension.ts` is checked as source text only. Tested on Windows only; the F1 behavior of other platforms is not known.
## Documentation Impact

**Owner:** Technical Writer<br>
**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/core.md` Messaging | The inbox is now `.jarvis/messages/inbox/` with one file per message, received messages move to `archive/` (deleted when `jarvis.messages.logging` is off), concurrent send and receive are safe, root and worktrees share one store; automatic migration of `queue.json`, `log.json`, `messages.json`, `message-log.json` (pending stay pending, interrupted run resumes, unreadable file renamed `.corrupt`, legacy files unused afterwards, so external scripts must read the folders); Messages view click opens the message's own file and the trash button removes a waiting message. Tool rows: `jarvis_sendMessage` with `name:workspace`, `jarvis_listActors(workspace?)`, `jarvis_createActorSession` local only. Settings row for `jarvis.messages.logging`. Worktree limits bullet: a window on a worktree folder does not register (`REQ_MSG_QUEUE` AC-1 to AC-7, `REQ_MSG_AUDITLOG`, `REQ_MSG_LOGSETTING`, `REQ_MSG_DELETE`, `REQ_MSG_MIGRATION`) | this commit; `docs/build.ps1 -Clean` succeeded |
| `docs/user guides/core.md` new section 'Messages to other workspaces' | Known workspaces and the registry under `~/.jarvis/workspaces/` (root workspaces only, about every minute, online within about two and a half minutes, entries of deleted folders ignored), the three address forms with `:workspace`, ambiguity by folder name and the id form, listing of other workspaces, check against the target's actors folder even when closed, 'queued, not delivered' and the offline wording, announcement on opening, replying with the qualified sender, limits (same machine and filesystem, no Codespaces, no send from a worktree window) (`REQ_MSG_WSREGISTRY`, `REQ_ACTOR_ADDRESS` AC-10, `US_COM_SEND` AC-8, `US_COM_SENDER`, `US_COM_FIND`) | this commit; wording of errors and results checked against `actorMessageTools.ts` |
| `docs/user guides/flow.md`, `packages/flow/README.md` | The source is now the archive of received messages, not a log written at queue time: a message appears once it has been received, a waiting message is only in the Messages view; Requeue copies into this workspace's inbox as a new file and leaves the archive unchanged. Command titles ('Jarvis: Open Message Log') kept. A duplicated bullet in the README removed | this commit |
| `packages/core/README.md`, root `README.md` | Messaging bullet and tool rows name the workspace address and the one-file store, with a pointer to the Core guide | this commit |
| `docs/releasenotes.md` | Release's. User-visible: new cross-workspace messaging, new store layout with automatic migration, Flow history now lists received messages | not edited |

**Not verified by me:** nothing ran against two real workspaces; the text follows the Needs and the tool code. The Flow label `Open Message Log` and the word 'log' in `webview/chord.ts` are code and command titles, not mine. Two points rest on the Developer's reading, not on specification text: a worktree window cannot send across workspaces, and `alice:projectB` and `alice@:projectB` both reach the Actor of the workspace itself.

**For the Architect (as the Developer noted):** `SPEC_EXP_MESSAGE_OPENFILE` still describes opening the JSON file and revealing the Nth `"text":`, while the code opens `inbox/<id>` directly; my Core guide follows the code.
## Quality Review

**Owner:** Quality<br>
**Status:** proceed

**Current judgment:** `proceed` at `cc29c07e`. F1 to F3 are fixed at `f848a5ea` and the Architect amended `SPEC_MSG_QUEUESTORE` at `05ac11e8` to match: a receive and `markNotified` first create `inbox/.<id>.claim` with `wx` (a claim older than 30 s counts as abandoned), timestamps rise strictly within a process, and migration skips an entry whose file is already in `archive/`. The code follows that text. The five `it.fails` marks are now plain tests, and the multi-process file is stable: 12 of 12 in five runs alone and the full suite green three times (1160 tests), where it failed two of three before. Mutations: removing the receive claim (4 failures), the monotonic timestamp (1) and the archive skip in migration (1) are caught. Removing the `EPERM`/`EACCES`/`EBUSY` tolerance in `markNotified` survives: the claim now keeps a receive and a mark apart, so the rename error only appears when some other process reads the file; the tolerance is a defence for that case and is not exercised by a test. Known limit of the design: the order is monotonic within one process only, across processes it is by timestamp then UUID, which matches the specification text. Runtime check of the `extension.ts` wiring at `4ee85165`: the real `activate()` of Core ran against two real Git repositories (a faked Agent Host client, a stubbed `vscode`, a temporary registry folder), and the wiring holds: the heartbeat registers the root workspace and a linked worktree does not register; a legacy `queue.json` with `autodelivery.json` is migrated at activation; `jarvis_sendMessage` to `bob:wsB` lands in the other workspace's `inbox/` with sender `alice:<workspace>`, and an unknown workspace or Actor fails with guidance; a message written into this inbox makes the inbox watcher announce the Actor, and the startup check announces a message queued before activation, both within 2 s so the 5 s poll is not what announced; `jarvis_receiveMessage` returns the migrated and the cross-workspace message in order with sender `bob:wsB`; with the client disconnected nothing is announced; disposal stops cleanly. Five mutations of `extension.ts` (migration call, heartbeat, startup check, watcher announcement, `workspaces` dependency) each fail the probe. The probe is temporary and not committed; a copy is in the Quality session files if the Tester wants it as a regression test. Left to User validation: the live Extension Development Host journey (real watcher events, real Agent Host chat, tree view refresh); Windows only, other platforms untested.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| Code and test review against the specification | `messageQueue.ts` (claim, timestamp, `markNotified`, migration skip), amended `SPEC_MSG_QUEUESTORE` and `SPEC_MSG_MIGRATION`, `message-store-concurrency.test.ts` | Read the diff `6e20871e..cc29c07e`; five runs of the multi-process file; three full runs; four mutations | no finding; one equivalent-in-practice survivor (`markNotified` error tolerance, see judgment) | Windows only; Extension Development Host not run |
| Runtime check of the `extension.ts` wiring | Real Core `activate()` against two Git repositories: registry heartbeat, migration at activation, cross-workspace send and receive, inbox watcher, startup announcement, worktree not registered | Temporary probe with a faked Agent Host client and stubbed `vscode`; five mutations of `extension.ts` | no finding | Not a live Extension Development Host: no real file watcher events, no real chat, no tree view; Windows only |

### Test Execution

Quality executes the tests the change affects, and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

| Test or run | Command and commit | Result |
|---|---|---|
| Full suite | `npx vitest run --testTimeout 15000` @ cc29c07e, three runs | pass: 86 files, 1160 tests each |
| Multi-process store tests alone | `npx vitest run --testTimeout 60000 src/tests/message-store-concurrency.test.ts` @ cc29c07e, five runs | pass: 12 tests each |
| Compile | `npm run compile:packages` @ cc29c07e | pass: exit 0 |
| Lint | `npm run lint` @ cc29c07e | pass: 0 errors, 221 warnings |
| Strict docs build | `python -m sphinx -W --keep-going -b html docs docs/_build/html -E -q` @ cc29c07e | pass |
| Script tests | `python -m unittest discover scripts` @ cc29c07e | pass: OK |
| Needs check | `python scripts/check_contract_needs.py --contract docs/changes/cross-workspace-messaging.md` @ cc29c07e | only `REQ_REL_NEEDSCHECK` AC-4 hits: Project Manager closure step |
| Mutation: receive claim removed, monotonic timestamp removed, `markNotified` tolerance removed, migration archive skip removed | targeted edit, then the concurrency, migration and cross-workspace test files @ cc29c07e | three caught (4, 1 and 1 failing tests); the `markNotified` tolerance survives (see judgment); reverted, tree clean |
| Clean-tree VSIX | detached worktree: `npm ci --ignore-scripts`, `npm run compile`, `node packages/core/build.js --minify`, `vsce package --no-dependencies` x7 @ cc29c07e | pass: seven VSIX at 0.37.0, engine `^1.144.0`, no `.wasm`, no PreRelease |
| Extension wiring runtime probe | `npx vitest run --testTimeout 60000` on a temporary `zz-quality-msg-probe.test.ts` (2 tests) @ 4ee85165; Contract-only diff since cc29c07e | pass: 2 tests; five mutations of `extension.ts` each fail it; file removed, tree clean |

Quality communicates its `proceed` judgment and supporting evidence directly to the Project Manager.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test. For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | None | None |

## User Validation

**Owner:** User<br>
**Recorded by:** Project Manager<br>
**Status:** accepted

After Quality's `proceed`, the Project Manager presents the observable outcome. The User executes the validation procedures and communicates the decision directly to the Project Manager, who records it here. If the User requests changes, the Project Manager transfers responsibility to the artifact owner who can produce the required outcome.

| Validation | Observation | Date |
|---|---|---|
| Partial live test: root Actor to root Actor across two workspaces | The User confirmed the ping/pong round trip between two root Actors in separate Extension Development Hosts (`ws-alpha` and `ws-beta`). This does not verify the full acceptance journey. | 2026-12-03 |
| Partial live test: offline queuing and delivery after reopen, both directions | A ping to the closed `ws-beta` was reported as queued. After `ws-beta` was reopened, `Analyst` received that queued ping and replied; the reply to the closed `ws-alpha` was reported as queued. The User confirmed this. After `ws-alpha` was reopened, `Lead` received that queued reply, so queued delivery after reopen is observed in both directions. The Worktree Actor case and migration/Flow history were not observed live. | 2026-12-03 |
| `US_COM_SEND`, `US_COM_SENDER` | The User observed send, receive and reply across two workspaces with the qualified sender, including queuing for a closed workspace. | 2026-12-03 |
| `US_COM_FIND` | Accepted on Quality's technical evidence; `jarvis_listActors({ workspace })` was not exercised live. | 2026-12-03 |

**Decision:** accepted (2026-12-03 16:23 CET). The User accepted on the live ping/pong and offline-queue observations plus Quality's technical evidence; the full acceptance journey was not run live.

## Closure

**Owner:** Project Manager<br>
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

**Final outcome:** Actors send and reply across root workspaces on the same machine, with queuing for closed workspaces, file-per-message inbox/archive and scan-time migration. The User accepted on live ping/pong, offline-queue delivery in both directions and Quality technical evidence; Worktree Actor addressing and migration/Flow history were not run live. The pre-integration Needs check passed at `f2289e73`; squash commit `b59f860a` is on `development`. The feature branch is retained; statistics are in `.syspilot/stats/cross-workspace-messaging-stat.md`.
