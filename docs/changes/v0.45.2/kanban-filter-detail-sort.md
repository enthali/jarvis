# Change Contract: kanban-filter-detail-sort

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-23<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/kanban-filter-detail-sort<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-23T12:33Z | Project Manager | Architect@Crew1 | User approved `Intent & Release` (`checked @ 15d0cd21`) at `2026-12-23T12:33Z`, `Operation Mode: autonomous`, default sort order set to descending by id. Next: `Architecture & Specification` (then `Design Review`, `Infrastructure Impact`, `Implementation`, `User Documentation`, `Acceptance Testing`, Quality review). |
| 2026-12-23T12:38Z | Architect@Crew1 | Developer@Crew1 | `Architecture & Specification` `done @ 5face58c`: updated `US_KAN_BOARD`, `REQ_KAN_RENDERER`, `REQ_KAN_LANES`, `SPEC_KAN_RENDERER`, `SPEC_KAN_LANES` (58 Need IDs dispositioned, 8 direct artifacts). Next: `Design Review` (Developer records up to 3 simpler alternatives or `"none"`). |
| 2026-12-23T12:54Z | Developer@Crew1 | Architect@Crew1 | `Design Review` `done @ 8109d384`: recorded `none` (all three features and shared `kanban.css` match the agreed scope minimally). User approved the UI concept, requested fixing the unconditional `filterInput.focus()` focus-steal bug during Implementation, and asked for a live Extension Development Host preview before downstream handoff after Implementation. Next: Architect decides `Design Review` and hands to Admin for `Infrastructure Impact`. |
| 2026-12-23T12:55Z | Architect@Crew1 | Admin@Crew1 | `Design Review` `checked @ b76e0a8f` (accepted `none`; agreed with removing unconditional `filterInput.focus()` during Implementation). Preserve User note downstream: live Extension Development Host preview requested before downstream handoff after Implementation. Next: `Infrastructure Impact`. |
| 2026-12-23T12:56Z | Admin@Crew1 | Developer@Crew1 | `Infrastructure Impact` `done @ be3f948f`: no infrastructure change beyond one `kanban.css` entry in `webview-build.js` (tasks, `bundle`, `.vscodeignore`, CSP, `localResourceRoots` already fit; no ignored path). Pins: rewrite `kanban-layout-acceptance.test.ts` (reads `kanbanPanel.ts` `<style>` and inline-style strings) to read `kanban.css` keeping K156 invariants; keep `matchesFilter`/`renderBoard` order and no `split(':')`/`startsWith(` in the filter (`kanban-cleanup.test.ts`). Preserve the User notes (remove unconditional `filterInput.focus()`; live Extension Development Host preview before downstream handoff). Next: `Implementation`. |
| 2026-12-23T13:03Z | Developer@Crew1 | Technical Writer@Crew1 | `Implementation` `done @ 87c1da75`: added `packages/kanban/webview/kanban.css` bundled by `webview-build.js` into `out/webview/kanban.css` and loaded by both `kanbanPanel.ts` and `kanbanEditorProvider.ts`; implemented status visibility popover (`hiddenStatuses`), `sortOrder` (`desc` default), read-only `.kanban-detail` pane, popover-then-detail `Escape` order, and removed unconditional `filterInput.focus()`. Updated `kanban-layout-acceptance.test.ts`, advanced all 5 Needs to `implemented`, verified build/lint/tests/`check_contract_needs.py` (exit 0). User previewed live in an isolated Extension Development Host and confirmed ("sieht klasse aus"). Next: `User Documentation`. |
| 2026-12-23T13:05Z | Technical Writer@Crew1 | Tester@Crew1 | `User Documentation` `done @ f298ce8e`: kanban guide (Status columns, Sort order, Card details bullets; Refresh sentence), `packages/kanban/README.md` and root `README.md` updated; strict docs build exit 0. Next: `Acceptance Testing` (check UI wording: Status, Sort, Newest first, Oldest first, Close details). |
| 2026-12-23T13:09Z | Tester@Crew1 | Quality@Crew1 | `Acceptance Testing` `done @ 87c1da75`: build, type-checks, lint, `packages/kanban` VSIX list (`out/webview/kanban.css` shipped, `webview/` excluded), 6 adversarial bundled-JS probes, UI wording check, and full Vitest suite (132 files, 2194 passed, 3 skipped, 0 flakes) all passed. Logged 1 `User Documentation` defect (`docs/user guides/kanban.md` line 20-21: `\notes` corrupted to newline + `otes`, missing blank line before next paragraph) in `### Findings & Final Approval`. Next: Quality review. |
| 2026-12-23T13:12Z | Quality@Crew1 | Technical Writer@Crew1 | Quality review round 1 confirmed `T1-1` and found inherited duplicate `AC-7` entries in `SPEC_KAN_RENDERER`, which make the Change's new `AC-7` references ambiguous. Fix `T1-1`, retain it as `resolved @ <sha>`, then hand to Architect for `Q1-2`; Architect returns to Quality after resolving it. |
| 2026-12-23T13:16Z | Technical Writer@Crew1 | Architect@Crew1 | `T1-1` `resolved @ 375189e5` (restored `` `notes` `` and the blank line after the bullet list; strict docs build exit 0; User Documentation stays `done`, last doc commit 375189e5). Retained in Findings. Next: Architect resolves `Q1-2` and returns to Quality. |
| 2026-12-23T13:17Z | Architect@Crew1 | Quality@Crew1 | `Q1-2` `resolved @ f2b81209` (consolidated duplicate `AC-7` bullets in `SPEC_KAN_RENDERER` without changing behavior; strict Sphinx exit 0, `acceptance-criteria-format.test.ts` 5/5 passed). Retained in Findings. Both `T1-1` and `Q1-2` are resolved; returning to Quality for round 2 check. |
| 2026-12-23T13:17Z | Quality@Crew1 | Project Manager@ | Quality review round 2: both retained findings resolved; correction-only delta is clean, strict docs and criterion-format tests pass, and no executable or test artifact changed after Acceptance Testing. Judgment: `proceed`. Next: Integration & Closure. |
| 2026-12-23T13:19Z | Project Manager | — | `Integration & Closure` complete: squash-merged `feature/kanban-filter-detail-sort` (`e107f72a`) into `development` (`8a8df917`, branch retained), generated `.syspilot/stats/kanban-filter-detail-sort-stat.md`, pushed `development`, detached `Crew1` onto `development`, and released `development` and `Crew1`. (Observer `ack-wakeup-cost` trial on `Crew1`: Change 1/5 completed.) |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew1` | — | released |
| `development` | — | released |

## Intent

**User story:** As a user reviewing a Jarvis Kanban board with many cards, I want to hide/show status columns dynamically, switch card sort order between ascending and descending, and open a read-only detail pane styled like the Calendar and Tasks views so I can focus on relevant columns, spot new items at the top, and read full untruncated card notes.<br>
**Scope:** Dynamic multi-select status column visibility filtering, ascending/descending card sort order selection, and a read-only card detail pane with a dedicated stylesheet matching the Calendar and Tasks visual style in `packages/kanban`.<br>
**Observable outcome:** In both normal column and swimlane views, toggling status options hides or shows their columns dynamically, switching sort order reorders cards ascending or descending by id (default: descending), and clicking a card opens a Calendar/Tasks-styled read-only detail pane displaying the card's id, name, status, labels, declared fields, and full untruncated notes.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 15d0cd21 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ f2b81209 |
| **Design Review** | Developer | Before implementing, at most three simpler alternatives (criterion: simplicity) are recorded in `### Design Review`, each with what it drops, or "none"; Architect decides each. | Architect | checked @ b76e0a8f |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ be3f948f |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 87c1da75 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ 375189e5 |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 87c1da75 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 8a8df917 |

## Records

### Impact

Impact query: `get_need_links.py` on `US_KAN_BOARD`, `US_KAN_LANES`, `REQ_KAN_RENDERER`, `REQ_KAN_LANES`, `SPEC_KAN_RENDERER`, `SPEC_KAN_LANES`; direction `both`; depth `2`; flat (58 unique Need IDs after fresh strict Sphinx build)

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `US_KAN_BOARD` | approved | Added outcome-only AC-8 (hide/show statuses), AC-9 (newest/oldest ordering, newest default), AC-10 (read-only full card details). | 5face58c |
| `REQ_KAN_RENDERER` | approved | Added AC-9 (dynamic multi-select status filter), AC-10 (id sort, default desc), AC-11 (read-only detail pane with full notes); aligned AC-7 with Calendar/Tasks styling. | 5face58c |
| `REQ_KAN_LANES` | approved | Updated AC-6 and AC-7 so lane counts, column headers, and empty-lane visibility respect visible statuses and card sort order. | 5face58c |
| `SPEC_KAN_RENDERER` | approved | Specified `kanban.css` stylesheet architecture across both hosts, `hiddenStatuses`, `sortOrder` (`desc` default), `.kanban-detail` read-only pane, and AC-9 to AC-12. | 5face58c |
| `SPEC_KAN_LANES` | approved | Updated step 3 so shown cards respect visible statuses and `sortOrder`. | 5face58c |
| `AC_KAN_LANES_JOURNEY` | unaffected | Existing swimlane journey uses all statuses and does not conflict with default-visible status filtering or desc id sort. | — |
| `AC_KAN_SKILL_AUTHOR_JOURNEY` | unaffected | Authoring journey covers schema/tool workflow, not webview UI. | — |
| `DOC_KANBAN` | unaffected | Guide record metadata stays valid; `docs/user guides/kanban.md` updated directly by Technical Writer. | — |
| `MOD_KANBAN` | unaffected | Module boundary and packaging unchanged. | — |
| `REQ_ACTOR_WHOAMI` | unaffected | Actor identity unrelated to kanban webview rendering. | — |
| `REQ_ENG_TOOLREF` | unaffected | Tool reference naming unrelated to webview UI. | — |
| `REQ_KAN_ADD` | unaffected | Write tool behavior unchanged. | — |
| `REQ_KAN_CREATE` | unaffected | Board creation tool unchanged. | — |
| `REQ_KAN_DELETE` | unaffected | Delete tool unchanged. | — |
| `REQ_KAN_DISCOVER` | unaffected | Board discovery rules unchanged. | — |
| `REQ_KAN_ENABLE` | unaffected | Workspace enable toggle unchanged. | — |
| `REQ_KAN_FIELDS` | unaffected | Field management tool unchanged. | — |
| `REQ_KAN_FILEOPEN` | unaffected | Custom editor file-open routing unchanged. | — |
| `REQ_KAN_FILTERVALUES` | unaffected | Server-side filter-values tool unchanged. | — |
| `REQ_KAN_INPUTVALID` | unaffected | Tool input validation unchanged. | — |
| `REQ_KAN_INSTRUCTIONS` | unaffected | Bundled instructions cover YAML authoring, not webview UI. | — |
| `REQ_KAN_LIST` | unaffected | Query tool unchanged. | — |
| `REQ_KAN_MODULE` | unaffected | Module registration unchanged. | — |
| `REQ_KAN_OPEN` | unaffected | Board open tool unchanged. | — |
| `REQ_KAN_REFRESH` | unaffected | Refresh command and message protocol unchanged. | — |
| `REQ_KAN_SCHEMA` | unaffected | Board YAML schema unchanged (all new state is webview-only). | — |
| `REQ_KAN_SCHEMAGUARD` | unaffected | Pre-write validation guard unchanged. | — |
| `REQ_KAN_SKILLCONTENT` | unaffected | Bundled skill covers authoring/tools, not webview UI. | — |
| `REQ_KAN_TEXTFIELD` | unaffected | Freeform text fields continue to render on cards and in detail pane. | — |
| `REQ_KAN_UPDATE` | unaffected | Update tool unchanged. | — |
| `REQ_KAN_UX` | unaffected | Entry points unchanged. | — |
| `REQ_KAN_VERIFY` | unaffected | Schema verification tool unchanged. | — |
| `REQ_KAN_WRITEVALID` | unaffected | Write validation contract unchanged. | — |
| `ROOT_JARVIS` | unaffected | Product root unaffected. | — |
| `SPEC_ACTOR_WHOAMI` | unaffected | Actor identity unrelated to webview UI. | — |
| `SPEC_KAN_CREATE` | unaffected | Create tool spec unchanged. | — |
| `SPEC_KAN_DISCOVER` | unaffected | Discovery spec unchanged. | — |
| `SPEC_KAN_ENABLE` | unaffected | Toggle spec unchanged. | — |
| `SPEC_KAN_FIELDS` | unaffected | Field tool spec unchanged. | — |
| `SPEC_KAN_FILEOPEN` | unaffected | File open spec unchanged. | — |
| `SPEC_KAN_INSTRUCTIONS` | unaffected | Instructions spec unchanged. | — |
| `SPEC_KAN_MODULE` | unaffected | Module integration spec unchanged. | — |
| `SPEC_KAN_OPEN` | unaffected | Open tool spec unchanged. | — |
| `SPEC_KAN_REFRESH` | unaffected | Refresh spec unchanged. | — |
| `SPEC_KAN_SCHEMA` | unaffected | Schema spec unchanged. | — |
| `SPEC_KAN_SCHEMAGUARD` | unaffected | Guard spec unchanged. | — |
| `SPEC_KAN_SKILLCONTENT` | unaffected | Skill spec unchanged. | — |
| `SPEC_KAN_UPDATE` | unaffected | Update tool spec unchanged. | — |
| `SPEC_KAN_UX` | unaffected | UX entry points spec unchanged. | — |
| `SPEC_KAN_VERIFY` | unaffected | Verify tool spec unchanged. | — |
| `SPEC_KAN_WRITEVALID` | unaffected | Write validation spec unchanged. | — |
| `US_KAN_DISCOVER` | unaffected | Discovery story unchanged. | — |
| `US_KAN_ENABLE` | unaffected | Enable toggle story unchanged. | — |
| `US_KAN_LANES` | unaffected | Story wording already covers lanes independently of filter/sort controls. | — |
| `US_KAN_QUERY` | unaffected | Query tool story unchanged. | — |
| `US_KAN_SKILL` | unaffected | Skill content story unchanged. | — |
| `US_KAN_TEXTFIELD` | unaffected | Freeform text field story unchanged. | — |
| `US_KAN_TOOLS` | unaffected | Tools story unchanged. | — |

Direct artifacts outside the Need graph:

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `packages/kanban/webview/kanban.css` | done | New dedicated stylesheet matching Calendar/Tasks visual tokens and layout rules. | 87c1da75 |
| `packages/kanban/webview/kanban.ts` | done | Implement status visibility popover, id sort selector (desc default), read-only detail pane, focus-steal fix, and class-based markup. | 87c1da75 |
| `packages/kanban/webview-build.js` | done | Add CSS esbuild entry outputting `out/webview/kanban.css` (`webview/` is excluded by `.vscodeignore`). | 87c1da75 |
| `packages/kanban/src/kanbanPanel.ts` | done | Load `out/webview/kanban.css` via `<link>` and share layout rules with custom editor. | 87c1da75 |
| `packages/kanban/src/kanbanEditorProvider.ts` | done | Load `out/webview/kanban.css` via `<link>` (replaces divergent `overflow: auto` root rule). | 87c1da75 |
| `src/tests/kanban-layout-acceptance.test.ts` | done | Updated layout assertions to inspect `kanban.css` and class-based markup while preserving pinned scrollbar invariants, plus tests for status filter, sort, detail pane, Escape order, and focus fix. | 87c1da75 |
| `docs/user guides/kanban.md` | planned | Document status column filter, card sort order, and read-only detail pane. | — |
| `packages/kanban/README.md` | planned | Keep in sync with user guide per `DOC_KANBAN`. | — |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| ADR-1: Dedicated `webview/kanban.css` bundled by `webview-build.js` into `out/webview/kanban.css` and loaded by both `kanbanPanel.ts` and `kanbanEditorProvider.ts` | Matches `packages/pim/webview-build.js` pattern (`webview/` is excluded from VSIX by `.vscodeignore`), keeps existing CSP `style-src ${webview.cspSource} 'unsafe-inline'` for dynamic YAML column accent colors, and eliminates the prior root `overflow` divergence between the two hosts. | 5face58c |
| ADR-2: Keep all filter, sort, and detail-pane state strictly in-memory in the webview | Matches `filterText` and `laneBy` lifecycle (`SPEC_KAN_LANES` AC-8), requires zero YAML schema or host-protocol changes, and never writes to board files. | 5face58c |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| DDR-1: Track hidden statuses with `hiddenStatuses = new Set<string>()` rather than a visible set | Newly added statuses in a refreshed board appear visible automatically without special handling; stale removed status names are safely ignored/pruned. | 5face58c |
| DDR-2: Default `sortOrder` to `'desc'` (newest first by numeric `id`); cards without numeric `id` sort last in both directions; stable tie-break preserves YAML order | Matches User decision in handover (`default sort order set to descending by id`), handles hand-authored cards without `id` predictably, and avoids mutating `board.items`. | 5face58c |
| DDR-3: Read-only `.kanban-detail` side pane inside `.kanban-body` horizontal flex row; card previews remain truncated to 30 chars | Displays full untruncated `notes` and wrapped `name`/fields cleanly alongside the board, scrolls independently without breaking pinned horizontal scrollbar layout, and keeps existing card preview truncation intact. | 5face58c |

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| none | — | accepted | Reviewed `SPEC_KAN_RENDERER` / `SPEC_KAN_LANES` against `kanban.ts`, `kanbanPanel.ts`, `kanbanEditorProvider.ts`, and `webview-build.js`; no simpler alternative preserves the agreed scope. Agreed with removing unconditional `filterInput.focus()` at the end of `renderBoard()` so status popover/card/keyboard interactions keep focus (confirmed by User). | b76e0a8f |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| `packages/kanban/webview-build.js`, `package.json` `bundle`, `.vscode/tasks.json`, `.vscodeignore` | none (Developer adds one `kanban.css` entry in `webview-build.js` only) | `bundle` and every `.vscode/tasks.json` kanban compile task already run `node webview-build.js`; `webview/**` is excluded from the VSIX, so the CSS must be built into `out/webview/` (ADR-1, PIM pattern); both hosts already set `localResourceRoots` to `out` and CSP `style-src ${webview.cspSource} 'unsafe-inline'`, so a `<link>` to `out/webview/kanban.css` needs no manifest, CSP or workflow change. | be3f948f |
| New tracked paths (`webview/kanban.css`) | none | `git check-ignore -v packages/kanban/webview/kanban.css` is empty (no `jarvis-*` name); `git diff 15d0cd21~1 HEAD --stat -- .github .gitignore packages scripts` is empty. | be3f948f |
| Workflows, `test-environments`, `.gitignore`, mock | none | No `kanban.css` or `out/webview` reference in `.github/workflows`, `scripts`, `test-environments`; no new settings, commands or tools (state is webview-only, ADR-2), so `manifest-invariant` and `__mocks__/vscode.ts` are unaffected. | be3f948f |
| Pinned tests (Developer pins) | assessment | `src/tests/kanban-layout-acceptance.test.ts` reads the `<style>` block of `kanbanPanel.ts` (`html, body`, `#kanban-root` overflow hidden, K156) and asserts inline-style strings in the rendered markup (`flex:1;overflow-y:auto;padding:6px;`, `display:flex;flex-direction:column;`, container `overflow-x:auto`/`overflow-y:hidden`, lanes `overflow:auto`); moving to class-based markup breaks them, so rewrite them to read `webview/kanban.css` and keep the K156 scrollbar invariants (spec lists this test as planned). `kanban-cleanup.test.ts` slices `kanban.ts` between `function matchesFilter` and `function renderBoard` and forbids `split(':')`/`indexOf(':')`/`startsWith(` there, so keep the filter parser free of those and keep both function names and order. Pre-existing `calc(100% - 50px)` ban applies to `kanbanPanel.ts` and `kanban.ts`. | be3f948f |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `sphinx-build -b html docs docs\_build\html -W --keep-going -E -q` (baseline + post-edit) | exit 0 | 5face58c |
| Architect | `get_need_links.py` on 6 start IDs (`--direction both --depth 2 --flat --no-build`) | 58 unique Need IDs discovered and dispositioned | 5face58c |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | 3 files passed, 24 tests passed | 5face58c |
| Admin | `npm run lint`; `npx vitest run --testTimeout=60000 --maxWorkers=2 src/tests/kanban-layout-acceptance.test.ts src/tests/kanban-cleanup.test.ts src/tests/manifest-invariant.test.ts` (baseline) | lint exit 0; 3 files, 14 tests passed | be3f948f |
| Developer | `node packages/kanban/webview-build.js && npx tsc -p packages/kanban && npx tsc -p packages/kanban/webview --noEmit && npm run compile:packages && npm run lint`; `npx vitest run --testTimeout=60000 --maxWorkers=2 src/tests/kanban-layout-acceptance.test.ts src/tests/kanban-cleanup.test.ts src/tests/manifest-invariant.test.ts`; `python scripts/check_contract_needs.py --contract docs/changes/kanban-filter-detail-sort.md --base 5c318590c57b22b77ad28064a01278c968a94490`; isolated EDH preview with User | build/compile/lint exit 0; 3 files, 17 tests passed; needs check exit 0; User approved UI ("sieht klasse aus") | 87c1da75 |
| Technical Writer | `docs\build.ps1 -Clean` (strict Sphinx); swept `README.md`, `packages/kanban/README.md`, `docs/user guides/kanban.md` against REQ_KAN_RENDERER AC-9..AC-11 (labels Status, Sort, Newest first/Oldest first, Close details); written from specs and source labels, not seen live | exit 0 | f298ce8e |
| Tester | `node packages/kanban/webview-build.js; npx tsc -p packages/kanban --noEmit; npx tsc -p packages/kanban/webview --noEmit; npm run lint; Test-Path packages/kanban/out/webview/kanban.css` | exit 0; `out/webview/kanban.css` = `True` | 87c1da75 |
| Tester | `Push-Location packages/kanban; npx vsce ls --no-dependencies; Pop-Location` | exit 0; ships `out/webview/kanban.css` and `out/webview/kanban.js`, excludes `webview/` | 87c1da75 |
| Tester | Adversarial `vm` probe on bundled `packages/kanban/out/webview/kanban.js`: (1) `Space` open / re-click close, (2) swimlane hidden-status empty-lane pruning (`label:*`, `Unlabelled`, `Uncategorized`) while keeping empty declared option lanes and hiding hidden-status headers, (3) stale `hiddenStatuses` pruned on refresh then re-added visible, (4) `id: 0`, `NaN`, `Infinity`, duplicate numeric ID tie-breaking in both directions, (5) HTML escaping in detail pane, (6) outside click dismisses popover without closing detail pane | 6/6 PASS | 87c1da75 |
| Tester | UI wording check: `packages/kanban/webview/kanban.ts` vs `docs/user guides/kanban.md` (`Status`, `Sort`, `Newest first`, `Oldest first`, `Close details` / `×`, `All`, `None`) | matches except `docs/user guides/kanban.md` line 20-21 typo (`T1-1`) | f298ce8e |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2` | 132 passed (132); 2194 passed, 3 skipped (2197); 165.14s | 87c1da75 |
| Quality | Syspilot MECE on `US_KAN_BOARD`, `REQ_KAN_RENDERER`, `REQ_KAN_LANES`, `SPEC_KAN_RENDERER`, `SPEC_KAN_LANES`; scope `same-document`; complete reported peer sets reviewed semantically | no structural findings; no overlap, contradiction, missing coverage, ambiguous partition, or responsibility collision in the changed behavior; structured coverage data unavailable | e727b526 |
| Quality | Syspilot Trace on the same five changed Needs; direction `both`, depth `2`; complete reported neighborhoods and resolved edges reviewed semantically | no unresolved or inconsistent relationships; semantic-content-review limitation discharged by source, implementation, tests, and documentation review | e727b526 |
| Quality | Round 1 holistic review of Intent, changed Needs, implementation, dedicated CSS/build/host wiring, tests, package evidence, and user documentation | implementation and Acceptance evidence support the observable outcome; `T1-1` and `Q1-2` remain open | e727b526 |
| Architect | `sphinx-build -b html docs docs\_build\html -W --keep-going -E -q` + `npx vitest run src/tests/acceptance-criteria-format.test.ts` (`Q1-2` fix) | exit 0; 1 file passed, 5 tests passed | f2b81209 |
| Quality | Round 2 correction review; `git diff --check e0880fe0..750d4e73`; executable/test delta check from `87c1da75`; `npx vitest run src/tests/acceptance-criteria-format.test.ts`; `docs\build.ps1 -Clean` | corrections match both findings; whitespace clean; no post-Acceptance executable/test delta; 1 file/5 tests passed; strict docs exit 0 | 750d4e73 |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | Minor | User Documentation | Technical Writer | `T1-1`: `docs/user guides/kanban.md` lines 20-21 contain a corrupted word where `\notes` became a literal newline plus `otes` (`complete \n` + `otes,`), and the blank line separating the bullet list from `A board file has three top-level keys:` was removed. Resolved @ 375189e5. | f298ce8e |
| 1 | Minor | Architecture & Specification | Architect | `Q1-2`: `SPEC_KAN_RENDERER` contains two `AC-7` entries for the same card-note truncation behavior. The duplicate predates this Change, but this Change adds new references to `AC-7`, making those references ambiguous; consolidate to one criterion without changing behavior. Resolved @ f2b81209. | 15d0cd21 |
| 2 | — | Final Approval | Quality | Judgment: `proceed`. Both retained findings are resolved; changed Needs, implementation, documentation, package evidence, Acceptance evidence, MECE peers, and trace neighborhoods support the observable outcome. | 750d4e73 |
