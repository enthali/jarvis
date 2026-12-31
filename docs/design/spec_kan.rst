Kanban Design Specifications
=============================

.. design:: Kanban Board YAML Schema
   :id: DES_KAN_SCHEMA
   :status: implemented
   :details: REQ_KAN_SCHEMA; REQ_KAN_TEXTFIELD

   **Description:**
   JSON Schema ``schemas/kanban.schema.json`` defining the structure of a
   kanban board YAML file.

   **Schema** (JSON Schema draft-07):

   .. code-block:: json

      {
        "$schema": "http://json-schema.org/draft-07/schema#",
        "$id": "https://github.com/jarvis/schemas/kanban.schema.json",
        "title": "Jarvis Kanban Board",
        "description": "Schema for kanban.yaml — a Jarvis kanban board definition.",
        "type": "object",
        "required": ["title", "fields", "items"],
        "additionalProperties": false,
        "properties": {
          "title": {
            "type": "string",
            "description": "Display title for the kanban board.",
            "minLength": 1
          },
          "nextId": {
            "type": "integer",
            "description": "Next auto-increment ID for new items.",
            "minimum": 1
          },
          "fields": {
            "type": "array",
            "description": "Field definitions. Exactly one must be named 'status'.",
            "minItems": 1,
            "items": {
              "type": "object",
              "required": ["name", "type"],
              "additionalProperties": false,
              "properties": {
                "name": {
                  "type": "string",
                  "minLength": 1
                },
                "type": {
                  "type": "string",
                  "enum": ["single_select", "text"]
                },
                "options": {
                  "type": "array",
                  "minItems": 1,
                  "items": {
                    "type": "object",
                    "required": ["name"],
                    "additionalProperties": false,
                    "properties": {
                      "name": {
                        "type": "string",
                        "minLength": 1
                      },
                      "color": {
                        "type": "string",
                        "description": "CSS color value for column header or badge."
                      }
                    }
                  }
                }
              },
              "allOf": [
                {
                  "if": {
                    "properties": { "type": { "const": "single_select" } },
                    "required": ["type"]
                  },
                  "then": { "required": ["options"] }
                },
                {
                  "if": {
                    "properties": { "type": { "const": "text" } },
                    "required": ["type"]
                  },
                  "then": { "not": { "required": ["options"] } }
                }
              ]
            }
          },
          "items": {
            "type": "array",
            "description": "Board items (cards).",
            "items": {
              "type": "object",
              "required": ["id", "name", "status"],
              "properties": {
                "id": {
                  "type": "integer",
                  "description": "Unique item identifier (auto-assigned, immutable).",
                  "minimum": 1
                },
                "name": {
                  "type": "string",
                  "minLength": 1
                },
                "status": {
                  "type": "string",
                  "description": "Must match an option of the 'status' field."
                },
                "labels": {
                  "type": "array",
                  "items": { "type": "string" }
                },
                "notes": {
                  "type": "string"
                }
              },
              "additionalProperties": {
                "type": "string",
                "description": "Values for user-defined single_select or text fields."
              }
            }
          }
        }
      }

   **Item IDs:**

   * Each item has an ``id`` field (integer, >= 1, unique within the board).
   * ``id`` IS in the JSON Schema ``required`` array (alongside ``name`` and
     ``status``). Items without ``id`` are structurally invalid per JSON
     Schema and will fail ``jarvis_verifyKanbanSchema``.
   * The board tracks a top-level ``nextId`` counter (integer). When a new
     item is created, it is assigned ``id = nextId`` and ``nextId`` is
     incremented. IDs are never reassigned or reused after deletion.
   * ``nextId`` is NOT in the JSON Schema ``required`` list — boards without
     it derive the next ID as ``max(existing ids) + 1`` (or ``1`` if empty).

   **Design decisions:**

   * ``additionalProperties`` on items is ``{ "type": "string" }`` — allows
     arbitrary field values without enumerating them in the schema. Semantic
     validation (field name exists, value matches an option) is handled by
     ``DES_KAN_VERIFY``.
   * ``status`` is NOT structurally enforced as a required field name in
     ``fields`` — this is a semantic constraint checked by the verify tool.
     This keeps the JSON Schema simple and the YAML easy to author.
   * ``color`` is optional on field options; when absent the renderer picks
     a default from the VS Code theme palette.
   * (``kanban-skill-content`` CR, GH #57) ``options`` is bound to ``type`` by
     an ``if``/``then`` pair rather than left merely optional: required for
     ``single_select``, forbidden for ``text``. Leaving it optional would let a
     ``text`` field carry an option list that nothing reads — accepted, ignored,
     and invisible, which is the same silent-acceptance failure mode GH #57 was
     filed about.
   * (``kanban-skill-content`` CR) The structural schema still cannot express
     "the ``status`` field must be ``single_select``", because it cannot reach
     across array elements to the one named ``status``. That stays a semantic
     check in ``DES_KAN_VERIFY``, consistent with how ``status``'s existence is
     already handled.

   **Schema bundling:**

   The authoritative source is ``schemas/kanban.schema.json`` (monorepo root,
   used by docs and tooling). The kanban package MUST also bundle a local copy
   at ``packages/kanban/schemas/kanban.schema.json`` so that:

   * ``package.json`` ``yamlValidation.url`` can use a package-relative path
     (``./schemas/kanban.schema.json``) — required for VSIX packaging.
   * ``loadSchema()`` in the verify tool resolves relative to the extension's
     install path (``context.extensionUri``), not the workspace root.

   A ``prebuild`` step in ``build.js`` copies the root schema into
   ``packages/kanban/schemas/`` to keep the two in sync.

   **Acceptance Criteria:**

   * AC-1: ``schemas/kanban.schema.json`` validates all example boards from
     ``testdata/kanban/``.
   * AC-2: The schema rejects YAML with missing ``title``, ``fields``, or
     ``items``.
   * AC-3: The schema rejects items missing ``id``, ``name``, or ``status``.
   * AC-4: ``packages/kanban/schemas/kanban.schema.json`` exists as a
     package-local copy, kept in sync by ``build.js``.
   * AC-5: ``id`` is validated as integer >= 1.
   * AC-6: (``kanban-skill-content`` CR) ``fields[].type`` accepts ``text``.
   * AC-7: (``kanban-skill-content`` CR) A ``single_select`` field without
     ``options`` is rejected; a ``text`` field with ``options`` is rejected.
   * AC-8: (``kanban-skill-content`` CR) Every board under ``testdata/kanban/``
     that validated before this change still validates — the schema change is
     additive.


.. design:: Kanban Board Renderer
   :id: DES_KAN_RENDERER
   :status: implemented
   :details: REQ_KAN_RENDERER; REQ_KAN_TEXTFIELD
   :links: DES_KAN_SCHEMA

   **Description:**
   A VS Code Webview Panel / Custom Readonly Editor that renders a kanban board
   from a parsed YAML file. The renderer loads bundled JS and a dedicated CSS
   stylesheet (``out/webview/kanban.js`` and ``out/webview/kanban.css``), built
   by ``webview-build.js`` (same pattern as ``packages/pim``).

   **Architecture:**

   * **Extension side** (``src/kanbanPanel.ts`` and ``src/kanbanEditorProvider.ts``):
     reads and parses the YAML file, posts the board data to the webview via
     ``webview.postMessage``, and loads both ``out/webview/kanban.js`` and
     ``out/webview/kanban.css`` (with CSP ``style-src ${webview.cspSource} 'unsafe-inline'``
     so dynamic YAML column accent colors continue to work). Both hosts share
     the exact same stylesheet and root layout rules (fixing the prior
     ``overflow: auto`` divergence on ``kanbanEditorProvider.ts``).
   * **Webview build** (``webview-build.js``): bundles ``webview/kanban.ts`` to
     ``out/webview/kanban.js`` and ``webview/kanban.css`` to
     ``out/webview/kanban.css`` (required because ``webview/`` is excluded from
     the VSIX by ``.vscodeignore``).
   * **Webview side** (``webview/kanban.ts`` + ``webview/kanban.css``):
     receives board data (including ``version``), renders header controls
     (including ``+`` New Card), columns/lanes, draggable cards, conflict
     banner, and the editable card detail pane (``DES_KAN_EDIT``), using VS
     Code theme tokens and the Calendar/Tasks visual style
     (``packages/pim/webview/tasks.css`` and ``calendar.css`` conventions:
     crisp toolbar, ``color-mix`` active states, rounded popovers/badges,
     subtle shadows, dark/light/high-contrast ``color-scheme``).

   **Rendering rules:**

   * One column per ``status`` field option, ordered as defined in YAML.
   * Column header shows the option name and item count. Uses ``color`` from
     the option definition (or a VS Code theme default) as header accent.
   * Cards show: ``#id`` prefix (e.g. ``#4 \u00b7 Item title``), ``name``
     (bold), ``labels`` (as colored badges), other field values (as key:
     value pairs), ``notes`` (as smaller text below).   * (``kanban-skill-content`` CR) Values of declared ``text`` fields render as
     labelled ``name: value`` pairs, in the same place as other declared field
     values. They are labelled because, unlike ``notes``, they have a name that
     carries the meaning — an unlabelled ``rationale`` is indistinguishable from
     an unlabelled ``blocker``. Only keys matching a declared field are rendered;
     an undeclared key is still skipped, which is the behaviour GH #57 found
     surprising and which the skill must therefore document
     (``REQ_KAN_SKILLCONTENT`` AC-3).   * Empty columns are shown (with a "No items" placeholder).

   **Filtering:**

   * A filter bar at the top of the webview with placeholder text
     "Filter items...".
   * Filter input is plain text substring matching (no special syntax).
   * Case-insensitive. Empty input shows all items.
   * Match is tested across: ``id`` (matched as ``#N`` or plain ``N``),
     ``name``, all field values (``status``, ``priority``, any user-defined
     field), ``labels`` entries, and ``notes``.
   * Cards not matching are hidden; columns with no visible cards show the
     "No items" placeholder.
   * Filter state is local to the webview instance (not persisted).
   * Grouping the filtered cards into lanes is specified by ``DES_KAN_LANES``; the
     text filter and status column visibility filter are applied first.

   **Status Column Visibility Filter** (``kanban-filter-detail-sort`` CR):

   * Module state: ``hiddenStatuses = new Set<string>()`` (in-memory only, never
     persisted or sent to the host). Using a hidden set ensures newly added
     statuses in a refreshed board appear visible by default; stale names are
     ignored/pruned on render.
   * Header control: multi-select trigger button ``#kanban-status-filter``
     (showing active styling and ``visible/total`` badge when filtered) toggling
     popover ``#kanban-status-popover`` styled after ``.task-popover``.
   * Popover lists one checkbox row per declared ``status`` option in YAML order
     (with optional color swatch and card count), plus ``All`` and ``None`` quick
     actions. Dismisses on outside click or ``Escape``.
   * ``visibleOptions = statusField.options.filter(o => !hiddenStatuses.has(o.name))``.
     When ``visibleOptions`` is empty, render an empty-state message inside the
     board body (e.g. ``"All status columns are hidden. Use the Status filter to show columns."``).

   **Sort Order** (``kanban-filter-detail-sort`` CR):

   * Module state: ``sortOrder: 'desc' | 'asc' = 'desc'`` (default descending by
     ``id``; in-memory only, never persisted or sent to the host).
   * Header control: ``<select id="kanban-sort">`` offering descending (newest
     first, default) and ascending (oldest first).
   * Comparator: numeric ``id`` compared by ``b.id - a.id`` (``desc``) or
     ``a.id - b.id`` (``asc``). Cards without a numeric ``id`` always sort after
     cards with a numeric ``id`` in both directions. Ties preserve original YAML
     array order (stable sort). Never mutates ``board.items``. Applied in both
     standard columns and swimlane cells.

   **Read-Only Card Detail Pane** (``kanban-filter-detail-sort`` CR):

   * Module state: ``selectedItemKey: string | null = null`` (keyed by
     ``id:<id>`` when numeric ``id`` is present, fallback to array index).
     In-memory only; never persisted or sent to the host.
   * Activation: each rendered card carries ``data-item-key``,
     ``tabindex="0"``, and ``role="button"``; click or ``Enter``/``Space``
     toggles selection. Re-clicking the selected card, clicking close button
     ``#kanban-detail-close``, or pressing ``Escape`` clears selection and
     closes the pane.
   * Content: read-only ``<aside class="kanban-detail">`` showing ``#id``
     (when present), full wrapped ``name``, colored ``status`` pill, all
     ``labels``, all declared non-empty field values (same declared-field rule
     as cards), and full untruncated ``notes`` (``white-space: pre-wrap;
     overflow-wrap: anywhere``). Card previews in columns/lanes keep their
     existing 30-char truncation with hover tooltip (AC-7).
   * Refresh handling: if a subsequent ``board`` message still contains the
     selected item, keep the pane open and re-render it with updated data; if
     removed, clear ``selectedItemKey`` and close the pane.
   * Layout: ``.kanban-body`` is a horizontal flex row (``flex: 1; min-height: 0;
     display: flex; overflow: hidden``) containing the board area (``flex: 1;
     min-width: 0; min-height: 0``) and optional ``.kanban-detail``
     (``width: 320px; max-width: 45%; flex-shrink: 0; overflow-y: auto``).
     Both scroll independently inside their own bounds, preserving AC-8.

   **Layout** (``kanban-pinned-horizontal-scrollbar`` CR): the page is a column
   of fixed height, so the view never scrolls as a whole and the scrollbars belong
   to the board areas (defined in ``webview/kanban.css``):

   * ``html`` and ``body`` fill the view; ``#kanban-root`` is a flex column with
     ``width: 100%``, ``height: 100%``, and ``overflow: hidden``.
   * The header (title, filter, status filter, sort, lanes selector) keeps its
     natural height. The ``.kanban-body`` wrapper below it takes the rest with
     ``flex: 1``, ``min-height: 0``, ``display: flex``, and ``overflow: hidden``;
     it has no height computed from a fixed header height (the former
     ``calc(100% - 50px)``).
   * Columns container: ``flex: 1``, ``min-width: 0``, ``min-height: 0``,
     ``box-sizing: border-box``, ``overflow-x: auto``, and ``overflow-y: hidden``;
     each column scrolls vertically on its own, so the horizontal scrollbar lies
     at the bottom edge of the area.
   * Lanes container: ``flex: 1``, ``min-width: 0``, ``min-height: 0``,
     ``box-sizing: border-box``, and ``overflow: auto``; the lanes scroll
     vertically and horizontally as one grid, with the status header row.

   **File watching:**

   * The extension registers a ``vscode.workspace.onDidSaveTextDocument``
     listener scoped to the board file path.
   * On save, re-read and re-parse the YAML, post updated data to webview.

   **Acceptance Criteria:**

   * AC-1: Columns match ``status`` field options in order.
   * AC-2: Cards are placed in the correct column.
   * AC-3: Plain-text substring filter matches across id, name, field values,
     labels, and notes (case-insensitive).
   * AC-4: Any write to the board file triggers a live update of the rendered
     board. Three trigger sources are supported: (1) VS Code editor save
     (``onDidSaveTextDocument``), (2) filesystem watcher
     (``createFileSystemWatcher`` — catches ``fs.writeFile`` from LM tools),
     (3) direct ``refreshKanbanPanel()`` call from ``jarvis_updateKanbanItem``
     after writing.
   * AC-5: Uses VS Code theme colors (dark/light/high-contrast).
   * AC-6: Cards display ``#id`` prefix before the item name.
   * AC-7: ``notes`` text longer than 30 characters SHALL be truncated with
     an ellipsis (``…``) on the card; the full text SHALL be shown as a native
     browser tooltip (HTML ``title`` attribute) on hover. Underlying data is
     not modified.
   * AC-8: (``kanban-pinned-horizontal-scrollbar`` CR) The page has no vertical
     scrollbar of its own, in the standard and the lanes layout. With columns wider
     than the view, the horizontal scrollbar is at the bottom edge of the view and
     a column taller than the view scrolls inside itself; in the lanes layout the
     lanes area scrolls and the page does not.
   * AC-9: (``kanban-filter-detail-sort`` CR) ``hiddenStatuses`` toggles status
     columns dynamically in both standard and swimlane views without modifying
     the board file or messaging the host; newly added statuses appear visible
     on refresh; hiding all statuses displays the empty-state message.
   * AC-10: (``kanban-filter-detail-sort`` CR) ``sortOrder`` defaults to
     ``'desc'`` (highest numeric ``id`` first), switches to ``'asc'``, places
     cards without numeric ``id`` last in both directions, preserves YAML order
     on ties, and applies in both standard and swimlane views without mutating
     ``board.items``.
   * AC-11: (``kanban-filter-detail-sort`` CR) Clicking or keyboard-activating a
     card opens the read-only ``.kanban-detail`` pane showing full untruncated
     ``notes`` and declared fields (leaving card previews truncated per AC-7);
     closing works via ``#kanban-detail-close``, ``Escape``, or re-clicking the
     selected card; refreshes update open details or close the pane if the card
     is removed.
   * AC-12: (``kanban-filter-detail-sort`` CR) Both ``kanbanPanel.ts`` and
     ``kanbanEditorProvider.ts`` load ``out/webview/kanban.css`` built by
     ``webview-build.js``, sharing Calendar/Tasks theme styling and AC-8 layout
     rules.


.. design:: Convention-Based Board Discovery
   :id: DES_KAN_DISCOVER
   :status: implemented
   :details: REQ_KAN_DISCOVER; REQ_KAN_UX
   :links: DES_ENG_ACTORLIST

   **Description:**
   Board discovery scans the folders of all Actors for ``kanban.yaml`` and
   ``*.kanban.yaml`` files. The result drives the command palette pickers.
   The tools do not use it: they resolve ``ownerName`` through
   ``api.listActors()`` and build the board path in that Actor's folder
   (``DES_KAN_CREATE`` steps 1–2).

   **Discovery mechanism:**

   .. code-block:: typescript

      function discoverBoards(): { owner: string; folder: string; files: string[] }[] {
          return api.listActors()
              .map(a => ({ owner: a.name, folder: a.folder, files: scanActorFolder(a.folder) }))
              .filter(b => b.files.length > 0);
      }

   ``scanActorFolder`` lists the folder once with ``fs.readdirSync`` and keeps
   ``kanban.yaml`` and names ending in ``.kanban.yaml`` (Actor folders are
   small). The index is a module-level map that is rebuilt from
   ``api.listActors()`` at activation, before every Command Palette query and
   after a board is created, so every query sees the current Actors and files
   and the index follows Actor rescans and board file creation or deletion
   without a subscription (``REQ_KAN_DISCOVER`` AC-4). The kanban module
   registers no tree decorator and does not mark Actor nodes.

   **Acceptance Criteria:**

   * AC-1: Only folders returned by ``api.listActors()`` are scanned.
   * AC-2: A deleted board file disappears from the next query.
   * AC-3: The index is queryable by the command handlers (the Command Palette
     open and create commands).


.. design:: Kanban Board UX Entry Points
   :id: DES_KAN_UX
   :status: implemented
   :details: REQ_KAN_UX
   :links: DES_KAN_DISCOVER; DES_KAN_RENDERER

   **Description:**
   Boards are opened from the Actor's "Files" category (``DES_KAN_FILEOPEN``)
   or from the command palette. There is no inline board button on Actor
   nodes.

   **Command palette — Open:**

   ``Jarvis: Open Kanban Board`` (``jarvis.openKanbanBoard`` without
   arguments):

   * Query the board index for all owners with boards.
   * Present a Quick Pick of owners (with board count).
   * If the selected owner has one board → open. Multiple → second Quick Pick.

   **Command palette — Create:**

   ``Jarvis: Create Kanban Board`` (``jarvis.createKanbanBoard``):

   1. Present a Quick Pick of all Actors (``api.listActors()``, label = name,
      description = summary).
   2. Show an InputBox prompting for a board name (empty → default
      ``kanban.yaml``; ``"sprint"`` → ``sprint.kanban.yaml``). Invalid
      characters (path separators, ``* ? " < > |``) are rejected inline.
   3. Resolve filename via the same normalization as ``DES_KAN_CREATE``
      step 2.
   4. If the resolved file already exists → show a warning and abort.
   5. Write the skeleton YAML — its ``title`` is the owner label (the Actor
      name; the Actor folder name from the context menu), followed by
      ``" — <board name>"`` for a named board — and refresh the board index.

   **Acceptance Criteria:**

   * AC-3: Command palette lists all board owners.
   * AC-4: Command is contributed from the kanban package's ``package.json``.
   * AC-5: Create command prompts for board name; empty input yields ``kanban.yaml``.
   * AC-6: Create command rejects board names containing path separators or
     OS-reserved characters.
   * AC-7: Right-click context menu on Actor nodes (contextValue
     ``jarvisActor``, group ``kanban@1``) shows "Add Kanban Board"
     (``REQ_KAN_UX`` AC-6). The ``when`` clause is
     ``viewItem =~ /^jarvis(Session|Project|Event)/ || viewItem == jarvisActor``:
     the first alternative matches node kinds that existed before Actors became
     the one entity, and core now emits only ``jarvisActor``; no Files node
     (``jarvisActorFile*``) matches. Handler: same flow as Command Palette
     create (InputBox for board name → write skeleton), but skips the owner
     Quick Pick — uses the right-clicked Actor directly; the tree node's ``id``
     is the path of the Actor's ``actor.yaml``, so the board goes into the
     directory of that path.


.. design:: jarvis_createKanbanBoard Tool
   :id: DES_KAN_CREATE
   :status: implemented
   :details: REQ_KAN_CREATE; REQ_ENG_TOOLREF
   :links: DES_ACTOR_WHOAMI; DES_KAN_SCHEMA; DES_ENG_ACTORLIST; DES_ACTOR_SCANNER

   **Description:**
   Register ``jarvis_createKanbanBoard`` via ``api.registerTool()`` in the
   kanban package's ``extension.ts``.

   **Input schema:**

   .. code-block:: typescript

      {
        boardName?: string;   // omit or empty → "kanban.yaml"
        ownerName: string;    // required; the calling Actor passes its own name
      }

   **Algorithm:**

   1. **Resolve owner:** ``ownerName`` missing or empty → return
      ``{ error: "ownerName required" }`` (``REQ_KAN_CREATE`` AC-3).
      Otherwise filter ``api.listActors()`` by exact ``name``. Unless exactly
      one Actor matches → return ``{ error: "actor unknown" }``; a name
      carried by several Actors is unresolved, never the first match
      (``REQ_ACTOR_SCHEMA`` AC-7, the rule of ``DES_ACTOR_SCANNER``
      ``resolveName``). The calling Actor passes its own name, which it knows
      from its agent (``DES_ACTOR_WHOAMI``); the tool does not look the
      caller up.
   2. **Resolve filename:** Normalize ``boardName`` before constructing the
      path:

      a. Strip a trailing ``.kanban.yaml`` or ``.yaml`` suffix if present
         (so both ``"sprint"`` and ``"sprint.kanban.yaml"`` resolve
         identically).
      b. If the resulting stem is empty or equals ``"kanban"`` → filename is
         ``kanban.yaml`` (the default board).
      c. Otherwise → filename is ``<stem>.kanban.yaml``.
      d. Omitted or empty ``boardName`` → ``kanban.yaml``.
   3. **Check existence:** if the file already exists → return
      ``{ error: "board already exists", path }``.
   4. **Write skeleton:**

      .. code-block:: yaml

         title: <boardName or "Board">
         nextId: 1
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
         items: []

   5. Return ``{ path: "<absolutePath>" }``.

   **Auto-ID assignment:**
   When items are added by the item tools, each item receives
   ``id = nextId`` and ``nextId`` is incremented. If ``nextId`` is absent,
   derive as ``max(existing ids) + 1`` (or ``1`` if empty).

   **Acceptance Criteria:**

   * AC-1: Creates a valid skeleton board YAML.
   * AC-2: Returns error for unknown owner.
   * AC-5: A missing or empty ``ownerName`` returns
     ``{ error: "ownerName required" }``; the tool's input schema lists
     ``ownerName`` as required.
   * AC-3: Returns error if file exists (no overwrite).
   * AC-4: Registers with ``toolReferenceName: "jarvis_kanban_createKanbanBoard"``.


.. design:: jarvis_verifyKanbanSchema Tool
   :id: DES_KAN_VERIFY
   :status: implemented
   :details: REQ_KAN_VERIFY; REQ_KAN_TEXTFIELD; REQ_ENG_TOOLREF
   :links: DES_ACTOR_WHOAMI; DES_KAN_SCHEMA

   **Description:**
   Register ``jarvis_verifyKanbanSchema`` via ``api.registerTool()`` in the
   kanban package's ``extension.ts``.

   **Input schema:**

   .. code-block:: typescript

      {
        boardName?: string;   // same resolution as DES_KAN_CREATE
        ownerName: string;    // required, as in DES_KAN_CREATE
      }

   **Algorithm:**

   1. Resolve owner and filename (same as ``DES_KAN_CREATE`` steps 1–2).
   2. Read and parse the YAML file. If not found → return
      ``{ error: "board not found" }``. If YAML parse fails → return
      structural error.
   3. **Structural validation:** validate against
      ``schemas/kanban.schema.json`` using a JSON Schema validator (e.g.
      ``ajv``). Collect errors.
   4. **Semantic validation** (only if structural validation passes):

      * Exactly one field named ``status`` exists → error if missing or
        duplicated.
      * The ``status`` field is of type ``single_select`` → error if it is
        ``text`` (``REQ_KAN_TEXTFIELD`` AC-4). Its options define the board's
        columns; a non-enumerable status would render a board with none.
      * Every item's ``status`` value matches a defined ``status`` option →
        error for each mismatch.
      * Item keys that are not built-in (``id``, ``name``, ``status``,
        ``labels``, ``notes``) are resolved against the declared field names:

        - no matching field → **warning** "Unknown field ... not defined in
          fields[]". This stays a warning for backward compatibility, but is
          the trap GH #57 reports, so ``REQ_KAN_SKILLCONTENT`` AC-3 requires
          the skill to name it as one.
        - matching field of type ``single_select`` → value must be one of that
          field's options, else error.
        - matching field of type ``text`` → any string accepted, no check.

   5. Return ``{ board: "<path>", errors: [...], warnings: [...] }`` where
      each finding is ``{ field: string, message: string, item?: string }``.

   **Field lookup:**

   The existing ``fieldMap`` (field name → option-name set) is widened to
   field name → ``{ type, options? }``, because an empty option set can no
   longer be distinguished from "this field does not constrain values".

   **Acceptance Criteria:**

   * AC-1: Detects missing ``status`` field.
   * AC-2: Detects item ``status`` values not matching defined options.
   * AC-3: Returns structured findings with field and item context.
   * AC-4: Registers with ``toolReferenceName: "jarvis_kanban_verifyKanbanSchema"``.
   * AC-5: (``kanban-skill-content`` CR) A value under a declared ``text``
     field produces neither error nor warning, whatever the string.
   * AC-6: (``kanban-skill-content`` CR) A ``status`` field declared as
     ``text`` produces an error.
   * AC-7: (``kanban-skill-content`` CR) Existing single-select validation and
     the unknown-field warning are unchanged in wording and severity.


.. design:: jarvis_openKanbanBoard Tool
   :id: DES_KAN_OPEN
   :status: implemented
   :details: REQ_KAN_OPEN; REQ_ENG_TOOLREF
   :links: DES_ACTOR_WHOAMI; DES_KAN_RENDERER

   **Description:**
   Register ``jarvis_openKanbanBoard`` via ``api.registerTool()`` in the
   kanban package's ``extension.ts``.

   **Input schema:**

   .. code-block:: typescript

      {
        boardName?: string;   // same resolution as DES_KAN_CREATE
        ownerName: string;    // required, as in DES_KAN_CREATE
      }

   **Algorithm:**

   1. Resolve owner and filename (same as ``DES_KAN_CREATE`` steps 1–2).
   2. Check file exists. If not → return ``{ error: "board not found" }``.
   3. Execute the ``jarvis.openKanbanBoard`` command with the resolved file
      path as argument, which opens the renderer webview
      (``DES_KAN_RENDERER``) as a side panel, or reveals the panel when that
      board is already open.
   4. Return ``{ opened: true, path: "<absolutePath>" }``.

   **Acceptance Criteria:**

   * AC-1: Opens the board in the renderer webview.
   * AC-2: Returns error for missing board file.
   * AC-3: Registers with ``toolReferenceName: "jarvis_kanban_openKanbanBoard"``.


.. design:: jarvis_updateKanbanItem Tool
   :id: DES_KAN_UPDATE
   :status: implemented
   :details: REQ_KAN_UPDATE; REQ_KAN_WRITEVALID; REQ_ENG_TOOLREF
   :links: DES_KAN_WRITEVALID; DES_ACTOR_WHOAMI; DES_KAN_SCHEMA

   **Description:**
   Register ``jarvis_updateKanbanItem`` via ``api.registerTool()`` in the
   kanban package's ``extension.ts``. It updates a single item identified by
   its ``id``; adding and deleting items and changing field definitions are
   the other write tools.

   **Input schema:**

   .. code-block:: typescript

      {
        itemId: number;       // required — item to update
        changes: {            // partial item — any field except id
          name?: string;
          status?: string;
          labels?: string[];
          notes?: string;
          [fieldName: string]: string | string[] | undefined;
        };
        boardName?: string;   // same resolution as DES_KAN_CREATE
        ownerName: string;    // required, as in DES_KAN_CREATE
      }

   **Algorithm:**

   1. Resolve owner and filename (same as ``DES_KAN_CREATE`` steps 1–2).
   2. Read the file and parse it into a **round-trip representation** — one
      that retains comments, key order, and per-node formatting style
      alongside the data (see "Round-trip fidelity" below). If not found →
      return ``{ error: "board not found" }``.
   3. Find the item with ``id === itemId``. If not found → return
      ``{ error: "item with id <itemId> not found" }``.
   4. **Validate the whole ``changes`` object** by calling the shared
      ``validateItemValues(changes, data)`` helper (``DES_KAN_WRITEVALID``),
      where ``data`` is the plain projection already derived in step 2. On a
      non-``undefined`` return, respond ``{ error: <returned message> }`` and
      write nothing (``kanban-update-validation`` CR).
   5. Apply ``changes`` **to the round-trip representation itself**, field by
      field. No per-key filtering is needed — step 4 has already rejected
      ``id`` and every invalid value, so each remaining key is safe to set.
   6. Serialize the round-trip representation back to the file. Comments and the
      parsed values of untouched items SHALL be preserved; byte identity and line
      endings are not promised (``REQ_KAN_UPDATE`` AC-6).
   7. Return ``{ path, updated: true, itemId }``.

   **Validation replaces the inline status check** (``kanban-update-validation``
   CR, closing ``kanban-management-tools`` finding F-1):

   The previous steps 4–5 validated only ``changes.status`` and skipped ``id``
   with a ``continue`` inside the mutation loop. Three consequences, all of
   which the shared helper removes:

   * A value under any other declared ``single_select`` field was written
     unchecked, so this tool could produce a board ``jarvis_verifyKanbanSchema``
     reports as an error.
   * A key naming no declared field was written and then never rendered — the
     GH #57 trap, reachable through the tool that exists to prevent it.
   * ``id`` in ``changes`` was silently dropped: the caller received
     ``updated: true`` for a change that did not happen.

   **Validation moves ahead of mutation.** The old order validated ``status``
   after the item lookup but interleaved the ``id`` skip with the writes. The
   helper is pure (``DES_KAN_WRITEVALID`` AC-6), so calling it before any
   ``itemNode.set()`` guarantees a rejected update leaves the file
   byte-identical (``REQ_KAN_UPDATE`` AC-10) rather than half-applied.

   **Board projection must carry ``type``.** The plain projection in step 2 is
   a TypeScript cast; it previously omitted ``fields[].type`` because only
   ``options`` was read. ``validateItemValues`` branches on ``type``, so the
   cast SHALL be widened to
   ``fields: Array<{ name: string; type: string; options?: Array<{ name: string }> }>``.
   This is load-bearing rather than cosmetic: silencing the mismatch with
   ``as any`` (or leaving ``type`` absent) makes every
   ``fieldEntry.type === 'single_select'`` comparison false at runtime, which
   disables option checking on exactly the fields this CR exists to check — and
   it fails open, so nothing reports an error.

   **Round-trip fidelity (kanban-yaml-comment-preservation CR, GH #53):**

   The board file is a hand-authored, git-tracked artifact
   (``REQ_KAN_SCHEMA`` AC-9). This tool SHALL therefore satisfy:

   * Comments — header, standalone, and inline — are preserved, and so are the
     parsed values of every node the update did not change.
   * An update that changes one field changes only that field's parsed value.
   * Key order, per-node style, byte identity and line endings are not promised.

   **The load-bearing constraint is *where* mutation happens, not which parse
   function is called.** Comments exist only in the round-trip
   representation; a plain JavaScript object has nowhere to store them. So
   deriving a plain object from the parsed file, mutating that, and
   re-serializing it loses the comments — *regardless* of which parse function
   produced the document. Any implementation that reads with a round-trip
   parser but writes from a plain-object projection satisfies the letter of
   "use the round-trip API" while still failing the comment and one-field criteria
   above.

   Reading the representation into a plain object for **read-only** purposes
   (locating the item and validating ``changes``) is
   unaffected by this constraint.

   The ``yaml`` package's ``Document`` API (``parseDocument`` /
   ``toString()``) provides these properties and is the established means; the
   choice of accessor methods is left to implementation.

   **Scope — read-only paths are deliberately unchanged.**
   ``DES_KAN_RENDERER``, ``DES_KAN_FILEOPEN``, and ``DES_KAN_VERIFY`` only
   read the board and never write it back, so the data-only parse is correct
   there and SHALL NOT be migrated. Round-trip parsing is required only where
   a load → modify → save cycle exists. ``DES_KAN_CREATE`` writes a fresh
   file from a template and has no prior content to preserve.

   .. note::
      This constraint is stated at ``REQ_KAN_SCHEMA`` AC-9 as a property of
      the board file, binding **every** writer — not only this tool. Phase 2
      write-back (GH #47) introduces a second write path from drag-and-drop,
      where the same defect would be far more visible: a rewrite on every
      interaction rather than only on explicit tool calls. Recording the rule
      against the file rather than against the tool that first exhibited the
      defect is deliberate.

   **Acceptance Criteria:**

   * AC-1: Updates a single item by ``id``.
   * AC-2: Returns error for unknown item ID (``item with id <itemId> not found``).
   * AC-3: Returns error for invalid ``status`` value.
   * AC-4: ``id`` field is immutable — never changed by this tool.
   * AC-5: Registers with ``toolReferenceName: "jarvis_kanban_updateKanbanItem"``.
   * AC-6: A board file containing comments retains all of them, and the parsed
     values of untouched items are unchanged, after an update to an unrelated field
     (``REQ_KAN_UPDATE`` AC-6).
   * AC-7: An update to one field changes only that field's parsed value. Byte
     identity and line endings are not promised.
   * AC-8: (``kanban-update-validation`` CR) A value under any declared
     ``single_select`` field is option-checked, not only ``status``; a value
     under a ``text`` field is accepted unchecked.
   * AC-9: (``kanban-update-validation`` CR) A key naming no declared field is
     rejected with an error listing the declared fields.
   * AC-10: (``kanban-update-validation`` CR) ``changes`` containing ``id`` is
     rejected with an error, not silently ignored.
   * AC-11: (``kanban-update-validation`` CR) On any rejection the board file is
     byte-identical to before the call.
   * AC-12: (``kanban-update-validation`` CR) Validation is reached through the
     shared ``validateItemValues`` helper — the tool holds no validation logic
     of its own (``REQ_KAN_WRITEVALID`` AC-6).
   * AC-13: (``kanban-tool-validation`` CR) The ``languageModelTools`` input schema
     types the values of ``changes`` as ``anyOf`` a string and an array of
     strings, and its description says that ``labels`` takes an array. A
     ``labels`` array is accepted and written; a non-array or non-string-entry
     ``labels`` is rejected by the helper (``REQ_KAN_UPDATE`` AC-11).

   **Guarding test — ``src/tests/kanban-comment-preservation.test.ts``:**

   TC-1 asserts source-level properties of this tool by slicing
   ``extension.ts`` from ``'jarvis_updateKanbanItem'`` to the next tool marker
   ``// Tool: jarvis_addKanbanItem`` — the tool that follows it in the file. It
   checks that the handler uses ``yaml.parseDocument``, not ``yaml.stringify``,
   sets values on the item node, and delegates to
   ``validateItemValues(input.changes``, which is what enforces the immutable
   ``id`` now. An end marker that names "the next tool in file order" widens
   silently when a tool is inserted between the two; the slice has to be
   revisited then.


.. design:: Kanban File Open via Custom Editor
   :id: DES_KAN_FILEOPEN
   :status: implemented
   :details: REQ_KAN_FILEOPEN
   :links: DES_KAN_RENDERER; DES_KAN_UX

   **Description:**
   Register a VS Code ``CustomReadonlyEditorProvider`` for globs
   ``**/*.kanban.yaml`` and ``**/kanban.yaml``. When the user clicks a kanban
   file in the Files tree (or any file explorer), VS Code routes the open
   through this provider, which renders the kanban webview instead of the
   text editor.

   **Mechanism:**

   1. The kanban package's ``package.json`` contributes
      ``customEditors`` with ``viewType: "jarvis.kanbanEditor"`` and
      ``selector: [{ filenamePattern: "*.kanban.yaml" }, { filenamePattern: "kanban.yaml" }]``,
      ``priority: "default"``.
   2. ``openCustomDocument(uri)`` returns a lightweight document wrapping the
      URI (read-only — no ``saveCustomDocument``).
   3. ``resolveCustomEditor(document, webviewPanel)`` delegates to the same
      renderer logic as ``DES_KAN_RENDERER``: parse YAML, post data to
      webview, register file watcher for live updates.
   4. One access point for opening a kanban file as plain text:

      * **Editor title bar:** An "Open as Text" button appears in the
        editor title bar when the kanban webview is active. Invokes
        ``vscode.commands.executeCommand('vscode.openWith', uri, 'default')``.

      .. note::
         Files tree context menu "Open as Text" is deferred to a separate CR;
         it requires per-file contextValues on ``actorFile`` tree nodes
         (``DES_ACTOR_FILES``).

   5. A Refresh button sits next to "Open as Text" in the same title bar and is
      specified by ``DES_KAN_REFRESH``.

   **Acceptance Criteria:**

   * AC-1: Clicking a ``kanban.yaml`` or ``*.kanban.yaml`` file opens the
     kanban webview, not the text editor.
   * AC-2: "Open as Text" is accessible via the editor title bar button
     when the kanban webview is active. Files tree context menu access
     is out of scope for CR #46 (pending core engine extension).
   * AC-3: "Open as Text" opens the file in the standard text editor.
   * AC-4: Uniform with other kanban entry points (tree button, command
     palette, tools).
   * AC-5: The editor title bar of the kanban webview also holds the Refresh
     button of ``DES_KAN_REFRESH``.


.. design:: Kanban Board Refresh Action
   :id: DES_KAN_REFRESH
   :status: implemented
   :details: REQ_KAN_REFRESH
   :links: DES_KAN_FILEOPEN; DES_KAN_RENDERER

   **Description:**
   A command ``jarvis.refreshKanbanBoard`` re-reads the board file of a kanban custom
   editor and posts it to that editor's webview, the same way a change event does.
   It is contributed by the kanban package and runs in the extension host; the
   webview is not reloaded.

   **Mechanism:**

   1. The kanban package's ``package.json`` contributes the command
      ``jarvis.refreshKanbanBoard`` (title "Refresh Kanban Board", icon
      ``$(refresh)``), an ``editor/title`` entry with ``group: "navigation"`` and
      ``when: "activeCustomEditorId == jarvis.kanbanEditor"`` (the condition of
      ``jarvis.openKanbanAsText``), and a ``commandPalette`` entry under the same
      ``when``.
   2. ``KanbanEditorProvider.resolveCustomEditor`` already holds the function
      that reads the file, parses it and posts ``board`` or ``error`` to the webview
      (``postBoardData``). It registers that function in a module-level map from
      ``document.uri.toString()`` to a set of such functions and removes it in
      ``onDidDispose``. A set, because one file can be open in several editors.
   3. The command receives the ``vscode.Uri`` of the editor when it is started
      from the title bar. Without an argument (Command Palette) it takes the input
      of the active tab when that is a ``vscode.TabInputCustom`` with
      ``viewType`` ``jarvis.kanbanEditor``; otherwise it does nothing.
   4. The command calls every registered function of that Uri. It does not call
      ``refreshKanbanPanel`` and does not touch other Uris, so only the board of the
      invoking editor is read again.

   **Why the view state survives:** the lane selection, the collapsed lanes and the
   text filter live in module variables of the webview script (``DES_KAN_LANES``).
   A ``board`` message re-renders the page content and keeps them; only a new
   webview, that is a reopened tab, starts again.

   **Why a map of re-read functions and not a second read path:** a refresh that
   reads differently from a change event could show different content for the same
   file. The error path is then the same too (``REQ_KAN_REFRESH`` AC-6).

   **Acceptance Criteria:**

   * AC-1: The Refresh button appears in the title bar of an active kanban custom
     editor and in no other editor (``REQ_KAN_REFRESH`` AC-1).
   * AC-2: Invoking it posts the current file contents to the webview without a
     change event (``REQ_KAN_REFRESH`` AC-2).
   * AC-3: It writes nothing to the file (``REQ_KAN_REFRESH`` AC-3).
   * AC-4: The text filter, the lane selection and the collapsed lanes are unchanged
     afterwards (``REQ_KAN_REFRESH`` AC-4).
   * AC-5: With two kanban files open, Refresh in one tab re-reads that file only
     (``REQ_KAN_REFRESH`` AC-5).
   * AC-6: A file that cannot be parsed shows the error text of any other re-read
     (``REQ_KAN_REFRESH`` AC-6).


.. design:: Kanban Swimlanes
   :id: DES_KAN_LANES
   :status: implemented
   :details: REQ_KAN_LANES
   :links: DES_KAN_RENDERER

   **Description:**
   The webview script ``webview/kanban.ts`` groups the cards it already renders into
   lanes. Choosing or collapsing a lane happens solely in the webview without
   modifying the board file; dragging a card across lanes posts a mutation
   message to the extension host per ``DES_KAN_EDIT``. Both hosts of the script
   (the custom editor and the command-opened panel) get lanes and cross-lane
   drag-and-drop.

   **State** (module variables beside ``filterText``):

   * ``laneBy``: ``{ kind: 'none' }``, ``{ kind: 'field', field: string }`` or
     ``{ kind: 'labels' }``. Initially ``none``.
   * ``collapsed``: the set of identities of collapsed lanes. A lane's identity is
     its kind and its name, ``option:<name>``, ``label:<name>``, ``uncategorized``
     or ``unlabelled``, so that a declared option named ``Uncategorized`` is not the
     lane of the cards without a value.

   Nothing is sent to the host and ``setState`` is not used: the state is kept by the
   open page and is gone with it (``REQ_KAN_LANES`` AC-8).

   **Algorithm** (in ``renderBoard``, after the text filter of ``DES_KAN_RENDERER``):

   1. Selector choices: ``None``, then every field of ``board.fields`` with type
      ``single_select`` and a name other than ``status``, in declared order, then
      ``Labels``. The selector is a ``<select>`` in the board header, next to the
      filter input. If ``laneBy`` names a field that is not among the choices of the
      board just received, set ``laneBy`` to ``none``.
   2. ``none``: render as before, columns with their cards.
   3. Otherwise compute the shown cards ``V`` (cards with a visible declared
      ``status`` per ``DES_KAN_RENDERER`` that pass the text filter, ordered by
      ``sortOrder``) and the lanes:

      * ``field``: one lane per declared option, in declared order, holding the cards
        of ``V`` whose value equals the option name; a lane of
        ``Uncategorized`` holding the others (no value, a non-string value or a value
        that is not a declared option), only if it holds a card.
      * ``labels``: the string entries of each card's ``labels``, a repeated label
        counted once for that card. One lane per label carried by a card of ``V``,
        sorted by Unicode code point, holding every such card; a lane of ``Unlabelled``
        holding the cards without a string label, only if it holds a card.

   4. Render one header row of status columns (name, colour accent as in
      ``DES_KAN_RENDERER``, and the number of distinct cards of ``V`` with that
      status), then each lane: a header with a toggle, the lane name and the number of
      cards in the lane, and, unless the lane identity is in ``collapsed``, one cell per
      status column with the cards of the lane in that column, drawn by ``renderCard``,
      or the "No items" placeholder. Cells align with the column headers.
   5. The toggle adds or removes the lane identity in ``collapsed`` and re-renders.
      Choosing another selector value sets ``laneBy`` and empties ``collapsed``,
      because the lane names of one selection mean nothing in another.

   **Why the column total counts distinct cards:** a card in the lanes ``a`` and
   ``b`` is drawn twice, so a total summed over lanes would claim two cards for one
   (``REQ_KAN_LANES`` AC-6). The total is taken from ``V`` once, before the cards are
   placed in lanes, so it equals the total of the ungrouped board.

   **Why the option lanes are always drawn and the others only when they hold a card:**
   the options are declared, so an empty ``High`` lane says that nothing has priority
   High, while a label lane exists only because a card carries the label and
   ``Uncategorized`` and ``Unlabelled`` exist only to keep cards from vanishing
   (``REQ_KAN_LANES`` AC-3, AC-7).

   **Acceptance Criteria:**

   * AC-1: The selector offers ``None``, the declared ``single_select`` fields other
     than ``status`` in declared order, and ``Labels``, and starts at ``None``
     (``REQ_KAN_LANES`` AC-1, AC-2).
   * AC-2: With ``None`` the rendering is that of ``DES_KAN_RENDERER`` unchanged
     (``REQ_KAN_LANES`` AC-2).
   * AC-3: With a field selected the lanes are its options in declared order plus
     ``Uncategorized`` when needed, and every card of ``V`` is in exactly one lane
     (``REQ_KAN_LANES`` AC-3).
   * AC-4: With ``Labels`` selected the lanes are the labels in code point order plus
     ``Unlabelled`` when needed, and a card is in the lane of each of its labels
     (``REQ_KAN_LANES`` AC-4).
   * AC-5: Each lane shows its name, its card count and a toggle; a collapsed lane
     shows its header only (``REQ_KAN_LANES`` AC-5).
   * AC-6: The column totals are the distinct cards of the column and equal the totals
     with ``None`` selected (``REQ_KAN_LANES`` AC-6).
   * AC-7: The text filter applies before the cards are placed in lanes; option
     lanes are drawn when empty, the other lanes only while they hold a card, for
     the reason given above (``REQ_KAN_LANES`` AC-7).
   * AC-8: The selection and the collapsed lanes survive ``board`` messages, are
     initial in a new webview, are sent nowhere, and a selected field the re-read
     board no longer declares resets the selection to ``None``
     (``REQ_KAN_LANES`` AC-8).
   * AC-9: No lane action writes to the board file or sends a message to the host
     (``REQ_KAN_LANES`` AC-9).


.. design:: Kanban Module Integration
   :id: DES_KAN_MODULE
   :status: implemented
   :details: REQ_KAN_MODULE
   :links: DES_MOD_FLOW_PKG; DES_REL_PKGCONTRACT

   **Description:**
   ``packages/kanban/`` builds ``enthali.jarvis-kanban`` following the exact
   same integration pattern as ``packages/flow/``.

   **Package structure:**

   ::

      packages/kanban/
      ├── package.json
      ├── tsconfig.json
      ├── build.js
      ├── webview-build.js
      ├── .vscodeignore
      ├── LICENSE
      ├── README.md
      ├── assets/
      │   ├── instructions/
      │   └── skills/
      ├── resources/
      │   └── jarvis-128.png
      ├── schemas/
      │   └── kanban.schema.json   ← package-local copy
      ├── src/
      │   ├── boardQuery.ts
      │   ├── extension.ts
      │   ├── kanbanEditorProvider.ts
      │   └── kanbanPanel.ts
      └── webview/
          ├── kanban.ts
          └── tsconfig.json

   **Integration touchpoints (mirroring ``packages/flow/``):**

   1. **``tsconfig.json``:** ``module: commonjs``, ``target: ES2022``,
      ``outDir: out``, ``rootDir: src``, ``strict: true``. Excludes
      ``node_modules``, ``out``, ``webview``.

   2. **``package.json``:** ``name: jarvis-kanban``,
      ``extensionDependencies: ["enthali.jarvis-core"]``,
      ``main: ./out/extension.js``. Scripts: ``compile``, ``bundle``
      (``node build.js && node webview-build.js``), ``package``,
      ``vscode:prepublish``. Contributes: ``configuration``
      (``jarvis.kanban.provision.yaml`` for
      ``jarvis-kanban.yaml.instructions.md`` and
      ``jarvis.kanban.provision.board`` for ``jarvis-kanban.board`` — both
      boolean, default ``true``, wired via ``onDidChangeConfiguration`` to
      live-reprovision through ``api.provisionModuleAssets`` per
      ``REQ_MOD_SKILL_OPTOUT`` AC-9; the master toggle ``jarvis.kanban.enabled``
      of ``DES_KAN_ENABLE`` replaces the former ``jarvis.kanban.autoProvision``
      read), ``commands``
      (``jarvis.openKanbanBoard``, ``jarvis.createKanbanBoard``,
      ``jarvis.openKanbanAsText``, ``jarvis.refreshKanbanBoard``),
      ``menus`` (``commandPalette``; "Add Kanban Board" in
      ``view/item/context`` on Actor nodes, ``DES_KAN_UX`` AC-7;
      "Open as Text" and Refresh in ``editor/title``), ``yamlValidation``
      (``kanban.yaml`` and ``*.kanban.yaml`` →
      ``./schemas/kanban.schema.json`` — package-relative path, same
      pattern as core's ``actor.schema.json``),
      ``languageModelTools`` (the nine tools ``jarvis_createKanbanBoard``,
      ``jarvis_verifyKanbanSchema``, ``jarvis_openKanbanBoard``,
      ``jarvis_updateKanbanItem``, ``jarvis_addKanbanItem``,
      ``jarvis_deleteKanbanItem``, ``jarvis_listKanbanItems``,
      ``jarvis_listKanbanFilterValues`` and ``jarvis_updateKanbanFields`` —
      ``REQ_KAN_MODULE`` AC-8),
      ``customEditors`` (``jarvis.kanbanEditor`` for
      ``*.kanban.yaml`` / ``kanban.yaml``).

   3. **``build.js``:** esbuild bundler for extension code (same pattern as
      flow's ``build.js``). Additionally, as a prebuild step, copies
      ``schemas/kanban.schema.json`` from the monorepo root into
      ``packages/kanban/schemas/`` to keep the package-local copy in sync.

   4. **``webview-build.js``:** esbuild bundler for webview code (same pattern
      as flow's ``webview-build.js``).

   5. **``.vscode/tasks.json`` — ``compile all``:** add
      ``npx tsc -p packages/kanban`` to the task chain, and
      ``cd packages/kanban && node build.js && node webview-build.js`` for the
      webview build step.

   6. **CI — ``.github/workflows/release.yml``:** add a ``Package
      enthali.jarvis-kanban`` step (``cd packages/kanban && npx vsce package
      --no-dependencies``) and include ``packages/kanban/*.vsix`` in the
      upload artifacts list.

   7. **Root ``package.json``:** no change needed — the monorepo root does not
      enumerate packages.

   8. **Core import:** kanban imports only the types of ``jarvis-core``
      (``import type``); it obtains the engine API via
      ``vscode.extensions.getExtension('enthali.jarvis-core').exports`` (same
      as PIM, flow) and does not activate when ``api.version`` is not ``2``.

   **Acceptance Criteria:**

   * AC-1: ``packages/kanban/`` compiles independently via
      ``npx tsc -p packages/kanban``.
   * AC-2: ``compile all`` task includes kanban.
   * AC-3: CI release workflow packages and uploads kanban VSIX.
   * AC-4: Manifest declares ``extensionDependencies: ["enthali.jarvis-core"]``.
   * AC-5: Zero-trace: when kanban is not installed, no kanban UI, tools,
      or schema validation exists.
   * AC-6: ``README.md`` describes the package.
   * AC-7: ``packages/kanban/schemas/kanban.schema.json`` is included in the
      VSIX (``.vscodeignore`` does not exclude ``schemas/``).
   * AC-8: ``yamlValidation.url`` uses the package-relative path
      ``./schemas/kanban.schema.json``.
   * AC-9: ``loadSchema()`` in the verify tool resolves the schema path via
      ``context.extensionUri`` (extension install path), not the workspace
      root.


.. design:: Board Write Validation Helper
   :id: DES_KAN_WRITEVALID
   :status: approved
   :details: REQ_KAN_WRITEVALID
   :links: DES_KAN_UPDATE; DES_KAN_VERIFY; DES_KAN_SCHEMA

   **Description:**
   A shared private helper in ``packages/kanban/src/extension.ts`` that every
   item-writing tool calls before mutating the YAML document. It reuses the
   field-map shape ``semanticValidate`` already builds
   (``DES_KAN_VERIFY`` — name → ``{ type, options? }``), so the read-side and
   write-side rules cannot diverge.

   **Signature:**

   .. code-block:: typescript

      interface BoardFields {
          fields: Array<{ name: string; type: string; options?: Array<{ name: string }> }>;
      }

      /** Returns an error string, or undefined when every value is acceptable. */
      function validateItemValues(
          values: Record<string, unknown>,
          board: BoardFields
      ): string | undefined;

   **Rules** (``REQ_KAN_WRITEVALID``):

   1. ``id`` present in ``values``, or inside the ``fields`` map of
      ``jarvis_addKanbanItem`` → error ``Cannot supply "id" — ids are
      auto-assigned.``; ids are assigned, never supplied.
   2. Built-in keys ``name``, ``status``, ``labels``, ``notes`` are always
      permitted. ``status`` is additionally checked against the ``status``
      field's options. ``labels``, when present, must be an array whose entries
      are all strings, else error ``Invalid labels: must be an array of strings.``
      (``REQ_KAN_WRITEVALID`` AC-7).
   3. Any other key must name a declared field, else error listing the declared
      field names.
   4. A value under a ``single_select`` field must be one of that field's
      options, else error listing them.
   5. A value under a ``text`` field is accepted unchecked.
   6. For ``jarvis_addKanbanItem``, a top-level key outside its input schema
      (``name``, ``status``, ``labels``, ``notes``, ``fields``, ``boardName``,
      ``ownerName``) is an error naming the declared field names; the message
      also says that field values go under ``fields``. ``id`` at top level keeps
      rule 1's error.

   **Why writes are stricter than the current ``jarvis_updateKanbanItem``:**
   *(Resolved by the* ``kanban-update-validation`` *CR — retained for history.)*
   When this helper was introduced, ``jarvis_updateKanbanItem`` validated only
   ``status``, so it could write a value that ``jarvis_verifyKanbanSchema``
   reports as an error, and an undeclared key that the renderer silently drops.
   Repeating that in three new tools would have tripled a known defect, so the
   new tools validated the full value set while ``updateKanbanItem`` stayed
   frozen by ``REQ_KAN_UPDATE`` AC-7 — recorded as finding F-1. That AC has
   since been superseded and ``updateKanbanItem`` now calls this helper too
   (``DES_KAN_UPDATE`` step 4), so a single write contract holds across all
   write paths.

   **Callers** (``kanban-update-validation`` CR): ``jarvis_addKanbanItem``
   (``DES_KAN_ADD`` step 4) and ``jarvis_updateKanbanItem``
   (``DES_KAN_UPDATE`` step 4). The two pass different shapes and this is
   deliberate: ``addKanbanItem`` composes ``values`` from its ``fields`` map plus
   its top-level built-in parameters, whereas ``updateKanbanItem``'s ``changes``
   is already that flat shape and is passed through unmodified.

   **Note on the ``id`` guard:** on the ``addKanbanItem`` path a top-level ``id``
   is read into ``values`` and rejected here; an ``id`` inside ``fields`` is
   composed into ``values`` the same way and rejected here with the same error.
   The tool's separate built-in-key check on ``fields`` covers ``name``,
   ``status``, ``labels`` and ``notes`` only: its message ("must be set as a
   top-level parameter") is true for those and false for ``id``, which has no
   top-level parameter (``kanban-tool-validation`` CR). ``updateKanbanItem``'s
   ``changes`` may contain ``id`` and reaches the guard the same way. The guard
   is the mechanism enforcing ``REQ_KAN_UPDATE`` AC-9.

   **Acceptance Criteria:**

   * AC-1: The helper is called by ``DES_KAN_ADD`` and ``DES_KAN_UPDATE``
     before any document mutation.
   * AC-2: A ``single_select`` value outside its options yields an error naming
     the field and its valid options.
   * AC-3: An undeclared key yields an error naming the declared fields.
   * AC-4: A ``text`` field value is accepted whatever the string.
   * AC-5: A supplied ``id`` yields an error.
   * AC-6: The helper performs no I/O and mutates nothing — it inspects and
     reports only.
   * AC-7: (``kanban-tool-validation`` CR) A ``labels`` value that is not an array
     of strings yields an error; ``id`` inside ``fields`` yields the same error as
     a top-level ``id`` (rule 1).


.. design:: jarvis_addKanbanItem Tool
   :id: DES_KAN_ADD
   :status: approved
   :details: REQ_KAN_ADD; REQ_ENG_TOOLREF
   :links: DES_KAN_WRITEVALID; DES_KAN_UPDATE; DES_ACTOR_WHOAMI

   **Description:**
   Register ``jarvis_addKanbanItem`` via ``api.registerTool()`` in the kanban
   package's ``extension.ts``, following the round-trip editing pattern of
   ``DES_KAN_UPDATE`` (``yaml.parseDocument`` → mutate nodes →
   ``doc.toString()``), which preserves comments and formatting
   (``REQ_KAN_SCHEMA`` AC-9).

   **Input schema:**

   .. code-block:: typescript

      {
        name: string;              // required
        status?: string;
        labels?: string[];
        notes?: string;
        fields?: Record<string, string>;  // values for declared fields
        boardName?: string;
        ownerName: string;                // required, as in DES_KAN_CREATE
      }

   **Algorithm:**

   1. Resolve owner and board path (same as ``DES_KAN_UPDATE`` steps 1–2);
      board missing → ``{ error: "board not found" }``.
   2. Read and ``yaml.parseDocument`` the file; parse failure → error.
   3. ``doc.toJSON()`` for inspection.
   4. Reject a top-level key outside the input schema (``DES_KAN_WRITEVALID``
      rule 6), then validate via ``validateItemValues`` (``DES_KAN_WRITEVALID``);
      on error return it and write nothing.
   5. Determine the id: ``nextId`` when present, else
      ``max(existing ids) + 1``, else ``1`` (``REQ_KAN_SCHEMA`` AC-7).
   6. Default ``status`` to the first option of the ``status`` field when the
      caller omitted it.
   7. Build the item map and append it to the ``items`` sequence node.
   8. Set ``nextId`` to ``id + 1`` on the document — written even when the board
      previously had no ``nextId``, so the derivation in step 5 happens once
      rather than on every subsequent add.
   9. Write ``doc.toString()``; call ``refreshKanbanPanel(boardPath)``.
   10. Return ``{ path, added: true, itemId }``.

   **Acceptance Criteria:**

   * AC-1: A new item receives ``id === nextId`` and ``nextId`` is incremented
     in the same write.
   * AC-2: On a board with no ``nextId``, the id is ``max(ids) + 1`` and
     ``nextId`` is written for subsequent calls.
   * AC-3: Omitted ``status`` defaults to the first declared status option.
   * AC-4: Invalid values are rejected before any write — the file is unchanged
     on the error path.
   * AC-5: Comments and formatting elsewhere in the file are preserved.
   * AC-6: The open panel refreshes after the write.
   * AC-7: Registers with ``toolReferenceName: "jarvis_kanban_addKanbanItem"``.
   * AC-8: (``kanban-tool-validation`` CR) ``id`` supplied inside ``fields`` returns
     ``Cannot supply "id" — ids are auto-assigned.`` and writes nothing; the
     ``fields`` built-in-key message names only ``name``, ``status``, ``labels``,
     ``notes`` (``REQ_KAN_ADD`` AC-4).


.. design:: jarvis_deleteKanbanItem Tool
   :id: DES_KAN_DELETE
   :status: approved
   :details: REQ_KAN_DELETE; REQ_ENG_TOOLREF
   :links: DES_KAN_UPDATE; DES_ACTOR_WHOAMI

   **Description:**
   Register ``jarvis_deleteKanbanItem`` via ``api.registerTool()``, using the
   same round-trip pattern as ``DES_KAN_UPDATE``.

   **Input schema:**

   .. code-block:: typescript

      { itemId: number; boardName?: string; ownerName: string }

   **Algorithm:**

   1. Resolve owner and board path; board missing → ``{ error: "board not found" }``.
   2. Read and ``yaml.parseDocument``.
   3. Find the index of the item whose ``id`` matches ``itemId`` in
      ``doc.toJSON()``. Not found → ``{ error: "item not found", itemId }``,
      write nothing.
   4. Delete that index from the ``items`` sequence node
      (``YAMLSeq.delete(index)``), leaving every other node untouched.
   5. Leave ``nextId`` unchanged (``REQ_KAN_DELETE`` AC-4).
   6. Write ``doc.toString()``; call ``refreshKanbanPanel(boardPath)``.
   7. Return ``{ path, deleted: true, itemId }``.

   **Why ``nextId`` is not decremented:**
   ``REQ_KAN_SCHEMA`` AC-8 makes ids permanently unique. Decrementing would
   hand the freed id to the next item, so a stale reference to the deleted item
   — in a message, a commit, another board — would silently resolve to a
   different one.

   **Acceptance Criteria:**

   * AC-1: The identified item is removed and no other item changes.
   * AC-2: ``nextId`` is unchanged after a delete.
   * AC-3: A subsequent add uses the untouched ``nextId``, so the deleted id is
     never reissued.
   * AC-4: Deleting an absent id writes nothing and returns the error shape.
   * AC-5: Comments in the file and the parsed values of every untouched item are
     preserved (REQ_KAN_DELETE AC-7). Byte identity and line endings are not
     promised.
   * AC-6: The open panel refreshes after the write.
   * AC-7: Registers with ``toolReferenceName: "jarvis_kanban_deleteKanbanItem"``.


.. design:: jarvis_listKanbanItems Tool
   :id: DES_KAN_LIST
   :status: implemented
   :details: REQ_KAN_LIST; REQ_KAN_FILTERVALUES; REQ_ENG_TOOLREF
   :links: DES_ACTOR_WHOAMI

   **Description:**
   Register ``jarvis_listKanbanItems`` via ``api.registerTool()``. Read-only:
   it parses the board with ``yaml.parse`` (plain data — no round-trip
   representation is needed since nothing is written). Per matching item it
   returns the projection (default) or, with ``details: true``, the full item.
   The filter and shape logic is pure and lives in
   ``packages/kanban/src/boardQuery.ts`` (no ``vscode`` import): the function
   ``selectItems(data, filter)`` runs steps 4 to 6 and returns ``{ error }`` or
   ``{ items }``. The handler runs steps 1 to 3 and keeps owner resolution and
   file access. The tests call the module directly (D-12).

   **Input schema:**

   .. code-block:: typescript

      {
        status?: string;
        labels?: string[];
        fields?: { [declaredField: string]: string };  // declared-field filters, AND-combined
        details?: boolean;    // true: full items; absent or false: projection; any other value: error
        boardName?: string;
        ownerName: string;    // required, as in DES_KAN_CREATE
      }

   **Algorithm:**

   1. If ``details`` is present and is neither ``true`` nor ``false`` (``null``
      included) → ``{ error: "details must be true or false" }``. The board is not
      read (``REQ_KAN_LIST`` AC-9).
   2. Resolve owner and board path; board missing → ``{ error: "board not found" }``.
   3. Read and ``yaml.parse``.
   4. If ``status`` was given and matches no declared status option → error
      naming the valid options (``REQ_KAN_LIST`` AC-6). If ``fields`` was given
      (``REQ_KAN_LIST`` AC-12 to AC-15), check it in this order and return the first
      error found. An empty object ``{}`` passes every check below because it has no
      key, and yields no filter (``REQ_KAN_LIST`` AC-15):

      * ``fields`` is not a plain object → error saying that ``fields`` maps declared
        field names to strings.
      * A key is not the name of a declared field of type ``single_select`` or
        ``text`` other than ``status`` → error naming the key and listing the
        filterable fields, in declared order.
      * A value is not a string → error naming the key.
      * A ``single_select`` value is not a declared option of that field → error
        naming the key and the valid options.
      * A ``text`` value is the empty string → error naming the key.

   5. Filter items: ``status`` equality when given; every requested label
      present in the item's ``labels`` when given; for each ``fields`` entry, a
      ``single_select`` field matches when the item's value is equal to the string,
      and a ``text`` field when the item's value is a string whose ``toLowerCase()``
      contains the ``toLowerCase()`` of the requested string; all AND-combined. An item
      without a value for the field does not match.
   6. Shape each surviving item:

      * ``details`` absent or ``false``: ``{ id, name, status, labels }``.
      * ``details: true``: the item as parsed, notes and declared-field values
        included, with ``labels`` as in the bullet below. No other key is added
        or removed.
      * ``labels`` in both shapes is the string entries of the item's list, in
        stored order, or ``[]`` when the card has no ``labels`` value or the value
        is not a list; such a card carries no label and matches no label filter.
        Entries that are not strings are dropped silently, the same entries
        ``DES_KAN_FILTERVALUES`` step 5 ignores, so both tools see one label set
        per card. The label filter of step 5 matches whole
        labels only: a requested label matches a card label only when the two
        strings are equal, never as part of a label (no substring match).

   7. Return ``{ path, count, items }``. ``count`` is the number of matching
      items, the same with and without ``details``.

   **Why declared-field filters sit in a ``fields`` object:** the field names belong to
   the board, so a static input schema cannot list them as parameters, and a field
   named like a fixed parameter (``status``, ``labels``, ``details``, ``boardName``,
   ``ownerName``) would collide with it. ``jarvis_addKanbanItem`` already takes
   declared-field values under ``fields``, so a caller meets one convention.

   **Why a ``text`` filter matches part of the text, ignoring case:** text values are
   free text that ``jarvis_listKanbanFilterValues`` does not enumerate, so a caller
   cannot copy an exact value from a result and can only name a word. Exact match
   would be unusable, whereas ``single_select`` values and labels are listed and are
   matched exactly (decision of the ``kanban-swimlanes-and-filters`` Contract,
   backlog K72). ``toLowerCase()`` is not locale dependent.

   **Why an unknown field or option is an error, not an empty list:** the reason of
   the unknown ``status`` below applies unchanged; a typo in ``priorty`` would
   otherwise read as "no item has that priority".

   **Why an unknown status is an error, not an empty list:**
   Both would return nothing. An empty list tells the caller "no items are in
   that state", which is a legitimate and actionable answer — so a typo would be
   read as a fact about the board and acted on. Naming the valid options makes
   the two outcomes distinguishable.

   **Why the projection omits notes and declared-field values:**
   ``US_KAN_QUERY`` AC-3 requires the result to scale with matches, not with
   board size. ``notes`` is unbounded free text and is the field most likely to
   dominate a response; declared-field values grow with the board's field count.
   ``details: true`` returns them for the matching items (AC-8). No tool reads one
   item by ``id``, so this option is the only tool way to get them.

   **Why non-string label entries are dropped, not reported:** the entries come
   from a hand-edited board that ``jarvis_verifyKanbanSchema`` already rejects
   structurally (``kanban.schema.json``: ``labels`` is an array of strings), so
   verify is where the data is reported and a read tool stays usable on a board
   with one bad card. Passing them through would give list and filter-values two
   different label sets for the same card, and a caller could not filter by a
   label that list displays (user decision, ``kanban-tool-validation`` CR).

   **Why the default keeps ``status`` and ``labels``:** a caller needs them to
   recognise the relevant items in an unfiltered list and to choose a filter
   (``REQ_KAN_LIST`` AC-3; the default stays as it is, CD D-1).

   **Why ``details`` returns only the matches:** ``US_KAN_QUERY`` AC-6 rules out
   full items as the default. The option is explicit and narrowed by the same
   filters, so the size follows the matches.

   **Acceptance Criteria:**

   * AC-1: No filter returns every item, projected.
   * AC-2: ``status`` alone, ``labels`` alone, and both together each filter as
     specified; ``labels`` requires all requested labels to be present.
   * AC-3: Without ``details``, each returned object carries exactly ``id``,
     ``name``, ``status``, ``labels`` — no ``notes``, no declared-field values
     (AC-8 for ``details: true``).
   * AC-4: A filter matching nothing returns ``count: 0`` and an empty array.
   * AC-5: An unknown ``status`` value returns an error listing valid options.
   * AC-6: The board file is not modified and no panel refresh is triggered.
   * AC-7: Registers with ``toolReferenceName: "jarvis_kanban_listKanbanItems"``.
   * AC-8: With ``details: true``, each returned object carries every field the
     card has, as stored, including ``notes`` and declared-field values, and
     ``labels`` as a list of strings (``[]`` when the card has none) (``REQ_KAN_LIST`` AC-9).
   * AC-9: ``details`` absent or ``false`` returns the projection; ``true`` returns
     the full items; any other value, ``null`` included, returns
     ``{ error: "details must be true or false" }`` and no items, and the board is
     not read (``REQ_KAN_LIST`` AC-9).
   * AC-10: ``details`` changes only what each item carries: the matching items,
     ``count``, the ``status`` and ``labels`` filters, the error cases and the
     response shape ``{ path, count, items }`` are the same with and without it
     (``REQ_KAN_LIST`` AC-10).
   * AC-11: The ``registerTool`` description reads "Lists kanban board items,
     optionally filtered by status, labels or declared field values. Returns a compact projection (id, name,
     status, labels) per item; details: true returns the full items." The
     ``languageModelTools`` entry declares ``details`` as a boolean and ``fields`` as an
     object with string values in its input schema, with the ``modelDescription``
     "jarvis_kanban: Lists kanban board items with optional status, labels and/or fields
     filter. Returns a compact projection (id, name, status, labels) per item; details: true
     returns the full items, notes included. ownerName is required."
     (``REQ_KAN_MODULE`` AC-9).
   * AC-12: (``kanban-tool-validation`` CR) A card whose ``labels`` holds non-string
     entries returns only its string entries in ``labels``, in both shapes, and
     those entries are the ones ``jarvis_listKanbanFilterValues`` counts for that
     card (``REQ_KAN_LIST`` AC-11).
   * AC-13: (``kanban-swimlanes-and-filters`` CR) A ``single_select`` entry of ``fields``
     returns the items whose value equals the option exactly; a text entry returns the
     items whose text contains the string ignoring case; an item without a value for the
     field is never returned (``REQ_KAN_LIST`` AC-13, AC-14).
   * AC-14: (``kanban-swimlanes-and-filters`` CR) ``fields`` entries are AND-combined with
     each other and with ``status`` and ``labels`` (``REQ_KAN_LIST`` AC-2, AC-12).
   * AC-15: (``kanban-swimlanes-and-filters`` CR) A ``fields`` value that is not an object,
     a key that is not a filterable declared field (``status`` included), a value that is not
     a string, a ``single_select`` value that is not a declared option, and an empty
     ``text`` value each return an error that names the key and, where the answer is a
     list, the filterable fields or the valid options, and no items
     (``REQ_KAN_LIST`` AC-12 to AC-14).
   * AC-16: (``kanban-cleanup`` CR) ``fields: {}`` returns the same items and ``count`` as a
     call without ``fields``, and no error (``REQ_KAN_LIST`` AC-15).


.. design:: jarvis_listKanbanFilterValues Tool
   :id: DES_KAN_FILTERVALUES
   :status: implemented
   :details: REQ_KAN_FILTERVALUES; REQ_ENG_TOOLREF
   :links: DES_KAN_LIST

   **Description:**
   Register ``jarvis_listKanbanFilterValues`` via ``api.registerTool()``. Read-only:
   the handler resolves the owner and board and parses the file as
   ``DES_KAN_LIST`` does; the pure function ``filterValues(data)`` in
   ``packages/kanban/src/boardQuery.ts`` (D-12) returns the values that the filters
   of ``jarvis_listKanbanItems`` accept, with the number of cards for each. It reads
   only the ``status`` field, the other ``single_select`` fields and their options,
   and the ``labels`` and field values of each item.

   **Input schema:**

   .. code-block:: typescript

      {
        boardName?: string;
        ownerName: string;    // required, as in DES_KAN_CREATE
      }

   **Algorithm:**

   1. Resolve owner and board path; board missing → ``{ error: "board not found" }``.
   2. Read and ``yaml.parse``; errors as in ``DES_KAN_LIST`` step 3.
   3. Find the field named ``status``. None → ``{ error: "board has no status field" }``
      (``REQ_KAN_FILTERVALUES`` AC-3).
   4. ``statuses``: one entry ``{ name, count }`` per declared option of that field,
      in declared order; ``count`` is the number of items whose ``status`` equals the
      name (``0`` when none does).
   5. ``labels``: for each item whose ``status`` is a declared option (step 4), the
      strings of its ``labels`` list. An item whose ``status`` is not a declared option
      counts neither its status nor its labels (``REQ_KAN_FILTERVALUES`` AC-8; CD D-10).
      A label that occurs twice on one card counts once for that card. A ``labels``
      value that is not a list, and list entries that are not strings, are ignored. Each
      label that at least one counted card carries becomes one entry ``{ name, count }``
      with the number of cards carrying it. Entries are sorted by ``name`` by Unicode code
      point (not by UTF-16 code unit, not locale-dependent).
   6. ``fields``: for every field of ``fields`` with type ``single_select`` and a name other
      than ``status``, in declared order, one entry ``{ name, options }``. ``options`` has one
      entry ``{ name, count }`` per declared option of the field, in declared order; ``count``
      is the number of items counted in step 5 (declared ``status``) whose value under the field
      equals the option name (``0`` when none does). A value that is not a declared option, and a
      missing value, are counted nowhere (``REQ_KAN_FILTERVALUES`` AC-9, AC-10). ``text`` fields
      are left out. No such field → ``fields: []``.
   7. Return ``{ path, statuses, fields, labels }``.

   **Why only ``single_select`` fields are listed:** their options are a declared, finite
   set a filter can take (``DES_KAN_LIST`` step 4). A ``text`` field has no such set, and
   its filter is a part of the text the caller chooses.

   **Why the field counts use the cards of step 5:** labels and field options are then counted
   over the same cards, those with a declared ``status`` (CD D-10), so no count in the result
   rests on a card that the ``statuses`` counts leave out of a column.

   **Why only declared values are listed:** a value the list filter does not accept
   (``DES_KAN_LIST`` step 4) would offer a filter that fails. Items with such a value
   are not hidden: ``jarvis_verifyKanbanSchema`` reports them (``Value "…" is not a
   defined status option.``).

   **Why the names are exact:** the list filters compare strings exactly, so
   ``Urgent`` and ``urgent`` are two values, and a name copied from the result must
   match.

   **Acceptance Criteria:**

   * AC-1: ``ownerName`` is required and ``boardName`` optional; owner and board errors
     are those of ``DES_KAN_LIST`` step 2 (``REQ_KAN_FILTERVALUES`` AC-1, AC-7).
   * AC-2: On success the result is ``{ path, statuses, fields, labels }``
     (``REQ_KAN_FILTERVALUES`` AC-2).
   * AC-3: ``statuses`` holds every declared option of ``status`` in declared order with
     its card count; empty columns carry ``count: 0`` (``REQ_KAN_FILTERVALUES`` AC-3).
   * AC-4: A board without a ``status`` field returns ``{ error: "board has no status
     field" }`` (``REQ_KAN_FILTERVALUES`` AC-3).
   * AC-5: ``labels`` holds each label carried by at least one card, once, with the number
     of cards carrying it, sorted by name by Unicode code point (not by UTF-16 code unit,
     not locale-dependent); a label no card carries
     does not appear (``REQ_KAN_FILTERVALUES`` AC-4).
   * AC-6: Names are the exact strings as stored, case and spaces significant, and are the
     strings the list filters accept (``REQ_KAN_FILTERVALUES`` AC-5).
   * AC-7: The result carries no card content: no ``id``, ``name``, ``notes`` or field
     values (``REQ_KAN_FILTERVALUES`` AC-6).
   * AC-8: An item whose ``status`` matches no declared option, and a label entry that is
     not a string, are neither listed nor counted (``REQ_KAN_FILTERVALUES`` AC-8).
   * AC-9: The board file is not modified and no panel refresh is triggered
     (``REQ_KAN_FILTERVALUES`` AC-7).
   * AC-10: Registered with ``toolReferenceName: "jarvis_kanban_listKanbanFilterValues"`` and the
     one-line description "Lists the status values (columns, empty ones included), the options of the
     other single-select fields and the labels of a kanban board with the number of cards for each, to
     build list filters.";
     the ``languageModelTools`` entry declares ``ownerName`` as required, with the
     ``modelDescription`` "jarvis_kanban: Returns the status values (columns, empty ones included), the
     options of the other single-select fields and the labels in use on a kanban board, each with the
     number of cards. Use these values as filters for jarvis_listKanbanItems. ownerName is required."
     and an ``icon`` of ``$(filter)`` (``REQ_KAN_MODULE`` AC-8, AC-9).
   * AC-11: (``kanban-swimlanes-and-filters`` CR) ``fields`` holds every declared ``single_select``
     field other than ``status`` in declared order, each with all its declared options in declared
     order and their card counts (``0`` included); ``text`` fields are absent; a board without such a
     field returns ``fields: []`` (``REQ_KAN_FILTERVALUES`` AC-9).
   * AC-12: (``kanban-swimlanes-and-filters`` CR) A card with an undeclared ``status`` counts for no
     field option, and a value that is not a declared option is neither listed nor counted
     (``REQ_KAN_FILTERVALUES`` AC-10).


.. design:: jarvis_updateKanbanFields Tool
   :id: DES_KAN_FIELDS
   :status: approved
   :details: REQ_KAN_FIELDS; REQ_ENG_TOOLREF
   :links: DES_KAN_SCHEMA; DES_KAN_UPDATE; DES_ACTOR_WHOAMI

   **Description:**
   Register ``jarvis_updateKanbanFields`` via ``api.registerTool()``, using the
   round-trip pattern of ``DES_KAN_UPDATE``. It mutates the ``fields``
   sequence, never ``items``.

   **Input schema:**

   .. code-block:: typescript

      {
        operation: 'addField' | 'removeField' | 'addOption' | 'removeOption';
        fieldName: string;              // target field, all operations
        fieldType?: 'single_select' | 'text';  // addField
        options?: Array<{ name: string; color?: string }>;  // addField (single_select)
        optionName?: string;            // addOption / removeOption
        optionColor?: string;           // addOption
        boardName?: string;
        ownerName: string;              // required, as in DES_KAN_CREATE
      }

   **Reference guard (shared by ``removeField`` and ``removeOption``):**

   Before removing anything, scan ``items`` for values that would be stranded
   and collect the referencing ids:

   * ``removeField`` → any item carrying a key equal to ``fieldName``.
   * ``removeOption`` → any item whose value under ``fieldName`` equals
     ``optionName``.

   A non-empty set aborts the operation with an error naming the ids, so the
   caller can retarget those items first. The ids are named rather than counted
   because the caller's next action is to fix exactly those items.

   **Per-operation rules:**

   * ``addField`` — reject a duplicate name; reject the literal ``status``
     (``REQ_KAN_FIELDS`` AC-3). ``single_select`` requires a non-empty
     ``options``; ``text`` rejects ``options`` (``DES_KAN_SCHEMA`` AC-7).
     Append the field map to the ``fields`` sequence.
   * ``removeField`` — reject ``status`` outright (AC-5); apply the reference
     guard; remove the field node.
   * ``addOption`` — reject when the field is absent, is ``text``, or already
     has that option; append the option map.
   * ``removeOption`` — reject when the field is absent or is ``text``; apply
     the reference guard; reject when it would empty the options list (AC-8);
     remove the option node.

   All four end with ``doc.toString()``, ``refreshKanbanPanel(boardPath)`` and
   ``{ path, updated: true, operation }``.

   **Rename is not offered** (``REQ_KAN_FIELDS`` AC-11): with the reference
   guard in force, renaming an in-use field or option cannot be composed from
   remove + add. Providing rename means either rewriting every referencing item
   value in the same transaction, or relaxing the guard — both larger decisions
   than this CR carries. Recorded as ``USER REVIEW REQUIRED`` F-2 rather than
   resolved here.

   **Acceptance Criteria:**

   * AC-1: Each of the four operations performs its documented mutation and
     leaves the rest of the file untouched.
   * AC-2: ``removeField`` and ``removeOption`` on a value still referenced by
     items are refused, name the referencing item ids, and write nothing.
   * AC-3: ``removeField`` on ``status`` is refused.
   * AC-4: ``addField`` with a duplicate name is refused; ``addField`` named
     ``status`` is refused.
   * AC-5: ``addField`` of type ``text`` carrying ``options`` is refused;
     of type ``single_select`` without options is refused.
   * AC-6: ``addOption``/``removeOption`` against a ``text`` field are refused.
   * AC-7: ``removeOption`` that would leave zero options is refused.
   * AC-8: After any successful operation the board still validates against
     ``schemas/kanban.schema.json``.
   * AC-9: Comments and formatting elsewhere in the file are preserved.
   * AC-10: The open panel refreshes after a successful write.
   * AC-11: Registers with ``toolReferenceName: "jarvis_kanban_updateKanbanFields"``.


.. design:: Kanban Tool Input Validation
   :id: DES_KAN_INPUTVALID
   :status: implemented
   :details: REQ_KAN_INPUTVALID
   :links: DES_KAN_UPDATE; DES_KAN_ADD; DES_KAN_FIELDS; DES_KAN_WRITEVALID; DES_KAN_MODULE

   **Description:**
   A pure helper module ``packages/kanban/src/toolInput.ts`` (no I/O, no
   ``vscode`` import) exports
   ``validateToolInput(tool: string, input: unknown): string | undefined``. It
   returns the first problem as a message, or ``undefined`` when the input is
   well-formed. Each mutating handler in ``extension.ts`` calls it as its first
   statement, before ``resolveOwner`` and before any file access, and returns
   ``{ error: <message> }`` when it yields a message.

   **Parameter tables:**

   The helper holds one table per tool, mirroring its ``inputSchema`` in
   ``packages/kanban/package.json``: each parameter has a type
   (``string``, ``integer``, ``array``, ``object``) and a required flag.

   .. list-table::
      :header-rows: 1

      * - Tool
        - Required
        - Optional
      * - ``jarvis_createKanbanBoard``
        - ``ownerName`` (string)
        - ``boardName`` (string)
      * - ``jarvis_updateKanbanItem``
        - ``itemId`` (integer), ``changes`` (object), ``expectedVersion`` (non-empty string), ``ownerName`` (string)
        - ``boardName`` (string)
      * - ``jarvis_addKanbanItem``
        - ``name`` (string), ``ownerName`` (string)
        - ``status`` (string), ``labels`` (array), ``notes`` (string), ``fields`` (object), ``expectedVersion`` (non-empty string), ``boardName`` (string)
      * - ``jarvis_deleteKanbanItem``
        - ``itemId`` (integer), ``expectedVersion`` (non-empty string), ``ownerName`` (string)
        - ``boardName`` (string)
      * - ``jarvis_updateKanbanFields``
        - ``operation`` (string), ``fieldName`` (string), ``expectedVersion`` (non-empty string), ``ownerName`` (string)
        - ``fieldType`` (string), ``options`` (array), ``optionName`` (string), ``optionColor`` (string), ``boardName`` (string)

   **Check order** (the first hit is returned, so the message is stable):

   1. ``input`` is not a plain object → ``Tool input must be an object.``
   2. A required key is absent or ``null`` → ``Missing required parameter "<key>".``
   3. A key is not in the table → ``Unknown parameter "<key>". Valid parameters: <list>.``
   4. A value has the wrong type → ``Invalid parameter "<key>": expected <type>, got <type>.``
      An ``integer`` must satisfy ``Number.isInteger``; ``array`` excludes
      objects; ``object`` excludes arrays and ``null``.
   5. Nested shape: every ``changes`` value is a string or an array of strings;
      every ``fields`` value is a string; every ``options`` entry is an object
      with a string ``name`` (and an optional string ``color``); ``labels`` is an
      array of strings. A violation names the path, for example
      ``Invalid parameter "changes.priority": expected string or array of strings, got number.``
   6. ``jarvis_updateKanbanFields`` only: ``operation`` is one of the four values,
      else ``Invalid parameter "operation": expected one of addField, removeField, addOption, removeOption.``;
      ``addField`` needs ``fieldType``, ``addOption`` and ``removeOption`` need
      ``optionName``, else ``Missing required parameter "<key>" for operation "<op>".``

   Operands that the chosen ``operation`` does not use are not rejected here;
   the per-operation rules of ``DES_KAN_FIELDS`` keep deciding those cases.

   **Relation to the board rules:** this check sees only the call, never the
   board. ``validateItemValues`` of ``DES_KAN_WRITEVALID`` still validates
   values against the board's declared fields afterwards; the top-level unknown-key
   rule of ``DES_KAN_ADD`` is now answered by step 3 with the same wording
   family and no longer needs its own copy.

   **Tool descriptions with examples** (``REQ_KAN_INPUTVALID`` AC-7): the
   ``modelDescription`` of each mutating tool in ``packages/kanban/package.json``
   keeps its present text and appends ``Example: <tool-reference> {<json>}`` with
   a minimal valid input, for example for ``jarvis_updateKanbanItem``
   ``Example: {"itemId": 3, "changes": {"status": "Done"}, "ownerName": "Architect"}``.
   A ``modelDescription`` stays at or below 400 characters
   (``USER REVIEW REQUIRED``: the limit is a design choice; the longest present
   description is 269).

   **Acceptance Criteria:**

   * AC-1: ``validateToolInput`` returns a message naming the parameter for a
     missing or ``null`` required parameter, for each tool of the table.
   * AC-2: It returns a message naming the parameter, the expected type and the
     received type for a wrong-typed top-level parameter, and a path-qualified
     message for a wrong-typed nested value (``changes.<key>``, ``fields.<key>``,
     ``options[<n>]``, ``labels[<n>]``).
   * AC-3: It returns ``Unknown parameter`` listing the valid parameters for any
     undeclared top-level key.
   * AC-4: For ``jarvis_updateKanbanFields`` it rejects an unknown ``operation``
     and a missing operand of the chosen operation.
   * AC-5: It returns ``undefined`` for every input the five ``inputSchema``
     declarations accept, and has no I/O.
   * AC-6: Each mutating handler calls it before ``resolveOwner``; a refused call
     reads and writes no file and returns ``{ error }``, and the call-site
     behavior for a well-formed input is unchanged.
   * AC-7: The five mutating ``modelDescription`` entries each end with an
     ``Example:`` whose JSON parses and passes ``validateToolInput``, and each
     entry is at most 400 characters.


.. design:: Kanban Pre-Write Board Guard
   :id: DES_KAN_SCHEMAGUARD
   :status: implemented
   :details: REQ_KAN_SCHEMAGUARD
   :links: DES_KAN_ATOMICWRITE; DES_KAN_VERIFY; DES_KAN_SCHEMA; DES_KAN_UPDATE; DES_KAN_ADD; DES_KAN_DELETE; DES_KAN_FIELDS

   **Description:**
   The change is held in the in-memory ``yaml`` ``Document`` until it is written,
   so the guard runs on that ``Document`` and the file is never touched on
   refusal; no rollback step exists because nothing has been written to roll
   back. ``extension.ts`` gets one shared function
   ``guardedWrite(boardPath, before, doc): Promise<string | undefined>``:

   1. ``after = doc.toJSON()``. Compute ``afterFindings`` = Ajv errors from the
      compiled schema (the validator of ``DES_KAN_VERIFY``, compiled once and
      reused) plus the semantic **errors** of ``semanticValidate``; warnings are
      dropped.
   2. ``beforeFindings`` is the same computation on ``before`` (the plain data
      parsed from the file read in the same critical section).
   3. ``newFindings`` = ``afterFindings`` minus ``beforeFindings``, compared by
      the key ``field | item | message`` (an Ajv error uses its ``instancePath``
      as ``field``).
   4. If ``newFindings`` is non-empty, return ``board would be invalid, nothing
      written: <finding; finding; ...>``. The handler returns
      ``{ error: <that text> }`` and does not call ``writeFileAtomic``.
   5. Otherwise call ``writeFileAtomic(boardPath, serializeBoard(doc))`` and let
      its existing failure handling (``DES_KAN_ATOMICWRITE`` AC-3) apply.

   The four mutating handlers (``jarvis_updateKanbanItem``,
   ``jarvis_addKanbanItem``, ``jarvis_deleteKanbanItem``,
   ``jarvis_updateKanbanFields``) replace their direct ``writeFileAtomic`` call
   with ``guardedWrite``, inside the ``withPathLock`` section they already have.
   ``jarvis_createKanbanBoard`` and the ``jarvis.createKanbanBoard`` command write
   the constant skeleton of ``DES_KAN_CREATE`` and are not guarded.

   **Why compare with the state before:** a board that already carries an error
   (for example a hand-edited unknown status) would otherwise refuse every later
   change, including the one that repairs it. Only findings the change itself
   introduces block it.

   **Residual** (``USER REVIEW REQUIRED``): the guard cannot see an error the
   schema and the semantic rules do not describe, and it does not prevent an
   external editor from corrupting the file between tool calls.

   **Acceptance Criteria:**

   * AC-1: A mutation that makes the board schema-invalid (for example an item
     whose ``labels`` is not an array) is refused, the error names the finding,
     and the file is byte-identical.
   * AC-2: A mutation that adds a semantic error (an item with an undeclared
     status option) is refused and the file is byte-identical.
   * AC-3: A board that already has an error is still changed by a mutation that
     adds no new finding, and a warning never blocks.
   * AC-4: A refusal leaves no ``.tmp`` file next to the board and the next call
     on the same board proceeds.
   * AC-5: The guard runs inside ``withPathLock``, after the mutation and before
     ``writeFileAtomic``, for all four mutating tools.
   * AC-6: A valid mutation is written exactly as before the guard existed, with
     comments and formatting preserved (``DES_KAN_UPDATE``).

.. design:: Kanban Skill Asset Content
   :id: DES_KAN_SKILLCONTENT
   :status: implemented
   :details: REQ_KAN_SKILLCONTENT
   :links: DES_KAN_SCHEMA; DES_MOD_SKILL_PROVISION

   **Description:**
   Content specification for
   ``packages/kanban/assets/skills/jarvis-kanban.board/SKILL.md``. Delivery into
   the workspace is ``DES_MOD_SKILL_PROVISION``'s concern and unchanged here;
   this spec governs what the file says.

   **Required sections:**

   ::

      ---
      description: <task-match trigger, USE FOR / DO NOT USE FOR>
      ---
      # Jarvis Kanban Board
      ## Tools                  -> every registered tool, one line each
      ## Owner Resolution       -> REQ_KAN_SKILLCONTENT AC-4
      ## Board Anatomy          -> top-level keys; status drives columns
      ## Field Types            -> single_select vs text; options rule
      ## Item Properties        -> required / built-in / declared-field values
      ## Pitfalls               -> the silent-failure list
      ## Example                -> one complete, schema-valid board
      ## Workflow               -> create -> add/list/update/delete -> verify -> open

   **Tools section — required content** (``kanban-management-tools`` CR):

   The table lists all nine registered tools:

   .. list-table::
      :header-rows: 1

      * - Tool
        - Purpose
      * - ``jarvis_createKanbanBoard``
        - Create a new board for an Actor
      * - ``jarvis_openKanbanBoard``
        - Open a board in the webview renderer
      * - ``jarvis_verifyKanbanSchema``
        - Validate a board against schema and semantic rules
      * - ``jarvis_listKanbanItems``
        - Query items by status/labels/declared fields; compact projection, ``details: true`` for the full items
      * - ``jarvis_listKanbanFilterValues``
        - Status values (columns), options of the other single-select fields and labels with card counts, for building filters
      * - ``jarvis_addKanbanItem``
        - Append an item; ``id`` assigned automatically
      * - ``jarvis_updateKanbanItem``
        - Update fields on an existing item by ``id``
      * - ``jarvis_deleteKanbanItem``
        - Remove an item by ``id``
      * - ``jarvis_updateKanbanFields``
        - Add/remove a field, or add/remove a single-select option

   The Workflow section shows ``jarvis_listKanbanFilterValues`` as the way to learn the
   status values and labels of a board with their counts before a filter is built, and
   ``jarvis_listKanbanItems`` as the way to inspect a board, ahead of reading the file.
   It states that the list result is a compact projection by default — ``id``, ``name``,
   ``status``, ``labels`` — and that ``details: true`` returns the full contents of the
   matching items (``REQ_KAN_SKILLCONTENT`` AC-10). It does not say that an item can be
   fetched by ``id``: no tool does that. It also states that ``fields`` narrows the list
   by declared fields, a ``single_select`` value being a declared option matched exactly
   and a ``text`` value a case-insensitive part of the text, and that the options to use
   come from ``jarvis_listKanbanFilterValues`` (``REQ_KAN_SKILLCONTENT`` AC-11).

   The Workflow section ends with the archiving convention (``REQ_KAN_SKILLCONTENT``
   AC-12), written as a short procedure for a board with many finished cards:

   1. Once per owner, ``jarvis_createKanbanBoard`` with ``boardName: "archive"``;
      the answer ``board already exists`` means the archive board is there and is
      reused.
   2. Per finished card, ``jarvis_listKanbanItems`` with ``status`` set to the
      finishing status and ``details: true`` to read the card, then
      ``jarvis_addKanbanItem`` with ``boardName: "archive"`` carrying its ``name``,
      ``labels``, ``notes`` and declared-field values, and only then
      ``jarvis_deleteKanbanItem`` on the working board. Add comes first because a
      card that is added and not yet deleted exists twice, whereas the reverse order
      loses it when the add fails.
   3. The archived card takes the next ``id`` of the archive board, since an ``id``
      is never supplied (``REQ_KAN_ADD`` AC-4); the skill advises keeping the former
      ``id`` in ``notes`` so the card can still be found by the number that other
      text refers to.
   4. The skeleton of ``jarvis_createKanbanBoard`` declares ``status`` and
      ``priority`` only. A declared field of the working board that a card uses must
      be declared on the archive board first, with ``jarvis_updateKanbanFields``,
      because ``jarvis_addKanbanItem`` rejects a key that matches no declared field
      (``REQ_KAN_WRITEVALID`` AC-3).

   No tool archives, and no threshold defines "large": the actor decides, which is
   why this is a convention in the skill and not a tool or a storage format. The
   archive board is an ordinary board of the owner, discovered by the filename
   convention (``DES_KAN_DISCOVER``).

   Two ownership rules belong here because both are invisible from the tool
   signatures (``REQ_KAN_SKILLCONTENT`` AC-9): ``id`` is assigned by
   ``jarvis_addKanbanItem`` and rejected if supplied, and a deleted ``id`` is
   never reissued.

   **Owner Resolution — required content:**

   Stated as the tool behaves (``DES_KAN_CREATE`` step 1), not as a
   precondition on the caller:

   * ``ownerName`` is always supplied. The calling actor passes its own
     name, which it knows from its agent (``DES_ACTOR_WHOAMI``), to address
     its own board, and another Actor's name to address that Actor's board.
   * A supplied name that matches no discovered Actor, or more than one,
     returns ``{ error: "actor unknown" }``; a call without ``ownerName``
     returns ``{ error: "ownerName required" }``.

   The skill SHALL NOT mention ``jarvis_whoAmI``: the tool no longer exists,
   and an actor that looks for it would lose a round trip to an unknown
   tool.

   **Pitfalls — required content:**

   Each entry names the observable symptom, because every one of these fails
   *quietly* — an actor that does not know the symptom has no signal to act on:

   1. An item key matching no declared field is schema-valid, is reported by
      ``jarvis_verifyKanbanSchema`` as a **warning** (not an error), and is
      **never rendered**. Symptom: the board renders, verification looks clean,
      and the value is simply absent.
   2. A field type other than ``single_select`` or ``text`` fails structural
      validation with an ajv message that does not name the permitted values.
   3. ``options`` on a ``text`` field, or missing ``options`` on a
      ``single_select`` field, is a structural error
      (``DES_KAN_SCHEMA`` AC-7).
   4. ``id`` is immutable and never reused; ``nextId`` must not be decremented.
   5. ``status`` must be ``single_select`` — its options are the columns.

   **Acceptance Criteria:**

   * AC-1: All sections listed above are present and non-empty.
   * AC-2: The example board validates against
     ``schemas/kanban.schema.json`` and exercises both field types.
   * AC-3: The owner-resolution section states that ``ownerName`` is always
     supplied with the calling actor's own name and contains no mention of
     ``jarvis_whoAmI``.
   * AC-4: The pitfalls section contains all five entries above, each naming
     its observable symptom.
   * AC-5: The item-property list matches the schema's required and optional
     properties exactly.
   * AC-6: The frontmatter ``description`` follows the USE FOR / DO NOT USE FOR
     shape already used by the file, so task matching is unchanged.
   * AC-7 (``kanban-management-tools`` and ``kanban-list-details`` CRs): The Tools table
     lists all nine registered tools, and every listed name matches a tool actually
     registered in ``extension.ts``.
   * AC-8 (``kanban-management-tools`` and ``kanban-list-details`` CRs): The Workflow
     section covers add, list, update and delete, shows ``jarvis_listKanbanFilterValues``
     before a filter is built, and states the compact default of
     ``jarvis_listKanbanItems`` and the ``details`` option.
   * AC-9 (``kanban-management-tools`` CR): The skill states that ``id`` is
     assigned on add and never reused after delete.
   * AC-10: (``kanban-swimlanes-and-filters`` CR) The skill states the ``fields`` filter of
     ``jarvis_listKanbanItems`` and the field options of ``jarvis_listKanbanFilterValues`` as
     described above (``REQ_KAN_SKILLCONTENT`` AC-11).
   * AC-11: (``kanban-cleanup`` CR) The Workflow section ends with the archiving
     procedure above: the ``archive`` board, add before delete, the new ``id`` of the
     archived card, and the fields the archive board must declare
     (``REQ_KAN_SKILLCONTENT`` AC-12).


.. design:: Kanban Instructions Asset Content
   :id: DES_KAN_INSTRUCTIONS
   :status: approved
   :details: REQ_KAN_INSTRUCTIONS
   :links: DES_KAN_SCHEMA

   **Description:**
   Content specification for
   ``packages/kanban/assets/instructions/jarvis-kanban.yaml.instructions.md``.
   Unlike the skill, which is loaded on task match, this file is applied by
   VS Code whenever a matching file is edited — so it addresses hand editing,
   and stays short.

   **Frontmatter:**

   .. code-block:: yaml

      ---
      applyTo: "**/{kanban.yaml,*.kanban.yaml}"
      ---

   The previous glob ``**/*.kanban.yaml`` does not match a file named exactly
   ``kanban.yaml`` — which is the *default* board name (``DES_KAN_DISCOVER``).
   The instructions therefore never applied to the most common board file.

   **Required content:**

   * Board-level required keys are ``title``, ``fields``, ``items``.
     ``nextId`` is optional; when present it must only ever increase.
   * An item requires ``id``, ``name``, ``status``. The title-like property is
     ``name`` — there is no ``title`` property on an item.
   * ``id`` is immutable and never reused.
   * A value under a ``single_select`` field must match one of that field's
     declared options. A value under a ``text`` field is unconstrained.
   * A key matching no declared field will be accepted and then ignored by the
     renderer — declare the field first.
   * Run ``jarvis_verifyKanbanSchema`` after manual edits, and read the
     ``warnings`` array, not only ``errors``.

   **Acceptance Criteria:**

   * AC-1: ``applyTo`` matches both ``kanban.yaml`` and ``*.kanban.yaml``.
   * AC-2: The file states ``name`` (not ``title``) as the item property, and
     lists ``nextId`` as optional — correcting both claims in the pilot file.
   * AC-3: Every required-content bullet above is present.
   * AC-4: No claim in the file contradicts ``schemas/kanban.schema.json``.
   * AC-5: The file remains a short invariant list — it does not duplicate the
     skill's ontology reference, tool workflow, or example board.


.. design:: Kanban Atomic Write & Per-Path Mutex
   :id: DES_KAN_ATOMICWRITE
   :status: implemented
   :details: REQ_KAN_ATOMICWRITE
   :links: DES_KAN_CREATE; DES_KAN_UPDATE; DES_KAN_ADD; DES_KAN_DELETE; DES_KAN_FIELDS

   **Description:**
   Because ``packages/kanban`` is packaged independently with ``jarvis-core``
   kept external (``packages/kanban/build.js``), it provides its own small,
   self-contained helper module ``packages/kanban/src/atomicWrite.ts`` (no new
   dependency, no widening of ``JarvisCoreApi``) exporting:

   * ``canonicalPath(filePath: string): string`` — resolves symlinks and
     Windows directory junctions via ``fs.realpathSync.native`` (walking up to
     the nearest existing ancestor directory and re-attaching remaining
     segments when the leaf does not yet exist) so aliases referring to the
     same physical board share one canonical path; lock keys lowercase the
     canonical path on ``win32``.
   * ``withPathLock<T>(filePath: string, fn: () => Promise<T> | T): Promise<T>``
     — in-process FIFO promise-chain mutex keyed by canonical real path
     (case-folded on ``win32``). Releases the slot in ``finally`` (and prunes
     idle map entries) so a failed operation never blocks subsequent callers on
     that board, while distinct physical board files run concurrently.
   * ``writeFileAtomic(filePath: string, content: string, options?: { replaceFile?: (src: string, dst: string) => Promise<void>; removeTemp?: (tempPath: string) => Promise<void> }): Promise<void>``
     — checks ``lstat`` on ``filePath`` (and on the canonicalized parent plus
     leaf name) when ``realpathSync.native`` cannot resolve it: if an entry
     exists there as a symbolic link (dangling or cyclic), rejects explicitly
     without modifying or replacing the link. Otherwise resolves
     ``targetPath = canonicalPath(filePath)``, rejects explicitly if
     ``targetPath`` exists with ``lstat(targetPath).nlink > 1`` (preventing
     silent hard-link detachment), ensures ``path.dirname(targetPath)`` exists,
     writes ``content`` as UTF-8 to a unique sibling temporary file
     ``.<basename>.<pid>.<uuid>.tmp`` in the canonical directory, and
     atomically renames it over ``targetPath`` (via ``options.replaceFile`` or
     ``fs.promises.rename``). On any write or rename failure, removes the
     temporary file (via ``options.removeTemp`` or ``fs.promises.unlink``): if
     removal succeeds or fails with ``ENOENT``, rethrows the original error; if
     removal fails with any other error, throws an ``Error`` whose message
     names both the original failure and the cleanup failure with ``tempPath``
     (and sets ``cause`` to the original error).

   **Integration in ``packages/kanban/src/extension.ts``:**
   All six board write handlers wrap their full critical section (existence
   check, ``readFileSync``, ``await import('yaml')`` parse, validation,
   document mutation, and ``await writeFileAtomic(boardPath, ...)``) inside
   ``withPathLock(boardPath, async () => { ... })`` after resolving
   ``boardPath``:

   * ``jarvis.createKanbanBoard`` command
   * ``jarvis_createKanbanBoard`` tool
   * ``jarvis_updateKanbanItem`` tool
   * ``jarvis_addKanbanItem`` tool
   * ``jarvis_deleteKanbanItem`` tool
   * ``jarvis_updateKanbanFields`` tool

   **Acceptance Criteria:**

   * AC-1: Parallel in-process calls to Kanban write tools targeting the same
     physical board file — including through symlink or Windows directory
     junction aliases — execute serially in FIFO order so every update is
     present in the resulting valid YAML file.
   * AC-2: Every board write creates a unique sibling ``.tmp`` file in the
     canonical board directory and atomically renames it over the canonical
     board file; hard-linked board files (``nlink > 1``) and dangling or cyclic
     symbolic links are rejected explicitly without modifying or replacing
     them (including on board creation).
   * AC-3: When writing or renaming fails, the prior board file remains
     unchanged, the temporary file is removed when permitted, any
     non-``ENOENT`` cleanup failure is surfaced alongside the original error
     and temporary path, the tool returns its normal ``{ error: ... }`` result
     (or command error), and subsequent calls on the same board still succeed.
   * AC-4: Concurrent writes to distinct physical board files do not serialize
     against each other.


.. design:: Kanban Workspace Toggle
   :id: DES_KAN_ENABLE
   :status: implemented
   :details: REQ_KAN_ENABLE
   :links: DES_KAN_MODULE; DES_KAN_OPEN; DES_KAN_UX

   **Description:**
   ``packages/kanban`` reads ``jarvis.kanban.enabled`` and, from it, registers or
   disposes everything the package adds to the window, provisions or removes its
   assets, and keeps the board view out of the way while it is ``false``. It is
   the same shape as the ``resources.enabled`` and ``outlook.enabled`` gates, but
   it works live, in both directions, without a reload (``REQ_KAN_ENABLE``
   AC-5). Nothing in ``packages/core`` changes: the helper
   ``provisionModuleAssets`` already removes the assets of a namespace when it is
   given ``enabled: false`` (``REQ_MOD_SKILL_OPTOUT`` AC-2).

   **Manifest** (``packages/kanban/package.json``):

   * ``contributes.configuration.properties`` gets ``jarvis.kanban.enabled``:
     ``type: boolean``, ``default: true``, a description that names what it
     switches (tools, commands, menus, provisioned assets, board view) and that
     boards are never touched.
   * Every ``commandPalette``, ``view/item/context`` and ``editor/title`` entry
     of the package gets ``config.jarvis.kanban.enabled == true``, joined with
     ``&&`` to the ``when`` it already has.
   * Each of the nine ``languageModelTools`` entries gets
     ``"when": "config.jarvis.kanban.enabled == true"``. The runtime disposal below
     is what guarantees ``REQ_KAN_ENABLE`` AC-2; the manifest ``when`` is the
     hiding from the "Configure Tools" picker. If the installed VS Code does not
     accept ``when`` on a tool entry, the Developer leaves it out and records it
     as a deviation; the behaviour does not depend on it.
   * ``customEditors`` and ``yamlValidation`` stay static (a manifest contribution
     cannot be made conditional).

   **Runtime** (``packages/kanban/src/extension.ts``):

   1. ``isKanbanEnabled()`` reads ``jarvis.kanban`` ``enabled`` with fallback
      ``true``.
   2. The four commands and the nine ``api.registerTool`` registrations move into
      one function ``registerFeature(): vscode.Disposable`` (the bodies are
      unchanged). ``activate`` keeps one ``featureHandle: vscode.Disposable |
      undefined``.
   3. ``applyEnabled()``: if enabled and ``featureHandle`` is undefined, call
      ``rebuildIndex(api)`` and ``registerFeature()``; if not enabled and
      ``featureHandle`` is set, dispose it and clear it. It runs once at the end
      of ``activate`` and from the configuration listener of step 5.
   4. **Provisioning** (``registerKanbanProvisioning``): ``enabled`` is
      ``isKanbanEnabled()``; the read of ``jarvis.kanban.autoProvision`` is
      removed. The per-asset ``excludeInstructions`` / ``excludeSkills`` stay as
      they are. The ``provision`` function runs at activation and on a change of
      ``jarvis.kanban.enabled``, ``jarvis.kanban.provision.yaml`` or
      ``jarvis.kanban.provision.board``. A change of ``jarvis.kanban.enabled``
      reports no unowned-file warning (``notifyUnownedAssets`` stays empty): it is
      not a direct per-asset toggle (``REQ_MOD_SKILL_OPTOUT`` AC-10).
   5. ``vscode.workspace.onDidChangeConfiguration`` with
      ``affectsConfiguration('jarvis.kanban.enabled')`` calls ``applyEnabled()``
      (the provisioning listener of step 4 handles the assets).
   6. **Board view while off.** ``KanbanEditorProvider`` stays registered for
      ``jarvis.kanbanEditor``, because a manifest ``customEditors`` entry without
      a registered provider makes VS Code fail to open the file. When
      ``isKanbanEnabled()`` is ``false`` in ``resolveCustomTextEditor``, the
      provider calls ``vscode.commands.executeCommand('vscode.openWith', uri,
      'default')`` and disposes its panel; it renders no board, reads no file
      content and starts no file watcher. The commands and tools that open
      boards are not registered (step 2), so ``openKanbanPanel`` is unreachable.
   7. Tabs, panels and file watchers that exist when the setting turns ``false``
      are not closed (``REQ_KAN_ENABLE`` AC-7); they stay until the user closes
      them and are not recreated.

   **Why the editor provider is not disposed with the rest:** the registration
   is the only way for the static ``customEditors`` entry to resolve, so the
   provider stays and refuses itself in one place instead of leaving a file that
   cannot be opened.

   **Why ``jarvis.kanban.autoProvision`` is dropped and not kept as an alias:**
   two switches that both mean "no Kanban assets" disagree when one is ``true``
   and the other ``false``; ``enabled`` already covers the provisioning case, and
   the old key was never declared in the manifest. Residual: a workspace that set
   ``autoProvision: false`` before gets its assets back until it sets
   ``jarvis.kanban.enabled: false``. USER REVIEW REQUIRED (unattended Contract;
   the alias is a cheap re-addition if the user wants one).

   **Out of scope:** changing the ``jarvis.provisioning.assets`` map, other
   modules, ``yamlValidation``.

   **Acceptance Criteria:**

   * AC-1: ``package.json`` declares ``jarvis.kanban.enabled`` (boolean, default
     ``true``), the ``when`` clause on every command, menu and tool entry, and no
     ``jarvis.kanban.autoProvision``.
   * AC-2: With the setting ``false`` at activation, none of the nine tools and
     none of the four commands is registered, and ``provisionModuleAssets`` is
     called with ``enabled: false`` for the namespace ``jarvis-kanban``.
   * AC-3: Turning the setting from ``true`` to ``false`` disposes the nine tool
     registrations and the four command registrations and calls
     ``provisionModuleAssets`` with ``enabled: false``; turning it back registers
     them again and calls ``provisionModuleAssets`` with ``enabled: true`` under
     the current per-asset settings, in both cases without a window reload.
   * AC-4: A value of ``jarvis.kanban.autoProvision`` has no effect on the
     ``enabled`` passed to ``provisionModuleAssets``.
   * AC-5: With the setting ``false``, resolving ``jarvis.kanbanEditor`` for a
     board file asks VS Code to open that file with the default text editor and
     renders no board; the file content is unchanged.
   * AC-6: Turning the setting off closes no editor tab, writes no board file and
     reports no unowned-file warning.


.. design:: Kanban Optimistic Concurrency
   :id: DES_KAN_OPTIMISTIC
   :status: implemented
   :details: REQ_KAN_OPTIMISTIC
   :links: DES_KAN_ATOMICWRITE; DES_KAN_SCHEMAGUARD; DES_KAN_INPUTVALID; DES_ENG_OPTIMISTIC

   **Description:**
   A pure helper exported from ``packages/kanban/src/boardMutations.ts``
   (alongside the shared mutation helpers) computes the whole-file content
   version and enforces optimistic concurrency across all Kanban read and write
   paths.

   **Hash Function:**

   .. code-block:: ts

      export function computeBoardVersion(rawUtf8: string): string {
        return crypto.createHash('sha256').update(rawUtf8, 'utf8').digest('hex').slice(0, 16);
      }

   **Read Paths:**

   * ``jarvis_listKanbanItems`` and ``jarvis_listKanbanFilterValues`` read the
     raw UTF-8 board file, compute ``version = computeBoardVersion(raw)``, and
     include ``version`` in their JSON response alongside ``path``.
   * ``KanbanEditorProvider`` and ``kanbanPanel`` compute ``version`` from the
     raw UTF-8 YAML read from disk and include ``version`` in the existing
     ``{ type: 'board', payload, version }`` message posted to the webview.

   **Write Paths & Version Check:**

   * Inside ``withPathLock(filePath, ...)`` (``DES_KAN_ATOMICWRITE``), each
     mutator reads the live file as UTF-8 and computes
     ``currentVersion = computeBoardVersion(raw)``.
   * When ``expectedVersion`` is required (``jarvis_updateKanbanItem``,
     ``jarvis_deleteKanbanItem``, ``jarvis_updateKanbanFields``, and webview
     ``updateItem`` / ``deleteItem``) or optionally supplied
     (``jarvis_addKanbanItem`` and webview ``addItem``), if
     ``expectedVersion !== currentVersion`` the mutator aborts immediately
     without writing and returns:

     .. code-block:: json

        {
          "error": "Board was modified externally (expected version <expected>, found <current>). Reload and retry.",
          "code": "staleRef",
          "currentVersion": "<current>"
        }

   * After ``yaml.parseDocument`` mutation, ``validateItemValues``
     (``DES_KAN_WRITEVALID``), and ``guardBoardWrite`` (``DES_KAN_SCHEMAGUARD``)
     succeed, the mutator serializes once via ``serializeBoard(doc)``
     (``doc.toString({ lineWidth: 0 })``) inside ``guardedWrite``, writes it
     via ``writeFileAtomic(filePath, nextYaml)``, and returns
     ``version: computeBoardVersion(nextYaml)``.
   * ``jarvis_createKanbanBoard`` returns
     ``version: computeBoardVersion(skeletonYaml)``.

   **Input Validation (``DES_KAN_INPUTVALID``):**

   * ``toolInput.ts`` validates ``expectedVersion`` as a required non-empty
     string (``typeof v === 'string' && v.trim().length > 0``) on
     ``jarvis_updateKanbanItem``, ``jarvis_deleteKanbanItem``, and
     ``jarvis_updateKanbanFields``, and as an optional non-empty string on
     ``jarvis_addKanbanItem``.
   * ``packages/kanban/package.json`` updates the ``inputSchema`` and
     ``modelDescription`` examples of those four tools to declare
     ``expectedVersion``.

   **Acceptance Criteria:**

   * AC-1: ``computeBoardVersion`` is deterministic, returns 16 lowercase hex
     characters, and changes on any byte change to the YAML file.
   * AC-2: Every read response and every successful write response carries
     ``version`` matching ``computeBoardVersion`` of the disk content.
   * AC-3: A mismatched ``expectedVersion`` returns ``code: "staleRef"`` and
     ``currentVersion`` while leaving the file byte-identical.
   * AC-4: Missing or empty required ``expectedVersion`` fails in
     ``validateToolInput`` before touching disk.


.. design:: Interactive Board Editing and Drag-and-Drop
   :id: DES_KAN_EDIT
   :status: implemented
   :details: REQ_KAN_EDIT
   :links: DES_KAN_RENDERER; DES_KAN_LANES; DES_KAN_OPTIMISTIC; DES_KAN_ATOMICWRITE; DES_KAN_SCHEMAGUARD; DES_KAN_WRITEVALID

   **Description:**
   Extracts shared board-mutation operations (``updateBoardItem``,
   ``addBoardItem``, ``deleteBoardItem``) into a host-side module (e.g.
   ``packages/kanban/src/boardMutations.ts``) called by both the LM tool
   handlers in ``extension.ts`` and a shared webview message handler used by
   both ``KanbanEditorProvider`` and ``kanbanPanel.ts``.

   **Provider Choice:**

   * ``KanbanEditorProvider`` remains a ``CustomReadonlyEditorProvider``. All
     webview mutations perform direct comment-preserving atomic writes via
     ``boardMutations.ts`` (``withPathLock`` + ``yaml.parseDocument`` +
     ``validateItemValues`` + ``guardBoardWrite`` + ``writeFileAtomic``), with
     no VS Code dirty buffer or save prompt.

   **Webview ↔ Extension Host Protocol:**

   * Host → Webview:

     * ``{ type: 'board', payload, version }`` — full board state and
       live content hash.
     * ``{ type: 'mutationResult', requestId, ok: true, version, itemId? }`` —
       confirms a mutation and advances the webview's cached ``currentVersion``
       immediately so rapid sequential edits do not race the file watcher.
     * ``{ type: 'mutationResult', requestId, ok: false, code: 'staleRef' | 'validation' | 'error', error, currentVersion? }`` —
       reports a rejected mutation; on ``staleRef``, the host immediately also
       posts a fresh ``board`` message from disk.

   * Webview → Host:

     * ``{ type: 'updateItem', requestId, itemId, changes, unsetFields?, expectedVersion }`` —
       used by drag-and-drop and detail-pane edits; ``unsetFields`` lists
       optional field keys (e.g. a cleared ``single_select`` or ``text`` field
       or ``notes``) to delete from the YAML item map.
     * ``{ type: 'addItem', requestId, item: { name, status?, labels?, notes?, fields? }, expectedVersion? }`` —
       used by the ``+`` New Card form.
     * ``{ type: 'deleteItem', requestId, itemId, expectedVersion }`` —
       used by detail-pane inline-confirmed Delete.

   **Drag-and-Drop Mechanics (``webview/kanban.ts``):**

   * Cards with a numeric ``id`` set ``draggable="true"`` and carry
     ``data-item-id``, ``data-status``, and (when grouped) ``data-lane-key`` /
     ``data-lane-label``. Cards without a numeric ``id`` are non-draggable.
   * Drop zones are each column container (when ``laneBy.kind === 'none'``) or
     each ``(lane, status)`` grid cell (when grouped by a ``single_select``
     field or ``Labels``). Visual highlight classes indicate the active drop
     target during ``dragover``.
   * On ``drop``:

     1. Compute the delta: ``status`` change if target status differs; for
        ``single_select`` lane, set ``changes[field] = targetOption`` or add
        ``field`` to ``unsetFields`` when target is ``uncategorized``; for
        ``Labels`` lane, compute ``nextLabels`` by replacing source label ``A``
        with target label ``B`` (removing ``A`` when target is ``unlabelled``,
        adding ``B`` when source is ``unlabelled``, deduplicating if ``B`` is
        already present, preserving all other labels in order).
     2. If no field actually changed (same column and same lane), return
        without posting a message.
     3. Post ``updateItem`` with ``expectedVersion: currentVersion``.

   **Detail Pane Editing & Delete (``webview/kanban.ts``):**

   * Clicking a card opens the detail pane with editable controls:

     * ``name``: ``<input type="text">`` (save on blur if changed and
       non-empty; inline validation message if empty).
     * ``status``: ``<select>`` of declared status options (save immediately on
       ``change``).
     * ``labels``: comma-separated input or chip editor (save on blur / commit
       when changed).
     * Each declared ``single_select`` field: ``<select>`` with a blank
       ``(none)`` option + declared options (save immediately on ``change``;
       blank adds field to ``unsetFields``).
     * Each declared ``text`` field: ``<input type="text">`` (save on blur if
       changed; empty adds field to ``unsetFields``).
     * ``notes``: ``<textarea>`` (save on blur if changed; empty adds
       ``notes`` to ``unsetFields``).

   * Delete button toggles an inline confirmation bar inside the detail pane
     ("Delete card #<id>? [Confirm] [Cancel]"). Confirm posts ``deleteItem``
     and closes the pane on success.

   **New Card (``+``) Form (``webview/kanban.ts``):**

   * Header ``+`` button toggles a creation modal/drawer with required
     ``name``, ``status`` dropdown defaulting to the first declared status
     option, optional ``labels``, declared fields, and ``notes``, plus
     ``Create`` and ``Cancel`` buttons. Never auto-submits on blur.

   **Conflict Banner & Watcher Interaction:**

   * On ``mutationResult`` with ``code: 'staleRef'``, the webview renders a
     non-blocking dismissible banner at the top of the board ("Board was
     modified externally — reloaded latest state.") and applies the fresh
     ``board`` payload pushed by the host.
   * Known shortfall (documented in ``DOC_KANBAN``): if an external edit
     arrives via the file watcher while the user has unsaved typing in a
     focused detail-pane input, the incoming ``board`` redraw may discard that
     in-flight unsaved text.

   **Acceptance Criteria:**

   * AC-1: Both ``KanbanEditorProvider`` and ``kanbanPanel.ts`` wire the shared
     mutation handler and pass ``version`` on every ``board`` payload.
   * AC-2: Pure helper functions for label-lane drop computation and drop-delta
     calculation are unit-tested for all transitions (column-only,
     single-select lane, Uncategorized, label A→B, Unlabelled→B, A→Unlabelled,
     duplicate-label guard, diagonal drop, same-cell no-op).
   * AC-3: Shared ``boardMutations.ts`` preserves YAML comments and untouched
     items, enforces ``expectedVersion``, ``validateItemValues``, and
     ``guardBoardWrite``, and never reuses deleted IDs.
   * AC-4: Webview never calls ``window.confirm`` or ``window.alert``; inline
     confirmation and non-blocking banner handle delete and ``staleRef``.
