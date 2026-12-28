# Change Contract: fix-agent-mode-clear-and-picker-sync

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-28<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/fix-agent-mode-clear-and-picker-sync<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-28T21:12Z | Project Manager | Architect@Crew1 | User approved `Intent & Release` (`checked @ a05af852`, `autonomous`). Next: `Root Cause` + `Architecture & Specification`; return verified Why-chain (incl. row `D`) and proposed fix in plain chat before `Implementation`. |
| 2026-12-28T21:17Z | Architect@Crew1 | Project Manager@ | `Root Cause` and `Architecture & Specification` `done @ 04023fe8`. Isolated upstream VS Code 1.150 `_sendTurnMessage` unconditional `changeAgent(chat, a.agent)` and picker reading `chat.draft.agent.uri`; Jarvis `automations.ts` and `messagePath.ts` already attach `message.agent`. Specified 3-place best-effort check-then-set `chat/draftChanged` picker sync in `DES_COM_INJECT`, `DES_COM_BINDING`, `DES_COM_TOOLS`. Returning for User check of `Root Cause` before `Implementation`. |
| 2026-12-28T21:22Z | Project Manager | Developer@Crew1 | User approved `Root Cause` (`checked @ 04023fe8`). Next: `Design Review`, then `Infrastructure Impact` (`Admin@Crew1`) and `Implementation`. |
| 2026-12-28T21:25Z | Developer@Crew1 | Architect@Crew1 | `Design Review` `done @ 6825b0bf`: one suggestion (keep the sync wiring inside `messagePath.ts`); typing-during-delivery risk recorded for `Acceptance Testing`. Next: Architect decision, then `Infrastructure Impact` and `Implementation`. |
| 2026-12-28T21:26Z | Architect@Crew1 | Admin@Crew1 | `Design Review` `checked @ 556dad31`: accepted #1 (keep `syncDraftAgent(session)` private inside `messagePath.ts`, updated `DES_COM_INJECT` at `556dad31`). Strict Sphinx (`-W`) passed. Next: `Infrastructure Impact`, then `Implementation`. |
| 2026-12-28T21:26Z | Admin@Crew1 | Developer@Crew1 | `Infrastructure Impact` `done @ 1bd953e8`: no infra/manifest/workflow changes; Developer pin recorded for `ahp-message-path.test.ts:640-641,1118-1119,1435`. Next: `Implementation`. |
| 2026-12-28T21:32Z | Developer@Crew1 | Architect@Crew1 | `Implementation` `done @ 961ba082` (failing tests first at `5ebcaca4`; full suite and Needs check green). Next: sync two sentences, then `User Documentation`: (1) `DES_COM_INJECT` draft fallback (see DDR); (2) `DES_COM_BINDING` step 2 places the sync before the title, the code syncs after it because the Actor name is read from the tracked title. |
| 2026-12-28T21:33Z | Architect@Crew1 | Technical Writer@Crew1 | Synced `DES_COM_INJECT` draft fallback and `DES_COM_BINDING` step 3 order (`204f09ac`); strict Sphinx (`-W`) passed. Next: `User Documentation`. |
| 2026-12-28T22:40Z | Technical Writer@Crew1 | Tester@Crew1 | `User Documentation` `n/a`: sweep found no guide wording on agent-mode retention or the picker. Next: `Acceptance Testing`. |
| 2026-12-28T21:36Z | Tester@Crew1 | Quality@Crew1 | `Acceptance Testing` `done @ 4df8c55e`. Compile, webview build, lint, type-check, strict Sphinx, `syspilot.needs-check`, and code/spec walkthrough passed. Full Vitest: 135/136 (`2307 passed, 3 skipped, 1 failed`); lone failure was known Windows `EPERM` flake in `resource-mutex.test.ts` (passed solo 22/22). No live Agent Host run (typing-during-delivery risk stays open for live check). Next: Quality review. |
| 2026-12-28T21:39Z | Quality@Crew1 | Developer@Crew1 | Quality round 1 found a major stale whole-draft overwrite race in `syncDraftAgent`: User edits after its snapshot can be replaced by `chat/draftChanged`. Static gates and existing tests pass but do not exercise the interleaving. Next: make picker sync race-safe, add deterministic regression coverage, and update the specification if the settled behavior changes. |
| 2026-12-28T21:46Z | Developer@Crew1 | Architect@Crew1 | `Implementation` `done @ 8a010ba4`: Quality finding 1 resolved by the bounded repair you approved (build, lint, full suite and Needs check green). Next: the one sentence in `DES_COM_INJECT`, then `Quality@Crew1` review. `Acceptance Testing` (`4df8c55e`) predates this code change. |
| 2026-12-28T21:47Z | Architect@Crew1 | Quality@Crew1 | Documented the bounded 3-round draft-race repair in `DES_COM_INJECT` (`604ed6db`); strict Sphinx (`-W`) passed. Next: Quality review. |
| 2026-12-28T22:12Z | Quality@Crew1 | Tester@Crew1 | Quality round 2 cleared the implementation finding with focused/static gates and live VS Code 1.150 EDH evidence. The initial sync plus at most 3 repair write-backs matches the bounded design. Next: rerun independent Acceptance Testing against the post-fix implementation (`8a010ba4`) and return to Quality. |
| 2026-12-28T22:23Z | Tester@Crew1 | Quality@Crew1 | `Acceptance Testing` `done @ cdf7662c` (post-fix implementation `8a010ba4`, spec sync `604ed6db`). Compile, webview build, lint, type-check, strict Sphinx, `syspilot.needs-check`, and bounded-repair walkthrough passed. Full Vitest: 135/136 (`2309 passed, 3 skipped, 1 failed`); lone failure was known Windows `EPERM` flake in `kanban-write-handlers.test.ts` T-9b (passed solo 27/27, 1 skipped). Next: final Quality approval. |
| 2026-12-28T22:24Z | Quality@Crew1 | Project Manager | Quality round 3: all Quality-owned active Goals checked at `3f5a5da5`; deterministic and live evidence clear the picker-sync and draft-race findings; final judgment `proceed`. Next: integration and closure. |
| 2026-12-28T22:25Z | Project Manager | — | `Integration & Closure` complete: `merge-tree` clean, squash-merged `feature/fix-agent-mode-clear-and-picker-sync` (`ddb96742`) into `development` (`febb8fc6`, branch retained, 4 files `+322/−9`, zero stray `testdata/` files), generated `.syspilot/stats/fix-agent-mode-clear-and-picker-sync-stat.md`, pushed `development`, detached `Crew1` onto `development`, and released `development` and `Crew1`. (`Research@Lab` invited to compare against prototype.) |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew1` | — | released |
| `development` | — | released |

## Intent

**Intent:** Fix **K196** (`actor-context` `jarvis/Project Manager/backlog.kanban.yaml`): Actor chats lose their custom agent mode on turns without `message.agent` (e.g. Heartbeat, Reminder, `/compact`) and the VS Code picker shows `Agent` even when `provider_data.agent` is set. Isolate Jarvis-side causes (`automations.ts`, `messagePath.ts`) vs. VS Code `1.150.0` automation runner, and apply the User-confirmed 3-place `chat/draftChanged` check-then-set picker sync (new chat, `openActorChat`, `deliverMessages`/`ensurePublished`; never eager on unloaded idle chats). Out of scope: `/compact` helper, upstream VS Code changes, and native Agents-list opens before next Jarvis delivery/tree open.<br>
**Oracle:** The root cause is traced with verified evidence before implementing (including why it was not noticed earlier); a failing reproduction precedes each fix; the verified root causes are eliminated (or explicitly bounded by an approved upstream decision); and the reported symptom no longer reproduces.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ a05af852 |
| **Root Cause** | Architect | Causal chain traced with verified evidence to the root cause (or a verified upstream boundary) plus why it was not noticed earlier; fix removes the verified cause or explicitly justifies containment; failing repro precedes the fix. | User | checked @ 04023fe8 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 3f5a5da5 |
| **Design Review** | Developer | One round before `Implementation` (independent of `Infrastructure Impact`, sequential under single-writer `Current responsibility`): `### Design Review` records up to 3 simpler alternatives (or one row reading `"none"` when none are proposed) with what each drops, and Architect records accept/reject decisions with reasons. `n/a (reason)` is reserved for skipping the Goal itself. Exception: checked by Architect rather than Quality. | Architect | checked @ 556dad31 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 3f5a5da5 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 3f5a5da5 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | n/a (swept README, CONTRIBUTING, user guides, packages/core README for agent mode, picker, custom agent, draftChanged: only unrelated pickers and getting-started agent description; no guide describes agent-mode retention) |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 3f5a5da5 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ febb8fc6 |

## Records

### Root Cause Analysis

| # | Why? | Verified answer | Evidence |
|---|---|---|---|
| 1 | Why do Actor chats lose their custom agent mode (`chats_v2.provider_data.agent` cleared) on Heartbeat, Reminder, and Jarvis/client turns? | Upstream VS Code `1.150` `_sendTurnMessage` guards `model` but calls `changeAgent(chat, a.agent)` unconditionally: any turn whose message omits `agent` (UI typing while picker reads `Agent`, `/compact`, or an automation run without `message.agent`) wipes `chats_v2.provider_data.agent`. On the Jarvis side, a turn only omits `message.agent` when `findAgent`/`resolveAgent` finds no listed agent (e.g., missing front-matter `description` or timeout). | `actor-context` `origin/main:jarvis/Lab/Research/context.md:36` (live-verified VS Code `1.150`: Heartbeat `09:12:17`, `Crew2` `/compact` `12-27 14:16`); `packages/core/src/engine/ahp/messagePath.ts:766-802`; `packages/core/src/engine/ahp/automations.ts:283-310` |
| 2 | Why did (1) happen? (isolate Jarvis `automations.ts` / `messagePath.ts` vs. VS Code `1.150.0` automation runner) | **Jarvis side:** `automations.ts:283-310` already resolves and attaches `message.agent = { uri: agent }` on `automation/createRequested`, and `messagePath.ts:776,801` already attaches `message.agent = { uri: agent }` on `chat/pendingMessageSet` (neither drops `agent` when `findAgent`/`resolveAgent` succeeds). **Upstream VS Code `1.150` boundary:** `_sendTurnMessage` calls `changeAgent(chat, a.agent)` unconditionally even when `a.agent` is omitted, instead of guarding it like `model`. Note: `actor-context` pull was blocked by unrelated uncommitted `syspilot/Lab/Research/context.md`, and `agentHostMain.js` is not at the default local Windows install path; evidence above is taken from `origin/main:jarvis/Lab/Research/context.md:36` and direct Jarvis source inspection. | `packages/core/src/engine/ahp/automations.ts:283-310`; `packages/core/src/engine/ahp/messagePath.ts:758-811`; `src/tests/ahp-automations.test.ts:367-389` |
| 3 | Why does the VS Code picker show `Agent` even when `provider_data.agent` is set? | The VS Code `1.150` picker UI reads `chat.draft.agent.uri` (`_reconcileDraftAgent`), **not** `chats_v2.provider_data.agent`. Jarvis never dispatches `chat/draftChanged` with `draft.agent.uri`, so the picker stays on `Agent`; the User's next direct message therefore carries no `message.agent` and triggers row (1). Live-verified fix: sending `chat/draftChanged` with `{ ...(state.draft ?? {}), agent: { uri } }` flips the picker live while preserving `text`/`origin`/`model` (0 rejections, 0 tokens). | `actor-context` `origin/main:jarvis/Lab/Research/context.md:36`; `grep` for `draftChanged` across `packages/core/src/engine/ahp` (0 matches) |
| D | Why wasn't it noticed earlier? | Unit tests mock the Agent Host and verify only that Jarvis attaches `message.agent` on outgoing `chat/pendingMessageSet` and `automation/createRequested` payloads — never exercising `_sendTurnMessage` / `_reconcileDraftAgent` or the picker UI. `DES_COM_INJECT` also already worked around "the host does not keep the agent for later messages" (`FI-2026-10-28`) by re-attaching `message.agent` on every Jarvis delivery, hiding the picker drift until non-Jarvis turns (UI typing, `/compact`, host-run automations) wiped `provider_data.agent`. | `src/tests/ahp-automations.test.ts:367-389`; `docs/design/spec_com.rst` (`DES_COM_INJECT` Agent section) |

### Impact

Impact query: `python C:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py <ID> --direction both --depth 1 --flat` for `<ID>` in `DES_COM_AUTOMATIONS`, `DES_COM_INJECT`, `DES_COM_BINDING`, `DES_COM_TOOLS`

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `DES_COM_INJECT` | updated | Added **Picker sync (K196, `chat/draftChanged`)** (`04023fe8`), narrowed to private `syncDraftAgent(session)` inside `messagePath.ts` (`556dad31`), synced empty-draft fallback (`204f09ac`), and documented the bounded 3-round draft-race repair (`604ed6db`). | `604ed6db` |
| `DES_COM_BINDING` | updated | Moved the check-then-set `chat/draftChanged` sync to step 3 (after setting the title, since `syncDraftAgent` reads the tracked title). | `204f09ac` |
| `DES_COM_TOOLS` | updated | Noted that `ensurePublished` (strictly lazy / in-use per K192) also triggers best-effort check-then-set `chat/draftChanged` when an Actor name is known. | `04023fe8` |
| `DES_COM_AUTOMATIONS` | no change | `automations.ts:283-310` already attaches `message.agent = { uri: agent }` via `resolveAgent`. | — |
| All other `DES_*`, `REQ_*`, `US_*` returned by the query | no change | Linked neighbors outside the picker-sync helper; no spec edit required. | `04023fe8` |
| `packages/core/src/engine/ahp/messagePath.ts` | affected (outside Needs script) | Implementation target: add private best-effort check-then-set `syncDraftAgent(session)` reading the tracked title, called from `findOrCreate`, `ensurePublished`, and `publishToSession`. | — |
| `packages/core/src/engine/ahp/client.ts` | no change | No new public seam needed (Design Review #1 keeps sync inside `messagePath.ts`). | `556dad31` |
| `packages/core/src/extension.ts` | no change | `openChat` already calls `publishTools(session)` → `publishToSession(session)` and `ensureActorChat` → `findOrCreate`. | `556dad31` |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| Contain VS Code 1.150 picker drift with best-effort check-then-set `chat/draftChanged` at 3 in-use sites only (`createChat`, `openActorChat`, `deliverMessages`/`ensurePublished`) | Upstream `_sendTurnMessage` unconditional `changeAgent` and `_reconcileDraftAgent` reading `chat.draft.agent.uri` are outside Jarvis's repo. Merging `{ ...(state.draft ?? {}), agent: { uri } }` only when the URI differs preserves `text`/`origin`/`model` (0 tokens) and avoids loading idle unloaded chats (preserving K192). | `04023fe8` |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| A chat without a draft gets `{ text: '', origin: { kind: 'user' }, agent }` instead of the spec sample's `{ agent }` alone (approved by Architect@Crew1 `CONSULTRESPOND`, 2026-12-28T21:27Z; `DES_COM_INJECT` sync pending). | VS Code 1.150 (`c1c08d4bc3`): the Agent Host uses the same fallback when it sets the agent, and the workbench restores its input as `inputText: draft.text`. Read from the bundles, not run live. | `961ba082` |
| The draft race (Quality round 1) is repaired, not prevented: a draft another client writes on the chat during a sync is written back with the Actor agent, at most 3 times; a second sync of the same chat meanwhile does nothing (approved by Architect@Crew1 `CONSULTRESPOND`, 2026-12-28T21:42Z; `DES_COM_INJECT` sync pending). | `chat/draftChanged` has no version or compare-and-set, and skipping non-empty drafts would still race typing from empty. Static reading of VS Code 1.150: a foreign draft changes only the mode of an open editor, not its input text, so the exposure is the host's copy; not run live. After 3 repairs an edit can stay replaced in that copy. | `8a010ba4` |

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| 1. Keep the whole sync inside `messagePath.ts`: a private `syncDraftAgent(session)` that takes the Actor name from the tracked title, called from `findOrCreate` (creation, `ensure`, every delivery and announcement), `ensurePublished` (first publish of an in-use chat) and `publishToSession` (every tree open of an existing chat). It costs one more snapshot read per delivery than handing over the already resolved agent. Changes only wording in `DES_COM_INJECT`. | The new public seam in `client.ts`, the `openChat` changes in `extension.ts` and the separate wiring in `createChat` and `deliverMessages`; also a public-API path that could sync a chat which was not picked up. | accept | Keeps the entire containment inside `messagePath.ts` with no new public API on `AhpClient` and no changes to `extension.ts`; the extra snapshot read per delivery is negligible. Updated `DES_COM_INJECT`. | `556dad31` |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| `.github/`, `.gitignore`, `packages/`, `scripts/` | none | `git diff a05af852..HEAD --stat -- .github .gitignore packages scripts` is empty. Planned edit touches only existing tracked `packages/core/src/engine/ahp/messagePath.ts` (and tests); no new tracked paths, packages, manifest entries, settings, workflows, or build steps. | — |
| Developer pin: `src/tests/ahp-message-path.test.ts` | check dispatched action assertions | `chat/draftChanged` does not exist yet in `packages/core/src/engine/ahp/`. Adding `chat/draftChanged` dispatches will affect exact `host.dispatched` assertions in `src/tests/ahp-message-path.test.ts:640-641` (`['chat/pendingMessageSet', 'session/titleChanged']`), `:1118-1119` (`['queued:You are the ', 'session/titleChanged', 'queued:[Jarvis Mess']`), and `:1435` (`toHaveLength(0)`), which currently filter only `session/activeClientSet`. | — |
| Worktree hygiene | note only | Pre-existing untracked `testdata/.jarvis/actors/Jarvis/` in `Crew1` was left untouched. `actor-context` pull was blocked by unrelated uncommitted `syspilot/Lab/Research/context.md` (left untouched). | — |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `sphinx-build -b html -W docs docs/_build/html` | Passed (0 warnings, schema validation passed). | `04023fe8` |
| Architect | `npx vitest run src/tests/settle-draft-specifications.test.ts src/tests/docs-workflow.test.ts` | Passed (2/2 files, 17/17 tests). | `04023fe8` |
| Architect | `sphinx-build -b html -W docs docs/_build/html` (post-Design Review) | Passed (0 warnings, schema validation passed). | `556dad31` |
| Architect | `sphinx-build -b html -W docs docs/_build/html` (post-Implementation spec sync) | Passed (0 warnings, schema validation passed). | `204f09ac` |
| Architect | `sphinx-build -b html -W docs docs/_build/html` (post-Q1 draft-race sync) | Passed (0 warnings, schema validation passed). | `604ed6db` |
| Admin | `npm run lint` (`eslint --max-warnings=0`) | Passed (exit 0). | `dc433781` |
| Admin | `python -m sphinx -b html docs $tmp -W --keep-going -E -q` | Passed (`SPHINX_EXIT=0`, temp output deleted). | `dc433781` |
| Developer | `npx vitest run src/tests/ahp-message-path.test.ts` before the fix | 5 failed as traced: no `chat/draftChanged` was sent. | `5ebcaca4` |
| Developer | `npm run build`; `npm run lint`; `npx vitest run --testTimeout=60000 --maxWorkers=4` | Passed: 136/136 files, 2308 passed, 3 skipped. No live Agent Host run. | `961ba082` |
| Developer | `syspilot.needs-check --mode verification-only`, clean detached worktree of `3707489e` against merge base `3bf4c588` | Passed (exit 0); temporary worktree removed. | `3707489e` |
| Technical Writer | grep agent mode, picker, custom agent, draftChanged over README, CONTRIBUTING, user guides, core README | No wording needs change; docs untouched, no build needed. | — |
| Tester | `npm run compile:packages`; `node packages/pim/webview-build.js`; `npm run lint`; `npx tsc -p packages/core --noEmit` | Passed (exit 0; 0 errors, 0 warnings). | `4df8c55e` |
| Tester | `python -m sphinx -b html docs $tmp -W --keep-going -E -q` | Passed (`SPHINX_EXIT=0`, temp output deleted). | `4df8c55e` |
| Tester | `syspilot.needs-check --contract docs/changes/fix-agent-mode-clear-and-picker-sync.md --base 3bf4c588 --mode verification-only` (clean detached worktree of `4df8c55e`) | Passed (`NEEDS_EXIT=0`). | `4df8c55e` |
| Tester | `npx vitest run --testTimeout=120000 --maxWorkers=2`; rerun `npx vitest run src/tests/resource-mutex.test.ts` | Full suite: 135/136 files passed (`2307 passed, 3 skipped, 1 failed`, `144.99s`); lone failure was known Windows `EPERM` temp-file rename flake in `resource-mutex.test.ts`. Rerun passed (`22 passed`, `1.01s`). | `4df8c55e` |
| Tester | Code/spec walkthrough (`messagePath.ts`, `spec_com.rst`) and `vscode` import grep in `packages/core/src/engine/ahp` | Confirmed private best-effort `syncDraftAgent(session)` preserves existing draft fields, falls back to `{ text: '', origin: { kind: 'user' } }`, no-ops when `draft?.agent?.uri === uri`, logs `warn` on failure without blocking callers, is wired only at `findOrCreate` / `ensurePublished` / `publishToSession` (never unloaded idle chats per K192), and `engine/ahp` has zero `vscode` imports. No live Agent Host run; typing-during-delivery race noted in Findings remains unverified live. | `4df8c55e` |
| Quality | `python -m sphinx -b html docs docs\_build\html -W --keep-going -E -q`; `npx vitest run src\tests\ahp-message-path.test.ts --testTimeout=120000 --maxWorkers=2`; `npx tsc -p packages\core --noEmit`; `npm run lint` | Passed: strict Sphinx exit 0, focused Vitest 98/98, core type-check exit 0, lint exit 0. | `f76c45d2` |
| Quality | `syspilot.needs-check --contract docs\changes\fix-agent-mode-clear-and-picker-sync.md --base 3bf4c588 --mode after-validation` | Passed against the exact handed-off Contract revision before Quality findings were added; rerun is required after the finding is resolved and final evidence is committed. | `f76c45d2` |
| Quality | Reproduced the recorded depth-1 Impact queries for `DES_COM_AUTOMATIONS`, `DES_COM_INJECT`, `DES_COM_BINDING`, and `DES_COM_TOOLS`; Trace `--direction both --depth 2`; MECE `--scope same-document` | Impact results matched the recorded dispositions. Trace resolved each depth-2 neighborhood with no structural findings and only `semantic-content-review-required`; semantic review found no linked-Need contradiction beyond the draft race below. Same-document MECE examined all 11 `DES_COM_*` peers with no structural or semantic partitioning finding; `structured-coverage-data-unavailable` remains a tool limitation. | `f76c45d2` |
| Quality | Source concurrency walkthrough of `syncDraftAgent` and the fake-host regression tests | The helper snapshots the complete draft and later replaces it through `chat/draftChanged`; there is no version/CAS field or partial-update seam in the Jarvis protocol model. Existing tests mutate no draft between snapshot and dispatch, so 98/98 does not clear the explicit typing-during-delivery risk. | `f76c45d2` |
| Developer | New test `keeps what the User typed between the snapshot and the sync` before the fix | Failed: the edit was replaced by the snapshot text. | `f04277f5` |
| Developer | `npm run build`; `npm run lint`; `npx vitest run --testTimeout=60000 --maxWorkers=4` after the race fix | Passed: 136/136 files, 2310 passed, 3 skipped. No live Agent Host run. | `8a010ba4` |
| Developer | `syspilot.needs-check --mode verification-only`, clean detached worktree of `d398a59d` against merge base `3bf4c588` | Passed (exit 0); temporary worktree removed. | `d398a59d` |
| Quality | `npx vitest run src\tests\ahp-message-path.test.ts --testTimeout=120000 --maxWorkers=2`; `npx tsc -p packages\core --noEmit`; `npm run lint`; `python -m sphinx -b html docs docs\_build\html -W --keep-going -E -q`; `npm run compile:packages` | Passed against the returned repair: focused Vitest 100/100, core type-check, lint, strict Sphinx, and all package compilation exited 0. | `2e40a3f8` |
| Quality | `syspilot.needs-check --contract docs\changes\fix-agent-mode-clear-and-picker-sync.md --base 3bf4c588 --mode after-validation` | Passed against the exact returned Contract revision. | `2e40a3f8` |
| Quality / User | VS Code 1.150 Extension Development Host from `packages/core`: create/open Actor chats, deliberately select a wrong mode, receive a message, and reopen the window; concurrent second-client delivery while editing was also judged live by the User. | Passed: new Actor chats showed their Actor mode; an incorrect mode was restored after message receipt and after reopening; the User reported normal concurrent typing/delivery behavior and no text-loss concern. | `2e40a3f8` |
| Tester | `npm run compile:packages`; `node packages/pim/webview-build.js`; `npm run lint`; `npx tsc -p packages/core --noEmit` (round 2) | Passed (exit 0; 0 errors, 0 warnings). | `cdf7662c` |
| Tester | `python -m sphinx -b html docs $tmp -W --keep-going -E -q` (round 2) | Passed (`SPHINX_EXIT=0`, temp output deleted). | `cdf7662c` |
| Tester | `syspilot.needs-check --contract docs/changes/fix-agent-mode-clear-and-picker-sync.md --base 3bf4c588 --mode verification-only` (clean detached worktree of `cdf7662c`) | Passed (`NEEDS_EXIT=0`). | `cdf7662c` |
| Tester | `npx vitest run --testTimeout=120000 --maxWorkers=2`; rerun `npx vitest run src/tests/kanban-write-handlers.test.ts` (round 2) | Full suite: 135/136 files passed (`2309 passed, 3 skipped, 1 failed`, `144.57s`); lone failure was known Windows `EPERM` temp-file rename flake in `kanban-write-handlers.test.ts` T-9b. Rerun passed (`27 passed, 1 skipped`, `809ms`). | `cdf7662c` |
| Tester | Delta walkthrough (`4df8c55e..cdf7662c`: `messagePath.ts`, `ahp-message-path.test.ts`, `spec_com.rst`) | Confirmed `draftSyncs` deduplicates concurrent syncs per chat and always cleans up in `finally`; foreign `chat/draftChanged` (ignoring own `origin.clientId`) records `{ draft: a.draft }`; repair loop sends 1 initial + at most `MAX_DRAFT_REPAIRS = 3` write-backs (4 max), clearing `sync.edit` before each send; interleaved tests assert both preserved edit and the 4-dispatch cap. | `cdf7662c` |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 0 | minor | Acceptance Testing | Tester | Unverified risk: `chat/draftChanged` replaces the whole draft with the merged snapshot, so text the User types between snapshot and dispatch could be lost when a delivery arrives. Research verified only that a resting draft is kept. Check live: type in an Actor chat while a message is delivered to it. Resolved by the bounded repair at `8a010ba4`, deterministic interleaving tests, and Quality/User live VS Code 1.150 evidence. | — |
| 1 | major | Implementation, Acceptance Testing | Developer | Confirmed read-modify-write race: `syncDraftAgent` snapshots the full draft, resolves no concurrency token, then dispatches that stale full object as `chat/draftChanged`. A User edit between snapshot and dispatch can therefore be overwritten; the fake host applies the replacement immediately and has no interleaving test. Settle a race-safe behavior with Architect, add a deterministic regression that mutates the draft after snapshot but before dispatch, update affected Needs if behavior changes, and return for Quality review plus live Agent Host validation. Resolved @ `8a010ba4` (bounded repair with two deterministic regressions; `DES_COM_INJECT` sentence pending; live validation not run). | `f76c45d2` |
| 2 | minor | Acceptance Testing | Tester | Implementation finding 1 is resolved: deterministic interleaving tests pass, the loop performs one initial picker sync plus at most 3 repair write-backs, and live VS Code 1.150 evidence passed. Independent `Acceptance Testing` remains stamped at pre-fix `4df8c55e`; rerun the repaired delta at `8a010ba4` before final Quality approval. Resolved @ `cdf7662c`: independent static gates, full suite, focused flake rerun, and delta walkthrough passed. | `2e40a3f8` |
| 3 | proceed | All Quality-owned active Goals | Project Manager | Architecture/specification, infrastructure impact, implementation, and post-fix Acceptance Testing are coherent at `3f5a5da5`. The original picker symptom and the typing-during-sync risk are covered by failing-first tests, bounded deterministic regressions, independent post-fix acceptance, and live VS Code 1.150 evidence. Proceed to integration and closure. | `3f5a5da5` |
