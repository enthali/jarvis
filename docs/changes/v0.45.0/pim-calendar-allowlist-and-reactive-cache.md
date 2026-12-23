# Change Contract: pim-calendar-allowlist-and-reactive-cache

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-12-21<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/pim-calendar-allowlist-and-reactive-cache<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-21 10:29 | Project Manager | Architect | User approved Intent & Release (unattended, User Validation n/a) at 2026-12-21 10:29; combined K152+K155 (allowlist default @Default, Calendars filter, Actor open/setVisible, SWR + week polling, one onDidUpdate per changed window refresh). |
| 2026-12-21 10:32 | Architect | Admin | Architecture & Specification done @ eedcaab3: updated `REQ_PIM_CALENDAR`, `REQ_PIM_CALENDARTOOL`, `REQ_PIM_CALENDARVIEW`, `SPEC_PIM_CALENDAR`, `SPEC_PIM_CALENDARTOOL`, `SPEC_PIM_CALENDARVIEW` (`:status: approved`). `OutlookCalendarFacet.listEvents` already filters by `account`+`calendar`, so no `pim-outlook-com` change is needed (ADR-1). DDR-1 (`jarvis.pim.calendar.visible` empty array = `@Default` only) and DDR-2 (60 s round-robin polling of up to 8 visited windows) marked `USER REVIEW REQUIRED`. Strict Sphinx (`-W`) and 3 spec Vitest suites (24/24) green. Next: Infrastructure Impact. |
| 2026-12-21 10:36 | Admin | Developer | Infrastructure Impact done @ 5633cce7: no infrastructure change (empty infra diff; baseline 9 suites/171 tests, lint, webview tsc, compile green). Developer: extend two pinned tests (`pim-provider-api.test.ts:293-295` Jarvis PIM key list; `pim-calendar-requirements.test.ts` ~177-185 action enum, `modelDescription` <= 400 chars, `/read-only/i`, no `/outlook/i`); the vscode mock has no config `update` or view-state driver, so use a local config stub and fake timers; move the 6 `approved` Needs to `implemented`. |
| 2026-12-21 11:16 | Developer | Technical Writer | Implementation done @ bdc5afe6: workspace-scoped `jarvis.pim.calendar.visible` (`scope: resource`, unset = `@Default` only, explicit `[]` = 0 calendars per User discussion), `CalendarService` SWR + `getCached` + content-fingerprinted `onDidUpdate`, `CalendarTool` `open`/`setVisible`/`visible`/allowlist bypass, `CalendarViewProvider` cached `listCalendars`/`setCalendars`/`silentUpdate`/config reload/60 s polling, leftmost `Calendars` filter (`Default` first, then alphabetical), `silentUpdate` keeps open popovers/dropdowns/drawer untouched. 6 Needs moved to `implemented`. Build, webview tsc/bundle, lint, 9 suites (175/175), `check_contract_needs.py` (exit 0) green. Sent Architect a note on the User-directed DDR-1 deviations (workspace scope, `[]` = empty) and duplicate `AC-13` in `REQ_PIM_CALENDARVIEW`. Next: User Documentation. |
| 2026-12-21 11:35 | Technical Writer | Quality | User Documentation done @ e6345546: `pim.md` (calendar tool `open`/`setVisible`/`visible`, Visible calendars allowlist, Calendars filter, quiet refresh, settings table and "two settings"), root `README.md` and `packages/pim/README.md` updated; documents the User-directed behavior (workspace scope, unset = `@Default` only, `[]` = none), not the superseded DDR-1 wording; docs build and disclosure test green. Next: Quality Review. |
| 2026-12-21 11:36 | Quality | Tester | Acceptance Testing is still open; handing over to Tester@Crew1 for Acceptance Testing (domain checks, adversarial walkthroughs, full Vitest suite gate) before Quality Review. |
| 2026-12-21 11:23 | Tester | Quality | Acceptance Testing done @ e6345546 (code bdc5afe6): build, webview tsc, lint (0 warnings), `check_contract_needs.py` (exit 0), DOM/CSP grep, domain walkthrough, and full Vitest gate (122/122 files, 2107 passed, 3 skipped). Logged 2 Minor non-blocking observations (T1-1, T1-2). Live EDH walkthrough not run. Next: Quality Review. |
| 2026-12-21 11:27 | Quality | Project Manager | Quality Review `proceed` (`USER REVIEW REQUIRED` for DDR-1 and DDR-2). All 5 Quality-owned Goals checked; MECE/Trace (6 Needs, 0 findings, 0 unresolved) and semantic review passed; T1-1/T1-2 Minor non-blocking; `check_contract_needs.py` exit 0. Next: Integration & Closure. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew1 | Project Manager | released |
| `development` | Project Manager | released |

## Intent

**User story:** As a Jarvis user and Actor using `jarvis-pim` calendars, I want one visible-calendar allowlist (default `@Default`) shared by the Calendar viewer and Actors, Actor actions to open the viewer and update the allowlist, and a reactive cache (60 s TTL for chat, SWR + session week round-robin polling for the visible viewer) firing one `onDidUpdate` per refreshed changed window (K152 + K155), so shared calendars stay out of the way until opted in and the viewer stays fast and in sync with Actor queries.<br>
**Scope:** Included (K152 + K155): `packages/pim` — (1) setting `jarvis.pim.calendar.visible` (allowlist of `<provider>:<account>:<calendar>` using short K140 handles; default `@Default` only so shared calendars are opt-in); (2) `CalendarService` applies the allowlist by default for both viewer and `jarvis_pim_calendar` `list` (skipping disabled calendars at the provider call), keeps 60 s fresh TTL for chat calls, supports SWR + round-robin polling of visited weeks while the viewer panel is visible, and emits `onDidUpdate` **once per completed changed window refresh** (content-checked, never per item); (3) `CalendarViewProvider` + `webview/calendar.{ts,css}` add a `Calendars` multi-select filter reading/writing `jarvis.pim.calendar.visible` and react to `onDidUpdate` + `onDidChangeConfiguration` (updating silently only when the active window and visible allowlist match, 0 extra COM calls); (4) `jarvis_pim_calendar` returns `visible: boolean` on `calendars`, keeps explicit `list(calendar: ...)` allowed for Actors even for non-allowlisted calendars, adds `open` (opens the viewer) and an action to update the allowlist; `packages/pim-outlook-com` only if passing allowed calendar filters down avoids fetching disabled calendars; matching specs (`docs/`), user docs, and unit/webview tests. Excluded: calendar writes (create/update/delete/RSVP), changing `jarvis_pim_mail`, and K128 (Tasks in Actors).<br>
**Observable outcome:** Only `@Default` calendars load by default; Viewer `Calendars` filter and Actor allowlist tool share `jarvis.pim.calendar.visible`; Actors can open the viewer and explicitly query non-allowlisted calendars without triggering unrelated viewer redraws; `CalendarService` keeps 60 s fresh TTL for chat, serves SWR + visible-panel week polling for the viewer, and emits one `onDidUpdate` per refreshed changed window; strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `npm run build`, `npx tsc -p packages/pim/webview`, `scripts/check_contract_needs.py` (exit 0 with `User Validation: n/a`), and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ af7f738e |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ eedcaab3 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 5633cce7 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ bdc5afe6 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ e6345546 |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ e6345546 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 5880bb9d |

## Records

### Impact

Impact query: `python C:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py <START> --direction both --depth 2 --flat --no-build` for `<START>` in `SPEC_PIM_CALENDAR`, `SPEC_PIM_CALENDARTOOL`, `SPEC_PIM_CALENDARVIEW`, `REQ_PIM_CALENDAR` (115 unique IDs total, union of results plus start IDs).

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_PIM_CALENDAR` | update (`approved`) | AC-7 adds SWR + single `onDidUpdate` per changed window refresh; AC-9 adds `jarvis.pim.calendar.visible` allowlist (default `@Default` only). | eedcaab3 |
| `REQ_PIM_CALENDARTOOL` | update (`approved`) | AC-1/AC-2/AC-5 add `open` and `setVisible` actions, `visible: boolean` on `calendars`, allowlist filtering on `list` when `calendar` is omitted, and explicit `calendar` override. | eedcaab3 |
| `REQ_PIM_CALENDARVIEW` | update (`approved`) | AC-9 adds `Calendars` multi-select filter reading/writing `jarvis.pim.calendar.visible`; AC-13 adds SWR, round-robin week polling while visible, and silent `onDidUpdate`/config reactions. | eedcaab3 |
| `SPEC_PIM_CALENDAR` | update (`approved`) | Adds `staleWhileRevalidate`, content-fingerprinted `onDidUpdate` (vscode-free), `jarvis.pim.calendar.visible` schema and helpers (`isCalendarVisible`, `parseVisibleCalendarKey`); AC-9/AC-10. | eedcaab3 |
| `SPEC_PIM_CALENDARTOOL` | update (`approved`) | 6-action schema (`open`, `setVisible`), `visible` field on `calendars`, allowlist resolution in `list` skipping disabled calendars, explicit `calendar` bypass; AC-1/AC-8. | eedcaab3 |
| `SPEC_PIM_CALENDARVIEW` | update (`approved`) | Adds `setCalendars` / `silentUpdate` messages, `calendars` in `events`, cached `listCalendars`, `activeRange` + bounded `visitedRanges` (8), `onDidUpdate` zero-extra-call guard, `onDidChangeConfiguration`, and 60 s round-robin polling while visible; AC-11/AC-12. | eedcaab3 |
| `DOC_PIM` | user-doc update (Technical Writer) | `docs/user guides/pim.md`: document `jarvis.pim.calendar.visible`, Viewer `Calendars` filter, Actor `open`/`setVisible` actions, and SWR/polling behavior. | — |
| `AC_PIM_CALENDAR_JOURNEY` | unaffected | Manual journey still applies; no incompatible step changed. | — |
| `MOD_PIM`, `US_ACTOR_MAIL`, `US_MOD_INSTALL`, `US_PIM_CALENDAR`, `US_PIM_CALENDARVIEW`, `US_PIM_CATEGORIES`, `US_PIM_MAILREAD`, `US_PIM_PROVIDER_API` | unaffected | L0 stories and module container stay outcome-only and valid. | — |
| `REQ_OLK_CALENDAR`, `SPEC_OLK_CALENDAR` | unaffected | `OutlookCalendarFacet.listEvents` already filters by `account` and `calendar` and skips non-matching folders; no `pim-outlook-com` change needed. | — |
| `REQ_ACTOR_ADDRESS`, `REQ_ACTOR_MAIL`, `REQ_ACTOR_SCHEMA`, `REQ_AUT_SCHEDULER`, `REQ_ENG_ACTORINDICATOR`, `REQ_ENG_ACTORLIST`, `REQ_ENG_ACTORMARK`, `REQ_ENG_CONTRACT`, `REQ_ENG_TOOLNS`, `REQ_ENG_TOOLREGISTRY`, `REQ_ENG_WORKTREEROOT`, `REQ_FLOW_LOADMORE`, `REQ_FLOW_WEBVIEWPANEL`, `REQ_MOD_ADDONS`, `REQ_MOD_READINESS`, `REQ_MOD_SKILL_PROVISION`, `REQ_MOD_ZEROTRACE`, `REQ_OLK_CATENABLE`, `REQ_OLK_COMBRIDGE`, `REQ_OLK_ENABLE`, `REQ_OLK_MAILATTACHMENT`, `REQ_OLK_MAILDISCOVER`, `REQ_OLK_MAILREAD`, `REQ_OLK_MAILWRITE`, `REQ_OLK_SCOPEMODE`, `REQ_OLK_TASKENABLE`, `REQ_OLK_TASKPROVIDER`, `REQ_OLK_WORKER`, `REQ_PIM_API`, `REQ_PIM_CACHE`, `REQ_PIM_CATTOOL`, `REQ_PIM_CATVIEW`, `REQ_PIM_DEFAULTACTOR`, `REQ_PIM_MAILATTACHMENT`, `REQ_PIM_MAILDISCOVER`, `REQ_PIM_MAILPROVIDER`, `REQ_PIM_MAILSKILL`, `REQ_PIM_MAILTOOL`, `REQ_PIM_MAILWRITE`, `REQ_PIM_SERVICE`, `REQ_PIM_SYNCFINDINGS`, `REQ_PIM_TASKEDITOR`, `REQ_PIM_TASKSERVICE`, `REQ_PIM_TASKTOOL` | unaffected | Outside calendar allowlist/SWR/polling scope; `JarvisPimApi` stays v2. | — |
| `SPEC_ACTOR_CREATETOOL`, `SPEC_ACTOR_MAIL`, `SPEC_AUT_JOBREG`, `SPEC_AUT_LISTJOBS_TOOL`, `SPEC_AUT_LISTMODELS`, `SPEC_ENG_ACTORINDICATOR`, `SPEC_ENG_API`, `SPEC_ENG_REGISTER_TOOL`, `SPEC_ENG_TOOLREF`, `SPEC_EXP_TREEREFRESH`, `SPEC_FLOW_ARCHIVEWATCH`, `SPEC_FLOW_CHORDRENDER`, `SPEC_FLOW_DATASERVICE`, `SPEC_FLOW_LOADMORE`, `SPEC_FLOW_LOGVIEWER`, `SPEC_FLOW_REQUEUE`, `SPEC_FLOW_WEBVIEW`, `SPEC_MOD_FLOW_PKG`, `SPEC_MOD_MCP_PKG`, `SPEC_MOD_PIM_OLK_PKG`, `SPEC_MOD_PIM_PKG`, `SPEC_MOD_SKILL_PROVISION`, `SPEC_MSG_EDITORPLACEMENT`, `SPEC_MSG_MCPSERVER`, `SPEC_MSG_REMINDERSTOOLS`, `SPEC_OLK_ACTORMAIL`, `SPEC_OLK_CATENABLE`, `SPEC_OLK_MAILATTACHMENT`, `SPEC_OLK_MAILDISCOVER`, `SPEC_OLK_MAILREAD`, `SPEC_OLK_MAILWRITE`, `SPEC_OLK_SCOPEMODE`, `SPEC_OLK_SETTINGS`, `SPEC_OLK_TASKENABLE`, `SPEC_OLK_WORKER`, `SPEC_PIM_API`, `SPEC_PIM_CACHE`, `SPEC_PIM_CALENDARLAYOUT`, `SPEC_PIM_CATTOOL`, `SPEC_PIM_CATVIEW`, `SPEC_PIM_DEFAULTACTOR`, `SPEC_PIM_IMAILPROVIDER`, `SPEC_PIM_MAILATTACHMENT`, `SPEC_PIM_MAILDISCOVER`, `SPEC_PIM_MAILSKILL`, `SPEC_PIM_MAILTOOL`, `SPEC_PIM_MAILWRITE`, `SPEC_PIM_SERVICE`, `SPEC_PIM_SYNCFINDINGS`, `SPEC_PIM_TASKSERVICE`, `SPEC_PIM_TASKTOOL`, `SPEC_REC_DISPATCH`, `SPEC_REL_PKGCONTRACT` | unaffected | No change needed; provider API v2, mail, tasks, categories, and layout helpers remain unchanged. | — |
| **Outside script reach:** `packages/pim/package.json` | implementation (Developer) | Add `jarvis.pim.calendar.visible` configuration setting and extend `jarvis_pim_calendar` schema/description (`open`, `setVisible`, `calendars` param). | — |
| **Outside script reach:** `packages/pim/src/CalendarService.ts`, `CalendarTool.ts`, `CalendarViewProvider.ts`, `extension.ts` | implementation (Developer) | Implement allowlist helpers, SWR, content-fingerprinted `onDidUpdate`, tool actions, cached `listCalendars`, `setCalendars`/`silentUpdate`, `onDidChangeConfiguration`, and 60 s round-robin polling while visible. | — |
| **Outside script reach:** `packages/pim/webview/calendar.ts`, `packages/pim/webview/calendar.css` | implementation (Developer) | Add `Calendars` multi-select popover in the filter bar (single-row, no horizontal scrollbar) and handle `silentUpdate`. | — |
| **Outside script reach:** `src/tests/` calendar unit/view/tool tests | tests (Developer / Tester) | Cover allowlist default/exact match, SWR, single `onDidUpdate`, polling stop on hide/dispose, `open`/`setVisible`, and explicit non-allowlisted `list(calendar: ...)`. | — |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| ADR-1: Query providers per visible `(account, calendar)` tuple in `packages/pim` instead of adding a new filter parameter to `CalendarFacet`. | `OutlookCalendarFacet.listEvents` already filters by `account` and `calendar` and skips non-matching folders (`OutlookCalendarFacet.ts:157`). Zero change to `packages/pim-outlook-com` or `JarvisPimApi` v2. | eedcaab3 |
| ADR-2: Keep `CalendarService.onDidUpdate` vscode-free (listener set returning `{ dispose() }`) and push `silentUpdate` from host to webview instead of overloading `requestId` responses. | Preserves direct Vitest testing of `CalendarService` and avoids dropping valid background updates against the webview's monotonic `requestId` counter. | eedcaab3 |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| DDR-1: **USER REVIEW REQUIRED:** `jarvis.pim.calendar.visible` defaults to `[]`, meaning `@Default` calendars only (no wildcard string such as `*:*:@Default`). Non-empty arrays match exact `<provider>:<account>:<calendar>` entries (split on the first two `:` so calendar names with `:` are preserved). | Avoids wildcard syntax inside handles and ensures unchecking all calendars resets safely to `@Default` only; simplest reversible choice in `unattended` mode. | eedcaab3 |
| DDR-2: **USER REVIEW REQUIRED:** Round-robin polling ticks every 60 s while `panel.visible === true`, refreshing one stale visited window (bounded LRU of 8) per tick; stops immediately when hidden or disposed. | Matches the existing 60 s cache TTL without bursting Outlook COM requests; zero background load when the panel is hidden or closed. | eedcaab3 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| CI, `.github`, `.gitignore`, `package.json`, `package-lock.json`, `scripts`, `.vscode`, `test-environments`, packaging | none | `git diff <merge-base> HEAD --stat` over these paths is empty; no new packages, tracked paths or build steps. Source is reached by the existing `pim` `build.js` and webview bundles (`calendar.{ts,css}` already built by `webview-build.js`). | 5633cce7 |
| `packages/pim/package.json` manifest | none (Developer edits) | New setting `jarvis.pim.calendar.visible` joins the existing "Jarvis PIM" group (a static manifest edit, no CI change); the `jarvis_pim_calendar` tool schema gains `open` and `setVisible` (static edits, pattern source: the `refs` field of `jarvis_pim_mail`). | 5633cce7 |
| Pinned test: `pim-provider-api.test.ts:293-295` | assessment | Pins the "Jarvis PIM" group to exactly `['jarvis.pim.defaultActor']`; adding `jarvis.pim.calendar.visible` breaks it and the Developer must extend the expected key list. | 5633cce7 |
| Pinned test: `pim-calendar-requirements.test.ts:~177-185` | assessment | Pins the `jarvis_pim_calendar` `action` enum to exactly `['list','get','calendars','reveal']`, `modelDescription` `<= 400` chars, matching `/read-only/i` and `data`, and no `/outlook/i` anywhere in the tool JSON; the Developer must extend the enum and keep the `modelDescription` within these bounds (or change the test and record why, since `setVisible` writes a User setting). | 5633cce7 |
| Test environment for new behavior | assessment | `src/tests/__mocks__/vscode.ts` has `getConfiguration()` returning only `get` (always `undefined`) and a no-op `onDidChangeConfiguration`; there is no `update` and no `onDidChangeViewState` driver, so `setVisible` and `onDidChangeConfiguration` tests need a local config stub in the test file (or a mock extension, then `SPEC_*` static members must stay intact). Polling needs fake timers. `CalendarService` is vscode-free (ADR-2), so its tests need no mock. | 5633cce7 |
| Settings documentation | assessment | `README.md:55`, `packages/pim/README.md:29`, `docs/design/spec_cfg.rst:16` and `docs/design/spec_mod.rst:88` describe the PIM settings group as exactly one setting (`jarvis.pim.defaultActor`); Architect (spec) and Technical Writer (READMEs, `docs/user guides/pim.md`) must widen the wording; not infrastructure. | 5633cce7 |
| Needs check | assessment | `check_contract_needs.py` exit 1: 6 `approved` findings (AC-3: `REQ_PIM_CALENDAR`, `REQ_PIM_CALENDARTOOL`, `REQ_PIM_CALENDARVIEW`, `SPEC_PIM_CALENDAR`, `SPEC_PIM_CALENDARTOOL`, `SPEC_PIM_CALENDARVIEW`), all Developer status moves; no AC-9 hits. | 5633cce7 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `sphinx-build -b html docs docs\_build\html -W --keep-going -E -q` | Exit 0, zero warnings (intersphinx lines filtered). | eedcaab3 |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | 3 files passed, 24/24 tests passed. | eedcaab3 |
| Admin | `npx vitest run --testTimeout=60000 pim-calendar pim-provider-api manifest-invariant tool-reference-namespace pim-categories-default pim-actor-mail` (baseline) | 9 files passed, 171/171 tests passed. | 5633cce7 |
| Admin | `npm run lint`; `npx tsc -p packages/pim/webview`; `npm run compile:packages` | Exit 0 (`--max-warnings=0`); webview type-check and compile clean. | 5633cce7 |
| Admin | `git diff <merge-base> HEAD --stat -- .github .gitignore packages scripts .vscode test-environments package.json package-lock.json` | Empty. | 5633cce7 |
| Admin | `python scripts/check_contract_needs.py --contract docs/changes/pim-calendar-allowlist-and-reactive-cache.md --base <merge-base>` | Exit 1 with 6 AC-3 (`approved`) findings, none infrastructure. | 5633cce7 |
| Developer | `npm run build`; `npx tsc -p packages/pim/webview --noEmit`; `node packages/pim/webview-build.js`; `npm run lint` | All exit 0; 0 warnings (`calendar.js` 76.6kb, `calendar.css` 21.0kb). | bdc5afe6 |
| Developer | `npx vitest run --testTimeout=60000 pim-calendar pim-provider-api manifest-invariant tool-reference-namespace pim-categories-default pim-actor-mail` (and re-run `pim-calendar-view`) | 9/9 files passed, 175/175 tests passed (11/11 in `pim-calendar-view` after fixing trailing `undefined` mock arg). | bdc5afe6 |
| Developer | `python scripts/check_contract_needs.py --contract docs/changes/pim-calendar-allowlist-and-reactive-cache.md --base ef0dffc9f9fb54ae6ca950b6b20acc5627ca0173` | Exit 0, zero findings. | bdc5afe6 |
| Technical Writer | `docs\build.ps1 -Clean`; `npx vitest run src/tests/extension-readiness-disclosure.test.ts` | Build exit 0; 7/7 passed. Written from the Developer handoff and code; not seen live. | e6345546 |
| Tester | `npm run build`; `npx tsc -p packages/pim/webview --noEmit`; `npm run lint` | All exit 0; 0 warnings (`--max-warnings=0`). | e6345546 |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2` | 122/122 files passed (2107 passed, 3 skipped). | e6345546 |
| Tester | `python scripts/check_contract_needs.py --contract docs/changes/pim-calendar-allowlist-and-reactive-cache.md --base ef0dffc9f9fb54ae6ca950b6b20acc5627ca0173` | Exit 0, zero findings. | e6345546 |
| Tester | DOM/CSP grep (`packages/pim/webview/calendar.ts`) & domain walkthrough (`CalendarService.ts`, `CalendarTool.ts`, `CalendarViewProvider.ts`, `calendar.ts`, `package.json`, tests) | Zero `innerHTML`/`outerHTML`/`eval`/`document.write`/remote URLs (only SVG namespace URI). Verified `unset` vs `[]` allowlist, colon-preserving key parse, `open`/`setVisible`/`visible`/explicit-calendar bypass, `SWR` + single content-fingerprinted `onDidUpdate`, zero-extra-call `buildSilentUpdate`, and `renderAll()` leaves open popovers/dropdowns/drawer untouched. Live EDH walkthrough not run. | e6345546 |
| Quality | `analyze_mece.py <NEED> --scope same-document` and `analyze_trace.py <NEED> --direction both --depth 2` across all 6 changed Needs (`REQ_PIM_CALENDAR`, `REQ_PIM_CALENDARTOOL`, `REQ_PIM_CALENDARVIEW`, `SPEC_PIM_CALENDAR`, `SPEC_PIM_CALENDARTOOL`, `SPEC_PIM_CALENDARVIEW`) + semantic review of diff (`ef0dffc9..e6345546`) | Full for stated scope: 0 MECE findings, 0 Trace findings, 0 unresolved targets; US → REQ → SPEC → code → tests → user docs semantically consistent (aligned at `61ccd5e7`). | e6345546 |
| Quality | `python scripts/check_contract_needs.py --contract docs/changes/pim-calendar-allowlist-and-reactive-cache.md --base ef0dffc9f9fb54ae6ca950b6b20acc5627ca0173` | Exit 0, zero findings. | e5df7312 |
| Project Manager | `check_contract_needs.py` (exit 0), squash-merge `feature/pim-calendar-allowlist-and-reactive-cache` into `development` (`5880bb9d`), `contract_stats.py` (`.syspilot/stats/pim-calendar-allowlist-and-reactive-cache-stat.md`), push `origin/development`, detach `Crew1` onto `development`, release locks | Pass (`USER REVIEW REQUIRED`: DDR-1 allowlist unset=`@Default`/`[]`=none, DDR-2 60 s round-robin polling up to 8 windows; T1-1/T1-2 non-blocking) | 5880bb9d |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | Minor (non-blocking) | Implementation | Developer | T1-1: `registerCalendarView`'s 60 s round-robin polling (`startPolling`/`stopPolling`/`pollNextWindow`), `onDidUpdate` host guard, and `onDidChangeConfiguration` listener lack direct unit tests because the `vscode` mock has no view-state/config-change drivers; verified by code inspection. | e6345546 |
| 1 | Minor (non-blocking) | Implementation | Developer | T1-2: `silentUpdate` in `packages/pim/webview/calendar.ts:1435` applies `msg.items` without checking `msg.from`/`msg.to` against the webview's current window (normally aligned via FIFO `postMessage`, though a rapid navigation could briefly flash the previous window). | e6345546 |
| 1 | — | Quality Review | Quality | `proceed` (`USER REVIEW REQUIRED`: DDR-1 workspace allowlist `jarvis.pim.calendar.visible` unset = `@Default` only / `[]` = none, DDR-2 60 s round-robin polling of up to 8 visited windows while visible). All 5 Quality-owned Goals checked; T1-1 and T1-2 non-blocking; `check_contract_needs.py` exit 0. | e6345546 |
