# Change Contract: remove-core-gh

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew1<br>
**Current blocker:** none<br>
**Created:** 2026-12-12<br>
- **Operation Mode**: autonomous - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered. `Contract release` and `User validation` stay User-owned. Nothing is published beyond `development`.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-12 | 16:54 | Project Manager | Architect | Contract released by the User. Start with the specification: core-gh Needs and text in spec_mod, spec_msg, spec_rel, req_rel, us_rel; historic documents stay. |
| 2026-12-12 | 16:59 | Architect | Developer | Specification complete: deleted 11 legacy-shim Needs and updated 13 Needs across `us_rel`, `req_rel`, `spec_rel`, and `spec_mod` (`spec_msg` has zero `core-gh` references); note `packages/core/src/engine/core/updateCheck.ts` still maps `enthali.jarvis` to `jarvis-${newVersion}.vsix` alongside `packages/core-gh/` and `src/tests/`. |
| 2026-12-12 | 17:08 | Developer | Architect | Removed the shim and legacy update mapping; the ID search found additional stale Core specifications. Two release tests await the Admin workflow update. |
| 2026-12-12 | 17:10 | Architect | Admin | Updated `REQ_MOD_CORE`, `REQ_MOD_ADDONS`, `SPEC_ENG_API`, and `SPEC_DEV_LAUNCHCONFIG` from `enthali.jarvis` to `enthali.jarvis-core` and re-verified Sphinx (0 warnings) and spec Vitest suites; `.vscode/launch.json` label and release workflow/scripts/lockfile updates are ready for Infrastructure Impact. |
| 2026-12-12 | 17:13 | Admin | Developer | Removed `packages/core-gh` from `.github/workflows/release.yml`, `scripts/generate-icons.mjs`, `test-environments/windows-sandbox/Build-Vsix.ps1`, and `package-lock.json`, and updated `.vscode/launch.json` label to `Run Core (enthali.jarvis-core)`. Verified zero `core-gh`/`jarvis-gh` hits across infrastructure files, `release-channel` + `release-oidc-publishing` + `update-install-mapping` (`33/33`), `compile:packages`, and `lint` (`0` warnings). Handing back to complete Implementation and unit verification before Documentation impact. |
| 2026-12-12 | 17:14 | Developer | Admin | Release and manifest checks now pass; the workflow still cites a deleted Need in its implementation trace. Fresh-clone packaging remains pending. |
| 2026-12-12 | 17:15 | Admin | Developer | Removed `SPEC_REL_COREGH` from `.github/workflows/release.yml:1` and confirmed zero remaining `SPEC_REL_COREGH`/`*_RETIRE*` hits outside `docs/changes/`, `docs/releases/`, and `docs/releasenotes.md`; `release-channel` + `release-oidc-publishing` (`26/26`) pass. Handing back for fresh-clone packaging verification. |
| 2026-12-12 | 17:20 | Developer | Technical Writer | Implementation is complete: the full suite passes and seven VSIXs were verified from a fresh clone. Documentation impact remains open. |
| 2026-12-12 | 17:21 | Technical Writer | Tester | Removed `docs/user guides/core-gh.md`, removed `core-gh` from `docs/user guides/index.md` and `docs/user guides/getting-started.md`, and confirmed zero `core-gh` / `jarvis-gh` / `Migration Shim` hits in active user-facing docs (`docs/releasenotes.md` holds historical release entries only, owned by `Admin`); `docs/build.ps1 -Clean` passed (0 warnings). Handing over for Test design. |
| 2026-12-12 | 17:23 | Tester | Quality | Completed Test Design: seven supported updates work alongside the retired ID, release checks pass, and the User review procedure is documented. No live release was performed. |
| 2026-12-12 | 17:26 | Quality | Architect | All seven VSIXs and 1,393 tests pass; returned two specification findings before User Validation. |
| 2026-12-12 | 17:28 | Architect | Quality | Restricted `SPEC_MOD_CORE_PKG` AC-5 exclusivity to the Core extension package (preserving supported add-ons under `SPEC_MOD_MONOREPO`) and replaced the transcription error `MOD_REL` with `MOD_DISTRIBUTION` (verified against `a8a94a85:docs/userstories/us_rel.rst` and current `get_need_links.py`); strict Sphinx and spec Vitest suites pass. |
| 2026-12-12 | 17:31 | Quality | Architect | Both prior findings are resolved. The corrected module trace exposed one remaining active legacy-retirement claim in `MOD_DISTRIBUTION`. |
| 2026-12-12 | 17:33 | Architect | Quality | Removed obsolete `legacy retirement` capability from `MOD_DISTRIBUTION` (`docs/product/index.rst`) and updated its Contract disposition to `Updated`; strict Sphinx, Needs gate, and 24/24 spec Vitest tests pass. |
| 2026-12-12 | 17:36 | Quality | Project Manager | User accepted the shim removal; Quality remains `proceed` with no open findings. Handing off for integration and closure. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved Contract release 2026-12-12 16:54 (system clock at recording)

### Goal

The legacy `jarvis` migration shim (`packages/core-gh`) is removed from the project completely: package, build and release steps, specification and user documentation. Jarvis ships seven VSIX (the Marketplace set) instead of eight.

### Value

Nobody installs the legacy `jarvis` extension any more, so the shim only costs build, test and documentation effort and keeps a dead release path alive (User decision, 2026-12-12).

### Scope

Everything that builds, ships, specifies or documents `core-gh`: `packages/core-gh/`, its entries in `package-lock.json`, `.github/workflows/release.yml`, `scripts/generate-icons.mjs`, `test-environments/windows-sandbox/Build-Vsix.ps1`, the Needs and text in `docs/design/spec_mod.rst`, `spec_msg.rst`, `spec_rel.rst`, `docs/requirements/req_rel.rst`, `docs/userstories/us_rel.rst`, the user guides (`docs/user guides/core-gh.md`, `getting-started.md`, `index.md`), `docs/releasenotes.md` as far as it points at the shim, and the tests in `src/tests/` that reference it. Historic documents stay as history: `docs/changes/v*/`, `docs/releases/`, and closed Contracts under `docs/changes/`. Each owner confirms the final list against a repository-wide search for `core-gh`, `jarvis-gh` and the legacy `jarvis` extension ID.

### Observable Outcome

A repository-wide search finds `core-gh` only in historic documents; `release.yml` packages seven VSIX; compile, lint, tests and the strict Sphinx build pass; the Needs gate passes with no dangling links.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; set by the User only; approved 2026-12-12 | approved |
| Version control | yes | Project Manager | Local branch `feature/remove-core-gh`; squash-integrated into `development` at closure; the branch is retained | merged a40eb95a |
| Product specification | yes | Architect | 11 legacy-shim Needs removed, 18 Needs updated across 8 `.rst` files; `docs/build.ps1 -Clean` 0 warnings, Needs gate passed, 3 spec Vitest suites (24 tests) passed | complete |
| Infrastructure impact | yes | Admin | Removed `core-gh` from `release.yml`, `generate-icons.mjs`, `Build-Vsix.ps1`, and `package-lock.json`, updated `.vscode/launch.json` label to `Run Core (enthali.jarvis-core)`, and verified `33/33` release/update tests, `compile:packages`, `lint` (`0` warnings), and zero infra `core-gh` hits | complete |
| Documentation impact | yes | Technical Writer | Removed `docs/user guides/core-gh.md` and references in `index.md` and `getting-started.md`; `docs/build.ps1 -Clean` passed (0 warnings) | complete |
| Implementation and unit verification | yes | Developer | Shim and update mapping removed; 1,392 tests pass, three skip, seven fresh-clone VSIXs verified, lint and Needs gate pass | complete |
| Test design | yes | Tester | Seven-extension update and release checks, active-reference sweep and User review procedure trace to the changed requirements | complete |
| Quality review and test execution | yes | Quality | Local verification passed at `4ee18e42`; specification and Needs deltas verified through `3a3f80f2`; no open findings | proceed |
| User validation | yes | User | User accepted the presented shim removal and preservation of the seven supported extensions | accepted |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `remove-core-gh` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `Crew1` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `Crew1` across the entire Contract and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `Crew1` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew1` | `Project Manager@` | Acquired for `remove-core-gh`. Authorizes dispatch writes in `Crew1` and all `Current responsibility` writes on `feature/remove-core-gh` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew1` is verified clean (`git -C Crew1 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `remove-core-gh`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew1` clean-tree + detach verification onto `development` before releasing `development` and `Crew1` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | not applicable | not applicable: the change removes a package that does not touch Outlook. |
| `hw-win-sandbox` (Windows Sandbox VM) | not applicable | not applicable: the sandbox build script changes only by dropping the shim; a live sandbox run is not part of this change. |
| `hw-edh` (shared-profile Extension Development Host) | not applicable | not applicable: no runtime behavior of the remaining extensions changes. |

## Product Specification

**Status:** complete

### Affected Artifacts

Built with `syspilot.impact-python` (`get_need_links.py --direction both --depth 2 --flat`) on the pre-edit built Needs graph starting from `US_REL_RETIRELEGACY`, `SPEC_REL_COREGH`, `REQ_REL_RETIRESHIM`, `REQ_REL_RETIREINSTALL`, `REQ_REL_RETIREUNINSTALL`, `REQ_REL_RETIREFALLBACK`, and `REQ_REL_RETIRENORELEASE`, plus repository-wide search across `docs/**/*.rst`, `packages/`, `src/`, `.github/`, `scripts/`, and `test-environments/`.

Impact query (pre-edit): `python .github/skills/syspilot.impact-python/scripts/get_need_links.py <ID> --direction both --depth 2 --flat` for each of the 7 seed IDs above; post-edit link verification on `SPEC_MOD_MONOREPO` and `SPEC_REL_RELEASEACTION` (`--no-build --flat`).

| Artifact | Change | Rationale |
|---|---|---|
| `US_REL_RETIRELEGACY` (`docs/userstories/us_rel.rst`) | Deleted | Legacy `enthali.jarvis` migration shim user story retired; no active story needed once the shim is removed. |
| `REQ_REL_RETIRESHIM`, `REQ_REL_RETIREINSTALL`, `REQ_REL_RETIREUNINSTALL`, `REQ_REL_RETIREFALLBACK`, `REQ_REL_RETIRENORELEASE` (`docs/requirements/req_rel.rst`) | Deleted | All five requirements existed solely to govern the legacy `enthali.jarvis` migration shim and its retirement workflow. |
| `SPEC_REL_COREGH`, `SPEC_REL_RETIRESHIM`, `SPEC_REL_RETIREINSTALL`, `SPEC_REL_RETIREUNINSTALL`, `SPEC_REL_RETIREFALLBACK` (`docs/design/spec_rel.rst`) | Deleted | All five specifications defined `packages/core-gh` and its retirement/auto-migration runtime behavior. |
| `REQ_REL_RELEASEACTION` (`docs/requirements/req_rel.rst`) | Updated | Release action builds and attaches the 7 supported extension VSIXs; removed legacy `enthali.jarvis` shim from release assets. |
| `REQ_REL_UPDATEINSTALL` (`docs/requirements/req_rel.rst`) | Updated | Removed the `enthali.jarvis` → `jarvis-{version}.vsix` row from the VSIX asset mapping table. |
| `REQ_REL_MKTPUBLISH` (`docs/requirements/req_rel.rst`) | Updated | Publish set is the 7 Marketplace extensions (including `jarvis-pim-outlook-com`); removed legacy shim exclusion wording. |
| `REQ_REL_CHANNEL` (`docs/requirements/req_rel.rst`) | Updated | AC-3 updated to the 7 Marketplace packages; AC-5 repurposed to forbid any legacy `enthali.jarvis` shim package on either channel, preserving AC-6/AC-7/AC-8 numbering referenced by `REQ_REL_RELEASEACTION` and `SPEC_REL_RELEASEACTION`. |
| `SPEC_REL_RELEASEACTION` (`docs/design/spec_rel.rst`) | Updated | Removed `SPEC_REL_COREGH` link and updated Marketplace publish step count from six to seven. |
| `SPEC_REL_MKTPUBLISH` (`docs/design/spec_rel.rst`) | Updated | Removed `SPEC_REL_COREGH` links, legacy shim glob/carve-out, and trailing legacy-shim note. |
| `SPEC_REL_CHANNEL` (`docs/design/spec_rel.rst`) | Updated | Updated AC-3 to all 7 Marketplace packages and forbade any legacy `enthali.jarvis` shim step in `release.yml`. |
| `SPEC_REL_UPDATENOTIFY` (`docs/design/spec_rel.rst`) | Updated | Removed `enthali.jarvis` → `jarvis-{version}.vsix` from the VSIX mapping table (matching `packages/core/src/engine/core/updateCheck.ts` update). |
| `SPEC_REL_ICONALIGN` (`docs/design/spec_rel.rst`) | Updated | Removed legacy shim SVG/PNG targets; aligned PNG list to `{core,mcp,pim,pim-outlook-com,recorder}`. |
| `SPEC_MOD_MONOREPO` (`docs/design/spec_mod.rst`) | Updated | Removed legacy shim entry from workspace layout (7 extension packages). |
| `SPEC_MOD_CORE_PKG` (`docs/design/spec_mod.rst`) | Updated | Set `:status: implemented`; removed legacy shim paragraph; updated AC-5 to confirm no legacy `enthali.jarvis` shim exists (preserving AC-6 numbering). |
| `SPEC_MOD_READINESS` (`docs/design/spec_mod.rst`) | Updated | Removed `SPEC_REL_COREGH` from `:links:`. |
| `SPEC_MOD_ADDON_ONBOARDING` (`docs/design/spec_mod.rst`) | Updated | Checklist item 1 now cites `SPEC_REL_RELEASEACTION` and `SPEC_REL_MKTPUBLISH` instead of `SPEC_REL_COREGH`. |
| `REQ_MOD_CORE` (`docs/requirements/req_mod.rst`) | Updated | Set `:status: implemented`; updated core extension ID in Description and AC-3 from legacy `enthali.jarvis` to `enthali.jarvis-core`. |
| `REQ_MOD_ADDONS` (`docs/requirements/req_mod.rst`) | Updated | Updated Description and AC-1/2/4/5/6 from `enthali.jarvis` to `enthali.jarvis-core` (matching current add-on manifests and `JarvisCoreApi` lookup). |
| `SPEC_ENG_API` (`docs/design/spec_eng.rst`) | Updated | Updated `vscode.extensions.getExtension('enthali.jarvis-core').exports` in Description. |
| `SPEC_DEV_LAUNCHCONFIG` (`docs/design/spec_dev.rst`) | Updated | Updated launch configuration name from `Run Core (enthali.jarvis)` to `Run Core (enthali.jarvis-core)`. |
| `MOD_DISTRIBUTION` (`docs/product/index.rst`) | Updated | Removed obsolete `legacy retirement` capability that tracked the deleted `US_REL_RETIRELEGACY` story. |
| `US_REL_MARKETPLACE`, `US_REL_RELEASE`, `US_REL_PRERELEASE`, `US_REL_PRERELEASEOPTIN`, `REQ_REL_PKGCONTRACT`, `REQ_MOD_READINESS`, `SPEC_MOD_SUITE` | No change | Reported by depth-2 impact traversal; contain no `core-gh` / legacy-shim references and remain valid after incoming/outgoing link removal. |
| `docs/design/spec_msg.rst` | No change | Mentioned in initial handover note; verified by search to contain zero `core-gh` or legacy `enthali.jarvis` references (only unrelated message-store/reminder migration). |
| Downstream implementation / infra / doc candidates (manual additions outside Needs) | Handed to owners | Developer: delete `packages/core-gh/`, remove `'enthali.jarvis'` mapping in `packages/core/src/engine/core/updateCheck.ts`, update `src/tests/release-channel.test.ts`, `src/tests/release-oidc-publishing.test.ts`, and any `updateCheck` tests. Admin: `.github/workflows/release.yml`, `scripts/generate-icons.mjs`, `test-environments/windows-sandbox/Build-Vsix.ps1`, `package-lock.json`, `.vscode/launch.json`. Technical Writer: delete `docs/user guides/core-gh.md`, update `docs/user guides/getting-started.md`, `docs/user guides/index.md`, `docs/releasenotes.md`. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| Zero literal `core-gh` strings and no stale `enthali.jarvis` core IDs in active `.rst` specifications | Negative guards in `SPEC_MOD_MONOREPO`, `SPEC_MOD_CORE_PKG`, `SPEC_REL_CHANNEL`, and `SPEC_REL_ICONALIGN` refer to "the legacy `enthali.jarvis` shim" rather than `core-gh`. Verified via `grep -i 'core[-_]?gh\|jarvis-gh\|US_REL_RETIRELEGACY\|REQ_REL_RETIRE\|SPEC_REL_COREGH\|SPEC_REL_RETIRE'` on `docs/**/*.rst` (0 matches) and `grep -n 'enthali\.jarvis([^a-z0-9_-]\|$)' docs/**/*.rst` (only intentional negative guards and `enthali.jarvis*` wildcards remain). |
| AC numbering stability | Preserved `REQ_REL_CHANNEL` AC-5 and `SPEC_MOD_CORE_PKG` AC-5 numbers so downstream citations (`REQ_REL_CHANNEL` AC-7 in `REQ_REL_RELEASEACTION` AC-6 / `SPEC_REL_RELEASEACTION`, `SPEC_MOD_CORE_PKG` AC-6) remain valid. |
| Modified Need status compliance | Kept/set all modified Needs at `:status: implemented` (including `SPEC_MOD_CORE_PKG` and `REQ_MOD_CORE`, previously `approved`) so `scripts/check_contract_needs.py` (`REQ_REL_NEEDSCHECK` AC-3) passes. |
| Strict Sphinx HTML + Needs build | `.\docs\build.ps1 -Clean` succeeded with 0 warnings (`Schema validation completed with 0 warning(s)`, `module_lacks_root`, `story_lacks_module`, `ac_lacks_validates` all passed). |
| Specification Vitest suites | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts`: 3 files, 24 tests passed. |
| Post-edit Needs link graph | `get_need_links.py` on `SPEC_MOD_MONOREPO`, `SPEC_REL_RELEASEACTION` (`--direction both --depth 2 --no-build --flat`), and `MOD_DISTRIBUTION` (`--direction both --depth 1 --no-build --flat`) succeeded with clean link sets and no deleted IDs. Earlier `MOD_REL` entry was a transcription error for `MOD_DISTRIBUTION` (confirmed via `git show a8a94a85:docs/userstories/us_rel.rst`, where `US_REL_RETIRELEGACY` carried `:tracked_by: MOD_DISTRIBUTION`). |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| `.github/workflows/release.yml` | Removed `Package enthali.jarvis (legacy)` step, `packages/core-gh/*.vsix` draft release asset glob, legacy shim comment, and `SPEC_REL_COREGH` trace tag on line 1 so `release.yml` packages and publishes only the 7 Marketplace VSIXs | Verified `npx vitest run src/tests/release-channel.test.ts src/tests/release-oidc-publishing.test.ts src/tests/update-install-mapping.test.ts` (`33/33` passed) and zero remaining `SPEC_REL_COREGH`/`*_RETIRE*` hits outside historic docs/`docs/releasenotes.md`. |
| `scripts/generate-icons.mjs`, `test-environments/windows-sandbox/Build-Vsix.ps1` | Removed `packages/core-gh/resources/{jarvis.svg,jarvis-128.png}` targets from `generate-icons.mjs` and the `enthali.jarvis (core-gh)` note from `Build-Vsix.ps1` | Verified zero `core-gh`/`jarvis-gh` matches across `.github/`, `.vscode/`, `scripts/`, `test-environments/`, `package.json`, and `package-lock.json` (`git grep` exit 1). |
| `package-lock.json`, `.vscode/launch.json` | Pruned `packages/core-gh` workspace/esbuild entries from `package-lock.json` (`npm install --package-lock-only` validated) and renamed `"Run Core (enthali.jarvis)"` to `"Run Core (enthali.jarvis-core)"` in `.vscode/launch.json` | Verified `npm run compile:packages` (all 7 remaining packages) and `npm run lint` (`--max-warnings=0`) pass. |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Retired extension update | Remove its asset mapping; ignore the legacy ID even if a matching asset is present | Keep the old mapping | Only supported extensions are updated; mixed and retired-only fixtures exercise both paths. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/core-gh/`, `packages/core/src/engine/core/updateCheck.ts` | Removed the shim and retired update mapping in `da9d4849`. | `npx vitest run src\tests\update-install-mapping.test.ts src\tests\manifest-invariant.test.ts src\tests\extension-readiness-disclosure.test.ts src\tests\message-flow-manifest.test.ts src\tests\kanban-refresh-manifest.test.ts`: 20/20 passed. The new legacy-ID assertions failed before the mapping was removed. |
| `src/tests/release-channel.test.ts`, `src/tests/release-oidc-publishing.test.ts` | Require the seven supported workspace packages, package/publish steps and release assets. | At `b2a74e62`, `npx vitest run src\tests\update-install-mapping.test.ts src\tests\release-channel.test.ts src\tests\release-oidc-publishing.test.ts src\tests\manifest-invariant.test.ts src\tests\extension-readiness-disclosure.test.ts src\tests\message-flow-manifest.test.ts src\tests\kanban-refresh-manifest.test.ts`: 50/50 passed. |
| `src/tests/release-notes-publication-system.test.ts` | Updated two release order/draft checks from eight assets to seven without relaxing the other checks. | `npm test`: 1,392 passed, 3 skipped across 94 files; the initial run exposed these two stale counts. |
| Cross-package verification | Compiled all seven remaining packages and checked the changed tests. | `npm run compile:packages`, `npm run lint`, strict TypeScript on the four changed tests, and `python scripts\check_contract_needs.py --contract docs\changes\remove-core-gh.md`: passed. |
| Fresh-clone packaging | At `9a120176`, `git clone --no-hardlinks`, `npm ci`, and `test-environments\windows-sandbox\Build-Vsix.ps1 -OutputDirectory <scratch>` built exactly seven VSIXs without generating icons. | All seven archive identities, CRCs, SHA-256 hashes and manifest-declared resource bytes matched; every declared resource was tracked and unignored. The clone stayed clean and scratch outputs were removed. `npm ci` reported 29 audit vulnerabilities (13 moderate, 14 high, 2 critical), not assessed in this Contract. |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Seven supported updates plus retired ID | system | `REQ_REL_UPDATEINSTALL` AC-1..AC-4; `US_REL_SELFUPDATE` | `src/tests/update-install-mapping.test.ts`: all seven supported assets are downloaded and installed, while the retired ID neither installs nor removes an extension; VS Code and HTTP are mocked. |
| Release package and publication set | system | `REQ_REL_RELEASEACTION` AC-5; `REQ_REL_CHANNEL` AC-3..AC-5; `US_REL_RELEASE` | `src/tests/release-channel.test.ts`, `src/tests/release-oidc-publishing.test.ts`, and `src/tests/release-notes-publication-system.test.ts` check the seven package, asset and publish steps without publishing. |
| Removal review | validation | Approved observable outcome; `US_REL_RELEASE`, `US_REL_SELFUPDATE` | Procedure below; authored, not executed by the User. |

Verification: the four named Vitest suites passed 81/81; targeted ESLint and strict TypeScript checking passed. `git grep` over tracked files excluding `docs/changes/`, `docs/releases/`, and historical `docs/releasenotes.md` found no `core-gh` or `jarvis-gh` references. Developer's separate fresh-clone packaging evidence is recorded above.

### User review procedure

1. Review the current branch's package directories, release workflow, user guides and specifications: confirm that only seven supported extensions remain and the retired shim is not built, uploaded or published. Historical closed Contracts, releases and release notes may retain references.
2. Review the recorded compile, lint, test, strict Sphinx and Needs-gate results and the fresh-clone seven-VSIX evidence. No release or Marketplace publication is needed for this review.
3. Report acceptance or requested changes to Quality.

## Documentation Impact

**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/core-gh.md` | Deleted retired Migration Shim user guide (`git rm`) | Removed in this commit; `docs/build.ps1 -Clean` passed (0 warnings) |
| `docs/user guides/index.md` | Removed `Migration Shim` row from the user guides table and `core-gh` from the `toctree` | Updated in this commit; `docs/build.ps1 -Clean` passed (0 warnings) |
| `docs/user guides/getting-started.md` | Removed `Migration Shim` bullet from `Where to go next` | Updated in this commit; `docs/build.ps1 -Clean` passed (0 warnings) |
| `README.md`, `CONTRIBUTING.md`, `.github/PULL_REQUEST_TEMPLATE.md`, `packages/*/README.md`, `docs/releasenotes.md` | Swept for `core-gh`, `jarvis-gh`, `Migration Shim`, and legacy `enthali.jarvis`; zero hits in active docs (`docs/releasenotes.md` contains historical release entries only, owned by `Admin`) | `grep` sweep + `docs/build.ps1 -Clean` (0 warnings) |

## Quality Review

**Status:** proceed

**Current judgment:** Proceed. The three specification findings are closed. At `3a3f80f2` there are exactly seven supported workspace, release and update packages, and no active shim references in the agreed removal sweep. Local build, package, and test evidence is unchanged by the documentation-only deltas. No live publication or host test was performed.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE | `ac375b71`; same-document, same-type peers for all 25 retained affected and boundary Needs; changed module rerun at `3a3f80f2` | `analyze_mece.py <ID> --scope same-document`: 103 distinct objects including anchors across the Release, Modular Delivery, Development, Engine, and module-definition peer sets. Compared responsibilities and affected package, release/channel and update clauses. The final Distribution delta retains all 10 module peers. | Zero structural findings. Core AC-5 preserves add-ons and agrees with the monorepo and seven-VSIX rule. Distribution no longer lists the retired capability; its retained scope is unchanged. | Same-document scope only; no claim about unrelated criteria. Structural output cannot establish semantic coverage. |
| Trace | `ac375b71`; configured links, both directions, depth 1 for the same 25 Needs; changed module rerun at `3a3f80f2`; retired IDs compared against `a8a94a85` | `analyze_trace.py <ID> --direction both --depth 1`: 69 distinct nodes, 97 edges. Final Distribution delta retains 16 nodes and 15 links. Confirmed the deleted story tracked `MOD_DISTRIBUTION` at base and all 11 removed IDs have no active references at tip. | Zero unresolved edges. The Contract now records the resolvable module and its changed scope; the module continues to track its remaining supported distribution stories. | Bounded neighborhood; retired IDs cannot be queried in the current graph. Textual references require reading beyond the structural result. |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `remove-core-gh`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew1` and `remove-core-gh`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds every VSIX that `.github/workflows/release.yml` packages from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package directory packaged in `.github/workflows/release.yml`; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Local full suite and compilation | `npm run compile:packages`; `npm test -- --testTimeout 15000 --reporter=dot` @ `4ee18e42` in a fresh clone | All seven workspaces compiled; 94 files passed, 1,393 tests passed, 3 skipped. Includes the mixed and retired-only updater paths and release workflow checks. |
| Fresh-clone VSIX contents | `git clone --no-hardlinks`, detached `4ee18e42`, `npm ci --no-fund --no-audit`, `npm run compile`, `node packages/core/build.js --minify`, and local `vsce package --no-dependencies` for each directory in the release workflow | Exactly seven VSIXs passed: archive package name, publisher, version, entry point, README, and byte-identical tracked, unignored manifest icons; no icon generation. Clone stayed clean and scratch files were removed. |
| Lint, docs and Needs | `npm run lint`; `python -m sphinx -b html docs docs/_build/html -W --keep-going -E`; `python scripts/check_contract_needs.py --contract docs/changes/remove-core-gh.md` @ `4ee18e42` | Passed; zero lint and Sphinx warnings. The independent impact review still found an invalid ID in Contract prose. |
| Release, update and active-reference checks | Committed workflow, updater and workspace set comparison; active `git grep`; `git diff --check a8a94a85 4ee18e42` | Exact seven-package match across workspace, workflow packaging, GitHub assets, Marketplace and update map. The retired mapping and trace are gone, and the launch label matches its design spec. Historical references and explicit retirement assertions remain. No live release or host test. |
| Specification delta | `git diff --name-status 4ee18e42 ac375b71`; strict Sphinx and Needs gate; `npx --no-install vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` @ `ac375b71` | Strict Sphinx, Needs, and 24/24 spec tests passed. Only the Core package clause and Contract evidence changed; no packaging or runtime retest needed for this delta. |
| Distribution delta | `git diff --check 020f828d 3a3f80f2`; active removal sweep; strict Sphinx (`-W --keep-going -E`), committed Needs gate and the same three spec suites @ `3a3f80f2` | Passed; 24/24 spec tests. Only the Distribution clause and Contract evidence changed; no package, workflow, runtime or test input changes since `4ee18e42`. |

When `Quality@Crew1` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/remove-core-gh`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test caused by the change, unconfirmed against the original branch base, or preventing verification of its changed behavior (see `Test Execution`; confirmed inherited baseline failures that do not mask verification are recorded there and referred to `Project Manager@` for disposition). For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | None | None |

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After `Quality@Crew1` records `proceed`, `Quality@Crew1` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User executes the validation procedures and communicates the decision directly to `Quality@Crew1`, who records it here. If the User accepts, `Quality@Crew1` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew1` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| Review the removal: no `core-gh` outside historic documents, seven VSIX in `release.yml`, specification and guides consistent. | Quality presented the verified result at `e4a2ad03`: seven fresh-clone VSIXs, no active shim build, release, or update mapping, historical entries preserved. The User selected `accepted` directly in the validation prompt. No live publication or installed-host validation was performed. | 2026-12-12 17:36 CET |

**Decision:** Accepted by the User; hand off for integration and closure.

## Closure

**Status:** closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `remove-core-gh`, and integrates `feature/remove-core-gh`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/remove-core-gh` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew1` to merge `development` into `feature/remove-core-gh`, re-run affected tests, and perform a `Quality@Crew1` delta-check, then squash-merge `feature/remove-core-gh` into `development`.

After integration, `Project Manager@` runs `syspilot.contract-statistics`, completes the Closure checklist, sets the header Status `closed` and commits that closure on `development` while still holding `development`. Only after the closure commit exists does `Project Manager@` verify `git -C Crew1 status --short` is empty and `git -C Crew1 checkout --detach development` succeeds (keeping `Crew1` held and escalating if either check fails) before releasing `development` and `Crew1`, so another Contract never touches `development` or `Crew1` before closure is committed and the crew worktree is clean.

- [x] Every included artifact or gate has terminal status and completion evidence.
- [x] Intent and outcome are `approved`.
- [x] Quality has recorded `proceed`.
- [x] Open Findings contains `None`.
- [x] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [x] The feature branch is squash-integrated into `development`.
- [x] Current blocker is `none`.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`, committed on `development`, and `Crew1` is verified clean (`git status --short` empty) and detached onto `development` before `development` and `Crew1` are released.

**Final outcome:** Accepted directly by the User (Quality proceed, no open findings). `packages/core-gh` and its specification are removed; seven VSIX remain (1,393 tests passed, 3 skipped). Squash-integrated into `development` as `a40eb95a` (Fast Path, closed 17:38). Developer reported 29 unassessed npm audit findings, tracked as backlog K115.
