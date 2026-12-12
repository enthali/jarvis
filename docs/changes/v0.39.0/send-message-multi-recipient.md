    # Change Contract: send-message-multi-recipient

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager@<br>
**Assigned crew:** Crew1<br>
**Current blocker:** none<br>
**Created:** 2026-12-05<br>
- **Operation Mode**: **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-05 | 09:28 | Project Manager@ | Architect@Crew1 | User approved Intent and Outcome and Contract release (09:27 CET, mode autonomous). `Crew1` is granted and `feature/send-message-multi-recipient` is registered. Proceed with Product Specification (input schema preserving single-call compatibility, validate-all-first & duplicate-error semantics, per-recipient results, partial post-validation write failure handling). |
| 2026-12-05 | 10:23 | Architect@Crew1 | Developer@Crew1 | Product specification updated (`US_COM_SEND`, `US_COM_SENDER`, `REQ_COM_CAPABILITY`, `SPEC_COM_TOOLS`); `session` accepts `string \| string[]` via `anyOf`, validate-all-first & canonical `(workspaceId, actorAddress)` duplicate rejection, best-effort post-validation write failure reporting (`isError: true` with per-recipient lines), and User confirmed self-sending stays allowed in single and multi-recipient calls. Strict Sphinx `-W --keep-going -E` and spec tests pass. Handing over for implementation and unit verification. |
| 2026-12-05 | 10:27 | Developer@Crew1 | Technical Writer@Crew1 | Implemented `jarvis_sendMessage` multi-recipient validation and publication, including single-call compatibility, canonical duplicate rejection, per-recipient outcomes, and partial post-validation failure continuation. Focused messaging tests pass (2 files, 52/52), broader messaging suites pass (4 files, 130/130), lint and TypeScript pass, and all workspace packages build. Implementation and unit verification is complete; documentation impact remains open. |
| 2026-12-05 | 10:30 | Technical Writer@Crew1 | Tester@Crew1 | Updated `docs/user guides/core.md`, `packages/core/README.md`, and `docs/user guides/getting-started.md` for `jarvis_sendMessage` multi-recipient `session` support; `docs/build.ps1 -Clean` passed with 0 warnings. Handing over for Test design. |
| 2026-12-05 | 10:34 | Tester@Crew1 | Quality@Crew1 | Added real-store multi-recipient, all-or-nothing, offline and partial-write-failure coverage plus `AC_MSG_SEND_JOURNEY` steps 5-6. Focused messaging suites pass 3 files / 72 tests; strict Sphinx and 2 specification suites pass; duplicate-guard mutation is caught. Test design is complete with no finding. |
| 2026-12-05 | 10:39 | Quality@Crew1 | Developer@Crew1 | Tests, strict Sphinx and six VSIX builds passed; judgment is blocked because some list-validation errors omit the full offending address. |
| 2026-12-05 | 10:41 | Developer@Crew1 | Quality@Crew1 | List validation now prefixes resolver errors with the exact offending input while single-string diagnostics remain unchanged. The qualified-address regression proves the full address is named and no inbox is written; all 3 focused messaging suites pass (73 tests), with Core type-check and lint passing. Ready for Quality to confirm the open finding. |
| 2026-12-05 | 10:59 | Quality@Crew1 | Project Manager@ | Quality judgment is `proceed`; the User approved after one live call reached three Actors and all three replied. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved intent and Contract release (2026-12-05 09:27 CET).

### Goal

An Actor sends one message to several Actors with one call of `jarvis_sendMessage`.

### Value

A Retro ping or a status note goes to six Actors today as six identical tool calls. One call saves the sender the calls and the tokens, and the tool result tells the sender exactly what was delivered to whom.

### Scope

Decided with the User on 2026-12-05 09:21-09:24 CET:
- **Several recipients in one call:** `jarvis_sendMessage` (`packages/core/src/engine/sessions/actorMessageTools.ts`) accepts a list of recipient addresses and one text. Every address form of the single call stays valid in the list: a name, `name@`, `name@worktree`, and `name[@worktree]:workspace` for another workspace. Each recipient receives its own message with the same text and the sender's canonical address.
- **Validate first, abort as a whole:** All addresses are checked before any message is published. An invalid, unknown or ambiguous address in the list aborts the whole call with an error that names the offending address; no recipient receives anything, so a retry cannot duplicate messages.
- **Duplicates are an error:** Two entries that resolve to the same canonical address (including a bare name and its explicit form) abort the whole call with an error naming the duplicate. The tool does not silently merge them, so the calling model learns the correct use of the tool from the error.
- **Result per recipient:** A successful call returns one result per recipient, naming the target address and, for a workspace that is offline, the same offline note the single call gives.
- **Tool description:** The description of the tool names one recipient as the normal case for a HANDOFF or a CONSULT and the list for identical notes and pings that several Actors need.
- **Existing rules apply per recipient:** Self-sending stays permitted, as it is today in the single call and in the specification (User decision, 2026-12-05 10:17 CET, recorded by the Architect under Decisions and Evidence); the archive rules of `cross-workspace-outgoing-archive` apply to every cross-workspace recipient, and the notification of auto-delivery follows each recipient's own state.
- **Specification:** The Architect decides how the list is passed, because `src/tests/actor-message-tools.test.ts` fixes the current input schema as `session` and `text` and several suites call the tool with a single `session`; the single call must keep working unchanged. The Architect also decides what happens when a write fails after the validation passed (for example an unwritable inbox of one recipient), so that the result tells the caller which recipients received the message and which did not.

Out of scope: a fixed prefix or message kind that marks broadcast notes, so that a Retro ping is not read as a HANDOFF (backlog K87 observation, to be decided later), delivery semantics, the message tree, and `jarvis_receiveMessage`.

### Observable Outcome

- One call with several valid addresses delivers one message to each of them, and the result lists every recipient.
- One invalid, unknown or ambiguous address in the list leaves every inbox unchanged and returns an error naming that address.
- Two entries for the same Actor return an error naming the duplicate and leave every inbox unchanged.
- A single address behaves exactly as before.
- Requirement-level tests and the validation journey cover these behaviors; the strict documentation build passes.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; set by the User only | approved (2026-12-05 09:27 CET) |
| Version control | yes | Project Manager | Local branch `feature/send-message-multi-recipient` in `Crew1`; squash-integrated into `development` at closure; the branch is retained | merged |
| Product specification | yes | Architect | 4 Needs updated across `us_com.rst`, `req_com.rst`, `spec_com.rst` (`US_COM_SEND`, `US_COM_SENDER`, `REQ_COM_CAPABILITY`, `SPEC_COM_TOOLS`); strict Sphinx `-W --keep-going -E` (0 warnings) and 2 spec test suites (19/19) pass | done |
| Infrastructure impact | not applicable: no workflow, CI, packaging or build change; Admin confirms when the Architect hands on | Admin | none | not applicable |
| Documentation impact | yes | Technical Writer | Updated `docs/user guides/core.md`, `packages/core/README.md`, and `docs/user guides/getting-started.md`; `docs/build.ps1 -Clean` passed (0 warnings) | done |
| Implementation and unit verification | yes | Developer | `actorMessageTools.ts` implements the specified two-phase send; 52 focused and 130 broader messaging tests, lint, Core type-check, and all-package build pass | complete |
| Test design | yes | Tester | Real-store/system coverage and `AC_MSG_SEND_JOURNEY` trace `US_COM_SEND`, `US_COM_SENDER`, `REQ_COM_CAPABILITY` and `SPEC_COM_TOOLS`; 3 files / 72 tests pass, strict Sphinx passes, and the duplicate guard mutation is caught | complete |
| Quality review and test execution | yes | Quality | Diagnostic regression, strict Sphinx, and all six VSIX verified at `5e76e388`; Open Findings is `None` | proceed |
| User validation | yes | User | User explicitly approved after reporting a live three-recipient send and a reply from each Actor | accepted |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | closed |

## Product Specification

**Status:** done

### Affected Artifacts

Built with the project's impact skill. Record the query and give every reported ID one row with its disposition; add by hand the artifacts the query cannot report, such as new ones. The query output is a candidate list, not a complete scope.

Impact query: `get_need_links.py <ID> --direction both --depth 2 --flat` for start IDs `SPEC_COM_TOOLS`, `US_COM_SEND`, `REQ_COM_CAPABILITY`

| Artifact | Change | Rationale |
|---|---|---|
| `US_COM_SEND` (`docs/userstories/us_com.rst`) | modified | Added AC-9 (outcome-only): an Actor can send the same message to several Actors in one step, each receives its own waiting message with the same sender and text, and the sender learns the outcome for every recipient. |
| `US_COM_SENDER` (`docs/userstories/us_com.rst`) | modified | Added AC-4 (outcome-only): in a multi-recipient send, an invalid, unknown, ambiguous, or duplicate recipient fails the entire send visibly naming the offending address and leaves all inboxes unchanged. |
| `REQ_COM_CAPABILITY` (`docs/requirements/req_com.rst`) | modified | Added AC-7..AC-10 covering multi-recipient send with single-call compatibility and permitted self-sending, validate-all-first & canonical duplicate rejection, per-recipient results & post-validation partial write failure reporting, and tool description guidance. |
| `SPEC_COM_TOOLS` (`docs/design/spec_com.rst`) | modified | Specified `jarvis_sendMessage` `session` schema (`anyOf: [string, string[]]` keeping `properties: ['session', 'text']` and `required: ['session', 'text']`), tool description guidance, validate-all-first + canonical `(workspaceId, actorAddress)` deduplication, independent per-recipient publication (including cross-workspace outgoing archiving and offline wording), post-validation write failure handling (`isError: true` with per-recipient lines, `changed()` when any local write succeeded), and added AC-5..AC-8. |
| `REQ_ACTOR_ADDRESS`, `SPEC_ACTOR_ADDRESS`, `REQ_MSG_WSREGISTRY`, `SPEC_MSG_WSREGISTRY`, `REQ_MSG_AUDITLOG`, `SPEC_MSG_AUDITLOG`, `SPEC_MSG_QUEUESTORE`, `REQ_COM_NOTIFY`, `SPEC_COM_INBOX` | no change | Existing address syntax, workspace registry resolution, outgoing cross-workspace archive rules, atomic inbox publication, and per-recipient auto-delivery announcement apply unchanged per recipient. |
| `AC_MSG_SEND_JOURNEY` (`docs/acceptance/ac_msgqueue.rst`) | modified | Extended the live journey with multi-recipient delivery, self-send, invalid-address abort and duplicate rejection; owned by Tester in Test Design. |
| `AC_CROSS_WORKSPACE_MESSAGING_JOURNEY`, `AC_ACTOR_WORKTREE_ADDRESS_JOURNEY`, `AC_ACTOR_PHASE1_MESSAGE`, `AC_MSG_CHAT_JOURNEY` | no change | Existing procedures remain applicable. |
| Remaining depth-2 candidates (`MOD_*`, `ROOT_JARVIS`, `REQ_ACTOR_*`, `REQ_AUT_*`, `REQ_CFG_*`, `REQ_COM_*` other than `REQ_COM_CAPABILITY`, `REQ_DEV_*`, `REQ_ENG_*`, `REQ_EXP_*`, `REQ_FLOW_*`, `REQ_MSG_*` other than above, `REQ_REC_*`, `SPEC_ACTOR_*`, `SPEC_AUT_*`, `SPEC_COM_*` other than `SPEC_COM_TOOLS`, `SPEC_ENG_*`, `SPEC_FLOW_*`, `SPEC_MSG_*`, `US_*` other than `US_COM_SEND`/`US_COM_SENDER`) | no change | Outside change scope: receive semantics, delivery/announcement mechanics, message tree, reminders, heartbeat, Flow, and chat lifecycle are unchanged. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| Input schema: `session` accepts `string \| string[]` via `anyOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' }, minItems: 1 }]` | Preserves `required: ['session', 'text']`, `properties: ['session', 'text']` (keeping `src/tests/actor-message-tools.test.ts` property-name guard intact), and 100% single-call compatibility without mutually-exclusive parameter ambiguity (`session` vs `sessions`). |
| Canonical deduplication key `(workspaceId, targetCanonicalAddress)` | Local entries use `self?.id ?? '<local>'` and cross-workspace entries use `target.entry.id`, so duplicates across bare vs explicit `name@`/`name@worktree`, workspace name vs id, and local vs own-workspace token (`Architect` vs `Architect:me`) are all caught before any write. |
| Post-validation inbox write failure handling | After validation passes, each recipient is attempted independently so one unwritable inbox does not block independent recipients. Each recipient gets an explicit outcome line (`Message queued for ...` or `Failed for "<address>": <reason>`); `changed()` is called once if any local write succeeded; `isError: true` is returned iff at least one inbox write failed. Outgoing archive failures after a target inbox write succeeds stay non-error warnings on that recipient's line (`REQ_MSG_AUDITLOG` AC-3). |
| Self-sending discrepancy resolved with User (2026-12-05 10:17 CET) | Scope listed *"Self-sending is refused"* under *"Existing rules apply per recipient"*, whereas existing code (`actorMessageTools.ts`), specs, and tests (`cross-workspace-messaging.test.ts`, `cross-workspace-messaging-system.test.ts`) allow self-sending. User confirmed self-sending remains permitted in both single- and multi-recipient calls. |
| Specification validation | `python -m sphinx -b html -W --keep-going -E docs docs/_build/html` passed with 0 warnings; `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts` passed (2 files, 19/19 tests). |

## Infrastructure Impact

**Status:** not applicable

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Recipient input | Keep `session` as `anyOf` string or non-empty string array | Add a separate array parameter | Preserves the exact single-recipient call shape and existing property-name assertions while matching `SPEC_COM_TOOLS` AC-5. |
| Validation | Resolve local and cross-workspace recipients into canonical `(workspaceId, actorAddress)` records in input order before publication, caching remote scans per workspace | Publish as each input resolves | The two-phase plan makes invalid and duplicate inputs all-or-nothing and catches every canonical alias before any inbox write. |
| Publication | Attempt each validated recipient independently, collect one ordered line, call `changed()` once if any local inbox write succeeds, and set `isError` only for inbox-write failures | Abort on the first post-validation failure or preflight-write test copies | Matches best-effort partial-failure semantics while keeping archive warnings non-error and preserving the previous one-recipient success lines. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/core/src/engine/sessions/actorMessageTools.ts` | Added `session` array schema, validate-all-first canonical planning, ordered independent publication, duplicate errors and aggregated outcomes. | `npm run compile` passed; `npm run build` passed for all workspace packages. |
| `src/tests/actor-message-tools.test.ts` | Covered schema/description compatibility, multi-local ordering, self-send, all-or-nothing validation, canonical duplicates and partial local failure. | `npx vitest run src/tests/actor-message-tools.test.ts src/tests/cross-workspace-messaging.test.ts` → 2 files, 52/52 tests passed. |
| `src/tests/cross-workspace-messaging.test.ts` | Covered mixed validation, local/own-workspace/cross-workspace aliases, mixed publication ordering and continued cross-workspace publication after failure. | Same focused command → 2 files, 52/52; `npx vitest run src/tests/cross-workspace-messaging-system.test.ts src/tests/actor-worktrees.test.ts src/tests/ahp-interface-surface.test.ts src/tests/ahp-message-path.test.ts` → 4 files, 130/130. |
| `actorMessageTools.ts` + `src/tests/cross-workspace-messaging.test.ts` | List resolver failures now include the exact full input, while equivalent single-string diagnostics remain unchanged; regression also preserves the no-write guarantee. | `npx vitest run src/tests/actor-message-tools.test.ts src/tests/cross-workspace-messaging.test.ts src/tests/cross-workspace-messaging-system.test.ts` → 3 files, 73/73; `npm run compile` and focused ESLint pass. |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Input shape and tool description retain single-call compatibility and guide HANDOFF/CONSULT versus identical notes/pings | system (tool contract) | `SPEC_COM_TOOLS` AC-5/AC-8, `REQ_COM_CAPABILITY` AC-7/AC-10 | `src/tests/actor-message-tools.test.ts` |
| One array call publishes one independent message per local and cross-workspace recipient in input order and reports every target; self-sending and offline wording remain visible per recipient | system (real stores, scanner and registry) | `US_COM_SEND` AC-9, `REQ_COM_CAPABILITY` AC-7/AC-9, `SPEC_COM_TOOLS` AC-7 | `src/tests/cross-workspace-messaging-system.test.ts` |
| Blank, malformed, unknown, ambiguous or duplicate input aborts before every inbox write, including local versus own-workspace and cross-workspace aliases | system | `US_COM_SENDER` AC-4, `REQ_COM_CAPABILITY` AC-8, `SPEC_COM_TOOLS` AC-6 | `src/tests/actor-message-tools.test.ts`, `src/tests/cross-workspace-messaging.test.ts`, `src/tests/cross-workspace-messaging-system.test.ts` |
| A post-validation filesystem failure continues through remaining validated recipients and returns queued/failed lines for all of them | system (real stores) | `REQ_COM_CAPABILITY` AC-9, `SPEC_COM_TOOLS` AC-7 | `src/tests/cross-workspace-messaging-system.test.ts` |
| User journey sends one array call, verifies each waiting inbox and outcome, self-send, and all-or-nothing invalid/duplicate failure | validation | `US_COM_SEND` AC-9, `US_COM_SENDER` AC-4, `AC_MSG_SEND_JOURNEY` | `docs/acceptance/ac_msgqueue.rst` |

**Method:** The real-store system suite combines the production Actor scanner, workspace registry, message queue and tool handlers; it observes persisted inbox and archive files rather than handler mocks. The component suites cover schema and canonical-resolution cases that do not require two workspaces. The live Agent Host/tool presentation and Messages-tree observation stay in `AC_MSG_SEND_JOURNEY`.

**Validation procedure:** In the Extension Development Host, use `TestSender`, `TestTarget` and `Test1`. Send one `jarvis_sendMessage` call with `["TestTarget", "Test1", "TestSender"]`, verify the three ordered outcome lines and one waiting message per Actor with the same sender/text, then attempt one invalid list and one duplicate-alias list and verify both errors leave all waiting counts unchanged.

**Evidence:** `npx vitest run src/tests/actor-message-tools.test.ts src/tests/cross-workspace-messaging.test.ts src/tests/cross-workspace-messaging-system.test.ts` passes 3 files / 72 tests at the Tester handoff state; `python -m sphinx -b html -W --keep-going -E docs docs/_build/html` and `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts` pass. A throwaway mutation disabling the canonical duplicate guard made the real-store duplicate case fail, after which the production source was restored and the focused suites passed again.

**Limits:** The automated real-store run does not exercise AHP confirmation, live Messages-view refresh or a blocked local inbox permission on the host. User validation covers the first two; component tests cover local-write failure reporting, while the real-store system test covers a blocked cross-workspace messages directory.

## Documentation Impact

**Status:** done

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/core.md` | Updated the `jarvis_sendMessage(session, text)` entry in the Agent Host tools table to cover single or non-empty list `session`, validate-all-first & duplicate rejection, per-recipient result lines, and single-vs-list usage guidance | Updated in this commit; `docs/build.ps1 -Clean` passed (0 warnings) |
| `packages/core/README.md` | Synced the `jarvis_sendMessage(session, text)` entry in the tools table with `docs/user guides/core.md` | Updated in this commit; triggers clean-tree VSIX build in Quality review |
| `docs/user guides/getting-started.md` | Updated the `jarvis_sendMessage` migration table row to state one or more recipient Actors | Updated in this commit; `docs/build.ps1 -Clean` passed (0 warnings) |
| `README.md`, other `docs/user guides/*.md`, and other `packages/*/README.md` | Checked for `jarvis_sendMessage` / `sendMessage` references; no obsolete statements found | `grep` sweep across `docs/`, `README.md`, and `packages/` |

## Quality Review

**Status:** proceed

**Current judgment:** proceed

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE | `US_COM_SEND`, `US_COM_SENDER`, `REQ_COM_CAPABILITY`, `SPEC_COM_TOOLS`, `AC_MSG_SEND_JOURNEY`; same-document peers (6, 6, 9, 8, 2) | `analyze_mece.py <ID> --scope same-document` on the strict Sphinx export at `8a3ae664`; no structural findings. Compared delivery and sender visibility with notify, inbox, and binding obligations. | List delivery and error visibility are separate obligations. The Contract's original self-send scope bullet contradicts its later User decision and the current Needs; the later decision permits self-send. | Script does not establish semantic consistency; reading focused on clauses affected by this change. |
| Trace | Same five Needs, both directions, depth 1; neighborhoods including roots: 24, 10, 9, 16, 6 | `analyze_trace.py <ID> --direction both --depth 1` at `8a3ae664`; no structural findings. Followed sender visibility through `REQ_COM_CAPABILITY` AC-8 and `SPEC_COM_TOOLS` AC-6 to the corrected handler at `5e76e388`. | List validation includes the full rejected input and lookup details before publication; single-string diagnostics are unchanged. | No live Agent Host or Messages-view journey exercised in automated verification. |

### Test Execution

Quality executes the tests the change affects (acquiring any required `hw-*` lock via `Admin@` and releasing it immediately after the run, always before `User Validation` or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

| Test or run | Command and commit | Result |
|---|---|---|
| Messaging tests | `npm test -- src\tests\actor-message-tools.test.ts src\tests\cross-workspace-messaging.test.ts src\tests\cross-workspace-messaging-system.test.ts` @ `8a3ae664` | Pass: 72 tests across 3 files. No focused assertion requires a full cross-workspace offending address for workspace lookup or ambiguity errors. |
| Adjacent and specification tests | `npm test -- src\tests\acceptance-criteria-format.test.ts src\tests\user-story-personas-and-acs.test.ts src\tests\actor-worktrees.test.ts src\tests\ahp-interface-surface.test.ts src\tests\ahp-message-path.test.ts` @ `8a3ae664` | Pass: 133 tests across 5 files. |
| Strict Sphinx and diff checks | `.\docs\build.ps1`; `git diff --check bc0736ff^..8a3ae664` | Pass: strict docs and Needs export succeeded; diff clean. |
| Compilation | `npm run compile:packages` @ `8a3ae664` | All six workspaces compiled. |
| VSIX packaging | Clean tracked checkout at `8a3ae664`; `npm ci`, `npm run compile:packages`, `node packages\core\build.js --minify`, `vsce package --no-dependencies` per package | All six packaged. Each archive contained its README and manifest with a repository field; Core README contained the updated tool description. Removed temporary VSIX files. |
| Diagnostic recheck | Messaging and specification suites, `.\docs\build.ps1`, and `git diff --check bc0736ff^..5e76e388` @ `5e76e388` | Pass: 92 tests across 5 files, including full qualified address, no writes, and unchanged single-string regression. Strict Sphinx and diff checks passed. |
| Compilation and VSIX recheck | `npm run compile:packages`, `node packages\core\build.js --minify`, `vsce package --no-dependencies` per package @ `5e76e388` | All six compiled and packaged; inspected archive manifests and READMEs and confirmed the exact diagnostic template in the bundled Core code. Removed temporary VSIX files. |

## Open Findings

Keep this table synchronized with currently open findings, including every failing test. For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | - | - |

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After `Quality@Crew1` records `proceed`, `Quality@Crew1` presents the observable outcome directly to the User (`ask_user`), and in that same step opens the Contract in the User's editor. The User executes the validation procedures and communicates the decision directly to `Quality@Crew1`, who records it here; the decision stays the User's. If the User accepts, `Quality@Crew1` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew1` transfers responsibility to the crew artifact owner who can produce the required outcome.

| Validation | Observation | Date |
|---|---|---|
| `US_COM_SEND` AC-9 and the live variant of step 5 of the journey in `docs/acceptance/ac_msgqueue.rst`: `TestSender` sends one ping in a single `jarvis_sendMessage` call to `Session 1`, `Session 2`, and `Session 3` in the Crew1 Extension Development Host. | The User reported all three messages queued, a pong from each Actor, and an empty reply inbox after draining (`remaining: 0`); the User then wrote `approved`. | 2026-12-05 |
| `US_COM_SENDER` AC-4, step 6 of that journey, and the self-send case in its step 5. | NOT RUN in the reported live journey; invalid input, duplicate aliases, no-write behavior, and self-send were covered by automated verification. | 2026-12-05 |

That journey was not run as a whole (only the live variant of step 5), so its Need keeps the status `approved` and is not claimed as `verified` (Project Manager, at closure, 2026-12-05).

**Decision:** accepted

## Closure

**Status:** closed

- [x] Every included artifact or gate has terminal status and completion evidence.
- [x] Intent and outcome are `approved`.
- [x] Quality has recorded `proceed`.
- [x] Open Findings contains `None`.
- [x] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [x] The feature branch is squash-integrated into `development`.
- [x] Current blocker is `none`.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`, committed on `development` before `RELEASE development`, `RELEASE Crew1` and `UNREGISTER feature/send-message-multi-recipient` are sent.

**Final outcome:** `jarvis_sendMessage` accepts one address or a list of addresses with one text. All addresses are validated before anything is published; an invalid, unknown, ambiguous or duplicate address (including an alias of another entry) aborts the whole call with an error that names it, so a retry cannot duplicate messages. A successful call reports one outcome per recipient, and a single address behaves as before. Self-sending stays permitted (User decision 2026-12-05 10:17 CET; the original Scope bullet said otherwise and was corrected at closure as a wording fix to the decision Quality had already reviewed, not a scope widening). The User accepted on a live send to three sessions in the Extension Development Host; the invalid-input, duplicate and self-send cases were verified by automated tests and were not run live, so the journey `ac_msgqueue.rst` as a whole is not claimed as `verified` and keeps the status `approved`. Statistics caveat: the record in `.syspilot/stats/` also counts the parallel `recorder-defer-notification` work of the `Crew2` roles, Admin and the Project Manager session in the same window; only the five `Crew1` roles belong to this Change, about 520 AIU together. Squash `ea3c9e04` on `development`, rebuilt after the merge (compile exit 0, 146 tests in the five affected files pass); branch retained; unreleased.
