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
   :status: verified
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
      receives it, then looks at the diagram without any action
      **Then** the node ``TestTarget`` and its edge appear within a few seconds without a
      manual refresh or reopening, and the start handle stays at rank 1 on the new latest message.

   3. **When** the tester drags the start handle to rank 5 and then the end handle to
      another rank, then sends and receives three to five messages to/from
      ``TestTarget`` and waits for the diagram to pick them up
      **Then** during each drag a tooltip shows the timestamp of the message at the handle
      and the window and the fading update while the handle moves; after the new messages
      the number shown at the start handle has grown (for example from 5 to 8) while the
      near edge of the window stays at the same message and does not visibly jump.

   4. **When** the tester closes the diagram, opens it again (the archive holds more
      than 500 entries), and uses the editor (typing, switching tabs) while it opens
      **Then** the diagram shows the 30 most recent messages at once without a blank
      wait, and the editor stays responsive throughout.

   5. **When** the tester switches the diagram to a background tab, has ``TestSender``
      send a message to ``TestTarget``, receives it, and then brings the diagram tab
      back to the front
      **Then** the diagram shows the message right away without a manual refresh.

.. ac:: Message Flow and Message Log open in the Agents Window and follow workspace and worktree switches
   :id: AC_FLOW_AGENTS_WINDOW_JOURNEY
   :status: verified
   :validates: US_FLOW_CHORDVIEW; US_FLOW_LOGVIEWER

   **Given** ``enthali.jarvis-core`` and ``enthali.jarvis-flow`` installed in VS Code
   (1.150+), a main Git repository with archived messages in
   ``<mainRepo>/.jarvis/messages/archive/``, a linked Git worktree of that repository
   (for example ``Crew1``), a second workspace with a distinct message archive, and an
   Agents Window session without a workspace. Use disposable workspaces and local
   test recipients for requeue; save and restore any existing archive and inbox
   data, and ensure the two archives contain distinguishable entries. Have more
   than 30 entries available so the lens and cap can be changed observably.

   1. **When** the tester opens the VS Code Agents Window on a session targeting the
      linked Git worktree and runs ``Jarvis: Open Message Flow`` and
      ``Jarvis: Open Message Log`` from the Command Palette
      **Then** both commands appear in the Command Palette without requiring a
      ``jarvisMessages`` TreeView, both panels open in the Agents Window editor area,
      and both display the main repository's archived messages from
      ``<mainRepo>/.jarvis/messages/archive/``.

   2. **When** the tester clicks Requeue on a local message entry in Message Log while
      the linked Git worktree session is active
      **Then** a confirmation notification appears and the requeued message file is
      written under ``<mainRepo>/.jarvis/messages/inbox/`` (not inside the worktree's
      own folder).

   3. **When** the tester switches to a fresh Agents Window session targeting
      the second workspace (with no saved editor working set), then runs
      ``Jarvis: Open Message Flow`` and ``Jarvis: Open Message Log`` from the
      Command Palette, and finally switches back to the first (worktree) session
      **Then** switching to the fresh session starts without the first session's
      panels (VS Code per-session working set); opening both commands in the
      second session displays the second workspace's archive; and switching back
      to the first session restores both previously opened panels automatically
      with the main repository's archive without re-invoking the commands.

   4. **When** both panels are open and the active workspace folders change
      while the panels remain open:
      (a) the tester scrolls down in Message Log (pausing live refresh), adjusts
      the Time Lens and clicks "+30" in Message Flow, and changes the active
      folder to another folder resolving to the same main repository root
      (main folder or a second linked worktree);
      (b) the tester then changes the active folder to the second workspace,
      adds a distinguishable message to that workspace's archive, and waits up
      to 10 seconds
      **Then** in (a) the same messages remain visible, the adjusted lens and
      expanded cap remain, and the log stays at its previous scroll position
      without resuming live updates; in (b) both open panels automatically reload to
      show the second workspace's message archive, Message Flow resets its cap
      and Time Lens to default live mode, and Message Log returns to the top and
      shows the new message without manual refresh.

   5. **When** the tester switches to an Agents Window session with no workspace
      (or an untrusted/unreadable folder) and opens Message Flow and Message Log
      from the Command Palette (or transitions an open panel to no workspace)
      **Then** both panels show their clean empty state with no error
      notifications or unhandled errors.

   6. **When** the tester opens a classic VS Code editor window on the main repository
      and uses the Messages view title-bar buttons for Message Flow and Message Log
      **Then** both panels open in column 2 and retain all classic-window behavior
      (diagram rendering, live updates, log viewing, and requeue).

   7. **When** the tester closes Message Log and opens it again on an archive with
      more than 500 entries, and uses the editor while it opens
      **Then** the newest entries appear at once, the editor stays responsive, and a
      message archived while the log is at the top appears without a manual refresh.
