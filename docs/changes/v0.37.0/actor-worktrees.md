# Change Contract: actor-worktrees

**Status:** closed<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-11-29<br>
- **Operation Mode**: autonomous

- **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Append one line as the last act before handing over, in the same commit that changes Current responsibility. The note says what you did and states facts that change the next owner's situation; evidence stays in your own section.

| Commit date | Commit time | From | To | Note |
|---|---|---|---|---|
| 2026-11-29 | 04:34:36 CET | Project Manager | Architect | User approved the Research-aligned Contract for autonomous start at 04:34 CET. |
| 2026-11-29 | 04:49:30 CET | Architect | Developer | Specification complete and `approved`; the new `SPEC_ACTOR_ADDRESS` and `SPEC_ACTOR_WORKTREE` carry the design; strict build passes. |
| 2026-11-29 | 05:02:46 CET | Developer | Technical Writer | Implementation complete; two persona tests fail on the `US_ACTOR_WORKTREES` persona line (Architect's text); working-directory state field unverified live. |
| 2026-11-29 | 05:05:09 CET | Technical Writer | Admin | Core guide has a new section 'Actors in Git worktrees' (folders, creation inputs and errors, same names, addresses, limits); Getting Started, Core README, root README and Kanban guide updated or pointing to it; strict docs build passes. Your Infrastructure row is undecided (the Architect expects none) and the Test design row follows; please hand to the Tester after yours. |
| 2026-11-29 | 05:06:29 CET | Admin | Tester | No infrastructure change needed; checks in my section. Unit tests never call `git`, so no CI run has created a real worktree; the journeys in `ac_actor_worktrees.rst` are the first live exercise. |
| 2026-11-29 | 05:16:12 CET | Tester | Quality | 57 tests in `actor-worktrees.test.ts`, run with real `git worktree` in a temporary repository; no defect found; full suite 1021 pass. The EDH steps of both journeys and the real Agent Host working-directory field stay with User validation. |
| 2026-11-29 | 05:20:49 CET | Quality | Project Manager | `proceed` for `9b843b54`; suite 1021, seven clean-tree VSIX, four mutations caught; Developer row still holds template text and a stale persona-test remark; EDH journeys and the `workingDirectories` field go to User validation. |
| 2026-11-29 | 05:39:35 CET | Project Manager | Architect | Live worktree creation and a message round trip worked. The User expected a qualified agent filename; a local check found the unqualified agent file in the correct worktree with its worktree-specific context reference. Assess specification clarity and any remaining binding gap. |
| 2026-11-29 | 05:41:06 CET | Architect | Project Manager | Unqualified file name is the specified design; reason added to `SPEC_ACTOR_WHOAMI`, no code change. Open: the User's wish for a qualified name; unverified gap: kernel instructions are not provisioned into worktree folders (see Product Specification). |
| 2026-11-29 | 05:55:18 CET | Project Manager | Architect | Architect reported agreement with the User on address-qualified Worktree Actor identity. Scope and validation record reflect the decision; prior Quality evidence predates this rework. |
| 2026-11-29 | 06:04:22 CET | Architect | Developer | Specification updated and `approved` for address-qualified Worktree Actor identity (`<name>@<worktree>` across `actor.yaml`, tree, chat/tab title, agent file/front-matter/line 1, `JarvisActor.name`, and `relativeAddress` return form), `@<worktree>` tree group labels, and kept local bare-name resolution; strict Sphinx build and format/persona tests pass. |
| 2026-11-29 | 06:10:27 CET | Developer | Technical Writer | Address-qualified identity implemented; 18 Needs back to `implemented`; suite 1022 pass. User docs that name a worktree Actor, its agent file or tree label need the qualified forms; `actor-worktrees.test.ts` was migrated to them, the Tester should check coverage of REQ_ACTOR_WORKTREE AC-9 and the qualified agent file. |
| 2026-11-29 | 06:12:31 CET | Technical Writer | Tester | Core guide and Kanban guide updated for the qualified identity (`name@worktree` name, `@worktree` group label, `<name>@<worktree>.agent.md`, always-qualified return form, add-ons see the qualified name); strict docs build passes; `actor-worktrees.test.ts` still passes with the new wording. Coverage of REQ_ACTOR_WORKTREE AC-9 and the qualified agent file is yours. |
| 2026-11-29 | 06:17:50 CET | Tester | Quality | Existing tests migrated by the Developer pass; 8 new tests cover the qualified identity (65 total, 5 new mutations caught), no defect found, full suite 1030 pass. Live EDH journeys and the kernel-instruction gap in worktree folders stay with User validation. |
| 2026-11-29 | 06:23:57 CET | Quality | Project Manager | `proceed` for `35562a34` for the qualified identity; suite 1030, seven clean-tree VSIX, mutations caught; Developer row still has a duplicated cell with template text; EDH journeys, `workingDirectories` and the kernel-instruction gap go to User validation. |

## Intent And Outcome

**Owner:** Project Manager<br>
**Status:** approved<br>
**Approval evidence:** 2026-11-29 04:34 CET

### Goal

Support Actors executing in additional Git worktrees of one workspace, with separate sessions and a single workspace message queue.

### Value

Actor teams can work in separate working trees without overwriting one another, while sending messages without opening another Jarvis workspace. A local address never silently reaches another team.

### Scope

- Actor creation accepts an optional worktree and can optionally create a missing worktree at the VS Code sibling path `<repo>.worktrees/<worktree>` using `git worktree add --detach`. The Architect specifies input validation and error handling.
- Discover and group Actors in the ACTORS tree: root Actors use `<actorsFolder>/<actor>/actor.yaml`; worktree Actors use `<actorsFolder>/<worktree>/<actor>/actor.yaml` and appear under `@<worktree>`. Worktree Actors use their worktree as the session working directory with `isolation: 'folder'`, so the host does not create another worktree. Their generated agent files live under `.github/agents/` in that working directory.
- Use `name@worktree` for the Worktree Actor name written to `actor.yaml`, the tree label, chat title and editor tab, agent filename, agent front-matter name, agent identity line, and `JarvisActor.name`. Distinct names avoid identical tracked agent-file paths across teams and distinguish Actors for add-ons that key by name. Within a worktree group, discovery accepts both the matching qualified name and a hand-written bare name as the same address form; a mismatched suffix remains visible but not addressable. Root Actor names remain bare.
- A bare name resolves only in the sender's own worktree (or root for a root sender). No local match is an error. `actor@worktree` addresses a specific worktree; `actor@` explicitly addresses the root. Preserve canonical queue identities and existing root-only workflows.
- Scope covers Git worktrees of the current workspace and their shared queue under `.jarvis/messages` at the workspace root. `jarvis_listActors` and the `jarvis_receiveMessage` sender return `name@worktree` for Worktree Actors regardless of caller; a root Actor is returned as `name@` to a worktree caller and `name` to a root caller. These values can be passed unchanged to `jarvis_sendMessage`. `jarvis_createActor` and the Jarvis extension API accept optional `worktree`. Initial impact discovery at `MOD_ACTOR` identifies creation, discovery, tree, and identity.

### Observable Outcome

- Create Actors in the root, in an existing worktree, and in an optionally created worktree. Confirm distinct tree entries and sessions bound to the correct working directories, including two Actors with the same base name.
- Confirm each Worktree Actor uses its qualified identity across the named surfaces and its Agent Host session loads the matching persona with the worktree-specific context.
- Deliver a local message, a message to another worktree, and a message to the root using `actor@`; confirm a missing local recipient is rejected even when another worktree or the root has that name. Verify that replying to a root sender from a worktree reaches that root sender even if a same-named local Actor exists.
- Verify root-only Actor creation and messaging continue to work without a worktree.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; set by the User only | approved (2026-11-29 04:34 CET) |
| Version control | yes | Project Manager | Local branch `feature/actor-worktrees`; squash-integrated into `development` at `1950d116`; the branch is retained | merged |
| Product specification | yes | Architect | Changed specification artifacts are linked and checked | complete (strict Sphinx build and `acceptance-criteria-format` test pass) |
| Infrastructure impact | yes | Admin | Affected infrastructure artifacts are updated, or none is affected | complete (none affected) |
| Documentation impact | yes | Technical Writer | Affected user-facing documents are updated | complete |
| Implementation and unit verification | yes | Developer | Changed code and passing unit tests are recorded | complete (address-qualified rework at `31265465`: full vitest 1022 pass, tsc core and pim, lint, minified build) |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | complete (see Test Design) |
| Quality review and test execution | yes | Quality | Current judgment is `proceed` and `Open Findings` is `None` | proceed |
| User validation | yes | User | Observable outcome is accepted or changes are requested | accepted (2026-11-29 10:49 CET) |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | closed |

## Product Specification

**Owner:** Architect<br>
**Status:** complete

| Artifact | Change | Rationale |
|---|---|---|
| `US_ACTOR_WORKTREES` (`us_actor.rst`) | add | Actors work in worktrees of the workspace (AC-1 to AC-5). |
| `US_ACTOR_CREATETOOL` AC-10, `US_COM_SEND` AC-7, `US_COM_SENDER` AC-3, `US_COM_FIND` AC-2 | modify | Worktree creation, addressing, sender identity and chat lookup per location. |
| `REQ_ACTOR_WORKTREE`, `REQ_ACTOR_WORKTREECREATE`, `REQ_ACTOR_ADDRESS` (`req_actor.rst`) | add | Storage and discovery of worktree Actors; creation of a worktree; canonical address and resolution. |
| `REQ_ACTOR_SCHEMA`, `TREE`, `CREATE`, `WHOAMI`, `CREATETOOL`, `AGENT_DISCOVERY` | modify | Groups in the tree, per-location uniqueness, `worktree` input, `@` invalid in names, agent file in the worktree. |
| `REQ_COM_CAPABILITY`, `CHATNAME`, `STATE`, `OPEN`; `REQ_MSG_QUEUE`; `REQ_ENG_ACTORLIST`; `REQ_AUT_HEARTBEAT_RESOLVER_REUSE` | modify | Chat lookup by name and working folder, canonical addresses in the queue and the listing, resolver reuse. |
| `SPEC_ACTOR_WORKTREE`, `SPEC_ACTOR_ADDRESS` (`spec_actor.rst`) | add | Worktree path and git calls; canonical form, `resolveAddress`, `relativeAddress`, caller identity. |
| `SPEC_ACTOR_SCANNER`, `TREE`, `FILES`, `CREATE`, `CREATETOOL`, `WHOAMI`, `AGENT_DISCOVERY` | modify | Data model, discovery, tree groups, 13-step creation algorithm, error prefixes, agent file and `context.md` locations. |
| `SPEC_COM_TOOLS`, `INBOX`, `BINDING`, `OPEN`, `STATE`; `SPEC_MSG_QUEUESTORE`; `SPEC_ENG_API`, `ENG_ACTORLIST`; `SPEC_AUT_HEARTBEAT_RESOLVER_REUSE` | modify | Caller identity by title and working folder, working folder per Actor, address in the queue, API `worktree`, heartbeat resolver. |
| `AC_ACTOR_WORKTREE_CREATE_JOURNEY`, `AC_ACTOR_WORKTREE_ADDRESS_JOURNEY` (`ac_actor_worktrees.rst`) | add | Two approved journeys: creation in existing and new worktrees; routing with same-named Actors. |

All new or behaviour-changed Needs are `approved`; the Developer sets `implemented`.

| Decision or check | Evidence |
|---|---|
| Canonical form: a root Actor is the bare name (the legacy form, so no queue/log/auto-delivery migration), a worktree Actor is `name@worktree`. | `SPEC_ACTOR_ADDRESS`; User confirmed bare root in queue and log. |
| Resolution has no cross-location fallback: a bare name resolves in the sender's location, `name@` is the root, `name@wt` that worktree; more than one `@` or an empty name is `unknown`. | `REQ_ACTOR_ADDRESS`, `SPEC_ACTOR_ADDRESS` `resolveAddress`. |
| Senders that are no Actor (heartbeat, reminders, add-on API, `initialMessage`) resolve from the root. | `SPEC_ACTOR_ADDRESS`. |
| Return form: `jarvis_receiveMessage` `sender`, `jarvis_listActors` `name` and valid-addresses error lists return `name@worktree` for every worktree Actor regardless of caller, `name@` for a root Actor seen from a worktree, and bare `name` for a root Actor seen from the root; each works unchanged as `session`. Local bare-name sending stays intact. | `SPEC_ACTOR_ADDRESS` `relativeAddress`, `REQ_ACTOR_ADDRESS` AC-6. |
| Worktree Actor identity (`<name>@<worktree>`): used in `actor.yaml` `name`, `context.md` heading, ACTORS tree label, chat/tab title, `<name>@<worktree>.agent.md` filename, front-matter `name`, line 1 (`You act as Actor <name>@<worktree>`), and `JarvisActor.name`. Avoids Git merge conflicts on tracked `.github/agents/<name>.agent.md` and eliminates same-name ambiguity for add-ons. | `REQ_ACTOR_SCHEMA` AC-6, `REQ_ACTOR_WHOAMI` AC-1..3, `REQ_COM_CHATNAME`, `REQ_ENG_ACTORLIST` AC-7, `SPEC_ACTOR_WHOAMI`, `SPEC_COM_BINDING`, `SPEC_ENG_ACTORLIST`. |
| Tree groups: worktree group nodes are labelled `@<worktree>` (e.g. `@Lab`) so they are distinct from root Actors. | `REQ_ACTOR_WORKTREE` AC-3, `SPEC_ACTOR_TREE`. |
| Caller identity: `actorOfChat(title, workingFolder)` matches `entry.name === title` (canonical name) and `workingFolder`; `ToolCallContext` gains `workingFolder` from the session state. | `SPEC_COM_TOOLS`, `SPEC_ACTOR_ADDRESS`. |
| Discovery: a child of the actors folder with `actor.yaml` is a root Actor and is not entered; a child without it is a group, scanned one level deep. In group `<wt>`, both `<local>@<wt>` and hand-written bare `<local>` yield canonical `<local>@<wt>` (`localName = <local>`); mismatched `@<other>` or `@` in root/group name stay visible with no address. | `REQ_ACTOR_WORKTREE` AC-9, `SPEC_ACTOR_SCANNER`. |
| Worktree path `<dirname(root)>/<basename(root)>.worktrees/<worktree>`; existence by `git worktree list --porcelain`; git via `execFile` without a shell; Jarvis never removes or changes a worktree. | `SPEC_ACTOR_WORKTREE`. |
| `jarvis_createActor` gains `worktree` and `createWorktree` (default false); errors `invalid worktree name:`, `invalid worktree:`, `worktree not found:`, `worktree creation failed:`. The extension API reuses `invokeTool('jarvis_createActor', …)`; `jarvis.newActor` stays root-only. | `SPEC_ACTOR_CREATETOOL`, `SPEC_ENG_API`. |
| Agent file lives in `<worktree>/.github/agents/<name>@<worktree>.agent.md`; `context.md` stays under the root's actors folder; line 2 of the agent file holds the absolute path for worktree Actors. | `SPEC_ACTOR_WHOAMI`, `SPEC_ACTOR_FILES`. |
| Kernel instruction (`jarvis-actor.kernel.instructions.md`): stays unchanged (agreed with User; tool descriptions carry the `@` forms). | User discussion, 2026-11-29. |
| Strict Sphinx build and format/persona tests. | `python -m sphinx -W --keep-going -E -b html . <tmp> -q`: exit 0; `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts`: 19 passed. |

**Open points (decisions for the Project Manager or User):**

- A VS Code window opened on a worktree folder as its own workspace: its queue is in that folder, not in the root workspace; not specified.
- Root Actor names containing `@`, or worktree Actors with a mismatched `@<other>` suffix, remain visible in the tree but are not addressable.
- `jarvis.newActor` (the "+" button) creates root Actors only.
- A missing worktree folder keeps the Actor listed and able to receive messages; opening it shows an error and creates nothing.
- **Possible binding gap, unverified:** `.github/instructions/*` and `.github/agents/*` are git-ignored in this repository, and Jarvis provisions the kernel, memory and authoring instructions only into the workspace folders. A worktree checkout therefore has none of them unless loaded from elsewhere. Check: list the customizations of a worktree Actor's session; if absent, PM decides on a follow-up requirement (`REQ_MOD_ACTORRULES` provisioning into worktree working folders).

**Notes for the next owners:** Developer: re-implement the `approved` Needs for qualified `<name>@<worktree>` identity (`ActorEntry.localName` + `name = address`, `writeActorFiles`, `ensureActorAgent`, `resolveAgentFile`, `ActorTreeProvider` `@<worktree>` group label, chat title / `actorOfChat` / `findAgent`, `relativeAddress`, `JarvisActor.name`), and set the modified Needs back to `implemented` (also tidy the stale persona-test remark in your Artifact row). Tester: update `actor-worktrees.test.ts` for the qualified names, `@<worktree>` group labels, hand-written vs mismatched `actor.yaml`, and updated `listActors`/`relativeAddress` output (`ac_actor_worktrees.rst` is updated). Technical Writer: update the worktree guide/docs for `<name>@<worktree>` names, `@<worktree>` tree groups, and `<name>@<worktree>.agent.md`. Admin: none expected.

## Infrastructure Impact

**Owner:** Admin<br>
**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| Build, packaging, `release.yml`, `docs.yml` | None. The change touches existing files under `packages/core` and the `jarvis_createActor` entry of the Core manifest (`modelDescription`, `inputSchema`); the new `actorWorktree.ts` is bundled through `extension.ts`. No package, dependency, secret, build step or version marker is added. | No edit. At `699cbe35`: `npm run compile:packages` exits 0, `node packages/core/build.js --minify` runs, `vsce package --no-dependencies` of Core succeeds (76 files), `packages/core/package.json` parses as JSON. Temporary VSIX removed. |
| Test and lint baseline | None. New cases sit in existing files under `src/tests`; `vitest.config.ts` is unchanged. The two persona failures the Developer reported are gone after `ba9a3a53`. | `npx vitest run` 964 passed (79 files); `npm run lint` 0 errors, 209 warnings; `python -m unittest discover scripts` 24 OK; strict Sphinx build `-W --keep-going -E` clean. |
| Git CLI at run time | `actorWorktree.ts` calls `git` through `execFile` on the user's machine (`git worktree list --porcelain`, `git worktree add --detach`). Unit tests do not call it, so CI exercises no real worktree. | Not an infrastructure change: `git` is a prerequisite of the workspace repository itself. The Developer's open point (creation never run live) stays with Quality and the User validation. |
| Core manifest formatting | The `jarvis_createActor` entry is re-indented by this change (lines of 396 to 1007 characters, one entry), which makes the diff larger than the content change. | Read, no action; JSON is valid. |

## Implementation And Unit Verification

**Owner:** Developer<br>
**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Addressing | `ActorScanner.resolveAddress/relativeAddress`; canonical address queued, bare name stays valid for root Actors and `name@` is the root form | Key by yaml name only | `SPEC_ACTOR_ADDRESS`; an ambiguous bare name errors instead of guessing |
| Chat identity | A chat belongs to the Actor with the same title and working folder | Title only | A worktree Actor and a root Actor can share a title; `ahp-message-path.test.ts` covers it |
| Creation order | Checks first, then `git worktree add`; missing worktree folder blocks open, delivery and agent maintenance with a notification | Create lazily | `SPEC_ACTOR_WORKTREE`; no git call before checks pass |
| Tree | One level of group folders, shown as collapsed group nodes after the root Actors | Flat list | `SPEC_ACTOR_WORKTREE` |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/core/src/engine/**` , `apps/session/heartbeat.ts`, `extension.ts`, `package.json` | New `actorWorktree.ts`; address-aware scanner, creation, runtime, agent, tools, message path, activity, tree, coreApi, heartbeat; `worktree` and `createWorktree` in the `jarvis_createActor` schema | `npx vitest run`: 1022 pass |
| `docs/**/*.rst` | 40 approved Needs set to `implemented`; after the address-qualified rework the 18 Needs it set back to `approved` are `implemented` again | status lines only |
| `actorScanner.ts`, `actorCreation.ts`, `actorRuntime.ts`, `actorAgent.ts`, `actorTreeProvider.ts` | Rework: `ActorEntry.localName`; canonical `name` is `<name>@<worktree>` for a worktree Actor (qualified by the scanner for a hand-written bare name, unaddressable for a mismatch or an `@` in the group); `actor.yaml` name, `context.md` heading, agent file name, front matter and line 1, chat title and tree label carry it; `relativeAddress` returns worktree Actors always as `name@worktree`; group nodes are labelled `@<worktree>` | `actorScanner.test.ts` new case; `actor-worktrees.test.ts`, `actor-message-tools.test.ts`, `coreApi.test.ts` migrated to the qualified forms |
| `src/tests/*` | Existing tests migrated to the new signatures; new cases for address tools, chat per folder, activity per folder | `tsc` core and pim, `npm run lint` (0 errors), `node packages/core/build.js --minify` pass |

Open points:
- `US_ACTOR_WORKTREES` persona line `**As a** Jarvis User who works on one repository in several Git worktrees,` fails 2 tests in `user-story-personas-and-acs.test.ts` (the line must end right after the persona); the spec belongs to the Architect.
- The session-state field for working directories (`workingDirectories`) is unverified on a real Agent Host; `track()` falls back to the session list.
- Git worktree creation was not run live; unit tests do not call git.
- The persona-line finding is closed by the Architect at `ba9a3a53`.
- An agent file `<name>.agent.md` that an earlier build wrote into a worktree stays there as an orphan; the Actor now uses `<name>@<worktree>.agent.md`. No migration was specified or written.
- Folder names of worktree Actors stay the bare name (`<worktree>/<name>`); only the identity is qualified.
- Add-ons (Kanban, PIM, Recorder) match by `JarvisActor.name`, which is now unique across locations; Actors whose name or group contains `@` are listed but not addressable.

## Test Design

**Owner:** Tester<br>
**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Actor in an existing worktree: files, agent in the worktree, `context.md` under the root, root agent unchanged, canonical `initialMessage` and chat address, `createWorktree` on an existing worktree runs no `git worktree add` (real Git) | system | REQ_ACTOR_WORKTREECREATE AC-3, AC-8; REQ_ACTOR_WORKTREE AC-1, AC-4, AC-5 | `src/tests/actor-worktrees.test.ts` |
| Missing worktree: `worktree not found:` with the folder, nothing created; `createWorktree` makes a detached worktree at `<root>.worktrees/<name>`; non-worktree folder and non-repository give `worktree creation failed:` and leave nothing (real Git) | system | REQ_ACTOR_WORKTREECREATE AC-4, AC-5; AC_ACTOR_WORKTREE_CREATE_JOURNEY 2-3 | same |
| Refusals leave no worktree: unlisted model, blank summary, invalid names, worktree named like a root Actor, `createWorktree` without `worktree`, existing Actor (`created:false`, no side effect), root name equal to a group | system | REQ_ACTOR_WORKTREECREATE AC-1, AC-2, AC-6, AC-7; REQ_ACTOR_WORKTREE AC-8; AC_ACTOR_WORKTREE_CREATE_JOURNEY 4-5 | same |
| Discovery and ACTORS tree: root Actor not entered, group one level deep, empty group hidden, root first, sorting, group node without action, `@` names visible without address | system | REQ_ACTOR_WORKTREE AC-2, AC-3, AC-9 | same |
| `resolveAddress` and `relativeAddress`: no fallback, `name@`, `name@wt`, malformed input, ambiguity, round trip for every caller location | system | REQ_ACTOR_ADDRESS AC-1, AC-3, AC-4, AC-6 | same |
| Journey replay with the real scanner and tool handlers: listings, local and cross-location send, reply to the true sender, unknown address, no cross-location fallback, legacy queue entry, chat identity by title and folder | system | REQ_ACTOR_ADDRESS AC-2 to AC-8; AC_ACTOR_WORKTREE_ADDRESS_JOURNEY 1-6 | same |
| Missing worktree folder: Actor stays listed and addressable, agent maintenance skipped, nothing written | system | REQ_ACTOR_WORKTREE AC-6 | same |
| Qualified identity of a worktree Actor: `Scout@wt.agent.md` next to a tracked `Scout.agent.md` (left byte-identical), front matter and line 1, `actor.yaml` name and `context.md` heading qualified with the folder bare, idempotent second run, root and worktree Actor each keep their agent, chat identity by qualified title and folder, tree labels (`@wt` group, `name@wt`), `relativeAddress` always qualified and round-tripping, pre-change Actor with bare yaml name found by its address | system | REQ_ACTOR_WORKTREE AC-9; REQ_ACTOR_ADDRESS; REQ_ACTOR_WHOAMI; REQ_ACTOR_TREE | same |
| Manifest inputs, tool descriptions, Needs `implemented`, journeys `approved`, Core guide wording | system | REQ_ACTOR_WORKTREECREATE AC-1; REQ_ACTOR_ADDRESS AC-1 | same |
| Live journeys in an Extension Development Host (chats open in the right folder, Messages view destinations, working-directory field of the Agent Host) | validation | AC_ACTOR_WORKTREE_CREATE_JOURNEY, AC_ACTOR_WORKTREE_ADDRESS_JOURNEY | User validation |

**Method:** Tests are written from the requirements, not from the code. Git runs for real in a temporary repository with `<repo>.worktrees` beside it. 65 tests after the qualified-identity rework (full suite 1030 pass). 18 mutations of the code were caught, five of them in the rework (agent file or `actor.yaml` or heading written bare, group label without `@`, `relativeAddress` bare from the same location); the first 13 were (removed `--detach`, bare name falling back to the root, `name@` dropped, sibling folder name, address form swapped, group-folder check, same-name check across locations, bare `initialMessage` address, agent file in the root, chat identity by title only or first match, model check removed or run after `git worktree add`).<br>
**Limits:** Not covered by unit tests: `jarvis.newActor` and the extension wiring, the Messages view and click-through, the Agent Host `workingDirectories` state field, heartbeat and add-on senders (resolution from the root), and a VS Code window opened on a worktree. The Developer's reported persona-line failures no longer occur (full suite passes).

## Documentation Impact

**Owner:** Technical Writer<br>
**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/core.md` | 'the ACTORS view shows direct child folders only, nested folders are not scanned' was false; now: actors folder plus one group node per worktree. New section 'Actors in Git worktrees' from `US_ACTOR_WORKTREES`, `REQ_ACTOR_WORKTREE`, `REQ_ACTOR_WORKTREECREATE`, `REQ_ACTOR_ADDRESS`: folder layout, `<repo>.worktrees/<worktree>`, tree order, `worktree` and `createWorktree` inputs with the four error prefixes, same-named Actors, the three address forms with no cross-location fallback, relative return form of `jarvis_receiveMessage` and `jarvis_listActors`, non-Actor senders count as workspace, limits. Messaging table rows for the three tools | this commit; `docs/build.ps1 -Clean` succeeded |
| `docs/user guides/getting-started.md`, `packages/core/README.md`, root `README.md` | Same 'direct child folders only' claim; tool rows now say address; pointers to the new section | this commit |
| `docs/user guides/kanban.md` | First version: two same-named Actors make the Kanban tools answer `actor unknown`; superseded by the rework row below | this commit |
| `packages/core/assets/instructions/jarvis-actor.kernel.instructions.md` | Not mine (shipped asset). SEND and RESPOND say 'the receiving actor's name' and 'the sender's actor name'; both stay correct for same-location Actors and for the returned sender, but a worktree-aware sentence is the Architect's decision | not edited, flagged |
| `docs/releasenotes.md` | Release's | not edited |
| Rework for the qualified identity (`fdd3a712`, `31265465`) | `docs/user guides/core.md`: group label `@<worktree>` and actor label `<name>@<worktree>`; new 'Identity' bullet (name in `actor.yaml` and `context.md`, chat and tab title, agent file `<name>@<worktree>.agent.md`, name and identity line; folder stays bare; hand-written bare name accepted, mismatched suffix not addressable); 'Same names' now says the names differ, so agents of different worktrees do not collide; return form is always `name@worktree` for worktree Actors regardless of caller (`REQ_ACTOR_ADDRESS` AC-6); Limits reworded to `REQ_ACTOR_WORKTREE` AC-9; add-ons see the qualified name. `docs/user guides/kanban.md`: the ownerName of a worktree Actor is the qualified name, replacing the earlier 'same name is ambiguous' sentence, which the rework made untrue | this commit; `docs/build.ps1 -Clean` succeeded; `actor-worktrees.test.ts` (it reads the Core guide) and three other doc-reading tests pass |

**Not verified by me:** worktree creation and the working-directory state field were not run live (Developer's open points); the new section follows the Needs. The tree group node being collapsed is from the Developer's table, not from a requirement. Heading anchors do not resolve in the Sphinx build (`heading_anchors=0`), so the guides point to the section by its title; package READMEs use anchor links for GitHub.

**Not mine, seen:** the persona line of `US_ACTOR_WORKTREES` is changed but uncommitted in the shared working tree (someone's fix for the two failing persona tests); I did not touch or commit it.

**PIM guide:** The Inbox subfolder of a worktree Actor uses its qualified name (`dfba6a04`; confirmed by the Architect from `ActorMailStatus.ts:63-83`).

## Quality Review

**Owner:** Quality<br>
**Status:** proceed

**Current judgment:** `proceed` at `35562a34` (renews the earlier `proceed` at `9b843b54`, which predates the address-qualified identity). The qualified identity is consistent in code: `readActor` derives `localName` and the canonical name from the yaml name only when it ends in `@<worktree>`, `writeActorFiles` writes the qualified name, `ensureActorAgent` takes the address, `relativeAddress` returns a worktree Actor always as `name@worktree`, and the tree group label is `@<worktree>`. Six of my seven mutations of this identity are caught. One survives: dropping `a.address !== undefined` in `resolveName` changes no tested result, because `resolveAddress` splits on `@` and creation validates names without `@`, so no reachable input matches an entry without address (equivalent mutant, not a gap). Not verifiable by Quality and left to User validation: the Extension Development Host steps of both journeys, the Agent Host `workingDirectories` field, and the kernel-instruction gap in worktree folders named in the Product Specification. Minor, not blocking and the owners' to fix: the Developer's Implementation row has a duplicated sixth cell with the template text and the old persona-test remark; `actorScanner.ts` `readActor` has stray whitespace (`typeof         name`, an over-indented `return build(fallback`) that lint accepts.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| Code review against the specification | `actorWorktree.ts`, `actorScanner.ts`, `actorCreation.ts`, `actorMessageTools.ts` at `9b843b54`, then the delta to `35562a34` (`actorScanner.ts`, `actorCreation.ts`, `actorAgent.ts`, `actorRuntime.ts`, `actorTreeProvider.ts`) against `SPEC_ACTOR_ADDRESS`, `SPEC_ACTOR_WORKTREE`, `REQ_ACTOR_ADDRESS`, `REQ_ACTOR_WORKTREE` AC-9 | Read both; no cross-location fallback, `@` rejected in names, `execFile` argument array, `--detach`, qualified name in yaml, agent file, tree label and return form | no finding in behaviour; two cosmetic points in the judgment | The extension wiring (`extension.ts`, tree) not run live |

### Test Execution

Quality executes the tests the change affects, and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

| Test or run | Command and commit | Result |
|---|---|---|
| Full suite | `npx vitest run --testTimeout 15000` @ 35562a34 | pass: 80 files, 1030 tests |
| Compile | `npm run compile:packages` @ 35562a34 | pass: exit 0 |
| Lint | `npm run lint` @ 35562a34 | pass: 0 errors, 216 warnings |
| Strict docs build | `python -m sphinx -W --keep-going -b html docs docs/_build/html -E` @ 35562a34 | pass |
| Script tests | `python -m unittest discover scripts` @ 35562a34 | pass: 24 OK |
| Needs check | `python scripts/check_contract_needs.py --contract docs/changes/actor-worktrees.md` @ 35562a34 | only `REQ_REL_NEEDSCHECK` AC-4 hits (US named in User validation): Project Manager closure step |
| Mutation (qualified identity): suffix check, yaml name, `relativeAddress` from a worktree, `resolveName` address guard, tree label `@`, agent name | targeted edit, then `npx vitest run` on `actor-worktrees`, `actor-message-tools`, `actorScanner`, `coreApi` @ 35562a34 | pass: five mutations failed 2 to 6 tests; the `resolveName` guard survives as an equivalent mutant; reverted, tree clean |
| Clean-tree VSIX | detached worktree: `npm ci --ignore-scripts`, `npm run compile`, `node packages/core/build.js --minify`, `vsce package --no-dependencies` x7 @ 35562a34 | pass: seven VSIX at 0.36.0, engine `^1.144.0`, no `.wasm`, no PreRelease |

Quality communicates its `proceed` judgment and supporting evidence directly to the Project Manager.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test. For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | None | None |

## User Validation

**Owner:** User<br>
**Recorded by:** Project Manager<br>
**Status:** accepted

After Quality's `proceed`, the Project Manager presents the observable outcome. The User executes the validation procedures and communicates the decision directly to the Project Manager, who records it here. If the User requests changes, the Project Manager transfers responsibility to the artifact owner who can produce the required outcome.

| Validation | Observation | Date |
|---|---|---|
| Partial live worktree creation and messaging | Worktree Actor folder created and a round trip between a root Actor and worktree Actor succeeded. The User expected an address-qualified agent filename and requested Architect review. PM found an unqualified agent file inside the worktree referencing that Actor's context in the root Actor store; actual persona use was not independently verified. | 2026-11-29 |
| Rework agreed | Architect reported agreement with the User to use the qualified identity throughout and label worktree groups with `@`. PM found the Kernel, Memory, and Authoring instruction files tracked in the validation worktree; this does not establish that the Host loaded them. | 2026-11-29 |
| Partial live retest of an existing Worktree Actor | The User reopened `Research@Lab`; Jarvis generated `Research@Lab.agent.md` without recreating the Actor. PM verified the qualified front-matter name, identity line, and existing Worktree Actor context path on disk. The User confirmed that the chat worked in `Lab` and loaded the Actor's context; the chat reported the expected worktree and Worktree Actor context paths. The Host's internal `workingDirectories` field and the loading of shared Actor instructions were not independently checked. | 2026-11-29 |
| Live messaging after the qualified identity rework | `Research@Lab` sent its first message to the root Project Manager using `Project Manager@` and received the pong. No prior contact between the two Actors was needed. | 2026-11-29 |
| Accepted changed stories: `US_ACTOR_CREATE`, `US_ACTOR_CREATETOOL`, `US_ACTOR_WORKTREES`, `US_COM_FIND`, `US_COM_SEND`, `US_COM_SENDER` | The User accepted the Change after the live retests above. The live observations cover parts of creation and messaging, not either complete acceptance journey. | 2026-11-29 |

**Decision:** accepted (2026-11-29 10:49 CET)

## Closure

**Owner:** Project Manager<br>
**Status:** closed

- [x] Every included artifact or gate has terminal status and completion evidence.
- [x] Intent and outcome are `approved`.
- [x] Quality has recorded `proceed`.
- [x] Open Findings contains `None`.
- [x] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [x] The feature branch is squash-integrated into `development`.
- [x] Current blocker is `none`.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`.

**Final outcome:** Address-qualified Worktree Actors use their own working folders and context while sharing the root message queue. The User accepted after the live context retest and first-contact ping/pong. The pre-integration Needs check passed at `ab625e5a`; squash commit `1950d116` is on `development`. The feature branch is retained and statistics are in `.syspilot/stats/actor-worktrees-stat.md`.
