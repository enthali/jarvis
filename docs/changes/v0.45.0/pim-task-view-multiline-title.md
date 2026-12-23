# Change Contract: pim-task-view-multiline-title

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-21<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/pim-task-view-multiline-title<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-21T22:23Z | Project Manager | Architect | K168 initialized & released by User (unattended, User Validation n/a) — multi-line wrapping auto-sizing title field in Task View detail header |
| 2026-12-21 23:25 | Architect | Admin | Architecture & Specification done @ 4fff0960: updated `REQ_PIM_TASKEDITOR` AC-4 and `SPEC_PIM_TASKEDITOR` (replace single-line `<input>` with wrapping auto-sizing `<textarea rows="1">`, `Enter` prevented/blurs and pasted/input newlines normalized to single spaces, height recomputed on render/switch/input/resize, preserving completed styling, dirty state, save/revert, and auto-save). Fresh Sphinx (`-W`), fresh Impact query (59 IDs), and 3 spec Vitest suites (24/24) green. Note for Developer: run `node packages/pim/webview-build.js` after `npm run build`. Next: Infrastructure Impact. |
| 2026-12-21 23:28 | Admin | Developer | Infrastructure Impact done @ 058c78dd: none. Baseline 22 suites/542 tests, lint, webview `tsc` + bundle green; 2 expected AC-3 findings. No test touches `.task-subject-input`; put newline normalization in pure `taskLayout.ts` for tests; `tasks.ts` must keep no `innerHTML`/remote URLs (`pim-tasks-in-actors.test.ts:244`). Next: Implementation. |
| 2026-12-21 23:32 | Developer | Technical Writer | Implementation done @ 856044b7: pure `normalizeTaskSubject()` / `autoSizeHeightPx()` in `taskLayout.ts`, wrapping auto-sizing `<textarea rows="1">` in `tasks.ts`/`tasks.css` (`resize: none`, `overflow: hidden`, `overflow-wrap: anywhere`, `Enter` prevented + blurred, pasted/input newlines collapsed to single spaces, height recomputed on render/switch/input/resize), unit tests in `pim-tasks-in-actors.test.ts`, and `REQ/SPEC_PIM_TASKEDITOR` moved to `implemented`. Build, webview `tsc` + bundle (`tasks.js` 48.7kb, `tasks.css` 20.5kb), lint (0 warnings), 22 Vitest suites (543/543), and `check_contract_needs.py` (exit 0) green. Next: User Documentation assessment. |
| 2026-12-21 23:40 | Technical Writer | Quality | User Documentation done @ a31154e8: `pim.md` Editing bullet notes the wrapping, auto-growing subject field (Enter confirms, pasted line breaks become spaces); no READMEs or settings affected. |
| 2026-12-21 23:41 | Quality | Tester | Acceptance Testing is still open; handing over to Tester@Crew1 for Acceptance Testing (domain checks, adversarial walkthroughs, UI/doc wording check, full Vitest suite gate) before Quality Review. |
| 2026-12-21 23:39 | Tester | Quality | Acceptance Testing done @ a31154e8 (code 856044b7): build, webview tsc/bundle, lint (0 warnings), `check_contract_needs.py` (exit 0), DOM/CSP grep, adversarial walkthrough + UI/doc wording check (`pim.md` matches `tasks.ts`), and full Vitest gate (130/130 files, 2168 passed, 3 skipped; zero flakes). Logged 1 Minor non-blocking finding (`T1-1`: `btnListToggle` does not recompute textarea height). Live EDH visual check not run by Tester. Next: Quality Review. |
| 2026-12-21 23:44 | Quality | Project Manager | Quality Review `proceed` (`USER REVIEW REQUIRED`: live EDH visual check deferred to User). All 5 Quality-owned Goals checked; MECE/Trace (`REQ_PIM_TASKEDITOR`, `SPEC_PIM_TASKEDITOR`: 0 findings, 0 unresolved) and semantic review passed; T1-1 Minor non-blocking; `check_contract_needs.py` exit 0. Next: Integration & Closure. |
| 2026-12-21T22:42Z | Project Manager | — | Closed: squash `2960f76d` on `development`, statistics recorded, pushed to `origin/development`. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew1` | Project Manager | held |
| `development` | Project Manager | not held |

## Intent

**User story:** As a Jarvis user viewing or editing tasks with long subjects in the `Jarvis PIM — Tasks` detail view, I want the title field to wrap across multiple lines and auto-size to fit its content, so the full subject stays visible and editable instead of being clipped on a single line (K168).<br>
**Scope:** Included (K168): `packages/pim/webview/` (`tasks.ts` and `tasks.css`) — replace the single-line `<input type="text" class="task-subject-input">` at `tasks.ts:587` (and its `.task-subject-input` focus/type references, e.g. line 559) with a word-wrapping, auto-sizing multi-line `<textarea>` (preventing/normalizing literal newlines so Outlook task subjects remain single-line strings, e.g. Enter blurs or is ignored and pasted newlines become spaces); preserve completed-state styling, dirty tracking, auto-save debounce, placeholder `"Task title..."`, and dark/light theme layout; rebuild webview bundles (`node packages/pim/webview-build.js`); matching specs (`docs/`), user docs if behavior wording changes, and targeted unit/webview regression tests. Excluded: Outlook COM changes, `packages/core`, Task View list-row truncation, or changing task `subject` storage semantics.<br>
**Observable outcome:** Long task subjects wrap across multiple lines and are completely visible and editable in the Task View detail header without horizontal clipping or manual resizing; the `<textarea>` height adapts on initial render, task switch, input, and resize; literal newlines cannot enter the stored subject (Enter / paste normalization); existing completed styling, dirty state, save/revert, and auto-save behavior remain intact. Strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `npm run build`, webview `tsc` and bundle (`node packages/pim/webview-build.js`), `scripts/check_contract_needs.py` (exit 0 with `User Validation: n/a`), and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 0d0414d1 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 4fff0960 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 058c78dd |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 856044b7 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ a31154e8 |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ a31154e8 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 2960f76d |

## Records

### Impact

Impact query: `python C:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py <START> --direction both --depth 2 --flat` (against freshly built `docs/_build/html/needs_id/` from `sphinx-build -W --keep-going -E`) for `<START>` in `REQ_PIM_TASKEDITOR`, `SPEC_PIM_TASKEDITOR` (59 unique IDs total, union of results plus start IDs).

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_PIM_TASKEDITOR`, `SPEC_PIM_TASKEDITOR` | update (`approved`) | AC-4 and Editor Pane spec replace the single-line subject `<input>` with a word-wrapping, auto-sizing multi-line `<textarea>` that normalizes/prevents literal newlines so Outlook subjects stay single-line. | 4fff0960 |
| `DOC_PIM` | assessed (Technical Writer) | Check `docs/user guides/pim.md` Task View editing wording if it mentions single-line title editing (no new command or setting). | — |
| `AC_OLK_SWITCH_JOURNEY`, `AC_PIM_TASKS_JOURNEY` | unaffected | Existing journeys remain valid. | — |
| `MOD_PIM`, `US_AUT_HEARTBEAT`, `US_PIM_CATEGORIES`, `US_PIM_PROVIDER_API`, `US_PIM_TASKS` | unaffected | L0 stories and module container stay outcome-only and valid. | — |
| `REQ_ACTOR_MAIL`, `REQ_ACTOR_TREE`, `REQ_ENG_ACTORCHILDREN`, `REQ_ENG_ACTORLIST`, `REQ_ENG_CONTRACT`, `REQ_MOD_READINESS`, `REQ_OLK_CALENDAR`, `REQ_OLK_CATENABLE`, `REQ_OLK_COMBRIDGE`, `REQ_OLK_ENABLE`, `REQ_OLK_MAILATTACHMENT`, `REQ_OLK_MAILDISCOVER`, `REQ_OLK_MAILREAD`, `REQ_OLK_MAILWRITE`, `REQ_OLK_TASKENABLE`, `REQ_OLK_TASKPROVIDER`, `REQ_PIM_CACHE`, `REQ_PIM_CALENDAR`, `REQ_PIM_CALENDARTOOL`, `REQ_PIM_CALENDARVIEW`, `REQ_PIM_CATTOOL`, `REQ_PIM_CATVIEW`, `REQ_PIM_MAILATTACHMENT`, `REQ_PIM_MAILDISCOVER`, `REQ_PIM_MAILSKILL`, `REQ_PIM_MAILTOOL`, `REQ_PIM_MAILWRITE`, `REQ_PIM_PROVIDER`, `REQ_PIM_TASKPROVIDER`, `REQ_PIM_TASKSERVICE`, `REQ_PIM_TASKTOOL` | unaffected | Outside K168 scope; `packages/core`, Outlook COM, and task storage semantics remain unchanged. | — |
| `SPEC_ACTOR_TREE`, `SPEC_ENG_ACTORCHILDREN`, `SPEC_ENG_ACTORLIST`, `SPEC_ENG_API`, `SPEC_FLOW_WEBVIEW`, `SPEC_MOD_PIM_PKG`, `SPEC_OLK_COMBRIDGE`, `SPEC_PIM_CACHE`, `SPEC_PIM_CALENDAR`, `SPEC_PIM_CALENDARLAYOUT`, `SPEC_PIM_CALENDARTOOL`, `SPEC_PIM_CALENDARVIEW`, `SPEC_PIM_CATVIEW`, `SPEC_PIM_IFACE`, `SPEC_PIM_ITASKPROVIDER`, `SPEC_PIM_SERVICE`, `SPEC_PIM_TASKSERVICE`, `SPEC_PIM_TASKTOOL` | unaffected | Existing specs remain accurate; no interface, host message, or storage change required. | — |
| **Outside script reach:** `packages/pim/webview/tasks.ts`, `packages/pim/webview/tasks.css` | implementation (Developer) | Replace `<input type="text" class="task-subject-input">` (`:587`) and its focus selector (`:559`) with a wrapping, auto-sizing `<textarea>` (`rows="1"`, `resize: none`, `overflow: hidden`); prevent `Enter` and normalize pasted/input newlines to single spaces; recompute height on render, task switch, input, and resize; preserve completed styling, dirty state, placeholder, and auto-save. Rebuild webview with `node packages/pim/webview-build.js` after `npm run build`. | — |
| **Outside script reach:** `src/tests/` task webview / layout tests | tests (Developer / Tester) | Verify single-line normalization (Enter / paste newlines), `<textarea>` auto-size helper/behavior, completed styling, and focus selector. | — |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| ADR-1: Keep Task View subject normalization strictly client-side in `packages/pim/webview/tasks.ts` (replacing `<input>` with auto-sizing `<textarea>` that prevents `Enter` and collapses pasted/input newlines to single spaces). | Zero change to `Task`, `TaskService`, `TaskViewProvider`, or Outlook COM; preserves single-line Outlook task subject semantics while eliminating horizontal clipping. | 4fff0960 |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| DDR-1: Recompute `<textarea>` height from `scrollHeight` on initial render, task switch, input, and window/container resize (with `rows="1"`, `resize: none`, `overflow: hidden`). | Matches the cleanest cross-theme VS Code webview pattern without manual resize handles or extra dependencies. | 4fff0960 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| Build, packaging, workflows, `.gitignore`, `test-environments/`, `scripts/` | none | The Change edits only `packages/pim/webview/tasks.ts` and `tasks.css` (already entries in `webview-build.js`; `node packages/pim/webview-build.js` bundles both) plus docs and tests: no new paths, packages, settings or build steps; `git diff <merge-base> HEAD --stat` over `.github .gitignore packages scripts .vscode test-environments package.json package-lock.json` is empty; both files are not git-ignored; no identifier is removed or renamed. | 058c78dd |
| Test pins for Developer | none (handoff note) | No existing test references `.task-subject-input` or renders the webview DOM (vitest `include` is `src/tests/**/*.test.ts`, `environment` node). `pim-tasks-in-actors.test.ts:244-250` scans `tasks.ts`/`tasks.css` and forbids `innerHTML` and `http(s)://`; use `textContent`/`value`, no remote URLs. For DOM-free regression tests, put the newline normalization and any height math in the pure module `packages/pim/webview/taskLayout.ts` (already imported by that test) and test it there; `tsc -p packages/pim/webview` and `webview-build.js` must stay green. `out/` is cleaned by `compile`, so tests must not read `out/webview`. | 058c78dd |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Admin | `git diff <merge-base> HEAD --stat -- .github .gitignore packages scripts .vscode test-environments package.json package-lock.json`; `git check-ignore -v packages/pim/webview/tasks.ts packages/pim/webview/tasks.css` | Diff empty; both paths not ignored (rc 1). | 058c78dd |
| Admin | `npx vitest run --testTimeout=60000 pim- refresh-command-menu` | 22 files passed, 542/542 tests passed (baseline before implementation). | 058c78dd |
| Admin | `npm run lint`; `npx tsc -p packages/pim/webview --noEmit`; `node packages/pim/webview-build.js` | Lint 0 warnings; webview tsc clean; bundles built. | 058c78dd |
| Admin | `python scripts/check_contract_needs.py --contract docs/changes/pim-task-view-multiline-title.md --base <merge-base>` | Exit 1 with only AC-3 `approved` findings for `REQ_PIM_TASKEDITOR` and `SPEC_PIM_TASKEDITOR`; expected until Implementation advances them. | 058c78dd |
| Architect | `sphinx-build -b html docs docs\_build\html -W --keep-going -E -q` | Exit 0, zero warnings (intersphinx lines filtered). | 4fff0960 |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | 3 files passed, 24/24 tests passed. | 4fff0960 |
| Developer | `npm run build`; `npx tsc -p packages/pim/webview --noEmit`; `node packages/pim/webview-build.js`; `npm run lint` | All exit 0; 0 warnings (`tasks.js` 48.7kb, `tasks.css` 20.5kb). | 856044b7 |
| Developer | `npx vitest run --testTimeout=60000 pim-tasks-in-actors pim-task-lists pim- refresh-command-menu` | 22/22 files passed, 543/543 tests passed. | 856044b7 |
| Developer | `python scripts/check_contract_needs.py --contract docs/changes/pim-task-view-multiline-title.md --base 29c39361d0eb3306cdfca4edf465ad29f09b8371` | Exit 0, zero findings. | 856044b7 |
| Technical Writer | `docs\build.ps1 -Clean`; `npx vitest run src/tests/extension-readiness-disclosure.test.ts` | Build exit 0; disclosure test 7/7. Written from specs and handoff, not seen live. | a31154e8 |
| Tester | `npm run build`; `npx tsc -p packages/pim/webview --noEmit`; `node packages/pim/webview-build.js`; `npm run lint` | All exit 0; 0 warnings (`--max-warnings=0`). `tasks.js` 48.7kb, `tasks.css` 20.5kb. | a31154e8 |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2` | 130/130 files passed (2168 passed, 3 skipped); zero flakes. | a31154e8 |
| Tester | `python scripts/check_contract_needs.py --contract docs/changes/pim-task-view-multiline-title.md --base 29c39361d0eb3306cdfca4edf465ad29f09b8371` | Exit 0, zero findings. | a31154e8 |
| Tester | DOM/CSP grep (`packages/pim/webview/tasks.ts`, `tasks.css`), adversarial walkthrough & doc wording check (`taskLayout.ts`, `tasks.ts`, `tasks.css`, `docs/user guides/pim.md`) | Zero `innerHTML`/`outerHTML`/`eval`/`document.write`/remote URLs (only SVG namespace URI). Verified `normalizeTaskSubject` (CRLF/CR/LF collapsed to single space), `Enter` preventDefault + blur, caret adjustment on normalized paste, `rows="1"` / `resize: none` / `overflow: hidden` / `overflow-wrap: anywhere`, `resizeSubjectEl` on render and `window.resize`, and `pim.md` wording matches verbatim. One Minor non-blocking finding (`T1-1`). Live EDH visual check not run by Tester. | a31154e8 |
| Quality | `analyze_mece.py <NEED> --scope same-document` and `analyze_trace.py <NEED> --direction both --depth 2` across `REQ_PIM_TASKEDITOR` and `SPEC_PIM_TASKEDITOR` + semantic review of diff (`29c39361..a31154e8`) | Full for stated scope: 0 MECE findings, 0 Trace findings, 0 unresolved targets; REQ → SPEC → code → tests → user docs semantically consistent. | a31154e8 |
| Quality | `python scripts/check_contract_needs.py --contract docs/changes/pim-task-view-multiline-title.md --base 29c39361d0eb3306cdfca4edf465ad29f09b8371` | Exit 0, zero findings. | c21c55de |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | Minor (non-blocking) | Implementation | Developer | T1-1: `btnListToggle` click handler in `packages/pim/webview/tasks.ts:1003-1007` toggles `state.listCollapsed` and calls only `renderList()` without calling `resizeSubjectEl()`. Because the `<textarea>` has `overflow: hidden` and an explicit inline `style.height`, collapsing/expanding `◧ List Context` changes the editor width without firing `window.resize`, so a wrapped title can briefly clip vertically (when narrowing) or keep extra blank height (when widening) until the next input or window resize. | a31154e8 |
| 1 | — | Quality Review | Quality | `proceed` (`USER REVIEW REQUIRED`: visual verification of wrapping/auto-size in EDH deferred to User). All 5 Quality-owned Goals checked; T1-1 Minor non-blocking; `check_contract_needs.py` exit 0. | a31154e8 |
