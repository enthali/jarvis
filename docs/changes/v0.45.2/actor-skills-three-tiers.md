# Change Contract: actor-skills-three-tiers

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-28<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/actor-skills-three-tiers<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-28T12:50Z | Project Manager | Architect@Crew1 | User approved `Intent & Release` (`checked @ ffc2ff06`) at `2026-12-28T12:50Z`, `Operation Mode: autonomous`. Next: `Architecture & Specification` (check `SPEC_ACTOR_SKILLS` and `docs/user guides/core.md`), then Design Review, Infrastructure Impact, Implementation. |
| 2026-12-28T12:54Z | Architect@Crew1 | Developer@Crew1 | `Architecture & Specification` `done @ e7e9bf3f`: updated `REQ_ACTOR_SKILLS`, `DES_ACTOR_SKILLS` (formerly `SPEC_ACTOR_SKILLS`), and `AC_ACTOR_SKILLS_CONVENTION` for up-front three-tier skill guidance and explicit User target-tier confirmation before writing without adding new cross-tier process rules; strict Sphinx (0 warnings), 24/24 spec tests, and `check_contract_needs.py` pass. Next: `Design Review`. |
| 2026-12-28T12:59Z | Developer@Crew1 | Architect@Crew1 | `Design Review` `done @ 5f010451`: proposed retaining the existing private/shared walkthrough scope while confirming all three tiers in the meta-skill; the new requirements remain undelivered and their Need statuses need correction. Architect decides and updates the specification; next: `Infrastructure Impact`. |
| 2026-12-28T13:00Z | Architect@Crew1 | Admin@Crew1 | `Design Review` `checked @ 08239f34` (accepted): restored `(private or shared)` scope on the general walkthrough-first clause in `REQ_ACTOR_SKILLS` AC-2 while binding three-tier User target-tier confirmation to `jarvis-actor-building-actor-skills`, and set `REQ_ACTOR_SKILLS` and `DES_ACTOR_SKILLS` to `:status: approved` until `Implementation` delivers the new criteria (`Architecture & Specification` updated to `done @ 08239f34`). Next: `Infrastructure Impact`. |
| 2026-12-28T13:02Z | Admin@Crew1 | Developer@Crew1 | `Infrastructure Impact` `done @ 4d98dd0b`: confirmed no build, manifest, `.vscodeignore`, `.gitignore`, or CI workflow changes needed (`git diff ffc2ff06..46dc7ee1 --stat -- .github .gitignore packages scripts` empty); `compile:packages`, `lint` (`0` warnings), and 5 skill/provisioning Vitest suites (`91/91`) pass; flagged `actorAgent.test.ts` literal pins and `tool-reference-namespace.test.ts`. Next: `Implementation`. |
| 2026-12-28T13:11Z | Developer@Crew1 | Technical Writer@Crew1 | Skill asset and regression tests delivered at `72813cdd`; build, lint, strict test type-check, 91 tests, and fresh-clone VSIX verification passed. Next: `User Documentation`, then return to Developer for complete Need review, status updates, Sphinx and Needs gates, and `Implementation` completion before Tester. |
| 2026-12-28T13:13Z | Technical Writer@Crew1 | Developer@Crew1 | `User Documentation` `done @ 4a3cf9d3`: updated `docs/user guides/core.md`, `README.md`, and `packages/core/README.md` (with full GitHub Core guide URL; VSIX README edited) for up-front three-tier overview and User target-tier confirmation before writing; `.\docs\build.ps1 -Clean` passed (`0` warnings). Next: `Implementation` completion (Need review, status updates, Sphinx and Needs gates) before Tester. |
| 2026-12-28T13:15Z | Developer@Crew1 | Technical Writer@Crew1 | `User Documentation` reopened: the Core guide's unqualified index language conflicts with its workspace-wide no-index rule, and it omits the already-specified Actor-Skill commit hygiene. Correct the finding and return to Developer before Need status updates and `Implementation` completion. |
| 2026-12-28T13:16Z | Technical Writer@Crew1 | Developer@Crew1 | `User Documentation` `done @ eeebb03b`: qualified `## Actor-Skills` index, single-source, and cold-test "authored and linked" wording in `docs/user guides/core.md` for private/shared Actor-Skills (no index for `.github/skills/`), and added meta-skill commit-together guidance for tracked Actor memory directories; `.\docs\build.ps1 -Clean` passed (`0` warnings). Next: Need status updates and `Implementation` completion before Tester. |
| 2026-12-28T13:22Z | Developer@Crew1 | Tester@Crew1 | `Implementation` `done @ 04e3121a`: complete Needs reviewed and marked implemented; build, lint, strict Sphinx, 188 targeted tests, fresh-clone VSIX read-back, and Needs gate passed. No live VS Code or Sandbox run was performed. Next: `Acceptance Testing`, including adversarial walkthroughs and the full-suite gate. |
| 2026-12-28T13:28Z | Tester@Crew1 | Quality@Crew1 | `Acceptance Testing` `done @ ce794f7d`: adversarial source walkthrough passed; full suite passed (2,304 passed, 3 skipped) after building its pre-existing worker-bundle prerequisite. Live Copilot discovery was not run. Next: independent Quality checks. |
| 2026-12-28T13:30Z | Quality@Crew1 | Architect@Crew1 | Quality round 1: targeted tests, lint, strict docs, and the Needs gate passed. Reopened `Architecture & Specification` for Q1; the auxiliary Impact query reports 72 IDs without dispositions. Next: correct the Impact evidence and return to Quality. |
| 2026-12-28T13:32Z | Architect@Crew1 | Quality@Crew1 | Resolved Q1: replaced the broad auxiliary Impact query with `US_ACTOR_SKILLS --direction in --depth 1 --no-build --flat` (verified 2 IDs: `AC_ACTOR_SKILLS_CONVENTION`, `REQ_ACTOR_SKILLS`), so all 13 unique IDs across both recorded queries plus root `DES_ACTOR_SKILLS` have explicit dispositions in `### Impact`. Re-set `Architecture & Specification` to `done @ 08239f34`. Next: Quality re-check. |
| 2026-12-28T13:34Z | Quality@Crew1 | Project Manager | Quality round 2: `proceed`. Q1 is resolved; every returned Need has a disposition, the after-validation Needs gate passed, and the correction changed only this Contract. All active Quality-checked Goals are checked; User Validation remains waived. Next: Integration & Closure. |
| 2026-12-28T13:36Z | Project Manager | — | `Integration & Closure` complete: `merge-tree` clean, squash-merged `feature/actor-skills-three-tiers` into `development` (`5edc829f`, branch retained, 9 files), statistics recorded, pushed, `Crew1` detached, locks released. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew1` | Project Manager | held |
| `development` | Project Manager | not held |

## Intent

**Intent:** The bundled skill `packages/core/assets/skills/jarvis-actor-building-actor-skills/SKILL.md` explains all three skill tiers up front (private `<actor>/skills/`, shared `<actors-folder>/skills/`, workspace-wide `.github/skills/` with auto-discovery) and has the Actor agree the target tier with the User before writing. Today only two tiers are described and `.github/skills/` appears briefly at the end (Admin proposal, User-confirmed 2026-12-28). Out of scope: governance or process rules for writing across tiers; the existing write-boundary note stays.<br>
**Oracle:** The skill names all three tiers with path, indexing and discovery behaviour, contains an explicit tier-confirmation step with the User before writing, and adds no new process rule; affected specs, guides and tests (`SPEC_ACTOR_SKILLS`, `docs/user guides/core.md`, `actorAgent`, `actor-autoprovision-default`, `worktree-asset-provisioning-journey`) are consistent and green.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ ffc2ff06 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 95dea4fa |
| **Design Review** | Developer | One round before `Implementation` (independent of `Infrastructure Impact`, sequential under single-writer `Current responsibility`): `### Design Review` records up to 3 simpler alternatives (or one row reading `"none"` when none are proposed) with what each drops, and Architect records accept/reject decisions with reasons. `n/a (reason)` is reserved for skipping the Goal itself. Exception: checked by Architect rather than Quality. | Architect | checked @ 08239f34 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 569d7d3a |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 569d7d3a |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ 569d7d3a |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 569d7d3a |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 5edc829f |

## Records

### Impact

Impact queries:
1. `python C:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py DES_ACTOR_SKILLS --direction both --depth 2 --no-build --flat` (12 IDs, post-clean Sphinx build);
2. `python C:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py US_ACTOR_SKILLS --direction in --depth 1 --no-build --flat` (2 IDs: `AC_ACTOR_SKILLS_CONVENTION`, `REQ_ACTOR_SKILLS`; 13 unique IDs across both queries plus root `DES_ACTOR_SKILLS`, all disposed below), plus directly identified non-Need artifacts below.

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `DES_ACTOR_SKILLS` | modified (`implemented`) | Formerly `SPEC_ACTOR_SKILLS` in pre-migration ontology; updated meta-skill frontmatter description, up-front three-tier overview (path, indexing, discovery), explicit User target-tier confirmation before writing, no-new-process-rule constraint, user-doc note, and AC-1. The asset and corrected guide now deliver the complete Need. | 04e3121a |
| `REQ_ACTOR_SKILLS` | modified (`implemented`) | Updated AC-2 to keep the general walkthrough-first clause scoped to `(private or shared)` Actor-Skills while requiring explicit User target-tier agreement across all three tiers in `jarvis-actor-building-actor-skills`, and AC-5 for up-front three-tier presentation with no new cross-tier process rule. The asset and corrected guide now deliver the complete Need. | 04e3121a |
| `AC_ACTOR_SKILLS_CONVENTION` | modified (`approved`) | Updated step 1 to verify up-front three-tier explanation, explicit User target-tier confirmation before writing, and unchanged write-boundary rule in `jarvis-actor-building-actor-skills/SKILL.md`. | e7e9bf3f |
| `US_ACTOR_SKILLS` | unchanged | L0 outcome story remains mechanism-free and consistent with three-tier selection and migration. | — |
| `DOC_CORE` | unchanged | Document Need links to `docs/user guides/core.md`; the guide text was updated under `User Documentation`. | — |
| `DES_MOD_ACTORRULES`, `REQ_MOD_ACTORRULES`, `REQ_MOD_ACTORRULES_MIGRATE` | unchanged | Provisioning wiring and 5,000-byte instruction cap are unaffected (`jarvis-actor.memory.instructions.md` already names `.github/skills/`). | — |
| `DES_MOD_CORE_PKG`, `DES_MOD_SKILL_PROVISION`, `DES_MOD_TOOLSEARCH`, `DES_RES_INSTRUCTIONS` | unchanged | Adjacent Core packaging, provisioning mechanics, tool-search, and resource-instruction specs are unaffected. | — |
| `DES_ACTOR_MEMORYLEARNING`, `REQ_ACTOR_MEMORYLEARNING` | unchanged | Outcome-learning memory bullets are unaffected. | — |
| `packages/core/assets/skills/jarvis-actor-building-actor-skills/SKILL.md` | implemented (Developer) | Presents all three tiers up front with path, indexing and discovery, confirms the target tier with the User before writing, and preserves the existing write-boundary note. | 72813cdd |
| `docs/user guides/core.md` | updated (Technical Writer) | Aligned `### Actor-Skills` with three-tier overview, explicit User tier confirmation, private/shared-scoped `## Actor-Skills` index and cold-test wording, and meta-skill commit-together guidance. | eeebb03b |
| `README.md`, `packages/core/README.md` | updated (Technical Writer) | Updated `jarvis-actor-building-actor-skills` summaries for all three tiers and User tier confirmation; switched `packages/core/README.md` Core guide link to full GitHub URL. | 4a3cf9d3 |
| `src/tests/actorAgent.test.ts` | updated (Developer) | Pins three-tier frontmatter and up-front path/index/discovery guidance, User confirmation before writing, conditional indexing, migration, and existing invariants. | 72813cdd |
| `src/tests/actor-autoprovision-default.test.ts`, `src/tests/worktree-asset-provisioning-journey.test.ts` | verified unchanged (Developer; Tester rechecks) | Provisioning mechanics do not change; both regression suites passed. | 72813cdd |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| Map Oracle's `SPEC_ACTOR_SKILLS` to current ontology ID `DES_ACTOR_SKILLS` | The repository ontology migrated `SPEC_*` to `DES_*`; `DES_ACTOR_SKILLS` is the authoritative design Need for `jarvis-actor-building-actor-skills`. | e7e9bf3f |
| Keep `jarvis-actor.memory.instructions.md` and `US_ACTOR_SKILLS` unchanged | `jarvis-actor.memory.instructions.md` already names private `skills/<name>/SKILL.md`, shared `<actors-folder>/skills/<name>/SKILL.md`, and `.github/skills/` within the 5,000-byte cap, and `US_ACTOR_SKILLS` is L0 outcome-only; all required changes belong in `SKILL.md`, `REQ_ACTOR_SKILLS`, `DES_ACTOR_SKILLS`, `AC_ACTOR_SKILLS_CONVENTION`, `docs/user guides/core.md`, and `src/tests/actorAgent.test.ts`. | e7e9bf3f |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| Keep the existing walkthrough obligation limited to private/shared Actor-Skills; require confirmation of all three target tiers in the meta-skill. | The new blanket walkthrough obligation for workspace-wide skills introduced by `REQ_ACTOR_SKILLS` AC-2. | accepted | Matches the Intent exclusion of new cross-tier process rules: restored `(private or shared)` on the general walkthrough-first `SHALL` in `REQ_ACTOR_SKILLS` AC-2 while binding three-tier User target-tier confirmation to `jarvis-actor-building-actor-skills`. Also set `REQ_ACTOR_SKILLS` and `DES_ACTOR_SKILLS` to `:status: approved` until `Implementation` delivers the updated asset and tests. | 08239f34 |

After the Core guide correction at `eeebb03b`, Developer reviewed the complete
Needs against the asset and documentation and set `REQ_ACTOR_SKILLS` and
`DES_ACTOR_SKILLS` to `implemented` at `04e3121a`.

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| Bundled Core skill packaging, `.gitignore`, manifests, and CI (`packages/core/.vscodeignore`, `packages/core/package.json`, `.gitignore`, `.github/workflows/release.yml`) | no infrastructure change (`none`) | `packages/core/assets/skills/jarvis-actor-building-actor-skills/SKILL.md` is already tracked (exempted by `!packages/*/assets/**` in `.gitignore`) and packaged into `jarvis-core-*.vsix` without build, manifest, `.vscodeignore`, or CI workflow edits; `git diff ffc2ff06..46dc7ee1 --stat -- .github .gitignore packages scripts` is empty. Developer pins: `src/tests/actorAgent.test.ts` asserts literal strings in `SKILL.md`, and `src/tests/tool-reference-namespace.test.ts` forbids `#<toolName>` references in bundled assets. | 46dc7ee1 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `.\docs\build.ps1 -Clean` | passed (0 warnings; all Sphinx-Needs checks passed) | e7e9bf3f |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | passed (3 files, 24/24 tests) | e7e9bf3f |
| Architect | `python C:\workspace\actor-context\jarvis\skills\syspilot.needs-check\scripts\check_contract_needs.py --contract docs/changes/actor-skills-three-tiers.md --mode verification-only` | passed (exit 0) | e7e9bf3f |
| Architect | `.\docs\build.ps1 -Clean` | passed (0 warnings; all Sphinx-Needs checks passed) | 08239f34 |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | passed (3 files, 24/24 tests); `REQ_ACTOR_SKILLS`/`DES_ACTOR_SKILLS` are `:status: approved` until `Implementation` | 08239f34 |
| Admin | `npm run compile:packages` | passed (7 packages) | 46dc7ee1 |
| Admin | `npm run lint` | passed (`0` errors, `0` warnings) | 46dc7ee1 |
| Admin | `npx vitest run --testTimeout=60000 --maxWorkers=2 src/tests/actorAgent.test.ts src/tests/actor-autoprovision-default.test.ts src/tests/worktree-asset-provisioning-journey.test.ts src/tests/tool-reference-namespace.test.ts src/tests/manifest-invariant.test.ts` | passed (5 files, 91/91 tests) | 46dc7ee1 |
| Developer | `npx vitest run --testTimeout=60000 --maxWorkers=2 src\tests\actorAgent.test.ts src\tests\actor-autoprovision-default.test.ts src\tests\worktree-asset-provisioning-journey.test.ts src\tests\tool-reference-namespace.test.ts src\tests\manifest-invariant.test.ts` | passed (5 files, 91/91 tests); the new workspace-tier metadata assertion failed against the previous asset. | 72813cdd |
| Developer | `npm run build`; `npm run lint`; `npx tsc --noEmit --strict --skipLibCheck --esModuleInterop --module commonjs --moduleResolution node --target ES2022 --lib ES2022 --types node src\tests\actorAgent.test.ts` | passed (7 packages; lint 0 warnings; strict test type-check 0 errors). | 72813cdd |
| Developer | `test-environments\windows-sandbox\Build-Vsix.ps1 -OutputDirectory <temp>` in a fresh local clone at `72813cdd` with dependency junctions; Core VSIX skill read-back | passed (7 VSIXs; the single packaged skill entry was text-identical to the tracked asset). No Sandbox was launched. | 72813cdd |
| Technical Writer | Sweep of `README.md`, `docs/user guides/*.md`, `packages/*/README.md` for `Actor-Skills`, `building-actor-skills`, `.github/skills` | passed (updated `docs/user guides/core.md`, `README.md`, `packages/core/README.md`; remaining hits already accurate). | 4a3cf9d3 |
| Technical Writer | `.\docs\build.ps1 -Clean` | passed (0 warnings; all Sphinx-Needs checks passed). | 4a3cf9d3 |
| Technical Writer | `.\docs\build.ps1 -Clean` | passed (0 warnings; all Sphinx-Needs checks passed). | eeebb03b |
| Developer | `.\docs\build.ps1 -Clean` | passed (0 warnings; all Sphinx-Needs checks passed). | 04e3121a |
| Developer | `npm run build`; `npm run lint`; `npx tsc --noEmit --strict --skipLibCheck --esModuleInterop --module commonjs --moduleResolution node --target ES2022 --lib ES2022 --types node src\tests\actorAgent.test.ts` | passed (7 packages; lint 0 warnings; strict test type-check 0 errors). | 04e3121a |
| Developer | `npx vitest run --testTimeout=60000 --maxWorkers=2 src\tests\actorAgent.test.ts src\tests\actor-autoprovision-default.test.ts src\tests\worktree-asset-provisioning-journey.test.ts src\tests\tool-reference-namespace.test.ts src\tests\manifest-invariant.test.ts src\tests\actorCreation.test.ts src\tests\actor-worktrees.test.ts src\tests\actorRuntime.test.ts src\tests\actorScanner.test.ts` | passed (9 files, 188/188 tests); Vitest emitted its Vite native-config future warning. | 04e3121a |
| Developer | `test-environments\windows-sandbox\Build-Vsix.ps1 -OutputDirectory <temp>` in a fresh local clone at `04e3121a` with dependency junctions; Core VSIX skill and README read-back | passed (7 VSIXs with manifest sizes and hashes verified; packaged skill and updated Actors README paragraph match the tracked sources). No Sandbox was launched. | 04e3121a |
| Developer | `python C:\workspace\actor-context\jarvis\skills\syspilot.needs-check\scripts\check_contract_needs.py --contract docs\changes\actor-skills-three-tiers.md --base e3f9ca5850706f635390d9b9a948f0005028db3a --mode after-validation` | passed (exit 0; clean tree; User Validation is n/a). | dface9aa |
| Tester | Adversarial source walkthrough against `REQ_ACTOR_SKILLS`, `DES_ACTOR_SKILLS`, the skill, Core guide, and section-scoped skill tests | passed as a document review: private and shared paths, root/worktree index links and discovery differ from workspace auto-discovery; tier agreement precedes writing; absent agreement or external-write authority does not authorize a write; migration updates affected owners' indices only when entering/leaving indexed tiers; cold testing requires explicit agreement. The walkthrough is the meta-skill's procedure, not a new general requirement for workspace skills. No live Copilot discovery or User-executed acceptance procedure was run. | 86c4d832 |
| Tester | `npm test -- --testTimeout=120000 --maxWorkers=2` | initial run failed: 2 AHP worker-startup timeouts, 2,302 passed, 3 skipped. The test explicitly requires `packages/core/out/ahpWorker.js`, which was absent and is not produced by the `pretest` compile; the same test path exists at base `e3f9ca58`. | 86c4d832 |
| Tester | `npm run bundle --workspace jarvis-core`; `npm test -- --testTimeout=120000 --maxWorkers=2` | passed: bundle succeeded; full suite 136 files, 2,304 passed and 3 skipped. Vitest emitted its Vite native-config future warning. The clean-test bundle prerequisite was separately reported to Project Manager. | 86c4d832 |
| Quality | `.\docs\build.ps1 -Clean`; `npm run lint`; `npx vitest run --testTimeout=60000 --maxWorkers=2 src\tests\actorAgent.test.ts src\tests\actor-autoprovision-default.test.ts src\tests\worktree-asset-provisioning-journey.test.ts src\tests\tool-reference-namespace.test.ts src\tests\manifest-invariant.test.ts`; shared `syspilot.needs-check` with explicit base `e3f9ca58`, mode `after-validation` | passed: strict docs and lint with zero warnings, 91/91 focused tests, Needs gate exit 0. Source walkthrough confirms three tier paths, index and discovery distinctions, User agreement before writing, and unchanged write authority. Developer's fresh-clone VSIX evidence and Tester's full-suite evidence cover this revision (`04e3121a` to HEAD changes only the Contract). Partial for live behavior: no Copilot discovery or User journey run; the ignored crew workspace copy is stale and is not release evidence. | 569d7d3a |
| Quality | Exact depth-two Impact replay on the clean Needs export; MECE `same-document` and Trace `both`, depth 2 for `DES_ACTOR_SKILLS`, `REQ_ACTOR_SKILLS`, and the changed acceptance Need | The design-root Impact query covers all 12 results; the auxiliary requirement-root query is incomplete in the table (Q1). MECE: 16/18/0 peers, no structural findings, no structured coverage data; the acceptance Need has no same-document peer. Trace: 14/87/5 edges, no unresolved targets. Prose review of direct relationships and scope review of the broader peer/neighbor sets found no other changed obligation overlapping the content change; structural output does not prove behavioral coverage. | 569d7d3a |
| Architect | Re-ran `get_need_links.py DES_ACTOR_SKILLS --direction both --depth 2 --no-build --flat` (12 IDs) and `get_need_links.py US_ACTOR_SKILLS --direction in --depth 1 --no-build --flat` (2 IDs: the changed acceptance Need and `REQ_ACTOR_SKILLS`) | passed: all 13 unique returned Need IDs plus root `DES_ACTOR_SKILLS` have explicit dispositions in `### Impact` (Q1 resolved) | 7fc0d758 |
| Quality | Replayed both exact recorded Impact queries and ran shared `syspilot.needs-check --mode after-validation --base e3f9ca58` on the committed correction | passed: the 12 and 2 results account for 13 unique IDs; all and the design root have dispositions. Needs gate exit 0. Only the Contract changed; the prior test, package and documentation evidence still applies. | 95dea4fa |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| — | major | User Documentation | Technical Writer | The Core guide says to index every skill an Actor uses and calls the index the single source for all skills it knows, contradicting its workspace-wide no-index rule; qualify that language and the cold-test "authored and linked" wording for private/shared Actor-Skills. The guide also omits the tracked Actor-Skill and index commit-together hygiene required by `DES_ACTOR_SKILLS`; describe it as meta-skill guidance, not a new workspace rule. | resolved @ eeebb03b |
| 1 | major | Architecture & Specification | Architect | Q1: The Impact line cites `REQ_ACTOR_SKILLS --direction both --depth 2` for the acceptance Need, but that query returns 80 IDs and 72 lack dispositions, including `AREA_ACTOR` and `DOC_GETTING_STARTED`. The Goal requires a disposition for every result of the recorded queries; the Needs gate only checks changed Needs and does not catch this. Simplest fix: replace the broad auxiliary query with `US_ACTOR_SKILLS --direction in --depth 1 --no-build --flat`, independently reproduced to return only the acceptance Need and `REQ_ACTOR_SKILLS`, both already listed. This proves the acceptance link without expanding scope or changing the skill, tests, or user experience. | resolved @ 8122df42 |
| 2 | — | Final Approval | Quality | `proceed`: Q1 is resolved without widening scope. The bundled skill explains all three tiers up front and requires User agreement before writing; the checked guide, source walkthrough, tests and package evidence cover the agreed outcome. Live Copilot discovery was not run; User Validation remains waived as recorded. | 95dea4fa |
