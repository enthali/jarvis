# Getting Started

Jarvis turns chat sessions into **actors**: persistent entities with their own memory, messaging, and scheduling. This page takes you from installation to your first actor.

## 1. Install

Install **Jarvis Core** (`enthali.jarvis-core`) from the VS Code Marketplace, or install the `.vsix` from [GitHub Releases](https://github.com/enthali/Jarvis/releases) with **Extensions → ... → Install from VSIX...**. VS Code 1.144.0 or later is required.

The other packages are optional add-ons that need Jarvis Core. Install only what you need; see the [Core guide](core.md) for the list.

Actor chats also require an available VS Code Agent Host and an authenticated agent. Jarvis no longer uses the old chat UI as a fallback. The Agent Host path has been exercised on Windows with VS Code 1.143.1 and, for clean Actor startup, 1.144.0.

In GitHub Codespaces, Jarvis can find the VS Code Server Agent Host, and Actor messaging worked there with a discovery prototype. See the [Core guide](core.md) for what was and was not verified in Codespaces.

### Try pre-release versions (optional)

Some versions are published first as a **pre-release**, which only people who opt in receive from the Marketplace. Regular installations are not updated to a pre-release. The release notes mark such a version with `(Pre-Release)` in its heading.

To opt in, open the **Extensions** view, select **Jarvis Core**, and choose **Switch to Pre-Release Version**. Do the same for each Jarvis add-on you have installed: Jarvis Core and every add-on are switched on their own. To go back, choose **Switch to Release Version** on the same extension page. **Jarvis: Show Release Notes** opens the notes of the version you have installed, including a pre-release, and falls back to the list of GitHub releases if it cannot find that version's page.

The GitHub update check does not offer pre-releases. A `.vsix` installed from GitHub Releases follows regular releases only.

### Updating to the Agent Host path

If your project-owned prompts, skills and agent instructions still use the former messaging calls, update them:

| Former call or reference | Current call or action |
|--------------------------|------------------------|
| `jarvis_sendMessage(session, text, senderSession)` / `#jarvis_core_sendMessage` | `jarvis_sendMessage(session, text)`; `session` names one recipient Actor or a list of recipient Actors. The calling Actor chat supplies the sender. |
| `jarvis_receiveMessage(destination)` / `#jarvis_core_receiveMessage` | Removed; messages are delivered directly into the Actor's chat. Pause and resume delivery in the Messages view. |
| `#jarvis_core_listActors` | `jarvis_listActors()`; returns Actor names and short descriptions, not `actor.yaml` path IDs. |
| `jarvis_listChatSessions` / `#jarvis_core_listChatSessions` | No general session-list tool. Use `jarvis_listActors()` for Actors or the Agents window for chats. |
| `jarvis_readMessage`, `jarvis_sendToSession` | Removed; use `jarvis_sendMessage(session, text)`; incoming messages arrive directly in the chat. |
| `jarvis_injectPrompt` / `#jarvis_core_injectPrompt` / **Jarvis: Inject Prompt** | Removed without a general prompt-injection replacement. Open the Actor chat to interact directly. |
| `jarvis.messages.notificationTemplate` | Removed; inbox messages use fixed framing. |

`jarvis_createActorSession(actor)` finds or creates an Actor chat and returns its session address. These three Agent Host messaging tools (and the five resource tools in the [Core guide](core.md)) are not MCP tools. External scripts that previously woke an Actor through MCP messaging can register an Actor Heartbeat (`jarvis_registerJob`) or Reminder (`jarvis_setReminder`), which deliver directly to the Actor's chat via Agent Host automations.

With default provisioning active, Jarvis refreshes the bundled Actor instructions; owners must update hand-maintained copies themselves. The package-prefixed references of other extension tools, such as `#jarvis_core_createActor` and `#jarvis_pim_task`, remain in use.

### Updating from a hook-based version

Jarvis no longer uses agent hooks or requires an external `node` command for Actor tool calls. The hook-based **Recently Touched Files** category and its diff/remove/cleanup actions were removed in 0.32.0; recent-file browsing now reads Agent Host session history under each Actor's **Today** and **Older** nodes (see the [Core guide](core.md)), and Actor activity still comes from the Agent Host.

On activation, Jarvis cleans up its five known legacy files in `.github/hooks/` of the first workspace folder without an opt-in. Automatic cleanup covers only that folder and can fail. If any remain in a project, including another workspace folder, remove only `jarvis-hooks.json`, `jarvis-bridge.mjs`, `jarvis-port`, `bridge.mjs`, and `port` by hand from that project's `.github/hooks/`; keep the directory and all other files. Removal failures are logged and retried on the next activation. The old `.jarvis/state/touched-files/` data is retained but no longer used. Existing `jarvis.hooks.autoInstall` and `jarvis.touchedFiles.windowDays` settings have no effect. See the [Core guide](core.md) for the cleanup details.

The MCP server is disabled by default, including after an upgrade when no explicit `jarvis.mcp.enabled` value is stored. To use it, set `jarvis.mcp.enabled` to `true`. Existing explicit `true` or `false` values still apply; see the [MCP guide](mcp.md).

### Updating with Actor instructions on by default

On the first activation after upgrade, a workspace with no explicit opt-out receives the four Git-agnostic bundled files `jarvis-actor.kernel.instructions.md`, `jarvis-actor.memory.instructions.md`, `jarvis-actor.authoring.instructions.md`, and `jarvis-actor.resources.instructions.md` (while `jarvis.resources.enabled` is `true`) in `.github/instructions/`, plus the `jarvis-actor-building-actor-skills` skill in `.github/skills/`. Any existing explicit `"jarvis.actor.autoProvision": false` in `settings.json` continues to work as an opt-out (removing the provisioned files), setting `jarvis.resources.enabled` to `false` omits and removes `jarvis-actor.resources.instructions.md` on its own, and the `jarvis.actor.provision.*` checkboxes under **Actors** (as well as the central `jarvis.provisioning.assets` map) let you disable or re-enable individual assets per workspace (with a warning if you directly toggle an asset whose target path holds an unowned file).

If a workspace still holds the earlier hyphenated copies (`jarvis-actor-kernel.instructions.md` and siblings), both sets apply (`applyTo: "**"`) and the same rules run twice. Jarvis does not delete files it did not write, so remove the hyphenated copies by hand. `.github/instructions/` is git-ignored, so they are unversioned: save any local edits before removing them, because they cannot be recovered afterwards.

### Updating to 0.31.1

Update tool references in existing prompts to `#jarvis_<package>_<reference>`,
for example `#jarvis_core_createActor`, `#jarvis_pim_task`, and
`#jarvis_pim_category`. The former unprefixed references no longer resolve.
That release left registered tool IDs and MCP tool names unchanged; the later Agent Host migration above changes the messaging interface.

## 2. Open Jarvis

Open the Jarvis view in the activity bar. Jarvis scans its folders and fills the views automatically.

## 3. Check where actors live

Actors are folders with an `actor.yaml` file. By default, new actors are created in `.jarvis/actors` in your workspace, and the `#jarvis_core_createActor` tool uses the same folder. To use another folder, change `jarvis.actors.folder` under **Settings → Extensions → Jarvis**; new actors then go there. Only direct child folders that contain an `actor.yaml` appear in the ACTORS view, plus one group node per Git worktree that has Actors (see "Actors in Git worktrees" in the [Core guide](core.md)).

## 4. Create your first actor

Click **+** in the ACTORS view title bar. Jarvis asks for three things in turn:

1. **A name.** Empty names, path characters, Windows reserved names, and `skills` (case-insensitive, reserved for shared Actor-Skills) are rejected, and so is a name that an existing Actor or folder already uses.
2. **A short description** of the Actor. You must enter one; a blank description is rejected. It becomes the Actor's `summary` and the description of its agent in the agent picker.
3. **A model:** **No model**, or one of the language models available now. Pick **No model** to let the chat use whatever model is selected. Jarvis writes the model you pick as the `model` line of the Actor's agent file. If VS Code does not offer that model to the chat, it ignores the line without an error and the chat's own model is used.

Pressing Escape at any of these steps cancels, and nothing is created. Jarvis then creates the actor folder with its `actor.yaml` and a `context.md` memory file (the name as heading, the description, and a `## Actor-Skills` section with the read-in-full instruction directly under the heading) and opens the Actor's Agent Host chat; `jarvis.actors.openSessionOnCreate` controls the last step.

An agent can do the same with the `#jarvis_core_createActor` tool. It must give a name and a non-blank `summary`, and may give a `model`, which must be one that `jarvis_listModels` returns. A blank summary, or a model that is not available, creates nothing, queues no first message and opens no chat; the answer says why, and for a model it lists the available ones. If an Actor of that name already exists, the answer is `created: false` and nothing changes. To create an Actor inside a Git worktree, see "Actors in Git worktrees" in the [Core guide](core.md).

Actors that were created earlier without a description keep working: when Jarvis prepares a chat for such an Actor, it writes the agent file with the Actor's name as description and no model. A model entry that is already in an agent file is left as it is.

Click an existing Actor or choose **Open** to find its chat or create one.

In the Agents window, tick **Created In > jarvis-core** to include Jarvis-created chats. **Mark done** archives a chat and makes it read-only; Jarvis restores it on opening or message delivery. Only **Delete** removes it. A workspace in a repository subfolder may be labelled **Worktree** without creating a Git worktree.

Jarvis supports Actor chats, messaging, Kanban, and Message Flow (via the Command Palette) in the Agents window. Status-bar and tree features, the PIM mail notification and Recorder do not work there yet; a solution is on the roadmap, with no plan yet. For other module tools, keep the Actor chat open in an editor window running Jarvis. See the [Core guide](core.md) for the observed results, delivery controls and full limitations.

## Where to go next

Each package has its own guide:

- [Core](core.md) — actors, messaging, reminders, heartbeat
- [PIM](pim.md) — categories, tasks, and Actor mail indicators
- [Recorder](recorder.md) — meeting recording and transcripts
- [MCP](mcp.md) — Jarvis tools for external MCP clients
- [Message Flow](flow.md) — message traffic visualization
- [Kanban](kanban.md) — kanban boards for actors
