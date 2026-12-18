Message Flow Visualization Requirements
========================================

.. req:: Flow Add-on Package
   :id: REQ_FLOW_PACKAGE
   :status: implemented
   :priority: optional
   :implements: US_FLOW_CHORDVIEW; US_FLOW_LOGVIEWER
   :links: REQ_MOD_ADDONS; REQ_ENG_WORKTREEROOT

   **Description:**
   The message-flow diagram SHALL be delivered as a separate, optionally
   installed extension package (``enthali.jarvis-flow``), analogous to the
   existing PIM and Recorder add-ons — not folded into the core ``MSG``
   theme/module. It depends on the core extension for its shared runtime,
   uses the additive ``JarvisCoreApi.resolveWorkspaceRoot`` helper
   (``REQ_ENG_WORKTREEROOT``) to resolve linked Git worktrees to their main
   repository root, and reads the message audit log directly from the resolved
   workspace (no Flow-specific engine protocol is added).

   **Acceptance Criteria:**

   * AC-1: The package lives at ``packages/flow`` and builds extension id
     ``enthali.jarvis-flow``.
   * AC-2: Its manifest declares ``extensionDependencies: ["enthali.jarvis-core"]``
     and cannot activate without the core installed.
   * AC-3: With the add-on not installed, none of its surface (view title
     button, command, webview) is present anywhere — see ``REQ_MOD_ZEROTRACE``.
   * AC-4: The add-on contributes its own commands and menu entries (the
     title-bar buttons on the existing ``jarvisMessages`` tree view) in its
     own ``package.json`` — it does not modify the core's ``package.json``.
     It contributes no settings.
   * AC-5: The manifest SHALL declare Agents Window support
     (``capabilities.agentsWindow.supported: true``) and activate on
     ``onCommand:jarvis.openMessageFlow``,
     ``onCommand:jarvis.openMessageLog``,
     ``onWebviewPanel:jarvisMessageFlow``, and
     ``onWebviewPanel:jarvisMessageLog`` in addition to
     ``onView:jarvisMessages``, so both commands appear in the Command Palette,
     open their panels, and restore serialized panels in the VS Code Agents
     Window and in classic editor windows without requiring the
     ``jarvisMessages`` TreeView.


.. req:: Message Flow Data Source
   :id: REQ_FLOW_DATASOURCE
   :status: implemented
   :priority: optional
   :implements: US_FLOW_CHORDVIEW
   :links: REQ_MSG_LOGSETTING; REQ_MSG_AUDITLOG; REQ_CFG_FIXEDPATHS; REQ_ENG_WORKTREEROOT

   **Description:**
   The diagram SHALL source its data from the message archive directory
   ``<workspaceRoot>/.jarvis/messages/archive/`` (one JSON file per delivered,
   outgoing cross-workspace, or migrated message,
   ``{destination, sender, text, timestamp}`` per ``REQ_MSG_AUDITLOG``) — no new
   logging, no separate format, and no permanent dual-read of legacy JSON arrays
   (``REQ_MSG_MIGRATION`` AC-5). Because an outgoing cross-workspace entry uses
   ``sender = <localActor>`` and ``destination = <remoteActor>:<otherWorkspace>``
   while the reply uses ``sender = <remoteActor>:<otherWorkspace>`` and
   ``destination = <localActor>``, both directions of a cross-workspace
   conversation appear as directed edges on the same two nodes.

   **Acceptance Criteria:**

   * AC-1: If ``archive/`` does not exist or contains no valid message files,
     the diagram SHALL show an empty state explaining that message logging must
     be enabled (and messages delivered) to populate the diagram, rather than an
     error.
   * AC-2: To bound diagram size and rendering cost, the data set SHALL be
     capped to the most recent 30 entries by default (raised on request,
     ``REQ_FLOW_LOADMORE``) — no time-based boundary.
     Rationale: a project idle for a while (e.g. an older project revisited
     after a gap) must still show its message history rather than an empty
     diagram just because its messages fall outside a rolling time window.
     No user setting exists for the default cap.
   * AC-3: The cap in AC-2 governs which raw entries are loaded/aggregated;
     it is independent of and unaffected by the visual fade of older
     messages within the lens window (``REQ_FLOW_CHORDVIEW`` AC-2), which
     only changes opacity of the (already-capped) data already loaded.
   * AC-4: Nodes SHALL be derived as the distinct union of ``sender`` and
     ``destination`` values across the capped entry set. Edges SHALL be
     derived per distinct ``(sender, destination)`` pair, with weight =
     count of entries for that pair and a stored time range (min/max
     ``timestamp``).
   * AC-5: ``<workspaceRoot>`` SHALL be resolved through
     ``JarvisCoreApi.resolveWorkspaceRoot()`` (``REQ_ENG_WORKTREEROOT``,
     falling back to the first VS Code workspace folder when the additive
     member is absent), so linked Git worktree sessions read the main
     repository's shared ``.jarvis/messages/archive/``.
   * AC-6: Reading the archive SHALL NOT block the Extension Host: every
     archive file system access is asynchronous, so the editor stays
     responsive while a large archive loads.
   * AC-7: An archive file SHALL be read at most once while it remains in
     the archive: its parsed content is kept in memory and reused by every
     later load for the same resolved workspace root, dropped when the file
     disappears, and discarded together with all other kept content when the
     resolved root changes. A later load reads only files not yet kept.
   * AC-8: A capped load (AC-2) SHALL NOT read every archive file merely to
     select the most recent entries; it SHALL read only the files that can
     belong to them and SHALL return exactly the entries, in exactly the
     order, that a read of the whole archive would return.


.. req:: Chord Diagram Visualization
   :id: REQ_FLOW_CHORDVIEW
   :status: implemented
   :priority: optional
   :implements: US_FLOW_CHORDVIEW
   :links: REQ_FLOW_DATASOURCE

   **Description:**
   The extension SHALL render the aggregated node/edge data (``REQ_FLOW_DATASOURCE``
   AC-4) as an interactive D3 chord diagram.

   **Acceptance Criteria:**

   * AC-1: Nodes (sessions/actors) SHALL be arranged around a circle; edges
     SHALL be directional chords sized by message count (weight).
   * AC-2: Chord/edge color and opacity SHALL fade based on position within
     the currently visible lens window (``REQ_FLOW_TIMELENS``) — edges whose
     underlying messages are nearer the window's far/oldest edge are
     visually de-emphasized relative to those nearer its near/newest edge.
   * AC-3: The diagram SHALL provide the two-handle rank-based "time lens"
     control specified in full by ``REQ_FLOW_TIMELENS``, the sole
     windowing/fade control.
     Moving either handle is a rendering-only operation (re-runs the fade
     calculation over already-loaded data); it does not re-query
     ``REQ_FLOW_DATASOURCE``'s capped data set.
   * AC-4: Hovering a node or edge SHALL show a tooltip with: message count,
     time range (earliest/latest timestamp in that group), and a truncated
     sample of message text.
     Node tooltip: count of messages sent and received by that node, the time
     range over all of them, and a truncated sample of the text of the newest
     one. Edge tooltip: the same for the messages between the pair.
   * AC-5: The extension SHALL use VS Code's ``--vscode-charts-*`` and
     ``--vscode-*`` CSS custom properties for diagram theming — opt-in
     per element (webviews do not inherit native VS Code theming
     automatically for chart-specific colors).
   * AC-6: The D3 library SHALL be bundled into the webview script at build
     time, so that it ships inside the extension package — the webview's
     Content-Security-Policy does not permit fetching it from a CDN.
   * AC-7: The diagram SHALL size its outer radius dynamically from the
     measured widths and radial angles of the rendered node labels so full
     labels fit inside the SVG ``viewBox`` whenever the viewport permits,
     bounded below by a minimum radius floor so the chord ring remains
     readable in narrow panes. When a label still cannot fit at the minimum
     radius floor, it SHALL be truncated cleanly at character boundaries with
     an ellipsis (``…``) to the available radial space while the node hover
     tooltip (AC-4) SHALL continue to display the full, untruncated actor
     name. Resizing the webview pane SHALL recompute the layout.


.. req:: Time Lens (Rank-Based Message Window)
   :id: REQ_FLOW_TIMELENS
   :status: implemented
   :priority: medium
   :implements: US_FLOW_CHORDVIEW
   :links: REQ_FLOW_CHORDVIEW; REQ_FLOW_DATASOURCE

   **Description:**
   The extension SHALL provide a two-handle range control ("lens") that lets
   the user restrict and scrub the visible message window by **position**
   (rank), counted from the true-latest loaded message, rather than by
   wall-clock age. It is the diagram's sole windowing/fade control
   (``REQ_FLOW_CHORDVIEW`` AC-3) — there is no day/hour/minute unit selector
   and no VS Code setting; all lens state lives in the webview only.

   **Acceptance Criteria:**

   * AC-1: Every loaded message entry has a **rank**, counted from the
     true-latest loaded entry (rank 1) growing toward history (rank 2, 3,
     ... up to the currently loaded total). Ranks are recomputed whenever
     the loaded entry set changes (live update, or ``REQ_FLOW_LOADMORE``
     cap increase) — they are a derived position, not a stored value.
   * AC-2: The lens exposes two handles: a **start** handle (near/newest
     edge of the window) and an **end** handle (far/oldest edge). At all
     times ``start`` SHALL be less than or equal to ``end`` in rank number
     (the window never inverts): moving one handle past the other moves
     the other handle to the same rank instead of inverting the window.
     Handles can be moved by mouse and by keyboard, and a keyboard move is
     committed like a mouse move.
   * AC-3: **Live-tracking:** while the start handle is at rank 1, the
     window's near edge SHALL always include the current true-latest
     message — as new messages arrive via the diagram's periodic refresh
     (``US_FLOW_CHORDVIEW`` AC-6), the window automatically extends to keep
     including them, with no user action required.
   * AC-4: **Anchoring:** whenever the start handle is at any rank other
     than 1, and for the end handle at all times, the handle SHALL be
     anchored to the **specific message identity** it was set to — not to
     the numeric rank it happened to have at that moment. As new messages
     arrive and shift what rank number that same message now has, the
     handle's displayed rank number SHALL update accordingly, but the
     window SHALL NOT visually jump to include or exclude different
     messages as a side effect of that renumbering.
   * AC-5: **Default window on open:** ``start`` = rank 1 (live-tracking),
     ``end`` = the rank corresponding to ``min(currently loaded total, 30)``
     — i.e. on first open, the diagram shows the full initial
     30-entry-or-fewer load.
   * AC-6: The fade gradient (``REQ_FLOW_CHORDVIEW`` AC-2) SHALL be computed
     over position **within the current lens window only** — the message at
     the window's near edge (start) renders at full opacity, the message at
     the window's far edge (end) renders at the fade floor, with a linear
     interpolation in between. The fade floor SHALL be 0.05 (5% minimum
     opacity).
   * AC-7: While a handle is being dragged, the diagram SHALL display the
     actual timestamp of the message currently at that handle's position, as
     a drag tooltip — for human orientation only; the underlying unit
     remains message rank/count, not time.
   * AC-8: Moving either handle SHALL be a client-side-only operation — it
     SHALL NOT send any request to the extension host and SHALL NOT change
     which raw entries are loaded (``REQ_FLOW_DATASOURCE`` AC-2); it only
     changes which of the already-loaded entries are included in the
     rendered window and how they are faded.


.. req:: Expand Loaded History ("+30")
   :id: REQ_FLOW_LOADMORE
   :status: implemented
   :priority: medium
   :implements: US_FLOW_CHORDVIEW
   :links: REQ_FLOW_DATASOURCE; REQ_FLOW_TIMELENS

   **Description:**
   The extension SHALL provide an in-diagram control that lets the user
   increase how much message history is loaded, beyond the default cap
   (``REQ_FLOW_DATASOURCE`` AC-2), without leaving the diagram.

   **Acceptance Criteria:**

   * AC-1: A control (e.g. a "+30" button) SHALL be available alongside the
     time lens. Activating it SHALL increase the diagram's data-load cap by
     30 entries (30 → 60 → 90 → ...), with no upper limit imposed by
     this requirement.
   * AC-2: After a cap increase, the underlying sliding-window mechanic
     (``REQ_FLOW_DATASOURCE`` AC-2 — most-recent-N entries, no time
     boundary) is unchanged in kind, just applied at the new, larger N.
   * AC-3: A cap increase SHALL re-derive ranks (``REQ_FLOW_TIMELENS`` AC-1)
     over the newly (larger) loaded entry set; any existing lens window
     (live-tracking or anchored, per ``REQ_FLOW_TIMELENS`` AC-3/AC-4) SHALL
     remain visually unchanged immediately after the increase — the cap
     increase only makes *more history reachable* by dragging the end
     handle further, it does not itself move either handle.
   * AC-4: The increased cap SHALL NOT persist across closing and reopening
     the diagram panel — no VS Code setting exists for it; each
     new panel instance starts back at the default cap (30).


.. req:: Message Flow Webview Panel
   :id: REQ_FLOW_WEBVIEWPANEL
   :status: implemented
   :priority: optional
   :implements: US_FLOW_CHORDVIEW
   :links: REQ_FLOW_CHORDVIEW; REQ_MSG_EDITORPLACEMENT; REQ_EXP_TREEVIEW; REQ_ENG_WORKTREEROOT

   **Description:**
   The diagram SHALL open as a VS Code Webview Panel presented as an editor
   tab, entered via a title-bar icon button on the existing ``jarvisMessages``
   tree view (plus an equivalent Command Palette command) — not as a
   sidebar view and not replacing the Messages tree.

   **Acceptance Criteria:**

   * AC-1: A title-bar icon button on the ``jarvisMessages`` tree view and a
     registered command (e.g. ``jarvis.openMessageFlow``) SHALL both open
     (or focus, if already open) the diagram Webview Panel.
   * AC-2: The panel SHALL target the **Content** column (column 2, fixed)
     — the same fixed target already used for Actor files
     (``REQ_MSG_EDITORPLACEMENT`` AC-2, generalized by this CR from "Docs"
     to "Content" to explicitly include the diagram) — coexisting with any
     already-open docs tab as a separate tab within that column, not
     replacing it.
   * AC-3: If the panel is already open (in any column, including one the
     user manually moved it to), the command/button SHALL reveal/focus the
     existing panel rather than creating a second instance.
   * AC-4: While the panel is visible, a message archived under the
     resolved workspace root (``REQ_FLOW_DATASOURCE`` AC-5) SHALL appear in
     the diagram shortly after its archive file is created, driven by file
     system change notifications for ``archive/`` — not by a periodic re-read
     of the archive. A burst of changes SHALL be coalesced into one update, and
     an update SHALL load only archive files not yet read
     (``REQ_FLOW_DATASOURCE`` AC-7). While the panel is hidden no update is
     pushed; when it becomes visible again it SHALL show the current archive
     state.
   * AC-5: Because a Webview Panel tab is not a chat tab and not a plain file
     tab (no ``.uri``), it SHALL
     be identified by its VS Code ``viewType`` when the placement logic
     needs to recognize it (e.g. to avoid it being miscounted as an
     additional distinct column when resolving the Secondary target — see
     ``REQ_MSG_EDITORPLACEMENT`` new AC-11).
   * AC-6: While the panel is open, it SHALL subscribe to VS Code
     workspace-folder changes and reload immediately for the newly resolved
     workspace root (``REQ_FLOW_DATASOURCE`` AC-5). When the resolved root
     changes to a different workspace (or to no workspace), the loaded entry
     cap SHALL reset to 30 and the Time Lens SHALL reset to its initial
     live-tracking default (``REQ_FLOW_TIMELENS`` AC-5); when switching
     between folders that resolve to the same main repository root (such as
     two linked worktrees of the same repository), the panel SHALL refresh
     without resetting the cap or Time Lens.
   * AC-7: When no accessible workspace is active (including after switching
     to an Agents Window session without a workspace or with an
     untrusted/unreadable folder), the panel SHALL render its clean empty
     state with zero entries and without throwing or showing an error
     notification.
   * AC-8: The extension SHALL register a ``WebviewPanelSerializer`` for
     ``jarvisMessageFlow`` so VS Code restores a previously opened Message Flow
     panel automatically when returning to an Agents Window session (or
     reloading a window) whose saved editor working set includes it. A restored
     panel SHALL bind to the same singleton lifecycle (HTML, CSP, message
     bridge, archive change notifications, workspace-folder listener, and
     disposal) and load the currently active resolved workspace root; a
     session without a saved working set starts without the panel until opened
     via command.
   * AC-9: The webview SHALL tell the extension host when it is ready to
     receive data, and the host SHALL then push the current data at once; the
     diagram therefore renders on first open, on restore, and after a webview
     reload without waiting for a later archive change.


.. req:: Actor Node Click Opens Chat
   :id: REQ_FLOW_ACTORCLICK
   :status: implemented
   :priority: optional
   :implements: US_FLOW_CHORDVIEW
   :links: REQ_FLOW_WEBVIEWPANEL; REQ_COM_OPEN

   **Description:**
   Clicking an actor/session node in the rendered diagram SHALL show that
   actor's chat as the label click of an Actor group in the Messages view does
   (``REQ_COM_OPEN`` AC-3, AC-7), via the extension↔webview ``postMessage``
   bridge (the webview's rendering sandbox is not a technical barrier to this
   — the chat is shown by the extension host, not in the webview's DOM).

   **Acceptance Criteria:**

   * AC-1: A click on a node SHALL post a message from the webview to the
     extension host identifying the clicked session/actor name.
   * AC-2: On receipt, the extension host SHALL show that Actor's chat as
     ``REQ_COM_OPEN`` AC-1 requires (a tab that is open is shown, otherwise the
     chat opens in the first editor group) — no placement logic of the Flow
     package is introduced for this path.
   * AC-3: If the clicked name does not resolve to any known session/actor
     (e.g. stale data), or the Actor has no chat, the click SHALL do nothing
     — consistent with the label click in the Messages view (``REQ_COM_OPEN``
     AC-3). While the client has no connection, ``REQ_COM_OPEN`` AC-5 applies.


.. req:: Message Log Viewer Panel
   :id: REQ_FLOW_LOGVIEWER
   :status: implemented
   :priority: optional
   :implements: US_FLOW_LOGVIEWER
   :links: REQ_FLOW_PACKAGE; REQ_FLOW_DATASOURCE; REQ_MSG_AUDITLOG; REQ_MSG_EDITORPLACEMENT; REQ_ENG_WORKTREEROOT

   **Description:**
   A command ``jarvis.openMessageLog`` SHALL create (or reveal, if already
   open) a single ``vscode.WebviewPanel`` showing every entry of the
   persistent audit log (``REQ_MSG_AUDITLOG``),
   newest first, with scroll-position-driven auto-refresh. This is the
   read/browse half of the feature; ``REQ_FLOW_REQUEUE`` covers the
   Requeue action.

   **Acceptance Criteria:**

   * AC-1: ``jarvis.openMessageLog`` SHALL create the panel on first call
     and reveal the existing instance on subsequent calls — exactly one
     panel instance ever exists (same singleton-panel pattern as
     ``REQ_FLOW_WEBVIEWPANEL`` AC-1).
   * AC-2: The panel SHALL open at the fixed Content column (column
     2, ``REQ_MSG_EDITORPLACEMENT`` AC-2) — same target as the chord
     diagram.
   * AC-3: An icon button on the ``jarvisMessages`` tree view's title bar
     SHALL invoke the same command — same contribution point already used
     for ``jarvis.openMessageFlow`` (``REQ_FLOW_WEBVIEWPANEL`` AC-1), a
     second button alongside it, not a replacement.
   * AC-4: If the audit log does not exist or fails to parse, the
     panel SHALL show an empty state ("No messages logged yet.")
     rather than an error — same tolerant-empty-state precedent as
     ``REQ_FLOW_DATASOURCE`` AC-1.
   * AC-5: Entries SHALL be listed newest first (reverse-chronological by
     timestamp) — the opposite order from the chord diagram's data source
     (``REQ_FLOW_DATASOURCE``'s ``entries`` array is chronological
     ascending; the log viewer reverses it for display, not by changing
     the underlying data-loading function).
   * AC-6: Each entry SHALL display: sender, recipient (destination),
     date/time formatted from the entry's ISO 8601 timestamp into a
     human-readable form, and the message content, word-wrapped (not
     truncated or scrollable-within-the-entry).
   * AC-7: Auto-refresh SHALL be driven entirely by the webview's own
     scroll position, with no separate toggle control:

     a. While the list's scroll container is at ``scrollTop === 0``, the
        panel SHALL silently prepend new entries as they are archived
        (change notifications and coalescing as in ``REQ_FLOW_WEBVIEWPANEL``
        AC-4) — no jump, no flash, no loss of the user's (top) scroll
        position.
     b. As soon as the user scrolls away from the top (``scrollTop > 0``),
        updates SHALL pause — the currently rendered list SHALL NOT change
        until the user returns to the top.
     c. Scrolling back to ``scrollTop === 0`` manually, or clicking "Jump
        to Top" (AC-8), SHALL reactivate updates AND trigger one immediate
        refresh that includes every entry archived while paused.

   * AC-8: A "Jump to Top" button SHALL be visible only when the scroll
     container is not at the top (``scrollTop > 0``); clicking it SHALL
     scroll the list to the top and satisfy AC-7c.
   * AC-9: No update SHALL be loaded or pushed while the panel is not
     ``visible`` (backgrounded tab) — same resource-conscious precedent as
     ``REQ_FLOW_WEBVIEWPANEL`` AC-4; when it becomes visible again at the top
     of the list, it SHALL refresh once.
   * AC-10: The panel's styling SHALL use VS Code's theme CSS variables
     (``--vscode-editor-background``, ``--vscode-editor-foreground``,
     ``--vscode-font-family``, etc.) for background/foreground/font, the
     same approach already used by the chord-diagram webview
     (``SPEC_FLOW_WEBVIEW``) — no hardcoded colors, so the panel matches
     the user's active VS Code theme automatically, light or dark.
   * AC-11: While the Message Log panel is open, it SHALL subscribe to VS Code
     workspace-folder changes and reload immediately for the newly resolved
     workspace root (``REQ_FLOW_DATASOURCE`` AC-5), even if auto-refresh
     was paused while scrolled down in the previous workspace. When
     the resolved root changes to a different workspace (or to no workspace),
     the list SHALL reset its scroll position to the top and resume
     auto-refresh; when switching between folders that resolve to the
     same main repository root, the panel SHALL refresh without resetting
     scroll state.
   * AC-12: When no accessible workspace is active (including after switching
     to an Agents Window session without a workspace or with an
     untrusted/unreadable folder), the Message Log panel SHALL render its
     clean empty state (AC-4) without throwing or showing an error
     notification.
   * AC-13: The extension SHALL register a ``WebviewPanelSerializer`` for
     ``jarvisMessageLog`` so VS Code restores a previously opened Message Log
     panel automatically when returning to an Agents Window session (or
     reloading a window) whose saved editor working set includes it. A restored
     panel SHALL bind to the same singleton lifecycle (HTML, CSP, scroll-driven
     auto-refresh, archive change notifications, requeue bridge,
     workspace-folder listener, and disposal) and load the currently active
     resolved workspace root; a session without a saved working set starts
     without the panel until opened via command.
   * AC-14: The panel SHALL read the archive through the same asynchronous,
     memory-reusing reading as the diagram (``REQ_FLOW_DATASOURCE`` AC-6 and
     AC-7) and still list every entry; opening it SHALL NOT block the
     Extension Host.
   * AC-15: The webview SHALL tell the extension host when it is ready to
     receive data, and the host SHALL then push the current list at once, so
     the list renders on first open, on restore, and after a webview reload
     without waiting for a later archive change.


.. req:: Message Requeue (Redelivery)
   :id: REQ_FLOW_REQUEUE
   :status: implemented
   :priority: optional
   :implements: US_FLOW_LOGVIEWER
   :links: REQ_FLOW_LOGVIEWER; REQ_MSG_QUEUE; REQ_MSG_AUDITLOG; REQ_ENG_WORKTREEROOT

   **Description:**
   A "Requeue" button on each local log-viewer entry (entries addressed to a
   local Actor rather than another workspace, AC-7) SHALL copy that message back
   into the live message queue (``REQ_MSG_QUEUE``), addressed to its
   original recipient — a redelivery of a past message, not a new send.
   This SHALL NOT create a new entry in the persistent audit log
   (``REQ_MSG_AUDITLOG``), even when audit logging
   (``jarvis.messages.logging``, ``REQ_MSG_LOGSETTING``) is enabled — a
   deliberate, explicit divergence from the normal message-send path (which
   always logs when enabled), since a requeue is a redelivery of an entry
   that is already logged, not a new event to log again.

   **Acceptance Criteria:**

   * AC-1: Clicking "Requeue" on an entry SHALL publish a new message file into
     ``<workspaceRoot>/.jarvis/messages/inbox/`` (``REQ_MSG_QUEUE`` AC-3) with
     the same ``destination`` (recipient), ``text`` (content), and the **same**
     ``timestamp`` as the original entry (preserving the original send time, not
     stamping a new one), leaving ``archive/`` untouched — the redelivered entry
     is otherwise an exact copy of the logged entry.
   * AC-2: The ``sender`` field of the requeued entry SHALL be the
     original entry's ``sender`` verbatim (the redelivered message still
     appears to come from whoever originally sent it, not from "Jarvis" or
     the log viewer itself).
   * AC-3: The requeue write path SHALL NOT invoke the audit-logging side
     effect — packages/flow (a separate extension package with no
     compile-time access to core's internal ``appendMessage()`` function)
     SHALL implement its own minimal, local queue-append function
     (``packages/flow/src/requeueService.ts``) that
     writes only to the queue, mirroring ``QueuedMessage``'s exact
     JSON shape (``REQ_MSG_AUDITLOG`` AC-2) — it SHALL NOT duplicate or
     reimplement any log-writing logic, simply omit it. As a writer in a
     separately versioned package it also follows ``REQ_CFG_STATEMIGRATION``
     (union of the superseded queue path, removal of that file after the write).
   * AC-4: After a requeue, the log viewer SHALL show a brief,
     non-blocking confirmation (e.g. a status message or toast) — no modal
     dialog, no panel reload required.
   * AC-5: If the requeue cannot be written (no workspace open), the requeue
     action SHALL fail open: no unhandled exception, no crash of the panel,
     and the failure SHALL be shown to the user as an error notification. A
     missing ``.jarvis/messages/`` directory is not a failure: it is created.
   * AC-6: Requeuing the same log entry multiple times SHALL be permitted
     and SHALL each independently append a new queue entry —
     no idempotency/deduplication guard, matching the "any number of
     redeliveries" nature of the feature (a user may deliberately want to
     resend the same message more than once).
   * AC-7: **Foreign-workspace destinations:** An archive entry whose
     ``destination`` contains ``:`` (an outgoing cross-workspace message
     addressed to another workspace, ``REQ_ACTOR_ADDRESS`` AC-10) SHALL NOT be
     requeued into the local ``inbox/``. The Message Log Viewer SHALL omit the
     Requeue button on such entries, and the requeue service
     (``requeueToInbox``) SHALL reject any entry whose ``destination`` contains
     ``:`` without writing to ``inbox/`` or modifying ``archive/``.
   * AC-8: ``<workspaceRoot>`` for ``inbox/`` SHALL be resolved through
     ``JarvisCoreApi.resolveWorkspaceRoot()`` (``REQ_ENG_WORKTREEROOT``,
     falling back to the first VS Code workspace folder when the additive
     member is absent), so messages requeued from a linked Git worktree
     session are written into the main repository's ``.jarvis/messages/inbox/``.
