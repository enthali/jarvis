# Change Contract: actor-memory-read-on-start-and-compaction

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Project Manager@<br>
**Current blocker:** none<br>
**Created:** 2026-12-31<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/actor-memory-read-on-start-and-compaction<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-31 | Project Manager | User | Contract drafted from the Syspilot request (`docs/changes/memory-read-channel-levers.md` in the Syspilot repository at `1d3afb2`, owned by Quality@Crew1). User chose approach A (generic refinement of managed line 2 plus aligned bundled memory instruction, direct references only). Release requested at `Intent & Release`. |
| 2026-12-31 | User | Project Manager | Intent & Release approved at `bb1dc6b` with Operation Mode `autonomous`. Crew1 lock acquired; feature branch created from `bb1dc6b` in Crew1. |
| 2026-12-31 | Project Manager | Architect@Crew1 | Architecture & Specification starts. Scope: direct references only, line 2 wording, aligned workspace memory instruction, idempotent update of existing Actors. |
| 2026-12-31 | Architect@Crew1 | Quality@Crew1 | Architecture & Specification `done @ b5ea9cd`: impact script run with python3.12 against Crew1 Needs data (strict HTML build, 620 Needs); 151 reported IDs recorded with dispositions in `### Impact`. Quality re-checks the Goal. |
| 2026-12-31 | Quality@Crew1 | Architect@Crew1 | Architecture & Specification `reopened`: the Oracle's impact script (`syspilot.impact-python`, from the Syspilot 0.15 copy under `/tmp/syspilot-0.15`) reports 153 IDs for the five seed Needs; `### Impact` dispositions only about five. Re-run the script, record a disposition for every reported ID, then hand back. Spec and line-2 text otherwise verified. |
| 2026-12-31 | Architect@Crew1 | Quality@Crew1 | Architecture & Specification `done @ 676f0f1`: impact script run with python3.12 on the five seed Needs (`REQ_ACTOR_WHOAMI`, `DES_ACTOR_WHOAMI`, `DES_ACTOR_SKILLS`, `DES_MOD_ACTORRULES`, `REQ_MOD_ACTORRULES`) against Crew1 Needs data; union 186 IDs, every ID has a disposition. Quality's 153 seed set is not known to me; please confirm the seeds and the count. |
| 2026-12-31 | Quality@Crew1 | Developer@Crew1 | Architecture & Specification `checked @ 676f0f1`: union 186 IDs, one disposition row per reported ID (checked by script output with `--ontology` and `--needs-dir`); strict build exit 0 on the spec commit; Contract-only changes since. Design Review is next. The earlier 153 count came from a run without the explicit paths and is superseded. |
| 2026-12-31 | Developer@Crew1 | Quality@Crew1 | Implementation `done @ b20c4b3`: line 2 (`actorAgent.ts`), bundled memory bullet, spec and requirement quotes aligned to the code wording; `actorAgent.test.ts` extended and `actor-memory-learning-requirements.test.ts` pinned bullet updated. Targeted tests 35/35, strict Sphinx build exit 0, eslint exit 0, instruction bundle 4,726 bytes. Quality checks Implementation. |
: union 186 IDs, one disposition row per reported ID (checked by script output with `--ontology` and `--needs-dir`); strict build exit 0 on the spec commit; Contract-only changes since. Design Review is next. The earlier 153 count came from a run without the explicit paths and is superseded. |
| 2026-12-31 | Developer@Crew1 | Architect@Crew1 | Design Review `done @ 60faeb2`: two alternatives recorded in `### Design Review` (accept/reject by Architect). Also found that `src/tests/actorAgent.test.ts` already exists and asserts the old line 2 (lines 52, 152–153); the Impact row saying it is missing is wrong. Architect checks Design Review. |
| 2026-12-31 | Quality@Crew1 | Technical Writer@Crew1 | Implementation `checked @ b20c4b3`: Oracle (1)–(4) verified: targeted `actorAgent.test.ts` and `actor-memory-learning-requirements.test.ts` 35/35 passed; spec and requirement quotes match `actorAgent.ts` line 155 wording; bundled bullet matches spec bullet; strict Sphinx build exit 0; eslint exit 0. Non-blocking: the untracked workspace copy `.github/instructions/jarvis-actor.memory.instructions.md` still has the old bullet (not tracked, not in the Impact table). User Documentation is next. |
| 2026-12-31 | Technical Writer@Crew1 | Quality@Crew1 | User Documentation `done @ fae39ac`: affected guides (`docs/user guides/core.md`, `docs/userdocs/doc_core.rst`, `packages/core/README.md`) re-checked, no wording change needed; the gitignored workspace copy is recorded as out of scope in `### Impact`. Strict Sphinx build at fae39ac is in Verification. Quality checks the Goal. |
| 2026-12-31 | Quality@Crew1 | Tester@Crew1 | User Documentation `checked @ fae39ac`: re-checked the Technical Writer's review at 91a6525. Searched `docs/` (outside `docs/changes/`) and `README.md` for the old line-2 and "linked graph" wording: only the new spec and requirement text remains; user guides contain none. Strict Sphinx build exit 0. Acceptance Testing is next. |
| 2026-12-31 | Tester@Crew1 | Quality@Crew1 | Acceptance Testing `done @ 25dd034`: targeted tests 35/35 re-run; full-suite gate `npx vitest run` gives 21 failures in 5 files (PIM mail discovery, coreApi worktree resolution, AHP worker stall, recorder build, entity-parity); the same 21 fail on base `bb1dc6b`, so they predate this Change. Walkthroughs (repeated Setup, learned content untouched, worktree absolute path, text consistency of the four wordings) found no gap. Quality checks the Goal. |
| 2026-12-31 | Quality@Crew1 | Project Manager@ | User Validation `checked @ 8e153bb`: User validated in a running workspace (Actor re-read after manual `/compact`, line 2 refined wording). Integration & Closure is next. |
| 2027-01-01 | Project Manager | User | Integration: squash-integrated into `development` as `13b2cf9` (feature tree verified identical) and pushed (`4eac054..13b2cf9`). Statistics skill `syspilot.contract-statistics` is not installed here; User chose to hold closure until it is installed. Crew1 lock is still held by Project Manager. |
| 2027-01-01 | Project Manager | User | Closed. The skill was already installed in the shared Actor skills folder (`.jarvis/actors/skills/syspilot.contract-statistics`, identical to v0.15.0); statistics written to `.syspilot/stats/actor-memory-read-on-start-and-compaction-stat.md` (ignored, 362 calls, 224.1 AIU). Crew1 lock released. |
| 2026-12-31 | Architect@Crew1 | Developer@Crew1 | Design Review `checked @ fa3fa41`: row 1 (drop the on-demand clause) rejected, it fixes the link-depth ambiguity; row 2 (line 2 only) rejected, Oracle (2) needs the bundled bound; row 3 (extend `src/tests/actorAgent.test.ts`) accepted. Impact row for the test file corrected to "exists". Implementation is next. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew1 | Project Manager | released at closure |
| `development` | Project Manager | not held (acquired only for integration and push) |

## Intent

**Intent:** Core's managed Actor agent-body line 2 says the Actor reads its
memory file "and the files it links", and the bundled workspace memory
instruction says "its linked graph". At start and after `/compact`, an Actor
should instead read `context.md` first and then only the files that
`context.md` references directly, opening deeper links on demand. This keeps
the automatic read bounded and predictable for the Syspilot memory-read
channel. Existing Actors must receive the new text without duplicate lines,
and an Actor must re-read changed file contents after a manual compaction.
Reason: Syspilot's Change requires a bounded startup and post-compaction read
(`docs/changes/memory-read-channel-levers.md` in the Syspilot repository);
the current wording is ambiguous about link depth and conflicts with it. The
general question of an Actor-specific install path for versioned instructions
(enthali/jarvis#70) stays out of this Change.<br>
**Oracle:** (1) `actorAgent.test.ts` proves that a newly created Actor and an
existing Actor both carry the refined line 2 exactly once, that repeated Setup
is idempotent, and that the Actor's learned memory content is untouched; (2) the
bundled `jarvis-actor.memory.instructions.md` states the same direct-reference
bound as line 2; (3) the specification and requirement texts that quote line 2
match the code; (4) a strict Sphinx docs build passes with 0 warnings; (5) the
User validates in a running workspace that an Actor, after a manual `/compact`,
re-reads a context file changed since the last read and shows the updated
content. The Syspilot pilot thresholds (startup 18/20, freshness 9/10 per
model) are measured by the Syspilot Tester and are not part of this Oracle.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Intent, Oracle, mode, and feature branch are recorded; User releases the Contract. | User | checked @ bb1dc6b |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 676f0f1 |
| **Design Review** | Developer | One round before `Implementation`: `### Design Review` records up to 3 simpler alternatives (or one row reading `"none"`), and Architect records accept/reject decisions with reasons. | Architect | checked @ fa3fa41 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | open |
| **Implementation** | Developer | Code/templates realize the specification; existing Actors update without duplicate lines. | Quality | checked @ b20c4b3 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ fae39ac |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 25dd034 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | checked @ 8e153bb |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | checked @ 13b2cf9 |

## Records

### Impact

Impact query: `python3.12 <syspilot>/.github/skills/syspilot.impact-python/scripts/get_need_links.py <seed> --direction both --depth 2 --flat --ontology "docs/Jarvis Ontology/ontology.toml" --needs-dir "$PWD/docs/_build/html/needs_id" --no-build` (run from the Crew1 checkout) for five seeds: `REQ_ACTOR_WHOAMI` (123 IDs), `DES_ACTOR_WHOAMI` (72), `DES_ACTOR_SKILLS` (12), `DES_MOD_ACTORRULES` (26), `REQ_MOD_ACTORRULES` (104); union 186 IDs, dispositions below. The script prints a deprecation warning for `[[needs.extra_links]]` in the ontology; the counts are unaffected. The `/tmp/syspilot-0.15` copy of the script is byte-identical to the Syspilot worktree copy. Quality reported 153 for the five seeds; the seed set Quality used is not recorded here, and this union differs. Data build: `cd docs && uv run --with-requirements requirements.txt sphinx-build -b html . _build/html -W --keep-going` (strict, exit 0, 620 `needs_id/*.json`).

#### Script output dispositions

| Need ID | Disposition | Rationale |
|---|---|---|
| `AC_ACTOR_CREATE_REFUSAL_JOURNEY` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `AC_ACTOR_IDENTITY_JOURNEY` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `AREA_ACTOR` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_ACTOR_ADDRESS` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_ACTOR_AGENT_DISCOVERY` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_ACTOR_CONTEXTMENU` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_ACTOR_CREATE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_ACTOR_CREATETOOL` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_ACTOR_FILES` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_ACTOR_INITPROMPT` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_ACTOR_MAIL` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_ACTOR_SCANNER` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_ACTOR_SCHEMA` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_ACTOR_TREE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_ACTOR_WHOAMI` | Changed | Quotes line 2 in step 5; updated. |
| `DES_ACTOR_WORKTREE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_AUT_HEARTBEAT_RESOLVER_REUSE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_AUT_JOBREG` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_AUT_LISTMODELS` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_CFG_MANIFEST` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_CFG_PATHRESOLVER` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_COM_BINDING` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_COM_OPEN` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_COM_STATE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_DEV_ACTIVATION` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_ENG_ACTORINDICATOR` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_ENG_ACTORLIST` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_ENG_API` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_ENG_REGISTER_TOOL` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_EXP_EXTENSION` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_KAN_ADD` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_KAN_ATOMICWRITE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_KAN_CREATE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_KAN_DELETE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_KAN_ENABLE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_KAN_FIELDS` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_KAN_FILTERVALUES` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_KAN_INPUTVALID` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_KAN_LIST` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_KAN_OPEN` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_KAN_RENDERER` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_KAN_SCHEMA` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_KAN_SCHEMAGUARD` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_KAN_UPDATE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_KAN_VERIFY` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_KAN_WRITEVALID` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_MSG_QUEUESTORE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DES_PIM_DEFAULTACTOR` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DOC_CORE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DOC_GETTING_STARTED` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `DOC_KANBAN` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ACTOR_ACTIVATION` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ACTOR_ADDRESS` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ACTOR_AGENT_DISCOVERY` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ACTOR_AUTOMATIONS` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ACTOR_BINDING` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ACTOR_CONTEXTACTIONS` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ACTOR_CREATE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ACTOR_CREATETOOL` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ACTOR_FILES_TREE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ACTOR_INITPROMPT` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ACTOR_MEMORYLEARNING` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ACTOR_RECENTFILES` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ACTOR_SCHEMA` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ACTOR_SESSIONRESET` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ACTOR_SKILLS` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ACTOR_TREE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ACTOR_WHOAMI` | Changed | Quotes line 2; AC-3 updated. |
| `REQ_ACTOR_WORKTREE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ACTOR_WORKTREECREATE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_AUT_HEARTBEATVIEW` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_AUT_JOBCONFIG` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_AUT_JOBREG` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_AUT_LISTJOBS_TOOL` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_AUT_LISTMODELS` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_AUT_PAUSE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_AUT_REGISTERJOB_VALIDATION` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_AUT_RUNJOB` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_AUT_SCHEDULER` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_AUT_STATUSBAR` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_CFG_FIXEDPATHS` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_CFG_FOLDERPATHS` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_CFG_GROUPS` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_CFG_HEARTBEATINTERVAL` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_CFG_HOOKCLEANUP` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_CFG_IGNOREAUTOMANAGE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_CFG_IGNOREBLOCK` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_CFG_IGNOREPATTERNS` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_CFG_SCANINTERVAL` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_CFG_TOGGLES` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_CFG_UPDATECHECK` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_COM_CAPABILITY` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_COM_NOTIFY` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_COM_OPEN` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_COM_STATE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ENG_ACTORLIST` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_ENG_TOOLREF` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_EXP_ACTIVITYBAR` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_EXP_HEARTBEAT_OPENFILE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_EXP_MESSAGE_OPENFILE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_EXP_REACTIVECACHE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_EXP_REMINDER_OPENFILE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_EXP_TREEVIEW` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_KAN_ADD` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_KAN_ATOMICWRITE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_KAN_CREATE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_KAN_DELETE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_KAN_FIELDS` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_KAN_FILTERVALUES` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_KAN_INPUTVALID` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_KAN_LIST` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_KAN_OPEN` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_KAN_RENDERER` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_KAN_SCHEMA` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_KAN_SCHEMAGUARD` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_KAN_TEXTFIELD` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_KAN_UPDATE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_KAN_VERIFY` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_KAN_WRITEVALID` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_MOD_ACTORRULES` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_MOD_SKILL_OPTOUT` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_MOD_SKILL_ORPHAN` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_MOD_SKILL_PROVISION` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_MSG_AUDITLOG` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_MSG_AUTODELIVER_CMDS` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_MSG_DELETE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_MSG_EDITORPLACEMENT` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_MSG_EXPLORER` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_MSG_LOGSETTING` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_MSG_QUEUE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_MSG_REMINDERS_TOOLS` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_MSG_REMINDERS_VIEW` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_PIM_DEFAULTACTOR` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_REL_NOTESCOMMAND` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_REL_NOTESONCE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_REL_NOTESSETTING` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_REL_UPDATECOMMAND` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_RES_INSTRUCTIONS` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_RES_TOOLS` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_RES_VIEW` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `REQ_RES_WAKEUP` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `US_ACTOR_ACTORS` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `US_ACTOR_CREATE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `US_ACTOR_CREATETOOL` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `US_ACTOR_FILES_TREE` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `US_ACTOR_WHOAMI` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `US_ACTOR_WORKTREES` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `US_COM_NAME` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `US_KAN_QUERY` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `US_KAN_SKILL` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `US_KAN_TOOLS` | Not affected | In traversal by link only; does not quote line 2 or the memory bullet. |
| `AC_MOD_ACTORRULES_JOURNEY` | Not affected | Seed traversal (memory seeds); does not quote line 2 or the memory bullet. |
| `AREA_DISTRIBUTION` | Not affected | Seed traversal (memory seeds); does not quote line 2 or the memory bullet. |
| `DES_ACTOR_MEMORYLEARNING` | Not affected | Seed traversal; bullets appended after Actor-Skills, text not touched. |
| `DES_ACTOR_SKILLS` | Changed | Seed; holds the bundled memory-bullet block, updated in `638b43b`. |
| `DES_KAN_SKILLCONTENT` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `DES_MOD_ACTORRULES` | Checked, unchanged | Seed; size cap re-checked: 4,674 bytes, under 5,000 with the added text. |
| `DES_MOD_CORE_PKG` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `DES_MOD_MONOREPO` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `DES_MOD_SKILL_MANIFEST` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `DES_MOD_SKILL_PROVISION` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `DES_MOD_TOOLSEARCH` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `DES_PIM_MAILSKILL` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `DES_REL_PKGCONTRACT` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `DES_RES_INSTRUCTIONS` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `DES_RES_STORE` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `DOC_README` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `REQ_CFG_MCPDEFAULTOFF` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `REQ_KAN_ENABLE` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `REQ_KAN_SKILLCONTENT` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `REQ_MOD_ACTORRULES_MIGRATE` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `REQ_MOD_ADDONS` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `REQ_MOD_CORE` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `REQ_MOD_NOMIGRATION` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `REQ_MOD_TOOLSEARCH` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `REQ_MOD_ZEROTRACE` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `REQ_PIM_MAILSKILL` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `REQ_REL_CHANNEL` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `REQ_REL_UPDATECHECK` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `US_ACTOR_MEMORYLEARNING` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `US_ACTOR_SKILLS` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `US_MOD_ACTORRULES` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `US_MOD_INSTALL` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `US_MOD_SKILL_PROVISION` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `US_MOD_TOOLSEARCH` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |
| `US_RES_CATALOG` | Not affected | Seed traversal; does not quote line 2 or the memory bullet. |

#### Manual dispositions (artifacts outside the script's reach)

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_ACTOR_WHOAMI` AC-3 (`docs/requirements/req_actor.rst`) | Changed | Quotes line 2 verbatim; now names direct references and on-demand deeper links. | 638b43b |
| `DES_ACTOR_WHOAMI` step 5 file content (`docs/design/spec_actor.rst`) | Changed | Same line 2 quote; must match the code. | 638b43b |
| `DES_ACTOR_SKILLS` bundled memory bullets (`docs/design/spec_actor.rst`) | Changed | Memory-first bullet names direct references; reachability and write-boundary bullets kept verbatim. | 638b43b |
| `DES_MOD_ACTORRULES` AC-7 size cap (`<= 5,000` bytes) | Checked, unchanged | Kernel+memory+authoring is 4,674 bytes today; the two text changes add roughly 80 bytes, staying under the cap. Developer re-measures. | 638b43b |
| `DES_ACTOR_MEMORYLEARNING` / `REQ_ACTOR_MEMORYLEARNING` | Unchanged | Bullets appended after Actor-Skills; their text is not touched. | — |
| `packages/core/src/engine/actors/actorAgent.ts` (`ensureActorAgent`, `restoreLines`) | Unchanged logic, Developer changes line-2 string at line 155 | `restoreLines` already replaces a line starting with `Your context memory is ` (idempotent, no duplicate), so existing Actors update without new code paths. | Implementation |
| `packages/core/assets/instructions/jarvis-actor.memory.instructions.md` | Changed by Developer | Direct artifact outside script reach; its memory bullet at line 6 is the bundled copy of the spec text. | Implementation |
| `actorAgent.test.ts` | Exists at `src/tests/actorAgent.test.ts` (482 lines); Developer extends it (old line-2 literals at lines 52 and 152–153 change). | Oracle (1) names it; no file under `packages/core`. Corrected from "Missing" after Design Review. | Implementation |
| `docs/userdocs/doc_core.rst`, `docs/user guides/`, `packages/core/README.md` | Checked, unchanged | Technical Writer re-checked at fae39ac: no quote of line 2 or "linked graph" wording, and no guide describes the start or compaction read, so no guide needs a change; the `core.md` write-boundary text is unaffected. | fae39ac |
| `.github/instructions/jarvis-actor.memory.instructions.md` (workspace copy) | Out of scope | Gitignored (`.gitignore:44`, `jarvis-*`) and not tracked; Setup provisions it from the bundled asset, so it is regenerated, not edited. Stays with the old bullet until the next provisioning. | fae39ac |
| `docs/changes/v0.30.0/*`, `v0.45.2/*` change records | Unchanged | Historical change records; not rewritten. | — |
| `enthali/jarvis#70` (Syspilot-specific install path) | Out of scope | User excluded it in the Intent. | — |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| Line 2 becomes "Read it and the files it references directly if you did not do that already or after a compaction; open deeper links only when needed." | Bounds the automatic start and post-compaction read to `context.md` plus direct references (User approach A); deeper links stay on demand. | 638b43b |
| Bundled memory bullet: "check `context.md` and the files it references directly before other project sources; open deeper links only when needed." | Must state the same bound as line 2 (Oracle 2); the reachability bullet stays, so no node becomes unreachable. | 638b43b |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| Existing Actors update by the existing `restoreLines` prefix rule, with no migration step. | `restoreLines` replaces any line starting with `Your context memory is ` and writes only when the result differs, so repeated Setup keeps exactly one line 2. | 638b43b |

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| Shorten line 2 to "Read it and the files it references directly if you did not do that already or after a compaction." | The clause "open deeper links only when needed" | Rejected | Simpler wording, but the on-demand clause is what fixes the link-depth ambiguity the Intent names. Developer recommends keeping the clause. | 60faeb2 |
| Leave the bundled memory instruction unchanged and change line 2 only | Oracle (2) and the bundled copy of the bound at `jarvis-actor.memory.instructions.md` line 6 | Rejected | Fewer edits, but Oracle (2) requires the same bound in the bundled instruction, and an unchanged "linked graph" bullet would contradict line 2. Developer recommends rejecting. | 60faeb2 |
| Extend the existing `src/tests/actorAgent.test.ts` (update the old line-2 literals at lines 52 and 152–153, add the memory-untouched and one-line assertions) instead of creating a new `actorAgent.test.ts` under `packages/core` | A new test file and a duplicate of the create/restore/idempotence cases already in place | Accepted | The file exists at `src/tests/actorAgent.test.ts` (482 lines) and already covers create, restore, idempotence, and no-rewrite, so a new file would duplicate those cases. Accepted; the Impact row is corrected below. | 60faeb2 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Developer | `./node_modules/.bin/vitest run src/tests/actorAgent.test.ts src/tests/actor-memory-learning-requirements.test.ts` | passed, 35 of 35 | b20c4b3 |
| Developer | `cd docs && uv run --with-requirements requirements.txt sphinx-build -b html . _build/html -W --keep-going` | exit 0 | b20c4b3 |
| Developer | `./node_modules/.bin/eslint packages/core/src/engine/actors/actorAgent.ts src/tests/actorAgent.test.ts` | exit 0 | b20c4b3 |
| Developer | Instruction bundle size (kernel + memory + authoring) | 4,726 bytes, under the 5,000 cap | b20c4b3 |
| Developer | Found and fixed while testing: the spec memory bullet and `req_actor.rst` quote now match the code wording; `actor-memory-learning-requirements.test.ts` pinned the old first bullet and is updated | — | b20c4b3 |
| Tester | `./node_modules/.bin/vitest run src/tests/actorAgent.test.ts src/tests/actor-memory-learning-requirements.test.ts` (targeted, re-run) | passed, 35 of 35 | ac4d04e |
| Tester | Full-suite gate `npx vitest run` (one run): 2,208 passed, 86 skipped, 21 failed in 5 files (`pim-mail-discovery-requirements`, `coreApi`, `ahp-worker-stall`, `recorder-build`, `entity-parity`); none touch actor agent code | 21 failures; not caused by this Change | ac4d04e |
| Tester | Baseline check: the same 5 files on the base commit `bb1dc6b` (temporary worktree, removed) fail with the same 21 tests (21 failed, 128 passed, 19 skipped) | Failures predate this Change | bb1dc6b |
| Tester | Adversarial walkthrough (unit level, `actorAgent.test.ts`): repeated Setup on an Actor with the old line 2 yields one refined line 2; a learned `context.md` is byte-identical after Setup; a worktree Actor carries its absolute `context.md` path in the refined line | Covered by passing tests; no gap found | ac4d04e |
| Tester | Adversarial walkthrough (text): line 2 (`actorAgent.ts`), spec, requirement and bundled bullet state the same direct-reference bound; the "linked graph" wording is gone from the bundled instruction (`packages/core/assets/instructions/jarvis-actor.memory.instructions.md` line 5) | Consistent; the untracked `.github/instructions` copy is gitignored and out of scope per `### Impact` | ac4d04e |
| Project Manager | User Validation preparation: `npm run build` and `npm run package` from the Crew1 worktree produced `packages/core/jarvis-core-0.45.2.vsix` (66 files); the package contains the new line 2 in `extension/out/engine/actors/actorAgent.js` and the bundled memory bullet; installed with `code --install-extension ... --force`, `enthali.jarvis-core@0.45.2` in VS Code. Existing Actor agent files still show the old line 2 until an Actor is opened or started (restore on open). | 8e153bb+ |
| Project Manager | Preliminary live pilots on the local, unpublished VSIX (built from the `13b2cf9` tree; isolated VS Code profile, throwaway workspace, Jarvis-native Actor). Scored objectively from the Copilot SDK session logs `~/.copilot/session-state/<id>/events.jsonl`, which store the exact tool-call paths. Re-assertion (Oracle b): agent file changed only in line 2 on first open; `context.md` and the linked file hashes equal the baseline; a second open changed nothing. | Passed | PR #71 |
| Project Manager | Freshness after manual `/compact`: neutral question without a read instruction, new distinct values written after each compaction, valid = old values read and answered before the compaction, success = both exact paths read before the answer and both new values in it. Treatment (new line 2 and bullet), 10 consecutive compactions per model in one session: `claude-haiku-5.5` 10/10, `gpt-6.1-terra` 10/10, `claude-sonnet-5.5` 10/10 valid and successful. | Passed | PR #71 |
| Project Manager | Control, same fixture and model, old line 2 ("the files it links") and old bullet ("its linked graph") restored: `claude-haiku-5.5` 10/10 valid and successful. **The freshness result is therefore not attributable to the refinement** on this two-file fixture; it shows rereads after `/compact` on this Core build either way. The defensible value of the refinement is the bounded scope (direct references only), which this fixture does not stress. | Limit recorded | PR #71 |
| Project Manager | Startup: `claude-haiku-5.5`, 20 valid cold starts (new chat each, new values each; 22 slots, 2 excluded as infrastructure: the question was not delivered because of the UI input guard), 20/20 read the root `context.md` and the direct reference before answering. Rule is the Project Manager's own, not the Syspilot Contract's. | 20/20 | PR #71 |
| Project Manager | Oracle (a) fresh Actor created with the Jarvis New Actor command: agent file line 2 is the new text at creation and `context.md` only has title and description; its first chat read `context.md`. Oracle (d) a non-Actor Agent chat in the same workspace quoted no line starting with "You act as Actor" or "Your context memory is" (model self-report, the host payload was not captured). | Passed | PR #71 |
| Project Manager | Not covered: a Syspilot Setup-installed Actor, the generic profile, a fixture with deeper links (over-reading), each model in fresh sessions instead of one long session, and the published build. | Open | — |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | High | Architecture & Specification | Architect | Oracle not met: `syspilot.impact-python` (Syspilot 0.15 copy) reports 153 IDs for the five seed Needs; `### Impact` gives dispositions for only a handful of them. Record a disposition for every reported ID. Verified: line 2 text in spec and requirement; strict Sphinx build exit 0; 4,674 bytes under the 5,000 cap. | 638b43b |
| 2 | Approved | Architecture & Specification | Quality | Checked. Union 186 IDs; script output and disposition rows match one-to-one; line 2 text verified; strict Sphinx build exit 0 at 638b43b and no spec changes since. | 676f0f1 |
| 3 | Approved | Implementation | Quality | Checked. Targeted tests 35/35; spec, requirement and code line-2 wording match; bundled bullet matches spec; strict Sphinx build exit 0; eslint exit 0. | b20c4b3 |
| 4 | Approved | User Documentation | Quality | Checked. No user-guide wording change needed; no old wording outside `docs/changes/`; strict Sphinx build exit 0. | fae39ac |
| 5 | Approved | Acceptance Testing | Quality | Checked. Full-suite gate: 21 failures reproduced at HEAD and at base `bb1dc6b`, none in actor-agent code; targeted tests 35/35. | 25dd034 |
| 6 | Approved | User Validation | User | Validated in a running workspace: Actor re-read a changed context file after manual `/compact`; line 2 shows the refined wording. | 8e153bb |
