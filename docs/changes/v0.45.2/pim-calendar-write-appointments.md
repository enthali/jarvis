# Change Contract: pim-calendar-write-appointments

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-23<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/pim-calendar-write-appointments<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-23T14:12Z | Project Manager | Architect@Crew1 | User approved `Intent & Release` (`checked @ b417b89e`) at `2026-12-23T14:12Z`, `Operation Mode: autonomous` (Slice A + K182; edit/delete any appointment without participants; Undo for Actor changes). Next: `Architecture & Specification` (then `Design Review`, `Infrastructure Impact`, `Implementation`, `User Documentation`, `Acceptance Testing`, Quality review). |
| 2026-12-23T14:18Z | Architect@Crew1 | Developer@Crew1 | `Architecture & Specification` `done @ 0cb0e166`: updated 10 Calendar Needs across 5 RST files (155 Need IDs dispositioned, 14 direct artifacts). Next: `Design Review`. |
| 2026-12-23T14:20Z | Developer@Crew1 | Architect@Crew1 | `Design Review` `done @ 137d5df0`: recorded `none` (additive optional `CalendarFacet` write methods at API v2, pure `CalendarUndo`, strict Slice A boundary, and `jarvis.openCalendar` mirroring `jarvis.openTasks` are already minimal). Next: Architect decides `Design Review` and hands to Admin for `Infrastructure Impact`. |
| 2026-12-23T14:20Z | Architect@Crew1 | Admin@Crew1 | `Design Review` `checked @ aeb050ae` (accepted `none`). Next: `Infrastructure Impact`. |
| 2026-12-23T14:22Z | Admin@Crew1 | Developer@Crew1 | `Infrastructure Impact` `done @ c3885c4c`: no build/CI/packaging change; pins in `### Infrastructure & Tooling`: (1) `pim-mail-api.test.ts` source scan bans `.Delete(`/`.Remove(` in all pim sources, exempt only calendar files and keep `.Send(` banned; (2) `pim-calendar-requirements.test.ts` pins the read-only tool manifest (6-action enum, `/read-only/i`, `<= 400`, no "outlook") and read-only `CALENDAR_SCRIPTS`; (3) `jarvis.pim.hasCalendarProviders` and `CalendarService.hasProviders()` do not exist yet (set it like `hasTaskProviders`, `extension.ts` L59-60/L445-449); `jarvis.openCalendar` is already contributed, add icon plus `view/title` `navigation@3`. Live Outlook probe needs `hw-outlook-com`, EDH preview `hw-edh`. Next: `Implementation`. |
| 2026-12-23T14:33Z | Developer@Crew1 | Technical Writer@Crew1 | `Implementation` `done @ 559d3518`: delivered Slice A calendar writes (`api.ts` v2 optional capabilities, `CalendarFacet.ts`, pure `CalendarUndo.ts`, `CalendarService.ts` `invalidateAndNotify` + `findDuplicateEvent`, `PimProviderRegistry.ts` gating, `CalendarTool.ts` 12 actions + Slice A param rejection, `CalendarViewProvider.ts` + `calendar.ts`/`calendar.css`/`calendarLayout.ts`, `OutlookCalendarFacet.ts` `CALENDAR_WRITE_SCRIPTS` + read fields, `OutlookProvider.ts`, `extension.ts` `jarvis.pim.hasCalendarProviders`, `package.json` `jarvis.openCalendar` `navigation@3`), updated pinned assertions in `pim-calendar-requirements.test.ts` and `pim-mail-api.test.ts` (keeping `.Send(` banned everywhere), added `src/tests/pim-calendar-write.test.ts`, advanced all 10 Needs to `implemented`. Note: `check_contract_needs.py` reported 0 Need/code issues and only 1 pre-existing ontology-prefix false positive on `MAX_UNDO` in `### Impact` prose (Architect/Quality to note). Live Outlook probe (`hw-outlook-com`) and EDH preview (`hw-edh`) not run here. Next: `User Documentation`. |
| 2026-12-23T14:50Z | Technical Writer@Crew1 | Tester@Crew1 | `User Documentation` `done @ 444221ef`: `pim.md` (Calendar with Actors: write actions, duplicate/stale/participant guards, Undo; Calendar view: New/edit/delete, ACTORS title-bar button), root, `packages/pim` and `packages/pim-outlook-com` READMEs and guide index no longer say read-only; strict docs build exit 0. Written from specs and source labels; live Outlook/EDH not run. Next: `Acceptance Testing` (check wording: New Appointment, Edit Appointment, Actor-Tag, Delete, Edit Actor-Tag or Categories, 20 Undo entries). |
| 2026-12-23T14:42Z | Tester@Crew1 | Developer@Crew1 | `Implementation` `reopened` (`T1-1` Blocker): live `hw-outlook-com` probe passed `createEvent`/`getEvent`/`setEventScope`/`setEventCategories`, then `updateEvent` and `deleteEvent` both threw `needsUserInteraction` on the brand-new non-meeting appointment (`MeetingStatus=0`) because Exchange auto-populated `Recipients` with 1 entry (the organizer themselves). `hw-outlook-com` released after cleaning up the probe item. Offline checks green: build/type-check/lint exit 0, PS 5.1 parser 9/9 PASS, Slice A static/Undo/dup checks 6/6 PASS, full Vitest suite 133/133 (2201 passed, 3 skipped, 0 flakes). Also logged `T1-2` (Minor: mail-certificate error text for calendar `needsUserInteraction`) and `T1-3` (Minor: `MAX_UNDO` AC-9 in `### Impact`). Next: Developer fixes `T1-1` (and `T1-2` if minimal) and hands back to Tester for live re-verification. |
| 2026-12-23T14:44Z | Developer@Crew1 | Tester@Crew1 | `Implementation` `done @ 34477b16`: resolved `T1-1` via shared `HasOtherParticipants($it)` helper (checks `MeetingStatus -ne 0`, `Recipients.Count -gt 1`, or any recipient not matching organizer name/SMTP; ignores Exchange organizer self-entry) in both `EventOf` and `RequireNoParticipants`, and resolved `T1-2` with calendar-specific `needsUserInteraction` / `staleRef` messages in `OutlookCalendarFacet.ts` `run()` (leaving mail error text untouched). Added static pin in `pim-calendar-write.test.ts`; compile, lint, 3 test suites (52/52), and PS 5.1 parser (9/9) all green. Ready for live `hw-outlook-com` re-verification. |
| 2026-12-23T14:48Z | Tester@Crew1 | Quality@Crew1 | `Acceptance Testing` `done @ 34477b16`: live `hw-outlook-com` re-probe passed 9/9 (`hasParticipants=false` preserved across all saves, `updateEvent` and `deleteEvent` succeed, `staleRef` carries calendar-specific text; `T1-1` and `T1-2` verified fixed, resource released). Compile/lint exit 0, PS 5.1 parser 9/9 PASS, full Vitest suite 132/133 (1 known Windows `EPERM` flake in `kanban-tool-validation-acceptance.test.ts`; rerun 1 hit `EPERM`, rerun 2 passed 86/86). `T1-3` (`MAX_UNDO` AC-9 prose in `### Impact`) remains open with Architect/Quality. Next: Quality review. |
| 2026-12-23T16:00Z | Quality@Crew1 | Architect@Crew1 | Quality review round 1: Outlook COM corrections and targeted tests are sound, but Architecture & Specification, Implementation, and Acceptance Testing are reopened. Resolve retained `T1-3` and `Q1-5`, coordinate Developer fixes for `Q1-1`–`Q1-4`, then route to Tester for `Q1-6` and regression/live verification before returning to Quality. |
| 2026-12-23T16:03Z | Architect@Crew1 | Developer@Crew1 | `T1-3` resolved (removed uppercase `MAX_UNDO` from `### Impact` prose) and `Q1-5` resolved @ `eae397d5` (replaced stale read-only clauses/interfaces/messages in `SPEC_PIM_CALENDAR`, `SPEC_PIM_CALENDARTOOL`, and `SPEC_PIM_CALENDARVIEW`; updated doc rows to `done @ 444221ef`; strict Sphinx exit 0; `check_contract_needs.py` exit 0). Next: Developer fixes `Q1-1`–`Q1-4` and routes to Tester for `Q1-6` and regression/live verification before returning to Quality. |
| 2026-12-23T15:04Z | Developer@Crew1 | Tester@Crew1 | `Implementation` `done @ 614cc953`: resolved `Q1-1` (draft `Calendar` selector + `provider`/`account`/`calendar` routing + host default-account resolution), `Q1-2` (empty-slot click, day `+` buttons in time grid & month view, context-menu `Edit appointment`/`Delete appointment` for events without participants), `Q1-3` (sequential `setEventMetadata` host handler chaining fresh `lastModified`, one invalidate/notify, one `writeResult`), and `Q1-4` (`undo` uses `peek()` -> reversal with `after.lastModified` -> `take()` only on success). Added regression tests in `pim-calendar-write.test.ts`; compile, lint, webview build (`node packages/pim/webview-build.js` run *after* `compile:packages` since `clean.js` wipes `out/webview/`), and 6 test suites (152/152) green. Ready for `Q1-6` (`hw-edh` preview) and regression/live verification before returning to Quality. |
| 2026-12-23T15:07Z | Tester@Crew1 | Quality@Crew1 | `Acceptance Testing` `done @ 614cc953`: verified `Q1-1`–`Q1-4` fixes via diff/source review, build (`compile:packages` then `webview-build.js`), webview type-check, lint, `check_contract_needs.py` (exit 0; `T1-3` verified resolved), and full Vitest suite (131/133; 2 known Windows `EPERM` rename flakes in `kanban-write-handlers.test.ts` and `resource-mutex.test.ts` rerun green 49/49, 1 skipped). Interactive `hw-edh` GUI preview (`Q1-6`) cannot be driven by a headless agent and is recorded as **not run** for Quality/User Validation. Next: Quality review. |
| 2026-12-23T16:13Z | Quality@Crew1 | Architect@Crew1 | Quality review round 2: `T1-3` and `Q1-1`–`Q1-5` corrections pass their focused offline gates, but `Q2-1` reopens Implementation and `Q2-2` reopens Architecture & Specification; `Q1-6` remains open. Align the specification, coordinate the data-loss fix, then route through Tester before returning to Quality. |
| 2026-12-23T16:14Z | Architect@Crew1 | Developer@Crew1 | `Q2-2` resolved @ `d9b1fcbf` (aligned `SPEC_PIM_CALENDAR` types/fields and `SPEC_PIM_CALENDARVIEW` message tables/`writeResult` with implemented code; removed stale read-only header in `calendar.ts`; strict Sphinx exit 0). Retained in Findings. Next: Developer fixes `Q2-1` (fetch/select detail before context-menu Edit draft so non-empty body is preserved + regression test; rebuild webview), then routes through Tester (`Q1-6` / regression) before returning to Quality. |
| 2026-12-23T15:16Z | Developer@Crew1 | Tester@Crew1 | `Implementation` `done @ 81d0b58b`: resolved `Q2-1` (context-menu `Edit appointment` fetches/selects detail via `pendingEditAfterDetail` before opening the edit draft when detail is not yet loaded, and `bodyLoaded` guards `updateEvent.patch.body` so an unloaded detail can never overwrite an existing description). Added regression test in `pim-calendar-write.test.ts`; webview rebuilt (`calendar.js` 91.7 kb), webview `tsc`, lint, and 2 test suites (21/21) all green. Ready for Tester regression / `Q1-6` before returning to Quality. |
| 2026-12-23T15:19Z | Tester@Crew1 | Quality@Crew1 | `Acceptance Testing` `done @ 81d0b58b`: verified `Q2-1` (`pendingEditAfterDetail` waits for fetched detail, `bodyLoaded` guards `updateEvent.patch.body`, error/close clears pending state) and `Q2-2` (`calendar.ts` header updated, `check_contract_needs.py` exit 0). Webview rebuild, webview `tsc`, lint, and full Vitest suite (133/133, 2205 passed, 3 skipped, 0 flakes) all green. Interactive `hw-edh` GUI preview (`Q1-6`) remains **not run** (headless agent cannot drive VS Code EDH UI; requires User/interactive EDH walkthrough). Next: Quality review round 3. |
| 2026-12-23T15:32Z | Quality@Crew1 | Architect@Crew1 | Quality review round 3 and required look-back: body preservation, executable webview evidence, and interactive User validation remain open. The User chose the simpler safe boundary: remove Calendar Undo entirely; Cancel discards only an unsaved panel draft, and every successful panel/tool write is final. Reopen Architecture & Specification, Design Review, Implementation, User Documentation, Acceptance Testing, and User Validation; align the settled scope first, then coordinate correction and verification. |
| 2026-12-23T15:39Z | Architect@Crew1 | Developer@Crew1 | `Q3-2` resolved @ `33ec69b8` (removed all Calendar Undo claims/types/actions from `US_PIM_CALENDAR`, `REQ_PIM_CALENDARTOOL`, `REQ_PIM_CALENDARVIEW`, `SPEC_PIM_CALENDAR`, `SPEC_PIM_CALENDARTOOL`, `SPEC_PIM_CALENDARVIEW`; added `Q3-1` body-preservation rule; updated ADR-2/DDR-2/DDR-4, Design Review, and direct Impact rows; strict Sphinx exit 0, 24/24 spec tests passed). Next: Developer executes `Q3-1` (send `body` only when changed; truncated body read-only with `Edit in Outlook`) and `Q3-3` (remove `CalendarUndo`, `undo` action/schema/handler, `undoId`), then routes to Technical Writer (remove Undo docs), Tester (`Q3-4` executable webview harness + full gate), and Quality/User (`Q1-6` interactive EDH walkthrough with Developer present). |
| 2026-12-23T15:43Z | Developer@Crew1 | Technical Writer@Crew1 | `Implementation` `done @ 4aa8f172`: resolved `Q3-3` (deleted `CalendarUndo.ts`, removed `undo` from `CalendarService.ts`/`CalendarTool.ts`/`package.json` to 11 actions, rejected `undoId` alongside participant/send params, removed `undoId` from responses, updated tests) and `Q3-1` (added pure `shouldIncludeBodyPatch` in `calendarLayout.ts`, `updateEvent.patch.body` included only when loaded, non-truncated, and modified, truncated Notes read-only with `Edit in Outlook` button). Compile, webview rebuild, webview `tsc`, lint, and 6 suites (153/153) all green. Next: Technical Writer removes Undo docs (`docs/user guides/pim.md`, `packages/pim/README.md`) and routes to Tester for `Q3-4` + full gate. |
| 2026-12-23T15:50Z | Technical Writer@Crew1 | Tester@Crew1 | `User Documentation` `done @ 024f53af`: removed all Undo claims (`pim.md`, root, `packages/pim` and `pim-outlook-com` READMEs; tool now 11 actions), documented final writes (no Undo, Cancel discards only an unsaved draft), body sent only when changed and truncated description read-only with `Edit in Outlook`; strict docs build exit 0, 4 doc suites 55/55. Next: `Acceptance Testing` (`Q3-4` + full gate). |
| 2026-12-23T15:48Z | Tester@Crew1 | Quality@Crew1 | `Acceptance Testing` `done @ 1ba527f4`: added executable headless Calendar webview interaction harness `src/tests/pim-calendar-webview-harness.test.ts` (`Q3-4` resolved @ `1ba527f4`, 5/5 passed in `vm` over esbuild-bundled `calendar.ts`). Verified compile/webview/tsc/lint exit 0, zero stale Undo surfaces outside `REJECTED_PARAMETERS`, `shouldIncludeBodyPatch` / truncated read-only + `Edit in Outlook`, and full Vitest suite (133/133, 2205 passed, 3 skipped, 0 flakes). `check_contract_needs.py` reports only `US_PIM_CALENDAR` / `US_PIM_CALENDARVIEW` AC-4 pending User-owned Verification (`User Validation` / `Q1-6` remain open for the interactive EDH walkthrough with User + Developer). Next: Quality review / User Validation. |
| 2026-12-23T18:58Z | Quality@Crew1 | Tester@Crew1 | User accepted the live EDH Calendar UI at `35bb68d0` after Developer adopted the accepted Research panel design and fixed immediate visual feedback. Because that post-gate rewrite changed 1,273 webview lines and the executable harness now fails 4/5, Acceptance Testing is reopened without reopening the accepted visual decision. Update the harness to the accepted unified panel behavior, verify the correction delta and full suite at `35bb68d0`, then return to Quality for the final User Validation record. Non-blocking follow-ups accepted by User: serialized/debounced COM writes, per-event timezone switching, and a process rule to link Research prototype folders directly in Change Contracts. |
| 2026-12-23T19:06Z | Tester@Crew1 | Quality@Crew1 | `Acceptance Testing` `done @ 61375fe0`: updated `src/tests/pim-calendar-webview-harness.test.ts` for the User-accepted unified panel at `35bb68d0` (`Q4-1` resolved @ `61375fe0`: `style.setProperty` stub, immediate final writes, `Close` discard toast, calendar/Actor selectors, detail-before-edit, unchanged/changed/truncated body + `Edit in Outlook`, failed-write retention, scroll/focus preservation). Focused suites 4/4 (38/38), lint exit 0, and full Vitest suite 134/134 (2210 passed, 3 skipped, 0 flakes) all green. Next: Quality final `User Validation` record. |
| 2026-12-23T19:06Z | Quality@Crew1 | Project Manager | Final Quality judgment: `proceed`. User accepted the live unified Calendar panel at `35bb68d0`; Tester restored executable coverage at `61375fe0`, and the full suite is green. Non-blocking follow-ups remain outside Slice A: serialize/debounce immediate COM writes, per-event timezone switching, and directly link governing Research prototype folders/commits in Change Contracts. Next: Integration & Closure. |
| 2026-12-23T22:57Z | Project Manager | — | `Integration & Closure` complete: squash-merged `feature/pim-calendar-write-appointments` (`adb6b0d9`) into `development` (`b971c3dc`, branch retained), generated `.syspilot/stats/pim-calendar-write-appointments-stat.md`, pushed `development`, detached `Crew1` onto `development`, and released `development` and `Crew1`. (Observer `ack-wakeup-cost` trial on `Crew1`: Change 3/5 completed. Follow-ups queued as K184/K185/process note.) |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew1` | — | released |
| `development` | — | released |

## Intent

**User story:** As the User, I want my Actors and the Jarvis Calendar view to create, update, tag, categorize, and delete appointments without participants and open the Calendar from a button in the Actors title bar so I can plan directly in Jarvis without switching to Outlook.<br>
**Scope:** Slice A of `actor-context/jarvis/Lab/Research/FI-2026-12-23-calendar-write-intent.md` (`74204bb`) plus K182: writing appointments without participants, Actor-Tag, and categories through `jarvis_pim_calendar`, the PIM Calendar view, and the classic Outlook COM adapter, including edit/delete of any appointment without participants, no Undo after a successful write, duplicate and conflict checks, cache-dirty reload without moving date/scroll or focus, read-after-write confirmation, reminder/meeting-status fields on the read model, and a Calendar button in the Actors title bar next to the Tasks button.<br>
**Observable outcome:** An Actor can create, update, tag, categorize, and delete any appointment without participants via `jarvis_pim_calendar` (taking effect immediately and finally in Outlook, re-read before reporting success, failing on stale modification or reporting duplicates, carrying the Actor-Tag on creation, and reloadable without opening the view or stealing focus); the Calendar view opens from the Actors title-bar button and supports creating/editing/deleting appointments without participants (saving via `New`/slot click/`+` once titled, Cancel discarding an unsaved draft, successful writes being final, keeping input on save failure, preserving unchanged descriptions, and allowing Actor-Tag/category edits on existing events).

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ b417b89e |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 33ec69b8 |
| **Design Review** | Developer | Before implementing, at most three simpler alternatives (criterion: simplicity) are recorded in `### Design Review`, each with what it drops, or "none"; Architect decides each. | Architect | checked @ 39478eea |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ c3885c4c |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 35bb68d0 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ 024f53af |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 61375fe0 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | checked @ 35bb68d0 |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ b971c3dc |

## Records

### Impact

Impact query: `get_need_links.py` on 10 start IDs (`US_PIM_CALENDAR`, `US_PIM_CALENDARVIEW`, `REQ_PIM_CALENDAR`, `REQ_PIM_CALENDARTOOL`, `REQ_PIM_CALENDARVIEW`, `SPEC_PIM_CALENDAR`, `SPEC_PIM_CALENDARTOOL`, `SPEC_PIM_CALENDARVIEW`, `REQ_OLK_CALENDAR`, `SPEC_OLK_CALENDAR`); direction `both`; depth `2`; flat (155 unique Need IDs after fresh strict Sphinx build)

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `AC_OLK_SWITCH_JOURNEY` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `AC_PIM_CALENDARVIEW_JOURNEY` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `AC_PIM_CALENDAR_JOURNEY` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `AC_PIM_CATEGORIES_JOURNEY` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `AC_PIM_EMPTY_CATEGORIES_JOURNEY` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `AC_PIM_MAILREAD_JOURNEY` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `AC_PIM_PROVIDER_SPLIT_JOURNEY` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `AC_PIM_SMIMEUNLOCK_JOURNEY` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `DOC_FLOW` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `DOC_MCP` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `DOC_PIM` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `MOD_PIM` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_ACTOR_ADDRESS` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_ACTOR_MAIL` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_ACTOR_SCHEMA` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_AUT_JOBREG` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_AUT_LISTJOBS_TOOL` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_AUT_SCHEDULER` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_CFG_GROUPS` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_ENG_ACTORINDICATOR` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_ENG_ACTORLIST` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_ENG_ACTORMARK` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_ENG_CONTRACT` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_ENG_TOOLNS` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_ENG_TOOLREGISTRY` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_ENG_WORKTREEROOT` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_EXP_TREEREFRESH` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_EXP_TREEVIEW` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_FLOW_ACTORCLICK` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_FLOW_CHORDVIEW` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_FLOW_LOADMORE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_FLOW_WEBVIEWPANEL` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_MOD_ADDONS` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_MOD_READINESS` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_MOD_SKILL_PROVISION` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_MOD_ZEROTRACE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_MSG_EDITORPLACEMENT` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_MSG_REMINDERS_TOOLS` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_OLK_CALENDAR` | approved | Extended Outlook COM calendar facet to Slice A writes with Save-only, expectedModified, participant guard, and JSON $in. | 0cb0e166 |
| `REQ_OLK_CATENABLE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_OLK_COMBRIDGE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_OLK_ENABLE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_OLK_MAILATTACHMENT` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_OLK_MAILDISCOVER` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_OLK_MAILREAD` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_OLK_MAILWRITE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_OLK_SCOPEMODE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_OLK_SCOPESYNC` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_OLK_TASKENABLE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_OLK_TASKPROVIDER` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_OLK_WORKER` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_PIM_API` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_PIM_CACHE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_PIM_CALENDAR` | approved | Added optional Slice A write capabilities/methods, reminder/meetingStatus/hasParticipants/lastModified fields, concurrency, and cache-dirty notification. | 0cb0e166 |
| `REQ_PIM_CALENDARTOOL` | approved | Added create, update, delete, setScope, setCategories, and undo actions; rejected participants/send/invite parameters; updated modelDescription rule. | 0cb0e166 |
| `REQ_PIM_CALENDARVIEW` | approved | Added Actors title-bar button (K182), New/slot/+ creation, draft discard/error retention, participant guard, and metadata edits on meetings. | 0cb0e166 |
| `REQ_PIM_CATTOOL` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_PIM_CATVIEW` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_PIM_DEFAULTACTOR` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_PIM_MAILATTACHMENT` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_PIM_MAILDISCOVER` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_PIM_MAILPROVIDER` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_PIM_MAILSKILL` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_PIM_MAILTOOL` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_PIM_MAILWRITE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_PIM_SERVICE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_PIM_SYNCFINDINGS` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_PIM_TASKEDITOR` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_PIM_TASKSERVICE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `REQ_PIM_TASKTOOL` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `ROOT_JARVIS` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_ACTOR_CREATETOOL` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_ACTOR_MAIL` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_AUT_JOBREG` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_AUT_LISTJOBS_TOOL` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_AUT_LISTMODELS` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_ENG_ACTORCHILDREN` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_ENG_ACTORCONTEXTTAG` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_ENG_ACTORINDICATOR` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_ENG_API` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_ENG_REGISTER_TOOL` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_ENG_TOOLREF` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_ENG_TOOLREGISTRY` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_EXP_TREEREFRESH` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_FLOW_ARCHIVEWATCH` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_FLOW_CHORDRENDER` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_FLOW_DATASERVICE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_FLOW_LOADMORE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_FLOW_LOGVIEWER` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_FLOW_REQUEUE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_FLOW_WEBVIEW` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_MOD_CORE_PKG` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_MOD_FLOW_PKG` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_MOD_MCP_PKG` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_MOD_PIM_OLK_PKG` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_MOD_PIM_PKG` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_MOD_REC_PKG` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_MOD_SKILL_PROVISION` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_MSG_EDITORPLACEMENT` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_MSG_MCPSERVER` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_MSG_REMINDERSTOOLS` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_OLK_ACTORMAIL` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_OLK_CALENDAR` | approved | Extended OutlookCalendarFacet capabilities, read model fields, and Slice A COM write script rules. | 0cb0e166 |
| `SPEC_OLK_CATENABLE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_OLK_COMBRIDGE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_OLK_MAILATTACHMENT` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_OLK_MAILDISCOVER` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_OLK_MAILREAD` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_OLK_MAILWRITE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_OLK_SCOPEMODE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_OLK_SCOPESYNC` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_OLK_SETTINGS` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_OLK_TASKENABLE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_OLK_TASKPROVIDER` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_OLK_WORKER` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_PIM_API` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_PIM_CACHE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_PIM_CALENDAR` | approved | Updated CalendarFacet, CalendarService invalidateAndNotify, duplicate check, and pure CalendarUndo stack (bounded to 20 entries). | 0cb0e166 |
| `SPEC_PIM_CALENDARLAYOUT` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_PIM_CALENDARTOOL` | approved | Expanded jarvis_pim_calendar input schema and per-action parameter allowlist for Slice A writes and undo. | 0cb0e166 |
| `SPEC_PIM_CALENDARVIEW` | approved | Added jarvis.openCalendar Actors title-bar entry at navigation@3 guarded by jarvis.pim.hasCalendarProviders (K182). | 0cb0e166 |
| `SPEC_PIM_CATTOOL` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_PIM_CATVIEW` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_PIM_DEFAULTACTOR` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_PIM_IFACE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_PIM_IMAILPROVIDER` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_PIM_MAILATTACHMENT` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_PIM_MAILDISCOVER` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_PIM_MAILSKILL` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_PIM_MAILTOOL` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_PIM_MAILWRITE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_PIM_SERVICE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_PIM_SYNCFINDINGS` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_PIM_TASKEDITOR` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_PIM_TASKSERVICE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_PIM_TASKTOOL` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_REC_DISPATCH` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `SPEC_REL_PKGCONTRACT` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `US_ACTOR_MAIL` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `US_EXP_SIDEBAR` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `US_FLOW_CHORDVIEW` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `US_MOD_INSTALL` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `US_PIM_CALENDAR` | approved | Updated story and AC-7 for Slice A appointment writes (no participants, Undo, Actor-Tag, duplicate check). | 0cb0e166 |
| `US_PIM_CALENDARVIEW` | approved | Updated AC-11 and AC-12 for Slice A view writes, Actors title-bar button (K182), and silent reload. | 0cb0e166 |
| `US_PIM_CATEGORIES` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `US_PIM_CATTOOL` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `US_PIM_CATVIEW` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `US_PIM_DEFAULTACTOR` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `US_PIM_MAILATTACHMENT` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `US_PIM_MAILDISCOVER` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `US_PIM_MAILREAD` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `US_PIM_MAILSCOPE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `US_PIM_MAILWRITE` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `US_PIM_PROVIDER_API` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |
| `US_PIM_TASKS` | unaffected | Unrelated to Slice A calendar appointment writes or K182 title-bar button. | — |

Direct artifacts outside the Need graph:

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `packages/pim/src/api.ts` | done | Extend calendar capabilities with create/update/delete/setScope/setCategories (API version stays 2). | 559d3518 |
| `packages/pim/src/CalendarFacet.ts` | done | Add read model fields (reminderMinutes, meetingStatus, hasParticipants, lastModified), write input/patch types, and optional write methods. | 559d3518 |
| `packages/pim/src/CalendarUndo.ts` | done | Removed file entirely per round-3 look-back (`Q3-2`/`Q3-3`: no Calendar Undo). | 4aa8f172 |
| `packages/pim/src/CalendarService.ts` | done | Removed Undo coordination; kept duplicate check and invalidateAndNotify() cache-dirty reload. | 4aa8f172 |
| `packages/pim/src/CalendarTool.ts` | done | Removed `undo` action and `undoId`; rejected `undoId` alongside participant/send params (11 actions). | 4aa8f172 |
| `packages/pim/src/CalendarViewProvider.ts` | done | Wire Slice A write messages, read-after-write updates, and silent reload on onDidUpdate. | 559d3518 |
| `packages/pim/webview/calendar.ts` | done | Add New button, draft create/edit/delete pane, discard untitled, keep input on error, and scope/category editing on meetings. | 559d3518 |
| `packages/pim/webview/calendar.css` | done | Style New button and create/edit side panel controls matching Calendar theme. | 559d3518 |
| `packages/pim/src/extension.ts` | done | Set jarvis.pim.hasCalendarProviders context key (K182) and sync on provider add/remove. | 559d3518 |
| `packages/pim/package.json` | done | Add Actors view/title jarvis.openCalendar button at navigation@3 (K182) and update jarvis_pim_calendar schema/modelDescription. | 559d3518 |
| `packages/pim-outlook-com/src/OutlookCalendarFacet.ts` | done | Implement Slice A COM write scripts (Save only, expectedModified, participant guard, read-after-write, JSON $in) and read fields. | 559d3518 |
| `packages/pim-outlook-com/src/OutlookProvider.ts` | done | Advertise Slice A calendar write capabilities. | 559d3518 |
| `docs/user guides/pim.md` | planned | Remove Undo guidance and state final-write / unsaved-draft Cancel boundary (also update body-preservation note). | — |
| `packages/pim/README.md` | planned | Remove Undo claims and align with 11-action Slice A boundary. | — |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| ADR-1: Keep `JarvisPimApi` at version 2 using additive optional `capabilities.calendar` entries and optional `CalendarFacet` write methods; add `invalidateAndNotify()` on `CalendarService` | Avoids breaking existing providers/consumers while ensuring every write invalidates cached windows AND informs open views without moving date, scroll, or focus. | 0cb0e166 |
| ADR-2: Drop Calendar Undo entirely (superseded per round-3 look-back `Q3-2`) | Generic detail snapshots cannot losslessly restore long/rich descriptions, attachments, recurrence, or provider-only state. Cancel discards only an unsaved panel draft; every completed panel or Actor-tool write is final. | 33ec69b8 |
| ADR-3: Strict Slice A trust boundary — no `send`, `invite`, `attendees`, `participants`, or `respond` actions/parameters/UI controls | Guarantees nothing reaches other people in Slice A while allowing full planning of appointments without participants plus metadata edits (`scope`/`categories`) on existing events. | 0cb0e166 |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| DDR-1: Read-after-write confirmation + `expectedModified` optimistic concurrency (`staleRef`) + participant guard (`needsUserInteraction`) | Prevents silent overwrites, ensures tool success reflects live Outlook state, and enforces User decision to allow editing/deleting any appointment without participants while blocking meetings with participants. | 0cb0e166 |
| DDR-2: Duplicate check on `create` by normalized subject and overlapping `[start, end)` window unless `allowDuplicate: true` | Stops Actors from double-booking while giving callers an explicit override when intentional. | 33ec69b8 |
| DDR-3: Expose `jarvis.openCalendar` in `ACTORS` `view/title` at `navigation@3` next to `jarvis.openTasks` at `navigation@4` (K182), guarded by `jarvis.pim.hasCalendarProviders` | Mirrors the exact existing Tasks title-bar pattern. | 0cb0e166 |
| DDR-4: Send `body` in `updateEvent` only when changed; make truncated `body` read-only with `Edit in Outlook` route (`Q3-1`) | Prevents title/time/category-only saves from overwriting longer or formatted Outlook descriptions. | 33ec69b8 |

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| Round-3 look-back: drop Calendar Undo entirely | Undo action, `undoId`, and bounded in-memory snapshot stack | accepted | Generic detail snapshots cannot losslessly restore rich/truncated/recurring Outlook items; Cancel covers unsaved panel drafts and completed writes are final (User-approved 2026-12-23). | 33ec69b8 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| Build, packaging, workflows, `.gitignore`, `.vscode`, `test-environments`, `scripts` | none | All planned files sit in already-bundled `packages/pim` and `packages/pim-outlook-com` sources (`CalendarUndo.ts` is a new `.ts` file under an existing `src/`, name not `jarvis-*`); `git diff b417b89e~1 HEAD --stat -- .github .gitignore packages scripts` is empty; no `jarvis.pim.hasTaskProviders`/`openTasks` reference in `test-environments`, `scripts`, `.vscode`. | c3885c4c |
| `packages/pim/package.json` manifest (static Developer edits) | assessment | (1) `jarvis_pim_calendar`: extend `action` enum and `inputSchema`; `modelDescription` must stay `<= 400` chars and must not name Outlook, and must drop "Read-only"/"Never creates" (pinned by `pim-calendar-requirements.test.ts` L177-186, which asserts the 6-action enum, `/read-only/i` and `<= 400`: rewrite it to the Slice A contract). (2) `jarvis.openCalendar` is already contributed (no icon); add a `view/title` entry `view == jarvisActors && jarvis.pim.hasCalendarProviders` at `navigation@3` (Tasks is `navigation@4`, `src/tests/pim-task-lists.test.ts` L137 pins that sibling) and an `icon` (e.g. `$(calendar)`) so it renders next to Tasks. `manifest-invariant` and `tool-reference-namespace` stay green with an unchanged tool name. | c3885c4c |
| Context key `jarvis.pim.hasCalendarProviders` | assessment | Does not exist yet and `CalendarService` has no `hasProviders()`; mirror Tasks: initial `setContext false` beside `extension.ts` L59-60, and refresh it in the provider-change callback beside L445-449 (otherwise the button never shows). Add a unit test for the key like `pim-task-lists.test.ts`. | c3885c4c |
| Source-scan and script pins (Developer pins) | assessment | `src/tests/pim-mail-api.test.ts` L463-468 scans every `packages/pim{,-outlook-com}/src/*.ts` for `.Send(`, `.Delete(`, `.Remove(`, `deleteMessage`, `sendMail` and skips only Task/Categor files: the Slice A `delete` COM script in `OutlookCalendarFacet.ts` (and any calendar write path) will fail it, so exempt only the calendar files from `.Delete(`/`.Remove(` while keeping `.Send(` forbidden everywhere (ADR-3). `pim-calendar-requirements.test.ts` L253 forbids `.Save/.Delete/.Move/...` and property assignment in every entry of `CALENDAR_SCRIPTS` (`OutlookCalendarFacet.ts` L242): keep it for `calendars`/`list`/`get`/`reveal` and add write-script assertions (Save only, no `.Send(`/`.Respond(`, participant guard, `expectedModified`). `pim-provider-api.test.ts` pins provider capabilities and `configuration`; add the new calendar capability entries there. Existing `vscode` mock has no config `update`: name a local stub (as K152). | c3885c4c |
| Outlook COM live probe | assessment | Slice A writes are embedded PowerShell; unit tests use `fakeComWorker`/mocked `execFile` and cannot prove Outlook behaviour. Any live probe needs the exclusive `hw-outlook-com` Resource acquired and released around the run by whoever runs it (Tester/Quality); not listed in the `## Resources` table yet, which PM owns. The User also requested a live Extension Development Host preview after Implementation (`hw-edh`). | c3885c4c |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `sphinx-build -b html docs docs\_build\html -W --keep-going -E -q` (baseline + post-edit) | exit 0 | 0cb0e166 |
| Architect | `get_need_links.py` on 10 start IDs (`--direction both --depth 2 --flat --no-build`) | 155 unique Need IDs discovered and dispositioned | 0cb0e166 |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | 3 files passed, 24 tests passed | 0cb0e166 |
| Admin | `npm run lint`; `npx vitest run --testTimeout=60000 --maxWorkers=2` on `pim-calendar-{requirements,view,acceptance,layout}`, `pim-mail-api`, `pim-provider-api`, `manifest-invariant`, `tool-reference-namespace`, `pim-task-lists` (baseline) | lint exit 0; 9 files, 185 tests passed | c3885c4c |
| Developer | `node packages/pim/webview-build.js && npx tsc -p packages/pim/webview --noEmit && npm run compile:packages && npm run lint`; `npx vitest run --testTimeout=60000 --maxWorkers=2` on 10 PIM/calendar suites (incl. new `pim-calendar-write.test.ts`); `python scripts/check_contract_needs.py --contract docs/changes/pim-calendar-write-appointments.md --base 48c2e8c8fcd7318c776431e5b172a8b20efe7348` | build/compile/lint exit 0; 10 files, 191 tests passed; needs check exit 1 (only pre-existing `MAX_UNDO` ontology-prefix false positive in `### Impact` prose) | 559d3518 |
| Technical Writer | `docs\build.ps1 -Clean` (strict Sphinx); `extension-readiness-disclosure` + 4 doc-pinning suites; swept `read-only`/`calendar` in README, guides, pim and pim-outlook-com READMEs | exit 0; 7/7 and 57/57 | 444221ef |
| Tester | `node packages/pim/webview-build.js; npx tsc -p packages/pim/webview --noEmit; npm run compile:packages; npm run lint` | exit 0 | 559d3518 |
| Tester | Real PS 5.1 `[System.Management.Automation.Language.Parser]::ParseInput` on all 9 scripts (`CALENDAR_SCRIPTS` + `CALENDAR_WRITE_SCRIPTS`) | 9/9 PASS | 559d3518 |
| Tester | Offline Slice A adversarial checks: no `.Send(`/`.Respond(`/`.Display(`/`.Move(` in write scripts, read scripts stay read-only, `modelDescription` `<= 400` / no `outlook` / no `read-only` / 12 actions, `CalendarUndo` `MAX_UNDO=20` eviction & `take(undoId)`, `findDuplicateEvent` edge cases, K182 `view/title` wiring | 6/6 PASS | 559d3518 |
| Tester | UI wording check: `packages/pim/webview/calendar.ts` (`New Appointment`, `Edit Appointment`, `Actor-Tag`, `Delete`, `Edit Actor-Tag or Categories`, `20` Undo entries) | matches docs | 444221ef |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2` | 133 passed (133); 2201 passed, 3 skipped (2204); 166.82s | 559d3518 |
| Tester | Live `hw-outlook-com` probe through compiled `OutlookCalendarFacet` (`TESTER-K162-PROBE-1798036917859`, cleaned up via PS 5.1 COM, resource released) | PASS 1–4 (`createEvent`, `getEvent`, `setEventScope`, `setEventCategories`), FAIL 5 (`updateEvent`) & `deleteEvent` cleanup: both threw `PIM:needsUserInteraction` (`T1-1`) | 559d3518 |
| Tester | `python scripts/check_contract_needs.py --contract docs/changes/pim-calendar-write-appointments.md --base development` | exit 1 (`MAX_UNDO` AC-9 in `### Impact` prose, `T1-3`) | 559d3518 |
| Developer | `npx tsc -p packages/pim-outlook-com && npm run lint`; `npx vitest run --testTimeout=60000 --maxWorkers=2 src/tests/pim-calendar-write.test.ts src/tests/pim-calendar-requirements.test.ts src/tests/pim-mail-api.test.ts`; PS 5.1 parser check on all 9 `CALENDAR_SCRIPTS` + `CALENDAR_WRITE_SCRIPTS` | compile/lint exit 0; 3 files, 52 tests passed; PS 5.1 parser 9/9 PASS | 34477b16 |
| Tester | `npm run compile:packages; npm run lint`; real PS 5.1 parser check on all 9 calendar scripts | exit 0; 9/9 PASS | 34477b16 |
| Tester | Live `hw-outlook-com` re-probe (`TESTER-K162-REPROBE-1798037117...`, resource released): `createEvent`, `getEvent`, `setEventScope`, `setEventCategories`, `updateEvent`, `staleRef` on `updateEvent` & `deleteEvent` (calendar-specific message), `deleteEvent`, verify-gone | 9/9 PASS (`hasParticipants=false` preserved across all saves; `T1-1` & `T1-2` verified fixed) | 34477b16 |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2` | 132 passed, 1 failed (133); 2200 passed, 1 failed, 3 skipped (2204); 184.90s — known Windows `EPERM` flake on `kanban-tool-validation-acceptance.test.ts` (rerun 1: 1 `EPERM` rename fail; rerun 2: 86/86 passed in 1.07s) | 34477b16 |
| Quality | Syspilot MECE on all 10 changed Needs; scope `same-document`; complete reported peer sets reviewed semantically | no structural findings; semantic review found the stale Slice A specification clauses recorded as `Q1-5`; structured coverage data unavailable | b9ba8b58 |
| Quality | Syspilot Trace on all 10 changed Needs; direction `both`, depth `2`; complete reported neighborhoods and resolved edges reviewed semantically | no unresolved relationships; semantic-content-review limitation discharged by Need, source, test, and documentation review | b9ba8b58 |
| Quality | Round 1 holistic review; `git diff --check b417b89e..b9ba8b58`; `npx vitest run --testTimeout=60000 --maxWorkers=2 src/tests/pim-calendar-write.test.ts src/tests/pim-calendar-requirements.test.ts src/tests/pim-calendar-view.test.ts`; Contract Needs gate against `48c2e8c8fcd7318c776431e5b172a8b20efe7348` | whitespace clean; 3 files/33 tests passed; Needs gate exit 1 on retained `T1-3`; Outlook fix delta is focused, but `Q1-1`–`Q1-6` keep review open | b9ba8b58 |
| Developer | `npm run compile:packages && node packages/pim/webview-build.js && npx tsc -p packages/pim/webview --noEmit && npm run lint`; `npx vitest run --testTimeout=60000 --maxWorkers=2 src/tests/pim-calendar-write.test.ts src/tests/pim-calendar-requirements.test.ts src/tests/pim-calendar-view.test.ts src/tests/pim-calendar-acceptance.test.ts src/tests/pim-calendar-layout.test.ts src/tests/pim-mail-api.test.ts` | compile/webview/tsc/lint exit 0; 6 files, 152 tests passed | 614cc953 |
| Developer | `node packages/pim/webview-build.js && npx tsc -p packages/pim/webview --noEmit && npm run lint`; `npx vitest run --testTimeout=60000 --maxWorkers=2 src/tests/pim-calendar-write.test.ts src/tests/pim-calendar-view.test.ts` | webview/tsc/lint exit 0; 2 files, 21 tests passed | 81d0b58b |
| Developer | `npm run compile:packages && node packages/pim/webview-build.js && npx tsc -p packages/pim/webview --noEmit && npm run lint`; `npx vitest run --testTimeout=60000 --maxWorkers=2 src/tests/pim-calendar-write.test.ts src/tests/pim-calendar-requirements.test.ts src/tests/pim-calendar-view.test.ts src/tests/pim-calendar-acceptance.test.ts src/tests/pim-calendar-layout.test.ts src/tests/pim-mail-api.test.ts` | compile/webview/tsc/lint exit 0; 6 files, 153 tests passed | 4aa8f172 |
| Technical Writer | `docs\build.ps1 -Clean`; 4 doc-pinning suites; swept Undo/undo in README, pim.md, pim and pim-outlook-com READMEs | exit 0; 55/55 | 024f53af |
| Tester | `npm run compile:packages; node packages/pim/webview-build.js; npx tsc -p packages/pim/webview --noEmit; npm run lint` | exit 0; `out/webview/calendar.{js,css}` rebuilt after `clean.js` (`True`) | 614cc953 |
| Tester | Diff/source verification of `Q1-1`–`Q1-4` in `CalendarTool.ts`, `CalendarViewProvider.ts`, and `calendar.ts`: default account/`@Default` routing, sequential `setEventMetadata` chaining fresh `lastModified`, guarded `undo` (`peek()` -> reversal -> `take()` on success), empty-slot click, day `+` buttons, context-menu `Edit appointment`/`Delete appointment` | PASS (interactive `hw-edh` GUI preview `Q1-6` **not run** — headless agent cannot drive VS Code EDH UI) | 614cc953 |
| Tester | `python scripts/check_contract_needs.py --contract docs/changes/pim-calendar-write-appointments.md --base development` | exit 0 (`T1-3` resolved) | 614cc953 |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2` | 131 passed, 2 failed (133); 2202 passed, 2 failed, 3 skipped (2207); 171.17s — 2 known Windows `EPERM` rename flakes (`kanban-write-handlers.test.ts`, `resource-mutex.test.ts`), standalone rerun passed 2/2 (49 passed, 1 skipped, 1.88s) | 614cc953 |
| Quality | Round 2 correction review; `git diff --check 8e378089..4225cc29`; Contract Needs gate against `development`; `npx vitest run --testTimeout=60000 --maxWorkers=2` on the 6 recorded PIM/calendar suites | whitespace clean; Needs gate exit 0; 6 files/152 tests passed; `T1-3` and `Q1-1`–`Q1-5` focused corrections work, but `Q2-1`, `Q2-2`, and unrun `Q1-6` keep review open | 4225cc29 |
| Tester | `node packages/pim/webview-build.js; npx tsc -p packages/pim/webview --noEmit; npm run lint; python scripts/check_contract_needs.py --contract docs/changes/pim-calendar-write-appointments.md --base development` | exit 0 (`calendar.js` 91.7 kb, `calendar.css` 21.9 kb; Needs gate exit 0) | 81d0b58b |
| Tester | Diff review of `Q2-1` (`pendingEditAfterDetail`, `bodyLoaded`) and `Q2-2` (stale header removed in `calendar.ts`) | PASS (`Q1-6` interactive `hw-edh` GUI preview remains **not run** — headless agent cannot drive VS Code EDH UI) | 81d0b58b |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2` | 133 passed (133); 2205 passed, 3 skipped (2208); 192.69s, 0 flakes | 81d0b58b |
| Tester | `npm run compile:packages; node packages/pim/webview-build.js; npx tsc -p packages/pim/webview --noEmit; npm run lint` | exit 0 (`calendar.js` 92.6 kb, `calendar.css` 21.9 kb) | 4aa8f172 |
| Tester | Stale-Undo grep across `packages/pim/src`, `packages/pim/package.json`, `README.md`, `docs/user guides/pim.md`, `packages/pim/README.md`, `packages/pim-outlook-com/README.md` | clean (only hit: `REJECTED_PARAMETERS` rejecting `undoId` in `CalendarTool.ts`) | 024f53af |
| Tester | `python scripts/check_contract_needs.py --contract docs/changes/pim-calendar-write-appointments.md --base development` | exit 1 (`US_PIM_CALENDAR` / `US_PIM_CALENDARVIEW` AC-4 pending User-owned Verification row during open `User Validation`) | 024f53af |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2` | 133 passed (133); 2205 passed, 3 skipped (2208); 154.13s, 0 flakes | 4aa8f172 |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2 src/tests/pim-calendar-webview-harness.test.ts; npm run lint` (executable headless `vm` harness over esbuild-bundled `calendar.ts`: calendar routing, slot/day-`+` creation, Cancel discard, detail-before-edit, unchanged/changed/truncated body + `Edit in Outlook`, failed-save input retention, scroll/focus preservation) | 1 passed (5/5 tests passed, 460ms); lint exit 0 | 1ba527f4 |
| Quality | Post-User-validation delta review; `git diff --check 24a173ee..35bb68d0`; `npx vitest run --testTimeout=60000 --maxWorkers=2 src/tests/pim-calendar-webview-harness.test.ts src/tests/pim-calendar-write.test.ts src/tests/pim-calendar-view.test.ts src/tests/pim-calendar-layout.test.ts` | whitespace clean; 3 suites/33 tests passed, executable webview harness failed 4/5 after the accepted unified-panel rewrite (`Q4-1`) | 35bb68d0 |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2 src/tests/pim-calendar-webview-harness.test.ts src/tests/pim-calendar-write.test.ts src/tests/pim-calendar-view.test.ts src/tests/pim-calendar-layout.test.ts; npm run lint` | 4 passed (4), 38 passed (38) in 1.87s; lint exit 0 (`Q4-1` resolved) | 61375fe0 |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2` | 134 passed (134); 2210 passed, 3 skipped (2213); 192.25s, 0 flakes | 61375fe0 |
| User | Live EDH walkthrough of `US_PIM_CALENDAR` and `US_PIM_CALENDARVIEW` with Developer: separate Core/PIM/PIM Outlook COM launch; unified docked/floating panel; title, date/time/clock, Actor/category selectors, final writes, and visual polish | accepted (`ja sehe ich und ja weiter iim text :)`) | 35bb68d0 |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | Blocker | Implementation | Developer | `T1-1` (resolved @ 34477b16): On classic Outlook Exchange (`hw-outlook-com`), saving a participant-free appointment (`MeetingStatus=0`) caused Exchange to auto-populate `Recipients` with 1 entry — the organizer themselves (`Name = Organizer`, `Type = 1`). Fixed via shared `HasOtherParticipants($it)` helper ignoring the organizer self-entry by name/SMTP in both `EventOf` and `RequireNoParticipants`. | 34477b16 |
| 1 | Minor | Implementation | Developer | `T1-2` (resolved @ 34477b16): Mapped `needsUserInteraction` and `staleRef` to calendar-specific messages in `OutlookCalendarFacet.ts` `run()` without changing mail error text. | 34477b16 |
| 1 | Minor | Architecture & Specification | Architect | `T1-3`: `python scripts/check_contract_needs.py --contract docs/changes/pim-calendar-write-appointments.md --base development` exits 1 on `MAX_UNDO: REQ_REL_NEEDSCHECK AC-9` because `MAX_UNDO` appears in `### Impact` prose with an unrecognized uppercase prefix. Resolved @ eae397d5 (contract prose updated). | 0cb0e166 |
| 1 | Blocker | Implementation | Developer | `Q1-1` (resolved @ 614cc953): Added `Calendar` `<select>` with `calendarKey` (`<provider>:<account>:<calendar>`) to create draft, parsed and sent `provider`/`account`/`calendar` on `createEvent`, and resolved default account/calendar in `CalendarViewProvider.ts` when omitted. | 614cc953 |
| 1 | Major | Implementation | Developer | `Q1-2` (resolved @ 614cc953): Added empty-slot click creation (`openNewDraft(day, h)`), day `+` buttons in time-grid headers and month cells, and context-menu `Edit appointment` / `Delete appointment` entries for participant-free events. | 614cc953 |
| 1 | Major | Implementation | Developer | `Q1-3` (resolved @ 614cc953): Replaced concurrent `setEventScope` + `setEventCategories` with sequential host `setEventMetadata` chaining fresh `lastModified`, one `invalidateAndNotify()`, and one `writeResult`. | 614cc953 |
| 1 | Major | Implementation | Developer | `Q1-4` (resolved @ 614cc953): `undo` now calls `peek()` first, passes `entry.after?.lastModified` as `expectedModified` on reversals, and calls `take()` only after reversal succeeds. | 614cc953 |
| 1 | Major | Architecture & Specification | Architect | `Q1-5`: Slice A updates only part of the three PIM specifications: `SPEC_PIM_CALENDAR` still publishes a read-only `CalendarFacet` interface and AC-1 says it has no writes; `SPEC_PIM_CALENDARTOOL` AC-1 still says exactly six actions and AC-7 requires `read-only`; `SPEC_PIM_CALENDARVIEW` still declares no creation/edit/delete controls, omits write messages, and AC-8 forbids write-facet calls. Replace those retained clauses with the settled Slice A interfaces, messages, and criteria; also update the direct documentation Impact rows from `planned` to `done @ 444221ef`. Resolved @ eae397d5. | b9ba8b58 |
| 1 | Major | User Validation | Quality | `Q1-6` (resolved @ 35bb68d0): User completed the interactive EDH walkthrough with Developer, directed adoption of the accepted unified Research panel, reviewed the corrected build, and explicitly accepted it. | 35bb68d0 |
| 2 | Blocker | Implementation | Developer | `Q2-1` (resolved @ 81d0b58b): context-menu `Edit appointment` now sets `pendingEditAfterDetail` and calls `selectEvent(ev)` to fetch detail before opening `openEditDraft()` when detail is not loaded; `bodyLoaded` also guards `updateEvent.patch.body` so an unloaded detail can never erase an existing description. Regression test added in `pim-calendar-write.test.ts`. | 81d0b58b |
| 2 | Major | Architecture & Specification | Architect | `Q2-2`: `SPEC_PIM_CALENDAR` still names nonexistent `CalendarEventInput`/`CalendarEventPatch` types and string `expectedModified` arguments instead of `CalendarEventCreateInput`, `CalendarEventUpdatePatch`, and `CalendarWriteOptions`; its event excerpt omits the added write/concurrency fields. `SPEC_PIM_CALENDARVIEW` says responses are `saveResult`, while code and the protocol type use `writeResult`, and its message tables still omit the Slice A messages. Align the changed specifications exactly with the implemented public types/protocol; remove the stale “Read-only Calendar webview” source header while touching that surface. Resolved @ d9b1fcbf. | eae397d5 |
| 3 | — | Quality Review | Quality | `Look-back:` The actual remaining problem is not another isolated correction: source-string webview checks do not execute the interaction, the interactive EDH request was assigned to an Actor unable to perform it, and generic detail snapshots cannot losslessly restore long/rich descriptions, attachments, recurrence, or provider-only state. The root causes are incomplete executable UI evidence and an Undo promise stronger than the read model. The simpler path is to drop Calendar Undo, preserve Cancel only for unsaved panel drafts, add executable webview coverage, and route the final GUI walkthrough to the User with Developer present; the User approved that boundary on 2026-12-23. | d7e0b3af |
| 3 | Blocker | Implementation | Developer | `Q3-1` (resolved @ 4aa8f172): Added pure `shouldIncludeBodyPatch` in `calendarLayout.ts` (includes `body` only when loaded, non-truncated, and changed); truncated body renders read-only with an `Edit in Outlook` button posting `reveal`. Unit tests cover unloaded, unchanged, truncated, and changed cases. | 4aa8f172 |
| 3 | Blocker | Architecture & Specification | Architect | `Q3-2`: The User chose to remove Calendar Undo entirely after the look-back exposed incomplete snapshots. Align Intent, affected Needs/specifications, public tool protocol, ADR/DDR/design review, and documentation impact: Cancel discards only an unsaved Calendar panel draft; every successful panel or Actor-tool write is final; no `undo` action, `undoId`, bounded stack, or Undo claim remains. Resolved @ 33ec69b8. | d7e0b3af |
| 3 | Blocker | Implementation | Developer | `Q3-3` (resolved @ 4aa8f172): Deleted `CalendarUndo.ts`, removed `CalendarService.undo`, removed `undo` action/schema/handler and `undoId` outputs, rejected `undoId` alongside participant/send params (11 actions), and updated tests proving absence of Undo surfaces. | 4aa8f172 |
| 3 | Major | Acceptance Testing | Tester | `Q3-4` (resolved @ 1ba527f4): Added executable headless Calendar webview interaction harness `src/tests/pim-calendar-webview-harness.test.ts` (esbuild + `node:vm` stubbed DOM) covering calendar routing, slot click / day-`+` creation, pre-save Cancel, context-menu detail-before-edit ordering, unchanged/changed/truncated body handling (`Edit in Outlook`), failed-save input retention, and scroll/focus preservation (5/5 passed). | 1ba527f4 |
| 4 | Major | Acceptance Testing | Tester | `Q4-1` (resolved @ 61375fe0): Updated `src/tests/pim-calendar-webview-harness.test.ts` for the accepted unified panel at `35bb68d0` (`style.setProperty` stub, immediate final writes, `Close` untitled discard toast, calendar/Actor selectors, detail-before-edit, unchanged/changed/truncated body + `Edit in Outlook`, failed-write input retention, scroll/focus preservation). Focused suites 4/4 (38/38), lint exit 0, and full Vitest suite 134/134 (2210 passed, 3 skipped, 0 flakes) green. | 61375fe0 |
| 4 | — | Quality Review | Quality | `proceed`: all blocking findings are resolved, the User accepted the live UI at `35bb68d0`, and post-acceptance executable/full-suite evidence is green at `61375fe0`. Save serialization/debounce, per-event timezone switching, and prototype-link process guidance remain explicit non-blocking follow-ups outside Slice A. | 17bc776c |
