# Change Contract: ontology-mod-and-doc-needs

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-12-18<br>
**Assigned crew:** Crew2<br>
**Branch:** feature/ontology-mod-and-doc-needs<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-18 19:05 | Project Manager | Architect | User approved Intent & Release (autonomous) at 2026-12-18 19:05; handing over for Architecture & Specification (K136: keep MOD, add doc Needs & typed links, no deprecated). |
| 2026-12-18 19:25 | Architect | Admin | Ontology extended (`doc`/`DOC_`, `implements`, `details`, `includes`, `realized_by`, obligations and schemas) and all 261 `implements` and 372 `details` links of `req`/`spec` Needs migrated mechanically; strict docs build clean. Admin assesses infrastructure and tooling. |
| 2026-12-18 19:40 | Admin | Developer | No infrastructure change needed (CI, `conf.py`, scripts, packaging unchanged; strict docs build, lint and 29 script tests pass). Developer fixes the K25 test in `purge-deprecated-and-stale-specs.test.ts` (read `:implements:`); Technical Writer adds `docs/userdocs/index.rst` and the `docs/index.rst` entry with the first `doc` Need. |
| 2026-12-18 19:16 | Developer | Technical Writer | K25 test in `purge-deprecated-and-stale-specs.test.ts` now reads `:links:` and `:implements:` (the story trace); no other code change. Technical Writer adds `docs/userdocs/index.rst`, the `docs/index.rst` entry and the first `doc` Need. |
| 2026-12-18 19:20 | Technical Writer | Tester | Added `docs/userdocs/index.rst`, the `docs/index.rst` entry, and 9 `doc` Needs covering all user-facing documentation surfaces; updated `docs/Jarvis Actors/Technical Writer.md` and TW memory to use `doc` Needs as the ownership map; strict Sphinx build clean (0 warnings). Handing over for Acceptance Testing. |
| 2026-12-18 19:40 | Tester | Quality | Schema mutation checks (11 of 12 rejected; only a wrong ID prefix is unenforced, no defect), doc-Need coverage sweep (open point: user-guide index and package READMEs unmapped) and full-suite gate (lint 0, 29 script tests, 1793 Vitest passed at `--testTimeout=60000`, strict docs build 0) recorded in Verification. Default 5 s timeout fails `pim-mail-api` and, under load, `gitignore-manager`; both untouched by this Change. |
| 2026-12-18 19:45 | Quality | Architect | Round 1 blocked on F1 (Major): `check_contract_needs.py` exits 1 on bare tokens `DOC_` and `US_PIM` in `### Impact` (AC-9). `Architecture & Specification` reopened; `Infrastructure Impact`, `Implementation`, `User Documentation`, and `Acceptance Testing` checked @ bc6a9908; MECE/Trace clean. |
| 2026-12-18 20:00 | Architect | Quality | F1 fixed (family wildcards in `### Impact`); handing back for Round 2. |
| 2026-12-18 22:57 | Quality | Project Manager | Round 2 `proceed` (`56a81015`) and User Validation accepted ("approved", review-only) at 2026-12-18 22:56; all 6 active Goals checked. Handing over for Integration & Closure. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew2 | Project Manager | released |
| `development` | Project Manager | released |

## Intent

**User story:** As the Jarvis team and users navigating Jarvis documentation, we want Jarvis's ontology (`docs/Jarvis Ontology/ontology.toml`) and documentation workflow to keep Jarvis's `MOD` module hierarchy for orientation while adopting Syspilot `v0.13.0`'s `doc` Need type, document links, and typed Requirement/Design links — without introducing a `deprecated` status (Git history suffices) — so Technical Writer documentation, graph traceability, and strict Sphinx-Needs validation align cleanly.<br>
**Scope:** Included: `docs/Jarvis Ontology/ontology.toml` and `docs/Jarvis Ontology/ontology.md` (keep `MOD` and its `tracked_by` hierarchy; add `doc` Need type and document links; align typed Requirement/Design links and `[needs.warnings]` / schema rules; keep the 5-status vocabulary without `deprecated`); migrating affected existing Needs under `docs/`; updating `docs/Jarvis Actors/Technical Writer.md` once `doc` Needs replace the temporary memory-based document map; and adapting any affected scripts or tests (`scripts/check_contract_needs.py`, `scripts/test_check_contract_needs*.py`, `src/tests/`). Excluded: adding `deprecated` status (explicitly excluded by User; Git history suffices), selective verification strategy (K137), and extension runtime code under `packages/*`.<br>
**Observable outcome:** `docs/Jarvis Ontology/ontology.toml` retains `MOD` and adds `doc` Needs plus typed Requirement/Design links without `deprecated`; existing Needs, ontology docs, Technical Writer doc-Need coverage, and affected scripts/tests conform to the updated schema; strict Sphinx build (`python -m sphinx -b html docs docs/_build/html -W --keep-going -E`), `npm run lint` (0 errors, 0 warnings), `scripts/test_check_contract_needs*.py`, `scripts/check_contract_needs.py`, and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 70862e50 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ a65ee5b8 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ bc6a9908 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ bc6a9908 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ bc6a9908 |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ bc6a9908 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | checked @ 56a81015 |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 45dc26c5 |

## Records

### Impact

Impact query: `get_need_links.py REQ_REL_NEEDSCHECK` and `SPEC_REL_NEEDSCHECK`; both directions; depth 2 (`--flat`). The ontology has no Needs of its own; the migration covers every `req` and `spec` Need by rule and is recorded separately below.

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_REL_NEEDSCHECK`, `SPEC_REL_NEEDSCHECK` | unchanged | The check reads `[[needs.types]]` prefixes from the head ontology (AC-9), so the new `DOC_*` prefix is accepted without a change; links are ignored by its content comparison. | 9f7c06a8 |
| `US_REL_GITWORKFLOW`, `REQ_REL_AGENTPOLICY`, `REQ_REL_BRANCHNAMING`, `REQ_REL_BRANCHRETENTION`, `REQ_REL_NOHOTFIX`, `US_DEV_CONVENTIONS`, `MOD_DEV` | unchanged | Neighbours only; their text and statuses do not depend on link names. Their `:links:` became `:implements:`/`:details:` by the migration rule. | 9f7c06a8 |
| all 210 `req` and 196 `spec` Needs in `docs/requirements/` and `docs/design/` | modified (links only, status unchanged) | Story targets of a requirement's `:links:` moved to `:implements:`, requirement targets of a specification's `:links:` to `:details:` (261 and 372 links); other targets stay in `:links:`. `SPEC_AUT_HEARTBEAT_COMMAND_SOFTSKIP` gained `:details: REQ_AUT_JOBEXEC`, because every spec needs one `details`. | 9f7c06a8 |
| `docs/Jarvis Ontology/ontology.toml`, `ontology.md` | modified | `doc` type, `implements`/`details`/`includes` links, `realized_by` option, four obligations, six endpoint schemas; `MOD` hierarchy, 5 statuses and `relates_to` unchanged, no `deprecated`. | 9f7c06a8 |
| `src/tests/purge-deprecated-and-stale-specs.test.ts` (K25 test reads `:links:` for `US_PIM_*`) | outside the script's reach; needs Developer | `REQ_OLK_*` now carry their story under `:implements:`; the test fails until it reads `:implements:` too (1 failure: `REQ_OLK_COMBRIDGE`). | 9f7c06a8 |
| `scripts/test_check_contract_needs*.py`, `scripts/check_contract_needs.py` | outside the script's reach; no change expected | The script ignores links; Developer confirms against the full suite. | 9f7c06a8 |
| `docs/Jarvis Actors/Technical Writer.md`, TW memory map | outside the script's reach; needs Technical Writer | Replace the "until `doc` Needs are introduced" clause and the memory-held ownership map by `doc` Needs. | 9f7c06a8 |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| Keep the Jarvis type `spec` / `SPEC_` and name the link `details`; no rename to upstream `design` / `DES_`. | 196 IDs and every reference would change for no traceability gain; the link name matches upstream, so tooling reads it unchanged. Cheap to reverse later. | 9f7c06a8 |
| Adopt `implements` (req to story), `details` (spec to req) and `includes` (doc to req) with obligations: story has an incoming `implements`, req one `implements`, spec one `details`, doc one `includes`. | Impact analysis can follow the hierarchy by link name; the repository already satisfied all four rules after migration, so no Need needed a new link beyond one retired spec. | 9f7c06a8 |
| Do not adopt `vc`/`verifies` or the story-needs-`validates` obligation. | Jarvis traces verification through Contract Verification records and tests in `src/tests`, and only selected stories carry an `ac` (K137 covers verification strategy). Residual: no graph evidence of verification. | 9f7c06a8 |
| Keep `MOD`, `tracked_by` hierarchy, the five statuses and no `deprecated`. | User decision (K136). | 9f7c06a8 |
| Keep `links` as an untyped cross-reference without obligations; do not use `specializes`. | Req-to-req and spec-to-spec references are mostly dependencies, not a concrete-to-general relation; judging 300+ of them as `specializes` is out of scope. Residual: a later Change may type them. | 9f7c06a8 |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| Migrate links mechanically by endpoint type: story targets of a req and req targets of a spec become typed links, nothing else changes. | No semantic re-judgment, reversible, impact reach unchanged since all link kinds are traversed. Residual: a spec may "detail" a requirement it only references. | 9f7c06a8 |
| One `doc` Need per user-facing documentation surface (for example each guide in `docs/user guides/`), written by the Technical Writer in `docs/userdocs/doc_<surface>.rst`, with `realized_by` holding the repository-relative path and `includes` naming the requirements the surface explains. No `doc` Need is created by this Architecture step. | The Technical Writer owns what each surface explains; the ontology only fixes the shape. `doc_lacks_includes` fails the strict build for an empty `includes`. | 9f7c06a8 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| CI docs workflow `.github/workflows/docs.yml`, `docs/conf.py`, `docs/requirements.txt` | none | `git diff 6b54fa30 HEAD --stat -- .github .gitignore scripts test-environments .vscode packages docs/conf.py docs/requirements.txt` is empty. The ontology uses only mechanisms already in use (`needs_from_toml`, `[[needs.extra_links]]`, `needs.schema_definitions`, `needs.warnings`); the CI build installs the current `sphinx-needs`, and `needs.deprecated` stays suppressed in `conf.py`. Strict build `python -m sphinx -b html docs <tmp> -W --keep-going -E` exits 0 (19 s, proxy variables set; temp output deleted). | d5178728 |
| `scripts/check_contract_needs.py` and its tests | none | `python -m unittest discover -s scripts -p "test_check_contract_needs*.py"`: 29 tests OK. The script reads `[[needs.types]]` prefixes, so `DOC_` is accepted and links are ignored (`SPEC_REL_NEEDSCHECK`). Run on this Contract (`--base 9f7c06a8~1`) it reports `DOC_` and `US_PIM` in Impact as "not a Need"; the Impact record names these as prefixes without `*` (Architect wording; `DOC_*` and `US_PIM_*` are accepted family tokens). | d5178728 |
| Vitest suites reading Need files | none (one known failure, Developer) | `manifest-invariant`, `gitignore-manager`, `actor-worktrees`, `docs-workflow`, `kanban-cleanup`, `outlook-com-display-name-requirements`, `pim-actor-mail-indicators`, `pim-mail-attachment-requirements`, `release-oidc-publishing`: 212 tests pass. `purge-deprecated-and-stale-specs.test.ts` fails once (`REQ_OLK_COMBRIDGE`, K25 test reads `:links:`), as the Impact record states. `npm run lint` exits 0 with 0 warnings. | d5178728 |
| Docs build for the future `doc` Needs (`docs/index.rst`, `docs/userdocs/`) | open point for Technical Writer; no change now | The DDR places `doc` Needs in `docs/userdocs/doc_<surface>.rst`, but `docs/userdocs/` does not exist and `docs/index.rst` lists only family indexes. A `.rst` file outside every toctree warns and fails the `-W` build. The first `doc_*.rst` commit must add `docs/userdocs/index.rst` (explicit toctree, like `docs/requirements/index.rst`) and a `userdocs/index` entry in `docs/index.rst`. An empty index now would only add a toctree without members. | d5178728 |
| `.gitignore`, packaging (`packages/*`), VSIX, `.vscode`, `test-environments` | none | No `packages/` file changed; no new tracked path outside `docs/`; `docs/userdocs/` is not ignored by any rule. | d5178728 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Developer | `npx vitest run src/tests/purge-deprecated-and-stale-specs.test.ts --testTimeout=30000`; `npm run lint` | 14 tests pass (was 1 failure, `REQ_OLK_COMBRIDGE`); lint 0 warnings. No Needs changed status. | e50e6bcc |
| Technical Writer | `python -m sphinx -b html docs docs/_build/html -W --keep-going -E`; grep sweep across `README.md`, `CONTRIBUTING.md`, `docs/user guides/` | Strict build exit 0 (0 schema warnings; `doc_lacks_includes` passed) with 9 `doc` Needs under `docs/userdocs/`, `docs/index.rst` entry, and updated `docs/Jarvis Actors/Technical Writer.md`; no obsolete ontology references in user guides. | 2a0c47a6 |
| Tester | Schema mutation checks on a temp copy of `docs/` (strict build each, `-W --keep-going -E`): control exit 0; doc with empty or missing `includes` / missing `realized_by`, req without `implements`, spec without `details` each fail on `[needs.warnings]` obligations; `includes`/`details`/`implements` aimed at a story or req of the wrong type, `implements` leaving a spec, and status `deprecated` each fail with schema violations; unknown target ID fails `needs.link_outgoing`. 11 of 12 mutations rejected. | Pass. Observation, not a defect: a wrong ID prefix (`XDOC_` on a `doc`) is not rejected, because the prefix only generates IDs and no schema enforces it. | 93cb1649 |
| Tester | Coverage sweep: all 9 `doc` Needs carry `realized_by` pointing to an existing file; `docs/user guides/index.md` and the per-package READMEs have no own `doc` Need (`doc_pim` states it is kept in sync with the package READMEs). | Pass with an open point for Technical Writer/Architect: the user-guide index and package READMEs are unmapped surfaces; acceptable only if deliberately covered by their guide. | 93cb1649 |
| Tester | Full-suite gate: `npm run lint` (exit 0, 0 warnings); `python -m unittest discover -s scripts -p "test_check_contract_needs*.py"` (29 OK); `npx vitest run --testTimeout=60000` (110 files, 1793 passed, 3 skipped, 0 failed); strict docs build exit 0. | Pass. With the default 5 s timeout `pim-mail-api.test.ts` (`ensureScope ... timeout`, about 30 s of real work) and, under load, `gitignore-manager.test.ts` time out; the Change leaves both untouched (`git diff development...HEAD -- packages src` is one line in `purge-deprecated-and-stale-specs.test.ts`), so this is environmental. | 93cb1649 |
| Quality | MECE (`analyze_mece.py DOC_CORE --scope all-type`, 8 `doc` peers); Trace (`analyze_trace.py --direction both --depth 1` across all 9 `DOC_*` Needs = 155 edges; `--depth 2` on `SPEC_AUT_HEARTBEAT_COMMAND_SOFTSKIP` [19 neighbors] and `REQ_REL_NEEDSCHECK` [9 neighbors]); diff audit (`docs/requirements`, `docs/design`, `packages`, `src`); strict Sphinx build (`-W --keep-going -E`); `npm run lint`; `test_check_contract_needs*.py` (29 OK); `purge-deprecated-and-stale-specs.test.ts` (14/14); `check_contract_needs.py --base 70862e50~1`. | Partial fail (F1). MECE: 0 structural findings (limits: `semantic-content-review-required`, `structured-coverage-data-unavailable`); semantic review of all 9 `DOC_*` Needs clean (all `realized_by` targets exist; omitting `docs/user guides/index.md` pure nav index and synced package READMEs is KISS). Trace: 0 unresolved targets, 0 findings (limit: `semantic-content-review-required`); semantic review clean. Migration diff has 0 non-link lines in `docs/requirements/` and `docs/design/`; `packages/` untouched (VSIX n/a). Strict Sphinx, lint, 29 script tests, and K25 test pass. `check_contract_needs.py` exits 1 on `DOC_` and `US_PIM` in `### Impact` (AC-9). | bc6a9908 |

| Quality | Round 2 re-check of F1: `git diff --stat bc6a9908..a65ee5b8 -- packages src docs/requirements docs/design docs/Jarvis* docs/userdocs docs/index.rst` (empty); `python scripts/check_contract_needs.py --contract docs/changes/ontology-mod-and-doc-needs.md --base development`. | Pass (exit 0, 0 violations); all Round 1 checks at `bc6a9908` remain valid. | a65ee5b8 |
| User | User Validation of K136 observable outcome (review-only approval of ontology `MOD` + `doc` Needs + typed `implements`/`details`/`includes` links without `deprecated`, 9 `DOC_*` Needs, K25 test update, and verification summary). | accepted (review-only; User replied "approved" at 2026-12-18 22:56). | 56a81015 |
| Project Manager | Squash-merge `feature/ontology-mod-and-doc-needs` into `development` (`45dc26c5`), run `contract_stats.py` (`.syspilot/stats/ontology-mod-and-doc-needs-stat.md`), push `origin/development`, detach `Crew2` onto `development`, release locks | Pass | 45dc26c5 |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | major | Architecture & Specification | Architect | F1: `python scripts/check_contract_needs.py --contract docs/changes/ontology-mod-and-doc-needs.md --base development` exits 1 on two bare tokens in `### Impact` (`DOC_` and `US_PIM` violate `REQ_REL_NEEDSCHECK AC-9`; script passing is an Observable Outcome). Simplest fix (KISS): replace `DOC_` with `DOC_*` (or prose) and `US_PIM` with `US_PIM_*` in `### Impact`; no script change needed. | bc6a9908 |
| 1 | major | Architecture & Specification | Architect | F1 resolved: `DOC_` is now `DOC_*` and `US_PIM` is `US_PIM_*` in `### Impact`; the check exits 0. | a65ee5b8 |
| 2 | — | Architecture & Specification, Infrastructure Impact, Implementation, User Documentation, Acceptance Testing | Quality | No open findings — proceed to User Validation. | a65ee5b8 |