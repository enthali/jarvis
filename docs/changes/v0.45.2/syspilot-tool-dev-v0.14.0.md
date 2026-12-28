# Update Contract: syspilot-tool-dev-v0.14.0

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/update.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-24<br>
**Assigned crew:** Crew3<br>
**Branch:** update/syspilot-v0.14.0<br>
**Operation Mode:** user-guided<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-24T03:29Z | Project Manager | Admin@Crew3 | User approved `Intent & Release` (`checked @ 0ad122ae`) at `2026-12-24T03:29Z`, `Operation Mode: user-guided`. Next: `Delta and Pin Check` (read baseline `a4d75e65` and target `v0.14.0` / `ca1955cddc8a64e65041ffb375b529e373f3b2f` from git objects, record full per-artifact delta, dependent checks, and proposed deviations; do NOT edit any target file before User approves `Delta and Pin Check`). |
| 2026-12-24T03:56Z | Admin@Crew3 | Developer@Crew3 | User approved `Delta and Pin Check` (`checked @ 0d963714`, Decisions 1–5 walked through one by one plus mechanical rows). Six updated skill dirs (7 files) already applied and pushed to `actor-context` at `44a3059`; ontology migration deferred to **K173**; feedback logged in `syspilot` as **K55** (`822d97f`). Next: `Apply Update` on the six `docs/Jarvis Contracts/*.md` files plus `v0.13.0` → `v0.14.0` in `contracts/index.md` and `actors/index.md` (do NOT touch `ontology/`, `scripts/check_contract_needs.py`, or `.syspilot/project.toml` — Admin updates `project.toml` at `Verified Baseline`). |
| 2026-12-24T04:00Z | Developer@Crew3 | Quality@Crew3 | `Apply Update` `done @ 58532692` (6 Contract files + `v0.14.0` in `contracts/index.md` and `actors/index.md`; `ontology/`, `scripts/check_contract_needs.py`, `.syspilot/project.toml`, and historical records untouched). Note: `Intent` and `Baseline and Target` carry a 39-char typo (`ca1955cddc8a64e65041ffb375b529e373f3b2f`, missing `0` before `929`); `git rev-parse 'v0.14.0^{}'` resolves to 40-char `ca1955cddc8a64e65041ffb375b0929e373f3b2f` (used for parity diff and `contracts/index.md`). All targeted checks pass. Next: Quality checks `Apply Update` and flags/handles the SHA typo before `Verified Baseline`. |
| 2026-12-24T04:10Z | Quality@Crew3 | Tester@Crew3 | `Apply Update` `checked @ 58532692` (parity diff vs `v0.14.0` clean apart from approved deviations; no SHA-typo action needed in Intent/Baseline). Next: `Revalidation` (agreed checks on the exact branch base; record failures and exact-base comparisons). |
| 2026-12-24T05:10Z | Tester@Crew3 | Quality@Crew3 | `Revalidation` `done @ ad0196da`: all agreed checks pass on branch head (sphinx -W, needs check with base, unittest 33/33, Vitest 81/81); no failures. Next: check `Revalidation`. |
| 2026-12-24T05:15Z | Quality@Crew3 | Admin@Crew3 | `Revalidation` `checked @ ad0196da`: independently reran unittest, needs check, Vitest (4 files) and strict sphinx; all pass. Next: `Verified Baseline` (write `source_tag = "v0.14.0"` and the 40-char `source_commit` `ca1955cddc8a64e65041ffb375b0929e373f3b2f` in `.syspilot/project.toml`). |
| 2026-12-24T04:12Z | Admin@Crew3 | Quality@Crew3 | `Verified Baseline` `done @ 90722a3c`: `.syspilot/project.toml` updated to `source_tag = "v0.14.0"`, exact 40-char `source_commit` written directly from `git ls-remote --tags https://github.com/enthali/syspilot refs/tags/v0.14.0^{}` (`baseline_status = "verified"`, parsed with `tomllib`). Confirmed `docs/Jarvis Contracts/index.md` and active Contract lines match the exact live SHA. Next: check `Verified Baseline`. |
| 2026-12-24T05:20Z | Quality@Crew3 | Project Manager | `Verified Baseline` `checked @ 90722a3c`: `.syspilot/project.toml` diff is only `source_tag = "v0.14.0"` and `source_commit = ca1955cd…3f2f`, which equals `git rev-parse 'v0.14.0^{}'` in a fresh clone; `tomllib` parses, `baseline_status = "verified"`, `installed_contracts` unchanged. All Goals before `Integration & Closure` are checked. Next: Integration & Closure. |
| 2026-12-24T04:13Z | Project Manager | — | `Integration & Closure` complete: squash-merged `update/syspilot-v0.14.0` (`68397c66`) into `development` (`3e38c893`, branch retained), pushed `development`, detached `Crew3` onto `development`, and released `development` and `Crew3`. Skills updated in `actor-context@44a3059`; ontology migration queued as K173; K172 convergence unlocked. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew3` | — | released |
| `development` | — | released |

## Intent

**Installed profile:** `tool-dev` (baseline in `.syspilot/project.toml`: `source_repo = "https://github.com/enthali/syspilot"`, `source_tag = ""`, `source_commit = "a4d75e653b4002517ba982035c48da91408bf8fc"`, `installed_contracts = ["contract-documents.md", "change.md", "update.md", "release.md", "process-change.md", "model-considerations.md"]`, `baseline_status = "verified"`).<br>
**Target release:** `https://github.com/enthali/syspilot`, tag **`v0.14.0`** (tag object `54c57b74b9a4acd31855b525df90fc2ed49374f6`, resolved commit **`ca1955cddc8a64e65041ffb375b0929e373f3b2f`**).<br>
**Observable outcome:** Complete per-artifact Delta and Pin Check reviewed and approved by the User (walked through one non-mechanical decision at a time), approved updates applied against `v0.14.0`, dependent checks revalidated on the exact branch base, and `.syspilot/project.toml` updated to verified `v0.14.0` (`ca1955cddc8a64e65041ffb375b0929e373f3b2f`).

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Profile, target, branch and outcome are recorded; User releases the Contract. | User | checked @ 0ad122ae |
| **Delta and Pin Check** | Admin | Baseline evidence is assessed and the exact target is verified; the complete per-artifact delta, dependent checks and proposed deviations are recorded and approved before target edits. Unknown baseline evidence has a User decision. | User | checked @ 0d963714 |
| **Apply Update** | Developer | Approved decisions are applied against the target, deviations have reasons, dependent checks are migrated, and historical records remain unchanged. | Quality | checked @ 58532692 |
| **Revalidation** | Tester | Agreed checks pass; failures and exact-base comparisons are recorded and unresolved failures block. | Quality | checked @ ad0196da |
| **Verified Baseline** | Admin | After Apply Update and Revalidation are checked and agreed checks succeed, the installed baseline records the exact verified target pin and approved selections. | Quality | checked @ 90722a3c |
| **Integration & Closure** | Project Manager | All other Goals are checked; integration, remote disposition and resource release are recorded. | — | done @ 3e38c893 |

## Records

### Governing References

For an approved read-only pair:

| Target repository | Tag | Resolved commit | update.md source path | contract-documents.md source path | User approval |
|---|---|---|---|---|---|

### Baseline and Target

**Installed profile and selections:** `tool-dev`, `["contract-documents.md", "change.md", "update.md", "release.md", "process-change.md", "model-considerations.md"]`<br>
**Baseline source:** `https://github.com/enthali/syspilot`, `source_tag = ""`, `source_commit = "a4d75e653b4002517ba982035c48da91408bf8fc"` (`verified`)<br>
**Update branch base:** `3cf2aab3fc141fffa559994df91635cc04b39a0a`<br>
**Target source:** `https://github.com/enthali/syspilot`, tag `v0.14.0` (tag object `54c57b74b9a4acd31855b525df90fc2ed49374f6`), resolved commit `ca1955cddc8a64e65041ffb375b0929e373f3b2f` (`git rev-parse v0.14.0^{}` in a fresh clone of the configured repository; contained in the syspilot `origin/main` and `origin/development`; the earlier 39-character value in this Contract dropped one `0` and is corrected here and in `Intent`)<br>
**Delta basis:** `git diff --stat a4d75e65 v0.14.0 -- profiles/tool-dev` = 19 files, +150/-96; outside `profiles/tool-dev` 174 files (+10756/-2997) are package-only (`docs/syspilot/**`, `tests/**`, `profiles/generic/**`, `profiles/bootstrap.md`, `scripts/`, `docs/upgrade.md`), none installed. All reads are from git objects; installed files compared after line-ending normalization.

### Delta and Decisions

| Artifact / destination | Installed upstream state | Current state | Target upstream state | Impact / dependent checks | Recommendation | User decision / deviation reason |
|---|---|---|---|---|---|---|
| `contracts/contract-documents.md` → `docs/Jarvis Contracts/contract-documents.md` | `a4d75e65` | identical to baseline | Records: resolved findings retained as `resolved @ <sha>`; Intent uses only `**Intent:**` / `**Oracle:**`; no new column | Jarvis `change.md` already carries a temporary "Retained findings" deviation that this makes upstream | Adopt target unchanged | Decision 1 = A (User): adopt target unchanged |
| `contracts/change.md` → `docs/Jarvis Contracts/change.md` | `a4d75e65` | deviations: `development` substitution, own `Definitions` path, `Design Review` Goal and `### Design Review` table (worded locally), Look-back, Retained findings bullet, `User Validation` = `n/a (not requested; validated before Release)` | Adds Look-back bullet, `Design Review` Goal and `### Design Review` table (natively), `**Intent:**`/`**Oracle:**` replace `User story`/`Scope`/`Observable outcome`; `User Validation` open | Local Look-back/Retained-findings bullets and local Design Review wording become redundant; `scripts/check_contract_needs.py` and tests do not parse the replaced fields (grep) | Adopt target; keep only `development` substitution, `Definitions` path and the `User Validation` waiver; drop redundant local bullets; use upstream Design Review wording | Decision 1 = A & Decision 2 = A (User): adopt `Intent`/`Oracle` and upstream `Look-back`/`Design Review` wording; remove redundant `Retained findings` bullet; retain `development`, `Definitions` path, and `User Validation` waiver |
| `contracts/release.md` → `docs/Jarvis Contracts/release.md` | `a4d75e65` | deviations: `main`/`development` substitution, tag/channel, publication workflows, same-tag rerun, Jarvis commands, version rule, evidence columns | `**Intent:**`/`**Oracle:**` replace `Release outcome`/`Included scope`/`Known limitations`; `Included Changes and publication target` and `Known limitations` move next to the change table | Pinned strings in `docs-workflow`, `release-channel`, `release-notes-publication-system` tests read this file; they sit in untouched lines | Adopt template field change; keep every Jarvis deviation; rerun the three tests | Decision 1 = A (User): adopt `Intent`/`Oracle` and field relocation; retain all Jarvis deviations; rerun the three pinned tests |
| `contracts/process-change.md` → `docs/Jarvis Contracts/process-change.md` | `a4d75e65` | only `Definitions` path | `**Intent:**`/`**Oracle:**` replace `User story`/`Scope`/`Observable outcome` | None found | Adopt template field change; keep `Definitions` path | Decision 1 = A (User): adopt `Intent`/`Oracle`; retain `Definitions` path |
| `contracts/model-considerations.md` → `docs/Jarvis Contracts/model-considerations.md` | `a4d75e65` | only `Definitions` path | `**Intent:**`/`**Oracle:**` with Oracle text; `Min Index` and other User-owned parameters unchanged | No User-owned parameter changes, so no Min Index decision | Adopt; keep `Definitions` path | Decision 1 = A (User): adopt `Intent`/`Oracle`; retain `Definitions` path |
| `contracts/update.md` → `docs/Jarvis Contracts/update.md` | `a4d75e65` | only `Definitions` path | Read baseline/target from commit objects; configured repository, never a sibling checkout; 40-char pin; untagged pin needs approval; Delta starts with `git diff --stat`; walk-through of non-mechanical decisions; `Delta and Pin Check` = single approval gate; User-owned parameters need explicit decision; `Intent`/`Oracle` fields | Governs this Contract; no parser | Adopt; keep `Definitions` path | Decision 1 = A & Decision 3 = A (User): adopt all new update rules and `Intent`/`Oracle`; retain `Definitions` path |
| `contracts/index.md` → `docs/Jarvis Contracts/index.md` | unchanged upstream | project title and seeding sentence | unchanged | None | Retain (add `v0.14.0` to the seeding sentence at Apply Update) | approved (User, 2026-12-24, mechanical) |
| `actors/*.md` role cards (Admin, Architect, Developer, Project Manager, Quality, Research, Technical Writer, Tester) → `docs/Jarvis Actors/` | unchanged upstream (8 cards) | Admin, Architect, Developer, Research, Tester identical; Project Manager, Quality, Technical Writer carry existing deviations | unchanged | None | No change; retain the three existing deviations | approved (User, 2026-12-24, mechanical) |
| `actors/index.md` → `docs/Jarvis Actors/index.md` | not installed (Jarvis-owned equivalent) | Jarvis index (21 instances, `@Crew3`) | wording `Research@Lab` for the nine-instance Setup | None | Retain Jarvis index; update "adopted from Syspilot `v0.13.0`" to `v0.14.0` at Apply Update | approved (User, 2026-12-24, mechanical) |
| `instructions/syspilot.contract-handling.instructions.md` → `.github/instructions/contract-handling.instructions.md` | `a4d75e65` | renamed; contains the HANDOFF example line (K49) and a Jarvis ACK/contract-scoped memory deviation | adds the HANDOFF example line only | Already present locally | No change; retain name and deviation | approved (User, 2026-12-24, mechanical) |
| `ontology/ontology.{md,toml}` → `docs/Jarvis Ontology/` | `a4d75e65` | project-owned equivalent (`mod`-based tree, own `diagram_edges`, own `Jarvis Ontology` text); already has `relates_to` and `doc_lacks_includes` | `story` tracked_by mandatory `area` (single `AREA_CORE` for small projects); `relates_to` optional story link; `doc_lacks_includes` warning | Adopting `area` would restructure the existing Need graph and the strict build | Retain project-owned ontology; no change | Decision 4 = B deferred (User): keep unchanged in this update; migrate `mod` → mandatory `area` / `AREA_CORE` in a separate Change tracked by Project Manager on **K173** (promoted to `Medium`) |
| `skills/syspilot.{contract-statistics,impact-python,mece,needs-check,ontology,retro,trace}` → `C:\workspace\actor-context\jarvis\skills\` (separate repo, outside this branch) | `a4d75e65` | identical to baseline | contract-statistics: unchanged; `impact-python`, `mece`, `ontology`, `retro`, `trace`: `requirements:` IDs renamed `SYSP_REQ_TD_*`/`SYSP_REQ_GEN_*`; `needs-check` SKILL.md/script: `User Validation` waiver needs `n/a (<reason>)` with non-empty reason, no nested parentheses; hex check case-sensitive | Skills are outside the Crew3 worktree; Jarvis uses its own `scripts/check_contract_needs.py`, which accepts bare `n/a` and ignores the skill script | Adopt skill files unchanged in `actor-context` as a path-scoped commit (needs User confirmation to write outside the branch); do not port the stricter waiver into `scripts/check_contract_needs.py` | Decision 5 = A (User): **applied & pushed** to `actor-context` at `44a3059` (7 files across the 6 changed skills); Jarvis `scripts/check_contract_needs.py` untouched. Feedback sent to `Project Manager:syspilot` and boarded as **K55** (`822d97f` in `actor-context`): (1) no internal `SYSP_REQ_*` spec IDs in skill frontmatter, (2) reconsider `syspilot.needs-check` tightening in next release |
| `scaffold/coding-guidelines.md` → `docs/coding-guidelines.md` | unchanged upstream | Jarvis-owned content | unchanged | None | No change | approved (User, 2026-12-24, mechanical) |
| `scaffold/requirements.txt` → `docs/requirements.txt` | unchanged upstream | `sphinx-needs>=2.0.0` (baseline: `>=4.1.0`) | unchanged | Pre-existing deviation | No change | approved (User, 2026-12-24, mechanical) |
| `scaffold/docs-build.py` | unchanged upstream | not installed | unchanged | Jarvis builds with `python -m sphinx ... -W --keep-going` | Intentional omission, no change | approved (User, 2026-12-24, mechanical) |
| `.syspilot/LICENSE`, `.syspilot/NOTICE`, root `LICENSE` | `a4d75e65` | `.syspilot/LICENSE` present | `LICENSE` and `.syspilot` unchanged upstream; no `NOTICE` | None | No change | approved (User, 2026-12-24, mechanical) |
| `.syspilot/project.toml` baseline | `source_tag = ""`, `source_commit = a4d75e65…`, `verified` | same | tag `v0.14.0` resolves `ca1955cd…` | Written only at `Verified Baseline` after Apply Update and Revalidation are checked | Set `source_tag = "v0.14.0"` and the 40-char `source_commit`; `baseline_status = "verified"` last | approved (User, 2026-12-24, mechanical) |
| Package-only: `profile.toml`, `profile.md`, `setup-admin.md`, `seeds/**`, `profiles/generic/**`, `docs/syspilot/**`, `tests/**`, `scripts/` | `a4d75e65` | not installed | changed | Not installed by Jarvis (Setup/Actor seeds only) | Intentional omission | approved (User, 2026-12-24, mechanical) |

**Dependent checks:** strict docs build (`python -m sphinx -b html docs <tmp> -W --keep-going`); `python scripts/check_contract_needs.py` on this Contract; `scripts/test_check_contract_needs*.py`; Vitest `docs-workflow`, `release-channel`, `release-notes-publication-system`, `legacy-change-generator-retired`; CRLF check with `git diff --stat` before each commit.

**Open decisions for the User:** None. `Delta and Pin Check` approved by User at `0d963714` (2026-12-24).

### Verification

| Check / command | Target result and evidence | Commit |
|---|---|---|
| Target pin check: `git rev-parse 'v0.14.0^{}'` in temp bare clone of `https://github.com/enthali/syspilot` | Tag object `54c57b74b9a4acd31855b525df90fc2ed49374f6`; resolved **40-char** commit **`ca1955cddc8a64e65041ffb375b0929e373f3b2f`**. `Intent` and `Baseline and Target` currently contain a **39-char typo** (`ca1955cddc8a64e65041ffb375b529e373f3b2f`, missing `0` before `929`); left unedited because `Delta and Pin Check` is User-checked — Admin must correct the Contract and write the 40-char SHA in `.syspilot/project.toml` at `Verified Baseline`. | `58532692` |
| Upstream parity diff vs `ca1955cddc8a64e65041ffb375b0929e373f3b2f` + CRLF check | `contract-documents.md` identical to upstream; `change.md`, `release.md`, `process-change.md`, `model-considerations.md`, and `update.md` differ only by approved Jarvis deviations (`development`/`main`, `Definitions` paths, `User Validation` waiver, Jarvis release deviations). All 8 files remain pure CRLF (`LF=0`). | `58532692` |
| Branch scope & historical records: `git diff --stat 3cf2aab3fc141fffa559994df91635cc04b39a0a..58532692` | Only the 8 approved files (`docs/Jarvis Contracts/{contract-documents,change,release,process-change,model-considerations,update,index}.md`, `docs/Jarvis Actors/index.md`) and this Contract changed; `ontology/`, `scripts/check_contract_needs.py`, `.syspilot/project.toml`, and historical records untouched. | `58532692` |
| `python -m sphinx -b html docs <tmp> -W --keep-going` | Passed (`SPHINX_EXIT=0`, 0 schema warnings, all sphinx-needs checks passed). | `58532692` |
| `python scripts/check_contract_needs.py --contract docs/changes/syspilot-tool-dev-v0.14.0.md --base 3cf2aab3fc141fffa559994df91635cc04b39a0a` | Passed (`NEEDS_CHECK_EXIT=0`). | `58532692` |
| `python -m unittest discover -s scripts -p "test_check_contract_needs*.py" -v` | Passed (33/33 ok, `UNITTEST_EXIT=0`). | `58532692` |
| `npx vitest run src/tests/docs-workflow.test.ts src/tests/release-channel.test.ts src/tests/release-notes-publication-system.test.ts src/tests/legacy-change-generator-retired.test.ts` | Passed (4/4 files, 81/81 tests, `VITEST_EXIT=0`). | `58532692` |
| Tester revalidation on branch head `ad0196da` (base `3cf2aab3`): sphinx strict build; `check_contract_needs.py --contract ... --base 3cf2aab3...`; unittest discover `test_check_contract_needs*.py`; the four named Vitest suites | All passed independently: sphinx exit 0, needs check exit 0, unittest 33/33 OK, Vitest 4/4 files 81/81 tests. No failures, so no exact-base comparison needed. | `ad0196da` |
| Verified Baseline check: `git ls-remote --tags https://github.com/enthali/syspilot refs/tags/v0.14.0^{}` + Python `tomllib` parse of `.syspilot/project.toml` + substring check of `docs/Jarvis Contracts/index.md` and active Contract lines | Passed: `source_tag = "v0.14.0"`, 40-char `source_commit` matches live tag target exactly, `baseline_status = "verified"`, `installed_contracts` unchanged, CRLF preserved (`2 insertions(+), 2 deletions(-)`). `index.md` and Contract lines 22, 34, 35, 62, 97 match live SHA exactly. | `90722a3c` |

### Failure Disposition

| Failure / check | Exact branch base and comparable conditions | Base result / evidence | Classification | Project Manager disposition |
|---|---|---|---|---|

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | info | Apply Update | Quality | Proceed. Independent parity diff of the six Contract files against `v0.14.0` (`git rev-parse 'v0.14.0^{}'` in a fresh bare clone): `contract-documents.md` identical; the other five differ only by approved Jarvis deviations; index edits are the approved `v0.14.0` wording; `ontology/`, `check_contract_needs.py`, `project.toml` untouched. Note for Admin: `Verification` says `Intent` still has the 39-char SHA, but `Intent` and `Baseline and Target` already carry the 40-char value; only handover-log and explanatory notes quote the typo. | 58532692 |

### Closure

| Verified baseline commit | Integration / remote disposition | Resource release | Evidence |
|---|---|---|---|
| `v0.14.0` / `ca1955cddc8a64e65041ffb375b529e373f3b2f` (`.syspilot/project.toml` verified) | Squash-merged `update/syspilot-v0.14.0` (`68397c66`) into `development` (`3e38c893`), branch retained locally, pushed to `origin/development` | `development` and `Crew3` released (`Crew3` detached onto `development`) | `actor-context@44a3059` (skills); `syspilot` K55 (`822d97f`); Sphinx/Needs/unittest 33/33/Vitest 81/81 green |
