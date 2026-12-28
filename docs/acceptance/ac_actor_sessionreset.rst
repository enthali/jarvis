Actor Chat Reset Acceptance Criteria
====================================

These criteria validate **Delete Chat Session...** on Actor nodes of the ACTORS
tree (``AREA_ACTOR``).

**Setup:** Use a disposable Extension Development Host (EDH) on the testdata
workspace (``testdata/test.code-workspace``) with ``packages/core`` enabled and
a connected, authenticated Agent Host. The Actors ``Test1`` and ``Test2`` are
the fixtures in ``testdata/.jarvis/actors``. Keep a copy of the files of
``Test2`` (``actor.yaml``, ``context.md``, ``memory/``) and of its inbox to
compare. The chat of ``Test2`` can run an agent turn that lasts at least a
minute. Run the journey in order.

.. ac:: A stuck Actor chat is deleted from the tree with confirmation, leaves no tab, keeps the Actor, and the next open gives a fresh chat
   :id: AC_ACTOR_SESSIONRESET_JOURNEY
   :status: verified
   :validates: US_ACTOR_SESSIONRESET

   **Given** the ACTORS view open after its first scan, the chat of ``Test2``
   opened from its node and holding a few messages, and a message queued for
   ``Test2`` in its inbox

   1. **When** I right-click the node ``Test2`` and look at the menu, then
      open the Command Palette and search for "Delete Chat Session"
      **Then** the context menu offers **Delete Chat Session...** and the
      Command Palette does not; a right-click on a file child of ``Test2``
      offers no such action.

   2. **When** I choose **Delete Chat Session...** on ``Test2`` and then
      decline or dismiss the confirmation (Escape)
      **Then** the question names ``Test2`` and is modal; afterwards the chat
      tab is still open with all its messages and the node is unchanged.

   3. **When** I ask the chat of ``Test2`` for a long task, wait until its node
      shows Working, and choose **Delete Chat Session...** on it, but do not
      confirm yet
      **Then** the question says that a turn is running or waiting for input and
      is lost; the question for an idle Actor does not say so.

   4. **When** I confirm the deletion
      **Then** the chat tab of ``Test2`` closes (a tab of another Actor stays
      open), the node shows no Working, Waiting or other state of the deleted
      chat without my pressing Refresh, and the Agents Window no longer lists
      the chat.

   5. **When** I compare the files and the inbox of ``Test2`` with the copy
      **Then** nothing changed, the queued message is still in the inbox, and
      ``Test1`` and its chat are untouched.

   6. **When** I click the node ``Test2``
      **Then** a new, empty chat opens for ``Test2``, not the deleted one.

   7. **When** I choose **Delete Chat Session...** on an Actor that has no chat
      (for example a fresh Actor never opened), and later stop the Agent Host
      and choose it on ``Test2``
      **Then** the first case shows a message that the Actor has no chat and
      asks nothing; the second shows a message that Jarvis is not connected to
      the Agent Host; nothing changes in either case.
