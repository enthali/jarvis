# Change Contract: outlook-com-persistent-worker

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew1<br>
**Current blocker:** none<br>
**Created:** 2026-12-17<br>
- **Operation Mode**: **autonomous** — every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-17 | 11:42 | Project Manager | Architect | User approved Contract release (autonomous mode) at 11:42 CET; handing off for Product Specification. |
| 2026-12-17 | 11:55 | Architect | Admin | Specified the worker as new REQ_OLK_WORKER / SPEC_OLK_WORKER and reworded the per-call process clauses of the mail read, write and attachment Needs; categories and tasks stay per call. |
| 2026-12-17 | 11:48 | Admin | Technical Writer | Infrastructure impact: none (worker is in the bundled `ComRunner.ts`; no new file, setting, package, ignore rule or workflow change); documentation impact next. |
| 2026-12-17 | 11:52 | Technical Writer | Developer | Documentation impact not applicable: guides and READMEs never mention per-call spawning and stay true; Developer should tell me if the worker changes first-call or timeout behavior users see. |
| 2026-12-17 | 12:03 | Developer | Tester | Implemented the worker (08e91515); timeouts unchanged (30 s attach, 60 s start, 60 s background), first call is a cold start, repeat calls are faster; AC-8 Outlook close/reopen not yet run live. |
| 2026-12-17 | 12:08 | Tester | Developer | Tested live (AC-8 repeat speed-up about 0.7 s per call; limits, faults, dispose fine); finding 1: after Outlook is killed the kept session returns empty data instead of re-attaching (`it.fails` test), finding 2: stale comment in `OutlookMailFacet.ts`. |
| 2026-12-17 | 12:20 | Developer | Tester | Fixed finding 1 (session helper treats an empty `Name` as lost, re-attaches) and finding 2 (comment) in 51923c63; `it.fails` is now `it`; full suite 1651 passed, lint clean; live re-check of the kill case not run by me. |
| 2026-12-17 | 12:12 | Tester | Quality | Re-ran kill case live: after Outlook is killed `listMessages` re-attaches (3.3 s) and the next call takes 0.8 s; background call rejects `unavailable`; 17 worker tests pass. Test design complete. |
| 2026-12-17 | 12:21 | Quality | Developer | Quality Review blocked at f73d7a0b: code, specs, tests, build, 1651 tests, docs, 7 VSIXs and an independent live run pass; two gate findings (new Needs still `approved`, Implementation section unfilled). Your 13:10 handover time is later than the real clock; correct it when you touch the row. |
| 2026-12-17 | 12:30 | Developer | Quality | Set REQ_OLK_WORKER and SPEC_OLK_WORKER to implemented, filled Implementation and Unit Verification, fixed the 12:03 handover time. |
| 2026-12-17 | 12:56 | Quality | Project Manager | Quality Review `proceed` at 30703cd6; User accepted the outcome; ready for integration and closure. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved splitting K121 and preparing Slice A (`outlook-com-persistent-worker`, K129) on `Crew1` on 2026-12-17 at 11:32 CET.

### Goal

Replace per-call PowerShell process spawning in `packages/pim-outlook-com` (`ComRunner`, K129) with a long-lived, restartable PowerShell JSON-Lines worker holding a shared Outlook COM session so repeated Outlook COM operations (mail, categories, tasks, and background actor-mail status polling) avoid cold PowerShell + COM startup overhead on every call without changing `JarvisPimApi` v2.

### Value

- Eliminates the repeated PowerShell + COM attach cold-start latency (~hundreds of ms to seconds per call) across all `Jarvis PIM Outlook COM` operations, noticeably accelerating multi-step mail workflows and preparing the ground for bulk operations (K130).
- Keeps all transport complexity strictly internal to `packages/pim-outlook-com` — zero breaking changes to `JarvisPimApi` v2, `packages/pim`, or any tool schema.
- Preserves reliability and safety: strictly serialized COM access (STA-safe), clean attach-only vs. start-if-missing policy separation, automatic recovery after worker crash/timeout/Outlook restart, and clean shutdown on extension deactivation or idle timeout.

### Scope

- **Persistent JSON-Lines PowerShell worker (`packages/pim-outlook-com`):**
  - Replace or upgrade `ComRunner` with a long-lived child PowerShell worker communicating over stdin/stdout JSON Lines (one serialized request at a time, correlated by request ID, never mixing stderr/logs into the JSON-Lines protocol).
  - Pass all operation parameters strictly as JSON data over stdin (never interpolated into PowerShell source).
  - Preserve the existing startup policy split: **attach-only** (`GetActiveObject`) for silent background tree-indicator polling (`getScopeStatus`), and **start-if-missing** (`New-Object -ComObject Outlook.Application`) for active tool/provider calls, with per-operation timeouts preserved (60 s background, 30 s attach, 60 s start).
  - Handle worker faults deterministically: on timeout, broken pipe, malformed response, or COM/RPC disconnect (e.g. Outlook closed/restarted), terminate the stale worker process cleanly, surface the existing typed `PimError` (`timeout` / `unavailable`), and transparently spawn a fresh worker on the next request.
  - Dispose and terminate the worker cleanly on `deactivate()` / extension dispose (and optional idle shutdown if specified by Architect) so no orphan `powershell.exe` process remains.
- **Provider adoption inside `packages/pim-outlook-com`:** Route `OutlookMailFacet`, `OutlookActorMail`, and (where beneficial/clean) `OutlookCategoryProvider` / `OutlookTaskProvider` through the persistent worker while keeping all existing behavior, S/MIME pre-checks, `UnRead` preservation, and error codes unchanged.
- **Scope boundary:** Strictly internal transport optimization inside `packages/pim-outlook-com`; no `JarvisPimApi` v2 changes, no new `jarvis_pim_mail` actions or tool-schema changes, no bulk operations (K130), no search/threads/Sent (K131), no `onDidChange` (K133). Live Outlook checks must keep real mailbox/account/folder/subject names out of Contract evidence and OSS docs.
- **Affected areas:** Product specifications/Needs (`SPEC_OLK_*`, `REQ_OLK_*` as affected), `packages/pim-outlook-com`, automated unit/system tests (including crash/timeout/restart, serialization, and disposal tests), live redacted `hw-outlook-com` benchmark/verification, and user-facing docs only if process-model notes mention per-call spawning.

### Observable Outcome

- `packages/pim-outlook-com` serves sequential Outlook COM calls over a single persistent PowerShell JSON-Lines worker (reusing the process and COM session across calls), cleanly separates attach-only background polling from start-if-missing active calls, recovers automatically after worker crash/timeout/Outlook restart, and terminates the worker cleanly on deactivation.
- All existing Outlook COM mail, attachment, category, task, and actor-mail-indicator behaviors remain unchanged and pass unit, requirement-level, and redacted live `hw-outlook-com` verification.
- Zero-warning lint (`npm run lint` — 0 errors and 0 warnings), strict Sphinx/Needs build (`docs/build.ps1 -Clean`), and clean VSIX packaging pass.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; approved 2026-12-17 11:42 CET | approved |
| Version control | yes | Project Manager | Local branch `feature/outlook-com-persistent-worker`; squash-integrated into `development` at `27182e54`; the branch is retained | merged 27182e54 |
| Product specification | yes | Architect | Changed specification artifacts are linked and checked | complete |
| Infrastructure impact | yes | Admin | Affected infrastructure artifacts are updated, or none is affected; workflow, CI and packaging impacts are confirmed against the infrastructure, not inferred from a Needs-only impact query | complete |
| Documentation impact | yes | Technical Writer | Affected user-facing documents are updated | not applicable: no user-facing document describes the process model |
| Implementation and unit verification | yes | Developer | Changed code and passing unit tests are recorded | complete: code 08e91515 (ComWorker in ComRunner.ts, facet/scope status/provider share one worker, disposed on deactivate); full suite 1646 passed, lint 0 warnings; live probe on hw-outlook-com: unicode input round-trips, repeat accounts call 102 ms to 15 ms, error codes map, worker usable after a failed script (AC-8 close/reopen left to Tester) |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | done: tests and live runs in Test Design; findings 1 and 2 fixed (51923c63), kill case re-run live: list re-attaches in 3.3 s, background after kill rejects unavailable |
| Quality review and test execution | yes | Quality | Current judgment is `proceed` and `Open Findings` is `None` | proceed |
| User validation | yes | User | Observable outcome is accepted or changes are requested | accepted |
| Closure | yes | Project Manager | Final outcome, integration commit `27182e54`, and contract statistics (`.syspilot/stats/outlook-com-persistent-worker-stat.md`) are recorded | closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `outlook-com-persistent-worker` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@CrewN` acquires `main` only during Release `Publication`). Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew1` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `outlook-com-persistent-worker`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew1` and all `Current responsibility` writes on `feature/outlook-com-persistent-worker` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew1` is verified clean (`git -C Crew1 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `outlook-com-persistent-worker`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew1` clean-tree + detach verification onto `development` before releasing `development` and `Crew1` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | Acquire for `outlook-com-persistent-worker` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `outlook-com-persistent-worker`) and release immediately after the run — always before handoff, `User Validation`, or integration. |
| `hw-win-sandbox` (Windows Sandbox VM) | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change |
| `hw-edh` (shared-profile Extension Development Host) | not applicable: worker transport, lifecycle, crash/restart recovery, and live COM verification run via unit/system tests and `hw-outlook-com` | not applicable: worker transport, lifecycle, crash/restart recovery, and live COM verification run via unit/system tests and `hw-outlook-com` |

## Product Specification

**Status:** complete

### Affected Artifacts

Built with the project's impact skill. Record the query and give every reported ID one row with its disposition; add by hand the artifacts the query cannot report, such as new ones. The query output is a candidate list, not a complete scope.

Impact query: `get_need_links.py SPEC_OLK_MAILREAD` and `REQ_OLK_MAILREAD`; both directions; depth 2.

| Artifact | Change | Rationale |
|---|---|---|
| REQ_OLK_WORKER | added | Persistent worker: lazy start, one request at a time, data-only input, session reuse with attach-only vs start policy, limits, one fault rule, idle exit, dispose. `approved` |
| SPEC_OLK_WORKER | added | Design: `ComWorker` in `ComRunner.ts`, JSON-Lines protocol, session helper, queue, fault and lifetime rules, 8 ACs. `approved` |
| REQ_OLK_MAILREAD | modified | AC-10 (data, not env var) and AC-11 (worker, not one process per call); link to REQ_OLK_WORKER |
| REQ_OLK_MAILWRITE | modified | AC-9 refers to the worker |
| REQ_OLK_MAILATTACHMENT | modified | AC-5 refers to the worker |
| SPEC_OLK_MAILREAD | modified | Execution bullets rewritten (worker, request input, session helper); K121 deferral removed; link to SPEC_OLK_WORKER |
| SPEC_OLK_ACTORMAIL | modified | Runs `READ_SCRIPT` in the worker, attach-only for `background: true` |
| SPEC_OLK_MAILWRITE | modified | Input travels in the request input, not `env.JARVIS_PIM_INPUT` |
| SPEC_OLK_MAILATTACHMENT | modified | Same wording change |
| REQ_ACTOR_MAIL, SPEC_ACTOR_MAIL | no change | Behavior, 60 s read and 50 s lookup budget unchanged |
| REQ_OLK_ENABLE, SPEC_OLK_SETTINGS, SPEC_MOD_PIM_OLK_PKG | no change | Provider disposal on `jarvis.outlook.enabled=false` is covered by REQ_OLK_WORKER AC-6 |
| REQ_OLK_COMBRIDGE, REQ_OLK_TASKPROVIDER, SPEC_OLK_COMBRIDGE, SPEC_OLK_TASKPROVIDER, REQ_OLK_CATENABLE, REQ_OLK_TASKENABLE | no change | Categories and tasks keep one process per call: their scripts interpolate values and they are rare calls; moving them is optional later |
| REQ_PIM_*, SPEC_PIM_*, REQ_CFG_GROUPS, REQ_ENG_TOOLNS, MOD_PIM, US_PIM_MAILREAD, US_PIM_MAILWRITE, US_PIM_MAILATTACHMENT, US_ACTOR_MAIL, US_PIM_CATEGORIES, US_PIM_TASKS, US_PIM_PROVIDER_API, AC_PIM_MAILREAD_JOURNEY | no change | `JarvisPimApi` v2, tool schema and user outcomes are unchanged; no story or journey changes |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| Idle exit after 60 s (`IDLE_MS`) | A held COM reference keeps a closed Outlook process running, so the worker must release it; the 2-minute background poll then respawns the worker, so the gain is for multi-step workflows. Reversible constant |
| One fault rule: kill worker, fail the sent request, never resend, next request gets a new worker | Keeps writes from repeating and removes per-fault special cases |
| Timeout counts from the write to the worker, not from queueing | A queued call must not time out for the work of the one before it |
| Categories and tasks stay per call (KISS) | Scope allowed "where clean"; their scripts interpolate values and moving them needs a rewrite for little gain |
| No story or acceptance-journey change | No new user outcome; latency and no-orphan-process are carried by REQ/SPEC ACs. Tester derives the live benchmark from SPEC_OLK_WORKER AC-8 |
| Checks | Strict Sphinx build (`-W --keep-going -E`) clean; three spec vitest files pass (24 tests); revised Needs stay `implemented`, new Needs `approved` |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| Build and packaging (`packages/pim-outlook-com/build.js`, `.vscodeignore`, `release.yml`) | None: the worker lives in the existing `src/ComRunner.ts`, which `build.js` bundles from `src/extension.ts` into `out/extension.js`; no new file, dependency, package or build step | No action. The worker script is passed as `-EncodedCommand`, so no `.ps1` asset needs packaging |
| `.gitignore`, provisioning, settings, CI | None: no new tracked path, no new setting (`IDLE_MS` and the timeouts are constants), no workflow change | No action. `git diff 54170eca 6eb56bf7 --stat -- .github .gitignore packages` is empty |
| Test tooling | None: tests use the existing vitest setup | Developer verifies with `npx vitest run` and `npm run lint`; Tester's live benchmark needs `hw-outlook-com`, acquired per the Contract's Resources |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Worker protocol and faults | One persistent PowerShell worker (`ComWorker`) with JSON lines, one request on the wire, FIFO queue; any fault, timeout or `unavailable` kills it and the next request respawns | Respawn only on process exit | Matches SPEC_OLK_WORKER; a sent request is never resent; a closed Outlook costs one spawn per poll, as before |
| Lost session | Session helper re-attaches when the kept object throws or its `Name` is empty | Check only for a throw | Live kill case returned empty data without a throw (finding 1) |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/pim-outlook-com/src/*.ts` | ComWorker, WORKER_SCRIPT, shared by facet, scope status and provider; disposed on deactivate | `npx vitest run --testTimeout=60000 --maxWorkers=2` @ 51923c63: 1651 passed; `npm run lint`: 0 warnings |
| `src/tests/fakeComWorker.ts`, `outlook-com-worker.test.ts`, adapted mail tests | Fake worker protocol and AC tests | same run |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Queue wait not counted, stdin write failure, stderr never passed on, unknown worker code; session check on empty `Name` (`it.fails`, finding 1) | system | REQ_OLK_WORKER AC-2, AC-3, AC-4, AC-5 | `src/tests/outlook-com-worker-requirements.test.ts` |
| Live worker run (real PowerShell, hostile unicode input, scope isolation, big output, fault and dispose, timeout then new worker, no process left) | validation | REQ_OLK_WORKER AC-1 to AC-6 | `hw-outlook-com` run, temporary harness, not committed |
| Live AC-8: repeat `listMessages` vs cold worker; Outlook quit and killed mid-session; background call with Outlook closed | validation | REQ_OLK_WORKER AC-3, SPEC_OLK_WORKER AC-8 | `hw-outlook-com` run, temporary harness, not committed |

**Live results (hw-outlook-com):** cold `listMessages` 1.7-1.9 s, repeat calls 1.0-1.2 s (about 0.7 s saved per call). A script that writes to the host (`Write-Host`) or calls `exit` kills the worker and rejects with `unavailable`; the next request works. A script error without marker rejects with `unavailable`, a `PIM:staleRef` marker keeps the worker. 3 MB output and unicode round-trip. A 40 s script rejected with `timeout` at 30.3 s and the queued request ran on a new worker. No worker `powershell.exe` left after dispose. `Quit()` while the worker holds the session did not end the Outlook process (the held reference keeps it, as the Contract states).

**Finding 1 (Developer):** after Outlook was killed while the worker held the session, the kept object does not throw: `$ol.Name` and `Session.Stores.Count` return empty/0 for a few seconds, so `listMessages` returned `[]` in 0.3 s (no error, no restart) and the session was not re-established; COM then relaunched Outlook by itself. This breaks `REQ_OLK_WORKER` AC-3 (re-established before the request runs) and `SPEC_OLK_WORKER` AC-8 (succeed or reject `unavailable`) by returning wrong empty data. Suggested fix: the session helper also treats an empty `Name` as a lost session. Test: `it.fails` in the requirements file.

**Finding 2 (Developer, minor):** the comment at `OutlookMailFacet.ts` line 272 still says "JSON in JARVIS_PIM_INPUT"; input now arrives as `$in`.

## Documentation Impact

**Status:** not applicable

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/pim.md`, `packages/pim/README.md`, `packages/pim-outlook-com/README.md`, `README.md` | None: no user-facing text mentions per-call process spawning; "a tool call starts Outlook, indicator polling does not" and the 30 s / first-call timing stay true | Searched guides and READMEs for per-call/process/cold-start wording: no hit. Re-check timing wording after Developer if the benchmark changes it |

## Quality Review

**Status:** proceed

**Current judgment:** `proceed` at `30703cd6`. The worker, its wiring, the two new Needs and the tests agree; build, lint, 1651 tests, strict docs build, seven VSIXs and an independent live run pass at `f73d7a0b`, and the Needs gate and the Implementation section are now complete. Since `f73d7a0b` only the Contract and the two Need statuses changed (no code or test).

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE, same-document | `REQ_OLK_WORKER`, `SPEC_OLK_WORKER`, `REQ_OLK_MAILREAD`, `SPEC_OLK_ACTORMAIL` (8 and 9 peers in `req_olk.rst` and `spec_olk.rst`) | `analyze_mece.py <ID> --scope same-document` on the built Needs of the fresh clone at `f73d7a0b`; the worker ACs read against the changed read, write, attachment and actor-mail ACs | No script findings; no overlap or contradiction: timeouts (30/60/60 s), attach-only versus start, one process per call for categories and tasks agree across REQ and SPEC | Script output is structural; semantic reading covered the worker and the modified peers only |
| Trace, both directions, depth 2 | `REQ_OLK_WORKER`, `SPEC_OLK_WORKER` | `analyze_trace.py <ID> --direction both --depth 2`; no unresolved targets; neighbours read: `US_PIM_MAILREAD`, `REQ_ACTOR_MAIL`, `SPEC_OLK_SETTINGS`, `SPEC_MOD_PIM_OLK_PKG` (disposal on `jarvis.outlook.enabled=false`) | No script findings; the remaining `per-call` statements in `spec_olk.rst` describe the category and task providers, which stay per call | Link semantics read for the changed Needs only |
| Needs gate | `scripts\check_contract_needs.py --base 6dedb89f^` on the committed head `f73d7a0b`, rerun at `30703cd6` | Exit 1 at `f73d7a0b` (both Needs `approved`); exit 0 at `30703cd6` | None (finding 1 resolved) | none |
| Code and spec review | `ComRunner.ts` (`ComWorker`, `WORKER_SCRIPT`), `OutlookProvider.ts`, `extension.ts`, `OutlookActorMail.ts`, `OutlookMailFacet.ts` wiring | Diff against `6dedb89f^` read line by line against `SPEC_OLK_WORKER`: one request on the wire, timer starts at the write, one fault rule, never resent, idle exit, dispose on provider stop and `deactivate`, input as data, no `ATTACH_SNIPPET` or `execPowershell` left for mail; categories and tasks keep their own `execFile` | None | Observations, not findings: requests now queue behind a slow request (a tool call can wait behind a 60 s background read) as the spec decides; the empty-`Name` unit test matches script text, the live kill case covers the behavior |
| Test review | `outlook-com-worker.test.ts` (Developer), `outlook-com-worker-requirements.test.ts` and `fakeComWorker.ts` | Both suites exercise the real `ComWorker` against a fake process: queue order, limits, faults, no resend, idle, dispose, unknown codes, stderr never passed on | None | none |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `outlook-com-persistent-worker`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew1` and `outlook-com-persistent-worker`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds every VSIX that `.github/workflows/release.yml` packages from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package directory packaged in `.github/workflows/release.yml`; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Fresh clone of `f73d7a0b` (two token-free npmrc files, proxy variables unset for npm): `npm ci`, `npm run compile:packages`, `npm run lint` | as in the Contract | pass, lint 0 warnings |
| Seven VSIXs (`core`, `pim`, `pim-outlook-com`, `recorder`, `mcp`, `flow`, `kanban`) | `vsce package --no-dependencies --pre-release` per package after `node packages/core/build.js --minify` | pass, 7 packages built |
| Full suite | `npx vitest run --testTimeout=60000 --maxWorkers=2` @ `f73d7a0b` | pass: 106 files, 1651 passed, 3 skipped |
| Strict documentation build | `python -m sphinx -b html docs docs/_build/html -W --keep-going -E` @ `f73d7a0b`, run alone with the proxy set | pass |
| Live worker run on `hw-outlook-com` (acquired, released before handoff), temporary harness not committed, no mail content printed | real `ComWorker` and `OutlookMailFacet` from the compiled clone | pass: cold 0.91 s, repeat calls 0.26-0.29 s; `listMessages` 1.21 s then 0.85 s; unicode, quotes, backslash and line break round-trip; `PIM:notFound` keeps the worker; a plain script error rejects `unavailable` and the next request runs on a new worker; three queued requests answer in order; worker exits after 66 s idle and the next request starts a new one; dispose rejects the request on the wire and the queued one with `unavailable` and no worker process remains. Not run by Quality: Outlook killed or closed mid-session and background with Outlook closed (Tester ran both live, finding 1 fixed in `51923c63`) |

When `Quality@Crew1` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/outlook-com-persistent-worker`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test caused by the change, unconfirmed against the original branch base, or preventing verification of its changed behavior (see `Test Execution`; confirmed inherited baseline failures that do not mask verification are recorded there and referred to `Project Manager@` for disposition). For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

None

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After `Quality@Crew1` records `proceed`, `Quality@Crew1` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User executes the validation procedures and communicates the decision directly to `Quality@Crew1`, who records it here. If the User accepts, `Quality@Crew1` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew1` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| Presented the observable outcome (shared worker session: repeat Outlook mail calls about 0.3 s after a 0.9 s cold start; re-attach after Outlook is killed; timeouts unchanged); independent live run and Tester live run as evidence | User accepted without remarks | 2026-12-17 |

**Decision:** accepted

## Closure

**Status:** closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `outlook-com-persistent-worker`, and integrates `feature/outlook-com-persistent-worker`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/outlook-com-persistent-worker` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew1` to merge `development` into `feature/outlook-com-persistent-worker`, re-run affected tests, and perform a `Quality@Crew1` delta-check, then squash-merge `feature/outlook-com-persistent-worker` into `development`.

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

**Final outcome:** Quality `proceed` at `30703cd6`, User accepted the outcome (2026-12-17); squash-integrated into `development` at `27182e54` (feature branch `feature/outlook-com-persistent-worker` retained); contract statistics recorded at `.syspilot/stats/outlook-com-persistent-worker-stat.md`.
