# Release Notes

## v0.45.2 (Pre-Release) - Calendar Writing and Mail Replies in Jarvis PIM, Steadier Actor Chats, and Kanban Filters

*2026-12-28*

### Changes

**Agent Host and message delivery**

- **Messages no longer stay stuck:** inbox messages that stayed undelivered despite repeated **Play** clicks, and notified batches that stalled or were orphaned, are now recovered and delivered.
- **Actor agent mode is kept:** an Actor chat no longer loses its custom agent on Heartbeat or Reminder turns, and the agent picker shows the Actor's agent.
- **Faster, calmer restart:** after a restart Jarvis no longer scans idle chats for earlier failures and gives its tools only to Actor chats in use. Additional chat error states are captured and shown in the ACTORS tree once a message is delivered or gets stuck.

**Actors in the sidebar**

- **New Actors are found at once:** an Actor you add by writing its `actor.yaml` on disk is visible to the next `jarvis_listActors` call and accepted by the first `jarvis_sendMessage`, without waiting for `jarvis.scanInterval`.
- **Agent file in the right folder:** in a multi-root workspace, an Actor's `.github/agents/<Name>.agent.md` is looked for and created in the Actor's own folder, even when another folder has an agent file with the same name.
- **Older recent files grouped by month and year:** in the ACTORS view, recent files from earlier days are grouped under months and years instead of one long Older list.
- **Clearer Today row:** the first recent-files row reads `Today` with a folder icon and a file count; the date is in its tooltip.

**Calendar**

- **Actors can write your calendar:** with Jarvis PIM Outlook COM, an Actor can create, update, tag, categorize and delete your own appointments, and can propose meetings with participants, changes to meetings already sent, and cancellations. Proposals wait in the Calendar view until you press **Send to participants**; an Actor cannot send, cancel for others or answer invitations. A change to an appointment without participants takes effect in Outlook at once and has no Undo.
- **Calendar view for proposals:** the Calendar view lists those proposals with their **Send to participants** button; open it with **Jarvis: Open Calendar** or the **Calendar** button in the ACTORS title bar.

**Mail**

- **New interactive Mail Reply view:** an Actor can prepare a reply to a mail as a proposal held in Jarvis. A red mail mark appears on the Actor, and the Mail Reply view lets you read and edit the proposed reply directly before you click **Open in Outlook** (or **Discard**). Jarvis still never sends or deletes mail.

**Kanban**

- **Card details, filter and sort:** click a card to open a new read-only detail pane with its full notes. A board also has a filter field, a **Sort** selector (newest or oldest first), and **Refresh Kanban Board**, which reads the file again at once.

**Actor skills and tools**

- **Actor skills in three tiers:** the bundled skill for building Actor skills explains private, shared and workspace-wide (`.github/skills/`) skills first and agrees the target tier with you before writing.
- **Better tool search:** Actors now search for a deferred tool before reporting it missing, so mail and calendar tools are found more reliably.

### Limits

- This is a pre-release: please report anything unexpected.

---
## v0.45.1 (Pre-Release) - Default PIM Actor Is Now Opt-In

*2026-12-23*

### Changes

- **No more surprise `Jarvis` actor:** Jarvis PIM no longer creates a default actor on its own. `jarvis.pim.defaultActor` is now empty by default, so fresh workspaces and workspaces that do not use PIM triage get no new actor folder. This changes the default from 0.45.0.
- **Opt in when you want it:** Set `jarvis.pim.defaultActor` to a name, for example `Jarvis` or `Inbox`, and PIM creates that actor with its starter triage workflow if it is missing, and sends it mail sorting findings as before.

### Limits

- A `Jarvis` actor that an earlier version already created stays as it is; Jarvis does not remove or change it. If you want to keep using it for triage, set `jarvis.pim.defaultActor` to `Jarvis`.
- Jarvis PIM remains ALPHA: mail is draft-only (no send or delete), and Calendar is read-only.
- Shared Microsoft To Do lists that live only in the cloud are not available through classic Outlook COM.
- This is a pre-release: please report anything unexpected.

---
## v0.45.0 (Pre-Release) - Calendar and Tasks in Jarvis PIM, a Steadier Agent Host Connection, and Quick-Send Buttons

*2026-12-23*

### Changes

**Agent Host connection**

- **A connection that stays up:** Jarvis keeps the Agent Host connection alive while you are idle, reconnects cleanly, and no longer stalls multi-actor workflows with "running on another client... skip?" prompts.
- **Isolated from editor stalls:** The Agent Host connection now runs in its own worker process, so a long-running task in the editor (for example a slow Git or build step) no longer drops it.
- **Actor sessions you can configure:** Heartbeat and automation messages now carry the actor's own agent. Two opt-in settings, `jarvis.actors.autoApprove` and `jarvis.actors.sandboxOff`, set *Allow All* and turn the sandbox off on actor sessions; both are off by default.
- **Simpler message delivery:** The `jarvis_receiveMessage` tool is removed. Messages are delivered directly into the actor's chat, and pausing or resuming delivery stays under your control in the Messages view.

**Actors in the sidebar**

- **Quick-send for mail:** An actor with unread mail or a flagged mail shows a mail or flag button that opens the actor and sends a configurable prompt (`jarvis.pim.mail.quickSendUnreadText`, `jarvis.pim.mail.quickSendFlaggedText`).
- **Quick-send for tasks:** An actor with overdue, due-today or upcoming tasks shows a button that sends a configurable prompt (`jarvis.pim.tasks.quickSendUrgentText`, `jarvis.pim.tasks.quickSendSoonText`).
- **Bell icons for tasks:** Urgent tasks show an orange `bell-dot`, upcoming ones a `bell`, so you can tell them apart at a glance.
- **A calmer actor tree:** Under each actor, recent files appear as today's date and one collapsed `Older` node; the `Agent` folder, the flat `Touched` row and the four `jarvis.actors.recentFiles*` settings are gone.
- **Next trigger time first:** Items under HEARTBEAT and REMINDERS start with their next trigger time, with the full schedule in the tooltip.
- **Actor details for coordinators:** `jarvis_listActors` can optionally return each actor's full `actor.yaml` from your own workspace (`includeYaml`).
- **Better actor memory:** Actors now record the lesson behind a decision, not just what happened, and consolidate older entries a newer insight supersedes. The bundled memory instructions no longer require Git, so actor folders on OneDrive and other non-Git locations work cleanly.

**Calendar**

- **Read your calendar:** Actors can read your Outlook calendar through `jarvis_pim_calendar`, including recurring events that began before the requested window. Nothing is ever changed or sent.
- **A calendar view:** A new read-only Day and Working-Week view shows events, all-day items and actor badges, and opens an event in Outlook with one click.
- **Choose your calendars:** One visible-calendar setting, `jarvis.pim.calendar.visible` (default `@Default`), applies to the view and to actors; the cache keeps the view fresh without reloading.

**Tasks**

- **Tasks under your actors:** Tasks appear in a redesigned Task View and in a `Tasks` folder under each actor, with a four-level checklist indicator.
- **Choose your task lists:** `jarvis.pim.tasks.visible` and a `Lists` filter in the Task View narrow the lists you see; by default all lists are active. A new `TASKS` sidebar view and a checklist button on ACTORS reach unassigned tasks.
- **Reliable task loading:** Tasks no longer come up empty on a cold start or manual refresh, redundant Outlook reads are avoided, and the sidebar shows a clear empty state.
- **Long titles stay readable:** A long task subject wraps and the field grows with the text.
- **Refresh buttons:** CATEGORIES and TASKS have working refresh icons.

**Mail and Outlook**

- **Faster Outlook:** Outlook COM operations share one long-lived session instead of starting PowerShell on every call.
- **More mail tools for actors:** Actors can search mail across folders, read whole conversations, and see the Sent folder (`@Sent`); apply read, flag and scope changes to many mails at once; and prepare forward drafts or add `cc` to reply drafts. Nothing is ever sent or deleted.
- **Dependable mail handles:** Mail references are short and safe for models to repeat, unknown accounts report `notFound`, and PDF and other document attachments can be saved instead of being skipped as inline images.
- **Certificate-protected mail:** Once you unlock an S/MIME mail in Outlook, actors can read it; an explicit unlock option on `reveal` asks Outlook for your PIN, while background reads never open a dialog.
- **No Inbox leaks:** `@Inbox` lists and searches no longer include mails that sit in actor subfolders.
- **Actor scopes in folders and categories:** Map actors to Outlook folders, categories or both (`jarvis.outlook.scope.useFolders`, `jarvis.outlook.scope.useCategories`); Jarvis manages only its own categories and keeps them in sync with the folders.
- **Shorter category names:** Actor categories use a short `* ` prefix such as `* GenAI` instead of `Jarvis: `, so they stay readable in narrow panes.
- **A ready-made PIM actor:** Enabling Jarvis PIM creates a default actor (`Jarvis` by default, configurable) with a starter triage workflow, and sync conflicts such as duplicate assignments are reported to it once per sync.

**Kanban**

- **Kanban off per workspace:** `jarvis.kanban.enabled` turns Kanban off for one workspace: its tools, menus and provisioned files go away.
- **Safer Kanban tools:** Bad tool arguments fail with a clear message, writes are validated and rolled back on failure, and tool descriptions include example calls.
- **Scrollbar at the bottom:** The Kanban board's horizontal scrollbar stays pinned to the bottom while each column scrolls on its own.

**Docs and maturity**

- **Jarvis PIM is now ALPHA:** The maturity label changes from EXPERIMENTAL to ALPHA; the documentation cites the Hewitt, Bishop and Steiger (1973) Actor paper that inspired Jarvis.

### Limits

- Jarvis PIM remains ALPHA: mail is draft-only (no send or delete), and Calendar is read-only.
- Shared Microsoft To Do lists that live only in the cloud are not available through classic Outlook COM.
- Mail and calendar access is Windows-only and needs classic Outlook with the `Jarvis PIM Outlook COM` extension.
- Removed: the `jarvis_receiveMessage` tool and the `jarvis.actors.recentFiles*` settings. Update prompts or skills that still call the tool.
- This is a pre-release: please report anything unexpected, especially S/MIME mail, task views, quick-send buttons, long task titles and the worker-process connection, which still need live checks.

---

## v0.44.0 (Pre-Release) - Guided Mail Skill and Mail Attachments

*2026-12-17*

### Changes

- **Consistent Outlook name:** The classic Outlook extension now appears as `Jarvis PIM Outlook COM` everywhere.
- **A mail skill that guides your actors:** Actors work through your mail topic by topic with a sensible default walkthrough, and you can add your own rules in a workspace file that survives updates.
- **Attachments within reach:** Actors can see which attachments a message carries and save them to disk, with safety checks on size, location, and file type.

### Limits

- Mail access is Windows-only and needs classic Outlook with the `Jarvis PIM Outlook COM` extension installed.
- Attachments can be listed and saved only; actors never modify or open them. Search, conversation threads, forwarding, and bulk operations are not available yet.
- This is a pre-release: please report anything unexpected with real mailboxes, where wider validation happens.

---

## v0.43.0 (Pre-Release) - Actors Read and Draft Mail, Faster Message Flow, and Chat Session Reset

*2026-12-16*

### Changes

- **Faster Message Flow:** Large message archives open quickly and stay current as new messages arrive, without periodic reloading.
- **Mail for your actors:** Actors can now read your Outlook mail — list and open messages and browse accounts and folders — through the bundled mail skill.
- **Triage without sending:** Actors can mark mail read, set flags, assign mail to actors, and prepare reply drafts. Nothing is ever sent or deleted on your behalf.
- **Steadier mail indicators:** Actor Tree mail icons keep their last state when Outlook is slow to answer, and Outlook gets more time to respond.
- **Reset an actor's chat:** Use *Delete Chat Session...* on an actor in the Actor Tree to start fresh, with a confirmation and an immediate refresh.
- **For provider authors:** The PIM provider API moves to version 2 and replaces version 1 directly; classic Outlook support now appears as `Jarvis PIM - Outlook COM`.

### Limits

- Mail access is Windows-only and needs classic Outlook with the `Jarvis PIM - Outlook COM` extension installed.
- Search, conversation threads, attachments, forwarding, and bulk operations are not available yet.
- This is a pre-release: please report anything unexpected with real mailboxes, where wider validation happens.

---

## v0.42.0 - Pluggable PIM Providers, Agents-Window Flow, and Shared Actor Skills

*2026-12-12*

### Changes

- **Pluggable PIM providers and separate Outlook COM extension:** Jarvis PIM now exposes a versioned provider API and no longer bundles classic Outlook COM code. Install the new `Jarvis PIM — Outlook COM` extension only on machines that use classic Outlook, and toggle its categories, tasks, and mail indicators live without reloading VS Code. Upgrading users must turn on Outlook integration after installing (it starts off by default; mail indicators follow this main switch) and opt back into Outlook Categories, as the previous Categories setting is not migrated (see the PIM guide for setting details).
- **Per-asset instruction and skill controls:** Choose which bundled actor instructions and skills are provisioned to your workspace directly from the Settings UI, with clear notifications if an existing unowned file prevents overwriting.
- **Message Flow and Message Log in the Agents Window:** Open Message Flow and Message Log from the Command Palette inside the VS Code Agents Window. Both viewers automatically follow session and workspace switches, including Git worktrees, and preserve per-session working-set state.
- **Shared and private Actor-Skills:** Maintain reusable skills once at the workspace actors level or keep private skills inside an individual actor folder, indexed from each actor's `context.md` with flexible external document references.
- **Retired legacy migration shim:** The deprecated `enthali.jarvis` migration shim is removed; Jarvis now ships the seven Marketplace extensions directly.
- **Previously in v0.41.0 pre-release:** Capabilities introduced in `v0.41.0-pre` now reach the stable channel for `v0.40.0` users, including native VS Code Agent Host reminders and heartbeats, direct message delivery with queued batching, Message Flow activity for reminders, heartbeats, and prompts, and Actors view activity grouping and priority sorting.

### Limits

- Classic Outlook COM integration remains Windows-only and requires the separate `Jarvis PIM — Outlook COM` extension alongside `Jarvis PIM` (Outlook integration starts off by default and does not migrate the previous Categories setting).
- Reminders and heartbeats require a connected VS Code Agent Host with automation support in an open folder or workspace; legacy reminder and heartbeat YAML files are retired, not migrated automatically, and existing schedules must be recreated (see the Core guide for scheduling options).
- Recent actor file history tracks structured file tool calls only, not files changed solely through shell commands.
- Shared resource coordination runs through a single main VS Code window per workspace, and interrupted wake-up recovery is at-least-once.
- Cross-workspace messaging is same-machine only, steering delivery requires provider support, and Jarvis Recorder remains Windows-only (reopen finished transcripts on demand after a restart).

---

## v0.41.0 (Pre-Release) - Native Automations, Direct Message Batching, and Actor Skills

*2026-12-11*

### Changes

- **Native automations:** Reminders and heartbeats now run through VS Code Agent Host and stay scheduled across reloads.
- **Automations at a glance:** See reminders and heartbeats under each actor or in their dedicated views. Hide them in either place without stopping scheduled delivery.
- **Fewer interruptions in busy chats:** Actor messages arrive directly in the target chat. If the actor is busy in queued mode, waiting messages arrive together in the next turn.
- **More activity in Message Flow:** See reminders, heartbeats, and user prompts alongside actor messages. User prompt text stays out of the log by default.
- **Reusable actor skills:** Capture recurring workflows as private skills, or move them into the shared workspace without reformatting. A bundled authoring skill helps you get started.
- **A tidier Actors view:** Older activity days are grouped together, and you can now use recent activity to sort actors within each priority group.

### Limits

- Reminders and heartbeats require a connected VS Code Agent Host with automation support in an open folder or workspace. Legacy reminder and heartbeat YAML files and local script, command, or agent step runners are retired and not migrated automatically (see the Core guide for scheduling options).
- Recent actor file history tracks structured file tool calls only, not files changed solely through shell commands.
- Shared resource coordination runs through a single main VS Code window per workspace, and interrupted wake-up recovery is at-least-once.
- Cross-workspace messaging is same-machine only, steering delivery requires provider support, and Jarvis Recorder is Windows-only (reopen finished transcripts on demand after a restart).

---

## v0.40.0 - Actor Recent Files, Priority Sorting, and Stable Resource Coordination

*2026-12-10*

### Features

- **actors-tree-recent-files**: Renames each Actor's `Files` node in the ACTORS view to `Context` and adds lazy `Touched` (collapsed by default) and per-day `YYYY-MM-DD` nodes (today expanded) read directly from Agent Host session history with live updates and restart persistence. Shows existing files from the last `jarvis.actors.recentFilesDays` local calendar days (default `7`) in a compact relative folder tree with an `External` group (hiding the Actor's own context folder by default via `jarvis.actors.recentFilesHideContext`, with independent `jarvis.actors.recentFilesShowTouched` and `jarvis.actors.recentFilesShowByDate` toggles), action-time and tool-kind tooltips (`view`, `edit`, `create`), standard `vscode.open` handling, and **Open With...**, **Reveal in Explorer**, and **Reveal in File Explorer** context actions.
- **actors-tree-sort-toggle**: Adds a session-only sort toggle in the ACTORS view title bar switching between alphabetical order (default, resets on VS Code restart) and two-level priority sorting (`error` > `waiting` > `working` > `mark` > `indicator` > `idle`, then higher add-on `priority` such as PIM `flag` above `mail`, then case-insensitive alphabetical) within root Actors and each worktree group.
- **messages-tree-show-sender**: Waiting message rows in the Messages view now display the sender (preserving `@worktree` and `:workspace` qualifiers, or `unknown` when empty) alongside a truncated preview, with the sender and full message text in the tooltip.
- **resources-feature-toggle**: Adds `jarvis.resources.enabled` (default `true`) so workspaces that do not use shared resources can turn the feature off (on reload) to omit the **Resources** view, commands, watcher, `jarvis_*Resource` tools, and always-on resource instructions while removing previously provisioned copies across the workspace and worktrees. Also adds the interchangeable-resource pool protocol to `jarvis-actor.resources.instructions.md` so Actors request pool members one by one, stop on the first grant, idle only when all requested candidates return `queued`, and keep one held member while releasing all others.
- **Previously in v0.39.0 pre-release**: Capabilities introduced in `v0.39.0-pre` now reach the stable channel for `v0.38.0` users, including the Jarvis Resource Mutex (`jarvis_*Resource` tools, `Resources` view with Force Release and queue removal, and audit logs), opt-out message auto-delivery (`delivery-paused.json` and `jarvis.messages.deliveryMode` `queued`/`steering`), the `Show Only Pending Messages` filter in Messages, multi-recipient `jarvis_sendMessage` queuing, strict rejection of unexpected message-tool arguments, outgoing cross-workspace message archiving, and deferred Recorder notifications (`jarvis.recording.deferNotification`, per-recording `Notify Actor`, and the `Recorder: <N> pending` Quick Pick overview).

### Fixes & Optimizations

- **flow-chord-dynamic-radius**: Message Flow dynamically adjusts the chord ring's outer radius from measured SVG label extents so long Actor names (such as `Actor:workspace`) fit without clipping whenever the pane allows, and truncates labels cleanly on grapheme boundaries with `…` at the minimum radius floor in narrow panes while keeping full names in hover tooltips.
- **streamline-actor-instructions**: Condenses Jarvis Core's three always-on Actor instruction files (`jarvis-actor.kernel.instructions.md`, `jarvis-actor.memory.instructions.md`, `jarvis-actor.authoring.instructions.md`) from ~9.4 KB to ~3.9 KB combined while preserving all behavioral safeguards, numbered kernel sections, and tool names, reducing per-turn prompt overhead.
- **atomic-file-writes**: Serializes in-process writes to `reminders.yaml` and all six Kanban board write paths through per-path FIFO locks (canonicalized across directory symlinks and junctions) and sibling-temp atomic replacement, leaving prior content intact and cleaning up temp files on failure while explicitly rejecting hard-linked targets and dangling or cyclic symbolic links.

### Limits

- Recent Actor file history records structured file tool calls (`view`, `edit`, `create`) only; files modified solely via shell commands are not listed.
- Resource mutex coordination uses the main VS Code window's store writer (concurrent multi-window writes to the same workspace are unsupported, while linked worktrees share the root store through the main window), and wake-up recovery is at-least-once so an interrupted promotion retry can repeat a wake-up message.
- Cross-workspace messaging is same-machine only, `steering` message delivery requires a session provider that supports steering messages, and Jarvis Recorder remains Windows-only (reopen finished transcripts on demand after a VS Code restart).

---

## v0.39.0 (Pre-Release) - Resource Mutex, Auto-Delivery, and Recorder Deferred Notifications

*2026-12-06*

### Changes

- **autodelivery-opt-out**: Message auto-delivery is now opt-out rather than opt-in, so every discovered Actor starts active and appears in the flat Messages view with a play/pause toggle (`delivery-paused.json` stores only paused exceptions and retires legacy `autodelivery.json`). Queued notifications are deduplicated per chat with a fixed count-free prompt, and `jarvis.messages.deliveryMode` lets workspaces choose between `queued` (default) and `steering` delivery.
- **cross-workspace-outgoing-archive**: Sending a message to another workspace (`actor[@worktree]:workspace`) now writes an outgoing archive entry in the sender's `.jarvis/messages/archive/` when `jarvis.messages.logging` is enabled, so message logs and the Message Flow diagram show both directions of cross-workspace conversations while omitting local Requeue for foreign destinations.
- **send-message-multi-recipient**: `jarvis_sendMessage` now accepts an array of recipient addresses in `session` to queue the same message for multiple Actors in one call. All addresses are validated and checked for canonical duplicates before any message is written, and the result reports per-recipient queuing (including offline-workspace notices when a target workspace is closed) or write failure.
- **reject-unexpected-message-tool-arguments**: All four Actor messaging tools (`jarvis_receiveMessage`, `jarvis_sendMessage`, `jarvis_listActors`, and `jarvis_createActorSession`) now declare `additionalProperties: false` and reject unexpected arguments before any inbox or session side effect, naming the offending keys and expected parameters so models cannot confuse invented arguments with received messages.
- **recorder-defer-notification**: Jarvis Recorder adds `jarvis.recording.deferNotification` so back-to-back recordings can finish without immediately waking their Actors, keeping a reload-persistent pending list: `Notify Actor` in a finished or reopened Recorder view sends that single recording's notification while pending, whereas the `Recorder: <N> pending` status bar item and `Jarvis: Notify Actor` command open the pending Quick Pick overview for single-entry notification, bulk `Notify all`, or reopening in Recorder View. Each recording keeps its own Recorder tab, the active-recording status bar item brings the live tab and `End recording` forward, and finished transcripts reopen on demand from both the VS Code Explorer and the ACTORS file tree.
- **messages-tree-pending-filter**: A session-scoped filter toggle in the Messages view title bar hides idle rows and shows only Actors with waiting messages (preserving pause indicators and showing a clear empty-state message when nothing is queued), updating live as messages arrive or are received.
- **resource-mutex**: Jarvis Core adds a deterministic resource mutex for shared workspace resources (`jarvis_acquireResource`, `jarvis_releaseResource`, `jarvis_listResources`, `jarvis_createResource`, `jarvis_deleteResource`) with exclusive ownership, FIFO waiting, automatic `Resource` wake-up messages on promotion, static rules and generated catalog instructions, audit logs under `.jarvis/resourcelogs/`, and a `Resources` sidebar view with Force Release and queue removal.

### Limits

- Resource mutex coordination uses the main VS Code window's store writer (concurrent multi-window writes to the same workspace are unsupported, while linked worktrees share the root store through the main window), and wake-up recovery is at-least-once so an interrupted promotion retry can repeat a wake-up message.
- Recorder transcript tabs do not reopen automatically across a VS Code restart (reopen finished transcripts on demand from the Explorer or ACTORS file tree), and Jarvis Recorder remains Windows-only.
- Cross-workspace messaging is same-machine only, and `steering` message delivery requires a session provider that supports steering messages.

---

## v0.38.0 - Cross-Workspace Messaging

*2026-12-03*

### Changes

- **cross-workspace-messaging**: Actors can send and reply across root workspaces on the same machine, including queued delivery after a closed workspace reopens. Qualified addresses use `actor[@worktree]:workspace`, and messages now use one-file-per-message inbox and archive stores with scan-time migration of legacy queue data.

### Limits

- Cross-workspace messaging is same-machine only. A VS Code window opened on a linked worktree folder does not register as a workspace.

---

## v0.37.0 - Actors in Git Worktrees

*2026-11-29*

### Changes

- **actor-worktrees**: Actors can work in separate Git worktrees with their own sessions and context while sharing the workspace message queue. Worktree Actors use qualified names such as `name@worktree`; a bare address resolves locally, and `name@` addresses a root Actor. Create Worktree Actors with the tool or API.
- **worktree-asset-provisioning**: Configured Core and add-on skills and instructions reach Actor worktrees at startup and before session creation. Duplicate-chat warnings now include the working folder.

### Validation Limits

- Worktree Actor creation from the ACTORS view remains root-only. A worktree opened as its own VS Code workspace uses its own queue.
- The User observed a worktree Actor's context and a root/worktree message round trip, but not the complete acceptance journeys. Asset provisioning was accepted on automated evidence with real Git worktrees and simulated VS Code and Agent Host; its live Extension Development Host journey was not run.

---

## v0.36.0 - Actor Mail Indicators and Model Selection

*2026-11-27*

### Changes

- **pim-actor-mail-indicators**: PIM now supplies Outlook mail indicators on Actor nodes. A pending follow-up flag takes precedence over unread mail; clearing it reveals unread mail when present. Outlook integration must be enabled in PIM, and the Actor-named folder must be directly under the default Outlook Inbox. Without PIM, Core no longer reads Outlook mail or displays its indicators.
- **actor-creation-model**: Creating an Actor now requires a non-blank description; the `jarvis_createActor` tool's `summary` input is required. An optional model can be selected from the current Copilot catalog. Automatic agent preparation remains independent of the model catalog.
- **Previously in v0.35.1 pre-release**: Trusted Marketplace publishing, pre-release opt-in, pre-release-aware Release Notes links, and documentation workflow and specification improvements now reach the stable channel.

### Validation Limits

- The User observed the flag-to-unread transition in Outlook Classic on Windows; large-folder lookup timing and full acceptance journeys were not reported as verified.
- The User accepted Actor creation with and without a model; Escape, automatic agent-file fallback and full acceptance journeys were not reported as observed. A selected model may later become unavailable.

---

## v0.35.1 (Pre-Release) - Publishing and Documentation Reliability

*2026-11-26*

### Changes

- **streamline-user-story-personas-and-acs**: User Stories consistently identify their personas and describe outcomes without internal API names, making the specification easier to follow.
- **fix-github-pages-docs-workflow**: Separates documentation build and deployment to make GitHub Pages publishing more reliable.
- **marketplace-oidc-publishing**: Uses trusted publishing instead of an expiring Marketplace credential and updates the MCP README to name the current Core extension.
- **pre-release-channel**: Adds an opt-in Marketplace Pre-Release channel for Core and its add-ons. Release Notes can find the matching pre-release when no regular GitHub release exists for the installed version.

### Validation Limits

- This is the first live run of trusted publishing, the pre-release channel, and the two-job Pages workflow. Regular-channel users remain on 0.35.0 unless they opt in.
- Windows and macOS Agent Host operation are verified; WSL and SSH remain unverified. Codespaces discovery, messaging and chat opening were exercised with a prototype; Dev Tunnels and the Agents window connected to a Codespace remain outside validation. The live Heartbeat PowerShell acceptance run remains deferred.

---

## v0.35.0 - Kanban Swimlanes and Flow Improvements

*2026-11-25*

### Changes

- **kanban-swimlanes-and-filters**: Refresh Kanban boards from the editor, group cards into read-only swimlanes by a single-select field or Labels, and filter list tools by declared fields. Swimlanes are tab-session state; drag-and-drop write-back remains future work.
- **retire-legacy-session-lookup**: Removes unused pre-Agent Host session lookup and the `sql.js` WebAssembly bundle, reducing the Core package. The `jarvis_createActor` description now names the configured Actor folder.
- **purge-deprecated-and-stale-specs**: Removes retired specifications and aligns Outlook-enabled messaging with the PIM setting, making guidance consistent with runtime behavior.
- **heartbeat-and-reminder-cleanup**: `jarvis_registerJob` now exposes `outputVar` for step outputs; Heartbeat and Reminder documentation is corrected.
- **kanban-cleanup**: Documents the Kanban archive board convention, clarifies filter behavior, and verifies owner resolution across the Kanban tool handlers.
- **sidebar-and-spec-cleanup**: Clarifies Messages and Heartbeat sidebar behavior and verifies command registration across the six shipped extensions.
- **settle-draft-specifications**: Flow adds chord-node tooltips, time-lens handle clamping and keyboard commit, and requeue notifications. Heartbeat scanner startup and resume behavior is validated, the specification baseline is settled, and macOS Agent Host operation was verified.

### Validation Limits

- Flow tooltip and time-lens changes were tested with a fake DOM, not in a live webview. The live Heartbeat PowerShell acceptance run remains deferred.
- WSL and SSH Agent Host operation remain unverified. Codespaces discovery, messaging and chat opening were exercised with a prototype; Dev Tunnels and the Agents window connected to a Codespace remain outside validation.

---

## v0.34.0 - Codespaces Discovery and Platform Support

*2026-11-19*

### Changes

- **vscode-minimum-1-144**: Jarvis now requires VS Code 1.144.0 or later. Update VS Code before installing this release.
- **uat-status-model-cleanup**: The product acceptance model now groups checks into journeys and checks Needs status before integration, making validation evidence and outstanding acceptance work explicit.
- **ahp-codespaces-discovery**: Jarvis can discover the VS Code Server Agent Host in GitHub Codespaces, enabling Actor messaging there. Discovery now supports standalone hosts and TCP endpoints and normalizes drive letters across platforms.
- **platform-neutrality-audit**: Heartbeat `powershell` steps try `pwsh`, then `powershell` if `pwsh` is unavailable, and report a clear error if neither is found. Platform prerequisites are documented in the Core guide and acceptance journeys.

### Validation Limits

- Windows Agent Host connection and messaging were checked in a Sandbox. In Codespaces, the User exercised an installed discovery prototype; the finalized source was compared with it, but was not separately deployed end-to-end in that validation. macOS, WSL and SSH remain unverified.
- The live Heartbeat PowerShell acceptance run has not yet been executed; system tests cover the fallback with an injected spawner. Acceptance journeys other than the Actor Phase-1 scenarios are approved, not executed.

---

## v0.33.0 - Changed Defaults and Syspilot Retirement

*2026-11-16*

### Changes and Migration

- **pim-categories-view-default-off**: The Categories view is no longer shown by default.
- **outlook-categories-setting**: `jarvis.outlook.categories.enabled` replaces `jarvis.pim.showCategories`, defaults to `false`, and controls the Categories provider and view when `jarvis.outlook.enabled` is also enabled. The old setting is not migrated; enable the new setting to use Categories.
- **actor-instructions-opt-out**: `jarvis.actor.autoProvision` now defaults to `true`, so bundled Actor instructions are provisioned on activation even in workspaces that had not opted in. Set it to `false` to opt out and remove the provisioned files; explicit existing settings remain effective.
- **kanban-tool-validation**: Kanban write tools validate IDs and require `labels` to be an array of strings. List results omit non-string labels, making malformed board data safer to consume.
- **retire-jarvis-syspilot**: The deprecated experimental extension is no longer built or shipped. Existing installations are not updated or removed by Jarvis; uninstall `enthali.jarvis-syspilot` manually. The Syspilot framework is unaffected.

---

## v0.32.0 - Agent Host Migration, Hook Removal and MCP Opt-In

*2026-11-03*

### Highlights

- Jarvis 0.32.0 is the first release that supports the Agents window: Actors, messaging and Kanban work there, and several Actor chats can be open side by side. Jarvis now runs entirely on VS Code's Agent Host and works in the editor and in the Agents window. Tree markers, Flow, PIM and the Recorder in the Agents window are on the roadmap.

### Breaking Changes and Migration

- **ahp-mvp**: Actor chats and announcements now use VS Code's Agent Host only. Existing chat-UI sessions are not the delivery path; without a connection announcements wait. Clicking an Actor finds or creates its Agent Host chat; Messages and Message Flow open an existing chat only. Delivery does not open tabs or take focus.
- Update prompts, skills and instructions before upgrading: `jarvis_sendMessage(session, text)` no longer accepts `senderSession`, and `jarvis_receiveMessage()` no longer accepts `destination`. The calling Actor chat supplies the sender and inbox. `jarvis_listActors()` returns names and short descriptions instead of path IDs. `jarvis_createActorSession(actor)` finds or creates a chat. Use these Agent Host tool names rather than the former package-prefixed messaging references; the references of other extension tools remain package-prefixed.
- Removed: `jarvis_listChatSessions`, `jarvis_readMessage`, `jarvis_sendToSession`, `jarvis_injectPrompt`, **Jarvis: Inject Prompt**, and `jarvis.messages.notificationTemplate`. There is no general prompt-injection replacement. The four Agent Host tools are not exposed through MCP; external Actor wake-up scripts must move to heartbeat steps. Reminders and heartbeat message steps still write to the inbox.
- With Actor auto-provisioning enabled, bundled instructions refresh through provisioning. Owners must update project-maintained instructions, skills and agents themselves; see the migration section in [Getting Started](user%20guides/getting-started.md).
- **hook-removal-mcp-default**: Removes all agent-hook functionality without replacement and without requiring external `node` for Actor tool calls. The hook-based **Recently Touched Files** category, its diff/remove/cleanup actions, and the settings `jarvis.hooks.autoInstall` and `jarvis.touchedFiles.windowDays` are removed. Stored values of those settings have no effect; Actor activity still comes from the Agent Host, and recording/mail indicators are unchanged.
- On activation, Jarvis removes the five known legacy files from `.github/hooks/` of the first workspace folder: `jarvis-hooks.json`, `jarvis-bridge.mjs`, `jarvis-port`, `bridge.mjs`, and `port`. Automatic cleanup needs no setting, but covers only the first workspace folder and can fail. If any of these five legacy files remain in a project, including another workspace folder, remove them by hand from that project's `.github/hooks/`; keep the directory and all other files. Failures are logged and retried at the next activation. Old `.jarvis/state/touched-files/` data stays on disk but is no longer used, and so does a leftover `chat.hookFilesLocations` entry in a workspace's `.vscode/settings.json`; it is harmless. This cleanup addresses the old provisioned hooks that could block tool calls on machines without `node`; see the [Core guide](user%20guides/core.md).
- **MCP is now disabled by default** (`jarvis.mcp.enabled: false`). Existing installations without an explicit value no longer start the server automatically after the upgrade. Set the value to `true` to opt in; existing explicit `true` or `false` settings remain effective. Node/npm remain build and packaging prerequisites, not an Actor tool-call requirement.

### Actor Chats

- In the Agents window, tick **Created In > jarvis-core** to see Jarvis-created chats. **Mark done** archives a chat and makes it read-only; Jarvis restores it on opening or delivery. Only **Delete** removes it. A workspace below a repository root can show as **Worktree** without a Git worktree.
- Activity comes from the Agent Host: Error (red cross), Waiting (blue question mark), Working (spinner), Idle (no activity icon). Activity takes priority over the recording mark, then the mail icon. Jarvis approves calls to its own four Agent Host tools.

### Known Limits

- Jarvis needs an available, authenticated VS Code Agent Host; there is no fallback to the old chat UI. It was developed and checked on VS Code 1.143.1 and 1.144.0. A remote window (WSL, SSH, Dev Tunnels) is not served.
- Module tools reach an Actor chat only while it is open in a window running Jarvis, under references such as `jarvis_core_listJobs` and `jarvis_kanban_listKanbanItems`. The client serves the first workspace folder; cross-workspace routing is outside this MVP. The same workspace open in two windows is not tested and probably does not work.
- Agents window, as observed in the Windows Sandbox on 2026-11-03: Actor chats and the Kanban board work. Flow (message view and log) cannot be opened there yet. Everything Jarvis offers through the status bar or a tree does not work there: the activity and mail markers in the ACTORS tree, the PIM mail notification in the tree, and the Recorder, which has no UI that can be triggered from the Agents window. A solution is on the roadmap; there is no plan yet. Syspilot was not checked there.
- The Recently Touched Files function is removed in this release and is on the roadmap for a future version.
- Not run in the validation of the included changes: the manual Agent Host scenarios and the upgrade of a workspace that still holds old hook files (`US_UAT_MSG` T-22).

---

## v0.31.1 - Copilot CLI Tool Reference Fix + Extension Retirement

*2026-10-24*

### Fixes

- **namespace-jarvis-language-model-tools**: Prefixes Core, PIM, Kanban, and Syspilot Language Model Tool references and descriptions with their package, preventing generic references such as `task` from colliding with other Copilot CLI tools. Existing prompts that use `#task` or `#category` must use the new package-prefixed references, such as `#jarvis_pim_task`; API and MCP tool names are unchanged.

### Changes

- **extension-readiness-and-suite-retirement**: Marks PIM as experimental and clarifies that email triage is not part of Jarvis PIM; marks Syspilot `EXPERIMENTAL — DO NOT USE` because the upcoming syspilot 0.10 release is expected to break compatibility. Removes Jarvis Suite from the repository and future distribution; existing installations remain but receive no updates, while the Marketplace extension ID and historical GitHub assets are retained. Removes the obsolete `new-change` scaffolder; use the current Contract process.

---

## v0.31.0 - Actor Mail Marker + Kanban Item Details

*2026-10-20*

### Features

- **actor-tree-mail-marker**: With Outlook email sync enabled, an actor whose name matches an Outlook folder directly under the Inbox shows a mail icon while that folder holds unread mail. An actor shows one icon by priority: recording (red dot), then active session (green dot), then unread mail. The state is read on each tree refresh and on manual scan.
- **kanban-list-details**: `jarvis_listKanbanItems` accepts `details: true` to return every field of each card; the default projection is unchanged. New read-only tool `jarvis_listKanbanFilterValues` returns the declared status values with card counts (empty columns included) and the labels in use with counts. The board skill no longer tells callers to omit `ownerName`.

### Validation and Known Limits

- Release checks: vitest 61/61 test files and 652/652 tests passed at `8e3608d` (uppercase drive-letter root); strict Sphinx passed (incremental and fresh `-E` build); flow and kanban webview builds passed. Compile and lint last ran at `ee5cee5`; `8e3608d` changes one memory file only.
- **actor-tree-mail-marker**: The automated scope passes. The manual Extension Development Host UAT (T-2 to T-6, T-10 to T-12) is **NOT RUN**. Residual risk: the `extension.ts` listener has no automated test.
- **kanban-list-details**: The validation report is **PARTIAL**. All 27 manual protocol scenarios are **NOT RUN** (EDH). The two new elements `REQ_KAN_FILTERVALUES` and `SPEC_KAN_FILTERVALUES` are approved. Remaining review findings are open with the Change Manager. The workspace copies of the board skill are stale until re-provisioned.

### Archived Change Artifacts

- **actor-tree-mail-marker.md**: Mail icon for actors whose name matches an Outlook Inbox subfolder; priority order with recording and active session; the change document's status is `merged`.
- **tst-actor-tree-mail-marker.md**: T-1 to T-14 manual and NOT RUN; T-15 to T-22 automated.
- **val-actor-tree-mail-marker.md**: PASS for the automated scope at `2168e2a`; manual UAT NOT RUN; residual risk recorded above.
- **kanban-list-details.md**: `details` option, filter-values tool, and the skill `ownerName` change; the change document's status is still `in-progress`.
- **tst-kanban-list-details.md**: 28 cases; 27 manual cases NOT RUN (EDH); T-28 part (a) automated.
- **val-kanban-list-details.md**: PARTIAL; 552/552 tests at `5ed617a`; QM F-1 closed; other findings open with the Change Manager.

---

## v0.30.0 - Actor Identity via Agent Files + Heartbeat Model Selection

*2026-10-08*

### Breaking Changes and Migration

- **actor-identity-via-agent-file**: `jarvis_whoAmI` is removed. Each Actor uses its own agent, identified by the Actor's name, instead of looking up identity through hooks. Jarvis creates the agent when missing and maintains two lines containing the Actor name and workspace-relative `context.md` path at Actor creation, session open, and message delivery. Replace instructions or integrations that call the removed tool with the identity supplied by the Actor's agent.
- **Actor personas**: Jarvis no longer offers a persona/agent picker. A legacy `agent:` in `actor.yaml` is ignored, and a legacy `agent` argument to `jarvis_createActor` has no effect. Reference the intended persona from the Actor's `context.md`; `jarvis_listActors` still returns `agent`, now equal to the Actor name.
- **Kanban tools**: Supply `ownerName` explicitly to every Kanban tool. Calls without it are refused; there is no identity-tool fallback.
- **Agent-file edits**: Jarvis inserts or restores its two identity lines in matching agent files, leaving the rest of the content intact. In repositories carrying the 11 matching `syspilot.*.agent.md` files, these files receive the lines too: this is an expected working-tree diff, not an unrelated edit. Missing agents are created lazily, not at startup; renaming an Actor does not delete its old agent file. The delivered Actor kernel instructions no longer have an identity section. Re-provision stale kernel instructions and remove obsolete `jarvis_whoAmI` guidance from hand-maintained copies.
- **heartbeat-agent-model-selection**: **Heartbeat agent steps now require `vendor` and `model`.** An agent step names the language model it calls with the two fields `vendor` and `model` (the model's id). There is no default and no fallback: an existing agent step without both fields fails before it sends its prompt, and the failure message names the choice and lists the models that are available. Add `vendor` and `model` to every agent step of your heartbeat jobs. To see the valid values, run **Jarvis: List Language Models** (output channel Jarvis) or use the tool `jarvis_listModels`.
- **Heartbeat file location reminder**: The already-removed `jarvis.heartbeatConfigFile` setting has no effect. Jobs are read from the fixed workspace file `.jarvis/heartbeat.yaml`; put the job file there, with relative prompt/script/output paths resolved from `.jarvis/`. The README's obsolete setting row is removed in this release.

### Features

- **heartbeat-agent-model-selection**: Model discovery returns only the exact `vendor` and `model` values needed by a step, not display names. Selection matches vendor and model ID exactly and case-sensitively. Both fields support `${VAR}` interpolation and are accepted by `jarvis_registerJob`. Command output and unavailable-model errors use one entry per line as `vendor="x" model="y"`.

### Validation and Known Limits

- Release checks passed: all workspace packages compiled; ESLint reported 0 errors and 182 warnings; 53 automated test files / 500 tests passed; a fresh strict Sphinx build passed without warnings. Automated checks do not establish the manual results below.
- **Actor identity**: Scripted User UAT T-1 through T-8 and T-10, plus the existing Kanban skill T-11, were **NOT RUN**. The user's partial Extension Development Host observations showed agent creation, mode assignment, messaging, and explicit-owner board/item creation; they are evidence, not a scripted UAT verdict. Compaction was not tested. The 3-second wait for VS Code to register a newly created agent's mode command remains an open assumption: one successful clean run over RDP does not settle timing. A session opened without its Actor mode relies on the session-start prompt rather than the agent's identity lines; that risk is accepted, not proven away.
- **Heartbeat models**: Before the final two-field list-format change, the user reported a successful Copilot request and visible BYOK/local vendors. Successful requests to BYOK/local models are **NOT RUN** and support for a particular provider is not established. Live command/tool/MCP parity, final list/failure formatting, consent/quota behavior, legacy no-default behavior, Actor registration, and actual-ID interpolation remain **NOT RUN**; the user accepted these risks before merge.
- **Specification status**: 13 amended elements from the Actor identity change remain `approved`, including the combined `SPEC_ENG_API`; pre-existing drafts and the retained draft UAT chains stay draft. Catalog-dependent heartbeat elements and other incoming elements also retain their recorded `approved` statuses. Shipping this release does not promote them or imply complete live acceptance.
- Deferred PM backlog items #55 (18 pre-existing amended drafts), #57 (multi-root agent resolution), and #59 (kernel requirement/design/test alignment, QM R4-1) remain open. This release does not close them.

### Correction to v0.29.0 Recorder Evidence

- Recorder redesign already shipped in v0.29.0; it is not a new feature of v0.30.0. Its release notes said only a 5-minute session was run and a one-hour test was not tested. The user has reported a **49-minute real meeting**. This corrects the evidence description, but does not establish a scripted one-hour endurance-test PASS or change the other unrun recorder cases. The already-published v0.29.0 GitHub Release is unchanged; editing it requires the user's sign-off on the exact text.

### Archived Change Artifacts

- **actor-identity-via-agent-file.md**: Actor agent identity, removed lookup/persona selection, and explicit Kanban owner migration.
- **tst-actor-identity-via-agent-file.md**: Scripted User scenarios retained as NOT RUN; registration-timing assumption open.
- **val-actor-identity-via-agent-file.md**: Engineering verification and integration evidence; manual acceptance limits retained.
- **heartbeat-agent-model-selection.md**: Explicit model choice, discovery, breaking migration, and accepted live-validation risk.
- **tst-heartbeat-agent-model-selection.md**: PARTIAL, with user-reported pre-format-change observations separated from unrun live cases.
- **val-heartbeat-agent-model-selection.md**: Automated verification including format regression checks; live-dependent status remains PARTIAL.

---

## v0.29.0 — On-Device Recorder + New Actor Quick Fix

*2026-10-03*

### Features

- **recorder-redesign**: The Recorder now transcribes meetings on-device instead of through the old Docker/Whisper pipeline — no external setup needed. Windows only. The first start downloads the recognition components through the VS Code proxy; if that first start fails with a network error, just start again. Settings are grouped under "Jarvis Recorder", and the commands are renamed to "Jarvis: Start Recording" and "Jarvis: Show Running Recording". Audio and recognized text never leave the machine; the speech SDK's non-essential telemetry is switched off by configuration and by the `ORT_TELEMETRY_DISABLED` variable (a minimal process-info event may still be sent, per Research). If VS Code is closed or reloaded while recording, the recording stops immediately — text already received is saved on a best-effort basis, but the last few words and the final handoff to the Actor can be lost.

  Not tested in this release, by explicit user decision: a one-hour long-term session (only a 5-minute session was run); missing or lost audio device handling (the test laptop's mic/speakers couldn't be disabled to simulate this); echo cancellation checked on one laptop only; manual protocol cases T-1..T-17 (QM cannot drive a Development Host). Twelve specification elements remain at status `approved`, with their open cases listed in the verification report.

### Fixes

- **remove-newactor-legacy-quickpick**: The "New Actor" command no longer shows a useless one-choice "New Entry" picker before asking for a name — the name box now comes first.

---

## v0.28.0 — One-Kind Consolidation (Actor Unification)

*2026-09-30*

Consolidates the three-entity-kind system (Actor / Event / Project) into a single **Actor** entity, delivered in two phases across this release.

### Features

- **one-kind-consolidation** (Phase 1): Introduces the new single-kind Actor system — a new "ACTORS" tree root, a simple Actor entity with a configurable root path (`jarvis.actors.folder`), and full feature parity with the previous Actor kind (agent binding, messaging, `jarvis_whoAmI`, `context.md`, `jarvis_createActor`). Built strangler-fig style alongside the old Actor/Project/Event stack, which continued to work unchanged in this phase. No auto-migration — existing Projects/Events must be migrated by hand.

### Breaking Changes

- **retire-legacy-actor-kinds** (Phase 2): Removes the old three-entity-kind stack entirely — the legacy Actor/Project/Event tree roots, kind-registration machinery (`registerEntityKind`, `EntityKindConfig`, scanner/tree-factory), settings `jarvis.projectsFolder`/`jarvis.eventsFolder`, and LM tools `jarvis_listProjects`/`jarvis_createProject`/`jarvis_listEvents`/`jarvis_createEvent`. Every function the old kinds provided is now available through the single Actor kind (creation, browsing, `context.md`/`actor.yaml` file access, context-menu actions, touched-files, messaging) with no regression. Went through 3 QM review rounds and 3 Verify Engineer rounds; all findings resolved and independently re-verified. User manually validated core behavior plus a targeted smoke-check of a Flow activation-guard regression found and fixed post-merge. Formal scripted UAT was deliberately deferred to backlog #40 (UAT ontology redesign), consistent with prior releases since v0.27.0.

---

## v0.27.2 — whoami Hookless Error + Focus Restore Toggle

*2026-09-19*

### Fixes

- **whoami-hookless-error**: `jarvis_whoAmI` now returns an honest error message when hooks are disabled/unavailable: "Unable to determine your identity automatically (hooks disabled or unavailable). Please confirm your identity with the user." — instead of the misleading "You are not a registered actor..." which confused sessions that *are* registered but cannot prove it automatically. No new settings, no breaking change.

### Features

- **focus-restore-toggle**: New setting `jarvis.messaging.restoreFocusAfterDelivery` (boolean, default `true` for backwards compatibility) controls whether focus returns to the originating session after message delivery via prompt injection. When `false`, Jarvis stays on the target session so the user can observe progress or retry manually — useful when the target session uses a rate-limited model. Pure UX option, no breaking change.

---

## v0.27.1 — whoami Identity Resolution Fix

*2026-09-01*

### Fixes

- **whoami-all-entity-kinds**: `jarvis_whoAmI` now resolves identity against the scanner's complete entity registry (Actor, Project, Event) instead of hard-coding `kind === 'session'`. The tool was rejecting valid Project and Event sessions that share the same identity infrastructure. Preserves the existing unknown-session error and adds regression coverage for all three entity kinds. No GitHub Issue — backlog item 20.

---

## v0.27.0 — Actor Kernel Instructions Delivery

*2026-08-26*

### Features

- **actor-kernel-instructions-delivery**: `jarvis-core` now ships the three Jarvis actor Copilot Instructions files (`jarvis-actor.kernel.instructions.md`, `jarvis-actor.memory.instructions.md`, `jarvis-actor.authoring.instructions.md`) via the existing module asset provisioning mechanism. These files define the behavioral contract every Jarvis actor follows — identity recovery, memory ownership, SEND/RECEIVE/RESPOND messaging, clean-tree commit discipline, escalation, culture, memory-graph structure, and authoring discipline. They are installed into the workspace's `.github/instructions/` on activation (opt-in via `jarvis.actor.autoProvision: true`; setting it back to `false` removes them). The source of truth moves from ad-hoc hand-copies in each workspace (which had diverged across five observed workspaces) to a single tracked baseline in `packages/core/assets/instructions/`. Content baseline is the most-complete observed version for `kernel`, the four-workspace-common version for `authoring`, and that same base plus one reconciled "Memory first" rule for `memory`. Previously gitignored as private IP; released under MIT with this change.

---

## v0.26.0 — Kanban Management Tools + Module Asset Provisioning

*2026-08-26*

### Features

- **module-skill-provisioning**: Modules (VSIX packages: core, kanban, pim, flow, recorder, syspilot, ...) can now bundle their own Copilot Skills/Instructions assets and self-install them into the current workspace's `.github/skills/` and `.github/instructions/` on activation. Writes are namespaced and idempotent, never touch user-authored files or another module's assets, and orphaned files from a module's own prior asset set are cleaned up on next activation without affecting anything outside that module's namespace.

- **kanban-management-tools**: Four new LM tools round out kanban board management beyond board-creation and single-item update: `jarvis_addKanbanItem` (appends an item, auto-assigns `id`, defaults `status`, validates fields), `jarvis_deleteKanbanItem` (removes by `id`), `jarvis_listKanbanItems` (filtered, compact projection for large boards), and `jarvis_updateKanbanFields` (adds/removes field definitions and `single_select` options, refusing removal of anything still referenced by an item). All four share the same validation path as `jarvis_verifyKanbanSchema`, closing the hand-edit-YAML gap that previously bypassed every existing guard.

- **kanban-skill-content**: The `jarvis-kanban` skill now documents the board schema/ontology directly (no round-trip tool call needed to learn it), the `ownerName` auto-resolution-on-omission convention, and a new `type: text` field kind for freeform notes/description fields on boards (schema, validator, renderer, and skill content). Also closes a silent-acceptance trap (GH #57): an undeclared item key is now rejected instead of being schema-valid-but-never-rendered.

### Fixes

- **kanban-update-validation**: `jarvis_updateKanbanItem` now delegates to the same shared `validateItemValues` helper used by the newer write tools, instead of its narrower inline status-only check — closing the last gap where invalid `single_select` values or undeclared/typo'd keys could be written silently through the original update path.

- **agent-mode-reset-race**: Fixes a race where assigning Agent Mode to a newly created actor session could land on the previously-focused session instead, when a mode-set command fired late against stale target identity. Adds target-identity checking and a delivery re-entrancy guard to `reapplyAgentMode`.

---

## v0.25.1 — WSL/Remote Recently Touched Files Fix

*2026-08-07*

### Fixes

- **touched-files-wsl-existence**: Fixes a bug where Recently Touched Files silently hides files that exist and were genuinely touched in WSL and VS Code Remote workspaces. Root cause: `existingOnly()` used Node.js `fs.existsSync` with `uri.fsPath`, which cannot resolve UNC/remote paths on the host; the probe returned `false` for valid remote files, hiding them from the tree and risking permanent deletion by `cleanupTouchedFiles`. Fixed by replacing Node-fs probes with `vscode.workspace.fs.stat`, which delegates to the correct filesystem authority for local, WSL, SSH, and Dev Container workspaces. The fix also aligns the root authority used for probing with the root under which each path was recorded, fails open on lookup uncertainty, and carries a remote-capable `vscode.Uri` on each leaf node so that open/reveal/diff operations work correctly for remote entries. Local workspace behaviour is unchanged. **Post-release**: user WSL validation pending (remote environment not available pre-release).

  Also resolves a rootUri propagation gap introduced by `touched-files-cleanup`: folder nodes now carry `rootUri` set at build time from the triggering entry, enabling correct multi-root disambiguation; folder description shows the workspace root name when multiple roots are open (AC-27).

---

## v0.25.0 — Recently Touched Files Cleanup + Gitignore Automanage + Messages Directory

*2026-08-05*

### Features

- **touched-files-cleanup**: The "Recently Touched Files" tree now supports display filtering and multi-scope removal. A configurable rolling window (default: 0 = no limit; `jarvis.touchedFiles.maxAgeDays`) hides entries not touched within the configured number of days — the underlying data is unchanged, so widening the window brings entries back. Entries whose file no longer exists are hidden from the tree (not deleted), restoring automatically if the file returns (e.g. after a branch switch). The existing single-entry trash icon now also removes everything at a folder node or the whole category (including hidden entries). A new on-demand "clean up dead entries" action on the category permanently removes entries whose file is confirmed missing and reports the count. Nothing is removed automatically.

- **jarvis-messages-dir-grouping** (GH #59): `.jarvis/` root transient state is now grouped. The three message-related files (`messages.json`, `message-log.json`, `autodelivery.json`) move to `.jarvis/messages/` as `queue.json`, `log.json`, and `autodelivery.json` respectively. On first activation after update, existing files are migrated automatically; `.gitignore` managed region is updated.

- **jarvis-hook-file-prefix** (GH #58): Hook bridge files renamed from `bridge.mjs`/`port` to `jarvis-bridge.mjs`/`jarvis-port`, matching the repo-wide `jarvis-` prefix convention that marks Jarvis-generated artifacts. The gitignore automanage pattern for hook files is updated to `jarvis-*` to cover both.

- **jarvis-gitignore-automanage** (GH #60): Jarvis now auto-manages the workspace-root `.gitignore` entries for its own generated transient state. On activation of core, a managed region is written (or updated) containing the paths Jarvis generates — `.jarvis/messages/`, hook files, state directories. The region is bracketed with `# Jarvis managed` markers; content outside is never touched. Setting `jarvis.gitignore.autoManage` to `false` removes the managed region on next activation.

- **jarvis-release-notes-on-update** (GH #63): After a Jarvis Core update, the release page for the new version opens automatically in VS Code's built-in browser on first activation in any workspace where the version is new. The URL is constructed as `https://github.com/enthali/jarvis/releases/tag/v{version}` without a network call. Behavior is opt-out via `jarvis.releaseNotes.showOnUpdate`. First installs are silent. The manual command **Jarvis: Show Release Notes** is always available.

### Fixes

- **jarvis-gitignore-automanage-followup**: Restores the `jarvis.gitignore.autoManage` setting entry in `packages/core/package.json` (accidentally deleted by the touched-files-cleanup merge) and clarifies that flat message paths already in `.jarvis/` root are intentionally left visible in the managed region to aid discoverability during the transition period.

- **jarvis-gitignore-wiring-restore**: Restores `jarvis-gitignore-automanage` and `jarvis-release-notes-on-update` activation wiring in `extension.ts` (also accidentally deleted by the same merge), and tightens the hook-file glob pattern to `jarvis-*` to match the renamed artifacts.

---

## v0.24.1 — Bug Fix Batch: Messaging, Identity & Kanban

*2026-07-28*

### Fixes

- **notification-template-empty-fallback** (GH #56): Fixes a bug where a message is silently marked `notified: true` even though no chat command was issued, when `jarvis.messages.notificationTemplate` resolves to an empty string (e.g. the VS Code Settings UI persists `""` when a text field is cleared). Adds `DEFAULT_NOTIFICATION` constant and a `resolveNotificationText()` helper to `injectPrompt.ts`; both `extension.ts` call sites now use the resolver so `text` is never empty by construction. The `injectPrompt` step-4 guard is tightened to `trim()`-based with an info log on skip. The empty-fallback is symmetric to the existing `DEFAULT_INIT_PROMPT` handling for the init-prompt path.
  *(SPEC_MSG_NOTIFICATION_RESOLVE; REQ_INJ_PRIMITIVE AC-9)*

- **notification-agent-mode-reset** (GH #54): Fixes a regression where delivering a message notification to an already-open session with a custom `entity.agent` mode resets that session back to the built-in generic "Agent" mode, undoing the mode-persistence fix from GH #25 (v0.17.1). Root cause: `injectPrompt` branch 3a called `reapplyAgentMode()` but then fell through to `sendPromptToFocusedAgentChat(text)` which unconditionally uses `workbench.action.chat.openAgent` — clobbering the just-restored mode. Fix: branch 3a now submits via `workbench.action.chat.open` without a `mode` parameter, matching the safe path established in the v0.5.8 hotfix.
  *(SPEC_INJ_INJECT; SPEC_MSG_OPENCHAT)*

- **kanban-yaml-comment-preservation** (GH #53): Fixes a bug where `jarvis_updateKanbanItem` silently destroys all hand-authored comments and reformats unrelated content on every call. Root cause: the read/write path used `yaml.parse`/`yaml.stringify` (data-only API), discarding all comment and formatting metadata. Switched to the `yaml` `Document` round-trip API (`YAML.parseDocument` / `document.toString()` with `document.setIn`/`getIn` for mutations), which preserves comments, key order, and per-node style across load → modify → write cycles.
  *(SPEC_KAN_UPDATEITEM; REQ_KAN_UPDATE)*

- **agent-session-reinit-fix** (GH #52): Fixes a bug where clicking an actor/project/event tree node (default command `jarvis.openAgentSession`) re-sends the full init prompt as a live chat message into an already-open session on every click. Root cause: `jarvis.openAgentSession` composed the init prompt itself and passed it as `text` to `injectPrompt`, bypassing the primitive's own 3b-only guard. Fix: callers no longer compose or pass `text`; `injectPrompt`'s own 3b logic owns init-prompt composition exclusively, and step 4 now skips silently when `text` is empty. `DEFAULT_INIT_PROMPT` now lives in exactly one place.
  *(SPEC_INJ_INJECT; SPEC_ENT_AGENTSESSION; REQ_INJ_PRIMITIVE AC-9)*

- **whoami-session-id-resolution** (GH #51): Fixes a bug where `jarvis_whoAmI` intermittently resolves the wrong actor identity, or errors with "not a registered actor", within a single unchanged session because identity was derived from the active VS Code editor tab rather than from the calling session. Editor-focus resolution is withdrawn normatively — including as a fallback — because it fails plausibly: it returns a real actor's real `context.md`, so an actor silently adopts another actor's memory. Fix: identity is now resolved via `getEntityNameForSessionId(sessionId)` using the hook `PreToolUse` correlation mechanism, with a protocol-level happens-before guarantee that the `PreToolUse` event is always dispatched before the tool handler runs.
  *(SPEC_ACT_WHOAMI; REQ_ACT_WHOAMI; REQ_HOOK_INTAKE AC-9)*

---

## v0.24.0 — Jarvis Kanban Module

*2026-07-26*

### Features

- **jarvis-kanban** (GH #46): New optional `enthali.jarvis-kanban` module that adds a read-only kanban board renderer. Place a `kanban.yaml` (or `<name>.kanban.yaml`) in any actor or entity folder — a board button appears automatically in the explorer tree, or right-click the entity node → **Add Kanban Board**. The schema is GitHub-Projects-shaped (`fields[]` + `items[]`; the `status` field drives columns), with stable integer item IDs for unambiguous references. Opening a `kanban.yaml`/`*.kanban.yaml` file shows the interactive webview renderer by default; an **Open as Text** editor-title-bar button switches to the raw YAML. The webview supports full-text filtering across all fields, and truncates long notes (30 chars + hover tooltip for the full text). Four new LM tools: `jarvis_createKanbanBoard` creates the YAML file in the target entity's folder; `jarvis_verifyKanbanSchema` validates it against `schemas/kanban.schema.json` and returns structured `errors[]`/`warnings[]`; `jarvis_openKanbanBoard` opens the webview renderer; `jarvis_updateKanbanItem` updates an existing item by its stable ID, live-refreshing any open board webview. Both **Jarvis: Open Kanban Board** and **Jarvis: Create Kanban Board** are available in the Command Palette.
  *(US_KAN_*; REQ_KAN_*; SPEC_KAN_*)*

---

## v0.23.0 — Prompt Injection Tool + Actor Identity Recovery

*2026-07-24*

### Features

- **prompt-injection-tool** (GH #43): New `jarvis_injectPrompt` LM tool and `jarvis.injectPrompt` Command Palette command that inject arbitrary text or slash-commands (e.g. `/compact`) into a named actor/project/event session, spawning the session automatically if it does not yet exist. This enables agents and heartbeat jobs to programmatically trigger slash-commands such as `/compact` — which cannot travel through the message queue, since queued text is read by the agent rather than executed. The canonical use-case is compacting all actor sessions after a completed CR: loop over `jarvis_listActors` and call `jarvis_injectPrompt(actor, "/compact")` per actor. The underlying session-targeted injection mechanism is consolidated from three duplicated call sites (session-start init prompt, message notification, auto-delivery) into a single `injectPrompt` primitive; external behavior is unchanged.
  *(US_INJ_INJECT; REQ_INJ_PRIMITIVE; REQ_INJ_TOOL; REQ_INJ_COMMAND; SPEC_INJ_INJECT; SPEC_INJ_TOOL; SPEC_INJ_COMMAND)*

- **jarvis-whoami** (GH #44): New zero-parameter `jarvis_whoAmI` LM tool that returns `{ name, contextPath }` for the calling actor's session — or an error if the session is not a registered actor. Designed for identity recovery after `/compact`, which can cause an actor to lose its name and `context.md` path from working memory. The kernel instructions now direct actors to call this tool as the first recovery step.
  *(SPEC_ACT_WHOAMI)*

### Also archived in this release (documented in v0.22.0)

- **heartbeat-step-output-vars** (GH #42) — see v0.22.0 release notes.
- **heartbeat-destination-actoryaml** (GH #41) — see v0.22.0 release notes.

---

## v0.22.0 — Heartbeat Output Vars + Actor Destination Fix

*2026-07-23*

### Features

- **heartbeat-step-output-vars** (GH #42): Heartbeat job steps can now chain output from one step to the next. Add an optional `outputVar: VAR_NAME` field to any `python` or `powershell` script step or `agent` step — the step's stdout (or agent response text) is captured into that named variable for the rest of the job run. Reference it in any string field of a later step via `${VAR_NAME}`. A well-known variable `LAST_STDERR` is automatically set to the most recent script step's stderr output. Missing/undefined variable references are left as literal text (no hard failure). Variable names are validated at load time; invalid names emit a warning and are ignored.
  *(REQ_AUT_JOBEXEC AC-6/7/8; REQ_AUT_OUTPUT; SPEC_AUT_JOBSCHEMA; SPEC_AUT_EXECUTOR)*

### Fixes

- **heartbeat-destination-actoryaml** (GH #41): Fixes heartbeat `queue` step destination validation on actor-model workspaces. The root cause was that `activateHeartbeat()` in `extension.ts` passed `undefined` instead of the `KindDrivenScanner` instance to the destination validator, silently reducing valid destinations to open chat tabs only. Actor entities (`.jarvis/actors/*/actor.yaml`) were never recognized as valid destinations regardless of the workspace convention. Fixed with a one-line wiring correction. Also removes the confirmed-dead legacy `YamlScanner` class from code and stale references from design specs per user directive.
  *(REQ_AUT_HEARTBEAT_LOAD_VALIDATION; SPEC_AUT_HEARTBEAT_LOAD_VALIDATION)*

---

## v0.21.0 — Jarvis Syspilot Module + Notification Improvements

*2026-07-22*

### Features

- **jarvis-syspilot** (GH #39): New optional add-on `enthali.jarvis-syspilot` that manages the syspilot install/update lifecycle. On VS Code startup it compares the local `.github/agents/syspilot.setup.agent.md` Frontmatter version against the upstream release tag. If a newer version is available, the **Syspilot Setup Engineer** actor (auto-created if missing) receives a notification message with three options — install, suspend (N days), or skip this version. Two new LM tools (`jarvis_delaySyspilotUpdate` / `jarvis_SyspilotSkipThisVersion`) and the `jarvis.syspilotUpdate` command are available for actor-guided management. State is persisted to `.jarvis/syspilot-state.json`. The `jarvis.syspilot.releaseTag` setting controls which upstream ref is tracked (default: `main`).
  *(US_SPL_LIFECYCLE; REQ_SPL_*; SPEC_SPL_*)*

- **msg-notify-sender-id** (GH #40): Message notification stubs now include the sender's identity via a new `${sender}` placeholder — comma-separated and de-duplicated across the pending batch. Works for both manual delivery (Play button) and auto-delivery. Non-actor sources (heartbeat jobs, system commands) show their source label. Backward compatible: custom templates that omit `${sender}` continue to render correctly.
  *(US_MSG_NOTIFICATION_TEMPLATE; REQ_MSG_NOTIFICATION_TEMPLATE; SPEC_MSG_SENDCOMMAND; SPEC_MSG_AUTODELIVER_POLL)*

### Fixes

- **msg-notify-default-text-fix**: The built-in notification default text was never updated to include the sender line introduced in GH #40 (the `${sender}` substitution was wired but the template strings in `packages/core/package.json` and two fallback locations in `extension.ts` were left unchanged). Also corrects the canonical tool reference in the default text from the deprecated `jarvis_readMessage` to `jarvis_receiveMessage` (previously left unresolved from v0.16.0's `message-api-rename` CR, REQ_MSG_NOTIFICATION_TEMPLATE AC-7).
  *(REQ_MSG_NOTIFICATION_TEMPLATE)*

- **dev-launchconfig-syspilot**: Adds the missing Extension Host launch configuration and compile task for `packages/syspilot` so the module can be developed and manually tested. Also adds `SPEC_MOD_SPL_PKG` to the module registry and links `SPEC_DEV_LAUNCHCONFIG` to the module specs, establishing structural traceability so future impact scans flag the dev configuration when new modules are added.
  *(SPEC_MOD_SPL_PKG; SPEC_DEV_LAUNCHCONFIG)*

### Infrastructure

- **syspilot-release-readiness**: Wires `packages/syspilot` into the CI release pipeline (packaging + marketplace publish steps) and the self-update VSIX mapping so the new module is reachable by users on all update paths. Deprecates `jarvis-suite` (the "install everything" extension pack is retired as Jarvis now spans distinct audiences). Establishes a new **Add-on Onboarding Checklist** (`SPEC_MOD_ADDON_ONBOARDING`) to structurally prevent the class of "new module not wired everywhere" gaps that have recurred across releases.
  *(SPEC_REL_COREGH; SPEC_REL_UPDATENOTIFY; SPEC_MOD_SUITE deprecated; SPEC_MOD_ADDON_ONBOARDING)*

---

## v0.20.2 — Remove Auto-Delivery Focus Gate

*2026-07-19*

### Changes

- **remove-autodelivery-focus-gate** (GH #38): Removes the focus gate from message auto-delivery. Previously, auto-delivery was silently suppressed when the target session's chat tab had UI focus — this caused delivery deadlocks in parallel-pipeline scenarios where multiple actors ran concurrently (only one can be "last active", so the focused one would never receive its messages). The focus gate is now gone; messages are delivered unconditionally on the poll tick regardless of tab focus. The per-session enable/disable toggle (`jarvis.enableAutoDelivery` / `jarvis.disableAutoDelivery`) is unchanged as an explicit opt-out mechanism.
  *(REQ_MSG_AUTODELIVER_POLL; US_MSG_AUTODELIVERY_OPTOUT deprecated)*

---

## v0.20.1 — TouchStore Race Fix + Pagination

*2026-07-19*

### Fixes

- **touched-files-write-race** (GH #35): Fixes a data-loss race in the Recently Touched Files store. Under concurrent tool calls (multiple `PostToolUse` events firing simultaneously for the same entity), touched-file entries were silently dropped — whichever async write completed last would overwrite the others' mutations. Fixed by switching `TouchStore` I/O to synchronous `fs.readFileSync`/`writeFileSync` so each read-mutate-write cycle is an uninterruptible event-loop turn. No change to the feature's observed behavior beyond correctness.
  *(SPEC_ENT_TOUCHEDFILES AC-6a)*

- **flow-message-pagination** (GH #36): Message Flow Diagram initial load and load-more increment reduced from 500 to 30 entries. The default cap and the "+500" button are now "+30", keeping the diagram responsive in large workspaces. The time-lens default window and lens-handle behavior are otherwise unchanged.
  *(REQ_FLOW_DATASOURCE; REQ_FLOW_LOADMORE; REQ_FLOW_TIMELENS)*

---

## v0.20.0 — Recently Touched Files

*2026-07-17*

### Features

- **actor-touched-files** (GH #18): Each Actor/Project/Event node now shows a **Recently Touched Files** subtree listing files the AI read or wrote during that entity's session. Touch events are captured by the Hook Engine on `PostToolUse` (any write tool touch is recorded regardless of success/failure). Files render as a workspace-root-relative hierarchy with last-read/last-edited tooltips. Click a `.md` file to open it as rendered Markdown Preview; all other files open in VS Code preview mode. Context menu: Copy Path, Copy Full Path, Reveal in Explorer, and an inline trash icon to remove an entry. Persisted in `.jarvis/state/touched-files/<kind>-<name>.json` and survives VS Code reload. Storage key correctly distinguishes Actor entities from Session entities even though the underlying scanner kind is shared.
  *(US_ENT_TOUCHEDFILES; REQ_ENT_TOUCHEDFILES; SPEC_ENT_TOUCHEDFILES)*

---

## v0.19.0 — Message Log Viewer + Actor Activity Indicator

*2026-07-17*

### Features

- **message-log-viewer** (GH #31): Adds a scrollable `WebviewPanel` to jarvis-flow (`packages/flow`) that displays all messages from `message-log.json` as a list (newest first) with sender, recipient, date/time, and word-wrapped content. A **Requeue** button on each entry re-delivers the original message to its recipient (no new audit-log entry is written). Auto-refresh is scroll-position-driven: the list polls every 5 s when at the top and freezes when scrolled down; a "Jump to Top" button restores auto-refresh. Opened via command `jarvis.openMessageLog` and an icon button in the jarvis-flow `view/title` contribution point.
  *(US_FLOW_LOGVIEWER; REQ_FLOW_LOGVIEWER; REQ_FLOW_REQUEUE; SPEC_FLOW_LOGVIEWER; SPEC_FLOW_REQUEUE)*

- **actor-activity-indicator** (GH #28): Adds a two-state (Active / Inactive) activity indicator to every entity node (Actor, Project, Event) in the Jarvis Entities tree, driven by the Hook Engine. A green `circle-filled` ThemeIcon marks the node whose session is currently processing; all idle nodes revert to their normal icon (no indicator asserted). Updates in real time — any hook event sets the entity Active; a `Stop` event returns it to Inactive. Also fixes a prerequisite bug in `hookIntake.ts` where `session_id` was extracted as camelCase `parsed.sessionId` instead of the actual snake_case payload field `parsed.session_id`, causing `event.sessionId` to always be `undefined`.
  *(US_HOOK_ACTIVITY; REQ_HOOK_ACTIVITY; REQ_HOOK_INTAKE; SPEC_HOOK_ACTIVITY; SPEC_HOOK_INTAKE)*

### Infrastructure

- **release.yml fix**: Removed invalid `update_existing` input from the GitHub Actions release workflow (no CD — direct infrastructure fix).

---

## v0.18.0 — Recursive Entity File Tree + Dynamic Tree Title

*2026-07-16*

### Features

- **actor-owned-files-tree** (GH #15): Replaces the fixed 3-file MVP (context.md/YAML/agent file) under each entity node with a two-category subtree — **Agent** (conditional: single node for the resolved agent file, only when the entity has one configured) and **Files** (always: recursive listing of all files in the entity's own folder, alphabetical, hidden files included, subfolders expandable). `.md` files (including `*.agent.md`) open as rendered Markdown Preview; all other files open in VS Code preview mode. Right-click Copy Path/Copy Full Path is available on all file and folder children. Provider-local node types intentionally kept out of the shared `TreeNode` union in `yamlScanner.ts`, avoiding the v0.15.1 `collectLeaves()` regression class.
  *(US_ENT_ENTITY_FILES_TREE; REQ_ENT_ENTITY_FILE_CHILDREN; SPEC_ENT_ENTITY_FILE_CHILDREN)*

- **dynamic-tree-title**: The Jarvis Entities tree view now shows the first workspace folder's name in its title (e.g. "my-repo Entities") instead of the static "Jarvis Entities", making it immediately clear which project's entities are displayed in multi-project environments. Falls back to "Jarvis Entities" when no workspace folder is available.

---

## v0.17.3 — jarvis-flow Self-Update Fix

*2026-07-15*

### Fixes

- **flow-updater-fix** (GH #30): Fixes a silent omission in the "Download & Install" self-update flow where `enthali.jarvis-flow` was missing from the extension-ID → VSIX-filename mapping in `updateCheck.ts`. Users who clicked "Download & Install" after an update notification had jarvis-core/pim/mcp/recorder updated but jarvis-flow silently skipped. Also adds the missing `jarvis-flow` row to `SPEC_REL_UPDATENOTIFY`'s VSIX mapping table.

---

## v0.17.2 — Entity File Children Regression Fix + Bold Category Labels

*2026-07-14*

### Fixes

- **unified-entity-tree regression**: Restores context.md/session-yaml/agent-file children under entity nodes in the Jarvis Entities tree — these file children were silently lost in the v0.17.0 unified-entity-tree refactor due to `getChildren` not correctly passing through async results for leaf nodes. No CD (Infrastructure Changes — direct spec-adjacent fix, user-approved).
- **bold category node labels** (GH #29): Category headers (Actors/Projects/Events) in the unified tree now render in bold via Unicode Mathematical Sans-Serif Bold character substitution (`REQ_EXP_UNIFIEDTREE` AC-13, `SPEC_EXP_UNIFIEDTREE` amended). No CD (Infrastructure Changes — user-approved direct fix).

---

## v0.17.1 — Agent Mode Persistence After Window Reload

*2026-07-14*

### Fixes

- **agent-mode-persistence**: Fixes GitHub Issue #25 — GitHub Copilot Chat could silently lose the selected Agent Mode for an already-open chat session/tab, most reliably after a VS Code window reload. Since most agents are addressed via the async messaging system (`jarvis_sendMessage`/`jarvis_receiveMessage`), a chat tab that silently lost Agent Mode could respond as a generic assistant instead of running its intended workflow, with no obvious signal anything was wrong. Adds a defensive patch that re-applies the agent's mode via VS Code's undocumented per-mode command (`workbench.action.chat.open<ModeName>`), working around the upstream limitation tracked at microsoft/vscode#317276. User live-tested and confirmed.

---

## v0.17.0 — Consequent Actor Renaming (Phases 1–5) + Pre-Release Polish

*2026-07-14*

Ships the full "Consequent Actor Renaming" initiative end-to-end — the "Session" entity kind (already renamed at the spec level in v0.15.0's `entity-taxonomy-rename`) is now also renamed throughout the UI, code, storage convention, and tool API to **Actor**.

### Breaking Changes

- **actor-tool-rename** (Phase 5, final): Renames the LM/MCP tools `jarvis_createSession` → `jarvis_createActor` and `jarvis_listSessions` → `jarvis_listActors`. Hard cutover — the old tool names are **removed entirely**, no deprecated stubs or aliases (light/occasional usage made a soft-deprecation cycle unnecessary, unlike the earlier `sendToSession`/`readMessage` rename). `jarvis_sendToSession` (already hard-deprecated) and `jarvis_listChatSessions` (a distinct, genuine VS Code concept) are unaffected.

### Features

- **actor-terminology-rename** (Phase 1): Renames all user-facing UI labels, command titles, and remaining spec/skill prose from "Session" to "Actor" for the entity kind — genuine VS Code "chat session" terminology is unaffected.
- **actor-internal-identifiers-rename** (Phase 1b): Renames the remaining internal code identifiers (tree view ID, `jarvis.newSession` command ID, TypeScript class/type names) to their Actor equivalents. Includes a bundled fix to the shared `jarvis.openAgentSession` command title, which Phase 1 had incorrectly relabeled for its Project/Event menu entries too.
- **actor-dualpath-scanner** (Phase 2): Introduces the new on-disk naming convention (`.jarvis/actors/*/actor.yaml`) alongside the existing one (`.jarvis/sessions/*/session.yaml`); the scanner reads and merges both. Old-named actors remain fully supported indefinitely — no forced migration, no end date.
- **unified-entity-tree** (Phase 3): Collapses the three separate Actors/Projects/Events Explorer trees into one unified "Jarvis Entities" tree, with category sub-groups shown only when more than one entity kind is present, plus a cross-category live-filter search.
- **actor-migration-command** (Phase 4): Adds an opt-in, Command Palette-only "Jarvis: Migrate Session to Actor" command to migrate one old-convention actor at a time to the new convention; sends a fire-and-forget notification to the migrated actor's inbox afterward.
- **project-actor-click-placement-fix**: Fixes first-open (not just repeat-open) chat sessions to reliably land at the Main editor column across all three entity kinds, closing a gap previously accepted as a VS Code API limitation in `editor-group-placement` (v0.15.0).

### Fixes

- **entity-category-icon-order**: Aligns the inline icon order on category nodes in the unified tree — Filter, then New — consistently for both Projects and Events.

### Infrastructure

- **eslint-flat-config**: Adds the previously-missing `eslint.config.js` (ESLint 9 flat config), unblocking the release validation lint gate. Pre-existing `no-unused-vars`/`no-explicit-any` violations are demoted to warnings pending a follow-up cleanup pass.

---

## v0.16.0 — Message Flow Diagram, Canonical Message API, Time Lens

*2026-07-03*

### Features

- **message-flow-diagram**: Adds a new package (`jarvis-flow`, "Jarvis Message Flow") with an interactive D3 chord-diagram visualization of inter-agent message traffic, sourced from `.jarvis/message-log.json`. Ships as a VS Code Webview Panel, opened via an icon button on the Messages tree-view title bar. Nodes are sessions/actors, edges are directional message counts, with a "Fog of Time" age-based opacity fade and hover tooltips (message count, time range, sample text). Refreshes via a 5s poll of the log file. Clicking an actor node opens that actor's chat at Main; the diagram itself occupies the shared "Content Tab" (column 2) alongside entity docs.

- **flow-time-lens**: Replaces the Fog-of-Time single fade slider in the Message Flow Diagram with a two-handle message-index range lens (start/end, indexed by message rank from the newest loaded message). The start handle live-tracks the newest message at rank 1 and anchors-by-identity elsewhere; the end handle always anchors-by-identity. Adds a "+500" cap-expansion button to load further history, a drag tooltip showing the message timestamp, and lowers the minimum opacity floor from 15% to 5%.

### Breaking Changes

- **message-api-rename**: Introduces canonical `jarvis_sendMessage`/`jarvis_receiveMessage` tools (LM + MCP), replacing `jarvis_sendToSession`/`jarvis_readMessage`. The old tool names remain registered (for discoverability) but are now **hard-deprecated** — every invocation throws `"This tool is deprecated and no longer functional. Use jarvis_sendMessage/jarvis_receiveMessage instead."` with no fallback behavior. Full removal of the old registrations is tracked separately (GitHub Issue #13, earliest 2026-09-30). The new `jarvis_sendMessage` also requires `senderSession` (no more silent fallback to the active editor tab, which produced incorrect sender attribution, e.g. after Focus-Snapshot/Restore) — validated against the same session list used for `destination`. All `.github/agents/*.agent.md` files and the `syspilot.orchestration-jarvis` skill were updated to pass `senderSession` explicitly.
  *(Supersedes the standalone `sendtosession-required-sender` CR, folded into this one per PM decision — "better now and hard than later and soft".)*

### Infrastructure

- Added missing package READMEs for `pim`, `recorder`, and `flow`.
- `release.yml` now packages and publishes `flow` and `suite` alongside the existing packages.

---

## v0.15.2 — Entity Context Menu, Log-Level Cleanup, UI Conveniences & venv Autodetect

*2026-07-03*

### Features

- **entity-tree-context-menu**: Removes the 2 inline icon buttons (`jarvis.openContext`, `jarvis.openYamlFile`) on Project/Event/Actor root tree nodes — redundant since `entity-files-tree` already exposes these as file children. Adds a right-click context menu (Open / Copy Path / Copy Full Path) on both file-children nodes and entity root nodes, giving quick access to absolute filesystem paths.
  *(US_ENT_ENTITYPARITY; US_ENT_ENTITY_FILES_TREE; US_ENT_OPENCONTEXT)*

- **ui-improvements**: Five additive tree-view conveniences — copy category name from grouping nodes; "Copy File Name" entry on file-child nodes; `context.md` now opens in VS Code's rendered Markdown preview instead of raw text; "Collapse All" title-bar button on all 6 Jarvis tree views; clicking a session/actor group node's label in the Messages tree now opens that actor's chat at Main.

### Fixes

- **heartbeat-venv-autodetect**: Fixes GitHub Issue #20 — Python heartbeat steps now auto-detect a workspace virtual environment (`.venv`/`venv`) before falling back to bare `python` on PATH, fixing silent failures caused by the system interpreter lacking project dependencies. Failure notifications now include a stderr tail so the real error (e.g. `ModuleNotFoundError`) is visible without opening the debug-level output channel.
  *(US_AUT_HEARTBEAT)*

### Infrastructure

- **hook-log-level-reduction**: Hook event logging at the default `info` level is reduced to event-name-only (`[Hook] PreToolUse`); the full JSON payload moves to `trace` level, only visible when trace logging is explicitly enabled. Pure log-verbosity change, no functional impact.
  *(REQ_HOOK_LOG; SPEC_HOOK_LOG)*

- **repo hygiene**: Stopped tracking workspace-runtime/scratch files (`.jarvis/messages.json`, `.jarvis/heartbeat.yaml`, `testdata/.jarvis/{messages.json,autodelivery.json,heartbeat.yaml}`) — `.gitignore` + `git rm --cached` only, not a functional change.

---

## v0.15.1 — collectLeaves() TreeNode Exhaustiveness Hotfix

*2026-07-02*

### Fixes

- **pim-treenode-filenode-fix**: Fixes an urgent full-package-suite build break where `collectLeaves()` in `packages/pim/src/extension.ts` failed to compile because `TreeNode` (`packages/core`) gained a third union variant, `FileNode`, when `entity-files-tree` (v0.15.0) added file-tree-children support. `collectLeaves()` now exhaustively handles all 3 `TreeNode` variants (leaf/folder/file) — a pure type-narrowing correctness fix, no behavior change. Also adds the missing `SPEC_ENT_ENTITY_FILE_CHILDREN` ↔ `SPEC_PRJ_LISTPROJECTS` spec cross-link so this class of gap surfaces during future impact analysis instead of recurring.
  *(SPEC_ENT_ENTITY_FILE_CHILDREN; SPEC_PRJ_LISTPROJECTS)*

---

## v0.15.0 — Editor Placement, Entity File Tree, Taxonomy & Context Cleanup

*2026-07-02*

### Features

- **editor-group-placement**: Introduces a three-target editor-group placement model (Main / Docs / Secondary) with no new state — targets are derived at runtime from the current editor layout. Clicking an Actor in the tree always opens at Main (closing and reopening if the tab is open elsewhere); `context.md`/YAML/agent-file opens land at Docs; deliveries to not-yet-open sessions land at the last existing column (Secondary). Adds a Focus-Snapshot/Restore mechanism around system-initiated (Auto-Delivery) deliveries so the user's focus is automatically restored afterward, and an opt-out for Auto-Delivery on sessions actively being used. The manual Play-button (`jarvis.sendMessages`) entry point is also routed to Main, closing a gap found during joint manual testing where it had no assigned placement target.
  *(REQ_MSG_EDITORPLACEMENT; REQ_MSG_SEND; SPEC_MSG_SENDCOMMAND; REQ_UAT_CHATEDITORREUSE)*

- **entity-files-tree**: Session, Project, and Event tree nodes are now expandable, showing their 3 core files (`context.md`, YAML config, agent file if configured) as clickable children with tooltips showing the full file path. Purely additive — existing inline tool-icon shortcuts are unchanged.
  *(US_EXP_ENTITY_FILES_TREE; US_EXP_SIDEBAR; US_SES_SESSIONS; US_SES_TREECLICK; US_EXP_ENTITYPARITY)*

### Cleanup

- **entity-open-context-cleanup**: Unifies `jarvis.openContext` as the single command for opening `context.md` across Project, Event, and Actor entity kinds, retiring the dead, unreachable `jarvis.openSessionContext` command (and its stale `REQ_ACT_TREECLICK` description). Standardizes on the `$(notebook)` icon and `preview: false` across all 3 kinds; discovery-only behavior (no auto-create) is kept uniform.
  *(REQ_ACT_TREECLICK; REQ_ENT_OPENCONTEXT; REQ_ACT_OPENCONTEXT; REQ_ACT_CONTEXTMENU)*

- **entity-taxonomy-rename**: Spec-only cleanup establishing a consistent entity taxonomy — the "Session" kind is renamed to **Actor** (Hewitt actor model: mailbox=queue, state=context.md, heartbeat=activator+supervisor), joining Project and Event as the three peer entity kinds under the umbrella concept **Jarvis Entity**. Realigns theme boundaries: generic cross-kind concepts move to a new **ENT** theme, plumbing stays in **ENG**, kind-specific concepts live in **PRJ/EVT/ACT**, and **EXP** narrows to the sidebar UI frame only. Consolidates duplicate specs and fixes several mis-filed items. No code changes — pure specification/documentation.
  *(namingconventions.rst theme table; US_EXP_SIDEBAR and dependents)*

---

## v0.13.3 — WSL2 Username Fallback

*2026-06-27*

### Fixes

- **wsl2-username-fallback**: Fixes WSL2 compatibility where `USERNAME` environment variable is often unset while `USER` is available. Added consistent fallback pattern `process.env.USERNAME ?? process.env.USER ?? 'unknown'` across all username-dependent code paths. Session lookup now correctly resolves Windows user paths in WSL2 environments. When both `USERNAME` and `USER` are unavailable, falls back to `globalStorageUri` path instead of throwing. Closes GitHub Issue #7.
  *(US_MSG_REMOTECOMPAT; REQ_MSG_SESSIONLOOKUP; SPEC_MSG_SESSIONLOOKUP)*

### Infrastructure

- **release-agent-prevalidate**: Adds a pre-release Sphinx validation step to the Release Engineer workflow. Before any version bump or document move, the agent runs `python -m sphinx -b html docs docs/_build/html -W --keep-going`. If the build fails (warnings or errors), the release is aborted immediately. This prevents broken documentation from being released (e.g., malformed tables in RST files).
  *(SYSPILOT_US_NEW_1; SYSPILOT_REQ_NEW_1; SPEC_xxx)*

---

## v0.13.2 — Release Agent Patch + Sphinx Validation

*2026-06-27*

### Infrastructure

- **release-agent-patch**: Patches the Jarvis Release Agent to work correctly with the monorepo
  setup instead of syspilot-specific hardcoded paths. The agent now discovers the current version
  by scanning the `docs/changes/<version>/` directory. Version bumps now cover all 6 `package.json`
  files (root, `packages/core`, `packages/pim`, `packages/recorder`, `packages/mcp`,
  `packages/core-gh`). `npm install` is run after the version bump to regenerate
  `package-lock.json`, fixing the `npm ci` blocker that broke the release pipeline after v0.13.0.

- **release-agent-sphinx-validate**: Adds a pre-release Sphinx validation step to the Jarvis Release
  Agent. The agent now runs `python -m sphinx -b html docs docs/_build/html -W --keep-going`
  before starting the release process. If the build fails (warnings or errors), the agent aborts
  the release and returns the error via RESPOND. This prevents broken documentation from being
  released (as happened in v0.13.1 where malformed tables in RST files caused the Doc-CI to fail
  after the release was already tagged).

---

## v0.13.1 — Release Agent Patch

*2026-06-27*

### Infrastructure

- **release-agent-patch**: Patches the Jarvis Release Agent to work correctly with the monorepo
  setup. Removes syspilot-specific hardcoded paths; the agent now discovers the current version
  by scanning the `docs/changes/<version>/` directory. Version bumps now cover all 6 `package.json`
  files (root, `packages/core`, `packages/pim`, `packages/recorder`, `packages/mcp`,
  `packages/core-gh`). `npm install` is run after the version bump to regenerate
  `package-lock.json`, fixing the `npm ci` blocker that broke the release pipeline after v0.13.0.

---

## v0.13.0 — Legacy Retirement Shim + Icon Alignment

*2026-06-26*

### Migration

- **retire-jarvis-legacy**: Final release of the legacy `enthali.jarvis` extension (formerly
  distributed via GitHub Releases as the original Jarvis). This release converts the legacy
  extension into a migration-only shim: on startup, if `enthali.jarvis-core` is already installed,
  the shim immediately uninstalls itself and surfaces no duplicate views, heartbeat, or message
  processing (preventing concurrent operation on shared `.jarvis` project data). If
  `enthali.jarvis-core` is not installed, the shim offers a direct Marketplace install; if the
  Marketplace is unreachable (corporate environments), it offers a GitHub Releases `.vsix` fallback.
  If both channels fail, the shim stays active, shows a manual-install link, and retries on next
  startup — no dead-end state. Migration is automatic (notify-then-proceed). This is the final
  `enthali.jarvis` release; no further legacy releases follow.
  *(US_REL_RETIRELEGACY; REQ_REL_RETIRELEGACY; SPEC_REL_RETIRELEGACY)*

### UX

- **icon-alignment**: Aligns the VS Code activity bar icon with the marketplace "J" icon.
  Previously the activity bar showed a generic circle/play SVG while the marketplace displayed
  the serif-J monogram. A single-source `resources/jarvis.svg` (monochromatic, `currentColor`)
  now serves as the canonical icon. A `scripts/generate-icons.mjs` generation script regenerates
  all five package `resources/jarvis-128.png` files (128×128) from that SVG. All `package.json`
  files reference the icon field. Consistent branding across both surfaces.
  *(US_REL_PKGCONTRACT; REQ_REL_ICONALIGN; SPEC_REL_ICONALIGN)*

---

## v0.12.0 — Selective Self-Updater + Add-on Marketplace Icons

*2026-06-24*

### Features

- **selective-updater**: Replaces the "first `.vsix` wins" auto-updater with an extension-aware
  selective installer. The updater now detects which `enthali.jarvis*` extensions the user has
  installed, maps each to its expected VSIX filename in the GitHub Release, and downloads and
  installs only the matching assets. A single *Reload Now* prompt is offered after all matched
  VSIXs are installed. Fixes the regression where `enthali.jarvis-core` users received the
  legacy `jarvis-*.vsix` instead of `jarvis-core-*.vsix` from the auto-updater.
  *(US_REL_SELFUPDATE AC-6/AC-7; REQ_REL_UPDATEINSTALL rewritten)*

### UX

- **addon-icons**: Adds marketplace icons for the Jarvis PIM, Recorder, and MCP add-on
  extensions. Each add-on now carries the `jarvis-128.png` icon and an `icon` field in its
  `package.json`, replacing the generic grey placeholder on the VS Code Marketplace. Closes
  the spec gap by adding AC-8 to `SPEC_REL_PKGCONTRACT` and `REQ_REL_PKGCONTRACT`.

### Spec

- **lockfile-sync-ac**: Adds AC-7 to `REQ_REL_PKGCONTRACT` and `SPEC_REL_PKGCONTRACT`
  requiring that the root `package-lock.json` is updated whenever any workspace package
  dependency changes, and that `npm ci` passes locally before any release tag is pushed.
  Makes lock-file hygiene an enforceable pre-release gate.

## v0.11.2 — Lockfile Sync Acceptance Criterion

*2026-06-24*

### Spec

- **lockfile-sync-ac**: Closes the spec gap exposed by the v0.11.1 CI failure. Adds AC-7
  to `REQ_REL_PKGCONTRACT` and `SPEC_REL_PKGCONTRACT` requiring that the root
  `package-lock.json` is updated (via `npm install` at the workspace root) whenever any
  workspace package dependency changes, and that `npm ci` is verified to pass locally before
  any release tag is pushed. This makes lock-file hygiene an enforceable pre-release gate,
  not a manual convention.

## v0.11.1 — Extension Package Contract + CI Fix

*2026-06-24*

### Fixes

- **extension-pkg-contract**: Fixes the broken v0.11.0 CI caused by missing `build.js` scripts
  in the `jarvis-pim`, `jarvis-recorder`, and `jarvis-mcp` add-on packages. Each add-on now
  has an esbuild `build.js` that satisfies the new `SPEC_REL_PKGCONTRACT` spec element.
  `vsce package --no-dependencies` succeeds for all add-ons and the CI release pipeline
  completes end-to-end without error.

### Spec

- **extension-pkg-contract**: Introduces `SPEC_REL_PKGCONTRACT` — a reusable specification
  element that defines the mandatory structural prerequisites for every publishable Jarvis
  extension package: an esbuild `build.js`, a `.vscodeignore`, a `vscode:prepublish` script
  invoking compile + bundle, and the required VS Code Marketplace `package.json` fields.
  All per-package specs (`SPEC_MOD_CORE_PKG`, `SPEC_MOD_PIM_PKG`, `SPEC_MOD_REC_PKG`,
  `SPEC_MOD_MCP_PKG`) link to this contract. Future packages are spec-compliant from day one.

- **extension-rename** *(retroactive archive)*: The `extension-rename` change document was
  not removed from the `docs/changes/` root after the v0.11.0 back-merge. It is archived
  here as a housekeeping action; no functional change.

## v0.11.0 — Dual-VSIX CI + Marketplace Identity

*2026-06-24*

### New Features

- **extension-rename**: `enthali.jarvis-core` is now the official VS Code Marketplace identity
  for the Jarvis core extension. This is the first release where `jarvis-core` and all
  add-ons (`jarvis-pim`, `jarvis-recorder`, `jarvis-mcp`) are published to the marketplace
  via CI automatically on every release tag push. The CI release workflow is split:
  `enthali.jarvis` (core-gh) vsix → GitHub Releases only; `enthali.jarvis-core` + add-ons →
  `vsce publish` to marketplace. The add-on packages update their `extensionDependencies`
  to reference `enthali.jarvis-core` so that marketplace users get the correct dependency
  resolved automatically. Existing users of `enthali.jarvis` via GitHub Releases and the
  auto-update mechanism are unaffected.

## v0.10.0 — VS Code Marketplace Publishing

*2026-06-23*

### New Features

- **marketplace-publish / extension-rename**: `enthali.jarvis-core` is now published to the VS Code
  Marketplace. Users can find and install Jarvis directly from the Extensions
  view without visiting GitHub or downloading a `.vsix` manually. The extension
  page shows a description, icon, keywords, and a link to the repository.
  The CI release workflow now runs `vsce publish` automatically after each
  release tag is pushed — every future release reaches the marketplace without
  manual intervention. The existing GitHub Releases auto-update path (`enthali.jarvis`)
  is unchanged.

## v0.9.0 — CI Fix + WSL2 Session Lookup

*2026-06-23*

### Improvements

- **ci-core-bundle**: Fixes the broken CI pipeline introduced by v0.8.0
  modularization. `packages/core` is now bundled with esbuild, inlining all
  third-party runtime dependencies (`cron-parser`, `js-yaml`, `sql.js`).
  Packaging uses `vsce package --no-dependencies`, eliminating the
  `../../node_modules/…` path errors from npm-workspaces hoisting. The
  resulting vsix is ~425 KB.

- **wsl2-session-lookup**: `lookupSessionUUID` now correctly resolves the
  session database in WSL2 remote environments. When running in WSL2, the
  extension detects the remote via `/proc/version` and maps the Windows host
  path through `/mnt/c/Users/<USERNAME>/AppData/Roaming/Code/User/` instead
  of the unreachable Linux `globalStorageUri` path. Prevents duplicate sessions
  on `sendToSession` calls from WSL2.

## v0.8.0 — Modular Install

*2026-06-22*

Jarvis is now delivered as a lean core extension with optional add-ons. Install
only what you need — the core (`enthali.jarvis`) ships sessions, messaging,
reminders, and heartbeat with zero PIM or recorder surface. PIM and the
meeting-minutes recorder are independent add-ons. Existing users keep all data
and workflows with no manual migration.

### New Features

- **modular-install**: Jarvis ships as 4 independent VS Code extensions:
  `enthali.jarvis` (core), `enthali.jarvis-pim` (email/tasks/calendar),
  `enthali.jarvis-recorder` (meeting minutes), and `enthali.jarvis-mcp` (MCP
  server). Each extension contributes only its own views, settings, commands,
  and tools. The core alone provides a fully functional session/messaging/
  heartbeat workspace with zero PIM or recorder clutter. A convenience
  `enthali.jarvis-suite` extension pack installs all four.

### Improvements

- **listprojects-shape-parity**: `jarvis_listProjects` now returns `summary`
  and `agent` alongside `name` and `folder`, giving all three entity list
  tools a consistent output shape. Closes F-18 from the v0.7.0 backlog.
  Change is additive/backward-compatible.

- **initprompt-extract-overflow**: Default agent-session initialization prompt
  extended with a sixth discipline bullet — when a topic grows past ~5 bullets
  in `context.md`, the agent moves it to a dedicated file and leaves a one-line
  summary with a relative link. Provides a sanctioned path for knowledge that
  deserves to persist but is too large for a single bullet.

- **remove-open-recording-icon**: Dead `jarvis.openRecording` tree-item icon
  and its `+recording` contextValue suffix removed from project, event, and
  session tree items. The icon suggested a per-entity recording artifact that
  does not exist; its removal reduces visual clutter. Recording start/stop
  inline icons and the active-recording highlight are unchanged.

---

## v0.7.0 — Entity Parity (BREAKING)

*2026-06-03*

YAML is the source of truth; the chat session is an ephemeral view. This
release delivers full feature parity across the three YAML-backed entity
types (Sessions, Projects, Events), a breaking tool-surface swap, KISS
folder-naming, schema strictness, uniform UX, and a shared destination
validator.

### Breaking Changes

- **tool-surface-swap**: `jarvis_listSessions` now returns **YAML-entity
  objects** (was: chat-tab title strings). The old string-list behaviour is
  now exposed as `jarvis_listChatSessions`. Agents that relied on
  `jarvis_listSessions` returning plain title strings must be updated to call
  `jarvis_listChatSessions` instead.

### New Features

- **jarvis_listEvents**: New MCP tool returning the list of YAML-backed event
  entities, analogous to `jarvis_listSessions` for sessions.

- **jarvis_createProject / jarvis_createEvent**: New MCP tools for creating
  projects and events programmatically, analogous to `jarvis_createSession`.
  Folder names are stored verbatim (raw name 1:1, KISS — no kebab/slug
  transformation). `validateInput` enforces the same name rules as sessions.
  Existing kebab-named project/event folders remain readable without
  migration.

- **schema-strictness-option-c**: `agent` is now a required field on project
  and event schemas. `summary` is required on event schemas. Legacy YAML
  files that omit these fields **fail-open** with a warn-log rather than
  crashing — backward compatibility is preserved at runtime.

- **ux-parity**: Tree-click opens the chat in the assigned agent mode for all
  three entity types (Sessions, Projects, Events). Inline action icons (YAML,
  context.md, Recording) are now uniform across all entity tree items. The
  lazy-bind picker has been removed (user decision v11): clicking an unbound
  entity opens the default chat directly without mutating the YAML.

- **unified-openChatForEntity**: A shared `openChatForEntity()` helper
  consolidates the four chat-open call sites (`openAgentSession`, `newProject`,
  `newEvent`, `newSession`), eliminating code duplication.

- **destination-validation-union**: `jarvis_sendToSession` now accepts
  destinations from the union of {YAML-backed entities (Session/Project/Event)}
  ∪ {active VS Code chat-session titles}. Auto-delivery poll opens the chat on
  first inbound message (same path as v0.6.1).

- **shared-destination-validator**: `jarvis_sendToSession` and heartbeat job
  registration (`jarvis_registerJob`) now share a single destination-validation
  function — drift between the two validation paths is eliminated by design.

- **prompt-templates-settings-group**: Session and message prompt-template
  settings are now grouped under a dedicated "Prompt Templates" settings
  group (previously scattered under "Sessions" / "Messages").

- **3-state-agent-scanner**: The agent-mode scanner now operates in three
  states (unset / set / no-agent), making agent-binding semantics explicit and
  preventing the empty-string → undefined coercion that caused a double-prompt
  regression in v0.6.x.

- **context-menu-regex-anchored**: The `view/item/context` menu contribution
  regex is now anchored (`/^jarvis(Project|Event|Session)(\+recording)?$/`)
  to prevent Messages-Tree items from inheriting entity inline icons or
  context-menu entries.

### Known Limitations / Future Work (deferred backlog)

The following items were found during this CR and accepted by PM as
non-blocking for v0.7.0. They will be addressed in follow-up CRs:

- **F-2, F-5, F-10, F-12, F-13, F-14, F-15** — Documentation,
  cosmetic, and scanner-warning gaps. (F-18 closed by v0.7.1.)
- **B-1** — Recording-icon is a dead feature (no underlying implementation).
- **B-2** — Chat-burst race condition (edge case, low frequency).
- **B-7** — UAT: destination-disappeared edge case in auto-delivery.
- **F-17** — Positive finding: agent-validation against available chat-modes
  works correctly; tracked for a follow-up hardening CR.

---

## v0.6.1 — Agent-mode and init-prompt reliability hotfix

*2026-05-23*

Fix: agent-mode and init-prompt now applied reliably on all session-open paths.
Agent picker now uses **default-include opt-out** policy for agent discovery.

### Bug Fixes

- **session-init-prompt-on-autoopen**: Regression in v0.6.0 where auto-delivered
  sessions and tree-click-opened sessions did not pick up the agent-mode bound in
  `session.yaml`. Root cause: `workbench.action.openChat` creates a session using
  the user's currently-active mode; the post-creation `chat.open { mode }` call
  cannot retroactively change a session's mode. Fixed with the **mode-primed
  creation pattern**: the caller primes `workbench.action.chat.open { mode:
  entity.agent }` + 300 ms settle before `openNewChatEditor()`, so the new session
  is born in the bound agent mode. All three call sites patched: `openAgentSession`,
  `sendMessages` (new-session branch), and the auto-delivery poll loop (new-session
  branch). Init-prompt submission unchanged.

- **agent-discovery-default-include**: Agent picker (`pickAgentMode`) previously
  excluded any `*.agent.md` file that did not have `user-invocable: true` explicitly
  set — silently hiding newly created agent files. Policy changed to **default-include
  opt-out**: a file is included unless `user-invocable: false` is explicitly present.
  Orchestration agents (`syspilot.*` with `user-invocable: false`) are unaffected.
  Implemented via `isExplicitlyExcluded()` helper in `src/extension.ts`.

- **agent-identity-unification**: Agent identity is now resolved as
  `name?.trim() || filename-stem`, where `name` comes from the YAML frontmatter of
  the `*.agent.md` file. The picker displays and stores the frontmatter name (e.g.
  `Change Manager`) rather than the filename stem (e.g. `syspilot.cm`) when a
  `name:` key is present. Existing `session.yaml` files that store a filename-stem
  value continue to resolve correctly (backward compatible).

- **session-folder-verbatim-naming**: Session folders are now created with the
  exact name entered by the user — no slug or kebab-case transformation is applied.
  Names containing spaces (e.g. `Change Manager`) produce a folder with a literal
  embedded space. Invalid names (containing path separators, control characters, or
  Windows reserved device names) are rejected via real-time inline validation in the
  name InputBox; the OK button is disabled until a valid name is entered.


---

## v0.6.0 — Agent-aware Sessions

*2026-05-22*

Session–agent binding, heartbeat destination validation, and a spec-debt cleanup round.

### New Features

- **session-agent-binding**: Sessions can now be bound to a specific agent (chat mode) at creation time. An optional agent picker — populated from `.github/agents/*.agent.md` files with `user-invocable: true` in frontmatter — appears in the `jarvis.newSession` UI. The chosen agent is persisted as an optional `agent` field in `session.yaml`. When the session is opened, the chat editor switches directly to that agent mode. `jarvis_createSession` accepts an optional `agent` parameter; unknown agent names produce an error listing available agents. Existing `session.yaml` files without an `agent` field continue to work unchanged. Schema updated with optional `agent` field.

### Bug Fixes / Improvements

- **validate-session-destination**: `jarvis_sendToSession` now validates the destination session name before writing to the queue. Calling it with an unknown session name fails immediately with an error that includes the supplied name and the list of currently valid destination names. Valid destinations behave as before.
- **validate-heartbeat-queue-destination**: Heartbeat `queue` steps are now validated at `heartbeat.yaml` load time and at `jarvis_registerJob` invocation. Invalid destinations surface a visible notification and log warning containing job name, step index, and the invalid value. At fire time the invalid step is skipped (soft skip — remaining steps continue). `jarvis_registerJob` returns an error and refuses to persist a job with an invalid destination.

### Internal / Notes

- **spec-timing-cleanup**: Doc-only. Closed all 9 deferred MECE advisories from `chat-editor-reuse-on-session-open` (6) and `list-session-entities-gating-bug` (3). Sphinx build clean. No source changes.

## v0.5.11 — Sessions stack v1

*2026-05-20*

Sessions as a first-class entity type, reminders, a suite of new LM/MCP tools, and a disciplined agent init-prompt. Includes a **breaking settings reorganisation** — see migration notes below.

### ⚠ Breaking Changes — Settings Migration Required

The `settings-cleanup` change reorganised all Jarvis settings into logical feature groups. The following settings have been **removed or renamed**:

| Old setting | Replacement | Notes |
|---|---|---|
| `jarvis.heartbeatConfigFile` | *(removed)* | Fixed path: `.jarvis/heartbeat.yaml` in workspace root |
| `jarvis.messagesFile` | *(removed)* | Fixed path: `.jarvis/messages.json` in workspace root |
| `jarvis.mcpEnabled` | `jarvis.mcp.enabled` | Consistent dotted-group naming |
| `jarvis.outlookEnabled` | `jarvis.outlook.enabled` | Consistent dotted-group naming |
| `jarvis.projectsFolder` | `jarvis.projects.folder` | Consistent dotted-group naming |
| `jarvis.eventsFolder` | `jarvis.events.folder` | Consistent dotted-group naming |

**Default changes:**
- `jarvis.messages.logging` default flips from `false` → `true` (opt-out, not opt-in).
- `jarvis.projects.enabled` defaults to **off** (was implicitly on via empty path).
- `jarvis.events.enabled` defaults to **off** (was implicitly on via empty path).

**Action required:** Open VS Code Settings (`Ctrl+,`), search for `jarvis`, and verify your configured values. All runtime files now live under `.jarvis/` in the workspace root — add `.jarvis/` to `.gitignore` if desired.

### New Features

- **sessions-feature**: New entity type **Sessions** — a lightweight alternative to Projects for Copilot-agent and dev-session workflows. `session.yaml` schema (`name` + `summary`), `SessionTreeProvider` in the sidebar, `jarvis.sessions.enabled` toggle (default on), fixed path `.jarvis/sessions/`, `jarvis.newSession` command, and full context-menu parity. Sessions are independent of the Projects/Events toggles.
- **reminders**: New Reminders feature. `jarvis_setReminder({ text, session, deliverAt })` schedules a future message delivery via the auto-delivery pipeline. `jarvis_listReminders()` lists open reminders with remaining time. `jarvis_cancelReminder({ id })` cancels before delivery. A dedicated **Reminders** sidebar view shows open reminders. Reminders persist across restarts via `.jarvis/reminders.yaml`.
- **list-jobs-tool**: New LM/MCP tool `jarvis_listJobs()` — returns all registered heartbeat jobs with `name`, `schedule`, `enabled`, and `nextFire` (ISO timestamp or `null` for manual/paused jobs). Registered via the standard `registerDualTool` pattern.
- **agent-prompt-tuning**: Disciplined default init-prompt for new agent sessions: forces `context.md` read on open, restricts entries to Decision/Finding/Next bullets, enforces a 2-week relevance gate, and prohibits raw tool output/transient chatter. Prompt is user-configurable via `jarvis.agentSession.initPromptTemplate` (`${kind}`, `${name}`, `${contextPath}` placeholders). Auto-delivery notification is now English by default and user-configurable via `jarvis.messages.notificationTemplate` (`${count}`, `${destination}` placeholders).
- **create-session-tool**: New LM/MCP tool `jarvis_createSession` — programmatically creates a session folder with `session.yaml` and `context.md`, optionally seeds an initial message, and auto-opens the agent chat. Idempotent: existing sessions are detected and returned as success without overwriting. Gated by `jarvis.sessions.enabled`.
- **session-tree-click-behavior**: Sessions Tree default click now opens the agent-chat editor (not `context.md`). A dedicated inline `$(book)` icon on each session item opens `context.md` directly. Aligns click semantics with primary session purpose.

### Bug Fixes

- **list-session-entities-gating-bug**: `jarvis_listSessionEntities` was registered unconditionally even when `jarvis.sessions.enabled=false`. It is now gated inside the same `if (sessions.enabled)` block as `jarvis_createSession`, consistent with the static-gating ADR.
- **chat-editor-reuse-on-session-open**: Opening a new Jarvis session now always produces a fresh, dedicated chat editor. Previously `vscode-chat-session://local/new` was reused across calls, causing init-prompt and conversation to land in the wrong chat. Fixed by replacing all three call sites with `workbench.action.openChat`.

### Internal / Notes

- **tool-deregistration (rejected)**: Runtime LM tool add/remove is not achievable with the current VS Code API — `dispose()` on a tool registration does not remove it from the Tool Picker. Retained as an ADR. Static gating at activation (with reload) remains the project standard.
- **Pre-existing ESLint issue**: `ESLint couldn't find an eslint.config.(js|mjs|cjs) file` — ESLint v9 vs `.eslintrc.*` config mismatch. Pre-existing, not introduced in this release. Deferred.
- **6 deferred MECE advisories** from `chat-editor-reuse-on-session-open`: minor spec/wording improvements noted during MECE final pass; deferred to a future maintenance CR.

## v0.5.10

*2026-05-18*

Context-file auto-discovery with QuickPick, and heartbeat job pause/resume.

### New Features

- **context-file-discovery**: `jarvis.openContext` now auto-discovers `context.md` one level deep when none exists at the entity root. If multiple matches are found, a QuickPick lets the user choose. Direct hits take precedence (no picker). Hidden folders are ignored.
- **heartbeat-pause-resume**: Heartbeat jobs can be paused and resumed without removing them from `heartbeat.yaml`. Active jobs show a `$(debug-pause)` inline button; paused jobs show `$(debug-continue)` (resume + immediate run). Pause state is persisted as `enabled: false` in YAML and survives restarts. The manual `$(play)` trigger works on both active and paused jobs independently of pause state.

## v0.5.9

*2026-05-07*

Inline context.md button on tree nodes, devcontainer-compatible session lookup, and heartbeat play-button feedback toast.

### New Features

- **open-context**: New `jarvis.openContext` command adds an inline `$(notebook)` button on project and event leaf nodes. Opens `context.md` from the entity's folder directly in the VS Code text editor. Shows an info message when the file does not exist.
- **heartbeat-feedback-toast**: An info toast is shown immediately when the user manually triggers a heartbeat job via the play button, confirming the job has started.

### Fixes

- **devcontainer-session-lookup**: Session lookup now derives the `state.vscdb` path from `globalStorageUri` instead of a hard-coded relative path. Fixes an off-by-one segment error (`../..` instead of `../../..`) that broke session lookup on Windows and in Remote/Devcontainer environments.

## v0.5.8

*2026-05-05*

Hotfix: auto-delivery notification no longer resets agent/mode selection of target sessions.

### Fixes

- **auto-delivery**: Use `workbench.action.chat.open` instead of `openAgent` for notification delivery — preserves session agent mode
- **session-rename**: New sessions created by auto-delivery or manual send are `/rename`d to the destination name for future lookup

## v0.5.7

*2026-05-05*

Stable session opening and initialization.

### New Features

- **stable-session-open**: Three new helpers (`openPinnedResource`, `openNewChatEditor`, `sendPromptToFocusedAgentChat`), `/rename` after session creation, context.md initialization prompt. Replaces fragile `vscode-chat-session://local/new` approach.

## v0.5.6

*2026-05-02*

Optional audit logging for the message queue.

### New Features

- **message-logging**: New setting `jarvis.messages.logging` (boolean, default `false`). When enabled, `appendMessage()` also writes each message to an append-only `message-log.json` file (sibling to `messages.json`). The log is never cleaned up by read or delete operations, providing a persistent audit trail.

## v0.5.5

*2026-05-01*

Direct Delivery mode for message sessions — auto-deliver notifications without manual Play-button clicks.

### New Features

- **auto-delivery**: AutoDeliver-Sessions receive notifications automatically via a 5-second poll loop. New `autodelivery.json` config file (sibling to `messages.json`) stores the list of enabled session names. Messages gain a `notified` flag to prevent duplicate delivery (max 1 message per tick). The Messages tree adds an "Auto Delivery" group (⚡ icon) at root level. Enable/disable via context menu commands (`jarvis.enableAutoDelivery` / `jarvis.disableAutoDelivery`).

## v0.5.0

*2026-04-15*

Outlook Tasks and Categories integration with a generic PIM layer, auto-category creation for new entities, and spec alignment fixes.

### New Features

- **outlook-categories**: Generic PIM category layer (`ICategoryProvider`, `DomainCache<T>`, `CategoryService`, `jarvis_category` LM+MCP tool, Categories sidebar view, `jarvis.pim.showCategories` setting). Outlook COM provider (`OutlookCategoryProvider`) plugs in as the first concrete provider, gated by `jarvis.outlookEnabled`. Architecture decouples generic PIM (theme `PIM`) from Outlook-specific code (theme `OLK`) for future provider extensibility.
- **outlook-tasks**: Outlook Tasks integration inline in the Project/Event tree (`ITaskProvider`, `TaskService`, `DomainCache<Task[]>`, `OutlookTaskProvider`, inline task nodes, `TaskEditorProvider` Custom Editor, `jarvis_task` LM+MCP tool). Tasks linked to projects/events via Outlook `categories` field. Gated by `jarvis.outlookEnabled === true` AND `jarvis.outlook.tasks.enabled === true`. "Uncategorized Tasks" section at top of tree for unlinked tasks.
- **new-entity-category**: When creating a new project or event via `jarvis.newEntity`, an Outlook category is automatically created using the pattern `"Project: <name>"` / `"Event: <name>"`, guarded by `jarvis.outlookEnabled` and `categoryService.hasProviders()`. Errors never block entity creation.

### Fixes & Docs

- **outlook-tasks-spec-fix**: Docs-only alignment of `REQ_PIM_TASKEDITOR` and `SPEC_PIM_TASKEDITOR` with the actual implemented Task Editor UI — auto-save replaces explicit Save button, "Open in Outlook" button removed. `val-outlook-tasks.md` updated accordingly.

## v0.4.0

*2026-04-13*

New user features: grouped settings, feature-toggled sidebar views, context menu actions, chronological event sorting, and a new listProjects tool.

### New Features

- **list-projects**: New `jarvis_listProjects` LM+MCP tool — exposes all scanned projects via `registerDualTool()`, available to both VS Code language models and MCP clients.
- **settings-grp**: Settings reorganized into 6 categories (Projects, Events, Heartbeat, Messages, MCP Server, Updates). Sidebar views for Events, Messages, and Heartbeat are now feature-toggled — hidden when their corresponding setting is empty. `populateDefaultPaths()` writes defaults at activation so Messages and Heartbeat appear automatically.
- **context-actions**: Three context menu actions on project and event nodes — Reveal in Explorer, Reveal in File Explorer, and Open in Terminal. Delegates to VS Code built-in commands.
- **event-sort**: Events are sorted chronologically by `dates.start` instead of alphabetically. Labels show date prefix: `2025-06-24 — Event Name`.

### Fixes

- Zod `.describe()` added to all MCP tool parameter schemas for better client-side documentation.
- MCP client config moved to `testdata/.vscode/mcp.json`.

### Docs & Infra

- Role renaming: Developer → Change Manager, QA-Engineer → Quality Manager.
- QA doc improvements: new REQ/SPEC artifacts (`REQ_DEV_ACTIVATION`, `REQ_DEV_DISPOSAL`, `SPEC_EXP_RESCANBRIDGE`), 21 link hygiene fixes.
- Git workflow updated to develop-based squash-merge strategy.

## v0.3.1

*2026-04-11*

Bugfixes, new heartbeat tools, and documentation corrections.

### New Features

- **heartbeat-job-tools**: Two new LM+MCP tools (`jarvis_registerJob`, `jarvis_unregisterJob`) — exposes the existing heartbeat job registration API via `registerDualTool()`, making it available to both VS Code language models and MCP clients.

### Fixes

- **sender-fix**: `jarvis_sendToSession` now prioritises the explicit `senderSession` parameter over the ambient active-tab label, fixing agent-to-agent sender identification.
- **qa-fix-critical**: Fixed `session` → `destination` field name in REQ_AUT_JOBCONFIG AC-5; updated sidebar section count from 3 to 4 in US_UAT_SAMPLEDATA T-1.
- **qa-doc-cleanup**: Corrected `OutputChannel` → `LogOutputChannel` in 5 SPECs, moved US_EXP_AGENTSESSION to the correct file (`us_exp.rst`), clarified UAT scope overlap in US_UAT_EXPLORER.

## v0.3.0

*2026-04-10*

Six new features: scanner improvements, heartbeat UI and registration API, pull-based message inbox, structured logging, and an embedded MCP server.

### New Features

- **scanner-refresh**: Fix YAML content-change detection (tree refresh now triggers on entity data changes, not just structure), add rescan button to Projects and Events title bars, and sort tree nodes by entity `name` instead of filesystem folder name.
- **heartbeat-view**: Add a 4th tree view "Heartbeat" to the Jarvis sidebar — visualizes all jobs from `heartbeat.yaml` with job name + next execution time, step details, inline play button per job, and view-title actions to run all non-manual jobs and refresh.
- **heartbeat-register**: Job registration API (`registerJob`/`unregisterJob`) for the heartbeat scheduler — extension modules register heartbeat jobs instead of managing their own timers. `jarvis.scanInterval` changes from seconds to minutes (0 = disabled).
- **message-inbox**: Replace push-based message delivery with a pull-based inbox pattern — the Play-Button sends a single notification stub; the target session reads messages one-by-one via the new `jarvis_readMessage` LM Tool.
- **unified-logging**: Replace the heartbeat-only `OutputChannel` with a single shared `LogOutputChannel` ("Jarvis") — structured log levels (trace/debug/info/warn/error) and module tags (`[Heartbeat]`, `[MSG]`, `[Scanner]`, `[Update]`, `[MCP]`).
- **mcp-server**: Embed an MCP (Model Context Protocol) HTTP server — all existing LM Tools (`jarvis_sendToSession`, `jarvis_listSessions`, `jarvis_readMessage`) are also exposed as MCP Tools via HTTP/SSE on localhost. Dual-registration wrapper registers each tool with both `vscode.lm` and MCP simultaneously.

## v0.2.0

*2026-04-10*

Three new features: convention-file scanning model, entity creation commands, and self-update checks.

### New Features

- **proj-folders**: Switch project and event scanners to a folder-convention model — a folder containing `project.yaml` (or `event.yaml`) becomes a leaf node. EventTreeProvider gains empty-branch pruning when the future-only filter hides all events in a grouping folder.
- **new-entity**: Add `Jarvis: New Project` and `Jarvis: New Event` commands — create a convention-file folder with YAML template, trigger immediate scanner refresh, and open an agent session for the new entity.
- **self-update**: Self-update check via GitHub Releases API — queries for newer versions on activation (and via manual command), with options to view release notes or download and install the `.vsix` directly.

## v0.1.1

*2026-04-09*

Hotfix for v0.1.0 — extension failed to activate due to missing runtime dependencies.

- **Fix**: Include `node_modules/` in `.vsix` package (no bundler configured)
- **Fix**: Hide `jarvis.openAgentSession` from Command Palette (tree-item-only command)
- **Fix**: Exclude `testdata/` and `.jarvis/` from `.vsix` package
- **Fix**: Add `repository` field to `package.json`
- **Updated**: README.md rewritten to reflect v0.1.0 feature set
- **Specs**: `SPEC_REL_VSCEPKG` (`.vscodeignore` constraints), `SPEC_EXP_AGENTSESSION` (`commandPalette` hide)
- **Reqs**: `REQ_REL_VSCEPKG` AC-4, `REQ_EXP_AGENTSESSION` AC-5

## v0.1.0

*2026-04-09*

First productive release — Jarvis is now a fully functional tool to build personal assistants. It can now support to manage projects and events in VS Code.

### New Features

- **subfolder-view**: Hierarchical folder tree — projects and events in subfolders appear as collapsible folder nodes with unlimited nesting
- **folder-filter**: Project folder filter — toggle folder visibility via QuickPick, filter state persists across sessions
- **event-filter**: Future events toggle — one-click filter to show only upcoming events (end date ≥ today)
- **open-yaml**: Open YAML from tree — inline `$(go-to-file)` button on project/event items opens the YAML file in the editor
- **heartbeat**: Heartbeat scheduler — cron-based job scheduling via YAML config, supports Python scripts, PowerShell scripts, and VS Code commands
- **background-agent**: Agent step type — single-shot LLM calls via `vscode.lm` API as heartbeat job steps, reads prompts from files
- **send-to-chat**: Message queue — messages from heartbeat jobs are queued and displayed in a new Messages tree view, with manual delivery to named chat sessions via `state.vscdb` session lookup
- **session-tools**: Session management — Open Session QuickPick command, `#listSessions` LM tool for session discovery, inline agent session button on project/event items

### Infrastructure

- **persona-cleanup**: Standardized persona names across all User Stories (Jarvis User / Jarvis Developer)
- **test-data**: Versioned test dataset in `testdata/` for reproducible UAT
- **sphinx-compat**: Sphinx config migrated to sphinx-needs 8.0.0 API
- **project-scan**: Load real YAML data with background scanner (replaced dummy data)
- **syspilot-update**: Updated syspilot tooling v0.2.3 → v0.3.0 → v0.3.1 → v0.4.0

## v0.0.1

*2026-04-01*

- **hello-explorer**: Minimal VS Code extension with Activity Bar icon, sidebar panel, and two TreeView groups (Projects & Events) with dummy data
- **manual-test**: Manual UAT step in Implement Agent workflow — launches Extension Development Host, presents test checklist, persists test protocols
- **release-setup**: Release pipeline — GitHub Pages deployment for Sphinx docs, GitHub Release with `.vsix` package on `v*` tag push
- **theme-cleanup**: Reorganize syspilot IDs — move Developer Tooling specs from `EXP` to new `DEV` theme
