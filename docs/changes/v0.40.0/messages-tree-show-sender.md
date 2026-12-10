# Change Contract: messages-tree-show-sender

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager@<br>
**Assigned crew:** Crew2<br>
**Current blocker:** none<br>
**Created:** 2026-12-08<br>
- **Operation Mode**: **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-08 | 19:20 | Project Manager | Architect@Crew2 | User approved Contract release (2026-12-08 19:20 CET); `Crew2` held via Resource Mutex. Determine specification impact and update Needs before handing on. |
| 2026-12-08 | 19:24 | Architect@Crew2 | Admin@Crew2 | Product Specification completed (`US_MSG_TREE` AC-6, `REQ_MSG_EXPLORER` AC-3, `SPEC_MSG_TREEPROVIDER` `getChildren`/`getTreeItem`/AC-6). Strict Sphinx (`-W --keep-going -E`) and 3 spec vitest suites (28/28) pass. |
| 2026-12-08 | 19:26 | Admin@Crew2 | Developer@Crew2 | Infrastructure Impact completed (no build, CI, workflow, manifest, or `.gitignore` changes required; `Crew2` toolchain and `packages/core` bundle verified clean). |
| 2026-12-08 | 19:29 | Developer@Crew2 | Technical Writer@Crew2 | Implemented sender-first message leaves with trimmed qualifier-preserving labels, truncated previews, full plain-string tooltips, and `unknown` fallback at `e6defdfb`; focused tests 9/9, full suite 1,263/1,263, and all package compilation pass. Handing over for documentation impact. |
| 2026-12-08 | 19:31 | Technical Writer@Crew2 | Tester@Crew2 | Updated `docs/user guides/core.md` for sender-first waiting message rows, qualifiers/`unknown` fallback, truncated preview, and tooltip (`7e3d552e`); `docs/build.ps1 -Clean` passed. Handing over for test design. |
| 2026-12-08 | 19:33 | Tester@Crew2 | Quality@Crew2 | Completed sender/qualifier, fallback, exact truncation-boundary, plain-tooltip, command-preservation, and EDH validation coverage. Focused suite passes 13/13; handing over for review and execution. |
| 2026-12-08 | 19:37 | Quality@Crew2 | Architect@Crew2 | Verification blocked at `76a81869`: the real queue-to-tree path renders `unknown` for a blank sender but drops and logs a file with no sender field, contradicting the promised fallback. Storage changes are excluded from the approved scope. |
| 2026-12-08 | 20:22 | Architect@Crew2 | Technical Writer@Crew2 | User confirmed narrowing `unknown` fallback to empty or whitespace-only `sender` strings while keeping `REQ_MSG_QUEUE` AC-1 strict (2026-12-08 20:21 CET; PM authorized updating `Intent And Outcome`). Aligned `Intent And Outcome`, `REQ_MSG_EXPLORER` AC-3, and `SPEC_MSG_TREEPROVIDER` (`getChildren`/AC-6); strict Sphinx and 3 spec vitest suites (28/28) pass. Handing over to align `docs/user guides/core.md` before `Tester@Crew2` adds real inbox-to-tree test coverage. |
| 2026-12-08 | 20:23 | Technical Writer@Crew2 | Tester@Crew2 | Aligned `docs/user guides/core.md` (`unknown` fallback for empty or whitespace-only `sender`) at `9c02c340`; `docs/build.ps1 -Clean` passed. Handing over for real inbox-to-tree test coverage. |
| 2026-12-08 | 20:24 | Tester@Crew2 | Quality@Crew2 | Added real inbox-file-to-tree coverage: qualified sender and whitespace fallback render; an omitted sender is logged and omitted under strict `REQ_MSG_QUEUE` AC-1. Focused suite passes 14/14. |
| 2026-12-08 | 23:24 | Quality@Crew2 | Project Manager@ | Recorded `proceed` at `5affe430` and the User's acceptance of the sender-display journey. No open findings; the EDH resource was released before validation. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User reported cross-workspace sender confusion in the MESSAGES tree (`Project Manager` shown as destination without `Project Manager:syspilot` visible as sender) and authorized starting this Change on `Crew2` (2026-12-08 19:18 CET). User confirmed narrowing the `unknown` fallback to empty or whitespace-only `sender` strings and keeping `REQ_MSG_QUEUE` AC-1 strict (2026-12-08 20:21 CET; `Project Manager@` authorized updating `Intent And Outcome`).

### Goal

Display the message sender (`element.sender`, including cross-workspace qualifiers such as `Project Manager:syspilot`) on each `MessageLeafNode` in the Jarvis `Messages` tree view (`MessageTreeProvider.getTreeItem`), so users can immediately see who sent a queued message instead of seeing only the recipient group and truncated message text.

### Value

Eliminates confusion when an Actor receives a cross-workspace message from a same-named Actor in another workspace (e.g. `Project Manager:syspilot` -> `Project Manager`), and makes every queued message's origin visible at a glance without opening the inbox JSON file.

### Scope

- Included: `packages/core/src/apps/session/messageTreeProvider.ts` (`MessageTreeProvider.getTreeItem` rendering `element.sender` cleanly, e.g. in `description` / `tooltip`, keeping the truncated message preview readable), affected product specifications/Needs (`REQ_MSG_EXPLORER`, `SPEC_MSG_TREEPROVIDER`, etc.), affected unit/system tests, and affected user-facing documentation if any describes message leaf nodes.
- Excluded: changing inbox JSON format, cross-workspace addressing (`actorMessageTools.ts`), or the Flow extension (all of which already preserve full `sender` addresses like `Project Manager:syspilot`).

### Observable Outcome

- Each `MessageLeafNode` in the `Messages` tree displays its sender (including `:workspace` qualifiers for cross-workspace messages and `unknown` fallback when `sender` is empty or whitespace-only; files omitting the required `sender` string remain skipped per `REQ_MSG_QUEUE` AC-1/AC-7) alongside the truncated message preview.
- Strict Sphinx build, affected unit/system tests, and clean-tree 6-VSIX packaging pass with zero regressions.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved (User 2026-12-08) | approved |
| Contract release | yes | User | User approved Contract release (2026-12-08 19:20 CET) | approved |
| Version control | yes | Project Manager | Local branch `feature/messages-tree-show-sender`; squash-integrated into `development` at `8a10abe9`; the branch is retained | complete |
| Product specification | yes | Architect | `US_MSG_TREE` AC-6, `REQ_MSG_EXPLORER` AC-3, and `SPEC_MSG_TREEPROVIDER` (`getChildren`/`getTreeItem`/AC-6) updated; strict Sphinx (`-W --keep-going -E`) and 3 spec vitest suites (28/28) pass | done |
| Infrastructure impact | yes | Admin | Confirmed no infrastructure changes required (`packages/core` manifest/bundle/`.vscodeignore`, `core-gh` shim, `.vscode/tasks.json`, `eslint.config.js`, `.github/workflows/{release,docs}.yml`, and `.gitignore` unaffected; `Crew2` build, bundle, lint, and baseline tests verified clean) | complete |
| Documentation impact | yes | Technical Writer | Updated `docs/user guides/core.md` at `7e3d552e` and aligned empty/whitespace-only `unknown` fallback at `9c02c340`; `docs/build.ps1 -Clean` passed | done |
| Implementation and unit verification | yes | Developer | Sender-first tree leaves implemented and verified at `e6defdfb`; 9 focused and 1,263 full tests pass, all six workspaces compile | done |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | done (see Test Design) |
| Quality review and test execution | yes | Quality | `proceed` at `cf90de42`: approved fallback matches the real reader and renderer; 1,268 tests, strict docs and Windows EDH pass; prior compilation and six-VSIX evidence still applies | proceed |
| User validation | yes | User | User explicitly accepted the presented sender-display journey on 2026-12-08; see User Validation | accepted |
| Closure | yes | Project Manager | Squash-integrated into `development` at `8a10abe9`; statistics in `.syspilot/stats/messages-tree-show-sender-stat.md` | complete |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `messages-tree-show-sender` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire `development`. Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew2` | `Project Manager@` | Acquired for `messages-tree-show-sender`. Authorizes dispatch writes in `Crew2` and all `Current responsibility` writes on `feature/messages-tree-show-sender` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew2` is verified clean (`git -C Crew2 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `messages-tree-show-sender`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew2` clean-tree + detach verification onto `development` before releasing `development` and `Crew2` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | Test-running crew actor | not applicable: Core Messages tree UI only; no Outlook COM/MAPI interaction. |
| `hw-win-sandbox` (Windows Sandbox VM) | Test-running crew actor | not applicable: Core Messages tree UI only; no Windows Sandbox interaction. |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | Acquire for `messages-tree-show-sender` before any live EDH run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `messages-tree-show-sender`) and release immediately after the run — always before handoff, `User Validation`, or integration. |

## Product Specification

**Status:** done

### Affected Artifacts

Built with the project's impact skill. Record the query and give every reported ID one row with its disposition; add by hand the artifacts the query cannot report, such as new ones. The query output is a candidate list, not a complete scope.

Impact query: `get_need_links.py REQ_MSG_EXPLORER --direction both --depth 2 --flat` and `get_need_links.py SPEC_MSG_TREEPROVIDER --direction both --depth 2 --flat` (union: 68 IDs).

| Artifact | Change | Rationale |
|---|---|---|
| `US_MSG_TREE` (`docs/userstories/us_msg.rst`) | modified | Added `AC-6` (outcome-only L0 criterion): each waiting message under a destination identifies its sender reference (including cross-workspace origin when present) alongside a preview of the message text. |
| `REQ_MSG_EXPLORER` (`docs/requirements/req_msg.rst`) | modified | Updated `AC-3`: each child node displays the sender reference (preserving `@worktree` and `:workspace` qualifiers, `unknown` fallback when empty or whitespace-only; files omitting the required `sender` string remain skipped per `REQ_MSG_QUEUE` AC-1/AC-7) prominently alongside the truncated message preview so the sender stays visible in a narrow sidebar, plus a tooltip with sender and full message text. |
| `SPEC_MSG_TREEPROVIDER` (`docs/design/spec_msg.rst`) | modified | Updated `getChildren` (`sender = m.sender.trim() || 'unknown'` for empty/whitespace-only strings; files omitting `sender` remain skipped by `readQueue` per `REQ_MSG_QUEUE` AC-1/AC-7), `getTreeItem` for `MessageLeafNode` (`label = sender`, `description = truncated` max 80 chars, `tooltip =` plain string `From: <sender>\n<full text>`, keeping `contextValue = 'messageItem'` and `command = jarvis.openMessageFile`), and added `AC-6`. |
| `AC_ACTOR_PHASE1_MESSAGE`, `AC_ACTOR_WORKTREE_ADDRESS_JOURNEY`, `AC_CROSS_WORKSPACE_MESSAGING_JOURNEY`, `AC_MSG_SEND_JOURNEY`, `MOD_MESSAGING`, `REQ_ACTOR_ADDRESS`, `REQ_ACTOR_FILES_TREE`, `REQ_ACTOR_TREE`, `REQ_CFG_FIXEDPATHS`, `REQ_CFG_MSGDIR`, `REQ_CFG_TOGGLES`, `REQ_COM_AGENTHOST`, `REQ_COM_CAPABILITY`, `REQ_COM_CLIENT`, `REQ_COM_RECORD`, `REQ_EXP_TREEVIEW`, `REQ_FLOW_LOGVIEWER`, `REQ_FLOW_WEBVIEWPANEL`, `REQ_MSG_AUTODELIVER_CMDS`, `REQ_MSG_AUTODELIVER_CONFIG`, `REQ_MSG_AUTODELIVER_TREE`, `REQ_MSG_DELETE`, `REQ_MSG_EDITORPLACEMENT`, `REQ_MSG_MIGRATION`, `REQ_MSG_QUEUE`, `REQ_MSG_REMINDERS_VIEW`, `REQ_MSG_WSREGISTRY`, `REQ_PIM_CATVIEW`, `REQ_REC_LIVEVIEW`, `REQ_RES_VIEW`, `SPEC_ACTOR_CREATETOOL`, `SPEC_ACTOR_FILES`, `SPEC_ACTOR_TREE`, `SPEC_AUT_QUEUEEXEC`, `SPEC_CFG_STATEMIGRATION`, `SPEC_COM_INBOX`, `SPEC_COM_TOOLS`, `SPEC_EXP_COLLAPSEALL`, `SPEC_EXP_EXTENSION`, `SPEC_EXP_MESSAGE_OPENFILE`, `SPEC_FLOW_LOGVIEWER`, `SPEC_FLOW_REQUEUE`, `SPEC_FLOW_WEBVIEW`, `SPEC_MSG_AUDITLOG`, `SPEC_MSG_AUTODELIVER_CMDS`, `SPEC_MSG_AUTODELIVER_STORE`, `SPEC_MSG_AUTODELIVER_TAG`, `SPEC_MSG_AUTODELIVER_TREE`, `SPEC_MSG_EDITORPLACEMENT`, `SPEC_MSG_MIGRATION`, `SPEC_MSG_QUEUESTORE`, `SPEC_MSG_REMINDERSLOOP`, `SPEC_MSG_REMINDERSTORE`, `US_ACTOR_ACTORS`, `US_AUT_HEARTBEATTREE`, `US_COM_DELIVERY`, `US_COM_NAME`, `US_COM_SEND`, `US_DEV_LOGGING`, `US_EXP_SIDEBAR`, `US_FLOW_CHORDVIEW`, `US_FLOW_LOGVIEWER`, `US_MSG_EDITORPLACEMENT`, `US_MSG_LOGGING`, `US_MSG_MCPSERVER`, `US_MSG_REMINDERS` | no change | Out of scope: inbox JSON schema (`REQ_MSG_QUEUE`), cross-workspace addressing (`REQ_ACTOR_ADDRESS`), root-level auto-delivery grouping (`SPEC_MSG_AUTODELIVER_TREE`), open-file (`SPEC_EXP_MESSAGE_OPENFILE`) and delete (`REQ_MSG_DELETE`) actions, Flow, Reminders, and other views/packages are unchanged; `REQ_EXP_TREEVIEW` already delegates Messages display to `REQ_MSG_EXPLORER`. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| **`label = sender` and `description = truncated` (rather than `label = truncated` and `description = sender`):** In VS Code's narrow sidebar (~250–350 px), an 80-char message preview in `label` overflows the row and pushes `description` completely out of view. Putting `sender` in `label` guarantees the sender (including `:workspace` / `@worktree` qualifiers) is always visible first, while `description` shows the truncated preview in muted secondary style right beside it. | `packages/core/src/apps/session/messageTreeProvider.ts` (`MessageLeafNode` already carries `sender`); `SPEC_MSG_TREEPROVIDER` `getTreeItem` and `AC-6`. |
| **Plain-string tooltip `From: <sender>\n<full text>` + empty/whitespace-only sender normalization:** Plain string avoids unintended Markdown rendering of arbitrary message content while showing full sender and untruncated text on hover. Normalizing `sender.trim() || 'unknown'` handles empty and whitespace-only `sender` strings in both `getChildren` and `getTreeItem`, while `REQ_MSG_QUEUE` AC-1/AC-7 stays strict and skips malformed inbox files omitting `sender` (User confirmed 2026-12-08 20:21 CET). | `SPEC_MSG_TREEPROVIDER` `getChildren`, `getTreeItem`, and `AC-6`; `REQ_MSG_EXPLORER` AC-3. |
| **Spec validation:** Strict Sphinx HTML build and all 3 spec format/hygiene vitest suites pass with 0 warnings/errors. | `sphinx-build -b html -W --keep-going -E -q docs docs/_build/html` (exit 0); `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` (3 files, 28/28 passed). |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| Build & bundling (`package.json`, `packages/core/tsconfig.json`, `packages/core/build.js`, `.vscode/tasks.json`) | None — `packages/core/src/apps/session/messageTreeProvider.ts` is internal to `packages/core` (`MessageLeafNode` already includes `sender: string`; no cross-package `.d.ts` contract, new script, or runtime dependency) and bundles into `packages/core/out/extension.js` via `esbuild`. | No change required. Verified in `Crew2` at `9abf1861`: `npm run compile:packages` (exit 0 across all 6 workspaces), `node packages/core/build.js --minify` (`310.3kb`, exit 0), and local `node_modules\jarvis-core` symlink points to `C:\workspace\jarvis.worktrees\Crew2\packages\core`. |
| Extension manifests & VSIX packaging (`packages/core/package.json`, `packages/core/.vscodeignore`, `packages/core-gh/package.json`) | None — `MessageLeafNode` keeps `contextValue = 'messageItem'` and `command = 'jarvis.openMessageFile'`; no new commands, menus, settings, views, or assets are contributed, and `packages/core-gh` (`contributes: {}`) remains unaffected. | No change required. Inspected `packages/core/package.json` (`jarvisMessages` / `messageItem` / `jarvis.openMessageFile`), `packages/core/.vscodeignore`, and `packages/core-gh/package.json`. Note: because `packages/core/src/apps/session/messageTreeProvider.ts` changes inside `packages/core`, Quality's clean-tree 6-VSIX packaging check applies at `Quality Review`. |
| Linting & unit/system test runner (`eslint.config.js`, `vitest.config.ts`) | None — existing ESLint flat config and Vitest runner cover `packages/core/src/**/*.ts` and `src/tests/**/*.test.ts` without modification. | No change required. Verified `npm run lint` (0 errors, 272 pre-existing warnings, exit 0) and `npx vitest run src/tests/message-tree-delivery-state.test.ts src/tests/ui-improvements.test.ts` (2 files, 22/22 passed) in `C:\workspace\jarvis.worktrees\Crew2`. |
| CI/CD workflows & repository ignore rules (`.github/workflows/release.yml`, `.github/workflows/docs.yml`, `.gitignore`) | None — tree-item presentation reads existing `.jarvis/messages/` inbox JSON in memory without introducing new build steps, Sphinx extensions, or runtime files on disk. | No change required. Inspected `.github/workflows/release.yml`, `.github/workflows/docs.yml`, and `.gitignore` (`# BEGIN JARVIS MANAGED` and `testdata/.jarvis/`). |

## Implementation And Unit Verification

**Status:** done

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Sender visibility in narrow rows | Put `sender` in the primary label and the 80-character preview in `description` | Keep preview in label and sender in description/tooltip | The primary sender remains visible before secondary text; qualifiers survive unchanged. |
| Full hover text | Plain tooltip `From: <sender>\n<full text>` | Markdown tooltip or no tooltip | Avoids Markdown interpretation of arbitrary message content while retaining the complete untruncated message. |
| Defensive sender normalization | `sender.trim() || 'unknown'` in children and rendering | Render stored values verbatim or normalize only during rendering | Children and rendering share the same visible value, including whitespace-only fallback. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/core/src/apps/session/messageTreeProvider.ts` | Sender-first label, preview description, full plain tooltip, and blank-sender fallback | `npx vitest run src/tests/message-tree-delivery-state.test.ts` @ `e6defdfb`: 9/9 passed; `npm test`: 92 files, 1,263 tests passed |
| `src/tests/message-tree-delivery-state.test.ts` | Covered qualified cross-workspace sender, 80-character preview truncation, tooltip content, and `unknown` fallback | Same focused and full-suite commands @ `e6defdfb`: pass |

## Test Design

**Status:** done

| Test | Kind | Traces to | Location |
|---|---|---|---|
| A queued cross-workspace sender is shown first with `@worktree` / `:workspace` qualifiers intact; blank or whitespace-only sender becomes `unknown` | system | `US_MSG_TREE` AC-6, `REQ_MSG_EXPLORER` AC-3, `SPEC_MSG_TREEPROVIDER` AC-6 | `src/tests/message-tree-delivery-state.test.ts` |
| Preview length is 79/80 unchanged and 81 becomes exactly 80 characters ending in `...`; full text remains in the tooltip | system | `REQ_MSG_EXPLORER` AC-3, `SPEC_MSG_TREEPROVIDER` AC-6 | `src/tests/message-tree-delivery-state.test.ts` |
| Tooltip is a plain string containing sender plus verbatim full text, including Markdown/HTML-like content, while open-file command and `messageItem` context remain unchanged | system | `US_MSG_TREE` AC-6, `REQ_MSG_EXPLORER` AC-3, `SPEC_MSG_TREEPROVIDER` AC-6 | `src/tests/message-tree-delivery-state.test.ts` |
| Real inbox files preserve a qualified sender, render an empty/whitespace sender as `unknown`, and reject an omitted sender before the provider sees it | system | `US_MSG_TREE` AC-6, `REQ_MSG_EXPLORER` AC-3, `REQ_MSG_QUEUE` AC-1, `SPEC_MSG_QUEUESTORE`, `SPEC_MSG_TREEPROVIDER` AC-6 | `src/tests/message-tree-sender-disk.test.ts` |
| Journey: send from `Project Manager:syspilot` to a same-named local `Project Manager`; observe sender-first row, preview truncation and full tooltip without opening JSON, then verify the row still opens its inbox file | validation | `US_MSG_TREE` AC-6, `REQ_MSG_EXPLORER` AC-3, `SPEC_MSG_TREEPROVIDER` AC-6 | User validation |

**Validation procedure:** In an Extension Development Host, queue one local message and one message from a cross-workspace sender to the same destination. In the MESSAGES view, expand the destination and confirm each leaf shows the sender as the primary row text; the cross-workspace row must visibly include `Project Manager:syspilot` (or its equivalent qualified address), not only the destination. Use a message longer than 80 characters and confirm the secondary preview is truncated to 80 characters, while hovering shows the full sender and untruncated text as plain text. Add or queue a message with a blank sender through a controlled fixture and confirm `unknown` appears. Click the leaf and confirm the existing inbox JSON file opens.

**Evidence:** `npx vitest run src/tests/message-tree-delivery-state.test.ts src/tests/message-tree-sender-disk.test.ts` passed 14 tests in 2 files. The disk-backed test proves qualified and whitespace sender strings reach the rendered tree while an omitted sender is rejected and warned by the real queue reader.
| {test ID or title} | system / validation | {REQ or US ID} | {test file or procedure} |

## Documentation Impact

**Status:** done

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/core.md` | Documented that each waiting message row in the Messages view shows its sender (preserving `@worktree` and `:workspace` qualifiers, or `unknown` if empty or whitespace-only) alongside a truncated preview, with the sender and full message text in its tooltip | Updated at `7e3d552e`, aligned at `9c02c340`; `docs/build.ps1 -Clean` passed |
| Remaining owned user-facing docs (`README.md`, `packages/*/README.md`, `docs/user guides/getting-started.md`, `docs/user guides/index.md`, other package guides, `docs/model-considerations.md`) | Swept for obsolete statements about Messages view leaf formatting; no updates needed | Grep sweep across all user-facing docs; no affected statements found |

## Quality Review

**Status:** proceed

**Current judgment:** proceed at `cf90de42`. The User-approved scope clarification removes the conflict identified at `76a81869`: empty or whitespace-only sender strings display `unknown`; files without a sender field remain invalid and are logged and skipped. The corrected intent, requirements, design, implementation, user guide and real-storage test agree. No packaged inputs changed between these revisions.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE | `US_MSG_TREE`, `REQ_MSG_EXPLORER`, `SPEC_MSG_TREEPROVIDER`; same-document, same-type peers | `analyze_mece.py <ID> --scope same-document` against strict Sphinx output at `cf90de42`; 5 story, 17 requirement and 16 design objects including starts; no structural flags. Checked the corrected clauses against the previously reviewed unchanged peer obligations. | `REQ_MSG_EXPLORER` AC-3 now limits `unknown` to empty or whitespace-only strings and leaves `REQ_MSG_QUEUE` AC-1 intact. No remaining overlap or contradiction found in the changed obligations. | Need-level structural analysis cannot determine whether malformed data reaches a renderer. |
| Trace | Same starts; both directions, depth 1 | `analyze_trace.py <ID> --direction both --depth 1` at `cf90de42`; 9/6/7 objects by start, 18 distinct, 21 edge observations, no unresolved targets. Compared the corrected criteria, `SPEC_MSG_QUEUESTORE`, the actual reader and provider, the disk-backed test and the open-file command. | The real inbox test shows qualified and whitespace-only strings reach the renderer, while an omitted field is warned and skipped before normalization. Row identity and open-file behavior are preserved. | Direct links do not prove runtime reachability or rendered UX; the disk test and EDH exercise those separately. |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `messages-tree-show-sender`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew2` and `messages-tree-show-sender`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

| Test or run | Command and commit | Result |
|---|---|---|
| Full automated suite | `npm test -- --testTimeout 15000` @ `cf90de42` | Pass: 1,268 tests in 93 files, including the real inbox-to-tree test and exact preview boundary checks. |
| Strict docs | `sphinx-build -b html -W --keep-going -q docs docs/_build/html` @ `cf90de42` | Pass. The corrected requirements, design, user guide and Contract agree on the blank-versus-absent distinction. |
| Compilation and six VSIX | `npm run compile:packages`, minified Core and `vsce package --no-dependencies` for Core, PIM, Recorder, MCP, Flow and Kanban @ clean `76a81869` | Pass; inspected package manifests, README entries, entry points, repository metadata and Core message-rendering bundle. Used existing dependencies. |
| Disk-backed queue-to-tree fixture | `src/tests/message-tree-sender-disk.test.ts` in the full suite @ `cf90de42` | Pass: actual inbox writes and scanning preserve the qualified label, show `unknown` for whitespace-only input, and log and omit the record with no sender field, as approved. |
| Windows EDH | Isolated workspace and unchanged Core bundle @ `cf90de42`; seeded inbox files, rendered UI inspection, hover and click | Pass at 298 px sidebar width: local and `Project Manager:syspilot` labels render first, blank sender renders `unknown`, and absent sender yields no row. The long secondary preview is 80 characters including the ellipsis, hover shows the complete literal text, and clicking opens `02-cross.json`. This verifies recipient display, not cross-workspace delivery. `hw-edh` released before User validation. |

When `Quality@Crew2` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/messages-tree-show-sender`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test. For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | | |

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After `Quality@Crew2` records `proceed`, `Quality@Crew2` presents the observable outcome directly to the User, and in that same step opens the Contract in the User's editor. The User executes the validation procedures and communicates the decision directly to `Quality@Crew2`, who records it here. If the User accepts, `Quality@Crew2` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew2` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| `US_MSG_TREE` AC-6 | User selected `accepted` for the presented MESSAGES journey: sender-first display distinguishes `Project Manager:syspilot` from the same-named destination, with a shortened preview, full hover text and the existing open-file action. The supplied EDH fixture used seeded inbox files. The User supplied no additional observations or requested changes. | 2026-12-08 |

**Decision:** accepted

## Closure

**Status:** complete

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `messages-tree-show-sender`, and integrates `feature/messages-tree-show-sender`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/messages-tree-show-sender` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew2` to merge `development` into `feature/messages-tree-show-sender`, re-run affected tests, and perform a `Quality@Crew2` delta-check, then squash-merge `feature/messages-tree-show-sender` into `development`.

After integration, `Project Manager@` runs `syspilot.contract-statistics`, completes the Closure checklist, sets the header Status `closed` and commits that closure on `development` while still holding `development`. Only after the closure commit exists does `Project Manager@` verify `git -C Crew2 status --short` is empty and `git -C Crew2 checkout --detach development` succeeds (keeping `Crew2` held and escalating if either check fails) before releasing `development` and `Crew2`, so another Contract never touches `development` or `Crew2` before closure is committed and the crew worktree is clean. When more than one crew is active, `Project Manager@` then triggers the two-stage crew Retro for participating roles (update own `context.md`, read same-role peer `context.md`, discuss/escalate contradictions; durable role rules are promoted later via `Admin@` under [Process Change](process-change.md)).

- [x] Every included artifact or gate has terminal status and completion evidence.
- [x] Intent and outcome are `approved`.
- [x] Quality has recorded `proceed`.
- [x] Open Findings contains `None`.
- [x] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [x] The feature branch is squash-integrated into `development`.
- [x] Current blocker is `none`.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`, committed on `development`, and `Crew2` is verified clean (`git status --short` empty) and detached onto `development` before `development` and `Crew2` are released.

**Final outcome:** Each message in the Messages tree shows its sender first (including cross-workspace qualifiers such as `Project Manager:syspilot`), with `unknown` for an empty or whitespace-only sender, a truncated preview and a full tooltip. Inbox files without a `sender` field stay rejected (`REQ_MSG_QUEUE` AC-1 unchanged). Squash-integrated into `development` at `8a10abe9`; not released.
