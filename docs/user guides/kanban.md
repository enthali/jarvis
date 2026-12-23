# Jarvis Kanban

Jarvis Kanban (`enthali.jarvis-kanban`) adds kanban boards to actors. A board is a YAML file in the actor's folder; Jarvis finds it by convention and shows it in an interactive webview. It requires [Jarvis Core](core.md).

## Boards

- `kanban.yaml` is the default board.
- `<name>.kanban.yaml` is a named board.

In the ACTORS view, expand an Actor and its **Context** category, then click `kanban.yaml` or `<name>.kanban.yaml`: the file opens as a board instead of as text. You can also run **Jarvis: Open Kanban Board** in the Command Palette and pick the owner and board. To create a board, right-click an Actor and choose **Add Kanban Board**, or run **Jarvis: Create Kanban Board**. **Open as Text** in the editor title bar shows the YAML.

### Working in the board view

The board view is read-only: nothing you do in it changes the file.

- **Refresh.** In a board opened as an editor tab, the **Refresh Kanban Board** button in the editor title bar, next to **Open as Text**, reads the file again at once. The board normally follows its file by itself; use Refresh when a tab has missed an update. Your filter text, hidden statuses, sort order, swimlane choice, collapsed lanes and open card stay as they are.
- **Swimlanes.** The selector in the board header groups the cards into horizontal lanes across the status columns. Choose `None` (the default), any other `single_select` field (one lane per option, plus `Uncategorized` for cards without a valid value), or `Labels` (one lane per label in alphabetical order, plus `Unlabelled`). A card with several labels appears in each of its label lanes; the column totals still count each card once. Lanes can be collapsed. The choice lasts while the tab is open and starts at `None` again when you reopen it.
- **Status columns.** The **Status** button in the board header opens a list of the board's statuses. Untick a status to hide its column, in the plain view and in every swimlane; tick it again to show it. All statuses start visible, a status added to the board later appears visible, and if you hide every status the board says so instead of showing blank space. The choice lasts while the tab is open and is not written to the board file.
- **Sort order.** The **Sort** selector orders the cards in each column by id: **Newest first** (highest id first, the default) or **Oldest first**. Cards without a numeric id come last either way. The order lasts while the tab is open and does not change the board file.
- **Card details.** Click a card, or focus it and press Enter or Space, to open a read-only detail pane with the card's id, full name, status, labels, the declared fields that have a value, and the complete `notes`, which the card in the column shortens. Close the pane with its **×** button, with Escape, or by clicking the selected card again. If the board file changes while the pane is open it shows the new data, and it closes if the card was deleted.

A board file has three top-level keys: `title`, `fields` (exactly one field named `status`), and `items`. The `status` field is a `single_select`; its options are the board's columns. Each item has a stable integer `id` that is never reused, a `name`, and a `status` that matches an option of the `status` field. Other fields are `single_select` (with `options`) or `text`. Undeclared field keys on items are allowed but produce a validator warning. The full definition is in `schemas/kanban.schema.json`.

## Tools

Supply `ownerName` explicitly for every kanban tool; it is not inferred from the calling session. The board is found by the Actor's name as Jarvis lists it; for an Actor in a Git worktree that is the qualified name, for example `alice@feature-x`. A name that matches no Actor, or more than one, returns `actor unknown`.

| Tool | Purpose |
|------|---------|
| `jarvis_createKanbanBoard` | Create a board with a skeleton template. |
| `jarvis_verifyKanbanSchema` | Validate a board against the JSON Schema and semantic rules. |
| `jarvis_openKanbanBoard` | Open a board in the webview. |
| `jarvis_addKanbanItem` | Add an item with validated field values; the next stable ID is assigned automatically, so supplying an `id` (also inside `fields`) is rejected. `labels` must be an array of strings. |
| `jarvis_updateKanbanItem` | Update an item by its stable ID; an open board refreshes live. Values are strings, except `labels`, which takes an array of strings. |
| `jarvis_deleteKanbanItem` | Remove an item by its stable ID. |
| `jarvis_listKanbanItems` | List items, optionally filtered by status, labels or declared fields. `fields` takes `{ fieldName: value }` for declared fields other than `status`: a `single_select` field must match one of its options exactly, a `text` field matches a part of the text ignoring case, and an item must match every entry; an unknown field or option returns an error, not an empty list. Compact by default (`id`, `name`, `status`, `labels`); `details: true` returns full items. Non-string label entries in a board file are left out of the result. |
| `jarvis_listKanbanFilterValues` | List the status values (empty columns included), the options of the other `single_select` fields and the labels, each with its card count, for building filters. |
| `jarvis_updateKanbanFields` | Add or remove field definitions or options; a field or option still used by items is not removed. |

The five write tools (`jarvis_createKanbanBoard`, `jarvis_addKanbanItem`, `jarvis_updateKanbanItem`, `jarvis_deleteKanbanItem`, and `jarvis_updateKanbanFields`) check required parameters, types, and unknown parameters before touching disk and return a clear `{ error }` naming the offending parameter. Before writing a changed board, the four board-mutating tools validate the resulting board against the Kanban schema and semantic rules; if the change would introduce a new error, the write is refused and the board file stays untouched (existing errors and warnings on an imperfect board do not block maintenance).

## Archiving finished cards

No tool archives cards, and nothing defines when a board is "large". The convention the bundled skill teaches agents is to move finished cards to a second board of the same owner named `archive` (file `archive.kanban.yaml`), using the existing tools. A card is added to the archive board before it is deleted from the working board, so a failed step never loses it. It gets a new `id` on the archive board; the agent keeps the old `id` in `notes`. A new board declares only `status` and `priority`, so a declared field that the cards use must be added to the archive board first with `jarvis_updateKanbanFields`.

## Agent instructions

While `jarvis.kanban.enabled` is `true` (the default), the package installs its bundled Copilot skill and instructions (namespace `jarvis-kanban`) into `.github/skills/` and `.github/instructions/`. They teach agents how to read and write `kanban.yaml` boards. If Actors work in Git worktrees, the same files are provisioned into each worktree that has an Actor, before its first chat starts; see "Actors in Git worktrees" in the [Core guide](core.md).

## Configuration

In **Settings**, these settings are listed under **Jarvis Kanban**.

| Setting | Default | Description |
|---------|---------|-------------|
| `jarvis.kanban.enabled` | `true` | Turn Kanban on or off for this workspace (takes effect live without a window reload). When `false`, Kanban LM tools, commands, menus, and Jarvis-managed provisioned assets (workspace root and worktrees) are removed, and `kanban.yaml` / `*.kanban.yaml` files open as plain text; existing board files and already-open editor tabs are left untouched. Replaces the former `jarvis.kanban.autoProvision` setting, which is no longer read. |
| `jarvis.kanban.provision.yaml` | `true` | Provision `jarvis-kanban.yaml.instructions.md` (requires `jarvis.kanban.enabled`). Unchecking removes any Jarvis-managed copy and overrides `jarvis.provisioning.assets` (warns without touching if an unowned file exists at the path). |
| `jarvis.kanban.provision.board` | `true` | Provision the `jarvis-kanban.board` skill (requires `jarvis.kanban.enabled`). Unchecking removes any Jarvis-managed copy and overrides `jarvis.provisioning.assets` (warns without touching if an unowned file exists at the path). |
