# Change Contract: converge-check-contract-needs

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-25<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/converge-check-contract-needs<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-25T20:42Z | Project Manager | Architect@Crew1 | User approved `Intent & Release` (`checked @ 8cc33e1e`) at `2026-12-25T20:42Z`, `Operation Mode: autonomous`. Next: `Architecture & Specification` (note: `ack-wakeup-cost` trial on `Crew1` is at 4/5 — this is Change 5/5). |
| 2026-12-25T20:46Z | Architect@Crew1 | Developer@Crew1 | `Architecture & Specification` `done @ a2df7bfb` (strict Sphinx `-W` exit 0, Vitest 2/2 files 17/17 passed). Next: `Design Review` (propose up to 3 simpler alternatives or `"none"`, then hand back to `Architect@Crew1`). |
| 2026-12-25T20:48Z | Developer@Crew1 | Architect@Crew1 | `Design Review` `done @ ba217ab6` (2 alternatives; the shared check exits 0 on this branch). Next: decide them in `### Design Review`, then hand on. |
| 2026-12-25T20:51Z | Architect@Crew1 | Admin@Crew1 | `Design Review` `checked @ ba217ab6` (both suggestions accepted; specs streamlined and clean-tree + `merge-base` gate applied at `0198bb0b`). Next: `Infrastructure Impact`. |
| 2026-12-25T20:54Z | Admin@Crew1 | Developer@Crew1 | `Infrastructure Impact` `done @ 6c8e8482` (no infra change; zero active callers, shared script CLI verified, strict Sphinx exit 0; flagged unrelated branch commit `8d4d3824`). Next: `Implementation`. |
| 2026-12-25T20:59Z | Developer@Crew1 | Technical Writer@Crew1 | `Implementation` `done @ ff4d33e0` (retired script and both test files deleted; the specified gate exits 0). Stray `8d4d3824` holds only a template `@Jarvis` actor (no mail or personal data, not pushed): Project Manager decides before squash. Next: `User Documentation`. |
| 2026-12-25T21:05Z | Technical Writer@Crew1 | Quality@Crew1 | `User Documentation` `n/a` (searched `check_contract_needs`, `needs-check`, `needs check` in README, CONTRIBUTING, user guides, package READMEs: no hits; internal release gate). Next: review and `Acceptance Testing`. |
| 2026-12-25T21:00Z | Quality@Crew1 | Project Manager@ | Review round 1: Q1 Major blocks approval because unrelated commit `8d4d3824` is in the feature ancestry and would enter a normal squash. Architecture and Infrastructure checked; shared Syspilot v0.14.0 artifact and clean-tag QA verified. Next: decide Q1 scope, then route the correction for renewed Quality review. |
| 2026-12-25T21:06Z | Project Manager | Developer@Crew1 | Q1 decided: **remove** the three unrelated `testdata/.jarvis/actors/Jarvis/*` files from `8d4d3824` (out of scope, same as K162 Q4 — do NOT widen Intent; a removal commit is fine so cited SHAs stay intact). Next: remove those 3 files, mark Q1 resolved @ `<sha>`, set `Implementation` `done @ <sha>`, and hand off to `Tester@Crew1` for `Acceptance Testing` (then `Quality@Crew1` round 2). |
| 2026-12-25T21:10Z | Developer@Crew1 | Tester@Crew1 | Q1 `resolved @ 745c826b`; `Implementation` `done @ 745c826b`. The three files stay untracked on the Crew1 disk (the User's test actor), so the gate's clean-tree precondition fails in this worktree: run it in a clean detached worktree of the branch head with `--contract`, or move the files aside first (Project Manager, at integration). Next: `Acceptance Testing`, then `Quality@Crew1` round 2. |
| 2026-12-25T21:22Z | Tester@Crew1 | Quality@Crew1 | `Acceptance Testing` `done @ 745c826b` (retired files absent, zero callers, strict Sphinx exit 0, lint exit 0, 10/10 waiver & exit-code adversarial probes passed, clean-tree precondition verified, clean detached worktree gate exit 0, full Vitest 135/135 files 2274 passed / 3 skipped; `ack-wakeup-cost` trial silent ACK 5/5 done). Next: `Quality@Crew1` round 2. |
| 2026-12-25T21:22Z | Quality@Crew1 | Project Manager@ | Review round 2: `proceed @ 745c826b`; Q1 is resolved, corrected scope contains only the Contract, two Need files, and three retired scripts, and Acceptance Testing passed. All Quality-owned Goals are checked or reasoned `n/a`. Next: Integration & Closure. |
| 2026-12-25T21:27Z | Project Manager | — | `Integration & Closure` complete: squash-merged `feature/converge-check-contract-needs` (`25a61f96`) into `development` (`d7af0189`, branch retained, zero stray `testdata/` files), generated `.syspilot/stats/converge-check-contract-needs-stat.md`, pushed `development`, detached `Crew1` onto `development`, and released `development` and `Crew1`. (`ack-wakeup-cost` trial on `Crew1` reached **5/5 Changes** — handed off to `Research@Lab` for measurement & verdict!) |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew1` | — | released |
| `development` | — | released |

## Intent

**Intent:** Eliminate the duplicate Needs-check oracle by converging Jarvis's `scripts/check_contract_needs.py` (and `REQ_REL_NEEDSCHECK` / `SPEC_REL_NEEDSCHECK`) onto the shared `syspilot.needs-check` skill script (`actor-context/jarvis/skills/syspilot.needs-check/scripts/check_contract_needs.py`, updated in `syspilot` `v0.14.0`).<br>
**Oracle:** One single Needs-check oracle governs Jarvis (no duplicated script logic to keep in sync), dependent specs/tests/CI references are aligned with `syspilot.needs-check` (including its `n/a (<reason>)` waiver behavior), and all affected test suites and strict Sphinx checks pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 8cc33e1e |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 0198bb0b |
| **Design Review** | Developer | One round before `Implementation` (independent of `Infrastructure Impact`, sequential under single-writer `Current responsibility`): `### Design Review` records up to 3 simpler alternatives (or one row reading `"none"` when none are proposed) with what each drops, and Architect records accept/reject decisions with reasons. `n/a (reason)` is reserved for skipping the Goal itself. Exception: checked by Architect rather than Quality. | Architect | checked @ ba217ab6 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 6c8e8482 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 745c826b |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | n/a (no user-facing mention of check_contract_needs, needs-check or Needs check in README, CONTRIBUTING, user guides or package READMEs) |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 745c826b |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ d7af0189 |

## Records

### Impact

Impact query: `python "C:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py" REQ_REL_NEEDSCHECK --direction both --depth 2 --flat` and `SPEC_REL_NEEDSCHECK --direction both --depth 2 --flat`

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_REL_NEEDSCHECK` | modify | Align with `syspilot.needs-check` (`v0.14.0`); after Design Review, slimmed to Jarvis's gate contract (exit 0/1/2, clean tree + `merge-base`, read-only/local, delegate rule catalog to `syspilot.needs-check/SKILL.md`). | `0198bb0b` |
| `SPEC_REL_NEEDSCHECK` | modify | Point to shared `<jarvis-actors-folder>/skills/syspilot.needs-check/scripts/check_contract_needs.py`; retire duplicate script/tests; after Design Review, specify clean-tree + `--base (git merge-base development HEAD)` invocation and remove duplicated 7-step rule copy. | `0198bb0b` |
| `MOD_DEV` | no change | Module grouping unaffected; only the oracle implementation behind `REQ_REL_NEEDSCHECK` changes. | — |
| `REQ_REL_AGENTPOLICY` | no change | Sibling release requirement; does not invoke or define the Needs check. | — |
| `REQ_REL_BRANCHNAMING` | no change | Sibling release requirement; branch naming rule (`feature/<name>`) is unchanged. | — |
| `REQ_REL_BRANCHRETENTION` | no change | Sibling release requirement; unaffected. | — |
| `REQ_REL_NOHOTFIX` | no change | Sibling release requirement; unaffected. | — |
| `US_DEV_CONVENTIONS` | no change | Developer conventions story; no observable outcome changes. | — |
| `US_REL_GITWORKFLOW` | no change | Git workflow story; integration still runs the Needs-check gate before merge. | — |
| `scripts/check_contract_needs.py` | delete (outside Need graph) | Duplicate repo-local oracle retired in favor of shared `syspilot.needs-check` skill script. | `ff4d33e0` |
| `scripts/test_check_contract_needs.py` | delete (outside Need graph) | Imports retired `scripts/check_contract_needs.py`; QA for the shared script lives in Syspilot's test suite. | `ff4d33e0` |
| `scripts/test_check_contract_needs_adversarial.py` | delete (outside Need graph) | Imports retired `scripts/check_contract_needs.py`; QA for the shared script lives in Syspilot's test suite. | `ff4d33e0` |
| `docs/Jarvis Ontology/ontology.md` | no change (outside Need graph) | Mentions only `REQ_REL_NEEDSCHECK` and `SPEC_REL_NEEDSCHECK` with no script path or CLI details. | — |
| `actor-context/jarvis/skills/syspilot.needs-check/scripts/check_contract_needs.py` | no change (external repo) | Authoritative shared oracle already updated to Syspilot `v0.14.0` (`44a3059`). | — |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| Retire `scripts/check_contract_needs.py` and both repo-local `test_check_contract_needs*.py` files instead of keeping a thin wrapper or cross-repo test imports | Single oracle with zero duplicated logic to drift; keeping tests in Jarvis would either break on deletion or couple Jarvis tests to an external sibling checkout (`actor-context`). `syspilot.needs-check` explicitly places release QA in Syspilot's repository test suite. | `a2df7bfb` |
| Accept upstream `v0.14.0` delta (no bare `n/a` waiver; require `n/a (<reason>)`) and enforce clean-tree + `--base (git merge-base development HEAD)` in Jarvis's gate invocation | Avoids a Jarvis-specific fork while closing the working-tree / moved-`development` correctness gap identified in Design Review #2. | `0198bb0b` |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| 1. Reduce `REQ_REL_NEEDSCHECK` and `SPEC_REL_NEEDSCHECK` to what Jarvis owns: the shared check runs before integration and must exit 0, where it lives, the gate invocation and the accepted deltas; point to its `SKILL.md` for the rules. As written, the 11 criteria and 7-step procedure are a second prose copy of a script Jarvis neither maintains nor tests, to be re-synced on every Syspilot update, which works against the Intent. | Jarvis's own reviewable statement of the rules; an upstream rule change no longer shows up as spec drift. | accept | Eliminates prose duplication that would drift on every Syspilot release; Jarvis owns the gate contract, path, invocation, and accepted deltas, while `syspilot.needs-check/SKILL.md` is authoritative for the rule catalog. | `0198bb0b` |
| 2. Define the gate invocation as a clean tree (`git status --porcelain` empty) plus `--base <git merge-base development HEAD>`. The shared script builds head and reads the Contract from the working tree, so a green run can attest uncommitted edits that the squash will not contain (the retired script checked committed `HEAD`; this delta is not listed). With the `development` tip as base, a Need modified there after branching counts as changed by this branch (from code, not run). | The bare-defaults invocation; accepted delta (a) is no longer needed. | accept | Real correctness gap: checking out `--base` directly against the working tree could pass uncommitted edits or blame the branch for later `development` changes. Clean-tree precondition plus explicit `merge-base` fixes both without forking the shared script. | `0198bb0b` |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| `.github/`, `.vscode/`, `package.json`, `packages/`, `test-environments/`, `src/tests/` | no change | `git grep -n "check_contract_needs"` (excluding `docs/changes/` and `docs/releases/`) and `git grep -n "scripts/"` across those surfaces show zero callers of `scripts/check_contract_needs.py`, `scripts/test_check_contract_needs.py`, or `scripts/test_check_contract_needs_adversarial.py`. Branch infra diff (`d4b3c22a..HEAD`) is empty. | — |
| `scripts/check_contract_needs.py`, `scripts/test_check_contract_needs.py`, `scripts/test_check_contract_needs_adversarial.py` | no infra change (Developer deletes) | Deleting the 3 standalone Python files requires no build, lint, package, or CI wiring changes. `src/tests/legacy-change-generator-retired.test.ts` checks only `scripts/new-change.mjs`, not these files. | — |
| Shared oracle (`actor-context/jarvis/skills/syspilot.needs-check/scripts/check_contract_needs.py`) | verified present | Both `scripts/check_contract_needs.py` and `SKILL.md` exist in `C:\workspace\actor-context\jarvis\skills\syspilot.needs-check\`; `--help` confirms `--base <ref>` and `--mode {after-validation,verification-only}` flags match `SPEC_REL_NEEDSCHECK`. Note for future CI consideration: `actor-context` is an external sibling repo outside `enthali/jarvis`, so CI cannot invoke this path directly without fetching it; no CI change is requested in K172. | — |
| Stray branch commit `8d4d3824` (note) | out of scope (flagged) | `git log d4b3c22a..HEAD` shows unrelated commit `8d4d3824` (`add initial actor configuration and routing rules for Jarvis`, adding 3 files under `testdata/.jarvis/actors/Jarvis/`). Not touched by Admin; flagging for Developer/Quality/PM visibility before integration. | — |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `python -m sphinx -b html docs <tmp> -W --keep-going` | Passed (`SPHINX_EXIT=0`, 0 schema warnings, all sphinx-needs checks passed). | `a2df7bfb` |
| Architect | `npx vitest run src/tests/settle-draft-specifications.test.ts src/tests/docs-workflow.test.ts` | Passed (2/2 files, 17/17 tests). | `a2df7bfb` |
| Developer | Design Review probe: shared `check_contract_needs.py` with default arguments from the crew worktree; search of `.github`, `.vscode`, `package.json` and `src/tests` for callers of the retired script or its tests | Exit 0 after 64 s, worktree list and tree unchanged; no callers found. | `bff81ac9` |
| Architect | `python -m sphinx -b html docs <tmp> -W --keep-going`; `npx vitest run src/tests/settle-draft-specifications.test.ts src/tests/docs-workflow.test.ts` | Passed (`SPHINX_EXIT=0`, 0 schema warnings, all sphinx-needs checks passed; Vitest 2/2 files, 17/17 tests). | `0198bb0b` |
| Admin | `git grep -n "check_contract_needs"` (excluding `docs/changes/`, `docs/releases/`); `git grep -n "scripts/"` on `.github/`, `src/tests/`, `package.json`, `.vscode/`, `test-environments/`; `git diff --stat d4b3c22a..HEAD -- .github .gitignore packages scripts package.json .vscode`; `python <shared>/check_contract_needs.py --help`; `python -m sphinx -b html docs <tmp> -W --keep-going -E -q` | Zero active callers of retired script/tests; empty infra diff; shared script CLI matches `SPEC_REL_NEEDSCHECK`; strict Sphinx `SPHINX_EXIT=0` (temp output deleted). | `439b9b9b` |
| Developer | The `SPEC_REL_NEEDSCHECK` gate invocation as written (clean tree, `--base` = merge base `d4b3c22a`, `--mode after-validation`); `git grep check_contract_needs` outside `docs/changes/`, `docs/releases/` and `spec_rel.rst` | Exit 0 after 220 s, tree clean afterwards; no references left. | `ff4d33e0` |
| Quality | MECE `same-document` for `REQ_REL_NEEDSCHECK` (23 peers) and `SPEC_REL_NEEDSCHECK` (18 peers); Trace `both`, depth 2 (9-Need and 3-Need neighborhoods); semantic review of every reported peer and edge | No overlap, contradiction, missing coverage, boundary collision, or unresolved edge found. Structural limitation retained: `semantic-content-review-required`; MECE also reported `structured-coverage-data-unavailable`. | `96ad56c0` |
| Quality | Compared installed `syspilot.needs-check` `SKILL.md` and script blob hashes with peeled Syspilot tag `v0.14.0` (`ca1955cd`); ran `python tests\test_quality_analyzers.py NeedsCheckCliTests` in a clean detached `v0.14.0` worktree | Installed artifacts matched exactly; 9 tests ran, 8 passed and 1 skipped. The detached worktree was removed. | `96ad56c0` |
| Developer | Q1: `git diff --stat <merge base> HEAD` after removing the three files; the gate invocation on a clean detached worktree of `HEAD` with `--contract` | Diff holds only the Contract, the two spec files and the three deleted scripts; exit 0 after 164 s; temporary worktree removed. | `745c826b` |
| Tester | Retired-file absence (`Test-Path`), caller search (`git grep` for `check_contract_needs` and `test_check_contract_needs` excluding `docs/changes/` and `docs/releases/`), import audit of shared `check_contract_needs.py`, `python -m sphinx -b html docs <tmp> -W --keep-going -q`, `npm run lint` | All 3 retired scripts absent (`scripts/__pycache__` remains locally); only `docs/design/spec_rel.rst` cites them as retired; shared script imports stdlib only (0 network imports); Sphinx exit 0; lint (`eslint --max-warnings=0`) exit 0. | `745c826b` |
| Tester | Adversarial prebuilt-fixture probes of shared `syspilot.needs-check` (waiver edge cases and exit codes) and clean-tree precondition check on `Crew1` | 10/10 passed (exit 0): bare `n/a`, `n/a ()`, `n/a (  )`, `n/a (a (b))`, `n/a-ish`, `n/a later`, and `open` without a `User` row exited 1; `n/a (not requested; validated before Release)` and `checked @ 1234567` with accepted `User` row exited 0; missing `## Goals` exited 2. `if (git status --porcelain)` rejected dirty `Crew1` tree (`?? testdata/.jarvis/actors/Jarvis/`). | `745c826b` |
| Tester | Shared `syspilot.needs-check` gate in clean detached worktree of `29372b29` with `--contract docs/changes/converge-check-contract-needs.md --base d4b3c22a5e2db909e1c97c7bebfcc2a332139200 --mode after-validation` | Passed (`GATE_EXIT=0`, 259.6 s, `WT_STATUS_BEFORE=[]`, `WT_STATUS_AFTER=[]`; temp worktree removed). Note: `docs/changes/converge-check-contract-needs.md` at `29372b29` was evaluated (this edit only adds Tester records/status). | `29372b29` |
| Tester | Full suite: `npx vitest run --testTimeout=120000 --maxWorkers=2` | Passed on first run: `135 passed (135)` files, `2274 passed, 3 skipped (2277)` tests, `414.98s`. | `745c826b` |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | Major | Implementation | Project Manager | Q1: The feature ancestry contains unrelated commit `8d4d3824`, adding three default-Actor fixture files outside the Intent and Impact. A normal squash from merge base `d4b3c22a` would silently integrate them with K172. Simplest safe resolution: first preserve that commit on its intended branch if still needed, then remove it from this branch; otherwise explicitly widen the Contract and renew affected gates. `resolved @ 745c826b`: removed by a follow-up commit (Project Manager decision), so a squash no longer carries them. | `96ad56c0` |
| 2 | proceed | All Quality-owned Goals | Project Manager | Q1 resolved. The branch-tip diff against merge base contains only the Contract, `REQ_REL_NEEDSCHECK`, `SPEC_REL_NEEDSCHECK`, and deletion of the duplicate checker and its two tests. Tester renewed strict Sphinx, lint, adversarial waiver/exit-code probes, the clean detached-worktree gate, and the full Vitest suite at the corrected revision; no open finding remains. | `745c826b` |
