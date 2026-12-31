Kanban User Stories
===================

.. story:: Kanban Board from YAML
   :id: US_KAN_BOARD
   :status: implemented
   :tracked_by: AREA_KANBAN
   :priority: required

   **As a** Jarvis User,
   **I want** to define a kanban board in a YAML file and see it rendered as a
   visual board in VS Code,
   **so that** I can track work items, their status, and priority at a glance
   without leaving my development environment.

   **Acceptance Criteria:**

   * AC-1: A valid ``kanban.yaml`` file renders as a kanban webview with columns
     derived from the ``status`` field options.
   * AC-2: Each item appears as a card in the column matching its ``status``
     value.
   * AC-3: Cards display the item name, and optionally labels and field values.
   * AC-4: The renderer supports client-side filtering (e.g. by label, by field
     value).
   * AC-5: I can move cards directly on the board between columns (and across
     active swimlanes) and edit, create, or delete cards directly in the board
     view; every edit preserves hand-authored comments and untouched items in
     the board file and refuses to overwrite external changes made since the
     board was last loaded.
   * AC-6: The YAML file is a hand-authored, git-tracked source of truth.
     Comments and formatting I write by hand survive programmatic updates, and
     a tool-driven change produces a diff limited to what actually changed —
     so I can mix hand editing and tool use without losing context or reading
     noisy diffs.
   * AC-7: When the board on screen may be out of date, I can bring it up to
     date with what the file contains right now, in one step, instead of
     closing and reopening it.
   * AC-8: I can hide or show individual statuses to focus on the columns I
     care about, without changing the board file.
   * AC-9: I can reorder cards between newest first and oldest first, with
     newest first as the default.
   * AC-10: I can inspect any card's complete details and full untruncated
     notes, edit its values, or remove the card directly from the board, and
     add a new card without hand-editing the YAML file.


.. story:: Group a Large Board into Lanes
   :id: US_KAN_LANES
   :status: implemented
   :tracked_by: AREA_KANBAN
   :priority: required
   :links: US_KAN_BOARD

   **As a** Jarvis User,
   **I want** to group the cards of a board with many cards into horizontal
   lanes by a field of the board or by label,
   **so that** I can scan a long board by category instead of reading long flat
   columns.

   **Context:**
   Boards of 30 or more cards, such as a project backlog, make every column long.
   Choosing or collapsing lanes is a way of looking at the board and does not
   modify the board file; dragging a card across lanes updates the card's
   corresponding field or label in the board file (``US_KAN_BOARD`` AC-5).

   **Acceptance Criteria:**

   * AC-1: I can group the cards by any single-select field of the board other
     than ``status``, or by label; until I choose, the cards are not grouped.
   * AC-2: Inside every group I still see the status columns, so a card's group
     and its state are visible together.
   * AC-3: A card with several labels appears in the group of each of its labels,
     and the total of each column still counts that card once.
   * AC-4: A card that has no value for the chosen field, or no label, is still
     shown, in a group of its own.
   * AC-5: I can collapse a group and expand it again, to look at part of the
     board.
   * AC-6: My choice of grouping and the groups I collapsed stay as they are for
     as long as the board stays open, also when the board is refreshed or
     updated; a board I open again starts without grouping.
   * AC-7: While cards are grouped into lanes, I can drag a card across lanes
     (and across columns at the same time) to update its grouping value and
     status in one step.


.. story:: Convention-Based Board Discovery
   :id: US_KAN_DISCOVER
   :status: implemented
   :tracked_by: AREA_KANBAN
   :priority: required

   **As a** Jarvis User,
   **I want** kanban boards to be discovered automatically by placing a YAML
   file in an Actor's folder,
   **so that** I do not need to configure paths — the file's location determines
   ownership.

   **Acceptance Criteria:**

   * AC-1: A file named ``kanban.yaml`` in an Actor's folder makes that Actor
     own a default board.
   * AC-2: A file named ``<name>.kanban.yaml`` in the same folder creates a
     named board.
   * AC-5: Clicking a kanban YAML file in the Actor's Files category
     (``US_ACTOR_FILES_TREE``) opens the board webview, not the text editor.
   * AC-6: Right-clicking an Actor node offers "Add Kanban Board", which
     creates a board in that Actor's folder.


.. story:: Kanban Board Tools
   :id: US_KAN_TOOLS
   :status: implemented
   :tracked_by: AREA_KANBAN
   :priority: required
   :links: US_ACTOR_WHOAMI

   **As an** Actor,
   **I want** tools to create, validate, open and maintain kanban boards,
   **so that** I can manage boards programmatically without requiring the user
   to edit YAML manually or navigate the UI.

   **Acceptance Criteria:**

   * AC-1: I can create a new board that is valid from the start, and I am told
     where it was created.
   * AC-2: I can have a board checked against the board rules and get back
     findings, each naming the field and the card it concerns and telling an
     error from a warning, so that I can fix the board step by step.
   * AC-3: I can bring a board up on the user's screen.
   * AC-4: For every one of these operations I say whose board I mean by naming
     the Actor; I know my own name from my identity (``US_ACTOR_WHOAMI``), so
     the board is never guessed from my session.
   * AC-5: A name that does not identify exactly one Actor is refused with a
     clear message, and nothing is created or changed.
   * AC-6: I can change an existing card by its stable number, without touching
     the rest of the board.
   * AC-7: I can add a card; its number is assigned for me, so I never pick one.
   * AC-8: I can remove a card by its number.
   * AC-9: I can add and remove the board's own fields and the options of a
     field; a change that would leave a card with a value that no longer exists
     is refused.
   * AC-10: Every board change an actor can reasonably need is reachable through
     a tool, so hand-editing the YAML is never the only route. The one known
     exception is renaming a field or an option, which stays a hand edit
     (``REQ_KAN_FIELDS`` AC-11).
   * AC-11: When I send a call with a missing, misspelled or wrongly typed
     parameter, I am told which parameter is wrong and nothing is changed; I do
     not get a technical error back.
   * AC-12: A change that would make the board invalid is refused with the
     reason, and the board stays exactly as it was, so a tool call can never
     leave a board that no longer opens.
   * AC-13: Each tool's description shows one short example call, so I can see
     the expected shape before my first attempt.
   * AC-14: When I update or remove an existing card or change the board's
     fields, stale writes are refused without modifying the board if the board
     changed since I last read it, so concurrent edits by the user or another
     actor are never silently overwritten.


.. story:: Query a Board Without Reading All of It
   :id: US_KAN_QUERY
   :status: implemented
   :tracked_by: AREA_KANBAN
   :priority: required
   :links: US_KAN_TOOLS

   **As an** Actor,
   **I want** to ask a board for just the items I care about, and get back only
   the fields I need to identify them,
   **so that** working with a large board does not consume my context window on
   items I am not acting on.

   **Context:**
   Boards have been observed at 1000+ lines (user observation, 2026-08-24). The
   only way to see a board's contents today is to read the whole YAML file,
   which grows without bound as the board fills. This is a different problem
   from the other tools in ``US_KAN_TOOLS``: those exist so edits go through
   guards, this one exists so reading stays affordable. Acceptance is therefore
   about result *size*, not correctness.

   **Acceptance Criteria:**

   * AC-1: Items can be narrowed by ``status``, by ``labels``, or by both
     together.
   * AC-2: By default the result carries only enough per item to identify and
     triage it — not the item's full contents.
   * AC-3: The result size scales with the number of *matching* items, not with
     the size of the board.
   * AC-4: Asking for a narrow slice of a large board does not require reading
     the board file into context first.
   * AC-5: A query matching nothing is an ordinary empty result, not an error.
   * AC-6: When I need the full contents of the items I have narrowed down, I can
     ask for them explicitly; I then get the full contents of the matching items
     only, never of the rest of the board, and never without asking.
   * AC-7: I can ask a board which status values (its columns), which values its
     other selection fields offer, and which labels it has, with the number of
     cards for each, so that I can build a filter without reading the board or
     listing its items.
   * AC-8: Items can also be narrowed by the value of a field the board declares,
     for example the priority: a selection field matches the option I name, a
     text field matches the cards whose text contains the words I give. This
     combines with the narrowing of AC-1, so that I do not have to list a whole
     status to find the items of one priority.


.. story:: Kanban Skill and Instructions Content
   :id: US_KAN_SKILL
   :status: implemented
   :tracked_by: AREA_KANBAN
   :priority: required
   :links: US_KAN_TOOLS; US_MOD_SKILL_PROVISION; US_ACTOR_WHOAMI

   **As an** Actor,
   **I want** the kanban skill and instructions to describe the board ontology,
   the tool workflow, and the traps I can fall into,
   **so that** I can author and edit a board correctly on the first attempt
   without opening ``kanban.schema.json``.

   **Context:**
   GH #57 reports four gaps hit in a single session. The reporter had to locate
   the schema file inside the installed extension folder to discover field-type
   constraints, and lost the most time to a trap that produces no error at all:
   an item key that is not declared in ``fields[]`` is accepted by the schema,
   downgraded to a warning by the validator, and then never rendered. Three
   authoring attempts failed before the cause was found.

   The asset files exist (delivered by ``US_MOD_SKILL_PROVISION``) but document
   only the four tools and the board convention. This story is about their
   content, not their delivery.

   **Acceptance Criteria:**

   * AC-1: The skill documents the full item property set — which are required,
     which are built in, and what each accepts — so the schema file does not
     have to be opened to author a board.
   * AC-2: The skill documents which field types may be declared in ``fields[]``
     and what each one accepts.
   * AC-3: The skill documents that an undeclared item key is accepted, warned
     about rather than rejected, and never rendered — the trap named in GH #57.
   * AC-4: The skill documents that ``ownerName`` is always supplied: the
     calling Actor's own name, which it knows from its identity
     (``US_ACTOR_WHOAMI``), addresses its own board; another entity's name
     addresses that entity's board.
   * AC-5: The instructions file agrees with the schema on every claim it makes
     about required keys and property names.
   * AC-6: The skill documents the read-before-write concurrency workflow so
     actors pass the current board version when modifying or removing existing
     items or fields and recover cleanly from stale-write refusals.


.. story:: Named Freeform Text Fields
   :id: US_KAN_TEXTFIELD
   :status: implemented
   :tracked_by: AREA_KANBAN
   :priority: required
   :links: US_KAN_BOARD

   **As a** Jarvis User,
   **I want** to declare named freeform text fields on a board I author,
   **so that** I can record per-item prose such as a rationale or a blocker
   under a name that says what it is.

   **Context:**
   Today an item has exactly one freeform string slot: the built-in ``notes``.
   It is generic and unnamed, so a board that wants two kinds of prose, or one
   kind with a meaningful name, has nowhere to put it. Declaring the field as
   ``single_select`` is not a workaround — that type requires an enumerated
   option list, which is the opposite of freeform. GH #57 gap 4.

   **Acceptance Criteria:**

   * AC-1: A board can declare a field of a freeform text type in ``fields[]``,
     alongside existing single-select fields.
   * AC-2: An item may carry any string value under such a field's name; no
     option list is required or consulted.
   * AC-3: Values of declared text fields are visible on the card in the
     rendered board.
   * AC-4: Declaring a text field does not change how existing single-select
     fields validate or render — existing boards behave exactly as before.
   * AC-5: The built-in ``notes`` property continues to work unchanged, so no
     existing board needs editing.


.. story:: Turn Kanban Off for a Workspace
   :id: US_KAN_ENABLE
   :status: implemented
   :tracked_by: AREA_KANBAN
   :priority: required
   :links: US_KAN_BOARD; US_KAN_TOOLS

   **As a** Jarvis User,
   **I want** to turn Kanban off completely for one workspace while Kanban stays
   installed,
   **so that** a workspace that tracks its work some other way, for example with
   Tasks, shows no Kanban and carries nothing of it.

   **Acceptance Criteria:**

   * AC-1: Kanban is on until I turn it off, and turning it off in one workspace
     leaves every other workspace as it was.
   * AC-2: While Kanban is off, I see no Kanban command or menu entry in that
     workspace.
   * AC-3: While Kanban is off, an Actor in that workspace has no Kanban tool.
   * AC-4: While Kanban is off, the workspace holds no Kanban instruction or skill
     that Jarvis put there; a file I wrote myself is never removed.
   * AC-5: Turning Kanban off or on takes effect at once, without reloading the
     window.
   * AC-6: While Kanban is off, a board file opens as plain text.
   * AC-7: Turning Kanban off never changes or deletes a board file.
