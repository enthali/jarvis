Message Audit Log Acceptance Criteria
=====================================

Manual procedure for the audit log of the Messaging module, executed by the User in an
Extension Development Host on the ``testdata`` workspace, as one journey in one sitting.
The audit log is the per-message ``archive/`` directory under
``<workspace>/.jarvis/messages/``; no permanent archive is part of the test
data, so the tester empties it before the journey. Messages are queued by
``TestSender`` with ``jarvis_sendMessage`` for ``TestTarget``. A result that could not be observed
is recorded NOT RUN, not PASS.

.. ac:: Message archiving is on by default, records delivered messages and enabled activity sources without duplicates, keeps user prompt text opt-in, and stops when switched off
   :id: AC_MSGLOG_JOURNEY
   :status: approved
   :validates: US_MSG_LOGGING

   **Given** the settings ``jarvis.messages.logging``,
   ``jarvis.messages.logReminders``, ``jarvis.messages.logHeartbeats``,
   ``jarvis.messages.logUserPrompts``, and
   ``jarvis.messages.logUserPromptContent`` untouched, no files in
   ``<workspace>/.jarvis/messages/archive/``, and the chats of ``TestSender``
   and ``TestTarget`` open and idle, with automatic delivery paused for
   ``TestTarget``

   1. **When** the tester inspects those five settings in the Settings editor,
      has ``TestSender`` send two uniquely marked messages (``msg-1``,
      ``msg-2``) to ``TestTarget``, and inspects the Messages view and
      ``archive/``
      **Then** ``logging``, ``logReminders``, ``logHeartbeats``, and
      ``logUserPrompts`` are checked, ``logUserPromptContent`` is unchecked,
      both messages are pending in the Messages view, and ``archive/`` contains
      no ``TestSender`` → ``TestTarget`` record (ignoring any ``User`` →
      ``TestSender`` setup prompt if the tester steered ``TestSender`` via
      chat).

   2. **When** the tester first deletes ``msg-2`` with the trash icon in the
      Messages view and then resumes/triggers direct delivery so ``TestTarget``
      receives the remaining pending message (``msg-1``)
      **Then** ``archive/`` contains one ``TestSender`` → ``TestTarget`` entry
      with ``msg-1`` and no entry with ``msg-2``.

   3. **When** the tester records the current count of ``User`` →
      ``TestTarget`` entries in ``archive/``, sends one user prompt directly in
      ``TestTarget``'s chat, and immediately inspects ``archive/`` before
      sending any other prompt to ``TestTarget``
      **Then** ``archive/`` gains exactly one ``User`` → ``TestTarget`` entry,
      with empty ``text`` (metadata only).

   4. **When** the tester — using the Reminder and Heartbeat views or
      ``TestSender``'s chat (not ``TestTarget``'s chat) — schedules a
      near-future Reminder (``rem-marker-1``) for ``TestTarget`` and waits for
      it to deliver, registers a Heartbeat (title ``HB-1``, text
      ``hb-marker-1``) for ``TestTarget``, observes at least one delivery,
      removes ``HB-1`` so no further ticks occur, and then opens ``archive/``,
      the Message Flow chord diagram, and the Log Viewer
      **Then** ``archive/`` contains one ``Reminder`` → ``TestTarget`` entry
      containing ``rem-marker-1``, at least one ``Heartbeat`` → ``TestTarget``
      entry containing ``[HB-1] hb-marker-1`` (with no further ``HB-1`` entries
      appearing after removal), no duplicate ``TestSender`` → ``TestTarget``
      entries, and no additional ``User`` → ``TestTarget`` entries from
      scheduling or removal; the Message Flow chord diagram renders ``User``,
      ``Reminder``, and ``Heartbeat`` edges to ``TestTarget`` cleanly; the Log
      Viewer shows ``(content not logged)`` for the metadata-only ``User``
      entry and offers no Requeue action for it.

   5. **When** the tester checks ``jarvis.messages.logUserPromptContent`` and
      sends a user prompt containing ``prompt-marker-2`` in ``TestTarget``'s
      chat
      **Then** ``archive/`` gains one ``User`` → ``TestTarget`` entry whose
      ``text`` contains ``prompt-marker-2``.

   6. **When** the tester unchecks ``jarvis.messages.logUserPrompts`` (leaving
      ``logUserPromptContent`` checked) and sends a user prompt containing
      ``prompt-marker-3`` in ``TestTarget``'s chat
      **Then** the prompt executes normally and no new ``User`` →
      ``TestTarget`` entry (and no entry containing ``prompt-marker-3``) is
      written to ``archive/``.

   7. **When** the tester re-checks ``jarvis.messages.logUserPrompts`` (so
      ``logReminders``, ``logHeartbeats``, ``logUserPrompts``, and
      ``logUserPromptContent`` are all checked), unchecks
      ``jarvis.messages.logging``, records the total file count in ``archive/``,
      has ``TestSender`` send ``msg-3`` to ``TestTarget`` and ``TestTarget``
      receive it, and sends a user prompt containing ``prompt-marker-4`` in
      ``TestTarget``'s chat
      **Then** delivery and chat execution succeed while the total file count
      in ``archive/`` remains unchanged (neither ``msg-3`` nor
      ``prompt-marker-4`` is archived).

   8. **When** the tester re-checks ``jarvis.messages.logging``, unchecks only
      ``jarvis.messages.logReminders`` without reloading the window, and
      schedules another near-future Reminder (``rem-marker-2``) for
      ``TestTarget``
      **Then** ``rem-marker-2`` is delivered once, the other activity settings
      stay unchanged, and no ``Reminder`` → ``TestTarget`` entry containing
      ``rem-marker-2`` is written to ``archive/``.

   9. **When** the tester re-checks ``jarvis.messages.logReminders``, unchecks
      only ``jarvis.messages.logHeartbeats`` without reloading the window, and
      registers another Heartbeat (title ``HB-2``, text ``hb-marker-2``) for
      ``TestTarget`` and observes at least one delivery
      **Then** ``HB-2`` delivers to ``TestTarget`` and remains listable with
      its stable id and advancing ``runCount``, while no ``Heartbeat`` →
      ``TestTarget`` entry containing ``hb-marker-2`` is written to
      ``archive/``.

   10. **When** the tester removes ``HB-2`` and any remaining test Reminders,
       restores the five settings to their defaults (``logging``,
       ``logReminders``, ``logHeartbeats``, ``logUserPrompts`` checked;
       ``logUserPromptContent`` unchecked), and inspects ``archive/``
       **Then** cleanup succeeds; removal creates no new ``Reminder`` or
       ``Heartbeat`` archive entries; and the previously archived ``msg-1``,
       ``rem-marker-1``, ``hb-marker-1``, and ``prompt-marker-2`` entries remain
       intact in ``archive/``.
