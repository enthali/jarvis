# Change Contract: actor-session-reset-action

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
| 2026-12-16 | 13:32 | Project Manager | Architect | User approved Contract release (autonomous mode) at 13:32 CET; handing off for Product Specification. |
| 2026-12-16 | 13:45 | Architect | Developer | Spec delivered (US/REQ/SPEC_ACTOR_SESSIONRESET, binding/state/client specs modified); docs build and spec tests clean. Open: host error for unknown session; all-matching-sessions residual. |
| 2026-12-16 | 13:44 | Developer | Admin | Implemented; Needs at `implemented`. Host returns `null` for unknown sessions (no error). Client signatures take the address (see decisions). Not run: VSIX build (Quality packages). |
| 2026-12-16 | 13:46 | Admin | Technical Writer | Infrastructure confirmed: lint, compile, core VSIX packaging and 4 manifest/AHP suites pass; no CI/config change. User-facing change: Actor context menu command Delete Chat Session.... |
| 2026-12-16 | 14:05 | Technical Writer | Tester | Core guide and package README describe **Delete Chat Session...**; build passes. Acceptance steps for the action are Test design's. |
| 2026-12-16 | 14:10 | Tester | Quality | Test design complete: 21+2 system tests and one validation journey; 110 passed in 5 suites; docs build clean. No defects found. Not run: live EDH (`hw-edh`). |
| 2026-12-16 | 13:56 | Quality | User | Quality `proceed` at `8524da90`: MECE/Trace, code/spec review, 126 tests, lint (0 warnings), compile, strict docs build, and `packages/core` VSIX pass; Open Findings None. Ready for User Validation (`AC_ACTOR_SESSIONRESET_JOURNEY`, including live EDH and the all-matching-sessions residual). |
| 2026-12-16 | 14:01 | Quality | Project Manager | User approved User Validation (2026-12-16 14:01 CET) after live EDH run; `AC_ACTOR_SESSIONRESET_JOURNEY` set to `verified`; handing off for integration and Closure. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User proposed K123 via Research@Lab and approved Contract preparation on `Crew2` on 2026-12-16 at 13:28 CET.

### Goal

Add a context-menu action on Actor nodes in the Jarvis Actor Tree (K123) that cleanly deletes/resets the Actor's associated AHP chat session (closing any matching open chat editor tab, disposing the AHP session, and clearing the local session binding) so stuck sessions can be recovered directly from the Actor Tree without a detour through the Agents Window.

### Value

- Eliminates the manual workaround through the Agents Window when an Actor's AHP session gets stuck and cannot be revived.
- Leaves no orphaned read-only chat editor tab behind after disposing the session, and ensures the next click on the Actor cleanly starts a fresh session.

### Scope

- **AHP client `disposeSession` wrapper (`packages/core`):** Wrap the live-verified AHP RPC `disposeSession({ channel: sessionUri })` in `packages/core`'s AHP client and expose it for Actor session reset, handling missing/already-gone sessions and disconnected AHP states gracefully.
- **Actor Tree context-menu action (`packages/core`):** Contribute and register a context-menu command on Actor nodes in the Actor Tree to delete/reset the Actor's AHP session:
  1. Show a confirmation prompt before disposing (with clear wording, especially when the session is active/busy; cancel does nothing).
  2. Close any matching open chat editor tab(s) via `vscode.window.tabGroups` matching by `tab.input.uri` (`agent-host-<provider>:/<rawId>`, never by tab label).
  3. Call AHP `disposeSession({ channel: sessionUri })`.
  4. Proactively clear the local actor-session binding / state and refresh the Actor Tree (do not rely solely on `root/sessionRemoved`, which may not fire for an inactive session).
- **Scope boundary:** Deletes only the Actor's AHP chat session; never modifies or deletes the Actor's folder, `actor.yaml`, `context.md`, memory files, or queued messages. No changes to add-on packages (`pim`, `flow`, `kanban`, `recorder`, `mcp`).
- **Affected areas:** Product specifications/Needs (`US_ACTOR_TREE` / `REQ_ACTOR_TREE` / `SPEC_ACTOR_*` / AHP client specs as needed), `packages/core`, automated unit/system/acceptance tests, and user-facing documentation (`docs/user guides/core.md` / `packages/core/README.md`).

### Observable Outcome

- Right-clicking an Actor node in the Actor Tree offers the delete/reset session action; confirming closes matching open chat editor tab(s) by URI, disposes the AHP session via `disposeSession`, clears the local binding, and refreshes the Actor Tree; clicking the Actor afterward opens a fresh session.
- Cancelling the confirmation prompt leaves the session, tab, and binding untouched; invoking the action when an Actor has no session or AHP is disconnected fails/informs gracefully without erroring or touching Actor files.
- Automated tests (unit and requirement-level), zero-warning lint (`npm run lint` — 0 errors and 0 warnings), strict Sphinx/Needs build (`docs/build.ps1 -Clean`), and clean VSIX packaging pass.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; approved 2026-12-16 13:32 CET | approved |
| Version control | yes | Project Manager | Local branch `feature/actor-session-reset-action`; squash-integrated into `development` at `684b965a`; the branch is retained | merged 684b965a |
| Product specification | yes | Architect | Changed specification artifacts are linked and checked | complete |
| Infrastructure impact | yes | Admin | Affected infrastructure artifacts are updated, or none is affected; workflow, CI and packaging impacts are confirmed against the infrastructure, not inferred from a Needs-only impact query | complete |
| Documentation impact | yes | Technical Writer | Affected user-facing documents are updated: `docs/user guides/core.md`, `packages/core/README.md` | complete |
| Implementation and unit verification | yes | Developer | Changed code and passing unit tests are recorded | complete |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | complete |
| Quality review and test execution | yes | Quality | Current judgment is `proceed` and `Open Findings` is `None` | proceed |
| User validation | yes | User | User approved after live EDH run (2026-12-16 14:01 CET) | accepted |
| Closure | yes | Project Manager | Final outcome, integration commit `684b965a`, and contract statistics (`.syspilot/stats/actor-session-reset-action-stat.md`) are recorded | closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `actor-session-reset-action` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@CrewN` acquires `main` only during Release `Publication`). Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew2` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `actor-session-reset-action`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew2` and all `Current responsibility` writes on `feature/actor-session-reset-action` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew2` is verified clean (`git -C Crew2 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `actor-session-reset-action`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew2` clean-tree + detach verification onto `development` before releasing `development` and `Crew2` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | not applicable: this Change touches only `packages/core` and does not interact with Outlook COM | not applicable: this Change touches only `packages/core` and does not interact with Outlook COM |
| `hw-win-sandbox` (Windows Sandbox VM) | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | Acquire for `actor-session-reset-action` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `actor-session-reset-action`) and release immediately after the run — always before handoff, `User Validation`, or integration. |

## Product Specification

**Status:** complete

### Affected Artifacts

Impact query: `get_need_links.py` depth 1/2, both directions, from `US_ACTOR_CONTEXTACTIONS`, `REQ_ACTOR_CONTEXTACTIONS`, `SPEC_ACTOR_CONTEXTMENU`, `REQ_ACTOR_BINDING`, `SPEC_COM_BINDING`, `SPEC_COM_CLIENTMODULE`; trace from `REQ_ACTOR_SESSIONRESET` depth 2 after writing.

| Artifact | Change | Rationale |
|---|---|---|
| `US_ACTOR_SESSIONRESET` | added | Outcome story: delete the Actor's chat from the tree, with confirmation, no tab left, Actor untouched, fresh chat on next open. |
| `REQ_ACTOR_SESSIONRESET` | added | Command, modal confirmation (busy wording), tab close by URI, dispose, immediate state clear, scope boundary, failure cases. |
| `SPEC_ACTOR_SESSIONRESET` | added | Command steps, tab matching, error handling; residual: all matching sessions are deleted (USER REVIEW REQUIRED). |
| `SPEC_ACTOR_CONTEXTMENU` | modified | New menu row `jarvis.resetActorSession` and title. |
| `SPEC_COM_BINDING` | modified | "Disposing the chat of an Actor": `findActorChatSessions`, `disposeChatSessions`, forget local state; AC-6, AC-7. Status set to `approved` until implemented. |
| `SPEC_COM_STATE` | modified | Client removes a self-disposed session at once, not relying on `root/sessionRemoved`. Status `approved` until implemented. |
| `SPEC_COM_CLIENTMODULE` | modified | Interface lists the two new calls. Status `approved` until verified again. |
| `REQ_ACTOR_CONTEXTACTIONS`, `US_ACTOR_CONTEXTACTIONS`, `REQ_ACTOR_BINDING`, `REQ_COM_OPEN`, `REQ_COM_CHATNAME` | no change | Still true; the new Needs link to them. |
| `docs/acceptance/*`, user guide, `packages/core/README.md` | not mine | Test design and Documentation impact. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| There is no persistent local binding: the chat is found by title and working folder (`SPEC_COM_BINDING` "No record"). "Clear the local binding" therefore means dropping the message-path maps (`tracked`, `chatToSession`, subscriptions, announced ids) and the session-state entry. | `messagePath.ts` `track`/`chatToSession`; `sessionState.ts`. |
| All sessions matching name + folder (also archived) are disposed, not only the one the lookup picks, otherwise an older one would be found again. Residual named in `SPEC_ACTOR_SESSIONRESET`. | `USER REVIEW REQUIRED`: cheapest to reverse is limiting it to the picked session. |
| Reset runs under the per-address lock so it cannot overlap a creation. | `SPEC_COM_BINDING` AC-4, AC-7. |
| Open for Developer: the host's error code for an unknown session is not known; spec treats it as disposed ("To confirm"). | `SPEC_COM_BINDING`. |
| Modified `implemented`/`verified` Needs set to `approved`; Developer/Quality reconcile to `implemented` per `scripts/check_contract_needs.py`. | `REQ_REL_NEEDSCHECK` AC-3. |
| Checks | `docs/build.ps1`: 0 warnings, schema 0 warnings; Vitest `acceptance-criteria-format`, `user-story-personas-and-acs`, `settle-draft-specifications`: 3 files, 24 tests passed. |
## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| `packages/core/package.json` manifest | New command `jarvis.resetActorSession` (hidden from palette, Actor context menu) | Added by Developer; `manifest-invariant` and `ahp-interface-surface` suites pass @ b32f1183. |
| Lint, compile, packaging | None required | @ b32f1183: `npm run lint` no warnings; `npm run compile:packages` rc 0; `vsce package --no-dependencies` of `packages/core` rc 0 (61 files, temp output removed). |
| Tests | None required | `manifest-invariant`, `reset-actor-session`, `ahp-message-path`, `ahp-interface-surface`: 79/79 passed. |
| CI, workflow, `.gitignore`, mocks | None | No such file changed in 077b9efe..b32f1183 (diff stat). |
| `check_contract_needs.py` | One finding | `US_ACTOR_SESSIONRESET` not named in User validation section (Project Manager's section). |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Unknown session on dispose | No error code handled; any thrown error is a real failure | Treat a specific host error as "already disposed" | Probed the live host: `disposeSession` for an unknown or already disposed session returns `null`, no error. |
| Client call signatures | `findActorChatSessions(name, workingFolder)` and `disposeChatSessions(address, sessions)` | Spec form `findActorChatSessions(actor)` and `disposeChatSessions(sessions)` | Serialization needs the canonical address (same chain as `ensureActorChat`), and listing needs name and folder like `findActorChat`. Spec text differs; Architect informed. |
| Command logic | Port-based `resetActorSession` without `vscode` import | Inline in `extension.ts` | Unit-testable like `openActorChat`. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/core/src/engine/ahp/messagePath.ts`, `client.ts`, `sessionState.ts` | find/dispose calls, shared serialization, forget of all local maps, `SessionState.remove` | `npx vitest run src/tests/ahp-message-path.test.ts ...` @ `64127387`: 121 passed (6 files) |
| `packages/core/src/engine/sessions/resetActorSession.ts`, `extension.ts`, `package.json` | `jarvis.resetActorSession`, context menu `Delete Chat Session...` | `src/tests/reset-actor-session.test.ts` @ `64127387`: passed; `npm run lint` clean; `npm run compile:packages` ok |
| Needs `US/REQ/SPEC_ACTOR_SESSIONRESET`, `SPEC_ACTOR_CONTEXTMENU`, `SPEC_COM_BINDING`, `SPEC_COM_STATE`, `SPEC_COM_CLIENTMODULE` | `approved` to `implemented` | `python scripts/check_contract_needs.py` @ `a2136b6a`: only US AC-4 (User validation naming) open |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Menu placement, palette hiding, title, registration/disposal (AC-1) | system | REQ_ACTOR_SESSIONRESET | `src/tests/reset-actor-session-requirements.test.ts` |
| Modal confirmation names the Actor; busy wording only when working/waiting; dismiss or failing dialog changes nothing (AC-2) | system | REQ_ACTOR_SESSIONRESET | `src/tests/reset-actor-session-requirements.test.ts` |
| Tabs matched by uri, never label; closed before dispose; tree refreshed after (AC-3..5) | system | REQ_ACTOR_SESSIONRESET | `src/tests/reset-actor-session-requirements.test.ts` |
| No file-system use by the command (AC-6); no chat / no connection / failed lookup change nothing (AC-8) | system | REQ_ACTOR_SESSIONRESET | `src/tests/reset-actor-session-requirements.test.ts` |
| Same title in another folder not found or disposed; worktree Actor sessions disposed; unknown session is no error | system | SPEC_COM_BINDING | `src/tests/ahp-message-path.test.ts` |
| Delete, no tab, Actor kept, fresh chat, busy wording, no-chat and disconnected notices | validation | US_ACTOR_SESSIONRESET | `docs/acceptance/ac_actor_sessionreset.rst` (`AC_ACTOR_SESSIONRESET_JOURNEY`) |
| Residual: live Extension Development Host run not executed (`hw-edh` not acquired); the validation journey covers it | n/a | US_ACTOR_SESSIONRESET | User Validation |
| Residual: all matching sessions incl. archived are deleted (spec `USER REVIEW REQUIRED`); tested as specified | n/a | REQ_ACTOR_SESSIONRESET | User Validation |

## Documentation Impact

**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/core.md` (Actor chats) | New context-menu action **Delete Chat Session...**: confirmation, tab closed, sessions deleted, fresh chat next click, Actor files untouched, notices when no chat or disconnected. | this commit; `docs/build.ps1 -Clean` passes |
| `packages/core/README.md` | Same action summarized, linked to the guide. | this commit |

## Quality Review

**Status:** proceed

**Current judgment:** `proceed`. At `8524da90` every preceding artifact gate is complete, specification (L0-clean `US_ACTOR_SESSIONRESET`, `REQ_ACTOR_SESSIONRESET`, `SPEC_ACTOR_SESSIONRESET`, `SPEC_ACTOR_CONTEXTMENU`, `SPEC_COM_BINDING`, `SPEC_COM_STATE`, `SPEC_COM_CLIENTMODULE`), implementation (`packages/core`), tests (126 passed across 8 suites), lint (0 warnings), compile, strict docs build, and `packages/core` VSIX agree. Non-blocking observation: `SPEC_ACTOR_SESSIONRESET` illustrative snippet writes `activity.stateOf(actor.id)` while `extension.ts` calls `activity.state(entity.id)`. Residuals for User Validation: live EDH execution (`AC_ACTOR_SESSIONRESET_JOURNEY`, `hw-edh` not acquired) and the spec residual that all matching sessions (including archived) are deleted.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE (`syspilot.mece`) | `US_ACTOR_SESSIONRESET`, `REQ_ACTOR_SESSIONRESET`, `SPEC_ACTOR_SESSIONRESET`, `SPEC_ACTOR_CONTEXTMENU`, `SPEC_COM_BINDING`, `SPEC_COM_STATE`, `SPEC_COM_CLIENTMODULE`, `AC_ACTOR_SESSIONRESET_JOURNEY` (`--scope same-document`) | `analyze_mece.py` @ `8524da90` after `docs/build.ps1 -Clean`: `findings: []` for all 8; unique AC IDs and L0 independence verified by reading each Need | None | Same-document peer scope; semantic review done directly on full diff |
| Trace (`syspilot.trace`) | `US_ACTOR_SESSIONRESET`, `REQ_ACTOR_SESSIONRESET`, `SPEC_ACTOR_SESSIONRESET`, `AC_ACTOR_SESSIONRESET_JOURNEY` (`--direction both --depth 2`) | `analyze_trace.py` @ `8524da90`: all links resolved (`AC_ACTOR_SESSIONRESET_JOURNEY` → `US_ACTOR_SESSIONRESET` ← `REQ_ACTOR_SESSIONRESET` ← specs); semantic consistency verified across the chain | None | Depth 2 |
| Code, manifest, and test review | `git diff f7afec94^ HEAD -- packages/core/package.json packages/core/src/ src/tests/` | `editorResource()` URI matching matches `openActorChat.ts`; `disposeChatSessions` serializes under canonical address lock, forgets all maps and removes from `SessionState`; command registered and hidden from palette; no FS access in command | Non-blocking observation: `activity.stateOf` vs `activity.state` in illustrative spec snippet | Live Agent Host RPC and VS Code tab closing require EDH (User Validation) |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `actor-session-reset-action`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew2` and `actor-session-reset-action`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds every VSIX that `.github/workflows/release.yml` packages from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package directory packaged in `.github/workflows/release.yml`; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Targeted & spec Vitest suites (8 files, 126 tests: `reset-actor-session`, `reset-actor-session-requirements`, `ahp-message-path`, `ahp-interface-surface`, `manifest-invariant`, `settle-draft-specifications`, `acceptance-criteria-format`, `user-story-personas-and-acs`) | `npx vitest run <8 files>` @ `8524da90` | pass (partial: full `npm test` not run) |
| Lint | `npm run lint` @ `8524da90` | pass, 0 errors, 0 warnings |
| Compile | `npm run compile` @ `8524da90` | pass |
| Strict docs build | `docs/build.ps1 -Clean` @ `8524da90` | pass, 0 schema warnings |
| Contract Needs check | `python scripts/check_contract_needs.py --contract docs/changes/actor-session-reset-action.md` @ `8524da90` | partial (expected pre-validation): only `US_ACTOR_SESSIONRESET` AC-4 (User validation naming) open |
| Core VSIX (partial: in place, not a fresh clone; `npm ci` offline) | `node packages/core/build.js --minify`; `npx vsce package --no-dependencies` in `packages/core` @ `8524da90` | pass, 61 files; `extension/package.json` and `extension/out/extension.js` contain `jarvis.resetActorSession` and `disposeSession` |
| Extension Development Host (`AC_ACTOR_SESSIONRESET_JOURNEY`) | `hw-edh` not acquired | not run; left to User Validation |

When `Quality@Crew2` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/actor-session-reset-action`.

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
| `AC_ACTOR_SESSIONRESET_JOURNEY` (`US_ACTOR_SESSIONRESET` AC-1..AC-6) in `docs/acceptance/ac_actor_sessionreset.rst`: right-click **Delete Chat Session...** on Actor node (not Command Palette / file child), modal confirmation with busy wording, cancel leaves state untouched, confirm closes matching tab, disposes session(s) incl. archived residual, updates tree immediately, keeps Actor files & inbox untouched, next click opens fresh chat, graceful notices when no chat or host disconnected | User ran live EDH (`packages/core` on `testdata/test.code-workspace`) and replied "approved". | 2026-12-16 |

**Decision:** accepted

## Closure

**Status:** closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `actor-session-reset-action`, and integrates `feature/actor-session-reset-action`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/actor-session-reset-action` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew2` to merge `development` into `feature/actor-session-reset-action`, re-run affected tests, and perform a `Quality@Crew2` delta-check, then squash-merge `feature/actor-session-reset-action` into `development`.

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

**Final outcome:** Accepted by User after live EDH run (2026-12-16 14:01 CET); squash-integrated into `development` at `684b965a` (feature branch `feature/actor-session-reset-action` retained); contract statistics recorded at `.syspilot/stats/actor-session-reset-action-stat.md`.
