# Change Contract: actor-mail-quick-send

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-21<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/actor-mail-quick-send<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-21T14:30Z | Project Manager | Architect | K161 initialized & released by User (unattended, User Validation n/a) — inline mail/flag quick-send button on Actor tree rows |
| 2026-12-21 15:30 | Architect | Admin | Architecture & Specification done @ 082fa92a: added `REQ_ENG_ACTORCONTEXTTAG`/`SPEC_ENG_ACTORCONTEXTTAG` (additive v2 `tagActorContext` + migrating `viewItem == jarvisActor` across core, recorder, and kanban to `viewItem =~ /^jarvisActor(:|$)/`), updated `REQ_ACTOR_MAIL`/`SPEC_ACTOR_MAIL` (`onStateChanged` callback keeps `ActorMailStatus.ts` on its 3 pinned Core API members; sibling `ActorMailQuickSend` + two workspace settings defaulting to `"new emails"` and `"new emails with Flags"` + inline `$(mail)`/`$(flag)` buttons), and updated `SPEC_CFG_MANIFEST`/`SPEC_MOD_PIM_PKG`. Fresh Sphinx (`-W`), fresh Impact query (150 IDs), and 3 spec Vitest suites (24/24) green. Next: Infrastructure Impact. |
| 2026-12-21 15:33 | Admin | Developer | Infrastructure Impact done @ 7a05b729: none (empty infra diff, 12 suites 214/214, lint and pim tsc clean, 4 expected AC-3 findings). Handoff: the `viewItem` regex migration breaks `entity-tree-context-menu.test.ts:100-103`, `reset-actor-session-requirements.test.ts:42`, `recorder-io.test.ts:341`; `pim-provider-api.test.ts:295` pins the exact `jarvis.pim.*` key list; `kanban-actor-menu-when.test.ts` parser must still match the new regex; `ActorMailStatus.ts` stays on 3 API members; Core API fakes lack `tagActorContext`. Untracked `testdata/.jarvis/actors/Jarvis/` (13:39 leftover) is not mine. |
| 2026-12-21 15:38 | Developer | Technical Writer | Implementation done @ 7d192268: additive `tagActorContext(actorId, tag)` on `JarvisCoreApi` v2 + `viewItem =~ /^jarvisActor(:|$)/` across core/recorder/kanban, `ActorMailStatus` `onStateChanged` (stays on 3 pinned Core API members) + sibling `ActorMailQuickSend`, two workspace settings (`"new emails"` / `"new emails with Flags"`), two hidden inline commands registered with literal IDs, updated pinned tests, added `src/tests/actor-mail-quick-send.test.ts`, and moved 4 Needs to `implemented`. Build, lint (0 warnings), 15 targeted Vitest suites (256/256 after literal command registration + `actorMail` push order), and `check_contract_needs.py` (exit 0) green. Next: User Documentation. |
| 2026-12-21 15:42 | Technical Writer | Quality | User Documentation done @ dc05f0a7: `pim.md` (Quick send bullet in Mail indicators, two settings rows, "five settings"), `packages/pim/README.md` and root `README.md` updated; `core.md` unaffected (regex `viewItem` rule is internal); docs build and disclosure test green. Written from specs and handoff, not seen live. Next: Quality Review. |
| 2026-12-21 15:43 | Quality | Tester | Acceptance Testing is still open; handing over to Tester@Crew1 for Acceptance Testing (domain checks, adversarial walkthroughs, button placement/wording check, full Vitest suite gate) before Quality Review. |
| 2026-12-21 15:49 | Tester | Quality | Acceptance Testing done @ dc05f0a7 (code 7d192268): build, lint (0 warnings), `check_contract_needs.py` (exit 0), zero stray `viewItem == jarvisActor`, adversarial walkthrough + doc button-placement/wording check (all match `pim.md`), and full Vitest gate (128/128 files, 2146 passed, 3 skipped; zero flakes). Live EDH click-through not run by Tester. Next: Quality Review. |
| 2026-12-21 15:53 | Quality | Project Manager | Quality Review `proceed` (`USER REVIEW REQUIRED` for DDR-1). All 5 Quality-owned Goals checked; MECE/Trace (6 Needs, 0 findings, 0 unresolved) and semantic review passed; `check_contract_needs.py` exit 0. Next: Integration & Closure. |
| 2026-12-21 15:55 | Project Manager | — | Closed: squash `9f60f531` on `development`, statistics recorded, pushed to `origin/development`. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew1` | Project Manager | held |
| `development` | Project Manager | not held |

## Intent

**User story:** As a Jarvis user monitoring Actors with incoming Outlook mail, I want a one-click inline button on any Actor tree row that has unread mail or an open flag (reusing the `mail` / `flag` icon while keeping the existing row indicator), so that clicking it opens/focuses the Actor's session and sends a configurable prompt (`"new emails"` or `"new emails with Flags"` by default) without typing it manually (K161).<br>
**Scope:** Included (K161): `packages/core` (minimal opt-in mechanism so add-on modules can expose Actor row inline-action state/context tokens or dispatch focus+send without breaking existing `viewItem == jarvisActor` `when` clauses — Architect to decide the cleanest core API vs. `contextValue` convention); `packages/pim` (two workspace settings for the message texts, defaults `"new emails"` for unread-only and `"new emails with Flags"` when flagged; inline `view/item/context` action(s) with `$(mail)` / `$(flag)` shown only when the Actor has unread mail or an open flag, keeping the existing `ActorMailStatus` indicator intact; click opens/focuses the Actor session and sends the matching message — even if the session is already open or not yet opened); matching specs (`docs/`), user docs, and unit/acceptance tests. Excluded: changing mail indicator priority tiers (K128), Outlook COM changes, or auto-sending without clicking.<br>
**Observable outcome:** Actors with unread mail (no open flag) show an inline `$(mail)` button; Actors with an open flag show an inline `$(flag)` button; Actors with neither show no button. Existing row indicators remain unchanged. Clicking the button focuses/opens the Actor session and sends the configured unread or flagged message (defaults `"new emails"` / `"new emails with Flags"`). Existing `viewItem == jarvisActor` menu entries remain intact. Strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `npm run build`, `scripts/check_contract_needs.py` (exit 0 with `User Validation: n/a`), and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 8b7fcaae |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 082fa92a |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 7a05b729 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 7d192268 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ dc05f0a7 |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ dc05f0a7 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 9f60f531 |

## Records

### Impact

Impact query: `python C:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py <START> --direction both --depth 2 --flat` (against freshly built `docs/_build/html/needs_id/` from `sphinx-build -W --keep-going -E`) for `<START>` in `REQ_ENG_ACTORCONTEXTTAG`, `SPEC_ENG_ACTORCONTEXTTAG`, `REQ_ACTOR_MAIL`, `SPEC_ACTOR_MAIL` (150 unique IDs total, union of results plus start IDs).

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_ENG_ACTORCONTEXTTAG`, `SPEC_ENG_ACTORCONTEXTTAG` | new (`approved`) | Additive `JarvisCoreApi` v2 `tagActorContext(actorId, tag)` emitting colon-delimited `contextValue` sub-tags (untagged remains exact `jarvisActor`) and migrating all `viewItem == jarvisActor` clauses in core, recorder, and kanban to `viewItem =~ /^jarvisActor(:|$)/`. | 082fa92a |
| `REQ_ACTOR_MAIL`, `SPEC_ACTOR_MAIL` | update (`approved`) | AC-21 adds inline `$(mail)` / `$(flag)` quick-send buttons via sibling `ActorMailQuickSend` + `ActorMailStatus.onStateChanged` (keeps `ActorMailStatus.ts` on its 3 pinned Core API members); two workspace settings default to `"new emails"` and `"new emails with Flags"`. | 082fa92a |
| `SPEC_CFG_MANIFEST`, `SPEC_MOD_PIM_PKG` | update (wording) | Updated `"Jarvis PIM"` settings group listing to include `jarvis.pim.mail.quickSendUnreadText` and `jarvis.pim.mail.quickSendFlaggedText`. | 082fa92a |
| `DOC_CORE`, `DOC_PIM` | user-doc update (Technical Writer) | Document the inline mail/flag quick-send buttons and the two configurable message-text settings in `docs/user guides/pim.md` (and note regex base rule only if relevant in `core.md`). | — |
| `AC_ACTOR_MAIL_FLAG_JOURNEY`, `AC_ACTOR_MAIL_MARKS_JOURNEY`, `AC_ACTOR_MAIL_OUTLOOK_JOURNEY` | unaffected | Existing indicator journeys remain valid; existing row indicators are unchanged. | — |
| `MOD_PIM`, `US_ACTOR_ACTIVITY`, `US_ACTOR_MAIL`, `US_ACTOR_TREE`, `US_COM_FIND`, `US_EXP_SIDEBAR`, `US_MOD_INSTALL`, `US_PIM_CATEGORIES`, `US_PIM_DEFAULTACTOR`, `US_PIM_MAILREAD`, `US_PIM_MAILSCOPE`, `US_PIM_PROVIDER_API`, `US_PIM_TASKS`, `US_REC_CAPTURE` | unaffected | L0 stories and module container stay outcome-only and valid. | — |
| `REQ_ACTOR_ACTIVATION`, `REQ_ACTOR_ADDRESS`, `REQ_ACTOR_AUTOMATIONS`, `REQ_ACTOR_CONTEXTACTIONS`, `REQ_ACTOR_CREATE`, `REQ_ACTOR_CREATETOOL`, `REQ_ACTOR_FILES_TREE`, `REQ_ACTOR_RECENTFILES`, `REQ_ACTOR_SCHEMA`, `REQ_ACTOR_TREE`, `REQ_ACTOR_WORKTREE`, `REQ_AUT_JOBREG`, `REQ_CFG_FOLDERPATHS`, `REQ_CFG_GROUPS`, `REQ_CFG_SCANINTERVAL`, `REQ_COM_CHATNAME`, `REQ_COM_CLIENT`, `REQ_COM_STATE`, `REQ_ENG_ACTORCHILDREN`, `REQ_ENG_ACTORINDICATOR`, `REQ_ENG_ACTORLIST`, `REQ_ENG_ACTORMARK`, `REQ_ENG_CONTRACT`, `REQ_ENG_TOOLNS`, `REQ_ENG_WORKTREEROOT`, `REQ_EXP_REACTIVECACHE`, `REQ_EXP_TREEREFRESH`, `REQ_EXP_TREEVIEW`, `REQ_KAN_DISCOVER`, `REQ_MOD_ADDONS`, `REQ_MOD_READINESS`, `REQ_MOD_SKILL_PROVISION`, `REQ_MOD_ZEROTRACE`, `REQ_OLK_CALENDAR`, `REQ_OLK_CATENABLE`, `REQ_OLK_COMBRIDGE`, `REQ_OLK_ENABLE`, `REQ_OLK_MAILATTACHMENT`, `REQ_OLK_MAILDISCOVER`, `REQ_OLK_MAILREAD`, `REQ_OLK_MAILWRITE`, `REQ_OLK_SCOPEMODE`, `REQ_OLK_SCOPESYNC`, `REQ_OLK_TASKENABLE`, `REQ_OLK_TASKPROVIDER`, `REQ_OLK_WORKER`, `REQ_PIM_API`, `REQ_PIM_CALENDAR`, `REQ_PIM_CALENDARTOOL`, `REQ_PIM_CATTOOL`, `REQ_PIM_CATVIEW`, `REQ_PIM_DEFAULTACTOR`, `REQ_PIM_MAILATTACHMENT`, `REQ_PIM_MAILDISCOVER`, `REQ_PIM_MAILPROVIDER`, `REQ_PIM_MAILSKILL`, `REQ_PIM_MAILTOOL`, `REQ_PIM_MAILWRITE`, `REQ_PIM_SYNCFINDINGS`, `REQ_PIM_TASKEDITOR`, `REQ_PIM_TASKTOOL`, `REQ_REC_BUTTON` | unaffected | Outside K161 scope; `indicateActor` priority tiers, Outlook COM, calendar, tasks, and recorder/kanban behavior stay unchanged. | — |
| `SPEC_ACTOR_ADDRESS`, `SPEC_ACTOR_AUTOMATIONS`, `SPEC_ACTOR_CONTEXTMENU`, `SPEC_ACTOR_CREATE`, `SPEC_ACTOR_FILES`, `SPEC_ACTOR_RECENTFILES`, `SPEC_ACTOR_SCANNER`, `SPEC_ACTOR_SESSIONRESET`, `SPEC_ACTOR_TREE`, `SPEC_ACTOR_WHOAMI`, `SPEC_ACTOR_WORKTREE`, `SPEC_AUT_HEARTBEAT_RESOLVER_REUSE`, `SPEC_AUT_JOBREG`, `SPEC_CFG_PATHRESOLVER`, `SPEC_COM_OPEN`, `SPEC_COM_STATE`, `SPEC_DEV_ACTIVATION`, `SPEC_ENG_ACTORCHILDREN`, `SPEC_ENG_ACTORINDICATOR`, `SPEC_ENG_ACTORLIST`, `SPEC_ENG_ACTORMARK`, `SPEC_ENG_API`, `SPEC_ENG_REGISTER_TOOL`, `SPEC_EXP_COLLAPSEALL`, `SPEC_EXP_EXTENSION`, `SPEC_EXP_TREEREFRESH`, `SPEC_FLOW_ARCHIVEWATCH`, `SPEC_FLOW_DATASERVICE`, `SPEC_FLOW_LOGVIEWER`, `SPEC_FLOW_REQUEUE`, `SPEC_FLOW_WEBVIEW`, `SPEC_KAN_CREATE`, `SPEC_KAN_DISCOVER`, `SPEC_MOD_FLOW_PKG`, `SPEC_MOD_PIM_OLK_PKG`, `SPEC_MOD_SKILL_PROVISION`, `SPEC_OLK_ACTORMAIL`, `SPEC_OLK_CALENDAR`, `SPEC_OLK_CATENABLE`, `SPEC_OLK_MAILATTACHMENT`, `SPEC_OLK_MAILDISCOVER`, `SPEC_OLK_MAILREAD`, `SPEC_OLK_MAILWRITE`, `SPEC_OLK_SCOPEMODE`, `SPEC_OLK_SCOPESYNC`, `SPEC_OLK_SETTINGS`, `SPEC_OLK_TASKENABLE`, `SPEC_OLK_WORKER`, `SPEC_PIM_API`, `SPEC_PIM_CALENDAR`, `SPEC_PIM_CALENDARTOOL`, `SPEC_PIM_CALENDARVIEW`, `SPEC_PIM_DEFAULTACTOR`, `SPEC_PIM_IMAILPROVIDER`, `SPEC_PIM_MAILATTACHMENT`, `SPEC_PIM_MAILDISCOVER`, `SPEC_PIM_MAILSKILL`, `SPEC_PIM_MAILTOOL`, `SPEC_PIM_MAILWRITE`, `SPEC_PIM_SYNCFINDINGS`, `SPEC_REC_BUTTON`, `SPEC_REC_DISPATCH`, `SPEC_REL_PKGCONTRACT` | unaffected | Existing specs remain valid; `JarvisCoreApi` stays v2. | — |
| **Outside script reach:** `packages/core/package.json`, `packages/recorder/package.json`, `packages/kanban/package.json` | implementation (Developer) | Update every `viewItem == jarvisActor` clause to `viewItem =~ /^jarvisActor(:|$)/` so tagged Actors retain all existing menu actions. | — |
| **Outside script reach:** `packages/core/src/engine/core/types.ts`, `coreApi.ts`, `packages/core/src/engine/actors/actorTreeProvider.ts` | implementation (Developer) | Add additive `tagActorContext` API and `_contextTags` rendering/disposal. | — |
| **Outside script reach:** `packages/pim/package.json`, `src/ActorMailStatus.ts`, `src/ActorMailQuickSend.ts`, `src/extension.ts` | implementation (Developer) | Add `onStateChanged` callback on `ActorMailStatus`, sibling `ActorMailQuickSend`, two settings, two hidden commands, and inline `$(mail)` / `$(flag)` menu entries. | — |
| **Outside script reach:** `src/tests/` actor-context-tag and mail-quick-send tests | tests (Developer / Tester) | Cover tag validation/dedup/disposal, regex base-rule match across core/recorder/kanban manifests, inline command focus+send, empty-setting warning, and keeping `ActorMailStatus.ts` on 3 Core API members. | — |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| ADR-1: Add additive `tagActorContext(actorId, tag)` on `JarvisCoreApi` v2 and migrate all `viewItem == jarvisActor` clauses across core, recorder, and kanban to `viewItem =~ /^jarvisActor(:|$)/`. | Reuses the repo's established `jarvisActorFile` colon sub-tag convention while keeping core free of mail/PIM logic, preserving `indicateActor`'s exact signature, and leaving untagged rows as exact `jarvisActor`. | 082fa92a |
| ADR-2: Emit mail-state updates via an optional `onStateChanged` callback on `ActorMailStatus` consumed by sibling `ActorMailQuickSend`, rather than calling `tagActorContext` inside `ActorMailStatus.ts`. | Preserves the pinned `pim-actor-mail-indicators.test.ts` invariant that `ActorMailStatus.ts` calls only `listActors`, `onDidScanActors`, and `indicateActor`. | 082fa92a |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| DDR-1: **USER REVIEW REQUIRED:** Two workspace-scoped settings (`scope: "resource"`): `jarvis.pim.mail.quickSendUnreadText` (default `"new emails"`) and `jarvis.pim.mail.quickSendFlaggedText` (default `"new emails with Flags"`); empty trimmed text warns and sends nothing. | Exact defaults from User Intent; avoids sending blank messages on accidental blank config. | 082fa92a |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| CI, workflows, packaging, `.gitignore`, `.vscode`, `test-environments` | none | New `packages/pim/src/ActorMailQuickSend.ts` is reached by the existing `packages/pim` `build.js` entry (`src/extension.ts`); `git check-ignore -v` reports it and the planned test not ignored; core `types.ts`/`coreApi.ts`/`actorTreeProvider.ts` are already bundled. Manifest edits (two `jarvis.pim.mail.quickSend*Text` settings, two hidden commands, `view/item/context` entries, `viewItem` regex migration in core, recorder and kanban) are static Developer edits, pattern source `jarvis.refreshHeartbeat`/`view/title` (K154), no CI or tooling change. `git grep` for `viewItem`/`jarvisActor` over `test-environments`, `scripts`, `.github/workflows` finds nothing. `git diff <base> HEAD --stat` over `.github .gitignore packages scripts .vscode test-environments package.json package-lock.json` is empty. | 7a05b729 |
| Tests the Change will break (Developer handoff) | named | The `viewItem == jarvisActor` to `viewItem =~ /^jarvisActor(:\|$)/` migration breaks exact-string pins: `entity-tree-context-menu.test.ts:100-103` (`toContainEqual`/`when ===`), `reset-actor-session-requirements.test.ts:42` (`toBe`), `recorder-io.test.ts:341` (`toContain('viewItem == jarvisActor')`). `pim-provider-api.test.ts:295` pins the exact `jarvis.pim.*` settings key list (add the two keys). `kanban-actor-menu-when.test.ts` parser only knows `viewItem =~ /re/` and `==` joined by `\|\|` and strips the outer `(`/`)`: the new `(:\|$)` regex parses, but keep the `jarvisActorFile*`/`jarvisActorRecent*` negatives green and match against `jarvisActor` and a tagged `jarvisActor:mail`. `pim-actor-mail-indicators.test.ts:61-64` pins `ActorMailStatus.ts` to `indicateActor`, `listActors`, `onDidScanActors` (ADR-2 keeps it so; `onStateChanged` is not an API call), and `:52-55` pins `JarvisCoreApi` version 2 and the `indicateActor` signature, so add `tagActorContext` additively. Test fakes of the Core API (`actor-mail.test.ts:78`, `pim-provider-api.test.ts:131-211`, `pim-provider-lifecycle-system.test.ts:35`, `pim-tasks-in-actors.test.ts:126`) lack `tagActorContext`, so `ActorMailQuickSend` must be constructed only from its own tests. `__mocks__/vscode.ts` has no config `update`/view-state driver; use a local stub for `getConfiguration`. | 7a05b729 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Admin | `git diff <base> HEAD --stat -- .github .gitignore packages scripts .vscode test-environments package.json package-lock.json` | Empty (K161 Architecture commits touch only `docs/` and the Contract). | 7a05b729 |
| Admin | `npx vitest run --testTimeout=60000 actor-mail pim-actor-mail pim-provider-api entity-tree-context-menu kanban-actor-menu recorder-io reset-actor-session ui-improvements actor-mark manifest-invariant ahp-interface-surface` | 12 files, 214/214 tests passed. | 7a05b729 |
| Admin | `npm run lint`; `npx tsc -p packages/pim --noEmit` | 0 errors, 0 warnings; type-check clean. | 7a05b729 |
| Admin | `python scripts/check_contract_needs.py --contract docs/changes/actor-mail-quick-send.md --base <merge-base>` | Exit 1 with only the 4 expected AC-3 `approved` findings (`REQ_ACTOR_MAIL`, `REQ_ENG_ACTORCONTEXTTAG`, `SPEC_ACTOR_MAIL`, `SPEC_ENG_ACTORCONTEXTTAG`); advance to `implemented` during Implementation. | 7a05b729 |
| Architect | `sphinx-build -b html docs docs\_build\html -W --keep-going -E -q` | Exit 0, zero warnings (intersphinx lines filtered). | 082fa92a |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | 3 files passed, 24/24 tests passed. | 082fa92a |
| Developer | `npm run build`; `npx tsc -p packages/pim --noEmit`; `npm run lint` | Exit 0 (`--max-warnings=0`). | 7d192268 |
| Developer | `npx vitest run --testTimeout=60000 actor-mail-quick-send actor-mail pim-actor-mail pim-provider-api entity-tree-context-menu kanban-actor-menu recorder-io reset-actor-session ui-improvements actor-mark manifest-invariant ahp-interface-surface pim-mail-api contributed-commands-registered` (and re-run `contributed-commands-registered` + `pim-actor-mail-indicators`) | 15 files passed, 256/256 tests passed (31/31 on rerun after registering quick-send commands with literal IDs and placing `actorMail` first in `subscriptions.push`). | 7d192268 |
| Developer | `python scripts/check_contract_needs.py --contract docs/changes/actor-mail-quick-send.md --base 8b7fcaae078c4f16bd0394f72cb35b3ed1c891c7` | Exit 0, zero findings. | 7d192268 |
| Technical Writer | `docs\build.ps1 -Clean`; `npx vitest run src/tests/extension-readiness-disclosure.test.ts` | Build exit 0; 7/7 passed. | dc05f0a7 |
| Tester | `npm run build`; `npm run lint` | Both exit 0; 0 warnings (`--max-warnings=0`). | dc05f0a7 |
| Tester | `npx vitest run --testTimeout=60000 --maxWorkers=2` | 128/128 files passed (2146 passed, 3 skipped); zero flakes. | dc05f0a7 |
| Tester | `python scripts/check_contract_needs.py --contract docs/changes/actor-mail-quick-send.md --base 8b7fcaae078c4f16bd0394f72cb35b3ed1c891c7` | Exit 0, zero findings. | dc05f0a7 |
| Tester | Grep `viewItem == jarvisActor\b` over `packages/` & walkthrough of `ActorMailQuickSend.ts`, `ActorMailStatus.ts`, `actorTreeProvider.ts`, `packages/pim/package.json`, `packages/pim/src/extension.ts`, and `docs/user guides/pim.md` | Zero stray `viewItem == jarvisActor` matches. Verified `inline@1` `$(mail)`/`$(flag)` buttons match `pim.md` wording ("on the right of the row", default texts `"new emails"` / `"new emails with Flags"`, empty-text warning sends nothing, `openSession` then `sendMessage` with `actor.address || actor.name`), duplicate-tag disposal refcount, and `ActorMailStatus.ts` stays on 3 pinned Core API members. Live EDH click-through not run by Tester. | dc05f0a7 |
| Quality | `analyze_mece.py <NEED> --scope same-document` and `analyze_trace.py <NEED> --direction both --depth 2` across all 6 changed Needs (`REQ_ENG_ACTORCONTEXTTAG`, `SPEC_ENG_ACTORCONTEXTTAG`, `REQ_ACTOR_MAIL`, `SPEC_ACTOR_MAIL`, `SPEC_CFG_MANIFEST`, `SPEC_MOD_PIM_PKG`) + semantic review of diff (`8b7fcaae..dc05f0a7`) | Full for stated scope: 0 MECE findings, 0 Trace findings, 0 unresolved targets; REQ → SPEC → code → manifests → tests → user docs semantically consistent. | dc05f0a7 |
| Quality | `python scripts/check_contract_needs.py --contract docs/changes/actor-mail-quick-send.md --base 8b7fcaae078c4f16bd0394f72cb35b3ed1c891c7` | Exit 0, zero findings. | 29d1cca1 |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | — | Quality Review | Quality | `proceed` (`USER REVIEW REQUIRED`: DDR-1 workspace settings `jarvis.pim.mail.quickSendUnreadText` default `"new emails"` and `jarvis.pim.mail.quickSendFlaggedText` default `"new emails with Flags"`). All 5 Quality-owned Goals checked; `check_contract_needs.py` exit 0. | dc05f0a7 |
