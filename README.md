# Jarvis — The Actor Harness

Jarvis runs in the VS Code editor and in VS Code's Agents window, where several
Actor chats can be open side by side. Features that are not yet available in the
Agents window are listed in the [Core guide](docs/user%20guides/core.md#agent-host-environments-and-known-limits).

Jarvis turns chat sessions and agent personas into persistent **actors** with
identity, memory (`context.md`), messaging and scheduling. It is the harness,
not the assistant: the actors do the work. Actors are stored as `actor.yaml`
files in configurable folders. Jarvis is inspired by the Actor model of Hewitt, Bishop and Steiger ([IJCAI 1973](https://www.ijcai.org/Proceedings/73/Papers/027B.pdf)): no global state, each actor keeps its own memory and decides for itself how to respond to messages. It is not a formal implementation of that model; see the [Core guide](docs/user%20guides/core.md#actors).

> **Jarvis PIM: ALPHA.** Email triage is not part of a Jarvis PIM
> release; it remains in an externally maintained skill. Jarvis PIM never sends or deletes mail.

## Getting Started

New to Jarvis? Follow the [Getting Started guide](docs/user%20guides/getting-started.md).

## Release notes

What changed in each version, including upgrade steps, is in the [release notes](docs/releasenotes.md).

## Modules

Jarvis ships as a suite of VS Code extensions — one core harness plus optional
capability modules. Install only what you need.

| Module | Role |
|--------|------|
| **Jarvis Core** | The harness: actors and sessions, inter-actor messaging, reminders, heartbeat scheduler, and the engine |
| **Jarvis PIM** | Personal Information Manager: provider-agnostic categories, tasks, Actor mail indicators, mail handling that never sends or deletes, and calendar access (read, write your own appointments, and propose meetings that only you can send; with **Jarvis PIM Outlook COM** for Outlook Classic) |
| **Jarvis Recorder** | Meeting recording with local speech recognition (Windows only): the transcript lands in the Actor's folder and the Actor is told |
| **Jarvis MCP** | MCP server exposing Jarvis tools over HTTP transport |
| **Jarvis Message Flow** | Interactive visualization and history of inter-actor message traffic |
| **Jarvis Kanban** | Editable kanban board renderer — convention-based YAML discovery, drag-and-drop, optimistic concurrency, and schema validation |

## Features

### Jarvis Core

- **Actors & sessions** — persistent entities with their own `context.md` memory and Agent Host chats. In the editor window, the ACTORS view shows direct child folders with `actor.yaml` and one group node per Git worktree that has Actors; activity states (Error, Waiting, Working) take priority over the recording mark, then the follow-up flag or unread-mail icon that Jarvis PIM adds, and the ACTORS title bar cycles through alphabetical, priority + alphabetical, and priority + last-active sorting (persisted per workspace). See [Core getting started](packages/core/README.md#getting-started) for folders and chat behavior.
- **Heartbeat scheduler** — recurring Actor heartbeats scheduled through VS Code Agent Host automations (`jarvis_registerJob`, `jarvis_removeJob`, `jarvis_listJobs`) using an optional 5-field cron `schedule` or `intervalSec` (default `jarvis.heartbeatInterval`, min 10 s), with run, pause/resume, and cancel controls in the **Heartbeat** view and under each Actor's **Automations** node. Use **Jarvis: List Language Models** or `jarvis_listModels` to inspect the `{ vendor, model }` pairs currently offered by VS Code.
- **Messaging, reminders & LM tools** — an inter-actor inbox (also between workspaces on the same machine) with direct framed delivery (active by default, pauseable per Actor, batched in place while busy) or manual delivery, Agent Host-backed reminders (`jarvis_setReminder`, `jarvis_listReminders`, `jarvis_cancelReminder`), and the Agent Host messaging tools (`jarvis_sendMessage`, `jarvis_listActors`, `jarvis_createActorSession`). Extension tools remain available under package-prefixed references such as `#jarvis_core_listModels`, `#jarvis_core_createActor`, and `#jarvis_kanban_openKanbanBoard` while the chat is open in a window running Jarvis.
- **Resources** — deterministic exclusive-resource mutex across workspace Actors and worktrees, with FIFO waiting, `Resource` inbox wake-ups, five Agent Host tools (`jarvis_acquireResource`, `jarvis_releaseResource`, `jarvis_listResources`, `jarvis_createResource`, `jarvis_deleteResource`), a generated resource catalog instruction, and a **Resources** sidebar view with **Force Release** and **Remove from Queue** (enabled by default; disable with `jarvis.resources.enabled: false`)
- **Module asset provisioning** — `provisionModuleAssets(context, config)` lets any add-on self-install its own bundled Copilot Skills/Instructions into the workspace's `.github/skills/` and `.github/instructions/` on activation; namespaced, idempotent, and orphan-safe, without touching user-authored or other modules' files (direct per-asset toggles warn when an unowned file occupies the target path). Toggle individual assets via each package's `provision.*` checkboxes in Settings (under **Actors** for Core, **Jarvis Kanban** for Kanban) or centrally via `jarvis.provisioning.assets` (`provision.*` checkboxes, module `enabled: false` toggles such as `jarvis.kanban.enabled: false`, and any retained explicit `jarvis.actor.autoProvision: false` opt-out override `jarvis.provisioning.assets`)
- **Actor kernel instructions & meta-skill** — core ships four Git-agnostic bundled Copilot Instructions files (`jarvis-actor.kernel`, `jarvis-actor.memory`, `jarvis-actor.authoring`, `jarvis-actor.resources`) with no Git commit or push rules, plus the `jarvis-actor-building-actor-skills` skill (for creating, refining, or cold-testing private Actor-Skills under `<actor>/skills/<name>/SKILL.md`, shared Actor-Skills under `<actors-folder>/skills/<name>/SKILL.md`, or workspace-wide Copilot skills under `.github/skills/<name>/SKILL.md`, confirming the target tier with the User before writing); provisioned by default, opt out via individual `jarvis.actor.provision.*` checkboxes in Settings under **Actors** (or `jarvis.resources.enabled: false` for `jarvis-actor.resources.instructions.md`) or `jarvis.provisioning.assets` (existing explicit `"jarvis.actor.autoProvision": false` in `settings.json` continues to work)

### Jarvis PIM

- **Categories & tasks** — provider-agnostic Categories view, `.jarvis-task` Task Editor and a Task View (**Jarvis: Open Tasks**) with filters and grouping by Actor, a **Tasks** folder under each Actor, a bell icon for overdue or soon-due tasks, a **Tasks** sidebar view for tasks without an Actor, and a `Lists` filter for task lists, via `JarvisPimApi`; install **Jarvis PIM Outlook COM** (`enthali.jarvis-pim-outlook-com`) for Windows + Outlook Classic integration
- **Actor mail indicators** — flag and mail icons on Actor nodes supplied by registered mail providers (for example Outlook Inbox subfolders or `* <Actor name>` categories matching Actor names via **Jarvis PIM Outlook COM**), with an inline mail or flag button on the row that sends the Actor a configurable message
- **Mail tool** — `#jarvis_pim_mail` lets Actors list, read, search (subject/sender/date), and follow conversations (`thread`, `@Sent` read-only sent items) across registered providers, inspect attachment metadata and save attachments read-only (never opening or executing them), and handle mail (mark read, flag, file into Actor folders, up to 50 mails per call; propose replies that you open as drafts from a small panel, prepare forward drafts), with a bundled `jarvis-pim-mail` skill; it never sends and never deletes mail
- **Calendar tool** — `#jarvis_pim_calendar` lets Actors list calendars and events (`calendars`, `list` with recurring-series expansion, Actor `scope`, and subject/location `query`), read full event details (`get`), open an event on your screen (`reveal`), and open the Calendar view (`open`) across registered providers, limited to the calendars you make visible with the workspace setting `jarvis.pim.calendar.visible` (default: only `@Default` calendars); Actors can also create, update, tag, categorize and delete your own appointments (`create`, `update`, `delete`, `setScope`, `setCategories`; changes are final, no Undo) and propose meetings with participants, meeting changes or cancellations that wait for your **Send to participants** click in the Calendar view; no tool or command can send invitations, cancel meetings for others, or answer them
- **Calendar view** — **Jarvis: Open Calendar** (also a Calendar button in the ACTORS title bar) shows your calendar as a Day, Work Week, Week, Month, or Schedule view in an editor tab, with events colored by Outlook category, a Calendars filter, category and Actor filters, quiet background refresh, **Open in Outlook** from the detail, Actor actions (open its chat, ask it to prepare the meeting), creating, editing and deleting appointments, meetings with participants (resolved in Outlook, Online meeting with Teams link, per-event time zones, single occurrence or whole series), waiting-item review with Send to participants, and Accept, Tentative or Decline on invitations
- **Default PIM Actor (opt-in)** — creates a triage Actor (`jarvis.pim.defaultActor`, off by default; for example `Jarvis` or `Inbox`) with a bundled workflow when you name one that is missing, without starting a chat, and sends it mail sorting findings (conflicts, orphaned assignments) from providers for review; nothing is deleted

### Jarvis Recorder

- Meeting recording from microphone and speaker output with local speech recognition (Windows only); live transcript view, transcript file in the Actor's folder, and a message to the Actor when it is complete

### Jarvis MCP

- Opt-in MCP HTTP transport (`jarvis.mcp.enabled: true`) exposes tools in the Jarvis engine registry, including those contributed by installed modules. The Agent Host messaging and resource tools are not in that registry and are not exposed.

### Jarvis Message Flow

- **Chord diagram** — an interactive D3 visualization of message traffic between actors, with a time-lens slider; click an actor node to open its chat
- **Message history** — a browsable list of all messages behind the diagram

### Jarvis Kanban

- **Convention-based discovery** — place a `kanban.yaml` (or `<name>.kanban.yaml`) in an Actor folder; click it under the Actor's **Context** category in ACTORS, or use **Jarvis: Open Kanban Board** in the Command Palette
- **Editable webview renderer** — GitHub-Projects-shaped schema (`fields[]` + `items[]`; `status` field drives columns); open via the Actor's **Context** category in ACTORS or Command Palette **Jarvis: Open Kanban Board**; drag-and-drop across columns and swimlanes (field or label), a **+** New Card drawer, a Status column filter, newest/oldest sort (newest first by default), an editable card detail pane with full notes and inline delete confirmation, a Refresh button in the editor title bar, and whole-file SHA-256 optimistic concurrency (`version` / `expectedVersion` / `staleRef`)
- **LM tools** — `jarvis_createKanbanBoard(boardName?, ownerName?)` creates the YAML file; `jarvis_verifyKanbanSchema(boardName?, ownerName?)` validates it; `jarvis_openKanbanBoard(boardName?, ownerName?)` opens the webview; `jarvis_updateKanbanItem(itemId, changes, expectedVersion, boardName?, ownerName?)` updates an existing item by its stable integer ID; `jarvis_addKanbanItem`, `jarvis_deleteKanbanItem`, `jarvis_listKanbanItems` (compact by default; `details: true` returns full cards; filters by status, labels and declared fields), `jarvis_listKanbanFilterValues` (status values, single-select field options and labels with card counts, for building filters), and `jarvis_updateKanbanFields` provide full board management (add, delete, query, and update field definitions; reads and writes return `version`, and `update`/`delete`/`fields` require `expectedVersion`)
- **Workspace toggle** — set `jarvis.kanban.enabled: false` to disable Kanban per workspace (live, no reload required): removes Kanban tools, commands, menus, and Jarvis-managed provisioned assets and opens board files as plain text without modifying existing boards

## Configuration

| Setting | Description | Default |
|---------|-------------|---------|
| `jarvis.scanInterval` | Background rescan interval in minutes (0 = disabled) | 2 |
| `jarvis.heartbeatInterval` | Default re-arm interval in seconds for Heartbeat automations (min 10) | 60 |
| `jarvis.gitignore.autoManage` | Maintain a marked region in the workspace `.gitignore` listing Jarvis transient runtime paths. Set to `false` to remove the region. | `true` |
| `jarvis.releaseNotes.showOnUpdate` | Open the release notes in the editor the first time a newly installed Jarvis version runs. | `true` |
| `jarvis.actor.provision.*` | Five checkboxes under **Actors** (`kernel`, `memory`, `authoring`, `resources`, `buildingActorSkills`) controlling each bundled Core instruction/skill. | `true` |
| `jarvis.provisioning.assets` | Map individual provisioned asset names or namespaces to `true`/`false` across Core and add-ons (per-asset `provision.*` checkboxes, module `enabled: false` toggles, and any retained explicit `jarvis.actor.autoProvision: false` opt-out take precedence). | `{}` |

## Installation

**Via GitHub Releases** (recommended):
1. Go to [Releases](https://github.com/enthali/Jarvis/releases)
2. Download `jarvis-<version>.vsix`
3. In VS Code: `Extensions` → `...` → `Install from VSIX...`

**From source**:
```bash
npm install
npm run package
# Then install the generated jarvis-*.vsix via VS Code
```

## Development

```bash
npm install        # Install dependencies
npm run compile    # TypeScript build
npm run watch      # Watch mode
npm run package    # Build .vsix
```

Press **F5** in VS Code to launch the Extension Development Host.

## Documentation

This project uses [syspilot](https://github.com/enthali/syspilot) for requirements engineering.
Published at: https://enthali.github.io/jarvis

- User Stories: `docs/userstories/`
- Requirements: `docs/requirements/`
- Design Specs: `docs/design/`
- Change Documents: `docs/changes/`

## License

MIT
