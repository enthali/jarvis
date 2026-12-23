# Change Contract: remove-receive-message-and-v045-docs

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-22<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/remove-receive-message-and-v045-docs<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-22T09:17Z | Project Manager | Architect | User approved `Intent & Release` (`checked @ 7399d8b5`) in `unattended` mode, with one interactive pause required: `Technical Writer@Crew1` must discuss and confirm the Hewitt-paper link wording directly with the User before closing `User Documentation`. Next: Architecture & Specification (verify `popMessage` callers, `messagePath.ts:104`, bundled `jarvis-actor.kernel.instructions.md`, and repo-wide `jarvis_receiveMessage` / `EXPERIMENTAL` occurrences via Impact). |
| 2026-12-22T09:22Z | Architect | Admin | Architecture & Specification done @ aa3253be (removed `jarvis_receiveMessage` from all 13 active RST specs/acceptance files; verified `popMessage`, `announcementText()`, both bundled instruction files, HTTP 200 Hewitt PDF URL, and all 6 PIM `Experimental` locations). **Preserved note:** `Technical Writer@Crew1` must discuss and confirm the Hewitt-paper link wording directly with the User before finalizing `User Documentation`. Next: Infrastructure Impact. |
| 2026-12-22T09:26Z | Admin | Architect | Infrastructure Impact done @ ce3678d2: no build, packaging, CI or dependency change (receive tool is runtime-registered, in no manifest); baseline compile, lint, strict Sphinx and 12 affected suites (283 tests) green, 5 expected AC-3 findings. **Finding F-1 (major):** the Experimental to Alpha relabel (DDR-2) collides with implemented Needs REQ_MOD_READINESS, SPEC_MOD_READINESS, US_MOD_READINESS, SPEC_MOD_PIM_OLK_PKG and the test xtension-readiness-disclosure.test.ts, which pin upper-case EXPERIMENTAL (missed by the case-sensitive grep and the Impact query). Architecture & Specification set to 
| 2026-12-22T09:28Z | Architect | Developer | Resolved Finding F-1 @ dc0b47ee: updated `US_MOD_READINESS`, `REQ_MOD_READINESS`, `SPEC_MOD_READINESS`, and `SPEC_MOD_PIM_OLK_PKG` from `EXPERIMENTAL` to upper-case `ALPHA` (`:status: approved`), added dispositions for all 4 Needs plus `src/tests/extension-readiness-disclosure.test.ts` to `### Impact`, updated `DDR-2`, and restored `Architecture & Specification` to `done @ dc0b47ee`. **Preserved note:** `Technical Writer@Crew1` must discuss and confirm the Hewitt-paper link wording directly with the User before finalizing `User Documentation`. Next: Implementation. |
eopened; Architect to add their dispositions and the intended spelling to ### Impact, then hand to Developer. **Preserved note:** Technical Writer@Crew1 must discuss and confirm the Hewitt-paper link wording directly with the User before finalizing User Documentation. Next: Architect resolves F-1, then Implementation. |
| 2026-12-22T09:33Z | Developer | Technical Writer | Implementation done @ 677b8cbe: removed `TOOL_RECEIVE` / `jarvis_receiveMessage` and `ActorMessageToolDeps.popMessage` (`actorMessageTools.ts`, `extension.ts`; `messageQueue.ts` `popMessage` kept), updated `announcementText()` (`messagePath.ts`) and both bundled instruction assets (`jarvis-actor.kernel.instructions.md`, `jarvis-actor.resources.instructions.md`), relabeled all 6 PIM `EXPERIMENTAL` occurrences to upper-case `ALPHA` (`README.md`, `docs/user guides/pim.md`, `packages/pim/{README.md,package.json}`, `packages/pim-outlook-com/{README.md,package.json}`), updated 9 affected test files (incl. `extension-readiness-disclosure.test.ts` for F-1), and advanced all 9 approved Needs (`REQ_COM_CAPABILITY`, `REQ_COM_NOTIFY`, `SPEC_COM_INBOX`, `SPEC_COM_TOOLS`, `SPEC_ENG_TOOLREF`, `US_MOD_READINESS`, `REQ_MOD_READINESS`, `SPEC_MOD_READINESS`, `SPEC_MOD_PIM_OLK_PKG`) to `implemented`. Compile, lint (`--max-warnings=0`), all 12 affected test suites (280/280 after fixing remaining `TOOL_RECEIVE`/`canonicalAddress` refs), and `check_contract_needs.py` (exit 0) passed. **Preserved note:** `Technical Writer@Crew1` must discuss and confirm the Hewitt-paper link wording directly with the User before finalizing `User Documentation`. Next: User Documentation (Hewitt citation, remaining `jarvis_receiveMessage` doc/README removals, and `docs/releasenotes.md` review). |
| 2026-12-22T09:40Z | Technical Writer | Quality | User Documentation done @ 22f3d912: jarvis_receiveMessage removed from README, core/flow/getting-started/mcp guides and core/mcp READMEs (tool counts four to three); Hewitt, Bishop & Steiger (1973) citation in README and core.md ## Actors, wording confirmed by the User; PIM ALPHA labels already in place. Next: Acceptance Testing. |
| 2026-12-22T09:42Z | Quality | Tester | Routing open `Acceptance Testing` to `Tester@Crew1` before Quality Review. |
| 2026-12-22T09:44Z | Tester | Quality | Acceptance Testing `done @ 22f3d912`: build, lint (0 warnings), strict Sphinx (exit 0), `check_contract_needs.py` (exit 0), repo-wide greps (only intentional removal/absence refs to `jarvis_receiveMessage`, 0 `TOOL_RECEIVE`, 0 PIM `EXPERIMENTAL`, all 6 PIM labels `ALPHA`, "never sends or deletes mail" preserved), Hewitt citation check, and full Vitest gate (130/131 with 1 unrelated Windows `EPERM` rename flake in `kanban-tool-validation-acceptance.test.ts`, rerun 86/86 passed) all green. Next: Quality Review. |
| 2026-12-22T09:50Z | Quality | Project Manager | Quality Review `proceed` @ `22f3d912` (`USER REVIEW REQUIRED`): checked `Architecture & Specification` (`dc0b47ee`), `Infrastructure Impact` (`ce3678d2`), `Implementation` (`677b8cbe`), `User Documentation` (`22f3d912`), and `Acceptance Testing` (`22f3d912`). MECE (`same-document`), Trace (`both`, depth 2), clean Sphinx build, Impact query (185/185), and `check_contract_needs.py` (exit 0) clean; `User Validation` is `n/a (not requested; validated before Release)`. Ready for `Integration & Closure`. |
| 2026-12-22T09:51Z | Project Manager | — | Squash-integrated onto `development` at `334bc10d`, pushed to `origin/development`, detached `Crew1` to `development` (feature branch retained), recorded local contract stats, and released `development` + `Crew1`. K171 marked `Done`; `v0.45.0-pre` Release Contract is now ready to initialize (all 36 Changes since `v0.44.0-pre` landed). |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew1` | — | released |
| `development` | — | released |

## Intent

**User story:** As a Jarvis user and Actor running `v0.45.0-pre`, I want (1) the obsolete `jarvis_receiveMessage` tool removed completely (direct framed delivery is the sole delivery path; Pause/Play stays strictly under human control in the Messages view), eliminating unnecessary schema tokens and cross-client hang/skip prompts (K171), (2) a verified citation to Carl Hewitt's Actor model paper (Hewitt, Bishop & Steiger, 1973) in the user documentation explaining honestly that Jarvis is *inspired by* — not a strict formal implementation of — Hewitt's model, and (3) the Jarvis PIM maturity label updated from `Experimental` to `Alpha` across all 6 spots ahead of `v0.45.0-pre` (targeting `Beta` in `v0.46.0`).<br>
**Scope:** Included: (1) **K171** (`packages/core`): remove `TOOL_RECEIVE` / `jarvis_receiveMessage` from `src/engine/sessions/actorMessageTools.ts`, inspect and remove/update the fallback emitter in `src/engine/ahp/messagePath.ts` (and any unused `popMessage` plumbing only if safe/unreferenced — Architect to verify via Impact), update bundled `jarvis-actor.kernel.instructions.md` (`RECEIVE` section), update affected specs (`docs/`), tests, READMEs, and user docs via repo-wide `git grep` for `jarvis_receiveMessage` and `receiveMessage` (keeping Pause/Play `jarvis.pauseDelivery` / `jarvis.resumeDelivery` and direct delivery intact); (2) **Hewitt reference** (`README.md` intro + `docs/user guides/core.md` `## Actors`): add a concise, verified link to Hewitt, Bishop & Steiger (1973) (*"A Universal Modular ACTOR Formalism for Artificial Intelligence"*, IJCAI 1973 — verify target URL returns HTTP 200 / resolves cleanly, or use DOI/DBLP record) with honest mapping (mailbox = message queue, state = `context.md`, persona = agent file, activator = heartbeat/reminder; *inspired by, not a strict formal implementation*); (3) **PIM `Experimental` → `Alpha`**: update the 6 occurrences across `README.md`, `packages/pim/README.md`, `packages/pim/package.json`, `packages/pim-outlook-com/README.md`, `packages/pim-outlook-com/package.json`, and `docs/user guides/pim.md` (preserving all other PIM wording, including "never sends or deletes mail"). Excluded: changing `jarvis.pauseDelivery`/`jarvis.resumeDelivery`, removing `popMessage` if still used by non-tool paths (e.g. queue inspection/delivery), `packages/kanban`, or PIM runtime code.<br>
**Observable outcome:** `jarvis_receiveMessage` no longer appears in registered AHP/LM tools, bundled Actor instructions, active specs, READMEs, or user guides (verified by repo-wide grep, keeping only historical `docs/changes/` records intact). Direct framed message delivery and human-controlled Pause/Play continue working unchanged. `README.md` and `docs/user guides/core.md` cite Hewitt, Bishop & Steiger (1973) with a verified URL and honest "inspired by" framing. All 6 PIM maturity labels read `Alpha` instead of `Experimental`. Strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `npm run build`, `scripts/check_contract_needs.py` (exit 0 with `User Validation: n/a`), and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 7399d8b5 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ dc0b47ee |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ ce3678d2 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 677b8cbe |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. Note: discuss and confirm the Hewitt-paper link wording directly with the User before finalizing. | Quality | checked @ 22f3d912 |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 22f3d912 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 334bc10d |

## Records

### Impact

Impact query: `REQ_COM_CAPABILITY`, `REQ_COM_NOTIFY`, `SPEC_COM_TOOLS`, `SPEC_COM_INBOX`, `REQ_ACTOR_ADDRESS`, `SPEC_ACTOR_ADDRESS`; `--direction both --depth 2 --flat` (185 unique Need IDs after fresh `sphinx-build -b html docs docs/_build/html -W --keep-going -E -q`)

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `AC_ACTOR_PHASE1_MESSAGE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `AC_ACTOR_WORKTREE_ADDRESS_JOURNEY` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `AC_ACTOR_WORKTREE_CREATE_JOURNEY` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `AC_AUTODELIVERY_JOURNEY` | updated | Replaced jarvis_receiveMessage round-trip wording with pull/receive round trip. | aa3253be |
| `AC_CROSS_WORKSPACE_MESSAGING_JOURNEY` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `AC_MSG_CHAT_JOURNEY` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `AC_MSG_SEND_JOURNEY` | updated | Updated acceptance steps in ac_msgqueue.rst and ac_messagelogging.rst to direct delivery and tool-absence check. | aa3253be |
| `AC_WORKTREE_ASSET_PROVISION_JOURNEY` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `DOC_CORE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `DOC_GETTING_STARTED` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `MOD_ACTOR` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `MOD_MESSAGING` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ACTOR_ACTIVATION` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ACTOR_ADDRESS` | updated | Replaced jarvis_receiveMessage sender wording with direct delivery preamble sender. | aa3253be |
| `REQ_ACTOR_AGENT_DISCOVERY` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ACTOR_AUTOMATIONS` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ACTOR_BINDING` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ACTOR_CONTEXTACTIONS` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ACTOR_CREATE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ACTOR_CREATETOOL` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ACTOR_FILES_TREE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ACTOR_INITPROMPT` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ACTOR_MEMORYLEARNING` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ACTOR_RECENTFILES` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ACTOR_SCHEMA` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ACTOR_SESSIONRESET` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ACTOR_SKILLS` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ACTOR_TREE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ACTOR_WHOAMI` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ACTOR_WORKTREE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ACTOR_WORKTREECREATE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_AUT_HEARTBEATVIEW` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_AUT_JOBCONFIG` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_AUT_JOBEXEC` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_AUT_JOBREG` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_AUT_LISTJOBS_TOOL` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_AUT_LISTMODELS` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_AUT_PAUSE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_AUT_REGISTERJOB_VALIDATION` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_AUT_RUNJOB` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_AUT_SCHEDULER` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_AUT_STATUSBAR` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_CFG_FIXEDPATHS` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_CFG_FOLDERPATHS` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_CFG_GROUPS` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_CFG_HEARTBEATINTERVAL` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_CFG_HOOKCLEANUP` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_CFG_IGNOREAUTOMANAGE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_CFG_IGNOREBLOCK` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_CFG_IGNOREPATTERNS` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_CFG_MSGDIR` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_CFG_PATHSINGLESOURCE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_CFG_SCANINTERVAL` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_CFG_TOGGLES` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_CFG_UPDATECHECK` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_COM_AGENTHOST` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_COM_CAPABILITY` | updated | Removed pull/receive tool; direct framed delivery is the sole delivery path (K171). Set to approved. | aa3253be |
| `REQ_COM_CHATNAME` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_COM_CLIENT` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_COM_INJECT` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_COM_NOTIFY` | updated | Updated AC-3 and AC-8 to remove jarvis_receiveMessage; Pause/Play stays strictly under human control. | aa3253be |
| `REQ_COM_OPEN` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_COM_RECORD` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_COM_STATE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ENG_ACTORINDICATOR` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ENG_ACTORLIST` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ENG_ACTORMARK` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ENG_CONTRACT` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_ENG_WORKTREEROOT` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_EXP_ACTIVITYBAR` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_EXP_HEARTBEAT_OPENFILE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_EXP_MESSAGE_OPENFILE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_EXP_REACTIVECACHE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_EXP_REMINDER_OPENFILE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_EXP_TREEVIEW` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_FLOW_ACTORCLICK` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_FLOW_DATASOURCE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_FLOW_LOGVIEWER` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_FLOW_REQUEUE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_MOD_ACTORRULES` | updated | Removed jarvis_receiveMessage from bundled actor kernel instruction requirements (req_mod.rst). | aa3253be |
| `REQ_MOD_SKILL_OPTOUT` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_MOD_SKILL_ORPHAN` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_MOD_SKILL_PROVISION` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_MSG_AUDITLOG` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_MSG_AUTODELIVER_CMDS` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_MSG_AUTODELIVER_CONFIG` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_MSG_AUTODELIVER_TAG` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_MSG_AUTODELIVER_TREE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_MSG_DELETE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_MSG_EXPLORER` | updated | Removed jarvis_receiveMessage from the MCP-excluded AHP tool list (req_msg.rst). | aa3253be |
| `REQ_MSG_LOGSETTING` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_MSG_MIGRATION` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_MSG_QUEUE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_MSG_REMINDERS_TOOLS` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_MSG_REMINDERS_VIEW` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_MSG_WSREGISTRY` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_REC_DISPATCH` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_REL_NOTESCOMMAND` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_REL_NOTESONCE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_REL_NOTESSETTING` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_REL_UPDATECOMMAND` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_RES_INSTRUCTIONS` | updated | Replaced jarvis_receiveMessage wake-up read wording with direct framed Resource wake-up processing. | aa3253be |
| `REQ_RES_TOOLS` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_RES_VIEW` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `REQ_RES_WAKEUP` | updated | Replaced jarvis_receiveMessage wake-up read wording with direct framed Resource wake-up processing. | aa3253be |
| `SPEC_ACTOR_ADDRESS` | updated | Replaced jarvis_receiveMessage sender wording with direct delivery preamble sender. | aa3253be |
| `SPEC_ACTOR_AGENT_DISCOVERY` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_ACTOR_CONTEXTMENU` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_ACTOR_CREATE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_ACTOR_CREATETOOL` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_ACTOR_MAIL` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_ACTOR_RECENTFILES` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_ACTOR_SCANNER` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_ACTOR_SCHEMA` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_ACTOR_SESSIONRESET` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_ACTOR_TREE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_ACTOR_WHOAMI` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_ACTOR_WORKTREE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_AUT_HEARTBEAT_RESOLVER_REUSE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_AUT_JOBREG` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_CFG_PATHRESOLVER` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_CFG_STATEMIGRATION` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_COM_AHPDISCOVERY` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_COM_AUTOMATIONS` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_COM_BINDING` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_COM_CLIENTMODULE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_COM_INBOX` | updated | Removed receive-tool references from paused-delivery and batch-consumption notes. | aa3253be |
| `SPEC_COM_INJECT` | updated | Removed receive-tool reference; direct framed delivery is the sole path with human-controlled Pause/Play. | aa3253be |
| `SPEC_COM_LOGGING` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_COM_OPEN` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_COM_SESSIONCONFIG` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_COM_STATE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_COM_TOOLS` | updated | Updated from four tools to three; removed receive tool spec and strict-validation wording (K171). Set to approved. | aa3253be |
| `SPEC_DEV_ACTIVATION` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_ENG_ACTORCHILDREN` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_ENG_ACTORCONTEXTTAG` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_ENG_ACTORINDICATOR` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_ENG_ACTORLIST` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_ENG_API` | updated | Removed jarvis_receiveMessage from the AHP message tools list in spec_eng.rst. | aa3253be |
| `SPEC_EXP_EXTENSION` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_EXP_MESSAGE_OPENFILE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_FLOW_ACTORCLICK` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_FLOW_ARCHIVEWATCH` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_FLOW_DATASERVICE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_FLOW_LOGVIEWER` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_FLOW_REQUEUE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_FLOW_WEBVIEW` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_KAN_CREATE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_KAN_DISCOVER` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_MOD_FLOW_PKG` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_MOD_PIM_PKG` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_MOD_SKILL_PROVISION` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_MSG_AUDITLOG` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_MSG_AUTODELIVER_STORE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_MSG_AUTODELIVER_TAG` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_MSG_LOGSETTING` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_MSG_MIGRATION` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_MSG_QUEUESTORE` | updated | Changed consumed-via wording from jarvis_receiveMessage to popMessage. | aa3253be |
| `SPEC_MSG_TREEPROVIDER` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_MSG_WSREGISTRY` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_PIM_CALENDARVIEW` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_REC_DISPATCH` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_RES_STORE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `SPEC_RES_TOOLS` | updated | Replaced jarvis_receiveMessage wake-up read wording with direct framed Resource wake-up processing. | aa3253be |
| `US_ACTOR_ACTORS` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_ACTOR_TREE` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_ACTOR_WORKTREES` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_COM_AUTHORITY` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_COM_DELIVERY` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_COM_FIND` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_COM_HISTORY` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_COM_NAME` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_COM_SEND` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_COM_SENDER` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_DEV_LOGGING` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_FLOW_CHORDVIEW` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_FLOW_LOGVIEWER` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_MSG_EDITORPLACEMENT` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_MSG_LOGGING` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_MSG_MCPSERVER` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_MSG_REMINDERS` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_REC_DISPATCH` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_RES_CATALOG` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_RES_MUTEX` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `US_RES_VIEW` | unchanged | Outside K171 receive-tool removal scope; behavior and links remain valid. | — |
| `packages/core/src/engine/sessions/actorMessageTools.ts` | planned | Remove the receive tool constant/registration and the `popMessage` field from `ActorMessageToolDeps` (K171). | — |
| `packages/core/src/extension.ts` | planned | Remove the `popMessage` import and argument passed into `createActorMessageTools(...)`. | — |
| `packages/core/src/engine/sessions/messageQueue.ts` | unchanged | Keep exported `popMessage` helper intact; it is exercised directly by queue/concurrency/resource unit tests and excluded from removal. | — |
| `packages/core/src/engine/ahp/messagePath.ts` | planned | Update `announcementText()` at line 104 to drop the `jarvis_receiveMessage` reference while preserving no-sender-text invariant. | — |
| `packages/core/assets/instructions/jarvis-actor.kernel.instructions.md` | planned | Update the `RECEIVE` bullet to describe direct framed delivery only (no pull/receive tool). | — |
| `packages/core/assets/instructions/jarvis-actor.resources.instructions.md` | planned | Update line 11 wake-up rule to remove the `jarvis_receiveMessage` fallback mention. | — |
| `src/tests/actor-message-tools.test.ts` | planned | Remove receive-tool test cases; assert only three tools are registered and update stub deps. | — |
| `src/tests/ahp-interface-surface.test.ts` | planned | Move `jarvis_receiveMessage` into removed-tool checks and update bundled instruction assertions. | — |
| `src/tests/ahp-message-path.test.ts` | planned | Update `announcementText()` expectation to match the new text without `jarvis_receiveMessage`. | — |
| `src/tests/actor-worktrees.test.ts` | planned | Update `createActorMessageTools` stub deps and remove receive-tool assertions. | — |
| `src/tests/actorAgent.test.ts` | planned | Remove `jarvis_receiveMessage` references/assertions if present. | — |
| `src/tests/cross-workspace-messaging-system.test.ts` | planned | Update `createActorMessageTools` stub deps and receive assertions (keep direct `popMessage` queue checks). | — |
| `src/tests/cross-workspace-messaging.test.ts` | planned | Drop unused `popMessage` stub from `createActorMessageTools`. | — |
| `src/tests/list-actors-include-yaml-requirements.test.ts` | planned | Drop unused `popMessage` stub from `createActorMessageTools`. | — |
| `src/tests/resource-tree-provider.test.ts` | planned | Update `jarvis_receiveMessage` instruction assertion. | — |
| `README.md` | planned (docs) | Remove `jarvis_receiveMessage`; add verified Hewitt (1973) reference (`https://www.ijcai.org/Proceedings/73/Papers/027B.pdf`, HTTP 200); update PIM label from Experimental to Alpha. | — |
| `docs/user guides/core.md` | planned (docs) | Remove `jarvis_receiveMessage`; add verified Hewitt (1973) reference in `## Actors` (confirm wording with User before closing User Documentation). | — |
| `docs/user guides/flow.md` | planned (docs) | Remove `jarvis_receiveMessage` mention. | — |
| `docs/user guides/getting-started.md` | planned (docs) | Remove `jarvis_receiveMessage` mention. | — |
| `docs/user guides/mcp.md` | planned (docs) | Remove `jarvis_receiveMessage` mention. | — |
| `packages/core/README.md` | planned (docs) | Remove `jarvis_receiveMessage` mention. | — |
| `packages/mcp/README.md` | planned (docs) | Remove `jarvis_receiveMessage` mention. | — |
| `packages/pim/README.md` | planned (docs) | Update PIM maturity label from Experimental to Alpha (keep "never sends or deletes mail"). | — |
| `packages/pim/package.json` | planned (docs) | Update description maturity label from Experimental to Alpha. | — |
| `packages/pim-outlook-com/README.md` | planned (docs) | Update maturity label from Experimental to Alpha. | — |
| `packages/pim-outlook-com/package.json` | planned (docs) | Update description maturity label from Experimental to Alpha. | — |
| `docs/user guides/pim.md` | planned (docs) | Update maturity label from Experimental to Alpha (keep "never sends or deletes mail"). | — |
| `docs/releasenotes.md` | planned (review) | Technical Writer to verify whether current/unreleased notes need updating; leave historical entries intact. | — |
| `US_MOD_READINESS` | updated (F-1) | Updated AC-1 from `EXPERIMENTAL` to upper-case `ALPHA` (matching existing prominent uppercase convention); set to approved. | dc0b47ee |
| `REQ_MOD_READINESS` | updated (F-1) | Updated AC-1 from `EXPERIMENTAL` to upper-case `ALPHA`; set to approved. | dc0b47ee |
| `SPEC_MOD_READINESS` | updated (F-1) | Updated AC-1 from `EXPERIMENTAL` to upper-case `ALPHA`; set to approved. | dc0b47ee |
| `SPEC_MOD_PIM_OLK_PKG` | updated (F-1) | Updated AC-4 README label from `EXPERIMENTAL` to upper-case `ALPHA`; set to approved. | dc0b47ee |
| `src/tests/extension-readiness-disclosure.test.ts` | planned (F-1) | Update case-sensitive regexes at lines 18-27 from `Jarvis PIM: EXPERIMENTAL` / `EXPERIMENTAL` to `Jarvis PIM: ALPHA` / `ALPHA`. | — |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| ADR-1: Remove `jarvis_receiveMessage` registration and `ActorMessageToolDeps.popMessage` while keeping `messageQueue.ts` `popMessage` exported | Production calls `popMessage` only from `extension.ts` into `createActorMessageTools`; keeping the queue-level helper preserves `message-queue-migration.test.ts`, `message-store-concurrency.test.ts`, `resource-mutex.test.ts`, and `cross-workspace-messaging-system.test.ts` without touching unrelated queue code. | aa3253be |
| ADR-2: Update `announcementText()` in `messagePath.ts:104` to remove the `jarvis_receiveMessage` mention rather than deleting `deliverAnnouncement` | `deliverAnnouncement` has zero production callers and 16 test call sites in `ahp-message-path.test.ts`; updating the fixed text removes `jarvis_receiveMessage` from active code while keeping the no-sender-text invariant and avoiding unrelated test churn. | aa3253be |
| ADR-3: Update both bundled instruction assets (`jarvis-actor.kernel.instructions.md` and `jarvis-actor.resources.instructions.md`) | Repo-wide grep found `jarvis_receiveMessage` in both files; removing both ensures Actors are never instructed to call a removed tool. | aa3253be |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| DDR-1: Verified Hewitt, Bishop & Steiger (1973) citation URL is `https://www.ijcai.org/Proceedings/73/Papers/027B.pdf` | Verified live via `curl`: IJCAI proceedings PDF returned HTTP `200` (`dblp.org` returned `202`, `dspace.mit.edu` returned `429`). Final wording must be confirmed directly with the User by `Technical Writer@Crew1` before closing `User Documentation`. | — |
| DDR-2: Update all 6 verified PIM `EXPERIMENTAL` labels to upper-case `ALPHA` | Confirmed exact locations across `README.md`, `packages/pim/README.md`, `packages/pim/package.json`, `packages/pim-outlook-com/README.md`, `packages/pim-outlook-com/package.json`, and `docs/user guides/pim.md`, plus `US_MOD_READINESS`, `REQ_MOD_READINESS`, `SPEC_MOD_READINESS`, `SPEC_MOD_PIM_OLK_PKG`, and `src/tests/extension-readiness-disclosure.test.ts` (F-1). Preserves the uppercase prominence convention and all other PIM text including "never sends or deletes mail". | dc0b47ee |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| Build, packaging, CI, `package-lock.json`, `.gitignore`, `.vscode`, `test-environments`, `scripts` | none | No new tracked path, package, setting, command or build step. `jarvis_receiveMessage` is registered at runtime in `actorMessageTools.ts` and is in no `package.json` tool manifest; `git grep -i receiveMessage` finds no hit in `.github/workflows`, `.vscode`, `test-environments`, `scripts`, or any `package.json` (the `onDidReceiveMessage` hits are webview APIs). The two `package.json` edits (`packages/pim`, `packages/pim-outlook-com`) change only the `description` string. | ce3678d2 |
| Bundled Core instructions (`packages/core/assets/instructions/jarvis-actor.{kernel,resources}.instructions.md`) | no infrastructure change; Developer note | These tracked assets are the source, so editing them is a `Change`. `.github/instructions/jarvis-actor.*` in a worktree are git-ignored provisioned copies (found by grep, not source): do not edit them, they refresh when `jarvis-core` provisions. Project-owned `.github/instructions/*` (`contract-handling`, `actor-context-sync`, ...) contain no `receiveMessage` claim. | ce3678d2 |
| Test pins the Change will break (`src/tests/`) | Developer note | `actor-message-tools.test.ts:55,220-237` (tool-name list, receive cases), `actor-worktrees.test.ts:479`, `actorAgent.test.ts:313` (`jarvis_receiveMessage`, `**RECEIVE:**`, `remaining === 0` in the kernel text), `ahp-interface-surface.test.ts:32,83`, `ahp-message-path.test.ts:1090-1130` (`announcementText()` literal), `cross-workspace-messaging-system.test.ts:139`, `resource-tree-provider.test.ts:83`; all match the Architect's planned test rows. Baseline: these 12 suites, 283/283 passed. | ce3678d2 |
| Pinned maturity label (`src/tests/extension-readiness-disclosure.test.ts:18-27`) | **blocking Finding F-1** | Not covered by the Impact query: the test asserts `Jarvis PIM: EXPERIMENTAL` (README), `EXPERIMENTAL` (`docs/user guides/pim.md`, `packages/pim/package.json` description), pinned by `REQ_MOD_READINESS` AC-1/AC-3, `SPEC_MOD_READINESS` AC-1, `US_MOD_READINESS` AC-1 (all `implemented`) and `SPEC_MOD_PIM_OLK_PKG` (`spec_mod.rst:144`); none is in `### Impact`. The Architect's grep for `Experimental` is case-sensitive, and the label is upper-case `EXPERIMENTAL` (also `packages/pim/README.md:3`, `packages/pim-outlook-com/README.md:3`, `packages/pim-outlook-com/package.json:4`). Changing it to `Alpha` without the Needs and this test breaks the suite and contradicts approved specifications. | ce3678d2 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `sphinx-build -b html docs docs/_build/html -W --keep-going -E -q` | exit 0 (0 warnings, 0 errors) | aa3253be |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | 3 test files passed, 24/24 tests passed | aa3253be |
| Architect | `curl -s -o NUL -w "%{http_code}" -L --max-time 10 https://www.ijcai.org/Proceedings/73/Papers/027B.pdf` | HTTP 200 | aa3253be |
| Admin | `git diff dc785101 HEAD --stat -- .github .gitignore packages scripts src test-environments .vscode package.json package-lock.json`; `git grep -n -i "receiveMessage" -- . ':!docs/changes'`; `git grep -n "EXPERIMENTAL" -- . ':!docs/changes'` | Infrastructure diff empty; receive hits all in the files named in `### Impact` or `### Infrastructure & Tooling`; `EXPERIMENTAL` hits include `extension-readiness-disclosure.test.ts`, `REQ_MOD_READINESS`, `SPEC_MOD_READINESS`, `US_MOD_READINESS` (F-1). | ce3678d2 |
| Admin | `npm run compile:packages`; `npm run lint` | Both exit 0 (lint 0 warnings), baseline before implementation. | ce3678d2 |
| Admin | `npx vitest run --testTimeout=60000 --maxWorkers=2 actor-message-tools ahp-interface-surface ahp-message-path actor-worktrees actorAgent cross-workspace list-actors-include resource-tree-provider extension-readiness-disclosure pim-provider-api manifest-invariant` | 12 files passed, 283/283 tests passed (baseline before implementation). | ce3678d2 |
| Admin | `python -m sphinx -b html docs <tmp> -W --keep-going -q` (proxy set) | exit 0. | ce3678d2 |
| Admin | `python scripts/check_contract_needs.py --contract docs/changes/remove-receive-message-and-v045-docs.md --base dc785101` | Exit 1 with only AC-3 `approved` findings for `REQ_COM_CAPABILITY`, `REQ_COM_NOTIFY`, `SPEC_COM_INBOX`, `SPEC_COM_TOOLS`, `SPEC_ENG_TOOLREF`; expected until Implementation advances them. | ce3678d2 |
| Architect | `sphinx-build -b html docs docs/_build/html -W --keep-going -E -q` (after F-1 edits) | exit 0 (0 warnings, 0 errors) | dc0b47ee |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` (after F-1 edits) | 3 test files passed, 24/24 tests passed | dc0b47ee |
| Developer | `npm run compile:packages`; `npm run lint` | Both exit 0 (lint 0 warnings). | 677b8cbe |
| Developer | `npx vitest run --testTimeout=60000 --maxWorkers=2` on the 12 affected suites (plus rerun of `actor-message-tools` and `actor-worktrees` after fixing remaining `TOOL_RECEIVE`/`canonicalAddress` refs) | 10/12 passed on first run (182/182), then `actor-message-tools` + `actor-worktrees` passed 2/2 (98/98); total 12/12 files, 280/280 tests passed. | 677b8cbe |
| Developer | `python scripts/check_contract_needs.py --contract docs/changes/remove-receive-message-and-v045-docs.md --base dc785101` | exit 0. | 677b8cbe |
| Technical Writer | `docs\build.ps1 -Clean` (strict Sphinx); `npx vitest run src/tests/extension-readiness-disclosure.test.ts`; swept README, CONTRIBUTING, `docs/user guides/*.md`, `packages/*/README.md` for `receiveMessage` and "four tools" counts (remaining hit: getting-started migration table, intentional "Removed" row; `docs/releasenotes.md` history untouched, Admin-owned). User confirmed the Hewitt wording (no global state; actors decide how to respond, learning in `context.md`). | Build exit 0; disclosure test 7/7. | 22f3d912 |
| Tester | Repo-wide greps (`jarvis_receiveMessage`, `TOOL_RECEIVE`, PIM `EXPERIMENTAL`/`ALPHA`, `never sends or deletes`) + Hewitt citation check in `README.md` and `docs/user guides/core.md` | Only intentional removal/absence hits for `jarvis_receiveMessage` (`req_com.rst:112,257`, `getting-started.md:30` migration row, 3 test absence checks); 0 `TOOL_RECEIVE`; 0 `EXPERIMENTAL` across the 6 PIM files, `extension-readiness-disclosure.test.ts`, and `req_mod`/`spec_mod`/`us_mod.rst`; all 6 PIM labels read `ALPHA` and preserve "never sends or deletes mail"; Hewitt (1973) citation uses `https://www.ijcai.org/Proceedings/73/Papers/027B.pdf` with honest "not a formal implementation" framing. | 22f3d912 |
| Tester | `npm run build`; `npm run lint`; `python -m sphinx -b html docs <tmp> -W --keep-going -q`; `python scripts/check_contract_needs.py --contract docs/changes/remove-receive-message-and-v045-docs.md --base dc785101` | All exit 0 (lint 0 warnings; `<tmp>` removed). | 22f3d912 |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2`; single-file rerun `npx vitest run --testTimeout=60000 src/tests/kanban-tool-validation-acceptance.test.ts` | Full suite: 130/131 files passed (2168 passed, 3 skipped, 1 unrelated Windows `EPERM` rename flake in `kanban-tool-validation-acceptance.test.ts`, 157.46 s). Rerun: 1/1 file passed (86/86 in 737 ms). | 22f3d912 |
| Quality | `python -m sphinx -b html docs docs/_build/html -W --keep-going -E -q`; `python scripts/check_contract_needs.py --contract docs/changes/remove-receive-message-and-v045-docs.md --base 7399d8b5`; `get_need_links.py` Impact query comparison | Clean Sphinx build exit 0; `check_contract_needs.py` exit 0; all 185 unique Impact Need IDs accounted for in `### Impact`. | 70b5cd9d |
| Quality | `syspilot.mece` (`--scope same-document`) & `syspilot.trace` (`--direction both --depth 2`) on `REQ_COM_CAPABILITY`, `REQ_COM_NOTIFY`, `SPEC_COM_INBOX`, `SPEC_COM_TOOLS`, `SPEC_ENG_TOOLREF`, `US_MOD_READINESS`, `REQ_MOD_READINESS`, `SPEC_MOD_READINESS`, `SPEC_MOD_PIM_OLK_PKG`; semantic & diff review | 0 structural MECE findings, 0 Trace findings, 0 unresolved targets; semantic review confirms K171 tool removal, User-confirmed Hewitt (1973) citation, and 6 PIM `ALPHA` labels (limitations: `semantic-content-review-required` resolved by review; `structured-coverage-data-unavailable`). | 70b5cd9d |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | major | Architecture & Specification | Architect | F-1 The `Experimental` to `Alpha` relabel (DDR-2) collides with `implemented` Needs and a test that the Impact query did not reach: `REQ_MOD_READINESS` (`req_mod.rst:573`, AC-1, AC-3), `SPEC_MOD_READINESS` (`spec_mod.rst:245`, AC-1), `US_MOD_READINESS` (`us_mod.rst:162`, AC-1), `SPEC_MOD_PIM_OLK_PKG` (`spec_mod.rst:144`), and `src/tests/extension-readiness-disclosure.test.ts` (regexes `Jarvis PIM: EXPERIMENTAL`, `EXPERIMENTAL`). The label is upper-case `EXPERIMENTAL`, so a case-sensitive `Experimental` grep missed these. Needed from the Architect before Implementation: dispositions for these Needs and test in `### Impact` (updated to the new label, with the intended spelling, e.g. `ALPHA` vs `Alpha`, since the test regexes are case-sensitive), and ordering of `approved` to `implemented`. `Architecture & Specification` is set to `reopened` for this reason. | ce3678d2 |
| 2 | info | Architecture & Specification | Architect | F-1 resolved: updated `US_MOD_READINESS`, `REQ_MOD_READINESS`, `SPEC_MOD_READINESS`, and `SPEC_MOD_PIM_OLK_PKG` to upper-case `ALPHA` (`:status: approved`), added all 4 Needs and `src/tests/extension-readiness-disclosure.test.ts` to `### Impact`, updated `DDR-2`, and restored `Architecture & Specification` to `done @ dc0b47ee`. Developer advances them to `implemented` once the 6 files and test are updated. | dc0b47ee |
| 2 | — | Architecture & Specification, Infrastructure Impact, Implementation, User Documentation, Acceptance Testing | Architect, Admin, Developer, Technical Writer, Tester | `proceed` (`USER REVIEW REQUIRED`) — No findings; MECE (`same-document`), Trace (`both`, depth 2), clean Sphinx build, Impact query (185/185), and `check_contract_needs.py` (exit 0) verified. `User Validation` is `n/a (not requested; validated before Release)`. | 22f3d912 |
