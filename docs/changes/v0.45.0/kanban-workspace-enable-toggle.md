# Change Contract: kanban-workspace-enable-toggle

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-12-21<br>
**Assigned crew:** Crew2<br>
**Branch:** feature/kanban-workspace-enable-toggle<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-21 13:27 | Project Manager | Architect | User approved Intent & Release (unattended, User Validation n/a) at 2026-12-21 13:27; K158 jarvis.kanban.enabled workspace toggle (provisioning, tools, menus, live reload, autoProvision cleanup). |
| 2026-12-21 13:45 | Architect | Developer | Spec 1c82f079: US/REQ/SPEC_KAN_ENABLE (new), SPEC_KAN_MODULE, REQ_MOD_SKILL_OPTOUT and the provisioning acceptance journeys changed (Needs `approved`). Implement per SPEC_KAN_ENABLE; set the changed Needs to `implemented`. Open for the User: USER REVIEW REQUIRED, `jarvis.kanban.autoProvision` is dropped, not aliased (see DDR). |
| 2026-12-21 13:45 | Developer | Tester | Implemented K158 at 3feeabef per SPEC_KAN_ENABLE (setting, `when` clauses, registerFeature live dispose/register, provisioning `enabled`, editor reopens as text); five Needs `implemented`; check_contract_needs exit 0. Tester: acceptance, then Technical Writer (kanban.md, core.md, README). `when` on languageModelTools is in the manifest, not verified live against VS Code: runtime disposal is the guarantee. |
| 2026-12-21 13:47 | Tester | Technical Writer | Acceptance Testing done @ 3602c908: 7 adversarial checks in kanban-enable-acceptance.test.ts + 6 in kanban-enable-toggle.test.ts pass; lint 0, build 0, webview tsc 0, full Vitest 125 files / 2125 passed, 3 skipped (102.15s). Live VS Code `when` on languageModelTools not run (no UI host). Handing to Technical Writer for DOC_KANBAN, DOC_CORE, and README. |
| 2026-12-21 13:52 | Technical Writer | Admin | User Documentation done @ 32bd1aa8: added `REQ_KAN_ENABLE` to `DOC_KANBAN` and documented `jarvis.kanban.enabled` / removed stale `jarvis.kanban.autoProvision` across `kanban.md`, `packages/kanban/README.md`, `core.md`, `packages/core/README.md`, and `README.md` (clean + strict Sphinx, disclosure test, `check_contract_needs.py` pass). USER REVIEW REQUIRED note: if User restores a `jarvis.kanban.autoProvision` alias, update the `jarvis.kanban.enabled` rows in `kanban.md` / `packages/kanban/README.md` and precedence lists in `core.md` / `packages/core/README.md` / `README.md`. Routing to Admin because `Infrastructure Impact` is still open before Quality review. |
| 2026-12-21 14:05 | Admin | Quality | Infrastructure Impact done @ 4db00654: one change (`Start-VSCode.ps1` sandbox guest wrote the removed `jarvis.kanban.autoProvision`, now `jarvis.kanban.enabled`, fb60e522); rest `none` with evidence (lint, compile, webview tsc, 9 suites, strict Sphinx, vsce, needs check). Gap: `when` on `languageModelTools` not verified in a live VS Code. All owner rows done; review. |
| 2026-12-21 14:00 | Quality | Architect | Reopened Architecture & Specification: disposition the seven missing IDs from the recorded query on a clean branch build. No product change requested for this finding. |
| 2026-12-21 14:15 | Architect | Quality | Seven missing Impact IDs dispositioned as unchanged; Architecture & Specification `done @ f9373bb4`. |
| 2026-12-21 14:03 | Quality | Project Manager | Technical review passed. User Validation remains waived. USER REVIEW REQUIRED: the old `jarvis.kanban.autoProvision: false` opt-out will not carry over; see DDR before Integration & Closure. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew2 | Project Manager | released |
| `development` | Project Manager | released |

## Intent

**User story:** As a Jarvis user, I want to turn Kanban completely off per workspace via `jarvis.kanban.enabled` (even while the extension stays installed) so a workspace can switch from Kanban to Tasks without Kanban tools, menus, or provisioned assets (K158).<br>
**Scope:** Included (K158): `packages/kanban` (add `jarvis.kanban.enabled` boolean default `true` following the `jarvis.<module>.enabled` pattern; when `false`, disable provisioning and remove Jarvis-managed `jarvis-kanban` assets, unregister/hide `jarvis_*Kanban*` LM tools, guard menus/commands with `when: "config.jarvis.kanban.enabled"`, react to config changes, and clean up the undeclared `jarvis.kanban.autoProvision` read); matching specs (`docs/`), user docs, and tests. Excluded: `packages/pim*` (K128 running on Crew1) and K107.<br>
**Observable outcome:** With `jarvis.kanban.enabled: false` in a workspace, no Kanban assets are provisioned (Jarvis-managed copies are removed), Kanban LM tools are unregistered/disabled, and Kanban commands/context menus are hidden; default `true` preserves existing behavior; strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `npm run build`, `npx tsc -p packages/kanban/webview`, `scripts/check_contract_needs.py` (exit 0 with `User Validation: n/a`), and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 0f488ec3 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 558dd380 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 4db00654 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 3feeabef |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ 32bd1aa8 |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 3602c908 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ b736219b |

## Records

### Impact

Impact query (fresh build, `get_need_links.py --flat --no-build`, both directions): `US_KAN_ENABLE`, `REQ_KAN_ENABLE`, `SPEC_KAN_ENABLE` at depth 2; `REQ_MOD_SKILL_OPTOUT` and `SPEC_KAN_MODULE` at depth 1 (the depth-2 result of `REQ_MOD_SKILL_OPTOUT` is a hub of about 90 unrelated Core Needs).

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `US_KAN_ENABLE`, `REQ_KAN_ENABLE`, `SPEC_KAN_ENABLE` | new | The workspace toggle: outcomes, setting and behavior, mechanism. | 1c82f079 |
| `SPEC_KAN_MODULE` | changed | The package.json sentence on `jarvis.kanban.autoProvision` now names the master toggle. | 1c82f079 |
| `REQ_MOD_SKILL_OPTOUT` | changed | AC-4 and AC-9: Kanban has no `autoProvision`; it passes `jarvis.kanban.enabled` as `enabled`. | 1c82f079 |
| `AC_SKILL_PROVISION_JOURNEY`, `AC_WORKTREE_ASSET_PROVISION_JOURNEY` | changed (manually identified by grep) | Steps use `jarvis.kanban.enabled: false` instead of the removed `autoProvision`; found in `docs/acceptance/ac_skill_provisioning.rst`, reached only at depth 2 of `REQ_MOD_SKILL_OPTOUT`. | 1c82f079 |
| `DOC_KANBAN`, `DOC_CORE` | changed | `REQ_KAN_ENABLE` added to `DOC_KANBAN`; `docs/user guides/kanban.md`, `packages/kanban/README.md`, `docs/user guides/core.md`, `packages/core/README.md`, and `README.md` updated for `jarvis.kanban.enabled` and removal of `jarvis.kanban.autoProvision`. | 32bd1aa8 |
| `REQ_KAN_MODULE`, `REQ_KAN_UX`, `REQ_KAN_OPEN`, `REQ_KAN_FILEOPEN`, `SPEC_KAN_OPEN`, `SPEC_KAN_FILEOPEN`, `SPEC_KAN_UX`, `SPEC_KAN_DISCOVER`, `REQ_KAN_REFRESH`, `REQ_KAN_RENDERER`, `SPEC_KAN_RENDERER` | unchanged | Behavior while Kanban is on is as before; `SPEC_KAN_ENABLE` only gates registration of these entry points. | 1c82f079 |
| `REQ_KAN_ADD`, `REQ_KAN_ATOMICWRITE`, `REQ_KAN_CREATE`, `REQ_KAN_DELETE`, `REQ_KAN_UPDATE`, `REQ_KAN_FIELDS`, `REQ_KAN_INPUTVALID`, `SPEC_KAN_INPUTVALID`, `REQ_KAN_SCHEMA`, `REQ_KAN_SCHEMAGUARD`, `REQ_KAN_VERIFY`, `REQ_KAN_WRITEVALID`, `REQ_ENG_TOOLREF`, `SPEC_ACTOR_WHOAMI`, `US_ACTOR_WHOAMI` | unchanged | Tool behavior and data rules are untouched; the toggle only decides whether the tools are registered. | 1c82f079 |
| `US_KAN_BOARD`, `US_KAN_DISCOVER`, `US_KAN_LANES`, `US_KAN_QUERY`, `US_KAN_SKILL`, `US_KAN_TEXTFIELD`, `US_KAN_TOOLS`, `MOD_KANBAN`, `ROOT_JARVIS` | unchanged | Stories and module of the capability that the toggle switches off as a whole. | 1c82f079 |
| `REQ_KAN_DISCOVER`, `REQ_KAN_FILTERVALUES`, `REQ_KAN_INSTRUCTIONS`, `REQ_KAN_LANES`, `REQ_KAN_LIST`, `REQ_KAN_SKILLCONTENT`, `REQ_KAN_TEXTFIELD` | unchanged | Discovery, filter values, listing, lanes, text fields and skill/instruction content describe behavior while Kanban is on; the toggle gates availability, not that behavior. | 1c82f079 |
| `AC_KAN_LANES_JOURNEY`, `AC_KAN_MGMT_WRITE_JOURNEY`, `AC_KAN_TOOL_VALIDATION_JOURNEY`, `AC_KAN_UPDATE_VALID_JOURNEY` | unchanged | Run with Kanban on (the default). | 1c82f079 |
| `REQ_MOD_ACTORRULES`, `SPEC_MOD_SKILL_MANIFEST`, `SPEC_MOD_SKILL_PROVISION`, `US_MOD_SKILL_PROVISION` | unchanged | The core helper already removes a namespace when `enabled` is `false` (`REQ_MOD_SKILL_OPTOUT` AC-2); no Core change. | 1c82f079 |
| `SPEC_MOD_FLOW_PKG`, `SPEC_REL_PKGCONTRACT`, `REQ_FLOW_PACKAGE`, `REQ_MOD_ADDONS`, `REQ_MOD_ZEROTRACE`, `REQ_REL_PKGCONTRACT`, `SPEC_ENG_API`, `SPEC_KAN_ADD`, `SPEC_KAN_FIELDS`, `SPEC_KAN_UPDATE`, `SPEC_KAN_WRITEVALID`, `SPEC_MOD_CORE_PKG`, `SPEC_MOD_MCP_PKG`, `SPEC_MOD_PIM_OLK_PKG`, `SPEC_MOD_PIM_PKG`, `SPEC_MOD_REC_PKG` | unchanged | Package layout, pipeline and zero-trace rules of the add-on pattern are not touched. | 1c82f079 |
| `packages/kanban/package.json`, `packages/kanban/src/extension.ts`, `packages/kanban/src/kanbanEditorProvider.ts`, `src/tests/worktree-asset-provisioning-journey.test.ts`, `src/tests/actor-autoprovision-default.test.ts` | for Developer | Outside the script's reach; implementation and test updates (the journey test uses `kanban.autoProvision`, line 80 of the other test asserts it is not declared). | n/a |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| Live toggle: commands and tools are registered and disposed together in `registerFeature`; the editor provider stays registered and reopens the file as text | A manifest `customEditors` entry with no provider fails to open the file; everything else can be disposed. Open tabs and watchers are left alone (no data effect, cheapest to reverse). | 1c82f079 |
| `jarvis.kanban.autoProvision` is dropped, not aliased. USER REVIEW REQUIRED | Two switches for the same assets disagree; the key was never declared. Residual: a workspace that set it to `false` gets its assets back until it sets `jarvis.kanban.enabled: false`. | 1c82f079 |
| Manifest `when` on tool entries is best effort; runtime disposal is the guarantee | The `when` property on `languageModelTools` is unverified for the engine range; the Developer verifies it and records a deviation if it is rejected. | 1c82f079 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| `test-environments/windows-sandbox/guest/Start-VSCode.ps1` | changed | The guest wrote `jarvis.kanban.autoProvision = $true` into the sandbox workspace settings; that key is no longer read (`SPEC_KAN_ENABLE`), so it now writes `jarvis.kanban.enabled = $true` (the default, explicit for the sandbox). PowerShell parse check: 0 errors; no `src/tests` assertion pins the script. | fb60e522 |
| CI, build, packaging, `.gitignore`, `.vscode`, `scripts`, Kanban `build.js` / `.vscodeignore` | none | `git diff 0b24c92b HEAD --stat -- .github .gitignore scripts test-environments .vscode docs/conf.py docs/requirements.txt packages/kanban/build.js packages/kanban/.vscodeignore` was empty before `fb60e522`; the new tests are not git-ignored; the kanban bundle entry `src/extension.ts` is unchanged in kind. | 3feeabef |
| `packages/kanban/package.json` manifest | none (Developer-owned edit verified) | New `jarvis.kanban.enabled` setting plus `when` conjunctions on commands, menus and the nine `languageModelTools` entries; `manifest-invariant`, `kanban-enable-*`, `kanban-actor-menu-when`, `kanban-refresh-manifest` pass and `vsce package` accepts the manifest. The `when` on `languageModelTools` is not verified in a live VS Code (runtime disposal is the guarantee, Tester recorded the same gap). | 3feeabef |
| Gate evidence | none | `npm run lint`, `npm run compile:packages`, `npx tsc -p packages/kanban/webview` exit 0; 9 suites (97 tests: kanban-enable-acceptance, kanban-enable-toggle, manifest-invariant, ahp-interface-surface, actor-autoprovision-default, worktree-asset-provisioning(-journey), kanban-actor-menu-when, kanban-refresh-manifest) pass; strict Sphinx exit 0; `vsce package --no-dependencies` for kanban passes (31 files, bundled skill ships); `check_contract_needs.py --base 0b24c92b` exits 0. | 3feeabef |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Developer | `npm run lint`, `npm run build`, `npx tsc -p packages/kanban/webview`, full Vitest (124 files, all pass after adapting two manifest tests), strict Sphinx, `check_contract_needs.py` exit 0 | pass | 3feeabef |
| Tester | `src/tests/kanban-enable-acceptance.test.ts` (7 adversarial tests: manifest `when` conjunctions, no `autoProvision` in `packages/kanban/src/`, `false -> true` live enable preserving per-asset opt-outs and calling `rebuildIndex`, `notifyUnownedAssets: []`, idempotent/unrelated config events, deactivation dispose, editor no-read/no-watch/unchanged-file when off) + `kanban-enable-toggle.test.ts` (6 tests); `npm run lint` (0 warnings), `npm run build` (exit 0), `npx tsc -p packages/kanban/webview` (exit 0), `npx vitest run --testTimeout=60000` (125 files, 2125 passed, 3 skipped, 102.15s). Live VS Code `languageModelTools` `when` picker check not run (no UI host). | pass | 3602c908 |
| Technical Writer | Swept `docs/user guides/`, `packages/kanban/README.md`, `packages/core/README.md`, `README.md`, and `docs/userdocs/doc_kanban.rst`; `.\docs\build.ps1 -Clean` (exit 0), `python -m sphinx -b html -W --keep-going -E docs docs\_build\html-strict` (exit 0, `doc_lacks_includes: passed`), `npx vitest run src/tests/extension-readiness-disclosure.test.ts` (7/7 passed), `python scripts/check_contract_needs.py --contract docs/changes/kanban-workspace-enable-toggle.md` (exit 0). | pass | 32bd1aa8 |
| Quality | Strict Sphinx HTML/per-ID build passed. All 59 distinct IDs returned by the recorded Impact query have dispositions. Same-document MECE and both-directions, depth-1 Trace covered the 75 recorded Needs (302 distinct examined objects); no structural findings or unresolved edges. Six Needs had no same-document peer and the export contains no structured coverage data. Reviewed the toggle boundary: Kanban gates registration and passes `enabled` to Core, which still owns per-asset cleanup; board data and tool behavior when enabled are unchanged. | pass — architecture scope | 558dd380 |
| Quality | `npx vitest run src/tests/kanban-enable-acceptance.test.ts src/tests/kanban-enable-toggle.test.ts src/tests/worktree-asset-provisioning-journey.test.ts --testTimeout=15000` passed (40 tests in 3 files). Runtime code, manifests and tests are unchanged since the full suite at `3602c908`; the amended sandbox guest script parses with no PowerShell errors. Installed VS Code 1.150.0 source passes the tool contribution's `when` through to the tool lists feeding Configure Tools; the Core disposable removes both the VS Code handler and the Core registry entry. | pass (partial host evidence — no live picker, custom-editor walkthrough, or check at VS Code 1.144) | 558dd380 |
| Quality | `npm run lint` and `python scripts/check_contract_needs.py --contract docs/changes/kanban-workspace-enable-toggle.md --base 0b24c92b` passed. No implementation or test changes since the lint run. | pass | 873e4244 |
| Project Manager | `check_contract_needs.py` (exit 0 with `User Validation: n/a`), squash-merge `feature/kanban-workspace-enable-toggle` into `development` (`b736219b`), `contract_stats.py` (`.syspilot/stats/kanban-workspace-enable-toggle-stat.md`), push `origin/development`, detach `Crew2` onto `development`, release locks | Pass (`USER REVIEW REQUIRED`: `autoProvision` dropped, not aliased) | b736219b |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 2 | — | Final approval | Quality | Technical review passed; all seven previously missing Impact dispositions are verified. Preserve the User Validation waiver. USER REVIEW REQUIRED: dropping `autoProvision` removes a second switch, but an existing `false` setting will no longer suppress Jarvis-managed asset provisioning. Use `jarvis.kanban.enabled: false` to disable Kanban, or disable only its two per-asset settings to retain Kanban tools and menus without the bundled assets. No board data migration is needed. | 558dd380 |