Message Flow Diagram Acceptance Criteria
========================================

Manual procedure for the message-flow chord diagram of the add-on ``enthali.jarvis-flow``
(Flow module), executed by the User in an Extension Development Host that loads the
core and ``enthali.jarvis-flow`` on ``testdata/test.code-workspace``, as two journeys.
The diagram reads the per-message audit history under
``<workspace>/.jarvis/messages/archive/`` and needs ``jarvis.messages.logging`` on.
The legacy JSON-array fixtures in ``testdata/messages/`` are:
``message-log-flow-sample.json`` (six entries between ``Change Manager`` and
``Dev Engineer``, spread over several weeks) and ``message-log-flow-cap.json`` (520
entries, the oldest 20 involve the sender ``old-only-sender`` that appears in no other
entry). Before using either, back up and clear the current archive, then materialize
one JSON file per entry from PowerShell in ``testdata``:

.. code-block:: powershell

   $fixture = 'messages/message-log-flow-sample.json'
   New-Item -ItemType Directory -Force .jarvis/messages/archive | Out-Null
   Remove-Item .jarvis/messages/archive/*.json -ErrorAction SilentlyContinue
   $i = 0
   Get-Content $fixture -Raw | ConvertFrom-Json | ForEach-Object {
       $file = '{0:D4}.json' -f $i
       $_ | ConvertTo-Json -Compress | Set-Content ".jarvis/messages/archive/$file"
       $i++
   }

The qualified-label fixture
``message-log-flow-long-label/`` is already in archive format: copy its ``*.json``
files directly into the archive. New messages for the live steps come from
``jarvis_sendMessage`` to ``TestTarget`` and are archived when ``TestTarget``
receives them; they add the node ``TestTarget`` after that receive. A result
that could not be observed is recorded NOT RUN, not
PASS.

.. ac:: The diagram opens as one tab, explains a missing log, draws Actors and messages, and a click on an Actor node shows its chat
   :id: AC_FLOW_VIEW_JOURNEY
   :status: approved
   :validates: US_FLOW_CHORDVIEW

   **Given** ``jarvis.messages.logging`` never enabled, no files in
   ``<workspace>/.jarvis/messages/archive/``, and the Messages view of the Jarvis Explorer
   visible

   1. **When** the tester clicks the diagram icon in the title bar of the Messages view
      **Then** a "Message Flow" editor tab opens next to the other tabs, the Messages
      view keeps showing its tree, and the diagram shows an empty state that explains that
      message logging must be enabled to fill it, and no error is shown.

   2. **When** the tester runs ``Jarvis: Open Message Flow`` from the Command Palette
      **Then** the command focuses that tab without opening a second "Message Flow" tab.

   3. **When** the tester enables ``jarvis.messages.logging``, copies
      ``message-log-flow-sample.json`` into ``archive/`` as individual message files,
      closes the "Message Flow" tab,
      opens the diagram again, and hovers the edge from ``Dev Engineer`` to
      ``Change Manager``
      **Then** ``Change Manager`` and ``Dev Engineer`` are nodes on a circle, a
      directional edge connects them for each direction, edges of older messages are
      fainter than those of recent ones without becoming invisible, and the tooltip
      shows the message count (3), the earliest and latest time, and a sample of one
      message text.

   4. **When** the tester schedules a near-future reminder to ``TestTarget``,
      has ``TestSender`` send a message to ``Test2`` while ``Test2`` has no chat, waits
      until the nodes ``TestTarget`` and ``Test2`` are in the diagram (closing and
      reopening the diagram if they do not appear), clicks ``TestTarget`` with its chat
      tab open, clicks it again with that tab closed, and then clicks ``Test2``
      **Then** the open chat tab of ``TestTarget`` is shown, the closed chat opens, and
      clicking ``Test2`` does nothing.

   5. **When** the tester clears the isolated archive and copies the two files from
      ``messages/message-log-flow-long-label/`` into the isolated
      ``.jarvis/messages/archive/``, opens the diagram in a wide pane, then
      narrows the pane far enough that the full radial label would reduce the
      chord below its readable minimum, and finally widens it again
      **Then** the wide view shows the full label inside the pane edges without
      clipping; the narrow view shortens it with an ellipsis while hover still
      shows ``Project Manager:syspilot`` and the chord remains readable; widening
      restores the full label without reopening or manually refreshing the
      diagram.

.. ac:: The lens shows the most recent messages, moves live, and a new message shows up without a manual refresh
   :id: AC_FLOW_LENS_JOURNEY
   :status: approved
   :validates: US_FLOW_CHORDVIEW

   **Given** ``jarvis.messages.logging`` enabled, ``message-log-flow-cap.json`` materialized
   as individual files in ``archive/``, and the diagram open and visible with the default lens, showing no node
   ``TestTarget``

   1. **When** the tester looks at the two lens handles, clicks the "+30" button next to
      the lens, and then drags the end handle beyond its former position
      **Then** the start handle is at rank 1 and the end handle at rank 30; right after
      "+30" the displayed window looks unchanged, and dragging the end handle further now
      reaches older messages (ranks 31 to 60).

   2. **When** the tester has ``TestSender`` send one message to ``TestTarget`` and
      receives it, then waits about five seconds
      **Then** the node ``TestTarget`` and its edge appear without any action in the
      diagram, and the start handle stays at rank 1 on the new latest message.

   3. **When** the tester drags the start handle to rank 5 and then the end handle to
      another rank, then sends and receives three to five messages to/from
      ``TestTarget`` and waits for the diagram to pick them up
      **Then** during each drag a tooltip shows the timestamp of the message at the handle
      and the window and the fading update while the handle moves; after the new messages
      the number shown at the start handle has grown (for example from 5 to 8) while the
      near edge of the window stays at the same message and does not visibly jump.
