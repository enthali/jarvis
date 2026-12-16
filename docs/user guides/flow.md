# Jarvis Message Flow

Jarvis Message Flow (`enthali.jarvis-flow`) is an interactive D3 chord diagram of message traffic between actors and sessions, plus a message log viewer. Both read the message archive (`.jarvis/messages/archive/`, one file per message), so it requires [Jarvis Core](core.md) with `jarvis.messages.enabled` set to `true` and `jarvis.messages.logging` on (the default). A local message appears there once it has been delivered to the receiving Actor's turn (or drained manually with `jarvis_receiveMessage`); a message that is still waiting is in the Messages view only. When `jarvis.messages.logging` is on, the archive also records delivered Reminders (`jarvis.messages.logReminders`), delivered Heartbeats (`jarvis.messages.logHeartbeats`), and User prompts (`jarvis.messages.logUserPrompts`, metadata-only unless `jarvis.messages.logUserPromptContent` is enabled). An outgoing message to another workspace is also written to the sending workspace's archive when sent, so the diagram and log show both directions of a cross-workspace conversation. If the archive is empty or missing, the diagram shows an empty state instead of an error. Both panels open at once without blocking the editor, even with a large archive, and new messages show up as soon as they are archived. The very first load of the Message Log reads the whole archive once; after that only new messages are read.

## Open the diagram

Use the icon button **Jarvis: Open Message Flow** in the title bar of the Messages view, or run **Jarvis: Open Message Flow** from the Command Palette (including in the VS Code Agents Window, where the Messages sidebar view is not shown). The diagram opens as an editor tab in the same column that holds entity documents (`context.md`, YAML files, agent files).

## Agents Window and workspace following

In the VS Code Agents Window, panels are saved per session in VS Code's working set:

- **Per-session restoration.** Open **Jarvis: Open Message Flow** or **Jarvis: Open Message Log** on demand in a fresh session (a session without saved panels starts with them closed). Returning to a session that previously had either panel open restores it automatically with that session's resolved workspace.
- **Folder changes while open.** While a panel remains open and the active workspace folder changes, it reloads automatically—resolving linked Git worktrees to the main repository root so the diagram, log viewer, and **Requeue** use the shared `.jarvis/messages/archive/` and `.jarvis/messages/inbox/`. Switching to a different repository resets the diagram's **+30** cap and **time lens** (and resets the log viewer's scroll position and resumes live refresh), while switching between worktrees of the same repository refreshes data without resetting your lens or scroll position.
- **No workspace.** Sessions without an accessible workspace show a clean empty state without errors.

## Read the diagram

- Nodes are sessions and actors; edges are message counts between them. The diagram scales its ring to fit long actor labels when the pane allows, and shortens labels with `…` in narrow panes while keeping the full name in the hover tooltip.
- Hover an edge or a node for the full actor name (on nodes), message count, the time range, and a shortened sample of the message text. A node counts the messages it sent and received and samples the newest one; an edge covers the messages between its two nodes.
- Click an Actor node to open its existing Agent Host chat. A missing chat is not created by this click; open the Actor from ACTORS to create it.
- The diagram loads the most recent 30 messages from the archive. The **+30** button loads 30 older ones at a time (30, 60, 90, ...); the larger load is forgotten when you close the diagram.
- The **time lens** is a two-handle range slider indexed by message rank (newest = rank 1). It narrows the diagram to a window of messages; dragging a handle shows the timestamp of that message. The handles never cross: moving one past the other moves the other along. You can move them with the mouse or the keyboard. While the start handle stays at rank 1, the view follows new messages; moving it anchors the window to a specific message.

## Read the message log (archive)

Use the icon button **Jarvis: Open Message Log** next to it in the title bar of the Messages view, or run **Jarvis: Open Message Log**. The log viewer lists every message of the archive, newest first, with sender, recipient, date and time, and the full message text.

- While the list is scrolled to the top, new entries appear by themselves. Scrolling down freezes the list so nothing shifts while you read; **Jump to Top** (shown only when you are not at the top) scrolls back and resumes updating.
- Metadata-only entries archived without prompt text (for example User prompts while `jarvis.messages.logUserPromptContent` is `false`) show `(content not logged)` and omit **Requeue**.
- **Requeue** on an entry copies that message back into the inbox of this workspace for its original recipient, with the original sender and timestamp, as a new file. It is a redelivery, not a new send, so the archive is not changed. You can requeue the same entry more than once. A notification confirms the requeue, or reports the error if it could not be written (for example, when no workspace is open). Entries addressed to an Actor in another workspace do not show **Requeue**, because requeueing only redelivers into this workspace's inbox.

## Configuration

This package has no settings of its own. It depends on `jarvis.messages.enabled` and `jarvis.messages.logging` from [Jarvis Core](core.md).
