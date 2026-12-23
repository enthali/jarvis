# Change Contract: ahp-worker-process

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-22<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/ahp-worker-process<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-22T08:36Z | Project Manager | Architect | User approved `Intent & Release` (`checked @ 44d07310`) in `autonomous` mode (pause only when genuinely unsure). Next: Architecture & Specification (ADR on worker mechanism, IPC buffering/timeout, packaging, and stall-simulation oracle). |
| 2026-12-22T08:40Z | Architect | Admin | Architecture & Specification done @ b6a814d8 (dedicated child-process worker via `child_process.fork` + `ELECTRON_RUN_AS_NODE=1`, typed IPC with bounded FIFO buffering/timeout, crash recovery & orphan-free shutdown, dual esbuild output `out/ahpWorker.js`, and >30 s stall-simulation oracle). Next: Infrastructure Impact. |
| 2026-12-22T08:46Z | Admin | Developer | Infrastructure Impact done @ e524e8d1: second esbuild output only (`packages/core/build.js` builds `out/ahpWorker.js`; release.yml, Build-Vsix.ps1 and `vscode:prepublish` reuse it, `.vscodeignore` already ships `out/**`); no workflow, lint, tsconfig, gitignore or dependency change. Baseline: compile, lint, bundle, strict Sphinx and 8 AHP/manifest suites (147 tests) green, 4 expected AC-3 findings. Developer notes: worker path `__dirname`-relative (`ahpWorker.js` then `workerMain.js`), stall test needs a per-test timeout of at least 90 s and a pid-gone assertion, run `npm run compile:packages` before it, no `jarvis.*` literals in IPC names. Fixed the 3-column separator of the empty Infrastructure table. Next: Implementation. |
| 2026-12-22T08:53Z | Developer | Technical Writer | Implementation done @ e31fce5d: added `workerProtocol.ts`, `workerMain.ts` (owns discovery, WebSocket transport, keepalive, reconnect, recording, `BoundedEventQueue` log-first FIFO, disconnect exit), `workerClient.ts` (fork with `ELECTRON_RUN_AS_NODE=1`, `__dirname`-relative resolution, RPC timeout, crash backoff respawn reusing `clientId`, graceful shutdown + kill fallback), dual esbuild output `out/ahpWorker.js` in `packages/core/build.js`, `workerMode` (default `'process'`, `'inline'` for 5 existing callback-injecting test files) in `client.ts`, optional `explicitClientSeq` in `connection.ts`, and `src/tests/ahp-worker-stall.test.ts`. Advanced `REQ_COM_CLIENT`, `REQ_COM_AGENTHOST`, `SPEC_COM_CLIENTMODULE`, `SPEC_COM_AHPDISCOVERY` to `implemented`. Compile, bundle, `vsce ls --no-dependencies` (lists `out/ahpWorker.js`), lint (`--max-warnings=0`), all 8 AHP/manifest suites (147/147), `ahp-worker-stall.test.ts` (4/4 incl. 32 s parent stall), and `check_contract_needs.py` (exit 0) passed. Next: User Documentation. |
| 2026-12-22T08:54Z | Technical Writer | Quality | User Documentation n/a @ 3d1c5285: transport isolation is internal; guides, READMEs and DOC_CORE keep their user-level Agent Host wording (searched terms in Verification). Next: Acceptance Testing. |
| 2026-12-22T08:55Z | Quality | Tester | Routing open `Acceptance Testing` to `Tester@Crew1` before Quality Review. |
| 2026-12-22T08:58Z | Tester | Quality | Acceptance Testing `done @ e31fce5d`: build, minified bundle (`out/ahpWorker.js` 64.5 kb, 0 `require('vscode')`), `vsce ls`, lint (0 warnings), `check_contract_needs.py` (exit 0), adversarial walkthrough, and full Vitest gate (131/131 files, 2172 passed, 3 skipped, zero flakes) passed. Logged 2 Minor non-blocking observations (`T1-1`, `T1-2`). Next: Quality Review. |
| 2026-12-22T09:05Z | Quality | Project Manager | Quality Review `proceed` @ `e31fce5d`: checked `Architecture & Specification` (`b6a814d8`), `Infrastructure Impact` (`e524e8d1`), `Implementation` (`e31fce5d`), and `Acceptance Testing` (`e31fce5d`). MECE (`same-document`), Trace (`both`, depth 2), clean Sphinx build, Impact query (118/118), and `check_contract_needs.py` (exit 0) clean; `T1-1`/`T1-2` acknowledged as non-blocking. Ready for `Integration & Closure`. |
| 2026-12-22T09:06Z | Project Manager | — | Squash-integrated onto `development` at `ecc882db`, pushed to `origin/development`, detached `Crew1` to `development` (feature branch retained), recorded contract statistics, and released `development` + `Crew1`. K169 marked `Done`; live EDH Reload deferred to `v0.45.0-pre` Release validation. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew1` | — | released |
| `development` | — | released |

## Intent

**User story:** As a Jarvis user running multiple Actors simultaneously, I want the AHP transport connection and its keepalive pings to run in a dedicated worker process isolated from the VS Code extension-host event loop, so extension-host stalls (e.g. >30 s synchronous git or build work, as observed in Retro #5 with a 46.7 s `git for-each-ref` stall starving K164's 10 s ping) no longer trigger Agent Host 30 s client-liveness disconnects or hanging `jarvis_sendMessage` calls, while laying a clean process boundary for potential future remote-host features (K169).<br>
**Scope:** Included (K169): `packages/core` — isolate the `vscode`-free AHP client layer (`src/engine/ahp/client.ts`, `connection.ts`, `protocol.ts`, and any pure helpers they require) in a dedicated Node worker process (Architect to decide exact runtime mechanism via ADR — e.g. `child_process.fork` vs. `worker_threads` — weighing VSIX bundling, Windows named-pipe/IPC behavior, crash recovery, and clean shutdown on extension deactivate), keeping JSON-RPC `ping` keepalive (10 s / 15 s), reverse-`ping` reply, stable per-instance `clientId`, reconnect logic, and transport framing entirely off the extension-host event loop; bridge tool calls, session config/state, and events to/from the extension host via typed IPC that buffers cleanly while the extension host is temporarily unresponsive (with bounded buffering/timeout semantics decided in ADR); update `packages/core` build/bundle/VSIX packaging (`esbuild`/scripts/manifests) and verify packaging; matching specs (`docs/`), user docs/READMEs if behavior or packaging notes change, and unit/integration tests (including an event-loop stall simulation proving keepalive continues past 30 s without disconnect and queued inbound messages deliver once unblocked). Excluded: future remote-host filesystem access, remote message delivery, or listing remote actors (only keep the IPC boundary clean; do not build remote capabilities now); unrelated `execFileSync`/`fs.*Sync` refactors elsewhere in `packages/core`; `packages/pim`, `packages/kanban`, or removing `jarvis_receiveMessage` (K171).<br>
**Observable outcome:** During extension operation, AHP transport, framing, reconnect, stable `clientId`, and keepalive `ping`/reverse-`ping` execute in a dedicated worker process separate from the extension-host event loop. When the extension host is blocked past the Agent Host 30 s client-liveness window, keepalive continues on schedule without disconnect and inbound AHP traffic buffers safely and delivers once the extension host resumes; shutting down/reloading the extension terminates the worker cleanly with no orphaned process. VSIX packaging includes the built worker entry. Strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `npm run build`, `scripts/check_contract_needs.py` (exit 0 with `User Validation: n/a`), and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 44d07310 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ b6a814d8 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ e524e8d1 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ e31fce5d |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | n/a: 3d1c5285 (internal AHP transport isolation; no user-visible change) |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ e31fce5d |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ ecc882db |

## Records

### Impact

Impact query: `REQ_COM_AGENTHOST`, `REQ_COM_CLIENT`, `SPEC_COM_CLIENTMODULE`, `SPEC_COM_AHPDISCOVERY`, `SPEC_COM_LOGGING`; `--direction both --depth 2 --flat` (118 unique Need IDs after fresh `sphinx-build -b html docs docs/_build/html -W --keep-going -E -q`)

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `AC_ACTOR_PHASE1_MESSAGE` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `AC_ACTOR_WORKTREE_ADDRESS_JOURNEY` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `AC_CROSS_WORKSPACE_MESSAGING_JOURNEY` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `AC_MSG_CHAT_JOURNEY` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `AC_MSG_SEND_JOURNEY` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `DOC_CORE` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `MOD_MESSAGING` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_ACTOR_ADDRESS` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_ACTOR_AUTOMATIONS` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_ACTOR_FILES_TREE` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_ACTOR_INITPROMPT` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_ACTOR_MAIL` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_ACTOR_RECENTFILES` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_ACTOR_SESSIONRESET` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_ACTOR_TREE` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_ACTOR_WORKTREE` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_AUT_HEARTBEATVIEW` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_AUT_JOBCONFIG` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_AUT_JOBEXEC` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_AUT_JOBREG` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_AUT_LISTJOBS_TOOL` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_AUT_OUTPUT` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_AUT_PAUSE` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_AUT_RUNJOB` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_AUT_SCHEDULER` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_AUT_STATUSBAR` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_CFG_GROUPS` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_COM_AGENTHOST` | updated | Moved to approved; keepalive and buffering run in the dedicated worker process across >30 s extension-host stalls, reusing stable clientId across worker restarts. | b6a814d8 |
| `REQ_COM_AUTOMATIONS` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_COM_CAPABILITY` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_COM_CHATNAME` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_COM_CLIENT` | updated | Added dedicated worker process isolation, orphan-free shutdown, and buffering/recovery criteria (K169). | b6a814d8 |
| `REQ_COM_INJECT` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_COM_LOG` | unchanged | Unchanged requirement: worker forwards severity and text over IPC to the existing Jarvis log. | — |
| `REQ_COM_NOTIFY` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_COM_OPEN` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_COM_RECORD` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_COM_SESSIONCONFIG` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_COM_STATE` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_ENG_ACTORINDICATOR` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_ENG_ACTORMARK` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_EXP_HEARTBEAT_OPENFILE` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_EXP_REMINDER_OPENFILE` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_MSG_DELETE` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_MSG_EDITORPLACEMENT` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_MSG_EXPLORER` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_MSG_MIGRATION` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_MSG_QUEUE` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_MSG_REMINDERS_DELIVER` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_MSG_REMINDERS_PERSIST` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_MSG_REMINDERS_TOOLS` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_MSG_REMINDERS_VIEW` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_MSG_WSREGISTRY` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `REQ_REC_BUTTON` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_ACTOR_ADDRESS` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_ACTOR_AUTOMATIONS` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_ACTOR_CONTEXTMENU` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_ACTOR_CREATE` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_ACTOR_CREATETOOL` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_ACTOR_FILES` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_ACTOR_RECENTFILES` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_ACTOR_SESSIONRESET` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_ACTOR_TREE` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_ACTOR_WORKTREE` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_AUT_EXECUTOR` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_AUT_HEARTBEATPROVIDER` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_AUT_HEARTBEAT_RESOLVER_REUSE` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_AUT_JOBREG` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_AUT_JOBSCHEMA` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_AUT_LISTJOBS_TOOL` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_AUT_OUTPUTCHANNEL` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_AUT_PAUSECOMMAND` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_AUT_QUEUEEXEC` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_AUT_RUNJOBCOMMAND` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_AUT_SCHEDULERLOOP` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_AUT_STATUSBARITEM` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_CFG_MANIFEST` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_COM_AHPDISCOVERY` | updated | Moved to approved; discovery, transport, keepalive, reverse-ping, reconnect, and recording run in the worker process using parent-supplied clientId. | b6a814d8 |
| `SPEC_COM_AUTOMATIONS` | unchanged | Unchanged surface: AhpAutomationsAdapter remains in the extension host and uses the proxied link. | — |
| `SPEC_COM_BINDING` | unchanged | Unchanged surface: session binding stays in MessagePath on the extension host. | — |
| `SPEC_COM_CLIENTMODULE` | updated | Moved to approved; specified child-process worker runtime, typed IPC protocol, bounded buffering/timeouts, crash recovery, dual esbuild bundling, and stall-simulation oracle. | b6a814d8 |
| `SPEC_COM_INBOX` | unchanged | Unchanged surface: inbox storage stays on disk in the extension host. | — |
| `SPEC_COM_INJECT` | unchanged | Unchanged surface: injection stays in MessagePath on the extension host. | — |
| `SPEC_COM_LOGGING` | unchanged | Unchanged contract: worker emits log events over IPC to the existing host logger function. | — |
| `SPEC_COM_OPEN` | unchanged | Unchanged surface: opening actor chats is unchanged. | — |
| `SPEC_COM_SESSIONCONFIG` | unchanged | Unchanged surface: session configuration callbacks stay in the extension host. | — |
| `SPEC_COM_STATE` | unchanged | Unchanged surface: SessionState remains in the extension host and receives notifications via IPC. | — |
| `SPEC_COM_TOOLS` | unchanged | Unchanged surface: MessagePath and tool handlers remain in the extension host; only transport moves behind IPC. | — |
| `SPEC_ENG_ACTORINDICATOR` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_ENG_ACTORMARK` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_EXP_HEARTBEAT_OPENFILE` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_EXP_REMINDER_OPENFILE` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_FLOW_ACTORCLICK` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_MSG_AUDITLOG` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_MSG_AUTODELIVER_TAG` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_MSG_QUEUESTORE` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_MSG_REMINDERSLOOP` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_MSG_REMINDERSTOOLS` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_MSG_REMINDERSTORE` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_MSG_REMINDERSVIEW` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_MSG_WSREGISTRY` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `SPEC_RES_TOOLS` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `US_ACTOR_ACTIVITY` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `US_ACTOR_ACTORS` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `US_ACTOR_RECENTFILES` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `US_AUT_HEARTBEAT` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `US_COM_DELIVERY` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `US_COM_FIND` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `US_COM_NAME` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `US_COM_SEND` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `US_COM_SENDER` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `US_DEV_LOGGING` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `US_FLOW_CHORDVIEW` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `US_FLOW_LOGVIEWER` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `US_MSG_EDITORPLACEMENT` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `US_MSG_LOGGING` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `US_MSG_MCPSERVER` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `US_MSG_REMINDERS` | unchanged | Outside K169 transport isolation scope; existing public client interface is preserved. | — |
| `packages/core/build.js` | planned | Add second standalone esbuild output `out/ahpWorker.js` (cjs, node20, ws bundled, no vscode external). | — |
| `packages/core/src/engine/ahp/workerProtocol.ts` | planned | New typed IPC message definitions and queue/timeout defaults for parent-worker communication. | — |
| `packages/core/src/engine/ahp/workerMain.ts` | planned | New worker entry owning discovery, transport, keepalive, reconnect, recording logs, bounded outbound FIFO, and disconnect exit. | — |
| `packages/core/src/engine/ahp/workerClient.ts` | planned | New parent-side worker manager handling fork, IPC RPC proxy with timeout, notification ack, crash backoff respawn, and clean shutdown. | — |
| `packages/core/src/engine/ahp/client.ts` | planned | Preserve public client facade; default to process worker mode with inline mode retained for existing unit tests that inject callbacks. | — |
| `packages/core/src/engine/ahp/index.ts` | planned | Keep existing exports unchanged and free of vscode imports. | — |
| `src/tests/ahp-worker-stall.test.ts` | planned | New integration test proving >30 s parent event-loop stall survival, ordered delivery after unblock, crash recovery, and clean shutdown. | — |
| `packages/core/README.md` | planned (review) | Technical Writer to review whether worker process / packaging notes need an update. | — |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| ADR-1: Use `child_process.fork()` with `ELECTRON_RUN_AS_NODE=1` instead of `worker_threads` | Matches existing repo precedent (`packages/recorder/src/engine.ts`), provides true OS process/heap isolation and a clean boundary for future remote-host features, uses native Node IPC without a custom Windows named-pipe server, and avoids Electron `worker_threads` bundling/lifecycle quirks. | b6a814d8 |
| ADR-2: Worker owns transport, discovery, keepalive, reconnect, recording logs, and `clientId`; extension host retains `MessagePath`, `SessionState`, `AhpAutomationsAdapter`, and all callback closures | Tool calls arrive as AHP notifications (not blocking reverse RPCs), so moving only transport/framing/discovery behind IPC achieves full >30 s stall isolation with zero callback serialization, zero cross-process re-entrancy risk, and an unchanged public `AhpClient` API. | b6a814d8 |
| ADR-3: Typed IPC with monotonic `seq` acknowledgements, bounded FIFO (`ipcQueueMax = 1000`, `ipcQueueMaxAgeMs = 300000`), log-first eviction, and parent RPC timeout `requestTimeoutMs + 5000` | Preserves notifications across observed >46.7 s stalls while bounding memory and preventing wedged callers if the parent or worker hangs. Oldest logs drop before protocol notifications, with dropped counts warned on resume. | b6a814d8 |
| ADR-4: Automatic crash recovery reusing the same `clientId` + orphan-free shutdown | Unexpected worker exit rejects in-flight RPCs, detaches state, logs exit code/signal/stderr, and respawns with 1 s to 8 s backoff using the same `clientId` so Agent Host resumes its grace-period client entry. `dispose()` sends `shutdown` (2 s grace) then `child.kill()`; worker exits `0` immediately on IPC `disconnect` so no orphan survives even on parent `SIGKILL`. | b6a814d8 |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| DDR-1: Dual esbuild output in `packages/core/build.js` (`out/extension.js` and standalone `out/ahpWorker.js`) | `.vscodeignore` already packages `out/**` while excluding `node_modules/**`, so bundling `ws` into `out/ahpWorker.js` guarantees `vsce package --no-dependencies` ships the worker entry automatically. Runtime resolves `options.workerScriptPath`, then `out/ahpWorker.js`, then compiled `workerMain.js`. | b6a814d8 |
| DDR-2: Default `workerMode: 'process'` in production with `'inline'` option retained for existing unit tests | Keeps production isolated in the worker process while avoiding unnecessary churn for unit tests that inject non-serializable `isPidAlive` callbacks. | b6a814d8 |
| DDR-3: Stall-simulation oracle runs the real built worker against a fake Agent Host while synchronously blocking the parent event loop past 30 s | Proves end-to-end that keepalive pings continue on schedule with zero disconnects, queued inbound notifications deliver in order after unblock, and `dispose()` leaves no orphaned process. | b6a814d8 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| `packages/core/build.js`, `.vscodeignore`, `package.json` scripts | no infrastructure change beyond the planned `build.js` second esbuild output | `vscode:prepublish`, `.github/workflows/release.yml` (`node packages/core/build.js --minify`) and `test-environments/windows-sandbox/Build-Vsix.ps1` all call `build.js`, so a second entry (`workerMain.ts` to `out/ahpWorker.js`, no `vscode` external) is built everywhere without workflow edits; `.vscodeignore` ships `out/**` (`vsce ls` baseline lists `out/` files), so the worker ships without a manifest change. A `vscode` import reaching the worker fails the bundle, a second guard next to the ESLint `no-restricted-imports` rule for `ahp/**`. | e524e8d1 |
| Dev and test run paths (`.vscode/launch.json`, root `npm test`) | no change; Developer note | F5 `compile core` and `pretest` run only `tsc`, so `out/ahpWorker.js` does not exist there and the worker must resolve to `out/engine/ahp/workerMain.js` (with `ws` from the hoisted `node_modules`), as SPEC_COM_CLIENTMODULE already orders it (`__dirname`-relative: `ahpWorker.js`, then `workerMain.js`); never resolve an absolute `out/ahpWorker.js`, which could be a stale bundle in a dev tree. `tsc` does not clean `out/`, so run `npm run compile:packages` before `ahp-worker-stall.test.ts`. | e524e8d1 |
| Tests (`src/tests/`) | no test pins break; Developer note | Baseline `ahp-client`, `ahp-keepalive`, `ahp-interface-surface`, `manifest-invariant`, `ahp-message-path`, `ahp-session-state`, `ahp-automations`, `ahp-codespaces-discovery`: 8 files, 147/147 passed. All construct `new AhpClient({...})` with injected callbacks (`isPidAlive`, `log`), which stay on `workerMode: 'inline'` (DDR-2); `manifest-invariant` scans every `packages/**/*.ts` for `jarvis.*` string literals, so do not use such literals in IPC message names. The stall test blocks the event loop for more than 30 s: give it an explicit per-test timeout above the 5 s default (the full suite runs with `--testTimeout=60000`; set at least 90 s) and assert the child pid is gone (`process.kill(pid, 0)` throws). | e524e8d1 |
| Process runtime (`child_process.fork`, `ELECTRON_RUN_AS_NODE=1`) | no infrastructure change | Existing precedent `packages/recorder/src/engine.ts:55` and `src/tests/recorder-build.test.ts:43`; in vitest `process.execPath` is Node, in the extension host it is the Electron binary. Packaging is unaffected by the process boundary; Windows validation of orphan-free shutdown is a Tester item, and no `hw-*` resource is needed for infrastructure. | e524e8d1 |
| Lint, tsconfig, CI, `.gitignore`, `package-lock.json` | none | `eslint.config.js` and `packages/core/tsconfig.json` already cover `packages/core/src/engine/ahp/**`; no new dependency (`ws` and `child_process` exist); `git check-ignore -v` for `workerProtocol.ts`, `workerMain.ts`, `workerClient.ts` and `src/tests/ahp-worker-stall.test.ts` returns rc 1 (not ignored); `out/ahpWorker.js` is ignored by `out/` as intended. | e524e8d1 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `sphinx-build -b html docs docs/_build/html -W --keep-going -E -q` | exit 0 (0 warnings, 0 errors) | b6a814d8 |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | 3 test files passed, 24/24 tests passed | b6a814d8 |
| Admin | `git diff 734de1ff HEAD --stat -- .github .gitignore packages scripts src test-environments .vscode package.json`; `git check-ignore -v` for the 4 planned new source and test paths | Diff empty; planned paths not ignored (rc 1). | e524e8d1 |
| Admin | `npm run compile:packages`; `npm run lint`; `node packages/core/build.js --minify`; `npx vsce ls --no-dependencies` in `packages/core` | Compile, lint (0 warnings) and bundle exit 0; `out/extension.js` listed (baseline before implementation). | e524e8d1 |
| Admin | `npx vitest run --testTimeout=60000 --maxWorkers=2` on the 8 AHP and manifest suites named in `### Infrastructure & Tooling` | 8 files passed, 147/147 tests passed (baseline before implementation). | e524e8d1 |
| Admin | `python -m sphinx -b html docs <tmp> -W --keep-going -q` (proxy set) | exit 0. | e524e8d1 |
| Admin | `python scripts/check_contract_needs.py --contract docs/changes/ahp-worker-process.md --base 734de1ff` | Exit 1 with only AC-3 `approved` findings for `REQ_COM_AGENTHOST`, `REQ_COM_CLIENT`, `SPEC_COM_AHPDISCOVERY`, `SPEC_COM_CLIENTMODULE`; expected until Implementation advances them. | e524e8d1 |
| Developer | `npm run compile:packages`; `node packages/core/build.js --minify`; `npx vsce ls --no-dependencies` (`packages/core`); `npm run lint` | Compile, bundle (`out/ahpWorker.js` 64.5 kb, `out/extension.js` 367.9 kb), `vsce ls` (lists `out/ahpWorker.js`), and lint (`--max-warnings=0`) all exit 0. | e31fce5d |
| Developer | `npx vitest run --testTimeout=60000 --maxWorkers=2` on the 8 AHP/manifest suites + `npx vitest run --testTimeout=60000 src/tests/ahp-worker-stall.test.ts` | 8 AHP/manifest suites passed (147/147); `ahp-worker-stall.test.ts` passed (4/4 in 33.53 s: entry resolution, `BoundedEventQueue` log-first eviction/expiry, 32 s parent event-loop stall survival + ordered delivery + PID gone, crash recovery reusing `clientId` + PID gone). | e31fce5d |
| Developer | `python scripts/check_contract_needs.py --contract docs/changes/ahp-worker-process.md --base 734de1ff` | exit 0. | e31fce5d |
| Technical Writer | Swept `docs/user guides/*.md`, `README.md`, `CONTRIBUTING.md`, `packages/*/README.md` for `AHP`, `agent host`, `keepalive`, `worker`, `reconnect`, `child process`; only hits are Agent Host user-level statements and the unrelated Outlook worker in `pim.md`, all unaffected; `packages/core/README.md` needs no worker/packaging note. | n/a, no doc change | 3d1c5285 |
| Tester | `npm run build`; `node packages/core/build.js --minify`; `require('vscode')` scan on `packages/core/out/ahpWorker.js`; `npx vsce ls --no-dependencies` (`packages/core`); `npm run lint` | Build, bundle (`out/ahpWorker.js` 64.5 kb, 0 `require('vscode')` hits; `out/extension.js` 367.9 kb), `vsce ls` (`out/ahpWorker.js` listed, 64 files), and lint (`--max-warnings=0`) all exit 0. | e31fce5d |
| Tester | `python scripts/check_contract_needs.py --contract docs/changes/ahp-worker-process.md --base 734de1ff` | exit 0. | e31fce5d |
| Tester | Adversarial walkthrough of `workerProtocol.ts`, `workerMain.ts`, `workerClient.ts`, `client.ts`, `connection.ts`, and `ahp-worker-stall.test.ts` against `REQ_COM_CLIENT`/`REQ_COM_AGENTHOST`/`SPEC_COM_CLIENTMODULE` | Verified `ELECTRON_RUN_AS_NODE=1` fork, `__dirname`-relative resolution, IPC `ack`/backpressure (`ipcInFlight` yields on `process.send` callback without blocking keepalive), log-first FIFO eviction, crash backoff reusing `clientId`, `process.on('disconnect')` orphan exit, and `explicitClientSeq` forwarding; live EDH Reload not run (no `hw-edh` requested), automated Windows PID-gone covered by `ahp-worker-stall.test.ts`. Logged Minor `T1-1` and `T1-2`. | e31fce5d |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2` | 131/131 test files passed (2172 passed, 3 skipped; 146.16 s; zero flakes). | e31fce5d |
| Quality | `python -m sphinx -b html docs docs/_build/html -W --keep-going -E -q`; `python scripts/check_contract_needs.py --contract docs/changes/ahp-worker-process.md --base 44d07310`; `get_need_links.py` Impact query comparison | Clean Sphinx build exit 0; `check_contract_needs.py` exit 0; all 118 unique Impact Need IDs accounted for in `### Impact`. | 7079ae08 |
| Quality | `syspilot.mece` (`--scope same-document`) & `syspilot.trace` (`--direction both --depth 2`) on `REQ_COM_CLIENT`, `REQ_COM_AGENTHOST`, `SPEC_COM_CLIENTMODULE`, `SPEC_COM_AHPDISCOVERY`; semantic & code review | 0 structural MECE findings, 0 Trace findings, 0 unresolved targets; semantic review confirms clean host/worker boundary and consistent `implements`/`details`/`links` edges (limitations: `semantic-content-review-required` resolved by review; `structured-coverage-data-unavailable`). | 7079ae08 |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | minor | Acceptance Testing | Developer | T1-1 (non-blocking): `BoundedEventQueue.evictOne()` (`packages/core/src/engine/ahp/workerMain.ts:121-126`) can evict entries already marked `sent = true` (already passed to `process.send()` and buffered in the OS IPC pipe waiting for the parent to wake up), so the dropped counter can report an item dropped even though the parent may still receive it on resume (harmless over-delivery, no data loss). | e31fce5d |
| 1 | minor | Acceptance Testing | Developer | T1-2 (non-blocking): `AhpClient.handleWorkerReady()` (`packages/core/src/engine/ahp/client.ts:177-203`) checks `this.disposed || this.worker !== worker` after `await this.automationAdapter.attach(link)`, but does not check `connectionId`; if the worker emits `disconnected` and reconnects while `attach` is in flight, the older `handleWorkerReady` could finish and attach state for a superseded connection. | e31fce5d |
| 1 | — | Architecture & Specification, Infrastructure Impact, Implementation, Acceptance Testing | Architect, Admin, Developer, Tester | `proceed` — No blocking findings; MECE (`same-document`), Trace (`both`, depth 2), clean Sphinx build, Impact query (118/118), and `check_contract_needs.py` (exit 0) verified. `T1-1` and `T1-2` acknowledged as non-blocking Minor observations. Live EDH Reload deferred to Release. | e31fce5d |
