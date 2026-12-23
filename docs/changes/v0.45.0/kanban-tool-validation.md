# Change Contract: kanban-tool-validation

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-12-20<br>
**Assigned crew:** Crew2<br>
**Branch:** feature/kanban-tool-validation<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-20 12:08 | Project Manager | Architect | User approved Intent & Release (unattended, User Validation n/a) at 2026-12-20 12:08; handing over for Architecture & Specification (K118: upfront parameter validation, schema guard with rollback, example calls). |
| 2026-12-20 12:15 | Architect | Admin | Specification done @ cc781078 (two new Need pairs, US_KAN_TOOLS AC-11..13); Infrastructure Impact next. |
| 2026-12-20 12:40 | Admin | Developer | Infrastructure Impact done at 4c95492e: no infrastructure change; append one example (≤ 400 characters) to each of the five mutating `modelDescription`s in `packages/kanban/package.json`; no new tool, skill, setting or CI step. |
| 2026-12-20 12:30 | Developer | Technical Writer | Implementation done @ bd1f0acd: `toolInput.ts` + `guardedWrite`, five examples, Needs `implemented`; User Documentation next (guide text on tool errors, see Impact). |
| 2026-12-20 12:27 | Technical Writer | Tester | User Documentation done at f7345a71 (`docs/user guides/kanban.md`, `packages/kanban/README.md`, `docs/userdocs/doc_kanban.rst`); root `README.md` reviewed (unchanged); Acceptance Testing next. |
| 2026-12-20 13:00 | Tester | Developer | Acceptance Testing blocked at fed0f64c: finding 1 (inherited Object property names such as `constructor` pass the unknown-parameter check); fix it and convert the 5 `it.fails` in `src/tests/kanban-tool-validation-acceptance.test.ts` to `it`. |
| 2026-12-20 12:45 | Tester | Quality | Acceptance Testing done at 6ce5dffc: finding 1 verified fixed (5 `it.fails` now `it`, full gate and lint pass); Quality review next. |
| 2026-12-20 12:45 | Developer | Tester | Finding 1 fixed @ db9a6d46 (`Object.hasOwn` own-key check; 5 `it.fails` now `it`); lint, build and kanban suites pass; re-run Acceptance Testing. |
| 2026-12-20 12:46 | Quality | Project Manager | Round 1 `proceed` (`USER REVIEW REQUIRED`, `unattended` mode, `User Validation: n/a`): all Quality-owned Goals checked (`Architecture & Specification`, `Infrastructure Impact`, `Implementation`, `User Documentation`, `Acceptance Testing`); MECE/Trace clean, strict Sphinx 0, lint 0, targeted tests 179/179, `kanban.vsix` verified, `check_contract_needs.py` exit 0. Handing over for Integration & Closure. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew2 | Project Manager | released |
| `development` | Project Manager | released |

## Intent

**User story:** As a Jarvis/Pantheon actor managing Kanban boards via `jarvis_kanban_*` tools, I want strict upfront parameter validation, schema verification before/after write with rollback so `kanban.yaml` can never be corrupted, and concise example calls in the tool descriptions (K118), so bad tool arguments fail cleanly with actionable messages instead of corrupting boards or leaking internal JS errors.<br>
**Scope:** Included (K118): `packages/kanban` (upfront validation rejecting missing/wrong/unknown parameters on `jarvis_updateKanbanFields`, `jarvis_updateKanbanItem`, and related mutating `jarvis_kanban_*` tools before touching disk; validate resulting board against the Kanban schema before committing write, rolling back / leaving original file intact on failure; concise example calls in `jarvis_kanban_*` tool descriptions in `packages/kanban/package.json` / `extension.ts`); matching specifications (`docs/`), user documentation if affected, and unit/adversarial tests. Excluded: Kanban Agents-Window viewer (K107 — runs after K118), and changing `packages/pim*` (K146 running in parallel on Crew1).<br>
**Observable outcome:** Calling `jarvis_updateKanbanFields` or `jarvis_updateKanbanItem` with missing/wrong/unknown parameters returns a clear validation error without modifying `kanban.yaml`; schema validation guards writes with rollback on failure; tool descriptions include concise example calls; strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `npm run build`, `scripts/check_contract_needs.py` (exit 0 with `User Validation: n/a`), VSIX build, and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 77536a40 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ cc781078 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 4c95492e |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ db9a6d46 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ f7345a71 |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 6ce5dffc |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ fa5c2b44 |

## Records

### Impact

Impact query: `get_need_links.py` on `US_KAN_TOOLS`, `REQ_KAN_WRITEVALID`, `REQ_KAN_FIELDS`, `REQ_KAN_UPDATE`, `REQ_KAN_ATOMICWRITE`; depth 2; direction both.

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `US_KAN_TOOLS` | amended (AC-11..13, status `approved`) | Refusal names the parameter, a refused change leaves the board intact, each tool shows an example. | cc781078 |
| `REQ_KAN_INPUTVALID`, `SPEC_KAN_INPUTVALID` | added | Upfront input check for the five mutating tools (`packages/kanban/src/toolInput.ts`), examples in `modelDescription`. | cc781078 |
| `REQ_KAN_SCHEMAGUARD`, `SPEC_KAN_SCHEMAGUARD` | added | Schema and semantic check of the changed board before `writeFileAtomic`; refusal writes nothing. | cc781078 |
| `REQ_KAN_WRITEVALID`, `SPEC_KAN_WRITEVALID`, `REQ_KAN_UPDATE`, `SPEC_KAN_UPDATE`, `REQ_KAN_ADD`, `SPEC_KAN_ADD`, `REQ_KAN_FIELDS`, `SPEC_KAN_FIELDS`, `REQ_KAN_ATOMICWRITE`, `SPEC_KAN_ATOMICWRITE` | reviewed, unchanged | Their rules stay valid; the new Needs link to them and run before (input check) or after (guard) their rules. | cc781078 |
| `REQ_KAN_*`, `SPEC_KAN_*`, `US_KAN_*` (all other) | unaffected | Read tools, renderer, discovery, skill, text field and module Needs do not change. | cc781078 |
| `AC_KAN_MGMT_WRITE_JOURNEY`, `AC_KAN_UPDATE_VALID_JOURNEY` | unaffected | Valid calls behave as before; Tester adds the refusal walkthroughs. | cc781078 |
| `AC_KAN_*` (all other), `AC_ACTOR_*` | unaffected | Not touched by write-input validation. | cc781078 |
| `MOD_KANBAN`, `DOC_KANBAN`, `DOC_CORE` | unaffected / Technical Writer to review | Guide text on tool errors may need one sentence; Technical Writer decides. | cc781078 |
| `REQ_ACTOR_*`, `SPEC_ACTOR_*`, `US_ACTOR_*`, `US_MOD_SKILL_PROVISION`, `REQ_ENG_TOOLREF`, `ROOT_JARVIS` | unaffected | Reached only through owner resolution and tool references, which do not change. | cc781078 |
| `packages/kanban/src/extension.ts`, new `toolInput.ts`, `packages/kanban/package.json` | outside script reach | Developer: call `validateToolInput` first in each mutating handler, add `guardedWrite`, append examples to five `modelDescription`s. | cc781078 |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| Input check is a separate pure module, run before owner resolution. | Refuses without disk access, testable without `vscode`. | cc781078 |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| The guard validates the in-memory `Document` before the write, so no rollback exists. | The file is untouched on refusal; this is safer than write-then-restore. | cc781078 |
| Only findings new compared with the board before the change block the write. | A board with an existing error stays maintainable, including the repair. | cc781078 |
| Operands unused by the chosen `operation` are not rejected. | Keeps `SPEC_KAN_FIELDS` per-operation rules the single authority; avoids a behavior change. | cc781078 |
| `modelDescription` limit of 400 characters; one example each. `USER REVIEW REQUIRED`. | Longest present is 269; the limit is a design choice. | cc781078 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| CI, `.github`, `.gitignore`, `scripts`, `.vscode`, `test-environments`, `docs/conf.py`, `docs/requirements.txt`, package list | none | `git diff 056967c9 HEAD --stat -- .github .gitignore scripts test-environments .vscode packages docs/conf.py docs/requirements.txt` is empty; new `packages/kanban/src/toolInput.ts` is not matched by `git check-ignore`; `packages/kanban` is an existing bundled package. | af78327b |
| `packages/kanban/package.json` tool manifest | Developer appends one example (≤ 400 characters) to each of the five mutating `modelDescription`s | The manifest is static; `manifest-invariant` guards names and schema. No new tool, setting, skill or workflow step. | af78327b |
| Baseline evidence | pass | `npm run lint` and `npm run compile:packages` exit 0; 10 Vitest suites (178 passed, 3 skipped) incl. `manifest-invariant`, `ahp-interface-surface`, `docs-workflow`, `kanban-write-handlers`, `tool-reference-namespace`; strict `python -m sphinx -b html docs <tmp> -W --keep-going -E` exit 0; `vsce package --no-dependencies` for `kanban` passes (23 files). | af78327b |
| `scripts/check_contract_needs.py` | expected findings only | Only AC-3 (`approved` Needs before Implementation); not infrastructure. | af78327b |
| Contract file | table header repaired | The Infrastructure & Tooling separator row had three instead of four columns; fixed. | af78327b |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Developer | `npm run lint` (0 warnings), `npm run build`, strict Sphinx `-W --keep-going -E`, full Vitest (116 files, 1979 passed, 3 skipped), `scripts/check_contract_needs.py` | pass | bd1f0acd |
| Technical Writer | `.\docs\build.ps1 -Clean`; strict `python -m sphinx -b html docs <tmp> -W --keep-going -E`; reviewed root `README.md` (no stale Kanban tool wording); added `REQ_KAN_INPUTVALID`, `REQ_KAN_SCHEMAGUARD` to `DOC_KANBAN` | pass: both Sphinx builds exit 0 (0 schema warnings, `doc_lacks_includes: passed`) | f7345a71 |
| Tester | `npx vitest run src/tests --testTimeout=60000` (117 files; new `src/tests/kanban-tool-validation-acceptance.test.ts`: 86 tests over the helper, manifest parity and examples, all five handlers and the board guard) | pass: 2060 passed, 5 expected fail (finding 1), 3 skipped | fed0f64c |
| Tester | `npm run lint`; strict `python -m sphinx -b html docs <tmp> -W --keep-going -E` with the new journey `docs/acceptance/ac_kanban_tool_validation.rst` | exit 0 | fed0f64c |
| Tester | Re-run after the fix: `npx vitest run src/tests --testTimeout=60000` and `npm run lint` | pass: 117 files, 2065 passed, 3 skipped, no expected fail; lint exit 0 | 6ce5dffc |
| Quality | Full independent review of `77536a40^..5a83898d`: MECE (`same-document` on `US_KAN_TOOLS`, `REQ_KAN_INPUTVALID`, `REQ_KAN_SCHEMAGUARD`, `SPEC_KAN_INPUTVALID`, `SPEC_KAN_SCHEMAGUARD`; `all-type` on `DOC_KANBAN` [8 peers] and `docs/acceptance/ac_kanban_tool_validation.rst` [63 peers]) and Trace (`--direction both --depth 1` on 7 impacted Needs, 75 edges); strict Sphinx (`-W --keep-going -E`), `npm run lint` (0), `npm run compile:packages`, targeted Vitest (5 suites, 179 passed, 1 skipped), `kanban.vsix` packaging & archive inspection (25 files), and `scripts/check_contract_needs.py --base 77536a40^` | full (pass): MECE 0 structural findings, Trace 0 unresolved targets, semantic review clean, Sphinx/lint/compile/tests/VSIX pass, `check_contract_needs.py` exit 0 | 5a83898d |
| Project Manager | `check_contract_needs.py` (exit 0 with `User Validation: n/a`), squash-merge `feature/kanban-tool-validation` into `development` (`fa5c2b44`), `contract_stats.py` (`.syspilot/stats/kanban-tool-validation-stat.md`), push `origin/development`, detach `Crew2` onto `development`, release locks | Pass | fa5c2b44 |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | low | Implementation | Developer | `jarvis_addKanbanItem` unknown parameters stay with the handler (rule 6, names the board's declared fields) instead of the generic helper message, keeping T-5b/T-5c wording; the helper reports a mixed `changes` array as `got array`. Architect may align SPEC_KAN_INPUTVALID step 3 for add. | bd1f0acd |
| 1 | low | Implementation | Developer | `validateToolInput` tests keys with `in` on a plain object, so a top-level key named like an inherited property (`constructor`, `toString`, `hasOwnProperty`, `valueOf`, `__proto__` from parsed JSON) is accepted instead of `Unknown parameter` (SPEC_KAN_INPUTVALID step 3, AC-3 "any undeclared key"). Use `Object.hasOwn` / own-key check. Pinned by 5 `it.fails` in `src/tests/kanban-tool-validation-acceptance.test.ts`. | fed0f64c |
| 1 | info | Acceptance Testing | Tester | Observed: finding 1 of the Developer (add handler answers an unknown top-level key itself, helper returns undefined) is accepted behavior in the tests (key named, nothing written); SPEC_KAN_INPUTVALID step 3 and AC-3 still say the helper answers it, Architect to align. The guard is reached only by values the handler checks do not catch (`name`/`notes` as arrays, empty name, bad `fieldType`); all were refused byte-identically. Writes still convert line endings to LF (existing behavior, not part of K118). | fed0f64c |
| 1 | approval | Quality | Quality | `proceed` (`USER REVIEW REQUIRED`, `unattended` mode, `User Validation: n/a`): all Quality-owned Goals checked (`cc781078`, `4c95492e`, `db9a6d46`, `f7345a71`, `6ce5dffc`). User review items from DDRs/residuals: `modelDescription` 400-character limit with one example each, `SPEC_KAN_SCHEMAGUARD` residual (external edits / rules outside schema+semantic validator). Minor non-blocking alignment note: `jarvis_addKanbanItem` delegates unknown top-level keys to its handler to preserve T-5b/T-5c board-field hints (`SPEC_KAN_INPUTVALID` step 3 may note this exception when next touched). | 5a83898d |
