# Change Contract: kanban-pinned-horizontal-scrollbar

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-12-21<br>
**Assigned crew:** Crew2<br>
**Branch:** feature/kanban-pinned-horizontal-scrollbar<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-21 11:07 | Project Manager | Architect | User approved Intent & Release (unattended, User Validation n/a) at 2026-12-21 11:07; K156 flex layout fix to pin horizontal scrollbar to viewport bottom. |
| 2026-12-21 11:12 | Architect | Developer | Spec 7699cc0d: layout rule and AC-8 in REQ/SPEC_KAN_RENDERER (Needs `approved`). Implement the K156 flex layout; set both Needs to `implemented`. |
| 2026-12-21 11:20 | Developer | Tester | Implemented K156 at 24df1327: flex-column #kanban-root, columns/lanes containers per Layout; Needs set to `implemented`. Gate green. `check_contract_needs.py` reports Impact IDs REQ/SPEC_KAN_VIEWER(FOLLOW) absent on this branch (Architect/Quality to resolve). Run acceptance and a live walkthrough; User Documentation likely n/a (CSS only).
| 2026-12-21 11:21 | Tester | Architect | Acceptance Testing done @ 2b0eef54: 5 new layout tests (kanban-layout-acceptance.test.ts) + static walkthrough pass; lint 0, build 0, webview tsc 0, full Vitest 123 files / 2108 passed, 3 skipped (100.04s). Live EDH scroll check not run (no UI host in session). Handing back for the one-row Impact fix (drop nonexistent K107 IDs so check_contract_needs.py exits 0), then to Quality. |
| 2026-12-21 11:25 | Architect | Quality | Impact row corrected: dropped the four K107 IDs that do not exist on this branch; `check_contract_needs.py` re-run. Review. |
| 2026-12-21 11:25 | Quality | Architect | Returned at intake: Infrastructure Impact and User Documentation are still open. Route to the owners for a recorded assessment or reasoned `n/a` before Quality review. |
| 2026-12-21 11:30 | Architect | Admin | Routing Quality's return: record the Infrastructure & Tooling assessment (or reasoned `n/a`), then hand to Technical Writer for User Documentation, then back to Quality. |
| 2026-12-21 11:40 | Admin | Technical Writer | Infrastructure & Tooling recorded `none` @ f7f9adb1 (source-only CSS in existing kanban files; lint, compile, webview tsc, Sphinx, vsce, needs check pass). Record User Documentation (or reasoned `n/a`), then hand to Quality. |
| 2026-12-21 11:30 | Technical Writer | Quality | User Documentation recorded `n/a` (CSS-only layout fix; `DOC_KANBAN` already includes `REQ_KAN_RENDERER` and swept guides/READMEs remain accurate with no scrollbar/layout claims to update). Ready for Quality review. |
| 2026-12-21 11:33 | Quality | Architect | Reopened Architecture & Specification: reconcile the Impact rows with the recorded depth-two query against a clean branch build. Implementation and acceptance checks passed; no EDH or User validation was performed. |
| 2026-12-21 11:45 | Architect | Quality | Round 2 finding addressed: Impact rows now disposition all 30 IDs of the fresh depth-2 query (grouped by rationale); manually identified Needs marked as such. Spec unchanged. |
| 2026-12-21 11:36 | Quality | Architect | Intake confirmed the missing query IDs are now dispositioned, but the committed Architecture & Specification Goal is still `reopened`. Record `done @ <sha>` against the corrected Impact evidence before returning to Quality; remove the duplicate `SPEC_KAN_LANES` row while there. |
| 2026-12-21 11:50 | Architect | Quality | Architecture & Specification set `done @ 6915b7cd` (Impact evidence complete); duplicate `SPEC_KAN_LANES` row removed. |
| 2026-12-21 11:39 | Quality | Project Manager | Proceed to Integration & Closure. The corrected Impact inventory matches the clean depth-two query and its roots; the existing User Validation waiver remains in force. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew2 | Project Manager | released |
| `development` | Project Manager | released |

## Intent

**User story:** As a Jarvis user viewing a Kanban board, I want the horizontal scrollbar pinned to the bottom of the viewport with each column scrolling vertically on its own (K156), so I do not have to scroll an outer page scrollbar down just to reach the horizontal scrollbar.<br>
**Scope:** Included (K156): `packages/kanban/src/kanbanPanel.ts` (`#kanban-root` flex-column layout with `overflow: hidden`) and `packages/kanban/webview/kanban.ts` (columns container `flex: 1; min-height: 0; box-sizing: border-box; overflow-x: auto; overflow-y: hidden`, and Lanes container `flex: 1; min-height: 0; box-sizing: border-box; overflow: auto`, dropping `height: calc(100% - 50px)`); matching specs if affected and focused unit/layout assertions. Excluded: `packages/pim*` (K152+K155 running on Crew1) and Kanban data/tool logic.<br>
**Observable outcome:** No outer vertical scrollbar appears in the Kanban board webview (standard or Lanes mode); the horizontal scrollbar stays pinned at the viewport bottom while individual columns scroll vertically; strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `npm run build`, `npx tsc -p packages/kanban/webview`, `scripts/check_contract_needs.py` (exit 0 with `User Validation: n/a`), and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 4f38970c |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ da55ce21 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ f7f9adb1 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 24df1327 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | n/a (CSS-only layout fix; DOC_KANBAN already includes REQ_KAN_RENDERER and swept guides/READMEs remain accurate) |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 2b0eef54 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 4ffcfc7f |

## Records

### Impact

Impact query: `get_need_links.py SPEC_KAN_RENDERER --flat` and `get_need_links.py SPEC_KAN_LANES --flat` (both directions, depth 2).

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_KAN_RENDERER` | changed | AC-8: board fits the view height, scrollbars belong to board areas. | 7699cc0d |
| `SPEC_KAN_RENDERER` | changed | New Layout section and AC-8 (flex column root, container rules). | 7699cc0d |
| `SPEC_KAN_LANES`, `REQ_KAN_LANES`, `US_KAN_LANES` | unchanged | Lane grouping and its text are untouched; the lanes container rule lives in the renderer Layout section. | 7699cc0d |
| `SPEC_KAN_OPEN`, `SPEC_KAN_FILEOPEN`, `SPEC_KAN_UX`, `SPEC_KAN_REFRESH`, `SPEC_KAN_DISCOVER`, `REQ_KAN_OPEN`, `REQ_KAN_FILEOPEN`, `REQ_KAN_UX`, `REQ_KAN_REFRESH` | unchanged | Entry points, opening, refresh and discovery use the panel but not its CSS layout. | 7699cc0d |
| `SPEC_KAN_SCHEMA`, `SPEC_KAN_FIELDS`, `SPEC_KAN_SCHEMAGUARD`, `SPEC_KAN_WRITEVALID`, `SPEC_KAN_VERIFY`, `REQ_KAN_SCHEMA`, `REQ_KAN_FIELDS` | unchanged | Board data schema and validation; the layout change reads and writes no data. | 7699cc0d |
| `SPEC_KAN_CREATE`, `SPEC_KAN_UPDATE`, `SPEC_KAN_INSTRUCTIONS`, `SPEC_KAN_SKILLCONTENT`, `SPEC_ACTOR_WHOAMI`, `REQ_ENG_TOOLREF` | unchanged | Chat tools, skill content and tool references; no tool behaviour or text changes. | 7699cc0d |
| `REQ_KAN_TEXTFIELD`, `US_KAN_BOARD`, `US_KAN_TEXTFIELD`, `DOC_KANBAN` | unchanged | Card content and the board story are unchanged; the scrollbar placement adds no user-facing capability (no story change, see DDR). | 7699cc0d |
| `AC_KAN_LANES_JOURNEY`, `MOD_KANBAN` and other Needs reached only from `REQ_KAN_RENDERER` | not queried | Outside the recorded query (start IDs `SPEC_KAN_RENDERER` and `SPEC_KAN_LANES`); `REQ_KAN_RENDERER` was identified directly as the parent of the changed Spec, so its own neighbours are recorded here as manually identified, not as query results. | 7699cc0d |
| `packages/kanban/src/kanbanPanel.ts`, `packages/kanban/webview/kanban.ts` | for Developer | Outside the script's reach; implementation per the Layout section. | n/a |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| Layout lives in `SPEC_KAN_RENDERER` (no new Need); no user story change | One renderer, one layout rule; the story already covers viewing a board and the fix adds no new user-visible capability. | 7699cc0d |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| CI, build, packaging, `.gitignore`, `.vscode`, scripts, manifests | none | `git diff ef0dffc9 HEAD --stat -- .github .gitignore scripts test-environments .vscode packages docs/conf.py docs/requirements.txt` lists only `packages/kanban/src/kanbanPanel.ts` and `packages/kanban/webview/kanban.ts` (CSS strings in existing sources; the kanban bundle entry is unchanged); no manifest, command, setting, tool, package or tracked path is added, and the new test file is not git-ignored. | 24df1327 |
| Gate evidence | none | `npm run lint`, `npm run compile:packages`, `npx tsc -p packages/kanban/webview` exit 0; `kanban-layout-acceptance` and `manifest-invariant` suites pass (8 tests); strict Sphinx build exit 0; `vsce package --no-dependencies` for kanban passes (31 files); `check_contract_needs.py --base ef0dffc9` exits 0. | 24df1327 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Developer | `npm run lint`, `npm run build`, `npx tsc -p packages/kanban/webview`, full Vitest (122 files, 2103 passed, 3 skipped), strict Sphinx | pass | 24df1327 |
| Tester | `src/tests/kanban-layout-acceptance.test.ts` (5 tests: panel `#kanban-root` flex-column CSS, bundled webview standard/lanes/labels modes, filter re-render, no `calc(100% - 50px)`) + static walkthrough; `npm run lint` (0 warnings), `npm run build` (exit 0), `npx tsc -p packages/kanban/webview` (exit 0), `npx vitest run --testTimeout=60000` (123 files, 2108 passed, 3 skipped, 100.04s). Live EDH scrollbar check not run (no UI host in session). | pass | 2b0eef54 |
| Technical Writer | Swept `docs/user guides/`, `packages/kanban/README.md`, and `README.md` (grep `scroll\|viewport\|layout\|height\|horizontal\|calc(` + read `docs/user guides/kanban.md` and `packages/kanban/README.md`); verified `docs/userdocs/doc_kanban.rst` (`DOC_KANBAN` already includes `REQ_KAN_RENDERER`). No command, setting, tool, or user-visible workflow changed and no stale scrollbar/layout wording exists. | n/a — no guide/README edits needed | 24df1327 |
| Quality | `npm run lint`, `python scripts/check_contract_needs.py --contract docs/changes/kanban-pinned-horizontal-scrollbar.md --base ef0dffc9`, and fresh strict Sphinx HTML/per-ID build passed. Full Vitest evidence is from Tester; no product or test changes since that run. | pass | c91d0f55 |
| Quality | Headless Chromium walkthrough of the real bundled renderer and panel CSS with a six-column, 60-card fixture. Standard, field-lane and label-lane modes: the scroll area ended at the 357 px viewport bottom with zero outer overflow; horizontal scroll moved 80 px in all modes; vertical scroll moved 80 px within the column or lanes area as specified. | pass (partial: browser geometry; VS Code host and manual scrollbar interaction not run) | c91d0f55 |
| Quality | `python -m sphinx -q -W --keep-going -a -E -b html -D needs_build_json_per_id=1` from `docs` to a clean output directory. Both recorded Impact queries and their roots match all 31 changed/unchanged Needs, with no duplicates or omissions. MECE used same-document scope and Trace used both directions at depth 1 on those Needs and the two explicitly named manual entries (107 distinct objects across peer sets and neighborhoods). No structural findings or unresolved edges reported. No structured coverage data; the guide and lane journey have no same-document peers. The renderer owns sizing; lanes own grouping; opening and refresh reuse the renderer; board data and tool obligations stay unchanged. | pass — architecture scope; not evidence of live validation | da55ce21 |
| Project Manager | Zero overlap with K152+K155; squash-merge `feature/kanban-pinned-horizontal-scrollbar` into `development` (`4ffcfc7f`), `contract_stats.py` (`.syspilot/stats/kanban-pinned-horizontal-scrollbar-stat.md`), push `origin/development`, detach `Crew2` onto `development`, release locks | Pass | 4ffcfc7f |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 3 | — | Final approval | Quality | Proceed. Architecture completion and the corrected Impact inventory are verified; implementation, tests, and specifications are unchanged since the prior review. User Validation remains `n/a` as approved at release; no live VS Code host check was performed. | da55ce21 |