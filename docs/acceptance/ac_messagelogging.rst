Message Audit Log Acceptance Criteria
=====================================

Manual procedure for the audit log of the Messaging module, executed by the User in an
Extension Development Host on the ``testdata`` workspace, as one journey in one sitting.
The audit log is the per-message ``archive/`` directory under
``<workspace>/.jarvis/messages/``; no permanent archive is part of the test
data, so the tester empties it before the journey. Messages are queued by
``TestSender`` with ``jarvis_sendMessage`` for ``TestTarget``. A result that could not be observed
is recorded NOT RUN, not PASS.

.. ac:: Message logging is on by default and appends every message; the log is never shortened, and switching logging off stops it
   :id: AC_MSGLOG_JOURNEY
   :status: approved
   :validates: US_MSG_LOGGING

   **Given** the setting ``jarvis.messages.logging`` untouched, no files in
   ``<workspace>/.jarvis/messages/archive/``, and the chats of ``TestSender`` and ``TestTarget``
   open and idle, and automatic delivery paused for ``TestTarget``

   1. **When** the tester searches for ``jarvis.messages.logging`` in the Settings editor,
      has ``TestSender``       send two messages to ``TestTarget``, and inspects the
            Messages view and ``archive/``
            **Then** the setting is checked, both messages are pending and ``archive/``
            contains no record.

   2. **When** the tester has ``TestTarget`` receive the first message with
      ``jarvis_receiveMessage`` and deletes the second with the trash icon in the Messages
      view
      **Then** the archived first message remains unchanged and the deleted
      pending second message creates no archive record.

   3. **When** the tester has ``TestSender`` send a third message and
      ``TestTarget`` receive it
      **Then** the archive contains the first received entry plus the third,
      with the deleted pending message absent.

   4. **When** the tester unchecks ``jarvis.messages.logging``, has
      ``TestSender`` send a fourth message, and has ``TestTarget`` receive it
      **Then** delivery succeeds but the archive count remains unchanged.
