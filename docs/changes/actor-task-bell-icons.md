# Change Contract: actor-task-bell-icons

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-21<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/actor-task-bell-icons<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-21T20:26Z | Project Manager | Architect | K167 initialized & released by User (`backlog_and_start_now`, `colorUrgent=true`, unattended, User Validation n/a) — distinguish due-soon (`bell`) from overdue/due-today (`bell-dot` + warning color on row indicator) |
| 2026-12-21 21:28 | Architect | Admin | Architecture & Specification done @ 99e95e20: updated `REQ_ACTOR_MAIL` AC-6/AC-22 and `SPEC_ACTOR_MAIL` (`bell-dot` + `ThemeColor('charts.orange')` for urgent priority 3, `bell` for soon priority 1, matching `charts.red`/`charts.blue` Actor tree palette; `jarvis.sendActorTaskUrgent` -> `$(bell-dot)`, `jarvis.sendActorTaskSoon` -> `$(bell)`; `jarvis.openTasks` and `jarvis_pim_task` remain `$(checklist)`). Priority tiers unchanged. Fresh Sphinx (`-W`), fresh Impact query (139 IDs), and 3 spec Vitest suites (24/24) green. Next: Infrastructure Impact. |
| 2026-12-21 21:32 | Admin | Developer | Infrastructure Impact done @ 1ef75b37: none. Baseline 26 suites/588 tests, lint, pim `tsc` green; 2 expected AC-3 findings. Pins to update: `pim-tasks-in-actors.test.ts:126-144` (`checklist` -> `bell-dot`/`bell`), add manifest icon assertions to `actor-task-quick-send.test.ts`. Next: Implementation. |
| 2026-12-21 21:35 | Developer | Technical Writer | Implementation done @ bdf0b29f: `ActorTaskStatus.ts` emits `ThemeIcon('bell-dot', new ThemeColor('charts.orange'))` (priority 3) and `ThemeIcon('bell')` (priority 1); `packages/pim/package.json` updates `jarvis.sendActorTaskUrgent` to `$(bell-dot)`, `jarvis.sendActorTaskSoon` to `$(bell)`, and aligns their two quick-send setting descriptions (`jarvis.openTasks` and `jarvis_pim_task` stay `$(checklist)`). Updated `pim-tasks-in-actors.test.ts`, added manifest icon assertions in `actor-task-quick-send.test.ts`, and moved `REQ/SPEC_ACTOR_MAIL` to `implemented`. Build, lint (0 warnings), 26 Vitest suites (588/588), and `check_contract_needs.py` (exit 0) green. Next: User Documentation. |
| 2026-12-21 21:40 | Technical Writer | Quality | User Documentation done @ f3af9a1b: `pim.md`, `packages/pim/README.md` and root `README.md` renamed the Actor task icon and quick-send buttons to orange `bell-dot` (urgent) / `bell` (soon); title-bar and Task View `checklist` wording unchanged. |
| 2026-12-21 21:41 | Quality | Tester | Acceptance Testing is still open; handing over to Tester@Crew1 for Acceptance Testing (domain checks, adversarial walkthroughs, UI/doc wording check, full Vitest suite gate) before Quality Review. |
| 2026-12-21 21:41 | Tester | Quality | Acceptance Testing done @ f3af9a1b (code bdf0b29f): build, lint (0 warnings), `check_contract_needs.py` (exit 0), grep/diff/doc wording check (`bell-dot` orange / `bell` icons, `checklist` kept on `jarvis.openTasks` and `jarvis_pim_task`), and full Vitest gate (130/130 files, 2167 passed, 3 skipped; zero flakes). Live EDH visual check not run by Tester. Next: Quality Review. |
| 2026-12-21 21:45 | Quality | Project Manager | Quality Review `proceed`. All 5 Quality-owned Goals checked; MECE/Trace (2 Needs, 0 findings, 0 unresolved) and semantic review passed; `check_contract_needs.py` exit 0. Next: Integration & Closure. |
| 2026-12-21T20:44Z | Project Manager | — | Closed: squash `d4d8c073` on `development`, statistics recorded, pushed to `origin/development`. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew1` | Project Manager | held |
| `development` | Project Manager | not held |

## Intent

**User story:** As a Jarvis user scanning the Actor tree, I want overdue/due-today tasks to use a distinct `bell-dot` icon (with warning color on the row indicator) and upcoming tasks (due in 1–3 days) to use a `bell` icon, instead of both sharing `checklist`, so I can tell urgent tasks apart from upcoming ones at a glance (K167).<br>
**Scope:** Included (K167): `packages/pim` only — (1) in `src/ActorTaskStatus.ts`, use `new vscode.ThemeIcon('bell-dot', new vscode.ThemeColor('charts.orange'))` (or appropriate warning/attention `ThemeColor` decided by Architect — consistent with the existing Actor tree palette) for `urgent` (overdue/due today, priority 3) and `new vscode.ThemeIcon('bell')` for `soon` (due in 1–3 days, priority 1), keeping the 4-tier priority ranking unchanged (`flag: 4 > task overdue/today: 3 > mail unread: 2 > task due<=3d: 1`); (2) in `packages/pim/package.json`, change `jarvis.sendActorTaskUrgent` icon to `$(bell-dot)` and `jarvis.sendActorTaskSoon` icon to `$(bell)` (leaving `jarvis.openTasks` and `jarvis_pim_task` on `$(checklist)`); update matching specs (`docs/`), user docs (`docs/user guides/pim.md`, `packages/pim/README.md` where icon names are mentioned), and targeted unit/regression tests. Excluded: changing indicator priority tiers, changing mail icons, `packages/core`, or Task View webview badges.<br>
**Observable outcome:** In the Actor tree, an Actor whose top indicator comes from an overdue/due-today task shows `bell-dot` with warning `ThemeColor`, while one from an upcoming (`<=3d`) task shows `bell`; the inline quick-send button shows `$(bell-dot)` for urgent tasks and `$(bell)` for upcoming tasks; `jarvis.openTasks` and `jarvis_pim_task` stay `$(checklist)`. Strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `npm run build`, `scripts/check_contract_needs.py` (exit 0 with `User Validation: n/a`), and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 2dd9da36 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 99e95e20 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 1ef75b37 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ bdf0b29f |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ f3af9a1b |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ f3af9a1b |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ d4d8c073 |

## Records

### Impact

Impact query: `python C:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py <START> --direction both --depth 2 --flat` (against freshly built `docs/_build/html/needs_id/` from `sphinx-build -W --keep-going -E`) for `<START>` in `REQ_ACTOR_MAIL`, `SPEC_ACTOR_MAIL` (139 unique IDs total, union of results plus start IDs).

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_ACTOR_MAIL`, `SPEC_ACTOR_MAIL` | update (`approved`) | Replace `checklist` with `bell-dot` (`ThemeColor('charts.orange')` on the row indicator) for overdue/due-today tasks (priority 3) and `bell` for upcoming 1–3d tasks (priority 1), both in `ActorTaskStatus.ts` and on `jarvis.sendActorTaskUrgent`/`jarvis.sendActorTaskSoon`. `jarvis.openTasks`, `jarvis_pim_task`, and 4-tier priority ranking stay unchanged. | 99e95e20 |
| `DOC_CORE`, `DOC_PIM` | user-doc update (Technical Writer) | Update icon names (`bell-dot` / `bell`) where Actor task indicators and quick-send buttons are described in `docs/user guides/pim.md` and `packages/pim/README.md` (and `core.md` if referenced). | — |
| `AC_ACTOR_MAIL_FLAG_JOURNEY`, `AC_ACTOR_MAIL_MARKS_JOURNEY`, `AC_ACTOR_MAIL_OUTLOOK_JOURNEY` | unaffected | Existing mail indicator journeys remain valid. | — |
| `MOD_PIM`, `US_ACTOR_ACTIVITY`, `US_ACTOR_MAIL`, `US_ACTOR_TREE`, `US_COM_FIND`, `US_EXP_SIDEBAR`, `US_MOD_INSTALL`, `US_PIM_CATEGORIES`, `US_PIM_DEFAULTACTOR`, `US_PIM_MAILREAD`, `US_PIM_MAILSCOPE`, `US_PIM_PROVIDER_API`, `US_PIM_TASKS`, `US_REC_CAPTURE` | unaffected | L0 stories and module container stay outcome-only and valid. | — |
| `REQ_ACTOR_ACTIVATION`, `REQ_ACTOR_ADDRESS`, `REQ_ACTOR_AUTOMATIONS`, `REQ_ACTOR_CONTEXTACTIONS`, `REQ_ACTOR_CREATE`, `REQ_ACTOR_CREATETOOL`, `REQ_ACTOR_FILES_TREE`, `REQ_ACTOR_RECENTFILES`, `REQ_ACTOR_SCHEMA`, `REQ_ACTOR_TREE`, `REQ_ACTOR_WORKTREE`, `REQ_AUT_JOBREG`, `REQ_CFG_FOLDERPATHS`, `REQ_CFG_GROUPS`, `REQ_CFG_SCANINTERVAL`, `REQ_COM_CHATNAME`, `REQ_COM_CLIENT`, `REQ_COM_STATE`, `REQ_ENG_ACTORCHILDREN`, `REQ_ENG_ACTORCONTEXTTAG`, `REQ_ENG_ACTORINDICATOR`, `REQ_ENG_ACTORLIST`, `REQ_ENG_ACTORMARK`, `REQ_ENG_CONTRACT`, `REQ_ENG_TOOLNS`, `REQ_EXP_REACTIVECACHE`, `REQ_EXP_TREEREFRESH`, `REQ_EXP_TREEVIEW`, `REQ_KAN_DISCOVER`, `REQ_MOD_ADDONS`, `REQ_MOD_READINESS`, `REQ_MOD_ZEROTRACE`, `REQ_OLK_CALENDAR`, `REQ_OLK_CATENABLE`, `REQ_OLK_COMBRIDGE`, `REQ_OLK_ENABLE`, `REQ_OLK_MAILATTACHMENT`, `REQ_OLK_MAILDISCOVER`, `REQ_OLK_MAILREAD`, `REQ_OLK_MAILWRITE`, `REQ_OLK_SCOPEMODE`, `REQ_OLK_SCOPESYNC`, `REQ_OLK_TASKENABLE`, `REQ_OLK_TASKPROVIDER`, `REQ_OLK_WORKER`, `REQ_PIM_API`, `REQ_PIM_CALENDAR`, `REQ_PIM_CALENDARTOOL`, `REQ_PIM_CATTOOL`, `REQ_PIM_CATVIEW`, `REQ_PIM_DEFAULTACTOR`, `REQ_PIM_MAILATTACHMENT`, `REQ_PIM_MAILDISCOVER`, `REQ_PIM_MAILPROVIDER`, `REQ_PIM_MAILSKILL`, `REQ_PIM_MAILTOOL`, `REQ_PIM_MAILWRITE`, `REQ_PIM_SYNCFINDINGS`, `REQ_PIM_TASKEDITOR`, `REQ_PIM_TASKTOOL`, `REQ_REC_BUTTON` | unaffected | Outside K167 scope; `packages/core`, mail icons, priority ranking, and Outlook COM remain unchanged. | — |
| `SPEC_ACTOR_ADDRESS`, `SPEC_ACTOR_AUTOMATIONS`, `SPEC_ACTOR_CONTEXTMENU`, `SPEC_ACTOR_CREATE`, `SPEC_ACTOR_FILES`, `SPEC_ACTOR_RECENTFILES`, `SPEC_ACTOR_SCANNER`, `SPEC_ACTOR_SESSIONRESET`, `SPEC_ACTOR_TREE`, `SPEC_ACTOR_WHOAMI`, `SPEC_ACTOR_WORKTREE`, `SPEC_AUT_HEARTBEAT_RESOLVER_REUSE`, `SPEC_AUT_JOBREG`, `SPEC_CFG_MANIFEST`, `SPEC_CFG_PATHRESOLVER`, `SPEC_COM_OPEN`, `SPEC_COM_STATE`, `SPEC_DEV_ACTIVATION`, `SPEC_ENG_ACTORCHILDREN`, `SPEC_ENG_ACTORCONTEXTTAG`, `SPEC_ENG_ACTORINDICATOR`, `SPEC_ENG_ACTORLIST`, `SPEC_ENG_ACTORMARK`, `SPEC_ENG_API`, `SPEC_EXP_COLLAPSEALL`, `SPEC_EXP_EXTENSION`, `SPEC_EXP_TREEREFRESH`, `SPEC_KAN_CREATE`, `SPEC_KAN_DISCOVER`, `SPEC_MOD_PIM_OLK_PKG`, `SPEC_MOD_PIM_PKG`, `SPEC_OLK_ACTORMAIL`, `SPEC_OLK_CALENDAR`, `SPEC_OLK_CATENABLE`, `SPEC_OLK_MAILATTACHMENT`, `SPEC_OLK_MAILDISCOVER`, `SPEC_OLK_MAILREAD`, `SPEC_OLK_MAILWRITE`, `SPEC_OLK_SCOPEMODE`, `SPEC_OLK_SCOPESYNC`, `SPEC_OLK_SETTINGS`, `SPEC_OLK_TASKENABLE`, `SPEC_OLK_WORKER`, `SPEC_PIM_API`, `SPEC_PIM_CALENDAR`, `SPEC_PIM_CALENDARTOOL`, `SPEC_PIM_CALENDARVIEW`, `SPEC_PIM_DEFAULTACTOR`, `SPEC_PIM_IMAILPROVIDER`, `SPEC_PIM_MAILATTACHMENT`, `SPEC_PIM_MAILDISCOVER`, `SPEC_PIM_MAILSKILL`, `SPEC_PIM_MAILTOOL`, `SPEC_PIM_MAILWRITE`, `SPEC_PIM_SYNCFINDINGS`, `SPEC_REC_BUTTON`, `SPEC_REL_PKGCONTRACT` | unaffected | Existing specs remain accurate; no setting, command ID, or API changes. | — |
| **Outside script reach:** `packages/pim/src/ActorTaskStatus.ts`, `packages/pim/package.json` | implementation (Developer) | Use `ThemeIcon('bell-dot', new ThemeColor('charts.orange'))` (priority 3) and `ThemeIcon('bell')` (priority 1); update command icons for `jarvis.sendActorTaskUrgent` (`$(bell-dot)`) and `jarvis.sendActorTaskSoon` (`$(bell)`), and align the two quick-send setting descriptions where they say `checklist`. Keep `jarvis.openTasks` and `jarvis_pim_task` on `$(checklist)`. | — |
| **Outside script reach:** `src/tests/` task indicator and quick-send tests | tests (Developer / Tester) | Assert `bell-dot` + `charts.orange` for priority 3, `bell` for priority 1, manifest icons `$(bell-dot)` / `$(bell)` (and `$(checklist)` kept on `jarvis.openTasks` / `jarvis_pim_task`). | — |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| ADR-1: Use `new vscode.ThemeColor('charts.orange')` on the `bell-dot` row indicator for overdue/due-today tasks (`urgent`, priority 3) and uncolored `bell` for upcoming 1–3d tasks (`soon`, priority 1). | Matches the existing Actor tree palette in `actorTreeProvider.ts` (`charts.red` for `error`, `charts.blue` for `waiting`), keeping urgent tasks visually distinct without colliding with error state. | 99e95e20 |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| DDR-1: Keep `jarvis.openTasks` and `jarvis_pim_task` on `$(checklist)` and keep the 4-tier priority ranking unchanged. | Matches settled Intent; only Actor-row task urgency indicators and quick-send icons switch to `bell-dot`/`bell`. | 99e95e20 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| Build, packaging, workflows, `.gitignore`, `test-environments/`, `scripts/` | none | The Change edits only `ActorTaskStatus.ts` icon args, two command icons and two setting descriptions in `packages/pim/package.json`, plus docs and tests: no new paths, packages, settings or build steps; `git diff <merge-base> HEAD --stat` over `.github .gitignore packages scripts .vscode test-environments package.json package-lock.json` is empty; no identifier is removed or renamed. | 1ef75b37 |
| Test pins for Developer | none (handoff note) | Existing tests that assert `checklist` for task indicators: `pim-tasks-in-actors.test.ts:44-62` and `:126-144` (`objectContaining({ id: 'checklist' })` on `indicateActor` priority 3) must be updated to `bell-dot`/`bell`; the tree-provider tests at `:44-62` only feed their own icons to `indicate`, so they stay valid. `actor-task-quick-send.test.ts:56-70` pins menus only, not icons; add manifest icon assertions there. The `src/tests/__mocks__/vscode.ts` `ThemeIcon`/`ThemeColor` classes expose `id`/`color`, so `color.id === 'charts.orange'` is assertable. `pim-provider-api.test.ts` pins settings keys, not descriptions; unaffected. | 1ef75b37 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Admin | `git diff <merge-base> HEAD --stat -- .github .gitignore packages scripts .vscode test-environments package.json package-lock.json` | Empty. | 1ef75b37 |
| Admin | `npx vitest run --testTimeout=60000 pim- actor-mail actor-task refresh-command-menu manifest-invariant` | 26 files passed, 588/588 tests passed (baseline before implementation). | 1ef75b37 |
| Admin | `npm run lint`; `npx tsc -p packages/pim --noEmit`; `git check-ignore -v packages/pim/src/ActorTaskStatus.ts` | Lint 0 warnings; tsc clean; path not ignored (rc 1). | 1ef75b37 |
| Admin | `python scripts/check_contract_needs.py --contract docs/changes/actor-task-bell-icons.md --base <merge-base>` | Exit 1 with only AC-3 `approved` findings for `REQ_ACTOR_MAIL` and `SPEC_ACTOR_MAIL`; expected until Implementation advances them. | 1ef75b37 |
| Architect | `sphinx-build -b html docs docs\_build\html -W --keep-going -E -q` | Exit 0, zero warnings (intersphinx lines filtered). | 99e95e20 |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | 3 files passed, 24/24 tests passed. | 99e95e20 |
| Developer | `npm run build`; `npm run lint` | Exit 0 (`--max-warnings=0`). | bdf0b29f |
| Developer | `npx vitest run --testTimeout=60000 actor-task-quick-send pim-tasks-in-actors pim- actor-mail refresh-command-menu manifest-invariant` | 26/26 files passed, 588/588 tests passed. | bdf0b29f |
| Developer | `python scripts/check_contract_needs.py --contract docs/changes/actor-task-bell-icons.md --base d233102f92447b765d412ef3e807b9049c185bb9` | Exit 0, zero findings. | bdf0b29f |
| Technical Writer | `docs\build.ps1 -Clean`; `npx vitest run src/tests/extension-readiness-disclosure.test.ts` | Build exit 0; disclosure test 7/7. Written from specs and handoff, not seen live. | f3af9a1b |
| Tester | `npm run build`; `npm run lint` | Both exit 0; 0 warnings (`--max-warnings=0`). | f3af9a1b |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2` | 130/130 files passed (2167 passed, 3 skipped); zero flakes. | f3af9a1b |
| Tester | `python scripts/check_contract_needs.py --contract docs/changes/actor-task-bell-icons.md --base d233102f92447b765d412ef3e807b9049c185bb9` | Exit 0, zero findings. | f3af9a1b |
| Tester | Grep `checklist\|bell` & diff/doc wording check (`ActorTaskStatus.ts`, `ActorTaskQuickSend.ts`, `packages/pim/package.json`, `docs/user guides/pim.md`, `packages/pim/README.md`, `README.md`, tests) | Verified `ThemeIcon('bell-dot', new ThemeColor('charts.orange'))` (priority 3) and `ThemeIcon('bell')` (priority 1), `$(bell-dot)` / `$(bell)` on quick-send commands, `$(checklist)` kept on `jarvis.openTasks` and `jarvis_pim_task`, and matching wording across `pim.md` / READMEs / setting descriptions. Live EDH visual check not run by Tester. | f3af9a1b |
| Quality | `analyze_mece.py <NEED> --scope same-document` and `analyze_trace.py <NEED> --direction both --depth 2` across all 2 changed Needs (`REQ_ACTOR_MAIL`, `SPEC_ACTOR_MAIL`) + semantic review of diff (`d233102f..f3af9a1b`) | Full for stated scope: 0 MECE findings, 0 Trace findings, 0 unresolved targets; REQ → SPEC → code → manifests → tests → user docs semantically consistent. | f3af9a1b |
| Quality | `python scripts/check_contract_needs.py --contract docs/changes/actor-task-bell-icons.md --base d233102f92447b765d412ef3e807b9049c185bb9` | Exit 0, zero findings. | 40dc0153 |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | — | Quality Review | Quality | `proceed`. All 5 Quality-owned Goals checked; `check_contract_needs.py` exit 0. | f3af9a1b |
