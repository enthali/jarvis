Auto Delivery Acceptance Criteria
=================================

Manual procedure for opt-out automatic delivery of the Messaging module,
executed by the User in an Extension Development Host on the ``testdata``
workspace, as one journey in one sitting. Pending messages live under
``<workspace>/.jarvis/messages/inbox/`` and paused exceptions in
``<workspace>/.jarvis/messages/delivery-paused.json``. To queue a message for
the Actor ``TestTarget``, run ``Jarvis: Run Heartbeat Job`` and select the job
``t8-queue-message`` of ``testdata/heartbeat/heartbeat.yaml``. The delay
between a queued message and its announcement is not specified; the tester
records what is observed. A result that could not be observed is recorded
NOT RUN, not PASS.

.. ac:: Actors start active in the Messages tree, toggle between paused and active, and batch direct deliveries while busy
   :id: AC_AUTODELIVERY_JOURNEY
   :status: approved
   :validates: US_COM_DELIVERY

   **Given** the Messages view in the Jarvis Explorer with ``delivery-paused.json``
   absent or empty (all discovered Actors active by default), ``TestTarget``
   discovered as an Actor with 0 pending messages, and the chat of ``TestTarget``
   closed in every column

   1. **When** the tester expands the Messages view
      **Then** there is no "Auto Delivery" group node; ``TestTarget (0)`` appears
      directly at root level with a green play/deliver arrow icon and an inline
      Pause button.

   2. **When** the tester opens two editor columns (an Actor chat in column 1,
      ``context.md`` in column 2), focuses ``README.md`` in one of them, runs the
      job ``t8-queue-message`` and waits for delivery, and repeats this
      with the integrated terminal focused instead of ``README.md``
      **Then** no tab for ``TestTarget`` opens, no editor column is added, the
      focus stays in ``README.md`` and in the terminal respectively, and when the
      tester opens ``TestTarget``'s chat the delivered turn carries the preamble
      ``[Jarvis Message | from: <sender> | <timestamp>]`` followed by the
      message text (with no empty notification or ``jarvis_receiveMessage``
      round trip), and the message is archived from ``inbox/`` once the turn
      starts.

   3. **When** the tester clicks Pause on ``TestTarget``, runs
      ``Developer: Reload Window``, and runs ``t8-queue-message``
      **Then** ``TestTarget`` shows a pause icon before and after the reload,
      ``delivery-paused.json`` contains ``TestTarget``, and the queued message
      waits in ``inbox/`` without setting ``notified`` or delivering
      automatically.

   4. **When** the tester presses manual Send (``$(debug-start)``) on the paused
      ``TestTarget`` node
      **Then** the waiting message is delivered directly to ``TestTarget``'s
      chat without changing its paused state.

   5. **When** the tester clicks Resume on ``TestTarget``
      **Then** ``TestTarget`` returns to the green play arrow icon, is removed
      from ``delivery-paused.json``, and resumes automatic delivery.

   6. **When** ``TestTarget``'s chat is busy on a long turn and two messages are
      queued in succession
      **Then** both messages stay in ``inbox/`` while waiting, only one queued
      entry waits in ``TestTarget``'s chat containing both messages in arrival
      order (each with its ``[Jarvis Message | from: <sender> | <timestamp>]``
      preamble), exactly one turn starts for the batch when the running turn
      finishes, and both messages move from ``inbox/`` to ``archive/`` once that
      turn starts.

   7. **When** the tester switches ``jarvis.messages.deliveryMode`` to
      ``"steering"`` and queues a message to ``TestTarget`` (both when idle and
      when busy)
      **Then** the idle chat starts a turn at once and the busy chat receives
      the framed message directly into the active turn without destroying the
      running turn or queue-batching it.
