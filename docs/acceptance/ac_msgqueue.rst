Actor Communication Acceptance Criteria
=======================================

Manual procedure for the message path between Actor chats of the Messaging module,
executed by the User in an Extension Development Host on the ``testdata`` workspace
against the real Agent Host, with Copilot Chat signed in, as four journeys. The Actor
fixtures are the folders ``TestTarget``, ``TestSender``, ``Test1`` and ``Test2`` under
``testdata/.jarvis/actors/``; ``TestTarget`` has the summary ``UAT messaging target``
and ``TestSender`` the summary ``UAT messaging sender``. "The chat of X" is opened from
the node of X in the ACTORS view; the tester asks the Actor in plain language and names
the tool, for example "Call jarvis_sendMessage with session TestTarget and text Hello".
The Messages view is in the Jarvis Explorer. Automatic delivery is off for every Actor
unless a journey says otherwise. To queue a message for ``TestTarget`` without
opening that Actor's chat, have ``TestSender`` call ``jarvis_sendMessage``. A result that could not be observed is recorded
NOT RUN, not PASS.

.. ac:: An Actor finds and messages another Actor; waiting messages are shown, survive a reload and are delivered directly on Play
   :id: AC_MSG_SEND_JOURNEY
   :status: approved
   :validates: US_COM_FIND; US_COM_SEND; US_COM_SENDER; US_COM_DELIVERY; US_COM_AUTHORITY

   **Given** the chats of ``TestSender`` and ``TestTarget`` open and idle, automatic
   delivery off for ``TestTarget`` and ``Test1``, and no message waiting for either

   1. **When** the tester has ``TestSender`` call ``jarvis_listActors`` and then
      ``jarvis_sendMessage`` with session ``TestTarget`` twice (text ``Hello A``, then
      ``Hello B``)
      **Then** the Actor list contains ``TestTarget``, ``TestSender``, ``Test1`` and
      ``Test2`` with their summaries; the Messages view shows ``TestTarget (2)`` and
      nothing is written into the chat of ``TestTarget`` by itself.

   2. **When** the tester has ``TestTarget`` call ``jarvis_receiveMessage`` twice
      **Then** the calls return ``Hello A`` and ``Hello B`` from ``TestSender``, and the
      Messages view shows no waiting message for ``TestTarget``.

   3. **When** the tester has ``TestSender`` send one message to ``TestTarget``
      and one message to ``Test1``, opens the
      Messages view, runs ``Developer: Reload Window``, and then clicks the trash icon on
      the message of ``TestTarget``
      **Then** the view shows ``TestTarget (1)`` and ``Test1 (1)`` before and after the
      reload, and after the click only the message of ``TestTarget`` is gone, the message
      of ``Test1`` remains and the view updates.

   4. **When** the tester queues two messages for ``TestTarget`` (the first with the
      text ``Do the dishes``, sent from the chat of ``TestSender``, and a second message
      after it) so that two wait for it, waits one minute, presses Play on the node
      ``TestTarget`` in the Messages view, and then watches the chat while ``TestTarget``
      handles the delivered batch
      **Then** nothing is written into the chat during the minute and both messages keep
      waiting; after Play both waiting messages are delivered directly into the chat in
      one arrival-ordered batch, each framed with the Jarvis message preamble
      ``[Jarvis Message | from: <sender> | <timestamp>]`` on the first line followed by
      its text (so ``Do the dishes`` is attributed to ``TestSender`` and never appears as
      an unframed prompt of the User), without requiring a ``jarvis_receiveMessage``
      call, and once the turn starts the delivered messages are archived and cleared from
      the Messages view.

   5. **When** the tester has ``TestSender`` call ``jarvis_sendMessage`` once with the
      session array ``["TestTarget", "Test1", "TestSender"]`` and text ``Same note``
      **Then** the call returns one outcome line for each address in that order, and
      ``TestTarget``, ``Test1`` and ``TestSender`` each have one waiting message with the
      same text and sender ``TestSender`` (self-sending remains allowed); none is reduced
      to a single shared message.

   6. **When** the tester records the three waiting counts, then calls
      ``jarvis_sendMessage`` with session array ``["TestTarget", "Missing Actor"]`` and
      text ``Must not queue``, and finally calls it with
      ``["TestTarget", "TestTarget@"]``
      **Then** both calls report an error that names ``Missing Actor`` or the duplicate
      recipient respectively, and every waiting count remains unchanged.

   7. **When** the tester queues one real message for ``TestTarget``, has the
      ``TestTarget`` chat call ``jarvis_receiveMessage`` once with an invented
      ``message`` argument and then call it with ``{}``
      **Then** the first call reports that ``jarvis_receiveMessage`` takes no arguments
      and names ``message`` without changing the waiting count; the second call returns
      the real waiting message, never the invented argument.

.. ac:: The Messages view filters to pending destinations and resets on window reload
   :id: AC_MSG_PENDING_FILTER_JOURNEY
   :status: verified
   :validates: US_MSG_TREE

   **Given** automatic delivery is off for ``TestTarget`` and ``Test1``, no pending
   message exists, the Messages view is open, and the filter button is in the
   **Show Only Pending Messages** state

   1. **When** the tester observes the visible rows and toolbar state
      **Then** every discovered Actor, including zero-message rows, is visible with its
      existing active/paused state; the filter button is the unfilled icon and the
      tooltip offers **Show Only Pending Messages**.

   2. **When** the tester clicks **Show Only Pending Messages**
      **Then** zero-message Actors disappear, the toolbar swaps to the filled icon and
      **Show All Actors** tooltip, and the tree shows exactly
      ``No pending messages (filter active)``.

   3. **When** ``TestTarget`` is paused, the tester queues one message for
      ``TestTarget``, then queues one for ``Test1``
      **Then** both rows appear without a manual refresh, with counts ``(1)``;
      ``TestTarget`` retains its pause icon and Resume action while the filter is on.

   4. **When** the tester receives the last message for ``TestTarget`` and deletes the
      last message for ``Test1``
      **Then** each row disappears as its last message is removed without a manual
      refresh, and the filtered empty sentence returns.

   5. **When** the tester runs ``Developer: Reload Window`` while the filter is active
      and reopens the Messages view
      **Then** the filter is off: all zero-message Actor rows return, and the toolbar
      again offers **Show Only Pending Messages**.

.. ac:: An Actor chat is created named and introduced, found again also when archived, and the message tools work in the Agents window
   :id: AC_MSG_CHAT_JOURNEY
   :status: approved
   :validates: US_COM_NAME; US_COM_DELIVERY; US_COM_FIND

   **Given** the Actor ``Test2`` with no chat (a new Actor or its chat deleted),
   automatic delivery enabled for ``Test2``, the Actor ``TestTarget`` with one chat and
   automatic delivery off for it, and the chat of ``TestSender`` open and idle

   1. **When** the tester has ``TestSender`` send ``Test2`` a message and then ticks the
      filter *Created In* ``jarvis-core`` in the Agents window
      **Then** a chat named ``Test2`` exists in the Agents window, its first user turn is
      the start-up instruction (who the Actor is, where its memory is), and the framed
      direct delivery of the message follows only after that.

   2. **When** the tester clicks the node ``TestTarget`` twice with the tab closed in
      between, then marks that chat done (archived) in the Agents window, clicks the node
      again, and queues a message for ``TestTarget`` and presses Play on its node
      **Then** the same chat opens each time; the archived chat is restored and writable
      (not read-only), and the framed message is delivered directly into it.

   3. **When** the tester has the chat of ``TestSender`` in the Agents window call
      ``jarvis_listActors``
      **Then** the result is the same list as in the editor window; if the tester also
      calls a module tool such as ``jarvis_listJobs`` there, it answers only where Jarvis
      runs in that window, and the tester records what was seen.

.. ac:: An Actor waiting for a confirmation shows Waiting, then Working; a failed request shows Error
   :id: AC_ACTOR_ACTIVITY_JOURNEY
   :status: approved
   :validates: US_ACTOR_ACTIVITY

   **Given** the chat of ``TestTarget`` open and idle, and the approval setting at its
   default, so that a terminal command needs the User's confirmation

   1. **When** the tester asks ``TestTarget`` to run ``echo activity-check`` in the
      terminal, leaves it unconfirmed, and later confirms it
      **Then** the node ``TestTarget`` in the ACTORS tree shows Waiting (blue question
      mark); after the confirmation it shows Working (animated spinner), and no activity
      icon once the turn has finished.

   2. **When** the tester provokes a failing request in that chat (for example by
      selecting an unavailable model or cutting network access and sending a prompt),
      observes the node, restores the model or the connection and sends a normal prompt
      **Then** the node ``TestTarget`` shows Error (red circle with a cross) after the
      failure, then Working and no activity icon when the next request has finished. If
      the failure cannot be provoked, this step is recorded NOT RUN.

.. ac:: Actor sessions follow the approval and sandbox settings; scheduled texts carry the agent
   :id: AC_ACTOR_SESSIONCONFIG_JOURNEY
   :status: approved
   :validates: US_COM_SESSIONCONFIG

   **Given** the chat of ``TestTarget`` open and idle, ``jarvis.actors.autoApprove``
   and ``jarvis.actors.sandboxOff`` at their default ``false``, and the agent file of
   ``TestTarget`` with a description

   1. **When** the tester looks at the approval and sandbox pickers of the
      ``TestTarget`` chat and then queues a message for ``TestTarget``
      **Then** the pickers show the host's own values (not Allow All, sandbox as
      before) and the Output Channel ``Jarvis`` shows no configuration change.

   2. **When** the tester sets ``jarvis.actors.autoApprove`` to ``true`` and queues
      another message for ``TestTarget``
      **Then** the approval picker of that chat shows Allow All; the sandbox picker
      is unchanged.

   3. **When** the tester sets ``jarvis.actors.sandboxOff`` to ``true``, deletes the
      ``TestTarget`` chat, and opens ``TestTarget`` again
      **Then** the new chat shows Allow All and the sandbox off.

   4. **When** the tester sets both settings back to ``false`` and queues a message
      **Then** the chat still shows Allow All and sandbox off, and the log shows no
      configuration change.

   5. **When** the tester registers a Heartbeat for ``TestTarget`` with
      ``jarvis_registerJob`` and clicks its ``$(play)`` action
      **Then** the delivered text runs with the agent of ``TestTarget``: the reply
      shows what the agent file requires of every reply.

   6. **When** the tester removes the description from the agent file of
      ``TestTarget`` and fires the Heartbeat again
      **Then** the text is still delivered and the log shows one warning naming
      ``TestTarget`` and the missing description.

   **User validation:** the approval and sandbox pickers are host UI; the User
   confirms in step 2 and 3 that the pickers show the values.
