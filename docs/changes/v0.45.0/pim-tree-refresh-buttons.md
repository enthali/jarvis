# Change Contract: pim-tree-refresh-buttons

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-12-20<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/pim-tree-refresh-buttons<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-20 22:48 | Project Manager | Architect | User approved Intent & Release (unattended, User Validation n/a) at 2026-12-20 22:48; includes generic Tree-Refresh spec rule + invariant test + OutlookCategoryProvider on ComWorker. |
| 2026-12-20 22:51 | Architect | Admin | Architecture & Specification done @ 74f8be9f: new `REQ_EXP_TREEREFRESH` / `SPEC_EXP_TREEREFRESH` (cross-package Tree-Refresh rule + invariant test), linked from `REQ_ACTOR_TREE`, `REQ_AUT_HEARTBEATVIEW`, `REQ_PIM_CATVIEW`; `REQ_OLK_COMBRIDGE` / `SPEC_OLK_COMBRIDGE` moved onto shared persistent `ComWorker`. Flagged: `jarvisTasks` view is not declared in `packages/pim/package.json` yet (K128), so DDR-1 records adding the `view/title` entry per Scope (2). Strict Sphinx (`-W`) and 3 spec Vitest suites (24/24) green. Next: Infrastructure Impact. |
| 2026-12-20 22:54 | Admin | Developer | Infrastructure Impact done @ 944efb62: no infrastructure change (empty infra diff; baseline 9 suites/87 tests, lint, compile green). Developer: add `view/title` entries in `packages/pim/package.json` (pattern `jarvis.refreshHeartbeat`, `packages/core/package.json:184`); new `src/tests/refresh-command-menu-invariant.test.ts` counts only commands hidden by `commandPalette` `when: false` (kanban `refreshKanbanBoard` is not hidden); pass the existing `worker` from `OutlookProvider.ts:88` into `OutlookCategoryProvider` and test it with `fakeSpawn` (`src/tests/fakeComWorker.ts`); move the 5 `approved` Needs to `implemented`. |
| 2026-12-20 22:57 | Developer | Technical Writer | Implementation done @ 43a267fe: added `view/title` navigation entries for `jarvis.refreshCategories` (`view == jarvisCategories`) and `jarvis.refreshTasks` (`view == jarvisTasks`), moved `OutlookCategoryProvider` onto shared `ComWorker` with JSON `$in` inputs, added `src/tests/refresh-command-menu-invariant.test.ts`, and moved the 5 Needs to `implemented`. `npm run build`, `npm run lint`, 6 targeted Vitest files (40/40), and `check_contract_needs.py` (exit 0) all green. Next: User Documentation. |
| 2026-12-20 23:01 | Technical Writer | Quality | User Documentation done @ 80faa4ef: `pim.md` Categories section and `packages/pim/README.md` name the title-bar refresh icon; no setting or command name changed; docs build and disclosure test green. Next: Quality Review. |
| 2026-12-20 23:02 | Quality | Tester | Acceptance Testing is still open; handing over to Tester@Crew1 for Acceptance Testing (domain checks, adversarial walkthroughs, full Vitest suite gate) before Quality Review. |
| 2026-12-20 23:07 | Tester | Quality | Acceptance Testing done @ 80faa4ef (code 43a267fe): build, lint (0 warnings), PS 5.1 parse of all 4 category scripts, `check_contract_needs.py` (exit 0), domain review, and full Vitest gate (121/122, 2 unrelated EPERM flakes in `resource-mutex.test.ts` passed 22/22 on rerun). Live EDH icon and COM category round-trip not run. Next: Quality Review. |
| 2026-12-20 23:11 | Quality | Project Manager | Quality Review `proceed` (`USER REVIEW REQUIRED` for DDR-1). All 5 Quality-owned Goals checked; MECE/Trace (7 Needs, 0 findings, 0 unresolved) and semantic review passed; `check_contract_needs.py` exit 0. Next: Integration & Closure. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew1 | Project Manager | released |
| `development` | Project Manager | released |

## Intent

**User story:** As a Jarvis user viewing Jarvis trees (especially `CATEGORIES` and `TASKS`), I want one generic Tree-Refresh rule referenced by every Jarvis tree, working `view/title` refresh icons on `CATEGORIES` and `TASKS`, an automated invariant test preventing orphaned hidden `refresh*` commands, and reliable category loading over the persistent Outlook COM worker (K154), so I can always refresh trees manually and avoid empty `no categories` views after slow startups.<br>
**Scope:** Included (K154): (1) generic Tree-Refresh requirement/spec rule under `docs/requirements/req_exp.rst` / `docs/design/spec_exp.rst` (extending `REQ_EXP_TREEVIEW` or sibling Need) referenced by Jarvis tree Needs (`ACTORS`, `HEARTBEAT`, `CATEGORIES`, `TASKS`, and assessing `REMINDERS`); (2) `packages/pim/package.json` (add `view/title` entries for `jarvis.refreshCategories` on `jarvisCategories` and `jarvis.refreshTasks` on `jarvisTasks`); (3) automated invariant test in `src/tests/` ensuring no `refresh*` command hidden from `commandPalette` lacks a `view/title` or `editor/title` menu entry; (4) `packages/pim-outlook-com/src/OutlookCategoryProvider.ts` (reuse persistent `ComWorker` instead of one-shot `execFile('powershell')` with 10 s timeout); matching specs, user docs if affected, and tests. Excluded: unrelated calendar/mail changes and K128 (Tasks in Actors).<br>
**Observable outcome:** Generic Tree-Refresh rule exists in `req_exp.rst`/`spec_exp.rst` and is referenced by Jarvis trees; `CATEGORIES` and `TASKS` headers show working refresh icons; the invariant test guards all `refresh*` commands across packages; `OutlookCategoryProvider` uses the persistent COM worker; strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `npm run build`, `scripts/check_contract_needs.py` (exit 0 with `User Validation: n/a`), and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ a72561b5 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 74f8be9f |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 944efb62 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 43a267fe |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ 80faa4ef |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 80faa4ef |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ a3005821 |

## Records

### Impact

Impact query: `python C:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py <START> --direction both --depth 2 --flat --no-build` for `<START>` in `REQ_EXP_TREEREFRESH`, `SPEC_OLK_COMBRIDGE` (75 unique IDs total, union of results plus start IDs).

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_EXP_TREEREFRESH` | new (`approved`) | Generic rule requiring `view/title` `$(refresh)` buttons for tree views with manual refresh commands, plus cross-package invariant test for hidden `refresh*` commands. | 74f8be9f |
| `SPEC_EXP_TREEREFRESH` | new (`approved`) | Cross-package tree-refresh table (`jarvisActors`, `jarvisHeartbeat`, `jarvisCategories`, `jarvisTasks`, `jarvisReminders`) and invariant test specification mirroring `SPEC_EXP_COLLAPSEALL`. | 74f8be9f |
| `REQ_OLK_COMBRIDGE` | update (`approved`) | AC-2 moves `OutlookCategoryProvider` from one-shot `execFile('powershell')` (10 s timeout) to the shared persistent `ComWorker` (`REQ_OLK_WORKER`), passing inputs via JSON `$in`. | 74f8be9f |
| `SPEC_OLK_COMBRIDGE` | update (`approved`) | Constructor takes `(log, worker: ComWorker)` from `OutlookProvider.ts`; scripts use worker `$ol` and JSON `$in` with `ComWorker` dynamic timeouts and `PimError` handling. | 74f8be9f |
| `REQ_PIM_CATVIEW` | update (`approved`) | Linked to `REQ_EXP_TREEREFRESH`; `packages/pim/package.json` is missing the `view/title` entry already required by `SPEC_PIM_CATVIEW`. | 74f8be9f |
| `REQ_ACTOR_TREE` | update (link only) | Linked to `REQ_EXP_TREEREFRESH`; `jarvis.rescan` already has `view/title` in `packages/core/package.json`. | 74f8be9f |
| `REQ_AUT_HEARTBEATVIEW` | update (link only) | Linked to `REQ_EXP_TREEREFRESH`; `jarvis.refreshHeartbeat` already has `view/title` in `packages/core/package.json`. | 74f8be9f |
| `REQ_MSG_REMINDERS_VIEW`, `SPEC_MSG_REMINDERSVIEW` | assessed (unaffected) | Reminders updates live via `AhpAutomationsPort.onChanged` with no manual refresh command; noted in `SPEC_EXP_TREEREFRESH` table. | 74f8be9f |
| `DOC_CORE`, `DOC_PIM` | assessed (Technical Writer) | Check `docs/user guides/pim.md` for refresh button wording on Categories (no new setting or command name). | — |
| `MOD_ACTOR`, `REQ_ACTOR_AUTOMATIONS`, `REQ_ACTOR_CONTEXTACTIONS`, `REQ_ACTOR_CREATE`, `REQ_ACTOR_CREATETOOL`, `REQ_ACTOR_FILES_TREE`, `REQ_ACTOR_MAIL`, `REQ_ACTOR_RECENTFILES`, `REQ_ACTOR_SCHEMA`, `REQ_ACTOR_WORKTREE`, `REQ_AUT_PAUSE`, `REQ_CFG_FOLDERPATHS`, `REQ_CFG_SCANINTERVAL`, `REQ_CFG_TOGGLES`, `REQ_COM_AUTOMATIONS`, `REQ_ENG_ACTORINDICATOR`, `REQ_ENG_ACTORMARK`, `REQ_EXP_ACTIVITYBAR`, `REQ_EXP_REACTIVECACHE`, `REQ_EXP_TREEVIEW`, `REQ_FLOW_WEBVIEWPANEL`, `REQ_MSG_EXPLORER`, `REQ_OLK_MAILREAD`, `REQ_OLK_TASKPROVIDER`, `REQ_OLK_WORKER`, `REQ_PIM_API`, `REQ_PIM_CALENDARVIEW`, `REQ_PIM_PROVIDER`, `REQ_PIM_SERVICE`, `REQ_RES_VIEW` | unaffected | Existing requirements already compatible; no behavior change needed. | — |
| `SPEC_ACTOR_SCANNER`, `SPEC_ACTOR_TREE`, `SPEC_AUT_HEARTBEATPROVIDER`, `SPEC_EXP_COLLAPSEALL`, `SPEC_EXP_EXTENSION`, `SPEC_MOD_PIM_OLK_PKG`, `SPEC_MSG_TREEPROVIDER`, `SPEC_OLK_ACTORMAIL`, `SPEC_OLK_CALENDAR`, `SPEC_OLK_CATENABLE`, `SPEC_OLK_MAILREAD`, `SPEC_OLK_SCOPEMODE`, `SPEC_OLK_SCOPESYNC`, `SPEC_OLK_SETTINGS`, `SPEC_OLK_TASKPROVIDER`, `SPEC_OLK_WORKER`, `SPEC_PIM_CATVIEW`, `SPEC_PIM_IFACE`, `SPEC_PIM_ITASKPROVIDER`, `SPEC_PIM_SERVICE`, `SPEC_PIM_TASKEDITOR`, `SPEC_UI_NEXTTRIGGER` | unaffected | Existing specs already match (`SPEC_PIM_CATVIEW` already specifies `view/title` for `jarvis.refreshCategories`; `SPEC_OLK_WORKER` defines the reused worker). | — |
| `US_ACTOR_ACTORS`, `US_ACTOR_TREE`, `US_AUT_HEARTBEAT`, `US_AUT_HEARTBEATTREE`, `US_DEV_LOGGING`, `US_EXP_SIDEBAR`, `US_FLOW_CHORDVIEW`, `US_FLOW_LOGVIEWER`, `US_MSG_TREE`, `US_PIM_CATEGORIES`, `US_PIM_CATVIEW`, `US_RES_VIEW` | unaffected | L0 stories carry outcomes only. | — |
| **Outside script reach:** `packages/pim/package.json` | implementation (Developer) | Add `view/title` entries for `jarvis.refreshCategories` (`view == jarvisCategories`) and `jarvis.refreshTasks` (`view == jarvisTasks`), group `navigation`. | — |
| **Outside script reach:** `packages/pim-outlook-com/src/OutlookCategoryProvider.ts`, `OutlookProvider.ts` | implementation (Developer) | Reuse the shared `ComWorker` created in `OutlookProvider.ts` instead of one-shot `execFile('powershell')` (10 s timeout); pass inputs as JSON `$in`. | — |
| **Outside script reach:** `src/tests/refresh-command-menu-invariant.test.ts` | new test (Developer) | Automated invariant test checking all workspace manifests so no hidden `refresh*` command lacks a `view/title` or `editor/title` entry. | — |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| ADR-1: Reuse the existing provider-owned `ComWorker` in `OutlookCategoryProvider` (`new OutlookCategoryProvider(log, worker)` in `OutlookProvider.ts`) rather than spawning a second worker or per-call PowerShell process. | Avoids redundant PowerShell cold-starts and 10 s timeouts during Outlook startup, keeps a single serialized COM session per provider, and reuses `ComWorker`'s existing `dispose()` and dynamic timeouts (30 s / 60 s). | 74f8be9f |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| DDR-1: **USER REVIEW REQUIRED:** `packages/pim/package.json` declares `jarvis.refreshTasks` (hidden from `commandPalette`), but no `jarvisTasks` view exists in `views.jarvis-explorer` yet (K128 is excluded). Following Scope (2), add the `view/title` entry with `when: "view == jarvisTasks"` so the invariant test passes and the button lights up automatically if/when K128 adds the view. | Simplest reversible path matching Scope (2) in `unattended` mode without touching K128 or deleting a registered command. | 74f8be9f |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| CI, `.github`, `.gitignore`, `package.json`, `package-lock.json`, `scripts`, `.vscode`, `test-environments`, packaging | none | `git diff <merge-base> HEAD --stat` over these paths is empty; no new packages, settings keys or build steps. The Developer's `packages/pim/package.json` `view/title` entries are static manifest edits of existing commands (`jarvis.refreshCategories`, `jarvis.refreshTasks`, pattern source `jarvis.refreshHeartbeat` in `packages/core/package.json:184`). | 944efb62 |
| New test `src/tests/refresh-command-menu-invariant.test.ts` | none | Matched by `vitest.config.ts` include `src/tests/**/*.test.ts` and not git-ignored (`git check-ignore` empty); no runner or CI step needed. Scope for the Developer: only commands hidden via `commandPalette` `when: "false"` count (core `jarvis.refreshHeartbeat` and the two pim commands qualify; `jarvis.refreshKanbanBoard` is not hidden and already has `editor/title`; `jarvis.rescan` is not a `refresh*` name). | 944efb62 |
| `OutlookCategoryProvider` on `ComWorker` | none | Source is reached by the `pim-outlook-com` `build.js` entry via `OutlookProvider.ts:88`, the only constructor call (`new OutlookCategoryProvider(log as never)`, needs `worker`, which `OutlookProvider.ts` already owns). `src/tests/fakeComWorker.ts` (`fakeSpawn`) already stands in for the worker, so new category tests reuse it. No existing test constructs the provider; `pim-categories-default.test.ts:44` and `pim-provider-api.test.ts:289` only assert that `jarvis-pim` source does not mention it (stay true). `OutlookTaskProvider` still uses one-shot `execFile` and is out of scope. | 944efb62 |
| Needs check | assessment | `check_contract_needs.py` exit 1: 5 `approved` findings (AC-3: `REQ_EXP_TREEREFRESH`, `SPEC_EXP_TREEREFRESH`, `REQ_OLK_COMBRIDGE`, `SPEC_OLK_COMBRIDGE`, `REQ_PIM_CATVIEW`), all Developer status moves; no AC-9 hits. | 944efb62 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `sphinx-build -b html docs docs\_build\html -W --keep-going -E -q` | Exit 0, zero warnings (intersphinx lines filtered). | 74f8be9f |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | 3 files passed, 24/24 tests passed. | 74f8be9f |
| Admin | `npx vitest run --testTimeout=60000 manifest-invariant pim-categories-default pim-provider-api outlook-com-worker actor-mark message-flow-manifest message-tree-delivery-state ahp-interface-surface` (baseline) | 9 files passed, 87/87 tests passed. | 944efb62 |
| Admin | `npm run lint`; `npm run compile:packages` | Exit 0 (`--max-warnings=0`); compile clean. | 944efb62 |
| Admin | `git diff <merge-base> HEAD --stat -- .github .gitignore packages scripts .vscode test-environments package.json package-lock.json` | Empty. | 944efb62 |
| Admin | `python scripts/check_contract_needs.py --contract docs/changes/pim-tree-refresh-buttons.md --base <merge-base>` | Exit 1 with 5 AC-3 (`approved`) findings, none infrastructure. | 944efb62 |
| Developer | `npm run build`; `npm run lint` | Exit 0 (`--max-warnings=0`). | 43a267fe |
| Developer | `npx vitest run --testTimeout=60000 refresh-command-menu-invariant manifest-invariant pim-categories-default pim-provider-api outlook-com-worker` | 6 files passed, 40/40 tests passed. | 43a267fe |
| Developer | `python scripts/check_contract_needs.py --contract docs/changes/pim-tree-refresh-buttons.md --base 7718f4cc2ca1e1aff0d2e3f8d31ce469b2e8e2fa` | Exit 0, zero findings. | 43a267fe |
| Technical Writer | `docs\build.ps1 -Clean`; `npx vitest run src/tests/extension-readiness-disclosure.test.ts` | Build exit 0; 7/7 passed. Written from the spec; refresh icon not seen live. | 80faa4ef |
| Tester | `npm run build`; `npm run lint` | Both exit 0; 0 warnings (`--max-warnings=0`). | 80faa4ef |
| Tester | Real PowerShell 5.1 syntax parse (`Parser::ParseInput`) on all 4 exported `OutlookCategoryProvider` scripts (`GET_CATEGORIES_SCRIPT`, `SET_CATEGORY_SCRIPT`, `DELETE_CATEGORY_SCRIPT`, `RENAME_CATEGORY_SCRIPT`) via `$env:PROBE_SRC` | `OK:GET_CATEGORIES_SCRIPT`, `OK:SET_CATEGORY_SCRIPT`, `OK:DELETE_CATEGORY_SCRIPT`, `OK:RENAME_CATEGORY_SCRIPT`. | 80faa4ef |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2` | 121/122 files passed (2101 passed, 3 skipped); 2 unrelated Windows `EPERM` rename flakes in `src/tests/resource-mutex.test.ts`. | 80faa4ef |
| Tester | `npx vitest run --testTimeout=60000 src/tests/resource-mutex.test.ts` (flake rerun) | 1/1 file passed (22/22 tests passed). | 80faa4ef |
| Tester | `python scripts/check_contract_needs.py --contract docs/changes/pim-tree-refresh-buttons.md --base 7718f4cc2ca1e1aff0d2e3f8d31ce469b2e8e2fa` | Exit 0, zero findings. | 80faa4ef |
| Tester | Domain diff & manifest walkthrough (`packages/pim/package.json`, `OutlookCategoryProvider.ts`, `OutlookProvider.ts`, `refresh-command-menu-invariant.test.ts`) | Confirmed `icon: "$(refresh)"`, `view/title` `navigation` entries for `jarvisCategories` and `jarvisTasks`, shared `ComWorker` wiring with JSON `$in` and no `execFile`/`New-Object -ComObject`. Note: `jarvisTasks` view does not exist yet (K128, DDR-1); live EDH icon rendering and live COM round-trip not run. | 80faa4ef |
| Quality | `analyze_mece.py <NEED> --scope same-document` and `analyze_trace.py <NEED> --direction both --depth 2` across all 7 changed/linked Needs (`REQ_EXP_TREEREFRESH`, `SPEC_EXP_TREEREFRESH`, `REQ_OLK_COMBRIDGE`, `SPEC_OLK_COMBRIDGE`, `REQ_PIM_CATVIEW`, `REQ_ACTOR_TREE`, `REQ_AUT_HEARTBEATVIEW`) + semantic review of diff (`7718f4cc..80faa4ef`) | Full for stated scope: 0 MECE findings, 0 Trace findings, 0 unresolved targets; US → REQ → SPEC → code → tests → user docs semantically consistent. Minor observation: `SPEC_OLK_COMBRIDGE` script snippet uses `$in.nameOrId`/`$in.oldNameOrId`/`'[]'` while `OutlookCategoryProvider.ts` uses `$in.name`/`$in.oldName`/`null`-handled `ConvertTo-Json` (consistent internally). | 80faa4ef |
| Quality | `python scripts/check_contract_needs.py --contract docs/changes/pim-tree-refresh-buttons.md --base 7718f4cc2ca1e1aff0d2e3f8d31ce469b2e8e2fa` | Exit 0, zero findings. | b4fccea2 |
| Project Manager | `check_contract_needs.py` (exit 0), squash-merge `feature/pim-tree-refresh-buttons` into `development` (`a3005821`), `contract_stats.py` (`.syspilot/stats/pim-tree-refresh-buttons-stat.md`), push `origin/development`, detach `Crew1` onto `development`, release locks | Pass (`USER REVIEW REQUIRED`: DDR-1 `view/title` entry for `jarvis.refreshTasks` on undeclared `jarvisTasks` view) | a3005821 |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | — | Quality Review | Quality | `proceed` (`USER REVIEW REQUIRED`: DDR-1 `view/title` entry for `jarvis.refreshTasks` on undeclared `jarvisTasks` view per Scope (2)). All 5 Quality-owned Goals checked; `check_contract_needs.py` exit 0. | 80faa4ef |
