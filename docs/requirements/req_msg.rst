Message Queue Requirements
==========================

.. req:: Message Queue Storage
   :id: REQ_MSG_QUEUE
   :status: implemented
   :priority: optional
   :implements: US_COM_SEND
   :links: REQ_AUT_JOBEXEC; REQ_CFG_FIXEDPATHS; REQ_CFG_MSGDIR

   **Description:**
   The extension SHALL maintain a lock-free file-per-message store under
   ``<workspaceRoot>/.jarvis/messages/`` with ``inbox/`` for pending messages
   and ``archive/`` for archived messages (``REQ_MSG_AUDITLOG``). One store
   serves local messages (root and all worktrees) and incoming cross-workspace
   messages.

   **Acceptance Criteria:**

   * AC-1: Each message file SHALL be a JSON object containing ``destination``
     (canonical Actor address within the target workspace), ``sender``
     (canonical Actor address, qualified cross-workspace address, or component
     name), ``text`` (message content), ``timestamp`` (ISO 8601 UTC string), and
     optional ``notified`` (boolean, inbox only).
   * AC-2: Pending messages SHALL be stored as individual ``.json`` files under
     ``<workspaceRoot>/.jarvis/messages/inbox/``, named so lexicographical order
     matches chronological send order (oldest first) and concurrent writes never
     share a filename.
   * AC-3: Publishing a new message SHALL write to a hidden temporary file in
     ``inbox/`` and atomically rename it to its final ``.json`` filename, so
     concurrent senders across windows never overwrite each other and scans
     never read partial files.
   * AC-4: Receiving the oldest waiting message for a destination SHALL claim it
     atomically by moving its file from ``inbox/`` to ``archive/`` (or unlinking
     it when ``jarvis.messages.logging`` is ``false``). Concurrent receivers
     SHALL NOT claim the same message; if a claim loses a race (``ENOENT``), the
     receiver advances to the next matching message.
   * AC-5: ``destination`` and ``sender`` SHALL hold canonical addresses
     (``REQ_ACTOR_ADDRESS`` AC-2, AC-10). One store serves the root and all its
     worktrees, and entries written before worktrees existed stay valid.
   * AC-6: Marking announced messages as ``notified: true`` SHALL update each
     file individually via temporary file and atomic rename only while it still
     resides in ``inbox/``, ignoring files already claimed by receipt.
   * AC-7: After an interruption at any point, every message SHALL reside either
     in ``inbox/`` (pending) or in ``archive/`` (received), never lost and never
     partially written. Temporary dotfiles and unparseable files SHALL NOT block
     scanning of valid messages.

.. req:: Message Tree Display
   :id: REQ_MSG_EXPLORER
   :status: implemented
   :priority: optional
   :implements: US_COM_SEND
   :links: REQ_EXP_TREEVIEW; REQ_MSG_EDITORPLACEMENT

   **Description:**
   The Messages tree view SHALL display root-level destination nodes with their
   pending message count and active/paused auto-delivery state
   (``REQ_MSG_AUTODELIVER_TREE``): when the pending-messages filter is off
   (default), every discovered Actor plus any additional destination with
   pending messages; when the filter is on, only destinations with waiting
   messages.

   **Acceptance Criteria:**

   * AC-1: Messages SHALL be grouped under collapsible root-level nodes labeled
     with the Actor's canonical address (or destination name)
   * AC-2: Each parent node SHALL display the count of pending messages as a
     suffix (e.g. ``Architect (0)`` or ``Scout@lab (3)``)
   * AC-3: Each child node SHALL display the message's sender reference
     (preserving ``@worktree`` and ``:workspace`` qualifiers as stored, with
     ``unknown`` as fallback when ``sender`` is empty or whitespace-only;
     files omitting the required ``sender`` string remain skipped per
     ``REQ_MSG_QUEUE`` AC-1 and AC-7) prominently alongside a truncated
     preview of the message text, so the sender remains visible even in a
     narrow sidebar. Hovering over a child node SHALL display the sender
     and full message text as a tooltip.
   * AC-4: When the pending-messages filter is off, no Actor is discovered, and
     the inbox is empty, a single node with label ``nothing to deliver`` SHALL
     be shown (per ``REQ_EXP_TREEVIEW`` AC-3)
   * AC-5 (``ui-improvements`` CR): Clicking a session group node's label
     SHALL open that session's chat at the Main placement target when a
     live session already exists for that destination, or SHALL be a
     silent no-op (no session created) otherwise — full behavior specified
     by ``REQ_MSG_EDITORPLACEMENT`` AC-10. The node remains expandable
     (AC-1) independent of this click binding, same pattern as
     ``REQ_ACTOR_TREE`` AC-10 for Actor nodes.
   * AC-6: The ``jarvisMessages`` view title bar SHALL provide a filter toggle
     that switches between showing all destinations (default off at activation)
     and showing only destinations with waiting messages. The toggle SHALL show
     visibly whether the filter is active (distinct icon and tooltip). The
     filter state SHALL be session-only (not persisted across a window reload).
   * AC-7: When the pending-messages filter is active, the tree SHALL list only
     destinations that have at least one waiting message (``count > 0``):
     active and paused Actors with 0 waiting messages SHALL be hidden, while
     paused Actors with waiting messages SHALL remain visible with their paused
     state and actions, and non-Actor pending destinations SHALL remain
     visible. When the filter is active and no destination has waiting
     messages, the tree SHALL show a single non-collapsible item labeled
     ``No pending messages (filter active)``.
   * AC-8: While the filter is active, the tree SHALL refresh automatically
     when messages arrive, are received, or are deleted, so rows appear and
     disappear without requiring a manual refresh.

.. req:: Delete Individual Message
   :id: REQ_MSG_DELETE
   :status: implemented
   :priority: optional
   :implements: US_COM_SEND
   :links: REQ_MSG_QUEUE

   **Description:**
   The extension SHALL allow the user to delete a single queued message from the
   Messages tree view.

   **Acceptance Criteria:**

   * AC-1: Each message node SHALL have a trash-icon inline button
   * AC-2: Clicking the button SHALL remove that specific message file from
     ``<workspaceRoot>/.jarvis/messages/inbox/`` by its message file identifier
     (not a mutable array index) without touching ``archive/``
   * AC-3: The Messages tree view SHALL refresh after deletion

.. req:: Embedded MCP Server
   :id: REQ_MSG_MCPSERVER
   :status: implemented
   :priority: mandatory
   :implements: US_MSG_MCPSERVER

   **Description:**
   The extension SHALL embed an MCP (Model Context Protocol) server that exposes
   all registered LM Tools as MCP Tools via HTTP/SSE on localhost.

   **Acceptance Criteria:**

   * AC-1: The extension SHALL start an HTTP/SSE MCP server on ``127.0.0.1``
     during activation when ``jarvis.mcp.enabled`` is ``true`` (default ``false``,
     ``REQ_CFG_MCPDEFAULTOFF``)
   * AC-2: The MCP server SHALL use the ``@modelcontextprotocol/sdk`` package
     with ``StreamableHTTPServerTransport``
   * AC-3: Each tool in the shared Jarvis tool registry (``SPEC_ENG_TOOLREGISTRY``)
     SHALL also be exposed as an MCP Tool with the same name, input schema, and
     equivalent handler logic, so a tool registered by any module is reachable
     through MCP without a second registration
   * AC-4: MCP tool handlers SHALL return JSON objects (not
     ``LanguageModelToolResult``)
   * AC-5: The MCP server SHALL stop cleanly during extension deactivation
   * AC-6: The MCP server SHALL only bind to ``127.0.0.1`` — not ``0.0.0.0``
     or any external interface
   * AC-7: A status bar item SHALL display ``Jarvis MCP: <port>`` when the
     server is running; the item SHALL be hidden when MCP is disabled
   * AC-8: If ``jarvis.mcp.enabled`` is ``false``, the MCP server SHALL not
     start and the status bar item SHALL not be shown
   * AC-9: The message tools of the Jarvis AHP client (``jarvis_sendMessage``,
     ``jarvis_receiveMessage``, ``jarvis_listActors``,
     ``jarvis_createActorSession``; ``SPEC_COM_TOOLS``) SHALL NOT be registered as
     MCP tools; their sender comes from the calling chat, which an MCP client does
     not have (``US_MSG_MCPSERVER`` AC-7)


.. req:: Auto-Delivery Configuration Store
  :id: REQ_MSG_AUTODELIVER_CONFIG
  :status: implemented
  :priority: optional
  :implements: US_COM_DELIVERY
  :links: REQ_MSG_QUEUE; REQ_CFG_FIXEDPATHS

   **Description:**
   Auto-delivery SHALL be **opt-out** by default: the discovered Actor list is
   the source of truth, every discovered Actor starts active (including newly
   created Actors and cross-workspace deliveries), and the extension SHALL
   maintain a persistent JSON file at
   ``<workspaceRoot>/.jarvis/messages/delivery-paused.json`` storing only the
   canonical addresses of Actors whose automatic delivery is paused.

   **Acceptance Criteria:**

   * AC-1: ``delivery-paused.json`` SHALL be a JSON array of strings (canonical
     Actor addresses, ``REQ_ACTOR_ADDRESS`` AC-2) representing paused exceptions
     only.
   * AC-2: The path SHALL be obtained from the central path resolver
     (``REQ_CFG_PATHSINGLESOURCE``) and SHALL NOT be derived from the inbox
     path.
   * AC-3: If ``delivery-paused.json`` does not exist, the paused list SHALL be
     empty (every discovered Actor has automatic delivery active, with no
     error).
   * AC-4: Pausing an Actor SHALL append its canonical address to
     ``delivery-paused.json`` (deduplicated) and persist the file. While paused,
     incoming local and cross-workspace messages SHALL remain in ``inbox/``
     without setting ``notified`` or announcing automatically.
   * AC-5: Resuming an Actor SHALL remove its canonical address from
     ``delivery-paused.json`` and persist the file, resuming automatic delivery.
   * AC-6: If ``delivery-paused.json`` is malformed, the extension SHALL fall
     back to an empty paused list and log a warning.
   * AC-7: Heartbeat jobs and reminders SHALL NOT add or remove destinations
     from ``delivery-paused.json`` when sending messages. A paused destination
     remains eligible for manual notification of its queued messages.
   * AC-8: **Legacy migration:** If legacy opt-in ``autodelivery.json`` exists
     (under ``.jarvis/messages/autodelivery.json`` or ``.jarvis/autodelivery.json``),
     reading the store SHALL retire (remove) the legacy file without copying its
     entries into ``delivery-paused.json``, so all Actors start active and
     previously enabled Actors are never inverted into paused ones.


.. req:: Notified Flag on Queued Message
   :id: REQ_MSG_AUTODELIVER_TAG
   :status: implemented
   :priority: optional
   :implements: US_COM_DELIVERY
   :links: REQ_MSG_QUEUE

   **Description:**
   The ``QueuedMessage`` data type SHALL support an optional ``notified`` boolean
   field to track whether a pending message in ``inbox/`` has already been
   announced.

   **Acceptance Criteria:**

   * AC-1: ``QueuedMessage`` SHALL include an optional ``notified?: boolean`` field
   * AC-2: Messages published via ``appendMessage`` SHALL have ``notified``
     absent (``undefined``) by default
   * AC-3: The ``notified`` flag is not interpreted by ``appendMessage`` or
     ``popMessage`` — only the announcement path (watcher, startup, resume, and
     manual delivery via ``Announcer``) reads and updates it per file
     (``REQ_MSG_QUEUE`` AC-6)
   * AC-4: The manual ``jarvis.sendMessages`` command SHALL ignore the
     ``notified`` field — it always delivers regardless of flag state
   * AC-5: ``popMessage`` behaviour SHALL be unchanged — the flag is irrelevant
     to message consumption


.. req:: Auto-Delivery Message Tree Layout
   :id: REQ_MSG_AUTODELIVER_TREE
   :status: implemented
   :priority: optional
   :implements: US_COM_DELIVERY
   :links: REQ_MSG_AUTODELIVER_CONFIG; REQ_MSG_EXPLORER

   **Description:**
   The Messages tree view SHALL display visible destinations directly at root
   level (with no separate "Auto Delivery" group node), showing each
   destination's pending message count and active vs. paused state directly on
   the row. Root-level visibility follows ``REQ_MSG_EXPLORER`` (all discovered
   Actors when the pending-messages filter is off; only destinations with
   waiting messages when the filter is on).

   **Acceptance Criteria:**

   * AC-1: When the pending-messages filter is off, every discovered
     addressable Actor SHALL appear as a root-level session node in the
     Messages tree, including when it has 0 pending messages (e.g.
     ``Architect (0)``), together with any non-Actor destination that currently
     has pending messages in ``inbox/``. When the filter is active, visibility
     follows ``REQ_MSG_EXPLORER`` AC-6..AC-8.
   * AC-2: There SHALL be NO "Auto Delivery" group node.
   * AC-3: An Actor node whose auto-delivery is active (not in
     ``delivery-paused.json``) SHALL show a green play/deliver arrow icon and
     have ``contextValue`` ``jarvisSessionAutoDeliver``.
   * AC-4: An Actor node whose auto-delivery is paused (present in
     ``delivery-paused.json``) SHALL show a pause icon and have ``contextValue``
     ``jarvisSessionPaused``.
   * AC-5: The manual send button (``$(debug-start)``) SHALL remain available
     on both active and paused session nodes.
   * AC-6: Adding or removing an Actor (Actor scanner change) SHALL refresh the
     Messages tree without requiring a manual rescan.


.. req:: Auto-Delivery Context Menu Commands
   :id: REQ_MSG_AUTODELIVER_CMDS
   :status: implemented
   :priority: optional
   :implements: US_COM_DELIVERY
   :links: REQ_MSG_AUTODELIVER_CONFIG; REQ_MSG_AUTODELIVER_TREE

   **Description:**
   The extension SHALL provide inline and context-menu toggle commands on
   session nodes to pause and resume automatic delivery.

   **Acceptance Criteria:**

   * AC-1: A command ``jarvis.pauseDelivery`` SHALL be available inline and in
     the context menu of active session nodes (``jarvisSessionAutoDeliver``).
   * AC-2: Invoking ``jarvis.pauseDelivery`` SHALL add the session's canonical
     address to ``delivery-paused.json`` and refresh the Messages tree.
   * AC-3: A command ``jarvis.resumeDelivery`` SHALL be available inline and in
     the context menu of paused session nodes (``jarvisSessionPaused``).
   * AC-4: Invoking ``jarvis.resumeDelivery`` SHALL remove the session's
     canonical address from ``delivery-paused.json``, refresh the Messages tree,
     and trigger an auto-delivery pass when connected so waiting messages are
     announced without waiting for a new send.
   * AC-5: Both commands SHALL be registered in ``package.json``
     ``contributes.commands``, hidden from the Command Palette
     (``when: "false"``), and bound in ``contributes.menus.view/item/context``
     with their respective ``when``-clauses.


.. req:: Message Logging Setting
   :id: REQ_MSG_LOGSETTING
   :status: implemented
   :priority: optional
   :implements: US_MSG_LOGGING
   :links: REQ_CFG_GROUPS

   **Description:**
   The extension SHALL provide a boolean configuration setting to enable or
   disable message archiving (on receipt and on outgoing cross-workspace send).

   **Acceptance Criteria:**

   * AC-1: A setting ``jarvis.messages.logging`` (boolean, default ``true``)
     SHALL be in the ``Messages`` settings group in ``package.json``
   * AC-2: When the setting is ``false``, receiving a message SHALL unlink its
     file from ``inbox/`` without creating or writing any file in ``archive/``
   * AC-3: When the setting is ``true``, receiving a message SHALL atomically
     move its file from ``inbox/`` into ``archive/``
   * AC-4: When the setting is ``false``, sending a cross-workspace message
     SHALL NOT write any file into the sending workspace's ``archive/`` (nor
     create ``archive/``); when ``true``, an outgoing cross-workspace send to
     another workspace SHALL write one entry into the sending workspace's
     ``archive/`` (``REQ_MSG_AUDITLOG`` AC-3)
   * AC-5: Four additional boolean settings SHALL be declared in the
     ``Messages`` settings group of ``packages/core/package.json`` to
     independently control activity capture when ``jarvis.messages.logging`` is
     ``true``:

     a. ``jarvis.messages.logReminders`` (default ``true``): archive delivered
        reminders
     b. ``jarvis.messages.logHeartbeats`` (default ``true``): archive delivered
        heartbeats
     c. ``jarvis.messages.logUserPrompts`` (default ``true``): archive user
        prompts directed at an Actor's chat (metadata only unless
        ``jarvis.messages.logUserPromptContent`` is ``true``)
     d. ``jarvis.messages.logUserPromptContent`` (default ``false``): include
        the user prompt text in archived user-prompt entries

   * AC-6: When ``jarvis.messages.logging`` is ``false``, none of the four
     activity-capture sources SHALL write to ``archive/`` (nor create
     ``archive/``). When ``jarvis.messages.logUserPrompts`` is ``false``, no
     user-prompt entry SHALL be written even if
     ``jarvis.messages.logUserPromptContent`` is ``true``; when
     ``logUserPrompts`` is ``true`` and ``logUserPromptContent`` is ``false``,
     the archived entry SHALL have ``text: ""``; when both are ``true``,
     ``text`` SHALL contain the user prompt text.
   * AC-7: All four activity-capture settings SHALL take effect live without
     window reload, and disabling any of them SHALL NOT alter the scheduling,
     execution, or delivery of reminders, heartbeats, or user prompts.


.. req:: Message Audit Log File
   :id: REQ_MSG_AUDITLOG
   :status: implemented
   :priority: optional
   :implements: US_MSG_LOGGING
   :links: REQ_MSG_QUEUE; REQ_MSG_LOGSETTING; REQ_ACTOR_ADDRESS; REQ_MSG_WSREGISTRY

   **Description:**
   The extension SHALL maintain a persistent archive directory holding one JSON
   file per delivered inter-actor message, outgoing cross-workspace message,
   captured activity entry (reminder, heartbeat, or user prompt), or migrated
   message when logging is enabled.

   **Acceptance Criteria:**

   * AC-1: The archive directory SHALL be
     ``<workspaceRoot>/.jarvis/messages/archive/``, obtained from the central
     path resolver (``REQ_CFG_PATHSINGLESOURCE``)
   * AC-2: Each file in ``archive/`` SHALL be a JSON object with the same
     ``QueuedMessage`` shape as ``inbox/`` (``destination``, ``sender``,
     ``text``, ``timestamp``; ``notified`` is omitted for outgoing and
     activity-capture entries). For a received message, ``destination`` is a
     local canonical Actor address; for an outgoing cross-workspace send,
     ``sender`` is the calling Actor's local canonical address and
     ``destination`` is the target's qualified cross-workspace address
     ``<targetCanonicalAddress>:<targetWorkspaceToken>``
     (``REQ_ACTOR_ADDRESS`` AC-10). For captured activity entries,
     ``destination`` SHALL be the target Actor's local canonical address and
     ``sender`` SHALL be ``"Reminder"`` (with reminder text), ``"Heartbeat"``
     (with ``"[<title>] <text>"`` when titled, else ``<text>``), or ``"User"``
     (with ``""`` when ``jarvis.messages.logUserPromptContent`` is ``false``,
     else the prompt text).
   * AC-3: Receiving a message (when ``jarvis.messages.logging`` is ``true``),
     sending a cross-workspace message to another workspace (when
     ``jarvis.messages.logging`` is ``true``), activity capture for enabled
     sources (when ``jarvis.messages.logging`` is ``true`` and the respective
     setting from ``REQ_MSG_LOGSETTING`` AC-5 is ``true``), and scan-time
     legacy migration (``REQ_MSG_MIGRATION``) SHALL be the only writers to
     ``archive/``; deleting a pending message from ``inbox/`` SHALL NOT modify
     ``archive/``. An outgoing cross-workspace entry SHALL be written only
     after publishing to the target workspace's ``inbox/`` succeeds (including
     when the target workspace is offline), with the same ``text`` and
     ``timestamp`` as the published inbox message. If writing that outgoing
     entry to the sending workspace's ``archive/`` fails after target
     publication has succeeded, the send result SHALL still report that the
     target message was queued (preserving online/offline wording) and
     separately surface that it could not be archived locally, rather than
     failing the send. A message addressed to the sender's own workspace via
     its workspace token is a local message and SHALL NOT be archived on send
     (it is archived once, on receipt).
   * AC-4: If ``archive/`` does not exist when the first message is archived, it
     SHALL be created automatically
   * AC-5: Activity capture SHALL capture both direct and queued external user
     prompts while NOT duplicating inter-actor messages already archived on
     receipt (including Jarvis-injected message batches, recovered batches,
     announcements, and Actor start-up prompts); classification of Jarvis-owned
     turns SHALL preserve positive evidence of Jarvis ownership through
     classification (including after inbox consumption and across repeated
     observation) rather than relying on the mere presence of a queued message
     ID. Repeated or concurrent observation of the same automation run or chat
     turn (such as on reconnect or across overlapping writers in multiple
     windows on the same workspace) SHALL produce strictly one immutable
     archive file per logical run or turn identity even if observation
     timestamps differ. Errors writing an activity-capture entry SHALL be
     caught and logged as warnings without interrupting delivery, automation
     cleanup or re-arm, or chat execution.


.. req:: Scan-Time Legacy Message Store Migration
   :id: REQ_MSG_MIGRATION
   :status: implemented
   :priority: required
   :implements: US_COM_SEND
   :links: REQ_MSG_QUEUE; REQ_MSG_AUDITLOG; REQ_CFG_STATEMIGRATION

   **Description:**
   One migration function invoked during the message store scan SHALL migrate
   legacy JSON-array queue and audit-log files into the file-per-message
   ``inbox/`` and ``archive/`` directories, retiring each legacy file only after
   its entries are safely migrated. There SHALL be no separate manual migration
   command and no permanent dual-read mode.

   **Acceptance Criteria:**

   * AC-1: When ``.jarvis/messages/log.json`` or ``.jarvis/message-log.json``
     exists, its valid entries SHALL be written as individual files in
     ``<workspaceRoot>/.jarvis/messages/archive/``.
   * AC-2: When ``.jarvis/messages/queue.json`` or ``.jarvis/messages.json``
     exists, its valid pending entries SHALL be written as individual files in
     ``<workspaceRoot>/.jarvis/messages/inbox/``.
   * AC-3: Each legacy file SHALL be retired from active use (removed, or
     renamed to ``<file>.corrupt`` if unparseable) only after all of its entries
     have been written to the target directory.
   * AC-4: Migrated filenames SHALL be derived deterministically from entry
     identity, so re-running migration after an interruption SHALL NOT duplicate
     any message.
   * AC-5: After migration, Core and Flow SHALL read and write only ``inbox/``
     and ``archive/`` (no permanent dual-read mode).


.. req:: Local Workspace Registry
   :id: REQ_MSG_WSREGISTRY
   :status: implemented
   :priority: required
   :implements: US_COM_SEND; US_COM_SENDER; US_COM_FIND
   :links: REQ_ACTOR_ADDRESS; REQ_MSG_QUEUE

   **Description:**
   Each active Jarvis root workspace SHALL register itself in a per-user local
   registry on the same machine so Actors in other workspaces can discover its
   Actor folder and deliver messages into its ``inbox/``, including while it is
   closed.

   **Acceptance Criteria:**

   * AC-1: The registry SHALL live at ``~/.jarvis/workspaces/`` with one JSON
     file per registered root workspace, written atomically via temporary file
     and rename.
   * AC-2: Only root workspaces SHALL register. A window opened on a Git linked
     worktree SHALL NOT register separately; worktrees continue to use their
     parent workspace's message store.
   * AC-3: Each registry entry SHALL record a stable ``id`` (basename slug plus
     short hash of the normalised root path), logical ``name`` (folder
     basename), ``rootPath``, resolved ``actorsFolder``, ``messagesDir``, and
     ``lastSeen`` (ISO 8601 UTC heartbeat refreshed periodically while active).
   * AC-4: When reading the registry, entries whose ``rootPath`` no longer
     exists on disk SHALL be ignored and pruned best-effort.
   * AC-5: A workspace whose ``lastSeen`` is older than the liveness threshold
     SHALL be treated as offline. Queuing a message into a known offline
     workspace's ``inbox/`` SHALL succeed after validating the destination Actor,
     and the send result SHALL state clearly that the workspace appears offline
     and that the message is queued rather than delivered.
   * AC-6: When two or more registered workspaces share the same folder basename
     ``name``, addressing by that bare workspace name SHALL fail as ambiguous
     and list their disambiguated ``id`` values and root paths; addressing by
     ``id`` SHALL resolve unambiguously.


.. req:: Editor-Group Placement Model
   :id: REQ_MSG_EDITORPLACEMENT
   :status: implemented
   :priority: mandatory
   :implements: US_MSG_EDITORPLACEMENT; US_COM_NAME
   :links: REQ_FLOW_WEBVIEWPANEL

   **Description:**
   The extension SHALL place chat and Actor-file editor tabs into one of
   three semantic targets — **Main**, **Docs**, **Secondary** — derived
   entirely at runtime from the current VS Code editor-group layout
   (``vscode.window.tabGroups``). No new persisted state, YAML flag, or
   runtime map is introduced; every placement decision is computed fresh
   from "does a tab already exist, and where."

   **Note (ahp-mvp):**
   Since the Agent Host path, the chat parts of this model are replaced by
   ``REQ_COM_OPEN``: a click opens or shows the chat in the first editor group
   (AC-1, AC-5, AC-9, AC-12 and AC-13 no longer apply to chats), the Play button
   and the automatic announcement open nothing (``REQ_COM_OPEN`` AC-4), and
   there is no focus snapshot. The code of the Main and Secondary helpers is
   removed. What other features still use is the rule for documents and the
   diagram panel (the Content column, AC-2, AC-3 and AC-11). Whether this model
   is rewritten for documents only or retired is open and not part of the MVP.
   The session UUID lookup that AC-8, AC-11 and AC-12 once relied on is retired
   (``retire-legacy-session-lookup`` CR); the chat-related parts of those
   criteria describe removed behaviour.

   **Acceptance Criteria:**

   * AC-1: **Main** target: view column 1 (fixed). A click on an Actor node
     in the ACTORS tree (``jarvis.openActorSession``) SHALL always result in
     that Actor's chat tab being open and focused in column 1 —
     **regardless of whether the chat session already existed or had to be
     newly created** (``project-actor-click-placement-fix`` CR; supersedes
     the prior "best-effort for new sessions" carve-out — see AC-12 for the
     mechanism that makes the new-session case deterministic too).
   * AC-2: **Docs** target: view column 2 (fixed) — renamed **Content** by
     the ``message-flow-diagram`` CR to reflect that it now hosts more than
     Actor files (see AC-11). Opening a `context.md`, YAML config, or agent
     file from the ACTORS tree (``jarvis.openActorFile``, per
     ``REQ_ACTOR_FILES_TREE``) SHALL open that file in column 2.
   * AC-3: **Secondary** target: the **last existing** view column at the
     time of the action (dynamic, not fixed) — used for delivering a
     message to a session with no currently-open tab. The column number
     SHALL be computed as ``Math.max(2, tabGroups.all.length)`` — **never**
     ``tabGroups.all.length`` alone (which would collapse Secondary into
     Main when only 1 column is open — Secondary and Main SHALL never be
     the same column) and **not** ``tabGroups.all.length + 1`` (which
     creates a new column on every single delivery — runaway column
     creation). The ``Math.max(2, ...)`` floor guarantees Secondary always
     splits at least column 2 the first time, then reuses the existing
     last column for subsequent deliveries once 2+ columns exist, allowing
     multiple Secondary sessions to stack as tabs within the same group.
   * AC-4: **Already-open-anywhere rule**: if a tab for the target resource
     (chat session or file) is already open in ANY column — including a
     column the user manually moved it to — the extension SHALL focus that
     existing tab in place. It SHALL NOT move, close, or reopen it, except
     as required by AC-5 (Main-target close+reopen).
   * AC-5: **Main-target close+reopen rule**: when a Main-target click
     (AC-1) finds the session's tab open in a column other than 1, the
     extension SHALL close that tab and reopen it fresh in column 1. This
     is the one exception to AC-4 — Main is the only target that actively
     relocates an existing tab.
   * AC-6: VS Code's automatic column materialization (auto-split) SHALL be
     relied upon rather than manually created — requesting
     ``viewColumn: <N>`` when fewer than ``N`` columns currently exist
     SHALL reliably create the missing column(s), including across
     Auxiliary (detached) windows, which remain part of
     ``tabGroups.all`` and require no special-case handling.
   * AC-7: The three targets SHALL correctly degenerate with no
     special-case code: with only 1 column open, Secondary SHALL split a
     new column 2 (never collapse into Main/column 1 — Secondary and Main
     are never the same column); with 2 columns open, Secondary resolves
     to the existing column 2 (shared with Docs); with 3+ columns open,
     Secondary has its own stable last-existing column, reused for all
     subsequent Secondary placements.
   * AC-8: The placement logic SHALL only act on tabs whose label matches a
     known Actor session name or a known Actor file path — arbitrary files the
     user opens manually are
     entirely outside this system's contract and are never moved, closed,
     or reused as a placement target.
   * AC-9: (Superseded by ``REQ_COM_OPEN`` AC-4.) The manual Play-button command
     (``jarvis.sendMessages``) opens no chat.
   * AC-10 (``ui-improvements`` CR): (Superseded by ``REQ_COM_OPEN`` AC-3.)
     Clicking the label of an Actor group in the Messages tree shows the chat of
     that Actor when it exists and does nothing when it does not.
   * AC-11 (``message-flow-diagram`` CR): The message-flow diagram Webview
     Panel (``REQ_FLOW_WEBVIEWPANEL``) SHALL also target the Content column
     (AC-2) as a fixed target, coexisting with any already-open Actor-file
     tab as a separate tab within the same column rather than replacing it.
     Because a Webview Panel tab exposes no ``.uri`` (it is not a plain file
     tab) and is not a chat tab, the
     Secondary-column resolution helper (``resolveSecondaryColumn``) SHALL
     recognize and exclude it (via its VS Code ``viewType``) from any group-
     count logic used to compute the dynamic Secondary target, so that
     opening the diagram panel never perturbs Secondary placement for
     unrelated Actor sessions. Content-tab coexistence (docs + diagram
     sharing column 2, and Secondary sharing column 2 when only 2 columns
     are open) is documented for the user in the README's Explorer Sidebar
     section rather than surfaced via a first-run in-app hint dialog — v1
     scope decision, consistent with no other feature in this codebase
     using first-run dialogs.
   * AC-12 (``project-actor-click-placement-fix`` CR): For the **fresh
     session creation** path (``jarvis.openActorSession``'s no-existing-tab
     branch, and equally the Actor-creation commands that create-and-open
     a chat — both funnel through the shared ``injectPrompt()``
     helper), the extension SHALL perform a **follow-up relocate step**
     after the new session is created, renamed, and initialized: resolve
     the now-existing session's UUID and apply the identical Main-target close+reopen mechanism
     already used for the existing-session branch (AC-5). This makes
     Main-column placement deterministic for freshly created sessions too,
     regardless of which column VS Code happened to create the new chat
     editor in — closing the previously-accepted "best-effort" gap (AC-1)
     without depending on any undocumented VS Code chat-open command option
     (``workbench.action.openChat`` has no public, stable API surface for
     forcing a target column at creation time — confirmed unchanged; this
     AC works around that limitation entirely with already-proven
     mechanisms instead of waiting for one).
   * AC-13 (``project-actor-click-placement-fix`` CR): The relocate step in
     AC-12 SHALL run after the initialization prompt (removed with the
     injection primitive) has been submitted, not before — reordering the sequence
     (relocating first) risks disrupting the "currently focused chat"
     target that the rename and init-prompt commands depend on. If the
     session's UUID unexpectedly still fails to resolve at this point (rename
     propagation edge case), the relocate step SHALL be a silent no-op
     rather than an error — the session remains usable, just not
     guaranteed-repositioned in that rare case.


.. req:: Reminder Persistence via AHP Automations
   :id: REQ_MSG_REMINDERS_PERSIST
   :status: implemented
   :priority: optional
   :implements: US_MSG_REMINDERS
   :links: REQ_COM_AUTOMATIONS

   **Description:**
   Pending reminders SHALL be persisted and owned exclusively by the Agent Host
   automations catalog (``ahp-automations://``) through the shared
   ``AhpAutomationsPort`` adapter (``REQ_COM_AUTOMATIONS``). Jarvis SHALL NOT
   read, write, or create ``.jarvis/reminders.yaml``.

   **Acceptance Criteria:**

   * AC-1: Each reminder SHALL be stored as an AHP automation entry with
     ``_meta['jarvis.kind'] === 'reminder'``, ``_meta['jarvis.actor']`` set to
     the target Actor address/name, ``_meta['jarvis.id']`` set to a unique UUID,
     a ``oneTime`` trigger at ``deliverAt``, and message text prefixed with
     ``[Jarvis Reminder]`` followed by a single space.
   * AC-2: Listing, scheduling, and cancelling reminders SHALL use
     ``AhpAutomationsPort`` only; no local YAML persistence or timer loop SHALL
     exist.
   * AC-3: On activation, if a legacy ``.jarvis/reminders.yaml`` file exists on
     disk, Jarvis SHALL log one clear warning informing the user that reminders
     now live in AHP automations and that legacy entries are not migrated
     automatically, leaving the file untouched on disk.
   * AC-4: When the Agent Host is disconnected or ``automation/*`` is
     unsupported, reading reminders SHALL return an empty list with no error
     dialog, and scheduling or cancelling SHALL fail explicitly with an
     actionable error.


.. req:: Reminder Delivery via AHP Automations
  :id: REQ_MSG_REMINDERS_DELIVER
  :status: implemented
  :priority: optional
  :implements: US_MSG_REMINDERS
  :links: REQ_MSG_REMINDERS_PERSIST; REQ_COM_AUTOMATIONS

  **Description:**
  Reminder timing and delivery SHALL be executed by the Agent Host directly
  into the target Actor's chat via the scheduled ``oneTime`` automation.
  Jarvis SHALL NOT run a local poll loop or enqueue due reminders into the
  file-backed message inbox.

  **Acceptance Criteria:**

   * AC-1: When a scheduled reminder's ``runAt`` time arrives, the Agent Host
     delivers ``[Jarvis Reminder] <text>`` directly to the target Actor's
     ``{ session, chat }`` conversation.
   * AC-2: When ``AhpAutomationsPort.onCompleted`` fires for a workspace-owned
     reminder entry (``runs[].lifecycle.status === 'completed'`` — either live
     or on reconnect snapshot recovery), Jarvis SHALL remove the completed
     automation entry via ``AhpAutomationsPort.remove`` so the reminder fires
     once and no longer appears as pending.
   * AC-3: Errors removing a completed reminder entry SHALL be caught and
     logged as warnings without interrupting other automations.
   * AC-4: The 5-second poll loop in ``extension.ts`` SHALL NOT scan or pop
     reminders.


.. req:: Reminder LM and MCP Tools
   :id: REQ_MSG_REMINDERS_TOOLS
   :status: implemented
   :priority: optional
   :implements: US_MSG_REMINDERS
   :links: REQ_MSG_REMINDERS_PERSIST; REQ_COM_AUTOMATIONS; REQ_ENG_TOOLREGISTRY

   **Description:**
   The extension SHALL register three Language Model Tools for managing
   reminders backed by ``AhpAutomationsPort`` (``REQ_COM_AUTOMATIONS``). Like
   every Jarvis tool they are registered once, in the engine's tool registry,
   and reach MCP clients through that registry.

   **Acceptance Criteria:**

   * AC-1: A tool ``jarvis_setReminder`` SHALL accept ``text`` (string),
     ``session`` (string — target Actor address/name), and ``deliverAt``
     (ISO 8601 string), resolve the target Actor's chat via
     ``AhpClient.resolveActorTarget``, schedule a ``oneTime`` reminder via
     ``AhpAutomationsPort.schedule``, and return ``{ id, deliverAt }``;
     ``deliverAt`` MUST be in the future, otherwise the tool SHALL return an
     error; if AHP automations are unavailable, it SHALL return an explicit
     error.
   * AC-2: A tool ``jarvis_listReminders`` SHALL accept no input and return
     ``{ reminders: [{ id, text, session, deliverAt, remainingMs }] }`` read
     from ``AhpAutomationsPort.list({ kind: 'reminder' })`` where
     ``remainingMs`` is the milliseconds until delivery.
   * AC-3: A tool ``jarvis_cancelReminder`` SHALL accept ``id`` (string), call
     ``AhpAutomationsPort.remove(id)``, and return ``{ status: 'cancelled' }``
     if found and removed, or ``{ status: 'not_found' }`` if no matching
     reminder exists (or an explicit error if AHP automations are unavailable).
   * AC-4: All three tools SHALL be registered once through the engine's tool
     registry (``SPEC_ENG_REGISTER_TOOL``), making them available to MCP
     clients without duplicate registration.
   * AC-5: All three tools SHALL be declared in ``package.json``
     ``contributes.languageModelTools`` with appropriate ``inputSchema``.


.. req:: Reminders Tree View
   :id: REQ_MSG_REMINDERS_VIEW
   :status: implemented
   :priority: optional
   :implements: US_MSG_REMINDERS
   :links: REQ_MSG_REMINDERS_PERSIST; REQ_COM_AUTOMATIONS; REQ_EXP_TREEVIEW

   **Description:**
   A dedicated "Reminders" sidebar view in the Jarvis Activity Bar container
   SHALL show all pending reminders from ``AhpAutomationsPort``.

   **Acceptance Criteria:**

   * AC-1: A top-level view ``jarvisReminders`` labelled "Reminders" SHALL be
     present in the Jarvis Activity Bar container next to the Messages view.
   * AC-2: The view SHALL be visible when ``config.jarvis.messages.enabled == true``,
     ``config.jarvis.reminders.enabled == true``, and
     ``config.jarvis.reminders.showInView == true`` (boolean, default ``true``;
     ``SPEC_CFG_VIEWGATING``). Setting ``jarvis.reminders.showInView`` to
     ``false`` SHALL hide only the Reminders view immediately without reload
     and SHALL NOT disable the Reminders feature or stop, cancel, or suppress
     reminder scheduling, delivery, completion cleanup, or tools.
   * AC-3: Each pending reminder SHALL appear as a non-collapsible node
     showing the text (truncated to 60 chars), the target Actor, and a
     countdown description ("in X min", "in Xs", or "overdue").
   * AC-4: Each reminder node SHALL use icon ``$(bell)``.
   * AC-5: Each reminder node SHALL have contextValue ``jarvisReminder`` and
     display an inline ``$(trash)`` cancel button that removes the automation
     through ``AhpAutomationsPort.remove``.
   * AC-6: The view SHALL refresh live from ``AhpAutomationsPort.onChanged``
     and return an empty list with no error when AHP automations are
     unavailable.
   * AC-7: The label of a reminder node SHALL start with its delivery time in
     local time, ``HH:MM · <text> — <Actor>`` when it is today and
     ``<short weekday> <day> <short month> HH:MM · <text> — <Actor>`` when it is on
     another day (``SPEC_UI_NEXTTRIGGER``); the text is truncated to 60
     characters before the prefix is added. When the time is invalid the label
     SHALL have no prefix.
   * AC-8: The tooltip of a reminder node SHALL show the full text, the target
     Actor and the full delivery time (date, time with seconds and UTC offset).


