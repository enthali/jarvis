Cross-Workspace Messaging Acceptance Criteria
=============================================

These criteria validate same-machine cross-workspace messaging, offline
queuing, and scan-time migration from legacy JSON-array queues to the
file-per-message ``inbox/`` and ``archive/`` store (``AREA_MESSAGING``,
``AREA_FLOW``).

**Setup:** Use two disposable root workspaces ``ws-alpha`` and ``ws-beta`` on
the same machine with ``packages/core`` and ``packages/flow`` enabled.
``ws-alpha`` has root Actor ``Lead``; ``ws-beta`` has root Actor ``Analyst``
and worktree Actor ``Scout@lab`` in a linked Git worktree ``lab``. Both
workspaces have been opened at least once so both are registered in
``~/.jarvis/workspaces/``.

.. ac:: Actors send and reply across workspaces, including to a Worktree Actor and a closed workspace
   :id: AC_CROSS_WORKSPACE_MESSAGING_JOURNEY
   :status: approved
   :validates: US_COM_SEND; US_COM_SENDER; US_COM_FIND

   **Given** ``ws-alpha`` and ``ws-beta`` are open and registered, and local
   messaging works in both workspaces

   1. **When** ``Lead`` in ``ws-alpha`` lists Actors and then lists Actors for
      ``ws-beta``
      **Then** the local list names ``ws-beta`` as a known workspace, and
      listing ``ws-beta`` returns ``Analyst:ws-beta`` and
      ``Scout@lab:ws-beta``.
   2. **When** ``Lead`` sends "hello worktree" to ``Scout@lab:ws-beta``
      **Then** a single ``.json`` file appears in
      ``ws-beta/.jarvis/messages/inbox/``, ``Scout@lab`` receives it with
      ``sender`` ``Lead:ws-alpha``, and the file moves atomically to
      ``ws-beta/.jarvis/messages/archive/``.
   3. **When** ``Scout@lab`` replies "ack" to the returned sender
      ``Lead:ws-alpha``
      **Then** ``Lead`` in ``ws-alpha`` receives "ack" with ``sender``
      ``Scout@lab:ws-beta``, and local bare addresses in both workspaces still
      resolve locally without cross-workspace or cross-worktree fallback.
   4. **When** the ``ws-beta`` window is closed (and its heartbeat ages past
      the offline threshold) and ``Lead`` sends "while closed" to
      ``Analyst:ws-beta``
      **Then** the destination is still validated, the message file is queued
      in ``ws-beta/.jarvis/messages/inbox/``, the tool result states that the
      message is queued and ``ws-beta`` appears offline (not delivered), and
      when ``ws-beta`` reopens ``Analyst`` receives "while closed".
   5. **When** a workspace containing legacy ``queue.json`` and ``log.json``
      (or ``message-log.json``) opens without any manual migration step
      **Then** pending entries are migrated to ``inbox/``, history entries are
      migrated to ``archive/``, both legacy files are retired, Messages shows
      the pending entries, and Flow shows the archived history with no
      duplicates.
