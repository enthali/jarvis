Kanban Tool Validation Acceptance Criteria
==========================================

The mutating ``jarvis_*Kanban*`` tools of the Kanban module, executed by the User
in an Extension Development Host with ``packages/core`` and ``packages/kanban``
active and the workspace ``testdata/test.code-workspace`` open. The journey starts
from a fresh copy of ``testdata/kanban/sample.kanban.yaml`` placed at
``testdata/.jarvis/actors/Change Manager/kanban.yaml`` and opened in its kanban
view; every call passes ``ownerName: "Change Manager"`` unless the step says
otherwise.

.. ac:: An Actor's malformed or board-breaking calls are refused with an actionable message and leave the board untouched, and a well-formed call still works
   :id: AC_KAN_TOOL_VALIDATION_JOURNEY
   :status: approved
   :validates: US_KAN_TOOLS

   **Given** the sample board open in its kanban view and an open chat of the Actor
   ``Change Manager``

   1. **When** the tester asks the Actor to update item 1 but to send ``itemId`` as
      the text "one", then to delete an item without giving any item
      **Then** each answer names the wrong parameter (``itemId``), says what was
      expected, and shows no technical error text; the board shows no change.

   2. **When** the tester asks the Actor to update item 1 with an extra parameter
      the tool does not have (for example ``priority: "High"`` at the top level
      instead of inside ``changes``)
      **Then** the answer names the unknown parameter and lists the valid ones, and
      the board shows no change.

   3. **When** the tester asks the Actor to set the ``name`` of item 1 to a list of
      two words instead of one text
      **Then** the answer says the board would be invalid and nothing was written;
      the card of item 1 keeps its name, and the file in ``kanban.yaml`` is
      unchanged (compare it with the copy kept at the start).

   4. **When** the tester asks the Actor to add a field with a type that does not
      exist, for example ``bogus``
      **Then** the answer says the board would be invalid and nothing was written;
      the board shows no new field.

   5. **When** the tester hand-edits one item in ``kanban.yaml`` to an undeclared
      status, then asks the Actor to add a new item named "Extra", then to set that
      broken item to Done
      **Then** both calls succeed, the card "Extra" appears, and the repaired item
      appears in the Done column.

   6. **When** the tester opens the tool list of the Actor and reads the five
      mutating Kanban tools
      **Then** each description ends with one short example call, and each example
      sent as written is accepted.
