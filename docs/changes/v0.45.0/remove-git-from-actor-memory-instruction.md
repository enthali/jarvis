# Change Contract: remove-git-from-actor-memory-instruction

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-21<br>
**Assigned crew:** Crew2<br>
**Branch:** feature/remove-git-from-actor-memory-instruction<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-21T16:28Z | Project Manager | Architect | K147 initialized & released by User (unattended, User Validation n/a) — remove Git requirement from `jarvis-actor.memory.instructions.md` for non-Git/OneDrive actor folders |
| 2026-12-21T16:55Z | Architect | Developer | Finding: the bundled memory file is already Git-free; no spec change. Please add the one-assertion regression pin in `src/tests/actor-memory-learning-requirements.test.ts` (no `git`/`pull`/`push`/`commit` words over the whole file) and run the gate. Admin: line 6 of `.github/instructions/actor-context-sync.instructions.md` cites a `Never push` rule that the bundled file does not contain. |
| 2026-12-21T17:40Z | Developer | Tester | Regression pin added at 705b1f74 in `src/tests/actor-memory-learning-requirements.test.ts` (whole memory file has no git/pull/push/commit word); test-only, no product text or Need change. Gate green. |
| 2026-12-21T17:36Z | Tester | Technical Writer | Acceptance Testing done @ 705b1f74: verified regression pin in `src/tests/actor-memory-learning-requirements.test.ts` (8 passed; regex catches git/pull/push/commit and allows commitments), 0 Git-term matches across all `packages/core/assets/instructions/` files, lint 0, build 0, `check_contract_needs.py` exit 0, full Vitest 129 files / 2158 passed, 3 skipped (71.80s). No new test files needed (test-only CR). Handing to Technical Writer (`User Documentation` open), then Admin (`Infrastructure Impact` open) before Quality. |
| 2026-12-21T16:37Z | Technical Writer | Admin | User Documentation recorded `n/a` (test-only regression pin @ 705b1f74; `core.md`, `getting-started.md`, and `README.md` already state that the four bundled Core instruction files including `jarvis-actor.memory.instructions.md` are Git-agnostic with no Git commit/push rules, `packages/core/README.md` has no stale Git wording, and `DOC_CORE` / `DOC_GETTING_STARTED` `:includes:` remain accurate). Routing to Admin because `Infrastructure Impact` is still open before Quality review. |
| 2026-12-21T16:50Z | Admin | Quality | Infrastructure Impact done @ 15ca7d2f: `none` (empty infra diff; lint, compile, 6 suites, strict Sphinx, needs check pass). Stale line 6 of `actor-context-sync.instructions.md` confirmed but not edited (User-waiver process document; PM/User decision open, fix proposed in the table). Review. |
| 2026-12-21T16:42Z | Quality | Project Manager | Technical review passed for the test-only change. The bundled guidance is unchanged and already Git-agnostic. USER REVIEW REQUIRED: the source of the reported Git instruction is unverified; the separate project instruction cleanup remains out of scope. |
| 2026-12-21T16:45Z | Project Manager | — | Closed: squash `ba846c46` on `development` (includes User-approved `fold_into_k147` removal of the stale `Never push unless instructed.` override clause in `.github/instructions/actor-context-sync.instructions.md`), statistics recorded, pushed to `origin/development`. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew2` | Project Manager | held |
| `development` | Project Manager | not held |

## Intent

**User story:** As a Jarvis user storing Actor memory in a non-Git folder (such as OneDrive), I want Jarvis's bundled `jarvis-actor.memory.instructions.md` to stay free of Git mandates (`pull`/`commit`/`push`), so Actors do not fail or try to run Git in non-Git workspaces (K147).<br>
**Scope:** Included (K147): `packages/core/assets/instructions/jarvis-actor.memory.instructions.md` (remove any Git requirement such as `pull`/`commit`/`push` rules — Git sync policy belongs to consuming methods/projects such as Syspilot, not Jarvis Core), check if any sibling core instruction asset, spec (`docs/`), user guide (`docs/user guides/core.md`), README, or test pins Git wording in `jarvis-actor.memory.instructions.md`, and keep the instruction concise (within the existing asset byte cap). Excluded: `packages/pim`, `packages/pim-outlook-com`, external `actor-context` or Syspilot instructions.<br>
**Observable outcome:** `packages/core/assets/instructions/jarvis-actor.memory.instructions.md` contains no Git mandate (`pull`, `commit`, `push`, or Git repository requirement); non-Git/OneDrive actor folders work cleanly under Core memory guidance; matching specs, docs, and tests are aligned. Strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `npm run build`, `scripts/check_contract_needs.py` (exit 0 with `User Validation: n/a`), and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 99358e9f |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 141681a7 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 15ca7d2f |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 705b1f74 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | n/a (test-only regression pin; `core.md`, `getting-started.md`, `README.md`, and `DOC_CORE`/`DOC_GETTING_STARTED` already document the bundled memory instructions as Git-agnostic) |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 705b1f74 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ ba846c46 |

## Records

### Impact

Impact query: `get_need_links.py <id> --flat --depth 1 --direction both` on a fresh docs build for `REQ_MOD_ACTORRULES` (first, built), then `SPEC_MOD_ACTORRULES`, `REQ_ACTOR_MEMORYLEARNING` and `SPEC_ACTOR_MEMORYLEARNING` (`--no-build`); the union is dispositioned below. Those four are the Needs that name the memory rule file; `REQ_MOD_ACTORRULES` AC-9 already requires that the file contain no Git commit or push rules.

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_MOD_ACTORRULES`, `SPEC_MOD_ACTORRULES`, `REQ_ACTOR_MEMORYLEARNING`, `SPEC_ACTOR_MEMORYLEARNING` | unchanged | They already state the required end state (no Git commit or push rules in the memory file) and the bundled file at `5d6324c8` already complies; nothing to specify. | 5d6324c8 |
| `REQ_ACTOR_SKILLS`, `SPEC_ACTOR_SKILLS`, `REQ_MOD_ACTORRULES_MIGRATE`, `US_MOD_ACTORRULES`, `US_ACTOR_MEMORYLEARNING` | unchanged | Skills rule, migration and intent are not touched. | 5d6324c8 |
| `REQ_MOD_CORE`, `SPEC_MOD_CORE_PKG`, `REQ_MOD_SKILL_OPTOUT`, `REQ_MOD_SKILL_PROVISION`, `SPEC_MOD_SKILL_PROVISION`, `REQ_RES_INSTRUCTIONS`, `SPEC_RES_INSTRUCTIONS` | unchanged | Provisioning and resources-rule Needs; no file content or provisioning behavior changes. | 5d6324c8 |
| `DOC_CORE`, `DOC_GETTING_STARTED` | unchanged | `core.md` and `getting-started.md` already call the four bundled instruction files Git-agnostic; Technical Writer confirms. | 5d6324c8 |
| `packages/core/assets/instructions/jarvis-actor.memory.instructions.md` | unchanged | Directly read: 11 bullets, 1 943 bytes, no `git`, `pull`, `commit` (as a verb), `push` or repository wording; last changed by K135, Git rules were removed by K106. | 5d6324c8 |
| `.github/instructions/actor-context-sync.instructions.md` | out of scope, flagged to Admin | Line 6 says the sync rules override a generic `Never push unless instructed.` rule in the memory file; no such rule exists in the bundled file, so the sentence is stale. Project infrastructure, not a product Need. | 5d6324c8 |
| `src/tests/actor-memory-learning-requirements.test.ts` | to extend (Developer) | Pins the learning rules and the byte total but no test fails when a Git rule returns to the file; add one assertion over the whole file. | 5d6324c8 |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| No product text change and no Need change: the bundled memory file is already Git-free. | Intent asks for no Git mandate in the file; the file has none (K106 removed it, specs and guides already say Git-agnostic). The mandate the User met came from an older provisioned copy or from external instructions, which this Change excludes. Editing the file or the specs would only churn them. | 5d6324c8 |
| Developer adds one regression pin: the whole memory file matches none of `git`, `pull`, `push` or `commit` as words (`commitments` stays allowed). | Makes the stated end state (`REQ_MOD_ACTORRULES` AC-9) a failing test instead of a promise; the existing test checks only the learning rules. | 5d6324c8 |
| USER REVIEW REQUIRED: PM or the User confirms that no further product change is wanted, and from which source the Git rule reached the non-Git folder. | `unattended` mode; cheapest reversible path is a test-only pin. A stale older provisioned copy is removed by re-provisioning (`jarvis.actor.provision.memory`), not by a product edit. | 5d6324c8 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| CI, build, packaging, `.gitignore`, `.vscode`, `scripts`, `test-environments`, manifests, `packages` | none | `git diff 215ad449 HEAD --stat -- .github .gitignore scripts test-environments .vscode docs/conf.py docs/requirements.txt packages` is empty; the Change adds only the regression pin in `src/tests/actor-memory-learning-requirements.test.ts` and no bundled asset, so no provisioning or packaging behavior changes (no `vsce package` needed: no package file changed). | 705b1f74 |
| `.github/instructions/actor-context-sync.instructions.md` line 6 | assessed, not changed (decision open: PM or User) | Confirmed stale: it cites an override of a `Never push unless instructed.` rule that no bundled instruction contains (`git grep -i push packages/core/assets/instructions` is empty). The file is tracked project-owned (`.gitignore` exception line 9), so a one-line fix needs no CI or package change; it was added under a User waiver of a Process Change (`fd0f7483`), so I do not edit it inside this Change. Proposed fix: drop the override clause, keep the scope and product-repo sentences. | n/a |
| Gate evidence | none | `npm run lint`, `npm run compile:packages` exit 0; 6 suites (71 tests: actor-memory-learning-requirements, actorAgent, ahp-interface-surface, manifest-invariant, worktree-asset-provisioning, actor-autoprovision-default) pass; strict Sphinx exit 0; `check_contract_needs.py --base 215ad449` exits 0. | 705b1f74 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | Read the asset and searched `packages/core`, `docs/design`, `docs/requirements`, `docs/user guides` and `.github/instructions` for Git wording tied to the file; fresh-build impact queries above; Needs gate. | No Git rule in the asset; specs and guides consistent; one stale external sentence flagged; every ID dispositioned. | 5d6324c8 |
| Developer | `npm run lint`, `npm run build`, full Vitest (129 files, 2158 passed, 3 skipped), `check_contract_needs.py` exit 0; docs untouched (strict Sphinx not rerun). | pass | 705b1f74 |
| Tester | Verified regression pin in `src/tests/actor-memory-learning-requirements.test.ts` (8 passed, 378ms) and regex edge cases (catches `git`/`pull`/`push`/`commit`, allows `commitments`); zero matches for `\b(git\|pull\|push\|commit\|rebase\|clone\|branch)\b` across `packages/core/assets/instructions/`; `npm run lint` (0 warnings), `npm run build` (exit 0), `npx vitest run --testTimeout=60000` (129 files, 2158 passed, 3 skipped, 71.80s), `check_contract_needs.py` exit 0. | pass | 705b1f74 |
| Technical Writer | Swept `docs/user guides/`, `packages/core/README.md`, and `README.md` (grep `jarvis-actor\.memory\|memory\.instructions\|Git-agnostic\|Never push\|commit or push\|non-Git\|OneDrive`) and checked `docs/userdocs/doc_core.rst` and `docs/userdocs/doc_getting_started.rst` (`REQ_MOD_ACTORRULES` and `REQ_ACTOR_MEMORYLEARNING` already included). `core.md`, `getting-started.md`, and `README.md` already describe the four bundled Core instruction files as Git-agnostic with no Git commit or push rules; no stale wording exists. | n/a — no guide/README edits needed | 705b1f74 |
| Quality | Strict Sphinx HTML/per-ID build passed; all 18 queried Needs have dispositions. Same-document MECE and both-directions, depth-1 Trace covered the 18 recorded Needs (147 distinct objects across peer sets and neighborhoods); no structural findings reported. Product memory guidance, provisioning and project sync policy remain separate; no Needs or product files changed. | pass — architecture scope | 141681a7 |
| Quality | `npx vitest run src/tests/actor-memory-learning-requirements.test.ts` (8 passed); no Git vocabulary matched in bundled Core instruction files; memory asset remains 1,943 bytes. Nothing in product code or tests changed after the recorded full suite. | pass — static asset and regression test; no live non-Git or OneDrive workflow run | 141681a7 |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | — | Final approval | Quality | Proceed with the regression test only; no bundled assets, provisioning code, or project instructions changed. Preserve the User Validation waiver. USER REVIEW REQUIRED: the reported Git instruction's source was not reproduced; an older provisioned copy or external instruction remains a hypothesis, not a confirmed cause. Decide separately whether to correct the stale project cross-reference. | 141681a7 |
