# Change Contract: actor-task-quick-send

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-21<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/actor-task-quick-send<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-21T16:45Z | Project Manager | Architect | K166 initialized & released by User (`start_k166_on_crew1`, unattended, User Validation n/a) — inline `$(checklist)` quick-send button reusing K161 `tagActorContext` + explicit completed-task regression requirement |
| 2026-12-21 20:42 | Architect | Admin | Architecture & Specification done @ 40856a97: updated `REQ_ACTOR_MAIL` AC-22 / `SPEC_ACTOR_MAIL` (sibling `ActorTaskQuickSend` + `ActorTaskStatus.onStateChanged`, two workspace settings defaulting to `"please check overdue or due tasks"` and `"please check upcoming tasks"`, inline `$(checklist)` commands `group: "inline@2"` coexisting with K161 mail sub-tags, explicit completed-task regression invariant) and updated `SPEC_CFG_MANIFEST`/`SPEC_MOD_PIM_PKG`. Zero `packages/core` changes needed. Fresh Sphinx (`-W`), fresh Impact query (139 IDs), and 3 spec Vitest suites (24/24) green. Next: Infrastructure Impact. |
| 2026-12-21 20:45 | Admin | Developer | Infrastructure Impact done @ e05d83b6: none (empty infra diff, 26 suites 597/597, lint and pim tsc clean, 2 expected AC-3 findings). Handoff: pattern source is K161 (`package.json` settings and `inline@1` entries, `actor-mail-quick-send.test.ts`); `pim-provider-api.test.ts:295-301` pins the exact `jarvis.pim.*` key list; `pim-tasks-in-actors.test.ts:116-147` uses a 3-member API fake, so `onStateChanged` stays optional and `ActorTaskStatus.ts` must not call `tagActorContext`; regexes use `/:taskUrgent(:|$)/`; no config `update` in the vscode mock. Untracked `testdata/.jarvis/actors/Jarvis/` (13:39 leftover) is not mine. |
| 2026-12-21 20:49 | Developer | Technical Writer | Implementation done @ fffeb5a6: optional `onStateChanged` on `ActorTaskStatus` (stays free of `tagActorContext` and compatible with 3-member fakes), sibling `ActorTaskQuickSend` managing `taskUrgent`/`taskSoon` tags + `focusAndSendActorTask` (`sender: 'Tasks'`), two workspace settings (`"please check overdue or due tasks"` / `"please check upcoming tasks"`), hidden `inline@2` commands `jarvis.sendActorTaskUrgent` / `jarvis.sendActorTaskSoon` (literal IDs) coexisting with K161 mail sub-tags, updated `pim-provider-api.test.ts`, added `src/tests/actor-task-quick-send.test.ts` (incl. coexistence + completed-task regression for both `isComplete` and `status === 'completed'`), and moved `REQ/SPEC_ACTOR_MAIL` to `implemented`. Build, lint (0 warnings), 28 Vitest files (610/610), and `check_contract_needs.py` (exit 0) green. Next: User Documentation (`Jarvis PIM` group now has 8 settings). |
| 2026-12-21 20:55 | Technical Writer | Quality | User Documentation done @ ad357bbc: `pim.md` (Task quick send bullet, two settings rows, "eight settings") and `packages/pim/README.md` document the inline checklist quick-send buttons and `quickSendUrgentText`/`quickSendSoonText`; root README lists no quick-send settings, so unchanged. |
| 2026-12-21 20:56 | Quality | Tester | Acceptance Testing is still open; handing over to Tester@Crew1 for Acceptance Testing (domain checks, adversarial walkthroughs, UI/doc wording check, full Vitest suite gate) before Quality Review. |
| 2026-12-21 20:55 | Tester | Quality | Acceptance Testing done @ ad357bbc (code fffeb5a6): build, lint (0 warnings), `check_contract_needs.py` (exit 0), domain walkthrough (coexistence, completed-task regression for `isComplete`/`status === 'completed'`, `ActorTaskStatus.ts` free of `tagActorContext`, doc/UI wording), and full Vitest gate (129/130 files, 2166 passed, 3 skipped; 1 unrelated Windows `EPERM` rename flake in `atomic-file-writes.test.ts` passed 11/11 on rerun). Live EDH click-through not run by Tester. Next: Quality Review. |
| 2026-12-21 20:59 | Quality | Project Manager | Quality Review `proceed` (`USER REVIEW REQUIRED`: DDR-1 workspace settings `jarvis.pim.tasks.quickSendUrgentText` / `quickSendSoonText`). All 5 Quality-owned Goals checked; MECE/Trace (4 Needs, 0 findings, 0 unresolved) and semantic review passed; `check_contract_needs.py` exit 0. Next: Integration & Closure. |
| 2026-12-21 21:00 | Project Manager | — | Closed: squash `8281ff9f` on `development`, statistics recorded, pushed to `origin/development`. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew1` | Project Manager | held |
| `development` | Project Manager | not held |

## Intent

**User story:** As a Jarvis user monitoring Actors with overdue, due-today, or upcoming Outlook tasks, I want a one-click inline `$(checklist)` button on any such Actor tree row (mirroring the live-verified K161 mail quick-send button while keeping the existing row indicator unchanged), so clicking it opens/focuses the Actor's session and sends a configurable prompt (`"please check overdue or due tasks"` or `"please check upcoming tasks"` by default) without typing it manually (K166).<br>
**Scope:** Included (K166): `packages/pim` only (reusing `api.tagActorContext` from `jarvis-core` shipped in K161; no `packages/core` changes expected) — sibling `ActorTaskQuickSend` following `src/ActorMailQuickSend.ts`, driven by an `onStateChanged` callback from `ActorTaskStatus` for both tiers (`urgent` = overdue/due today, priority 3; `soon` = due in 1..3 days, priority 1); two workspace settings (e.g. `jarvis.pim.tasks.quickSendUrgentText` default `"please check overdue or due tasks"` and `jarvis.pim.tasks.quickSendSoonText` default `"please check upcoming tasks"`); two hidden inline `view/item/context` commands with `$(checklist)` shown via regex `when` clauses compatible with coexisting `mailUnread`/`mailFlagged` sub-tags (e.g. `viewItem =~ /^jarvisActor(:|$)/` and `viewItem =~ /:taskUrgent(:|$)/` / `/:taskSoon(:|$)/`); click opens/focuses the Actor session and sends the matching prompt (sender `'Tasks'`); matching specs (`docs/`), user docs (`docs/user guides/pim.md`, `packages/pim/README.md`, root `README.md`), and targeted unit/acceptance tests (incl. multi-tag coexistence with K161 mail buttons AND explicit regression test that completed tasks set neither indicator nor button!). Excluded: changing K128 4-tier indicator ranking, `packages/core` changes, Outlook COM changes.<br>
**Observable outcome:** Actors with overdue/due-today incomplete tasks show an inline `$(checklist)` button that focuses/opens the Actor and sends the urgent text (default `"please check overdue or due tasks"`); Actors with only upcoming (`<=3d`) incomplete tasks show an inline `$(checklist)` button sending the soon text (default `"please check upcoming tasks"`); Actors with neither — **including Actors whose only tasks are completed (`isComplete: true` or `status === 'completed'`)** — show **neither** a task indicator **nor** a task quick-send button (with explicit regression test). Mail and task inline buttons coexist cleanly when both apply on the same Actor row. Existing row indicators remain unchanged. Strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `npm run build`, `scripts/check_contract_needs.py` (exit 0 with `User Validation: n/a`), and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 29fd3f36 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 40856a97 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ e05d83b6 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ fffeb5a6 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ ad357bbc |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ ad357bbc |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 8281ff9f |

## Records

### Impact

Impact query: `python C:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py <START> --direction both --depth 2 --flat` (against freshly built `docs/_build/html/needs_id/` from `sphinx-build -W --keep-going -E`) for `<START>` in `REQ_ACTOR_MAIL`, `SPEC_ACTOR_MAIL` (139 unique IDs total, union of results plus start IDs).

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_ACTOR_MAIL`, `SPEC_ACTOR_MAIL` | update (`approved`) | AC-22 adds inline `$(checklist)` quick-send buttons for both tiers (`taskUrgent`, `taskSoon`) via sibling `ActorTaskQuickSend` + `ActorTaskStatus.onStateChanged`, coexisting with K161 mail sub-tags; two workspace settings default to `"please check overdue or due tasks"` and `"please check upcoming tasks"`; explicit completed-task regression invariant. | 40856a97 |
| `SPEC_CFG_MANIFEST`, `SPEC_MOD_PIM_PKG` | update (wording) | Updated `"Jarvis PIM"` settings group listing to include `jarvis.pim.tasks.quickSendUrgentText` and `jarvis.pim.tasks.quickSendSoonText`. | 40856a97 |
| `DOC_CORE`, `DOC_PIM` | user-doc update (Technical Writer) | Document the inline task quick-send buttons and two configurable message-text settings in `docs/user guides/pim.md`, `packages/pim/README.md`, and root `README.md`. | — |
| `AC_ACTOR_MAIL_FLAG_JOURNEY`, `AC_ACTOR_MAIL_MARKS_JOURNEY`, `AC_ACTOR_MAIL_OUTLOOK_JOURNEY` | unaffected | Existing indicator journeys remain valid; existing row indicators are unchanged. | — |
| `MOD_PIM`, `US_ACTOR_ACTIVITY`, `US_ACTOR_MAIL`, `US_ACTOR_TREE`, `US_COM_FIND`, `US_EXP_SIDEBAR`, `US_MOD_INSTALL`, `US_PIM_CATEGORIES`, `US_PIM_DEFAULTACTOR`, `US_PIM_MAILREAD`, `US_PIM_MAILSCOPE`, `US_PIM_PROVIDER_API`, `US_PIM_TASKS`, `US_REC_CAPTURE` | unaffected | L0 stories and module container stay outcome-only and valid. | — |
| `REQ_ACTOR_ACTIVATION`, `REQ_ACTOR_ADDRESS`, `REQ_ACTOR_AUTOMATIONS`, `REQ_ACTOR_CONTEXTACTIONS`, `REQ_ACTOR_CREATE`, `REQ_ACTOR_CREATETOOL`, `REQ_ACTOR_FILES_TREE`, `REQ_ACTOR_RECENTFILES`, `REQ_ACTOR_SCHEMA`, `REQ_ACTOR_TREE`, `REQ_ACTOR_WORKTREE`, `REQ_AUT_JOBREG`, `REQ_CFG_FOLDERPATHS`, `REQ_CFG_GROUPS`, `REQ_CFG_SCANINTERVAL`, `REQ_COM_CHATNAME`, `REQ_COM_CLIENT`, `REQ_COM_STATE`, `REQ_ENG_ACTORCHILDREN`, `REQ_ENG_ACTORCONTEXTTAG`, `REQ_ENG_ACTORINDICATOR`, `REQ_ENG_ACTORLIST`, `REQ_ENG_ACTORMARK`, `REQ_ENG_CONTRACT`, `REQ_ENG_TOOLNS`, `REQ_EXP_REACTIVECACHE`, `REQ_EXP_TREEREFRESH`, `REQ_EXP_TREEVIEW`, `REQ_KAN_DISCOVER`, `REQ_MOD_ADDONS`, `REQ_MOD_READINESS`, `REQ_MOD_ZEROTRACE`, `REQ_OLK_CALENDAR`, `REQ_OLK_CATENABLE`, `REQ_OLK_COMBRIDGE`, `REQ_OLK_ENABLE`, `REQ_OLK_MAILATTACHMENT`, `REQ_OLK_MAILDISCOVER`, `REQ_OLK_MAILREAD`, `REQ_OLK_MAILWRITE`, `REQ_OLK_SCOPEMODE`, `REQ_OLK_SCOPESYNC`, `REQ_OLK_TASKENABLE`, `REQ_OLK_TASKPROVIDER`, `REQ_OLK_WORKER`, `REQ_PIM_API`, `REQ_PIM_CALENDAR`, `REQ_PIM_CALENDARTOOL`, `REQ_PIM_CATTOOL`, `REQ_PIM_CATVIEW`, `REQ_PIM_DEFAULTACTOR`, `REQ_PIM_MAILATTACHMENT`, `REQ_PIM_MAILDISCOVER`, `REQ_PIM_MAILPROVIDER`, `REQ_PIM_MAILSKILL`, `REQ_PIM_MAILTOOL`, `REQ_PIM_MAILWRITE`, `REQ_PIM_SYNCFINDINGS`, `REQ_PIM_TASKEDITOR`, `REQ_PIM_TASKTOOL`, `REQ_REC_BUTTON` | unaffected | Outside K166 scope; `packages/core`, `tagActorContext`, K128 4-tier ranking, and Outlook COM remain unchanged. | — |
| `SPEC_ACTOR_ADDRESS`, `SPEC_ACTOR_AUTOMATIONS`, `SPEC_ACTOR_CONTEXTMENU`, `SPEC_ACTOR_CREATE`, `SPEC_ACTOR_FILES`, `SPEC_ACTOR_RECENTFILES`, `SPEC_ACTOR_SCANNER`, `SPEC_ACTOR_SESSIONRESET`, `SPEC_ACTOR_TREE`, `SPEC_ACTOR_WHOAMI`, `SPEC_ACTOR_WORKTREE`, `SPEC_AUT_HEARTBEAT_RESOLVER_REUSE`, `SPEC_AUT_JOBREG`, `SPEC_CFG_PATHRESOLVER`, `SPEC_COM_OPEN`, `SPEC_COM_STATE`, `SPEC_DEV_ACTIVATION`, `SPEC_ENG_ACTORCHILDREN`, `SPEC_ENG_ACTORCONTEXTTAG`, `SPEC_ENG_ACTORINDICATOR`, `SPEC_ENG_ACTORLIST`, `SPEC_ENG_ACTORMARK`, `SPEC_ENG_API`, `SPEC_EXP_COLLAPSEALL`, `SPEC_EXP_EXTENSION`, `SPEC_EXP_TREEREFRESH`, `SPEC_KAN_CREATE`, `SPEC_KAN_DISCOVER`, `SPEC_MOD_PIM_OLK_PKG`, `SPEC_OLK_ACTORMAIL`, `SPEC_OLK_CALENDAR`, `SPEC_OLK_CATENABLE`, `SPEC_OLK_MAILATTACHMENT`, `SPEC_OLK_MAILDISCOVER`, `SPEC_OLK_MAILREAD`, `SPEC_OLK_MAILWRITE`, `SPEC_OLK_SCOPEMODE`, `SPEC_OLK_SCOPESYNC`, `SPEC_OLK_SETTINGS`, `SPEC_OLK_TASKENABLE`, `SPEC_OLK_WORKER`, `SPEC_PIM_API`, `SPEC_PIM_CALENDAR`, `SPEC_PIM_CALENDARTOOL`, `SPEC_PIM_CALENDARVIEW`, `SPEC_PIM_DEFAULTACTOR`, `SPEC_PIM_IMAILPROVIDER`, `SPEC_PIM_MAILATTACHMENT`, `SPEC_PIM_MAILDISCOVER`, `SPEC_PIM_MAILSKILL`, `SPEC_PIM_MAILTOOL`, `SPEC_PIM_MAILWRITE`, `SPEC_PIM_SYNCFINDINGS`, `SPEC_REC_BUTTON`, `SPEC_REL_PKGCONTRACT` | unaffected | Existing specs remain accurate; no core or provider API change required. | — |
| **Outside script reach:** `packages/pim/package.json`, `src/ActorTaskStatus.ts`, `src/ActorTaskQuickSend.ts` (new), `src/extension.ts` | implementation (Developer) | Add `onStateChanged` callback on `ActorTaskStatus`, sibling `ActorTaskQuickSend`, two settings, two hidden commands, and inline `$(checklist)` menu entries (`group: "inline@2"`). | — |
| **Outside script reach:** `src/tests/` task quick-send and coexistence tests | tests (Developer / Tester) | Cover urgent/soon tiers, focus+send (`sender: 'Tasks'`), empty-setting warning, coexistence with `mailUnread`/`mailFlagged` sub-tags, and explicit regression test that completed tasks (`isComplete: true` or `status === 'completed'`) set neither indicator nor quick-send tag. | — |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| ADR-1: Mirror K161 inside `packages/pim` only (`ActorTaskStatus.onStateChanged` + sibling `ActorTaskQuickSend`) reusing `api.tagActorContext` (`group: "inline@2"`). | Zero `packages/core` changes; colon-delimited sorted unique tags make `taskUrgent`/`taskSoon` coexist cleanly with `mailUnread`/`mailFlagged` on the same Actor row. | 40856a97 |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| DDR-1: **USER REVIEW REQUIRED:** Two workspace-scoped settings (`scope: "resource"`): `jarvis.pim.tasks.quickSendUrgentText` (default `"please check overdue or due tasks"`) and `jarvis.pim.tasks.quickSendSoonText` (default `"please check upcoming tasks"`); empty trimmed text warns and sends nothing. | Exact defaults from User Intent; avoids sending blank messages on accidental blank config. | 40856a97 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| CI, workflows, packaging, `.gitignore`, `.vscode`, `test-environments` | none | The new `packages/pim/src/ActorTaskQuickSend.ts` is reached by the existing `packages/pim` `build.js` entry (`src/extension.ts`); `git check-ignore -v` reports it and the planned test not ignored. Manifest edits (two `jarvis.pim.tasks.quickSend*Text` settings, two hidden commands, `inline@2` `view/item/context` entries) are static Developer edits; pattern source is K161 `packages/pim/package.json` (`jarvis.pim.mail.quickSend*Text`, lines 81-87, and the `:mailUnread`/`:mailFlagged` `inline@1` entries, lines 223-229). `packages/core` stays untouched (`tagActorContext` already shipped by K161). `git grep` for `quickSend`, `taskUrgent`, `checklist` over `test-environments scripts .github/workflows .vscode` finds nothing. `git diff <base> HEAD --stat` over `.github .gitignore packages scripts .vscode test-environments package.json package-lock.json` is empty. | e05d83b6 |
| Tests the Change will break (Developer handoff) | named | `pim-provider-api.test.ts:295-301` pins the exact `jarvis.pim.*` settings key list (add the two `jarvis.pim.tasks.quickSend*Text` keys in manifest order; `:311-314` shows the K161 `toMatchObject` pattern for defaults). `pim-tasks-in-actors.test.ts:116-147` builds `ActorTaskStatus` with a 3-member API fake (`listActors`, `indicateActor`, `onDidScanActors`) and a 4th `now` argument: add `onStateChanged` as optional so those tests stay green, and keep `ActorTaskStatus.ts` free of `tagActorContext` (ADR-2 pattern of K161, `pim-actor-mail-indicators.test.ts:61-64` pins the same for `ActorMailStatus.ts`). `ActorTaskStatus.ts:38` already skips `isComplete` and `status === 'completed'` tasks; the new regression test must cover both. Reuse the K161 test shape in `actor-mail-quick-send.test.ts` (manifest `when` regex checks, `tagActorContext` fake, `focusAndSend` deps). A tagged row is `jarvisActor:<name>:mailUnread:taskUrgent`, so regexes must use `/:taskUrgent(:\|$)/` and not prefix matches. `__mocks__/vscode.ts` has no config `update` or view-state driver; use a local `getConfiguration` stub. | e05d83b6 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Admin | `git diff <base> HEAD --stat -- .github .gitignore packages scripts .vscode test-environments package.json package-lock.json` | Empty (K166 Architecture commits touch only `docs/` and the Contract). | e05d83b6 |
| Admin | `npx vitest run --testTimeout=60000 pim- actor-mail entity-tree-context-menu refresh-command-menu manifest-invariant` | 26 files, 597/597 tests passed. | e05d83b6 |
| Admin | `npm run lint`; `npx tsc -p packages/pim --noEmit` | 0 errors, 0 warnings; type-check clean. | e05d83b6 |
| Admin | `python scripts/check_contract_needs.py --contract docs/changes/actor-task-quick-send.md --base <merge-base>` | Exit 1 with only the 2 expected AC-3 `approved` findings (`REQ_ACTOR_MAIL`, `SPEC_ACTOR_MAIL`); advance to `implemented` during Implementation. | e05d83b6 |
| Architect | `sphinx-build -b html docs docs\_build\html -W --keep-going -E -q` | Exit 0, zero warnings (intersphinx lines filtered). | 40856a97 |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | 3 files passed, 24/24 tests passed. | 40856a97 |
| Developer | `npm run build`; `npm run lint` | Exit 0 (`--max-warnings=0`). | fffeb5a6 |
| Developer | `npx vitest run --testTimeout=60000 actor-task-quick-send actor-mail-quick-send pim- actor-mail entity-tree-context-menu refresh-command-menu manifest-invariant contributed-commands-registered` | 28/28 files passed, 610/610 tests passed. | fffeb5a6 |
| Developer | `python scripts/check_contract_needs.py --contract docs/changes/actor-task-quick-send.md --base 454122c994b4bda8a5b48ea7db9f88ceeb705db8` | Exit 0, zero findings. | fffeb5a6 |
| Technical Writer | `docs\build.ps1 -Clean`; `npx vitest run src/tests/extension-readiness-disclosure.test.ts` | Build exit 0; disclosure test 7/7. Written from specs and handoff, not seen live. | ad357bbc |
| Tester | `npm run build`; `npm run lint` | Both exit 0; 0 warnings (`--max-warnings=0`). | ad357bbc |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2` | 129/130 files passed (2166 passed, 3 skipped); 1 unrelated Windows `EPERM` rename flake in `src/tests/atomic-file-writes.test.ts`. | ad357bbc |
| Tester | `npx vitest run --testTimeout=60000 src/tests/atomic-file-writes.test.ts` (flake rerun) | 1/1 file passed (11 passed, 2 skipped). | ad357bbc |
| Tester | `python scripts/check_contract_needs.py --contract docs/changes/actor-task-quick-send.md --base 454122c994b4bda8a5b48ea7db9f88ceeb705db8` | Exit 0, zero findings. | ad357bbc |
| Tester | Walkthrough & doc wording check (`ActorTaskQuickSend.ts`, `ActorTaskStatus.ts`, `packages/pim/package.json`, `packages/pim/src/extension.ts`, `actor-task-quick-send.test.ts`, `docs/user guides/pim.md`, `packages/pim/README.md`) | Verified `inline@2` `$(checklist)` buttons (`taskUrgent`/`taskSoon`) coexist with K161 `inline@1` mail tags (`mailUnread`/`mailFlagged`), `sender: 'Tasks'`, empty-text warning sends nothing, default texts and "eight settings" match `pim.md`/`README.md` verbatim, `ActorTaskStatus.ts` stays free of `tagActorContext`, and completed-task regression covers both `isComplete: true` and `status === 'completed'`. Live EDH click-through not run by Tester. | ad357bbc |
| Quality | `analyze_mece.py <NEED> --scope same-document` and `analyze_trace.py <NEED> --direction both --depth 2` across all 4 changed Needs (`REQ_ACTOR_MAIL`, `SPEC_ACTOR_MAIL`, `SPEC_CFG_MANIFEST`, `SPEC_MOD_PIM_PKG`) + semantic review of diff (`454122c9..ad357bbc`) | Full for stated scope: 0 MECE findings, 0 Trace findings, 0 unresolved targets; REQ → SPEC → code → manifests → tests → user docs semantically consistent. | ad357bbc |
| Quality | `python scripts/check_contract_needs.py --contract docs/changes/actor-task-quick-send.md --base 454122c994b4bda8a5b48ea7db9f88ceeb705db8` | Exit 0, zero findings. | e64c62df |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | — | Quality Review | Quality | `proceed` (`USER REVIEW REQUIRED`: DDR-1 workspace settings `jarvis.pim.tasks.quickSendUrgentText` default `"please check overdue or due tasks"` and `jarvis.pim.tasks.quickSendSoonText` default `"please check upcoming tasks"`). All 5 Quality-owned Goals checked; `check_contract_needs.py` exit 0. | ad357bbc |
