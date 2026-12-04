ion funk# Change Contract: syspilot-baseline-alignment

**Status:** closed<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-12-04<br>
- **Operation Mode**: autonomous

- **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Append one line as the last act before handing over, in the same commit that changes Current responsibility. The note says what you did and states facts that change the next owner's situation; evidence stays in your own section.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-04 | 16:21 | Project Manager | Admin | User approved autonomous start at 16:20 CET. Input is Admin's gap analysis; please agree details with Research:syspilot. No Architect step, since no product behavior changes. |
| 2026-12-04 | 16:29 | Admin | Project Manager | Agreed baseline details with Research:syspilot and completed Infrastructure impact (skills, contract-documents.md, process-maintenance.md, coding-guidelines.md, model-considerations.md, .syspilot/project.toml, role cards, contract-handling.instructions.md); strict Sphinx build and ontology auto-discovery verified. Input proposal for change.md/release.md and note on Jarvis's Sphinx build command (`docs-build.py` does not exist here) are recorded in Infrastructure Impact. |
| 2026-12-04 | 16:45 | Project Manager | Quality | Aligned `change.md` and `release.md` as Admin proposed, with two own decisions: archive, version markers and notes move before Preflight (commit P, new `Preflighted commit P` line), and Closure now pushes both branches and sends the outcome to me. Kept: ontology binding, issue line, Channel, public-content gate, Quality test execution. Test Execution command corrected to the Sphinx call. |
| 2026-12-04 | 16:35 | Quality | Project Manager | `blocked` at `22b50eb5`: strict docs and baseline discovery pass; release preflight and closure, and the new process boundary and User gates, have open findings. |
| 2026-12-04 | 16:50 | Project Manager | Admin | I fixed the two `release.md` findings and the `change.md` part of the validation finding (P covers the complete payload plus extraction, tag only after comparing main with P; closure order with `development` as the only branch carrying post-release evidence). Yours: `index.md` and `process-maintenance.md` applicability (one governing workflow for process-maintenance-only work, mixed changes), and the same presentation and unattended-responsibility wording in the `process-maintenance.md` validation step. Then back to Quality. |
| 2026-12-04 | 16:40 | Admin | Quality | Resolved the remaining two findings across `index.md`, `process-maintenance.md`, and `change.md` (with PM consultation approval): process-document-only work runs under Process Maintenance while mixed changes run under Change; `process-maintenance.md` User Validation now matches `change.md` on opening the Contract in the User's editor and keeping unattended responsibility with the User. Clean strict Sphinx build passed with 0 warnings. |
| 2026-12-04 | 16:44 | Quality | Project Manager | `proceed` at `8382563c`; all four findings resolved and strict docs and script tests pass. User validation remains pending. |

## Intent And Outcome

**Owner:** Project Manager<br>
**Status:** approved<br>
**Approval evidence:** 2026-12-04 16:20 CET

### Goal

Bring the Jarvis process and skill artifacts onto the Syspilot `development` baseline `c254ed3` (v0.12.0), keeping Jarvis's deliberate tailoring.

### Value

Jarvis stops running on the mid-v0.10.0 baseline `266d0b1`: the skills find the Jarvis ontology without a workaround, and the Contract method and Process Maintenance Contract exist for Admin's repository maintenance.

### Scope

Source: Admin's gap analysis (`C:\workspace\actor-context\syspilot\Research\jarvis-multi-crew-admin-analysis.md`, section 2 and Part A), requested by the User through `Research:syspilot`.

- Sync `.github/skills/syspilot.impact-python`, `.mece`, `.trace`, `.ontology` to `c254ed3`; the `--ontology` workaround then drops out of `change.md`.
- Add `contract-documents.md` and `process-maintenance.md` to `docs/Jarvis Contracts/`, linked from `index.md`.
- Align `change.md` and `release.md` selectively: single-owner and scope-change rule, Contract opened in the editor at User gates, structured impact table, unattended validation not delegated; release archive before preflight and explicit closure order.
- User decided on 2026-12-04 to adopt all four optional items: `docs/coding-guidelines.md` (Quality owns it; one line each in the Developer, Tester and Quality role cards), `docs/model-considerations.md` (Technical Writer and Admin role-card clauses), `.syspilot/project.toml` recording `c254ed3`, and the ACK order in `contract-handling.instructions.md` (Jarvis file name and wording stay).
- Out of scope: Part B (multi-crew worktree and resource semaphore), which follows as its own Change. Out of scope by User decision: Syspilot's review-only Quality boundary; Quality keeps running the tests itself.
- Kept as is: external actor-memory repo, git-ignored agent and instruction files, Jarvis ontology (no `vc` or `doc` Needs), Jarvis release process, Role attribution.

### Observable Outcome

The four skills resolve `docs/Jarvis Ontology/ontology.toml` without `--ontology`; the strict docs build passes with the two new Contract documents; `change.md` and `release.md` carry the listed alignments and no Jarvis tailoring from the scope list is lost; `.syspilot/project.toml` names `c254ed3`.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; set by the User only | approved (2026-12-04 16:20 CET) |
| Version control | yes | Project Manager | Local branch `feature/syspilot-baseline-alignment`; squash-integrated into `development` at closure; the branch is retained | complete |
| Product specification | not applicable: process and skill artifacts, no product behavior changes | Architect | none | not applicable |
| Infrastructure impact | yes | Admin | Skills, `contract-documents.md`, `process-maintenance.md`, `coding-guidelines.md`, `model-considerations.md`, `.syspilot/project.toml`, role cards and `contract-handling.instructions.md` updated | complete |
| Change and release process alignment | yes | Project Manager | `change.md` and `release.md` aligned as scoped; Admin's proposal is the input | complete |
| Documentation impact | not applicable: the Contract documents are process artifacts covered above | Technical Writer | none | not applicable |
| Implementation and unit verification | not applicable: no source code changes | Developer | none | not applicable |
| Test design | not applicable: no product behavior changes | Tester | none | not applicable |
| Quality review and test execution | yes | Quality | Current judgment is `proceed` and `Open Findings` is `None` | proceed |
| User validation | yes | User | Observable outcome is accepted or changes are requested | accepted |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | closed |

## Infrastructure Impact

**Owner:** Admin<br>
**Status:** complete

Agreed details with `Research:syspilot` via `CONSULT`/`CONSULTRESPOND` (`2026-12-04 16:24 CET`) against Syspilot `c254ed338a6aed3ad7cd4a68e5e1c29a840bb3a6` (`v0.12.0` + 5 doc-closure commits touching only `docs/releases/v0.12.0.md`, so all installed skills, templates, and guides are byte-identical to `v0.12.0`).

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| `.github/skills/syspilot.impact-python`, `syspilot.mece`, `syspilot.trace`, `syspilot.ontology` | Older skill scripts defaulted to `.syspilot/ontology.toml` instead of parsing `needs_from_toml` from `docs/conf.py` | Synced exact blobs from Syspilot `c254ed3` (`syspilot.contract-statistics` was already byte-identical). Verified without `--ontology`: `get_need_links.py --no-build --depth 1 ROOT_JARVIS` (exit 0), `analyze_mece.py --scope all-type ROOT_JARVIS` (exit 0), `analyze_trace.py --depth 1 ROOT_JARVIS` (exit 0); `tomllib` load of `docs/Jarvis Ontology/ontology.toml` passed |
| `docs/Jarvis Contracts/contract-documents.md`, `process-maintenance.md`, `index.md` | Jarvis lacked the shared Contract Documents method and Process Maintenance Contract | Installed `contract-documents.md` from `c254ed3:docs/Example Contracts/contract-documents.md`; tailored `process-maintenance.md` to Jarvis paths (`docs/Jarvis Contracts/`, `docs/Jarvis Actors/`, `.github/instructions/`, `.github/skills/`, `.syspilot/project.toml`), `development` integration target, mandatory consultations, 4 manual-comparison limits, editor presentation at both User gates, and unattended User responsibility safeguard; aligned non-overlapping applicability across `index.md`, `process-maintenance.md`, and `change.md` (with Project Manager's consultation approval: process-document-only work uses Process Maintenance; mixed changes use Change; this Contract `syspilot-baseline-alignment` itself is process-document-only work that was started under Change before `process-maintenance.md` existed and stays a Change through closure) |
| `docs/coding-guidelines.md`, `docs/model-considerations.md`, `docs/index.rst` | User adopted both v0.11/v0.12 guides | Installed byte-identical seeded copies from `c254ed3` and linked both under the `Guides` `toctree` in `docs/index.rst`; existing agent `model:` lines left untouched per `Research:syspilot` agreement until Technical Writer agrees any refresh with User |
| `docs/Jarvis Actors/Developer.md`, `Tester.md`, `Quality.md`, `Technical Writer.md`, `Admin.md` | Role cards needed coding-guidelines and model-considerations ownership/usage clauses while preserving Jarvis role attributions | Added coding-guidelines clauses to `Developer.md`, `Tester.md`, and `Quality.md` (preserving Quality's test-execution role); added `docs/model-considerations.md` ownership/monthly-refresh clause to `Technical Writer.md` and `model:`-update + `Release` mandatory-consultee clauses to `Admin.md` |
| `.syspilot/project.toml` | No machine-readable baseline file existed | Created `.syspilot/project.toml` (`schema_version = 1`, `source_repository = "https://github.com/enthali/syspilot"`, `release_tag = "v0.12.0"`, `commit_sha = "c254ed338a6aed3ad7cd4a68e5e1c29a840bb3a6"`, `baseline_status = "verified"`); verified via `tomllib` and `git check-ignore -v` (not ignored) |
| `.github/instructions/contract-handling.instructions.md` | ACK step verified header before refreshing context/role card/Contract | Updated ACK step to re-read `context.md`, role card, and active Contract first, then verify `Current responsibility` in the named commit's header before `ACK` (preserving Jarvis filename and positive wording) |
| Documentation build & ignore rules | New docs must build with zero warnings and remain tracked | Clean strict build `python -m sphinx -b html docs docs/_build/html -W --keep-going -E` passed (`102 added`, `0 warning(s)`, exit 0); `git check-ignore -v` on all 19 added/modified paths returned exit 1 (none ignored). **Note for PM / Quality:** `Test Execution` below currently cites Syspilot's `docs/docs-build.py` and `docs/test_docs_build.py`, which do not exist in Jarvis; Jarvis's strict docs build command is `python -m sphinx -b html docs docs/_build/html -W --keep-going -E` (or `.\docs\build.ps1 -Clean`). Note also CLI flags: `analyze_mece.py` requires `--scope {same-document,all-type}` and neither `analyze_mece.py` nor `analyze_trace.py` takes `--no-build` (both read `docs/_build/html/needs_id` directly) |

### Alignment Proposal For `change.md` And `release.md` (Input To Project Manager)

1. **`docs/Jarvis Contracts/change.md`:**
   - Reference `[Contract Documents](contract-documents.md)` in the preamble and add `**Process owner:** Project Manager<br>` to the canonical template header.
   - Remove the obsolete `--ontology "docs/Jarvis Ontology/ontology.toml"` workaround paragraph in `Ontology Binding`: state that the `syspilot.impact-python`, `syspilot.mece`, and `syspilot.trace` scripts automatically discover `docs/Jarvis Ontology/ontology.toml` from `needs_from_toml` in `docs/conf.py` (using `--no-build` on `get_need_links.py` once `docs/_build/html/needs_id/` is built).
   - Apply the five `Contract Documents` shared rules:
     1. **Handover log:** `Date` (`YYYY-MM-DD`) and `Time` (`HH:MM`, 24-hour local system clock), `Format owned by: Project Manager` / `Owned by: Project Manager`, header stays authoritative.
     2. **Scope-change rule & Single ownership statement:** Add the `**Scope change:**` and `**Ownership:**` header lines above the `Artifacts, Ownership And Process Gates` table, and remove duplicate `**Owner:** ...` lines from the individual artifact sections (`Intent And Outcome`, `Product Specification`, `Infrastructure Impact`, `Implementation And Unit Verification`, `Test Design`, `Documentation Impact`, `Quality Review`, `User Validation`, `Closure`) — keeping `**Recorded by:** Project Manager` in `User Validation`.
     3. **Presenting the Contract at User-owned gate:** In Initialization step 6 (`Contract release`), specify opening `docs/changes/<change>.md` in the User's editor in the same step so the User reviews it before approving; artifact work remains blocked until `Contract release` reads `approved`, and direct communication rules hold for Quality's `proceed` and the User's validation decision (forwarded claims from third actors are not evidence).
   - **Structured Impact table:** Under `Product Specification`, add `### Affected Artifacts` (`Impact query: {start IDs; direction; depth}` + disposition table for every reported ID, noting the query output is a candidate list) and `### Decisions And Evidence`.
   - **Infrastructure Impact row:** Clarify that workflow, CI, and packaging impacts are confirmed against the infrastructure by Admin rather than inferred from a Needs-only impact query.
   - **Unattended validation safeguard:** In `User Validation`, state explicitly that `Operation Mode` never delegates User validation (`not applicable` requires explicit User delegation recorded in the artifact row; in `unattended` mode, validation stays `pending` until the User returns, and `Current responsibility` stays with `User` from Quality's handoff until recorded).
   - **Preserve Jarvis tailoring:** Keep Jarvis's `Ontology Binding` (`root`, `mod`, `story`, `req`, `spec`, `ac`, Vitest `src/tests/`, Technical Writer's document map — no `vc` or `doc` Needs), `Related GitHub Issue(s)`, and Quality's active `Test Execution` role (including the 6-VSIX clean packaging check when packages/manifests/READMEs/build files change).

2. **`docs/Jarvis Contracts/release.md`:**
   - Reference `[Contract Documents](contract-documents.md)` in the preamble.
   - Apply the shared `Contract Documents` rules:
     1. **Handover log:** `YYYY-MM-DD` and `HH:MM` 24-hour local system clock rule; header stays authoritative.
     2. **Scope-change rule & Single ownership statement:** Add `**Applicability:**`, `**Scope change:**`, and `**Ownership:**` lines above the `Artifacts, Ownership And Process Gates` table (including an `Included` column or explicit applicability), and remove duplicate `**Owner:** ...` lines from individual sections (`Objective And Scope`, `Change Inventory`, `Version`, `Preflight`, `Release Notes`, `User-Facing Documentation`, `Infrastructure Impact`, `Release Verification`, `Publication`, `Closure`).
     3. **Presenting the Contract at User-owned gates:** Open `docs/releases/v{version}.md` in the User's editor when asking for `Release start` (Initialization step 3) and when presenting `Public content approval`.
   - **Archive before Preflight:** Move step 1 of `Publication` (`git mv` of included closed Change Contracts to `docs/changes/v{version}/`, plus version markers, `docs/releasenotes.md`, and any user-facing docs updates) **before `Preflight`**, so Preflight runs on the exact preflighted `development` commit `P` (`**Preflighted commit P:** {sha}`) that already carries the archive layout, version markers, and release notes; add `node scripts/release-notes-publication.mjs extract --tag v{version}[-pre] --notes docs/releasenotes.md --out {file}` verification so heading/channel extraction is proven during/before Preflight.
   - **Explicit Closure order:** After `Publication` succeeds (`release.yml` + `docs.yml` verified and post-tag publication evidence recorded), merge `main` back into `development`, push both `main` and `development` so both remotes hold the post-release evidence and closed Contract state, and have Release send the closure outcome to Project Manager (who runs `syspilot.contract-statistics` for `.syspilot/stats/`).
   - **Preserve Jarvis tailoring:** Keep `Channel: release | pre-release` (`v{version}` vs `v{version}-pre`), 6-extension workspace version markers (`package.json`, `packages/*/package.json`, `package-lock.json`), `Public content approval` gate with `scripts/release-notes-publication.mjs`, `release.yml` draft-verify-publish + VS Code Marketplace + `docs.yml` checks, `README.md` no-version rule, and Quality's option to execute check 3 (`npm test`).

## Quality Review

**Owner:** Quality<br>
**Status:** proceed

**Current judgment:** `proceed` at `8382563c`. The Release template renews preflight if the payload changes, checks channel-specific notes, and compares the actual commit to tag with `P` before the push. Publication evidence and the back-merge are recorded on `development`; the Project Manager records statistics and hands back before Release closes and pushes the final Contract. The registry routes process-only and mixed changes separately. Both validation paths present the Contract with the outcome and leave unattended validation pending with the User. The verified skill and ontology inputs are unchanged since `22b50eb5`. No product code, package manifest, README or build-file delta; a VSIX rebuild is not triggered.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| Manual same-kind comparison and handoff walkthrough | `change.md`, `release.md`, `process-maintenance.md` under `docs/Jarvis Contracts/`, read as each other's template peers against `contract-documents.md` and the registry `index.md` | Initial comparison at `22b50eb5`; at `8382563c`, reviewed `fce3a661` and `8382563c` and walked through preparation, a notes edit after preflight, a squash retaining `main`-only content, and notification/statistics before closure. Compared process-only and mixed routes and both templates' unattended validation against the shared method. | All four findings resolved. A notes edit requires a new `P` and fresh preflight; a non-Contract squash delta prevents tagging. User validation remains a separate decision. | Reviewer-enumerated peers; unlisted documents outside this comparison; reading-based judgment; results apply only to listed peers. No live release or User gate exercised. |
| MECE and Trace applicability / smoke check | No impacted Needs recorded by this Contract; `ROOT_JARVIS` used only as a tool input, MECE all-type and Trace both directions at depth 1 | MECE examined `ROOT_JARVIS` with no peers or structured coverage data. Trace returned 10 incoming `tracked_by` module edges and no unresolved targets. | Confirms execution and binding; no semantic result on Markdown process documents. | Empty MECE peer set is a limitation. Trace smoke test does not review module semantics; manual comparison above covers Contract documents. |

### Test Execution

Quality runs the strict docs build, runs the skills against the Jarvis ontology without `--ontology`, and compares the changed Contract documents with their peers. For `release.md`, the scope requires archiving before preflighting commit `P`; verification follows that order through Publication and Closure.

| Test or run | Command and commit | Result |
|---|---|---|
| Strict documentation | `python -m sphinx -b html docs docs/_build/html -W --keep-going -E -q` at `22b50eb5` | Pass. |
| Script tests | `python -m unittest discover scripts` at `22b50eb5` | Pass: 24 tests. |
| Baseline and ontology binding | Compare the five `.github/skills/syspilot.*` git tree IDs with Syspilot `c254ed338a6aed3ad7cd4a68e5e1c29a840bb3a6`; parse `.syspilot/project.toml` and the bound ontology with `tomllib` | Pass: identical skill trees; metadata matches the baseline; the shared resolver returns `docs/Jarvis Ontology/ontology.toml`. The ontology skill is guidance, not a fourth CLI. |
| Discovery without override | In the corresponding skill directories: `get_need_links.py --no-build --depth 1 ROOT_JARVIS`; `analyze_mece.py --scope all-type ROOT_JARVIS`; `analyze_trace.py --depth 1 --direction both ROOT_JARVIS` at `22b50eb5` | All exit 0; MECE and Trace scope limits recorded above. |
| Recheck after process corrections | `python -m sphinx -b html docs docs/_build/html -W --keep-going -E -q`; `python -m unittest discover scripts` at `8382563c` | Strict docs pass; all 24 script tests pass. No changes to the skills, ontology, binding or baseline metadata since `22b50eb5`. |

## Open Findings

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | None | None |

## User Validation

**Owner:** User<br>
**Recorded by:** Project Manager<br>
**Status:** accepted

| Validation | Observation | Date |
|---|---|---|
| Observable outcome presented with the Contract open in the User's editor (skills without `--ontology`, strict docs build, `change.md`/`release.md` alignment, Process Maintenance boundary, `.syspilot/project.toml`, four optional items) | User accepted at `dbcf4272` | 2026-12-04 |

**Decision:** accepted

## Closure

**Owner:** Project Manager<br>
**Status:** closed

- [x] Every included artifact or gate has terminal status and completion evidence.
- [x] Intent and outcome are `approved`.
- [x] Quality has recorded `proceed`.
- [x] Open Findings contains `None`.
- [x] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [x] The feature branch is squash-integrated into `development`.
- [x] Current blocker is `none`.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`.

**Final outcome:** Jarvis is aligned to the Syspilot `c254ed3` baseline (skills, Contract documents, coding guidelines, model considerations, `.syspilot/project.toml`, role cards, ACK order). User accepted. Squash-integrated into `development`; branch retained. Part B (multi-crew) follows as its own Change.
