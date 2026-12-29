# Change Contract: actor-files-today-label-and-touch-icon

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-23<br>
**Assigned crew:** Crew2<br>
**Branch:** feature/actor-files-today-label-and-touch-icon<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-23T15:25Z | Project Manager | Architect@Crew2 | User approved `Intent & Release` (`checked @ 307a337a`) at `2026-12-23T15:25Z`, `Operation Mode: autonomous`, selecting the built-in `folder-library` Codicon (instead of a custom SVG) for `Today` and `Older`. Next: `Architecture & Specification` (then `Design Review`, `Infrastructure Impact`, `Implementation`, `User Documentation`, `Acceptance Testing`, Quality review). |
| 2026-12-23T16:50Z | Architect | Developer@Crew2 | Architecture & Specification `done @ 6031a7f4`; autonomous. Five Needs `approved`. Next: Design Review. |
| 2026-12-23T16:30Z | Developer@Crew2 | Architect@Crew2 | Design Review `done @ 99f2bcc9`: none — minimal edit to `actorRecentDay` and `actorRecentOlder` in `actorTreeProvider.ts` with built-in `folder-library` codicon. Next: Architect closes Design Review, then Admin Infrastructure Impact. |
| 2026-12-23T16:40Z | Architect | Admin@Crew2 | Design Review checked: no alternatives. Next: Infrastructure Impact. |
| 2026-12-23T16:40Z | Admin@Crew2 | Developer@Crew2 | Infrastructure Impact `done @ 5406e195`: verdict `none` (empty infra diff, existing tracked file, built-in codicon); baseline lint, compile, 4 suites (39 tests) pass. Next: Implementation. Pins: `actor-recent-files.test.ts` pins `Today · 1 file` and `calendar` on Today and Older; Today and the day rows inside Older share one `getTreeItem` branch, so split the icon by `isToday` and keep `calendar` on day, month and year rows. |
| 2026-12-23T16:34Z | Developer@Crew2 | Technical Writer@Crew2 | Implementation `done @ 84dd0caf`: `actorRecentDay` uses label `Today`, description `N file(s)`, tooltip `YYYY-MM-DD` and `folder-library` icon when `isToday` (keeping ISO label and `calendar` inside `Older`); `actorRecentOlder` uses `folder-library`; updated `actor-recent-files.test.ts` pins; set 5 Needs `implemented`. Next: User Documentation, then Acceptance Testing. |
| 2026-12-23T15:36Z | Technical Writer@Crew2 | Tester@Crew2 | User Documentation `done @ 3c4c9391`: updated `docs/user guides/core.md`, `docs/user guides/getting-started.md`, and `packages/core/README.md` for the `Today` label (`<n> file(s)`, ISO date tooltip), `folder-library` icon on `Today`/`Older`, and `calendar` icon on nested day/month/year rows (`DOC_CORE` and root `README.md` verified unchanged). Next: Acceptance Testing. |
| 2026-12-23T15:39Z | Tester@Crew2 | Quality@Crew2 | Acceptance Testing `done @ 60381830`: verified `Today` label/description/ISO tooltip and `folder-library` icon on `Today`/`Older` vs. `calendar` on nested day/month/year rows, added ISO label & unset-tooltip assertion on non-today day node in `actor-recent-files.test.ts`, confirmed 0 active stale `Today ·` hits, and passed lint (0 warnings), build (exit 0), and full Vitest (132/132 files, 2196 passed, 3 skipped). Next: Quality review. |
| 2026-12-23T15:43Z | Quality@Crew2 | Project Manager | Round 1: proceed to Integration & Closure. The provider no longer puts the ISO date in the Today label; its tooltip and both icon roles are verified at the tree item boundary. No live sidebar walkthrough was run. |
| 2026-12-23T15:44Z | Project Manager | — | `Integration & Closure` complete: squash-merged `feature/actor-files-today-label-and-touch-icon` (`7c00ba13`) into `development` (`964a141c`, branch retained), generated `.syspilot/stats/actor-files-today-label-and-touch-icon-stat.md`, pushed `development`, detached `Crew2` onto `development`, and released `development` and `Crew2`. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew2` | — | released |
| `development` | — | released |

## Intent

**User story:** As a user scanning an Actor's touched files in the narrow Actors sidebar, I want concise `Today` / `Older` labels without a truncated ISO date and a distinct `folder-library` Codicon so both rows stay readable and clearly distinguished from calendar dates.<br>
**Scope:** Concise `Today` node label (`Today`, description `N file(s)`, ISO date kept in tooltip) alongside `Older` (`N day(s)`), using the built-in VS Code `folder-library` Codicon for `Today` and `Older` in `packages/core`'s Actor touched-files tree.<br>
**Observable outcome:** In the Actors tree, today's node displays `Today` with `N file(s)` (full ISO date visible in tooltip, no sidebar truncation of `Today...`), `Older` displays `N day(s)`, and both rows use the built-in `folder-library` Codicon while nested date/month/year rows keep their `calendar` icon.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 307a337a |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 7331f9a4 |
| **Design Review** | Developer | Before implementing, at most three simpler alternatives (criterion: simplicity) are recorded in `### Design Review`, each with what it drops, or "none"; Architect decides each. | Architect | checked @ 716e2d0f |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 7331f9a4 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 7331f9a4 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ 7331f9a4 |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 7331f9a4 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 964a141c |

## Records

### Impact

Impact query: `get_need_links.py <id> --flat --depth 1 --direction both` on a fresh build for `REQ_ACTOR_RECENTFILES`, `SPEC_ACTOR_RECENTFILES`, `REQ_ACTOR_FILES_TREE`, `SPEC_ACTOR_FILES`; union of 20 IDs, all dispositioned below.

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `US_ACTOR_RECENTFILES`, `REQ_ACTOR_RECENTFILES`, `SPEC_ACTOR_RECENTFILES` | modified, `approved` | Today node: label `Today`, description `N file(s)`, ISO date in tooltip; `Today` and `Older` use `folder-library`; days, months and years keep `calendar` | 6031a7f4 |
| `REQ_ACTOR_FILES_TREE`, `SPEC_ACTOR_FILES` | modified, `approved` | Wording only: "date node" becomes `Today` node; child order unchanged | 6031a7f4 |
| `US_ACTOR_FILES_TREE`, `REQ_ACTOR_TREE`, `SPEC_ACTOR_TREE`, `REQ_ACTOR_AGENT_DISCOVERY`, `SPEC_ACTOR_AGENT_DISCOVERY`, `REQ_ACTOR_AUTOMATIONS`, `REQ_ACTOR_WHOAMI`, `SPEC_ACTOR_CONTEXTMENU` | unchanged | Order, context menus and other nodes do not change; `contextValue` of the Today node stays | 6031a7f4 |
| `REQ_COM_CLIENT`, `SPEC_COM_CLIENTMODULE`, `REQ_MSG_EDITORPLACEMENT`, `SPEC_MSG_EDITORPLACEMENT`, `SPEC_REC_BUTTON`, `SPEC_CFG_MANIFEST` | unchanged | Data source, editor placement and settings are untouched | 6031a7f4 |
| `DOC_CORE` | unchanged | Guide text says "calendar icon" and a dated node; Technical Writer updates it in User Documentation | 6031a7f4 |
| `packages/core/src/engine/actors/actorTreeProvider.ts` | to implement | Day node for today: label `Today`, tooltip ISO date, `folder-library`; Older icon `folder-library` | n/a |
| `src/tests/actor-recent-files.test.ts` (and `actor-tree` pins) | to update | Pins `Today · 1 file` and the `calendar` icon on Today and Older | n/a |
| `docs/user guides/core.md`, `packages/core/README.md` | to update | State the icon and the day label | n/a |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| Edit the K170 Needs in place, no new Need | Same nodes, only label, tooltip and icon change | 6031a7f4 |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| Built-in `folder-library` codicon for Today and Older (User choice), not a custom SVG | No asset, packaging or theme work | 6031a7f4 |
| Nested day, month and year rows keep `calendar` | They are dates; only the two group rows change | 6031a7f4 |
| Day nodes inside Older keep the ISO label | Only today is ambiguous with a truncated date; the tooltip of Today carries the date | 6031a7f4 |

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| none | — | accepted | No alternatives to decide. Developer rationale: Only two `getTreeItem` branches in `actorTreeProvider.ts` change (label, description, tooltip, built-in `folder-library` codicon); no simpler alternative exists. | n/a |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| `.github`, `.gitignore`, `scripts`, `test-environments`, `.vscode`, `docs/conf.py`, `docs/requirements.txt`, `packages` | none | `git diff dc92f669 HEAD --stat` over these paths is empty (specs and Contract only). The Change edits two `getTreeItem` branches in an existing tracked file and adds no path, package, manifest entry, setting or build step; `folder-library` is a built-in Codicon, so no asset or `.vscodeignore` change. `git grep` finds no use of the Today label or the icon in `scripts` or `test-environments`. | 3f648778 |
| Tests pinned on the old label and icon (Developer handoff) | change (Developer, Tester) | `actor-recent-files.test.ts` pins `Today · 1 file` (lines 104, 312) and the `calendar` icon on the Today and Older nodes (lines 108, 178). The Today node and the day nodes inside Older share one `getTreeItem` branch in `actorTreeProvider.ts` (the `isToday` flag), so split the icon by it: only the Today node and `Older` become `folder-library`; day (line 193), month (203) and year (271) rows keep `calendar`. The vscode mock `ThemeIcon` exposes `id`, no mock change needed. | 3f648778 |
| User docs wording | follow-up (Technical Writer) | `docs/user guides/core.md` line 51 and `packages/core/README.md` line 60 name a calendar icon and `Today · <n> file(s)`. | 3f648778 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Admin | `git diff dc92f669 HEAD --stat -- .github .gitignore scripts test-environments .vscode docs/conf.py docs/requirements.txt packages`; `git grep` for the label and icon pins | Empty diff; pins only in `actor-recent-files.test.ts` and the two user docs | 3f648778 |
| Admin | `npm run lint`; `npm run compile:packages`; `npx vitest run` on `actor-recent-files`, `kanban-actor-menu-when`, `manifest-invariant`, `ahp-interface-surface` (baseline before Implementation) | lint and compile exit 0; 4 files, 39 tests pass | 3f648778 |
| Admin | `python scripts/check_contract_needs.py --contract docs/changes/actor-files-today-label-and-touch-icon.md --base dc92f669` | Exit 1 only on AC-3 (`approved` Needs before Implementation), expected and not infrastructure | 3f648778 |
| Developer | `npx vitest run` on 4 suites (39 passed), `npm run lint`, `npm run build`, strict Sphinx, `check_contract_needs.py` | all pass; Needs gate exit 0 | 84dd0caf |
| Technical Writer | `git grep` for stale `Today ·`, `today (\`YYYY-MM-DD\`)`, and `with a calendar icon` across `docs/user guides/`, `docs/userdocs/`, `packages/`, `README.md`; `.\docs\build.ps1 -Clean`; strict Sphinx (`-W --keep-going -E`); `python scripts/check_contract_needs.py --contract docs/changes/actor-files-today-label-and-touch-icon.md` | 0 matches; `build.ps1` and strict Sphinx exit 0 (0 warnings, `doc_lacks_includes: passed`); Needs gate exit 0; `DOC_CORE` unchanged | 3c4c9391 |
| Tester | `git grep -n "Today ·" packages/ src/ docs/`; added ISO label & unset-tooltip assertion on non-today day node in `src/tests/actor-recent-files.test.ts`; ran `npm run lint && npm run build && npx vitest run src/tests --testTimeout=60000` | 0 stale active hits (only Contract/archived change records); lint 0 errors/0 warnings; build exit 0; Vitest 132/132 files, 2196 passed, 3 skipped (94.69s). Live EDH sidebar rendering check not run (autonomous mode, no UI host). | 60381830 |
| Quality@Crew2 | Fresh strict Sphinx; four declared Impact queries; MECE `same-document` and Trace `both`, depth 1, across all 20 Needs; committed Needs gate; `npx --no-install vitest run src/tests/actor-recent-files.test.ts`; checked VS Code 1.144.0 Codicon registration | Passed: all 20 Impact results dispositioned, no structural findings (`DOC_CORE` has no same-document peers), and 17 focused tests. The changed story, requirement, spec and guides agree with the provider. VS Code 1.144.0 registers `folder-library`; this and the tree-item assertions do not measure sidebar rendering. Only the Contract changed after the recorded full suite. | 7331f9a4 |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | — | Final approval | Quality@Crew2 | Proceed to Integration & Closure. `Today` keeps the full date in its tooltip rather than in the row; `Today` and `Older` use `folder-library`, and nested dates keep `calendar`. Grouping, history and public API are unchanged. Live EDH appearance and truncation were not measured; the recorded User Validation disposition is preserved. | 7331f9a4 |
