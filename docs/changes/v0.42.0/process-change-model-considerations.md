# Process Change Contract: process-change-model-considerations

**Status:** closed<br>
**Process owner:** Admin<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew1<br>
**Current blocker:** none<br>
**Created:** 2026-12-11<br>
**Operation Mode:** **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered. User-owned gates remain User-owned.

## Handover log

Format owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The handover goes to the next actor that follows from the logical flow of the Contract. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|--|--|--|--|--|
| 2026-12-11 | 17:13 | Project Manager | Admin@Crew1 | User approved the sharpened Intent (Intelligence Range + economy selection using multi-Contract actor token profiles + live Copilot rates + evaluation skill) and `Contract release` in autonomous mode (2026-12-11 17:12 CET). `Crew1` held via Resource Mutex; handing over for consultation, document/skill delivery, and post-edit checks. |
| 2026-12-11 | 19:00 | Admin@Crew1 | Quality@Crew1 | Delivered all 7 Process Change artifacts (`docs/model-considerations.md`, `Admin.md`, `Technical Writer.md`, `process-change.md`, `index.md`, `change.md`, and `.github/skills/jarvis.model-costs/`), resolved `Admin@` and `Project Manager@` consultation findings, confirmed `Technical Writer@Crew1` sign-off, and verified Sphinx (`-W`), `git diff --check`, `4/4` skill unit tests, live `model_costs.py` run, and `7` matching Vitest suites (`99/99`). Handing over for peer review. |
| 2026-12-11 | 19:00 | Quality@Crew1 | Admin@Crew1 | Post-edit checks pass; live role coverage, cost-estimate semantics, and the future binding workflow remain open. User Validation was not run. |
| 2026-12-11 | 19:04 | Admin@Crew1 | Quality@Crew1 | Resolved Quality's F1–F3: documented PM's unversioned `.github/agents/*.agent.md` operational step after `User Validation` (no applicability widening), surfaced missing canonical roles and required `--alias` resolution plus separated `Subagents` benchmark/rate rationale from measured profiles, aligned `--bucket-mode normalized` vs `recorded` sensitivity guidance, and verified `5/5` skill tests, live default + aliased runs, `git diff --check`, Sphinx (`-W`), and `7` Vitest suites (`99/99`). Handing over for re-review. |
| 2026-12-11 | 19:05 | Quality@Crew1 | User | Independently verified F1-F3 and the post-edit checks; recorded `proceed`. User Validation is next. |
| 2026-12-11 | 19:40 | Quality@Crew1 | Project Manager@ | Recorded the User's acceptance of the model selection process; its usefulness remains to be seen in practice. Handed over for integration and closure. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved the sharpened Intent (intelligence range + economy rule + evaluation skill) and `Contract release` directly in chat on 2026-12-11 at 17:12 CET.

**Goal and value:** Align actor-model governance with Jarvis's actual ownership, focus `docs/model-considerations.md` on durable decision criteria rather than rotting price tables, and base model economy comparisons on observed multi-Contract actor token profiles:
1. **Transfer ownership to Admin:** Move ownership of `docs/model-considerations.md` from `Technical Writer` to `Admin`, because `Admin` owns agent configuration (`.github/agents/*.agent.md`) and shared process/tool documents.
2. **Refocus `docs/model-considerations.md` on Intelligence Range + Economy Rule + Current Mapping:**
   - **Role requirements:** State per actor the required **Intelligence Range** (soft floor/band) and any hard non-monetary constraints (e.g., interactive latency for Project Manager, concrete review style / vendor-diversity consideration for Quality, reliable handoff/tool-protocol adherence for Developer/Tester).
   - **Economy rule:** Among active models meeting a role's Intelligence Range and constraints, pick the **lowest-cost model evaluated against the actor's average token profile across multiple Contracts** (uncached input, cache read, cache write, output from `.syspilot/stats/`, combined with live Copilot credit rates from VS Code's `state.vscdb` — including 0 cache-write cost where a vendor does not charge for cache writes).
   - **Current mapping & Process Change workflow:** Keep the current User-agreed starting-model mapping (2026-12-11: Research `Gemini 4 Neon`, Architect `Gemini 4 Neon`, Admin `Gemini 4 Hydrogen`, Technical Writer `Gemini 4 Hydrogen`, Project Manager `Claude Sonnet 5.5`, Quality `GPT-6.2 Sol` with User-accepted OpenAI overlap, Developer `GPT-6.1 Terra`, Tester `GPT-6.1 Terra`, Subagents `Claude Haiku 5.5`; remove the `Release` row since `Admin@CrewN` runs releases) and remove the static Copilot pricing table, worked illustrative example, and ad-hoc monthly Technical Writer refresh / Setup heartbeat procedure. Route future model-mapping changes through `Process Change`, reading live costs and historical actor profiles on demand and agreeing the updated assignment with the User before `Admin` updates `.github/agents/*.agent.md`.
3. **Add a model-cost evaluation skill (`.github/skills/jarvis.model-costs/`):** Provide a concise skill (and script) that aggregates per-role average token profiles across `.syspilot/stats/*.md`, reads live Copilot credit rates read-only from VS Code's `state.vscdb` (`chat.cachedLanguageModels.v2`), and outputs a per-role cost comparison across active models (e.g., showing relative cost differences like Neon vs. Sonnet on each role's actual token mix). Keep the script self-contained and tested within `.github/skills/jarvis.model-costs/`.
4. **Peer-align role cards and Process Change applicability:** Update `docs/Jarvis Actors/Admin.md`, `docs/Jarvis Actors/Technical Writer.md`, `docs/Jarvis Contracts/process-change.md`, `docs/Jarvis Contracts/index.md`, and `docs/Jarvis Contracts/change.md` so `docs/model-considerations.md` is explicitly covered by Process Change applicability and ownership is stated consistently without contradiction.

**Scope:** Process-document-only changes (no product source code, product specifications/Needs, product `src/tests/`, packaging/CI workflows, or user-facing product documentation):
- `docs/model-considerations.md`
- `docs/Jarvis Actors/Admin.md`
- `docs/Jarvis Actors/Technical Writer.md`
- `docs/Jarvis Contracts/process-change.md`
- `docs/Jarvis Contracts/index.md`
- `docs/Jarvis Contracts/change.md`
- `.github/skills/jarvis.model-costs/` (`SKILL.md` and self-contained evaluation script + tests)

**Observable outcome:** `docs/model-considerations.md` is owned by `Admin`, contains no static price table, defines per-actor Intelligence Ranges, constraints, economy selection on multi-Contract actor token profiles, the 2026-12-11 User-agreed mapping, and the Process Change update flow; `.github/skills/jarvis.model-costs/` runs cleanly against `.syspilot/stats/` and live `state.vscdb` (with passing skill unit tests); `Admin.md`, `Technical Writer.md`, `process-change.md`, `index.md`, and `change.md` agree without contradiction; affected process owners (`Admin@`, `Project Manager@`) and described actors (`Admin@`, `Technical Writer@Crew1`) are consulted; strict Sphinx build passes with 0 warnings; matching `src/tests/` assertions (if any) pass; and Quality records `proceed`.

## Artifacts, Ownership And Process Gates

**Ownership:** This table states each included artifact or gate owner once; section headings name no artifact owner.<br>
**Scope change:** If intent widens after a row is terminal, return intent to `draft` for renewed approval; each affected owner reopens its row or records why its evidence remains applicable.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, scope, and observable outcome approved (User 2026-12-11 17:12 CET) | approved |
| Contract release | yes | User | Explicit authorization to start artifact work in autonomous mode (User 2026-12-11 17:12 CET) | approved |
| Version control | yes | Project Manager | Local branch `feature/process-change-model-considerations` squash-integrated into `development` as `7f813afb` | merged |
| Changed process documents | yes | Admin | Included documents, rationale, applicable checks (including `src/tests/` sweep on touched process documents), and affected process-owner and described-actor consultations are linked | complete |
| Quality review | yes | Quality | `proceed` at `3be1503b`: F1-F3 verified; strict docs, five skill tests and 99 matching repository tests pass. | proceed |
| User validation | yes | User | User accepted the model selection process in chat (2026-12-11 19:40 CET); practical experience remains to be gathered. | accepted |
| Closure | yes | Project Manager | Closure checklist satisfied | closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `process-change-model-considerations` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared closure/re-integration phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks. Process Change uses no host test environments.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew1` | `Project Manager@` | Acquired for `process-change-model-considerations`. Authorizes dispatch writes in `Crew1` and all `Current responsibility` writes on `feature/process-change-model-considerations` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew1` is verified clean (`git -C Crew1 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `process-change-model-considerations`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew1` clean-tree + detach verification onto `development` before releasing `development` and `Crew1` as specified in `Closure`. |

## Version Control

**Status:** merged<br>
**Integration target:** `development`<br>
**Working branch:** `feature/process-change-model-considerations`<br>
**Integration evidence:** `7f813afb` (squash, Fast Path)

## Changed Process Documents

**Status:** complete

| Document | Change and rationale | Consultations | Check and evidence |
|---|---|---|---|
| `docs/model-considerations.md` | Transferred ownership from `Technical Writer` to `Admin`; replaced the static 2026-11-20 Copilot credit table, worked illustrative example, `Release` actor row, monthly Technical Writer refresh, and Setup heartbeat adoption section with durable Selection Rules (per-role **Intelligence Range**, hard non-monetary role constraints, and the **Economy rule** comparing active models against multi-Contract `.syspilot/stats/` token profiles and live `state.vscdb` Copilot Credit rates including `--bucket-mode normalized` vs `recorded` assumptions and rank-sensitivity tie handling), the 2026-12-11 User-agreed Role Requirements and Current Mapping table (separating unmeasured `Subagents` benchmark/rate rationale from per-Contract profiles), and the on-demand `Process Change` update flow requiring full 8-role coverage via `--alias` plus PM's post-`User Validation` unversioned operational step for `.github/agents/*.agent.md`. | `Admin@` (confirmed 2026-12-11 17:42 CET), `Project Manager@` (confirmed 2026-12-11 17:41 CET; F1 operational-step ruling 2026-12-11 18:02 CET), `Technical Writer@Crew1` (confirmed 2026-12-11 18:59 CET, no findings) | Strict Sphinx HTML build (`python -m sphinx -b html docs docs/_build/html -W --keep-going -E`: 0 warnings, 106 files); `git check-ignore -v` empty; `git diff --check development` clean; `src/tests/` sweep (`0` product tests reference `model-considerations.md`). |
| `docs/Jarvis Actors/Admin.md` | Added `docs/model-considerations.md` ownership and `Process Change` maintenance via `.github/skills/jarvis.model-costs/` to `Admin`'s role card while keeping `.github/agents/*.agent.md` `model:` updates as an unversioned operational step after `User Validation`. | `Admin@` (described actor & process owner: confirmed 2026-12-11 17:42 CET, no findings), `Project Manager@` (confirmed 2026-12-11 17:41 CET), `Technical Writer@Crew1` (confirmed 2026-12-11 18:59 CET, no findings) | Strict Sphinx HTML build (0 warnings); `src/tests/` sweep (`npx vitest run src/tests/tool-reference-namespace.test.ts src/tests/docs-workflow.test.ts src/tests/legacy-change-generator-retired.test.ts src/tests/actor-autoprovision-default.test.ts src/tests/worktree-asset-provisioning.test.ts src/tests/worktree-asset-provisioning-journey.test.ts src/tests/actorAgent.test.ts`: 7 files / 99 tests passed). |
| `docs/Jarvis Actors/Technical Writer.md` | Removed the `docs/model-considerations.md` ownership and monthly refresh paragraph so `Technical Writer` owns exclusively user-facing product documentation (`README.md`, `CHANGELOG.md`, `packages/*/README.md`, `packages/*/CHANGELOG.md`, `docs/user-manual/`). | `Technical Writer@Crew1` (described actor & former owner: confirmed 2026-12-11 18:59 CET, no findings), `Admin@` (confirmed 2026-12-11 17:42 CET, no findings) | Strict Sphinx HTML build (0 warnings); `src/tests/` sweep (`0` product tests assert `Technical Writer.md` owns `model-considerations.md`). |
| `docs/Jarvis Contracts/process-change.md` | Added `docs/model-considerations.md` to the opening applicability sentence, `Process Definition` `Applicability:` bullet, and `Canonical Template` `Scope:` prompt so model-governance updates unambiguously qualify for `Process Change`. | `Project Manager@` (process owner: confirmed 2026-12-11 17:41 CET, no findings), `Admin@` (confirmed 2026-12-11 17:42 CET, no findings) | Strict Sphinx HTML build (0 warnings); `src/tests/` sweep (`legacy-change-generator-retired.test.ts` + 6 companion suites: 99/99 passed). |
| `docs/Jarvis Contracts/index.md` | Added `docs/model-considerations.md` to both `Process Change` applicability descriptions (Contract-types table and Choosing-the-Right-Contract bullets) to stay aligned with `process-change.md`. | `Project Manager@` (process owner: confirmed 2026-12-11 17:41 CET, no findings), `Admin@` (confirmed 2026-12-11 17:42 CET, no findings) | Strict Sphinx HTML build (0 warnings); `src/tests/` sweep (99/99 passed). |
| `docs/Jarvis Contracts/change.md` | Added `docs/model-considerations.md` to the process-document-only path enumeration in line 3 so `change.md` does not contradict `process-change.md` and `index.md` on `docs/model-considerations.md`-only edits. | `Project Manager@` (process owner & Intent owner: directed and approved in-scope peer alignment 2026-12-11 17:41 CET), `Admin@` (process owner: requested same peer alignment 2026-12-11 17:42 CET) | Strict Sphinx HTML build (0 warnings); `src/tests/` sweep (`legacy-change-generator-retired.test.ts` + 6 companion suites: 99/99 passed). |
| `.github/skills/jarvis.model-costs/` | Added `SKILL.md`, `scripts/model_costs.py`, and `scripts/test_model_costs.py` to aggregate per-role multi-Contract average token profiles across `.syspilot/stats/*-stat.md` (with worktree `--git-common-dir` resolution, `--alias` support, and explicit `missing_roles` reporting), read live Copilot Credit rates read-only from VS Code's `state.vscdb` (`chat.cachedLanguageModels.v2`), handle cross-vendor `cacheWriteCost == 0` vs `cacheWriteCost > 0` prompt billing symmetrically (`normalized` default + `recorded` sensitivity mode), and output per-role model cost comparisons without fabricating API prices. | `Admin@` (process owner: confirmed 2026-12-11 17:42 CET), `Project Manager@` (confirmed 2026-12-11 17:41 CET; F2/F3 alignment confirmed 2026-12-11 18:02 CET) | `python -m unittest discover -s .github/skills/jarvis.model-costs/scripts -p "test_*.py" -v` (5/5 passed, including 96% positive `cacheWriteCost` split sensitivity and `missing_roles` checks); live default + `--alias "(unnamed 535818df)=Project Manager"` runs (50 stat files, 19 active Copilot models, exit 0); `git check-ignore -v` empty; `src/tests/tool-reference-namespace.test.ts` & `worktree-asset-provisioning*.test.ts` passed. |

## Quality Review

**Status:** proceed<br>
**Current judgment:** `proceed` at `3be1503b` (branch base `08677d2f`). F1-F3 are resolved: the versioned decision and post-validation operational update are distinct, missing role coverage is explicit and recoverable on the live inputs, and the two pricing modes and their decision limits are documented and tested. The approved starting mapping and actual bindings were not changed in the reviewed revision.

### Applied Review Methods

| Method | Affected document and kind | Selected peer set | Evidence | Findings | Limits |
|---|---|---|---|---|---|
| Manual same-kind comparison and trace: overlap, contradiction, coverage, responsibility boundaries | Role cards and governing process documents | `Admin.md`, `Technical Writer.md`, `model-considerations.md`; `Jarvis Contracts/{process-change,change,index}.md` | Compared ownership, applicability and User approval sequence. Confirmed no tracked agent-file entries and the ignore rule matches the runtime agent files. | F1 closed: the versioned mapping uses Process Change; applying local bindings is an Admin operational step after User Validation, recorded at closure or in a follow-up. Applicability lists are unchanged in the remediation. | Reviewer-enumerated peers, not script-discovered; unlisted peers unexamined; reading-based judgment may differ between readers; any clean result covers listed peers only. |
| Manual same-kind comparison and trace: data producer to evaluator to decision | Model governance and process skills | `model-considerations.md`; `.github/skills/jarvis.model-costs/{SKILL.md,scripts/model_costs.py,scripts/test_model_costs.py}`; `.github/skills/syspilot.contract-statistics/scripts/contract_stats.py` as usage producer | Compared the documented invocation, producer format, role coverage, token buckets, rank calculation and starting-mapping evidence. | F2 closed: the workflow requires a coverage check and a confirmed alias where needed; it separates the unmeasured Subagents rationale. F3 closed: normalized bills all non-cached tokens at the candidate's write rate when positive; recorded prices separate buckets. The workflow compares modes when candidates are close and does not claim a strict winner if ranks reverse. | Same manual limits. Need-level MECE/Trace not applicable: no product Needs or their links changed. |
| Automated supporting checks | Post-edit process documents and skill | Not applicable: command scope | At `3be1503b`, `full` for selected commands: strict Sphinx (`-W --keep-going -E`), `git diff --check 08677d2f..3be1503b`, all 5 skill Python tests and 7 matching Vitest suites (99/99). `partial` for operational verification: live default, aliased and recorded runs read 50 stat files and 19 models. Default Markdown and JSON name Project Manager as missing; the confirmed alias clears the warning and produces eight comparisons in both modes. | The independent 96% cache-write fixture confirms recorded A/B = 97.3/98.9 and normalized A/B = 100.9/98.9; the reversal is explicitly addressed in the workflow. | Live rates and profiles are time-dependent; synthetic rates check arithmetic, not vendor bills. Full product suite, real binding changes and User Validation were `not run`. |

### Open Findings

Keep only current findings; resolve each through its artifact owner, and let Quality confirm the outcome. An unresolved finding keeps the judgment `blocked`.

| Artifact | Current issue | Required outcome |
|---|---|---|
| None | | |

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After Quality's `proceed` (`Open Findings` is `None`), `Quality@Crew1` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User reviews the outcome and communicates the decision directly to `Quality@Crew1`, who records it here; a review judgment or forwarded claim from another actor does not replace this decision. Once `accepted`, `Quality@Crew1` hands responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew1` transfers responsibility to the artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's handoff until the decision is recorded.

**Decision and evidence:** The User accepted the model selection process directly in chat on 2026-12-11 at 19:40 CET: "approved muss sich jetzt in der praxis mal zeigen". This accepts the documented process, not its effectiveness in practice. No model bindings were changed as part of this validation.

## Closure

**Status:** complete

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `process-change-model-considerations`, integrates `feature/process-change-model-considerations` via the Fast Path or Re-Integration Path (keeping `development` held while `Crew1` merges `development`, re-runs applicable checks, and `Quality@Crew1` performs a delta-check when `development` advanced with overlapping changes), runs `syspilot.contract-statistics`, completes the checklist below, sets header Status `closed` and Closure Status `complete`, and commits that closed Contract state on `development` while still holding `development`. Only after the closure commit exists on `development` does `Project Manager@` verify `git -C Crew1 status --short` is empty and `git -C Crew1 checkout --detach development` succeeds (keeping `Crew1` held and escalating if either check fails) before releasing `development` and `Crew1` (and triggering the two-stage crew Retro when more than one crew is active), so another Contract never touches `development` or `Crew1` before closure is committed and the crew worktree is clean.

- [x] Intent is approved and Contract release is approved.
- [x] Every included changed document has completion evidence.
- [x] Affected process-owner and described-actor consultations are recorded and addressed.
- [x] Quality recorded the peer sets, reading evidence, findings, and all four limits.
- [x] Quality's current judgment is `proceed` and Open Findings contains `None`.
- [x] The User accepted the observable outcome, or explicit User delegation is recorded in the artifact row.
- [x] Every included row is terminal and the current blocker is `none`.
- [x] The integration commit on `development` is recorded.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`, the final Contract state and owned artifacts are committed together on `development`, and `Crew1` is verified clean (`git status --short` empty) and detached onto `development` before `development` and `Crew1` are released.

**Final outcome:** Accepted by the User (2026-12-11, 19:40 CET); the process is to prove itself in practice. `docs/model-considerations.md` is owned by Admin with intelligence ranges and the economy rule, the `jarvis.model-costs` skill is added, and peer documents are aligned. Squash-integrated into `development` as `7f813afb`.
