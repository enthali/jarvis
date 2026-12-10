Message Queue Design Specifications
=====================================

.. spec:: Message Queue File Store
   :id: SPEC_MSG_QUEUESTORE
   :status: implemented
   :links: REQ_MSG_QUEUE; REQ_ACTOR_ADDRESS; REQ_CFG_FIXEDPATHS; REQ_CFG_MSGDIR; REQ_MSG_MIGRATION

   **Description:**
   Module ``packages/core/src/engine/sessions/messageQueue.ts`` provides
   lock-free file-per-message storage under ``<workspaceRoot>/.jarvis/messages/``
   with ``inbox/`` for pending messages and ``archive/`` for received and
   outgoing cross-workspace messages.
   The directory is resolved by ``configPaths.getMessagesDir()``
   (``SPEC_CFG_PATHRESOLVER``); when undefined (no workspace open), reads return
   an empty list and writes are silently skipped. Subdirectories are created
   lazily on first write.

   **Filenames and atomic publication:**

   * Normal message file: ``<timestampSafe>-<uuid>.json`` where
     ``<timestampSafe>`` is the UTC ISO 8601 timestamp with ``:`` replaced by
     ``-`` (valid on Windows, macOS, Linux; lexicographical sort = oldest first).
   * Atomic write: write JSON to ``<dir>/.<filename>.tmp`` (leading dot), then
     ``fs.renameSync(tmp, final)``. Scans consider only files where
     ``entry.isFile() && !entry.name.startsWith('.') && entry.name.endsWith('.json')``.
   * Unparseable JSON files in ``inbox/`` or ``archive/`` are skipped with a
     warning log and never abort a scan.

   **Data types:**

   .. code-block:: typescript

      export interface QueuedMessage {
        destination: string; // canonical Actor address within target workspace (inbox/, received archive/) or qualified cross-workspace address <actor>:<workspace> (outgoing cross-workspace archive/)
        sender: string;      // canonical Actor address, qualified cross-workspace address, or component name
        text: string;        // message content
        timestamp: string;   // ISO 8601 UTC
        notified?: boolean;  // true after direct delivery batch confirmed by Agent Host (inbox only)
        batchId?: string;    // confirmed queued batch UUID for reconnect/restart turn-start retirement (inbox only)
      }

      export interface StoredMessage extends QueuedMessage {
        id: string;          // filename in inbox/ or archive/ (not persisted inside JSON)
      }

   The store compares ``destination`` and ``sender`` as plain strings and never
   parses them. The auto-delivery list (``autodelivery.json``) stays a JSON
   array of canonical addresses.

   **Public API (``messagesDir`` = ``.jarvis/messages`` directory):**

   * ``readQueue(messagesDir): StoredMessage[]`` — invokes
     ``migrateLegacyMessageStore(messagesDir)`` (``SPEC_MSG_MIGRATION``), reads
     all valid ``.json`` files in ``inbox/``, and returns them sorted by
     filename ascending (oldest first).
   * ``appendMessage(messagesDir, destination, sender, text, timestamp?): string``
     — atomically publishes one file into ``<messagesDir>/inbox/`` via ``.tmp``
     + ``renameSync`` and returns its filename ``id``. When ``timestamp`` is
     omitted, timestamps increase strictly monotonically within a process
     (``Math.max(Date.now(), lastTimestampMs + 1)``) so burst sends preserve
     FIFO filename order. Does NOT write to ``archive/``.
   * ``archiveMessage(messagesDir, destination, sender, text, timestamp?): string``
     — atomically publishes one file ``<timestampSafe>-<uuid>.json`` (same
     ``QueuedMessage`` shape, without ``notified``) into
     ``<messagesDir>/archive/`` via ``.tmp`` + ``renameSync`` (creating
     ``archive/`` lazily if absent) and returns its filename ``id``. Uses the
     same monotonic timestamp clock when ``timestamp`` is omitted and preserves
     a supplied ``timestamp`` verbatim so an outgoing cross-workspace entry
     matches the delivered inbox message. Never writes to ``inbox/``.
   * **Exclusive claim marker:** Because ``renameSync`` is not an exclusive
     cross-process claim on Windows, both ``popMessage`` and ``markNotified``
     first acquire ``inbox/.<id>.claim`` using exclusive creation
     (``fs.openSync(marker, 'wx')``), and remove the marker in ``finally``.
     A marker older than 30 s (``STALE_CLAIM_MS``) is treated as abandoned by a
     crashed process, unlinked, and retried once. Hidden ``.claim`` dotfiles
     are ignored by directory scans.
   * ``popMessage(messagesDir, destination, archive = true): { message: QueuedMessage | null; remaining: number }``
     — invokes ``migrateLegacyMessageStore(messagesDir)``, lists ``inbox/``
     sorted ascending, and iterates matching entries. For the oldest match:

     * Acquires ``inbox/.<id>.claim`` with ``wx``; if already claimed, advances
       to the next matching file.
     * Reads the message; if ``archive`` is ``true`` (``jarvis.messages.logging``),
       ensures ``archive/`` exists and calls ``fs.renameSync(inboxPath, archivePath)``;
       if ``archive`` is ``false``, calls ``fs.unlinkSync(inboxPath)``; removes
       the claim marker in ``finally``.
     * If reading, renaming, or unlinking hits ``ENOENT`` (or the claim failed),
       advances to the next matching file and retries.
     * After claiming one file, counts remaining matching files in ``inbox/``
       and returns ``{ message, remaining }``.
   * ``markNotified(messagesDir, ids: string[], batchId?: string): void`` — for
     each ``id`` (validated basename ``*.json``), acquires ``inbox/.<id>.claim``,
     reads ``inbox/<id>``, sets ``notified: true`` (and ``batchId`` when
     provided) and replaces ``inbox/<id>`` via ``.<id>.tmp`` + ``renameSync``,
     then removes the claim marker. Ignores failed claims and ``ENOENT`` /
     ``EPERM`` / ``EACCES`` / ``EBUSY`` silently so it never resurrects a
     received message or fails on a concurrent Windows receive. Only the owning
     workspace's serialized ``Announcer`` calls this.
   * ``consumeMessages(messagesDir, ids: string[], archive = true): string[]`` —
     for each ``id`` (validated basename ``*.json``), acquires
     ``inbox/.<id>.claim``; if ``archive`` is ``true``
     (``jarvis.messages.logging``), ensures ``archive/`` exists and renames
     ``inbox/<id>`` to ``archive/<id>``; if ``archive`` is ``false``, unlinks
     ``inbox/<id>``; removes the claim marker in ``finally``. Skips failed
     claims and ``ENOENT`` silently (idempotent when a message was already
     consumed via ``jarvis_receiveMessage``, deleted, or archived on turn
     start), and returns the ``id``s actually consumed. Used by direct batch
     delivery (``SPEC_COM_INBOX``, ``SPEC_COM_INJECT``) on ``chat/turnStarted``
     (``queued`` mode) or after ``chat/pendingMessageSet`` acceptance
     (``steering`` mode).
   * ``deleteMessage(messagesDir, id: string): void`` — validates basename
     ``*.json`` and unlinks ``inbox/<id>`` (ignoring ``ENOENT``). Never touches
     ``archive/``.
   * ``deleteByDestination(messagesDir, destination: string): void`` — unlinks
     every matching file in ``inbox/`` (ignoring ``ENOENT``). Never touches
     ``archive/``.

   **Acceptance Criteria:**

   * AC-1: Concurrent calls to ``appendMessage`` into the same ``inbox/`` produce
     distinct files and lose no messages.
   * AC-2: Concurrent calls to ``popMessage`` for the same destination claim
     each message at most once; an ``ENOENT`` race advances to the next message.
   * AC-3: ``markNotified`` never resurrects a message already moved to
     ``archive/`` and leaves other messages in ``inbox/`` untouched.
   * AC-4: ``deleteMessage`` removes only the targeted file by ``id`` and never
     touches ``archive/``.
   * AC-5: Hidden ``.tmp`` files and corrupt ``.json`` files never crash
     ``readQueue`` or ``popMessage``.
   * AC-6: ``archiveMessage`` publishes atomically into ``archive/`` via
     ``.tmp`` + ``renameSync`` (creating ``archive/`` lazily), preserves a
     supplied ``timestamp`` verbatim, omits ``notified``, and never writes to
     ``inbox/``.
   * AC-7: ``consumeMessages`` claims each targeted ``id`` exclusively under
     ``inbox/.<id>.claim``, moves it to ``archive/`` when ``archive`` is
     ``true`` or unlinks it when ``false``, skips already-missing or
     already-claimed IDs idempotently, and never touches untargeted ``inbox/``
     files.


.. spec:: Message Tree Data Provider
   :id: SPEC_MSG_TREEPROVIDER
   :status: implemented
   :links: REQ_MSG_EXPLORER; REQ_MSG_DELETE; REQ_EXP_TREEVIEW; SPEC_MSG_QUEUESTORE; SPEC_MSG_AUTODELIVER_TREE; SPEC_MSG_EDITORPLACEMENT

   **Description:**
   Class ``MessageTreeProvider`` in
   ``packages/core/src/apps/session/messageTreeProvider.ts`` implements
   ``vscode.TreeDataProvider<MessageNode>`` for the "Messages" tree view.
   Root-level node enumeration (discovered addressable Actors plus any extra
   ``inbox/`` destinations), active vs. paused icons, and ``SessionGroupNode``
   context values (``jarvisSessionAutoDeliver`` / ``jarvisSessionPaused``) are
   governed by ``SPEC_MSG_AUTODELIVER_TREE``, filtered by the pending-messages
   filter below.

   **Node types:**

   .. code-block:: typescript

      type MessageNode = SessionGroupNode | MessageLeafNode | EmptyNode;

      interface SessionGroupNode {
        kind: 'session';
        label: string;       // e.g. "Architect (0)" or "Scout@lab (3)"
        destination: string; // canonical Actor address (or raw destination)
        children: MessageLeafNode[];
        paused: boolean;     // true iff in delivery-paused.json (SPEC_MSG_AUTODELIVER_TREE)
      }

      interface MessageLeafNode {
        kind: 'message';
        destination: string;
        sender: string;
        text: string;
        id: string;          // filename in inbox/ (SPEC_MSG_QUEUESTORE)
      }

      interface EmptyNode {
        kind: 'empty';
        label: string;       // "nothing to deliver" (unfiltered) or "No pending messages (filter active)" (filtered)
      }

   **Pending-messages filter (``REQ_MSG_EXPLORER`` AC-6..AC-8):**

   * ``MessageTreeProvider`` holds session-only private in-memory state
     ``private filterPending = false`` (never persisted to settings or
     ``workspaceState``/``globalState``, so reload resets it to ``false``) and
     exposes a setter-only method ``setFilterPending(value: boolean): void``
     (no-op when ``this.filterPending === value``; otherwise updates
     ``this.filterPending = value`` and calls ``this.reload()`` to fire
     ``_onDidChangeTreeData.fire(undefined)``). No public getter is exposed.
   * In ``extension.ts``, activation initializes VS Code context key
     ``jarvis.messages.filterPending`` to ``false`` via
     ``vscode.commands.executeCommand('setContext', 'jarvis.messages.filterPending', false)``
     and registers two mutually exclusive title-bar toggle commands (both
     hidden from ``commandPalette`` with ``when: "false"``):

     * ``jarvis.filterMessagesPendingOn`` (title ``"Show Only Pending Messages"``,
       icon ``"$(filter)"``, ``view/title`` ``when: "view == jarvisMessages && !jarvis.messages.filterPending"``,
       ``group: "navigation@1"``): sets ``messageProvider.setFilterPending(true)``
       and updates context key ``jarvis.messages.filterPending`` to ``true``.
     * ``jarvis.filterMessagesPendingOff`` (title ``"Show All Actors"``,
       icon ``"$(filter-filled)"``, ``view/title`` ``when: "view == jarvisMessages && jarvis.messages.filterPending"``,
       ``group: "navigation@1"``): sets ``messageProvider.setFilterPending(false)``
       and updates context key ``jarvis.messages.filterPending`` to ``false``.

   **getChildren(element?):**

   * No element (root) → follows ``SPEC_MSG_AUTODELIVER_TREE`` to build the
     ordered ``SessionGroupNode`` list (discovered addressable Actors plus any
     additional pending ``inbox/`` destinations). When the private
     ``filterPending`` flag is ``true``, filters to nodes with
     ``children.length > 0`` and returns
     ``[{ kind: 'empty', label: 'No pending messages (filter active)' }]`` if
     none remain. When ``filterPending`` is ``false``, returns
     ``[{ kind: 'empty', label: 'nothing to deliver' }]`` only when both sets
     are empty.
   * ``SessionGroupNode`` → return ``element.children`` (each
     ``MessageLeafNode`` populates ``sender`` as ``m.sender.trim() || 'unknown'``
     to preserve ``@worktree`` and ``:workspace`` qualifiers while normalizing
     empty or whitespace-only strings; files omitting the required ``sender``
     string are skipped by ``readQueue`` per ``REQ_MSG_QUEUE`` AC-1 and AC-7)
   * ``MessageLeafNode`` / ``EmptyNode`` → return ``[]``

   **getTreeItem(element):**

   * ``SessionGroupNode`` → collapsible, label = ``"${destination} (${count})"``,
     icon and ``contextValue`` (``jarvisSessionAutoDeliver`` or
     ``jarvisSessionPaused``) per ``SPEC_MSG_AUTODELIVER_TREE``.
     ``item.command`` is set to ``jarvis.openMessageActorChat``, which shows
     the chat of the Actor when it exists (``REQ_COM_OPEN`` AC-3,
     ``SPEC_COM_OPEN``).
   * ``MessageLeafNode`` → non-collapsible, ``sender = element.sender.trim() || 'unknown'``,
     ``label = sender`` (primary text so the sender remains visible even in a
     narrow sidebar), ``description = truncated`` (truncated message preview:
     ``element.text.length > 80 ? element.text.slice(0, 77) + '...' : element.text``),
     ``tooltip`` = plain string ``From: <sender>\n<full text>`` (showing the
     sender and full untruncated message text without Markdown interpretation),
     ``contextValue = 'messageItem'`` (enables trash button), ``item.command``
     = ``jarvis.openMessageFile`` (``SPEC_EXP_MESSAGE_OPENFILE``).
   * ``EmptyNode`` → non-collapsible, label = ``element.label``
     (``"nothing to deliver"`` when unfiltered; ``"No pending messages (filter
     active)"`` when filtered).

   **Inline and title-bar actions (``package.json`` menus):**

   * ``view/title`` for ``view == jarvisMessages``:
     ``jarvis.filterMessagesPendingOn`` (``!jarvis.messages.filterPending``,
     ``$(filter)``) and ``jarvis.filterMessagesPendingOff``
     (``jarvis.messages.filterPending``, ``$(filter-filled)``) in
     ``navigation@1``.
   * Session node actions (``jarvis.sendMessages``, ``jarvis.pauseDelivery``,
     ``jarvis.resumeDelivery``): specified in ``SPEC_MSG_AUTODELIVER_TREE`` and
     ``SPEC_MSG_AUTODELIVER_CMDS``.
   * ``view/item/context`` when ``viewItem == messageItem``:
     ``jarvis.deleteMessage`` (icon: ``$(trash)``).

   **reload():**

   Calls ``this._onDidChangeTreeData.fire(undefined)`` to refresh the tree from
   the current ``inbox/``, ``delivery-paused.json``, ``actorScanner``, and
   ``filterPending`` state. Called after inbox mutations, pause/resume commands,
   filter toggles, and Actor scanner updates.

   **Acceptance Criteria:**

   * AC-1: ``MessageTreeProvider`` starts with the filter off and returns all
     discovered Actors (plus non-Actor pending destinations); calling
     ``setFilterPending`` with the current state is a no-op without firing a
     redundant refresh.
   * AC-2: After ``setFilterPending(true)``, ``getChildren()`` returns only
     ``SessionGroupNode`` entries with ``children.length > 0``, preserving
     ordering, counts, and ``paused`` state (hiding paused Actors with 0
     waiting messages and keeping paused Actors with waiting messages).
   * AC-3: After ``setFilterPending(true)`` when no destination has waiting
     messages, ``getChildren()`` returns a single ``EmptyNode`` whose tree item
     label is ``"No pending messages (filter active)"``; with the filter off
     and no Actors or messages, the label remains ``"nothing to deliver"``.
   * AC-4: Calling ``reload()`` after a message arrives or the last message for
     a destination is removed dynamically adds or removes that destination
     while the filter is active.
   * AC-5: ``package.json`` contributes ``jarvis.filterMessagesPendingOn``
     (``$(filter)``) and ``jarvis.filterMessagesPendingOff``
     (``$(filter-filled)``) in ``view/title`` gated by
     ``jarvis.messages.filterPending`` and hidden from ``commandPalette``, and
     activation initializes ``jarvis.messages.filterPending`` to ``false``
     without persisting it.
   * AC-6: ``getTreeItem`` on a ``MessageLeafNode`` sets ``label`` to
     ``element.sender.trim() || 'unknown'`` (preserving ``@worktree`` and
     ``:workspace`` qualifiers, falling back to ``unknown`` for empty or
     whitespace-only ``sender`` strings while files omitting ``sender`` stay
     skipped by ``readQueue`` per ``REQ_MSG_QUEUE`` AC-1 and AC-7),
     ``description`` to the message text truncated at 80 characters
     (``slice(0, 77) + '...'`` when longer), and ``tooltip`` to the plain
     string ``From: <sender>\n<full text>``, while keeping
     ``contextValue = 'messageItem'`` and ``command = jarvis.openMessageFile``.


.. spec:: MCP Server Module
   :id: SPEC_MSG_MCPSERVER
   :status: implemented
   :links: REQ_MSG_MCPSERVER; SPEC_MOD_MCP_PKG; SPEC_ENG_TOOLREGISTRY

   **Description:**
   The module ``packages/mcp/src/mcpServer.ts`` is the MCP transport. It serves
   the tools of the shared Jarvis tool registry (``SPEC_ENG_TOOLREGISTRY``) with
   ``@modelcontextprotocol/sdk`` and ``StreamableHTTPServerTransport`` on
   ``127.0.0.1`` at the configured port. The package that hosts it, its
   activation, settings and status bar item are specified in
   ``SPEC_MOD_MCP_PKG``. The module registers no tools of its own.

   **Public API:**

   .. code-block:: typescript

      export interface McpToolDescriptor {
        name: string;
        description: string;
        inputSchema: Record<string, unknown>;  // JSON Schema from the manifest
        invoke(args: Record<string, unknown>): Promise<object>;
      }

      export type ToolProvider = () => McpToolDescriptor[];

      export async function startMcpServer(
        port: number,
        log: vscode.LogOutputChannel,
        toolProvider: ToolProvider
      ): Promise<void>;

      export async function stopMcpServer(): Promise<void>;

   **Security:**

   * Server binds exclusively to ``127.0.0.1`` — no external access
   * No authentication required for localhost-only access

   **Design notes:**

   * The tool list is not collected at start. ``toolProvider`` is called on every
     request, so a tool registered or disposed later shows up on the next call.
     The provider is built from the registry and the manifest ``inputSchema``
     of each tool (``SPEC_MOD_MCP_PKG``).
   * **Stateless mode**: ``sessionIdGenerator: undefined`` means each POST
     request creates a fresh ``McpServer`` with the current tools and a fresh
     ``StreamableHTTPServerTransport``, which is closed when the response ends.
   * Each tool handler returns its result as a JSON text content item
   * The manifest ``inputSchema`` is converted to a ``zod`` shape for the SDK
     (top-level properties only)
   * ``startMcpServer()`` accepts a ``LogOutputChannel`` for structured
     ``[MCP]`` log output
   * Only POST is accepted; other methods receive 405
   * ``stopMcpServer()`` is called when the MCP extension deactivates


.. spec:: Auto-Delivery Config Store
   :id: SPEC_MSG_AUTODELIVER_STORE
   :status: implemented
   :links: REQ_MSG_AUTODELIVER_CONFIG; SPEC_MSG_QUEUESTORE; REQ_CFG_PATHSINGLESOURCE

   **Description:**
   Helper functions in ``packages/core/src/engine/sessions/messageQueue.ts``
   manage the opt-out paused list at
   ``<workspaceRoot>/.jarvis/messages/delivery-paused.json``
   (resolved by ``configPaths.getDeliveryPausedPath()``). The file is a flat
   JSON array of canonical Actor addresses whose automatic delivery is paused.

   **Legacy migration (opt-in → opt-out):**
   On read (``readDeliveryPaused``), if either legacy opt-in file exists
   (``configPaths.getAutoDeliveryPath()`` = ``.jarvis/messages/autodelivery.json``
   or ``configPaths.getLegacyAutoDeliveryPath()`` = ``.jarvis/autodelivery.json``),
   it is retired (unlinked best-effort) without copying its entries into
   ``delivery-paused.json``, because those entries were *enabled* Actors and
   copying them would invert them into paused ones
   (``REQ_MSG_AUTODELIVER_CONFIG`` AC-8). All Actors start active.

   **Public API:**

   .. code-block:: typescript

      export function readDeliveryPaused(filePath?: string): string[];
      export function pauseDelivery(filePath: string | undefined, destination: string): void;
      export function resumeDelivery(filePath: string | undefined, destination: string): void;

   * ``readDeliveryPaused`` retires any legacy ``autodelivery.json`` files,
     reads ``delivery-paused.json`` (defaulting to ``[]`` if missing), logs a
     warning and returns ``[]`` if malformed.
   * ``pauseDelivery`` appends ``destination`` if absent, ensures
     ``.jarvis/messages/`` exists, and writes ``delivery-paused.json``
     atomically (``.tmp`` + rename).
   * ``resumeDelivery`` filters ``destination`` out of the paused list and
     persists the updated file (removing or writing ``[]``).

   **Acceptance Criteria:**

   * AC-1: Missing ``delivery-paused.json`` yields ``[]`` (all Actors active).
   * AC-2: Malformed ``delivery-paused.json`` logs a warning and returns ``[]``.
   * AC-3: Legacy ``autodelivery.json`` (current or flat path) is removed on
     read without adding its entries to ``delivery-paused.json``.
   * AC-4: ``pauseDelivery`` and ``resumeDelivery`` persist exceptions across
     restarts.


.. spec:: Notified Flag on QueuedMessage
   :id: SPEC_MSG_AUTODELIVER_TAG
   :status: implemented
   :links: REQ_MSG_AUTODELIVER_TAG; SPEC_MSG_QUEUESTORE; SPEC_COM_INBOX

   **Description:**
   ``QueuedMessage`` in ``packages/core/src/engine/sessions/messageQueue.ts``
   carries an optional ``notified?: boolean`` field (absent on messages written
   by ``appendMessage``). Updating ``notified`` is governed authoritatively by
   ``markNotified(messagesDir, ids)`` in ``SPEC_MSG_QUEUESTORE`` and
   ``SPEC_COM_INBOX``: each announced ``inbox/<id>`` file is updated
   individually under its exclusive ``.<id>.claim`` marker via ``.tmp`` +
   rename, never by rewriting a whole queue array and never resurrecting a
   message already claimed into ``archive/``.

   **Callers:** only the ``Announcer`` (``actorAnnouncements.ts``) invokes
   ``markNotified`` after watcher, startup, resume, or manual announcements
   complete. Manual ``jarvis.sendMessages`` ignores existing ``notified``
   flags when selecting messages to announce. ``appendMessage``, ``popMessage``,
   and ``deleteMessage`` do not interpret ``notified``.


.. spec:: Auto-Delivery Message Tree Provider
   :id: SPEC_MSG_AUTODELIVER_TREE
   :status: implemented
   :links: REQ_MSG_AUTODELIVER_TREE; REQ_MSG_AUTODELIVER_CMDS; SPEC_MSG_TREEPROVIDER; SPEC_MSG_AUTODELIVER_STORE

   **Description:**
   ``MessageTreeProvider`` in ``packages/core/src/apps/session/messageTreeProvider.ts``
   builds root-level ``SessionGroupNode`` entries directly — with no separate
   ``AutoDeliveryGroupNode`` — from discovered addressable Actors (via
   ``actorScanner``) plus any non-Actor destination that currently holds
   pending messages in ``inbox/``, subject to the pending-messages filter and
   empty-state rules of ``SPEC_MSG_TREEPROVIDER``.

   **Node types:**

   .. code-block:: typescript

      export interface SessionGroupNode {
        kind: 'session';
        label: string;          // e.g. "Architect (0)" or "Scout@lab (2)"
        destination: string;    // canonical Actor address (or raw destination)
        children: MessageLeafNode[];
        paused: boolean;        // true iff destination is in delivery-paused.json
      }

      export type MessageNode = SessionGroupNode | MessageLeafNode | EmptyNode;

   **getChildren(undefined) — root level:**

   1. Read pending messages via ``readQueue(messagesDir)`` and group by
      ``destination``.
   2. Read paused exceptions via ``readDeliveryPaused()`` into a ``Set``.
   3. Collect all discovered addressable Actor canonical addresses (sorted
      alphabetically, case-insensitive), followed by any additional pending
      ``inbox/`` destinations not in that Actor set.
   4. Build one ``SessionGroupNode`` per destination with
      ``label = `${destination} (${children.length})``` and
      ``paused = pausedSet.has(destination)``.
   5. Apply the pending-messages filter and empty-state selection specified in
      ``SPEC_MSG_TREEPROVIDER``.

   **getTreeItem for ``SessionGroupNode``:**

   * ``paused === false`` (active):
     ``iconPath = new vscode.ThemeIcon('play', new vscode.ThemeColor('charts.green'))``,
     ``contextValue = 'jarvisSessionAutoDeliver'``.
   * ``paused === true`` (paused):
     ``iconPath = new vscode.ThemeIcon('debug-pause')``,
     ``contextValue = 'jarvisSessionPaused'``.
   * ``command`` stays ``jarvis.openMessageActorChat`` (``SPEC_COM_OPEN``).

   **package.json inline actions:**

   .. code-block:: json

      {
        "view/item/context": [
          {
            "command": "jarvis.sendMessages",
            "when": "viewItem == jarvisSessionAutoDeliver || viewItem == jarvisSessionPaused",
            "group": "inline@1"
          },
          {
            "command": "jarvis.pauseDelivery",
            "when": "viewItem == jarvisSessionAutoDeliver",
            "group": "inline@2"
          },
          {
            "command": "jarvis.resumeDelivery",
            "when": "viewItem == jarvisSessionPaused",
            "group": "inline@2"
          },
          {
            "command": "jarvis.deleteMessage",
            "when": "viewItem == messageItem",
            "group": "inline"
          }
        ]
      }

   **Refresh:** ``extension.ts`` subscribes ``messageProvider.reload()`` to
   ``actorScanner.onDidScan`` (or ``onDidChange``) so newly created or removed
   Actors appear in the Messages tree immediately.


.. spec:: Pause / Resume Auto-Delivery Commands
   :id: SPEC_MSG_AUTODELIVER_CMDS
   :status: implemented
   :links: REQ_MSG_AUTODELIVER_CMDS; SPEC_MSG_AUTODELIVER_STORE; SPEC_MSG_AUTODELIVER_TREE

   **Description:**
   Register ``jarvis.pauseDelivery`` and ``jarvis.resumeDelivery`` in
   ``extension.ts`` (replacing ``jarvis.enableAutoDelivery`` and
   ``jarvis.disableAutoDelivery``). Both commands accept a ``SessionGroupNode``
   argument from the Messages tree view.

   **Handlers:**

   .. code-block:: typescript

      vscode.commands.registerCommand(
        'jarvis.pauseDelivery',
        (node?: SessionGroupNode) => {
          if (!node) { return; }
          pauseDelivery(configPaths.getDeliveryPausedPath(), node.destination);
          messageProvider.reload();
        }
      );

      vscode.commands.registerCommand(
        'jarvis.resumeDelivery',
        (node?: SessionGroupNode) => {
          if (!node) { return; }
          resumeDelivery(configPaths.getDeliveryPausedPath(), node.destination);
          messageProvider.reload();
          if (ahpClient?.isConnected()) { void announcer.runAuto(); }
        }
      );

   **package.json ``contributes.commands``:**

   .. code-block:: json

      [
        {
          "command": "jarvis.pauseDelivery",
          "title": "Pause Auto-Delivery",
          "icon": "$(debug-pause)"
        },
        {
          "command": "jarvis.resumeDelivery",
          "title": "Resume Auto-Delivery",
          "icon": "$(play)"
        }
      ]

   Both commands are hidden from the Command Palette via ``"when": "false"``
   in ``contributes.menus.commandPalette``.


.. spec:: Message Logging Setting Configuration
   :id: SPEC_MSG_LOGSETTING
   :status: implemented
   :links: REQ_MSG_LOGSETTING

   **Description:**
   ``jarvis.messages.logging`` in the ``Messages`` configuration group of
   ``packages/core/package.json`` controls whether received messages are moved
   to ``archive/`` (rather than unlinked) and whether outgoing cross-workspace
   messages are written to ``archive/``.

   .. code-block:: json

      "jarvis.messages.logging": {
        "type": "boolean",
        "default": true,
        "description": "When enabled, received messages and outgoing cross-workspace messages are archived in .jarvis/messages/archive/ (used by Message Flow and Log Viewer)."
      }


.. spec:: Message Audit Log Implementation
   :id: SPEC_MSG_AUDITLOG
   :status: implemented
   :links: REQ_MSG_AUDITLOG; REQ_MSG_LOGSETTING; SPEC_MSG_QUEUESTORE; SPEC_MSG_LOGSETTING; SPEC_COM_TOOLS; REQ_CFG_PATHSINGLESOURCE

   **Description:**
   When ``jarvis.messages.logging`` is ``true`` (default), ``popMessage``
   (legacy/manual receive) and ``consumeMessages`` (direct batch delivery on
   ``chat/turnStarted`` or steering acceptance) atomically rename each consumed
   message file from ``<workspaceRoot>/.jarvis/messages/inbox/`` into
   ``<workspaceRoot>/.jarvis/messages/archive/`` (``SPEC_MSG_QUEUESTORE``).
   When ``jarvis.messages.logging`` is ``false``, both functions unlink the
   inbox file without creating or writing to ``archive/``. Deleting a pending
   message from ``inbox/`` never touches ``archive/``.

   For outgoing cross-workspace sends (``SPEC_COM_TOOLS``), after
   ``sendCrossWorkspace`` publishes the message into another workspace's
   ``inbox/`` (``target.entry.id !== self.id``, whether that workspace is online
   or offline), if ``jarvis.messages.logging`` is ``true``, it calls
   ``archiveMessage`` (``SPEC_MSG_QUEUESTORE``) to publish one entry into the
   sending workspace's ``archive/`` with ``sender`` = ``caller.address``,
   ``destination`` = ``<targetCanonicalAddress>:<targetWorkspaceToken>``, and
   the exact same ``text`` and ``timestamp`` as the message written to the
   target ``inbox/``. If ``archiveMessage`` throws after target publication has
   succeeded, ``sendCrossWorkspace`` catches the error, logs the archive
   failure, and returns a non-error queued result that preserves the online or
   offline wording and appends a notice that the outgoing entry could not be
   archived locally (so the caller is not misled into retrying an already-queued
   message). When ``jarvis.messages.logging`` is ``false``, when the
   target workspace is the sending workspace itself (``target.entry.id === self.id``),
   or when publishing to the target ``inbox/`` fails, nothing is written to
   ``archive/``.


.. spec:: Scan-Time Legacy Message Store Migration
   :id: SPEC_MSG_MIGRATION
   :status: implemented
   :links: REQ_MSG_MIGRATION; SPEC_MSG_QUEUESTORE; SPEC_MSG_AUDITLOG; SPEC_CFG_PATHRESOLVER

   **Description:**
   ``migrateLegacyMessageStore(messagesDir: string, jarvisDir?: string): void``
   in ``packages/core/src/engine/sessions/messageQueue.ts`` is the single
   migration entry point, invoked automatically at the start of message store
   scans (``readQueue``, ``popMessage``, and once at activation). Fast path: if
   none of the four legacy files exists, it returns immediately with zero
   writes.

   **Legacy sources and targets:**

   1. ``<messagesDir>/log.json`` and ``<jarvisDir>/message-log.json`` →
      ``<messagesDir>/archive/``
   2. ``<messagesDir>/queue.json`` and ``<jarvisDir>/messages.json`` →
      ``<messagesDir>/inbox/``

   **Per-file algorithm:**

   1. Read and parse JSON array. If parsing fails or the value is not an array,
      log a warning and rename the file to ``<file>.corrupt`` so it is retired
      without losing raw bytes.
   2. For each valid object entry with string ``destination``, ``sender``,
      ``text``, and ``timestamp``:

      * Compute ``hash = sha256(`${destination}\x00${sender}\x00${text}\x00${timestamp}`).slice(0, 16)``.
      * Compute ``filename = `${timestampSafe}-mig-${hash}.json```.
      * If ``<targetDir>/<filename>`` or ``<messagesDir>/archive/<filename>``
        already exists, skip (idempotent resume, and a queue entry already
        received by another window is never re-queued).
      * Otherwise write via ``.<filename>.tmp`` + ``fs.renameSync`` into
        ``<targetDir>/<filename>``.
   3. Only after every entry of the file is present in ``<targetDir>``, unlink
      the legacy file (best-effort).

   **Acceptance Criteria:**

   * AC-1: Migrating ``log.json`` / ``message-log.json`` populates ``archive/``
     and removes the legacy file; migrating ``queue.json`` / ``messages.json``
     populates ``inbox/`` and removes the legacy file.
   * AC-2: Re-running migration after a simulated mid-migration interruption
     produces zero duplicate files in ``inbox/`` or ``archive/``.
   * AC-3: A malformed legacy file is renamed to ``<file>.corrupt`` without
     crashing the scan.
   * AC-4: When no legacy file exists, no directories are created and no files
     are written.


.. spec:: Local Workspace Registry
   :id: SPEC_MSG_WSREGISTRY
   :status: implemented
   :links: REQ_MSG_WSREGISTRY; REQ_ACTOR_ADDRESS; SPEC_ACTOR_ADDRESS; SPEC_COM_TOOLS

   **Description:**
   Module ``packages/core/src/engine/core/workspaceRegistry.ts`` manages the
   per-user local registry under ``~/.jarvis/workspaces/`` (overridable via
   optional ``registryDir`` parameter or ``JARVIS_WORKSPACE_REGISTRY_DIR`` for
   tests).

   .. code-block:: typescript

      export interface WorkspaceRegistryEntry {
          id: string;           // `${slug}-${sha256(normalizedRoot).slice(0, 8)}`
          name: string;         // path.basename(rootPath)
          rootPath: string;     // normalised absolute path
          actorsFolder: string; // resolved absolute path of jarvis.actors.folder
          messagesDir: string;  // resolved absolute path of <rootPath>/.jarvis/messages
          lastSeen: string;     // ISO 8601 UTC
      }

      export type WorkspaceLookup =
          | { status: 'found'; entry: WorkspaceRegistryEntry; online: boolean }
          | { status: 'unknown'; known: WorkspaceRegistryEntry[] }
          | { status: 'ambiguous'; matches: WorkspaceRegistryEntry[] };

   **Root-only detection:** ``isGitWorktree(rootPath)`` checks whether
   ``<rootPath>/.git`` is a regular file (not a directory) whose text starts
   with ``gitdir:`` pointing into ``/worktrees/`` (or ``\worktrees\``). Linked
   worktrees do not register; normal Git roots and non-Git folders register.

   **Lifecycle:** On Core activation (when ``!isGitWorktree(root)``), write
   ``<registryDir>/<id>.json`` atomically via ``.<id>.json.tmp`` + ``rename``,
   start a 60-second heartbeat timer that refreshes ``lastSeen`` (disposed on
   deactivation), and update the entry if ``jarvis.actors.folder`` changes.

   **Lookup & liveness:** ``listWorkspaces()`` reads all non-dot ``*.json``
   files in ``registryDir``, skips malformed entries, and prunes best-effort
   any entry whose ``rootPath`` no longer exists on disk. An entry is
   ``online`` iff ``now - Date.parse(entry.lastSeen) <= 150_000`` (2.5 min).
   ``resolveWorkspace(token)`` matches exact ``entry.id`` first, then exact
   ``entry.name``; multiple ``name`` matches return ``ambiguous`` with all
   matches (so the caller can disambiguate with ``entry.id``).

   **Acceptance Criteria:**

   * AC-1: Root workspaces register ``<id>.json`` atomically and refresh
     ``lastSeen`` on the heartbeat timer; Git linked worktrees do not register.
   * AC-2: Entries whose ``rootPath`` no longer exists are ignored and pruned
     on read.
   * AC-3: ``resolveWorkspace`` distinguishes ``online`` vs ``offline`` by the
     150 s threshold and returns ``ambiguous`` with ``id`` and ``rootPath``
     when two registered workspaces share a basename.


.. spec:: Editor-Group Placement Helper
   :id: SPEC_MSG_EDITORPLACEMENT
   :status: implemented
   :links: REQ_MSG_EDITORPLACEMENT; SPEC_MSG_TREEPROVIDER

   **Description:**
   A set of helper functions in ``extension.ts`` computing the three
   placement targets (Main/Docs/Secondary) at call time from
   ``vscode.window.tabGroups.all`` — no persisted state. Validated on the
   throwaway spike branch ``experiment/editor-group-placement`` (6 test
   commands; reference only, never merged).

   **Note (ahp-mvp):**
   The code of these helpers is removed with the old chat UI path; a click on an
   Actor, the Play button and the automatic announcement follow
   ``SPEC_COM_OPEN`` and ``SPEC_COM_INBOX`` (see the note of
   ``REQ_MSG_EDITORPLACEMENT``). The Main and Secondary targets, the
   existing-tab lookup by label and the Messages tree group-node click below
   describe the removed behaviour; the Docs target remains in use by other
   features. The session UUID lookup that the existing-tab lookup and the
   Messages tree group-node click below relied on is retired as well
   (``retire-legacy-session-lookup`` CR).

   **Column constants:**

   .. code-block:: typescript

      const MAIN_COLUMN = vscode.ViewColumn.One;
      const DOCS_COLUMN = vscode.ViewColumn.Two; // aka "Content" column (message-flow-diagram CR)

   **Secondary column resolution (the runaway-column and Main-collision bug fixes):**

   .. code-block:: typescript

      function resolveSecondaryColumn(): vscode.ViewColumn {
          // Math.max(2, N) — NOT N alone, and NOT N + 1.
          // - N alone collapses Secondary into Main (column 1) when only 1
          //   column is open — Secondary and Main must never be the same
          //   column (confirmed regression found by PM in manual testing).
          // - N + 1 creates a brand-new column on every delivery (confirmed
          //   regression during spike validation).
          // The floor of 2 guarantees Secondary always splits at least
          // column 2 the first time; once 2+ columns exist, Secondary
          // reuses the existing last column, letting Secondary sessions
          // stack as tabs within the same group once 3+ columns exist.
          //
          // message-flow-diagram CR: the diagram Webview Panel is not a
          // chat tab or a plain file tab (no
          // .uri) — it is identified by viewType instead. It intentionally
          // is NOT excluded from tabGroups.all.length here: it occupies
          // column 2 (same as Docs/Content), so a workspace with only
          // Main+Content open still reports groupCount 2 either way, and
          // Math.max(2, ...) already floors at 2. No special-case filtering
          // is needed as long as the diagram panel is always opened at the
          // fixed CONTENT_COLUMN (REQ_MSG_EDITORPLACEMENT AC-11) rather than
          // via resolveSecondaryColumn() itself — it must never be treated
          // as a Secondary target.
          const groupCount = vscode.window.tabGroups.all.length;
          return Math.max(2, groupCount) as vscode.ViewColumn;
      }

   **Existing-tab lookup (shared by all 3 targets):**

   .. code-block:: typescript

      /** Finds an already-open tab for a chat session, by its label
       *  (chat tabs expose no .uri). */
      function findSessionTab(sessionName: string): vscode.Tab | undefined {
          for (const group of vscode.window.tabGroups.all) {
              for (const tab of group.tabs) {
                  if (tab.label === sessionName) { return tab; }
              }
          }
          return undefined;
      }

      /** Finds an already-open tab for a file, by comparing fsPath. */
      function findFileTab(filePath: string): vscode.Tab | undefined {
          for (const group of vscode.window.tabGroups.all) {
              for (const tab of group.tabs) {
                  const uri = (tab.input as { uri?: vscode.Uri } | undefined)?.uri;
                  if (uri?.fsPath === filePath) { return tab; }
              }
          }
          return undefined;
      }

   **Main-target open (user click — always column 1, close+reopen if elsewhere):**

   .. code-block:: typescript

      async function openAtMain(uri: vscode.Uri, sessionName: string): Promise<void> {
          const existing = findSessionTab(sessionName);
          if (existing && existing.group.viewColumn !== MAIN_COLUMN) {
              // AC-5: close the tab wherever it is, then reopen fresh at Main
              await vscode.window.tabGroups.close(existing);
          }
          await vscode.commands.executeCommand('vscode.open', uri, {
              preview: false,
              viewColumn: MAIN_COLUMN,
          });
      }

   **Docs-target open (always column 2, focus-in-place if already open elsewhere):**

   .. code-block:: typescript

      async function openAtDocs(uri: vscode.Uri, options?: { preview?: boolean }): Promise<void> {
          const existing = findFileTab(uri.fsPath);
          const viewColumn = existing ? existing.group.viewColumn : DOCS_COLUMN;
          await vscode.commands.executeCommand('vscode.open', uri, {
              preview: options?.preview ?? false,
              viewColumn,
          });
      }

   The message-flow diagram Webview Panel (``SPEC_FLOW_WEBVIEW``) uses the
   analogous ``vscode.window.createWebviewPanel(FLOW_VIEWTYPE, ..., DOCS_COLUMN, ...)``
   — always the fixed column, never routed through ``resolveSecondaryColumn()``.

   **Secondary-target open (system delivery — focus-in-place if open anywhere, else last column):**

   .. code-block:: typescript

      async function openAtSecondary(uri: vscode.Uri, sessionName: string): Promise<void> {
          const existing = findSessionTab(sessionName);
          const viewColumn = existing ? existing.group.viewColumn : resolveSecondaryColumn();
          await vscode.commands.executeCommand('vscode.open', uri, {
              preview: false,
              viewColumn,
          });
      }

   **Design notes:**

   * VS Code auto-materializes missing columns: requesting ``viewColumn: N``
     when fewer than ``N`` groups exist reliably creates the missing
     group(s) (confirmed across 1/2/3/4/5+ starting layouts on the spike).
   * Auxiliary (detached) windows remain part of ``tabGroups.all`` — no
     special-case handling needed; the close/reuse logic works transparently
     across window boundaries.
   * These helpers only ever act on tabs whose label matches a known session
     name or a known Actor file path — any file
     the user opens manually is entirely outside this contract.
   * ``openAtMain``/``openAtDocs``/``openAtSecondary`` replace ad-hoc
     ``vscode.open(uri, { preview: false })`` calls at their respective call
     sites (``SPEC_ACTOR_FILES``, ``SPEC_MSG_TREEPROVIDER``) — see each
     spec's updated handler.

   **Retired call site (``ui-improvements`` CR): Messages tree group-node click**

   The command ``jarvis.openMessageSession`` that opened the chat of a
   ``SessionGroupNode`` at Main through ``lookupSessionUUID`` and
   ``openAtMain`` no longer exists. The group-node click is
   ``jarvis.openMessageActorChat`` (``SPEC_MSG_TREEPROVIDER``,
   ``REQ_COM_OPEN`` AC-3); a click on a destination without a chat does
   nothing, deliberately: a label click is a lower-intent, exploratory action
   (unlike explicitly clicking "Play" to send), so it does not surprise the
   user with a brand-new chat.


.. spec:: Reminder Store Module
   :id: SPEC_MSG_REMINDERSTORE
   :status: implemented
   :links: REQ_MSG_REMINDERS_PERSIST; SPEC_MSG_QUEUESTORE; REQ_CFG_FIXEDPATHS; REQ_CFG_PATHSINGLESOURCE

   **Description:**
   The module ``packages/core/src/apps/session/reminders.ts`` provides
   synchronous file-backed read/write operations for the ``reminders.yaml``
   file. The file path is resolved by ``configPaths.getRemindersPath()``
   (``packages/core/src/engine/core/configPaths.ts``, see
   ``SPEC_CFG_PATHRESOLVER``); every caller passes it in as ``filePath``. The
   file lives at ``<workspaceRoot>/.jarvis/reminders.yaml``; it is not
   co-located by path derivation from the message queue — both paths are
   independently resolved by the central path resolver.

   **File format (reminders.yaml):**

   .. code-block:: yaml

      reminders:
        - id: "550e8400-e29b-41d4-a716-446655440000"
          text: "Review PR #42"
          session: "project-manager"
          deliverAt: "2026-05-18T15:00:00.000Z"
          createdAt: "2026-05-18T14:00:00.000Z"

   **Data type:**

   .. code-block:: typescript

      interface Reminder {
        id: string;          // UUID (crypto.randomUUID())
        text: string;        // message body
        session: string;     // target chat tab label
        deliverAt: string;   // ISO 8601 — delivery time
        createdAt: string;   // ISO 8601 — registration time
      }

   **Path resolution:**

   There is no path helper in the module. Callers (the poll loop, the tool
   handlers' ``remindersPath`` dependency, ``RemindersTreeProvider`` and the
   ``jarvis.cancelReminder`` / ``jarvis.openReminderFile`` commands) call
   ``configPaths.getRemindersPath() ?? ''`` and pass the result to the store;
   an empty path reads as an empty list (no workspace open).

   **Public API:**

   .. code-block:: typescript

      function readReminders(filePath: string): Reminder[] {
        if (!fs.existsSync(filePath)) { return []; }
        try {
          const raw = fs.readFileSync(filePath, 'utf8');
          const parsed = yaml.load(raw) as { reminders?: Reminder[] } | null;
          return parsed?.reminders ?? [];
        } catch {
          log?.warn('[MSG] reminders.yaml malformed — falling back to empty list');
          return [];
        }
      }

      function writeReminders(filePath: string, list: Reminder[]): void {
        writeFileAtomicSync(filePath, yaml.dump({ reminders: list }));
      }

      function addReminder(
        filePath: string,
        text: string,
        session: string,
        deliverAt: string
      ): Reminder {
        const reminder: Reminder = {
          id: crypto.randomUUID(),
          text,
          session,
          deliverAt,
          createdAt: new Date().toISOString(),
        };
        const list = readReminders(filePath);
        list.push(reminder);
        writeReminders(filePath, list);
        return reminder;
      }

      function removeReminder(filePath: string, id: string): boolean {
        const list = readReminders(filePath);
        const next = list.filter(r => r.id !== id);
        if (next.length === list.length) { return false; }
        writeReminders(filePath, next);
        return true;
      }

      function popDueReminders(filePath: string, now: Date): Reminder[] {
        const list = readReminders(filePath);
        const due = list.filter(r => new Date(r.deliverAt) <= now);
        if (due.length === 0) { return []; }
        const remaining = list.filter(r => new Date(r.deliverAt) > now);
        writeReminders(filePath, remaining);
        return due;
      }

   **Dependencies:**

   * ``js-yaml`` (already a runtime dependency via ``actorScanner.ts``) —
     ``import * as yaml from 'js-yaml'``
   * Node.js built-in ``crypto.randomUUID()`` — no new dependency

   **Design notes:**

   * Path resolution is delegated to ``configPaths.getRemindersPath()``; the
     old ``resolveRemindersPath(messagesPath)`` helper (which derived the path
     from the queue file's directory) is replaced by this delegation.
     **This holds for every caller** — the store, the poll loop, the language
     model tools, the tree provider and any future consumer — not only for the
     call sites this element happens to name. The earlier wording named
     ``extension.ts`` as *the* caller; ``remindersTreeProvider.ts`` then kept
     the derivation, and nothing flagged it, because a spec that names one call
     site says nothing about the second (``REQ_CFG_PATHSINGLESOURCE`` AC-3).
     The helper itself is removed, so the derivation cannot be reintroduced by
     calling it.
   * ``reminders.yaml`` stays directly under ``.jarvis/`` after the message
     files move into ``.jarvis/messages/`` (``REQ_CFG_MSGDIR`` AC-4). This is
     what turns the dormant disagreement into a permanent one: the derived path
     would become ``.jarvis/messages/reminders.yaml``, which nothing writes, so
     the view would show an empty list and report no error.
   * ``popDueReminders`` completes in one synchronous step: it reads, separates
     due from remaining, writes remaining, then returns due — no separate
     ``removeReminder`` call needed from the poll loop; the extension host is
     single-threaded, so no other tick can interleave
   * ``log`` is the shared ``LogOutputChannel`` set via a module-level setter
     ``setRemindersLogger(log)`` called once during ``activate()``; the
     malformed-file warning is skipped when no logger is set
   * **Atomic writes & per-path mutex (``REQ_MSG_REMINDERS_PERSIST`` AC-7):**
     Core provides ``packages/core/src/engine/core/atomicWrite.ts`` exporting:

     * ``canonicalPath(filePath: string): string`` — resolves symlinks and
       Windows directory junctions via ``fs.realpathSync.native`` (resolving
       the nearest existing ancestor directory and re-attaching remaining
       segments when the leaf does not yet exist) so aliases pointing to the
       same physical file share one canonical path; lock keys lowercase the
       canonical path on ``win32``.
     * ``withPathLock<T>(filePath: string, fn: () => Promise<T> | T): Promise<T>``
       — in-process FIFO promise-chain mutex keyed by canonical real path
       (case-folded on ``win32``); releases the slot in ``finally`` so an error
       never deadlocks subsequent callers on that file, while distinct files
       execute concurrently.
     * ``writeFileAtomicSync(filePath: string, content: string, options?: { replaceFile?: (src: string, dst: string) => void; removeTemp?: (tempPath: string) => void }): void``
       — checks ``lstatSync`` on ``filePath`` (and on the canonicalized parent
       plus leaf name) when ``realpathSync.native`` cannot resolve it: if an
       entry exists there as a symbolic link (dangling or cyclic), rejects
       explicitly without modifying or replacing the link. Otherwise resolves
       ``targetPath = canonicalPath(filePath)``, rejects explicitly if
       ``targetPath`` exists with ``lstatSync(targetPath).nlink > 1`` (so
       hard-linked files are never silently detached), creates parent
       directories if needed, writes ``content`` as UTF-8 to a unique sibling
       temporary file ``.<basename>.<pid>.<uuid>.tmp`` in
       ``path.dirname(targetPath)``, and atomically renames it over
       ``targetPath`` (via ``options.replaceFile`` or ``fs.renameSync``). On
       any write or rename error, removes the temporary file (via
       ``options.removeTemp`` or ``fs.unlinkSync``): if removal succeeds or
       fails with ``ENOENT``, rethrows the original error; if removal fails
       with any other error, throws an ``Error`` whose message names both the
       original failure and the cleanup failure with ``tempPath`` (and sets
       ``cause`` to the original error).
     * ``writeReminders`` delegates to ``writeFileAtomicSync`` while preserving
       the synchronous public signatures of ``readReminders``,
       ``writeReminders``, ``addReminder``, ``removeReminder``, and
       ``popDueReminders`` (``REQ_MSG_REMINDERS_PERSIST`` AC-5, AC-6).
     * Async reminder mutation entry points (``createSetReminderHandler`` and
       ``createCancelReminderHandler`` in
       ``packages/core/src/apps/session/reminderRuntime.ts``, plus an exported
       ``withRemindersLock`` wrapper in ``reminders.ts`` for any async
       read-modify-write caller) serialize per-file mutations through
       ``withPathLock(filePath, ...)``.

   **Acceptance Criteria:**

   * AC-1: ``writeReminders`` writes to a unique sibling ``.tmp`` file in the
     canonical target directory and atomically renames it over
     ``reminders.yaml``; hard-linked targets (``nlink > 1``) and dangling or
     cyclic symbolic links are rejected explicitly without modifying or
     replacing the link. When write or rename fails, existing
     ``reminders.yaml`` bytes remain intact, the temporary file is removed when
     permitted, and any non-``ENOENT`` cleanup failure is surfaced alongside
     the original error and temporary path.
   * AC-2: Parallel in-process mutations against the same underlying
     ``reminders.yaml`` file (including symlink/junction aliases, through
     ``withRemindersLock`` or concurrent reminder tool calls) serialize cleanly
     without losing updates, and a rejected mutation does not block subsequent
     calls on the same file.
   * AC-3: Existing synchronous ``readReminders``, ``writeReminders``,
     ``addReminder``, ``removeReminder``, and ``popDueReminders`` signatures
     and behaviour remain intact.


.. spec:: Reminder Poll Loop Integration
  :id: SPEC_MSG_REMINDERSLOOP
  :status: implemented
  :links: REQ_MSG_REMINDERS_DELIVER; SPEC_COM_INBOX; SPEC_MSG_REMINDERSTORE; SPEC_MSG_AUTODELIVER_STORE; SPEC_MSG_QUEUESTORE

  **Description:**
  The existing 5-second ``setInterval`` poll loop in ``extension.ts`` checks
  for due reminders after it has started the auto-delivery pass
  (``announcer.runAuto()``, run only while the AHP client is connected; the
  reminder check runs on every tick regardless). Due
  reminders are enqueued as regular messages without changing their target's
  auto-delivery preference. Existing message delivery decides whether the
  queued message is notified automatically or awaits manual notification.

  **Reminder processing in the tick body.** The tick calls
  ``processDueReminders`` (``packages/core/src/apps/session/reminderDelivery.ts``),
  which takes its collaborators as a dependency object so that it runs in a
  unit test with a fixed clock and a fake ``popDue``:

   .. code-block:: typescript

      processDueReminders({
        remindersPath: configPaths.getRemindersPath() ?? '',
        messagesPath,
        now: new Date(),
        reloadReminders: () => remindersProvider?.reload(),
        reloadMessages: () => messageProvider.reload(),
        info: message => log.info(message),
        warn: message => log.warn(message),
      });

   The helper's body:

   .. code-block:: typescript

      let due: Reminder[];
      try {
        due = popDueReminders(remindersPath, now);
      } catch (error) {
        warn(`[MSG] Reminder scan failed: ${error}`);
        return [];
      }
      for (const reminder of due) {
        try {
          appendMessage(messagesPath, reminder.session, 'Reminder', reminder.text);
          info(`[MSG] Reminder "${reminder.id}" queued for session "${reminder.session}"`);
        } catch (error) {
          warn(`[MSG] Reminder delivery failed for "${reminder.id}": ${error}`);
        }
      }
      if (due.length > 0) {
        // Refresh both views so the new message and removed reminder are visible
        reloadReminders();
        reloadMessages();
      }
      return due;

   **Design decisions:**

   * **Preserve delivery preference**: The reminder tick only appends to the
     message queue. The existing auto-delivery poll picks up a target already
     enabled for auto-delivery on a subsequent tick; otherwise the message
     remains queued for manual notification. A reminder does not enroll its
     target in auto-delivery.
   * **No UI interaction in reminder tick**: The reminder poll block does NOT
     attempt to open the chat session directly; automatic or manual message
     delivery handles notification according to the existing preference.
   * **popDueReminders atomicity**: The reminder is removed from ``reminders.yaml``
     inside ``popDueReminders`` before ``appendMessage`` is called. If
     ``appendMessage`` fails, the reminder is already gone — this is acceptable
     (guaranteed at-most-once delivery is preferable to a delivery retry loop).
   * **Pop errors**: If ``popDueReminders`` fails (including a failed write to
     ``reminders.yaml``), warn and end this reminder tick without stopping the
     interval. The next tick may try again; no due entries were returned for
     enqueueing. The ``processDueReminders`` helper keeps this guard inside
     itself and returns ``[]``.
   * **Tree refresh**: A single ``reloadReminders()`` plus ``reloadMessages()``
     (``remindersProvider.reload()`` and ``messageProvider.reload()``) after all
     due reminders in a tick is sufficient — both views update together.


.. spec:: Reminder LM and MCP Tools Registration
   :id: SPEC_MSG_REMINDERSTOOLS
   :status: implemented
   :links: REQ_MSG_REMINDERS_TOOLS; SPEC_MSG_REMINDERSTORE; SPEC_ENG_REGISTER_TOOL; SPEC_MOD_MCP_PKG; REQ_ENG_TOOLREF

   **Description:**
   Register three tools through ``engine.registerTool()`` in ``extension.ts``:
   ``jarvis_setReminder``, ``jarvis_listReminders``, and
   ``jarvis_cancelReminder``. Each is registered once, with a name, a
   description and a handler; it is a VS Code LM Tool because the manifest
   declares it (``contributes.languageModelTools``, ``REQ_MSG_REMINDERS_TOOLS``
   AC-5) and an MCP Tool because the MCP extension enumerates the engine's tool
   registry and reads the same manifest ``inputSchema`` (``SPEC_MOD_MCP_PKG``,
   ``SPEC_ENG_TOOLREGISTRY``). There is no second handler and no Zod schema per
   tool: a tool-specific MCP registration would be a second copy that could
   diverge from the manifest.

   The handlers are factories in ``src/apps/session/reminderRuntime.ts``
   (``createSetReminderHandler``, ``createListRemindersHandler``,
   ``createCancelReminderHandler``). Each takes the same dependency object:
   the reminders path from the central resolver, a ``reload`` callback for the
   Reminders view, a logger and a clock. The factories keep the handlers free
   of VS Code state, so they run in a unit test with a fixed clock.

   **Registration:**

   .. code-block:: typescript

      const reminderToolDependencies = {
        remindersPath: () => configPaths.getRemindersPath() ?? '',
        reload: () => remindersProvider?.reload(),
        info: (message: string) => log.info(message),
        now: () => new Date(),
      };

      const setReminderTool = engine.registerTool('jarvis_setReminder',
        'Registers a time-scheduled reminder.',
        createSetReminderHandler(reminderToolDependencies));
      const listRemindersTool = engine.registerTool('jarvis_listReminders',
        'Returns all pending reminders.',
        createListRemindersHandler(reminderToolDependencies));
      const cancelReminderTool = engine.registerTool('jarvis_cancelReminder',
        'Cancels a pending reminder by id.',
        createCancelReminderHandler(reminderToolDependencies));

   **Handler results** (each handler returns a ``LanguageModelToolResult`` with
   one text part holding the JSON; MCP clients receive the parsed JSON):

   * ``jarvis_setReminder``: ``{ error: 'deliverAt must be in the future' }`` when
     ``deliverAt`` is not after ``now()``; otherwise the reminder is stored with
     ``addReminder`` and ``{ id, deliverAt }`` is returned.
   * ``jarvis_listReminders``: ``{ reminders: [...] }`` where each entry carries
     ``remainingMs`` (``deliverAt`` minus ``now()``, negative when overdue).
   * ``jarvis_cancelReminder``: ``{ status: 'cancelled' }`` when ``removeReminder``
     found the id, otherwise ``{ status: 'not_found' }``.

   The set and cancel handlers log one ``[MSG]`` line and reload the Reminders
   view; the list handler changes nothing.


   **Registration in package.json (``contributes.languageModelTools``):**

   .. code-block:: json

      [
        {
          "name": "jarvis_setReminder",
          "displayName": "Set Reminder",
          "modelDescription": "jarvis_core: Registers a time-scheduled reminder. Delivers a message to the named chat session at deliverAt (ISO 8601). Returns { id, deliverAt }.",
          "canBeReferencedInPrompt": true,
          "toolReferenceName": "jarvis_core_setReminder",
          "icon": "$(bell)",
          "inputSchema": {
            "type": "object",
            "properties": {
              "text":      { "type": "string", "description": "Message to deliver" },
              "session":   { "type": "string", "description": "Target chat session name" },
              "deliverAt": { "type": "string", "description": "ISO 8601 delivery timestamp (must be in the future)" }
            },
            "required": ["text", "session", "deliverAt"]
          }
        },
        {
          "name": "jarvis_listReminders",
          "displayName": "List Reminders",
          "modelDescription": "jarvis_core: Returns all pending reminders: { reminders: [{ id, text, session, deliverAt, remainingMs }] }.",
          "canBeReferencedInPrompt": true,
          "toolReferenceName": "jarvis_core_listReminders",
          "icon": "$(bell)",
          "inputSchema": { "type": "object", "properties": {} }
        },
        {
          "name": "jarvis_cancelReminder",
          "displayName": "Cancel Reminder",
          "modelDescription": "jarvis_core: Cancels a pending reminder by id. Returns { status: 'cancelled' | 'not_found' }.",
          "canBeReferencedInPrompt": true,
          "toolReferenceName": "jarvis_core_cancelReminder",
          "icon": "$(bell-slash)",
          "inputSchema": {
            "type": "object",
            "properties": {
              "id": { "type": "string", "description": "Reminder UUID to cancel" }
            },
            "required": ["id"]
          }
        }
      ]

   **Design notes:**

   * ``deliverAt`` validation (must be in the future) is enforced in the one
     handler that serves both the LM and the MCP path; it returns an ``{ error }``
     object rather than throwing, for graceful LM tool error surfacing
   * ``remainingMs`` is computed at call time; negative values indicate an
     overdue reminder that has not yet been popped by the poll loop
   * The set and cancel tools reload the Reminders view after a mutation, through
     the ``reload`` dependency (``remindersProvider.reload()``)


.. spec:: Reminders Tree View
   :id: SPEC_MSG_REMINDERSVIEW
   :status: implemented
   :links: REQ_MSG_REMINDERS_VIEW; SPEC_MSG_REMINDERSTORE; REQ_MSG_REMINDERS_PERSIST

   **Description:**
   ``RemindersTreeProvider`` in
   ``packages/core/src/apps/session/remindersTreeProvider.ts`` backs the
   top-level sidebar view ``jarvisReminders`` (label ``"Reminders"``). The view
   sits next to ``jarvisMessages`` in the Jarvis Activity Bar container
   (``jarvis-explorer``). Reminders do not appear inside the Messages tree.
   The view is created in the Messages feature block of ``activate()`` only
   while ``jarvis.reminders.enabled`` is true, with ``showCollapseAll: true``
   (``US_MSG_TREE`` AC-4).

   **Node type:**

   .. code-block:: typescript

      interface ReminderNode {
        kind: 'reminder';
        reminder: Reminder;   // from reminders.ts
      }

   **TreeDataProvider behaviour:**

   * Root: read ``readReminders(<resolved path> ?? '')`` and
     return one ``ReminderNode`` per entry (flat, no group node). The path
     comes from a constructor-injected resolver that defaults to
     ``configPaths.getRemindersPath``, like every other consumer
     (``SPEC_CFG_PATHRESOLVER`` usage contract, ``REQ_CFG_PATHSINGLESOURCE``
     AC-3). The provider once derived the path from the queue path, which
     agrees with the resolver only in the flat layout
     (``REQ_EXP_REMINDER_OPENFILE``).
   * Leaf nodes have no children.

   **getTreeItem:**

   * ``ReminderNode`` → non-collapsible,
     label = ``"${truncate(reminder.text, 60)} — ${reminder.session}"``,
     description = computed countdown string (see below),
     iconPath ``new vscode.ThemeIcon('bell')``,
     contextValue = ``'jarvisReminder'``,
     command = ``jarvis.openReminderFile`` with the node as argument
     (see SPEC_EXP_REMINDER_OPENFILE).

   **Countdown string computation:**

   .. code-block:: typescript

      function formatCountdown(deliverAt: string): string {
        const ms = new Date(deliverAt).getTime() - Date.now();
        if (ms < 0) { return 'overdue'; }
        if (ms < 60_000) { return `in ${Math.round(ms / 1000)}s`; }
        return `in ${Math.round(ms / 60_000)} min`;
      }

   **package.json view registration:**

   .. code-block:: json

      {
        "id": "jarvisReminders",
        "name": "Reminders",
        "when": "config.jarvis.messages.enabled == true && config.jarvis.reminders.enabled == true"
      }

   Add ``"onView:jarvisReminders"`` to ``activationEvents``. The view is
   declared in the ``jarvis-explorer`` container.

   **Inline cancel action (package.json ``view/item/context``):**

   .. code-block:: json

      {
        "command": "jarvis.cancelReminder",
        "when": "viewItem == jarvisReminder",
        "group": "inline"
      }

   **Command ``jarvis.cancelReminder``:**

   Registered in ``extension.ts``; hidden from the Command Palette
   (``contributes.menus.commandPalette``: ``when: "false"``):

   .. code-block:: typescript

      vscode.commands.registerCommand(
        'jarvis.cancelReminder',
        (node?: ReminderNode) => {
          if (!node || node.kind !== 'reminder') { return; }
          removeReminder(configPaths.getRemindersPath() ?? '', node.reminder.id);
          log.info(`[MSG] cancelReminder(tree): id="${node.reminder.id}"`);
          remindersProvider?.reload();
        }
      );

   **package.json ``contributes.commands``:**

   .. code-block:: json

      {
        "command": "jarvis.cancelReminder",
        "title": "Jarvis: Cancel Reminder",
        "icon": "$(trash)"
      }

   **Design notes:**

   * The Reminders view is gated by ``config.jarvis.messages.enabled == true &&
     config.jarvis.reminders.enabled == true`` (see SPEC_CFG_VIEWGATING); this
     toggle-based gating replaces the former ``jarvis.messagesFile != ''``
     precondition.
   * Countdown strings are computed fresh on every ``getTreeItem`` call. The
     tree reloads on ``remindersProvider.reload()``, which the poll loop calls
     only on a tick that delivered a due reminder, and the tool handlers and
     the cancel command call after a mutation. No timer refreshes the view
     otherwise, so a countdown shown for an idle reminder is as old as the last
     reload.
   * The ``jarvis.cancelReminder`` tree command is distinct from the
     ``jarvis_cancelReminder`` LM/MCP tool — the command operates on a
     ``ReminderNode`` from the tree, the tool accepts a raw ``id`` string.


