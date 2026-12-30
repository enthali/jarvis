# Change Contract: k200-actor-skill-startup

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-30<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/k200-actor-skill-startup<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-30T22:50Z | Project Manager | Architect@Crew1 | User approved Intent & Release. |
| 2026-12-30T22:52Z | Architect@Crew1 | Developer@Crew1 | `Architecture & Specification` `done @ 9302b249`: updated `REQ_ACTOR_CREATE` (new AC-12, `:status: approved`), `DES_ACTOR_CREATE` (`context.md` seed, `:status: approved`), `REQ_ACTOR_INITPROMPT` (AC-4), and `DES_ACTOR_INITPROMPT` (short `DEFAULT_INIT_PROMPT`); strict Sphinx (0 warnings) and 24/24 spec tests pass. Next: `Design Review`. |
| 2026-12-30T22:53Z | Developer@Crew1 | Architect@Crew1 | `Design Review` `done @ 9302b249`: no simpler alternatives proposed (`none`); spec matches Intent cleanly with one shared sentence, duplicated memory bullets removed, and no dead ACs found in the changed specs. Next: Architect checks `Design Review`, then `Infrastructure Impact`. |
| 2026-12-30T22:54Z | Architect@Crew1 | Admin@Crew1 | `Design Review` `checked @ 9302b249`: accepted `"none"` (spec is minimal and unchanged). Next: `Infrastructure Impact`. |
| 2026-12-30T22:55Z | Admin@Crew1 | Developer@Crew1 | `Infrastructure Impact` `done @ 162c88a3`: confirmed no build, `.vscodeignore`, `.gitignore`, or CI changes needed (`git diff ac9d4b65..19467087 --stat` empty; `initPromptTemplate.default` is a static manifest edit). `compile:packages`, `lint` (`0` warnings), and 5/6 baseline suites (147/149) pass; flagged 2 expected failures in `actor-creation-model.test.ts:271` (`REQ_ACTOR_CREATE`/`DES_ACTOR_CREATE` are `:status: approved` until Implementation) plus `initprompt-extract-overflow.test.ts:114` and `actorCreation.test.ts` pins. Next: `Implementation`. |
| 2026-12-30T22:57Z | Developer@Crew1 | Technical Writer@Crew1 | `Implementation` `done @ 4da9e17b`: updated `writeActorFiles`, `DEFAULT_INIT_PROMPT`, `packages/core/package.json` default, 4 test files, and flipped `REQ_ACTOR_CREATE`/`DES_ACTOR_CREATE`/`REQ_ACTOR_INITPROMPT`/`DES_ACTOR_INITPROMPT` to `:status: implemented`. Build, lint (0 warnings), strict Sphinx (0 warnings), 6 targeted suites (143/143), and temp Core VSIX check passed. Next: `User Documentation`. |
| 2026-12-30T23:00Z | Technical Writer@Crew1 | Tester@Crew1 | `User Documentation` `done @ e8d0cfe5`: updated `docs/user guides/core.md` (`### Actor-Skills` and `jarvis.agentSession.initPromptTemplate` row) and `docs/user guides/getting-started.md` (new `context.md` contents) for the seeded `## Actor-Skills` read-in-full line and short default startup prompt; `.\docs\build.ps1 -Clean` passed (`0` warnings). Next: `Acceptance Testing`. |
| 2026-12-30T23:03Z | Tester@Crew1 | Quality@Crew1 | `Acceptance Testing` `done @ 32d4793a`: adversarial source walkthrough passed; full test suite passed (136/136 files, 2,307 passed, 3 skipped; `pretest` now compiles and bundles `jarvis-core`). No live VS Code / EDH run was performed. Next: independent Quality checks. |
| 2026-12-30T23:05Z | Quality@Crew1 | Architect@Crew1 | Round 1: strict docs, lint, focused tests and Needs gate passed. Reopened `Architecture & Specification` for the contradictory Actor-Skills design boundary and the unsupported memory-rule removal rationale. Next: resolve Q1 and Q2 before final Quality approval. |
| 2026-12-30T23:07Z | Architect@Crew1 | Developer@Crew1 | Resolved Q1 and Q2 spec side (`a2d9db1e`): updated `DES_ACTOR_SKILLS` Core runtime scope (Q1); restored the non-duplicated `Store only long-lived items under Decision / Finding / Next.` line in `REQ_ACTOR_INITPROMPT` AC-4 and `DES_ACTOR_INITPROMPT`, documented the opt-out effect when `jarvis-actor.memory.instructions.md` is disabled, and set both Needs to `:status: approved` (Q2). Strict Sphinx (0 warnings) and 24/24 spec tests pass. Next: Developer updates `actorStartupPrompt.ts`, `packages/core/package.json`, and `initprompt-extract-overflow.test.ts`, flips `REQ_ACTOR_INITPROMPT`/`DES_ACTOR_INITPROMPT` back to `:status: implemented`, verifies build/tests/Needs gate, and hands back to Quality@Crew1. |
| 2026-12-30T23:09Z | Developer@Crew1 | Quality@Crew1 | `Implementation` `done @ 8d9e46b5`: restored `Store only long-lived items under Decision / Finding / Next.` in `DEFAULT_INIT_PROMPT`, `packages/core/package.json`, and `initprompt-extract-overflow.test.ts`, and flipped `REQ_ACTOR_INITPROMPT`/`DES_ACTOR_INITPROMPT` back to `:status: implemented`. Build, bundle, lint (0 warnings), strict Sphinx (0 warnings), 6 targeted suites (144/144), and Needs gate pass. Next: Quality re-check of Round 1 Q1/Q2. |
| 2026-12-30T23:11Z | Quality@Crew1 | Tester@Crew1 | Round 2: Q1/Q2 resolved; specification and implementation checked at `7c8408f2`, focused tests and fresh-clone Core VSIX passed. Reopened `Acceptance Testing` because the shipped prompt changed after the full-suite gate. Next: rerun full suite on the corrected payload and check the restored line in the existing startup walkthrough. |
| 2026-12-30T23:14Z | Tester@Crew1 | Quality@Crew1 | `Acceptance Testing` `done @ 68c47acc`: Round 2 startup walkthrough confirms restored `Store only long-lived items under Decision / Finding / Next.` line across specs, defaults, and tests; full test suite rerun passed (136/136 files, 2,308 passed, 3 skipped). No live VS Code / EDH run was performed. Next: final Quality check of `Acceptance Testing`. |
| 2026-12-30T23:15Z | Quality@Crew1 | Project Manager | `Acceptance Testing` `checked @ 8f15895a`; the rerun covers the corrected payload, Q1/Q2 are resolved, and all required checks are complete. Judgment: `proceed`. Next: `Integration & Closure`. |
| 2026-12-30T23:17Z | Project Manager | — | Squash-integrated as `4135e95f` onto `development`, pushed, contract stats recorded (`.syspilot/stats/k200-actor-skill-startup-stat.md`), Crew1 detached and released. Closed. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew1 | Project Manager | released |
| `development` | Project Manager | released |

## Intent

**Intent:** K200: Actors should read a matching linked `SKILL.md` in full before acting, not rely on the index summary. Seed a `## Actor-Skills` section near the top of new Actors' `context.md`, with that instruction immediately under the heading and before any descriptions. On new or reset chats, the default startup prompt asks existing Actors to bring their own index into that form without losing or duplicating entries. Keep the default startup prompt short by removing duplicated memory guidance, while preserving identity and the path to memory when no agent file is loaded. Preserve custom prompt settings; do not migrate running chats or bulk-edit existing Actor memories.<br>
**Oracle:** A newly created Actor has the instruction in its skill index at the required position. An existing Actor starting a new or reset chat receives the short default instruction, which handles missing sections and preserves existing links without duplication. An already-open chat is not re-initialized. Specs, configured and fallback defaults, and focused creation and startup checks agree.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Intent, Oracle, mode, and feature branch are recorded; User releases the Contract. | User | checked @ ac9d4b65 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 7c8408f2 |
| **Design Review** | Developer | One round before `Implementation` (independent of `Infrastructure Impact`, sequential under single-writer `Current responsibility`): `### Design Review` records up to 3 simpler alternatives (or one row reading `"none"` when none are proposed) with what each drops, and Architect records accept/reject decisions with reasons. `n/a (reason)` is reserved for skipping the Goal itself. Exception: checked by Architect rather than Quality. | Architect | checked @ 9302b249 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 7c8408f2 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 7c8408f2 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ 7c8408f2 |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 8f15895a |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 4135e95f |

## Records

### Impact

Impact queries:
1. `python C:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py DES_ACTOR_CREATE --direction both --depth 1 --no-build --flat` (10 IDs)
2. `python C:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py DES_ACTOR_INITPROMPT --direction both --depth 1 --no-build --flat` (2 IDs)

All 11 unique returned IDs plus the two query roots (`DES_ACTOR_CREATE`, `DES_ACTOR_INITPROMPT`) and directly identified non-Need artifacts are disposed below.

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `DES_ACTOR_CREATE` | modified (`implemented`) | Updated seeded `context.md` template to include `## Actor-Skills` immediately after title and summary with the read-in-full instruction directly under the heading; implemented in `writeActorFiles`. | 4da9e17b |
| `REQ_ACTOR_CREATE` | modified (`implemented`) | Added AC-12 requiring the shared creation routine to seed `## Actor-Skills` with the read-in-full instruction immediately under the heading before any skill descriptions; delivered in `writeActorFiles`. | 4da9e17b |
| `DES_ACTOR_INITPROMPT` | modified (`implemented`) | Shortened `DEFAULT_INIT_PROMPT` by omitting the 5 memory bullets duplicated in `jarvis-actor.memory.instructions.md` while preserving identity (`${name}`), memory path (`${contextPath}`), `## Actor-Skills` self-alignment (creating it if missing, without loss or duplication), and the non-duplicated `Decision / Finding / Next` line (Q2). | 8d9e46b5 |
| `REQ_ACTOR_INITPROMPT` | modified (`implemented`) | Updated AC-4 to require the short default startup prompt omitting memory rules already in `jarvis-actor.memory.instructions.md` (noting the opt-out effect when that instruction file is disabled), preserving identity, memory path, `## Actor-Skills` self-alignment, and the non-duplicated `Decision / Finding / Next` structure (Q2). | 8d9e46b5 |
| `DES_ACTOR_SKILLS` | modified (`implemented`) | Peer identified outside the depth-1 Impact queries (Q1): updated the Core runtime changes sentence to include seeding `## Actor-Skills` on Actor creation (`DES_ACTOR_CREATE`) and aligning it in the default startup prompt (`DES_ACTOR_INITPROMPT`). | a2d9db1e |
| `DES_ACTOR_CREATETOOL`, `REQ_ACTOR_CREATETOOL` | unchanged | Both `jarvis.newActor` and `jarvis_createActor` call `writeActorFiles`, so the seeded `context.md` applies automatically to both entry points. | — |
| `DES_ACTOR_WORKTREE`, `REQ_ACTOR_WORKTREECREATE` | unchanged | Worktree Actors also go through `writeActorFiles`, keeping `<name>@<worktree>` heading and receiving the same `## Actor-Skills` seed. | — |
| `DES_ACTOR_SCANNER`, `DES_ACTOR_WHOAMI`, `DES_AUT_LISTMODELS`, `DES_COM_OPEN`, `REQ_ACTOR_SCHEMA` | unchanged | Scanning, agent file creation/discovery, model picker, session-open guard (no re-init on already-open chats), and `actor.yaml` schema are unaffected. | — |
| `packages/core/src/engine/actors/actorCreation.ts` | implemented (Developer) | Updated `writeActorFiles` to seed `# ${actorName}\n\n${args.summary}\n\n## Actor-Skills\n\nBefore acting, read a matching linked \`SKILL.md\` in full — never rely on the index summary alone.\n`. | 4da9e17b |
| `packages/core/src/engine/sessions/actorStartupPrompt.ts` | implemented (Developer) | Updated `DEFAULT_INIT_PROMPT` verbatim to match `DES_ACTOR_INITPROMPT`. | 4da9e17b |
| `packages/core/package.json` | implemented (Developer) | Updated `jarvis.agentSession.initPromptTemplate.default` verbatim to equal `DEFAULT_INIT_PROMPT`. | 4da9e17b |
| `docs/user guides/core.md`, `docs/user guides/getting-started.md` | updated (Technical Writer) | Updated `core.md` (`### Actor-Skills` and `jarvis.agentSession.initPromptTemplate` row) and `getting-started.md` (new `context.md` seed) for the seeded `## Actor-Skills` read-in-full instruction and short default startup prompt (preserving custom templates and already-open chats). | e8d0cfe5 |
| `packages/pim/resources/default-actor/context.md` | unchanged | Separate verbatim PIM mail-triage seed (does not call `writeActorFiles`); existing `Jarvis` actor receives the new default startup prompt on new/reset chat without bulk-editing existing seeds. | — |
| `src/tests/actorCreation.test.ts`, `src/tests/actor-creation-model.test.ts`, `src/tests/actor-worktrees.test.ts`, `src/tests/initprompt-extract-overflow.test.ts` | updated (Developer) | Updated exact `context.md` assertions (including `actor-creation-model.test.ts:148`) and rewritten `initprompt-extract-overflow.test.ts` for the short prompt, omitted memory bullets, read-in-full alignment, custom override fallback, and `package.json` parity. | 4da9e17b |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| Share one canonical read-in-full sentence across `writeActorFiles` and `DEFAULT_INIT_PROMPT` | Using the identical wording (`Before acting, read a matching linked \`SKILL.md\` in full — never rely on the index summary alone.`) keeps newly created Actors and existing Actors aligned on new/reset chats with zero drift. | 9302b249 |
| Omit only the 5 memory bullets duplicated in `jarvis-actor.memory.instructions.md`; retain `Decision / Finding / Next` | Only 5 of the 6 prior bullets are covered by `jarvis-actor.memory.instructions.md`; `Store only long-lived items under Decision / Finding / Next.` is not. Retaining that single line preserves all non-duplicated obligations while keeping the prompt short. Opt-out trade-off: when bundled memory rules are disabled, chats receive only this short prompt unless customized via `jarvis.agentSession.initPromptTemplate`. | a2d9db1e |
| Set `REQ_ACTOR_CREATE` and `DES_ACTOR_CREATE` to `:status: approved` until `Implementation` lands | Matches the Contract convention established in `actor-skills-three-tiers`: newly added undelivered ACs stay `:status: approved` until code and tests deliver them (at which point Developer flips them back to `:status: implemented` and runs the Needs gate). | 9302b249 |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| none | — | accepted | Confirmed no simpler alternative needed; spec `9302b249` stands unchanged. | 9302b249 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| Core build, packaging, `.gitignore`, and CI (`packages/core/.vscodeignore`, `.gitignore`, `.github/workflows/release.yml`, `scripts/`) | no infrastructure change (`none`) | `git diff ac9d4b65..19467087 --stat -- .github .gitignore packages scripts test-environments` is empty; `packages/core/src/engine/actors/actorCreation.ts` and `packages/core/src/engine/sessions/actorStartupPrompt.ts` are already compiled and bundled by `packages/core/build.js`, and updating `jarvis.agentSession.initPromptTemplate.default` in `packages/core/package.json` is a static manifest edit with no build, `.vscodeignore`, `.gitignore`, or CI change (verify with `npx vsce package --no-dependencies` to temp during packaging check). Zero stale `initPromptTemplate` / `DEFAULT_INIT_PROMPT` hits in `test-environments/`, `.vscode/`, `scripts/`, or `.github/`. Developer pins: `src/tests/initprompt-extract-overflow.test.ts:114` pins `package.json` default verbatim to `DEFAULT_INIT_PROMPT`; `src/tests/actorCreation.test.ts` pins `writeActorFiles` `context.md`; `src/tests/actor-creation-model.test.ts:271` fails until `REQ_ACTOR_CREATE` and `DES_ACTOR_CREATE` return to `:status: implemented` after Implementation. | 19467087 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `.\docs\build.ps1 -Clean` | passed (0 warnings; all Sphinx-Needs checks passed) | 9302b249 |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | passed (3 files, 24/24 tests); `REQ_ACTOR_CREATE`/`DES_ACTOR_CREATE`/`REQ_ACTOR_INITPROMPT`/`DES_ACTOR_INITPROMPT` are `:status: approved` until `Implementation` | 9302b249 |
| Architect | `.\docs\build.ps1 -Clean` | passed (0 warnings; all Sphinx-Needs checks passed) | a2d9db1e |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | passed (3 files, 24/24 tests); `REQ_ACTOR_INITPROMPT`/`DES_ACTOR_INITPROMPT` set to `:status: approved` until `Implementation` updates `DEFAULT_INIT_PROMPT` | a2d9db1e |
| Admin | `npm run compile:packages` | passed (7 packages) | 19467087 |
| Admin | `npm run lint` | passed (`0` errors, `0` warnings) | 19467087 |
| Admin | `npx vitest run --testTimeout=60000 --maxWorkers=2 src/tests/actorCreation.test.ts src/tests/actor-creation-model.test.ts src/tests/actor-worktrees.test.ts src/tests/initprompt-extract-overflow.test.ts src/tests/manifest-invariant.test.ts src/tests/ahp-interface-surface.test.ts` | 5/6 files passed (147/149 tests); 2 expected failures in `actor-creation-model.test.ts:271` (`REQ_ACTOR_CREATE`, `DES_ACTOR_CREATE` currently `:status: approved` until Implementation flips them back to `implemented`) | 19467087 |
| Developer | `npm run build`; `npm run lint`; `.\docs\build.ps1 -Clean` | passed (7 packages; lint 0 errors / 0 warnings; strict Sphinx 0 warnings, all Sphinx-Needs checks passed) | 4da9e17b |
| Developer | `npx vitest run --testTimeout=60000 --maxWorkers=2 src/tests/actorCreation.test.ts src/tests/actor-creation-model.test.ts src/tests/actor-worktrees.test.ts src/tests/initprompt-extract-overflow.test.ts src/tests/manifest-invariant.test.ts src/tests/ahp-interface-surface.test.ts` (+ rerun `actor-creation-model.test.ts` after fixing line 148) | passed (6 files, 143/143 tests) | 4da9e17b |
| Developer | `node packages/core/build.js` + `npx vsce package --no-dependencies` (temp VSIX `jarvis-core-k200-check.vsix`, deleted after check) | passed (293,007 bytes; packaged `package.json` default and `extension.js` contain `## Actor-Skills` / read-in-full line and no old memory bullets) | 4da9e17b |
| Developer | `python C:\workspace\actor-context\jarvis\skills\syspilot.needs-check\scripts\check_contract_needs.py --contract docs/changes/k200-actor-skill-startup.md --base 6734ad6bfdbcbb1a56171dbf99f97ebdc072a70c --mode after-validation` | passed (exit 0; clean tree; `User Validation` is `n/a`) | 1686192c |
| Developer | `npm run build`; `node packages/core/build.js`; `npm run lint`; `.\docs\build.ps1 -Clean` | passed (7 packages; core bundle; lint 0 warnings; strict Sphinx 0 warnings, all Sphinx-Needs checks passed) | 8d9e46b5 |
| Developer | `npx vitest run --testTimeout=60000 --maxWorkers=2 src/tests/initprompt-extract-overflow.test.ts src/tests/actorCreation.test.ts src/tests/actor-creation-model.test.ts src/tests/actor-worktrees.test.ts src/tests/manifest-invariant.test.ts src/tests/ahp-interface-surface.test.ts` | passed (6 files, 144/144 tests) | 8d9e46b5 |
| Technical Writer | Sweep of `README.md`, `docs/user guides/*.md`, `packages/*/README.md` for `initPromptTemplate`, startup/init prompt, `Actor-Skills`, `index summary`, `in full` | passed (updated `docs/user guides/core.md` and `docs/user guides/getting-started.md`; remaining hits already accurate). | e8d0cfe5 |
| Technical Writer | `.\docs\build.ps1 -Clean` and rendered HTML check of `docs/_build/html/user guides/core.html` | passed (0 warnings; all Sphinx-Needs checks passed; double-backtick inline code renders cleanly with no stray backslashes). | e8d0cfe5 |
| Tester | Adversarial source walkthrough of `writeActorFiles`, `DEFAULT_INIT_PROMPT`, `packages/core/package.json`, `extension.ts` (`startupTextFor`), specs (`REQ_ACTOR_CREATE` AC-12, `DES_ACTOR_CREATE`, `REQ_ACTOR_INITPROMPT` AC-4, `DES_ACTOR_INITPROMPT`), user guides (`core.md`, `getting-started.md`), and K200 test diffs | passed as document/source review: both `jarvis.newActor` and `jarvis_createActor` (including worktree Actors) call `writeActorFiles` and seed the exact `## Actor-Skills` heading + read-in-full line immediately after `# <name>` and summary; `DEFAULT_INIT_PROMPT` equals `package.json` default verbatim, preserves `${name}` and `${contextPath}`, omits duplicated memory bullets, handles missing `## Actor-Skills` without losing/duplicating links, and uses one identical sentence with `writeActorFiles`; custom non-blank `initPromptTemplate` overrides and already-open chat guard are intact. No live VS Code / EDH run was performed. | acf58892 |
| Tester | `npm run bundle --workspace jarvis-core`; `npm test -- --testTimeout=120000 --maxWorkers=2` (note: `pretest` now compiles all 7 packages and bundles `jarvis-core` automatically) | passed (136/136 files, 2,307 passed, 3 skipped; Vitest emitted its Vite native-config future warning). | acf58892 |
| Quality | `.\docs\build.ps1`; `npm run lint`; `npx vitest run --testTimeout=60000 --maxWorkers=2 src\tests\actorCreation.test.ts src\tests\actor-creation-model.test.ts src\tests\actor-worktrees.test.ts src\tests\initprompt-extract-overflow.test.ts`; shared `syspilot.needs-check --mode after-validation --base 6734ad6bfdbcbb1a56171dbf99f97ebdc072a70c` | passed: strict Sphinx and lint with zero warnings, 132/132 focused tests, Needs gate exit 0. Source review confirms new-chat queueing, reset disposal followed by ordinary creation on next open, and unchanged preservation of custom templates and existing chats. No live Copilot compliance or independent fresh-clone packaging run. | 3285a07a |
| Quality | Exact recorded Impact replay; MECE `same-document` and Trace `both`, depth 1, for `DES_ACTOR_CREATE`, `DES_ACTOR_INITPROMPT`, `REQ_ACTOR_CREATE`, and `REQ_ACTOR_INITPROMPT` | Both Impact queries match (10 and 2 results; all 11 unique IDs and both roots accounted for). MECE: 16/16/18/18 peers; Trace: 11/2/13/7 edges. No structural findings; structured coverage data unavailable. Prose comparison of the creation, startup and Actor-Skills obligations found Q1 and Q2, which structural checks do not detect. | 3285a07a |
| Quality | `npm run lint`; `npx vitest run --testTimeout=60000 --maxWorkers=2 src\tests\initprompt-extract-overflow.test.ts src\tests\actor-creation-model.test.ts`; shared `syspilot.needs-check --mode after-validation --base 6734ad6bfdbcbb1a56171dbf99f97ebdc072a70c` | Passed: lint, 51/51 focused tests and committed Needs gate. The restored memory structure appears in both defaults without changing the Actor-Skills instruction or custom override. The guides' description of the short prompt still applies. Prior full-suite evidence predates the prompt correction. | 7c8408f2 |
| Quality | Replay the two recorded Impact queries and check the added `DES_ACTOR_SKILLS` peer with MECE `same-document` and Trace `both`, depth 1 | All 11 returned IDs and both roots retain dispositions; the directly identified peer is now recorded. MECE: 16 peers; Trace: 3 edges; no structural findings, no structured coverage data. Prose now allows the explicitly bounded creation and startup changes. | 7c8408f2 |
| Quality | `npm ci --no-audit --no-fund`; `npm run package --workspace jarvis-core -- --out <temp>\core.vsix` in a fresh clone; inspect archive contents | Passed: packaged manifest default matched the source, extension bundle kept the restored memory structure and skill link preservation, and the worker entry was present. No live Copilot compliance run. | 7c8408f2 |
| Tester | Round 2 startup walkthrough of restored Q2 line across `REQ_ACTOR_INITPROMPT` AC-4, `DES_ACTOR_INITPROMPT`, `DEFAULT_INIT_PROMPT`, `packages/core/package.json`, and `initprompt-extract-overflow.test.ts` | passed: `Store only long-lived items under Decision / Finding / Next.` is restored verbatim in both defaults and matches the spec; the 5 duplicated memory bullets remain omitted, the `## Actor-Skills` read-in-full and link-preservation wording is unchanged, and custom overrides remain intact. No live VS Code / EDH run was performed. | 1f370fdf |
| Tester | `npm test -- --testTimeout=120000 --maxWorkers=2` (Round 2 rerun on corrected payload) | passed (136/136 files, 2,308 passed, 3 skipped; Vitest emitted its Vite native-config future warning). | 1f370fdf |
| Quality | Review the round 2 startup walkthrough and full-suite rerun; compare packaged, tested, and handoff revisions | Passed for the agreed source and automated scope: only the Contract changed between the fresh-clone Core VSIX check, startup walkthrough, full-suite rerun, and this handoff. No live VS Code / EDH run; User Validation remains `n/a` as recorded. | 8f15895a |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | major | Architecture & Specification | Architect | Q1: `DES_ACTOR_SKILLS` limited Core runtime changes to provisioning and reserving `skills`, contradicting K200. The design now names creation seeding and startup alignment, with the peer explicitly disposed in `### Impact`. | resolved @ a2d9db1e |
| 1 | major | Architecture & Specification | Architect | Q2: The ADR treated all six removed startup bullets as duplicates, but the memory instruction lacks `Decision / Finding / Next` and may be opted out of. The spec now states the opt-out effect and both defaults restore the non-duplicated structure in one line; the focused regression checks preservation. | resolved @ 8d9e46b5 |
| 2 | — | Final Approval | Quality | `proceed`: the creation seed and corrected startup defaults meet the agreed behavior. Both findings are resolved, the packaged prompt was checked, and the full suite passed on the same payload. No open findings. | 8f15895a |
