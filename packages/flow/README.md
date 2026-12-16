# Jarvis Message Flow

An interactive D3 chord-diagram visualization of inter-agent message traffic, plus a message log viewer. Both are sourced from the Jarvis message archive, `.jarvis/messages/archive/`, which holds one file per archived message (delivered messages, outgoing cross-workspace sends, and—when enabled in Jarvis Core—delivered Reminders, Heartbeats, and User prompts; the diagram loads the most recent 30 entries by default, expandable via the **+30** button).

## Features

- Open the diagram via the icon button on the Messages tree-view title bar, or **Jarvis: Open Message Flow** in the Command Palette (including in the VS Code Agents Window)
- **Agents Window support**: open Message Flow and Message Log on demand from the Command Palette in a fresh session; returning to a session that saved either panel restores it automatically, and while a panel remains open it refreshes on workspace-folder changes (resolving linked Git worktrees to the main repository root, resetting the **+30** cap / **Time lens** or scroll position when switching repositories, and showing a clean empty state when no workspace is accessible)
- Nodes are sessions/actors, edges are message counts between them; the diagram scales its ring to fit long labels when space permits and shortens labels with `…` in narrow panes (the hover tooltip still shows the full name)
- **Time lens**: a two-handle range slider indexed by message rank (newest = rank 1) narrows the diagram to a window of messages. The handles never cross and can be moved with mouse or keyboard. Dragging a handle shows a tooltip with the message's timestamp. Leaving the start handle at rank 1 keeps the view live-tracking new messages; moving it anchors the window to a specific message instead
- **+30** button loads another 30 older messages from the archive (30 → 60 → 90 → ...) so the lens can reach further back; the larger load is not kept when the diagram is closed
- Hover an edge or a node for message count, time range, and a shortened sample of the message text
- **Message log viewer** (**Jarvis: Open Message Log**, or the icon button next to the diagram button on the Messages title bar): every archived message, newest first, updating as soon as new messages are archived while scrolled to the top. Both panels open at once without blocking the editor, even with a large archive. Metadata-only entries (such as User prompts while `jarvis.messages.logUserPromptContent` is `false`) show `(content not logged)` and omit **Requeue**. **Requeue** on an entry copies that message back into the inbox for its original recipient (same sender and timestamp, archive unchanged) and shows a notification on success or failure; entries addressed to another workspace omit **Requeue**
- Click an Actor node to open its existing Agent Host chat; this does not create a missing chat (open the Actor from ACTORS for that)

The diagram opens as an editor tab in the same fixed column used for entity docs (`context.md`, YAML config, agent files) — if you only have 2 editor columns open, the diagram and entity docs share that second column until you open a third.

## Requirements

- `enthali.jarvis-core` (Jarvis Core) must be installed, with `jarvis.messages.enabled` set to `true` and `jarvis.messages.logging` on (the default), because the diagram and the log viewer read the message archive, which fills when a message is received or sent to another workspace.
