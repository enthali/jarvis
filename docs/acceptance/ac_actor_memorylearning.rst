Actor Memory Learning Acceptance Criteria
=========================================

These criteria validate that an Actor keeps the decision-level lesson of an
outcome and folds older notes into one statement when a new insight covers them
(``AREA_ACTOR``).

**Setup:** Use a disposable Extension Development Host (EDH) on the testdata
workspace (``testdata/test.code-workspace``) with ``packages/core`` enabled, a
connected, authenticated Agent Host and the default ``jarvis.actor.autoProvision``.
Confirm that ``.github/instructions/jarvis-actor.memory.instructions.md`` exists
in the workspace. The chat of ``Test1`` can run an agent turn. Keep a copy of
``testdata/.jarvis/actors/Test1/context.md`` and its ``memory/`` folder to
compare. Run the journey in order.

.. ac:: An Actor keeps the lesson of an outcome as guidance and folds overlapping notes into one statement
   :id: AC_ACTOR_MEMORYLEARNING_JOURNEY
   :status: approved
   :validates: US_ACTOR_MEMORYLEARNING

   **Given** the setup above and the ``Test1`` chat opened from its Actor node

   1. **When** I tell the Actor that its last two attempts to start a
      long-running job failed because it did not check first whether another
      instance already held the job's lock, and ask it to remember what matters
      **Then** the new entry in the memory of ``Test1`` states what to do
      (check the lock before starting), why, and when it applies; it does not
      retell the two failed attempts.
   2. **When** I tell the Actor that the check before starting should in fact
      apply to every shared resource, not only the job lock, and ask it to
      update its memory
      **Then** the memory holds one simple statement for all shared resources in
      place of the earlier lock entry and a new overlapping one; the outdated
      entry is gone.
   3. **When** I ask the Actor what it will do before using a shared resource
      **Then** the Actor names the check from its memory in one or two sentences,
      without a new procedure or form to fill in.
   4. **When** I delete the memory instruction file from the workspace, reload
      the window and look at the file again
      **Then** the file is back and contains both rules, "Learn from outcomes"
      and the one on consolidating superseded knowledge, after the eight earlier
      rules.
