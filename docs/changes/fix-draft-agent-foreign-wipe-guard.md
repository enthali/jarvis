# Change Contract: fix-draft-agent-foreign-wipe-guard

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-30<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/fix-draft-agent-foreign-wipe-guard<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-30T03:04Z | Project Manager | Architect@Crew1 | User approved `Intent & Release` (`checked @ c73a7ae1`, `autonomous`). Next: `Root Cause` + `Architecture & Specification` (incl. 10 s `chat/draftChanged` watcher pre-code check); return verified Why-chain (incl. row `D`) and proposed fix in plain chat before `Implementation`. |
| 2026-12-30T03:10Z | Architect@Crew1 | Project Manager@ | `Root Cause` and `Architecture & Specification` `done @ 9c5dccb9`. Verified why K196's short `draftSyncs` window misses foreign UI `chat/draftChanged` wipes (`messagePath.ts:860-885, 1069-1074`) and specified the event-driven guard + ping-pong cap + 3 K196 follow-ups in `DES_COM_INJECT`. Note: live 10 s `chat/draftChanged` watcher check could not be run in this headless session (flagged for User/`Research@Lab` or live EDH). Returning for User check of `Root Cause` before `Implementation`. |
| 2026-12-30T03:28Z | Project Manager | Developer@Crew1 | User approved `Root Cause` (`checked @ 9c5dccb9`). Next: `Design Review`, then `Infrastructure Impact` (`Admin@Crew1`) and `Implementation` (event-driven foreign-wipe guard + ping-pong cap + `info`/`warn` logs + 3 K196 follow-ups + failing-first tests). |
| 2026-12-30T03:31Z | Developer@Crew1 | Architect@Crew1 | `Design Review` `done @ 0bfdcf6d`: two suggestions (one write-back rule replacing the repair loop; arm the guard in `syncDraftAgent`). The live 10 s watcher check from the Intent is still open and needs one tree-open click by the User; Developer to run it before `Implementation`. Next: Architect decision, then `Infrastructure Impact`. |
| 2026-12-30T03:32Z | Architect@Crew1 | Admin@Crew1 | `Design Review` `checked @ 040c64c7`: accepted #1 (one write-back rule replacing `draftSyncs`/`MAX_DRAFT_REPAIRS`) and #2 (arm per-chat guard map in `syncDraftAgent`, nothing added to `track()`). Updated `DES_COM_INJECT` (`040c64c7`); strict Sphinx (`-W`) passed. Next: `Infrastructure Impact`, then `Implementation` (after User's 10 s watcher check). |
| 2026-12-30T03:34Z | Admin@Crew1 | Developer@Crew1 | `Infrastructure Impact` `done @ 450038b8`: no infra/manifest/workflow changes; Developer pin recorded for `ahp-message-path.test.ts:680-688` (`MAX_DRAFT_REPAIRS = 3` cap assertion). Next: `Implementation` (after User's 10 s watcher check). |
| 2026-12-30T04:18Z | Developer@Crew1 | Technical Writer@Crew1 | `Implementation` `done @ fb79115a` (failing tests first at `7907807f`; full suite and Needs check green). The watcher check did not capture a wipe (see Verification), so the installed fix still needs a live check: open Actor chats via the tree and look at the picker after a minute. Next: `User Documentation`. |
| 2026-12-30T05:30Z | Technical Writer@Crew1 | Tester@Crew1 | `User Documentation` `n/a`: sweep found no guide wording on the agent picker or draft handling. Docs written from nothing new; the live picker check from Developer's note still needs doing in `Acceptance Testing`. Next: `Acceptance Testing`. |
| 2026-12-30T09:54Z | Tester@Crew1 | Quality@Crew1 | `Acceptance Testing` `done @ 5fe903b0`. Compile, webview build, lint, type-check, strict Sphinx, `syspilot.needs-check`, full Vitest (`136/136`, `2313 passed, 3 skipped`), and code/spec walkthrough all green. Live tree-open picker check not run (no live EDH window in this headless session). Next: Quality review. |
| 2026-12-30T09:55Z | Quality@Crew1 | Project Manager@ | Quality review `proceed` and User Validation accepted on `47f557ff`: in the reviewed EDH the correct Actor stayed selected after tree-open and waiting, a deliberate different-Actor selection was corrected immediately, typed draft text remained intact, and previously idle chats were corrected only when opened/switched to or used. Static review, focused tests, type-check, lint, exact Needs check, Trace and MECE are clean. Next: `Integration & Closure`. |
| 2026-12-30T13:50Z | Project Manager | — | `Integration & Closure` complete: pre-merge 7-VSIX branch build (`5a2e07ef`) live-verified by User across `jarvis` (including `Jarvis.log` proof: `14:24:12.708` set → `14:24:12.824` foreign wipe immediately restored with 0 warnings), `syspilot`, and `mycelium-update`; `merge-tree` clean, squash-merged `feature/fix-draft-agent-foreign-wipe-guard` (`5a2e07ef`) into `development` (`1f2a8651`, branch retained, 4 files `+298/−58`, zero stray `testdata/` files), generated `.syspilot/stats/fix-draft-agent-foreign-wipe-guard-stat.md`, pushed `development`, detached `Crew1` onto `development`, and released `development` and `Crew1`. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew1` | — | released |
| `development` | — | released |

## Intent

**Intent:** Fix **K198** (`actor-context` `jarvis/Project Manager/backlog.kanban.yaml`): in `0.45.2` (VS Code `1.150.0`), the Actor picker still drops back to `Agent` after opening via the ACTORS tree (`openChat`) or idle time because foreign UI `chat/draftChanged` notifications omit `agent` outside K196's short `draftSyncs` window. Run the 10 s `chat/draftChanged` watcher pre-code check and implement the User-confirmed event-driven guard in `handleNotification` (strict `always` rule, tracked in-use chats only — preserving K192+K193), initial check on `track`/open, ping-pong safety cap + `info` log, and the 3 minor K196 review follow-ups (`!env.rejectionReason`, `draftSyncs` timing / `edit.draft?.agent?.uri`, URI-encoding check). Keep the backend `message.agent` invariant. Out of scope: timer patch, new settings, eager idle-chat writes, and `/compact` helper.<br>
**Oracle:** The root cause is traced with verified evidence before implementing (including why it was not noticed earlier); a failing reproduction precedes each fix; the verified root causes are eliminated (or explicitly bounded by an approved upstream decision); and the reported symptom no longer reproduces.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ c73a7ae1 |
| **Root Cause** | Architect | Causal chain traced with verified evidence to the root cause (or a verified upstream boundary) plus why it was not noticed earlier; fix removes the verified cause or explicitly justifies containment; failing repro precedes the fix. | User | checked @ 9c5dccb9 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 47f557ff |
| **Design Review** | Developer | One round before `Implementation` (independent of `Infrastructure Impact`, sequential under single-writer `Current responsibility`): `### Design Review` records up to 3 simpler alternatives (or one row reading `"none"` when none are proposed) with what each drops, and Architect records accept/reject decisions with reasons. `n/a (reason)` is reserved for skipping the Goal itself. Exception: checked by Architect rather than Quality. | Architect | checked @ 040c64c7 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 47f557ff |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 47f557ff |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | n/a (swept README, CONTRIBUTING, user guides, packages/core README for agent mode, agent picker, custom agent, draftChanged: only the getting-started agent description; no guide describes picker or draft behavior) |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 47f557ff |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | checked @ 47f557ff |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 1f2a8651 |

## Records

### Root Cause Analysis

| # | Why? | Verified answer | Evidence |
|---|---|---|---|
| 1 | Why does the Actor picker revert to `Agent` after `openChat` or idle time on `0.45.2` even though K196 synced `chat.draft.agent.uri`? | After opening an Actor chat via the ACTORS tree (`openChat`), VS Code `1.150.0` UI sends a foreign `chat/draftChanged` notification without `agent` (`draftKeys: [text, origin, model]`) — captured live 11 s after delivery on `Admin@` (`02:21:38.609`), overwriting `draft.agent` back to `null` (4/4 tree opens vs. 3/3 background deliveries staying intact). | `actor-context` `jarvis/Lab/Research/context.md:36`; `jarvis/Project Manager/backlog.kanban.yaml:1605` |
| 2 | Why did (1) happen? | In `handleNotification` (`messagePath.ts:1069-1074`), `chat/draftChanged` only records `sync.edit` when `this.draftSyncs.get(channel)` exists — i.e., solely during the brief `syncDraftAgent` snapshot-to-echo window. Once `finally` deletes the entry (`messagePath.ts:881`), every later foreign `chat/draftChanged` without `agent` is ignored. Additionally, K196 review follow-ups remained open: (a) no `!env.rejectionReason` guard on foreign `chat/draftChanged`, (b) `draftSyncs` is registered before `snapshot(chat)` (`messagePath.ts:867-869`) and repair rounds do not check `edit.draft?.agent?.uri === uri` (`messagePath.ts:875-878`), and (c) URI comparison uses raw `===` instead of normalized `file:` comparison (`folderKey` in `protocol.ts:61-69`). | `packages/core/src/engine/ahp/messagePath.ts:860-885, 1069-1074`; `packages/core/src/engine/ahp/protocol.ts:61-69` |
| 3 | Why did (2) happen? (root cause) | K196 designed `syncDraftAgent` as a one-shot point-in-time sync with an echo-window race repair rather than a standing invariant on tracked in-use chats; it did not cache the expected agent URI on `tracked` or react to subsequent foreign `chat/draftChanged` notifications outside an in-flight sync. | `docs/design/spec_com.rst` (`DES_COM_INJECT` Picker sync K196); `packages/core/src/engine/ahp/messagePath.ts:212, 860-885` |
| D | Why wasn't it noticed earlier? | K196's unit tests (`ahp-message-path.test.ts`) only exercise foreign `chat/draftChanged` arriving *during* an in-flight `syncDraftAgent` echo window, never seconds later after `finally` removes `draftSyncs`; background deliveries without opening the tab kept `draft.agent` set (3/3), so only opening the chat via the tree exposed the delayed UI `chat/draftChanged` wipe (4/4). | `actor-context` `jarvis/Project Manager/backlog.kanban.yaml:1585, 1605` |

### Impact

Impact query: `python C:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py DES_COM_INJECT --direction both --depth 1 --flat`

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `DES_COM_INJECT` | updated | Specified the K198 event-driven foreign-wipe guard (`9c5dccb9`), then simplified per Design Review #1–#2 to one unified write-back rule (replacing `draftSyncs`/`MAX_DRAFT_REPAIRS`) and a per-chat guard map armed in `syncDraftAgent` rather than `track()` (`040c64c7`). | `040c64c7` |
| `DES_COM_AUTOMATIONS`, `DES_COM_BINDING`, `DES_COM_CLIENTMODULE`, `DES_COM_INBOX`, `REQ_COM_CHATNAME`, `REQ_COM_INJECT`, `REQ_COM_NOTIFY` | no change | Linked neighbors are unaffected; backend `message.agent` invariant remains unchanged. | `9c5dccb9` |
| `packages/core/src/engine/ahp/messagePath.ts` | affected (outside Needs script) | Implementation target: per-chat guard map armed in `syncDraftAgent`, `sameAgentUri` using `folderKey`, `!env.rejectionReason`, single unified write-back rule in `handleNotification` (when agent differs or own write is unacknowledged), ping-pong cap (5 restores / 60 s) + `info`/`warn` logging, drop `draftSyncs`/`MAX_DRAFT_REPAIRS`, and clear guard state on `forget`/`detach`. | — |
| `src/tests/ahp-message-path.test.ts` | affected (outside Needs script) | Add failing-first regression tests: delayed foreign `chat/draftChanged` without `agent` after `draftSyncs` finishes, `!env.rejectionReason`, repair round skipping redundant write when `edit.draft.agent.uri` matches, URI-encoding (`%3A`/`%40`) normalization, ping-pong cap + `warn` log, and untouched untracked/idle chats. | — |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| Enforce `draft.agent.uri` via event-driven guard on tracked (in-use) Actor chats only, with per-chat ping-pong cap (5 restores / 60 s) | Preserves K192+K193 (never touches unloaded idle chats) and eliminates the post-echo-window race without adding a timer patch or new settings. The ping-pong cap prevents an infinite write loop if VS Code UI repeatedly reverts the draft, and logs `warn` on breach. | `9c5dccb9` |
| Reuse `folderKey` (`protocol.ts`) for normalized `file:` agent URI comparison | Handles `%3A`, `%40`, and drive-letter casing differences between VS Code `draft.agent.uri` and `customizations[].uri` with an existing tested helper rather than introducing a duplicate normalizer. | `9c5dccb9` |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| On breach of the cap the chat's guard is removed; the next tree open or delivery arms it again with a fresh count. | One line, one warning, and no permanent loss of the guard after a short burst. | `fb79115a` |

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| 1. One write-back rule instead of the guard plus the K196 repair loop: in `handleNotification`, write a foreign, non-rejected draft back with the Actor agent when its agent differs **or** an own draft write for that chat is still unacknowledged. `syncDraftAgent` then checks and writes once; the ping-pong cap bounds all write-backs. A foreign edit the host takes before an own write arrives before that write's echo, so it is still restored. | `draftSyncs`/`DraftSync`, the repair loop, `MAX_DRAFT_REPAIRS`, and follow-up 2 (registration timing and the agent check in repair rounds) as separate work. | accept | Eliminates the duplicate mechanism (`draftSyncs`/`DraftSync`/`MAX_DRAFT_REPAIRS`) and resolves K196 follow-up #2 by construction; one ping-pong cap bounds all write-backs. Updated `DES_COM_INJECT`. | `040c64c7` |
| 2. Arm the guard where `syncDraftAgent` resolves the URI (a per-chat map, cleared in `forget`/`detach`); add nothing to `track()`. Every path that puts a chat in use already calls `syncDraftAgent`, including open tabs through `ensurePublished`. A URI cached on the tracked entry would be lost when a later `track()` replaces the entry. | The `findAgent` call and sync inside `track()` (which `syncDraftAgent` itself can call through `defaultChat`), and keeping the cache alive across re-tracking. | accept | Avoids re-entrancy inside `track()` (which `defaultChat()` calls) and prevents later `track()` replacements from wiping the cached URI. Updated `DES_COM_INJECT`. | `040c64c7` |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| `.github/`, `.gitignore`, `packages/`, `scripts/` | none | `git diff c73a7ae1..HEAD --stat -- .github .gitignore packages scripts` is empty. Planned edit touches only existing tracked `packages/core/src/engine/ahp/messagePath.ts` and `src/tests/ahp-message-path.test.ts`; no new tracked paths, packages, manifest entries, settings, workflows, or build steps. | — |
| Developer pin: `src/tests/ahp-message-path.test.ts:680-688` | update cap assertion | Replacing K196's `MAX_DRAFT_REPAIRS = 3` repair loop with the unified write-back rule and 5-restores / 60 s ping-pong cap (Design Review #1) breaks `writes back at most three times while the other client keeps editing`, which pins `expect(drafts(host)).toHaveLength(4)` and `session.draft?.text === 'abc'`. | — |
| Pre-code 10 s live watcher | note open | Still open per Handover log (requires one live tree-open click by the User before `Implementation`). | — |
| Worktree hygiene | note only | Pre-existing untracked `testdata/.jarvis/actors/Jarvis/` in `Crew1` was left untouched. | — |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `sphinx-build -b html -W docs docs/_build/html` | Passed (0 warnings, schema validation passed). | `9c5dccb9` |
| Architect | `npx vitest run src/tests/settle-draft-specifications.test.ts src/tests/docs-workflow.test.ts` | Passed (2/2 files, 17/17 tests). | `9c5dccb9` |
| Architect | `sphinx-build -b html -W docs docs/_build/html` (post-Design Review) | Passed (0 warnings, schema validation passed). | `040c64c7` |
| Architect | Pre-code 10 s live `chat/draftChanged` watcher on tree-open click | Not run in this headless `Crew1` Architect session (no live VS Code window/AHP watcher). Recommended via `Research@Lab` or live EDH check during `Acceptance Testing` / before merging. | — |
| Admin | `npm run lint` (`eslint --max-warnings=0`) | Passed (exit 0). | `cab0adc3` |
| Admin | `python -m sphinx -b html docs $tmp -W --keep-going -E -q` | Passed (`SPHINX_EXIT=0`, temp output deleted). | `cab0adc3` |
| Developer | Pre-code live watcher (throwaway script, metadata only) while the User opened `Tester@Crew1` and `Quality@Crew1` of this workspace via the ACTORS tree, installed core `0.45.2` | No foreign draft without agent in either open (watched 4 and 3.5 min). The only draft write was Jarvis's own on `Quality@Crew1`. So the wipe payload was not captured and repeated wiping was not observed. Read afterwards: `Quality@Crew1` of `mycelium-update`, opened via the tree shortly before, had a draft without agent although the host lists its agent file; when it lost it was not captured. | — |
| Developer | `npx vitest run src/tests/ahp-message-path.test.ts -t "K196\|K198\|picker\|agent after"` before the fix | 4 new tests failed: no write-back. | `7907807f` |
| Developer | `npm run build`; `npm run lint`; `npx vitest run --testTimeout=60000 --maxWorkers=4` | Passed: 136/136 files, 2313 passed, 3 skipped. The fix itself was not run against a live Agent Host. | `fb79115a` |
| Developer | `syspilot.needs-check --mode verification-only`, clean detached worktree of `4694979d` against merge base `dc7a3695` | Passed (exit 0); temporary worktree removed. | `4694979d` |
| Technical Writer | grep agent mode, agent picker, custom agent, draftChanged over README, CONTRIBUTING, user guides, core README | No wording needs change; docs untouched, no build needed. | — |
| Tester | `npm run compile:packages`; `node packages/pim/webview-build.js`; `npm run lint`; `npx tsc -p packages/core --noEmit` | Passed (exit 0; 0 errors, 0 warnings). | `5fe903b0` |
| Tester | `python -m sphinx -b html docs $tmp -W --keep-going -E -q` | Passed (`SPHINX_EXIT=0`, temp output deleted). | `5fe903b0` |
| Tester | `syspilot.needs-check --contract docs/changes/fix-draft-agent-foreign-wipe-guard.md --base dc7a3695 --mode verification-only` (clean detached worktree of `5fe903b0`) | Passed (`NEEDS_EXIT=0`). | `5fe903b0` |
| Tester | `npx vitest run --testTimeout=120000 --maxWorkers=2` | Passed: 136/136 files (`2313 passed, 3 skipped`, `196.68s`). | `5fe903b0` |
| Tester | Code/spec walkthrough (`messagePath.ts`, `protocol.ts`, `spec_com.rst`, `ahp-message-path.test.ts`) | Confirmed `draftGuards` is armed only in `syncDraftAgent` (not `track()`) and cleared in `forget`/`detach`, `sameAgent` reuses `folderKey` for `%3A`/`%40`/`%2E` and drive-letter casing, `handleNotification` ignores own echoes and `env.rejectionReason`, `restoreDraftAgent` restores on mismatch or unacknowledged own write (`guard.pending > 0`), and breach of 5 restores / 60 s deletes the guard and logs `warn`. Live tree-open picker check not run (no live EDH window in this headless session). | `5fe903b0` |
| Quality | `npx vitest run src/tests/ahp-message-path.test.ts --testTimeout=60000`; `npx tsc -p packages/core --noEmit`; `npm run lint` | Passed: 103/103 focused tests, core type-check exit 0, and zero-warning lint exit 0 on the exact reviewed code. | `47f557ff` |
| Quality | `syspilot.needs-check --contract docs/changes/fix-draft-agent-foreign-wipe-guard.md --base dc7a3695 --mode after-validation` | Passed on the committed Quality approval state, including accepted User Validation. | `cddc1bfd` |
| Quality | `syspilot.trace DES_COM_INJECT --direction both --depth 2` | Passed structurally with no findings. Exact 56-object neighborhood: `DES_ACTOR_ADDRESS`, `DES_ACTOR_AUTOMATIONS`, `DES_ACTOR_RECENTFILES`, `DES_ACTOR_SESSIONRESET`, `DES_ACTOR_WORKTREE`, `DES_AUT_EXECUTOR`, `DES_AUT_HEARTBEATPROVIDER`, `DES_AUT_HEARTBEAT_RESOLVER_REUSE`, `DES_AUT_JOBREG`, `DES_AUT_JOBSCHEMA`, `DES_AUT_LISTJOBS_TOOL`, `DES_AUT_OUTPUTCHANNEL`, `DES_AUT_PAUSECOMMAND`, `DES_AUT_QUEUEEXEC`, `DES_AUT_RUNJOBCOMMAND`, `DES_AUT_SCHEDULERLOOP`, `DES_AUT_STATUSBARITEM`, `DES_COM_AHPDISCOVERY`, `DES_COM_AUTOMATIONS`, `DES_COM_BINDING`, `DES_COM_CLIENTMODULE`, `DES_COM_INBOX`, `DES_COM_INJECT`, `DES_COM_LOGGING`, `DES_COM_OPEN`, `DES_COM_SESSIONCONFIG`, `DES_COM_STATE`, `DES_COM_TOOLS`, `DES_EXP_HEARTBEAT_OPENFILE`, `DES_EXP_REMINDER_OPENFILE`, `DES_MSG_AUTODELIVER_TAG`, `DES_MSG_QUEUESTORE`, `DES_MSG_REMINDERSLOOP`, `DES_MSG_REMINDERSTOOLS`, `DES_MSG_REMINDERSTORE`, `DES_MSG_REMINDERSVIEW`, `DES_RES_TOOLS`, `DOC_CORE`, `REQ_ACTOR_ADDRESS`, `REQ_ACTOR_SESSIONRESET`, `REQ_ACTOR_WORKTREE`, `REQ_COM_AUTOMATIONS`, `REQ_COM_CAPABILITY`, `REQ_COM_CHATNAME`, `REQ_COM_CLIENT`, `REQ_COM_INJECT`, `REQ_COM_NOTIFY`, `REQ_COM_OPEN`, `REQ_COM_SESSIONCONFIG`, `REQ_COM_STATE`, `REQ_MSG_QUEUE`, `REQ_RES_WAKEUP`, `US_COM_AUTHORITY`, `US_COM_DELIVERY`, `US_COM_NAME`, `US_COM_SENDER`. Semantic review found no contradiction: the guard remains inside in-use publication/open/delivery paths, preserves the no-eager-idle boundary, and leaves backend message-agent, automation and state behavior unchanged. Tool limitation `semantic-content-review-required` was discharged by this review. | `47f557ff` |
| Quality | `syspilot.mece DES_COM_INJECT --scope same-document` | Passed structurally with no findings. Exact peers: `DES_COM_AHPDISCOVERY`, `DES_COM_AUTOMATIONS`, `DES_COM_BINDING`, `DES_COM_CLIENTMODULE`, `DES_COM_INBOX`, `DES_COM_LOGGING`, `DES_COM_OPEN`, `DES_COM_SESSIONCONFIG`, `DES_COM_STATE`, `DES_COM_TOOLS`. Semantic review found no overlap, contradiction, missing coverage or responsibility collision: picker enforcement belongs to `DES_COM_INJECT`; its callers and idle-session limits remain consistently owned by the peer designs. Tool limitations: semantic review required (completed here) and structured coverage data unavailable. | `47f557ff` |
| User | Live reviewed-build EDH: open existing Actor chats via the ACTORS tree, wait, deliberately select another Actor, type draft text, and revisit previously idle chats. | Accepted: the correct Actor stayed selected, a deliberate different-Actor selection was corrected immediately, typed text remained intact, and idle chats were corrected only when opened/switched to or used. The User judged this exactly the intended behavior. | `47f557ff` |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | proceed | Architecture & Specification, Infrastructure Impact, Implementation, Acceptance Testing, User Validation | Project Manager | The event-driven guard fixes the observed foreign picker wipe without eager idle-session actions; deterministic race/cap/normalization coverage, full Acceptance Testing, exact graph checks, and live User validation all pass. No open finding remains. | `47f557ff` |
