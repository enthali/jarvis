# Change Contract: pim-provider-api-and-outlook-split

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew1<br>
**Current blocker:** none<br>
**Created:** 2026-12-11<br>
- **Operation Mode**: **autonomous** — every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-11 | 22:54 | Project Manager | Architect | User approved Contract release at 22:54 CET; handing off for Product Specification. |
| 2026-12-11 | 23:03 | Architect | Developer | Product Specification completed: specified `JarvisPimApi` v1 (`REQ_PIM_API` / `SPEC_PIM_API`), `IMailProvider` (`REQ_PIM_MAILPROVIDER` / `SPEC_PIM_IMAILPROVIDER`), provider-agnostic PIM views/tools/ActorMailStatus (`jarvis.pim.hasCategoryProviders`), and extracted `enthali.jarvis-pim-outlook-com` (`SPEC_MOD_PIM_OLK_PKG`, `SPEC_OLK_ACTORMAIL`, `SPEC_MOD_ADDON_ONBOARDING` items). Strict docs build (0 warnings) and 24/24 spec tests pass. |
| 2026-12-11 | 23:22 | Developer | Admin | Implemented `JarvisPimApi` v1, dynamic category/task/mail provider lifecycle, provider-agnostic PIM behavior, and the separate `pim-outlook-com` extension with live Outlook toggles. Removed all Outlook imports/settings from PIM, wired seven-package build/release/update/EDH surfaces, and advanced delivered Needs to `implemented`. Full 1,332 pass / 3 skips, zero-warning lint, strict Sphinx, all package compiles and seven VSIX builds pass. Infrastructure review is next. |
| 2026-12-11 | 23:26 | Admin | Technical Writer | Infrastructure impact completed: verified seven-package workspace, lockfile, `.github/workflows/release.yml` OIDC/VSIX packaging, `.vscode/{launch,tasks}.json`, `scripts/generate-icons.mjs`, and `packages/pim-outlook-com` manifest/bundle/VSIX; added missing `jarvis-pim-outlook-com` package entries to `test-environments/windows-sandbox/Start-Sandbox.ps1` and `guest/Start-VSCode.ps1`. `compile:packages`, `npm run lint` (`--max-warnings=0`), `vsce package`, and `5` infrastructure/API Vitest suites (`84/84`) pass. Handing over for Documentation impact. |
| 2026-12-11 | 23:27 | Technical Writer | Tester | Updated `docs/user guides/pim.md`, `packages/pim-outlook-com/README.md`, `docs/user guides/{index,core,getting-started}.md`, `README.md`, and `packages/core/README.md` for provider-agnostic `JarvisPimApi` v1 and `enthali.jarvis-pim-outlook-com`; `docs/build.ps1 -Clean` passed (0 warnings). Handing over for Test design (note `packages/{core,pim-outlook-com}/README.md` edits trigger clean-tree VSIX checks in Quality review). |
| 2026-12-11 | 23:29 | Tester | Developer | Found reproducible stale category and task caches when a provider is removed during an earlier read; regression cases are recorded as expected failures. Returning for implementation correction before completing Test Design. |
| 2026-12-11 | 23:31 | Developer | Tester | Fixed stale provider publication: `DomainCache` uses invalidation generations, and `ActorMailStatus` invalidates/clears on last-provider removal so deferred mail reads cannot recreate indicators. Converted cache races and added in-flight mail lifecycle tests. Full 1,338 pass / 3 skips, focused 66/66, zero-warning lint, strict Sphinx and all seven package compiles pass. |
| 2026-12-11 | 23:35 | Tester | Quality | Completed requirement-level provider lifecycle tests and Outlook validation journeys; the two previously failing cache races now pass. Manual Outlook/EDH journeys have not been run. |
| 2026-12-11 | 23:39 | Quality | Architect | Recorded `blocked`: the category/task cache fix passes, but PIM behavior is inconsistent across specifications, a disposed mail provider can still publish an icon, and the packaged Outlook guide link is broken. |
| 2026-12-11 | 23:41 | Architect | Developer | Reconciled Quality spec findings F1–F3: aligned Categories hidden vs. empty-row rules (`US_PIM_CATVIEW`, `REQ_PIM_CATVIEW`, `SPEC_PIM_CATVIEW`), refactored `US_PIM_PROVIDER_API` to pure L0 outcomes, and aligned `SPEC_CFG_VIEWGATING`, `REQ_EXP_TREEVIEW`, `SPEC_DEV_LAUNCHCONFIG`, and `SPEC_REL_MKTPUBLISH`. Strict Sphinx (0 warnings) and 24/24 spec tests pass. Handing over to Developer for F4. |
| 2026-12-11 | 23:45 | Developer | Tester | Corrected handoff consistency after fixing F4: F4 code and controlled in-flight mail lifecycle tests are committed at `7cd6906a`, with F1–F4 reconciled; only F5 remains with Technical Writer. Returning to Tester to complete Test Design. |
| 2026-12-11 | 23:47 | Tester | Architect | Reassessed Test Design after F1–F4; added mixed-provider and empty-category coverage. Architect confirmed the intended aggregate empty-state rule, but the story and requirement still admit a conflicting per-provider interpretation. |
| 2026-12-11 | 23:47 | Architect | Technical Writer | Reconciled F6: tightened `US_PIM_CATVIEW` AC-5 and `REQ_PIM_CATVIEW` AC-5 to state the aggregate empty-result condition across all active/registered category providers explicitly. Strict Sphinx (0 warnings) and 24/24 spec tests pass. Handing over to Technical Writer for F5. |
| 2026-12-11 | 23:49 | Technical Writer | Quality | Fixed F5 in `packages/pim-outlook-com/README.md` by linking directly to `https://github.com/enthali/Jarvis/blob/main/docs/user%20guides/pim.md` (verified `extension/readme.md` inside packaged VSIX via `vsce package --no-dependencies` and `docs/build.ps1 -Clean` 0 warnings). All findings F1–F6 are ready for Quality confirmation. |
| 2026-12-11 | 23:52 | Quality | User | Independently confirmed F1-F6, seven VSIX builds and isolated extension-host activation. Recorded `proceed`; live classic Outlook behavior remains for User Validation. |
| 2026-12-12 | 05:39 | Quality | Architect | Recorded the User's request to regroup the Outlook settings before acceptance. The existing settings, defaults and behavior stay unchanged. |
| 2026-12-12 | 05:41 | Architect | Developer | Updated Product Specification for User Validation settings regrouping: split `enthali.jarvis-pim-outlook-com` settings under `"Jarvis PIM — Outlook COM"` into `"Connection"` (`jarvis.outlook.enabled`, noting Actor mail indicators in description) and `"Features"` (`jarvis.outlook.categories.enabled`, `jarvis.outlook.tasks.enabled`) across `REQ_CFG_GROUPS`, `REQ_OLK_{ENABLE,TASKENABLE,CATENABLE}`, `SPEC_CFG_MANIFEST`, `SPEC_OLK_{SETTINGS,TASKENABLE,CATENABLE}`, and `SPEC_MOD_PIM_OLK_PKG` (moved to `approved`). Strict Sphinx (0 warnings) and 24/24 spec tests pass. Handing over to Developer. |
| 2026-12-12 | 05:44 | Developer | Quality | Implemented User-requested Outlook settings regrouping without changing keys, defaults or behavior: `Connection` contains `jarvis.outlook.enabled` with Actor mail indicator wording; `Features` contains category/task toggles. Focused 29/29, full 1,338 pass / 3 skips, lint 0 warnings/errors, strict Sphinx, all seven compiles and the Outlook COM VSIX package pass. |
| 2026-12-12 | 05:46 | Quality | Architect | Native VS Code shows the agreed Outlook settings groups; clean packaging, tests, lint and strict docs pass. Recorded `blocked` on F7: the nine revised Needs still require their implementation status. |
| 2026-12-12 | 05:47 | Architect | Quality | Reconciled F7: advanced all nine revised settings Needs (`REQ_CFG_GROUPS`, `REQ_OLK_{ENABLE,TASKENABLE,CATENABLE}`, `SPEC_CFG_MANIFEST`, `SPEC_OLK_{SETTINGS,TASKENABLE,CATENABLE}`, `SPEC_MOD_PIM_OLK_PKG`) to `:status: implemented` against the committed regrouping and passing verification at `080a4136`. Strict Sphinx (0 warnings) and 24/24 spec tests pass. Returning to Quality for re-check. |
| 2026-12-12 | 05:48 | Quality | User | Closed F7: confirmed all nine status corrections, unchanged behavior and clean strict docs. Recorded `proceed`; the revised Outlook settings grouping is ready for User Validation. |
| 2026-12-12 | 05:49 | Quality | Project Manager | Recorded the User's explicit acceptance of the revised Outlook settings grouping. The earlier Outlook trial remains partial evidence; handing over for integration and closure. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User confirmed scope on 2026-12-11 at 22:21 CET (introduce versioned `JarvisPimApi` and split classic Outlook COM into a separate extension package in one Change to validate the API across the real extension boundary).

### Goal

Decouple `jarvis-pim` from any concrete information-service implementation by exporting a versioned, capability-based `JarvisPimApi` from `packages/pim` and extracting the existing classic Outlook COM integration into a separate installable extension package (`packages/pim-outlook-com` / `jarvis-pim-outlook-com`).

### Value

- Users install only the PIM providers they actually need on a given machine (e.g. Outlook COM on a corporate Windows machine without MS Graph/Gmail dependencies, or MS Graph/Gmail on a personal machine without Windows COM code).
- Provider extensions can be developed and evolved independently and locally without requiring a new Jarvis release as long as `JarvisPimApi` stays compatible.
- Splitting Outlook COM out immediately proves that `JarvisPimApi` works across the real VS Code extension boundary.

### Scope

- Define and export a versioned, capability-based `JarvisPimApi` in `packages/pim` (analogous to `JarvisCoreApi`) supporting dynamic registration and disposal of providers for existing PIM capabilities: categories (`ICategoryProvider`), tasks (`ITaskProvider`), and actor mail indicators (`IMailProvider` covering unread/flagged folder status so `ActorMailStatus` no longer imports Outlook code or checks `jarvis.outlook.enabled`).
- Remove all concrete Outlook COM code and `jarvis.outlook.*` settings from `packages/pim`.
- Create a new extension package `packages/pim-outlook-com` (`jarvis-pim-outlook-com`) containing the classic Outlook COM providers (`OutlookCategoryProvider`, `OutlookTaskProvider`, `OutlookActorMail`) and `jarvis.outlook.*` settings, registering with `jarvis-pim` via `JarvisPimApi`.
- Update specifications/Needs, workspace build/packaging/test infrastructure, unit/system/acceptance tests, and user-facing documentation for the split.

### Observable Outcome

- `packages/pim` contains zero Outlook-specific imports, code, or `jarvis.outlook.*` settings, and exports a versioned `JarvisPimApi` that accepts and disposes category, task, and actor-mail providers.
- `packages/pim-outlook-com` builds and packages as its own VSIX (`jarvis-pim-outlook-com`), activates against `jarvis-pim`'s `JarvisPimApi`, and preserves existing Outlook COM category, task, and actor-mail-indicator behavior.
- Automated tests, strict Sphinx/Needs documentation checks, zero-warning lint (`npm run lint`), and clean VSIX packaging pass across all packages (including `pim-outlook-com`).

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; approved 2026-12-11 22:54 CET | approved |
| Version control | yes | Project Manager | Local branch `feature/pim-provider-api-and-outlook-split`; squash-integrated into `development` at closure; the branch is retained | merged b1a66828 |
| Product specification | yes | Architect | L0/L1/L2/AC specs updated and added; strict Sphinx build (`-Clean`, 0 warnings), traceability queries, and 24/24 spec Vitest tests pass | completed |
| Infrastructure impact | yes | Admin | Verified 7-package workspace, lockfile, `release.yml`, `.vscode/{launch,tasks}.json`, `generate-icons.mjs`, and `pim-outlook-com` VSIX packaging; added `jarvis-pim-outlook-com` to `Start-Sandbox.ps1` and `guest/Start-VSCode.ps1`; `compile:packages`, `lint` (`0` warnings), `vsce package`, and `84/84` infra/API tests pass | complete |
| Documentation impact | yes | Technical Writer | Updated `docs/user guides/pim.md`, `packages/pim-outlook-com/README.md`, `docs/user guides/{index,core,getting-started}.md`, `README.md`, and `packages/core/README.md`; `docs/build.ps1 -Clean` passed (0 warnings) | complete |
| Implementation and unit verification | yes | Developer | PIM exports v1 provider API, Outlook COM is isolated in its own extension, dynamic lifecycle/UI/cache behavior is tested, stale in-flight provider reads cannot repopulate cache, and full lint/test/build/package evidence passes | complete |
| Test design | yes | Tester | Provider lifecycle and cache race tests, Outlook toggle and PIM-only/split validation journeys trace to changed requirements and stories; focused tests, type-check, lint and strict docs build pass | complete |
| Quality review and test execution | yes | Quality | `proceed` at `6ef93131`; F1-F7 verified, including native VS Code Settings and the status-only correction after full verification at `080a4136`. | proceed |
| User validation | yes | User | User reported that Outlook worked in the EDH and explicitly accepted the revised Outlook settings grouping on 2026-12-12. No individual live Outlook journey was reported as complete. | accepted |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `pim-provider-api-and-outlook-split` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@CrewN` acquires `main` only during Release `Publication`). Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew1` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `pim-provider-api-and-outlook-split`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew1` and all `Current responsibility` writes on `feature/pim-provider-api-and-outlook-split` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew1` is verified clean (`git -C Crew1 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `pim-provider-api-and-outlook-split`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew1` clean-tree + detach verification onto `development` before releasing `development` and `Crew1` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | Acquire for `pim-provider-api-and-outlook-split` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `pim-provider-api-and-outlook-split`) and release immediately after the run — always before handoff, `User Validation`, or integration. |
| `hw-win-sandbox` (Windows Sandbox VM) | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | Acquire for `pim-provider-api-and-outlook-split` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `pim-provider-api-and-outlook-split`) and release immediately after the run — always before handoff, `User Validation`, or integration. |

## Product Specification

**Status:** completed

### Affected Artifacts

Impact query: `MOD_PIM`, `SPEC_MOD_MONOREPO`, `REQ_ACTOR_MAIL` (`--direction both --depth 2 --flat`), plus post-edit verification queries from `US_PIM_PROVIDER_API` and `SPEC_MOD_PIM_OLK_PKG`.

| Artifact | Change | Rationale |
|---|---|---|
| `US_PIM_PROVIDER_API` (`docs/userstories/us_pim.rst`) | added | New L0 story for pluggable PIM provider extensions and separating classic Outlook COM from PIM. |
| `US_PIM_CATVIEW`, `US_ACTOR_MAIL` (`docs/userstories/us_pim.rst`) | modified | Decoupled Categories view visibility and Actor mail-indicator availability from Outlook-only ownership. |
| `US_PIM_CATEGORIES`, `US_PIM_CATTOOL`, `US_PIM_TASKS`, `MOD_PIM` | no change | Already provider-agnostic at L0. |
| `REQ_PIM_API`, `REQ_PIM_MAILPROVIDER` (`docs/requirements/req_pim.rst`) | added | Specifies versioned `JarvisPimApi` v1 (dynamic `Disposable` register/remove for category, task, mail providers), zero Outlook code/settings in `packages/pim`, and `IMailProvider`/`FolderMail` contract. |
| `REQ_PIM_SERVICE`, `REQ_PIM_CATTOOL`, `REQ_PIM_CATVIEW`, `REQ_PIM_TASKSERVICE`, `REQ_PIM_TASKTOOL`, `REQ_ACTOR_MAIL` (`docs/requirements/req_pim.rst`) | modified | Added dynamic `removeProvider` + cache invalidation, `jarvis.pim.hasCategoryProviders` context key, provider-agnostic tool error messages, and `IMailProvider`-based `ActorMailStatus`. |
| `REQ_OLK_ENABLE`, `REQ_OLK_TASKENABLE`, `REQ_OLK_CATENABLE` (`docs/requirements/req_olk.rst`) | modified | Moved Outlook settings (`"Jarvis PIM — Outlook COM"`) to `enthali.jarvis-pim-outlook-com` with immediate dynamic provider register/dispose via `JarvisPimApi` (no reload required). |
| `REQ_MOD_ADDONS`, `REQ_MOD_READINESS` (`docs/requirements/req_mod.rst`) | modified | Added `enthali.jarvis-pim-outlook-com` (`extensionDependencies: ["enthali.jarvis-pim"]`) and `EXPERIMENTAL` disclosure per `SPEC_MOD_ADDON_ONBOARDING`. |
| `REQ_REL_UPDATEINSTALL` (`docs/requirements/req_rel.rst`) | modified | Added `enthali.jarvis-pim-outlook-com` → `jarvis-pim-outlook-com-{version}.vsix` self-update mapping. |
| `REQ_CFG_GROUPS` (`docs/requirements/req_cfg.rst`) | modified | Updated add-on settings group listing (`"Jarvis PIM — Outlook COM"`; `enthali.jarvis-pim` contributes no configuration group). |
| `SPEC_PIM_API`, `SPEC_PIM_IMAILPROVIDER` (`docs/design/spec_pim.rst`) | added | Exact TypeScript contracts for `JarvisPimApi` v1 (`packages/pim/src/api.ts`) and `IMailProvider`/`FolderMail` (`packages/pim/src/IMailProvider.ts`). |
| `SPEC_PIM_SERVICE`, `SPEC_PIM_CATTOOL`, `SPEC_PIM_CATVIEW`, `SPEC_PIM_TASKSERVICE`, `SPEC_PIM_TASKTOOL`, `SPEC_ACTOR_MAIL` (`docs/design/spec_pim.rst`) | modified | Dynamic `removeProvider`, `jarvis.pim.hasCategoryProviders` context key, provider-agnostic tool messages/descriptions, and multi-provider `ActorMailStatus`. |
| `SPEC_OLK_COMBRIDGE`, `SPEC_OLK_SETTINGS`, `SPEC_OLK_TASKPROVIDER`, `SPEC_OLK_TASKENABLE`, `SPEC_OLK_CATENABLE`, `SPEC_OLK_ACTORMAIL` (`docs/design/spec_olk.rst`) | modified / added | Moved concrete Outlook COM providers to `packages/pim-outlook-com/src/`, added `SPEC_OLK_ACTORMAIL`, and specified `syncProviders()` dynamic registration via `JarvisPimApi`. |
| `SPEC_MOD_MONOREPO`, `SPEC_MOD_PIM_PKG`, `SPEC_MOD_PIM_OLK_PKG`, `SPEC_MOD_READINESS` (`docs/design/spec_mod.rst`) | modified / added | Updated monorepo layout, decoupled `SPEC_MOD_PIM_PKG`, added `SPEC_MOD_PIM_OLK_PKG` (`enthali.jarvis-pim-outlook-com`), updated readiness disclosure. |
| `SPEC_REL_COREGH`, `SPEC_REL_UPDATENOTIFY` (`docs/design/spec_rel.rst`) | modified | Added `enthali.jarvis-pim-outlook-com` to `release.yml` packaging sequence and self-update VSIX mapping. |
| `SPEC_CFG_MANIFEST` (`docs/design/spec_cfg.rst`) | modified | Aligned add-on configuration group description with `REQ_CFG_GROUPS`. |
| `SPEC_DEV_LAUNCHCONFIG` (`docs/design/spec_dev.rst`) | modified | Added `packages/pim-outlook-com` to PIM and Run All EDH launch configurations. |
| `AC_ACTOR_MAIL_*`, `AC_OLK_SWITCH_JOURNEY` (`docs/acceptance/ac_actor_mail.rst`, `docs/acceptance/ac_outlookcategories.rst`) | modified | Updated EDH setup to include `packages/pim-outlook-com`, verified PIM-without-Outlook isolation, and validated `US_PIM_PROVIDER_API`. |
| Core engine & other add-ons (`REQ_ENG_*`, `SPEC_ENG_*`, `SPEC_MOD_CORE_PKG`, `SPEC_MOD_REC_PKG`, `SPEC_MOD_FLOW_PKG`, `SPEC_MOD_MCP_PKG`, `SPEC_KAN_*`) | no change | `JarvisCoreApi` stays at version 2; other add-ons are unaffected. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| `JarvisPimApi` v1 exports `registerCategoryProvider`, `registerTaskProvider`, `registerMailProvider`, each returning an idempotent `vscode.Disposable` | `REQ_PIM_API`, `SPEC_PIM_API`; enables dynamic add/remove and zero window reload on provider toggle. |
| Categories view visibility driven by PIM-owned context key `jarvis.pim.hasCategoryProviders` instead of `config.jarvis.outlook.*` | `REQ_PIM_CATVIEW`, `SPEC_PIM_CATVIEW`, `SPEC_PIM_API`; keeps `packages/pim` 100% free of Outlook settings/references while preserving hidden-by-default behavior. |
| `enthali.jarvis-pim-outlook-com` declares `extensionDependencies: ["enthali.jarvis-pim"]` and `activationEvents: ["onStartupFinished"]` | `SPEC_MOD_PIM_OLK_PKG`, `REQ_MOD_ADDONS` AC-10; minimal layering (`Core ← PIM ← Provider`) and automatic startup registration for Actor mail indicators. |
| Strict Sphinx/Needs build (`.\docs\build.ps1 -Clean`) | Exit 0, 0 schema warnings, `module_lacks_root`/`story_lacks_module`/`ac_lacks_validates` all passed. |
| Specification hygiene Vitest suites (`acceptance-criteria-format.test.ts`, `user-story-personas-and-acs.test.ts`, `settle-draft-specifications.test.ts`) | 3 test files, 24/24 passed. |
| Traceability check (`get_need_links.py --direction both --depth 2 --flat --no-build` on `US_PIM_PROVIDER_API` and `SPEC_MOD_PIM_OLK_PKG`) | Exit 0; all new/modified Needs linked cleanly into `MOD_PIM` / `MOD_DISTRIBUTION` / `ROOT_JARVIS`. |
| Quality findings F1–F3 reconciliation | F1: separated zero-provider hidden view vs. active-provider empty-state (`"no categories"`) in `US_PIM_CATVIEW`, `REQ_PIM_CATVIEW`, `SPEC_PIM_CATVIEW`. F2: rewrote `US_PIM_PROVIDER_API` to pure L0 outcomes (persona `Jarvis User`, no API/package/key internals; L1/L2 constraints preserved). F3: aligned `SPEC_CFG_VIEWGATING`, `REQ_EXP_TREEVIEW`, `SPEC_DEV_LAUNCHCONFIG`, and `SPEC_REL_MKTPUBLISH`. Re-verified with `.\docs\build.ps1 -Clean` (exit 0, 0 warnings) and 3 spec Vitest suites (24/24 passed). |
| Finding F6 reconciliation | Tightened `US_PIM_CATVIEW` AC-5 ("all active sources together supply no categories") and `REQ_PIM_CATVIEW` AC-5 ("the combined result across all registered providers is empty") to remove per-provider ambiguity; re-verified with `.\docs\build.ps1 -Clean` (exit 0, 0 warnings) and 3 spec Vitest suites (24/24 passed). |
| User Validation settings regrouping | Split `enthali.jarvis-pim-outlook-com` configuration under `"Jarvis PIM — Outlook COM"` into `"Connection"` (`jarvis.outlook.enabled`, description mentions Actor mail indicators) and `"Features"` (`jarvis.outlook.categories.enabled`, `jarvis.outlook.tasks.enabled`) across `REQ_CFG_GROUPS`, `REQ_OLK_{ENABLE,TASKENABLE,CATENABLE}`, `SPEC_CFG_MANIFEST`, `SPEC_OLK_{SETTINGS,TASKENABLE,CATENABLE}`, and `SPEC_MOD_PIM_OLK_PKG` (`US_CFG_GROUPS` AC-8 already allows multiple groups per add-on). All keys, defaults, and behavior unchanged. Re-verified with `.\docs\build.ps1 -Clean` (exit 0, 0 warnings) and 3 spec Vitest suites (24/24 passed). |
| Finding F7 reconciliation | Advanced all nine revised settings Needs (`REQ_CFG_GROUPS`, `REQ_OLK_{ENABLE,TASKENABLE,CATENABLE}`, `SPEC_CFG_MANIFEST`, `SPEC_OLK_{SETTINGS,TASKENABLE,CATENABLE}`, `SPEC_MOD_PIM_OLK_PKG`) to `:status: implemented` based on the committed manifest regrouping and passing tests/packaging/native-settings verification at `080a4136`. Re-verified with `.\docs\build.ps1 -Clean` (exit 0, 0 warnings) and 3 spec Vitest suites (24/24 passed). |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| Workspace & packaging (`package-lock.json`, `packages/pim/`, `packages/pim-outlook-com/`) | New `enthali.jarvis-pim-outlook-com` workspace package (`extensionDependencies: ["enthali.jarvis-pim"]`, `external: ['vscode', 'jarvis-pim']` esbuild bundle, `resources/jarvis-128.png`) | Verified `npm run compile:packages` across all 7 packages, `npm run lint` (`--max-warnings=0`), and `npx vsce package --no-dependencies` on `packages/pim-outlook-com` (14 files, 28.06 KB, exit 0). |
| Release workflow & self-update (`.github/workflows/release.yml`, `scripts/generate-icons.mjs`, `packages/core/src/engine/core/updateCheck.ts`) | Added `enthali.jarvis-pim-outlook-com` VSIX packaging, draft GitHub Release attachment, OIDC Marketplace publish, icon generation, and self-update mapping | Verified `release.yml` steps and `5` Vitest suites (`release-oidc-publishing.test.ts`, `release-channel.test.ts`, `release-notes-publication-system.test.ts`, `update-install-mapping.test.ts`, `pim-provider-api.test.ts`: `84/84` passed). |
| Local EDH & tasks (`.vscode/launch.json`, `.vscode/tasks.json`) | Added `packages/pim-outlook-com` to PIM/All launch configs and compile tasks | Verified `.vscode/launch.json` and `.vscode/tasks.json` include `packages/pim-outlook-com`. |
| Windows Sandbox harness (`test-environments/windows-sandbox/Build-Vsix.ps1`, `Start-Sandbox.ps1`, `guest/Start-VSCode.ps1`) | `Build-Vsix.ps1` already included `pim-outlook-com`, while `Start-Sandbox.ps1` manifest validation and `guest/Start-VSCode.ps1` `$installOrder` omitted `jarvis-pim-outlook-com` | Added `'jarvis-pim-outlook-com'` after `'jarvis-pim'` in `Start-Sandbox.ps1` and `guest/Start-VSCode.ps1` so Windows Sandbox builds, validates, and installs the split Outlook COM provider VSIX. |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Extension seam | `JarvisPimApi` v1 with exact-instance `vscode.Disposable` registration for category, task and mail providers | Shared concrete imports; static provider discovery; PIM-owned Outlook toggle | A public runtime API proves provider independence across the real VSIX boundary and supports live disposal without reload. |
| PIM state | Dynamic provider services remain in `packages/pim`; the Categories context key and all tool/view guards derive from provider presence | Retain Outlook configuration checks in PIM | Removes Outlook coupling while preserving hidden Categories, no-provider tool errors and task editor behavior. |
| Outlook ownership | Move all COM code/settings into `packages/pim-outlook-com`, registering providers according to the three settings | Keep COM files in PIM behind toggles; package optional code inside one VSIX | Users can install only the provider they need, and PIM remains platform/provider neutral. |
| Packaging boundary | Add the new workspace package to lockfile, launch/tasks, Windows build, release publishing, icon generation and self-update mapping | Package Outlook only in development; require manual VSIX installation | The provider follows the same repeatable build/release lifecycle as every other shipped add-on. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/pim/src/api.ts`, `IMailProvider.ts`, services | Added `JarvisPimApi` v1 and exact-instance provider removal/cache invalidation; `DomainCache` publishes refreshes only while its generation remains current | `pim-provider-api.test.ts` stale category/task read cases |
| `packages/pim/src/extension.ts`, `ActorMailStatus.ts`, manifest | Exported API; added provider-driven view state and multi-provider mail aggregation; removed all Outlook code/settings | `pim-categories-default.test.ts`, `actor-mail.test.ts`, `pim-actor-mail-indicators.test.ts` |
| `packages/pim-outlook-com/` | New `enthali.jarvis-pim-outlook-com` package containing COM category/task/mail providers and dynamic settings registration | `pim-provider-api.test.ts`, package compile and VSIX content inspection |
| `packages/pim-outlook-com/package.json` | Split settings into `Connection` and `Features`, preserving keys/defaults and updating the master description for Actor mail indicators | `pim-categories-default.test.ts`; Outlook COM VSIX manifest inspection |
| Build/release/update surfaces | Added Outlook provider package to lockfile, VS Code launch/tasks, seven-package sandbox build, release workflow, icon generation and self-update mapping | `release-oidc-publishing.test.ts`, `release-channel.test.ts`, `release-notes-publication-system.test.ts`, `update-install-mapping.test.ts` |
| Overall | Full automated and packaging verification | 1,338 pass / 3 skips; lint 0 warnings/errors; strict Sphinx; seven compiles and Outlook COM VSIX packaging |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Disposed provider's in-flight category/task read | system | `REQ_PIM_API` AC-3 and AC-4 | `src/tests/pim-provider-api.test.ts`; both cases failed on `aa98048d` plus Tester's tests and now pass as ordinary tests with Developer's fix. |
| PIM provider lifecycle | system | `REQ_PIM_API` AC-1–AC-5; `REQ_PIM_MAILPROVIDER` AC-4; `REQ_PIM_CATVIEW` AC-4/AC-5 | `src/tests/pim-provider-lifecycle-system.test.ts` activates PIM with a mocked VS Code/core boundary and verifies same-source providers, tools, context, idempotent disposals, mail precedence, and mixed versus empty category results. It is not a real extension-host run. |
| Outlook independent toggles | system | `REQ_OLK_ENABLE`; `REQ_OLK_CATENABLE`; `REQ_OLK_TASKENABLE` | `src/tests/pim-provider-api.test.ts` activates the Outlook extension with mocked VS Code settings and API registrations; no COM calls or extension-host behavior are exercised. |
| Outlook toggles, settings continuity, and PIM-only isolation | validation | `US_PIM_PROVIDER_API`; `US_PIM_CATVIEW`; `US_PIM_TASKS` | `AC_OLK_SWITCH_JOURNEY`, `AC_PIM_PROVIDER_SPLIT_JOURNEY` in `docs/acceptance/ac_outlookcategories.rst`; authored, not run. |
| Active empty category source | validation | `US_PIM_CATVIEW` AC-4/AC-5 | `AC_PIM_EMPTY_CATEGORIES_JOURNEY` in `docs/acceptance/ac_outlookcategories.rst`; disposable empty Outlook profile; authored, not run. |
| Mail toggle and provider absence | validation | `US_ACTOR_MAIL` | `AC_ACTOR_MAIL_FLAG_JOURNEY` in `docs/acceptance/ac_actor_mail.rst`; authored, not run. |

Verification: four focused Vitest suites passed 38/38; three specification suites passed 24/24; targeted ESLint and strict TypeScript checks passed; `docs/build.ps1 -Clean` passed with zero warnings. No live Outlook or EDH was used.

Reassessment at `6d5649f4`: five focused system, mail and specification suites passed 62/62; targeted ESLint, strict TypeScript check and `docs/build.ps1 -Clean` passed (zero warnings). The empty-profile journey is unexecuted.

## Documentation Impact

**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/pim.md` | Rewrote for provider-agnostic `enthali.jarvis-pim` (`JarvisPimApi` v1, dynamic `Categories` view visibility, `.jarvis-task` Task Editor, multi-provider Actor mail indicators) and separated `enthali.jarvis-pim-outlook-com` (**Jarvis PIM — Outlook COM**) with immediate no-reload `jarvis.outlook.*` settings | Updated in this commit; `docs/build.ps1 -Clean` passed (0 warnings) |
| `packages/pim-outlook-com/README.md` | Added immediate no-reload note, absolute GitHub link to `docs/user guides/pim.md` (`https://github.com/enthali/Jarvis/blob/main/docs/user%20guides/pim.md`, resolving F5), and `Configuration` table matching `packages/pim-outlook-com/package.json` | Verified `extension/readme.md` inside `vsce package --no-dependencies` VSIX and `docs/build.ps1 -Clean` (0 warnings) |
| `packages/pim/README.md` | Checked provider-agnostic `JarvisPimApi` summary and `enthali.jarvis-pim-outlook-com` pointer | Already current |
| `docs/user guides/index.md`, `docs/user guides/core.md`, `docs/user guides/getting-started.md`, `README.md`, `packages/core/README.md` | Updated PIM summary rows and feature bullets to describe provider-agnostic categories/tasks/Actor mail indicators and **Jarvis PIM — Outlook COM** | Updated in this commit; `docs/build.ps1 -Clean` passed (0 warnings) |

## Quality Review

**Status:** proceed

**Current judgment:** `proceed` at `6ef93131`. F7 is closed: all nine revised settings Needs are `implemented` in the committed sources and the fresh Sphinx export. Only status and Contract text changed after `080a4136`, so the native Settings, package and automated evidence at that revision still applies. The recorded User trial remains partial; it did not cover the revised groups.

**Previous judgment:** `proceed` at `c6a67a49` (original branch base `fd0f7483`). Confirmed F1-F6: Categories is hidden without a provider and empty only when the aggregate is empty; L0 states outcomes; affected specifications and wiring agree; removing the last mail provider clears the icon synchronously and stale reads cannot republish; the packaged guide link resolves to the repository file. Real VS Code loaded both packaged configurations with Outlook disabled.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE | Same-document peers for the 50 individually named Needs in Affected Artifacts plus the three Actor mail journeys, provider-split and empty-categories journeys, `REQ_EXP_TREEVIEW`, `SPEC_CFG_VIEWGATING` and `SPEC_REL_MKTPUBLISH`. | On strict build output at `c6a67a49`, `analyze_mece.py NEED --scope same-document` on 58 starts examined 177 distinct Needs including starts; no structural flags. Read the changed clauses and compared PIM, Outlook, configuration, delivery and validation peers. | F1/F2/F3/F6 verified: no-source, active-empty and mixed-provider cases are distinct; L0 no longer dictates API or package internals; directly affected view, launch and publishing rules agree. | No cross-document same-type coverage from this query; structured criterion coverage is unavailable. Semantic comparison is limited to relevant split behavior. |
| Trace | Same 58 starts, both directions, depth 1. | `analyze_trace.py NEED --direction both --depth 1` on the same export: 140 distinct Needs including starts, 248 distinct source/target/link triples, no unresolved targets. Checked story, requirement, design, manifests, code and verification for provider lifecycle, view gating and delivery. | Story, manifest, tested mixed-provider behavior and the written acceptance cases agree. Verified exact launch/compile package sets and PIM dependency order for all four affected launch configurations. F4 and F5 were confirmed by runtime probe and VSIX inspection, respectively. | No claims beyond depth 1 or about relationships not modeled in Needs; resolved links do not prove runtime behavior. |
| MECE (settings delta) | Same-document peers for `REQ_CFG_GROUPS`, `REQ_OLK_{ENABLE,CATENABLE,TASKENABLE}`, `SPEC_CFG_MANIFEST`, `SPEC_OLK_{SETTINGS,CATENABLE,TASKENABLE}` and `SPEC_MOD_PIM_OLK_PKG` at `080a4136`. | 50 distinct Needs including starts; no structural flags. Checked the new split against same-document configuration, package ownership and Outlook behavior. | No new overlap: one group owns the master switch, one owns the two feature switches, and PIM itself owns none. | Limited to the settings delta; no cross-document same-type coverage. |
| Trace (settings delta) | Same nine starts, both directions, depth 1. | 35 distinct Needs including starts, 55 distinct source/target/link triples, no unresolved targets. Compared `US_CFG_GROUPS` AC-8, the changed requirements/design, and package and mail boundaries. | Story permits multiple groups per add-on; settings still belong to the Outlook provider and mail still follows the master switch. F7 is a status finding, not a broken relationship. | No claims beyond depth 1; the manifest and native UI provide separate evidence. |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `pim-provider-api-and-outlook-split`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew1` and `pim-provider-api-and-outlook-split`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Automated tests and lint (`full`) | `npm test -- --testTimeout 15000`; `npm run lint` at `c6a67a49`. | 93 suites, 1,338 tests passed, 3 skipped; includes category/task stale-cache, deferred mail removal and aggregate empty-state coverage. Zero lint warnings/errors. |
| Documentation and Needs (`full`) | `.\docs\build.ps1 -Clean` and both analysis commands above at `c6a67a49`. | Strict build and all three Needs gates pass, zero warnings. |
| Clean-tree compilation and VSIX (`full` for packaging; no publication) | `npm ci`; `npm run compile:packages`; `node packages/core/build.js --minify`; `vsce package --no-dependencies` for Core, PIM, Outlook COM, Recorder, MCP, Flow and Kanban at `c6a67a49`. | Seven compiles and archives built and inspected. PIM has its public declarations and no Outlook-specific source or packaged COM code/settings. The provider owns the three unchanged defaults and declares the PIM dependency. Packaged README has the exact corrected HTTPS guide link; GitHub confirms the target is a file on `main`. |
| In-flight mail disposal (`full` for the controlled reproduction) | Node/TypeScript probe of `ActorMailStatus` at `c6a67a49`, with a fake indicator registry and deferred reads. Removed the sole provider with an existing unread icon while its second read was pending; separately removed a pending provider while an unread provider remained. | Pass: last-provider disposal clears the unread icon before the deferred result resolves; no stale flag was published. With a remaining provider, the only published icon was its unread icon. |
| Packaged extension boundary (`partial`) | VS Code 1.150.0 isolated `--extensionTestsPath` smoke at `c6a67a49`, using extracted VSIX contents in Core+PIM and Core+PIM+Outlook COM configurations, with `jarvis.outlook.enabled=false`. Held and released `hw-edh`. | PIM-only activates Core and PIM and has no Outlook extension/default. With provider present, Outlook COM activates across its declared dependency on PIM; the real host exposes PIM's v1 registration methods and the provider-owned setting default. No UI or COM behavior asserted. |
| Live classic Outlook (`not run`) | Authored toggle, split, empty-profile and mail validation procedures; no COM/MAPI profile used. | Real Outlook category/task results and Actor mail flags remain for User Validation. |
| Automated tests, lint and documentation (settings delta) | `npm test -- --testTimeout 15000`; `npm run lint`; `.\docs\build.ps1 -Clean` at `080a4136`. | 93 suites, 1,338 passed, 3 skipped; zero lint warnings/errors and zero Sphinx warnings; all three Needs structure checks passed. |
| Clean-tree compilation and VSIX (settings delta) | `npm ci`; `npm run compile:packages`; `node packages/core/build.js --minify`; `vsce package --no-dependencies` for all seven packages at `080a4136`. | All compiles and archives passed; inspected packaged entry points, the unchanged Outlook dependency and README link, and the exact new setting partition. Compared all three setting definitions with `f07d05a5`: only the master description changed; no key, default, or runtime source changed. |
| Native Settings (settings delta) | Isolated VS Code 1.150.0 with extracted Core, PIM and Outlook COM VSIXs and Outlook disabled; inspected `@ext:enthali.jarvis-pim-outlook-com` via the desktop accessibility tree. Held and released `hw-edh`. | The table of contents shows `Jarvis PIM — Outlook COM`, then `Connection`, then `Features`. The three expected switches are present; the master description mentions Actor mail indicators. No live COM test. |
| Specification status (F7) | `git diff 080a4136..6ef93131`; `.\docs\build.ps1 -Clean`; repeated the settings-delta MECE and Trace checks on the fresh export. | Nine `approved` → `implemented` transitions and no other specification or package changes. Strict docs passed without warnings. MECE: 50 Needs and no structural flags; Trace: 35 Needs and 55 edges, all resolved. No change to semantic review scope. |

When `Quality@Crew1` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/pim-provider-api-and-outlook-split`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test caused by the change, unconfirmed against the original branch base, or preventing verification of its changed behavior (see `Test Execution`; confirmed inherited baseline failures that do not mask verification are recorded there and referred to `Project Manager@` for disposition). For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | | |

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After `Quality@Crew1` records `proceed`, `Quality@Crew1` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User executes the validation procedures and communicates the decision directly to `Quality@Crew1`, who records it here. If the User accepts, `Quality@Crew1` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew1` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| Outlook EDH trial and settings inspection (`US_PIM_PROVIDER_API`, partial) | The User reported that it worked and showed the Outlook master switch mixed with the category and task switches. The user did not report individual journey steps. | 2026-12-12 |
| Revised Outlook settings grouping (`US_CFG_GROUPS`, `US_PIM_PROVIDER_API`) | After Quality presented the verified **Connection** and **Features** groups and the unchanged behavior, the User answered `abgenommen`. The User did not report a second live Outlook run. | 2026-12-12 |

**Requested change before acceptance:** Keep a separate settings entry per adapter. In the Outlook entry, place the main Outlook Classic switch under **Connection** and the category and task switches under **Features**. The main switch description should mention that it also enables Actor mail indicators. Preserve all setting keys, defaults, and behavior. A separate mail switch and a shared settings tree for all adapters are out of scope.

**Decision:** Accepted after the revised grouping was presented from `8a6dc4a7`. The original live Outlook report remains partial; no individual acceptance scenario is claimed as executed by the User.

## Closure

**Status:** pending

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `pim-provider-api-and-outlook-split`, and integrates `feature/pim-provider-api-and-outlook-split`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/pim-provider-api-and-outlook-split` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew1` to merge `development` into `feature/pim-provider-api-and-outlook-split`, re-run affected tests, and perform a `Quality@Crew1` delta-check, then squash-merge `feature/pim-provider-api-and-outlook-split` into `development`.

After integration, `Project Manager@` runs `syspilot.contract-statistics`, completes the Closure checklist, sets the header Status `closed` and commits that closure on `development` while still holding `development`. Only after the closure commit exists does `Project Manager@` verify `git -C Crew1 status --short` is empty and `git -C Crew1 checkout --detach development` succeeds (keeping `Crew1` held and escalating if either check fails) before releasing `development` and `Crew1`, so another Contract never touches `development` or `Crew1` before closure is committed and the crew worktree is clean. When more than one crew is active, `Project Manager@` then triggers the two-stage crew Retro for participating roles (update own `context.md`, read same-role peer `context.md`, discuss/escalate contradictions; durable role rules are promoted later via `Admin@` under [Process Change](process-change.md)).

- [x] Every included artifact or gate has terminal status and completion evidence.
- [x] Intent and outcome are `approved`.
- [x] Quality has recorded `proceed`.
- [x] Open Findings contains `None`.
- [x] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [x] The feature branch is squash-integrated into `development`.
- [x] Current blocker is `none`.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`, committed on `development`, and `Crew1` is verified clean (`git status --short` empty) and detached onto `development` before `development` and `Crew1` are released.

**Final outcome:** User accepted the revised Outlook settings grouping (Connection, Features) on 2026-12-12; versioned JarvisPimApi and the jarvis-pim-outlook-com split squash-integrated into `development` as `b1a66828`; contract statistics recorded in `.syspilot/stats/pim-provider-api-and-outlook-split-stat.md`.
