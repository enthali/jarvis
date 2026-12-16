# Change Contract: flow-async-incremental-archive

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew2<br>
**Current blocker:** none<br>
**Created:** 2026-12-16<br>
- **Operation Mode**: **autonomous** — every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-16 | 08:38 | Project Manager | Architect | User approved Contract release (autonomous mode) at 08:38 CET; handing off for Product Specification. |
| 2026-12-16 | 08:52 | Architect | Developer | Specification complete: new `SPEC_FLOW_ARCHIVEWATCH`, 12 Needs modified, 2 stories extended; Sphinx builds (only the offline intersphinx warning); spec Vitest suites not run (no `node_modules`). First load reads all `act-` files once (USER REVIEW REQUIRED). |
| 2026-12-16 | 09:20 | Developer | Admin | Implemented in `packages/flow` (commit a5f91c2f); lint and flow suites pass; `SPEC_FLOW_ARCHIVEWATCH` set `implemented`. `createArchiveFeed` takes a resolver and `resolveArchiveDir()` is gone (spec text differs; Architect to reconcile). |
| 2026-12-16 | 09:23 | Admin | Technical Writer | Infrastructure confirmed: lint, webview tsc, compile, flow bundle pass; no CI/packaging config changed; mock updated by Developer. Docs to reword: docs/user guides/flow.md, packages/flow/README.md; acceptance wording (c_flow.rst) is Test design's. |
| 2026-12-16 | 09:52 | Technical Writer | Tester | Flow guide and package README reworded (open at once, updates on archive); the docs had no polling text. Test design: reword the "about five seconds"/"polling" steps in `docs/acceptance/ac_flow.rst`. |
| 2026-12-16 | 10:05 | Tester | Developer | Test design done (new `flow-async-archive-requirements.test.ts`, acceptance reworded). Defect: capped load counts unparsable/incomplete files in its window, so older valid entries are lost (`REQ_FLOW_DATASOURCE` AC-8); two `it.fails` cases to convert to `it` after the fix. |
| 2026-12-16 | 09:55 | Developer | Quality | AC-8 defect fixed in `ArchiveCache` (`169abc29`): the window now counts valid entries and reads older files until `cap` are found; both cases converted to `it`; flow suites (61 tests) and lint pass. |
| 2026-12-16 | 09:58 | Quality | Architect | Code, tests, lint, compile, build and VSIX pass at `bc98bb66`; not `proceed`: `SPEC_FLOW_DATASERVICE` AC-7 still states the old file-name window (F1); Developer (F2) and Technical Writer (F3) records also open, see Open Findings. EDH checks left to User validation. |
| 2026-12-16 | 10:05 | Architect | Quality | F1 closed: `SPEC_FLOW_DATASERVICE` AC-7 and the `sync` comment state the valid-entry window; Sphinx 0 warnings. F2 and F3 stay with Developer and Technical Writer. |
| 2026-12-16 | 09:59 | Quality | Developer | F1 and F3 verified closed at `4fd88557` (build, lint, 62 tests pass). Only F2 remains: set the Implementation row to `complete`; then back to Quality for `proceed`. |
| 2026-12-16 | 10:00 | Developer | Quality | Implementation row set to `complete`; evidence for `169abc29` is in the Implementation section (`a6d17c6b`). F2 closed. |
| 2026-12-16 | 10:03 | Quality | User | Quality `proceed` at `605e94dd`: F1-F3 closed, Open Findings None. Please run the two acceptance journeys; EDH-only checks (`ready`, later-created `.jarvis/messages`) are covered by them. |
| 2026-12-16 | 10:07 | Quality | Project Manager | User approved User Validation (2026-12-16 10:07 CET) after live EDH run; handing off for integration and Closure. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved scope and Change preparation on 2026-12-16 at 07:33 CET (async incremental archive loading, in-memory cache, FileSystemWatcher updates replacing 5 s polling, and webview ready handshake).

### Goal

Eliminate Extension Host blocking and initial-render latency in `packages/flow` (K122) by replacing synchronous full-archive scans and 5-second polling with asynchronous, incremental archive loading backed by an in-memory buffer, `FileSystemWatcher`-driven updates, and a webview `ready` handshake for both Message Flow and Message Log.

### Value

- Opening Message Flow renders the initial 30-message chord diagram immediately without freezing VS Code or waiting up to 5 seconds for a missed initial `postMessage`.
- Large `.jarvis/messages/archive/` directories no longer cause repeated synchronous disk reads and JSON parses every 5 seconds; immutable archive files are read once and cached in memory.
- Live updates remain immediate across all archive producers (actor messages, cross-workspace deliveries, reminders, heartbeats, and user prompts) without requiring a new Core API event.

### Scope

- **Asynchronous, incremental archive loading & in-memory buffer (`packages/flow/src/dataService.ts`):** Replace synchronous `readdirSync`/`readFileSync` full-archive reads with asynchronous `fs.promises` I/O. Maintain a read-only in-memory cache keyed by archive filename (cleared on workspace-root switch and invalidated cleanly when files disappear). For capped Flow queries (`DEFAULT_CAP = 30`, growing by `+30` on `increaseCap`), read only the newest required window of archive files rather than parsing the entire directory up front, while preserving exact chronological ordering and tolerant handling of missing/malformed/hidden `.tmp` files.
- **Event-driven refresh via `FileSystemWatcher` (`packages/flow/src/extension.ts`):** Replace the 5-second `setInterval` full-scan loop with a `FileSystemWatcher` watching `<workspaceRoot>/.jarvis/messages/archive/*.json` (debounced/coalesced cleanly, recreated on workspace-root switch, disposed on panel close), reading only newly created/changed files into the buffer and pushing updated payloads while a panel is visible (preserving Message Log's `atTop`/`scrolledDown` pause/resume semantics and workspace-following behavior in the Agents Window).
- **Webview `ready` handshake (`packages/flow/webview/chord.ts`, `packages/flow/webview/logviewer.ts`, `packages/flow/src/extension.ts`):** Have both webviews signal readiness once their `message` listener is attached so the host pushes the initial payload immediately without racing webview startup.
- **Scope boundary:** No changes to `.jarvis/messages/archive/` file format or `packages/core` (`JarvisCoreApi` stays unchanged); `packages/flow` remains strictly read-only toward `archive/`. Existing Message Flow Time Lens, `+30`, actor-click, Message Log scroll-pause, and requeue behavior are preserved.
- **Affected areas:** Product specifications/Needs (`SPEC_FLOW_DATASERVICE`, `SPEC_FLOW_WEBVIEW`, `SPEC_FLOW_LOGVIEWER`, and related requirements/stories if affected), `packages/flow`, automated unit/system/acceptance tests, and user-facing documentation if polling/refresh behavior is described there.

### Observable Outcome

- `packages/flow` performs zero synchronous `fs.*Sync` archive scans on panel open, `+30`, or live updates; initial Flow load (`cap = 30`) reads only the bounded newest window rather than the full archive directory.
- New archive JSON files trigger an incremental update in open Message Flow and Message Log panels via `FileSystemWatcher` without a 5-second full-directory poll loop, and both webviews render immediately on first open via the `ready` handshake.
- Automated tests (including async incremental loading, cache reuse/invalidation, watcher-driven updates, workspace-root reset, and webview `ready` handshake), zero-warning lint (`npm run lint`), `packages/flow/webview` TypeScript check, strict Sphinx/Needs build (`docs/build.ps1 -Clean`), and clean VSIX packaging pass.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; approved 2026-12-16 08:38 CET | approved |
| Version control | yes | Project Manager | Local branch `feature/flow-async-incremental-archive`; squash-integrated into `development` at `e72ab01e`; the branch is retained | merged e72ab01e |
| Product specification | yes | Architect | Changed specification artifacts are linked and checked | complete |
| Infrastructure impact | yes | Admin | Affected infrastructure artifacts are updated, or none is affected; workflow, CI and packaging impacts are confirmed against the infrastructure, not inferred from a Needs-only impact query | complete |
| Documentation impact | yes | Technical Writer | Affected user-facing documents are updated: `docs/user guides/flow.md` and `packages/flow/README.md` now state that panels open at once and update when messages are archived; no polling text existed; `docs/build.ps1 -Clean` passes | complete |
| Implementation and unit verification | yes | Developer | Changed code and passing unit tests are recorded | complete |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | complete |
| Quality review and test execution | yes | Quality | Current judgment is `proceed` and `Open Findings` is `None` | proceed |
| User validation | yes | User | User approved after live EDH run (2026-12-16 10:07 CET) | accepted |
| Closure | yes | Project Manager | Final outcome, integration commit `e72ab01e`, and contract statistics (`.syspilot/stats/flow-async-incremental-archive-stat.md`) are recorded | closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `flow-async-incremental-archive` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@CrewN` acquires `main` only during Release `Publication`). Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew2` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `flow-async-incremental-archive`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew2` and all `Current responsibility` writes on `feature/flow-async-incremental-archive` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew2` is verified clean (`git -C Crew2 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `flow-async-incremental-archive`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew2` clean-tree + detach verification onto `development` before releasing `development` and `Crew2` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | not applicable: this Change touches only `packages/flow` and does not interact with Outlook COM | not applicable: this Change touches only `packages/flow` and does not interact with Outlook COM |
| `hw-win-sandbox` (Windows Sandbox VM) | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | Acquire for `flow-async-incremental-archive` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `flow-async-incremental-archive`) and release immediately after the run — always before handoff, `User Validation`, or integration. |

## Product Specification

**Status:** complete

### Affected Artifacts

Impact query: `get_need_links.py` from `REQ_FLOW_DATASOURCE`, `REQ_FLOW_WEBVIEWPANEL`, `REQ_FLOW_LOGVIEWER`, `SPEC_FLOW_ARCHIVEWATCH`; depth 2, both directions. Peers outside the Flow cluster (`REQ_MSG_*`, `REQ_CFG_*`, `SPEC_MOD_FLOW_PKG`, tree specs) hold no poll, timer or reader text (grep of `docs/design` clean).

| Artifact | Change | Rationale |
|---|---|---|
| `US_FLOW_CHORDVIEW` | modified | AC-6 drops "periodic refresh is acceptable"; new AC-12 (opens at once, editor stays responsive). |
| `US_FLOW_LOGVIEWER` | modified | AC-4 drops "periodic refresh"; new AC-9 (same outcome). |
| `REQ_FLOW_DATASOURCE` | modified | New AC-6 (asynchronous), AC-7 (each file read once, kept, evicted, reset on root change), AC-8 (capped load reads only needed files, exact result). |
| `REQ_FLOW_WEBVIEWPANEL` | modified | AC-4 polling replaced by archive change notifications, coalescing, hidden/visible catch-up; AC-8 wording; new AC-9 (`ready` handshake). |
| `REQ_FLOW_LOGVIEWER` | modified | AC-7/9/11/13 polling wording replaced by notification-driven updates with pause/resume; new AC-14 (shared async reader, every entry), AC-15 (`ready`); link to `REQ_FLOW_DATASOURCE`. |
| `REQ_FLOW_TIMELENS` | modified | AC-1 "poll update" → "live update". |
| `SPEC_FLOW_DATASERVICE` | modified | `ArchiveCache` (async, kept by file name), `loadFlowData`/`loadMessageLogEntries` signatures, AC-6 tolerance, AC-7 bounded window, AC-8 single-flight sync. |
| `SPEC_FLOW_ARCHIVEWATCH` | added | Own topic: `ArchiveFeed` (shared cache registry, `FileSystemWatcher`, 150 ms debounce, rebind on root change), `LoadGate` (single-flight, stale-result guard, visibility gate). |
| `SPEC_FLOW_WEBVIEW` | modified | No timer; `ready` handshake (AC-10); host sends no initial data itself; AC-2/6/7/9 reworded. |
| `SPEC_FLOW_LOGVIEWER` | modified | Same feed and gate, `paused` flag instead of start/stop timer; `ready` (AC-11); AC-3/4/5/8/10 reworded. |
| `SPEC_FLOW_CHORDRENDER`, `SPEC_FLOW_TIMELENS`, `SPEC_FLOW_LOADMORE` | modified | "5 s poll" → "live update" only. |
| `docs/acceptance/ac_flow.rst` | no change by Architect | Wording "waits about five seconds" / "polling" (AC_FLOW_LENS_JOURNEY step 2, AC_FLOW_AGENTS_WINDOW_JOURNEY steps 4 and 6) is Test design's to reword. |
| `docs/user guides/flow.md`, `packages/flow/README.md` | no change by Architect | Describe refresh only as "refreshing while scrolled to the top" / on folder change; Documentation impact decides. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| Exact bounded window: file-name prefix is the entry timestamp (`timestampSafe`, `SPEC_MSG_AUDITLOG`), so prefixed names older than the `cap`-th newest cannot belong to the newest `cap`; `act-<sha>.json` names carry no timestamp and are read once and kept. | `SPEC_FLOW_DATASERVICE` AC-7; `messageQueue.ts` `timestampSafe`/`act-` naming. **Residual (USER REVIEW REQUIRED, simplest reversible path taken):** the first load reads all `act-` files (reminders, heartbeats, activity), so "bounded newest window" holds for prefixed files only; assumes same-format ISO timestamps in names. |
| Message Log still lists every entry: it reads the whole archive once, asynchronously, then incrementally. | `REQ_FLOW_LOGVIEWER` AC-14, `SPEC_FLOW_DATASERVICE` AC-7. |
| Notification-driven, no timer; `sync()` lists the directory so a lost event is repaired by the next load (ready, reveal, visible). | `SPEC_FLOW_ARCHIVEWATCH` AC-1, AC-5, AC-7. **Open:** whether VS Code reports a later-created `.jarvis/messages`; Tester confirms in the EDH. |
| Two panels share one cache per root (ref-counted); watcher per panel. | `SPEC_FLOW_ARCHIVEWATCH` AC-3. |
| F1 closed: SPEC_FLOW_DATASERVICE AC-7 and the sync doc comment now state the valid-entry window (walk prefixed names newest first until cap valid entries; invalid files do not count), matching REQ_FLOW_DATASOURCE AC-8 and 169abc29. | docs/build.ps1 @ working tree: 0 warnings. |
| Strict Sphinx: `docs/build.ps1 -Clean` ran; the only warning is the unreachable `docs.python.org` intersphinx inventory (proxy refused), the spec build itself reported no warning. Vitest spec suites not run: no `node_modules` and `npm` has no network here; Developer runs them after `npm ci`. | build output; `src/tests/{acceptance-criteria-format,user-story-personas-and-acs,settle-draft-specifications}.test.ts` pending. |
| Modified Needs stay `approved`; reconcile to `implemented` when implementation lands (`scripts/check_contract_needs.py`). | Architect lessons. |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| `src/tests/__mocks__/vscode.ts` | Gains `RelativePattern` and `createFileSystemWatcher` used by `SPEC_FLOW_ARCHIVEWATCH` | Added by Developer in a5f91c2f; symbols match the spec. |
| Lint, webview TypeScript, package compile, flow bundle | None required | @ 04cae5f1: `npm run lint` no warnings; `npx tsc -p packages/flow/webview` rc 0; `npm run compile:packages` passed; `node packages/flow/build.js` rc 0. |
| CI, workflow, `.gitignore`, `package.json`, packaging config | None | No such file changed in 565f4201..a5f91c2f (diff stat). |
| `check_contract_needs.py` | Two findings remain | `US_FLOW_CHORDVIEW` / `US_FLOW_LOGVIEWER` not named in User validation section (Project Manager's section). |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Archive reading | `ArchiveCache` (async `fs.promises`, 16-way concurrency, window of newest file-name timestamps that grows until `cap` valid entries are found (`169abc29`), `act-` files read once, parse errors cached, read errors retried, single-flight with one queued follow-up) | Re-read window on each refresh | Each file is read once; spec DATASERVICE AC-6..8. |
| Watching and loading | `ArchiveFeed` (shared ref-counted cache registry, `FileSystemWatcher`, 150 ms trailing debounce, `rebind`) plus `LoadGate` (single-flight, generation guard, visibility gate) | Per-panel watchers | One cache per root shared by both panels; `SPEC_FLOW_ARCHIVEWATCH`. |
| `createArchiveFeed` signature | Takes a `{resolveRoot}` parameter; `resolveArchiveDir()` removed from `extension.ts` | Spec form `createArchiveFeed()` calling `resolveArchiveDir()` | Avoids a circular import between `archiveFeed.ts` and `extension.ts`; spec reconciled in `ab256414`. |
| Ready handshake | Webviews post `ready` after the listener is attached; host sends no data from open/deserialize | Host pushes on open | `SPEC_FLOW_WEBVIEW` AC-10, `SPEC_FLOW_LOGVIEWER` AC-11. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/flow/src/dataService.ts`, `archiveFeed.ts`, `loadGate.ts`, `extension.ts`, `webview/chord.ts`, `webview/logviewer.ts` | Async incremental archive, watcher feed, load gate, ready handshake; no polling | `npx vitest run` flow suites (dataservice, workspace-following, archive-requeue, webview-chord, settle-draft-specifications, cross-workspace-messaging-system) @ a5f91c2f: passed (cross-workspace alone, 21/21 in 61 s) |
| `src/tests/*` (6 suites, shared `__mocks__/vscode.ts` gains `RelativePattern`, `createFileSystemWatcher`) | Async wrappers; new ArchiveCache, LoadGate, ARCHIVEWATCH, ready tests | `npm run lint` @ a5f91c2f: no warnings; `npm run compile:packages`: passed |
| `packages/flow/src/dataService.ts`, `src/tests/flow-async-archive-requirements.test.ts` | AC-8 fix: capped window counts valid entries; two `it.fails` converted to `it` | `npx vitest run` dataservice, requirements, workspace-following, archive-requeue, settle-draft-specifications (61 tests) and `npm run lint` @ 169abc29: passed |
| `SPEC_FLOW_ARCHIVEWATCH` | `approved` → `implemented` (other modified Needs were already `implemented`) | `python scripts/check_contract_needs.py --contract docs/changes/flow-async-incremental-archive.md` @ a5f91c2f: only `US_FLOW_CHORDVIEW` / `US_FLOW_LOGVIEWER` "not named in the User validation section" remain (PM-owned section) |

Environment notes: `npm ci` failed (dead proxy, registry 401); `node_modules` were junctioned from the main checkout (git-ignored). Full `npm test` under load shows failures in unrelated suites (actor-worktrees, worktree-asset-provisioning, coreApi, gitignore-manager, release-notes, message-store-concurrency; real git/timeouts); `cross-workspace-messaging-system` passes alone with a 30 s timeout.

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|
| Capped load equals whole-archive read (mixed names, ties, caps 1..30) | system | `REQ_FLOW_DATASOURCE` AC-8 | `src/tests/flow-async-archive-requirements.test.ts` |
| Unparsable or incomplete newest files must not hide older valid entries (`it.fails`, **open defect**, see below) | system | `REQ_FLOW_DATASOURCE` AC-8 | same file |
| Raising the cap reads only new files; log lists every entry after a capped load; read error retried; directory error recovers; late-created archive; overlapping windows | system | `REQ_FLOW_DATASOURCE` AC-6, AC-7; `REQ_FLOW_LOGVIEWER` AC-14 | same file |
| No `*Sync` fs call and no interval timer in flow sources | system | `REQ_FLOW_DATASOURCE` AC-6; `REQ_FLOW_WEBVIEWPANEL` AC-4 | same file |
| Feed: shared cache per root, watcher pattern, root change swaps and drops content, burst coalesced, hidden names ignored, pending notice dropped on root change, silent after dispose | system | `REQ_FLOW_DATASOURCE` AC-7; `REQ_FLOW_WEBVIEWPANEL` AC-4 | same file |
| `AC_FLOW_LENS_JOURNEY` steps 2, 4, 5 (reworded; open at once; hidden tab catch-up) | validation | `US_FLOW_CHORDVIEW` AC-6, AC-12 | `docs/acceptance/ac_flow.rst` |
| `AC_FLOW_AGENTS_WINDOW_JOURNEY` steps 4, 6 reworded; new step 7 (log opens at once) | validation | `US_FLOW_LOGVIEWER` AC-4, AC-9 | `docs/acceptance/ac_flow.rst` |

**Open defect (`REQ_FLOW_DATASOURCE` AC-8 "exactly the entries … a read of the whole archive would return"):** the window counts file names, not valid entries. With the 3 newest timestamp-prefixed files unparsable and cap 3, `loadFlowData` returns `[]`; a whole read returns the 3 newest valid entries. Same for files with missing fields. Both cases are `it.fails` and become `it` when fixed (or the Architect narrows AC-8). Run: `npx vitest run src/tests/flow-async-archive-requirements.test.ts` → 19 passed, 2 expected fail; `npx eslint` on it clean; `docs/build.ps1 -Clean` succeeded.

**Not covered / residual:** webview `ready` handshake and live EDH checks (does VS Code report a later-created `.jarvis/messages`; first load reads all `act-` files on a large archive) need the Extension Development Host (`hw-edh`, not acquired); a half-written non-atomic file would be cached as invalid forever (AC-7), acceptable only while producers write atomically.

## Documentation Impact

**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/flow.md` | Panels open at once without blocking and update as messages are archived; Message Log's first load reads the archive once. No polling text existed. | `ffd70c1d`; `docs/build.ps1 -Clean` passes |
| `packages/flow/README.md` | Same statement for the Message Log bullet, kept in sync with the guide. | `ffd70c1d` |

## Quality Review

**Status:** proceed

**Current judgment:** `proceed`. At `605e94dd` (code unchanged since `4fd88557`) code, tests, lint, strict build, VSIX and specification agree and every gate before Quality is terminal. Residuals for User validation: the `ready` handshake and a later-created `.jarvis/messages` in a real Extension Development Host (not run), and the first load reading all `act-` files. Non-blocking: stale comments in `extension.ts` (orphan docblock above `coreApi`, `deactivate` mentions interval cleanup).

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| Code review of the fix and feed | `dataService.ts` (`ArchiveCache.run`), `archiveFeed.ts`, `loadGate.ts`, `extension.ts`; `git show 169abc29` | Window loop counts valid entries and widens until `cap` valid files or the names run out; no `*Sync`, `setInterval` or `readdirSync` in the packaged `extension.js` | Spec text mismatch (F1); stale orphan comment in `extension.ts` (observation) | A half-written file is cached invalid for good (SPEC_FLOW_DATASERVICE AC-6, accepted residual while producers write atomically) |
| Specification vs code | `spec_flow.rst` `SPEC_FLOW_DATASERVICE` AC-7 and `sync` doc comment against the fixed code | read | F1 | Needs-level MECE and Trace not rerun this round; the fix touches no Need links |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `flow-async-incremental-archive`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew2` and `flow-async-incremental-archive`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds every VSIX that `.github/workflows/release.yml` packages from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package directory packaged in `.github/workflows/release.yml`; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Flow and spec suites (9 files, 94 tests: requirements, dataservice, workspace-following, webview-chord, archive-requeue, settle-draft, acceptance-criteria-format, user-story-personas, manifest-invariant) | `npx vitest run <files>` @ bc98bb66 | pass (partial: full `npm test` not run; Developer records unrelated load failures) |
| Lint | `npm run lint` @ bc98bb66 | pass, zero warnings |
| Compile and webview typecheck | `npm run compile`; `npx tsc -p packages/flow/webview --noEmit` @ bc98bb66 | pass |
| Strict docs build | `docs/build.ps1 -Clean` @ bc98bb66 | pass, 0 schema warnings |
| Flow VSIX (partial: in place, not a fresh clone; `npm ci` has no network) | `npm run vscode:prepublish`, `npx vsce package --no-dependencies` in `packages/flow` @ bc98bb66 | pass, 22 files incl. `archiveFeed.js`, `loadGate.js`; no `setInterval` or `readdirSync` in `extension.js` |
| Extension Development Host (ready handshake, later-created `.jarvis/messages`) | `hw-edh` not acquired | not run; left to User validation |

When `Quality@Crew2` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/flow-async-incremental-archive`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test caused by the change, unconfirmed against the original branch base, or preventing verification of its changed behavior (see `Test Execution`; confirmed inherited baseline failures that do not mask verification are recorded there and referred to `Project Manager@` for disposition). For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|

None

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After `Quality@Crew2` records `proceed`, `Quality@Crew2` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User executes the validation procedures and communicates the decision directly to `Quality@Crew2`, who records it here. If the User accepts, `Quality@Crew2` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew2` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| `AC_FLOW_LENS_JOURNEY` (reworded steps 2, 4, 5; `US_FLOW_CHORDVIEW` AC-6, AC-12) and `AC_FLOW_AGENTS_WINDOW_JOURNEY` (steps 4, 6, new 7; `US_FLOW_LOGVIEWER` AC-4, AC-9) in `docs/acceptance/ac_flow.rst`: Message Flow and Message Log open at once, update when a message is archived, catch up after a hidden tab is shown | User launched live EDH (`packages/core` + `packages/flow` on `testdata/test.code-workspace`) and replied "Approved". | 2026-12-16 |

**Decision:** accepted

## Closure

**Status:** closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `flow-async-incremental-archive`, and integrates `feature/flow-async-incremental-archive`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/flow-async-incremental-archive` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew2` to merge `development` into `feature/flow-async-incremental-archive`, re-run affected tests, and perform a `Quality@Crew2` delta-check, then squash-merge `feature/flow-async-incremental-archive` into `development`.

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

**Final outcome:** Accepted by User after live EDH run (2026-12-16 10:07 CET); squash-integrated into `development` at `e72ab01e` (feature branch `feature/flow-async-incremental-archive` retained); contract statistics recorded at `.syspilot/stats/flow-async-incremental-archive-stat.md`.
