# Change Contract: messages-tree-pending-filter

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager@<br>
**Assigned crew:** Crew1<br>
**Current blocker:** none<br>
**Created:** 2026-12-05<br>
- **Operation Mode**: **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-05 | 16:11 | Project Manager@ | Architect@Crew1 | User approved Intent and Outcome and Contract release (16:11 CET, mode autonomous). `Crew1` is granted and `feature/messages-tree-pending-filter` is registered. Proceed with Product Specification (title-bar filter toggle, `children.length > 0` criterion, session-only default-off state, empty-state text, visible toggle state, live refresh). |
| 2026-12-05 | 16:24 | Architect@Crew1 | Developer@Crew1 | Product Specification completed (`US_MSG_TREE`, `REQ_MSG_EXPLORER`, `REQ_MSG_AUTODELIVER_TREE`, `SPEC_MSG_TREEPROVIDER`, `SPEC_MSG_AUTODELIVER_TREE`). Strict Sphinx build and spec format tests pass. |
| 2026-12-05 | 16:27 | Developer@Crew1 | Technical Writer@Crew1 | Implemented the session-only pending-messages filter, mutually exclusive title commands with visible state, filtered empty label, and live queue-following behavior. Focused/provider/manifest suites pass 20/20, Core and all-workspace builds pass, and all six VSIX packages build; documentation impact remains open. |
| 2026-12-05 | 16:29 | Technical Writer@Crew1 | Tester@Crew1 | Updated `docs/user guides/core.md` and `packages/core/README.md` for the Messages view pending-messages filter toggle, empty state, live refresh, and session-only behavior; `docs/build.ps1 -Clean` passed with 0 warnings. Handing over for Test design. |
| 2026-12-05 | 16:31 | Tester@Crew1 | Quality@Crew1 | Added provider refresh/external-destination assertions and `AC_MSG_PENDING_FILTER_JOURNEY`; focused Messages suites pass 4 files / 20 tests, specification suites pass 2 files / 19 tests, strict Sphinx passes, and removing `reload()` notification fails the transition test. Test design is complete with no finding. |
| 2026-12-05 | 16:35 | Quality@Crew1 | Architect@Crew1 | Independent tests, strict Sphinx, compilation and six VSIX checks passed at `9b535478`; judgment is blocked on conflicting empty-state and visibility clauses and a provider interface mismatch. User validation remains pending. |
| 2026-12-05 | 16:37 | Architect@Crew1 | Quality@Crew1 | Resolved both Open Findings: reconciled `US_MSG_TREE`, `REQ_EXP_TREEVIEW`, `REQ_MSG_EXPLORER`, `REQ_MSG_AUTODELIVER_TREE`, and `SPEC_MSG_AUTODELIVER_TREE` (visibility modes, empty-state wording, stale `REQ_EXP_TREEVIEW` AC-8 ref) and aligned `SPEC_MSG_TREEPROVIDER` to the setter-only `setFilterPending` interface. Strict Sphinx build and spec format tests pass. |
| 2026-12-05 | 19:19 | Quality@Crew1 | Tester@Crew1 | User accepted and confirmed all five live steps. Quality remains `proceed`; integration is blocked on the independent journey execution required by the ontology and the Needs status of the sidebar requirement. |
| 2026-12-05 | 19:32 | Tester@Crew1 | Architect@Crew1 | Executed all five `AC_MSG_PENDING_FILTER_JOURNEY` steps independently in an isolated Core EDH while holding `hw-edh`; rendered DOM showed default-off rows and toolbar state, filtered empty state, live appearance of both pending rows with TestTarget pause/Resume state, automatic disappearance and reset after `Developer: Reload Window`. Journey is `verified` and `hw-edh` is released. Only `REQ_EXP_TREEVIEW` still has ineligible `approved` status for the Needs gate. |
| 2026-12-05 | 19:35 | Architect@Crew1 | Quality@Crew1 | Updated `REQ_EXP_TREEVIEW` status from `approved` to `implemented` based on verified implementation of AC-1..AC-6 (sidebar views, Messages filter/empty states, Collapse All). Strict Sphinx build and spec format tests pass; ready for final Needs gate check and handoff to `Project Manager@`. |
| 2026-12-05 | 19:36 | Quality@Crew1 | Project Manager@ | Confirmed the Tester's independent live run and both Need statuses; the committed Needs check and 39 focused tests pass at `6a63840d`. Quality remains `proceed` with no open findings; User acceptance stands. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved intent and Contract release (2026-12-05 16:11 CET).

### Goal

The Messages view has a filter that shows only the Actors for which at least one message is waiting for delivery.

### Value

Since the opt-out change every Actor is a row of the Messages view, so the view lists 15 or more Actors in a multi-crew setup, and a user who looks for waiting messages scrolls past rows that are empty.

### Scope

Backlog K89, requested by the User on 2026-12-05 and settled the same day:
- **Toggle in the view title:** A toggle in the title bar of the Messages view (`view == jarvisMessages`, `packages/core/package.json`) switches the filter on and off.
- **Criterion:** With the filter on, the view lists a destination only when at least one message is waiting for it (`children.length > 0` in `MessageTreeProvider`, `packages/core/src/apps/session/messageTreeProvider.ts`). A paused Actor without a waiting message is hidden like any other; a paused Actor with a waiting message stays visible with its pause state.
- **Default and lifetime:** The filter is off at start, so all Actors are shown. The state lasts for the session of the window and is not kept across a reload of VS Code.
- **Empty result:** With the filter on and nothing waiting, the view says so in a clear sentence instead of showing an empty view. The Architect decides whether that is a tree item, as `nothing to deliver` is today for a workspace without Actors, or a welcome text, and words it.
- **Refresh:** The filtered list follows the queue like the unfiltered one: when a message arrives or is received, a row appears or disappears without a manual refresh.
- **Visible state:** The toggle shows whether the filter is on (a changed icon or title), so the user can tell why Actors are missing. The Architect decides how.
- **Specification and documentation:** `REQ_MSG_EXPLORER`, `REQ_MSG_AUTODELIVER_TREE`, `SPEC_MSG_TREEPROVIDER` and `SPEC_MSG_AUTODELIVER_TREE` are the candidates; the Technical Writer updates what the Core guide says about the Messages view.

Out of scope: filtering by sender, by text or by Actor name, a persistent filter, changes to the delivery state or to the per-row actions, and the other views (Actors, Reminders, Heartbeat).

### Observable Outcome

- With the filter off, the Messages view shows every Actor as today.
- With the filter on, it shows only the Actors with at least one waiting message, each with its count, and a paused Actor with waiting messages keeps its pause state.
- A message that arrives for a hidden Actor makes its row appear, and receiving the last waiting message of an Actor makes it disappear, without a manual refresh.
- With the filter on and nothing waiting, the view shows a clear sentence.
- After a reload of VS Code the filter is off.
- Requirement-level tests and the validation journey cover these behaviors; the strict documentation build passes.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; set by the User only | approved (2026-12-05 16:11 CET) |
| Version control | yes | Project Manager | Local branch `feature/messages-tree-pending-filter` in `Crew1`; squash-integrated into `development` at closure; the branch is retained; squash `4f8024cb` on `development` | done |
| Product specification | yes | Architect | `US_MSG_TREE`, `REQ_EXP_TREEVIEW`, `REQ_MSG_EXPLORER`, `REQ_MSG_AUTODELIVER_TREE`, `SPEC_MSG_TREEPROVIDER`, `SPEC_MSG_AUTODELIVER_TREE` updated and reconciled; strict Sphinx `-W --keep-going -E` and spec format tests (19/19) pass | done |
| Infrastructure impact | not applicable: the manifest of Core gains a command and a menu entry but no workflow, CI or packaging step changes; Admin confirms when the Architect hands on | Admin | none | not applicable |
| Documentation impact | yes | Technical Writer | Updated `docs/user guides/core.md` and `packages/core/README.md`; `docs/build.ps1 -Clean` passed (0 warnings) | done |
| Implementation and unit verification | yes | Developer | Provider, activation and manifest implementation pass 20 focused tests, all-package build and six-VSIX packaging | complete |
| Test design | yes | Tester | Provider, manifest/wiring and `AC_MSG_PENDING_FILTER_JOURNEY` cover `US_MSG_TREE`, `REQ_MSG_EXPLORER`, `REQ_MSG_AUTODELIVER_TREE` and both filter Specs; 4 focused files / 20 tests, 2 spec files / 19 tests, strict Sphinx and refresh mutation pass | complete |
| Quality review and test execution | yes | Quality | `proceed` with no open findings: independent live run recorded at `a46b0908`, final Needs and 39 focused tests pass at `6a63840d`; runtime and packaging evidence at `9b535478` remains valid | proceed |
| User validation | yes | User | User accepted and confirmed all five live validation steps passed (2026-12-05) | accepted |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | done |

## Product Specification

**Status:** done

### Affected Artifacts

Built with the project's impact skill. Record the query and give every reported ID one row with its disposition; add by hand the artifacts the query cannot report, such as new ones. The query output is a candidate list, not a complete scope.

Impact query: `get_need_links.py <ID> --direction both --depth 2 --flat --no-build` for `REQ_MSG_EXPLORER`, `REQ_MSG_AUTODELIVER_TREE`, `SPEC_MSG_TREEPROVIDER`, and `SPEC_MSG_AUTODELIVER_TREE`.

| Artifact | Change | Rationale |
|---|---|---|
| `US_MSG_TREE` (`docs/userstories/us_msg.rst`) | modified | Reconciled AC-1 with discovered-Actor listing and filter states; added outcome-only AC-5 covering the Messages view waiting-messages filter, visible active state, clear empty state, live refresh, and reload reset. |
| `REQ_EXP_TREEVIEW` (`docs/requirements/req_exp.rst`) | modified | Updated Description and AC-3 to delegate Messages root-level visibility, filtering, and both empty-state labels to `REQ_MSG_EXPLORER` instead of prescribing `nothing to deliver` unconditionally. |
| `REQ_MSG_EXPLORER` (`docs/requirements/req_msg.rst`) | modified | Updated Description for both filter modes, fixed AC-4 (added filter-off condition and corrected stale `REQ_EXP_TREEVIEW` AC-8 reference to AC-3), and added AC-6..AC-8 for the session-only title-bar toggle, `count > 0` filtering, filtered empty item, and live refresh. |
| `REQ_MSG_AUTODELIVER_TREE` (`docs/requirements/req_msg.rst`) | modified | Updated Description and AC-1 to delegate active-filter visibility to `REQ_MSG_EXPLORER` AC-6..AC-8 without restating rules. |
| `SPEC_MSG_TREEPROVIDER` (`docs/design/spec_msg.rst`) | modified | Specified `EmptyNode.label`, setter-only `setFilterPending(value: boolean)` with private `filterPending` state and idempotent no-op guard, context key `jarvis.messages.filterPending` initialized `false` at activation, two mutually exclusive `view/title` commands (`jarvis.filterMessagesPendingOn` `$(filter)` / `jarvis.filterMessagesPendingOff` `$(filter-filled)` in `navigation@1`, hidden from `commandPalette`), and AC-1..AC-5. |
| `SPEC_MSG_AUTODELIVER_TREE` (`docs/design/spec_msg.rst`) | modified | Updated Description and root `getChildren(undefined)` step 5 to delegate pending-messages filtering and empty-state selection to `SPEC_MSG_TREEPROVIDER`. |
| `MOD_MESSAGING`, `US_ACTOR_ACTORS`, `US_AUT_HEARTBEATTREE`, `US_COM_DELIVERY`, `US_COM_NAME`, `US_COM_SEND`, `US_DEV_LOGGING`, `US_EXP_SIDEBAR`, `US_FLOW_CHORDVIEW`, `US_FLOW_LOGVIEWER`, `US_MSG_EDITORPLACEMENT`, `US_MSG_LOGGING`, `US_MSG_MCPSERVER`, `US_MSG_REMINDERS`, `US_REC_DISPATCH` | no change | Module/user stories outside the Messages view pending filter scope; no conflicting statements. |
| `REQ_ACTOR_ACTIVATION`, `REQ_ACTOR_ADDRESS`, `REQ_ACTOR_FILES_TREE`, `REQ_ACTOR_TREE`, `REQ_CFG_FIXEDPATHS`, `REQ_CFG_MSGDIR`, `REQ_CFG_PATHSINGLESOURCE`, `REQ_CFG_TOGGLES`, `REQ_COM_AGENTHOST`, `REQ_COM_CAPABILITY`, `REQ_COM_CLIENT`, `REQ_COM_NOTIFY`, `REQ_COM_RECORD`, `REQ_FLOW_LOGVIEWER`, `REQ_FLOW_WEBVIEWPANEL`, `REQ_MSG_AUTODELIVER_CMDS`, `REQ_MSG_AUTODELIVER_CONFIG`, `REQ_MSG_AUTODELIVER_TAG`, `REQ_MSG_DELETE`, `REQ_MSG_EDITORPLACEMENT`, `REQ_MSG_MIGRATION`, `REQ_MSG_QUEUE`, `REQ_MSG_REMINDERS_DELIVER`, `REQ_MSG_REMINDERS_VIEW`, `REQ_MSG_WSREGISTRY`, `REQ_PIM_CATVIEW`, `REQ_REC_LIVEVIEW` | no change | Adjacent requirements (other views, delivery state, per-row actions, queue storage, config) are unaffected by the in-memory view filter. |
| `SPEC_ACTOR_CREATETOOL`, `SPEC_ACTOR_FILES`, `SPEC_ACTOR_TREE`, `SPEC_AUT_QUEUEEXEC`, `SPEC_CFG_STATEMIGRATION`, `SPEC_COM_INBOX`, `SPEC_COM_TOOLS`, `SPEC_EXP_COLLAPSEALL`, `SPEC_EXP_EXTENSION`, `SPEC_EXP_MESSAGE_OPENFILE`, `SPEC_FLOW_LOGVIEWER`, `SPEC_FLOW_REQUEUE`, `SPEC_FLOW_WEBVIEW`, `SPEC_MSG_AUDITLOG`, `SPEC_MSG_AUTODELIVER_CMDS`, `SPEC_MSG_AUTODELIVER_STORE`, `SPEC_MSG_AUTODELIVER_TAG`, `SPEC_MSG_EDITORPLACEMENT`, `SPEC_MSG_MIGRATION`, `SPEC_MSG_QUEUESTORE`, `SPEC_MSG_REMINDERSLOOP`, `SPEC_MSG_REMINDERSTORE` | no change | Adjacent design specs (`SPEC_EXP_EXTENSION` covers view registration, `SPEC_EXP_COLLAPSEALL` covers `showCollapseAll`, `SPEC_MSG_AUTODELIVER_CMDS` covers per-row pause/resume) remain valid unchanged. |
| `AC_MSG_PENDING_FILTER_JOURNEY` (`docs/acceptance/ac_msgqueue.rst`) | added | A User journey covers default-off visible state, pending-only filtering, paused-row retention, live queue transitions, clear empty state and reload reset. |
| `AC_ACTOR_PHASE1_MESSAGE`, `AC_ACTOR_WORKTREE_ADDRESS_JOURNEY`, `AC_AUTODELIVERY_JOURNEY`, `AC_CROSS_WORKSPACE_MESSAGING_JOURNEY`, `AC_MSG_CHAT_JOURNEY`, `AC_MSG_SEND_JOURNEY` | no change | Existing acceptance journeys remain valid because the filter defaults to off. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| **Visible toggle state:** Two mutually exclusive `view/title` commands (`jarvis.filterMessagesPendingOn` with `$(filter)` / `"Show Only Pending Messages"`, and `jarvis.filterMessagesPendingOff` with `$(filter-filled)` / `"Show All Actors"`) in `navigation@1`, gated by VS Code context key `jarvis.messages.filterPending` (initialized `false` at activation, session-only, never persisted) and hidden from `commandPalette` (`when: "false"`). | Standard VS Code toolbar toggle pattern (a single command cannot swap icon/title dynamically) matching existing `packages/core/package.json` menu conventions; specified in `SPEC_MSG_TREEPROVIDER`. |
| **Filtered empty result:** Reuse `EmptyNode` with a `label` field (`"No pending messages (filter active)"` when filtered and no destination has `children.length > 0`; `"nothing to deliver"` preserved for the unfiltered empty case) rather than `viewsWelcome`. | Keeps empty-state rendering self-contained in `MessageTreeProvider.getChildren()`/`getTreeItem()`, directly unit-testable without VS Code host `viewsWelcome` timing, and explicitly explains why Actor rows are hidden; specified in `SPEC_MSG_TREEPROVIDER` and `SPEC_MSG_AUTODELIVER_TREE`. |
| **Base + extension spec reconciliation (incl. Quality findings):** Reconciled `US_MSG_TREE` AC-1, `REQ_EXP_TREEVIEW` Description/AC-3, `REQ_MSG_EXPLORER` Description/AC-4 (fixed stale `REQ_EXP_TREEVIEW` AC-8 ref to AC-3), `REQ_MSG_AUTODELIVER_TREE` Description/AC-1, and `SPEC_MSG_AUTODELIVER_TREE` Description/step 5 by delegating shared rules; aligned `SPEC_MSG_TREEPROVIDER` to the setter-only `setFilterPending(value: boolean)` interface with private `filterPending` state and idempotent no-op guard. | Verified across `docs/userstories/us_msg.rst`, `docs/requirements/req_exp.rst`, `docs/requirements/req_msg.rst`, and `docs/design/spec_msg.rst`. |
| **Strict Sphinx build & spec format tests:** `python -m sphinx -b html -W --keep-going -E docs docs/_build/html` and `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts`. | Sphinx build succeeded with 0 warnings (`module_lacks_root`, `story_lacks_module`, `ac_lacks_validates` passed); 2 test files / 19 tests passed. |
| **`REQ_EXP_TREEVIEW` status (`approved` → `implemented`):** All six ACs (ACTORS, Messages, Messages visibility/filter/empty states per `REQ_MSG_EXPLORER`, Heartbeat, Categories, Collapse All) are implemented in Core/PIM and verified by unit tests, User validation, and Tester's live EDH run. | Updated `:status: implemented` in `docs/requirements/req_exp.rst`; strict Sphinx build passes with 0 warnings. |

## Infrastructure Impact

**Status:** not applicable

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Filter state | Store `filterPending` only in `MessageTreeProvider`, default `false`; title commands call `setFilterPending` and update context key | VS Code configuration/global state | The filter is a view-local presentation choice for one window session, so memory state avoids persistence and does not alter delivery or queue data. |
| Visible toggle | Contribute two mutually exclusive `view/title` commands under `navigation@1`, `jarvis.filterMessagesPendingOn` and `...Off`, gated by context key | One command with changing metadata | VS Code command contributions have static icon/title metadata; paired commands directly show `filter` versus `filter-filled` and the action each state offers. |
| Root filtering | Apply `children.length > 0` after grouping all destinations; preserve paused state from delivery storage | Filter queue entries first or add a paused exception | Filtering grouped rows keeps the existing actor/external ordering and paused icon/context while hiding only zero-message destinations. |
| Empty state | Reuse `EmptyNode` with `label`; filtered empty roots say `No pending messages (filter active)`, unfiltered roots keep `nothing to deliver` | `viewsWelcome` or a message-only snackbar | The provider-owned node is deterministic, refreshes with the tree, and is directly unit-testable. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/core/src/apps/session/messageTreeProvider.ts` | Added session-only `filterPending`, `setFilterPending`, pending-row filtering, and filtered `EmptyNode.label`. | `npx vitest run src/tests/message-tree-delivery-state.test.ts src/tests/contributed-commands-registered.test.ts src/tests/manifest-invariant.test.ts src/tests/autodelivery-opt-out-system.test.ts` → 4 files, 20/20 tests passed. |
| `packages/core/src/extension.ts` | Registered on/off commands, initialized `jarvis.messages.filterPending` to `false`, updated provider and context together. | Same focused command; `npm run compile` and `npm run build` pass. |
| `packages/core/package.json` | Added filter commands, title-menu gates, icons/titles, and Command Palette hiding entries. | Manifest registration/invariant tests pass; `Build-Vsix.ps1` successfully packaged Core, PIM, Recorder, MCP, Flow and Kanban VSIXs. |
| `src/tests/message-tree-delivery-state.test.ts` | Covered default-off filtering, paused pending Actors, live queue changes, both empty labels, and manifest/context wiring. | Focused command → 4 files, 20/20 tests passed; lint has 0 errors (10 unrelated pre-existing warnings in `extension.ts`). |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Default-off and pending-only provider output preserves Actor/external ordering, counts and paused state; filtered and unfiltered empty labels remain distinct | system (provider) | `US_MSG_TREE` AC-5, `REQ_MSG_EXPLORER` AC-6/AC-7, `SPEC_MSG_TREEPROVIDER` AC-1..AC-3 | `src/tests/message-tree-delivery-state.test.ts` |
| Queue arrival/removal emits root refreshes while filtered, so a hidden destination appears and disappears without recreating the provider | system (state transition) | `REQ_MSG_EXPLORER` AC-8, `SPEC_MSG_TREEPROVIDER` AC-4 | `src/tests/message-tree-delivery-state.test.ts` |
| Toolbar commands are mutually exclusive, visibly distinct, palette-hidden, and activation initializes session-only filter context to false | system (manifest/source wiring) | `REQ_MSG_EXPLORER` AC-6, `SPEC_MSG_TREEPROVIDER` AC-5 | `src/tests/message-tree-delivery-state.test.ts` |
| User journey observes default-off state, toggle visibility, paused pending row, live appearance/disappearance, empty state and reload reset | validation | `US_MSG_TREE` AC-5, `AC_MSG_PENDING_FILTER_JOURNEY` | `docs/acceptance/ac_msgqueue.rst` |

**Method:** Provider tests use the real tree data contract with controlled queue and paused-state inputs; they verify the observable rows, labels, state and refresh events. Manifest/source assertions cover VS Code-only toolbar/context wiring that cannot be rendered in Node. The live journey owns icon/title/menu visibility, focus-free live refresh in the actual Explorer and reload behavior.

**Validation procedure:** In the testdata window, open Messages, confirm all zero-message Actors are visible and the title action offers **Show Only Pending Messages**; enable it and confirm the filtered empty sentence. Pause `TestTarget`, queue one message each for `TestTarget` and `Test1`, verify both rows/counts and paused state; receive/delete those last messages and observe the rows disappear automatically. Reload while active and confirm the filter resets off and all Actors return.

**Evidence:** `npx vitest run src/tests/message-tree-delivery-state.test.ts src/tests/contributed-commands-registered.test.ts src/tests/manifest-invariant.test.ts src/tests/autodelivery-opt-out-system.test.ts` passes 4 files / 20 tests at the Tester handoff state; `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts` passes 2 files / 19 tests, and strict Sphinx passes with 0 warnings. A throwaway mutation removing `MessageTreeProvider.reload()` notification made the filtered arrival/removal refresh test fail; production source was restored.

**Independent live execution:** On 2026-12-05, `Tester@Crew1` launched Core with `testdata/test.code-workspace` in an isolated Extension Development Host under `GRANTED hw-edh`, opened the rendered Jarvis Messages view and observed all five steps: default-off zero-count rows plus unfilled `Show Only Pending Messages`; active filter with filled `Show All Actors` and `No pending messages (filter active)`; `Test1 (1)` and paused `TestTarget (1)` appearing from real inbox file events with pause icon and Resume action; `TestTarget` disappearing after receive and `Test1` after delete; after `Developer: Reload Window`, the filter reset to off and zero-count rows returned. Runtime messages/pause entries were restored, the EDH was stopped, and `hw-edh` was released.

**Limits:** Unit tests do not render VS Code toolbar icons or prove filesystem-watcher timing. `AC_MSG_PENDING_FILTER_JOURNEY` is required for actual Explorer visibility, refresh timing and activation reset across window reload.

## Documentation Impact

**Status:** done

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/core.md` | Documented the Messages view title-bar toggle (**Show Only Pending Messages** / **Show All Actors**), hiding zero-message destinations while retaining paused waiting Actors, live updates, `No pending messages (filter active)` empty item, and session-only reset on reload | Updated in this commit; `docs/build.ps1 -Clean` passed (0 warnings) |
| `packages/core/README.md` | Synced the Messages view description with `docs/user guides/core.md` for the pending-messages title-bar toggle, filtered empty state, and session-only lifetime | Updated in this commit; triggers clean-tree VSIX build in Quality review |
| `docs/user guides/flow.md`, `docs/user guides/getting-started.md`, `README.md`, and other guides | Checked for obsolete statements about the Messages view; existing descriptions remain accurate | `grep` sweep across `docs/user guides/`, `packages/`, and `README.md` |

## Quality Review

**Status:** proceed

**Current judgment:** `proceed` at `6a63840d`. The corrected clauses agree with the approved visibility modes, the two empty results, and the setter-only provider interface. The Tester independently observed all five live steps and released `hw-edh`; the User's separate acceptance stands. Both Need statuses satisfy the integration check. No package or test sources changed after the independent verification at `9b535478`.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE | `same-document` for `US_MSG_TREE`, `REQ_EXP_TREEVIEW`, `REQ_MSG_EXPLORER`, `REQ_MSG_AUTODELIVER_TREE`, `SPEC_MSG_TREEPROVIDER`, `SPEC_MSG_AUTODELIVER_TREE`, `AC_MSG_PENDING_FILTER_JOURNEY` | `analyze_mece.py <ID> --scope same-document` on the strict Sphinx export at `c26f1e07`: 4 story peers, 5 Explorer requirement peers, 16 per Messages requirement, 15 per spec and 3 journey peers. Compared clauses for grouping, queue changes, pause actions and view boundaries. | No structural finding. The revised clauses separate visibility from pause actions and keep filtering scoped to Messages. | Cross-document peers enter through Trace. |
| Trace | Same seeds, `both`, depth `1` | `analyze_trace.py <ID> --direction both --depth 1` on the same export: 8, 13, 5, 5, 6, 5 and 1 distinct neighbors, respectively (excluding the seed); no unresolved graph findings. The journey validates the story; `REQ_EXP_TREEVIEW` connects the story and the Messages requirement, and the provider specs distinguish enumeration from filtering. | The linked story and requirements now agree: filter off shows zero-message Actors and uses the legacy empty result only when no rows exist; filter on shows only pending destinations or its distinct empty result. The sidebar reference points to AC-3. | Resolved edges do not establish semantic consistency; these conclusions rest on the reviewed clauses, within depth 1. |
| Implementation and docs | Provider, activation, manifest, Core guides and automatic refresh paths | `setFilterPending` uses private state, refreshes on changes and exposes no getter. Activation initializes the context and both title commands update it. Inbox create/change/delete events and local send/receive/delete trigger provider refresh. The guides describe the visible toggle, filtered empty state and reload reset. | The corrected spec matches the setter-only interface and the implemented outcomes. | Reviewed production wiring; toolbar rendering, watcher timing and window reload were not observed in a live host. |

### Test Execution

Quality executes the tests the change affects (acquiring any required `hw-*` lock via `Admin@` and releasing it immediately after the run, always before `User Validation` or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

| Test or run | Command and commit | Result |
|---|---|---|
| Filter, command registration, manifest, delivery state and specification format | `npm test --` with `message-tree-delivery-state`, `contributed-commands-registered`, `manifest-invariant`, `autodelivery-opt-out-system`, `acceptance-criteria-format`, and `user-story-personas-and-acs` under `src/tests/` @ `9b535478` | PASS: 39 tests across 6 files. Provider transition tests call `reload()` directly; production refresh wiring was reviewed separately. |
| Strict docs and cumulative diff | `docs/build.ps1`; `git diff --check 107619ad^..HEAD` @ `9b535478` | PASS: strict Sphinx with Needs export; no whitespace errors. |
| All-package compilation | `npm ci --no-audit`; `npm run compile:packages` @ `9b535478` | PASS: clean checkout and all six package compilations. |
| Clean-checkout VSIX | `node packages/core/build.js --minify`; local `vsce package --no-dependencies` per package @ `9b535478` | PASS: Core, PIM, Recorder, MCP, Flow and Kanban. Each includes a manifest with repository metadata and a README. Core includes both filter menu entries and the filtered empty text in the bundled extension and README. Temporary packages removed. |
| Contract Needs | `uv run python scripts/check_contract_needs.py --contract docs/changes/messages-tree-pending-filter.md` @ `6a63840d` | PASS: the journey is `verified`, `REQ_EXP_TREEVIEW` is `implemented`, and the named User validation is accepted. |
| Specification correction recheck | `docs/build.ps1`; `npm test --` for the provider and both specification format suites; `git diff --check 5e5848d9 c26f1e07`; `git diff --exit-code 9b535478 c26f1e07 -- packages src` @ `c26f1e07` | PASS: strict Sphinx with Needs export, 26 tests in 3 files, clean diff and no runtime, package or test source changes since packaging. |
| Independent live Messages Explorer execution | Core EDH on `testdata/test.code-workspace` under `hw-edh`; run against `560d89d0`, evidence committed at `a46b0908` | PASS by Tester: all five journey steps observed in the rendered Explorer; actual inbox events drove appearance/disappearance and `Developer: Reload Window` reset the filter. |
| Final focused regression recheck | Same six suites as above; `git diff --exit-code 9b535478 6a63840d -- packages src` @ `6a63840d` | PASS: 39 tests across 6 files; no package or test source delta since packaging. |

## Open Findings

Keep this table synchronized with currently open findings, including every failing test. For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | - | - |

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After `Quality@Crew1` records `proceed`, `Quality@Crew1` presents the observable outcome directly to the User (`ask_user`), and in that same step opens the Contract in the User's editor. The User executes the validation procedures and communicates the decision directly to `Quality@Crew1`, who records it here; the decision stays the User's. If the User accepts, `Quality@Crew1` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew1` transfers responsibility to the crew artifact owner who can produce the required outcome.

| Validation | Observation | Date |
|---|---|---|
| `US_MSG_TREE` and `AC_MSG_PENDING_FILTER_JOURNEY`: all five steps in the live Messages view. | The User accepted and confirmed all five steps passed: default-off rows, both toolbar icons and tooltips, the filtered empty sentence, the paused pending row with its Resume action, live appearance and disappearance after receiving/deleting the last messages, and reset to off on window reload. Quality did not independently observe the run. | 2026-12-05 |

**Decision:** accepted

**Integration prerequisites:** Met. The journey is `verified` from the Tester's independent live run; `REQ_EXP_TREEVIEW` is `implemented`. Neither status changes the User's separate acceptance.

## Closure

**Status:** done

- [x] Every included artifact or gate has terminal status and completion evidence.
- [x] Intent and outcome are `approved`.
- [x] Quality has recorded `proceed`.
- [x] Open Findings contains `None`.
- [x] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [x] The feature branch is squash-integrated into `development`.
- [x] Current blocker is `none`.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`, committed on `development` before `RELEASE development`, `RELEASE Crew1` and `UNREGISTER feature/messages-tree-pending-filter` are sent.

**Final outcome:** The Messages view has a title-bar toggle that shows only Actors with at least one waiting message (a paused Actor with a waiting message keeps its pause state). It is off at start, lasts for the window session, shows its state through a changed icon and title, follows the queue live, and says "No pending messages (filter active)" when nothing waits. The User accepted a live run of all five journey steps, and the Tester independently verified them. Squash `4f8024cb` on `development` (`development` had moved without conflicts; only `packages/core/package.json` overlapped and merged automatically; recompiled Core and ran 110 tests of five affected files); branch retained, unreleased.
