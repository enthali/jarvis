Messaging User Stories
======================

.. story:: MCP Server for External Tool Access
   :id: US_MSG_MCPSERVER
   :status: implemented
   :tracked_by: AREA_MESSAGING
   :priority: mandatory
   :links: US_COM_SEND; US_COM_FIND

   **As a** Jarvis User,
   **I want** the Jarvis tools that the extension registers (for example jobs,
   reminders, Kanban, PIM) to be accessible via an embedded MCP server on
   localhost,
   **so that** external clients (heartbeat scripts, other VS Code instances,
   Claude Desktop) can interact with the same tool surface without being inside a
   VS Code Chat session.

   **Acceptance Criteria:**

   * AC-1: When I have enabled it, Jarvis runs an embedded MCP server. It is off
     until I enable it (``REQ_CFG_MCPDEFAULTOFF``)
   * AC-2: Every Jarvis tool in the shared tool registry is also exposed
     through the MCP server, with the same name and input schema (except the
     message tools of AC-7)
   * AC-3: The MCP server port SHALL be configurable via ``jarvis.mcpPort``
     (default ``31415``)
   * AC-4: A status bar item SHALL show ``Jarvis MCP: <port>`` when the MCP
     server is running and SHALL be hidden when MCP is disabled
   * AC-5: When enabled, the MCP server is available as soon as Jarvis is active
     and ends with it; when disabled, nothing starts
   * AC-6: The MCP server SHALL only bind to ``127.0.0.1`` — no external
     network access
   * AC-7: The tools for sending, receiving and finding messages between Actors
     (``US_COM_SEND``, ``US_COM_FIND``) are not offered through MCP, because the
     sender of a message must be the Actor whose chat sends it
     (``US_COM_SENDER``; User, 2026-10-29). An external caller wakes an Actor with
     a heartbeat job or a reminder.


.. story:: Message Audit Log
   :id: US_MSG_LOGGING
   :status: implemented
   :tracked_by: AREA_MESSAGING
   :priority: optional
   :links: US_COM_SEND

   **As a** Jarvis User,
   **I want** a persistent archive of delivered inter-actor messages, outgoing
   cross-workspace messages, reminders, heartbeats, and user prompts directed
   at Actors, with independent controls over what is recorded,
   **so that** I can review the full communication history across Actors and
   channels while keeping personal prompt text opt-in.

   **Acceptance Criteria:**

   * AC-1: Message archiving is enabled by default; when enabled, delivered
     inter-actor messages and outgoing cross-workspace messages are recorded in
     the persistent message archive, while deleting an undelivered pending
     message does not create an archive entry
   * AC-2: Recorded archive entries are never modified or truncated by read,
     receive, or delete operations — the archive grows monotonically until
     cleared by the User
   * AC-3: The archive is stored with the other message state, so it can be
     found, backed up, or cleared together with it
     (``US_CFG_RUNTIMELAYOUT``). Its exact location is owned by
     ``US_CFG_FIXEDPATHS``, not by this story
   * AC-4: When message archiving is enabled, recording of delivered reminders,
     delivered heartbeats, and user prompts directed at an Actor can each be
     controlled independently (all on by default); user prompts are recorded
     with metadata only by default, and including user prompt text is
     separately opt-in (off by default)
   * AC-5: Turning message archiving off stops recording all sources
     (inter-actor messages, cross-workspace sends, reminders, heartbeats, and
     user prompts) without affecting delivery or execution


.. story:: Predictable Editor-Group Placement with Focus Restore
   :id: US_MSG_EDITORPLACEMENT
   :status: approved
   :tracked_by: AREA_MESSAGING
   :priority: mandatory
   :links: US_COM_NAME; US_COM_DELIVERY; US_ACTOR_TREE; US_ACTOR_FILES_TREE

   **As a** Jarvis User,
   **I want** chat, docs, and delivery tabs to open in predictable, stable
   editor-group columns (Main / Docs / Secondary) with my focus automatically
   restored after a system-initiated delivery,
   **so that** Auto-Delivery no longer disrupts my current work by jumping my
   focus around, and I always know where a given kind of tab will land.

   **Acceptance Criteria:**

   * AC-1: Clicking an Actor node in the ACTORS tree always opens/focuses its
     chat in a fixed Main column (column 1), regardless of where else it may
     currently be open.
   * AC-2: Opening a `context.md`/YAML/agent file from the ACTORS tree always
     opens/focuses it in a fixed Content column (column 2) — shared, since
     the ``message-flow-diagram`` CR, with the message-flow diagram Webview
     Panel (both are non-Main "read/reference" content and coexist as
     separate tabs within the same column; see ``US_FLOW_CHORDVIEW``).
   * AC-3: A system-initiated delivery to a session with no open tab opens it
     in the current last-existing column (Secondary) — no runaway column
     creation, no manual configuration required.
   * AC-4: If a tab is already open anywhere — including a column the user
     manually moved it to — the system finds and focuses it there instead of
     moving or duplicating it (except for the Main-column click rule, which
     always relocates to column 1).
   * AC-5: Before a system-initiated delivery (Auto-Delivery), my current
     focus (an editor tab or a terminal) is remembered and automatically
     restored immediately after the delivery completes.
   * AC-6: No new configuration or persisted state is introduced — the
     placement and restore behavior is derived entirely from the current
     editor layout at the moment of the action.


.. story:: Time-Scheduled Reminders
  :id: US_MSG_REMINDERS
  :status: implemented
  :tracked_by: AREA_AUTOMATION
  :priority: optional
  :links: US_COM_SEND; US_COM_DELIVERY

  **As a** Jarvis User,
  **I want** to register a time-stamped reminder so that a message is
  delivered to a named Actor at a specified point in time,
  **so that** I can schedule future notifications without having to monitor the
  clock myself.

  **Acceptance Criteria:**

   * AC-1: A reminder can be registered with message text, a target Actor, and
     a future delivery time, returning a unique identifier for it
   * AC-2: At the scheduled delivery time, the reminder message is delivered
     into the target Actor's chat with a clear reminder label
   * AC-3: After delivery, the reminder fires once and no longer appears as a
     pending reminder
   * AC-4: Open reminders can be listed with their identifier, text, target
     Actor, scheduled delivery time, and remaining time
   * AC-5: A pending reminder can be cancelled by identifier before it fires
   * AC-6: Pending reminders are visible both in the dedicated "Reminders"
     sidebar view and under the target Actor's foldable "Automations" node in
     the Actors view (each surface independently showable or hideable without
     affecting scheduling or delivery), with target, scheduled time, countdown,
     and cancel action
   * AC-7: Pending reminders survive VS Code restarts and are delivered once
     their scheduled time arrives
   * AC-8: Clicking a reminder opens or focuses the target Actor's chat
   * AC-9: Each pending reminder in the "Reminders" sidebar view shows its
     delivery time at the very start of its entry, so that the time stays
     readable in a narrow sidebar; the exact time is available on hover


.. story:: Messages and Reminders in the Jarvis Explorer
    :id: US_MSG_TREE
    :status: implemented
    :tracked_by: AREA_MESSAGING
    :priority: optional
    :links: US_EXP_SIDEBAR; US_CFG_FEATURETOGGLES; US_MSG_REMINDERS

    **As a** Jarvis User,
    **I want** a Messages view and a Reminders view in the Jarvis sidebar,
    **so that** I can see what is queued and what is scheduled, and jump to the
    entry in its file, without leaving the editor.

    **Acceptance Criteria:**

    * AC-1: The Messages view lists discovered Actors (including those with zero
      waiting messages) and any other destination with waiting messages, grouped
      by target session. When the pending-messages filter is off and neither
      Actors nor waiting messages exist, it shows the single entry ``nothing to
      deliver``; when the filter is active (AC-5), only destinations with waiting
      messages or the filtered empty state are shown.
    * AC-2: Clicking a message opens the message queue file and reveals that
      message. If the position cannot be determined, the file opens at its
      start, without an error dialog. Clicking only navigates: the queue and the
      tree stay unchanged.
    * AC-3: The Messages view is shown only while the Messages feature is
      enabled; the Reminders view is shown while both the Messages and the
      Reminders features are enabled (``US_CFG_FEATURETOGGLES``) and the
      Reminders view is not hidden by the User (hiding the view does not
      disable Reminders). The content of the Reminders view is specified by
      ``US_MSG_REMINDERS``.
    * AC-4: A "Collapse All" button in the title bar of the Messages view and of
      the Reminders view collapses every expanded node in one click. It only
      changes what is expanded: no node is removed, reordered, or reloaded, and
      no click action fires.
    * AC-5: The User can toggle a filter in the Messages view to show only
      Actors with waiting messages and can see when the filter is active; when
      the filter is active and no messages are waiting, the view states this
      clearly. The filtered view updates live as messages arrive or are
      received and resets to showing all Actors when the window reloads.
    * AC-6: Each waiting message shown under a destination identifies its
      sender reference (including cross-workspace origin when present)
      alongside a preview of the message text, so the User can tell at a glance
      who sent each queued message.


