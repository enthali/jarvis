# Jarvis — Personal Assistant for VS Code

Jarvis Core is the actor harness for Visual Studio Code. Since 0.32.0 it supports Actors, messaging and Kanban in the Agents window, where several Actor chats can be open side by side, as well as in the editor. Actor definitions, memory and scheduling live in folders you control.

## Features

- **Actors** — Persistent personas with their own `context.md` and agent file; creating one asks for a name (`skills` is reserved for shared Actor-Skills), a required description and an optional model, and Jarvis creates or repairs the agent file with the Actor name, description and memory path when needed. Actors can also use shared role-specific workflows in `<actors-folder>/skills/<name>/SKILL.md` and private workflows in `<actor>/skills/<name>/SKILL.md` (matching standard Copilot skill frontmatter for straightforward migration with `.github/skills/`), indexed as the single source under `## Actor-Skills` in `context.md` (relative links resolve duplicate names per Actor); Actor memory may link to external documents (relative links recommended), while writes stay limited to the Actor's own directory unless authorized by a Contract or explicit User instruction. Core provisions the bundled `jarvis-actor-building-actor-skills` meta-skill by default—explaining all three skill tiers up front (private `<actor>/skills/<name>/SKILL.md`, shared `<actors-folder>/skills/<name>/SKILL.md`, and auto-discovered workspace-wide `.github/skills/<name>/SKILL.md`) and confirming the target tier with the User before writing—controllable via `jarvis.actor.provision.buildingActorSkills` or `jarvis.provisioning.assets` (see the [Core guide](https://github.com/enthali/Jarvis/blob/main/docs/user%20guides/core.md#actor-skills))
- **Messaging** — Actor inboxes (one file per message) with direct framed delivery active by default (pause or resume per Actor in the Messages view; `queued` mode batches busy-chat arrivals in place, `steering` mode injects immediately) or manual delivery through VS Code's Agent Host, also to Actors in other workspaces on the same machine; while `jarvis.messages.logging` is on, delivered messages, outgoing cross-workspace sends, and enabled activity (Reminders, Heartbeats, and metadata-only User prompts by default, with prompt content opt-in) are archived for Message Flow
- **Reminders** — Set one-off, time-scheduled reminders delivered directly to the Actor's chat via VS Code Agent Host automations, visible in the **Reminders** view and under each Actor's **Automations** node (display-only toggles `jarvis.reminders.showInView` / `showInActorTree`)
- **Heartbeat** — Recurring Actor heartbeats scheduled via Agent Host automations (5-field cron `schedule` or `intervalSec` / `jarvis.heartbeatInterval`), with run, pause/resume, and cancel actions in the **Heartbeat** view and under each Actor's **Automations** node (display-only toggles `jarvis.heartbeat.showInView` / `showInActorTree`)
- **Resources** — Deterministic mutex for exclusive named resources shared across workspace Actors, with FIFO queues, `Resource` inbox wake-ups, five Agent Host tools, and a **Resources** sidebar view with **Force Release** and **Remove from Queue** (enabled by default; set `jarvis.resources.enabled` to `false` to disable)
- **Engine API** — Extension point for add-ons (PIM, Recorder, MCP) to register tools and to self-provision their bundled Copilot Skills/Instructions into `.github/` via `provisionModuleAssets` (controllable per asset via each package's `provision.*` checkboxes in Settings, or centrally via `jarvis.provisioning.assets`; `provision.*` checkboxes, module `enabled: false` toggles, and any retained explicit `jarvis.actor.autoProvision: false` opt-out take precedence over `jarvis.provisioning.assets`, and direct per-asset toggles warn if an unowned file occupies the target path)

## Add-ons

| Extension | Description |
|-----------|-------------|
| [Jarvis PIM](https://marketplace.visualstudio.com/items?itemName=enthali.jarvis-pim) | Provider-agnostic categories, tasks, and Actor mail indicators (Outlook Classic via **Jarvis PIM Outlook COM**) |
| [Jarvis Recorder](https://marketplace.visualstudio.com/items?itemName=enthali.jarvis-recorder) | Meeting recording with local speech recognition (Windows only) |
| [Jarvis MCP](https://marketplace.visualstudio.com/items?itemName=enthali.jarvis-mcp) | Model Context Protocol server exposing Jarvis tools to AI agents |
| [Jarvis Message Flow](https://marketplace.visualstudio.com/items?itemName=enthali.jarvis-flow) | Interactive D3 chord-diagram visualization of inter-agent message traffic |
| [Jarvis Kanban](https://marketplace.visualstudio.com/items?itemName=enthali.jarvis-kanban) | Convention-based kanban boards — editable webview renderer with drag-and-drop and optimistic concurrency |

## Getting Started

1. Install **Jarvis** from the VS Code Marketplace
2. Open the Jarvis view in the activity bar (sidebar icon)
3. Configure the data folder paths in **Settings → Extensions → Jarvis**:
   - `jarvis.actors.folder` — workspace-relative or absolute root for the dedicated **ACTORS** tree (default `.jarvis/actors`). Only direct child folders containing `actor.yaml` appear, plus one group node per Git worktree that has Actors (see the [Core guide](../../docs/user%20guides/core.md#actors-in-git-worktrees)); other nested folders are not scanned. Move or delete folders using the filesystem; there is no Jarvis archive feature.
   - `jarvis.actors.autoApprove` and `jarvis.actors.sandboxOff` (both off by default) make Jarvis set Allow All and turn the sandbox off on the chat sessions of your Actors, when it creates them and, once per connection, when it opens them or delivers a message. Switching a setting off does not undo sessions that already have it.
   - `jarvis_listActors()` returns Actor addresses and short descriptions. Each Actor's own agent file carries its identity; its persona is referenced from `context.md`. Creating an Actor with **+** asks for a name, a required short description and an optional model, but does not ask you to pick an agent: the new Actor has its own.
4. Jarvis will scan your folders and populate the tree views automatically

## Actor Chats and Messaging

Actor chats require an available, authenticated VS Code Agent Host; there is no fallback to the old chat UI. Click an Actor in ACTORS or choose **Open** to find its chat or create it. Messages and Message Flow open an existing Actor chat only; delivery never opens a tab. Jarvis reuses an existing editor tab or opens a pinned tab in the first editor group. In the Agents window, tick **Created In > jarvis-core** to show Jarvis-created chats. **Mark done** archives a chat; Jarvis restores it on opening or delivery. Only **Delete** removes it. To recover a stuck chat, right-click the Actor in ACTORS and choose **Delete Chat Session...**: after confirmation Jarvis closes its open chat tab and deletes its chat session(s), and the next click starts a fresh chat. The Actor's files and queued messages are not touched; see the [Core guide](https://github.com/enthali/Jarvis/blob/main/docs/user%20guides/core.md) for details.

The Messages view lists every discovered Actor (even with zero waiting messages) with auto-delivery active by default. Use the **Show Only Pending Messages** / **Show All Actors** toggle in the Messages title bar to hide zero-message Actors for the current window session (paused Actors with waiting messages stay visible, and `No pending messages (filter active)` appears when nothing is waiting). Use the inline **Pause Auto-Delivery** / **Resume Auto-Delivery** action to toggle an Actor (paused exceptions are saved in `.jarvis/messages/delivery-paused.json`), or the play action to deliver manually. Messages are delivered directly with `[Jarvis Message | from: <sender> | <timestamp>]` framing, and `jarvis.messages.deliveryMode` selects `queued` (default, batching waiting arrivals in place until the turn starts) or `steering` (injecting into an active turn). Stalled or orphaned batches that never started a turn are retried automatically (or immediately via the play action), starting an idle chat directly—except when the chat is held on a resumable failed turn, in which case the Actor shows in Error and waiting messages stay queued once without duplication until you retry the failed request in the chat.

The Jarvis client publishes and approves its own three tools:

| Call | Purpose |
|------|---------|
| `jarvis_sendMessage(session, text)` | Queue a message for one recipient Actor or a non-empty list of Actors; the sender comes from the calling chat. Every address is validated and duplicates are rejected before any message is queued, and the result lists one outcome per recipient. Actors in Git worktrees are addressed as `name`, `name@` (the workspace) or `name@worktree`; Actors of another workspace on this machine as `name:workspace`. |
| `jarvis_listActors(workspace?, includeYaml?)` | List Actor addresses and short descriptions; with `workspace`, those of another workspace; with `includeYaml: true`, also the full `actor.yaml` text of each Actor in your own workspace (not combinable with `workspace`). |
| `jarvis_createActorSession(actor)` | Find or create an Actor chat and return its session address. |

Remove `senderSession` and `destination` from send calls in existing instructions and skills; all three tools reject unexpected arguments before taking any action. For exclusive workspace resources (FIFO queues, `Resource` wake-ups, and the **Resources** view), Jarvis also provides five Agent Host resource tools (`jarvis_acquireResource`, `jarvis_releaseResource`, `jarvis_listResources`, `jarvis_createResource`, `jarvis_deleteResource`) while `jarvis.resources.enabled` is `true` (default), described in the [Core guide](../../docs/user%20guides/core.md#resources); setting `jarvis.resources.enabled` to `false` disables the tools, view, and always-on resource instructions. None of these Agent Host tools are exposed through MCP. The old session-list, read-message, send-to-session and prompt-injection tools, the Inject Prompt command and `jarvis.messages.notificationTemplate` are removed. Provisioning refreshes bundled instructions when enabled; project-owned copies require manual updates.

Messages to Actors in other workspaces on the same machine, and the one-file-per-message store with its automatic migration, are described in the [Core guide](../../docs/user%20guides/core.md#messages-to-other-workspaces). Actors can also work in separate Git worktrees of one repository, with their own chats and a shared message queue; see [Actors in Git worktrees](../../docs/user%20guides/core.md#actors-in-git-worktrees).

Extension tools retain references such as `#jarvis_core_listJobs` and reach an Actor chat while it is open in a window running Jarvis. The client serves the first workspace folder only; messaging to Actors in other root workspaces on the same machine uses the file store above, while cross-machine and Codespaces routing are not supported. The same workspace in two windows is not tested and probably does not work. While disconnected, announcements wait.

In GitHub Codespaces, the User exercised an installed discovery prototype, and Agent Host discovery, Actor messaging and opening Actor chats worked (2026-11-19); the finalized code was compared with it but not separately deployed end-to-end. Replies, Dev Tunnels and the Agents window connected to a Codespace were outside that validation. On Windows, the connection and a message exchange were checked in the Windows Sandbox (VS Code 1.144.0, 2026-11-19). On macOS, the User verified on 2026-11-24 that Jarvis worked without issues. WSL and SSH were not verified.

In the editor window, activity icons come from the Agent Host: red cross for Error, blue question mark for Waiting, spinner for Working, none for Idle. Activity takes priority over the recording mark, then the follow-up flag and unread-mail icons that Jarvis PIM adds.

Actors in the ACTORS view sort alphabetically by default. The sort button in the ACTORS title bar cycles through **Alphabetical**, **Priority + Alphabetical** (Error, Waiting, Working, marks, indicators, Idle, then alphabetical on ties), and **Priority + Last Active** (the same priority tiers, breaking ties by most recent session activity) within root Actors and each worktree group, and remembers the choice per workspace across restarts.

Expanding an Actor in ACTORS shows `Context` (renamed from `Files`, listing the Actor's context folder) and at most two collapsed recent-file nodes with a `folder-library` icon: `Today` (`<n> file(s)`, with the `YYYY-MM-DD` date in its tooltip, when today has touched files) and `Older` (`<n> day(s)`, grouping all earlier active local days newest-first with no day cap or settings under `calendar`-icon rows: days of the current month directly, earlier months of the current year as collapsed `YYYY-MM` nodes, and earlier years as collapsed `YYYY` nodes holding their months). Recent files are read lazily from Agent Host session history (`view`, `edit`, `create` tool calls only; shell commands are not tracked), include all existing touched files (including context files, one entry per file per day), and are grouped as a compact relative folder tree plus `External`.

## Agents Window and Known Limits

The User observed Actor chats, messaging and the Kanban board working in the Windows Sandbox on 2026-11-03. Message Flow (**Jarvis: Open Message Flow** and **Jarvis: Open Message Log**) opens in the Agents window via the Command Palette, restores per session, and refreshes on workspace-folder changes while open. Jarvis features offered through the status bar or a tree do not work there: ACTORS activity/mail markers, the PIM mail notification in the tree, and Recorder, which has no UI that can be triggered there. Tree markers, PIM and Recorder support there is on the roadmap; there is no plan yet.

The manual Agent Host scenarios and upgrade cleanup with old hook files were not run in the validation of 0.32.0, and no later run is recorded. See the [Core guide](../../docs/user%20guides/core.md) for the full limitations.

## Upgrading from a Hook-Based Version

Agent hooks and the hook-based **Recently Touched Files** category, its diff/remove/cleanup actions and the time-window setting were removed in 0.32.0; recent-file browsing now reads Agent Host session history under each Actor's `Today` and `Older` nodes. Actor activity still comes from the Agent Host; recording and mail indicators in the editor window are unchanged. Actor tool calls need no external `node` command; Node/npm are still used to build and package the extensions.

On activation, Jarvis removes only `.github/hooks/jarvis-hooks.json`, `jarvis-bridge.mjs`, `jarvis-port`, `bridge.mjs` and `port` in that directory in the first workspace folder. No setting is needed. The directory, other files and old `.jarvis/state/touched-files/` data remain; that data is no longer read. Cleanup failures are logged and retried at the next activation. Existing `jarvis.hooks.autoInstall` and `jarvis.touchedFiles.windowDays` values are ignored.

Full migration details are in the [Getting Started guide](../../docs/user%20guides/getting-started.md#updating-to-the-agent-host-path).

The MCP server is off by default since 0.32.0, including for upgrades without an explicit setting. Set `jarvis.mcp.enabled` to `true` to opt in.

## Requirements

- VS Code 1.144.0 or later; Actor chats additionally require Agent Host support. Live evidence covers Windows on 1.143.1 and clean Actor startup on 1.144.0.

## Source & Issues

- GitHub: <https://github.com/enthali/Jarvis>
- Issues: <https://github.com/enthali/Jarvis/issues>
