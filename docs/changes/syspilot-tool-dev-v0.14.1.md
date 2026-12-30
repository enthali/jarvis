# Update Contract: syspilot-tool-dev-v0.14.1

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/update.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-30<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/syspilot-tool-dev-v0.14.1<br>
**Operation Mode:** user-guided<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-30T15:17Z | Project Manager | Admin@Crew1 | User released Intent & Release (approved via ask_user, Operation Mode user-guided). Run Delta and Pin Check for v0.14.0 -> v0.14.1 (`1b97690e75c5c918daab9fcc7201f9cea909bb4a`). |
| 2026-12-30T15:42Z | Admin@Crew1 | Developer@Crew1 | `Delta and Pin Check` `checked @ ab798097` (User approved all 4 topics in chat): adopt Contract templates/`contract-documents.md`/`contract-handling.instructions.md`, adopt 7 shared `SKILL.md` + `check_contract_needs.py` in `actor-context/jarvis/skills/`, add `id_regex` to `ontology.toml` (keep `ROOT_JARVIS`); skip `ontology.md`/`ontology.svg`, `docs/requirements.txt`, and `setup-admin.md`. Next: `Apply Update`. |
| 2026-12-30T20:02Z | Developer@Crew1 | Quality@Crew1 | `Apply Update` `done @ 8748a9f7` (plus `actor-context` `9a87e43`): applied all 6 Contract docs/templates, `contract-handling.instructions.md`, `id_regex` in `ontology.toml` (kept `ROOT_JARVIS`), and 8 byte-equal `v0.14.1` skill files in `actor-context/jarvis/skills/`; skipped `ontology.md`/`ontology.svg`, `docs/requirements.txt`, and `setup-admin.md`; left `.syspilot/project.toml` untouched. Strict Sphinx (`0` warnings), `py_compile`, and `purge-deprecated-and-stale-specs.test.ts` (`14/14`) passed. Next: check `Apply Update` (then `Revalidation`). |
| 2026-12-30T20:03Z | Quality@Crew1 | Tester@Crew1 | `Apply Update` `checked @ 76f19c79`: independent comparison against freshly cloned upstream tags confirms the approved Jarvis deltas and all 8 deployed skill blobs. Next: `Revalidation`, including a behavioral check that the installed Needs gate accepts a bare known root ID without accepting an unknown one. |
| 2026-12-30T20:04Z | Tester@Crew1 | Quality@Crew1 | `Revalidation` `done @ a4e82ad8`: 6/6 behavioral probes on installed `check_contract_needs.py` passed (bare known `ROOT` accepted; omitted `ROOT`, `ROOT_UNKNOWN`, and `FOO_BAR` rejected; bare unknown non-ID `FAKE` neither covers `ROOT` nor false-fails prose); 5/5 targeted test files (63/63) passed; zero leftover `Contract owner` hits in `docs/Jarvis Contracts/`; `.syspilot/project.toml` untouched. Next: check `Revalidation`. |
| 2026-12-30T20:05Z | Quality@Crew1 | Admin@Crew1 | `Revalidation` `checked @ a0f04ba0`: accepted the six behavior probes and 63 passing targeted tests on the unchanged applied payload. Next: `Verified Baseline`, recording `v0.14.1` and `1b97690e75c5c918daab9fcc7201f9cea909bb4a` with the approved profile selections. |
| 2026-12-30T20:05Z | Admin@Crew1 | Quality@Crew1 | `Verified Baseline` `done @ 0e3ccece`: updated `.syspilot/project.toml` to `source_tag = "v0.14.1"` and `source_commit = "1b97690e75c5c918daab9fcc7201f9cea909bb4a"` (`baseline_status = "verified"`, approved `installed_contracts` preserved); validated with Python `tomllib` and `git ls-remote --tags`. Next: check `Verified Baseline`. |
| 2026-12-30T20:06Z | Quality@Crew1 | Project Manager | `Verified Baseline` `checked @ 6af2b774`; the recorded tag and commit match upstream, and the profile and selections are unchanged. Quality judgment: `proceed`. Next: `Integration & Closure`. |
| 2026-12-30T20:08Z | Project Manager | — | Squash-integrated as `c05b24e3` onto `development` (clean merge; `ontology.toml` kept both `id_regex` and Step 1 `vc`/`verifies`/`specializes`), pushed, Crew1 detached and released. Closed. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew1 | Project Manager | released |
| development | Project Manager | released |

## Intent

**Intent:** Update the installed Syspilot Flight Profile `tool-dev` in Jarvis from `v0.14.0` (`ca1955cddc8a64e65041ffb375b0929e373f3b2f`) to tagged release `v0.14.1` (`1b97690e75c5c918daab9fcc7201f9cea909bb4a`, tag object `c75161f5a6ae4d6729cde3d3abcbee1e0722df67`) in `https://github.com/enthali/syspilot`.<br>
**Oracle:** Reviewed per-artifact delta is approved by User before target edits; approved changes are applied with documented deviations; agreed checks pass; `.syspilot/project.toml` records `v0.14.1` / `1b97690e75c5c918daab9fcc7201f9cea909bb4a` as verified; integrated onto `development`.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Profile, target, branch and outcome are recorded; User releases the Contract. | User | checked @ a94c0c02 |
| **Delta and Pin Check** | Admin | Baseline evidence is assessed and the exact target is verified; the complete per-artifact delta, dependent checks and proposed deviations are recorded and approved before target edits. Unknown baseline evidence has a User decision. | User | checked @ ab798097 |
| **Apply Update** | Developer | Approved decisions are applied against the target, deviations have reasons, dependent checks are migrated, and historical records remain unchanged. | Quality | checked @ 76f19c79 |
| **Revalidation** | Tester | Agreed checks pass; failures and exact-base comparisons are recorded and unresolved failures block. | Quality | checked @ a0f04ba0 |
| **Verified Baseline** | Admin | After Apply Update and Revalidation are checked and agreed checks succeed, the installed baseline records the exact verified target pin and approved selections. | Quality | checked @ 6af2b774 |
| **Integration & Closure** | Project Manager | All other Goals are checked; integration, remote disposition and resource release are recorded. | — | done @ c05b24e3 |

## Records

### Governing References

For an approved read-only pair:

| Target repository | Tag | Resolved commit | update.md source path | contract-documents.md source path | User approval |
|---|---|---|---|---|---|

### Baseline and Target

**Installed profile and selections:** `tool-dev`; `installed_contracts = ["contract-documents.md", "change.md", "update.md", "release.md", "process-change.md", "model-considerations.md"]`<br>
**Baseline source:** `https://github.com/enthali/syspilot`, tag `v0.14.0` (tag object `54c57b74b9a4acd31855b525df90fc2ed49374f6`), commit `ca1955cddc8a64e65041ffb375b0929e373f3b2f` (`baseline_status = "verified"` in `.syspilot/project.toml`; verified via `git ls-remote --tags`)<br>
**Update branch base:** `b7b273597b92a3859582538cea3a290e4d485cab`<br>
**Target source:** `https://github.com/enthali/syspilot`, tag `v0.14.1` (tag object `c75161f5a6ae4d6729cde3d3abcbee1e0722df67`), commit `1b97690e75c5c918daab9fcc7201f9cea909bb4a` (verified via `git ls-remote --tags`; peeled commit matches)

**Diff summary (`git diff --stat ca1955cd 1b97690e -- profiles/tool-dev`):** 20 files changed, 178 insertions(+), 54 deletions(-).<br>
**Non-profile changes (114 files):** upstream docs/RST refreshes, Mermaid-to-SVG replacements (`branching.svg`, `change-contract.svg`, `ontology.svg`), `profiles/generic/` mirror, archived `v0.14.1` Contracts and release notes, upstream tests, removal of `intersphinx` in upstream `docs/conf.py` & `docs/requirements.txt`, and removal of `.vscode/syspilot.code-workspace`.

### Delta and Decisions

| Artifact / destination | Installed upstream state | Current state | Target upstream state | Impact / dependent checks | Recommendation | User decision / deviation reason |
|---|---|---|---|---|---|---|
| `docs/Jarvis Contracts/change.md` | `v0.14.0` | Installed (local Jarvis tailoring) | Removes `**Contract owner:** Project Manager<br>`; tightens `Intent & Release` Oracle (`Goal, Value, Scope, Observable Outcome` -> `Intent, Oracle`) | Zero `src/tests/` or `scripts/` hits for `Contract owner` or `Intent & Release` | Adopt both changes | Approved (User 2026-12-30): adopt both changes verbatim |
| `docs/Jarvis Contracts/contract-documents.md` | `v0.14.0` | Installed | Clarifies Goal produces its own result (artifact, changed state, decision); removes `**Contract owner:**` from Two-part Contract; adds direct `done @ <sha>` -> `Checked by` handoff rule | Method doc referenced by all 6 Contracts | Adopt verbatim | Approved (User 2026-12-30): adopt verbatim |
| `docs/Jarvis Contracts/{model-considerations,process-change,release,update}.md` | `v0.14.0` | Installed (local Jarvis tailoring) | Removes `**Contract owner:**` header line from each Part 2 template | Zero `src/tests/` or `scripts/` hits | Adopt removal across all 4 templates | Approved (User 2026-12-30): adopt removal across all 4 templates |
| `.github/instructions/contract-handling.instructions.md` | `v0.14.0` (`syspilot.contract-handling.instructions.md`) | Project-owned equivalent | Adds: `After done @ <sha>, hand off directly to Checked by (even if it owns no Goal; request User checks in chat).` | Tracked via `!.github/instructions/contract-handling.instructions.md` | Adopt added sentence | Approved (User 2026-12-30): adopt added sentence |
| `actor-context/jarvis/skills/syspilot.{contract-statistics,impact-python,mece,needs-check,ontology,retro,trace}/SKILL.md` | Byte-equal to `v0.14.0` | Installed (external `actor-context` repo) | Frontmatter `requirements:` drops `SYSP_` prefix (`SYSP_REQ_*` -> `REQ_*`) | External repo (`actor-context`); no functional change to skill procedures | Adopt verbatim (sync byte-equal to `v0.14.1`) | Approved (User 2026-12-30): adopt verbatim in `actor-context` |
| `actor-context/jarvis/skills/syspilot.needs-check/scripts/check_contract_needs.py` | Byte-equal to `v0.14.0` | Installed (external `actor-context` repo) | Adds `_iter_exact_known_ids` so exact bare known IDs (e.g. `ROOT`) in `### Impact` are recognized | External repo (`actor-context`); used by `syspilot.needs-check` gate | Adopt verbatim | Approved (User 2026-12-30): adopt verbatim in `actor-context` |
| `docs/Jarvis Ontology/ontology.md` (+ `ontology.svg`) | `v0.14.0` | Project-owned (already uses ASCII tree diagram, no Mermaid) | Replaces Mermaid flowchart in upstream example `ontology.md` with static `ontology.svg` | None (Jarvis already offline/Mermaid-free here) | Skip (keep Jarvis ASCII diagram) | Skipped (User 2026-12-30): keep Jarvis ASCII diagram |
| `docs/Jarvis Ontology/ontology.toml` | `v0.14.0` | Project-owned (`ROOT_JARVIS`, 11 chars) | Adds `id_regex = "^[A-Z0-9_]{4,}"` for 4-char IDs like `ROOT` | None (Jarvis keeps `ROOT_JARVIS`) | Skip (keep current `ontology.toml`) | Approved (User 2026-12-30): add `id_regex = "^[A-Z0-9_]{4,}"` to stay aligned with upstream; keep `ROOT_JARVIS` unchanged |
| `docs/requirements.txt` (`scaffold/requirements.txt`) | `v0.14.0` | Project-owned (`sphinxcontrib-mermaid>=2.0.0`) | Removes `sphinxcontrib-mermaid>=1.0.0` | Removing it would break Mermaid diagrams in `docs/design/spec_olk.rst` and `docs/design/spec_pim.rst` | Skip (retain `sphinxcontrib-mermaid>=2.0.0`) | Skipped (User 2026-12-30): retain `sphinxcontrib-mermaid>=2.0.0` |
| `profiles/tool-dev/setup-admin.md` | `v0.14.0` | Not installed (package-only / setup-time) | Removes `**Contract owner:** Admin<br>` and tightens `Crew1` resource description requirement | None post-setup | Record as not installed (no edit) | Skipped (User 2026-12-30): not installed / omitted |

### Verification

| Check / command | Target result and evidence | Commit |
|---|---|---|
| `git hash-object` vs `v0.14.1` blob SHAs for 8 `actor-context/jarvis/skills/` files | passed (all 8 match upstream `1b97690e` blob SHAs byte-for-byte; pushed to `actor-context` `main`) | `actor-context` `9a87e43` |
| `python -m py_compile check_contract_needs.py` + `git diff --check` | passed (exit 0 in both repos) | `8748a9f7` / `9a87e43` |
| `.\docs\build.ps1 -Clean` | passed (0 warnings; all Sphinx-Needs checks passed with `id_regex = "^[A-Z0-9_]{4,}"`) | `8748a9f7` |
| `npx vitest run src/tests/purge-deprecated-and-stale-specs.test.ts` | passed (1 file, 14/14 tests) | `8748a9f7` |
| Quality: independently peel both upstream tags in a fresh clone; compare committed Contract/template, instruction and ontology deltas, and hash the deployed skill files | passed: six approved Contract document edits match the target changes, with exact method text; the project-owned instruction gains only the approved handoff rule and the ontology keeps `ROOT_JARVIS`. All eight skill blobs match `v0.14.1` at `9a87e43` and synced `origin/main`, including the working files after Git line-ending normalization; their prior blobs match `v0.14.0`. No target edits preceded approval; skipped files, historical records, tests/workflows and the installed baseline pin are unchanged. This checks application, not behavioral revalidation. | `76f19c79` / `actor-context` `9a87e43` |
| Tester: behavioral probes on installed `actor-context/jarvis/skills/syspilot.needs-check/scripts/check_contract_needs.py` with prebuilt JSON fixtures and Jarvis `ontology.toml` (`--mode verification-only`, 6 cases) | passed (6/6): bare known `ROOT` covered -> exit `0`; omitted `ROOT` -> exit `1` (`impact-omitted-changed-need`); bare unknown `FAKE` does not cover `ROOT` -> exit `1` (`impact-omitted-changed-need`); unknown prefixed `ROOT_UNKNOWN` -> exit `1` (`impact-missing-id`); unknown prefix `FOO_BAR` -> exit `1` (`impact-unknown-prefix`); bare unknown non-ID `FAKE` alongside known `ROOT` -> exit `0` (ignored by design so prose/filenames do not false-fail). | `c560fead` / `actor-context` `9a87e43` |
| Tester: `npx vitest run --testTimeout=60000 --maxWorkers=2 src/tests/purge-deprecated-and-stale-specs.test.ts src/tests/actorAgent.test.ts src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts`; grep `Contract owner` in `docs/Jarvis Contracts/` | passed (5 files, 63/63 tests; Vitest emitted its Vite native-config future warning); 0 `Contract owner` matches in `docs/Jarvis Contracts/`; `.syspilot/project.toml` unchanged vs base `b7b27359`. | `c560fead` |
| Quality: reviewed Tester's positive and negative probe results, checked the installed script blob against `9a87e43` and synced `origin/main`, and compared the tested and reviewed Jarvis commits | passed: the known bare ID is recognized without letting an unknown token satisfy coverage. The 6/6 probe and 63/63 test results apply to the reviewed payload because only the Contract changed after testing; no unresolved failures were reported. The baseline pin is still byte-identical to the update branch base and is ready for the separate `Verified Baseline` Goal. | `a0f04ba0` / `actor-context` `9a87e43` |
| Admin: Python `tomllib` validation of `.syspilot/project.toml` + `git ls-remote --tags` check for `v0.14.1` | passed: `source_tag = "v0.14.1"`, `source_commit = "1b97690e75c5c918daab9fcc7201f9cea909bb4a"` (40 chars, matches peeled `refs/tags/v0.14.1^{}`), `flight_profile = "tool-dev"`, `baseline_status = "verified"`, and all 6 approved `installed_contracts` intact. | `0e3ccece` |
| Quality: parse the baseline before and after the pin commit and resolve the tag from the registry's configured upstream | passed: only `source_tag` and `source_commit` changed in the registry. The annotated tag and its peeled commit match the approved target, `tool-dev` keeps all six approved Contract selections, and the pin followed checked application and revalidation. No other payload changed after testing. | `6af2b774` |

### Failure Disposition

| Failure / check | Exact branch base and comparable conditions | Base result / evidence | Classification | Project Manager disposition |
|---|---|---|---|---|

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | — | Final Approval | Quality | `proceed`: approved update applied, revalidation passed, and the verified baseline records the exact target. No open findings. Integration and closure remain with Project Manager. | `6af2b774` |

### Closure

| Verified baseline commit | Integration / remote disposition | Resource release | Evidence |
|---|---|---|---|
| `1b97690e75c5c918daab9fcc7201f9cea909bb4a` (`v0.14.1`) | Squash-integrated as `c05b24e3` on `development` and pushed to `origin/development`; feature branch retained | `Crew1` detached & released; `development` released | `syspilot-tool-dev-v0.14.1.md` checked Goals; `.syspilot/project.toml` verified; `actor-context` `9a87e43` |
