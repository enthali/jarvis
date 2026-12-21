# Change Contract: pim-task-lists-allowlist

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-21<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/pim-task-lists-allowlist<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-21T14:56Z | Project Manager | Architect | K157 initialized & released by User ("ok dann machen wir noch k161 und k157 sobald die durch sind vsix deployment und install", unattended, User Validation n/a) — default ALL task lists active + A+B unassigned-tasks entrypoints |
| 2026-12-21 16:05 | Architect | Admin | Architecture & Specification done @ b1d01f0c: updated `REQ_PIM_TASKPROVIDER`/`SPEC_PIM_ITASKPROVIDER` (optional `listTaskLists`, `Task.account`/`list`, `TaskQuery`), `REQ_PIM_TASKSERVICE`/`SPEC_PIM_TASKSERVICE` (`jarvis.pim.tasks.visible`, unset = all active, explicit `[]` = none), `REQ_PIM_TASKEDITOR`/`SPEC_PIM_TASKEDITOR` (leftmost `Lists` popover, `$(checklist)` in `ACTORS` header, `jarvisTasks` sidebar view for unassigned tasks), `REQ_PIM_TASKTOOL`/`SPEC_PIM_TASKTOOL` (`lists`, `setVisible`, `account`/`list`), `REQ_OLK_TASKPROVIDER`/`SPEC_OLK_TASKPROVIDER` (custom/shared folder discovery over `ComWorker`), `SPEC_EXP_TREEREFRESH`, `SPEC_CFG_MANIFEST`, and `SPEC_MOD_PIM_PKG`. Fresh Sphinx (`-W`), fresh Impact query (99 IDs), and 3 spec Vitest suites (24/24) green. Next: Infrastructure Impact. |
| 2026-12-21 16:10 | Admin | Developer | Infrastructure Impact done @ 536296ac: none (empty infra diff, 23 suites 550/550, lint and pim/pim-outlook-com tsc clean, 10 expected AC-3 findings). Handoff: `pim-provider-api.test.ts:295-300` pins the exact `jarvis.pim.*` key list (add `jarvis.pim.tasks.visible`, no default); declare view id `jarvisTasks` (`refresh-command-menu-invariant.test.ts:59,69`) gated on `jarvis.pim.hasTaskProviders` like `jarvisCategories`; `pim-tasks-in-actors.test.ts:230-235` forbids `innerHTML` and remote URLs in `webview/tasks.ts`/`tasks.css`; reuse `fakeSpawn` for `OutlookTaskProvider` and no `execFile`; no config `update` in the vscode mock. Untracked `testdata/.jarvis/actors/Jarvis/` (13:39 leftover) is not mine. |
| 2026-12-21 16:18 | Developer | Technical Writer | Implementation done @ 7924382d: `DEFAULT_TASK_LIST`/`TaskListInfo`/`TaskQuery`/`Task.account`/`list`/`listTaskLists?`, workspace-scoped `jarvis.pim.tasks.visible` (no default: unset = all active, explicit `[]` = none), `TaskService` allowlist/explicit bypass/`unassignedOnly`, `OutlookTaskProvider` folder discovery + targeting over `ComWorker` (`accountHandle`), `jarvisTasks` sidebar view (`TaskTreeProvider`, unassigned only) + `jarvis.pim.hasTaskProviders`, `ACTORS` `view/title` `$(checklist)` button (`jarvis.openTasks`), leftmost `Lists` popover in Task View, `jarvis_pim_task` `lists`/`setVisible`/`account`/`list`, tests updated/added (`pim-task-lists.test.ts`), and 10 Needs moved to `implemented`. Build, webview tsc/bundle, lint (0 warnings), 25 Vitest files (562/562), and `check_contract_needs.py` (exit 0) green. Next: User Documentation. |
| 2026-12-21 16:20 | Technical Writer | Quality | User Documentation done @ 6115d192: `pim.md` (task lists, `jarvis.pim.tasks.visible`, `Lists` filter, `jarvis_pim_task` `lists`/`setVisible`/`account`/`list`, ACTORS checklist button, `Tasks` sidebar view, settings row, "six settings"), `packages/pim/README.md` and root `README.md`; docs build and disclosure test green. Written from specs and handoff, not seen live. Next: Quality Review. |
| 2026-12-21 16:21 | Quality | Tester | Acceptance Testing is still open; handing over to Tester@Crew1 for Acceptance Testing (domain checks, adversarial walkthroughs, UI/doc wording check, full Vitest suite gate) before Quality Review. |
| 2026-12-21 16:25 | Tester | Developer | Reopened Implementation for Blocker T1-1: `GET_TASKS_SCRIPT` in `packages/pim-outlook-com/src/OutlookTaskProvider.ts:147` contains `$pair = "$acct:$listName"`, which fails PowerShell 5.1 `Parser::ParseInput` with `InvalidVariableReferenceWithDrive` (every live Outlook `getTasks` call would crash). Fix with `${acct}:$listName` or `$acct + ':' + $listName`. Build, webview tsc/bundle, lint, `check_contract_needs.py`, DOM/CSP grep, and full Vitest gate (128/129, 1 unrelated EPERM flake in `kanban-write-handlers.test.ts` passed 27/27 on rerun) otherwise green. |
| 2026-12-21 16:27 | Developer | Tester | Fixed Blocker T1-1 @ 4d9ae75e: replaced `$pair = "$acct:$listName"` with `$pair = $acct + ':' + $listName` in `GET_TASKS_SCRIPT` and added a real PowerShell 5.1 `Parser::ParseInput` test covering all 5 `OutlookTaskProvider` scripts in `src/tests/pim-task-lists.test.ts`. `tsc`, `lint`, and `pim-task-lists` (6/6) green. Next: re-test. |
| 2026-12-21 16:31 | Tester | Quality | Acceptance Testing done @ 4d9ae75e (docs 6115d192): T1-1 verified fixed — all 5 `OutlookTaskProvider` scripts parse `OK` in real PS 5.1; build, lint (0 warnings), `check_contract_needs.py` (exit 0), UI/doc wording check (`pim.md` matches `tasks.ts` & `TaskTreeProvider.ts`), and full Vitest gate (129/129 files, 2152 passed, 3 skipped; zero flakes) green. Live EDH walkthrough not run by Tester. Next: Quality Review. |
| 2026-12-21 16:35 | Quality | Project Manager | Quality Review `proceed` (`USER REVIEW REQUIRED` for DDR-1). All 5 Quality-owned Goals checked (T1-1 Blocker verified fixed @ `4d9ae75e`); MECE/Trace (13 Needs, 0 findings, 0 unresolved) and semantic review passed; `check_contract_needs.py` exit 0. Next: Integration & Closure. |
| 2026-12-21 16:36 | Project Manager | — | Closed: squash `cd898fb6` on `development`, statistics recorded, pushed to `origin/development`. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew1` | Project Manager | held |
| `development` | Project Manager | not held |

## Intent

**User story:** As a Jarvis user and Actor working with tasks across custom and shared task lists/folders, I want a visible-lists setting (**default: all task lists active**, unlike Calendar's `@Default`-only default), a `Lists` filter in the Task View analogous to K152+K155 calendars, and direct entrypoints for unassigned (`Personal (no scope)`) tasks (K157), so I see all task lists out of the box, can filter down consistently, and can reach personal/unassigned tasks without a fake Actor.<br>
**Scope:** Included (K157): `packages/pim` (workspace setting e.g. `jarvis.pim.tasks.visible` where **unset = all task lists active**, explicit array restricts to those lists, explicit `[]` = none; `Lists` multi-select filter in the Task View reading/writing that setting; `jarvis_pim_task` list discovery with `visible: boolean`, setting update, and explicit list parameter support, keeping `jarvis-pim` provider-agnostic; **unassigned-tasks entrypoints A + B**: `$(checklist)` icon button `Jarvis: Open Tasks` in the `ACTORS` view header AND a dedicated `TASKS` sidebar view `jarvisTasks` listing personal/unassigned tasks, clicking opens the focused Task View and activating K154's `jarvis.refreshTasks` `view/title` icon); `packages/pim-outlook-com` (discover custom and shared task folders over `ComWorker` and filter/target tasks by list); matching specs (`docs/`), user docs, and unit/webview/acceptance tests. Excluded: Calendar/Mail changes, K107, and any fake `"Unassigned"` Actor.<br>
**Observable outcome:** All discovered task lists (including custom and shared) load by default when unset; users/Actors can narrow down via `jarvis.pim.tasks.visible` and the Task View `Lists` filter (explicit `[]` = none); `jarvis_pim_task` exposes list discovery/visibility and explicit list targeting; `ACTORS` header has a `$(checklist)` icon opening `Jarvis: Open Tasks`, and the `TASKS` sidebar view (`jarvisTasks`) lists personal/unassigned tasks with a working `jarvis.refreshTasks` icon; strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `npm run build`, webview `tsc`, `scripts/check_contract_needs.py` (exit 0 with `User Validation: n/a`), and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 06c2a79e |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ b1d01f0c |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 536296ac |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 4d9ae75e |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ 6115d192 |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 4d9ae75e |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ cd898fb6 |

## Records

### Impact

Impact query: `python C:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py <START> --direction both --depth 2 --flat` (against freshly built `docs/_build/html/needs_id/` from `sphinx-build -W --keep-going -E`) for `<START>` in `REQ_PIM_TASKPROVIDER`, `REQ_PIM_TASKSERVICE`, `REQ_PIM_TASKEDITOR`, `REQ_PIM_TASKTOOL`, `REQ_OLK_TASKPROVIDER`, `SPEC_EXP_TREEREFRESH` (99 unique IDs total, union of results plus start IDs).

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_PIM_TASKPROVIDER`, `SPEC_PIM_ITASKPROVIDER` | update (`approved`) | Add optional `listTaskLists()`, `account`/`list` on `Task`, and optional `TaskQuery` filtering (additive; `JarvisPimApi` stays v2). | b1d01f0c |
| `REQ_PIM_TASKSERVICE`, `SPEC_PIM_TASKSERVICE` | update (`approved`) | Add `jarvis.pim.tasks.visible` workspace setting (no manifest default: unset = all active, explicit `[]` = none), `isTaskListVisible` / `parseVisibleTaskListKey` helpers, and `account`/`list`/`unassignedOnly` filters. | b1d01f0c |
| `REQ_PIM_TASKEDITOR`, `SPEC_PIM_TASKEDITOR` | update (`approved`) | Add leftmost `Lists` multi-select popover in Task View Hybrid Filter Bar, `$(checklist)` button (`jarvis.openTasks`) in `ACTORS` header, and `jarvisTasks` sidebar view for unassigned tasks (`!task.scope`, no fake `"Unassigned"` Actor). | b1d01f0c |
| `REQ_PIM_TASKTOOL`, `SPEC_PIM_TASKTOOL` | update (`approved`) | Add `lists` and `setVisible` actions plus optional `account`/`list` targeting on `get` (explicit `list` bypasses allowlist) and `set`. | b1d01f0c |
| `REQ_OLK_TASKPROVIDER`, `SPEC_OLK_TASKPROVIDER` | update (`approved`) | Discover default (`@Default`), custom, and accessible shared task folders (`DefaultItemType == 3`) over `ComWorker` using short `accountHandle` handles; filter/target folders on `getTasks`/`setTask`. | b1d01f0c |
| `SPEC_EXP_TREEREFRESH` | update (wording) | Note `jarvisTasks` view is now declared by K157 so `jarvis.refreshTasks` is active. | b1d01f0c |
| `SPEC_CFG_MANIFEST`, `SPEC_MOD_PIM_PKG` | update (wording) | Add `jarvis.pim.tasks.visible` to the `"Jarvis PIM"` settings group listings. | b1d01f0c |
| `DOC_MCP`, `DOC_PIM` | user-doc update (Technical Writer) | Document `jarvis.pim.tasks.visible`, Task View `Lists` filter, `jarvis_pim_task` `lists`/`setVisible`/`list`, `ACTORS` header `$(checklist)` icon, and `TASKS` sidebar view in `docs/user guides/pim.md`. | — |
| `AC_OLK_SWITCH_JOURNEY`, `AC_PIM_TASKS_JOURNEY` | unaffected | Existing journeys remain valid. | — |
| `MOD_PIM`, `US_AUT_HEARTBEAT`, `US_EXP_SIDEBAR`, `US_MSG_MCPSERVER`, `US_PIM_CATEGORIES`, `US_PIM_MAILREAD`, `US_PIM_MAILSCOPE`, `US_PIM_PROVIDER_API`, `US_PIM_TASKS` | unaffected | L0 stories and module container stay outcome-only and valid. | — |
| `REQ_ACTOR_MAIL`, `REQ_ACTOR_TREE`, `REQ_ACTOR_WORKTREE`, `REQ_AUT_HEARTBEATVIEW`, `REQ_AUT_SCHEDULER`, `REQ_CFG_MCPPORT`, `REQ_ENG_ACTORCHILDREN`, `REQ_ENG_ACTORLIST`, `REQ_ENG_CONTRACT`, `REQ_EXP_TREEVIEW`, `REQ_MOD_READINESS`, `REQ_MSG_MCPSERVER`, `REQ_MSG_REMINDERS_PERSIST`, `REQ_MSG_REMINDERS_VIEW`, `REQ_OLK_CALENDAR`, `REQ_OLK_CATENABLE`, `REQ_OLK_COMBRIDGE`, `REQ_OLK_ENABLE`, `REQ_OLK_MAILATTACHMENT`, `REQ_OLK_MAILDISCOVER`, `REQ_OLK_MAILREAD`, `REQ_OLK_MAILWRITE`, `REQ_OLK_SCOPEMODE`, `REQ_OLK_SCOPESYNC`, `REQ_OLK_TASKENABLE`, `REQ_OLK_WORKER`, `REQ_PIM_CACHE`, `REQ_PIM_CALENDAR`, `REQ_PIM_CALENDARTOOL`, `REQ_PIM_CALENDARVIEW`, `REQ_PIM_CATTOOL`, `REQ_PIM_CATVIEW`, `REQ_PIM_MAILATTACHMENT`, `REQ_PIM_MAILDISCOVER`, `REQ_PIM_MAILPROVIDER`, `REQ_PIM_MAILSKILL`, `REQ_PIM_MAILTOOL`, `REQ_PIM_MAILWRITE`, `REQ_PIM_SERVICE` | unaffected | Outside K157 scope; Calendar, Mail, and core contracts remain unchanged. | — |
| `SPEC_ACTOR_AUTOMATIONS`, `SPEC_ACTOR_CONTEXTMENU`, `SPEC_ACTOR_FILES`, `SPEC_ACTOR_MAIL`, `SPEC_ACTOR_RECENTFILES`, `SPEC_ACTOR_SCANNER`, `SPEC_ACTOR_SESSIONRESET`, `SPEC_ACTOR_TREE`, `SPEC_AUT_HEARTBEATPROVIDER`, `SPEC_AUT_PAUSECOMMAND`, `SPEC_COM_AUTOMATIONS`, `SPEC_COM_OPEN`, `SPEC_COM_STATE`, `SPEC_ENG_ACTORCHILDREN`, `SPEC_ENG_ACTORCONTEXTTAG`, `SPEC_ENG_ACTORINDICATOR`, `SPEC_ENG_ACTORMARK`, `SPEC_ENG_REGISTER_TOOL`, `SPEC_EXP_COLLAPSEALL`, `SPEC_EXP_EXTENSION`, `SPEC_EXP_REMINDER_OPENFILE`, `SPEC_MOD_MCP_PKG`, `SPEC_MSG_MCPSERVER`, `SPEC_MSG_REMINDERSVIEW`, `SPEC_OLK_CATENABLE`, `SPEC_OLK_COMBRIDGE`, `SPEC_OLK_SCOPEMODE`, `SPEC_OLK_WORKER`, `SPEC_PIM_CACHE`, `SPEC_PIM_CALENDARVIEW`, `SPEC_PIM_CATVIEW`, `SPEC_PIM_IFACE`, `SPEC_PIM_SERVICE`, `SPEC_RES_VIEW`, `SPEC_UI_NEXTTRIGGER` | unaffected | Existing specs remain accurate; `JarvisPimApi` stays v2. | — |
| **Outside script reach:** `packages/pim/package.json`, `src/ITaskProvider.ts`, `TaskService.ts`, `TaskTreeProvider.ts` (new), `TaskViewProvider.ts`, `extension.ts`, `webview/tasks.ts`, `webview/tasks.css` | implementation (Developer) | Declare `jarvis.pim.tasks.visible`, `jarvisTasks` view, `ACTORS` `view/title` `$(checklist)` entry, `jarvis_pim_task` schema updates, unassigned `TaskTreeProvider`, and leftmost `Lists` filter popover. | — |
| **Outside script reach:** `packages/pim-outlook-com/src/OutlookTaskProvider.ts` | implementation (Developer) | Add `listTaskLists()` and list/account filtering/targeting over `ComWorker` reusing `accountHandle`. | — |
| **Outside script reach:** `src/tests/` task-list allowlist, tool, tree-view, and Outlook task tests | tests (Developer / Tester) | Cover unset = all active vs explicit `[]` = none, `lists`/`setVisible`, explicit `list` override, `jarvisTasks` unassigned-only filtering, and `OutlookTaskProvider` discovery/targeting. | — |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| ADR-1: Mirror K152+K155 Calendar allowlist key format (`<provider>:<account>:<list>`) and `scope: "resource"` with no manifest default, using `undefined` => all active (unlike Calendar's `@Default` only) and explicit `[]` => none. | Satisfies User requirement directly while reusing established parsing, handle, and UI popover patterns with zero API breaking changes (`JarvisPimApi` stays v2). | b1d01f0c |
| ADR-2: Provide unassigned-tasks entrypoints A (`$(checklist)` in `ACTORS` header) and B (`jarvisTasks` sidebar view) without creating any fake `"Unassigned"` Actor. | Keeps `listActors()` and Actor Tree honest while activating K154's existing `jarvis.refreshTasks` `view/title` button. | b1d01f0c |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| DDR-1: **USER REVIEW REQUIRED:** `jarvis.pim.tasks.visible` has no manifest default (`undefined` = all discovered task lists active; explicit `[]` = zero lists active). `jarvisTasks` is gated on `jarvis.pim.hasTaskProviders` (mirroring `jarvis.pim.hasCategoryProviders`). | Explicit User choice for K157 (unlike Calendar's `@Default`-only default). | b1d01f0c |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| CI, workflows, packaging, `.gitignore`, `.vscode`, `test-environments` | none | New `packages/pim/src/TaskTreeProvider.ts` is reached by the existing `packages/pim` `build.js` entry (`src/extension.ts`), `webview/tasks.ts`/`tasks.css` already have explicit `webview-build.js` entries (K128), and `OutlookTaskProvider.ts` is bundled by `pim-outlook-com`; `git check-ignore -v` reports the planned source and test paths not ignored. Manifest edits (`jarvis.pim.tasks.visible` with no default, `jarvisTasks` view, `ACTORS` `view/title` `$(checklist)` entry, `jarvis_pim_task` schema and `modelDescription`) are static Developer edits (pattern sources: `jarvis.pim.calendar.visible`, `jarvisCategories` view and `jarvis.refreshCategories`, K152/K154); no CI or tooling change. `git grep` for `tasks.visible`, `jarvisTasks`, `refreshTasks` over `test-environments scripts .github/workflows .vscode` finds nothing. `git diff <base> HEAD --stat` over `.github .gitignore packages scripts .vscode test-environments package.json package-lock.json` is empty. | 536296ac |
| Tests the Change will break (Developer handoff) | named | `pim-provider-api.test.ts:295-300` pins the exact `jarvis.pim.*` settings key list (add `jarvis.pim.tasks.visible`; no manifest default, `scope: "resource"`). `pim-categories-default.test.ts:37-39` finds views by id (`jarvisCategories`), so a new `jarvisTasks` entry must keep `when` `jarvis.pim.hasTaskProviders` and the set-context call must mirror `hasCategoryProviders` (`pim-provider-lifecycle-system.test.ts:84,104,109`; the `PIM` mock must accept the new context key). `refresh-command-menu-invariant.test.ts:59,69` already requires `jarvis.refreshTasks` bound to `view == jarvisTasks`, so declare that exact view id. `pim-provider-api.test.ts:107-113` and `pim-tasks-in-actors.test.ts:166` call `service.getTasks()` with no allowlist: the all-active default must keep them green, and the `pim-provider-lifecycle-system.test.ts:79-83` task lists via `jarvis_pim_task` must still return `['A','B']`. `pim-tasks-in-actors.test.ts:230-235` scans `webview/tasks.ts`/`tasks.css`/`TaskViewProvider.ts` (no `innerHTML`, no `http(s)://`, CSP `default-src 'none'`): build the `Lists` popover with DOM APIs. `pim-tasks-in-actors.test.ts:248-306` drives `OutlookTaskProvider` over `fakeSpawn` (reuse it for `listTaskLists`) and forbids `child_process.execFile` in `OutlookTaskProvider.ts`. `__mocks__/vscode.ts` has no config `update` or view-state driver, so `setVisible` needs a local stub for `getConfiguration().update`; no test pins the `jarvis_pim_task` schema or `modelDescription`, but keep the `jarvis_pim:` prefix and, like the sibling tools, a `modelDescription` of at most 400 characters. | 536296ac |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Admin | `git diff <base> HEAD --stat -- .github .gitignore packages scripts .vscode test-environments package.json package-lock.json` | Empty (K157 Architecture commits touch only `docs/` and the Contract). | 536296ac |
| Admin | `npx vitest run --testTimeout=60000 pim- refresh-command-menu manifest-invariant tool-reference-namespace` | 23 files, 550/550 tests passed. | 536296ac |
| Admin | `npm run lint`; `npx tsc -p packages/pim/webview --noEmit`; `npx tsc -p packages/pim-outlook-com --noEmit` | 0 errors, 0 warnings; both type-checks clean. | 536296ac |
| Admin | `python scripts/check_contract_needs.py --contract docs/changes/pim-task-lists-allowlist.md --base <merge-base>` | Exit 1 with only the 10 expected AC-3 `approved` findings (`REQ_OLK_TASKPROVIDER`, `REQ_PIM_TASK{EDITOR,PROVIDER,SERVICE,TOOL}` and their `SPEC_*` counterparts); advance to `implemented` during Implementation. | 536296ac |
| Architect | `sphinx-build -b html docs docs\_build\html -W --keep-going -E -q` | Exit 0, zero warnings (intersphinx lines filtered). | b1d01f0c |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | 3 files passed, 24/24 tests passed. | b1d01f0c |
| Developer | `npm run build`; `npx tsc -p packages/pim/webview --noEmit`; `node packages/pim/webview-build.js`; `npm run lint` | All exit 0; 0 warnings (`tasks.js` 47.4kb, `tasks.css` 20.4kb). | 7924382d |
| Developer | `npx vitest run --testTimeout=60000 pim- refresh-command-menu manifest-invariant tool-reference-namespace contributed-commands-registered` | 25 files passed, 562/562 tests passed. | 7924382d |
| Developer | `python scripts/check_contract_needs.py --contract docs/changes/pim-task-lists-allowlist.md --base 06c2a79eb8ef0adbef8980542758138e04e0b708` | Exit 0, zero findings. | 7924382d |
| Technical Writer | `docs\build.ps1 -Clean`; `npx vitest run src/tests/extension-readiness-disclosure.test.ts` | Build exit 0; 7/7 passed. | 6115d192 |
| Tester | `npm run build`; `npx tsc -p packages/pim/webview --noEmit`; `node packages/pim/webview-build.js`; `npm run lint` | All exit 0; 0 warnings (`--max-warnings=0`). `tasks.js` 47.4kb, `tasks.css` 20.4kb. | 6115d192 |
| Tester | Real PowerShell 5.1 syntax parse (`Parser::ParseInput`) on all 5 exported `OutlookTaskProvider` scripts via `$env:PROBE_SRC` | **FAIL** on `GET_TASKS_SCRIPT`: `InvalidVariableReferenceWithDrive: line 36 col 22 \| $acct: \| Variable reference is not valid.` (`packages/pim-outlook-com/src/OutlookTaskProvider.ts:147`). Other 4 scripts (`LIST_TASK_LISTS_SCRIPT`, `SET_TASK_SCRIPT`, `MODIFY_TASK_SCRIPT`, `DELETE_TASK_SCRIPT`) `OK`. | 6115d192 |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2` | 128/129 files passed (2150 passed, 3 skipped); 1 unrelated Windows `EPERM` rename flake in `src/tests/kanban-write-handlers.test.ts` (T-15). | 6115d192 |
| Tester | `npx vitest run --testTimeout=60000 src/tests/kanban-write-handlers.test.ts` (flake rerun) | 1/1 file passed (27 passed, 1 skipped). | 6115d192 |
| Tester | `python scripts/check_contract_needs.py --contract docs/changes/pim-task-lists-allowlist.md --base 06c2a79eb8ef0adbef8980542758138e04e0b708` | Exit 0, zero findings. | 6115d192 |
| Developer | `npx tsc -p packages/pim-outlook-com --noEmit`; `npm run lint`; `npx vitest run --testTimeout=60000 pim-task-lists` (T1-1 fix, real PS 5.1 `Parser::ParseInput` on all 5 scripts) | Exit 0, 0 warnings; 1 file passed, 6/6 tests passed. | 4d9ae75e |
| Tester | DOM/CSP grep (`packages/pim/webview/tasks.ts`, `tasks.css`) | Zero `innerHTML`/`outerHTML`/`eval`/`document.write`/remote URLs (only SVG namespace URI). | 6115d192 |
| Tester | `npm run build`; `npm run lint` (re-test after T1-1) | Both exit 0; 0 warnings (`--max-warnings=0`). | 4d9ae75e |
| Tester | Real PowerShell 5.1 syntax parse (`Parser::ParseInput`) on all 5 exported `OutlookTaskProvider` scripts via `$env:PROBE_SRC` (re-test after T1-1) | All 5 `OK` (`LIST_TASK_LISTS_SCRIPT`, `GET_TASKS_SCRIPT`, `SET_TASK_SCRIPT`, `MODIFY_TASK_SCRIPT`, `DELETE_TASK_SCRIPT`). | 4d9ae75e |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2` (re-test after T1-1) | 129/129 files passed (2152 passed, 3 skipped); zero flakes (includes new PS 5.1 parse test). | 4d9ae75e |
| Tester | `python scripts/check_contract_needs.py --contract docs/changes/pim-task-lists-allowlist.md --base 06c2a79eb8ef0adbef8980542758138e04e0b708` (re-test) | Exit 0, zero findings. | 4d9ae75e |
| Tester | UI/doc wording check (`docs/user guides/pim.md` vs `tasks.ts`, `TaskTreeProvider.ts`, `packages/pim/package.json`) | Verified `Lists` leftmost in filter bar, default lists first then alphabetical, `All`/`None`, `jarvisTasks` view (`hasTaskProviders`), and `ACTORS` `$(checklist)` button (`jarvis.openTasks`). Live EDH walkthrough not run by Tester. | 4d9ae75e |
| Quality | `analyze_mece.py <NEED> --scope same-document` and `analyze_trace.py <NEED> --direction both --depth 2` across all 13 changed Needs + semantic review of diff (`06c2a79e..4d9ae75e`) | Full for stated scope: 0 MECE findings, 0 Trace findings, 0 unresolved targets; REQ → SPEC → code → manifests → tests → user docs semantically consistent; T1-1 verified fixed. | 4d9ae75e |
| Quality | `python scripts/check_contract_needs.py --contract docs/changes/pim-task-lists-allowlist.md --base 06c2a79eb8ef0adbef8980542758138e04e0b708` | Exit 0, zero findings. | 09ddf57c |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | Blocker | Implementation | Developer | T1-1: `packages/pim-outlook-com/src/OutlookTaskProvider.ts:147` in `GET_TASKS_SCRIPT` writes `$pair = "$acct:$listName"`. PowerShell parses `$acct:` as a drive-qualified variable reference and throws `InvalidVariableReferenceWithDrive` at parse time, breaking every live Outlook `getTasks` call. Fix to `${acct}:$listName` or `$acct + ':' + $listName`. | 6115d192 |
| 1 | — | Quality Review | Quality | `proceed` (`USER REVIEW REQUIRED`: DDR-1 `jarvis.pim.tasks.visible` unset = all active / `[]` = none, `jarvisTasks` gated on `jarvis.pim.hasTaskProviders`). All 5 Quality-owned Goals checked (T1-1 resolved @ `4d9ae75e`); `check_contract_needs.py` exit 0. | 4d9ae75e |
