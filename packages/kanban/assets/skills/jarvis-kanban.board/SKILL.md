---
description: "Jarvis Kanban Board — convention-based kanban boards for actors, projects, and events. USE FOR: creating boards, viewing boards, updating items, validating schemas, understanding board structure. DO NOT USE FOR: general task management outside Jarvis entities, editing non-kanban YAML files."
---

# Jarvis Kanban Board

## Tools

These Kanban tools may be deferred when many tools are loaded; if a required tool is not in your tool list, search for it with `tool_search_tool` before reporting it unavailable.

| Tool | Purpose |
|------|---------|
| `jarvis_createKanbanBoard` | Create a new board for an Actor |
| `jarvis_openKanbanBoard` | Open a board in the webview renderer |
| `jarvis_verifyKanbanSchema` | Validate structure and semantics |
| `jarvis_listKanbanItems` | Query items by status/labels/declared fields; compact projection, `details: true` for the full items |
| `jarvis_listKanbanFilterValues` | Status values (columns), options of the other single-select fields and labels with card counts, for building filters |
| `jarvis_addKanbanItem` | Add a new item (auto-assigns id) |
| `jarvis_updateKanbanItem` | Update fields on an existing item by ID |
| `jarvis_deleteKanbanItem` | Delete an item by ID (id is never reused) |
| `jarvis_updateKanbanFields` | Add/remove field definitions or options |

## Owner Resolution

- `ownerName` is always supplied. The calling Actor passes its own name, which it knows from its own agent, to address its own board, and another Actor's name to address that Actor's board.
- A supplied name that matches no discovered Actor, or more than one, returns `{ error: "actor unknown" }`; a call without `ownerName` returns `{ error: "ownerName required" }`.

## Board Anatomy

A board is a YAML file with three required top-level keys:

| Key | Required | Description |
|-----|----------|-------------|
| `title` | yes | Display title for the board |
| `fields` | yes | Array of field definitions (min 1) |
| `items` | yes | Array of board items (cards) |
| `nextId` | no | Next auto-increment ID; when absent, derived as max(existing ids) + 1 |

The `status` field drives the board's columns — its options define the column names and order.

## Field Types

Each field in `fields[]` has a `name` and a `type`:

| Type | `options` | Behaviour |
|------|-----------|-----------|
| `single_select` | **required** | Item value must match one of the declared option names |
| `text` | **forbidden** | Item value is any freeform string, unconstrained |

The `status` field **must** be `single_select` — its options are the columns.

## Item Properties

| Property | Required | Type | Description |
|----------|----------|------|-------------|
| `id` | yes | integer ≥ 1 | Unique, immutable, never reused |
| `name` | yes | string | Item title |
| `status` | yes | string | Must match a `status` field option |
| `labels` | no | string[] | Tags / categories |
| `notes` | no | string | Freeform notes (built-in, always available) |
| *declared field name* | no | string | Value for any user-defined field |

## Pitfalls

1. **Undeclared key is silently ignored.** An item key that matches no declared field is schema-valid, is reported by `jarvis_verifyKanbanSchema` as a *warning* (not an error), and is **never rendered**. Symptom: the board renders, verification looks clean (check the `warnings` array), and the value is absent from the card.
2. **Invalid field type fails structurally.** A `type` other than `single_select` or `text` produces an ajv validation error that does not name the permitted values.
3. **`options` and field type are coupled.** `options` on a `text` field, or missing `options` on a `single_select` field, is a structural error.
4. **`id` is immutable and never reused.** `nextId` must only ever increase.
5. **`status` must be `single_select`** — its options define the board's columns. A `text` status would produce a board with no columns.

## Example

```yaml
title: Sprint Board
nextId: 3
fields:
  - name: status
    type: single_select
    options:
      - name: Backlog
      - name: In Progress
      - name: Done
  - name: priority
    type: single_select
    options:
      - name: Low
      - name: Medium
      - name: High
  - name: rationale
    type: text
items:
  - id: 1
    name: Implement text fields
    status: In Progress
    priority: High
    rationale: GH #57 gap 4 — boards need freeform annotation
  - id: 2
    name: Write documentation
    status: Backlog
    priority: Medium
```

## Workflow

1. **Create** — `jarvis_createKanbanBoard` (returns `path` and `version`)
2. **Add items** — `jarvis_addKanbanItem` (id is auto-assigned, never supply it; optional `expectedVersion` guards against concurrent edits; returns `version`)
3. **Edit items** — `jarvis_updateKanbanItem` with `expectedVersion` from the last read or write to change field values (returns updated `version`)
4. **Delete items** — `jarvis_deleteKanbanItem` with `expectedVersion` from the last read or write (deleted ids are never reused; returns updated `version`)
5. **List/filter** — `jarvis_listKanbanFilterValues` first, to learn the status values (columns, empty ones included), the options of the other `single_select` fields and the labels of the board with their card counts and build a filter; then `jarvis_listKanbanItems` with that filter to inspect the board, ahead of reading the file. Both return `version` for follow-up writes. `fields` narrows by declared fields other than `status`, as `{ fieldName: value }`: a `single_select` value must be a declared option and matches exactly, a `text` value matches as a case-insensitive part of the text, and an item must match every entry; an unknown field or option returns an error, not an empty list. The result is a compact projection by default — `id`, `name`, `status`, `labels` — and `details: true` returns the full contents (every field, notes included) of the matching items only
6. **Manage fields** — `jarvis_updateKanbanFields` with `expectedVersion` to add/remove fields or options
7. **Handle conflicts (`staleRef`)** — if a write returns `code: "staleRef"`, the board changed on disk after your last read; re-read with `jarvis_listKanbanItems` (using the returned `currentVersion` or new `version`), reconcile your change against the latest board state, and retry once.
8. **Verify** — `jarvis_verifyKanbanSchema` — read both `errors` and `warnings`
9. **View** — `jarvis_openKanbanBoard` to render in the webview

**Archiving a large board.** No tool archives, and nothing defines "large": when a board has many finished cards, you decide. Move them to a second board of the same owner named `archive` (file `archive.kanban.yaml`) with the tools above, always passing `ownerName`:

- Once per owner, `jarvis_createKanbanBoard` with `boardName: "archive"`. The answer `board already exists` means the archive board is already there; reuse it.
- Per finished card, read it with `jarvis_listKanbanItems` (`status` set to the finishing status, `details: true`), then `jarvis_addKanbanItem` with `boardName: "archive"` carrying its `name`, `labels`, `notes` and declared-field values, and only then `jarvis_deleteKanbanItem` on the working board. Add comes first: a card added but not yet deleted exists twice, whereas deleting first loses it when the add fails.
- The archived card gets the next `id` of the archive board, because an `id` is never supplied. Keep the former `id` in `notes` so the card can still be found by the number that other text refers to.
- The new board declares only `status` and `priority`. A declared field of the working board that a card uses must be declared on the archive board first with `jarvis_updateKanbanFields`, because `jarvis_addKanbanItem` rejects a key that matches no declared field.
