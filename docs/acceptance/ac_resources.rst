Resource Mutex Acceptance Criteria
==================================

Manual procedure for the Resource Mutex module, executed by the User in an
Extension Development Host on the ``testdata`` workspace with the chats of
``TestSender`` and ``TestTarget`` open. The resource tools derive ownership from
the calling chat. Queue, state, logs and generated catalog files are inspected
only after the tool calls complete. A result that cannot be observed is recorded
NOT RUN, not PASS.

.. ac:: Actors coordinate one resource through grant, FIFO queue, wake-up, reload, catalog and User intervention
   :id: AC_RES_MUTEX_JOURNEY
   :status: approved
   :validates: US_RES_MUTEX; US_RES_CATALOG; US_RES_VIEW

   **Given** no resource named ``uat-resource`` exists, the Resources view is open,
   the two Actor chats are idle, and no message waits for either Actor

   1. **When** ``TestSender`` calls ``jarvis_createResource`` for
      ``uat-resource`` with a visible description, then calls
      ``jarvis_listResources``
      **Then** the Resources view shows ``uat-resource`` as free, the tool list
      contains its description with no holder or waiter, and the generated
      ``jarvis-resources.catalog.instructions.md`` contains only declared names
      and descriptions (not holder, queue or timestamp state).

   2. **When** ``TestSender`` acquires ``uat-resource`` with reason
      ``UAT owner``, ``TestTarget`` acquires it with reason ``UAT next``, and
      each repeats its own acquire once
      **Then** the first answers ``granted``, the second answers ``queued`` at
      position 1, the holder gets ``already_owned``, the waiter gets
      ``already_queued`` at position 1, and the Resources view shows the holder
      reason and ordered waiting Actor.

   3. **When** ``TestSender`` releases ``uat-resource``
      **Then** the Resources view shows ``TestTarget`` as holder with reason
      ``UAT next``, and ``TestTarget``'s chat receives the framed wake-up message
      from ``Resource`` naming the resource and release reminder through the
      standard inbox delivery path.

   4. **When** a third Actor queues behind ``TestTarget``, the User clicks
      **Force Release**, and later queues ``TestTarget`` behind another holder
      and clicks **Remove from Queue** on its waiter row
      **Then** Force Release promotes the FIFO waiter and sends one ``Resource``
      wake-up, Remove from Queue removes only the selected Actor, the other
      queue order remains unchanged, and each action logs actor ``User`` in the
      JSONL resource log.

   5. **When** the tester reloads the window while one holder and one waiter
      remain, calls ``jarvis_listResources``, and inspects Resources
      **Then** the holder, reason, acquisition time, waiter and FIFO position
      survive unchanged, and the view renders the same state.

   6. **When** the tester tries acquire/release for an unknown resource and
      tries to delete the held ``uat-resource``
      **Then** each error lists ``uat-resource``, deletion names the holder and
      waiter state, and no holder or queue entry changes.

   7. **When** all holders and waiters release, ``TestSender`` deletes
      ``uat-resource``, and the User reopens Resources
      **Then** the tool returns ``deleted``, the catalog file is removed, the
      Resources view shows ``No resources declared``, and the JSONL log contains
      the acquire, queued, repeated, release/promote, User-action and delete
      operations with their actors and results.

   8. **When** the tester recreates ``uat-resource``, pauses delivery to
      ``TestTarget``, and queues ``TestTarget`` and a third Actor in that order
      behind ``TestSender``, then ``TestSender`` releases the resource
      **Then** ``TestTarget`` holds it and has one pending wake-up.

   9. **When** the tester sends an unrelated message to ``TestTarget``,
      reloads the window, clicks **Force Release** and resumes delivery
      **Then** the third Actor holds the resource and receives its wake-up.
      ``TestTarget`` receives only the unrelated message.

.. ac:: The Resource Mutex surfaces and instructions follow the resources feature toggle across reload
   :id: AC_RES_FEATURE_TOGGLE_JOURNEY
   :status: approved
   :validates: US_CFG_FEATURETOGGLES; US_RES_CATALOG

   **Given** one declared Resource Mutex resource exists, the ``Resources`` view
   can be opened, the five ``jarvis_*Resource`` tools are available in an Actor
   chat, and the root and a discovered worktree contain
   ``jarvis-actor.resources.instructions.md`` and
   ``jarvis-resources.catalog.instructions.md``

   1. **When** ``jarvis.resources.enabled`` is unset and the window is reloaded
      **Then** the **Resources** view is visible, all five resource tools are
      available, both instruction files remain installed in root/worktrees,
      and the static rule contains the interchangeable-resource multi-queue
      hint.

   2. **When** the tester sets ``jarvis.resources.enabled`` to ``false`` and
      reloads the window
      **Then** the **Resources** view is hidden, all five resource tools are
      absent from the Actor tool list, and no resource command or watcher
      remains active.

   3. **When** the tester inspects root and discovered worktree
      ``.github/instructions/`` and the ignored resource state
      **Then** both Resources instruction files are removed everywhere while
      unrelated Actor instructions, ``.jarvis/resources.yaml`` and
      ``.jarvis/resourcelogs/`` remain.

   4. **When** the tester sets ``jarvis.resources.enabled`` to ``true`` and
      reloads the window
      **Then** the **Resources** view and five tools return, the static rule is
      provisioned again, the generated catalog is rebuilt from the unchanged
      declared resources, and the holder/queue state from before disablement
      is still present.
