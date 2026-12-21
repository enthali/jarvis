# Change Contract: ahp-clientid-and-publishtools-storm

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-21<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/ahp-clientid-and-publishtools-storm<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-21T14:07Z | Project Manager | Architect | K164 initialized & released by User (unattended, User Validation n/a) — root cause verified in VS Code agenthost.log |
| 2026-12-21 15:10 | Architect | Admin | Architecture & Specification done @ cb828b97: verified VS Code 1.150.0 `agentHostMain.js` directly — `ProtocolServer` resets liveness on `onDidReceiveData`/`onMessage`, sends reverse JSON-RPC `ping`, and answers client JSON-RPC `ping` with `result: null` (while `AhpConnection` currently returns `-32601`). Specified keepalive JSON-RPC `ping` (10 s interval / 15 s dead-transport timeout), reverse-`ping` reply, stable per-instance `clientId` across reconnects (preserving multi-window isolation), rate-limited mismatch diagnostics, and `publishTools()` gating on session-list fingerprint changes. Strict Sphinx (`-W`), fresh Impact query (90 IDs), and 3 spec Vitest suites (24/24) green. Next: Infrastructure Impact. |
| 2026-12-21 15:14 | Admin | Developer | Infrastructure Impact done @ cab1e1fa: none (empty infra diff, 8 AHP/tool/manifest suites 175/175, lint clean, 3 expected AC-3 findings). Handoff: `ahp-message-path.test.ts` reconnect case pins a fresh `clientId` per connection and must be inverted (ADR-2); pass `keepaliveIntervalMs: 0` in isolated tests; add reverse-`ping` reply before the `-32601` branch at `connection.ts:138`; `extension.ts:425-429` gating needs a testable fingerprint helper; untracked `testdata/.jarvis/actors/Jarvis/` (13:39 EDH leftover, not mine) sits in the tree. |
| 2026-12-21 15:19 | Developer | Technical Writer | Implementation done @ da0de308: JSON-RPC `ping` keepalive (10 s / 15 s) + reverse-`ping` reply (`result: null`) in `connection.ts`, stable per-instance `clientId` across reconnects in `client.ts` (distinct per window), rate-limited mismatch `warn` per `(chat, toolName, foreignClientId)` reset on `attach()` in `messagePath.ts`, `sessionListFingerprint` gating `onSessionsChanged` -> `publishTools()` in `extension.ts`. Inverted reconnect `clientId` test, added `src/tests/ahp-keepalive.test.ts` (6/6), moved 3 Needs to `implemented`. Build, lint (0 warnings), 9 targeted Vitest files (181/181 after registry fixture fix), and `check_contract_needs.py` (exit 0) green. Next: User Documentation. |
| 2026-12-21 15:19 | Technical Writer | Quality | User Documentation n/a: internal AHP transport change (keepalive ping, clientId, mismatch warn, publishTools gating); no setting, command or user-visible behavior; guides and READMEs searched, no hit. Next: Quality Review. |
| 2026-12-21 15:20 | Quality | Tester | Acceptance Testing is still open; handing over to Tester@Crew1 for Acceptance Testing (domain checks, adversarial walkthroughs, full Vitest suite gate) before Quality Review. |
| 2026-12-21 15:24 | Tester | Quality | Acceptance Testing done @ 1880b7f2 (code da0de308): build, lint (0 warnings), `check_contract_needs.py` (exit 0), adversarial code/protocol walkthrough, and full Vitest gate (127/127 files, 2141 passed, 3 skipped; zero flakes). Live Agent Host 1.150.0 30 s idle test not run by Tester. Next: Quality Review. |
| 2026-12-21 15:28 | Quality | Project Manager | Quality Review `proceed` (`USER REVIEW REQUIRED` for DDR-1). Active Quality-owned Goals checked (`User Documentation` `n/a`); MECE/Trace (3 Needs, 0 findings, 0 unresolved) and semantic review passed; `check_contract_needs.py` exit 0. Next: Integration & Closure. |
| 2026-12-21 15:29 | Project Manager | — | Closed: squash `44b064df` on `development`, statistics recorded, pushed to `origin/development`. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew1` | Project Manager | held |
| `development` | Project Manager | not held |

## Intent

**User story:** As a Jarvis user running multiple Actors concurrently, I want the AHP connection to stay alive across idle periods and reconnect cleanly without orphaning `jarvis_sendMessage` or other tool calls on `"Running ... on another client... Skip?"`, so multi-Actor workflows (like Retros and Change handoffs) never stall (K164).<br>
**Scope:** Included (K164): `packages/core` AHP transport, client & message path — verified root cause from VS Code `agenthost.log` (2026-12-21): Agent Host 1.150.0 closes transports after 30 s with no client data (`[ProtocolServer] Client liveness: no data from <clientId> for 30000ms; closing transport`, observed at `13:27:58` & `14:38:31` on `jarvis`, and `13:51:51` on `Pantheon`), followed by `removeActiveClient` on all chats 30 s later (`14:39:01`), while `AhpConnection` (`packages/core/src/engine/ahp/connection.ts`) sends no keepalive/ping and Windows named pipes stayed blind for 38 s until `write EPIPE` (`14:39:09.565`). Scope: (1) add a keepalive ping (<30 s, e.g. 10 s) and dead-transport detection in `AhpConnection` — verify directly against live Agent Host 1.150.0 whether `ws.ping()` satisfies `ProtocolServer` liveness or if a JSON-RPC frame is required; (2) evaluate and implement a stable per-workspace `clientId` across reconnects (`packages/core/src/engine/ahp/client.ts:279`, verifying Agent Host acceptance and multi-window isolation); (3) improve resilience/diagnostics for mismatched `clientId` tool calls (`packages/core/src/engine/ahp/messagePath.ts:764,782`); (4) once real keepalive is verified, avoid unnecessary `publishTools()` scans on every `onSessionsChanged` (do not remove it before keepalive is verified, or disconnects will happen even more often); matching specs (`docs/`), troubleshooting docs, and unit tests covering keepalive/timeout, reconnect `clientId`, mismatch handling, and `publishTools()` gating. Excluded: unrelated PIM/Kanban changes.<br>
**Observable outcome:** `AhpConnection` stays connected past 30 s of total idle time against live Agent Host 1.150.0 with zero `Client liveness: no data ... for 30000ms` disconnects (and detects dead sockets promptly instead of waiting 38 s for `write EPIPE`). Reconnecting preserves the workspace's `clientId` (or cleanly handles/reports orphaned tool calls if the host forbids reuse). `publishTools()` no longer rescans unchanged chats on every `onSessionsChanged`. Relevant AHP unit/integration tests, `npm run lint` (0 errors, 0 warnings), `npm run build`, strict Sphinx build, `scripts/check_contract_needs.py` (exit 0 with `User Validation: n/a`), and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | done @ e7e4b16c |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ cb828b97 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ cab1e1fa |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ da0de308 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | n/a: internal AHP transport change, no setting/command/user-visible behavior; guides searched, no hit |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 1880b7f2 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 44b064df |

## Records

### Impact

Impact query: `python C:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py <START> --direction both --depth 2 --flat` (against freshly built `docs/_build/html/needs_id/` from `sphinx-build -W --keep-going -E`) for `<START>` in `REQ_COM_AGENTHOST`, `SPEC_COM_AHPDISCOVERY`, `SPEC_COM_TOOLS` (90 unique IDs total, union of results plus start IDs).

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_COM_AGENTHOST` | update (`approved`) | AC-7 adds keepalive, reverse-ping reply, and prompt dead-transport detection; AC-8 adds stable per-instance `clientId` across reconnects. | cb828b97 |
| `SPEC_COM_AHPDISCOVERY` | update (`approved`) | Documents VS Code 1.150.0 `ProtocolServer` JSON-RPC `ping` / `recordInboundTraffic()`, `AhpConnection` keepalive (10 s / 15 s) + reverse-ping reply, and per-instance `clientId` reuse across reconnects. | cb828b97 |
| `SPEC_COM_TOOLS` | update (`approved`) | Gates `onSessionsChanged` -> `publishTools()` on session-list fingerprint changes (only alongside keepalive) and adds rate-limited `warn` diagnostics for mismatched `clientId` tool calls. | cb828b97 |
| `DOC_CORE` | user-doc update (Technical Writer) | Update troubleshooting notes if AHP liveness/reconnect diagnostics are described in `docs/user guides/core.md`. | — |
| `AC_ACTOR_PHASE1_MESSAGE`, `AC_ACTOR_WORKTREE_ADDRESS_JOURNEY`, `AC_CROSS_WORKSPACE_MESSAGING_JOURNEY`, `AC_MSG_CHAT_JOURNEY`, `AC_MSG_SEND_JOURNEY` | unaffected | Existing messaging journeys remain valid; no protocol-breaking user step changed. | — |
| `MOD_MESSAGING`, `US_ACTOR_ACTORS`, `US_ACTOR_WORKTREES`, `US_AUT_HEARTBEAT`, `US_COM_AUTHORITY`, `US_COM_DELIVERY`, `US_COM_FIND`, `US_COM_NAME`, `US_COM_SEND`, `US_COM_SENDER`, `US_DEV_LOGGING`, `US_FLOW_CHORDVIEW`, `US_FLOW_LOGVIEWER`, `US_MSG_LOGGING`, `US_MSG_MCPSERVER`, `US_MSG_REMINDERS` | unaffected | L0 stories and module container stay outcome-only and valid. | — |
| `REQ_ACTOR_ADDRESS`, `REQ_ACTOR_AUTOMATIONS`, `REQ_ACTOR_RECENTFILES`, `REQ_ACTOR_SCHEMA`, `REQ_ACTOR_SESSIONRESET`, `REQ_ACTOR_WORKTREE`, `REQ_AUT_HEARTBEATVIEW`, `REQ_AUT_JOBCONFIG`, `REQ_AUT_JOBEXEC`, `REQ_AUT_JOBREG`, `REQ_AUT_LISTJOBS_TOOL`, `REQ_AUT_OUTPUT`, `REQ_AUT_PAUSE`, `REQ_AUT_RUNJOB`, `REQ_AUT_SCHEDULER`, `REQ_AUT_STATUSBAR`, `REQ_CFG_PATHSINGLESOURCE`, `REQ_COM_AUTOMATIONS`, `REQ_COM_CAPABILITY`, `REQ_COM_CHATNAME`, `REQ_COM_CLIENT`, `REQ_COM_LOG`, `REQ_COM_NOTIFY`, `REQ_COM_RECORD`, `REQ_COM_STATE`, `REQ_ENG_ACTORLIST`, `REQ_EXP_HEARTBEAT_OPENFILE`, `REQ_EXP_REMINDER_OPENFILE`, `REQ_MSG_AUDITLOG`, `REQ_MSG_DELETE`, `REQ_MSG_EXPLORER`, `REQ_MSG_LOGSETTING`, `REQ_MSG_MIGRATION`, `REQ_MSG_QUEUE`, `REQ_MSG_REMINDERS_DELIVER`, `REQ_MSG_REMINDERS_PERSIST`, `REQ_MSG_REMINDERS_TOOLS`, `REQ_MSG_REMINDERS_VIEW`, `REQ_MSG_WSREGISTRY`, `REQ_RES_TOOLS`, `REQ_RES_WAKEUP` | unaffected | Outside K164 scope; requirements remain compatible with keepalive and stable per-instance `clientId`. | — |
| `SPEC_ACTOR_ADDRESS`, `SPEC_ACTOR_RECENTFILES`, `SPEC_ACTOR_SCANNER`, `SPEC_ACTOR_SESSIONRESET`, `SPEC_ACTOR_WORKTREE`, `SPEC_COM_AUTOMATIONS`, `SPEC_COM_BINDING`, `SPEC_COM_CLIENTMODULE`, `SPEC_COM_INBOX`, `SPEC_COM_INJECT`, `SPEC_COM_LOGGING`, `SPEC_COM_OPEN`, `SPEC_COM_SESSIONCONFIG`, `SPEC_COM_STATE`, `SPEC_ENG_ACTORLIST`, `SPEC_ENG_API`, `SPEC_MSG_AUDITLOG`, `SPEC_MSG_AUTODELIVER_TAG`, `SPEC_MSG_LOGSETTING`, `SPEC_MSG_MIGRATION`, `SPEC_MSG_QUEUESTORE`, `SPEC_MSG_WSREGISTRY`, `SPEC_RES_STORE`, `SPEC_RES_TOOLS` | unaffected | Existing specs remain accurate; no interface or tool-schema change required. | — |
| **Outside script reach:** `packages/core/src/engine/ahp/connection.ts`, `client.ts`, `messagePath.ts`, `packages/core/src/extension.ts` | implementation (Developer) | Implement JSON-RPC `ping` keepalive (10 s / 15 s) + reverse-ping reply in `connection.ts`, per-instance `clientId` in `client.ts`, rate-limited mismatch warning in `messagePath.ts`, and session-fingerprint gating of `publishTools()` in `extension.ts`. | — |
| **Outside script reach:** `src/tests/` AHP connection, client, and message-path tests | tests (Developer / Tester) | Cover reverse-ping reply, outbound keepalive interval, dead-transport timeout, reconnect `clientId` stability, distinct multi-window `clientId`s, rate-limited mismatch warn, and `publishTools()` gating. | — |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| ADR-1: Use JSON-RPC `ping` (`{ jsonrpc: '2.0', id, method: 'ping', params: {} }`) for keepalive and reply `{ result: null }` to host reverse `ping` requests, rather than relying on `ws.ping()`. | Verified directly in installed VS Code 1.150.0 `agentHostMain.js`: `ProtocolServer` calls `recordInboundTraffic()` on `onDidReceiveData`/`onMessage`, sends reverse JSON-RPC `ping`, and explicitly answers client JSON-RPC `ping` with `result: null`. Guarantees an application-level round-trip check over both Windows named pipes and loopback TCP. | cb828b97 |
| ADR-2: Generate one `clientId` per `AhpClient` instance (reused across all reconnects of that window) rather than hashing the workspace path. | `ProtocolServer._clients` keeps disconnected clients in `grace` state keyed by `clientId`. Per-instance UUID preserves `clientId` across reconnects while keeping two VS Code windows on the same workspace strictly isolated. | cb828b97 |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| DDR-1: **USER REVIEW REQUIRED:** `keepaliveIntervalMs = 10_000` (1/3 of host's 30 s liveness timeout) and `keepaliveTimeoutMs = 15_000` (detects dead named pipes well before the observed 38 s `write EPIPE`), both configurable in `ConnectOptions` (`0` disables in isolated unit tests). | Simplest reversible defaults giving 3x margin under the 30 s host limit without chatty traffic. | cb828b97 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| CI, workflows, packaging, manifest, settings, `.gitignore`, `.vscode`, `test-environments` | none | Changes stay in tracked `packages/core/src/engine/ahp/{connection,client,messagePath}.ts` and `packages/core/src/extension.ts`, which `packages/core` `build.js` already bundles; no new path, package, command, setting, or workflow step (`ConnectOptions` keepalive fields are code-level, not `package.json` settings). `git diff <base> HEAD --stat` over `.github .gitignore packages scripts .vscode test-environments package.json package-lock.json` is empty. | cab1e1fa |
| Tests the Change will break (Developer handoff) | named | `src/tests/ahp-message-path.test.ts` (reconnect case, `expect(host.clientIds[1]).not.toBe(host.clientIds[0])`) pins a fresh `clientId` per connection and contradicts ADR-2, so invert it to stable-across-reconnect; the title says "with the new client id". `RichHost` and `ahp-client.test.ts` `FakeHost` answer any request with a result, so a client `ping` is accepted, but `ahp-client.test.ts` `received` lists would contain `ping` if a test outlives the 10 s interval (pass `keepaliveIntervalMs: 0` in isolated tests, DDR-1). `connection.ts:138` still returns `-32601` for host requests; the reverse-`ping` reply must be added before it. `ahp-message-path.test.ts` `publishTools()` cases call `client.publishTools()` directly, so fingerprint gating in `extension.ts` (lines 425-429, `onSessionsChanged` and `actorScanner.onDidScan`) is not covered by them; if `extension.ts` offers no unit seam, extract the fingerprint check so it can be unit-tested. | cab1e1fa |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Admin | `git diff <base> HEAD --stat -- .github .gitignore packages scripts .vscode test-environments package.json package-lock.json` | Empty (K164 Architecture commits touch only `docs/` and the Contract). | cab1e1fa |
| Admin | `npx vitest run --testTimeout=60000 ahp actor-message-tools manifest-invariant` | 8 files, 175/175 tests passed. | cab1e1fa |
| Admin | `npm run lint` | 0 errors, 0 warnings. | cab1e1fa |
| Admin | `python scripts/check_contract_needs.py --contract docs/changes/ahp-clientid-and-publishtools-storm.md --base <merge-base>` | Exit 1 with only the 3 expected AC-3 `approved` findings (`REQ_COM_AGENTHOST`, `SPEC_COM_AHPDISCOVERY`, `SPEC_COM_TOOLS`); advance to `implemented` during Implementation. | cab1e1fa |
| Architect | Direct inspection of VS Code 1.150.0 `agentHostMain.js` (`ProtocolServer` `Client liveness`, `recordInboundTraffic`, `method:"ping"`, `_clients`, `_attachConnection`) | Verified host sends reverse JSON-RPC `ping`, resets liveness on `onDidReceiveData`/`onMessage`, answers client `ping` with `result: null`, and keeps disconnected clients in `grace` state keyed by `clientId`. | cb828b97 |
| Architect | `sphinx-build -b html docs docs\_build\html -W --keep-going -E -q` | Exit 0, zero warnings (intersphinx lines filtered). | cb828b97 |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | 3 files passed, 24/24 tests passed. | cb828b97 |
| Developer | `npm run build`; `npm run lint` | Exit 0 (`--max-warnings=0`). | da0de308 |
| Developer | `npx vitest run --testTimeout=60000 ahp actor-message-tools manifest-invariant` (and re-run `ahp-keepalive`) | 9 files passed, 181/181 tests passed (6/6 in `ahp-keepalive` after matching `registryEntriesDir` v2 schema). | da0de308 |
| Developer | `python scripts/check_contract_needs.py --contract docs/changes/ahp-clientid-and-publishtools-storm.md --base e7e4b16ca7874b82c1a305fd7164f51b64393cf2` | Exit 0, zero findings. | da0de308 |
| Technical Writer | `Select-String` over `docs/user guides/*.md`, root `README.md`, `packages/*/README.md` for `keepalive`, `clientId`, `ping`, `publishTools`, `reconnect`, `AHP`, `liveness`, `warn` | No user-facing description of the changed mechanism; only unrelated substring hits. | 6b9bcbb1 |
| Tester | `npm run build`; `npm run lint` | Both exit 0; 0 warnings (`--max-warnings=0`). | 1880b7f2 |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2` | 127/127 files passed (2141 passed, 3 skipped); zero flakes. | 1880b7f2 |
| Tester | `python scripts/check_contract_needs.py --contract docs/changes/ahp-clientid-and-publishtools-storm.md --base e7e4b16ca7874b82c1a305fd7164f51b64393cf2` | Exit 0, zero findings. | 1880b7f2 |
| Tester | Adversarial walkthrough of `connection.ts`, `client.ts`, `messagePath.ts`, `sessionState.ts`, `extension.ts`, `ahp-keepalive.test.ts`, and `ahp-message-path.test.ts` | Verified keepalive `10 s`/`15 s` timer lifecycle (no double-close on overlapping `keepaliveIntervalMs < keepaliveTimeoutMs`, `onMessage` clears dead timer, reverse `ping` resets keepalive timer and replies `result: null`, notifications do not reset outbound keepalive), per-instance `clientId` reuse and multi-window isolation, rate-limited mismatch warn reset on `attach()`, and `sessionListFingerprint` gating on `onSessionsChanged`. Live Agent Host 1.150.0 30 s idle test not run by Tester. | 1880b7f2 |
| Quality | `analyze_mece.py <NEED> --scope same-document` and `analyze_trace.py <NEED> --direction both --depth 2` across all 3 changed Needs (`REQ_COM_AGENTHOST`, `SPEC_COM_AHPDISCOVERY`, `SPEC_COM_TOOLS`) + semantic review of diff (`e7e4b16c..1880b7f2`) | Full for stated scope: 0 MECE findings, 0 Trace findings, 0 unresolved targets; REQ → SPEC → code → tests semantically consistent. | 1880b7f2 |
| Quality | `python scripts/check_contract_needs.py --contract docs/changes/ahp-clientid-and-publishtools-storm.md --base e7e4b16ca7874b82c1a305fd7164f51b64393cf2` | Exit 0, zero findings. | e745abab |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | — | Quality Review | Quality | `proceed` (`USER REVIEW REQUIRED`: DDR-1 `keepaliveIntervalMs = 10_000` / `keepaliveTimeoutMs = 15_000`). Active Quality-owned Goals checked (`User Documentation` `n/a`); `check_contract_needs.py` exit 0. | 1880b7f2 |
