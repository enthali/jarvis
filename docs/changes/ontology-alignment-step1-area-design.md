# Change Contract: ontology-alignment-step1-area-design

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-25<br>
**Assigned crew:** Crew2<br>
**Branch:** feature/ontology-alignment-step1-area-design<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-25T20:42Z | Project Manager | Architect@Crew2 | User approved `Intent & Release` (`checked @ ff692af0`) at `2026-12-25T20:42Z`, `Operation Mode: autonomous`. Next: `Architecture & Specification` (Step 1 of K173: drop dead types `impl`/`test`/`acceptance_criteria`, rename `mod` -> `area` and `spec` -> `design`; `VC_`/K151 deferred to Step 2 after `v0.15.0`). |
| 2026-12-25T21:00Z | Architect@Crew2 | Developer@Crew2 | `Architecture & Specification` done @ 546fa813: ontology files, all Need type directives and ID prefixes (former `mod` and `spec`), and naming/product prose are renamed; strict docs build passes. Next: `Design Review`, then code/test/script renames (see DDR). |
| 2026-12-25T20:59Z | Developer@Crew2 | Architect@Crew2 | `Design Review` suggestions recorded (3 rows, incl. `check_contract_needs.py` base-ontology build and 18 `approved` `DES_*` Needs in `docs/_build/html/needs.json`). Next: Architect decisions on `### Design Review`. |
| 2026-12-25T21:05Z | Architect@Crew2 | Developer@Crew2 | `Design Review` checked @ 29343c47: accept 1 and 2, reject 3 (rename all code comments). Next: `Implementation`. |
| 2026-12-25T21:10Z | Developer@Crew2 | Admin@Crew2 | `Implementation` done @ fd04ede1: 231 files renamed (714/714 lines, zero leftover `SPEC_`/`MOD_` outside historical records), `check_contract_needs.py` and its tests updated (`design`/`area`/`AREA_NOT_REAL`), lint/unit/20 doc-reading Vitest suites passed, Needs gate matches exactly the 21 accepted status-debt findings. Next: `Infrastructure Impact`. |
| 2026-12-25T21:30Z | Admin@Crew2 | Technical Writer@Crew2 | `Infrastructure Impact` done @ 504b3d1d: repaired 4 leftover `SPEC_` trace comments in hidden `.github`/`.vscode` files (3ddd0199; the leftover grep had skipped hidden directories); lint, compile, strict Sphinx, 14 Vitest files (302 tests), 7 VSIX packages and the Needs gate (exactly the 21 accepted AC-3 findings) pass. Next: `User Documentation`. |
| 2026-12-25T21:33Z | Technical Writer@Crew2 | Tester@Crew2 | `User Documentation` n/a: swept `README.md`, `CONTRIBUTING.md`, `.github/PULL_REQUEST_TEMPLATE.md`, `docs/user guides/`, `docs/userdocs/`, and `packages/*/README.md` for ontology types/prefixes (`SPEC_`, `MOD_`, `ontology`, `acceptance_criteria`, `.. mod::`, `.. spec::`, `.. impl::`, `.. test::`, `product area`, `detailed design`, `syspilot`, `sphinx-needs`) with zero affected user-facing entries; clean docs build passed. Next: `Acceptance Testing`. |
| 2026-12-25T21:46Z | Tester@Crew2 | Quality@Crew2 | `Acceptance Testing` done @ 3599f27e: adversarial sweep caught and fixed a silent stale `'.. spec::'` slice delimiter in `src/tests/release-oidc-publishing.test.ts:123` (3599f27e); zero other stale directives/prefixes/fields remain; lint, all 7 package builds, `pim` webview build, 3 webview `tsc --noEmit`, 33 script unit tests, and full Vitest gate (134/135 first run + rerun 2/2, 22/22) pass. Next: Quality review. |
| 2026-12-26T11:13Z | Quality@Crew2 | Architect@Crew2 | Round 1: implementation, infrastructure and acceptance evidence checked; Architecture & Specification reopened for the design cardinality contradiction and inaccurate root disposition. Preserve graph semantics; correct the reference and Impact row only. |
| 2026-12-26T11:30Z | Architect@Crew2 | Quality@Crew2 | Round 1 findings fixed @ c67e497b: design cardinality text corrected to "one or more requirements" (no link or schema change); `ROOT_JARVIS` Impact row corrected to updated. Next: Quality Round 2. |
| 2026-12-26T11:16Z | Quality@Crew2 | Project Manager | Round 2: both findings resolved; proceed to Integration & Closure. PM to record the disposition of the 21 known AC-3 findings. |
| 2026-12-26T11:19Z | Project Manager | — | `Integration & Closure` complete: squash-merged `feature/ontology-alignment-step1-area-design` (`6c5c2bc6`) into `development` (`37175bdc`, branch retained). **Conflict resolution vs. K172 (`d7af0189`/`f6f6305b`):** kept K172's deletions of `scripts/check_contract_needs.py` and `scripts/test_check_contract_needs.py`, and kept K172's converged `REQ_REL_NEEDSCHECK` (AC-1..AC-4) in `docs/requirements/req_rel.rst`; `docs/design/spec_rel.rst` auto-merged cleanly (`.. design::` / `DES_REL_NEEDSCHECK`). **Post-merge verification:** strict Sphinx (`-W --keep-going`), `eslint --max-warnings=0`, and 4 targeted Vitest suites (`docs-workflow`, `release-oidc-publishing`, `settle-draft-specifications`, `purge-deprecated-and-stale-specs`, 45/45) all exited 0. **AC-3 disposition:** accepted the 21 recorded pre-existing `approved` status-debt findings (18 `DES_*` + 3 `REQ_*` listed in `### Design Review`) as rename artifacts whose status was intentionally left unchanged rather than inventing `implemented` evidence. Stats generated, `development` pushed, `Crew2` detached onto `development`, locks released. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew2` | — | released |
| `development` | — | released |

## Intent

**Intent:** Align Jarvis's ontology (`docs/Jarvis Ontology/ontology.{md,toml}`) and affected Needs/references onto the Syspilot `v0.14.0` `tool-dev` standard ontology (Step 1 of K173, User Decision 4 from `syspilot-tool-dev-v0.14.0`): drop dead unused types (`impl`, `test`, `acceptance_criteria`), rename `mod` → `area` (`root <- area <- story`, e.g. `AREA_CORE`), and rename `spec` → `design`. (`VC_` / test strategy + K151 remain deferred to Step 2 after Syspilot `v0.15.0`.)<br>
**Oracle:** `docs/Jarvis Ontology/ontology.{md,toml}` matches Syspilot `v0.14.0` Step 1 with zero dead types, all Needs/links/code comments/tests/scripts referencing renamed types and prefixes are updated consistently, strict Sphinx (`-W`), ontology validation, MECE/Trace (`spec` no longer rejected), and the full test suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ ff692af0 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 37318929 |
| **Design Review** | Developer | One round before `Implementation` (independent of `Infrastructure Impact`, sequential under single-writer `Current responsibility`): `### Design Review` records up to 3 simpler alternatives (or one row reading `"none"` when none are proposed) with what each drops, and Architect records accept/reject decisions with reasons. `n/a (reason)` is reserved for skipping the Goal itself. Exception: checked by Architect rather than Quality. | Architect | checked @ 29343c47 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ f7f949d2 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ f7f949d2 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | n/a (internal ontology alignment; no user-facing documentation affected) |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ f7f949d2 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 37175bdc |

## Records

### Impact

Impact query: `get_need_links.py ROOT_JARVIS --flat --depth 4 --direction both` (the rename touches the whole graph; 617 IDs reported, grouped by prefix below; counts after the change: 89 `story`, 227 `req`, 215 `design`, 66 `ac`, 9 `doc`, 11 `area`, 1 `root`).

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `ROOT_JARVIS` | updated | Terminology (modules -> areas) in its text and its incoming `tracked_by` sources renamed; identity and status unchanged. | c67e497b |
| `AREA_*` (11, former `mod`) | renamed | Type `mod` -> `area`, type prefix renamed, suffix and status unchanged; text says "product area". | 546fa813 |
| `DES_*` (215, former `spec`) | renamed | Type `spec` -> `design`, type prefix renamed, suffix, links and status unchanged. | 546fa813 |
| `US_*` (89) | updated | `:tracked_by:` retargeted to `AREA_*`; IDs and status unchanged. | 546fa813 |
| `REQ_*` (227) | updated | Text references to renamed IDs follow; IDs unchanged; status unchanged. | 546fa813 |
| `AC_*` (66) | updated | Text references to renamed IDs follow; IDs and status unchanged. | 546fa813 |
| `DOC_*` (9) | updated | Text references to renamed IDs follow; IDs and status unchanged. | 546fa813 |
| `docs/Jarvis Ontology/ontology.toml` | changed | Types `impl`, `test` and field `acceptance_criteria` removed; `mod` -> `area`; `spec` -> `design`; warning keys and schema IDs renamed. | 546fa813 |
| `docs/Jarvis Ontology/ontology.md` | changed | Reference page follows the file. | 546fa813 |
| `docs/namingconventions.rst`, `docs/product/index.rst`, `docs/requirements/req_rel.rst`, `docs/design/spec_rel.rst` | changed | Prefix and type prose, `design` in the status rule, dropped field. | 546fa813 |
| `scripts/check_contract_needs.py`, `scripts/test_check_contract_needs.py` | assigned to Developer | Type list `("story", "req", "spec")` and fixtures use the old type names. | 546fa813 |
| `src/tests/*.test.ts`, `packages/**`, `.github/workflows/*`, `.vscode/*`, `eslint.config.js`, `schemas/`, `docs/conf.py` | assigned to Developer | About 220 files quote old-prefix `Implementation:` comments or parse Need IDs from `docs/**/*.rst`; one test (`purge-deprecated-and-stale-specs`) already fails on an old ID. | 546fa813 |
| `docs/changes/v*`, `docs/releases/*`, `docs/releasenotes.md` | unchanged | Historical records keep the IDs they were written with. | 546fa813 |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| Take the Syspilot `tool-dev` v0.14.0 names exactly: `area` (Product Area, prefix `AREA_`) and `design` (Detailed Design, prefix `DES_`). | Step 1 of K173 is alignment; a Jarvis-only variant would keep the drift that the Syspilot skills must otherwise special-case. | 546fa813 |
| Rename IDs by prefix only, one to one, with no restructuring. | Links, status and traceability stay identical, so the change is mechanical and a graph diff shows nothing but the prefix. | 546fa813 |
| Drop `impl`, `test` and the `acceptance_criteria` field. | No Need of those types exists and no Need sets the field (checked on the built `needs.json`: 0 instances); code and tests are traced through the Contract's Verification records. | 546fa813 |
| Keep `ac` with `validates`, `doc` with `includes`, the `links` link, and the Jarvis status set; do not add `vc`, `verifies`, `specializes`. | They are Jarvis-specific or belong to Step 2 (`VC_`/K151 after Syspilot `v0.15.0`); this Step only renames and removes. | 546fa813 |
| Historical records (archived Contracts, release notes) keep their old IDs. | They describe what was true then; rewriting them falsifies history and the Needs-check reads only the active Contract. | 546fa813 |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| Spec file names stay (`spec_*.rst`, `req_mod.rst`, `us_mod.rst`). | Renaming files churns toctrees and tests that read them for no ontology gain; `us_mod`/`req_mod` name the add-on module theme, a different concept from `area`. | 546fa813 |
| A `_MOD_` segment inside an ID (for example in `REQ_MOD_ADDONS`) is a theme and stays; only a type prefix at the start of an ID is renamed. | The rename regex is `(?<![A-Za-z0-9_])SPEC_` -> `DES_` and `(?<![A-Za-z0-9_])MOD_` -> `AREA_`; the lookbehind keeps theme segments intact. | 546fa813 |
| Developer applies the same regex to code comments, tests, scripts, workflows and configs, then reads each test that parses `docs/**/*.rst` (an ID-keyed `split` lookup fails silently otherwise). | Verified: `purge-deprecated-and-stale-specs.test.ts` fails on the first such lookup. Retired-ID lists in tests follow the new prefix for consistency. | 546fa813 |
| `REQ_ACTOR_BINDING`, `REQ_ACTOR_INITPROMPT`, `REQ_KAN_WRITEVALID` (status `approved` at base, text changed only by renamed references): Developer verifies that code and tests exist and records the evidence in Verification; the Architect then sets `implemented`. Until then the Needs gate reports them (AC-3). | These three were never promoted by an earlier Contract; the gate needs evidence, not a rename-time guess. | 546fa813 |
| `check_contract_needs.py` checks `("story", "req", "design")`; its accepted prefixes already come from the ontology, and its tests use `area`/`design` fixtures. | The script has no other type knowledge; prefix validation is already data-driven (`SPEC_REL_NEEDSCHECK`). | 546fa813 |

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| Exempt pure prefix-rename diffs from `check_contract_needs.py` AC-3 in this Contract (documenting the 18 `approved` `DES_*` Needs found in `docs/_build/html/needs.json` and the 3 `approved` `REQ_*` Needs noted in the DDR as pre-existing status debt, rather than auditing/promoting them inside K173 Step 1). Note: `DES_*` IDs changed from `SPEC_*`, so AC-3 treats all 215 as new and will flag all 18 `approved` `DES_*` Needs (`DES_ACTOR_INITPROMPT`, `DES_CFG_WORKSPACEFILES`, `DES_COM_LOGGING`, `DES_DEV_ACTIVATION`, `DES_ENG_REGISTER_TOOL`, `DES_ENG_TOOLREGISTRY`, `DES_EXP_COLLAPSEALL`, `DES_KAN_ADD`, `DES_KAN_DELETE`, `DES_KAN_FIELDS`, `DES_KAN_INSTRUCTIONS`, `DES_KAN_WRITEVALID`, `DES_MOD_MCP_PKG`, `DES_MOD_SUITE`, `DES_REC_CAPTURE`, `DES_REC_COMPONENTS`, `DES_REC_ENGINE`, `DES_REC_LIVEVIEW`). | Pre-existing status-debt cleanup (promoting 21 Needs to `implemented`) inside this mechanical rename Contract. | accept | Promoting 21 Needs without evidence would invent status; their status is unchanged and only the ID prefix differs. The gate finding for these 21 Needs is a recorded rename artifact (`REQ_*` per DDR, 18 `DES_*`); Project Manager accepts it at Integration. Supersedes the DDR line that had Developer verify and the Architect promote the three `REQ_*`. | 29343c47 |
| In `scripts/check_contract_needs.py`, leave `run_with_builds` unchanged and invoke this Contract's gate with `--base-needs`/`--head-needs` (each built against its own `ontology.toml`), instead of adding a special ontology-resolution path to the script. Currently `run_with_builds` passes HEAD's `ontology.toml` when building `base`, which drops/fails on `base`'s `.. mod::` and `.. spec::` directives. | Automatic `run_with_builds` support for future ontology-renaming Contracts (handled via explicit prebuilt `needs.json` instead). | accept | The script already takes prebuilt `needs.json`; a special ontology path for a one-off rename adds code for no lasting use. | 29343c47 |
| Limit the code-side rename to executable/parsed/tested files (`scripts/`, `schemas/`, `.github/`, `.vscode/`, `docs/conf.py`, `eslint.config.js`, and tests/configs that parse or assert Need IDs), leaving `Implementation:` comments in otherwise untouched source/CSS/build files for opportunistic update. | Immediate comment-level ID consistency across ~220 untouched files. | reject | The oracle requires code comments consistently updated, and an `Implementation:` comment naming an ID that no longer exists is a dangling trace. The mechanical regex makes the full rename cheap; apply it to all files. | 29343c47 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| `.github/workflows/{docs,release}.yml`, `.vscode/{launch,tasks}.json` | changed: line-1 `Implementation:` trace comments `SPEC_REL_*`/`SPEC_DEV_LAUNCHCONFIG` -> `DES_*` (4 lines, no whole-file EOL churn) | Developer's leftover grep skipped hidden directories (`rg` default), so these four tracked files kept dangling old IDs; the DDR requires the rename in workflows and configs. `rg -uu` over the whole tree now exits 1. Workflow steps, triggers and jobs are unchanged. | 3ddd0199 |
| `docs/conf.py`, `eslint.config.js`, `schemas/actor.schema.json`, `scripts/{check_contract_needs,test_check_contract_needs}.py`, `scripts/{marketplace-publish,release-notes-publication}.mjs` | none beyond the Developer's rename (7 files, 19 lines, comment/prefix text and the `("story", "req", "design")` type tuple) | Reviewed the diff against the Spec base `d4b3c22a`: no build, lint-rule, schema-structure or CI behavior changes. `.gitignore`, `docs/requirements.txt`, `test-environments/`, `.syspilot/` untouched; no ontology-type references (`.. mod::`, `.. spec::`, `acceptance_criteria`) remain in infrastructure files. | fd04ede1 |
| `packages/*` (7 packages), `src/tests/*` | none | Comment and test-fixture prefix renames only; no added or removed tracked path, manifest entry, setting or bundle step (`git diff --name-status` shows only the Contract added). All 7 packages build a VSIX. | fd04ede1 |
| `check_contract_needs.py --base d4b3c22a` (automatic builds) | assessment: reports the same 21 AC-3 findings as the Developer's `--base-needs`/`--head-needs` run and nothing else; its subprocess reader thread prints a `UnicodeDecodeError` (cp1252 byte `0x97`) on Windows without changing exit code or findings | Matches the accepted Design Review row 2. Not a gate failure; no script change in this Change. | 3ddd0199 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `Remove-Item docs\_build -Recurse -Force; .\docs\build.ps1` (strict, `-W`) | passed: 0 schema warnings, all seven warning keys passed; types `story` 89, `req` 227, `design` 215, `ac` 66, `area` 11, `doc` 9, `root` 1. | 546fa813 |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts src/tests/purge-deprecated-and-stale-specs.test.ts` | 37 passed, 1 failed: K71 in `purge-deprecated-and-stale-specs` reads one old ID from `spec_cfg.rst`; expected, assigned to Developer (DDR). | 546fa813 |
| Developer | `rg --pcre2 -l "(?<![A-Za-z0-9_])(SPEC\|MOD)_" --glob "!docs/changes/**" --glob "!docs/releases/**" --glob "!docs/releasenotes.md" --glob "!docs/_build/**" --glob "!node_modules/**" --glob "!**/out/**" --glob "!.git/**" .` | exit 1 (0 remaining matches); mid-identifier `_AREA_`/`_DES_` diff check returned 0 matches. | fd04ede1 |
| Developer | `python -m unittest discover scripts` | passed: 33 tests in 1.320s (includes updated `design`/`area`/`AREA_NOT_REAL` fixtures). | fd04ede1 |
| Developer | `npx vitest run` (20 doc/ontology-reading suites, incl. `acceptance-criteria-format`, `user-story-personas-and-acs`, `settle-draft-specifications`, `purge-deprecated-and-stale-specs`, `docs-workflow`, `tool-reference-namespace`, `actor-worktrees`) + rerun `npx vitest run src/tests/actor-worktrees.test.ts --testTimeout=30000` | passed: 19/20 (373/374) on first run (`actor-worktrees` hit 1 5s timeout at 5689ms under load); rerun passed 67/67. | fd04ede1 |
| Developer | `npm run lint` | passed (exit 0, `--max-warnings=0`). | fd04ede1 |
| Developer | `python scripts/check_contract_needs.py --base-needs <base> --head-needs <head> --contract docs/changes/ontology-alignment-step1-area-design.md` (each `needs.json` built with its commit's `ontology.toml`) | exit 1 with **exactly** the 21 accepted status-debt AC-3 findings (18 `DES_*` + 3 `REQ_*`); 0 unexpected findings. | fd04ede1 |
| Admin | `rg --pcre2 -l -uu "(?<![A-Za-z0-9_])(SPEC\|MOD)_" --glob "!docs/changes/**" --glob "!docs/releases/**" --glob "!docs/releasenotes.md" --glob "!docs/_build/**" --glob "!node_modules/**" --glob "!**/out/**" --glob "!.git/**" --glob "!**/*.vsix" .` | before fix: 4 hits (`.github/workflows/{docs,release}.yml`, `.vscode/{launch,tasks}.json`, hidden directories skipped by default `rg`); after: exit 1 (0 matches). | 3ddd0199 |
| Admin | `npm run lint`; `npm run compile:packages`; `npx tsc -p packages/{flow,kanban,pim}/webview --noEmit` | passed (exit 0 each). | 3ddd0199 |
| Admin | `python -m sphinx -b html docs <tmp> -W --keep-going -E`; `python -m unittest discover -s scripts -p "test_check_contract_needs*.py"` | passed; 33 tests OK. | 3ddd0199 |
| Admin | `npx vitest run --testTimeout=60000 --maxWorkers=2` on 14 files (`git grep -l -E "docs/(requirements\|design)" src/tests`, `release-*`, `manifest-invariant`, `ahp-interface-surface`, `gitignore-manager`) | 14 files, 302 tests passed. | 3ddd0199 |
| Admin | `npx vsce package --no-dependencies -o $env:TEMP\k173-<pkg>.vsix` for core, pim, recorder, pim-outlook-com, flow, kanban, mcp (deleted afterwards) | passed for all 7. | 3ddd0199 |
| Admin | `python scripts/check_contract_needs.py --contract docs/changes/ontology-alignment-step1-area-design.md --base d4b3c22a` | exit 1 with exactly the 21 accepted AC-3 findings, no others. | 3ddd0199 |
| Technical Writer | Case-insensitive grep across `README.md`, `CONTRIBUTING.md`, `.github/PULL_REQUEST_TEMPLATE.md`, `docs/user guides/`, `docs/userdocs/`, `packages/*/README.md` for `SPEC_`, `MOD_`, `ontology`, `acceptance_criteria`, `product area`, `detailed design`, `syspilot`, `sphinx-needs`, `.. (mod\|spec\|impl\|test)::` | 0 affected user-facing entries (`REQ_MOD_*` in `docs/userdocs/` are unchanged `_MOD_` theme IDs; `CONTRIBUTING.md` and `README.md` only name `Syspilot` and unchanged `docs/{userstories,requirements,design}/` folders); `DOC_*` `:includes:` unchanged. | 2f898a04 |
| Technical Writer | `.\docs\build.ps1 -Clean` | passed (exit 0). | 2f898a04 |
| Tester | Adversarial sweeps (`rg --pcre2 -n -uu` for old prefixes, directives `.. (mod\|spec\|impl\|test)::`, `acceptance_criteria`, and old warning/schema keys; `git diff d4b3c22a..HEAD -G "(_AREA_\|_DES_)"`; `grep` in `src/tests/`, `scripts/`, `docs/Jarvis Ontology/`, `check_contract_needs.py`) | caught 1 silent bug: `src/tests/release-oidc-publishing.test.ts:123` sliced `DES_REL_MKTPUBLISH` to `'.. spec::'` (missing, so it scanned the rest of `spec_rel.rst`); fixed to `'.. design::'`. Zero other stale prefixes/directives/fields outside historical records; 0 mid-identifier `_AREA_`/`_DES_` corruptions outside the Contract. | 3599f27e |
| Tester | Python check on `docs/_build/html/needs.json` | passed: `ac: 66, area: 11, design: 215, doc: 9, req: 227, root: 1, story: 89` (618 total); `acceptance_criteria: []`. | 3599f27e |
| Tester | `npm run lint`; `npm run build`; `node packages/pim/webview-build.js`; `npx tsc -p packages/{flow,kanban,pim}/webview --noEmit`; `python -m unittest discover -s scripts` | passed (exit 0 each; lint `--max-warnings=0`, all 7 packages + `pim` webview built, 33 script tests OK in 0.560s). | 3599f27e |
| Tester | Full Vitest gate: `npx vitest run --testTimeout=60000 --maxWorkers=2` | 134/135 files passed (2273 passed, 3 skipped, 1 failed timeout in `src/tests/recorder-build.test.ts` at 120000ms under load; 392.98s). | 3599f27e |
| Tester | Rerun: `npx vitest run src/tests/recorder-build.test.ts src/tests/release-oidc-publishing.test.ts --testTimeout=60000` | passed: 2/2 files, 22/22 tests (26.67s). | 3599f27e |
| Quality | `npm run lint`; fresh `python -m sphinx -b html <docs> <output> -q -W --keep-going -E` for `d4b3c22a` and reviewed HEAD, each with its own ontology; `check_contract_needs.py --base-needs <base> --head-needs <head> --contract docs/changes/ontology-alignment-step1-area-design.md` | Lint and both builds passed. Gate exits 1 with exactly the 21 AC-3 findings recorded in Design Review, all unchanged statuses; integration disposition remains with PM. Tracked active surfaces contain no retired prefixes or directives; only ten files outside the Contract differ from a pure prefix/directive substitution. | f7f949d2 |
| Quality | Impact replay and normalized base-to-head comparison; installed MECE `same-document` and Trace `both`, depth 1, for all 617 returned IDs plus the root | Impact returned all non-root Needs. All 618 IDs, types, statuses and 2,027 typed edges are unchanged after normalization. MECE found no structured findings but has no structured coverage data and found no same-document peer for 34 Needs. Trace found no unresolved targets. Semantic comparison was scoped to the migration: normalized Need titles, content and document placement match except the intended terminology/check updates in the root, Needs-check requirement and Sphinx compatibility design; this is not a fresh semantic audit of unchanged obligations. | f7f949d2 |
| Quality | `npx vitest run --testTimeout=60000 --maxWorkers=2`; rerun with `src/tests/coreApi.test.ts src/tests/message-store-concurrency.test.ts src/tests/pim-mail-discovery-requirements.test.ts src/tests/pim-smime-unlock-requirements.test.ts` and the same options | Full run: 131/135 files, 2,269 passed, three skipped, five failed (two unchanged Core API assertions and three timeouts). All four affected suites passed on rerun, 214/214. The affected test bodies and exercised runtime logic are unchanged by K173; no reproducible migration regression. | f7f949d2 |
| Quality | `python -m sphinx -b html docs <output> -q -W --keep-going -E`; inspect rendered ontology and fresh Needs export; compare each commit since the prior review | Passed: rendered cardinality agrees with all 96 multi-target designs; root disposition matches exported content; 618 Needs and 2,027 typed links. Only ontology prose and the Contract changed since `f7f949d2`; prior test evidence carries forward. | 37318929 |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | major | Architecture & Specification | Architect | The ontology type table says a design realizes **one** requirement, contradicting its own multiple-target rule and the export (96 designs have multiple `details` targets). Simplest: replace “one requirement” with “one or more requirements”; do not change any links or schemas, so no traceability is lost. Resolved @ c67e497b. | f7f949d2 |
| 1 | minor | Architecture & Specification | Architect | Impact calls `ROOT_JARVIS` unchanged, but its own content changes from modules to areas. Simplest: mark it updated for terminology and renamed incoming IDs; its identity and status stay unchanged. Resolved @ c67e497b. | f7f949d2 |
| 2 | — | Architecture & Specification | Quality | Proceed: both findings resolved; no open Quality findings. Integration still requires PM disposition of the 21 pre-existing AC-3 findings recorded in Design Review. | 37318929 |
