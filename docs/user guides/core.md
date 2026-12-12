# Jarvis Core

Jarvis Core (`enthali.jarvis-core`) is the harness: it turns chat sessions and agent personas into actors and provides messaging, reminders, the heartbeat scheduler, and the engine that the other packages build on. Agents window support for Actors, messaging and Kanban arrived in 0.32.0. Requires VS Code 1.144.0 or later; Actor chats additionally require an available, authenticated Agent Host.

## Actors

An actor is a persistent persona with its own `context.md` memory and agent file. Actors are folders with an `actor.yaml` file. The ACTORS view shows the actors in the actors folder and, for actors that work in a Git worktree (see "Actors in Git worktrees" below), one group node per worktree; no other nested folders are scanned. Jarvis creates or repairs the agent file with the actor name, its description and memory path when needed. To move or remove an actor, use the file system; there is no Jarvis archive feature.

`jarvis_listActors()` returns Actor addresses and short descriptions from the workspace's `actor.yaml` files. Without worktree actors, an address is just the Actor's name.

### Actors in Git worktrees

If you work on one repository in several Git worktrees, an Actor can work inside one particular worktree, next to the actors of the workspace itself. Its chat works in that worktree's folder, so its files and its agent file are there, while its `context.md` stays in the workspace's actors folder with all the others.

- **Folders.** A worktree actor is stored at `<actors folder>/<worktree>/<name>/actor.yaml`, where `<worktree>` is the name of the worktree's folder. Jarvis expects the worktree at `<repository folder>.worktrees/<worktree>`, next to the repository, which is where VS Code puts the worktrees it creates. Only the identity is qualified; the folder keeps the bare name. In the ACTORS view the workspace's own actors come first, followed by one collapsed group node per worktree that has at least one actor, labelled `@<worktree>`; its actors are labelled `<name>@<worktree>`. A group node opens no chat and offers no actor action.
- **Create.** The `#jarvis_core_createActor` tool takes two more optional inputs: `worktree` (the worktree folder name, without `@`) and `createWorktree` (default `false`). An existing worktree is used. A worktree that does not exist is created with `git worktree add --detach` only when you set `createWorktree` to `true`; otherwise the call fails with `worktree not found:`. A wrong worktree name (`invalid worktree name:`) or a Git failure (`worktree creation failed:`, with Git's reason) creates nothing, and Jarvis creates a worktree only after every other check has passed. Jarvis never changes or removes a worktree that exists. The **+** button creates actors of the workspace only.
- **Identity.** A worktree Actor's name is `<name>@<worktree>`, for example `alice@feature-x`. That is the name written to its `actor.yaml` and the heading of its `context.md`, its label in the ACTORS view, the title of its chat and editor tab, and its agent: the agent file is `.github/agents/alice@feature-x.agent.md` in the worktree, and the agent's name and identity line carry the same name. Actors of the workspace keep their plain names. If you write the `actor.yaml` of a worktree actor by hand, the plain name (`alice`) is accepted and treated as `alice@feature-x`, but a name with a different suffix is shown and not addressable.
- **Skills and instructions.** The bundled Actor instructions and skill of Jarvis Core and the skills and instructions of the installed add-ons, such as Kanban, are not only provisioned into the workspace but also into each existing worktree that has at least one Actor: at startup, once Jarvis has found the Actors, and again right before the first chat of a worktree Actor is created, whether you open it or a message starts it. A worktree or an `actor.yaml` that you create after startup therefore gets them before its chat starts, without a separate VS Code window. The opt-out settings (`jarvis.actor.autoProvision`, `jarvis.kanban.autoProvision`) apply to every folder: turning one off removes what Jarvis provisioned in the workspace and in the worktrees. Each folder is handled on its own, so changing one never removes assets in another, and files that you wrote yourself are never touched. A worktree folder that does not exist is skipped, not created. Files that Git tracks in your repository arrive in a worktree through the checkout, not through Jarvis.
- **Same names.** The workspace and each worktree can have an Actor with the same plain name; because the names differ (`alice`, `alice@feature-x`), its chat, agent, memory and activity indicator belong to that Actor alone, and tracked agent files of different worktrees do not collide. A worktree name may not equal the folder name of an actor of the workspace.
- **Addresses.** An Actor is addressed by its name in `jarvis_sendMessage`:

  | Address | Reaches |
  |---------|---------|
  | `alice` | The Actor `alice` in the sender's own location (the workspace, or the sender's worktree). It never reaches an Actor of another location, even if that is the only `alice`. |
  | `alice@` | The workspace's Actor `alice`. |
  | `alice@feature-x` | The Actor `alice` of the worktree `feature-x`. |

  An address that names no Actor fails, names the address and lists the valid ones, and queues nothing. `jarvis_receiveMessage` returns the sender, and `jarvis_listActors` the Actors, in a form that works unchanged as `session` for the caller: a worktree Actor is always `name@worktree`, an Actor of the workspace is `name@` when the caller is in a worktree and the plain name when the caller is in the workspace. A reply therefore always reaches the Actor that wrote. Heartbeat jobs, reminders, add-ons and the first message of a new Actor count as sending from the workspace.
- **Limits.** An Actor of the workspace whose name contains `@`, a worktree Actor whose `actor.yaml` name has a different suffix, and any Actor in a worktree folder whose name contains `@` are shown but cannot receive messages. If a worktree's folder is missing, its Actors stay listed and still receive messages; opening one shows an error and creates nothing. The Kanban, PIM and Recorder add-ons find an Actor by the name Jarvis lists, so for a worktree Actor they see the qualified name; for example the `ownerName` of its Kanban board is `alice@feature-x`. A VS Code window opened directly on a worktree folder is its own workspace with its own queue and does not register for messages to other workspaces; messages between that window and the main one are not specified. Actors that use no worktree work exactly as before, and existing queues stay valid without migration.

### Actor chats

Jarvis uses VS Code's Agent Host for Actor chats. Click an Actor in ACTORS or choose **Open** to find its chat or create one. An existing editor tab is reused; otherwise the chat opens as a pinned tab in the first editor group. Clicking an Actor group in Messages or a node in Message Flow opens an existing chat only. Delivering a message never opens a tab or takes focus.

In the Agents window, enable **Created In > jarvis-core** in the session filter to show chats created by Jarvis. **Mark done** archives a chat and makes it read-only; Jarvis restores it when opening it or delivering an announcement. Only **Delete** removes the chat. A workspace below a repository root can appear as **Worktree** without a Git worktree having been created.

In the editor window, the ACTORS view takes activity from the Agent Host: a red circle with a cross means Error, a blue question mark means Waiting, and an animated spinner means Working. Idle has no activity icon. Activity takes priority over the recording mark, which takes priority over the follow-up flag and unread-mail icons that [Jarvis PIM](pim.md) adds. A failed turn stays in Error until the next turn; cancelling a turn returns to Idle.

By default, Actors in the ACTORS view are sorted alphabetically (root Actors first, and within each `@<worktree>` group). The sort button in the ACTORS view title bar cycles through three modes and remembers the choice per workspace across VS Code restarts:

1. **Alphabetical** (`Sort: Alphabetical — Click for Priority + Alphabetical`): alphabetical order within root Actors and within each `@<worktree>` group.
2. **Priority + Alphabetical** (`Sort: Priority + Alphabetical — Click for Priority + Last Active`): priority-first ordering—Error, Waiting, Working, recording or other add-on marks, add-on indicators (with higher-priority indicators such as [Jarvis PIM](pim.md) follow-up flags ahead of unread mail), and then Idle—with alphabetical order on ties.
3. **Priority + Last Active** (`Sort: Priority + Last Active — Click for Alphabetical`): the same priority tiers, breaking ties by most recent session activity descending (and alphabetically when timestamps are equal or absent).

### Actor Context and recent files

Expanding an Actor in the ACTORS view shows its `Agent` node (when its agent file exists), its `Context` node (renamed from `Files`, listing the Actor's context folder), and—when enabled—a `Touched` node (collapsed by default) plus up to 5 of the most recent active per-day `YYYY-MM-DD` nodes directly under the Actor (today expanded, older days collapsed). When more than 5 active days exist within `jarvis.actors.recentFilesDays`, all earlier days are grouped newest-first inside a single collapsed `Older` node showing the count of older days; 5 or fewer active days show no `Older` node.

- **History source.** Recent files are read lazily when you expand a node from the Actor's Agent Host session history (surviving VS Code restarts without hooks or a separate cache) and update live while open.
- **Filtering and layout.** Only files that still exist on disk within the last `jarvis.actors.recentFilesDays` local calendar days (default `7`) appear. Files are grouped in a compact relative folder tree from the Actor's working folder, with an `External` group for files outside it; by default (`jarvis.actors.recentFilesHideContext: true`), files inside the Actor's own context folder are omitted because they already live under `Context`. Toggle `Touched` and the per-day nodes independently with `jarvis.actors.recentFilesShowTouched` and `jarvis.actors.recentFilesShowByDate`.
- **Actions and tooltips.** Hovering a file shows a tooltip with the time and kind of each action (`view`, `edit`, `create`). Clicking opens the file with VS Code's standard editor handling, and right-clicking offers **Open With...**, **Reveal in Explorer**, and **Reveal in File Explorer**.
- **Known limit.** Only structured file tools (`view`, `edit`, `create`) are recorded; files changed only through shell commands do not appear.

### Actor-Skills

An Actor can capture a recurring, role-specific workflow as a private **Actor-Skill** inside its own directory without adding Jarvis UI views, commands, or custom skill-execution tools. Jarvis Core also provisions the bundled `jarvis-actor-building-actor-skills` meta-skill into `.github/skills/jarvis-actor-building-actor-skills/SKILL.md` (workspace root and worktrees with Actors) while `jarvis.actor.autoProvision` is on (default `true`; setting it to `false` removes both the bundled Core instructions and the skill):

- **Storage and index.** Store each private skill at `skills/<name>/SKILL.md` inside the owning Actor's directory (with optional sibling folders such as `scripts/` or `references/`), using standard Copilot skill YAML frontmatter (`name`, `description`). Index it under a `## Actor-Skills` heading in that Actor's `context.md` with one concise line per skill mirroring its frontmatter `name` and `description` and a relative link inside the Actor directory (for example, `- [stage-video](skills/stage-video/SKILL.md) — Generate a stage video for a stage deck. Use when the user requests a stage deck video.`). Add the link only after the skill file exists and resolves, and never modify another Actor's directory. When an Actor's memory is tracked in Git, commit changes to `context.md` and `skills/<name>/SKILL.md` together.
- **Walkthrough-first authoring.** Before writing a skill file, walk through the real task step by step with the User (or invoke `jarvis-actor-building-actor-skills`). Record only actually observed prerequisites, inputs and outputs, URLs, sign-in path, UI labels, commands, output locations, observed failure cases and fallbacks, and an observable success criterion.
- **Safety and honesty.** Never guess missing steps, and never store credentials, session tokens, or personalized sign-in URLs in `skills/<name>/SKILL.md` or `context.md`. Explicitly mark any untested branch as untested.
- **Optional cold test.** Cold testing is optional—a skill is usable once authored and linked even when skipped. Run a cold test only after the User explicitly agrees to both running the test and the real example task. Give a fresh subagent only `SKILL.md` and the agreed task (no walkthrough notes or conversation history), and report the outcome as `skipped`, `blocked`, `failed`, or `passed`: report `passed` only when the subagent meets the stated success criterion without coaching, and report `blocked` (never `passed`) when a required tool or permission is unavailable. If the subagent gets stuck, verify the missing detail, update the skill, and retest with a fresh subagent within the agreed scope.
- **Shared skills and migration.** Keep capabilities intended for multiple Actors in `.github/skills/` rather than inside an individual Actor's `skills/<name>/SKILL.md`. Because private Actor-Skills use the same `<name>/SKILL.md` and YAML-frontmatter format as shared Copilot skills, migrating a skill between an Actor's `skills/` directory and `.github/skills/` is a folder copy or move plus adding or removing the single `## Actor-Skills` index line in `context.md`.

## Messaging

Actors pass messages through a persistent inbox in your workspace: `.jarvis/messages/inbox/` holds one small file per waiting message. Jarvis delivers waiting messages directly into the target Actor chat with `[Jarvis Message | from: <sender> | <timestamp>]` framing, without an empty announcement or a separate `jarvis_receiveMessage()` round trip. In the default `queued` mode (`jarvis.messages.deliveryMode: "queued"`), messages arriving while the target chat is busy extend the still-waiting queued entry in place so one turn takes all waiting messages; once that turn starts, a new arrival starts a fresh entry. Set `jarvis.messages.deliveryMode` to `"steering"` to deliver directly into an active turn instead (the session provider must support steering). Auto-delivery is active by default for every discovered Actor: use **Pause Auto-Delivery** in Messages to hold delivery for an Actor, **Resume Auto-Delivery** to turn it back on (which delivers waiting messages right away when connected), or **Jarvis: Send Messages to Chat Session** (the play action on the Actor row) to deliver waiting messages manually. Paused exceptions are stored in `.jarvis/messages/delivery-paused.json` (any older `autodelivery.json` is retired automatically on read without copying entries, so all Actors start active). A missing Actor chat is created for delivery. Without an Agent Host connection, messages wait in `inbox/`; opening a chat shows an information message instead of falling back to the old chat UI. Messages stay in `inbox/` while waiting and are moved to `.jarvis/messages/archive/`—the history that Message Flow shows—when the host starts the turn for the queued batch (or immediately on steering delivery, or when drained manually with `jarvis_receiveMessage()`); with `jarvis.messages.logging` off, consumed files are deleted instead and no history is kept. When `jarvis.messages.logging` is on, Jarvis also archives delivered Reminders (`jarvis.messages.logReminders`), delivered Heartbeats (`jarvis.messages.logHeartbeats`), and User prompts sent to an Actor's chat (`jarvis.messages.logUserPrompts` — metadata-only with empty text by default unless `jarvis.messages.logUserPromptContent` is enabled). When an Actor sends a message to another workspace, Jarvis also writes an entry to the sending workspace's `.jarvis/messages/archive/` when the message is sent (including when the target workspace is offline), so the sender's log and Message Flow show both directions; messages addressed to the sender's own workspace via its workspace token are archived once on delivery, and turning `jarvis.messages.logging` off skips this write too. Because every message is its own file, several windows and Actors can send and receive at the same time without overwriting each other, and two receivers never get the same message. The root workspace and all its worktrees share one inbox and one archive.

Earlier versions kept the queue and the log as single files (`queue.json`, `log.json`, and the older `messages.json` and `message-log.json`). Jarvis migrates them automatically when it scans the message store: pending messages stay pending, the history moves into the archive, and no manual step is needed. A migration that was interrupted resumes without duplicating messages, and a legacy file that cannot be read is renamed to `<file>.corrupt`. The legacy files are not used afterwards, so scripts that read them directly must read the two folders instead.

The Messages view in the Jarvis sidebar lists every discovered addressable Actor at root level (even with `(0)` waiting messages) plus any other destination that has waiting messages in `inbox/`, or shows `nothing to deliver` when neither exists. Use **Show Only Pending Messages** (the filter icon in the Messages title bar) to hide destinations with no waiting messages while keeping any paused Actor that has waiting messages; while active, the toggle switches to **Show All Actors** (a filled filter icon), updates automatically as messages arrive or are received, shows `No pending messages (filter active)` when nothing is waiting, and resets to off when VS Code reloads. Each Actor row shows a green play icon while auto-delivery is active or a pause icon while paused, with inline actions to send waiting messages manually and to pause or resume auto-delivery. Each waiting message row under a destination shows its sender (preserving `@worktree` and `:workspace` qualifiers, or `unknown` if empty or whitespace-only) alongside a truncated preview, with the sender and full message text in its tooltip. Clicking a message opens that message's own file from `inbox/`; clicking only navigates and changes nothing. The trash button on a message removes that waiting message; the archive is not touched. The view appears while `jarvis.messages.enabled` is on. The Messages, Reminders, Heartbeat, and Resources views each have a **Collapse All** button in their title bar.

The Agent Host client provides these tools to Actor chats and approves calls addressed to its own tools:

| Tool call | Result |
|-----------|--------|
| `jarvis_sendMessage(session, text)` | Queue a message for one Actor or a non-empty list of Actors. The caller's Actor is the sender; there is no `senderSession` input. Use one address for a handoff or consultation, or a list for the same note to several Actors. Every address is validated (and duplicates, including aliases of the same Actor, are rejected) before any message is queued, and the result reports one line per recipient. With worktrees, each address is `name`, `name@` or `name@worktree` (see "Actors in Git worktrees" above); for an Actor of another workspace on this machine it is `name:workspace` (see "Messages to other workspaces" below). |
| `jarvis_receiveMessage()` | Passive legacy tool for manual inbox draining (for example while auto-delivery is paused); normal auto-delivery delivers messages directly into the chat. Returns and removes the oldest message from the calling Actor's inbox, with sender, time and `remaining`. Takes no arguments (`{}`); call until `remaining` is `0`. |
| `jarvis_listActors(workspace?)` | List workspace Actors with addresses and short descriptions. When other workspaces are known, the answer also lists them. With `workspace`, list the Actors of that other workspace instead. |
| `jarvis_createActorSession(actor)` | Find or create the named Actor's chat and return its session address. Only for Actors of this workspace; an address with `:workspace` is refused. |

The sender and inbox are bound to the calling Actor chat, not supplied by the model. All four tools reject any unexpected argument before taking any action (including `sender`, `senderSession`, `from`, `destination`, or any argument to `jarvis_receiveMessage()`), naming the unexpected key and accepted parameters (or `{}`). The client serves the window's first workspace folder. The same workspace open in two windows is not tested and probably does not work. These four tools are not exposed through MCP.

### Messages to other workspaces

An Actor can send a message to an Actor in another workspace on the same machine, and the receiver can reply, also when the other workspace is closed.

- **Known workspaces.** Every workspace opened with Jarvis registers itself in a small file of its own under `~/.jarvis/workspaces/` and refreshes it about every minute while it is open. Only the workspace that you opened registers; a window on a linked Git worktree does not, and the worktrees of a workspace share its message store. A workspace is known once it has been opened with this version of Jarvis, stays known while its folder exists, and counts as online while it was seen within about two and a half minutes. An entry whose folder has been deleted is ignored and removed.
- **Addresses.** Add a colon and the workspace to an address, where the workspace is the folder name of the other workspace:

  | Address | Reaches |
  |---------|---------|
  | `alice:projectB` | The Actor `alice` of the workspace itself in `projectB`. |
  | `alice@:projectB` | The same Actor, with the workspace named explicitly. |
  | `alice@feature-x:projectB` | The Actor `alice` of the worktree `feature-x` in `projectB`. |

  If two known workspaces have the same folder name, that name is ambiguous: the call fails and lists their ids and folders, and you address the workspace by its id, for example `alice:projectB-1a2b3c4d`. An unknown workspace fails with the list of known ones. `jarvis_listActors` without arguments lists the known workspaces with name, id and whether they are online; `jarvis_listActors(workspace)` lists the Actors of one of them, with addresses you can pass unchanged to `jarvis_sendMessage`.
- **Checked before queuing.** Jarvis reads the other workspace's actors folder, without changing anything there, and refuses an Actor that does not exist, listing the valid ones. This also works while that workspace is closed, so a typo is caught at once.
- **Queued, not delivered.** The message is written into the other workspace's `inbox/`. The answer says "queued", never "delivered". If the other workspace appears offline, the answer says so: the message is not delivered to the Actor until that workspace is open. When it opens, the waiting messages are announced under the Actor's auto-delivery state (active by default, or paused). While `jarvis.messages.logging` is on, a copy is also recorded in the sending workspace's `.jarvis/messages/archive/` at send time, even when the other workspace is offline.
- **Replying.** Messages from another workspace arrive with the workspace added to the `from:` sender (for example `alice:projectA` or `alice@feature-x:projectA`), and `jarvis_receiveMessage()` returns the same format if drained manually; pass it unchanged to `jarvis_sendMessage` to reply. If two known workspaces share a folder name, the id is used instead of the name.
- **Limits.** Both workspaces must be on the same machine and share its filesystem; sending to another machine, or between a local window and a Codespace, is not supported. A VS Code window opened directly on a linked worktree folder is not registered, so a send to another workspace from it is refused with an error that says so. The sender must be in a workspace that has registered, because the receiver replies to that address.

## Reminders

Set a reminder for an Actor with `jarvis_setReminder(text, session, deliverAt)`. Reminders are scheduled through VS Code's Agent Host automations as one-time triggers on the target Actor's chat (`[Jarvis Reminder]` preamble), so the host delivers the reminder directly to that chat and catches up missed reminders after a VS Code restart. `jarvis_listReminders()` shows pending reminders and `jarvis_cancelReminder(id)` removes one before it fires; if the Agent Host is disconnected or does not support automations, write calls return an explicit error while views show an empty list. The **Reminders** view in the Jarvis sidebar (visible when `jarvis.messages.enabled`, `jarvis.reminders.enabled`, and `jarvis.reminders.showInView` are on) and the foldable **Automations** node under each Actor in **ACTORS** (controlled for Reminders by `jarvis.reminders.showInActorTree`) list pending reminders with target and scheduled time; clicking a reminder focuses the target Actor's chat. Both `showInView` and `showInActorTree` (default `true`) are display-only: hiding them does not disable Reminders or affect scheduling or delivery. Legacy `.jarvis/reminders.yaml` files are not migrated automatically (Jarvis logs a warning on activation if one is present).

## Heartbeat

Recurring Actor heartbeats are scheduled through VS Code's Agent Host automations on the target Actor's chat (`[Jarvis Heartbeat]` preamble) and automatically re-arm for the next run upon completion. Register or replace a heartbeat with `jarvis_registerJob(name, actor, text, schedule?, intervalSec?)`, remove one with `jarvis_removeJob(name)`, and list them with `jarvis_listJobs()`; each heartbeat uses an optional 5-field cron `schedule` or `intervalSec` (defaulting to `jarvis.heartbeatInterval`, minimum 10 seconds). **Jarvis: List Language Models** and `jarvis_listModels` remain available to inspect the `{ vendor, model }` pairs VS Code offers (for example when creating Actors).

The **Heartbeat** view appears while `jarvis.heartbeat.enabled` and `jarvis.heartbeat.showInView` are on, and each Actor with visible active or paused items also shows them under its foldable **Automations** node in **ACTORS** (controlled for Heartbeats by `jarvis.heartbeat.showInActorTree`). Both `showInView` and `showInActorTree` (default `true`) are display-only: hiding them does not disable Heartbeats or affect scheduling, re-arming, or delivery. Inline actions let you run a heartbeat immediately, pause or resume it, or cancel it; clicking a heartbeat focuses the target Actor's chat. Legacy `.jarvis/heartbeat.yaml` files (and local script/command/agent step runners) are retired and not migrated automatically (Jarvis logs a warning on activation if `.jarvis/heartbeat.yaml` is present).

## Resources

Jarvis Core provides a deterministic resource mutex for exclusive named resources shared across Actors in a workspace (such as branches, worktrees, or host test environments). It is enabled by default (`jarvis.resources.enabled: true`); set `jarvis.resources.enabled` to `false` (takes effect on reload) in workspaces that do not use resource coordination to omit the **Resources** view, commands, watcher, `jarvis_*Resource` tools, and always-on resource instructions, and to remove previously installed copies of those instructions.

- **State and logs.** Live state is stored in `.jarvis/resources.yaml` under the workspace root (shared across the root workspace and all its Git worktrees, surviving VS Code reloads) and written atomically. Every operation appends an entry to `.jarvis/resourcelogs/<YYYY-MM-DD>.jsonl` and writes a `[RES]` line to the Jarvis output channel. Both `.jarvis/resources.yaml` and `.jarvis/resourcelogs/` are git-ignored when `jarvis.gitignore.autoManage` is on.
- **Agent Host resource tools.** The Agent Host client publishes five resource tools to Actor chats, deriving ownership strictly from the calling Actor chat and rejecting any unexpected arguments before taking action:

  | Tool call | Result |
  |-----------|--------|
  | `jarvis_acquireResource(resource, reason?)` | Acquire `resource`: returns `granted` when free, `queued` with 1-based position when held by another Actor, `already_owned` when the caller already holds it, or `already_queued` with position when already waiting. Unknown resources fail with the list of declared names. |
  | `jarvis_releaseResource(resource)` | Release `resource` when held by the caller (promoting the first FIFO waiter and queuing a wake-up message from `Resource` into that Actor's inbox), remove the caller from the queue when waiting, or return `not_held`. |
  | `jarvis_listResources()` | List declared resources with their descriptions, current holder, and FIFO queue (takes `{}`). |
  | `jarvis_createResource(name, description)` | Declare a new resource and update the generated catalog instruction. |
  | `jarvis_deleteResource(name)` | Remove a declared resource and update the generated catalog instruction. Refused while the resource is held or has waiters. |

- **Wake-up via inbox.** When a release or User force-release promotes a waiting Actor, Jarvis queues a message from `Resource` into that Actor's inbox, so normal auto-delivery, pause state, reload persistence, and archive logging apply.
- **Operating limits and delivery recovery.** Mutual exclusion is serialized by the single VS Code extension host for the workspace: worktree Actors share `.jarvis/resources.yaml` when run through that single main window, and opening a linked worktree (or the same workspace) in a separate VS Code window is not supported for shared resource locking. Promotions commit the new holder and audit entry before writing the `Resource` wake-up to the inbox; if inbox delivery fails, the promotion stays committed (`wakeUpError` is logged and returned), unrelated resource operations and worktree catalog updates continue normally, and the pending wake-up is retried on startup and subsequent mutations. Across `.jarvis/resources.yaml` and `.jarvis/messages/inbox/`, wake-up delivery is at-least-once: if a failure occurs right after writing the inbox message and before the pending marker is cleared (particularly with `jarvis.messages.logging` off), recovery can deliver a duplicate `Resource` wake-up for a grant the Actor already received. The **Resources** sidebar view remains authoritative for current ownership and **Force Release**.
- **Actor instructions.** When `jarvis.resources.enabled` is on, Jarvis Core provides two instruction files in `.github/instructions/` so prompt prefixes stay stable across lock traffic: the static `jarvis-actor.resources.instructions.md` (provisioned alongside the other `jarvis-actor.*` files when `jarvis.actor.autoProvision` is on) contains the authoritative pool protocol for interchangeable resources, including stop-on-first-grant, keep-trying-unrequested-members, and retain-one/release-all-other-members cleanup, while the generated `jarvis-resources.catalog.instructions.md` lists only declared names and descriptions (updated only on `create` and `delete` and removed when no resources are declared). When `jarvis.resources.enabled` is `false`, neither instruction is installed and any existing copies in the root workspace and worktrees are removed.
- **Resources view.** The **Resources** view in the Jarvis sidebar appears while `jarvis.resources.enabled` is on and shows `No resources declared` when empty, free resources, and held resources expanded to show the holder (with reason and acquisition time) and the ordered FIFO queue. Inline actions let the User **Force Release** a held resource (promoting the next waiter with a `Resource` wake-up message) or **Remove from Queue** for a waiter.

These five resource tools are not exposed through MCP.

## Language model tools

Extension tools retain package-prefixed chat references, such as `#jarvis_core_listModels`, `#jarvis_core_createActor`, and `#jarvis_core_listJobs`. They are separate from the Agent Host messaging and resource tools above. Installed packages add their own tools, for example `#jarvis_kanban_listKanbanItems`. These module tools reach an Actor chat only while it is open in a window running Jarvis.

## Agent Host environments and known limits

In the Windows Sandbox on 2026-11-03, the User observed that Actor chats, messaging and the Kanban board work in the Agents window, with several Actor chats open side by side.

- Jarvis needs an available, authenticated Agent Host; there is no fallback to the old chat UI. Development and checks covered VS Code 1.143.1 and 1.144.0.
- In GitHub Codespaces, Jarvis finds and connects to the VS Code Server Agent Host. The User exercised an installed discovery prototype there, and discovery, Actor messaging and opening Actor chats worked (2026-11-19); the finalized code was compared with that prototype but not separately deployed end-to-end. Replies, Dev Tunnels and the Agents window connected to a Codespace were outside that validation. On Windows, the Agent Host connection and a message exchange between two Actors were checked in the Windows Sandbox (VS Code 1.144.0, 2026-11-19). On macOS, the User verified on 2026-11-24 that Jarvis worked without issues. WSL and SSH were not verified.
- The client serves its window's first workspace folder. Messaging to Actors in other root workspaces on the same machine is described under "Messages to other workspaces" above; cross-machine and Codespaces routing are not supported. The same workspace in two windows is not tested and probably does not work.
- Enable **Created In > jarvis-core** to see Jarvis-created chats in the Agents window.
- Flow, including the message view and log, cannot be opened from the Agents window yet.
- Jarvis features offered through the status bar or a tree do not work there: ACTORS activity/mail markers, the PIM mail notification in the tree, and Recorder, which has no UI that can be triggered there. A solution is on the roadmap; there is no plan yet. These editor-window features are not removed from Jarvis.
- Project-owned prompts, skills and agents must use the changed message-tool inputs above; remove `senderSession` and `destination` from send and receive calls.
- Recently Touched Files (the hook-based category) was removed in 0.32.0 and replaced by Agent Host-backed `Touched` and per-day recent-file nodes under each Actor. Old `.jarvis/state/touched-files/` data and any old `chat.hookFilesLocations` entry in `.vscode/settings.json` remain on disk.
- The MCP server stays off unless `jarvis.mcp.enabled` is explicitly `true`, including after an upgrade without a stored setting.
- The manual Agent Host scenarios and upgrade cleanup of a project still containing old hook files were not run in the validation of 0.32.0, and no later run is recorded. The observed Sandbox results do not turn those procedures into test passes.

## Upgrading from a hook-based version

Jarvis no longer installs or listens for agent hooks and does not require an external `node` command for Actor tool calls. The hook-based **Recently Touched Files** category, its diff/remove/cleanup actions and its time-window setting were removed in 0.32.0; recent-file browsing now comes from Agent Host session history under each Actor's `Touched` and per-day nodes (see "Actor Context and recent files" above). Actor activity still comes from the Agent Host; recording and mail indicators in the editor window are unchanged.

On activation, Jarvis removes only these files from `.github/hooks/` in the first workspace folder, if present:

- `jarvis-hooks.json`
- `jarvis-bridge.mjs`
- `jarvis-port`
- `bridge.mjs`
- `port`

Automatic cleanup needs no setting, but covers only the first workspace folder and can fail. If any of the five listed legacy files remain in a project, including another workspace folder, remove them by hand from that project's `.github/hooks/`; keep the directory and all other files. A removal failure is logged and retried at the next activation; an absent file is normal. The old `.jarvis/state/touched-files/` data stays on disk but is no longer read. Existing values of `jarvis.hooks.autoInstall` and `jarvis.touchedFiles.windowDays` have no effect and can be removed from settings.

## Add-ons

| Package | Purpose |
|---------|---------|
| [PIM](pim.md) | Categories, tasks, and Actor mail indicators (with Outlook COM provider) |
| [Recorder](recorder.md) | Meeting recording with local speech recognition |
| [MCP](mcp.md) | Jarvis tools for external MCP clients |
| [Message Flow](flow.md) | Visualization of message traffic |
| [Kanban](kanban.md) | Kanban boards for actors |

## Configuration

| Setting | Default | Description |
|---------|---------|-------------|
| `jarvis.actors.folder` | `.jarvis/actors` | Workspace-relative or absolute folder containing new actor folders. |
| `jarvis.actors.openSessionOnCreate` | `true` | Open the new actor's chat right after creating it. Turn off to keep your current chat in focus, for example when creating several actors in a row. |
| `jarvis.actors.recentFilesDays` | `7` | Number of local calendar days included in recent Actor file history (minimum `1`). |
| `jarvis.actors.recentFilesShowTouched` | `true` | Show all recent files touched by an Actor under **Touched**. |
| `jarvis.actors.recentFilesShowByDate` | `true` | Show recent Actor files grouped by local calendar day. |
| `jarvis.actors.recentFilesHideContext` | `true` | Hide files from the Actor's own context folder in recent file nodes. |
| `jarvis.actor.autoProvision` | `true` | Provision the bundled actor instruction files and skills into the workspace on activation, and into the worktrees that have Actors. Set to `false` in workspaces that do not use Jarvis actors; Jarvis then removes the files it provisioned. |
| `jarvis.agentSession.initPromptTemplate` | built-in prompt | Template for the initialization prompt sent to a new agent chat session. Leave empty to use the built-in default. |
| `jarvis.messages.enabled` | `true` | Enable the Messages feature. |
| `jarvis.messages.logging` | `true` | Keep received messages, outgoing cross-workspace messages, and enabled activity in `.jarvis/messages/archive/`, the history that Message Flow shows. When off, received messages are deleted and outgoing cross-workspace sends and activity are not logged. |
| `jarvis.messages.logReminders` | `true` | When `jarvis.messages.logging` is enabled, archive delivered Reminders in `.jarvis/messages/archive/`. |
| `jarvis.messages.logHeartbeats` | `true` | When `jarvis.messages.logging` is enabled, archive delivered Heartbeats in `.jarvis/messages/archive/`. |
| `jarvis.messages.logUserPrompts` | `true` | When `jarvis.messages.logging` is enabled, archive User prompts sent to an Actor's chat in `.jarvis/messages/archive/` (metadata only unless `jarvis.messages.logUserPromptContent` is enabled). |
| `jarvis.messages.logUserPromptContent` | `false` | Include prompt text when archiving User prompts (`jarvis.messages.logUserPrompts`). When `false`, User prompt entries are archived with empty text. |
| `jarvis.messages.deliveryMode` | `queued` | How automatic message notifications enter Actor chats: `queued` waits behind the current turn; `steering` delivers into an active turn (requires provider support). |
| `jarvis.heartbeat.enabled` | `true` | Enable the Heartbeat scheduler. |
| `jarvis.heartbeat.showInView` | `true` | Show the **Heartbeat** sidebar view. Display only — hiding the view does not disable Heartbeats or affect scheduling or delivery. |
| `jarvis.heartbeat.showInActorTree` | `true` | Show Heartbeats under each Actor's **Automations** node. Display only — does not disable Heartbeats or affect scheduling or delivery. |
| `jarvis.heartbeatInterval` | `60` | Default re-arm interval in seconds for Heartbeat automations without an explicit `schedule` or `intervalSec` (minimum 10). |
| `jarvis.scanInterval` | `2` | Background rescan interval in minutes (0 = disabled). |
| `jarvis.reminders.enabled` | `true` | Enable reminders. |
| `jarvis.reminders.showInView` | `true` | Show the **Reminders** sidebar view. Display only — hiding the view does not disable Reminders or affect scheduling or delivery. |
| `jarvis.reminders.showInActorTree` | `true` | Show Reminders under each Actor's **Automations** node. Display only — does not disable Reminders or affect scheduling or delivery. |
| `jarvis.resources.enabled` | `true` | Enable the Resource Mutex feature. When `false`, no **Resources** tree view, commands, `jarvis_*Resource` tools, or always-on resource instructions are registered or kept. |
| `jarvis.gitignore.autoManage` | `true` | Maintain a marked region in the workspace `.gitignore` listing Jarvis transient runtime paths. Set to `false` to remove the region. |
| `jarvis.checkForUpdates` | `true` | Check GitHub for new Jarvis releases when the extension activates. |
| `jarvis.releaseNotes.showOnUpdate` | `true` | Open the release notes the first time a newly installed Jarvis version runs. **Jarvis: Show Release Notes** works regardless. |
