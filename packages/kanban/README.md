# Jarvis Kanban

Convention-based kanban boards for Jarvis Actors.

## Overview

This package adds kanban board support to Jarvis. An Actor can have one or more
kanban boards defined as YAML files in its folder.

Boards are discovered automatically via convention:
- `kanban.yaml` — default board
- `*.kanban.yaml` — named boards

The board view is editable and writes directly to the YAML file with
comment-preserving atomic writes (on drop, dropdown change, and text-field
blur). Its header offers swimlanes (by another `single_select` field or by
labels), a **Status** filter that hides or shows columns, a **Sort** selector
(**Newest first** by default), and a **+** (**New Card**) drawer. Drag cards
across status columns, `single_select` swimlanes (`Uncategorized` unsets the
field), or `Labels` swimlanes (replacing the source label with the target
label), including diagonal drops in one atomic write. Clicking a card opens an
editable detail pane with full notes and inline **Delete** confirmation.
Concurrent edits are guarded by a whole-file SHA-256 `version` (first 16 hex
chars): stale edits fail with `staleRef`, refresh the view from disk, and show
a dismissible banner. Known limit: an external file-watcher update while typing
in a focused input triggers a redraw and may discard unsaved typing. A board
opened as an editor tab has a **Refresh Kanban Board** button in its title bar.

## Tools

| Tool | Description |
|------|-------------|
| `jarvis_createKanbanBoard` | Creates a new kanban board with a skeleton template |
| `jarvis_verifyKanbanSchema` | Validates a board against the JSON Schema and semantic rules |
| `jarvis_openKanbanBoard` | Opens a board in the interactive webview renderer |
| `jarvis_updateKanbanItem` | Updates an existing item by its stable integer ID (requires `expectedVersion`); live-refreshes any open board webview; values are strings, except `labels`, which takes an array of strings |
| `jarvis_addKanbanItem` | Adds a new item with validated field values (optional `expectedVersion`); auto-assigns next stable ID, so a supplied `id` is rejected |
| `jarvis_deleteKanbanItem` | Removes an item by its stable ID (requires `expectedVersion`) |
| `jarvis_listKanbanItems` | Lists items (returning board `version`), optionally filtered by status, labels or declared fields (`fields`: `single_select` exact option, `text` case-insensitive part of the text); a compact projection (`id`, `name`, `status`, `labels`) by default, `details: true` returns the full items |
| `jarvis_listKanbanFilterValues` | Lists the board `version`, status values (columns, empty ones included), the options of the other `single_select` fields and the labels of a board with the number of cards for each, to build list filters |
| `jarvis_updateKanbanFields` | Adds or removes field definitions or options (requires `expectedVersion`); a field or option still used by items is not removed |

Supply `ownerName` explicitly for every Kanban tool; it is not inferred from the calling session.

The five write tools validate required parameters, types, and unknown parameters
before touching disk, and board-mutating writes validate the resulting board
against the Kanban schema and semantic rules before saving, leaving the file
untouched if a change would introduce a new error. Board reads and writes return
the whole-file SHA-256 `version` (first 16 hex chars); `jarvis_updateKanbanItem`,
`jarvis_deleteKanbanItem`, and `jarvis_updateKanbanFields` require
`expectedVersion` (optional on `jarvis_addKanbanItem`) and fail with `staleRef`
without modifying the file if the board changed on disk. See the
[Kanban guide](https://github.com/enthali/Jarvis/blob/main/docs/user%20guides/kanban.md).

## Board Schema

See `schemas/kanban.schema.json` for the full JSON Schema definition.

A board YAML file has three top-level keys:
- `title` — display title
- `fields` — field definitions (exactly one must be named `status`)
- `items` — board items (cards)

### Field Types

| Type | `options` | Use for |
|------|-----------|--------|
| `single_select` | required — list of option objects (`{ id, name, color? }`) | status columns, priority, category |
| `text` | forbidden | freeform notes, descriptions, URLs |

The `status` field must be `single_select`; its options define the board's columns.

### Item Properties

| Property | Required | Description |
|----------|----------|-------------|
| `id` | yes | Stable integer ID — never reuse |
| `name` | yes | Display title |
| `status` | yes | Must match a `status` field option id |
| `nextId` | no | Next available ID hint for tooling |

Undeclared field keys on items are allowed but produce a validator warning.

## Configuration

While `jarvis.kanban.enabled` is `true` (the default), this extension
self-provisions its bundled Copilot Skill and Instructions files (namespace
`jarvis-kanban`) into the workspace's `.github/skills/` and
`.github/instructions/`, teaching agents how to read and write `kanban.yaml`
boards.

| Setting | Description | Default |
|---------|-------------|---------|
| `jarvis.kanban.enabled` | Turn Kanban on or off for this workspace (live, no window reload required). When `false`, Kanban LM tools, commands, menus, and Jarvis-managed provisioned assets are removed, and board files open as text; existing boards and already-open tabs are left untouched. Replaces the former `jarvis.kanban.autoProvision` setting (no longer read). | `true` |
| `jarvis.kanban.provision.yaml` | Provision `jarvis-kanban.yaml.instructions.md` (requires `jarvis.kanban.enabled`). Unchecking removes any Jarvis-managed copy and overrides `jarvis.provisioning.assets` (warns without touching unowned files). | `true` |
| `jarvis.kanban.provision.board` | Provision the `jarvis-kanban.board` skill (requires `jarvis.kanban.enabled`). Unchecking removes any Jarvis-managed copy and overrides `jarvis.provisioning.assets` (warns without touching unowned files). | `true` |

## Requirements

- Requires `enthali.jarvis-core` extension
