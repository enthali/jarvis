# Change Contract: ontology-step1-vc-specializes

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-30<br>
**Assigned crew:** Crew2<br>
**Branch:** feature/ontology-step1-vc-specializes<br>
**Operation Mode:** user-guided<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-30T15:52Z | Project Manager | Architect@Crew2 | User released Intent & Release (approved via ask_user, Operation Mode user-guided). Run Architecture & Specification for Ontology Step 1 (`vc`, `verifies`, `specializes`; no `adr`, no failing legacy warnings). |
| 2026-12-30T15:56Z | Architect@Crew2 | Admin@Crew2 | Ontology Step 1 complete (`93c74265`): added `vc` (`VC_`), `verifies` (`vc -> req/design`), `specializes` (`req -> req`), `vc_lacks_verifies`, endpoint schemas, and `diagram_edges`; kept `design` optional/sparse (no `adr`) and deferred failing legacy warnings (`req_lacks_incoming_verifies`, `story_lacks_incoming_validates`) to Step 2. Strict Sphinx (`0` warnings) and 4 Vitest suites (`38/38`) passed. Handing off for Infrastructure Impact (tooling/workflow check). |
| 2026-12-30T15:56Z | Admin@Crew2 | Developer@Crew2 | Infrastructure Impact complete (`done @ 93c74265`): verdict `none` — no workflow, CI, packaging, `.gitignore`, `docs/conf.py`, or script changes needed (`check_contract_needs.py` loads `ontology.toml` dynamically and already includes `criteria_types = {"ac", "vc"}`). `lint`, `compile:packages`, 7 Vitest suites (`61/61`), and strict Sphinx (`0` warnings) passed. Handing off for Design Review. |
| 2026-12-30T15:56Z | Developer@Crew2 | Architect@Crew2 | Design Review complete (`done @ 93c74265`): no simpler alternative proposed (`none`). The `vc`, `verifies`, and `specializes` additions, flat `diagram_edges`, single `enum` schema (`verifies_to_req_or_design`), `vc_lacks_verifies` warning, and Step 2 deferral match existing ontology conventions and Intent with no product code changes. Handing off for Architect check of Design Review (`Implementation` remains open for routing afterwards). |
| 2026-12-30T15:57Z | Architect@Crew2 | Developer@Crew2 | Checked `Design Review` (`checked @ 93c74265`; `none` accepted). Handing off for `Implementation` disposition (`n/a` expected since ontology-only, no product code changes). |
| 2026-12-30T15:57Z | Developer@Crew2 | Technical Writer@Crew2 | `Implementation` marked `n/a` (ontology-only Step 1; no product code or template changes per Intent, and no regression pin required). Handing off for `User Documentation` assessment. |
| 2026-12-30T15:58Z | Technical Writer@Crew2 | Tester@Crew2 | `User Documentation` marked `n/a` (internal ontology-only Step 1; sweep of `README.md`, `CONTRIBUTING.md`, `.github/PULL_REQUEST_TEMPLATE.md`, `docs/user guides/`, `docs/userdocs/`, and all `packages/*/README.md` found zero references to `ontology`, `VC_`, `DES_`, `verifies`, `specializes`, `adr`, or `Verification Criterion`). Handing off for `Acceptance Testing`. |
| 2026-12-30T16:05Z | Tester@Crew2 | Quality@Crew2 | `Acceptance Testing` complete (`done @ 93c74265`): temp-copy Sphinx mutation tests passed for control, valid `vc`/`specializes` links, and all 6 negative rule/directive mutations (`vc_lacks_verifies`, `verifies_from_vc`, `verifies_to_req_or_design`, `specializes_between_reqs`, no `adr`). Full suite `npm test -- --testTimeout=120000 --maxWorkers=2`: `135/136` files (`2,311` passed, `3` skipped, `2` failed in `ahp-worker-stall.test.ts` solely because `packages/core/out/ahpWorker.js` is omitted by `compile:packages`; passed `4/4` after `node packages/core/build.js`). Handing off to Quality for review. |
| 2026-12-30T16:13Z | Quality@Crew2 | Project Manager | Ontology goals checked; strict Sphinx, mutation evidence, Impact and Needs checks support approval. The clean-install baseline reproduces the worker setup failure and the same unrelated PIM test failure seen on the branch. No Step 1 regression; handing off for Integration & Closure. |
| 2026-12-30T16:15Z | Project Manager | — | Squash-integrated as `af4c7405` onto `development`, pushed, contract stats recorded (`.syspilot/stats/ontology-step1-vc-specializes-stat.md`), Crew2 detached and released. Note: worker bundle gap fixed concurrently by K197 (`829f6830`); separate PIM attachment lockfile-install test failure noted for triage. Closed. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew2 | Project Manager | released |
| `development` | Project Manager | released |

## Intent

**Intent:** Execute Step 1 of the 2-step Jarvis Ontology update ahead of the sequential `0.46.0` spec rewrite (User decision 2026-12-30): extend `docs/Jarvis Ontology/ontology.toml` and `docs/Jarvis Ontology/ontology.md` with Verification Criterion (`vc`, prefix `VC_`), link `verifies` (`vc -> req` or `design`), and link `specializes` (`req -> req`), plus matching endpoint schemas and `[[syspilot.diagram_edges]]`. Keep `design` (`DES_`) as optional/sparse (no `adr` Need type; `design` covers that role when needed). Do **not** enable failing mandatory-link warnings for legacy Needs (`req_lacks_incoming_verifies`, `story_lacks_incoming_validates`) in Step 1 so the 620 existing Needs remain green; Step 2 enables strict warnings after the area-by-area spec rewrite. Do not rewrite existing spec files or change product code in this Contract.<br>
**Oracle:** `docs/Jarvis Ontology/ontology.toml` and `ontology.md` declare `vc` (`VC_`), `verifies`, and `specializes` with coherent endpoint schemas (without `adr`, without breaking legacy Needs); strict Sphinx-Needs build passes cleanly with zero new warnings; `Design` remains documented as optional/sparse.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ d90517aa |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 693852fd |
| **Design Review** | Developer | One round before `Implementation` (independent of `Infrastructure Impact`, sequential under single-writer `Current responsibility`): `### Design Review` records up to 3 simpler alternatives (or one row reading `"none"` when none are proposed) with what each drops, and Architect records accept/reject decisions with reasons. `n/a (reason)` is reserved for skipping the Goal itself. Exception: checked by Architect rather than Quality. | Architect | checked @ 93c74265 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 693852fd |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | n/a (ontology-only Step 1; no product code or template changes per Intent) |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | n/a (internal ontology-only Step 1; no user-facing doc references ontology schema, `vc`/`verifies`/`specializes`, or `adr`) |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 693852fd |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ af4c7405 |

## Records

### Impact

Impact query (re-run on freshly built `docs/_build/html/needs_id/`): `python c:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py <START_ID> --direction both --depth 2 --flat --no-build` for `REQ_REL_SPHINXCOMPAT` and `REQ_REL_NEEDSCHECK`.

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `docs/Jarvis Ontology/ontology.toml` (direct, outside Need graph) | Updated | Added `vc` (`VC_`, `#FFE5A0`), `specializes` (`req -> req`), `verifies` (`vc -> req` or `design`), `vc_lacks_verifies`, endpoint schemas (`specializes_between_reqs`, `verifies_from_vc`, `verifies_to_req_or_design`), and `[[syspilot.diagram_edges]]`. Commented `design` as optional/sparse (no `adr`) and Step 2 deferral for legacy failing warnings. | `93c74265` |
| `docs/Jarvis Ontology/ontology.md` (direct, outside Need graph) | Updated | Updated structure diagram, Need Types (`vc`, optional/sparse `design`), Links (`specializes`, `verifies`, `links`), Required Links (noting Step 1 defers `req_lacks_incoming_verifies` and `story_lacks_incoming_validates` to Step 2), and Statuses (`ac`/`vc` transitions). | `93c74265` |
| `REQ_REL_SPHINXCOMPAT`, `DES_REL_SPHINXCOMPAT`, `REQ_REL_DOCSWORKFLOW`, `DES_REL_DOCSWORKFLOW`, `US_REL_DOCS`, `AREA_DISTRIBUTION` | No change | Returned by depth-2 impact from `REQ_REL_SPHINXCOMPAT`. Step 1 uses existing `sphinx-needs` TOML config (`docs/conf.py` unchanged); strict build passes with 0 warnings. | — |
| `REQ_REL_NEEDSCHECK`, `DES_REL_NEEDSCHECK`, `REQ_REL_AGENTPOLICY`, `REQ_REL_BRANCHNAMING`, `REQ_REL_BRANCHRETENTION`, `REQ_REL_NOHOTFIX`, `US_DEV_CONVENTIONS`, `US_REL_GITWORKFLOW`, `AREA_DEV` | No change | Returned by depth-2 impact from `REQ_REL_NEEDSCHECK`. No product code or `check_contract_needs.py` changes are in scope for Step 1; Admin assesses tooling impact in Infrastructure Impact. | — |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| Enable `vc_lacks_verifies` now; defer `req_lacks_incoming_verifies` and `story_lacks_incoming_validates` to Step 2 | Zero `vc` Needs exist today, so `vc_lacks_verifies` guarantees every new `vc` links outward without failing any of the 620 legacy Needs. Incoming mandatory-link warnings wait until the sequential `0.46.0` area-by-area rewrite completes. | `93c74265` |
| Keep `design` (`DES_`) optional and sparse; do not add an `adr` Need type | Per User decision (2026-12-30), `design` covers architectural decisions when needed without adding another Need type to maintain across specs and tooling. | `93c74265` |
| Model `verifies` as two `[[syspilot.diagram_edges]]` rows and one `enum` schema (`verifies_to_req_or_design`) | Mirrors `tracked_by` (`area -> root`, `story -> area`) so diagram metadata stays flat and endpoint validation enforces `vc -> req \| design` in one schema rule. | `93c74265` |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| none | — | accepted | No simpler alternative needed; flat `diagram_edges`, single `enum` schema, `vc_lacks_verifies`, and Step 2 deferral match the Intent and existing ontology conventions. | `93c74265` |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| Shared Needs oracle (`actor-context/jarvis/skills/syspilot.needs-check/scripts/check_contract_needs.py`) | No change | Dynamically reads `docs/Jarvis Ontology/ontology.toml` via `needs_from_toml` in `docs/conf.py` (`load_ontology`) and already defines `criteria_types = {"ac", "vc"}` (line 529). | `93c74265` |
| Docs build, CI workflows, `.gitignore`, packaging & scripts (`.github/`, `.gitignore`, `scripts/`, `test-environments/`, `.vscode/`, `docs/conf.py`, `docs/requirements.txt`, `packages/`) | No change | `git diff b7b273597b92a3859582538cea3a290e4d485cab HEAD --stat` over those paths is empty; `git check-ignore -v` exited `1` for `ontology.toml` and `ontology.md` (tracked); `docs/conf.py` already points `needs_from_toml` at `Jarvis Ontology/ontology.toml`. | `93c74265` |
| Automated checks & strict Sphinx (`npm run lint`, `npm run compile:packages`, Vitest, Sphinx HTML) | No change | All checks pass cleanly on `93c74265` without any tooling or dependency update. | `93c74265` |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect@Crew2 | `.\docs\build.ps1 -Clean` (strict Sphinx HTML + Needs + schema validation, `-W --keep-going`) | Exit 0; `Schema validation completed with 0 warning(s)`; all 8 warnings checks (`area_lacks_root`, `story_lacks_area`, `ac_lacks_validates`, `vc_lacks_verifies`, `story_lacks_incoming_implements`, `req_lacks_outgoing_implements`, `design_lacks_outgoing_details`, `doc_lacks_includes`) passed. | `93c74265` |
| Architect@Crew2 | `npx vitest run src/tests/purge-deprecated-and-stale-specs.test.ts src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | Exit 0; 4 files, 38 tests passed. | `93c74265` |
| Architect@Crew2 | `python -c "import tomllib, ..."` parsing `docs/Jarvis Ontology/ontology.toml` + `git diff --check` | Exit 0; types, extra_links, schemas, and diagram_edges match Intent; no whitespace/EOL issues. | `93c74265` |
| Admin@Crew2 | `npm run lint` + `npm run compile:packages` + `npx vitest run --testTimeout=60000 --maxWorkers=2 src/tests/purge-deprecated-and-stale-specs.test.ts src/tests/docs-workflow.test.ts src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts src/tests/manifest-invariant.test.ts src/tests/ahp-interface-surface.test.ts` | Exit 0; 0 lint errors/warnings, all 7 packages compiled, 7 files / 61 tests passed. | `93c74265` |
| Admin@Crew2 | `python -m sphinx -b html docs $tmp -W --keep-going -E -q` (temp output deleted) | Exit 0; zero warnings or errors. | `93c74265` |
| Technical Writer@Crew2 | Grep sweep of `README.md`, `CONTRIBUTING.md`, `.github/PULL_REQUEST_TEMPLATE.md`, `docs/user guides/`, `docs/userdocs/`, and `packages/{core,flow,kanban,mcp,pim,pim-outlook-com,recorder}/README.md` for `ontology\|VC_\|DES_\|specializes\|verifies\|\badr\b\|\bADR\b\|Verification Criterion\|optional/sparse` and `docs/design\|docs/requirements\|docs/userstories\|syspilot\|Jarvis Ontology\|Need` | 0 hits for ontology terms; `README.md`, `CONTRIBUTING.md`, and `.github/PULL_REQUEST_TEMPLATE.md` list only top-level `docs/userstories/`, `docs/requirements/`, `docs/design/` directories (unaffected by Step 1). No user-facing doc edits required. | `93c74265` |
| Tester@Crew2 | Temp-copy `docs/` mutation suite (`python -m sphinx -b html <tmp-docs> <tmp-out> -W --keep-going -E` + `tomllib` assertions on `ontology.toml`; temp dir removed in `finally`) | All 9 cases passed: `TOML_OK` (`vc`/`VC_`, no `adr`, `design`/`DES_`, `verifies`, `specializes`, `vc_lacks_verifies` present, `req_lacks_incoming_verifies` and `story_lacks_incoming_validates` absent, 3 new `diagram_edges`), control exit `0`, valid `vc -> req`/`design` exit `0`, valid `req -> req` `specializes` exit `0`; negative mutations exited `1` matching `vc_lacks_verifies`, `verifies_from_vc`, `verifies_to_req_or_design`, `specializes_between_reqs` (both bad source and bad target), and `Unknown directive type` (`.. adr::`). | `93c74265` |
| Tester@Crew2 | Full-suite gate: `npm test -- --testTimeout=120000 --maxWorkers=2` | Exit `1`: `135 passed \| 1 failed` (`136` files); `2,311 passed \| 2 failed \| 3 skipped` (`2,316` tests). Only `src/tests/ahp-worker-stall.test.ts` failed (2 worker-ready timeouts); `packages/core/out/ahpWorker.js` did not exist after `compile:packages`. | `93c74265` |
| Tester@Crew2 | Standalone rerun of `src/tests/ahp-worker-stall.test.ts` before and after `node packages/core/build.js` | Before `build.js`: `2 failed \| 2 passed` (same timeout, `ahpWorker.js` absent). After `node packages/core/build.js` (emits `packages/core/out/ahpWorker.js`, 151.8kb): `4 passed` (`32.89s`). Pre-existing `pretest` build-bundle gap outside Step 1 scope (`git status --short` clean). | `93c74265` |
| Tester@Crew2 | Spec-to-reference walkthrough of `docs/Jarvis Ontology/ontology.md` vs `ontology.toml` | Consistent: documents `vc` (`VC_`), optional/sparse `design` (no `adr`), `specializes` (`req -> req`), `verifies` (`vc -> req`/`design`), `ac`/`vc` status transitions, and Step 2 deferral of `req_lacks_incoming_verifies` and `story_lacks_incoming_validates`. | `93c74265` |
| Quality@Crew2 | Strict Sphinx HTML and fresh Needs export; re-run both recorded depth-2 Impact queries and shared Needs check against `b7b27359` | Strict Sphinx and Needs check exit 0. Impact returns 5 and 8 neighbors, respectively; every result and both roots have a disposition. | `693852fd` |
| Quality@Crew2 | MECE: same-document peers of both Impact roots. Trace: both directions, depth 2, using the same fresh export. Compare TOML, ontology reference, and boundary Needs against Intent. | MECE: 23 peers per root, no structural findings. Trace: 6 nodes and 6 edges for the Sphinx root; 9 nodes and 8 edges for the Needs-check root; no structural findings. The added rules apply to new links and criteria, not mandatory incoming links on legacy Needs. Graph checks do not prove endpoint enforcement; the Tester's valid and invalid fixtures cover that. | `693852fd` |
| Quality@Crew2 | Original baseline in a fresh clone: `npm ci --no-audit --no-fund`; `npm test -- --testTimeout=120000 --maxWorkers=2 src/tests/ahp-worker-stall.test.ts` without and then with `node packages/core/build.js` | Same two worker-readiness timeouts before bundling; all 4 tests pass after bundling. Runtime source, build/test scripts and dependency lockfile are unchanged by Step 1. | `b7b27359` |
| Quality@Crew2 | Full suite after `node packages/core/build.js`: `npm test -- --testTimeout=120000 --maxWorkers=2`; existing Crew2 install and separate fresh clones of branch and baseline | Existing Crew2 install (Vitest 4.1.7): 2,313 passed, 3 skipped. Lockfile installs (Vitest 4.1.12): both branch and baseline report 2,312 passed, 3 skipped and 1 failed, the same PIM attachment test. All ontology checks and worker tests pass; the inherited failure is separate from this change. | `693852fd`, `b7b27359` |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | — | Final approval | Quality@Crew2 | Proceed; no Step 1 findings. The two inherited test issues are separate follow-ups. User Validation remains `n/a` as recorded; no new User execution is claimed. | `693852fd` |
