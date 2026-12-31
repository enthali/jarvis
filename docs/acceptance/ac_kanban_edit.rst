Kanban Editing and Drag-and-Drop Acceptance Criteria
====================================================

The editable kanban view of a board file, executed by the User in an Extension
Development Host with the workspace ``testdata/test.code-workspace``. The
journey starts from a fresh temporary copy of ``testdata/kanban/sample.kanban.yaml``
(statuses Backlog, In Progress, Done; a ``priority`` single_select field with
Low, Medium, High; four cards) placed at
``testdata/.jarvis/actors/Change Manager/kanban.yaml``, with two small edits
made only in that temporary copy before opening it:

* prepend a top-level comment line ``# keep this comment`` (so comment
  preservation is observable in step 1);
* add ``labels: [backend]`` to card #2 and change card #4's labels to
  ``[urgent, backend]`` (so a second label lane exists and retaining another
  label during replace is observable in step 3).

Deterministic validation, hash comparison, ``staleRef`` refusal, concurrent
same-version serialization, and YAML preservation rules are covered by automated
tests (``src/tests/kanban-edit-and-optimistic.test.ts``, ``REQ_KAN_EDIT``,
``REQ_KAN_OPTIMISTIC``); this journey covers the live interactive UX in VS Code.

.. ac:: A user edits a kanban board directly via drag-and-drop, detail editing, creation, deletion, and conflict reload
   :id: AC_KAN_EDIT_JOURNEY
   :status: verified
   :validates: US_KAN_BOARD; US_KAN_LANES

   **Given** the prepared temporary copy of ``testdata/kanban/sample.kanban.yaml``
   at ``testdata/.jarvis/actors/Change Manager/kanban.yaml`` opened in the
   kanban view

   1. **When** the tester drags card #1 from ``Backlog`` to ``In Progress``
      **Then** card #1 appears in ``In Progress`` and the underlying YAML file
      updates card #1's ``status`` while keeping ``# keep this comment`` and all
      untouched cards intact.

   2. **When** the tester groups the board by ``priority`` and drags card #1
      diagonally from ``High / In Progress`` to ``Medium / Done``
      **Then** card #1 moves to ``Medium / Done`` in one update and both
      ``status`` and ``priority`` reflect the new values in ``kanban.yaml``.

   3. **When** the tester groups the board by ``Labels`` and drags card #4 from
      the ``urgent`` lane to ``Unlabelled`` (or to a third label lane if added)
      **Then** ``urgent`` is removed from card #4 (or replaced by the target
      label) while ``backend`` remains on card #4.

   4. **When** the tester clicks card #2 to open its detail pane, changes its
      ``status`` dropdown, edits its ``notes`` and clicks outside to blur
      **Then** each change persists directly to ``kanban.yaml`` without needing
      Ctrl+S, and the board reflects the updated values.

   5. **When** the tester clicks the ``+`` button in the board header, enters a
      card name and clicks Create, then opens the new card and deletes it via
      the inline confirmation
      **Then** the new card receives the next sequential ID, appears on the
      board, and disappears after confirmation without reusing its ID.

   6. **When** the tester edits card #3's ``name`` directly in ``kanban.yaml``
      using an external editor and saves
      **Then** the open kanban view reloads automatically to show the external
      edit without overwriting it. (Deterministic ``staleRef`` refusal on a
      mismatched ``expectedVersion`` is intentionally not raced against the
      file watcher by hand; it is verified automatically in
      ``src/tests/kanban-edit-and-optimistic.test.ts``.)
