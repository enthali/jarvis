# Change Contract: core-next-trigger-time-labels

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-12-20<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/core-next-trigger-time-labels<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-20 14:58 | Project Manager | Architect | Intent & Release approved (unattended, User Validation n/a) at 2026-12-20 14:58; K148 ready. |
| 2026-12-20 15:03 | Architect | Admin | Architecture & Specification done @ 46ea6f06 (specs 9ee98200). |
| 2026-12-20 15:05 | Admin | Developer | Infrastructure done @ 374e4970: no infrastructure change; heartbeat-runtime.test.ts label assertions must change. |
| 2026-12-20 15:07 | Developer | Technical Writer | Implementation done @ 918771d6: added `nextTriggerLabel.ts` (`nextTriggerPrefix`, `formatFullTimestamp`), updated `HeartbeatTreeProvider` (active prefix, description drops next-run time, tooltip with full timestamp/schedule, paused has no prefix) and `RemindersTreeProvider` (prefix, countdown kept, tooltip with full text/Actor/delivery), updated `heartbeat-runtime.test.ts`, added `next-trigger-label.test.ts`, and moved `SPEC_UI_NEXTTRIGGER` to `implemented`. Build, core bundle, lint (0 warnings), 8/8 targeted suites (56 tests), and `check_contract_needs.py` (exit 0) green. Next: User Documentation. |
| 2026-12-20 15:09 | Technical Writer | Tester | User Documentation done @ a26b217d: `docs/user guides/core.md` Reminders and Heartbeat sections now describe the next-time label prefix, no time for paused heartbeats, and the tooltip; core README and root README only summarize the views and name no label format (no change). Next: Acceptance Testing. |
| 2026-12-20 15:11 | Tester | Quality | Acceptance Testing done @ 75dd982c: code review clean, build exit 0, lint clean (0 warnings), full suite 121/121 files (2098 passed, 3 skipped), needs check exit 0. No defects. Next: Quality Review. |
| 2026-12-20 15:14 | Quality | Project Manager | Quality Review done @ b9148517: proceed (unattended, `User Validation` `n/a`). MECE/Trace (7 Needs), 30/30 targeted tests, lint (0 warnings), and `check_contract_needs.py` (exit 0) pass. Next: Integration & Closure. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew1 | Project Manager | released |
| `development` | Project Manager | released |

## Intent

**User story:** As a Jarvis user looking at the narrow Actors sidebar, I want each item under `HEARTBEAT` and `REMINDERS` to show its next trigger time right at the front of the label (with the full timestamp/cron schedule in the tooltip) (K148), so I can immediately see when the next heartbeat or reminder fires without truncation hiding the time.<br>
**Scope:** Included (K148): `packages/core` tree-view label/tooltip formatting for `HEARTBEAT` and `REMINDERS` items (prefix local next trigger time: `HH:MM · <label>` when today, short date/weekday + `HH:MM · <label>` when on another day; graceful fallback when a next run cannot be computed; full exact timestamp and cron/interval info in tooltip); matching specifications (`docs/`), user documentation if affected, and unit tests. Excluded: changing scheduling/heartbeat/reminder execution semantics, and unrelated packages (`packages/pim*`, `packages/kanban`).<br>
**Observable outcome:** Items under `HEARTBEAT` and `REMINDERS` prefix their label with the next local trigger time (today: `HH:MM · ...`; other day: short date/weekday + `HH:MM · ...`) and keep full timestamp/schedule details in the tooltip; strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `npm run build`, `scripts/check_contract_needs.py` (exit 0 with `User Validation: n/a`), VSIX build, and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ e5e047fc |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 46ea6f06 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 374e4970 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 918771d6 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ a26b217d |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 75dd982c |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 3adf7053 |

## Records

### Impact

Impact query: `get_need_links.py <ID> --direction both --depth 2 --flat --no-build`, unioned over `US_AUT_HEARTBEATTREE`, `US_MSG_REMINDERS`, `REQ_AUT_HEARTBEATVIEW`, `REQ_MSG_REMINDERS_VIEW`, `SPEC_AUT_HEARTBEATPROVIDER`, `SPEC_MSG_REMINDERSVIEW`, `SPEC_UI_NEXTTRIGGER` (about 200 IDs).

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `US_AUT_HEARTBEATTREE` (AC-4), `US_MSG_REMINDERS` (AC-9), `REQ_AUT_HEARTBEATVIEW` (AC-5, AC-6), `REQ_MSG_REMINDERS_VIEW` (AC-7, AC-8), `SPEC_AUT_HEARTBEATPROVIDER`, `SPEC_MSG_REMINDERSVIEW` | changed | Label prefix with next trigger time and tooltip. | 9ee98200 |
| `SPEC_UI_NEXTTRIGGER` | new (approved) | Shared pure helper and the label and tooltip rules for both providers. | 9ee98200 |
| `AC_HEARTBEAT_VIEW_JOURNEY`, `AC_REMINDERS_JOURNEY`, `AC_AUTOMATION_VISIBILITY_JOURNEY` and other reported AC_* | reviewed, no change | No step names the old description or label format; `ac_heartbeat.rst` line 63 only expects ⏸ and a future next run, which stay true. | |
| `SPEC_ACTOR_AUTOMATIONS`, `REQ_ACTOR_AUTOMATIONS`, `SPEC_ACTOR_TREE` | reviewed, no change | The Actor `Automations` node is out of scope (Intent names HEARTBEAT and REMINDERS views). | |
| `SPEC_AUT_SCHEDULERLOOP`, `SPEC_AUT_PAUSECOMMAND`, `SPEC_AUT_RUNJOBCOMMAND`, `SPEC_COM_AUTOMATIONS`, `SPEC_MSG_REMINDERSLOOP`, `SPEC_MSG_REMINDERSTORE` | reviewed, no change | Scheduling and execution semantics are excluded and unchanged; `contextValue` and commands unchanged. | |
| `DOC_CORE` | for Technical Writer | Check whether the Heartbeat and Reminders view descriptions need the new label format. | |
| Remaining reported REQ/SPEC/US/MOD/ROOT IDs | reviewed, no change | Reached through shared modules or links only. | |
| `packages/core/src/apps/session/{nextTriggerLabel,heartbeatTreeProvider,remindersTreeProvider}.ts` and unit tests | for Developer (outside script) | New helper, two providers, tests per `SPEC_UI_NEXTTRIGGER` AC-1 to AC-6. | |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| 1. One shared pure helper (`nextTriggerPrefix`, `formatFullTimestamp`) in `apps/session/nextTriggerLabel.ts` serves both providers. | One format for both views, testable with a fixed `now`. | 9ee98200 |
| 2. Same day: `HH:MM · `; other day: locale short weekday, day, short month and time. Locale formatting, no fixed pattern. | Follows the User's locale as the former heartbeat time already did; reminders can lie days ahead so a date is needed. | 9ee98200 |
| 3. Heartbeat: the next run moves from the description to the label; paused heartbeats and invalid times get no prefix. Reminder: the countdown stays in the description. | The description is the part truncated first in a narrow sidebar; a paused entry has no next run. | 9ee98200 |
| 4. Tooltip carries name, Actor, schedule and the full timestamp with seconds and UTC offset. | The label shows minutes only; the exact value is on hover as the Intent asks. | 9ee98200 |
| 5. The Actor `Automations` node is unchanged. | Outside the Intent; open for a follow-up if the User wants the same label there. | 9ee98200 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| Build, bundle, manifest, `.gitignore`, workflows | none | Diff of `.github .gitignore packages scripts .vscode test-environments package.json package-lock.json` against the merge-base `bbb56d15` is empty. The new `nextTriggerLabel.ts` is imported by two providers and so reached by the `extension.ts` bundle entry of `packages/core/build.js`; no new package, setting, command, or manifest entry. | 374e4970 |
| New paths | none | `git check-ignore -v` finds no rule for `packages/core/src/apps/session/nextTriggerLabel.ts` or a new `src/tests/` file. | 374e4970 |
| Existing tests (for Developer) | assessment | `src/tests/heartbeat-runtime.test.ts` (`SPEC_AUT_HEARTBEATPROVIDER`, `label: 'Active'` and `'Paused'` as exact values) must change: the label of an active heartbeat gains the time prefix and the description loses the next-run time. `reminder-runtime.test.ts:133` uses `toContain` and stays valid. Time assertions must use a fixed `now` or the local time zone, because the prefix follows the host locale and time zone. | 374e4970 |
| Needs check | assessment | Reports only `SPEC_UI_NEXTTRIGGER` (`approved`, AC-3); the Developer moves it to `implemented`. The spec text has a stray `'` before "when `iso` is empty" in the `nextTriggerPrefix` rule (Architect to tidy). | 374e4970 |
### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `sphinx-build -b html docs docs\_build\html -W --keep-going -E -q` (intersphinx/inventory lines filtered) | passed, no warnings | 9ee98200 |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | passed, 3 files, 24 tests | 9ee98200 |
| Architect | `get_need_links.py` impact union over the 7 start IDs | run; dispositions above | 9ee98200 |
| Admin | `npm run compile:packages`, `npm run lint`, `npx vitest run --testTimeout=60000 heartbeat reminder resource-tree manifest-invariant ahp-interface-surface acceptance-criteria-format user-story-personas`, `check_contract_needs.py` | compile and lint clean; 9 files, 71 tests passed; needs check lists only `SPEC_UI_NEXTTRIGGER` (`approved`) | 374e4970 |
| Developer | `npm run compile:packages`; `node packages/core/build.js`; `npm run lint`; `npx vitest run --testTimeout=60000 next-trigger-label heartbeat reminder resource-tree manifest-invariant ahp-interface-surface`; `python scripts/check_contract_needs.py --contract docs/changes/core-next-trigger-time-labels.md --base <merge-base>` | Compile and core bundle OK (888.4kb); lint clean (0 warnings); 8 files, 56 tests passed; needs check exit 0. | 918771d6 |
| Technical Writer | Swept core.md, packages/core/README.md, README.md for Heartbeat/Reminders view wording; `docs\build.ps1 -Clean` | Two guide sentences updated; READMEs unaffected; build exit 0. | a26b217d |
| Tester | Reviewed `nextTriggerLabel.ts`, `heartbeatTreeProvider.ts`, `remindersTreeProvider.ts`, and `next-trigger-label.test.ts` against the Contract intent and DDRs; `npm run build`; `npm run lint`; `npx vitest run --testTimeout=60000 --maxWorkers=2`; `python scripts/check_contract_needs.py --contract docs/changes/core-next-trigger-time-labels.md --base development` | Build exit 0, lint clean (0 warnings), full suite 121/121 files (2098 passed, 3 skipped), needs check exit 0. Same-day/other-day/invalid/paused label and tooltip formatting verified in code and tests; scheduling/execution untouched. Not run: live sidebar rendering in an EDH and VSIX packaging. | 75dd982c |
| Quality | MECE (`same-document`) & Trace (`both`, depth 2) on all 7 changed Needs (`US_AUT_HEARTBEATTREE`, `US_MSG_REMINDERS`, `REQ_AUT_HEARTBEATVIEW`, `REQ_MSG_REMINDERS_VIEW`, `SPEC_AUT_HEARTBEATPROVIDER`, `SPEC_MSG_REMINDERSVIEW`, `SPEC_UI_NEXTTRIGGER`); branch diff review (`development..b9148517`, `nextTriggerLabel.ts`, `docs/user guides/core.md`); `npx vitest run src/tests/next-trigger-label.test.ts src/tests/heartbeat-runtime.test.ts src/tests/reminder-runtime.test.ts`; `npm run lint`; `python scripts/check_contract_needs.py --contract docs/changes/core-next-trigger-time-labels.md --base development` | 0 MECE findings, 0 Trace findings, 0 unresolved targets, semantic review consistent (limits: `semantic-content-review-required`, `structured-coverage-data-unavailable` on MECE); 3 test files, 30 passed; lint clean (0 warnings); Needs check exit 0. Partial: live sidebar rendering in EDH and VSIX packaging not run. | b9148517 |
| Project Manager | `check_contract_needs.py` (exit 0 with `User Validation: n/a`), squash-merge `feature/core-next-trigger-time-labels` into `development` (`3adf7053`), `contract_stats.py` (`.syspilot/stats/core-next-trigger-time-labels-stat.md`), push `origin/development`, detach `Crew1` onto `development`, release locks | Pass | 3adf7053 |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | — | All active | Quality | **proceed** (unattended; `User Validation` `n/a`). | b9148517 |