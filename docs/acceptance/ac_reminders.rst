Reminders Acceptance Criteria
=============================

The time-scheduled reminders of the Messaging module: the tools
``jarvis_setReminder``, ``jarvis_listReminders`` and ``jarvis_cancelReminder``,
the Reminders view and the Actor ``Automations`` node, executed by the User in
an Extension Development Host.

**Setup:** the Actor ``TestTarget`` exists as a test fixture and its chat is open
(click its node in the ACTORS view). An agent chat is open for the tool calls.
No further test data is needed; every reminder is created by a tool call. The
tester computes ``deliverAt`` values with
``new Date(Date.now() + N * 1000).toISOString()`` and cancels all prior test
reminders through ``jarvis_listReminders`` / ``jarvis_cancelReminder`` before
the first run.

.. ac:: Journey: a reminder is set and delivered, a second one is opened and cancelled
   :id: AC_REMINDERS_JOURNEY
   :status: approved
   :validates: US_MSG_REMINDERS

   **Given** ``TestTarget`` not paused (active by default), and the Reminders
   view and the Actor ``Automations`` node visible

   1. **When** the tester has the agent call
      ``jarvis_setReminder({ text: "T-1 test reminder", session: "TestTarget", deliverAt: "<now+30s ISO>" })``
      and waits until ``deliverAt`` has passed
      **Then** a node for the reminder appears in both reminder surfaces; the
      host delivers ``T-1 test reminder`` into the existing ``TestTarget`` chat,
      and completion removes the one-shot entry from both surfaces.
   2. **When** the tester has the agent call
      ``jarvis_setReminder({ text: "T-2 test reminder", session: "TestTarget", deliverAt: "<now+5min ISO>" })``
      and clicks the new reminder node
      **Then** the existing ``TestTarget`` chat is focused; no YAML file opens.
   3. **When** the tester has the agent call
      ``jarvis_cancelReminder({ id: "<id of T-2>" })``
      **Then** the node of ``T-2 test reminder`` disappears from the Reminders
      view.

.. ac:: A pending reminder survives a window reload and is delivered when due
   :id: AC_REMINDERS_SURVIVE_RELOAD
   :status: approved
   :validates: US_MSG_REMINDERS

   **Given** a reminder for ``TestTarget`` with ``deliverAt`` two minutes in the
   future, shown in the Reminders view, and ``TestTarget`` not paused (active by
   default)
   **When** the tester runs ``Developer: Reload Window`` and waits until
   ``deliverAt`` has passed
   **Then** the pending AHP automation is rediscovered in both reminder
   surfaces, and at ``deliverAt`` the host delivers to ``TestTarget`` and
   removes it.

.. ac:: Journey: Reminder and Heartbeat visibility changes do not affect automation
   :id: AC_AUTOMATION_VISIBILITY_JOURNEY
   :status: approved
   :validates: US_MSG_REMINDERS; US_MSG_TREE; US_AUT_HEARTBEAT; US_AUT_HEARTBEATTREE

   **Given** ``TestTarget`` is active; no explicit value is set for
   ``jarvis.reminders.showInView``, ``jarvis.reminders.showInActorTree``,
   ``jarvis.heartbeat.showInView`` or ``jarvis.heartbeat.showInActorTree``;
   the Reminders, Heartbeat and ACTORS views are available

   1. **When** the tester opens Settings and inspects the four settings
      **Then** every setting is ``true`` by default and all four configured
      surfaces are visible without changing an automation.

   2. **When** the tester schedules a Reminder 60 seconds in the future and a
      Heartbeat with ``intervalSec: 10``, confirms that both exist in their
      overview views and under ``TestTarget``'s ``Automations`` node, then sets
      only ``jarvis.reminders.showInView`` to ``false`` without reload
      **Then** only the Reminders view disappears; the existing Reminder
      remains under ``Automations``, both Heartbeat surfaces remain unchanged,
      and the tester can schedule a second Reminder while that view is hidden.
      Each Reminder still arrives once in ``TestTarget`` and leaves the Host
      list after completion.

   3. **When** the tester restores ``jarvis.reminders.showInView``, schedules a
      third pending Reminder, confirms it in both Reminder surfaces, and sets
      only ``jarvis.reminders.showInActorTree`` to ``false`` without reload
      **Then** only the Reminder leaf under ``TestTarget`` disappears; the
      Reminders view still shows the same pending Reminder, the Heartbeat leaf
      under ``Automations`` remains visible, and a fourth Reminder scheduled
      while Actor-tree display is hidden still delivers once and is removed.

   4. **When** the tester restores ``jarvis.reminders.showInActorTree`` and,
      while the Heartbeat is present in both surfaces, sets only
      ``jarvis.heartbeat.showInView`` to ``false`` without reload
      **Then** only the Heartbeat view disappears; the existing Heartbeat
      remains under ``TestTarget``'s ``Automations`` node and both Reminder
      surfaces remain available. A second Heartbeat registered while the
      Heartbeat view is hidden continues to appear in ``jarvis_listJobs``,
      delivers to ``TestTarget`` and keeps its stable logical ``id`` while
      ``runCount`` advances.

   5. **When** the tester restores ``jarvis.heartbeat.showInView`` and, with at
      least one Heartbeat present, sets only
      ``jarvis.heartbeat.showInActorTree`` to ``false`` without reload
      **Then** only Heartbeat leaves disappear from ``Automations``; the
      Heartbeat view still shows the same jobs and Reminder leaves are
      unchanged. A third Heartbeat registered while Actor-tree display is
      hidden still delivers, and the listed logical Heartbeat ``id`` stays
      stable while successive ticks advance ``runCount``.

   6. **When** the tester removes all Reminder entries, keeps all Heartbeats
      hidden from the Actor tree, and expands ``TestTarget``
      **Then** the ``Automations`` node is omitted because zero entries are
      visible, although active Heartbeats remain in the Host list and continue
      delivering.

   7. **When** the tester restores ``jarvis.heartbeat.showInActorTree`` without
      reload, expands ``TestTarget`` and removes every remaining test Heartbeat
      **Then** ``Automations`` immediately reappears with the existing
      Heartbeats, removal succeeds, the node disappears again when no entries
      remain, and no test Heartbeat delivers after the next configured
      interval.
