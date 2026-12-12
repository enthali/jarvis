# Change Contract: worktree-asset-provisioning

**Status:** closed<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-11-29<br>
- **Operation Mode**: autonomous

- **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Append one line as the last act before handing over, in the same commit that changes Current responsibility. The note says what you did and states facts that change the next owner's situation; evidence stays in your own section.

| Commit date | Commit time | From | To | Note |
|---|---|---|---|---|
| 2026-11-29 | 13:28:05 CET | Project Manager | Architect | User approved autonomous start at 13:27 CET. K83 covers both provisioning triggers; K84 changes only the warning. |
| 2026-11-29 | 13:31:41 CET | Architect | Developer | Specification complete and `approved` for K83 (per-target manifest scoping, `JarvisEngine` module registry with activation + post-scan and pre-session worktree provisioning triggers) and K84 (duplicate-chat warning includes `workingFolder`); strict Sphinx build and format/persona tests pass. |
| 2026-11-29 | 13:35:07 CET | Developer | Technical Writer | K83 and K84 implemented and 9 Needs set `implemented`; the `AC_WORKTREE_ASSET_PROVISION_JOURNEY` journey stays `approved`; no `JarvisCoreApi` change, so no add-on edit. |
| 2026-11-29 | 13:36:52 CET | Technical Writer | Admin | Core and Kanban guides now say that bundled skills and instructions reach worktrees with Actors at startup and before a worktree Actor's first chat, that opt-out applies to every folder, and that each folder is handled alone; strict docs build passes. Your Infrastructure row is undecided (the Architect expects none) and the Test design row follows; please hand to the Tester after yours. |
| 2026-11-29 | 13:38:14 CET | Admin | Tester | No infrastructure change needed; checks in my section. No test uses a real Git worktree, so `AC_WORKTREE_ASSET_PROVISION_JOURNEY` is the first live exercise. |
| 2026-11-29 | 13:46:01 CET | Tester | Quality | 24 new tests with real `git worktree` and the real bundles; no defect found; full suite 1061 pass. Lint warnings rise from 218 to 224 (test fakes). EDH journey steps and `activate()` wiring stay with User validation. |
| 2026-11-29 | 13:50:10 CET | Quality | Project Manager | `proceed` for `49353b6b`; suite 1061, seven clean-tree VSIX, mutations caught; EDH journey, `activate()` wiring and the autoProvision settings go to User validation. |
| 2026-11-29 | 14:23:19 CET | Project Manager | Quality | The User identified automatic provisioning as a verification task. Existing tests cover provisioning behavior; runtime evidence is still needed for activation, first-session wiring, and settings propagation. |
| 2026-11-29 | 14:31:20 CET | Quality | Project Manager | Runtime evidence in my section: real `activate()` of Core and Kanban in a probe shows Trigger 1 at activation, Trigger 2 before the session of a hand-added worktree, and both `autoProvision` settings gating root and worktrees; `proceed` renewed at `160fa82e`. Only the real Extension Development Host and Agent Host remain for User validation. |

## Intent And Outcome

**Owner:** Project Manager<br>
**Status:** approved<br>
**Approval evidence:** The User agreed to the two provisioning triggers and requested one Change for K83 and K84 on 2026-11-29.

### Goal

Make centrally provisioned Jarvis Core and add-on assets available to Worktree Actors (K83), and include the working folder in the duplicate Actor chat warning (K84), before the next patch release.

### Value

An Actor in a fresh worktree gets the same configured skills and instructions as a root Actor, even when those files do not come from Git. A duplicate-chat warning identifies the folder where the duplicate occurred, which matters when Actors with the same base name work in different folders.

### Scope

- **K83:** Extend the shared `provisionModuleAssets` mechanism for configured skills and instructions from Core and enabled add-ons. At module activation, provision the root as today and, after Actor discovery, each existing worktree that contains at least one discovered Jarvis Actor. Use the Actor scanner's worktree metadata and the existing working-folder resolution; process each target folder once per module.
- **K83:** Before creating a Worktree Actor session, ensure the assets are ready in its resolved working folder, whether the session starts manually or through message delivery. This covers a worktree created with `git worktree add` and an `actor.yaml` written by hand after startup, without a separate VS Code window or a `.code-workspace` entry.
- **K83:** Preserve provisioning settings and existing user customizations; scope manifest and cleanup per target so an operation for one folder cannot remove assets in another. Git-tracked project files continue to arrive through checkout.
- **K84:** Include the working folder in the duplicate Actor chat warning in `messagePath.ts`; preserve chat selection and routing.
- Impact discovery starts at `MOD_ACTOR`, `MOD_MESSAGING`, and `MOD_KANBAN`. Direct provisioning links from `REQ_MOD_SKILL_PROVISION` and `REQ_MOD_ACTORRULES` identify the existing module requirements, `SPEC_MOD_SKILL_PROVISION`, `SPEC_MOD_ACTORRULES`, `REQ_KAN_SKILLCONTENT`, and `SPEC_ENG_API` as candidates for Architect review alongside Actor session creation and the warning.

### Observable Outcome

- Start VS Code with a discovered Actor in a worktree whose checkout lacks bundled assets. Verify Core instructions and the enabled Kanban skill and instructions are provisioned in the worktree and normal root provisioning still works.
- After startup, create a worktree and its `actor.yaml` by hand. Verify that opening its first Actor session makes the assets available before the session starts; exercise the same preparation path for a session created by message delivery.
- Verify that opt-out is respected and cleanup in one target leaves the other targets and their user customizations intact.
- When multiple chats match an Actor in one working folder, the warning contains that folder and session selection remains unchanged.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; set by the User only | approved (2026-11-29 13:27 CET) |
| Version control | yes | Project Manager | Local branch `feature/worktree-asset-provisioning`; squash-integrated into `development` at `45b47bb1`; the branch is retained | merged |
| Product specification | yes | Architect | Changed specification artifacts are linked and checked | complete (strict Sphinx build exit 0; format/persona tests 19 passed) |
| Infrastructure impact | yes | Admin | Affected infrastructure artifacts are updated, or none is affected | complete (none affected) |
| Documentation impact | yes | Technical Writer | Affected user-facing documents are updated | complete |
| Implementation and unit verification | yes | Developer | Changed code and passing unit tests are recorded | complete (full vitest 1037 pass, tsc core, lint 0 errors) |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | complete (see Test Design) |
| Quality review and test execution | yes | Quality | Current judgment is `proceed` and `Open Findings` is `None` | proceed |
| User validation | yes | User | Observable outcome is accepted or changes are requested | accepted (2026-11-29 14:35 CET; technical evidence) |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | closed |

## Product Specification

**Owner:** Architect<br>
**Status:** complete

| Artifact | Change | Rationale |
|---|---|---|
| `US_MOD_SKILL_PROVISION` (`us_mod.rst`) | modify | Add AC-7 for bundled assets reaching Git worktrees without manual setup (L0 outcome, no mechanism). |
| `REQ_MOD_SKILL_PROVISION`, `REQ_MOD_SKILL_ORPHAN`, `REQ_MOD_SKILL_OPTOUT` (`req_mod.rst`) | modify | K83: activation + post-discovery worktree provisioning (AC-7), pre-session worktree provisioning (AC-8), per-target manifest and orphan cleanup scoping (AC-5), opt-out across targets (AC-2). |
| `REQ_COM_CHATNAME` (`req_com.rst`) | modify | K84: AC-7 requiring duplicate-chat warning to include the working folder while preserving selection order. |
| `SPEC_MOD_SKILL_PROVISION`, `SPEC_MOD_SKILL_MANIFEST` (`spec_mod.rst`) | modify | K83: optional `targetDir`, non-existent worktree skip, per-`(namespace, manifestKey)` serialization, `JarvisEngine` provisioning registry, Trigger 1 (activation + initial scan) and Trigger 2 (`resolveActorForChat` -> `engine.provisionWorktree`), per-target manifest keys (`jarvis.provisioned.<ns>` for root, `jarvis.provisioned.<ns>@<normalizedTargetKey>` for worktrees). |
| `SPEC_ENG_API` (`spec_eng.rst`) | modify | AC-9 notes module registration for worktree provisioning; `JarvisCoreApi` signature and `version` (`2`) stay unchanged so add-ons like Kanban need no code edit. |
| `SPEC_COM_BINDING` (`spec_com.rst`) | modify | K84: step 1 warning template includes `${workingFolder}` (`... in ${workingFolder}; using ${matches[0].session}`), plus AC-5. |
| `AC_WORKTREE_ASSET_PROVISION_JOURNEY` (`ac_skill_provisioning.rst`) | add | Approved journey covering startup worktree provisioning, post-startup manual worktree/Actor creation (open + delivery), and opt-out isolation. |

All new or modified Needs are `approved`; the Developer sets `implemented`.

| Decision or check | Evidence |
|---|---|
| Shared registry in `JarvisEngine`, zero add-on API breakage: Core's `jarvis-actor` registers through `engine.provisionModuleAssets` just like add-ons (`jarvis-kanban`), keeping `JarvisCoreApi` signature and `version: 2` unchanged. | `SPEC_MOD_SKILL_PROVISION`, `SPEC_ENG_API` AC-9; `packages/kanban/src/extension.ts:290` needs no change. |
| Two triggers: (1) activation provisions root immediately and, once initial `actorScanner.rescan()` finishes (or immediately if already finished), each distinct existing worktree folder once per module; (2) `resolveActorForChat` awaits `engine.provisionWorktree(workingFolder)` for worktree Actors before `createSession` runs (covers manual open, `jarvis_createActorSession`, auto-delivery, manual delivery). | `SPEC_MOD_SKILL_PROVISION` AC-8, AC-9; `packages/core/src/extension.ts:141,188,209,361`. |
| Per-target manifest scoping: root keeps `jarvis.provisioned.<namespace>` (zero migration); worktree targets use `jarvis.provisioned.<namespace>@<normalizedTargetKey>` (POSIX slashes, no trailing slash, lowercased on Windows). Missing worktree directories are skipped without creating them. Concurrent calls per `(namespace, manifestKey)` are serialized. | `REQ_MOD_SKILL_ORPHAN` AC-5, `SPEC_MOD_SKILL_MANIFEST` AC-8, `SPEC_MOD_SKILL_PROVISION` AC-10. |
| K84 duplicate-chat warning: `messagePath.ts:141` literally had `in ; using`; fixed to `in ${workingFolder}; using` with selection order and routing untouched. | `REQ_COM_CHATNAME` AC-7, `SPEC_COM_BINDING` AC-5; `packages/core/src/engine/ahp/messagePath.ts:141`. |
| Depth-2 impact analysis from `REQ_MOD_SKILL_PROVISION`, `REQ_MOD_ACTORRULES`, `SPEC_COM_BINDING`. | `get_need_links.py --direction both --depth 2 --flat --no-build` verified all consumer links; `REQ_MOD_ACTORRULES` and `REQ_KAN_SKILLCONTENT` need no edit because they are consumers of the shared helper. |
| Strict Sphinx build and format/persona tests. | `python -m sphinx -W --keep-going -E -b html . <tmp> -q`: exit 0; `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts`: 19 passed. |

**Notes for the next owners:** Developer: move Core's `jarvis-actor` provisioning call in `extension.ts` onto `engine.provisionModuleAssets` after `engine` creation; add optional `targetDir` + per-`(namespace, manifestKey)` lock + per-target manifest key in `assetProvisioning.ts`; trigger post-initial-scan worktree provisioning and `engine.provisionWorktree(workingFolder)` in `resolveActorForChat`; fix `messagePath.ts:141`; set modified Needs to `implemented`. Tester: add requirement tests for both triggers, target-scoped manifest/orphan/opt-out isolation, missing worktree skip, and K84 warning text (`AC_WORKTREE_ASSET_PROVISION_JOURNEY` is in `ac_skill_provisioning.rst`). Technical Writer: note in worktree/provisioning docs that Core and add-on assets are automatically provisioned into worktrees at startup and before first session. Admin: none expected.

## Infrastructure Impact

**Owner:** Admin<br>
**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| Build, packaging, `release.yml`, `docs.yml` | None. The change edits four existing files under `packages/core/src` and adds no package, dependency, secret, build step, manifest entry or version marker. The bundled skills and instructions it provisions are existing package content. | No edit. At `60a247d9`: `npm run compile:packages` exits 0, `node packages/core/build.js --minify` runs, `vsce package --no-dependencies` of Core succeeds (76 files). Temporary VSIX removed. |
| Test and lint baseline | None. The new test file `src/tests/worktree-asset-provisioning.test.ts` falls under the existing `src/tests/**/*.test.ts` include of `vitest.config.ts`. | `npx vitest run` 1037 passed (81 files); `npm run lint` 0 errors, 218 warnings; `python -m unittest discover scripts` 24 OK; strict Sphinx build `-W --keep-going -E` clean. |
| Repository `.gitignore` | Provisioned skills and instructions land in a worktree's `.github` folder, which the repository ignores (`.github/instructions/*`, `.github/agents/*` apart from tracked exceptions). They do not show up as changes in a worktree. | Read; no action. |
| Provisioning at run time | Files are copied into the user's worktrees by the extension, not by CI. No test here uses a real Git worktree. | Not an infrastructure change; the journey `AC_WORKTREE_ASSET_PROVISION_JOURNEY` is the first live exercise (Tester, User). |

## Implementation And Unit Verification

**Owner:** Developer<br>
**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Where the registry lives | `JarvisEngine` records `(ctx, config)` per namespace in `provisionModuleAssets`; Core's `jarvis-actor` call moved after engine creation and registers the same way | A second registry in `assetProvisioning.ts`; a new `JarvisCoreApi` method | `JarvisCoreApi` and `version: 2` stay unchanged, so `packages/kanban/src/extension.ts` needs no edit. |
| Trigger 1 | Engine subscribes to `onDidScan` in its constructor; the first scan (or registration after it) provisions each distinct worktree folder of discovered Worktree Actors once per module | Provision every folder `git worktree list` reports | Spec asks for worktrees with at least one discovered Actor; the scanner already yields them. |
| Trigger 2 | `resolveActorForChat` awaits `engine.provisionWorktree(workingFolder)` for a Worktree Actor after the existence check and before `ensureActorAgent`; failures are logged per module | Provision in `createSession` of the AHP client | Every session path already goes through `resolveActorForChat`. |
| Per-target manifest | `provisionModuleAssets(ctx, config, targetDir?)`; root keeps `jarvis.provisioned.<ns>`, others use `...@<normalizedTargetKey>`; a missing non-root folder is skipped; calls per manifest key run in a promise chain | Lock per namespace | Keys follow `SPEC_MOD_SKILL_MANIFEST`; per-key chains let different targets run concurrently. |
| K84 | `messagePath.ts` warning reads `in ${workingFolder}; using ...`; selection untouched | none | One-token fix. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/core/src/engine/core/assetProvisioning.ts` | `targetDir`, per-target manifest key, missing-folder skip, per-key serialization | `npx vitest run` @ this commit: 1037 passed; new `src/tests/worktree-asset-provisioning.test.ts` |
| `packages/core/src/engine/core/coreApi.ts` | provisioning registry, Trigger 1, `provisionWorktree`, `setLogger` | same; `tsc` core clean, `npm run lint` 0 errors |
| `packages/core/src/extension.ts` | `jarvis-actor` registers through the engine; Trigger 2 in `resolveActorForChat` | same |
| `packages/core/src/engine/ahp/messagePath.ts` | duplicate-chat warning includes the working folder | `ahp-message-path.test.ts` asserts the folder in the warning |
| `docs/**/*.rst` | 9 Needs `approved` to `implemented` (status lines only) | `scripts/check_contract_needs.py` |

## Test Design

**Owner:** Tester<br>
**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Startup journey with real `git worktree`, real scanner and the real Core and Kanban bundles: root at once, worktree with an Actor after the first scan, byte-identical files, user files untouched, Git shows no provisioned file; root manifest key unchanged, one key per worktree | system | REQ_MOD_SKILL_PROVISION AC-7; REQ_MOD_SKILL_ORPHAN AC-5; AC_WORKTREE_ASSET_PROVISION_JOURNEY 1 | `src/tests/worktree-asset-provisioning-journey.test.ts` |
| Once per folder and module (three Actors, one folder), no repeat on later scans, worktree without Actor untouched, missing folder skipped and not created, module registering after the first scan | system | REQ_MOD_SKILL_PROVISION AC-7 | same |
| Worktree and Actor added after startup: nothing before the session, prepared by `provisionWorktree` for two hand-added worktrees, other worktree untouched, folder spellings are one target, missing folder no-op, nothing before a module registers | system | REQ_MOD_SKILL_PROVISION AC-8; AC_WORKTREE_ASSET_PROVISION_JOURNEY 2 | same |
| Failure isolation: a folder that cannot be written and a module whose state cannot be saved are logged with module and folder, never thrown, and leave the other module and folders prepared | system | REQ_MOD_SKILL_PROVISION AC-7, AC-8 | same |
| Concurrency: five simultaneous preparations of one folder; enable and disable at once with slow state save end disabled with a matching manifest | system | SPEC_MOD_SKILL_PROVISION AC-10 | same |
| Opt-out after a reload removes Kanban from root and worktree while Core and user files stay; re-enable restores; opt-out writes nothing into a never-provisioned folder | system | REQ_MOD_SKILL_OPTOUT AC-2, AC-3; AC_WORKTREE_ASSET_PROVISION_JOURNEY 3 | same |
| Orphan leaves every provisioned target, a same-named user file in an unprovisioned target stays; same folder name under different parents is two targets | system | REQ_MOD_SKILL_ORPHAN AC-3, AC-5 | same |
| Static wiring: the folder of a Worktree Actor, and only that, is prepared after the existence check and before the agent file; manual open, tool and delivery all go through `resolveActorForChat`; both modules register with their opt-out flag; every real bundled path is ignored by `.gitignore` | system | REQ_MOD_SKILL_PROVISION AC-8; REQ_MOD_SKILL_OPTOUT AC-4 | same |
| Duplicate-chat warning for a worktree folder names that folder, not the root, takes the newest chat there, and fires once | system | REQ_COM_CHATNAME AC-7; SPEC_COM_BINDING AC-5 | `src/tests/ahp-message-path.test.ts` |
| Live journey in an Extension Development Host: Core and Kanban activate, real session start in a hand-added worktree, setting `jarvis.kanban.autoProvision` and reload | validation | AC_WORKTREE_ASSET_PROVISION_JOURNEY 1-3 | User validation |

**Method:** Tests are written from the requirements and the journey, not from the code. Git runs for real in a temporary repository with `<repo>.worktrees` beside it; only the extension context is faked. 23 new tests plus one in `ahp-message-path.test.ts`; full suite 1061 pass, lint 0 errors (224 warnings, 6 more than before, `any` in test fakes). 13 mutations: 11 caught (shared manifest key, missing folder created, no serialization (needed a slow state save to show), case-insensitive key dropped, scan provisions on every scan, late module skipped, dedupe by Actor, first module only, trigger 2 removed, errors rethrown, K84 token removed); two survive as equivalent (trailing slash removal, since `path.resolve` already strips it; root Actors counted as worktrees, since the root key is the same and provisioning is idempotent).<br>
**Limits:** Not covered: `activate()` itself and the real session start in `resolveActorForChat` (wiring checked as text only), the Extension Development Host steps, the `jarvis.*.autoProvision` settings reaching the call, and macOS case folding of folder keys (the specification names Windows only). The Developer's own tests in `worktree-asset-provisioning.test.ts` were not duplicated.

## Documentation Impact

**Owner:** Technical Writer<br>
**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/core.md` 'Actors in Git worktrees' | New bullet 'Skills and instructions' (`US_MOD_SKILL_PROVISION` AC-7, `REQ_MOD_SKILL_PROVISION` AC-7, AC-8, `REQ_MOD_SKILL_ORPHAN` AC-5, `REQ_MOD_SKILL_OPTOUT` AC-2): bundled Actor instructions and add-on skills reach every existing worktree with at least one Actor at startup and again before the first chat of a worktree Actor (manual open or message delivery), so a worktree or `actor.yaml` created after startup is covered; opt-out settings apply to every folder; each folder handled alone; user files never touched; missing folder skipped; Git-tracked files arrive by checkout. The `jarvis.actor.autoProvision` setting row now mentions worktrees | this commit; `docs/build.ps1 -Clean` succeeded |
| `docs/user guides/kanban.md` | 'Agent instructions' paragraph and the `jarvis.kanban.autoProvision` row mention worktrees and point to the Core guide | this commit |
| K84 (duplicate-chat warning with the working folder) | No document describes that warning, so nothing to change | search for 'duplicate', 'more than one chat' |
| Root `README.md`, `packages/core/README.md`, `packages/kanban/README.md`, `getting-started.md` | None needed: they describe provisioning at activation in general terms that stay true, and the worktree detail lives in the Core guide | checked |
| `docs/releasenotes.md` | Release's | not edited |

**Not verified by me:** the behaviour was not run in a real worktree (the Developer reports unit tests only; the journey `AC_WORKTREE_ASSET_PROVISION_JOURNEY` is `approved`, not executed). The text states the specified behaviour. I did not look at whether the worktree's `.github` files are git-ignored there as in the root; the guide says only that tracked files arrive by checkout, as the Contract states.
## Quality Review

**Owner:** Quality<br>
**Status:** proceed

**Current judgment:** `proceed` at `49353b6b`. K83: `provisionModuleAssets` takes an optional `targetDir` with a per-target manifest key (root key unchanged, so no migration), skips a missing worktree folder without creating it, and serialises calls per manifest key; `JarvisEngine` keeps a registry of modules and provisions discovered worktrees after the first scan (Trigger 1) and before a Worktree Actor session (Trigger 2, `resolveActorForChat`), logging failures instead of throwing. K84: the warning now names the working folder (the old text read `in ;`). The Tester's 24 tests use real `git worktree` and the real bundles; four of my five mutations are caught. One survives (dropping the `actor.worktree` filter in `_discoveredWorktreeFolders`): root Actors then resolve to the root key, which provisioning treats as the same idempotent target, so it only costs a repeated no-op (equivalent mutant, as the Tester found). Runtime verification at `160fa82e` (the User assigned it to Quality): a probe runs the real `activate()` of Core and Kanban, the real scanner and engine, real `git worktree` and the real bundles; only `vscode` and the Agent Host client are faked. Trigger 1: root and the worktree with an Actor are prepared at activation by both modules. Trigger 2: a worktree added after startup stays empty after `jarvis.rescan`; the real `jarvis_createActorSession` tool for `bob@wt2` has Core and Kanban files in place when the session start is requested. Settings: `jarvis.actor.autoProvision` and `jarvis.kanban.autoProvision` each independently gate root and worktrees (both off writes nothing; one off leaves only the other module). Three mutations are caught (Trigger 2 call removed, Kanban `enabled` fixed true, Core setting key changed). Left to User validation: only the Extension Development Host with the real Agent Host. Minor, the Project Manager's: the User validation row in the artifact table still holds its template text.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| Code review against the specification | `assetProvisioning.ts`, `coreApi.ts`, `extension.ts`, `messagePath.ts` against `SPEC_MOD_SKILL_PROVISION`, `SPEC_MOD_SKILL_MANIFEST`, `REQ_MOD_SKILL_PROVISION` AC-7 and AC-8, `REQ_MOD_SKILL_ORPHAN` AC-5, `REQ_COM_CHATNAME` AC-7 | Read the diff to `db3e3848`; per-target key, missing-folder skip, per-key promise chain, once-after-first-scan trigger, late registration, pre-session trigger after the existence check | no finding | `activate()` and session start run in the probe below; real Extension Development Host and Agent Host not run |

### Test Execution

Quality executes the tests the change affects, and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

| Test or run | Command and commit | Result |
|---|---|---|
| Full suite | `npx vitest run --testTimeout 15000` @ 49353b6b | pass: 82 files, 1061 tests |
| Compile | `npm run compile:packages` @ 49353b6b | pass: exit 0 |
| Lint | `npm run lint` @ 49353b6b | pass: 0 errors, 224 warnings |
| Strict docs build | `python -m sphinx -W --keep-going -b html docs docs/_build/html -E` @ 49353b6b | pass |
| Script tests | `python -m unittest discover scripts` @ 49353b6b | pass: OK |
| Needs check | `python scripts/check_contract_needs.py --contract docs/changes/worktree-asset-provisioning.md` @ 49353b6b | only `REQ_REL_NEEDSCHECK` AC-4 hits (US named in User validation): Project Manager closure step |
| Mutation: shared manifest key, missing folder created, trigger 2 removed, worktree filter removed, K84 token removed | targeted edit, then `npx vitest run` on the three provisioning and message-path test files @ 49353b6b | pass: four mutations failed 1 to 10 tests; the worktree filter survives as an equivalent mutant; reverted, tree clean |
| Runtime probe of `activate()` | temporary vitest file (not committed; the Tester may adopt it): real Core and Kanban `activate()`, real `jarvis.rescan` and `jarvis_createActorSession` handlers, real `git worktree`, real bundles; faked `vscode` and Agent Host client; `npx vitest run src/tests/<probe>.test.ts` @ 160fa82e | pass: 4 tests (defaults, both settings off, kanban off, core off). Mutations: Trigger 2 call removed fails 1; Kanban `enabled: true` fails 2; Core setting key changed fails 2; reverted, tree clean |
| Clean-tree VSIX | detached worktree: `npm ci --ignore-scripts`, `npm run compile`, `node packages/core/build.js --minify`, `vsce package --no-dependencies` x7 @ 49353b6b | pass: seven VSIX at 0.36.0, engine `^1.144.0`, no `.wasm`, no PreRelease |

Quality communicates its `proceed` judgment and supporting evidence directly to the Project Manager.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test. For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | None | None |

## User Validation

**Owner:** User<br>
**Recorded by:** Project Manager<br>
**Status:** accepted

After Quality's `proceed`, the Project Manager presents the observable outcome. The User executes the validation procedures and communicates the decision directly to the Project Manager, who records it here. If the User requests changes, the Project Manager transfers responsibility to the artifact owner who can produce the required outcome.

| Validation | Observation | Date |
|---|---|---|
| `US_MOD_SKILL_PROVISION` (K83) and duplicate-chat warning (K84) | The User accepted on Quality's technical evidence. Runtime verification exercised both provisioning triggers and both settings with real worktrees and bundles and simulated VS Code and Agent Host. The warning was verified automatically. The live acceptance journey was not run and remains unverified. | 2026-11-29 |

**Decision:** accepted (2026-11-29 14:35 CET)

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

**Final outcome:** Core and add-on assets are provisioned in Actor worktrees at activation and before session creation. The duplicate-chat warning identifies the working folder. The User accepted on automated evidence without a live Extension Development Host run. The pre-integration Needs check passed at `2491b771`; squash commit `45b47bb1` is on `development`. The feature branch is retained; statistics are in `.syspilot/stats/worktree-asset-provisioning-stat.md`.
