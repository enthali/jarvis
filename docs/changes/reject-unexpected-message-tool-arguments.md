# Change Contract: reject-unexpected-message-tool-arguments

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
| 2026-12-05 | 11:09 | Project Manager@ | Architect@Crew1 | User approved Intent and Outcome and Contract release (11:09 CET, mode autonomous). `Crew1` is granted and `feature/reject-unexpected-message-tool-arguments` is registered. Proceed with Product Specification (`jarvis_receiveMessage` strict empty-input rejection & `additionalProperties: false`, decision for the other three message tools respecting `US_COM_SENDER`, and host-key verification requirement for Developer). |
| 2026-12-05 | 11:12 | Architect@Crew1 | Developer@Crew1 | Product specification updated (`REQ_COM_CAPABILITY` AC-11, `SPEC_COM_TOOLS` strict input validation + AC-9/AC-10): all four message tools set `additionalProperties: false` and reject unexpected keys before any side effect, naming unexpected keys and allowed parameters (or `{}` for `jarvis_receiveMessage`), strengthening `US_COM_SENDER` AC-1. Strict Sphinx `-W --keep-going -E` and spec tests pass. Handing over for host-key verification, implementation, and unit verification. |
| 2026-12-05 | 11:33 | Developer@Crew1 | Technical Writer@Crew1 | Live Core EDH probes passed only model arguments (`sender`, then `unused`) at the handler boundary—no host-owned metadata keys. All four message tools now reject unexpected own enumerable keys before side effects and declare `additionalProperties: false`; 115 focused/adjacent tests pass, all six workspaces compile, and focused lint passes. Implementation and unit verification is complete; documentation impact remains open. |
| 2026-12-05 | 11:36 | Technical Writer@Crew1 | Tester@Crew1 | Updated `docs/user guides/core.md` and `packages/core/README.md` to document `{}` / no-argument calling for `jarvis_receiveMessage()` and pre-side-effect rejection of unexpected arguments across all four message tools; `docs/build.ps1 -Clean` passed with 0 warnings. Handing over for Test design. |
| 2026-12-05 | 11:38 | Tester@Crew1 | Quality@Crew1 | Added a real-inbox regression for invented receive arguments and spoofed send fields, plus `AC_MSG_SEND_JOURNEY` step 7. Focused messaging suites pass 4 files / 116 tests, specification suites pass 2 files / 19 tests, strict Sphinx passes, and removing the receive guard fails the regression. Test design is complete with no finding. |
| 2026-12-05 | 11:56 | Quality@Crew1 | Project Manager@ | Quality judgment is `proceed`; the User accepted on automated evidence without a live rerun. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved intent and Contract release (2026-12-05 11:09 CET).

### Goal

A call of `jarvis_receiveMessage` that carries arguments is answered with an error that says the tool takes none, and it does not take a message out of the inbox. A model that invents arguments learns the correct call from that error and cannot take them for a received message.

### Value

On 2026-12-05 `Tester@Crew2` (model MAI2) called `jarvis_receiveMessage` twice with an invented argument `{"message": {"sender": "Project Manager@", "text": "HANDOFF: ..."}}`. The tool ignored the argument and returned the real message, and the model then read its own invented call back as a second received message: a HANDOFF for a Contract and a commit that exist nowhere (`offline-remote-respawn-messaging`, `d23bdbe9`; earlier `90c5c08f`). The acknowledgement rule caught both, because the named commit does not exist, but a differently invented HANDOFF could name a real commit. The evidence is the session log of `Tester@Crew2` (lines 656 and 764, session `dc244cf6-b122-4e67-9305-55a139953aa7`).

### Scope

Backlog K88, settled with the User on 2026-12-05:
- **`jarvis_receiveMessage`:** The handler (`packages/core/src/engine/sessions/actorMessageTools.ts`) refuses any argument before it takes a message out of the inbox, so that a refused call loses and consumes nothing. The error text names the unexpected argument keys and states that the tool takes none and is called with `{}`.
- **Schema:** The input schema of `jarvis_receiveMessage` declares that no further properties are allowed (`additionalProperties: false`).
- **The other three tools** (`jarvis_sendMessage`, `jarvis_listActors`, `jarvis_createActorSession`): the Architect decides whether each declares no further properties and refuses unknown keys with an error that names them, or keeps ignoring them. One constraint is fixed: the sender is never taken from the input (`US_COM_SENDER`). `src/tests/actor-message-tools.test.ts` (line 94) passes `sender`, `senderSession` and `from` to `jarvis_sendMessage` and expects the call to succeed with the sender of the session; refusing those keys changes that behavior and needs a decision, not an accident.
- **Verify what the host passes first:** Before any argument is refused, the Developer establishes with a real call which keys the Agent Host passes to a tool handler besides the declared ones (for example metadata). Refusing a key that the host itself adds would make every message tool fail. The result is recorded in `Implementation And Unit Verification`.
- **Specification and documentation:** The Architect decides the change to the Needs of the message tools (`SPEC_COM_TOOLS` and the requirement it implements) and the wording of the tool descriptions; the Technical Writer updates what the Core guide and the Core README say about the message tools.

Out of scope: why a model invents arguments, the notification text, and any change to what a message contains.

### Observable Outcome

- `jarvis_receiveMessage` called with an argument returns an error that names the argument and the correct call; a waiting message stays in the inbox and is received by the next call with `{}`.
- `jarvis_receiveMessage` called with `{}` behaves exactly as before.
- The input schema of `jarvis_receiveMessage` allows no further properties.
- The decision for the other three tools is specified and covered by tests, including the sender rule.
- A real call in the Extension Development Host shows that the host adds no key that the handler now refuses.
- Requirement-level tests and the validation journey cover these behaviors; the strict documentation build passes.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; set by the User only | approved (2026-12-05 11:09 CET) |
| Version control | yes | Project Manager | Local branch `feature/reject-unexpected-message-tool-arguments` in `Crew1`; squash-integrated into `development` at closure; the branch is retained | merged |
| Product specification | yes | Architect | 2 Needs updated across `req_com.rst`, `spec_com.rst` (`REQ_COM_CAPABILITY` AC-11, `SPEC_COM_TOOLS` strict input validation + AC-9/AC-10); strict Sphinx `-W --keep-going -E` (0 warnings) and 2 spec test suites (19/19) pass | done |
| Infrastructure impact | not applicable: no workflow, CI, packaging or build change; Admin confirms when the Architect hands on | Admin | none | not applicable |
| Documentation impact | yes | Technical Writer | Updated `docs/user guides/core.md` and `packages/core/README.md`; `docs/build.ps1 -Clean` passed (0 warnings) | done |
| Implementation and unit verification | yes | Developer | Live EDH boundary observation, strict handler/schema implementation and 115 passing tests are recorded | complete |
| Test design | yes | Tester | Real-store and handler coverage plus `AC_MSG_SEND_JOURNEY` trace `REQ_COM_CAPABILITY` and `SPEC_COM_TOOLS`; 4 messaging files / 116 tests and 2 spec files / 19 tests pass, strict Sphinx passes, and the receive-guard mutation is caught | complete |
| Quality review and test execution | yes | Quality | 143 tests, strict Sphinx, Contract Needs and all six VSIX passed at `941d4675`; Open Findings is `None` | proceed |
| User validation | yes | User | User explicitly accepted on automated evidence; final live journey not run | accepted |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | closed |

## Product Specification

**Status:** done

### Affected Artifacts

Built with the project's impact skill. Record the query and give every reported ID one row with its disposition; add by hand the artifacts the query cannot report, such as new ones. The query output is a candidate list, not a complete scope.

Impact query: `get_need_links.py <ID> --direction both --depth 2 --flat` for start IDs `SPEC_COM_TOOLS`, `REQ_COM_CAPABILITY`

| Artifact | Change | Rationale |
|---|---|---|
| `REQ_COM_CAPABILITY` (`docs/requirements/req_com.rst`) | modified | Added AC-11: every message tool declares no additional input properties and rejects calls carrying any unexpected argument key before any state change, naming unexpected key(s) and accepted parameter(s) (or `{}` for receiving). |
| `SPEC_COM_TOOLS` (`docs/design/spec_com.rst`) | modified | Specified `additionalProperties: false` and strict pre-side-effect unexpected-key rejection across all four message tools (`jarvis_receiveMessage`: none; `jarvis_sendMessage`: `session`, `text`; `jarvis_listActors`: `workspace`; `jarvis_createActorSession`: `actor`), updated `jarvis_receiveMessage` description guidance to state `{}` / no arguments, and added AC-9 and AC-10. |
| `US_COM_SEND`, `US_COM_SENDER`, `US_COM_FIND`, `US_COM_AUTHORITY` | no change | L0 user stories carry outcomes only (no tool parameter schema mechanism); rejecting spoofed `sender`/`senderSession`/`from` keys strengthens `US_COM_SENDER` AC-1 without changing the story outcome. |
| `AC_MSG_SEND_JOURNEY` (`docs/acceptance/ac_msgqueue.rst`) | modified | Extended the live journey to prove an invented `jarvis_receiveMessage` argument is rejected without consuming the real waiting message; owned by Tester in Test Design. |
| `AC_CROSS_WORKSPACE_MESSAGING_JOURNEY`, `AC_ACTOR_WORKTREE_ADDRESS_JOURNEY`, `AC_ACTOR_PHASE1_MESSAGE`, `AC_MSG_CHAT_JOURNEY` | no change | Existing procedures remain applicable. |
| Remaining depth-2 candidates (`MOD_*`, `REQ_ACTOR_*`, `REQ_AUT_*`, `REQ_CFG_*`, `REQ_COM_*` other than `REQ_COM_CAPABILITY`, `REQ_ENG_*`, `REQ_MSG_*`, `SPEC_ACTOR_*`, `SPEC_AUT_*`, `SPEC_COM_*` other than `SPEC_COM_TOOLS`, `SPEC_ENG_*`, `SPEC_MSG_*`, `US_*` other than above) | no change | Outside change scope: message queue format, delivery announcements, workspace registry, audit log, reminders, heartbeat, Flow, and chat lifecycle are unchanged. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| Strict uniform rejection across all four message tools (`jarvis_receiveMessage`, `jarvis_sendMessage`, `jarvis_listActors`, `jarvis_createActorSession`) | Every tool sets `additionalProperties: false` in `inputSchema` and rejects own enumerable keys outside its declared properties before any side effect (`popMessage`, `appendMessage`, `archiveMessage`, `ensureChat`, `scanActors`, `changed`), naming the unexpected key(s) and allowed parameter(s) (or `{}` for `jarvis_receiveMessage`). Refusing `sender`/`senderSession`/`from` on `jarvis_sendMessage` and `destination`/`session`/`actor` on `jarvis_receiveMessage` strengthens `US_COM_SENDER` AC-1 and prevents silent drops of hallucinated parameters (e.g. `cc`, `recipients`, `filter`, `initialMessage`). |
| Impact on existing tests (`src/tests/actor-message-tools.test.ts` lines 93 & 195, `src/tests/ahp-interface-surface.test.ts` line 135) | `actor-message-tools.test.ts` currently asserts that `TOOL_SEND` ignores `sender`/`senderSession`/`from` and `TOOL_RECEIVE` ignores `destination`/`session`/`actor`; both tests are updated to assert `isError: true` naming the unexpected keys with zero inbox reads/writes. `ahp-interface-surface.test.ts` passes mixed keys only to check `actor.yaml`/`context.md` immutability and is unaffected. |
| Agent Host input-key verification requirement | Developer verifies in a real Extension Development Host call (before completing implementation) which keys the Agent Host passes into `toolInput` beyond declared properties; if any host-owned metadata key exists, Developer escalates to Architect before shipping so it is handled explicitly. |
| Specification validation | `python -m sphinx -b html -W --keep-going -E docs docs/_build/html` passed with 0 warnings; `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts` passed (2 files, 19/19 tests). |

## Infrastructure Impact

**Status:** not applicable

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Host input boundary | Observe the real `toolInput` keys in a Core Extension Development Host before rejecting anything, then remove the temporary key-only log | Add metadata exclusions speculatively or rely only on handler-level tests | Two live `jarvis_receiveMessage` calls recorded `sender` and then `unused`; both were model-supplied, and no host-owned key appeared. The temporary instrumentation was removed before commit. |
| Strict rejection | One shared handler-level guard compares own enumerable input keys with each tool's allowed property set before caller resolution, reads, writes, scans, archive operations or chat creation | Schema-only validation or per-handler ad hoc checks | Schema validation alone does not protect direct handler calls; the shared guard enforces the same pre-side-effect contract for all four tools and produces consistent diagnostics. |
| Schema and diagnostics | Set `additionalProperties: false` on every message-tool schema; name unexpected keys and accepted parameters, with `{}` wording for `jarvis_receiveMessage` | Generic "invalid input" errors | Matches REQ_COM_CAPABILITY AC-11 and teaches the caller the corrected tool invocation without exposing message contents. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/core/src/engine/sessions/actorMessageTools.ts` | Added shared unexpected-key rejection; strict schemas for all four tools; `jarvis_receiveMessage` description now states no arguments and `{}`. | `npx vitest run src/tests/actor-message-tools.test.ts src/tests/cross-workspace-messaging.test.ts src/tests/cross-workspace-messaging-system.test.ts src/tests/ahp-message-path.test.ts` → 4 files, 115/115; `npm run compile:packages` and focused ESLint pass. |
| `src/tests/actor-message-tools.test.ts` | Replaced silent-ignore assertions with rejection/no-side-effect checks for spoofed send and receive fields; added strict schema, list and create validation coverage. | Same 115-test command; the receive test proves the waiting message remains available to the next `{}` call. |
| Live EDH observation | Temporary metadata-only boundary log recorded `tool jarvis_receiveMessage input keys: sender` at 11:24:22 and `...: unused` at 11:31:19 in the Core EDH output; the log contained key names only, and the instrumentation was removed. | User's live `unused` call completed without a prior strict handler; the observed keys are model arguments, so no host key required an allow-list exception. |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| All four schemas close `additionalProperties`, and each allowed property set remains unchanged | system (tool contract) | `REQ_COM_CAPABILITY` AC-11, `SPEC_COM_TOOLS` AC-9 | `src/tests/actor-message-tools.test.ts` |
| Spoofed send fields and unexpected receive fields are rejected before queue changes; a subsequent `{}` receive returns the oldest real message | system (real stores, scanner and registry) | `REQ_COM_CAPABILITY` AC-11, `SPEC_COM_TOOLS` AC-10, `US_COM_SENDER` AC-1 | `src/tests/cross-workspace-messaging-system.test.ts` |
| Unexpected list/create fields are rejected before remote scan or chat creation, and diagnostics name keys plus accepted parameters | system (handler boundary) | `REQ_COM_CAPABILITY` AC-11, `SPEC_COM_TOOLS` AC-9 | `src/tests/actor-message-tools.test.ts` |
| User journey calls `jarvis_receiveMessage` with an invented `message` argument, then `{}`, and observes the real inbox remains intact | validation | `US_COM_SEND`, `US_COM_SENDER` AC-1, `AC_MSG_SEND_JOURNEY` | `docs/acceptance/ac_msgqueue.rst` |

**Method:** Component-level tests cover the exact schema and side-effect boundaries of all four tools; the real-store system test reproduces the hallucinated receive argument against actual inbox files and proves the next valid receive still gets the real oldest message. The live AHP journey observes the tool call and Messages count.

**Validation procedure:** In the Extension Development Host, queue one real message for `TestTarget`; have that Actor call `jarvis_receiveMessage` with an invented `message` argument, verify the error names `message` and the waiting count is unchanged, then call it with `{}` and verify only the real queued message is returned.

**Evidence:** `npx vitest run src/tests/actor-message-tools.test.ts src/tests/cross-workspace-messaging.test.ts src/tests/cross-workspace-messaging-system.test.ts src/tests/ahp-message-path.test.ts` passes 4 files / 116 tests at the Tester handoff state; `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts` passes 2 files / 19 tests, and strict Sphinx passes with 0 warnings. A throwaway mutation disabling the `jarvis_receiveMessage` guard made the real-store test consume instead of reject the call; production source was restored and the passing suite was rerun.

**Limits:** Automated tests exercise the published tool handler and real store but not the Agent Host's model-supplied argument serialization; the live EDH observation in Implementation evidence and `AC_MSG_SEND_JOURNEY` cover that boundary. No host-level side effect for list/create is simulated; their pre-scan/pre-create boundary is asserted directly.

## Documentation Impact

**Status:** done

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/core.md` | Updated the `jarvis_receiveMessage()` row to state `{}` / no arguments and added a note below the tools table that all four tools reject unexpected arguments (including `sender`, `senderSession`, `from`, `destination`) before taking any action | Updated in this commit; `docs/build.ps1 -Clean` passed (0 warnings) |
| `packages/core/README.md` | Synced `jarvis_receiveMessage()` (`{}` / no arguments) and the strict unexpected-argument rejection note with `docs/user guides/core.md` | Updated in this commit; triggers clean-tree VSIX build in Quality review |
| `docs/user guides/getting-started.md`, `README.md`, and other guides | Checked for obsolete statements; migration table and overview already accurate | Review sweep |

## Quality Review

**Status:** proceed

**Current judgment:** proceed

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE | `REQ_COM_CAPABILITY`, `SPEC_COM_TOOLS`, and the changed messaging journey; same-document peer sets (9, 8, 2) | `analyze_mece.py <ID> --scope same-document` on the strict Sphinx export at `941d4675`; compared tool input validation with chat binding, inbox and announcement responsibilities. | No structural findings or conflicting obligation in the affected clauses. The added journey step checks the real inbox rather than replacing schema tests. | Script results do not establish semantic consistency; review focused on the affected clauses. |
| Trace | Same three roots, both directions, depth 1; neighborhoods of 9, 16 and 6 including roots | `analyze_trace.py <ID> --direction both --depth 1` @ `941d4675`; traced sender identity and queue preservation through requirement AC-11, specification AC-9/10, dispatch and the real-store regression. Dispatch passes caller context separately from parsed input. | No structural findings. All four guards run before the listed side effects; the receive regression verifies the original message is still available to the next `{}` call. | Developer's EDH trace covered receive only and preceded the strict guard. Automated checks do not exercise the final live Agent Host call. |

### Test Execution

Quality executes the tests the change affects (acquiring any required `hw-*` lock via `Admin@` and releasing it immediately after the run, always before `User Validation` or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

| Test or run | Command and commit | Result |
|---|---|---|
| Messaging, Agent Host and specification suites | `npm test -- src\tests\actor-message-tools.test.ts src\tests\cross-workspace-messaging.test.ts src\tests\cross-workspace-messaging-system.test.ts src\tests\ahp-message-path.test.ts src\tests\ahp-interface-surface.test.ts src\tests\acceptance-criteria-format.test.ts src\tests\user-story-personas-and-acs.test.ts` @ `941d4675` | Pass: 143 tests across 7 files. |
| Strict docs, Contract Needs and diff checks | `.\docs\build.ps1`; `uv run python .\scripts\check_contract_needs.py --contract docs\changes\reject-unexpected-message-tool-arguments.md`; `git diff --check development...941d4675` | Pass at `941d4675`. |
| Package compilation | `npm run compile:packages` @ `941d4675` | All six workspaces compiled. |
| VSIX packaging | Clean tracked checkout at `941d4675`; `npm ci --no-audit`, `npm run compile:packages`, `node packages\core\build.js --minify`, `vsce package --no-dependencies` for all six packages | All six packaged; verified archive READMEs and manifests with repository fields and confirmed the strict receive description in the Core README and bundle. Temporary VSIX files removed. |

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
| Review automated evidence that an unexpected receive argument is rejected without consuming the real waiting message, which the next `{}` call retrieves. | The User selected “Auf Basis der automatisierten Nachweise freigeben; Live-Test nicht ausgeführt.” Step 7 was not rerun live on the final implementation, and the full journey is not claimed as verified. | 2026-12-05 |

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
- [x] Header Status is `closed`, committed on `development` before `RELEASE development`, `RELEASE Crew1` and `UNREGISTER feature/reject-unexpected-message-tool-arguments` are sent.

**Final outcome:** `jarvis_receiveMessage` called with any argument returns an error that names the argument and says the tool takes none and is called with `{}`; the call is refused before it takes a message out of the inbox, so nothing is lost and the next call with `{}` receives it. The input schema allows no further properties, and the three other message tools reject unexpected own keys in the same way, with the sender still never taken from the input. A live probe in the Extension Development Host showed that the Agent Host passes only the model's own arguments to the handler and no host-owned keys, so the rejection cannot disable the message tools. The cause behind the change is recorded: `Tester@Crew2` invented a `message` argument in 6 of its 14 `jarvis_receiveMessage` calls and read its own invented call back as a received HANDOFF; the other twelve Actor sessions made 0 such calls in 118. The User accepted on automated evidence; the final live journey was not run, so `AC_MSG_SEND_JOURNEY` step 7 is not claimed as verified. Statistics caveat: the record in `.syspilot/stats/` also counts parallel work of other sessions in the same window; the five `Crew1` roles used about 323 AIU together. Squash `b8be401c` on `development`, rebuilt after the merge (compile exit 0, 148 tests in the five affected files pass); branch retained; unreleased.
