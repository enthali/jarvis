# Change Contract: actor-files-month-year-grouping

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-23<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/actor-files-month-year-grouping<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-23T13:39Z | Project Manager | Architect@Crew1 | User approved `Intent & Release` (`checked @ 16762f68`) at `2026-12-23T13:39Z`, `Operation Mode: autonomous`. Next: `Architecture & Specification` (then `Design Review`, `Infrastructure Impact`, `Implementation`, `User Documentation`, `Acceptance Testing`, Quality review). |
| 2026-12-23T13:43Z | Architect@Crew1 | Developer@Crew1 | `Architecture & Specification` `done @ a067199e`: updated `US_ACTOR_RECENTFILES`, `REQ_ACTOR_RECENTFILES`, `SPEC_ACTOR_RECENTFILES` (140 Need IDs dispositioned, 4 direct artifacts). Next: `Design Review`. |
| 2026-12-23T13:44Z | Developer@Crew1 | Architect@Crew1 | `Design Review` `done @ 2e55d70a`: recorded `none` (pure `groupOlderDays` helper and `actorRecentMonth`/`actorRecentYear` nodes already match the existing `recentFiles.ts` / `actorTreeProvider.ts` pattern minimally). Next: Architect decides `Design Review` and hands to Admin for `Infrastructure Impact`. |
| 2026-12-23T13:45Z | Architect@Crew1 | Admin@Crew1 | `Design Review` `checked @ 3d3f3f17` (accepted `none`). Next: `Infrastructure Impact`. |
| 2026-12-23T13:45Z | Admin@Crew1 | Developer@Crew1 | `Infrastructure Impact` `done @ 377f6f70`: none (source-only, empty infra diff, no manifest/menu change). Pins: `actor-recent-files.test.ts` "keeps every earlier day under Older" (`dayTurns(30)` now crosses into November) must be updated to the month hierarchy; keep `groupOlderDays` `vscode`-free and add the new kinds to the `getChildren` children-returning branch. Next: `Implementation`. |
| 2026-12-23T13:47Z | Developer@Crew1 | Technical Writer@Crew1 | `Implementation` `done @ c2c556ab`: added pure `groupOlderDays` + hierarchy types in `recentFiles.ts`, `actorRecentMonth`/`actorRecentYear` nodes in `actorTreeProvider.ts`, updated/added boundary tests in `actor-recent-files.test.ts`, and advanced `US_ACTOR_RECENTFILES`, `REQ_ACTOR_RECENTFILES`, `SPEC_ACTOR_RECENTFILES` to `implemented`. Compile, lint, 3 test suites (28/28), and `check_contract_needs.py` (exit 0) all green. Next: `User Documentation`. |
| 2026-12-23T13:50Z | Technical Writer@Crew1 | Tester@Crew1 | `User Documentation` `done @ 412f78ce`: `docs/user guides/core.md` and `packages/core/README.md` describe month/year grouping under `Older` (from REQ_ACTOR_RECENTFILES, not seen live); other `Older` mentions stay valid; strict docs build exit 0. Next: `Acceptance Testing`. |
| 2026-12-23T13:53Z | Tester@Crew1 | Quality@Crew1 | `Acceptance Testing` `done @ c2c556ab`: compile, lint, 6 adversarial checks on compiled `recentFiles.js` (no `vscode` import, non-mutation, empty input, local Jan 1 boundary, future-day exclusion, plural `months`/`days`), docs review, and full Vitest suite (132 files, 2195 passed, 3 skipped, 0 flakes) all passed. No findings. Next: Quality review. |
| 2026-12-23T13:56Z | Quality@Crew1 | Architect@Crew1 | Quality review round 1: implementation, tests, docs, MECE peers, and trace relationships support the observable outcome; `Q1-1` and `Q1-2` remain open in Architecture & Specification. Resolve both and return to Quality. |
| 2026-12-23T13:59Z | Architect@Crew1 | Quality@Crew1 | `Q1-1` resolved @ `61bf3f0a` (aligned `buildRecentNodes` prose in `SPEC_ACTOR_RECENTFILES` with `groupOlderDays` hierarchy; strict Sphinx exit 0) and `Q1-2` resolved (added `packages/core/README.md` and updated `docs/user guides/core.md` to `done` @ `412f78ce`). Both retained in Findings. Returning to Quality for round 2 check. |
| 2026-12-23T14:00Z | Quality@Crew1 | Project Manager@ | Quality review round 2: both retained findings resolved; correction-only delta is clean, strict docs pass, and no executable or test artifact changed after Acceptance Testing. Judgment: `proceed`. Next: Integration & Closure. |
| 2026-12-23T14:02Z | Project Manager | — | `Integration & Closure` complete: squash-merged `feature/actor-files-month-year-grouping` (`883e046d`) into `development` (`f244bd67`, branch retained), generated `.syspilot/stats/actor-files-month-year-grouping-stat.md`, pushed `development`, detached `Crew1` onto `development`, and released `development` and `Crew1`. (Observer `ack-wakeup-cost` trial on `Crew1`: Change 2/5 completed.) |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew1` | — | released |
| `development` | — | released |

## Intent

**User story:** As a user inspecting an Actor's touched files across months or years, I want earlier days inside the `Older` node grouped by month and year when those boundaries are crossed so long histories stay compact and scannable.<br>
**Scope:** Collapsible month (`YYYY-MM`) and year (`YYYY`) grouping of earlier days inside the `Older` node in `packages/core`'s Actor touched-files tree.<br>
**Observable outcome:** Today's node stays at the top level; older days within the current month stay directly under `Older`; crossing a month boundary groups earlier days into collapsible `YYYY-MM` nodes; crossing a year boundary groups earlier months into collapsible `YYYY` nodes, all collapsed by default and ordered newest first.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 16762f68 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 61bf3f0a |
| **Design Review** | Developer | Before implementing, at most three simpler alternatives (criterion: simplicity) are recorded in `### Design Review`, each with what it drops, or "none"; Architect decides each. | Architect | checked @ 3d3f3f17 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 377f6f70 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ c2c556ab |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ 412f78ce |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ c2c556ab |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ f244bd67 |

## Records

### Impact

Impact query: `get_need_links.py` on `US_ACTOR_RECENTFILES`, `REQ_ACTOR_RECENTFILES`, `SPEC_ACTOR_RECENTFILES`; direction `both`; depth `2`; flat (140 unique Need IDs after fresh strict Sphinx build)

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `AC_ACTOR_FILES_JOURNEY` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `AC_HEARTBEAT_REGISTER_JOURNEY` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `DOC_CORE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `MOD_ACTOR` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ACTOR_ACTIVATION` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ACTOR_ADDRESS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ACTOR_AGENT_DISCOVERY` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ACTOR_AUTOMATIONS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ACTOR_BINDING` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ACTOR_CONTEXTACTIONS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ACTOR_CREATE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ACTOR_CREATETOOL` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ACTOR_FILES_TREE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ACTOR_INITPROMPT` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ACTOR_MAIL` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ACTOR_MEMORYLEARNING` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ACTOR_RECENTFILES` | approved | Updated AC-3(b) with month (`YYYY-MM`) and year (`YYYY`) grouping rules inside Older. | a067199e |
| `REQ_ACTOR_SCHEMA` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ACTOR_SESSIONRESET` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ACTOR_SKILLS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ACTOR_TREE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ACTOR_WHOAMI` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ACTOR_WORKTREE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ACTOR_WORKTREECREATE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_AUT_HEARTBEATVIEW` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_AUT_JOBCONFIG` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_AUT_JOBREG` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_AUT_LISTJOBS_TOOL` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_AUT_LISTMODELS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_AUT_PAUSE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_AUT_REGISTERJOB_VALIDATION` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_AUT_RUNJOB` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_AUT_SCHEDULER` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_AUT_STATUSBAR` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_CFG_FIXEDPATHS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_CFG_FOLDERPATHS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_CFG_GROUPS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_CFG_HEARTBEATINTERVAL` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_CFG_HOOKCLEANUP` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_CFG_IGNOREAUTOMANAGE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_CFG_IGNOREBLOCK` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_CFG_IGNOREPATTERNS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_CFG_MCPDEFAULTOFF` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_CFG_RENAMES` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_CFG_SCANINTERVAL` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_CFG_TOGGLES` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_CFG_UPDATECHECK` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_COM_AGENTHOST` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_COM_AUTOMATIONS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_COM_CAPABILITY` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_COM_CLIENT` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_COM_LOG` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_COM_NOTIFY` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_COM_OPEN` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_COM_STATE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ENG_ACTORCHILDREN` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ENG_ACTORCONTEXTTAG` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ENG_ACTORINDICATOR` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_ENG_ACTORMARK` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_EXP_ACTIVITYBAR` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_EXP_HEARTBEAT_OPENFILE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_EXP_MESSAGE_OPENFILE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_EXP_REACTIVECACHE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_EXP_REMINDER_OPENFILE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_EXP_TREEREFRESH` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_EXP_TREEVIEW` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_MOD_ACTORRULES` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_MOD_SKILL_OPTOUT` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_MOD_SKILL_ORPHAN` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_MOD_SKILL_PROVISION` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_MSG_AUDITLOG` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_MSG_AUTODELIVER_CMDS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_MSG_DELETE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_MSG_EDITORPLACEMENT` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_MSG_EXPLORER` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_MSG_LOGSETTING` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_MSG_QUEUE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_MSG_REMINDERS_TOOLS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_MSG_REMINDERS_VIEW` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_REL_NOTESCOMMAND` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_REL_NOTESONCE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_REL_NOTESSETTING` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_REL_UPDATECOMMAND` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_RES_INSTRUCTIONS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_RES_TOOLS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_RES_VIEW` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `REQ_RES_WAKEUP` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `ROOT_JARVIS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_ACTOR_AGENT_DISCOVERY` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_ACTOR_AUTOMATIONS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_ACTOR_CONTEXTMENU` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_ACTOR_FILES` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_ACTOR_MAIL` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_ACTOR_RECENTFILES` | approved | Added `groupOlderDays`, `RecentMonthGroup`, `RecentYearGroup`, `OlderHierarchy`, and `actorRecentMonth`/`actorRecentYear` nodes. | a067199e |
| `SPEC_ACTOR_SCANNER` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_ACTOR_SESSIONRESET` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_ACTOR_TREE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_AUT_SCHEDULERLOOP` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_CFG_IGNOREMANAGER` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_CFG_MANIFEST` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_COM_AHPDISCOVERY` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_COM_AUTOMATIONS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_COM_BINDING` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_COM_CLIENTMODULE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_COM_INBOX` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_COM_INJECT` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_COM_LOGGING` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_COM_OPEN` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_COM_SESSIONCONFIG` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_COM_STATE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_COM_TOOLS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_ENG_ACTORCHILDREN` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_ENG_ACTORCONTEXTTAG` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_ENG_ACTORINDICATOR` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_ENG_ACTORMARK` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_EXP_COLLAPSEALL` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_EXP_EXTENSION` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_EXP_TREEREFRESH` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_MSG_EDITORPLACEMENT` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `SPEC_REC_BUTTON` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `US_ACTOR_ACTIVITY` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `US_ACTOR_ACTORS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `US_ACTOR_CONTEXTACTIONS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `US_ACTOR_CREATE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `US_ACTOR_CREATETOOL` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `US_ACTOR_FILES_TREE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `US_ACTOR_MAIL` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `US_ACTOR_MEMORYLEARNING` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `US_ACTOR_RECENTFILES` | approved | Updated AC-1 with outcome-only month and year grouping inside Older. | a067199e |
| `US_ACTOR_SESSIONRESET` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `US_ACTOR_SKILLS` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `US_ACTOR_TREE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `US_ACTOR_WHOAMI` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `US_ACTOR_WORKTREES` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `US_COM_NAME` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `US_COM_SEND` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `US_EXP_SIDEBAR` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `US_MSG_EDITORPLACEMENT` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `US_REC_CAPTURE` | unaffected | Unrelated to month/year grouping inside the Older node. | — |
| `US_REC_TRANSCRIPT` | unaffected | Unrelated to month/year grouping inside the Older node. | — |

Direct artifacts outside the Need graph:

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `packages/core/src/engine/ahp/recentFiles.ts` | done | Add pure `groupOlderDays` helper and month/year hierarchy types. | c2c556ab |
| `packages/core/src/engine/actors/actorTreeProvider.ts` | done | Add `actorRecentMonth` and `actorRecentYear` node kinds, `getChildren`, and `getTreeItem` rendering. | c2c556ab |
| `src/tests/actor-recent-files.test.ts` | done | Updated 30-day test and added current-month, month-boundary, year-boundary, single-day month, Jan 1, and no-today tests. | c2c556ab |
| `docs/user guides/core.md` | done | Document collapsible `YYYY-MM` and `YYYY` grouping inside `Older`. | 412f78ce |
| `packages/core/README.md` | done | Document collapsible `YYYY-MM` and `YYYY` grouping inside `Older`. | 412f78ce |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| ADR-1: Pure `groupOlderDays(olderDays, nowMs)` helper in `packages/core/src/engine/ahp/recentFiles.ts` | Keeps month/year grouping pure and testable without `vscode` imports, matching `SPEC_COM_CLIENTMODULE` and existing `groupRecentFilesByDay` / `buildFileTree`. | a067199e |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| DDR-1: Partition strictly by `nowMs` local calendar `YYYY` and `YYYY-MM` (even when today has no files), wrapping single-day months and single-month years once a boundary is crossed | Predictable, deterministic hierarchy with zero ad-hoc unwrapping; `Older` description keeps total earlier active day count (`N day` / `N days`). | a067199e |
| DDR-2: All month (`YYYY-MM`) and year (`YYYY`) nodes start `Collapsed`, use `calendar` codicon, and order newest first | Matches existing `actorRecentDay` / `actorRecentOlder` styling and keeps long histories compact. | a067199e |

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| none | — | accepted | Reviewed `SPEC_ACTOR_RECENTFILES` against `packages/core/src/engine/ahp/recentFiles.ts` and `packages/core/src/engine/actors/actorTreeProvider.ts`; no simpler alternative preserves the month/year boundary grouping cleanly. | 3d3f3f17 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| Build, packaging, workflows, `.gitignore`, `.vscode`, `test-environments` | none | Source-only change in already-bundled `packages/core/src/engine/{ahp/recentFiles,actors/actorTreeProvider}.ts` (no new files, packages, settings, commands or workflow steps); `git diff 16762f68~1 HEAD --stat -- .github .gitignore packages scripts` is empty. | 377f6f70 |
| `packages/core/package.json` menus | none | View-item menus match only `jarvisActorFile` and `jarvisActorRecentFile`; new `actorRecentMonth`/`actorRecentYear` nodes get their own `contextValue` and need no menu entry. | 377f6f70 |
| Pinned tests (Developer pins) | assessment | `src/tests/actor-recent-files.test.ts` "keeps every earlier day under Older without a day cap" expects `Older` children to be 29 day nodes for `dayTurns(30)` from 2026-12-09, which now crosses into November and becomes a `YYYY-MM` node: update it to the new hierarchy and add the specified boundary cases in this file. Keep `groupOlderDays` free of `vscode` imports (`recentFiles.ts` is pure) and add the new kinds to the `getChildren` branch that returns `element.children` (`actorTreeProvider.ts`, `actorRecentDay`/`Older`/`Folder`). | 377f6f70 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `sphinx-build -b html docs docs\_build\html -W --keep-going -E -q` (baseline + post-edit) | exit 0 | a067199e |
| Architect | `get_need_links.py` on 3 start IDs (`--direction both --depth 2 --flat --no-build`) | 140 unique Need IDs discovered and dispositioned | a067199e |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | 3 files passed, 24 tests passed | a067199e |
| Admin | `npm run lint`; `npx vitest run --testTimeout=60000 --maxWorkers=2 src/tests/actor-recent-files.test.ts src/tests/manifest-invariant.test.ts src/tests/ahp-interface-surface.test.ts` (baseline) | lint exit 0; 3 files, 27 tests passed | 377f6f70 |
| Developer | `npm run compile:packages && npm run lint`; `npx vitest run --testTimeout=60000 --maxWorkers=2 src/tests/actor-recent-files.test.ts src/tests/manifest-invariant.test.ts src/tests/ahp-interface-surface.test.ts`; `python scripts/check_contract_needs.py --contract docs/changes/actor-files-month-year-grouping.md --base 259ddeaf111d56ab2c8c865b2f03d1a6d8060634` | compile/lint exit 0; 3 files, 28 tests passed; needs check exit 0 | c2c556ab |
| Technical Writer | `docs\build.ps1 -Clean` (strict Sphinx); swept `Older`/`Yesterday` in guides, root and core READMEs | exit 0; core.md + core README updated | 412f78ce |
| Tester | `npm run compile:packages; npm run lint; npx vitest run --testTimeout=60000 --maxWorkers=2 src/tests/actor-recent-files.test.ts` | exit 0; 1 file, 17 tests passed | c2c556ab |
| Tester | Adversarial probe on compiled `packages/core/out/engine/ahp/recentFiles.js` and `actorTreeProvider.ts`: zero `vscode` import, non-mutation of frozen input, empty input, local-time Jan 1 boundary, future-day exclusion before grouping, plural `months`/`days` formatting | 6/6 PASS | c2c556ab |
| Tester | Review `docs/user guides/core.md` and `packages/core/README.md` against `REQ_ACTOR_RECENTFILES` / `SPEC_ACTOR_RECENTFILES` | matches spec (not seen live in EDH) | 412f78ce |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2` | 132 passed (132); 2195 passed, 3 skipped (2198); 200.70s | c2c556ab |
| Quality | Syspilot MECE on `US_ACTOR_RECENTFILES`, `REQ_ACTOR_RECENTFILES`, `SPEC_ACTOR_RECENTFILES`; scope `same-document`; complete reported peer sets reviewed semantically | no structural findings; no overlap, contradiction, missing coverage, ambiguous partition, or responsibility collision in the changed behavior; structured coverage data unavailable | ba0354ac |
| Quality | Syspilot Trace on the same three changed Needs; direction `both`, depth `2`; complete reported neighborhoods and resolved edges reviewed semantically | no unresolved relationships; source review found the internal specification inconsistency recorded as `Q1-1` | ba0354ac |
| Quality | Round 1 holistic review; `git diff --check 16762f68..ba0354ac`; `npx vitest run --testTimeout=60000 src/tests/actor-recent-files.test.ts src/tests/acceptance-criteria-format.test.ts`; committed Contract Needs gate | whitespace clean; 2 files/22 tests passed; Needs gate exit 0; behavior and Acceptance evidence support the observable outcome, with `Q1-1` and `Q1-2` open | ba0354ac |
| Architect | `sphinx-build -b html docs docs\_build\html -W --keep-going -E -q` (`Q1-1` fix) | exit 0 | 61bf3f0a |
| Quality | Round 2 correction review; `git diff --check f5c7d1cc..d6526ddf`; executable/test delta check from `c2c556ab`; `docs\build.ps1 -Clean` | corrections match both findings; whitespace clean; no post-Acceptance executable/test delta; strict docs exit 0 | d6526ddf |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | Minor | Architecture & Specification | Architect | `Q1-1`: `SPEC_ACTOR_RECENTFILES` still says every non-today day becomes a direct `actorRecentDay` child of `actorRecentOlder`, contradicting the new month/year hierarchy. Simplest fix: replace that stale sentence with the already specified `groupOlderDays` partition and nested node flow; do not change behavior. Resolved @ 61bf3f0a. | a067199e |
| 1 | Minor | Architecture & Specification | Architect | `Q1-2`: the direct-artifact Impact table omits changed `packages/core/README.md` and still marks changed `docs/user guides/core.md` as `planned` with no commit. Add the README and update both documentation dispositions to `done @ 412f78ce`; do not widen scope. Resolved @ 412f78ce (recorded in Contract). | 412f78ce |
| 2 | — | Final Approval | Quality | Judgment: `proceed`. Both retained findings are resolved; changed Needs, month/year hierarchy implementation, documentation, Acceptance evidence, MECE peers, and trace neighborhoods support the observable outcome. | d6526ddf |
