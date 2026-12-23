# Change Contract: pim-calendar-read-api

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-12-20<br>
**Assigned crew:** Crew2<br>
**Branch:** feature/pim-calendar-read-api<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-20 09:49 | Project Manager | Architect | User approved Intent & Release (unattended) at 2026-12-20 09:49; handing over for Architecture & Specification (K145: read-only CalendarFacet, DomainCache, jarvis_pim_calendar, OutlookCalendarFacet with IncludeRecurrences and category scope). Note: K127 is finishing on Crew1; PM will handle Re-Integration of development before squash-merge if needed. |
| 2026-12-20 09:56 | Architect | Admin | Architecture & Specification done at b452e3e6 (US_PIM_CALENDAR, 3 REQ, 3 SPEC; additive `calendar` facet, API version 2); Impact, ADR and DDR recorded; Infrastructure Impact next. |
| 2026-12-20 10:15 | Admin | Developer | Infrastructure Impact done at ac30f589: no infrastructure change; add the static `jarvis_pim_calendar` manifest in `packages/pim/package.json` (modelDescription ≤ 400 characters); Contract structure repaired (duplicate template removed). |
| 2026-12-20 11:00 | Developer | Technical Writer | Implementation done at bedc768f; User Documentation next (`jarvis_pim_calendar`: read-only rule, window and limits, recurrence expansion, `scope` from the `Jarvis: X` category). Live recurrence probe not run (see Verification). |
| 2026-12-20 10:17 | Technical Writer | Tester | User Documentation done at edbcf1e1 (`docs/user guides/pim.md`, `docs/user guides/index.md`, `docs/userdocs/doc_pim.rst`, `packages/pim/README.md`, `packages/pim-outlook-com/README.md`, root `README.md`); Acceptance Testing next. Note on `USER REVIEW REQUIRED` DDRs: if the User reverses window/limit numbers (7d/92d/500), bundled-skill absence, or private-appointment subject visibility, update the matching sentences in `docs/user guides/pim.md` (and `packages/pim/README.md` for window/limit). |
| 2026-12-20 11:40 | Tester | Developer | Acceptance Testing blocked at 5443d44d: a real-PowerShell run of the calendar scripts fails on this host (`@($list)` on a `New-Object ...List[object]` throws "Argument types do not match"), live Outlook too (Findings, round 1). Fix `calendars`, `list` and `get` in `OutlookCalendarFacet.ts`, change the single `it.fails` in `src/tests/pim-calendar-acceptance.test.ts` to `it`, and hand back to Tester. |
| 2026-12-20 10:45 | Developer | Tester | Finding 1 fixed at a818138b: the three scripts use `New-Object System.Collections.ArrayList` with `[void]...Add(...)`, which `@(...)` wraps without error; `it.fails` is now `it` and passes on real PowerShell (89 calendar tests pass, lint 0 warnings). Re-run the live check. |
| 2026-12-20 12:00 | Tester | Quality | Acceptance Testing done at c1c1a3ce: finding 1 verified fixed (tests, full gate, lint, live read-only run on `hw-outlook-com`); Quality review next. |
| 2026-12-20 10:40 | Quality | Developer | Round 1 blocked on F1 (Major, Implementation): `US_PIM_CALENDAR` in `docs/userstories/us_pim.rst` is still `:status: approved` (`REQ_REL_NEEDSCHECK AC-3`); Architecture & Specification, Infrastructure Impact, User Documentation, and Acceptance Testing checked. Flip `US_PIM_CALENDAR` to `implemented`, verify `check_contract_needs.py` shows only expected unattended `AC-4`, and hand back to Quality. |
| 2026-12-20 10:50 | Developer | Quality | F1 fixed at 1678c3fb: `US_PIM_CALENDAR` is `implemented`; strict Sphinx exits 0; `check_contract_needs.py --base 6a010742^` reports only the expected unattended `REQ_REL_NEEDSCHECK AC-4`. Implementation `done @ 1678c3fb` for re-check. |
| 2026-12-20 10:52 | Quality | Project Manager | Round 2 `proceed` (`USER REVIEW REQUIRED`, `unattended` mode): F1 verified fixed at `1678c3fb`, all Quality-owned Goals checked (`Architecture & Specification`, `Infrastructure Impact`, `Implementation`, `User Documentation`, `Acceptance Testing`), `User Validation` left `open`; `check_contract_needs.py --base 6a010742^` reports only expected unattended `US_PIM_CALENDAR` AC-4. Handing over for Integration & Closure (Re-Integration with `development` / K127 if needed). |
| 2026-12-20 10:55 | Quality | Project Manager | Re-Integration delta-check `proceed` (`USER REVIEW REQUIRED`, `unattended` mode) on merge `d8f717cd` (K127 @ `72e4cb9d`): both K127 scope sync and K145 calendar intents survived across all 5 resolved conflicts; `git diff 72e4cb9d..d8f717cd --stat` matches K145's 34 files; lint 0, K127+K145 tests 111/111, strict Sphinx 0, `check_contract_needs.py --base development` reports only expected unattended `US_PIM_CALENDAR` AC-4. Ready for squash integration into `development`. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew2 | Project Manager | released |
| `development` | Project Manager | released |
| `hw-outlook-com` | Developer / Tester (only during live Outlook COM verification) | released |

## Intent

**User story:** As a Jarvis/Pantheon actor or user, I want read-only calendar access via `jarvis_pim_calendar` backed by a provider-agnostic `CalendarFacet` and normalized `DomainCache` in `jarvis-pim` and recurring-event expansion in `jarvis-pim-outlook-com` (K145), so actors can inspect a normal day or week (including recurring events that started outside the window and Actor `scope` assignments) quickly and safely without triggering any calendar writes or invitations.<br>
**Scope:** Included (K145 — Slice 1, strictly read-only): `packages/pim` (provider-agnostic `CalendarFacet`, normalized `CalendarEvent` model, `DomainCache<T>` caching flat event lists, `jarvis_pim_calendar` tool with `list` [`from`, `to`, optional `scope`, `account`/`calendar`, `query`], `get` [by short handle `ref`], `calendars`, and `reveal`; manifest in `packages/pim/package.json` with `modelDescription` <= 400 chars; tracked skill source if added/updated); `packages/pim-outlook-com` (`OutlookCalendarFacet` reusing the persistent COM worker and short handles from K129/K140; sliding-window recurrence expansion via `Sort("[Start]")` -> `IncludeRecurrences = True` -> locale-safe `Restrict(...)` without calling `.Count`; all-day/timezone/exception handling; Actor `scope` mapped from Outlook categories aligned with K127; read-only `reveal`); matching specifications (`docs/`), user documentation (`docs/user guides/pim.md`, `packages/pim/README.md`, `packages/pim-outlook-com/README.md`, root `README.md`), and unit/adversarial tests. Excluded: calendar writes (create/update/delete/RSVP/assignScope), `freeBusy` (LLM can derive from `list`), Day/Working-Week webview UI (K146), and changing `jarvis_pim_mail`.<br>
**Observable outcome:** `jarvis_pim_calendar` supports read-only `list`, `get`, `calendars`, and `reveal` over normalized `DomainCache` data; `OutlookCalendarFacet` expands running recurrences (including series that started outside the requested window), handles all-day/timezone/exceptions without calling `.Count`, maps Actor `scope` from Outlook categories, and never modifies or sends calendar items; live `hw-outlook-com` probe confirms a running recurring event started before the window is returned; strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `scripts/check_contract_needs.py` (or documented expected `unattended` AC-4 only), VSIX builds, and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 6a010742 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ b452e3e6 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ ac30f589 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 1678c3fb |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ edbcf1e1 |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ c1c1a3ce |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | open |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ f9338f9f (USER REVIEW REQUIRED) |

## Records

### Impact

Impact query: `get_need_links.py REQ_PIM_API`, `SPEC_PIM_API`, `US_PIM_PROVIDER_API`, `REQ_PIM_CACHE`, `REQ_OLK_WORKER` and `MOD_PIM`; both directions; depth 2 (`--flat`).

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `US_PIM_CALENDAR`, `REQ_PIM_CALENDAR`, `REQ_PIM_CALENDARTOOL`, `REQ_OLK_CALENDAR`, `SPEC_PIM_CALENDAR`, `SPEC_PIM_CALENDARTOOL`, `SPEC_OLK_CALENDAR` | new (`approved`) | Read-only `CalendarFacet`, `CalendarService` on `DomainCache`, tool `jarvis_pim_calendar`, `OutlookCalendarFacet` with recurrence expansion and category scope. | b452e3e6 |
| `REQ_PIM_API`, `SPEC_PIM_API` | modified (`approved`) | `calendar` becomes a fourth optional facet with capability names; `JarvisPimApi` stays at version 2 (additive); registration empties the calendar cache. | b452e3e6 |
| `REQ_OLK_WORKER`, `SPEC_OLK_WORKER` | modified (`approved`) | The persistent worker also serves the `calendar` facet; behavior, limits and fault rules unchanged. | b452e3e6 |
| `MOD_PIM` | modified | Description names read-only calendar access. | b452e3e6 |
| `REQ_PIM_CACHE`, `SPEC_PIM_CACHE` | unchanged | `DomainCache<T>` is reused as it is (generation check covers invalidation during a read). | b452e3e6 |
| `REQ_PIM_MAILTOOL`, `SPEC_PIM_MAILTOOL`, `REQ_PIM_MAILPROVIDER`, `SPEC_PIM_IMAILPROVIDER`, `REQ_OLK_MAILREAD`, `SPEC_OLK_MAILREAD`, `REQ_OLK_MAILDISCOVER`, `SPEC_OLK_MAILDISCOVER`, `REQ_OLK_MAILWRITE`, `SPEC_OLK_MAILWRITE`, `REQ_OLK_MAILATTACHMENT`, `SPEC_OLK_MAILATTACHMENT`, `REQ_ACTOR_MAIL`, `SPEC_ACTOR_MAIL`, `SPEC_OLK_ACTORMAIL`, `SPEC_OLK_SETTINGS`, `REQ_OLK_ENABLE` | unchanged | Mail path is not touched; the calendar reuses its account handle, error mapping and limits by reference only; `jarvis_pim_mail` is excluded by the Intent. | b452e3e6 |
| `US_PIM_PROVIDER_API`, `AC_*`, `DOC_PIM`, `MOD_DISTRIBUTION`, `REQ_ENG_*`, `REQ_MOD_*`, `REQ_CFG_*`, `REQ_COM_*`, `REQ_EXP_*`, `REQ_ACTOR_*`, `REQ_PIM_*` (other), `REQ_OLK_*` (other), `SPEC_*` (other), `US_*` (other), `ROOT_JARVIS` | unchanged | Neighbours of the facet contract without calendar text; the story already covers optional facets (AC-6). `DOC_PIM` gets the new requirement through `includes` from the Technical Writer; the `acceptance` Needs for the calendar are the Tester's. | b452e3e6 |
| `packages/pim` (`CalendarFacet.ts`, `CalendarService.ts`, `CalendarTool.ts`, `api.ts`, `PimProviderRegistry.ts`, `extension.ts`, `package.json` tool manifest), `packages/pim-outlook-com` (`OutlookCalendarFacet.ts`, `OutlookProvider.ts`, `Handles.ts`), `docs/user guides/pim.md`, `packages/pim/README.md`, `packages/pim-outlook-com/README.md`, root `README.md` | outside the script's reach; needs Developer / Technical Writer | Implement the specified files; guides state the calendar capability and its read-only rule. | b452e3e6 |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| `calendar` is an optional facet of `PimProvider` and `JarvisPimApi` stays at version 2. | The change only adds an optional member and capabilities; no provider has to change, and no compatibility layer is needed. | b452e3e6 |
| The facet has no write member; `jarvis_pim_calendar` has the four actions `list`, `get`, `calendars`, `reveal`. | Read-only is a structural guarantee (nothing to call), not a convention; `freeBusy` is derived from `list`. | b452e3e6 |
| `CalendarService` caches flat event lists per provider, account, calendar and window in `DomainCache` for 60 s (16 windows); `scope`, `query` and `limit` are applied to the cached list. | A day or week view is requested repeatedly; filters stay out of the key so one COM read serves them all. A short time limit bounds staleness; registration empties the cache. | b452e3e6 |
| The Outlook `scope` of an event is the first category `Jarvis: X`; the calendar never writes categories and ignores the folder mode. | Calendar items have no Actor folders; the category convention is that of the Outlook scope mapping, so the same name means the same Actor. Read-only needs no Master Category List access. | b452e3e6 |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| Window `[from, to)`; a date in `to` means the start of the next day; default today plus seven days; at most 92 days and 500 events per provider call, `truncated` reported. | One rule for every provider; bounds protect the 60 s worker limit and the Actor's context; nothing is clamped silently. USER REVIEW REQUIRED (numbers). | b452e3e6 |
| Occurrence `ref` = `c:` + 10 hex digits of the SHA-256 of `EntryID` and the occurrence start in UTC, resolved through a bounded in-memory map. | Occurrences may share the `EntryID` of the master; the start tells them apart and the handle stays short (`REQ_PIM_API` AC-7). After a reload it is `staleRef`, as for mail. Open for live check: which `EntryID` an expanded occurrence carries; the resolve rule covers both and the Developer records the finding. | b452e3e6 |
| Recurrence expansion by `Sort('[Start]')`, `IncludeRecurrences = $true`, then `Restrict` with culture-`'g'` dates, enumerated by `GetFirst`/`GetNext` without `.Count`, re-checked on exact bounds. | `.Count` of a series without end is unbounded and the order of the three calls is required; Restrict parses dates in the User's locale. | b452e3e6 |
| No bundled skill; guidance is the tool `modelDescription` (at most 400 characters) and the user guide. | Cheapest to reverse; the tool is four read actions. USER REVIEW REQUIRED if the User wants a skill like `jarvis-pim-mail`. | b452e3e6 |
| Private appointments are returned with `sensitivity: 'private'` and their subject. | The calendar is the User's own, as is the mail; the Actor decides what to repeat. USER REVIEW REQUIRED. | b452e3e6 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| CI, `.github`, `.gitignore`, `scripts`, `.vscode`, `test-environments`, `docs/conf.py`, `docs/requirements.txt`, package list | none | `git diff b0691697 HEAD --stat -- .github .gitignore scripts test-environments .vscode packages docs/conf.py docs/requirements.txt` is empty; the new `packages/pim` and `packages/pim-outlook-com` source files (`CalendarFacet.ts`, `CalendarService.ts`, `CalendarTool.ts`, `OutlookCalendarFacet.ts`) are not matched by `git check-ignore`, and both existing packages are bundled by their `build.js`. | 667047e7 |
| `packages/pim/package.json` tool manifest | Developer adds `jarvis_pim_calendar` (enum `list`, `get`, `calendars`, `reveal`; `modelDescription` ≤ 400 characters; input schema) | The manifest is static; a runtime-only registration fails `manifest-invariant`. No new setting, package, bundled skill or workflow step. | 667047e7 |
| Baseline evidence | pass | `npm run lint` and `npm run compile:packages` exit 0; 11 Vitest suites (195 tests) incl. `manifest-invariant`, `ahp-interface-surface`, `docs-workflow`, `pim-provider-api`, `pim-provider-lifecycle-system`, `outlook-com-worker-requirements` pass; strict `python -m sphinx -b html docs <tmp> -W --keep-going -E` exit 0; `vsce package --no-dependencies` passes for `pim` (59 files) and `pim-outlook-com` (22 files). | 667047e7 |
| `scripts/check_contract_needs.py` | expected findings only | `approved` Needs (AC-3) before Implementation and `US_PIM_CALENDAR` AC-4 (unattended, no User Verification row) are not infrastructure. | 667047e7 |
| `hw-outlook-com` | needed only for the live recurrence probe | Developer / Tester acquire it per Contract; no change to the resource catalog. | 667047e7 |
| Contract file | repaired | The Architect's records commit left a truncated `### Infrastructure & Tooling` heading and a second copy of the Goals tail and record template (26 lines); removed, structure matches `docs/Jarvis Contracts/change.md` again. | 667047e7 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Developer | `npx vitest run src/tests --testTimeout=30000` (113 files incl. new `pim-calendar-requirements.test.ts`, 16 tests) | pass: 1871 passed, 3 skipped | bedc768f |
| Developer | `npm run lint`; `npm run compile:packages` | exit 0, 0 warnings | bedc768f |
| Developer | `python -m sphinx -b html docs <tmp> -W --keep-going -E` | exit 0 | bedc768f |
| Developer | Live `hw-outlook-com` recurrence probe (list 14 days, check refs and a running series) | not run: Outlook process present but `unavailable` ("not running or not reachable") in the unattended session; resource released. Which `EntryID` an expanded occurrence carries stays open for the Tester (resolve rule covers both). | bedc768f |
| Technical Writer | `.\docs\build.ps1 -Clean`; strict `python -m sphinx -b html docs <tmp> -W --keep-going -E`; `npx vitest run src/tests/extension-readiness-disclosure.test.ts`; swept `docs/user guides/` for stale PIM/calendar wording; added `REQ_PIM_CALENDAR`, `REQ_PIM_CALENDARTOOL`, `REQ_OLK_CALENDAR` to `DOC_PIM` | pass: both Sphinx builds exit 0 (0 schema warnings, `doc_lacks_includes: passed`); 7/7 disclosure tests passed | edbcf1e1 |
| Tester | `npx vitest run src/tests --testTimeout=60000` (114 files; new `src/tests/pim-calendar-acceptance.test.ts`: 73 tests, tool edge cases plus the Outlook scripts run in Windows PowerShell 5.1 against fake COM objects) | pass: 1943 passed, 1 expected fail (the defect below), 3 skipped | 5443d44d |
| Tester | `npm run lint`; strict `python -m sphinx -b html docs <tmp> -W --keep-going -E` with the new journey `docs/acceptance/ac_pim_calendar.rst` | exit 0 | 5443d44d |
| Tester | Re-run after the fix: `npx vitest run src/tests --testTimeout=60000` and `npm run lint` | pass: 114 files, 1944 passed, 3 skipped, no expected fail; lint exit 0 | c1c1a3ce |
| Tester | Live `hw-outlook-com`, read-only, scripts as shipped: `calendars`, `list` 14 days, `get` of an expanded occurrence, `list` 92 days | pass: calendars answered; 14 days gave 100 items (66 recurring occurrences, 37 all-day) in 1.5 s, truncated false; `get` resolved the occurrence with its own start; 92 days returned truncated true in 14 s; nothing saved | c1c1a3ce |
| Tester | Live `hw-outlook-com`, read-only: the scripts as written (`calendars`, `list`) | fail: "Argument types do not match" before any JSON (finding 1) | 5443d44d |
| Tester | Live `hw-outlook-com`, read-only: the same scripts with `[System.Collections.Generic.List[object]]::new()` instead of `New-Object` (nothing saved, nothing changed; resource released) | pass: 5 calendars; 14 days gave 101 items in 1.5 s with expanded recurring occurrences, all-day dates and no truncation; one occurrence read with `get`; 92 past days gave 547 items, `truncated` true, 9 s | 5443d44d |
| Quality | Full independent review of `6a010742^..08ca4ba0`: MECE (`same-document` on 12 story/req/spec/mod Needs; `all-type` on `DOC_PIM` [8 peers] and `docs/acceptance/ac_pim_calendar.rst` [61 peers]) and Trace (`--direction both --depth 1` on 14 impacted Needs, 141 edges); strict Sphinx (`-W --keep-going -E`), `npm run lint` (0), `npm run compile:packages`, targeted Vitest (103/103), VSIX packaging (`jarvis-pim` 71 files, `jarvis-pim-outlook-com` 26 files), and `scripts/check_contract_needs.py --base 6a010742^` | partial (blocked on F1): MECE 0 structural findings, Trace 0 unresolved targets, semantic review clean, Sphinx/lint/compile/tests/VSIXs pass; `check_contract_needs.py` exits 1 with `US_PIM_CALENDAR` AC-3 (`approved`) in addition to expected unattended AC-4 | 08ca4ba0 |
| Quality | Round 2 delta review (`bdd83306..25854582`): verified `git diff 08ca4ba0..25854582 -- packages src` empty, `US_PIM_CALENDAR` `:status: implemented` at `1678c3fb`, strict Sphinx (`-W --keep-going -E`), and `scripts/check_contract_needs.py --base 6a010742^` | full (pass): strict Sphinx exit 0 (0 warnings, all 7 Needs checks passed); `check_contract_needs.py` exits 1 with only expected unattended `US_PIM_CALENDAR` AC-4 | 25854582 |
| Quality | Re-Integration delta-check on merge `d8f717cd` (`607f26c3` + `development` `72e4cb9d`): `git diff 72e4cb9d..d8f717cd --stat`, `git show --cc d8f717cd` on all 5 conflict files, `npm run lint`, targeted Vitest (`outlook-scope-sync`, `pim-calendar-requirements`, `pim-calendar-acceptance`, `pim-provider-api`), strict Sphinx (`-W --keep-going -E`), and `scripts/check_contract_needs.py --base development` | full (pass): exact 34 K145 files vs `development`, both K127 and K145 intents preserved; lint 0, 111/111 tests passed, strict Sphinx exit 0 (0 warnings), `check_contract_needs.py --base development` reports only expected unattended `US_PIM_CALENDAR` AC-4 | d8f717cd |
| Project Manager | `unattended` Re-Integration closure per User 2026-12-20 09:49 authorization: squash-merge `feature/pim-calendar-read-api` into `development` (`f9338f9f`), `contract_stats.py` (`.syspilot/stats/pim-calendar-read-api-stat.md`), push `origin/development`, detach `Crew2` onto `development`, release locks | Pass (`USER REVIEW REQUIRED`: User Validation open; 7d/92d/500/60s limits, no bundled skill, private subject visibility, `SPEC_OLK_CALENDAR` residuals) | f9338f9f |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | info | Implementation | Developer | Signature choice: `CalendarService.list(provider, query)`, owned as `registry.calendar` and emptied by `add`/`remove`; spec wording `(target, query)` is equivalent in behavior. The shared COM helpers moved to `ComScriptCommon.ts`; three older tests that sliced the mail prelude now start at `function Iso(` / end at `function IsMailClass`, and `pim-provider-api` expects `calendar` among the capability keys. | bedc768f |
| 1 | info | Implementation | Developer | Accepted residual: Restrict `[End] > 'F'` can miss a zero-length event at exactly F. `IncludeRecurrences = $true` is the collection-property assignment the spec requires. | bedc768f |
| 1 | high | Implementation | Developer | The `calendars`, `list` and `get` scripts of `OutlookCalendarFacet.ts` create their result lists with `New-Object System.Collections.Generic.List[object]` and then wrap them with `@($list)`, `@($acc)`, `@($att)`; in Windows PowerShell 5.1 (build 26100) this throws "Argument types do not match", so every call fails before JSON is written (reproduced in a real-PowerShell harness and live against Outlook). `[System.Collections.Generic.List[object]]::new()` works (live-verified). Mock-only tests could not see it; `it.fails` in `src/tests/pim-calendar-acceptance.test.ts` pins it. | 5443d44d |
| 1 | info | Acceptance Testing | Tester | Observed, no defect: the script collects up to 501 items per folder, so a list over several folders returns more than 500 raw items (547 live) and the facet cuts to 500 and reports `truncated`; unaffected by the spec. Live run did not include a series that began before the window beyond the occurrences listed; the Developer's open question (which `EntryID` an expanded occurrence carries) was answered indirectly: `get` on a listed occurrence resolved and returned the occurrence's own start. | 5443d44d |
| 1 | major | Implementation | Developer | F1: `US_PIM_CALENDAR` in `docs/userstories/us_pim.rst` still has `:status: approved`, causing `scripts/check_contract_needs.py` to fail `REQ_REL_NEEDSCHECK AC-3` (only `AC-4` is expected in `unattended` mode). Simplest fix (KISS): change `:status: approved` to `:status: implemented` on `US_PIM_CALENDAR`, verify strict Sphinx exits 0 and `check_contract_needs.py --base 6a010742^` reports only `US_PIM_CALENDAR` AC-4, and hand back to Quality. | 08ca4ba0 |
| 2 | approval | Quality | Quality | `proceed` (`USER REVIEW REQUIRED`, `unattended` mode): F1 closed at `1678c3fb`, all Quality-owned Goals checked, `User Validation` left `open`. User review items from DDRs/residuals: window/limit numbers (7d default / 92d max / 500 provider cap / 60 s cache), no bundled calendar skill, private appointment subject returned with `sensitivity: 'private'`, and `SPEC_OLK_CALENDAR` residuals (direct child calendars only, Windows/Outlook TZ match, comma-split categories). | 25854582 |