# Change Contract: resources-feature-toggle

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager@<br>
**Assigned crew:** Crew1<br>
**Current blocker:** none<br>
**Created:** 2026-12-08<br>
- **Operation Mode**: **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-08 | 11:46 | Project Manager | Architect@Crew1 | User approved Contract release (2026-12-08 11:46 CET); `Crew1` held via Resource Mutex. Determine specification impact and update Needs before handing on. |
| 2026-12-08 | 11:59 | Architect@Crew1 | Admin@Crew1 | Product Specification updated across L0–L2 (`jarvis.resources.enabled`, multi-queue hint, `excludeInstructions`, `removeResourceCatalog`, 8 core config groups); strict Sphinx and spec format tests pass. Handing over for Infrastructure impact (`.gitignore` cleanup). |
| 2026-12-08 | 12:06 | Admin@Crew1 | Developer@Crew1 | Removed retired `.gitignore` entries (`683744fb`), verified build/packaging/CI workflows have no further infrastructure impact, and confirmed with `Admin@`. |
| 2026-12-08 | 12:13 | Developer@Crew1 | Technical Writer@Crew1 | Added `jarvis.resources.enabled` gating for the Resources view, commands/watcher, AHP tools, startup pending-wake-up flush and catalog sync; disabled mode removes the generated catalog and excludes/removes the static Resources Actor instruction through `ModuleAssetConfig.excludeInstructions`. Added the interchangeable-pool hint. Focused toggle/provisioning/manifest suites pass 61/61, strict Sphinx and all six VSIX packages pass; the full suite has 1 unrelated release-contract wording failure (1,255/1,256 pass). |
| 2026-12-08 | 12:16 | Technical Writer@Crew1 | Tester@Crew1 | Updated `docs/user guides/core.md`, `packages/core/README.md`, `README.md`, and `docs/user guides/getting-started.md` for `jarvis.resources.enabled` (default `true`, disabled cleanup/gating) and the interchangeable-pool multi-queue hint; `docs/build.ps1 -Clean` passed with 0 warnings. Handing over for Test design. |
| 2026-12-08 | 12:22 | Tester@Crew1 | Quality@Crew1 | Strengthened disabled provisioning to start from an actually provisioned Resources rule, covered all gated runtime surfaces and added `AC_RES_FEATURE_TOGGLE_JOURNEY`. Focused matrix passes 9 files / 117 tests, strict Sphinx passes, and disabling the exclusion branch is caught by the stale-rule cleanup test. Test design is complete with no finding. |
| 2026-12-08 | 12:26 | Quality@Crew1 | Architect@Crew1 | Verified that an Actor can hold two interchangeable pool members after immediate grants or two promotions. Returned the pool requirement and L0 toggle criterion for clarification. User Validation remains pending. |
| 2026-12-08 | 12:28 | Architect@Crew1 | Developer@Crew1 | Resolved specification side of F1 (`REQ_RES_INSTRUCTIONS` AC-2 and `SPEC_RES_INSTRUCTIONS`: stop requesting on first grant, go idle only after all pool members return `queued`, retain one held member and release every other requested pool member to clear leftover queue entries and additional holds) and F2 (`US_CFG_FEATURETOGGLES` AC-5 rewritten as observable L0 outcome without key/type); strict Sphinx and spec format tests pass. Handing over to align the bundled rule and checks. |
| 2026-12-08 | 12:30 | Developer@Crew1 | Quality@Crew1 | Updated the bundled Resources rule and assertions to stop on the first pool grant, idle only after every requested member returns `queued`, retain one held member, and release every other requested member to clear queues and additional holds. Focused rule/provisioning/worktree suites pass 29/29; diff check is clean. Ready to confirm F1 and F2; F3 remains the unrelated inherited baseline failure. |
| 2026-12-08 | 12:31 | Quality@Crew1 | Developer@Crew1 | Verified F2 and the extra-hold cleanup in F1. Returned the remaining pool wait-rule mismatch; the public Core guide also still describes the old procedure. User Validation remains pending. |
| 2026-12-08 | 12:35 | Developer@Crew1 | Quality@Crew1 | Aligned the shipped pool rule and guide with the explicit exception to generic `queued` idling: keep trying unrequested candidates, idle only when all requested members are queued, stop on first grant, then retain one and release every other requested member. PM/User authorized the inherited Release assertion update; it now checks tool-neutral presentation by `Quality@CrewN`. Focused 76/76 and full 1,256/1,256 tests pass, with strict Sphinx and cumulative diff checks clean. |
| 2026-12-08 | 12:50 | Quality@Crew1 | Project Manager@ | Recorded direct User acceptance of `9cc4dc37` after the independent review. No live observations were supplied; integration and closure remain pending. |
| 2026-12-08 | 12:58 | Project Manager | - | Re-integration delta-check clean (1,261 tests); squash b74377c4; statistics recorded; Contract closed. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved K91 scope in backlog and authorized initializing `resources-feature-toggle` on `Crew1` (2026-12-08 11:44 CET).

### Goal

1. Make the Jarvis Resource Mutex feature in `jarvis-core` toggleable via `jarvis.resources.enabled` (boolean, default `true`, analogous to `jarvis.messages.enabled`, `jarvis.heartbeat.enabled`, and `jarvis.reminders.enabled`). When disabled, Jarvis Core does not publish the five `jarvis_*Resource` tools to the Agent Host, hides the Resources tree view, and does not install or keep the always-on resource instructions (`jarvis-actor.resources.instructions.md` and `jarvis-resources.catalog.instructions.md`).
2. Add a concise resource-group / multi-queue hint to `jarvis-actor.resources.instructions.md` for cross-actor pools of interchangeable resources (acquire all members, stay queued on busy ones, and release remaining queued entries once one is granted).
3. Clean up the two stale `.gitignore` lines left over after `process-change-resource-mutex` (`!.github/instructions/semaphore.instructions.md` and `.syspilot/resources.md`).
4. Fix the inherited Release publication assertion (`src/tests/release-notes-publication-system.test.ts`) to the tool-neutral `presented directly to the User by Quality@CrewN` wording; PM and User authorized this scope addition on 2026-12-08.

### Value

Workspaces that do not use multi-actor resource mutex coordination (for example PIM/Pantheon workspaces) can disable the feature cleanly without tool, tree-view, or always-on prompt overhead, while multi-actor workspaces keep full mutex coordination by default and gain concise guidance for interchangeable resource pools.

### Scope

- `packages/core/package.json` (`jarvis.resources.enabled` setting, Resources view `when` clause, manifest/configuration).
- `packages/core/src/extension.ts` and `packages/core/src/engine/resources/*` (gating tool registration, tree view, and resource instruction/catalog installation/removal on `jarvis.resources.enabled`).
- `packages/core/assets/instructions/jarvis-actor.resources.instructions.md` (and synced `.github/instructions/jarvis-actor.resources.instructions.md`): concise resource-group / multi-queue hint.
- `.gitignore`: remove stale `!.github/instructions/semaphore.instructions.md` and `.syspilot/resources.md` entries.
- Product specification/Needs (`docs/userstories/`, `docs/requirements/`, `docs/design/`, `docs/acceptance/`), unit and system tests, and user-facing documentation.

### Observable Outcome

- With `jarvis.resources.enabled` set to `true` (default), all five `jarvis_*Resource` tools are published, the Resources tree view is visible, and `jarvis-actor.resources.instructions.md` (including the concise multi-queue hint) plus the live catalog instruction are installed.
- With `jarvis.resources.enabled` set to `false`, none of the five `jarvis_*Resource` tools are published, the Resources tree view is hidden, and the always-on resource instructions are not installed/kept.
- `.gitignore` no longer contains `!.github/instructions/semaphore.instructions.md` or `.syspilot/resources.md`.
- Strict Sphinx build, unit/system tests, and clean 6-VSIX packaging checks pass with Quality judgment `proceed` and User acceptance.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User approved Contract release (2026-12-08 11:46 CET) | approved |
| Version control | yes | Project Manager | Local branch `feature/resources-feature-toggle`; squash-integrated into `development` at closure; the branch is retained | active |
| Product specification | yes | Architect | L0–L2 Needs updated (`us_cfg.rst`, `us_res.rst`, `req_cfg.rst`, `req_res.rst`, `spec_cfg.rst`, `spec_exp.rst`, `spec_mod.rst`, `spec_res.rst`); strict Sphinx (`-W --keep-going -E`, 0 warnings) and spec tests (19/19) pass | complete |
| Infrastructure impact | yes | Admin | Retired `.gitignore` lines removed (`683744fb`); build, VSIX packaging, and CI workflows verified unaffected and confirmed via `Admin@` consultation (`gitignore-manager.test.ts` 22/22 pass, `git check-ignore` verified) | complete |
| Documentation impact | yes | Technical Writer | Updated `docs/user guides/core.md`, `packages/core/README.md`, `README.md`, and `docs/user guides/getting-started.md`; `docs/build.ps1 -Clean` passed (0 warnings) | complete |
| Implementation and unit verification | yes | Developer | Default-on toggle, disabled cleanup, tool/view gating, selective instruction provisioning, catalog removal, clarified pool-idle/cleanup protocol and PM/User-authorized Release assertion pass 1,256/1,256 tests, strict Sphinx and six VSIX packages | complete |
| Test design | yes | Tester | Real-file cleanup, guarded activation wiring, multi-queue guidance and `AC_RES_FEATURE_TOGGLE_JOURNEY` cover the changed stories/requirements; 9 files / 117 tests pass, strict Sphinx passes, and the exclusion mutation is caught | complete |
| Quality review and test execution | yes | Quality | F1–F3 independently verified; 1,256 tests, strict Sphinx, and six VSIX checks passed; live journey pending User Validation | proceed |
| User validation | yes | User | User directly accepted the reviewed outcome at `9cc4dc37`; no live observations supplied | accepted |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | pending |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `resources-feature-toggle` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire `development`. Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew1` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `resources-feature-toggle`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew1` and all `Current responsibility` writes on `feature/resources-feature-toggle` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew1` is verified clean (`git -C Crew1 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `resources-feature-toggle`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew1` clean-tree + detach verification onto `development` before releasing `development` and `Crew1` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | not applicable: change does not interact with classic Outlook COM/MAPI. |
| `hw-win-sandbox` (Windows Sandbox VM) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | not applicable: change does not require Windows Sandbox VM. |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | Acquire for `resources-feature-toggle` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `resources-feature-toggle`) and release immediately after the run — always before handoff, `User Validation`, or integration. |

## Product Specification

**Status:** complete

### Affected Artifacts

Built with the project's impact skill. Record the query and give every reported ID one row with its disposition; add by hand the artifacts the query cannot report, such as new ones. The query output is a candidate list, not a complete scope.

Impact query: `python .github/skills/syspilot.impact-python/scripts/get_need_links.py <ID> --direction both --depth 1 --flat` for `MOD_RESOURCES`, `REQ_RES_TOOLS`, `REQ_RES_VIEW`, `REQ_RES_INSTRUCTIONS`, `REQ_MOD_ACTORRULES`, `SPEC_EXP_EXTENSION`, `REQ_CFG_TOGGLES`, and `REQ_CFG_GROUPS`.

| Artifact | Change | Rationale |
|---|---|---|
| `US_CFG_FEATURETOGGLES` (`docs/userstories/us_cfg.rst`) | modified | Added observable L0 AC-5 for disabling resource coordination (default enabled; no views, actions, or guidance shown/kept when disabled; exact key/type/default kept at L1/L2 per F2). |
| `US_RES_CATALOG` (`docs/userstories/us_res.rst`) | modified | Added interchangeable resource-pool coordination to AC-3 (user-facing, no mechanism names). |
| `REQ_CFG_TOGGLES` (`docs/requirements/req_cfg.rst`) | modified | Added `jarvis.resources.enabled` (default `true`) and AC-5 defining full disabled behavior (no view, commands, `jarvis_*Resource` tools, or always-on resource instructions; remove previously installed copies); set `:status: implemented`. |
| `REQ_CFG_GROUPS` (`docs/requirements/req_cfg.rst`) | modified | Added `Resources` group between `Reminders` and `Gitignore` (8 core groups in order) so manifest and existing group-order tests stay aligned. |
| `REQ_RES_TOOLS` (`docs/requirements/req_res.rst`) | modified | Gated publishing of all five `jarvis_*Resource` tools on `jarvis.resources.enabled` (`REQ_CFG_TOGGLES` AC-5). |
| `REQ_RES_INSTRUCTIONS` (`docs/requirements/req_res.rst`) | modified | Gated both static rules (`jarvis-actor.resources.instructions.md`) and generated catalog (`jarvis-resources.catalog.instructions.md`) on `jarvis.resources.enabled` (including removal in root/worktrees when `false`) and specified interchangeable-pool protocol in AC-2 (stop on first grant, go idle only after all pool members queue, retain one held member and release every other requested member per F1). |
| `REQ_RES_VIEW` (`docs/requirements/req_res.rst`) | modified | Added `when: "config.jarvis.resources.enabled == true"` to AC-1. |
| `SPEC_CFG_MANIFEST` (`docs/design/spec_cfg.rst`) | modified | Added `Resources` configuration group with `jarvis.resources.enabled` (boolean, default `true`). |
| `SPEC_CFG_TOGGLEGUARDS` (`docs/design/spec_cfg.rst`) | modified | Added `resources.enabled` guard block in `extension.ts` `activate()` (enabled vs disabled cleanup paths); set `:status: implemented`. |
| `SPEC_CFG_VIEWGATING` (`docs/design/spec_cfg.rst`) | modified | Added `jarvisResources` -> `config.jarvis.resources.enabled == true` row. |
| `SPEC_EXP_EXTENSION` (`docs/design/spec_exp.rst`) | modified | Added `"when": "config.jarvis.resources.enabled == true"` to `jarvisResources` view contribution; updated note that only ACTORS has no toggle. |
| `SPEC_MOD_SKILL_PROVISION` (`docs/design/spec_mod.rst`) | modified | Added optional additive `excludeInstructions?: string[]` field to `ModuleAssetConfig` and Step 4 enumeration filter so excluded instructions are omitted and removed by Step 6 orphan cleanup. |
| `SPEC_MOD_ACTORRULES` (`docs/design/spec_mod.rst`) | modified | Passed `excludeInstructions: ['jarvis-actor.resources.instructions.md']` when `jarvis.resources.enabled` is `false`. |
| `SPEC_RES_STORE` (`docs/design/spec_res.rst`) | modified | Gated startup/worktree catalog sync on `jarvis.resources.enabled` and specified `removeResourceCatalog(targetFolders)` for disabled cleanup. |
| `SPEC_RES_TOOLS` (`docs/design/spec_res.rst`) | modified | Gated wiring of `createResourceTools(...)` into AHP `messagePath.tools` on `jarvis.resources.enabled`. |
| `SPEC_RES_VIEW` (`docs/design/spec_res.rst`) | modified | Added `when` clause and gated tree view, commands, and `.jarvis/resources.yaml` watcher registration on `jarvis.resources.enabled`. |
| `SPEC_RES_INSTRUCTIONS` (`docs/design/spec_res.rst`) | modified | Specified interchangeable-pool protocol (stop on first grant, go idle only after all pool members queue, retain one held member and release every other requested member per F1) and `jarvis.resources.enabled` gating/removal for both static rules and generated catalog (AC-1, AC-2). |
| `AC_RES_FEATURE_TOGGLE_JOURNEY` (`docs/acceptance/ac_resources.rst`) | added | Added a live validation journey for default-on surfaces, disabled cleanup without state deletion, and re-enable restoration. |
| `MOD_RESOURCES`, `US_RES_MUTEX`, `US_RES_VIEW`, `US_CFG_GROUPS`, `REQ_EXP_TREEVIEW`, `REQ_MOD_ACTORRULES`, `REQ_COM_CAPABILITY`, `REQ_ACTOR_ADDRESS`, `REQ_CFG_IGNOREPATTERNS`, `REQ_RES_WAKEUP`, `REQ_MSG_LOGSETTING`, `REQ_OLK_*`, `SPEC_OLK_SETTINGS`, `SPEC_CFG_IGNOREMANAGER` | unchanged | Checked via impact query; no behavioral or interface change required (existing contracts remain valid). |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| Selective instruction gating via `ModuleAssetConfig.excludeInstructions` | Keeps `packages/core/assets/instructions/jarvis-actor.resources.instructions.md` at its canonical path, avoids breaking `JarvisCoreApi` (`version: 2`), and reuses `assetProvisioning.ts` Step 6 orphan cleanup to remove previously installed copies across root and all discovered worktrees when `jarvis.resources.enabled` is `false`. |
| Core configuration group order (`REQ_CFG_GROUPS`) | Added `Resources` between `Reminders` and `Gitignore` (8 core groups). Note for Developer: existing tests `src/tests/legacy-hook-files.test.ts` and `src/tests/purge-deprecated-and-stale-specs.test.ts` assert the exact `contributes.configuration` title array and must be updated alongside `packages/core/package.json`. |
| Strict Sphinx & spec format validation | `python -m sphinx -b html -W --keep-going -E docs docs/_build/html` passed (0 warnings, `module_lacks_root`/`story_lacks_module`/`ac_lacks_validates` passed); `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts` passed (19/19). |
| F1/F2 clarification pass (`REQ_RES_INSTRUCTIONS` AC-2, `SPEC_RES_INSTRUCTIONS`, `US_CFG_FEATURETOGGLES` AC-5) | Specified stop-on-first-grant, pool-complete-before-idle, and retain-one/release-all-other-requested-members cleanup (covers both immediate grants and multi-promotion races without stranding holds); moved key/type/default out of L0 AC-5. Strict Sphinx (0 warnings) and spec tests (19/19) re-verified. |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| `.gitignore` | Affected | Removed retired `!.github/instructions/semaphore.instructions.md` and `.syspilot/resources.md` entries and updated the `.syspilot/stats/` comment (`683744fb`). Preserved `!.github/instructions/contract-handling.instructions.md`, `# BEGIN JARVIS MANAGED` (matching `WORKSPACE_PATHS` in `packages/core/src/engine/core/configPaths.ts` regardless of toggle state), and `testdata/.jarvis/*`. Verified via `git check-ignore -v` and `npx vitest run src/tests/gitignore-manager.test.ts` (22/22 pass). |
| `packages/core/build.js`, `packages/core/.vscodeignore`, `packages/core-gh`, root `package.json` | Not affected | Inspected directly: `packages/core/assets/instructions/jarvis-actor.resources.instructions.md` remains bundled inside `jarvis-core-*.vsix` independent of runtime `jarvis.resources.enabled` gating (`excludeInstructions`); no build script, `.vscodeignore`, or workspace script changes required. |
| `.github/workflows/release.yml`, `.github/workflows/docs.yml` | Not affected | Inspected directly: OIDC 6-extension Marketplace publishing, `core-gh` GitHub Release shim packaging, and Sphinx Pages deployment require no workflow changes. |
| Repository-wide coordination (`Admin@` consultation & live Resource Mutex pool) | Confirmed | Consulted `Admin@` (`CONSULTRESPOND`, 2026-12-08 12:05 CET): confirmed `.gitignore` (`683744fb`) and workflow/packaging assessment (`Admin@` also cleaned `.syspilot/resources.md` from local `.git/info/exclude`); `jarvis.resources.enabled: true` default preserves Jarvis's live 8-resource mutex pool without workspace settings changes. |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Feature state | Read `jarvis.resources.enabled` once at activation and guard Resources-only setup; changing it requires reload like the existing Core toggles | Runtime de-registration/unregistration | Matches `SPEC_CFG_TOGGLEGUARDS`; enabled state publishes tools/registers the view, commands and watcher, while disabled state performs cleanup without registering runtime surfaces. |
| Static instruction cleanup | Add `excludeInstructions?: string[]` to additive `ModuleAssetConfig`; omit the Resources instruction and let existing orphan cleanup remove previously provisioned copies | Special-case file deletion in `extension.ts` or disable all Actor instructions | Keeps ownership in `assetProvisioning.ts`, preserves `JarvisCoreApi` compatibility, and applies uniformly to root and discovered worktrees. |
| Generated catalog cleanup | Add `removeResourceCatalog(targetFolders)` and invoke it from the disabled scan path; enabled scans use `syncResourceCatalog` unchanged | Leave stale catalogs or derive cleanup from a separate watcher | Removes only the generated Resources file and preserves unrelated instruction files while following the existing worktree scan lifecycle. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/core/package.json` | Added Resources config group/default-on setting and gated `jarvisResources` view. | Focused suites 61/61; manifest group/view assertions added. |
| `packages/core/src/extension.ts` | Conditioned Resource store/tool/view/watcher/command setup and startup/catalog cleanup on `jarvis.resources.enabled`; passed selective instruction exclusion. | Focused suites 61/61; `npm run compile` / VSIX build pass. |
| `packages/core/src/engine/core/types.ts`, `assetProvisioning.ts` | Added `excludeInstructions` and orphan-cleanup filtering for one instruction without disabling the other Actor instructions. | `actor-autoprovision-default.test.ts` now covers exclusion and removal. |
| `packages/core/src/engine/resources/resourceStore.ts` | Added targeted `removeResourceCatalog` cleanup for root/worktree folders. | `resource-mutex.test.ts` proves only the generated catalog is removed. |
| `packages/core/assets/instructions/jarvis-actor.resources.instructions.md` | Added the interchangeable-pool multi-queue hint. | `resource-tree-provider.test.ts` asserts the required wording. |
| Validation summary | 61 focused toggle/provisioning/manifest/store tests pass; strict Sphinx and all six VSIX packages pass. `npm test` passes 1,255/1,256; the sole failure is unrelated `release-notes-publication-system.test.ts` expecting the old `ask_user` phrase in `release.md`, outside this change. | Commands run in `Crew1`; cumulative diff check and all changed-file lint/type-checks pass. |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Default-on manifest setting, Resources group order, view `when` clause and guarded runtime construction cover the enabled and disabled activation surfaces | system (manifest/source wiring) | `US_CFG_FEATURETOGGLES` AC-5, `REQ_CFG_TOGGLES` AC-5, `REQ_CFG_GROUPS`, `REQ_RES_TOOLS`, `REQ_RES_VIEW`, `SPEC_RES_TOOLS`, `SPEC_RES_VIEW` | `src/tests/resource-tree-provider.test.ts` |
| Disabling provisioning removes an actually stale Resources rule while keeping the other bundled Actor instructions and runtime state untouched | system (real instruction files) | `US_RES_CATALOG` AC-3, `REQ_RES_INSTRUCTIONS` AC-1, `SPEC_MOD_SKILL_PROVISION`, `SPEC_MOD_ACTORRULES` | `src/tests/actor-autoprovision-default.test.ts` |
| Disabled cleanup removes only generated catalogs in root and discovered worktree folders | system (real files) | `REQ_RES_INSTRUCTIONS` AC-3/AC-4, `SPEC_RES_STORE`, `SPEC_RES_INSTRUCTIONS` | `src/tests/resource-mutex.test.ts` |
| Static Resources guidance retains queued-idle/release rules and the interchangeable-pool multi-queue release hint | system (bundled asset) | `US_RES_CATALOG` AC-3, `REQ_RES_INSTRUCTIONS` AC-2 | `src/tests/resource-tree-provider.test.ts` |
| User journey observes default-on, disabled tool/view/command/instruction removal, state preservation, re-enable restoration and multi-queue guidance | validation | `US_CFG_FEATURETOGGLES` AC-5, `US_RES_CATALOG` AC-3/AC-4, `AC_RES_FEATURE_TOGGLE_JOURNEY` | `docs/acceptance/ac_resources.rst` |

**Method:** Provisioning and store tests use real root/worktree instruction files and preserve unrelated files/state. Manifest/source assertions cover VS Code registration surfaces that Node tests cannot instantiate without a full Extension Development Host. The User journey owns live tool-list, view, command/watcher and reload-cleanup observation.

**Validation procedure:** In a Core EDH on `testdata`, verify default-on Resources tools/view/instructions and the pool hint; disable `jarvis.resources.enabled`, reload, verify all five resource tools and the Resources view/instructions/command effects are absent while state remains; re-enable and reload, then verify surfaces/catalog/state are restored.

**Limits:** Automated tests do not render the Resources view or observe Agent Host publication in a live chat. `AC_RES_FEATURE_TOGGLE_JOURNEY` covers those reload boundaries; watcher absence is anchored by guarded source wiring plus live-view/tool absence.

**Evidence:** `npx vitest run` over `resource-tree-provider`, `resource-mutex`, `actor-autoprovision-default`, `worktree-asset-provisioning-journey`, `gitignore-manager`, `legacy-hook-files`, `purge-deprecated-and-stale-specs`, `acceptance-criteria-format` and `user-story-personas-and-acs` passes 9 files / 117 tests; strict Sphinx passes with 0 warnings. A throwaway mutation disabling `excludeInstructions` made the stale Resources-rule test fail, after which production source was restored and the suite passed.

## Documentation Impact

**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/core.md` | Documented `jarvis.resources.enabled` (default `true`, reload-based gating/removal of **Resources** view, commands, watcher, `jarvis_*Resource` tools, and always-on resource instructions) in `Resources` and `Configuration`, plus the interchangeable-pool multi-queue hint under `Actor instructions` | Updated in this commit; `docs/build.ps1 -Clean` passed (0 warnings) |
| `packages/core/README.md` | Documented `jarvis.resources.enabled` in `Features` and `Actor Chats and Messaging` | Updated in this commit; triggers clean-tree VSIX build in Quality review |
| `README.md` | Noted `jarvis.resources.enabled: false` on `Resources` and `Actor kernel instructions` | Updated in this commit; `docs/build.ps1 -Clean` passed (0 warnings) |
| `docs/user guides/getting-started.md` | Noted that `jarvis.resources.enabled` controls `jarvis-actor.resources.instructions.md` independently of `jarvis.actor.autoProvision` | Updated in this commit; `docs/build.ps1 -Clean` passed (0 warnings) |
| `docs/user guides/mcp.md`, other guides, and other `packages/*/README.md` | Checked for Resource Mutex / `jarvis.actor.autoProvision` references; no obsolete statements found | Review sweep |

## Quality Review

**Status:** proceed

**Current judgment:** `proceed` at `17004d6e`. The bundled rule and Core guide agree with the specified pool protocol (F1), the L0 toggle criterion describes observable behavior (F2), and the authorized Release test correction preserves the User-owned gate without requiring a tool name (F3). The live EDH journey has not been run by Quality; User Validation is pending.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE horizontal coverage | `same-document` for all 18 modified or added Needs in Affected Artifacts | No structural findings. Manual comparison focused on the added L0 toggle criterion against the configuration-story partition and on `REQ_RES_INSTRUCTIONS` against `REQ_RES_TOOLS`, `REQ_RES_WAKEUP`, `REQ_RES_STATE_LOG`, and `REQ_RES_VIEW`. | F1, F2. | Structured coverage data is unavailable. Semantic verification of the remaining peer sets is not complete. |
| Trace relationship review | Both directions, depth 1, for the same 18 Needs | No unresolved graph targets. Reviewed the toggle path from `US_CFG_FEATURETOGGLES` to `REQ_CFG_TOGGLES`, manifest, and activation. Compared `US_RES_CATALOG` guidance with `REQ_RES_INSTRUCTIONS`, `SPEC_RES_INSTRUCTIONS`, the bundled rule, per-resource grants/promotions, and the ordered reload journey. | F1: the requirement and instruction agree, but both omit the case where more than one request has become a hold. F2: the exact configuration details belong in the requirement and manifest. | Semantic review of the full graph remains incomplete; a resolved edge does not establish agreement. |
| Semantic delta check | Corrected toggle story and pool requirement, design, bundled rule, tests and public guide at `6cdb51fc` | The L0 criterion no longer names the key or type; the requirement and manifest are unchanged. Pool requirement and design say all pool members must queue before idling, but the bundled rule and its assertion say only requested members. The public guide still says to acquire all and clear only queues. | F2 resolved; F1 remains open. | Text assertions verify the words shipped, not how a live Actor follows them. |
| Final delta check | Pool guidance and Release gate assertion at `17004d6e`; same 18 Needs, same-document peers and both directions at depth 1 | Both analyzers reported no structural findings. Read `REQ_RES_INSTRUCTIONS`, `SPEC_RES_INSTRUCTIONS`, the bundled rule, Core guide and assertions together: after a queued request the actor tries remaining candidates before going idle, stops on the first grant, and releases every other requested member, including extra holds. The one-line Release change still checks direct Quality presentation; neighboring assertions retain the User-only decision and pre-tag timing. | F1 and F3 resolved; F2 unchanged. | Semantic review of the delta focused on related clauses, not all unchanged peers. Text assertions do not prove that a live Actor follows the guidance. |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `resources-feature-toggle`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew1` and `resources-feature-toggle`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

| Test or run | Command and commit | Result |
|---|---|---|
| Isolated pool behavior | Compiled `ResourceStore` at `fd3d667f`; disposable state, two free members, then two separately held members | Confirmed two immediate grants to one Actor and two promotions to one waiter before resumption. The extra promoted member is held, not queued; releasing it returns `released`. No shared pool was used. |
| Strict Sphinx and package compilation | `python -m sphinx -q -b html docs docs/_build/html -W --keep-going -E`; `npm run compile:packages` at `fd3d667f` | Both passed. |
| Six VSIX archives | From clean `fd3d667f`, `vsce package --no-dependencies` for Core, PIM, Recorder, MCP, Flow, Kanban; inspect ZIP entries | All six packaged and contained manifest and README. Core also contained the static Resources instruction with the pool hint. |
| Full automated suite | `npm test -- --testTimeout 15000` twice at `fd3d667f` | Both runs: 1,255 passed, 1 failed. The failing Release assertion and template text are unchanged from branch base `051fcf31`; see F3. |
| F1/F2 delta and F3 check | Strict Sphinx and six focused Vitest files at `6cdb51fc` (resource tree/store, Actor provisioning, two spec-format suites, Release publication) | Sphinx passed; 93/94 tests passed, with only the inherited F3 assertion failing. The focused wording assertion accepts the weaker bundled idle condition. |
| Final automated verification | `npm test -- --testTimeout 15000`; strict Sphinx; cumulative `git diff --check` at `17004d6e` | 92 test files and 1,256 tests passed. Strict Sphinx and diff checks passed. Runtime TypeScript and the Core manifest are unchanged from the previously compiled revision. |
| Final package verification | `vsce package --no-dependencies` for all six packages from clean `17004d6e` | All six archives passed manifest and README checks. The Core archive contains the revised pool rule, not the superseded wording. |

When `Quality@Crew1` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/resources-feature-toggle`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test. For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | - | - |

## User Validation

**Recorded by:** Quality<br>
**Status:** closed

After `Quality@Crew1` records `proceed`, `Quality@Crew1` presents the observable outcome directly to the User, and in that same step opens the Contract in the User's editor. The User executes the validation procedures and communicates the decision directly to `Quality@Crew1`, who records it here. If the User accepts, `Quality@Crew1` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew1` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| `US_CFG_FEATURETOGGLES`, `US_RES_CATALOG` | Quality presented default-on resource coordination, removal of views/tools/instructions without state loss, restoration on re-enable, and the revised pool guidance. The User directly selected `accepted` for `9cc4dc37` and supplied no live observations. Quality did not execute the full EDH journey; this records the acceptance decision, not a live pass. | 2026-12-08 |

**Decision:** accepted

## Closure

**Status:** pending

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `resources-feature-toggle`, and integrates `feature/resources-feature-toggle`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/resources-feature-toggle` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew1` to merge `development` into `feature/resources-feature-toggle`, re-run affected tests, and perform a `Quality@Crew1` delta-check, then squash-merge `feature/resources-feature-toggle` into `development`.

After integration, `Project Manager@` runs `syspilot.contract-statistics`, completes the Closure checklist, sets the header Status `closed` and commits that closure on `development` while still holding `development`. Only after the closure commit exists does `Project Manager@` verify `git -C Crew1 status --short` is empty and `git -C Crew1 checkout --detach development` succeeds (keeping `Crew1` held and escalating if either check fails) before releasing `development` and `Crew1`, so another Contract never touches `development` or `Crew1` before closure is committed and the crew worktree is clean. When more than one crew is active, `Project Manager@` then triggers the two-stage crew Retro for participating roles (update own `context.md`, read same-role peer `context.md`, discuss/escalate contradictions; durable role rules are promoted later via `Admin@` under [Process Change](process-change.md)).

- [ ] Every included artifact or gate has terminal status and completion evidence.
- [ ] Intent and outcome are `approved`.
- [ ] Quality has recorded `proceed`.
- [ ] Open Findings contains `None`.
- [ ] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [ ] The feature branch is squash-integrated into `development`.
- [ ] Current blocker is `none`.
- [ ] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [ ] Header Status is `closed`, committed on `development`, and `Crew1` is verified clean (`git status --short` empty) and detached onto `development` before `development` and `Crew1` are released.

**Final outcome:** pending
