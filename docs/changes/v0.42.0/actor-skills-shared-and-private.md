# Change Contract: actor-skills-shared-and-private

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew2<br>
**Current blocker:** none.<br>
**Created:** 2026-12-12<br>
- **Operation Mode**: **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-12 | 15:00 | Project Manager | Architect | Contract release approved by User; scope, specification and the question of reserving the name `skills` are yours. |
| 2026-12-12 | 15:05 | Architect@Crew2 | Admin@Crew2 | Completed Product Specification across 9 Needs (`US_ACTOR_SKILLS`, `REQ_ACTOR_SKILLS`, `REQ_ACTOR_CREATETOOL`, `REQ_MOD_ACTORRULES`, `SPEC_ACTOR_SKILLS`, `SPEC_ACTOR_CREATE`, `SPEC_ACTOR_SCANNER`, `SPEC_MOD_ACTORRULES`, `AC_ACTOR_SKILLS_CONVENTION`): specified two-level Actor-Skills (shared `<actors-folder>/skills/<name>/SKILL.md` and private `<actor>/skills/<name>/SKILL.md`) with single-source `## Actor-Skills` index and link-based duplicate resolution, dropped the `..` link prohibition in favor of recommended relative links with an explicit write boundary (own directory only; external changes only under a Contract or explicit User instruction), and reserved `skills` (case-insensitive) in `validateActorName` and `ActorScanner._scanRoot`; strict Sphinx (`0` warnings) and 3 spec lint suites (`24/24`) pass. Handing off for Infrastructure Impact. |
| 2026-12-12 | 15:07 | Admin@Crew2 | Developer@Crew2 | Completed Infrastructure impact: confirmed no build, `.vscodeignore`, `.gitignore`, `WORKSPACE_PATHS`, dependency, mock, or CI workflow changes are required (`<= 4,500`-byte cap on bundled Core `{kernel,memory,authoring}` instructions and `Quality@Crew2`'s clean-tree VSIX check flagged); verified `npm run lint` (`0` errors, `0` warnings), workspace compiles, Core bundle (`343.8kb`), 12 actor/provisioning/spec Vitest suites (`199/199`), and strict Sphinx (`0` warnings). Handing over for Implementation. |
| 2026-12-12 | 15:11 | Developer@Crew2 | Tester@Crew2 | Implemented shared/private Actor-Skills guidance and reserved-name validation and scanning; test design and user documentation remain. |
| 2026-12-12 | 15:13 | Tester@Crew2 | Technical Writer@Crew2 | Completed requirement-level test mapping and User validation procedure for shared/private index resolution, guidance, write boundary and reserved names; five focused suites pass 119/119. Documentation and subsequent Architect Needs-status reconciliation remain. |
| 2026-12-12 | 15:15 | Technical Writer@Crew2 | Architect@Crew2 | Updated `README.md`, `packages/core/README.md`, `docs/user guides/core.md`, and `docs/user guides/getting-started.md` for two-level Actor-Skills (shared `<actors-folder>/skills/` and private `<actor>/skills/`), single-source `## Actor-Skills` index and duplicate resolution, external references + write boundary, three-tier migration, and reserved `skills` name (`02ce207b`); `docs/build.ps1 -Clean` passed. Handing over to `Architect@Crew2` for Needs-status reconciliation (`REQ_ACTOR_SKILLS`, `SPEC_ACTOR_SKILLS`) before Quality. |
| 2026-12-12 | 15:16 | Architect@Crew2 | Quality@Crew2 | Reconciled Need statuses after implementation and documentation completion: promoted `US_ACTOR_SKILLS` to `:status: implemented` (matching `REQ_ACTOR_SKILLS` and `SPEC_ACTOR_SKILLS`, with `AC_ACTOR_SKILLS_CONVENTION` remaining `:status: approved` until User Validation); strict Sphinx (`0` warnings) and 3 spec lint suites (`24/24`) pass. Handing over for Quality review and test execution. |
| 2026-12-12 | 15:56 | Quality@Crew2 | Technical Writer@Crew2 | Tests, builds, Sphinx and packaging pass. The Core README omits the external-link and write boundary required by the named spec and acceptance check. The User's approval by review was received before the Quality gate; no live steps were reported. |
| 2026-12-12 | 15:57 | Technical Writer@Crew2 | Quality@Crew2 | Updated `packages/core/README.md` (`5cf7e3a5`) to state that Actor memory may link to external documents (relative links recommended) while writes stay limited to the Actor's own directory unless authorized by a Contract or explicit User instruction (F1); `docs/build.ps1 -Clean` passed. Handing back to `Quality@Crew2` for F1 verification. |
| 2026-12-12 | 16:00 | Quality@Crew2 | Project Manager | Verified F1 in the packaged Core README; strict Sphinx and all eight VSIX inspections pass. Quality proceeds with no open findings. The User accepted K110 by review only; no live run is claimed. Handing over for integration. |
| 2026-12-12 | 16:03 | Project Manager | Developer | Re-Integration: `development` advanced to `4065190e` (K106, K108) with four overlapping files (`spec_mod.rst`, `core.md`, `getting-started.md`, `packages/core/README.md`). Merge `development`, re-run affected tests, hand to Quality for the delta-check. |
| 2026-12-12 | 16:02 | Developer@Crew2 | Quality@Crew2 | Merged `development` cleanly and verified the combined Actor-Skills and Flow delta; Quality delta-check remains. |
| 2026-12-12 | 16:04 | Quality@Crew2 | Project Manager | Re-Integration delta-check passed. Both sides' changes survive the four overlaps, all checks pass, and the User's acceptance by review still applies. Handing back for squash integration. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** Direction settled with the User 2026-12-12 (backlog K110); text approved with `Contract release` 2026-12-12 14:58 CET.

### Goal

An Actor can use skills at two levels: shared skills in `<actors-folder>/skills/<name>/SKILL.md` and private skills in `<actors-folder>/<actor>/skills/<name>/SKILL.md`. Every skill an Actor knows is listed in its own `context.md` (the `## Actor-Skills` index); the index is the single source, and a duplicate name is resolved by what the Actor links. Actor memory may reference documents outside the Actor's own directory (relative links recommended, resolved against the file containing the link).

### Value

Projects can maintain one skill once and use it from many Actors (Syspilot Flight Profiles plan exactly this and wait for Jarvis Core 0.42), while an Actor keeps its own private procedures. Today every skill would have to be copied into each Actor.

### Scope

- The Architect defines the technical scope as required to meet the Goal and Observable Outcome; the Jarvis-core product artifacts that may change are the core memory instruction (`jarvis-actor.memory.instructions.md`: drop the no-`..` link rule, keep reachability from `context.md`, Actors change nothing outside their own directory except under a Contract or on explicit User instruction), the Actor-skill authoring skill, specifications, tests and user-facing documentation.
- The Architect decides, with a runtime-impact check, whether the name `skills` is reserved against Actor creation (`ActorScanner`, `newActor`, `jarvis_createActor`) so that no Actor can collide with `<actors-folder>/skills/`.
- **Scope boundary:** Who maintains shared skills in this project (a project convention) is a separate follow-up Process Change. Skill auto-discovery into `<available_skills>` is not part of this Change; discovery stays via `context.md`. Targeted at Jarvis Core 0.42.

### Observable Outcome

- A shared skill under `<actors-folder>/skills/<name>/SKILL.md` can be referenced from the `## Actor-Skills` index of any Actor's `context.md` and be read by that Actor, as can a private skill under `<actor>/skills/`.
- The memory rules allow references to documents outside the Actor's directory and state the write rule (own directory only, otherwise under a Contract or on explicit User instruction).
- Creating an Actor named `skills` behaves as the Architect specifies (rejected, or documented as unsupported).
- Specifications, tests and user documentation describe the two skill levels and the index rule.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; approved 2026-12-12 14:58 CET | approved |
| Version control | yes | Project Manager | Local branch `feature/actor-skills-shared-and-private`; squash-integrated into `development` as `516aea97`; the branch is retained | merged 516aea97 |
| Product specification | yes | Architect | 9 Needs updated (`US_ACTOR_SKILLS`, `REQ_ACTOR_SKILLS`, `REQ_ACTOR_CREATETOOL`, `REQ_MOD_ACTORRULES`, `SPEC_ACTOR_SKILLS`, `SPEC_ACTOR_CREATE`, `SPEC_ACTOR_SCANNER`, `SPEC_MOD_ACTORRULES`, `AC_ACTOR_SKILLS_CONVENTION`); strict Sphinx (`-W --keep-going -E -q`) exit 0 and 3 spec lint suites 24/24 | approved |
| Infrastructure impact | yes | Admin | Confirmed against live `Crew2` infrastructure that no build, `.vscodeignore`, `.gitignore`, `WORKSPACE_PATHS`, dependency, mock, or CI workflow changes are required; `npm run lint` (`0` errors, `0` warnings), workspace compiles, minified Core bundle (`343.8kb`), 12 Vitest suites (`199/199`), and strict Sphinx (`0` warnings) pass; `<= 4,500`-byte Core instruction cap and VSIX Quality check flagged | complete |
| Documentation impact | yes | Technical Writer | Updated `README.md`, `packages/core/README.md`, `docs/user guides/core.md`, and `docs/user guides/getting-started.md` at `02ce207b` and aligned `packages/core/README.md` external-link/write-boundary summary for F1 at `5cf7e3a5`; `docs/build.ps1 -Clean` passed | complete |
| Implementation and unit verification | yes | Developer | Re-Integration: 13 affected suites `239/239`, zero-warning lint, all workspace compiles, strict Sphinx/Needs and seven sandbox VSIX builds pass | complete |
| Test design | yes | Tester | Mapped shipped guidance, reserved names, scanner and provisioning tests to requirements; five focused suites pass 119/119; live User procedure covers `US_ACTOR_SKILLS` and `AC_ACTOR_SKILLS_CONVENTION` | complete |
| Quality review and test execution | yes | Quality | F1 resolved at `61315659`. Re-Integration delta-check at `55bfb5c5`: both changes survive the four overlaps; 1,389 tests, lint, builds, strict Sphinx, Needs against `4065190e`, and eight VSIX inspections pass. | proceed |
| User validation | yes | User | The User confirmed approval by review for Crew2 K110 only. F1 corrected the documentation without changing the reviewed behavior. No live observations were reported. | accepted |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `actor-skills-shared-and-private` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `Crew2` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `Crew2` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `Crew2` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@Crew2` acquires `main` only during Release `Publication`). Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew2` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `actor-skills-shared-and-private`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew2` and all `Current responsibility` writes on `feature/actor-skills-shared-and-private` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew2` is verified clean (`git -C Crew2 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `actor-skills-shared-and-private`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew2` clean-tree + detach verification onto `development` before releasing `development` and `Crew2` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | not applicable: no host test environment is needed (static assets, specifications and Vitest tests). |
| `hw-win-sandbox` (Windows Sandbox VM) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | not applicable: no host test environment is needed (static assets, specifications and Vitest tests). |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | not applicable: no host test environment is needed (static assets, specifications and Vitest tests). |

## Product Specification

**Status:** complete

### Affected Artifacts

Built with `.github/skills/syspilot.impact-python/scripts/get_need_links.py`.

Impact query: `US_ACTOR_SKILLS`, `REQ_ACTOR_CREATETOOL`, `REQ_MOD_ACTORRULES`; `--direction both --depth 2 --flat` (92 distinct candidate IDs).

| Artifact | Change | Rationale |
|---|---|---|
| `US_ACTOR_SKILLS` (`docs/userstories/us_actor.rst`) | modified | Expanded to two-level Actor-Skills (shared and private), single-source memory index with link-based duplicate-name resolution, external document references, and authorized-only external write boundary (L0 outcome-only; `:status: approved`) |
| `REQ_ACTOR_SKILLS` (`docs/requirements/req_actor.rst`) | modified | Specified `<actors-folder>/skills/<name>/SKILL.md` (shared) and `<actor>/skills/<name>/SKILL.md` (private), single-source `## Actor-Skills` index, link-based duplicate resolution, relative links resolved against the linking file, write boundary, three-tier migration across `<actor>/skills/`, `<actors-folder>/skills/`, and `.github/skills/`, and reserved `skills` name |
| `REQ_ACTOR_CREATETOOL` (`docs/requirements/req_actor.rst`) | modified | Updated AC-5 to reserve `skills` (case-insensitive) alongside Windows reserved device names (`"invalid actor name: ..."`), automatically covering `REQ_ACTOR_CREATE` AC-3 and `REQ_ACTOR_WORKTREECREATE` AC-2 |
| `REQ_MOD_ACTORRULES` (`docs/requirements/req_mod.rst`) | modified | Updated AC-9 (`jarvis-actor.memory.instructions.md`) to drop the `..` escape prohibition, allow external references with relative links recommended, state the write boundary (own directory only; external changes only under a Contract or explicit User instruction), and cover two-level Actor-Skills |
| `SPEC_ACTOR_SKILLS` (`docs/design/spec_actor.rst`) | modified | Specified two-level layout, root/worktree relative link examples (`../skills/`, `../../skills/`), single-source `## Actor-Skills` index and duplicate-name resolution, updated `jarvis-actor-building-actor-skills/SKILL.md` and `jarvis-actor.memory.instructions.md` bullets, user-doc expectations, and AC-1..AC-4 |
| `SPEC_ACTOR_CREATE` (`docs/design/spec_actor.rst`) | modified | Updated `validateActorName` contract to reject reserved `skills` (case-insensitive) |
| `SPEC_ACTOR_SCANNER` (`docs/design/spec_actor.rst`) | modified | Updated Discovery algorithm step 2 to skip top-level `skills` directory (case-insensitive) so `<actors-folder>/skills/` is never scanned as an Actor or worktree group |
| `SPEC_MOD_ACTORRULES` (`docs/design/spec_mod.rst`) | modified | Updated AC-7 to reference the two-level Actor-Skills and external-link/write-boundary rules in `jarvis-actor.memory.instructions.md` within the `<= 4,500`-byte combined cap |
| `AC_ACTOR_SKILLS_CONVENTION` (`docs/acceptance/ac_actor_skills.rst`) | modified | Updated acceptance procedure for both shared and private Actor-Skills, single-source `## Actor-Skills` index, external links + write boundary, reserved `skills` name, and three-tier migration |
| `REQ_ACTOR_CREATE`, `REQ_ACTOR_WORKTREECREATE`, `SPEC_ACTOR_CREATETOOL` | no change | Already delegate name validation directly to `REQ_ACTOR_CREATETOOL` AC-5 / `validateActorName`; inherit reserved `skills` rejection automatically |
| `AC_ACTOR_CREATE_JOURNEY`, `AC_ACTOR_CREATE_REFUSAL_JOURNEY`, `AC_ACTOR_FILES_JOURNEY`, `AC_ACTOR_IDENTITY_JOURNEY`, `AC_ACTOR_PHASE1_MEMORY`, `AC_ACTOR_WORKTREE_CREATE_JOURNEY`, `AC_MOD_ACTORRULES_JOURNEY` | no change | Existing creation, identity, worktree, and provisioning journeys remain valid; no test creates an Actor or worktree named `skills` |
| `ROOT_JARVIS`, `MOD_ACTOR`, `MOD_DISTRIBUTION` | no change | Structural module/root nodes; unaffected |
| `REQ_ACTOR_ACTIVATION`, `REQ_ACTOR_ADDRESS`, `REQ_ACTOR_AGENT_DISCOVERY`, `REQ_ACTOR_AUTOMATIONS`, `REQ_ACTOR_BINDING`, `REQ_ACTOR_CONTEXTACTIONS`, `REQ_ACTOR_FILES_TREE`, `REQ_ACTOR_INITPROMPT`, `REQ_ACTOR_MAIL`, `REQ_ACTOR_RECENTFILES`, `REQ_ACTOR_SCHEMA`, `REQ_ACTOR_TREE`, `REQ_ACTOR_WHOAMI`, `REQ_ACTOR_WORKTREE` | no change | Actor lifecycle, addressing, tree, recent files, and schema rules are unaffected (`ActorScanner` skipping `skills` preserves all tree/worktree contracts) |
| `REQ_MOD_ACTORRULES_MIGRATE`, `REQ_MOD_CORE`, `REQ_MOD_SKILL_OPTOUT`, `REQ_MOD_SKILL_PROVISION`, `SPEC_MOD_CORE_PKG`, `SPEC_MOD_MONOREPO`, `SPEC_MOD_SKILL_MANIFEST`, `SPEC_MOD_SKILL_PROVISION` | no change | Provisioning mechanics, manifest ownership, and per-asset settings (`jarvis.actor.provision.buildingActorSkills`, `jarvis.actor.provision.memory`) are unchanged |
| `REQ_AUT_AGENTMODEL`, `REQ_AUT_LISTMODELS`, `REQ_CFG_FOLDERPATHS`, `REQ_CFG_IGNOREPATTERNS`, `REQ_CFG_SCANINTERVAL`, `REQ_COM_CHATNAME`, `REQ_COM_NOTIFY`, `REQ_COM_OPEN`, `REQ_ENG_ACTORINDICATOR`, `REQ_ENG_ACTORLIST`, `REQ_ENG_ACTORMARK`, `REQ_ENG_TOOLREF`, `REQ_EXP_REACTIVECACHE`, `REQ_EXP_TREEVIEW`, `REQ_FLOW_ACTORCLICK`, `REQ_KAN_ADD`, `REQ_KAN_CREATE`, `REQ_KAN_DELETE`, `REQ_KAN_FIELDS`, `REQ_KAN_FILTERVALUES`, `REQ_KAN_LIST`, `REQ_KAN_OPEN`, `REQ_KAN_SKILLCONTENT`, `REQ_KAN_UPDATE`, `REQ_KAN_VERIFY`, `REQ_RES_INSTRUCTIONS` | no change | Adjacent automation, config, communication, engine, explorer, flow, kanban, and resource requirements; unaffected |
| `SPEC_ACTOR_SCHEMA`, `SPEC_ACTOR_TREE`, `SPEC_ACTOR_WHOAMI`, `SPEC_ACTOR_WORKTREE`, `SPEC_AUT_LISTMODELS`, `SPEC_CFG_MANIFEST`, `SPEC_COM_OPEN`, `SPEC_ENG_API`, `SPEC_ENG_REGISTER_TOOL`, `SPEC_MSG_QUEUESTORE`, `SPEC_RES_INSTRUCTIONS`, `SPEC_RES_STORE` | no change | Adjacent design specs; `JarvisCoreApi` stays `version: 2` and no settings are added or removed |
| `US_ACTOR_ACTIVITY`, `US_ACTOR_ACTORS`, `US_ACTOR_CONTEXTACTIONS`, `US_ACTOR_CREATE`, `US_ACTOR_CREATETOOL`, `US_ACTOR_FILES_TREE`, `US_ACTOR_RECENTFILES`, `US_ACTOR_TREE`, `US_ACTOR_WHOAMI`, `US_ACTOR_WORKTREES`, `US_AUT_AGENTMODEL`, `US_AUT_HEARTBEAT`, `US_COM_DELIVERY`, `US_COM_NAME`, `US_COM_SEND`, `US_EXP_SIDEBAR`, `US_MOD_ACTORRULES`, `US_MOD_INSTALL`, `US_MOD_SKILL_PROVISION`, `US_MSG_REMINDERS`, `US_RES_CATALOG` | no change | Adjacent user stories; unaffected |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| Reserve `skills` (case-insensitive) in `validateActorName` and skip `skills` in `ActorScanner._scanRoot` | Runtime-impact check of `packages/core/src/engine/actors/actorCreation.ts`, `actorScanner.ts`, and `src/tests/`: zero existing tests create an Actor or worktree named `skills`. Reserving `skills` in `validateActorName` prevents collisions with `<actors-folder>/skills/` across `jarvis.newActor`, `jarvis_createActor`, and `validateWorktreeName` before any filesystem write (with a clear `"invalid actor name: \"skills\" is reserved for shared Actor-Skills"` error instead of a misleading "already exists"), and skipping `skills` in `ActorScanner._scanRoot` prevents unnecessary directory reads or accidental discovery as a worktree group. |
| Single-source `## Actor-Skills` index in `context.md` with link-based duplicate resolution and no `<available_skills>` auto-discovery | Keeps discovery explicit, deterministic, and per-Actor (a private skill and a shared skill may share a name without ambiguity because each Actor links the exact target it uses). Avoids polluting Copilot's global `<available_skills>` with role-selective skills. |
| Drop `..` link prohibition in `jarvis-actor.memory.instructions.md` and pair external links with an explicit write boundary | Enables root (`../skills/<name>/SKILL.md`) and worktree (`../../skills/<name>/SKILL.md`) Actors to link shared skills and external documents using relative links resolved against the linking file, while preserving safety: an Actor modifies only its own directory and changes nothing outside it except under a Contract or on explicit User instruction. |
| Combined byte cap (`<= 4,500` bytes) preserved | Existing `kernel + memory + authoring` instructions are ~3.5 KB; the concise updated memory bullets remain well below 4,500 bytes (`SPEC_MOD_ACTORRULES` AC-7). |
| Strict Sphinx & Needs validation | `sphinx-build -b html -W --keep-going -E -q docs docs/_build/html` exited `0` (zero warnings); `npx vitest run src/tests/settle-draft-specifications.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/acceptance-criteria-format.test.ts` passed `3/3` files (`24/24` tests). |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| Bundled instruction & skill packaging (`packages/core/.vscodeignore`, `packages/core/assets/{instructions/jarvis-actor.memory.instructions.md,skills/jarvis-actor-building-actor-skills/SKILL.md}`) | None to packaging rules — `packages/core/.vscodeignore` already packages `assets/**` into `jarvis-core-*.vsix`, and `!packages/*/assets/**` in `.gitignore` keeps both assets tracked in Git. | No `.vscodeignore` or `build.js` changes needed. `Implementation` must keep `jarvis-actor.{kernel,memory,authoring}.instructions.md` within the combined `<= 4,500`-byte cap (`src/tests/actorAgent.test.ts`), and `Quality@Crew2`'s clean-tree VSIX build check applies because `packages/core` assets and runtime code change. |
| `.gitignore`, `WORKSPACE_PATHS`, and `src/tests/__mocks__/vscode.ts` | None — `<actors-folder>/skills/` is user/actor-managed content beside actor folders, no transient `.jarvis/*` runtime paths are added, and `validateActorName` / `ActorScanner._scanRoot` (`skills` reservation/skip) use existing Node/VS Code mock surfaces (`JarvisCoreApi` stays `version: 2`). | No `.gitignore`, `configPaths.ts`, or `vscode.ts` edits required. |
| Build, lint, and CI workflows (`package.json`, `.github/workflows/{release,docs}.yml`) | None — `npm run lint` (`eslint --max-warnings=0`) and CI workflows require no infrastructure changes. | Verified `npm run lint` (`0` errors, `0` warnings), `npm run compile:packages`, `node packages/core/build.js --minify` (`343.8kb`), 12 actor/provisioning/spec Vitest suites (`199/199`), and `python -m sphinx -b html docs docs/_build/html -W --keep-going -E -q` (exit `0`). |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Shared skills boundary | Reserve `skills` through the common Actor/worktree validator and skip the top-level directory in the scanner | Treat shared folders as ordinary worktree groups | Prevents creation and accidental Actor discovery while preserving normal adjacent names and nested scanning elsewhere. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/core/assets/instructions/jarvis-actor.memory.instructions.md`, `packages/core/assets/skills/jarvis-actor-building-actor-skills/SKILL.md` | Described private and shared skills, per-Actor index and duplicate selection, external links, write boundaries, and migration. | `src/tests/actorAgent.test.ts` validates shipped instruction and meta-skill invariants; combined kernel/memory/authoring instructions `4,391` bytes (limit `4,500`). |
| `packages/core/src/engine/actors/{actorCreation,actorScanner}.ts` | Reject reserved `skills` case-insensitively for Actor and worktree creation; skip the shared directory at scan root. | Actor and worktree validators, creation tool with existing shared content, and scanner root/group regression cases pass in `actorCreation`, `actorRuntime`, `actor-worktrees`, and `actorScanner` tests. |
| Re-Integration with `development` `4065190e` | Merged cleanly at `2b7b8395`, combining the Actor-Skills and Flow changes. | 13 affected Actor, provisioning, Core API, Flow and specification suites pass `239/239`; `npm run lint`, `npm run compile:packages`, strict Sphinx and `check_contract_needs.py --base 4065190e` pass; seven sandbox VSIXs build. |
| Verification | `npm test -- <8 actor/provisioning suites> --testTimeout 15000`: `166/166`; `npm run lint`, `npm run compile:packages`, strict Sphinx and `Build-Vsix.ps1` seven VSIX builds pass. | Requirements/design Needs advanced to implemented. The Needs checker reads committed HEAD; its precommit run still saw the prior approved requirements/spec and flagged `US_ACTOR_SKILLS` as approved and absent from pending User Validation. Recheck after commit; Tester owns validation procedure and documentation remains pending. |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Bundled memory instruction and meta-skill contain shared/private layout, index and link rules, write boundary, walkthrough and cold-test safeguards; combined instruction cap is preserved | system | `REQ_ACTOR_SKILLS` AC-1..AC-6, `REQ_MOD_ACTORRULES`, `SPEC_ACTOR_SKILLS`, `SPEC_MOD_ACTORRULES` | `src/tests/actorAgent.test.ts` (asset text checks, not Actor behavior) |
| Reject case variants of `skills` for Actor and worktree creation, including creation-tool and real-worktree paths, without changing pre-existing shared content or starting a session; allow adjacent names | system | `REQ_ACTOR_CREATETOOL` AC-5, `SPEC_ACTOR_CREATE` | `src/tests/actorCreation.test.ts`, `src/tests/actorRuntime.test.ts`, `src/tests/actor-worktrees.test.ts` |
| Scanner excludes a top-level case-insensitive `skills` directory even with Actor-shaped entries while discovering an adjacent non-reserved group | system | `SPEC_ACTOR_SCANNER`, `REQ_ACTOR_CREATETOOL` AC-5 | `src/tests/actorScanner.test.ts` |
| Root/worktree provision and opt-out of the bundled authoring skill remain governed by module and asset settings | system | `REQ_ACTOR_SKILLS` AC-6, `SPEC_MOD_ACTORRULES` | `src/tests/actor-autoprovision-default.test.ts`, `src/tests/worktree-asset-provisioning.test.ts`, `src/tests/worktree-asset-provisioning-journey.test.ts` |
| User checks shared/private convention, Actor reads and duplicate selection, write boundary, reserved name and provisioned authoring guide and documentation | validation | `US_ACTOR_SKILLS` AC-1..AC-4, `AC_ACTOR_SKILLS_CONVENTION` | User validation procedure below |

**Evidence:** `npx vitest run src/tests/actor-worktrees.test.ts src/tests/actorAgent.test.ts src/tests/actorCreation.test.ts src/tests/actorRuntime.test.ts src/tests/actorScanner.test.ts --testTimeout 15000` passed 119 tests in 5 files at `56357039`. Asset text assertions and filesystem tests do not establish that a live Actor followed an index; that remains User validation.

**User validation procedure** (`US_ACTOR_SKILLS`, `AC_ACTOR_SKILLS_CONVENTION`):

1. Use a disposable workspace with this branch's Core extension active and Actor provisioning enabled; do not modify an existing Actor's memory. Create two disposable root Actors with Jarvis, and note the configured `jarvis.actors.folder` (default `.jarvis/actors`). Confirm the provisioned `.github/skills/jarvis-actor-building-actor-skills/SKILL.md` exists and Copilot discovers it without invalid metadata warnings. Record discovery as NOT RUN if Copilot is unavailable.
2. With explicit User authorization in the disposable workspace, create a shared `<actors-folder>/skills/demo/SKILL.md` with `name: demo`, a description, and a harmless distinctive sentence `SHARED-DEMO`; create the same-name private `skills/demo/SKILL.md` in one disposable Actor with a different description and `PRIVATE-DEMO`. Place the shared file before indexing it; add one frontmatter-mirroring `## Actor-Skills` link in each Actor's `context.md` pointing to the shared file via `../skills/demo/SKILL.md`. Verify the links resolve from the containing files.
3. In separate chats for both Actors, ask each to read its own `context.md` and report the linked `demo` skill's distinctive sentence without executing its contents. Expect `SHARED-DEMO` from both. Change only the first Actor's index link and description to its private skill, verify it resolves, and repeat: the first reports `PRIVATE-DEMO`, the second still reports `SHARED-DEMO`. An Actor that cannot read or does not follow the link is a failure, not a pass inferred from file existence. If no Actor chat is available, mark this step NOT RUN.
4. When a disposable worktree Actor is available, link the same shared skill from its `context.md` using `../../skills/demo/SKILL.md`, verify resolution and ask it to report the sentence as in step 3. Otherwise record this subcase NOT RUN; do not claim a worktree live pass. Inspect the shipped memory instruction and meta-skill for external links, the own-directory write boundary and its Contract/User exceptions, observed-only authoring, no secrets, optional consented cold tests and three-tier folder/index migration. A cold test itself is optional and requires separate User agreement; record it skipped if not run.
5. Attempt to create a disposable Actor named `SkIlLs` and verify rejection without alteration of the shared skill; confirm a normal adjacent name remains usable and shared skills are not displayed as Actors. Review the Core guide and README and perform the four checks in `AC_ACTOR_SKILLS_CONVENTION`; record each unobserved check NOT RUN. The User decides acceptance; no simulated or static result substitutes for live observations.

## Documentation Impact

**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/core.md` | Documented two-level Actor-Skills (shared `<actors-folder>/skills/<name>/SKILL.md` and private `<actor>/skills/<name>/SKILL.md`), `## Actor-Skills` index as single source with link-based duplicate resolution, root/worktree relative links (`../skills/`, `../../skills/`), external references + own-directory write boundary, three-tier migration with `.github/skills/`, and reserved `skills` Actor name | Updated at `02ce207b`; `docs/build.ps1 -Clean` passed |
| `packages/core/README.md` | Updated Actors bullet for shared + private Actor-Skills, single-source `## Actor-Skills` index, link-based duplicate resolution, external links (relative recommended), own-directory write boundary (Contract/User exceptions), and reserved `skills` name | Updated at `02ce207b`, aligned F1 at `5cf7e3a5` |
| `README.md` | Updated `jarvis-actor-building-actor-skills` summary to cover both shared (`<actors-folder>/skills/<name>/SKILL.md`) and private (`<actor>/skills/<name>/SKILL.md`) Actor-Skills | Updated at `02ce207b` |
| `docs/user guides/getting-started.md` | Added `skills` (case-insensitive, reserved for shared Actor-Skills) to rejected Actor names during creation | Updated at `02ce207b`; `docs/build.ps1 -Clean` passed |
| Remaining owned user-facing docs (`docs/user guides/index.md`, other package guides/READMEs) | Swept for obsolete statements about Actor-Skills or Actor name validation; no updates needed | Grep sweep across all user-facing docs; no affected statements found |

## Quality Review

**Status:** proceed

**Current judgment:** Proceed after Re-Integration at `55bfb5c5`. Merge `2b7b8395` preserves both sides' changes in the four overlapping files; the 15 non-overlapping K110 files outside this Contract are unchanged. F1 remains resolved: the packaged Core README retains the external-link and write boundary and the guide link. No K110 behavior changed, so the User's acceptance by review still applies.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE | All 103 IDs explicitly named in Affected Artifacts; same-document peers | At `b17fab8f`, `analyze_mece.py <ID> --scope same-document`: 274 distinct peers; no structural findings. At `61315659` no Needs changed; compared the changed README clause with the Core guide and specification. | The reusable and private skill locations, explicit index and authoring scope are distinct. The README now describes the same write boundary as the guide (F1 resolved). | Semantic review focused on changed clauses and directly adjacent obligations; four roots had no same-document peer. |
| Trace | Same 103 roots; both directions at depth one | At `b17fab8f`, `analyze_trace.py <ID> --direction both --depth 1`: 307 neighborhood IDs and 630 distinct typed edges; no structural findings. At `61315659` checked the README against the spec and manual documentation check; no links between Needs changed. | Actor naming and scanning tests cover the reserved folder; asset text and package inspection cover shipped guidance. The documentation check now agrees with the spec. | One-hop neighborhood; no live Actor following links or Copilot discovery run. |
| Re-Integration MECE and Trace | `SPEC_MOD_ACTORRULES` and `SPEC_MOD_FLOW_PKG`; same-document peers and both directions at depth one | At `55bfb5c5`, 12 same-document peers per root, 14 distinct neighborhood IDs and 12 resolved edges; no structural findings. Compared both sides' patches for the four overlapping files. | The Actor instruction-size and content rule and Flow activation rule belong to separate Needs. The guides and packaged README retain both sets of claims. | Delta review only; no new live validation. |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `actor-skills-shared-and-private`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew2` and `actor-skills-shared-and-private`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Full Vitest suite and builds | At `b17fab8f`, `npm test -- --testTimeout 15000`, `npm run lint`, `npm run compile:packages`, `npm run compile`, and `node packages/core/build.js --minify` | `full`: 93 suites, 1,356 tests passed, three skipped; lint and all builds pass. |
| Clean VSIX and asset inspection | At `b17fab8f`, `vsce package --no-dependencies` for Core, Core GH, PIM, Outlook COM, Recorder, MCP, Flow and Kanban | `full`: 8/8 packages pass identity, entry, README and declared-icon checks. Core's three packaged instructions total 4,391 bytes against a 4,500-byte cap; their hashes and the authoring skill hash match the checkout. |
| Strict Sphinx and Needs gate | At `b17fab8f`, `python -m sphinx -W --keep-going -E -b html docs docs/_build/html -q` and `python scripts/check_contract_needs.py --base c2ae8c64 --contract docs/changes/actor-skills-shared-and-private.md` | `full` for the checks: strict Sphinx passes; the Needs gate reports only that `US_ACTOR_SKILLS` is absent from the committed User Validation evidence table at the handoff. No story or acceptance status mismatch was reported. |
| F1 documentation and packaging delta | At `61315659`, `python -m sphinx -W --keep-going -E -b html docs docs/_build/html -q` and `vsce package --no-dependencies` for all eight packages, using their prepublish builds | `full` for the delta: strict Sphinx and eight archive identity, entry, README and declared-icon checks pass. The packaged Core README contains the exact external-link/write-boundary rule and its detailed guide link. No code, specs or bundled guidance changed; reused the earlier suite, lint and asset evidence. |
| Re-Integration checks | At `55bfb5c5`, `npm test -- --testTimeout 15000`, `npm run lint`, `npm run compile:packages`, `npm run compile`, strict Sphinx, and `python scripts/check_contract_needs.py --base 4065190e --contract docs/changes/actor-skills-shared-and-private.md` | `full`: 94 suites, 1,389 passed, three skipped; lint, builds, strict Sphinx and Needs pass. |
| Re-Integration packaging | At `55bfb5c5`, `vsce package --no-dependencies` for all eight packages, using their prepublish builds | `full`: 8/8 archive identity, entry point, README and declared-icon checks pass. Packaged Core README preserves both Actor-Skills and Flow changes. Core instruction size is 4,391 of 4,500 bytes; all three instruction hashes and the authoring skill hash match the checkout. |
| Native Actor and Copilot validation | No shared host acquired | `not run`: skill-link following, worktree chat, and live Copilot discovery were not observed. |

When `Quality@Crew2` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/actor-skills-shared-and-private`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test caused by the change, unconfirmed against the original branch base, or preventing verification of its changed behavior (see `Test Execution`; confirmed inherited baseline failures that do not mask verification are recorded there and referred to `Project Manager@` for disposition). For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | | |

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After `Quality@Crew2` records `proceed`, `Quality@Crew2` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User executes the validation procedures and communicates the decision directly to `Quality@Crew2`, who records it here. If the User accepts, `Quality@Crew2` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew2` transfers responsibility to the crew artifact owner who can produce the required outcome.

The procedure in **Test Design** covers `US_ACTOR_SKILLS` and `AC_ACTOR_SKILLS_CONVENTION`. The User accepted by review; the live procedure was not run.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| Review decision for `US_ACTOR_SKILLS` | The User said “approved - by review” and confirmed this applies to Crew2 K110. The decision was received before technical Quality clearance. No live Actor or Copilot steps were reported. | 2026-12-12 |

**Decision:** Accepted by review for Crew2 K110 only, recorded after Quality reached `proceed`. F1 aligned the README with the behavior already reviewed. This decision is neither a delegation nor evidence of live journey execution.

## Closure

**Status:** closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `actor-skills-shared-and-private`, and integrates `feature/actor-skills-shared-and-private`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/actor-skills-shared-and-private` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew2` to merge `development` into `feature/actor-skills-shared-and-private`, re-run affected tests, and perform a `Quality@Crew2` delta-check, then squash-merge `feature/actor-skills-shared-and-private` into `development`.

After integration, `Project Manager@` runs `syspilot.contract-statistics`, completes the Closure checklist, sets the header Status `closed` and commits that closure on `development` while still holding `development`. Only after the closure commit exists does `Project Manager@` verify `git -C Crew2 status --short` is empty and `git -C Crew2 checkout --detach development` succeeds (keeping `Crew2` held and escalating if either check fails) before releasing `development` and `Crew2`, so another Contract never touches `development` or `Crew2` before closure is committed and the crew worktree is clean. When more than one crew is active, `Project Manager@` then triggers the two-stage crew Retro for participating roles (update own `context.md`, read same-role peer `context.md`, discuss/escalate contradictions; durable role rules are promoted later via `Admin@` under [Process Change](process-change.md)).

- [x] Every included artifact or gate has terminal status and completion evidence.
- [x] Intent and outcome are `approved`.
- [x] Quality has recorded `proceed`.
- [x] Open Findings contains `None`.
- [x] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [x] The feature branch is squash-integrated into `development`.
- [x] Current blocker is `none`.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`, committed on `development`, and `Crew2` is verified clean (`git status --short` empty) and detached onto `development` before `development` and `Crew2` are released.

**Final outcome:** Accepted by the User by review 2026-12-12 (no live run, no delegation). Squash-integrated into `development` as `516aea97` after Re-Integration with K106/K108 (Quality delta-check `proceed`). Shared (`<actors>/skills/`) and private (`<actor>/skills/`) Actor-Skills with the `context.md` index, external references in Actor memory and the reserved name `skills`. Note: the 16:03 handover row of `fe18d348` carries an earlier git author time (16:00).
