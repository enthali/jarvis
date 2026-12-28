# Change Contract: tool-search-guidance-for-deferred-tools

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-23<br>
**Assigned crew:** Crew2<br>
**Branch:** feature/tool-search-guidance-for-deferred-tools<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-23T14:01Z | Project Manager | Architect@Crew2 | User approved `Intent & Release` (`checked @ 67a5d16b`) at `2026-12-23T14:01Z`, `Operation Mode: autonomous`. Next: `Architecture & Specification` (then `Design Review`, `Infrastructure Impact`, `Implementation`, `User Documentation`, `Acceptance Testing`, Quality review). |
| 2026-12-23T15:20Z | Architect | Developer@Crew2 | Architecture & Specification `done @ 3b6169df`; autonomous. New `US/REQ/SPEC_MOD_TOOLSEARCH` (`approved`). Next: Design Review. Keep the kernel bullet about 150 bytes (3 instruction files 4,612 bytes, cap 5,000). |
| 2026-12-23T15:06Z | Developer@Crew2 | Architect@Crew2 | Design Review `done @ bb71275b`: two simpler alternatives recorded (kernel-only rule; edit existing line 45 in `jarvis-pim-mail/SKILL.md` in place). Confirmed current sizes: kernel 1,654 + memory 1,943 + authoring 1,015 = 4,612 bytes (388 bytes spare under the 5,000-byte cap). Next: Architect decides each; then Admin Infrastructure Impact. |
| 2026-12-23T15:30Z | Architect | Admin@Crew2 | Design Review checked: kernel-only rejected, in-place PIM sentence accepted. Next: Infrastructure Impact. |
| 2026-12-23T15:15Z | Admin@Crew2 | Developer@Crew2 | Infrastructure Impact `done @ a3543c3c`: verdict `none` (empty infra diff, three existing tracked assets, no manifest or packaging change); baseline lint, compile, 8 suites (95 tests) pass. Next: Implementation. Pins: `pim-mail-skill-requirements` AC-9 requires literal `tool search` and `before you report it as missing` in the Tool Reference, so keep both or update the pin; kernel bullet stays under `## 2. Messaging` (`actorAgent.test.ts`); byte cap 5,000, now 4,612 (check `Buffer.byteLength`). |
| 2026-12-23T15:10Z | Developer@Crew2 | Technical Writer@Crew2 | Implementation `done @ 79bf7c3c`: added `tool_search_tool` lookup guidance to kernel (`## 2. Messaging`, total 4,733/5,000 bytes), `jarvis-pim-mail/SKILL.md` (in-place edit preserving AC-9 literals), and `jarvis-kanban.board/SKILL.md` (`## Tools`); added pins in the 3 existing test files; set `US/REQ/SPEC_MOD_TOOLSEARCH` `implemented`. Next: User Documentation, then Acceptance Testing. |
| 2026-12-23T14:12Z | Technical Writer@Crew2 | Tester@Crew2 | User Documentation recorded `n/a` (bundled instruction/skill wording only; grep sweep across `docs/user guides/`, `docs/userdocs/`, `packages/*/README.md`, and `README.md` confirmed 0 affected user-facing descriptions and `DOC_CORE`/`DOC_GETTING_STARTED`/`DOC_PIM`/`DOC_KANBAN` unchanged). Next: Acceptance Testing. |
| 2026-12-23T14:17Z | Tester@Crew2 | Quality@Crew2 | Acceptance Testing `done @ 8fa1383b`: verified all 3 bundled assets match `US/REQ/SPEC_MOD_TOOLSEARCH`, tightened `actorAgent.test.ts` to pin exactly one `tool_search_tool`/`jarvis_*` bullet under `## 2. Messaging` before `unavailable`, confirmed UTF-8 byte count 4,733/5,000, and passed lint (0 warnings), build (exit 0), and full Vitest (132/132 files, 2195 passed, 3 skipped). Next: Quality review. |
| 2026-12-23T14:20Z | Quality@Crew2 | Architect@Crew2 | Round 1: reopen Architecture & Specification to align the new story with the guidance-only observable outcome and correct two evidence counts. No runtime change requested. |
| 2026-12-23T15:40Z | Architect | Quality@Crew2 | Round 1 answered: Architecture & Specification `done @ 20028ee6`. F1 story ACs reworded to the guidance Actors receive; F2 Impact count 38 and byte baseline wording fixed. Spec-only; no Developer or Tester change. |
| 2026-12-23T14:23Z | Quality@Crew2 | Project Manager | Round 2: proceed to Integration & Closure. F1 and F2 resolved; the approval covers bundled guidance, not live model behavior. |
| 2026-12-23T14:25Z | Project Manager | — | `Integration & Closure` complete: squash-merged `feature/tool-search-guidance-for-deferred-tools` (`195f34d9`) into `development` (`99a43a8c`, branch retained), generated `.syspilot/stats/tool-search-guidance-for-deferred-tools-stat.md`, pushed `development`, detached `Crew2` onto `development`, and released `development` and `Crew2`. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew2` | — | released |
| `development` | — | released |

## Intent

**User story:** As a user waking or resuming Jarvis Actors, I want Actors to search for unloaded `jarvis_*` tools via `tool_search_tool` instead of assuming they are missing so mail and other Jarvis workflows do not stall on deferred tool discovery.<br>
**Scope:** Concise `tool_search_tool` lookup guidance in `packages/pim/skills/jarvis-pim-mail/SKILL.md`, `packages/core/assets/instructions/jarvis-actor.kernel.instructions.md`, and `packages/kanban/assets/skills/jarvis-kanban.board/SKILL.md`.<br>
**Observable outcome:** All three bundled guidance files instruct Actors to run `tool_search_tool` when a required Jarvis tool is not currently loaded before reporting it unavailable.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 67a5d16b |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ b16ea4ea |
| **Design Review** | Developer | Before implementing, at most three simpler alternatives (criterion: simplicity) are recorded in `### Design Review`, each with what it drops, or "none"; Architect decides each. | Architect | checked @ d54c0c26 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ b16ea4ea |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ b16ea4ea |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | n/a (bundled instruction/skill wording only; no user-facing guide, README, or DOC_* Need affected) |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ b16ea4ea |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 99a43a8c |

## Records

### Impact

Impact query: `get_need_links.py <id> --flat --depth 1 --direction both` on a fresh build for `REQ_MOD_ACTORRULES`, `SPEC_MOD_ACTORRULES`, `REQ_PIM_MAILSKILL`, `SPEC_PIM_MAILSKILL`, `REQ_KAN_SKILLCONTENT`, `SPEC_KAN_SKILLCONTENT`; union of 38 IDs, all dispositioned below.

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `US_MOD_TOOLSEARCH`, `REQ_MOD_TOOLSEARCH`, `SPEC_MOD_TOOLSEARCH` | new, `approved` | One story, requirement and spec own the identical wording in the three assets; the existing asset Needs keep their scope | 3b6169df |
| `REQ_MOD_ACTORRULES`, `SPEC_MOD_ACTORRULES`, `US_MOD_ACTORRULES`, `REQ_MOD_ACTORRULES_MIGRATE` | unchanged | Delivery, naming and the 5,000-byte limit hold (baseline 4,612 bytes before this Change, bullet about 150 bytes); the new Needs link to them | 3b6169df |
| `REQ_PIM_MAILSKILL`, `SPEC_PIM_MAILSKILL`, `REQ_KAN_SKILLCONTENT`, `SPEC_KAN_SKILLCONTENT` | unchanged | Section lists stay; the sentence sits inside an existing section | 3b6169df |
| `REQ_ACTOR_MEMORYLEARNING`, `SPEC_ACTOR_MEMORYLEARNING`, `REQ_ACTOR_SKILLS`, `SPEC_ACTOR_SKILLS` | unchanged | They govern the memory file; kernel only gains a bullet | 3b6169df |
| `REQ_MOD_CORE`, `SPEC_MOD_CORE_PKG`, `SPEC_MOD_PIM_PKG`, `REQ_MOD_SKILL_PROVISION`, `SPEC_MOD_SKILL_PROVISION`, `REQ_MOD_SKILL_OPTOUT`, `REQ_RES_INSTRUCTIONS`, `SPEC_RES_INSTRUCTIONS` | unchanged | Delivery mechanism, opt-out and the resources file are not touched | 3b6169df |
| `US_PIM_MAILATTACHMENT`, `US_PIM_MAILDISCOVER`, `US_PIM_MAILREAD`, `US_PIM_MAILWRITE`, `REQ_PIM_MAILDISCOVER`, `REQ_PIM_MAILTOOL`, `SPEC_PIM_MAILATTACHMENT`, `SPEC_PIM_MAILDISCOVER`, `SPEC_PIM_MAILTOOL` | unchanged | Tool behaviour is untouched | 3b6169df |
| `REQ_KAN_SCHEMA`, `SPEC_KAN_SCHEMA`, `US_KAN_SKILL` | unchanged | Board schema and skill story are untouched | 3b6169df |
| `DOC_CORE`, `DOC_GETTING_STARTED`, `DOC_PIM`, `DOC_KANBAN` | unchanged | Guides do not describe the instruction wording; Technical Writer confirms in User Documentation | 3b6169df |
| Kernel instruction, `jarvis-pim-mail` skill, `jarvis-kanban.board` skill | to implement | One bullet or sentence each | n/a |
| `src/tests/actorAgent.test.ts` byte cap and kernel pins | check | The cap stays; add pins for the new wording in the same file or the skill tests | n/a |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| New Need triple instead of editing three existing specs | The same wording spans three modules; one owner avoids drift and keeps the older Needs `implemented` | 3b6169df |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| Rule is repeated in kernel and both skills | Skills are provisioned and opted out independently and may be read without the kernel | 3b6169df |
| Kernel bullet goes under `## 2. Messaging` | Messaging is the first jarvis tool use; no new heading, existing heading pins hold | 3b6169df |
| Wording is one short sentence naming `jarvis_*` and `tool_search_tool` | Fits the byte cap with 388 bytes spare | 3b6169df |

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| State the lookup rule only in `jarvis-actor.kernel.instructions.md` (`applyTo: "**"`) and leave both `SKILL.md` files unchanged | Standalone skill coverage when a skill is read without the kernel instruction or when the kernel is opted out, and the reminder right next to the mail/Kanban tool tables | rejected | The Intent names all three files, and skills are provisioned and opted out independently of the kernel. Developer rationale: Single source of truth with zero cross-module repetition; `applyTo: "**"` already reaches every workspace chat | n/a |
| In `jarvis-pim-mail/SKILL.md`, update the existing deferred-tool sentence under `## Tool Reference` in place to name `tool_search_tool` instead of adding a second sentence | Nothing functional (avoids duplicating the rule inside the same section) | accepted | Same one-sentence outcome without a duplicate; the existing sentence is edited in place and still satisfies `SPEC_MOD_TOOLSEARCH` AC-2/AC-3. Developer rationale: Line 45 already says `jarvis_pim_mail` may be deferred and to fetch it through tool search before reporting it missing | n/a |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| `.github`, `.gitignore`, `scripts`, `test-environments`, `.vscode`, `docs/conf.py`, `docs/requirements.txt`, `packages/*/package.json` | none | `git diff 259ddeaf HEAD --stat` over these paths and `packages` is empty (specs and Contract only). The Change edits three existing tracked text assets and adds no path, package, manifest entry, setting, command or build step; `git check-ignore -v` exits 1 for the pim and kanban `SKILL.md` (tracked, not ignored). | 460c4880 |
| Kernel instruction and bundled skills | none (packaging) | The three files already ship (`packages/core/assets/instructions`, `packages/pim/skills`, `packages/kanban/assets/skills`); a wording edit changes no provisioning list. The ignored `.github/instructions/` and `.github/skills/` copies are regenerated by `jarvis-core`, so edit only the tracked sources. | 460c4880 |
| Core byte cap | watch (Developer) | `{kernel,memory,authoring}` are 1,654 + 1,943 + 1,015 = 4,612 bytes; the cap in `actorAgent.test.ts` is 5,000, leaving 388 bytes. Check `Buffer.byteLength`, not character count, after the edit. | 460c4880 |
| Tests pinned on the sentences | change (Developer, for the handoff) | `pim-mail-skill-requirements.test.ts` AC-9 requires `/tool search/` (with a space) and `before you report it as missing` in the Tool Reference; an in-place edit that names only `tool_search_tool` fails it, so keep both literals or update the pin. `actorAgent.test.ts` pins `## 2. Messaging` and forbids an `Identity` heading, so the kernel bullet stays under Messaging. `kanban-skill-ownername-guard`, `kanban-cleanup`, `actor-autoprovision-default` and `worktree-asset-provisioning-journey` pass unchanged on the baseline. New pins for the three wordings (SPEC_MOD_TOOLSEARCH AC-1..AC-3) belong in the existing suites. | 460c4880 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Admin | `git diff 259ddeaf HEAD --stat -- .github .gitignore scripts test-environments .vscode docs/conf.py docs/requirements.txt packages`; `git check-ignore -v` on the pim and kanban `SKILL.md` | Empty diff; check-ignore exit 1 (tracked, not ignored) | 460c4880 |
| Admin | `npm run lint`; `npm run compile:packages`; `npx vitest run` on `actorAgent`, `actor-autoprovision-default`, `worktree-asset-provisioning-journey`, `pim-mail-skill-requirements`, `kanban-skill-ownername-guard`, `kanban-cleanup`, `manifest-invariant`, `ahp-interface-surface` (baseline before Implementation) | lint and compile exit 0; 8 files, 95 tests pass | 460c4880 |
| Admin | `python scripts/check_contract_needs.py --contract docs/changes/tool-search-guidance-for-deferred-tools.md --base 259ddeaf` | Exit 1 only on AC-3 (`approved` Needs before Implementation), expected and not infrastructure | 460c4880 |
| Developer | UTF-8 byte count (4,733/5,000), `npx vitest run` on 6 affected suites (87 passed), `npm run lint`, strict Sphinx, `check_contract_needs.py` | all pass; Needs gate exit 0 | 79bf7c3c |
| Technical Writer | Grep sweep of `docs/user guides/`, `docs/userdocs/`, `packages/*/README.md`, and `README.md` for `tool_search_tool`, `tool search`, `deferred`, `jarvis-actor.kernel`, `jarvis-pim-mail`, `jarvis-kanban.board`, `REQ_MOD_TOOLSEARCH` | 0 user-facing doc references to deferred tool lookup or duplicated instruction/skill wording; `DOC_CORE`, `DOC_GETTING_STARTED`, `DOC_PIM`, `DOC_KANBAN` unchanged; `User Documentation` set to reasoned `n/a` | 282cb3a8 |
| Tester | Tightened `src/tests/actorAgent.test.ts` (single bullet naming `jarvis_*` and `tool_search_tool` under `## 2. Messaging`, `tool_search_tool` before `unavailable`, single occurrence in kernel); measured UTF-8 byte lengths of `{kernel,memory,authoring}`; ran `npm run lint && npm run build && npx vitest run src/tests --testTimeout=60000` | Bytes: 1,775 + 1,943 + 1,015 = 4,733/5,000; lint 0 errors/0 warnings; build exit 0; Vitest 132/132 files, 2195 passed, 3 skipped (95.70s). | 8fa1383b |
| Quality@Crew2 | Fresh strict Sphinx; replayed six declared depth-one Impact queries; MECE `same-document` and Trace `both`, depth 1, for dispositioned Needs; committed Needs gate and focused Actor/PIM/Kanban asset suites | Sphinx and Needs gate passed; 38 query results, all dispositioned; no structural findings (the four documentation Needs had no same-document peers); 35 tests passed. Confirmed 4,733 bytes for the three scoped files. Asset checks verify the guidance, not live model behavior. | 31ca94e8 |
| Quality@Crew2 | `python scripts/check_contract_needs.py --contract docs/changes/tool-search-guidance-for-deferred-tools.md --base development`; `git diff --exit-code 8fa1383b b16ea4ea -- packages src .github`; semantic review of revised story and spec | Passed. The revision changes wording only, not graph links, bundled assets or tests. The previous impact, focused and full-suite evidence still applies. | b16ea4ea |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 — F1 | major | Architecture & Specification | Architect | `resolved @ 20028ee6`: Story AC-1/AC-2 now describe the bundled guidance rather than asserting Actor compliance. Fewer stalled workflows remains the intended benefit, not a measured runtime result. | 31ca94e8 |
| 1 — F2 | minor | Architecture & Specification | Architect | `resolved @ b16ea4ea`: The Impact count is 38, all dispositioned; the spec no longer reports the baseline as current. The measured total is 4,733 bytes under the 5,000-byte cap. | 31ca94e8 |
| 2 | — | Final approval | Quality@Crew2 | Proceed to Integration & Closure. The three bundled assets instruct Actors to search before reporting a tool unavailable. Live Actor compliance was not tested and is not part of this approval. | b16ea4ea |
