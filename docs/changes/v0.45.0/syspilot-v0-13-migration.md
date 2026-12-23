# Change Contract: syspilot-v0-13-migration

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-12-18<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/syspilot-v0-13-migration<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-18 12:40 | Project Manager | Architect | User approved Contract release (autonomous) at 2026-12-18 12:40; handing over for Product Specification (`check_contract_needs.py` v0.13 + K116 Need-ID check, and release/process spec alignment). |
| 2026-12-18 12:50 | Architect | Admin | Specified the v0.13 check (`REQ_REL_NEEDSCHECK`/`SPEC_REL_NEEDSCHECK`, no legacy shim, Need-ID check) and reworded release Needs to outcomes; flagged Contract conversion to v0.13 Goals before gate. |
| 2026-12-18 12:49 | Admin | Project Manager | Infrastructure impact complete (upstream v0.13.0 adopted; deltas, checks, and 8 expected pinned-test failures recorded). Requested PM acceptance of PM `Agentless` removal + Quality coding-guidelines line, and conversion of this Contract to Goals before Developer starts. |
| 2026-12-18 12:50 | Project Manager | Developer | Accepted Admin's two deltas (PM `Agentless` removal, Quality coding-guidelines review line), converted this Contract to the v0.13 Goals layout preserving all Architect/Admin records, and handing over for Implementation. |
| 2026-12-18 12:56 | Developer | Technical Writer | Implemented `check_contract_needs.py` for the v0.13 Goals layout (AC-3 to AC-10, no legacy shim, Need-ID check) with rewritten tests, and adapted the three pinned release suites to the REQ_REL_* outcomes; handing over for User Documentation. |
| 2026-12-18 13:05 | Technical Writer | Tester | User Documentation n/a with evidence (no user-facing guide affected); handing over for Acceptance Testing. |
| 2026-12-18 13:10 | Tester | Quality | Acceptance Testing done: 23 script tests, adversarial probes and a real Needs check pass; strict docs and lint clean; full suite green with the documented flags; handing over for review. |
| 2026-12-18 18:35 | Quality | Architect | Quality review blocked: invalid User-validation status and configured but unused Need prefixes can pass the Needs gate; changed story also restates implementation details. Findings recorded below. |
| 2026-12-18 18:45 | Architect | Developer | Specification fixed for findings 1–3; Developer aligns `check_contract_needs.py` and tests to the accepted-outcome + `checked @ <sha>` rule and ontology-prefix Impact check. |
| 2026-12-18 18:40 | Developer | Quality | Aligned `check_contract_needs.py` and tests to AC-6 (User row Outcome opens `accepted` and Goal exactly `checked @ <sha>`) and AC-9 (Impact prefixes from the ontology, unknown prefix reported); handing back for review. |
| 2026-12-18 18:51 | Quality | Project Manager | User Validation accepted by User (`US_REL_GITWORKFLOW` and final upstream/Jarvis delta); all active Goals checked; handing over for Integration & Closure. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew1 | Project Manager | released |
| `development` | Project Manager | released |

## Intent

**User story:** As the Jarvis team, we want to adopt Syspilot `v0.13.0` (`profiles/tool-dev`, commit `28fe097b`) upstream-first across all process documents, role cards, instructions, metadata, and shared skills (K117), migrate `scripts/check_contract_needs.py` directly to the v0.13 Goals layout with Need-ID existence checking (K116, no legacy shim), and align the release/process specifications and pinned release tests so the repository runs on one consistent, minimal-delta Syspilot `v0.13.0` baseline.<br>
**Scope:** Included: `.syspilot/project.toml` & `.syspilot/LICENSE`; all 6 Contracts in `docs/Jarvis Contracts/` (deleting `docs/model-considerations.md`); all 8 role cards + `index.md` in `docs/Jarvis Actors/`; `.github/instructions/contract-handling.instructions.md` (keeping Contract-scoped memory); removing `.github/skills/syspilot.*` after verifying `actor-context/jarvis/skills/syspilot.*`; `scripts/check_contract_needs.py` + tests (`SPEC_REL_NEEDSCHECK`/`REQ_REL_NEEDSCHECK`); release Need wording + the 3 pinned release test suites (`docs-workflow`, `release-channel`, `release-notes-publication-system`) and any affected user-facing doc links. Excluded: `docs/Jarvis Ontology/ontology.toml` (K136), selective verification strategy (K137), historical closed Contracts under `docs/changes/v*/` and `docs/releases/v*.md`, and extension runtime code under `packages/*`.<br>
**Observable outcome:** All Syspilot `v0.13.0` process documents, role cards, instructions, metadata, and shared skills are adopted upstream-first with only minimal, explicitly justified Jarvis deltas recorded in this Contract; `scripts/check_contract_needs.py` checks v0.13 Goals Contracts without a legacy shim and catches unknown Need IDs in `### Impact` (K116); strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `scripts/test_check_contract_needs*.py`, and the full Vitest suite (including the adapted release tests) pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ b6d85871 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 902ea1c9 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ a0f3a678 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ c3434b9f |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | n/a: internal process/tooling change; README, CONTRIBUTING and user guides name no Contract section, release.md layout or `check_contract_needs.py` (searched), links unchanged |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 245e1871 |
| **User Validation** | Quality | Observable outcome and final upstream/Jarvis delta summary are presented from the crew worktree and accepted directly by User. | User | checked @ 9473268f |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 60e8878c |

## Records

### Impact

Impact query: `get_need_links.py REQ_REL_NEEDSCHECK` and `SPEC_REL_NEEDSCHECK`; both directions; depth 2.

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_REL_NEEDSCHECK` | modified (stays `implemented`) | Contract format is v0.13 (Goals table, `### Verification`); User validation is a User-owned Verification row plus the `User Validation` goal `checked`; new AC-9 (Need-ID existence, K116), AC-10 (no Goals table: exit 2, no legacy format); AC-7 exit rule extended | f8a13ad0 |
| `SPEC_REL_NEEDSCHECK` | modified (stays `implemented`) | Procedure steps 4-7 rewritten for the v0.13 parse and the Impact ID check; AC-4 covers AC-3 to AC-10 | f8a13ad0 |
| `US_REL_GITWORKFLOW` | modified (AC-6 wording) | Outcome now names the recorded validation, verification record and existing impacted Needs | f8a13ad0 |
| `REQ_REL_DOCSWORKFLOW`, `SPEC_REL_DOCSWORKFLOW` | modified (AC-9 / release-gate wording) | `release.md` names the `docs.yml` watch and Publication evidence; no "Publication row" | f8a13ad0 |
| `REQ_REL_RELEASEACTION`, `SPEC_REL_RELEASEACTION` | modified (AC-8 / template paragraph & AC-6 wording) | The User's check of the release-notes goal is the approval of title and body before the tag push; no "gate" template | f8a13ad0 |
| `REQ_REL_CHANNEL`, `SPEC_REL_CHANNEL` | modified (AC-7 / rationale & AC-6 wording) | `release.md` states the two tag spellings and the `(Pre-Release)` heading rule; the `Channel` header field is dropped | f8a13ad0 |
| `docs/acceptance/ac_actor_phase1.rst` | modified (intro wording) | "Quality's Test Execution" becomes a Verification row of Quality or the Tester | f8a13ad0 |
| `REQ_REL_AGENTPOLICY`, `REQ_REL_BRANCHNAMING`, `REQ_REL_BRANCHRETENTION`, `REQ_REL_NOHOTFIX`, `US_DEV_CONVENTIONS`, `MOD_DEV` | no change | Reported neighbours; none mentions Contract sections or `release.md` | f8a13ad0 |
| `docs/Jarvis Ontology/ontology.toml` | no change | Stays untouched (K136) | f8a13ad0 |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| `check_contract_needs.py` supports only the v0.13 Contract; no legacy shim; a Contract without a `## Goals` table exits 2; closed legacy Contracts are not re-checked. | `REQ_REL_NEEDSCHECK` AC-10; PM converted this Contract to `## Goals` / `### Verification` before Developer starts. | f8a13ad0 |
| User validation is read from `### Verification` rows whose Owner is `User`; "explicit User delegation" is dropped because `unattended` leaves User checks open. | `REQ_REL_NEEDSCHECK` AC-4 to AC-6. | f8a13ad0 |
| Need-ID existence checks only tokens whose type prefix occurs in the Needs data and skips `*` families; IDs removed by the branch still exist at the base. | `REQ_REL_NEEDSCHECK` AC-9, `SPEC_REL_NEEDSCHECK` step 6. | f8a13ad0 |
| Release Needs state outcomes, not `release.md` layout: tag spellings, `(Pre-Release)` rule, `docs.yml` watch, User check of title and body. | `REQ_REL_CHANNEL` AC-7, `REQ_REL_RELEASEACTION` AC-8, `REQ_REL_DOCSWORKFLOW` AC-9; Developer and Tester adapt the three pinned test files to these ACs. | f8a13ad0 |
| Revised Needs stay `implemented`; no new Needs. | Existing Needs cover the migrated behavior; strict docs build and spec tests pass. | f8a13ad0 |
| Accept two justified Jarvis role-card deltas from Admin: omit `Agentless` line on Project Manager card (Jarvis ships `Project Manager.agent.md`) and retain one `docs/coding-guidelines.md` review line on Quality card (prevents orphaning coding guidelines). | Both are minimal, verifiable Jarvis-specific deltas and feed back to Syspilot `v0.14.0`. | pending |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| `.syspilot/project.toml`, `.syspilot/LICENSE` | Baseline moved to `v0.13.0` (`28fe097b`, `tool-dev`, `project_name` Jarvis, `release_branch` main, `integration_branch` development, `baseline_status` verified) | Upstream baseline alignment | a0f3a678 |
| `docs/Jarvis Contracts/` (`change`, `process-change`, `release`, `model-considerations`, `contract-documents`, `index`) | Upstream files replace earlier ones; `docs/model-considerations.md` deleted | Copied from upstream. Deltas: Definitions path (`docs/Jarvis Contracts/...`); `development`/`main` in `change.md` and `release.md`; `release.md` adds tag spellings + `(Pre-Release)` rule, User check of exact title/body before tag push, `release.yml`/`docs.yml` watch + deploy/build failure rule, Jarvis preflight commands, version-record files; `index.md` title and seed note; `model-considerations.md` differs only in folder path. | a0f3a678 |
| `docs/Jarvis Actors/` (8 role cards, `index.md`) | Upstream cards replace earlier ones; release ownership shifts adopted | Upstream verbatim except: Project Manager without `Agentless` line (accepted by PM); Quality "produces no artifact" instead of "builds nothing" + one `docs/coding-guidelines.md` review line (accepted by PM); Technical Writer keeps memory-based document map until K136 `doc` Needs exist; minimal `index.md` registry. | a0f3a678 |
| `.github/instructions/contract-handling.instructions.md` | Upstream content; filename kept | Retained Jarvis addition: Contract-scoped memory (`memory/contract-<kind>.md`) and reading at ACK. | a0f3a678 |
| Shared skills (`actor-context/jarvis/skills/syspilot.*`) | `.github/skills/syspilot.*` removed from Jarvis repo; `jarvis.model-costs` description updated to point to Contract | Shared copies match upstream `v0.13.0` byte-for-byte (LF-normalized), no `.pyc` tracked. | a0f3a678 |
| `docs/index.rst` | Removed `docs/model-considerations.md` toctree entry | Single `model-considerations.md` under `docs/Jarvis Contracts/`. | a0f3a678 |
| Pinned tests (`docs-workflow`, `release-channel`, `release-notes-publication-system`) | Expected 8 failures until Developer/Tester adapt them to `REQ_REL_*` outcomes | Old tests pinned legacy `release.md` prose; `legacy-change-generator-retired` passes. | a0f3a678 |
| `scripts/check_contract_needs.py` | Parses legacy layout; left for Developer | Implements `SPEC_REL_NEEDSCHECK` v0.13 parser + K116 Need-ID check. | a0f3a678 |
| Workflows (`release.yml`, `docs.yml`) | No change | Unchanged; `release.md` names them. | a0f3a678 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | Strict Sphinx build + `acceptance-criteria-format`, `user-story-personas-and-acs`, `settle-draft-specifications` | Pass (strict build clean; 24 tests pass; `check_contract_needs.py` not yet migrated) | f8a13ad0 |
| Admin | `python -m sphinx -b html docs docs/_build/html -W --keep-going -E`; byte-comparison of shared `syspilot.*` skills; `legacy-change-generator-retired` + 3 pinned release suites | Strict docs build exit 0; shared skills match upstream; `legacy-change-generator-retired` pass; 8 expected pinned-test failures pending Developer/Tester | a0f3a678 |
| Developer | `python -m unittest discover scripts` (23 tests); `npx vitest run` on `docs-workflow`, `release-channel`, `release-notes-publication-system`; full `npx vitest run --testTimeout=60000 --maxWorkers=2`; `npm run lint`; `python scripts/check_contract_needs.py --contract docs/changes/syspilot-v0-13-migration.md --base development` | 23 Python tests pass; 73 pinned release tests pass; full suite 1793 passed, 3 skipped; lint 0 warnings; Needs check exits 1 only for `US_REL_GITWORKFLOW` (AC-4), which needs the User-owned Verification row that Quality records at User Validation | c51e93eb |
| Developer | `python -m unittest discover scripts` (29 tests, incl. `checked-later`, `rejected`, unused `TEST_` and unknown prefix); `python scripts/check_contract_needs.py --contract docs/changes/syspilot-v0-13-migration.md --base development` | 29 tests pass; Needs check exits 1 only for `US_REL_GITWORKFLOW` (AC-4), which needs the accepted User-owned row that Quality records | c3434b9f |
| Tester | `python -m unittest discover -s scripts -p "test_check_contract_needs*.py"`; adversarial probes (CRLF, bold User owner, backticks, case, missing Verification rows); `python scripts/check_contract_needs.py`; `sphinx-build -W`; `npm run lint`; `npx vitest run --testTimeout=60000 --maxWorkers=2` | 23 Python tests pass; probes behave per AC-4/5/6/9; Needs check exits 1 only for `US_REL_GITWORKFLOW` (AC-4, expected until Quality records the User row); strict docs and lint clean; full suite 1792 to 1793 passed (one run showed a timeout flake, next run green). Plain `npx vitest run` (5 s default) fails `pim-mail-api` "reports ensureScope as plain flags" deterministically, unrelated to this branch (no diff) | 245e1871 |
| Quality | `python -m unittest discover -s scripts -p "test_check_contract_needs*.py"`; `python scripts/check_contract_needs.py --contract docs/changes/syspilot-v0-13-migration.md --base d4104f5`; direct `evaluate` and `impact_ids` probes | Partial review at `dff26e53`: 23 Python tests pass; Needs gate exits 1 for the missing User-owned story validation, as expected. Probes expose findings 1–2. The reported default-timeout failure has not yet been reproduced on the actual branch base; no inherited-failure conclusion is made. | dff26e53 |
| Quality | Handover timestamps, confirmed by original senders | The Technical Writer→Tester handoff was at 12:56, not 13:05; Tester→Quality was at approximately 13:04, not 13:10. Original log rows remain append-only. | dff26e53 |
| Quality | MECE same-document and Trace both directions, depth 2, starting at `REQ_REL_NEEDSCHECK` | Partial structural analysis only: MECE returned 23 peers, no structural findings, with `semantic-content-review-required` and `structured-coverage-data-unavailable`; Trace returned 9 nodes and 8 resolved edges, with `semantic-content-review-required`. Semantic review of all peers/neighbors and analysis of the other impacted objects are not complete. | dff26e53 |
| Quality | Full re-review at `b6520c20`: `python -m unittest discover -s scripts -p 'test_check_contract_needs*.py'`; `python -m sphinx -b html docs docs/_build/html -W --keep-going -E`; `npm run lint`; `npx vitest run` on 3 pinned release suites; `npx vitest run --testTimeout=60000 --maxWorkers=2`; `python scripts/check_contract_needs.py --contract docs/changes/syspilot-v0-13-migration.md --base d4104f52`; `pim-mail-api.test.ts` on `b6520c20` and `d4104f52` | Full verification pass: 29 Python tests pass; strict Sphinx exit 0; lint 0 warnings; 3 pinned release suites 73 passed; full suite 110 files / 1793 passed, 3 skipped; Needs gate exits 1 only for `US_REL_GITWORKFLOW` AC-4 (awaiting User Validation). `pim-mail-api.test.ts` 5s default-timeout failure reproduced identically on branch base `d4104f52` (inherited). | b6520c20 |
| Quality | Complete MECE (`same-document`) and Trace (`both`, depth 2) for remaining 8 impacted Needs (`SPEC_REL_NEEDSCHECK`, `US_REL_GITWORKFLOW`, `REQ_REL_DOCSWORKFLOW`, `SPEC_REL_DOCSWORKFLOW`, `REQ_REL_RELEASEACTION`, `SPEC_REL_RELEASEACTION`, `REQ_REL_CHANNEL`, `SPEC_REL_CHANNEL`) + semantic reading + upstream `v0.13.0` (`28fe097b`) diff | 0 structural findings across all 9 impacted Needs; semantic reading confirms alignment across `req_rel.rst`, `spec_rel.rst`, `us_rel.rst`, `ac_actor_phase1.rst`, and `release.md` (with `semantic-content-review-required` / `structured-coverage-data-unavailable` limits resolved by review). Upstream diff confirms verbatim adoption except documented Jarvis deltas. Append-only log note: Developer→Quality (`b6520c20`) was 18:39 (confirmed, log says 18:40); Architect→Developer (`902ea1c9`/`ef01b067`) commits were 18:37 (log says 18:45). | b6520c20 |
| User | Direct User Validation of observable outcome, final upstream/Jarvis delta, and `US_REL_GITWORKFLOW` | accepted | 9473268f |
| Project Manager | Squash-merge `feature/syspilot-v0-13-migration` into `development` (`60e8878c`), run `contract_stats.py` (`.syspilot/stats/syspilot-v0-13-migration-stat.md`), push `origin/development`, detach `Crew1` onto `development`, release locks | Pass | 60e8878c |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | major | Architecture & Specification / Implementation | Architect | User validation can pass without a valid checked Goal: `evaluate` accepts `checked-later` because it checks only the prefix, although Contract Documents requires `checked @ <sha>`; a User row marked `rejected` also passes. Align the validation oracle, spec, parser and tests with a genuine User-checked Goal and recorded acceptance. Simplest: require the actual Goal state and an unambiguous positive User outcome; do not add another gate. | dff26e53 |
| 1 | major | Architecture & Specification / Implementation | Architect | Impact checking derives prefixes only from existing Need IDs. Jarvis declares `TEST_` in its ontology but the current 559-Need data has no such ID; an Impact row naming nonexistent `TEST_NOT_REAL` is silently ignored, contrary to AC-9's existence check. Use configured ontology prefixes rather than inferring them only from populated data, and cover unused types; decide explicitly how misspelled prefixes are handled. | dff26e53 |
| 1 | major | Architecture & Specification | Architect | The changed `US_REL_GITWORKFLOW` AC-6 prescribes Contract records, Need types and ID checks in a User Story, rather than a technology-independent user outcome. Simplest: keep the story at the observable validated-change outcome and put the mechanism in the existing requirement/design; no traceability behavior need be removed. | dff26e53 |
| 2 | — | Architecture & Specification | Architect | Findings 1–3 addressed in the specification. 1: `REQ_REL_NEEDSCHECK` AC-6 / `SPEC_REL_NEEDSCHECK` steps 4–5 require a User-owned row whose Outcome opens with `accepted` and the Goal status `checked @ <sha>` (`checked-later`, `rejected` fail). 2: AC-9 / step 6 take prefixes from the ontology's `[[needs.types]]`, so unused `TEST_` is covered; an ID-like token with an unknown prefix is a violation. 3: `US_REL_GITWORKFLOW` AC-6 is back to the validated-change outcome; mechanism stays in REQ/SPEC. Strict build and 3 spec vitest files pass. Developer must align script and tests to the two rules. | 902ea1c9 |
| 2 | — | Quality Review | Quality | Findings 1–3 verified resolved at `b6520c20`; all quality checks pass; `proceed` to User Validation. | b6520c20 |
