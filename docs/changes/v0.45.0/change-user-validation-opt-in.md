# Change Contract: change-user-validation-opt-in

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-12-20<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/change-user-validation-opt-in<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-20 11:44 | Project Manager | Architect | User approved Intent & Release (unattended) at 2026-12-20 11:44; handing over for Architecture & Specification (K141: opt-in User Validation default n/a in change.md + REQ/SPEC_REL_NEEDSCHECK + check_contract_needs.py). |
| 2026-12-20 11:48 | Architect | Admin | Architecture & Specification done: specs f5d1e9b3, records 3e314833. Please do Infrastructure impact. Developer applies change.md template default and the script per DDRs. |
| 2026-12-20 11:50 | Admin | Developer | Infrastructure none (empty diff; docs and scripts only, no workflow runs the script); change.md default is a deliberate delta from adopted upstream v0.13.0 (no suite pins the row; only existence is pinned); script tests (29), 10 related suites (143 tests) and lint green; role card gives Quality no n/a case, Contract Handling allows reasoned n/a. |
| 2026-12-20 11:52 | Developer | Technical Writer | Implementation done @ 403a6941: `docs/Jarvis Contracts/change.md` defaults `User Validation` to `n/a (not requested; validated before Release)`; `scripts/check_contract_needs.py` implements AC-11 waiver (whole-cell case-insensitive `n/a` or `n/a (<text>)` skips AC-4/AC-6 only); unit and adversarial tests updated (33/33 OK), 5 related Vitest suites (39/39), lint (0 warnings), and `check_contract_needs.py` (exit 0) green. `Project Manager.md` role card left untouched. Next: User Documentation. |
| 2026-12-20 11:52 | Technical Writer | Tester | User Documentation n/a: searched README.md, CONTRIBUTING.md, docs/user guides and packages/*/README.md for `User Validation`, `check_contract_needs` and `Contract`; only CONTRIBUTING.md links change.md. Next: Acceptance Testing. |
| 2026-12-20 11:58 | Tester | Developer | Acceptance Testing found one Minor defect, Implementation reopened: T1-1 the waiver regex accepts malformed cells with stray parentheses (`n/a ())`, `n/a (()`). Everything else passes (33 tests, lint, full suite 1955). Next: fix and regression cases, then back to Tester. |
| 2026-12-20 11:57 | Developer | Tester | Fixed T1-1 @ 7b1967ef: tightened waiver regex to `n/a(?:\s*\([^()]*[^()\s][^()]*\))?` and added the four malformed cells (`n/a ())`, `n/a (()`, `n/a ( ))`, `n/a (x))`) to `test_check_contract_needs_adversarial.py`. 33/33 script tests OK. Back to Tester for re-test. |
| 2026-12-20 12:03 | Tester | Quality | Acceptance Testing done @ 2b295e00: T1-1 re-tested and fixed (all four malformed cells and `n/a (a(b))` no longer waive; valid cells still waive); 33 script tests, needs check exit 0, lint clean. Next: Quality Review. |
| 2026-12-20 12:04 | Quality | Project Manager | Quality Review done @ 654c4072: proceed (unattended; `User Validation` `n/a`). MECE/Trace (`REQ_REL_NEEDSCHECK`, `SPEC_REL_NEEDSCHECK`), 33/33 script tests, 39/39 Vitest tests, lint (0 warnings), and `check_contract_needs.py` (exit 0) pass. Next: Integration & Closure. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew1 | Project Manager | released |
| `development` | Project Manager | released |

## Intent

**User story:** As the Jarvis team running frequent Changes under one `change.md` template, I want `User Validation` to be opt-in (default `n/a` at `Intent & Release`, switchable to `open` for UI/UX/breaking Changes) and `scripts/check_contract_needs.py` to accept an explicit `n/a` on `User Validation` without requiring a `User`-owned `accepted` Verification row for changed `US_*` Needs (K141), so low-risk Changes flow straight through Quality `proceed` while validation before Release remains preserved.<br>
**Scope:** Included (K141): `docs/Jarvis Contracts/change.md` (single template — default `User Validation` status `n/a (not requested; validated before Release)`, switchable to `open` when needed); `docs/requirements/req_rel.rst` & `docs/design/spec_rel.rst` (`REQ_REL_NEEDSCHECK` / `SPEC_REL_NEEDSCHECK`: explicit `n/a` on `User Validation` waives the mandatory `User`-owned `accepted` row for changed `US_*` Needs, while `open` or invalid statuses still fail); `scripts/check_contract_needs.py` + `scripts/test_check_contract_needs*.py` (implement & test the rule, including adversarial edge cases). Excluded: creating a second Change Contract type, removing pre-Release validation, proposing this upstream to Syspilot (local Jarvis trial first), and extension runtime code under `packages/*`.<br>
**Observable outcome:** `docs/Jarvis Contracts/change.md` defaults `User Validation` to `n/a`; `scripts/check_contract_needs.py` exits 0 when `User Validation` is explicitly `n/a` even with changed `US_*` Needs (and still exits 1 when `User Validation` is `open`, `rejected`, or invalid, or when an `AC_*` rule is violated); strict Sphinx build, `npm run lint` (0 errors, 0 warnings), and `python -m unittest discover -s scripts -p "test_check_contract_needs*.py"` pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ b0206567 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 3e314833 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 33b67767 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 7b1967ef |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | n/a: no user-facing guide, README or CONTRIBUTING text names User Validation or the Needs check; CONTRIBUTING.md links change.md for the schema only |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 2b295e00 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; local Jarvis trial of K141) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 9a6ce983 |

## Records

### Impact

Impact query: `get_need_links.py <ID> --direction both --depth 2 --flat --no-build` from `REQ_REL_NEEDSCHECK` and `SPEC_REL_NEEDSCHECK`; union = 9 IDs.

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_REL_NEEDSCHECK` | modified (stays `implemented`) | New AC-11 (explicit `n/a` waives the User Validation goal); AC-4, AC-6, AC-7 reference it. | f5d1e9b3 |
| `SPEC_REL_NEEDSCHECK` | modified (stays `implemented`) | Step 4 waiver parse, step 5 skip rule, new AC-5, AC-4 covers AC-3 to AC-11. | f5d1e9b3 |
| `US_REL_GITWORKFLOW` | no change | Outcome-level story ("validated change"); the waiver is a mechanism detail of the requirement. | - |
| `MOD_DEV`, `REQ_REL_AGENTPOLICY`, `REQ_REL_BRANCHNAMING`, `REQ_REL_BRANCHRETENTION`, `REQ_REL_NOHOTFIX`, `US_DEV_CONVENTIONS` | no change | Reported by the query; unrelated to the User Validation rule. | - |
| `docs/Jarvis Contracts/change.md` (template: `User Validation` default `n/a (not requested; validated before Release)`, switch to `open` for UI/UX/breaking Changes) | open | Outside the script; Developer applies the template change per DDR 1. | - |
| `scripts/check_contract_needs.py`, `scripts/test_check_contract_needs*.py` | open | Outside the script; Developer implements AC-11 and tests AC-5 of the spec, including the adversarial cases. | - |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| Template default of `User Validation` is `n/a (not requested; validated before Release)`; the PM sets `open` at Intent & Release for UI/UX/breaking Changes. | One template, no second Contract type; pre-Release validation stays with the PM/User. | f5d1e9b3 |
| The waiver is the whole status cell `n/a` or `n/a (<text>)`, case-insensitive; the reason is optional for the script. | A prefix match would let `n/a later` or `open / n/a` waive by accident; reason quality is a review matter (Contract Handling: reasoned `n/a`). | f5d1e9b3 |
| Waiver skips AC-4 and AC-6 only, even when a User row exists; AC-3, AC-5 and AC-9 still apply. | A deliberate waiver beats a stale row; status, execution and Need-ID integrity are not validation. | f5d1e9b3 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| Build, packaging, workflows, `.gitignore`, `.vscode`, test environments, `packages/*` | No change. | `git diff 9022c475 HEAD --stat -- .github .gitignore packages scripts .vscode test-environments package.json package-lock.json` is empty; the Change touches `docs/` and `scripts/` only. No workflow, packaging or extension build step references `check_contract_needs.py` (`git grep` finds only `docs/design/spec_rel.rst`, old release notes and `scripts/`). | 33b67767 |
| Template `docs/Jarvis Contracts/change.md` | Developer edit; records a deliberate Jarvis delta from the adopted upstream v0.13.0 template. | The Goals row (line 62) is `open` today. Only `src/tests/legacy-change-generator-retired.test.ts:24` pins the file (existence); no suite or script pins the row text. The next upstream baseline diff of `change.md` must expect this delta (K141, local trial first; upstream-first rule from the v0.13.0 migration). | 33b67767 |
| `scripts/check_contract_needs.py`, `scripts/test_check_contract_needs.py`, `scripts/test_check_contract_needs_adversarial.py` | Developer edit, not infrastructure. | Baseline `python -m unittest discover -s scripts -p "test_check_contract_needs*.py"` passes (29 tests). The script is run by hand and named in Contracts only; no workflow runs it. | 33b67767 |
| `docs/Jarvis Actors/Project Manager.md`, `syspilot.contract-statistics` | No change needed; observation for Developer/PM. | The role card gives Quality ownership of `User Validation` in a Change without an `n/a` case; Contract Handling already allows a reasoned `n/a`. The statistics script gates only on `Intent & Release` / `Release start` with `User` as checker (`contract_stats.py`), so an `n/a` User Validation does not affect it. | 33b67767 |
| `src/tests/__mocks__/vscode.ts`, lint | No change needed. | `npm run lint` (`--max-warnings=0`) is clean at the spec base. | 33b67767 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `sphinx-build -b html docs docs\_build\html -W --keep-going -E -q` and 3 spec vitest files (24 tests) | passed | f5d1e9b3 |
| Admin | `git diff 9022c475 HEAD --stat -- .github .gitignore packages scripts .vscode test-environments package.json package-lock.json`; `python -m unittest discover -s scripts -p "test_check_contract_needs*.py"`; `npx vitest run --testTimeout=60000 docs-workflow legacy-change-generator-retired release-notes release-channel release-oidc-publishing acceptance-criteria-format user-story-personas-and-acs settle-draft-specifications`; `npm run lint`; `python scripts/check_contract_needs.py --contract docs/changes/change-user-validation-opt-in.md --base <merge-base>` | Diff empty; 29 script tests OK; 10 files, 143 tests passed; lint clean; needs check exit 0. | 33b67767 |
| Developer | `python -m unittest discover -s scripts -p "test_check_contract_needs*.py"`; `npx vitest run --testTimeout=60000 docs-workflow legacy-change-generator-retired acceptance-criteria-format user-story-personas-and-acs settle-draft-specifications`; `npm run lint`; `python scripts/check_contract_needs.py --contract docs/changes/change-user-validation-opt-in.md --base <merge-base>` | 33/33 script tests OK; 5 Vitest files (39 tests) passed; lint clean (0 warnings); needs check exit 0. `Project Manager.md` left untouched. | 403a6941 |
| Technical Writer | grep of README.md, CONTRIBUTING.md, docs/user guides, packages/*/README.md for `User Validation`, `check_contract_needs`, `Contract` | No affected user-facing text; Goal n/a. | 6c95ef14 |
| Tester | `python -m unittest discover -s scripts -p "test_check_contract_needs*.py"`; adversarial probe of the waiver regex on 18 `User Validation` cells; `python scripts/check_contract_needs.py --contract docs/changes/change-user-validation-opt-in.md --base development`; `npm run lint`; `npx vitest run --testTimeout=60000 --maxWorkers=2` | 33 tests OK; script exit 0; lint clean; full suite 115 files, 1955 passed, 3 skipped. Waived: `n/a`, `N/A`, `n/a (reason)`, `n/a(reason)`, `n/a (x; y)`; not waived: `open`, `rejected`, empty, `n/a later`, `open / n/a`, `n/a (x) y`, `**n/a**`, `n/aa`, `n/a ()`, nested parentheses. Defect: unbalanced parentheses with a stray `)` or `(` waive (`n/a ())`, `n/a (()`, `n/a ( ))`, `n/a (x))`) because `\S` in the pattern also matches a parenthesis (finding T1-1). Not verified: a real Change run end to end with the new default. | 1dcc3cd7 |

| Tester (re-test) | Regex probe of 11 cells with the fixed pattern; `python -m unittest discover -s scripts -p "test_check_contract_needs*.py"`; `python scripts/check_contract_needs.py --contract docs/changes/change-user-validation-opt-in.md --base development`; `npm run lint` | `n/a ())`, `n/a (()`, `n/a ( ))`, `n/a (x))`, `n/a ()`, `n/a (x) y`, `n/a (a(b))` not waived; `n/a`, `n/a (reason)`, `n/a(r)`, `n/a (x; y)` waived; 33 tests OK; script exit 0; lint clean. Full suite not re-run (the fix touches only the script and its Python tests; first-round full suite 1955 passed, 3 skipped). | 2b295e00 |
| Quality | MECE (`same-document`) & Trace (`both`, depth 2) on `REQ_REL_NEEDSCHECK` & `SPEC_REL_NEEDSCHECK`; branch diff review (`development..654c4072`); `python -m unittest discover -s scripts -p "test_check_contract_needs*.py"`; `npx vitest run docs-workflow legacy-change-generator-retired acceptance-criteria-format user-story-personas-and-acs settle-draft-specifications`; `npm run lint`; `python scripts/check_contract_needs.py --contract docs/changes/change-user-validation-opt-in.md --base development` | 0 MECE findings, 0 Trace findings, 0 unresolved targets, semantic review consistent (limits: `semantic-content-review-required`, `structured-coverage-data-unavailable` on MECE); 33 script tests OK; 5 Vitest files, 39 passed; lint clean (0 warnings); Needs check exit 0. Partial: end-to-end real Change run with the new default not run. | 654c4072 |
| Project Manager | `check_contract_needs.py` (exit 0), squash-merge `feature/change-user-validation-opt-in` into `development` (`9a6ce983`), `contract_stats.py` (`.syspilot/stats/change-user-validation-opt-in-stat.md`), push `origin/development`, detach `Crew1` onto `development`, release locks | Pass | 9a6ce983 |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| T1 | Minor | Implementation | Developer | T1-1: `waived` in `scripts/check_contract_needs.py` (`n/a(?:\s*\([^()]*\S[^()]*\))?`) accepts malformed cells `n/a ())`, `n/a (()`, `n/a ( ))`, `n/a (x))`, because `\S` can match `(` or `)`; DDR 2 says a near-miss must not waive. Fix: make the reason class exclude parentheses, e.g. `\((?=[^()]*[^()\s])[^()]*\)`, and add these four cells to the adversarial test as not waived. | 1dcc3cd7 |
| T1 | Fixed | Implementation | Developer | Fixed T1-1: regex tightened to `n/a(?:\s*\([^()]*[^()\s][^()]*\))?`; added the four malformed cells to `test_check_contract_needs_adversarial.py`; 33/33 script tests OK. | 7b1967ef |
| 1 | — | All active | Quality | **proceed** (unattended; `User Validation` `n/a` per local Jarvis trial of K141). | 654c4072 |