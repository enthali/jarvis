# Change Contract: streamline-actor-instructions

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew1<br>
**Current blocker:** none<br>
**Created:** 2026-12-08<br>
- **Operation Mode**: **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-08 | 19:08 | Project Manager | Architect@Crew1 | User approved Contract release (2026-12-08 19:08 CET); `Crew1` held via Resource Mutex. Determine specification impact and update Needs before handing on. |
| 2026-12-08 | 19:17 | Architect@Crew1 | Developer@Crew1 | Product Specification updated (`REQ_MOD_ACTORRULES` Asset set + AC-9; `SPEC_MOD_ACTORRULES` AC-7) with the ~3–4 KB conciseness budget, preserved invariants, and compatibility constraints (`SPEC_ACTOR_WHOAMI` AC-10 numbered sections `## 1.`–`## 4.`, `REQ_COM_CAPABILITY` AC-5 tool names). Strict Sphinx and spec tests (28/28) pass. Handing over to condense the three bundled instruction files and align tests. |
| 2026-12-08 | 19:21 | Developer@Crew1 | Admin@Crew1 | Condensed the three Core actor instruction files from 9,414 to 3,391 bytes (kernel 1,505, memory 1,013, authoring 873), preserving frontmatter, numbered kernel sections, `jarvis_sendMessage` / `jarvis_receiveMessage`, clean-tree/contract/memory/authoring invariants and culture. Added byte/invariant tests; focused suites 56/56, full suite 1,262/1,262, strict Sphinx and six-VSIX packaging pass. Implementation is complete; Admin now confirms infrastructure impact. |
| 2026-12-08 | 19:24 | Admin@Crew1 | Tester@Crew1 | Confirmed no repository, build, VSIX packaging, `.gitignore`, or CI workflow changes are required (`vsce ls`, `git check-ignore`, and 52/52 targeted tests verified; removed stray untracked `docs/changes/v0.15.0/.jarvis` scratch folder in `Crew1`). |
| 2026-12-08 | 19:27 | Tester@Crew1 | Technical Writer@Crew1 | Strengthened `actorAgent.test.ts` from sample phrases to clause-level checks for every kernel, memory and authoring invariant plus the ≤4,500-byte/frontmatter contract. Focused instruction/provisioning tests pass 56/56; strict Sphinx passes; mutating away `No blame` is caught. Test design is complete; Documentation impact remains open. |
| 2026-12-08 | 19:30 | Technical Writer@Crew1 | Quality@Crew1 | Swept `README.md`, `docs/user guides/`, and `packages/*/README.md`; all user-facing references to the bundled actor instructions remain accurate with no edits needed, and `docs/build.ps1 -Clean` passed (0 warnings). Handing over for Quality review and test execution. |
| 2026-12-08 | 19:33 | Quality@Crew1 | Architect@Crew1 | Size, compatibility, strict Sphinx, 1,262 tests and all six VSIX pass. The baseline comparison found omitted or narrowed actor safeguards; specification and shipped rules must preserve them before User Validation. |
| 2026-12-08 | 19:36 | Architect@Crew1 | Developer@Crew1 | Updated `REQ_MOD_ACTORRULES` AC-9 to trace all F1–F3 safeguards (full authority boundary & non-certainty constructive dissent in kernel; memory-first write-back, durable categories including watch items/lessons, and scanability-cue extraction in memory; confident-without-reason fallback in authoring). Strict Sphinx and spec tests (28/28) pass. Handing over to align the three bundled instruction files and checks. |
| 2026-12-08 | 19:39 | Developer@Crew1 | Quality@Crew1 | Restored F1–F3 in the shipped files and clause-level checks: no direct other-actor state change and dissent without certainty; memory-first qualifying write-back, watch items/durable lessons and scanability-cue extraction; confidence-without-reason find-the-reason/open fallback. Combined size remains 3,882 bytes. Focused 33/33, full 1,262/1,262, strict Sphinx and all six VSIX pass. Ready for delta re-review. |
| 2026-12-08 | 19:39 | Quality@Crew1 | Developer@Crew1 | Confirmed F2 and F3 and the main F1 corrections. The shipped kernel still omits the stale-context and dissent-evidence safeguards specified in AC-9. User Validation remains pending. |
| 2026-12-08 | 20:20 | Developer@Crew1 | Quality@Crew1 | Restored both residual F1 clauses in the shipped kernel and focused checks: peer memory is potentially stale, and constructive dissent includes evidence as well as reasoning. Combined size is 3,908 bytes; focused 30/30 and `git diff --check` pass. Ready for delta re-review. |
| 2026-12-08 | 20:22 | Quality@Crew1 | User | Verified the remaining F1 safeguards and the 3,908-byte package total. No open findings; Quality records `proceed`. User Validation awaits the User's decision. |
| 2026-12-08 | 20:38 | Quality@Crew1 | Project Manager | The User directly accepted K90 without reporting live observations. Quality recorded the decision; integration and closure remain. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User initiated K90 from backlog and confirmed keeping 3 separate trimmed Core instruction files (`kernel`, `memory`, `authoring`) on 2026-12-08 (19:03–19:05 CET).

### Goal

Condense Jarvis Core's three always-on actor instruction files (`jarvis-actor.kernel.instructions.md`, `jarvis-actor.memory.instructions.md`, and `jarvis-actor.authoring.instructions.md`, currently ~9.3 KB combined on `applyTo: "**"`) into sharp, concise rules (~3–4 KB combined, matching the direct style of `jarvis-actor.resources.instructions.md`) while keeping all three separate file names and preserving every behavioral obligation and guardrail:

1. **`jarvis-actor.kernel.instructions.md`:** Remove overlap with `memory` and verbose parameter lists, **but explicitly retain the exact tool names `jarvis_sendMessage` and `jarvis_receiveMessage`** (so actors do not mistakenly call the host built-in `send_message` tool); tighten clean-tree commit discipline and escalation into crisp bullets; retain *Constructive dissent* and all four culture principles.
2. **`jarvis-actor.memory.instructions.md`:** Condense scaling, format, graph-hygiene, commit-discipline, and ownership rules into a compact checklist without losing invariants (reachability from `context.md`, relative links inside actor dir, no push unless instructed, own-memory-only).
3. **`jarvis-actor.authoring.instructions.md`:** Condense essay prose (settled facts, reason alongside claim, artifacts exist before claiming, boundaries by inclusion, ask when unsure) into sharp rules, keeping phrasing Core-generic rather than Syspilot-specific.

### Value

Reduces per-turn prompt token overhead by ~50–65% across every Actor turn in every Jarvis workspace and improves instruction scanability while keeping full behavioral precision.

### Scope

- Included: `packages/core/assets/instructions/jarvis-actor.{kernel,memory,authoring}.instructions.md`, affected product specifications/Needs, affected unit/system tests, packaging verification, and affected user-facing documentation.
- Excluded: merging the three files into one (User chose to keep 3 separate files to avoid provisioning/spec churn); `jarvis-actor.resources.instructions.md` (already concise); workspace-local `.github/instructions/mermaid.instructions.md` (untracked local file from the Mermaid extension).

### Observable Outcome

- All three Core instruction files keep their filenames and `applyTo: "**"` frontmatter, preserve every behavioral invariant listed in Goal, and shrink from ~9.3 KB combined to ~3–4 KB combined.
- Strict Sphinx build, affected test suites, and clean-tree 6-VSIX packaging pass with zero regressions.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved (User 2026-12-08) | approved |
| Contract release | yes | User | User approved Contract release (2026-12-08 19:08 CET) | approved |
| Version control | yes | Project Manager | Local branch `feature/streamline-actor-instructions`; squash-integrated into `development` at `dd8a635e`; the branch is retained | complete |
| Product specification | yes | Architect | `REQ_MOD_ACTORRULES` (`docs/requirements/req_mod.rst`) and `SPEC_MOD_ACTORRULES` (`docs/design/spec_mod.rst`) updated; strict Sphinx (`-W --keep-going -E`, 0 warnings) and spec tests (28/28) pass | complete |
| Infrastructure impact | yes | Admin | Confirmed directly against `.gitignore`, `packages/core/{build.js,.vscodeignore,package.json}`, `packages/core-gh`, and `.github/workflows/{release,docs}.yml`: no infrastructure file changes required (`npx vsce ls --no-dependencies`, `git check-ignore -v`, and 52/52 targeted tests verified) | complete |
| Documentation impact | yes | Technical Writer | Swept `README.md`, `docs/user guides/`, and `packages/*/README.md`: no obsolete statements found; `docs/build.ps1 -Clean` passed (0 warnings) | complete |
| Implementation and unit verification | yes | Developer | Three instruction assets total 3,908 bytes, preserve the revised AC-9 F1–F3 safeguards plus prior invariants, and pass focused/full tests, strict Sphinx and six-VSIX packaging | complete |
| Test design | yes | Tester | Clause-level instruction tests and the unchanged provisioning journey trace `REQ_MOD_ACTORRULES` AC-9 / `SPEC_MOD_ACTORRULES` AC-7; 56 focused tests pass and the culture-invariant mutation is caught | complete |
| Quality review and test execution | yes | Quality | `proceed`: F1–F3 verified, no open findings; affected tests, strict Sphinx and all six VSIX pass at `03f8672e` | complete |
| User validation | yes | User | User directly accepted the presented K90 outcome on 2026-12-08; no live observations reported | accepted |
| Closure | yes | Project Manager | Squash-integrated into `development` at `dd8a635e`; statistics recorded in `.syspilot/stats/streamline-actor-instructions-stat.md` | complete |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `streamline-actor-instructions` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire `development`. Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew1` | `Project Manager@` | Acquired for `streamline-actor-instructions`. Authorizes dispatch writes in `Crew1` and all `Current responsibility` writes on `feature/streamline-actor-instructions` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew1` is verified clean (`git -C Crew1 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `streamline-actor-instructions`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew1` clean-tree + detach verification onto `development` before releasing `development` and `Crew1` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | Test-running crew actor | not applicable: Core actor instruction text only; no Outlook COM/MAPI interaction. |
| `hw-win-sandbox` (Windows Sandbox VM) | Test-running crew actor | not applicable: Core actor instruction text only; no Windows Sandbox interaction. |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor | not applicable: Core actor instruction markdown text only; workspace provisioning and content are verified by automated tests and VSIX inspection. |

## Product Specification

**Status:** complete

### Affected Artifacts

Built with the project's impact skill. Record the query and give every reported ID one row with its disposition; add by hand the artifacts the query cannot report, such as new ones. The query output is a candidate list, not a complete scope.

Impact query: `python .github/skills/syspilot.impact-python/scripts/get_need_links.py <ID> --direction both --depth 2 --flat` for `REQ_MOD_ACTORRULES` and `SPEC_MOD_ACTORRULES`.

| Artifact | Change | Rationale |
|---|---|---|
| `REQ_MOD_ACTORRULES` (`docs/requirements/req_mod.rst`) | modified | Updated Asset set table baselines and added AC-9 specifying the concise, scannable ~3–4 KB budget and full behavioral invariants for `jarvis-actor.kernel.instructions.md`, `jarvis-actor.memory.instructions.md`, and `jarvis-actor.authoring.instructions.md`. |
| `SPEC_MOD_ACTORRULES` (`docs/design/spec_mod.rst`) | modified | Updated AC-6 wording and added AC-7 pinning the `applyTo: "**"` frontmatter, direct bullet style matching `jarvis-actor.resources.instructions.md`, combined ≤ 4,500-byte (~3–4 KB) budget, and preserved `REQ_MOD_ACTORRULES` AC-9 / `REQ_COM_CAPABILITY` AC-5 / `SPEC_ACTOR_WHOAMI` AC-10 constraints. |
| `US_MOD_ACTORRULES`, `US_MOD_INSTALL`, `US_MOD_SKILL_PROVISION`, `US_ACTOR_ACTORS`, `US_RES_CATALOG`, `MOD_DISTRIBUTION` | no change | Existing L0 stories remain accurate and outcome-only; filenames, delivery mechanism, and opt-out behavior do not change. |
| `REQ_MOD_ACTORRULES_MIGRATE`, `REQ_MOD_CORE`, `REQ_MOD_NOMIGRATION`, `REQ_MOD_SKILL_OPTOUT`, `REQ_MOD_SKILL_ORPHAN`, `REQ_MOD_SKILL_PROVISION`, `REQ_MOD_ZEROTRACE`, `REQ_CFG_IGNOREPATTERNS`, `REQ_KAN_SKILLCONTENT`, `REQ_RES_INSTRUCTIONS`, `REQ_ACTOR_WHOAMI`, `REQ_COM_CAPABILITY` | no change | Checked via impact query and direct review; provisioning, opt-out, naming, `jarvis_whoAmI` prohibition, and AHP tool-input rules remain satisfied without modification. |
| `SPEC_ENG_API`, `SPEC_KAN_SKILLCONTENT`, `SPEC_MOD_CORE_PKG`, `SPEC_MOD_MONOREPO`, `SPEC_MOD_SKILL_MANIFEST`, `SPEC_MOD_SKILL_PROVISION`, `SPEC_REL_PKGCONTRACT`, `SPEC_RES_INSTRUCTIONS`, `SPEC_RES_STORE`, `SPEC_ACTOR_WHOAMI`, `AC_MOD_ACTORRULES_JOURNEY` | no change | Provisioning plumbing, manifest cleanup, and acceptance journey are unchanged; `SPEC_ACTOR_WHOAMI` AC-10 (`## 1. Local Memory`–`## 4. Culture`, no identity section) is explicitly preserved by `SPEC_MOD_ACTORRULES` AC-7. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| Preserve numbered headings (`## 1. Local Memory` .. `## 4. Culture`) in `jarvis-actor.kernel.instructions.md` | Directly required by `SPEC_ACTOR_WHOAMI` AC-10 (`docs/design/spec_actor.rst`) and asserted by `src/tests/actorAgent.test.ts`; keeping the four short headings avoids unnecessary spec/test churn while still achieving the ~3–4 KB target. |
| Preserve exact tool names and exclude removed inputs/tools | `REQ_COM_CAPABILITY` AC-5 and `src/tests/ahp-interface-surface.test.ts` assert `jarvis_sendMessage` and `jarvis_receiveMessage` are named and `senderSession`, `destination`, `jarvis_readMessage`, `jarvis_sendToSession`, `jarvis_listChatSessions`, `jarvis_injectPrompt`, and `jarvis_whoAmI` do not appear. |
| Strict Sphinx & spec test validation | `python -m sphinx -b html -W --keep-going -E docs docs/_build/html` passed (0 warnings, `module_lacks_root`/`story_lacks_module`/`ac_lacks_validates` passed); `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` passed (28/28). |
| F1–F3 requirement alignment (`REQ_MOD_ACTORRULES` AC-9) | Restored explicit traceability for full cross-actor state authority boundary and non-certainty constructive dissent (F1), memory-first qualifying write-back, watch items/durable lessons, and scanability-cue scaling (F2), and the confident-without-one-sentence-reason fallback (F3). Re-verified strict Sphinx (0 warnings) and spec tests (28/28). |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| `.gitignore` | Not affected | No update required: all three filenames (`jarvis-actor.{kernel,memory,authoring}.instructions.md`) are unchanged; provisioned copies under `.github/instructions/*` remain git-ignored (`jarvis-*` / `.github/instructions/*`) while `packages/core/assets/instructions/*` remain tracked (`!packages/*/assets/**`). Verified via `git check-ignore -v` and `npx vitest run src/tests/gitignore-manager.test.ts` (22/22 pass). Removed stray untracked runtime scratch folder `docs/changes/v0.15.0/.jarvis/` in `Crew1`. |
| `packages/core/build.js`, `packages/core/.vscodeignore`, `packages/core/package.json`, `packages/core-gh` | Not affected | Inspected directly and verified via `npx vsce ls --no-dependencies` in `packages/core`: all four `assets/instructions/jarvis-actor.{authoring,kernel,memory,resources}.instructions.md` files remain included in `jarvis-core-*.vsix` without build script, `.vscodeignore`, or manifest changes. |
| `.github/workflows/release.yml`, `.github/workflows/docs.yml` | Not affected | Inspected directly: OIDC 6-extension Marketplace publishing, `core-gh` GitHub Release shim packaging, and strict Sphinx Pages deployment do not depend on instruction prose length and require no workflow changes. |
| Test tooling (`vitest.config.ts`, root `package.json`) | Not affected | Verified `npx vitest run src/tests/actorAgent.test.ts src/tests/ahp-interface-surface.test.ts src/tests/gitignore-manager.test.ts` (3 files, 52/52 pass). |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Conciseness | Rewrite each file as short invariant bullets while keeping separate filenames and frontmatter | Merge files or shorten by deleting rules | Separate files preserve provisioning/spec compatibility; direct bullets reduce 9,414 bytes to 3,391 without dropping contractual behavior. |
| Kernel compatibility | Keep exact four numbered headings, exact AHP tool names, SEND/RECEIVE/RESPOND, commit-before-handoff, escalation and all culture principles | Rely on implicit tool names or remove headings to save bytes | Existing ACs and tests pin these externally visible details; they remain explicit at minimal size. |
| Memory and authoring | Compress into checklists for storage/scaling/graph/commit/ownership and settled-fact/reason/artifact/spec-boundary/ask rules | Retain explanatory prose | The checkable invariants stay present while redundant examples and repetition are removed. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/core/assets/instructions/jarvis-actor.kernel.instructions.md` | 1,505-byte direct-rule rewrite; retains four numbered sections, messaging tool names, clean-tree and culture/escalation invariants. | `npx vitest run ...actorAgent... ...ahp-interface...` → 56/56; full `npm test` → 92 files, 1,262/1,262. |
| `packages/core/assets/instructions/jarvis-actor.memory.instructions.md` | 1,013-byte checklist; retains memory bar, scaling, graph reachability, relative links, move-not-copy, commit/no-push and ownership. | Same focused/full tests; new size/invariant assertion in `actorAgent.test.ts`. |
| `packages/core/assets/instructions/jarvis-actor.authoring.instructions.md` | 873-byte checklist; retains settled/open state, reason, artifact-before-claim, specification destination, empty sections, boundaries and ask-when-unsure. | Same focused/full tests and invariant assertion. |
| `src/tests/actorAgent.test.ts`, `src/tests/ahp-interface-surface.test.ts` | Assert ≤4,500 combined bytes, frontmatter, exact headings/tool names, RECEIVE drain semantics, and preserved memory/authoring/commit invariants. | Focused instruction/provisioning suite 56/56; `python -m sphinx ... -W ...` exit 0; six VSIX packages built and contain the three assets. |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| The three assets retain `applyTo: "**"` and their combined byte size stays at most 4,500 | system (packaged assets) | `SPEC_MOD_ACTORRULES` AC-7, `REQ_MOD_ACTORRULES` AC-9 | `src/tests/actorAgent.test.ts` |
| Kernel preserves the four numbered sections, exact AHP tool names/drain semantics, SEND/RECEIVE/RESPOND, clean-tree/hand-off, escalation and all four culture principles | system (text invariants) | `REQ_MOD_ACTORRULES` AC-9, `SPEC_MOD_ACTORRULES` AC-7, `REQ_COM_CAPABILITY` AC-5, `SPEC_ACTOR_WHOAMI` AC-10 | `src/tests/actorAgent.test.ts`, `src/tests/ahp-interface-surface.test.ts` |
| Memory preserves the storage bar, concise format, recursive graph/reachability/link hygiene, commit/no-push and ownership rules | system (text invariants) | `REQ_MOD_ACTORRULES` AC-9, `SPEC_MOD_ACTORRULES` AC-7 | `src/tests/actorAgent.test.ts` |
| Authoring preserves settled/open facts, reasons, artifact-before-claim, specification exit, empty sections, inclusive boundaries and ask-when-unsure | system (text invariants) | `REQ_MOD_ACTORRULES` AC-9, `SPEC_MOD_ACTORRULES` AC-7 | `src/tests/actorAgent.test.ts` |
| Default provisioning, opt-out removal and re-provision retain the same filenames while keeping unrelated instructions | system (real provisioned files) | `REQ_MOD_ACTORRULES` AC-1..AC-7, `AC_MOD_ACTORRULES_JOURNEY` | `src/tests/actor-autoprovision-default.test.ts`, `src/tests/worktree-asset-provisioning-journey.test.ts` |
| Existing delivery journey observes the three files after reload, removal on opt-out and restoration on opt-in | validation (unchanged) | `US_MOD_ACTORRULES`, `AC_MOD_ACTORRULES_JOURNEY` | `docs/acceptance/ac_mod_actorrules.rst` |

**Method:** The byte/invariant suite reads the tracked Core assets directly, so it cannot pass on provisioned or packaged copies that drift from the source. Existing real-filesystem provisioning tests cover file lifecycle, and AHP-interface assertions cover exact tool-name compatibility. The existing live journey remains unchanged because delivery behavior did not change; only the contents of the delivered files changed and are covered deterministically.

**Validation procedure:** No new journey is required. If User Validation uses the existing `AC_MOD_ACTORRULES_JOURNEY`, observe that the same three filenames arrive, leave and return across reloads while inspecting the provisioned copy's size and readability against the listed invariants.

**Limits:** Automated text assertions establish that required clauses are present and bounded; they do not judge prose usability subjectively. The existing EDH journey covers only provisioning lifecycle, not model compliance with every compressed sentence.

**Evidence:** Focused `actorAgent`, `ahp-interface-surface`, `actor-autoprovision-default` and `worktree-asset-provisioning-journey` suites pass 4 files / 56 tests; strict Sphinx and spec tests remain passing. A throwaway mutation replacing the `No blame` invariant made the clause-level test fail, after which the tracked asset was restored.

## Documentation Impact

**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `README.md`, `docs/user guides/getting-started.md`, `docs/user guides/core.md`, other guides, and `packages/*/README.md` | None: existing references name the four bundled files (`jarvis-actor.kernel`, `jarvis-actor.memory`, `jarvis-actor.authoring`, `jarvis-actor.resources`) and `jarvis.actor.autoProvision` without stating byte sizes or duplicated prose | `grep` sweep across `README.md`, `docs/user guides/`, and `packages/`; `docs/build.ps1 -Clean` passed (0 warnings) |

## Quality Review

**Status:** complete

**Current judgment:** `proceed` at `03f8672e`. The kernel now explicitly treats peer memory as potentially stale context, not authority, and requires reasoning and evidence for material dissent even without certainty. Both rules are checked in the focused tests and the packaged kernel. F2 and F3 remain verified, and all three separate assets fit the byte budget. No shared host resource was needed for Quality's automated verification. Live Actor behavior and User Validation have not been verified.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE horizontal coverage | `same-document` for the two modified Needs: `REQ_MOD_ACTORRULES` and `SPEC_MOD_ACTORRULES` | Strict built Needs; `analyze_mece.py <ID> --scope same-document`, no structural findings. Requirement peers: `REQ_MOD_ACTORRULES_MIGRATE`, `REQ_MOD_ADDONS`, `REQ_MOD_CORE`, `REQ_MOD_NOMIGRATION`, `REQ_MOD_READINESS`, `REQ_MOD_SKILL_OPTOUT`, `REQ_MOD_SKILL_ORPHAN`, `REQ_MOD_SKILL_PROVISION`, `REQ_MOD_ZEROTRACE`. Design peers: `SPEC_MOD_ADDON_ONBOARDING`, `SPEC_MOD_CORE_PKG`, `SPEC_MOD_FLOW_PKG`, `SPEC_MOD_MCP_PKG`, `SPEC_MOD_MONOREPO`, `SPEC_MOD_PIM_PKG`, `SPEC_MOD_READINESS`, `SPEC_MOD_REC_PKG`, `SPEC_MOD_SKILL_MANIFEST`, `SPEC_MOD_SKILL_PROVISION`, `SPEC_MOD_SUITE`. Checked all peer texts and unique criterion IDs in both changed Needs. | Actor content remains separate from packaging, file lifecycle, migration, and add-on contracts. No new overlap or contradiction with these peers. F1–F3 are gaps in the revised content baseline. | Structured coverage data unavailable; structural results do not establish behavioral completeness. |
| Trace relationship review | Both directions, depth 1, from each modified Need; review cited compatibility criteria separately | `analyze_trace.py <ID> --direction both --depth 1`; no unresolved edges. Requirement neighborhood besides the two seeds: `REQ_MOD_CORE`, `REQ_MOD_SKILL_OPTOUT`, `REQ_MOD_SKILL_PROVISION`, `REQ_RES_INSTRUCTIONS`, `US_MOD_ACTORRULES`. Design neighborhood besides the seeds: `REQ_MOD_ACTORRULES_MIGRATE`, `SPEC_MOD_CORE_PKG`, `SPEC_MOD_SKILL_PROVISION`, `SPEC_RES_INSTRUCTIONS`. Read these neighbors and the cited `REQ_COM_CAPABILITY` AC-5 and `SPEC_ACTOR_WHOAMI` AC-10. | Exact names, caller-derived sender/inbox, numbering, and unchanged provisioning responsibilities agree. `SPEC_MOD_ACTORRULES` AC-1/2 still say four files without stating the Resources toggle exception; that wording is identical at branch base `70e4786e`, so this is an inherited observation, not a K90 blocker. | Depth 1 is the graph scope; the prose compatibility citations were checked directly, not counted as graph edges. |
| Semantic baseline and test review | Three changed assets, changed Need clauses, and affected tests at `7c235ce1` versus branch base `70e4786e` | Compared every original section against the rewritten bullets. Checked default/opt-out/re-provision coverage and `actorAgent.test.ts` / `ahp-interface-surface.test.ts`. | F1–F3. Text checks require some matching phrases but can pass on instructions that omit or narrow the associated behavior. The frontmatter test checks substring presence; Quality checked the actual header position independently. | No live model compliance or prompt token count was measured. |
| MECE, Trace and semantic delta | Same peer sets and bidirectional depth 1 above; `c5dfd595..03957ec0` | Strict built Needs; reran both analyzers for both seeds. Peer sets and edges are unchanged and all edges resolve. Reviewed the revised AC-9 against the unchanged peers and neighbors, branch-base rules, current assets and tests. Criterion IDs remain unique. | No new peer or link mismatch. F2 and F3 verified. F1 persists at the requirement-to-shipped-kernel boundary: context is not necessarily understood as potentially stale, and reasoning alone does not require evidence. | Structured coverage data unavailable; text checks do not measure live compliance. |
| Final F1 delta | Same MECE and Trace scope; compare `03957ec0..03f8672e` | Both analyzers rerun on strict built Needs: same peers, no structural findings, all six requirement and five design edges resolve. Needs sources are unchanged. Compared the two changed kernel lines and tests with the branch base and the current AC-9. | F1 closed: both missing safeguards are explicit, with no regression in the previously verified rules. F2 and F3 artifacts unchanged. | Text and archive checks do not measure live compliance or token savings. |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `streamline-actor-instructions`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew1` and `streamline-actor-instructions`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

| Test or run | Command and commit | Result |
|---|---|---|
| Exact asset and interface checks | `git cat-file -s`, checkout file lengths, frontmatter and heading checks, tool-name checks and `git diff --check` at `7c235ce1` | Pass. Git LF blobs: 9,277 → 3,337 bytes (64.0% less); Windows CRLF checkout: 3,391 bytes, below 4,500. Resources asset unchanged. Exact frontmatter, four kernel headings, required names and absence of obsolete names/inputs verified. |
| Focused instruction, tooling, provisioning and specification tests | `npm test -- src/tests/actorAgent.test.ts src/tests/ahp-interface-surface.test.ts src/tests/actor-autoprovision-default.test.ts src/tests/worktree-asset-provisioning-journey.test.ts src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts --testTimeout 15000` at `7c235ce1` | Pass: 6 files, 75 tests. |
| Full automated suite | `npm test -- --testTimeout 15000` at `7c235ce1` | Pass: 92 files, 1,262 tests. |
| Strict Sphinx and compilation | `python -m sphinx -q -b html docs docs/_build/html -W --keep-going -E`, `npm ci`, `npm run compile`, `node packages/core/build.js --minify` at `7c235ce1` | Pass. Add-on compile/build scripts also passed during packaging. |
| Six VSIX archives | From clean `7c235ce1`, `vsce package --no-dependencies` for Core, PIM, Recorder, MCP, Flow and Kanban; inspect ZIP entries | Pass: manifest identity, version, repository metadata where declared, README and entry point verified. All four packaged Core rule assets are byte-identical to checkout; the revised three total 3,391 bytes. |
| Corrected asset, compatibility and focused tests | Exact size, frontmatter, headings, tool names, criterion IDs and `git diff --check`; same six focused Vitest suites above at `03957ec0` | Pass: 75/75 tests; three assets total 3,826 bytes (Git LF) and 3,882 bytes (Windows CRLF). Existing assertions do not catch residual F1. |
| Corrected strict Sphinx and compilation | `python -m sphinx -q -b html docs docs/_build/html -W --keep-going -E`, `npm run compile`, `node packages/core/build.js --minify` at `03957ec0` using unchanged dependency manifests and the prior clean install | Pass. |
| Corrected six VSIX archives | Same six-package recipe and ZIP inspection from clean `03957ec0` | Pass: metadata, README and entry point verified; four Core rule assets byte-identical to checkout, with 3,882 bytes for the revised three. |
| Final focused suites and docs | Same six focused Vitest suites and strict Sphinx command above at `03f8672e`; `git diff --check` | Pass: 75/75 tests and no Sphinx warnings. |
| Final compilation and six VSIX archives | `npm run compile`, Core minified bundle, and the same six-package recipe and ZIP inspection from clean `03f8672e`; dependency manifests unchanged | Pass: all six archives have the expected metadata, README and entry point. Four packaged Core rules match checkout byte for byte. The revised three have exact `applyTo: "**"` frontmatter and total 3,908 bytes (3,852 Git LF bytes, 58.5% below the 9,277-byte Git LF baseline). Both F1 clauses are present in the packaged kernel. |

When `Quality@Crew1` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/streamline-actor-instructions`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test. For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | — | — |

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After `Quality@Crew1` records `proceed`, `Quality@Crew1` presents the observable outcome directly to the User, and in that same step opens the Contract in the User's editor. The User executes the validation procedures and communicates the decision directly to `Quality@Crew1`, who records it here. If the User accepts, `Quality@Crew1` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew1` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| Direct User decision on the presented K90 outcome at `b2c9f2f7`: three separate instruction files, 3,908 packaged bytes, and verified rule preservation | User selected `accepted` and provided no observations. No live provisioning journey or live Actor behavior is recorded as verified. | 2026-12-08 |

**Decision:** accepted

## Closure

**Status:** complete

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `streamline-actor-instructions`, and integrates `feature/streamline-actor-instructions`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/streamline-actor-instructions` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew1` to merge `development` into `feature/streamline-actor-instructions`, re-run affected tests, and perform a `Quality@Crew1` delta-check, then squash-merge `feature/streamline-actor-instructions` into `development`.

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

**Final outcome:** The three Core actor instruction files (`kernel`, `memory`, `authoring`) keep their names and `applyTo: "**"` frontmatter and shrink from 9,414 to 3,908 packaged bytes, preserving all safeguards (F1-F3) and the exact `jarvis_sendMessage` / `jarvis_receiveMessage` names. Squash-integrated into `development` at `dd8a635e`; not released.
