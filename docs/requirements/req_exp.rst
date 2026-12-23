Explorer Requirements
=====================

.. req:: Activity Bar Registration
   :id: REQ_EXP_ACTIVITYBAR
   :status: implemented
   :priority: mandatory
   :implements: US_EXP_SIDEBAR

   **Description:**
   The extension SHALL register a view container in the VS Code Activity Bar
   with a unique icon and the label "Jarvis".

   **Acceptance Criteria:**

   * AC-1: A dedicated icon is visible in the Activity Bar when the extension is installed
   * AC-2: The tooltip shows "Jarvis"


.. req:: Sidebar Tree Views
   :id: REQ_EXP_TREEVIEW
   :status: implemented
   :priority: mandatory
   :implements: US_EXP_SIDEBAR; US_MSG_TREE; US_AUT_HEARTBEATTREE
   :links: REQ_ACTOR_TREE; REQ_CFG_TOGGLES

   **Description:**
   The extension SHALL provide tree views inside the Jarvis sidebar: the
   ACTORS view (``REQ_ACTOR_TREE``), "Messages", "Reminders", "Heartbeat",
   "Resources" (``REQ_RES_VIEW``), and "Categories". The Messages view displays
   message destinations and queued messages per ``REQ_MSG_EXPLORER``. The
   Categories view displays categories from registered PIM providers (see
   ``REQ_PIM_CATVIEW``).
   Visibility of Messages and Heartbeat follows their feature toggles
   (``REQ_CFG_TOGGLES``).

   **Acceptance Criteria:**

   * AC-1: The sidebar contains the ACTORS view (``REQ_ACTOR_TREE``).
   * AC-2: The sidebar contains a "Messages" tree view.
   * AC-3: Root-level visibility, pending-messages filtering, and empty-state
     entries of the Messages tree view SHALL follow ``REQ_MSG_EXPLORER``
     (``nothing to deliver`` when the filter is off and neither Actors nor
     queued messages exist; ``No pending messages (filter active)`` when the
     filter is on and no messages are waiting).
   * AC-4: The sidebar contains a "Heartbeat" tree view.
   * AC-5: The sidebar contains a "Categories" tree view (visible when
     categories are enabled — see ``REQ_PIM_CATVIEW`` for visibility rules).
   * AC-6: The Messages, Reminders, Heartbeat, and Resources tree views SHALL
     show VS Code's native "Collapse All" title-bar button
     (``showCollapseAll: true`` on ``createTreeView()``); for the ACTORS view
     see ``REQ_ACTOR_TREE`` AC-9. This is UI convenience only — no change to
     tree content, node structure, or click behavior.
   * AC-7: The sidebar contains a "Resources" tree view (``REQ_RES_VIEW``).


.. req:: Manual Refresh Button Rule for Tree Views
   :id: REQ_EXP_TREEREFRESH
   :status: implemented
   :priority: required
   :implements: US_EXP_SIDEBAR
   :links: REQ_EXP_TREEVIEW

   **Description:**
   Every Jarvis sidebar tree view that exposes a manual refresh command SHALL
   bind that command to a ``$(refresh)`` button in the view's title bar
   (``contributes.menus.view/title``), so a hidden ``refresh*`` command can
   never be declared without a visible trigger.

   **Acceptance Criteria:**

   * AC-1: Every Jarvis tree view that provides a manual refresh command
     (currently ``ACTORS``, ``HEARTBEAT``, and ``CATEGORIES``, plus ``TASKS``
     when its view is declared) SHALL expose a ``view/title`` menu entry with
     icon ``$(refresh)`` in the ``navigation`` group bound to its own view ID.
   * AC-2: Every ``refresh*`` command across all packages that is hidden from
     the Command Palette (``commandPalette`` ``when: "false"``) SHALL appear in
     at least one ``view/title`` or ``editor/title`` menu entry in the same
     package manifest.
   * AC-3: A tree view whose state updates solely from a live event stream
     (such as ``REMINDERS`` via ``AhpAutomationsPort.onChanged``) SHALL NOT be
     required to declare a manual refresh command; if it later adds one, AC-1
     and AC-2 apply.


.. req:: Background Cache with Reactive Tree Update
   :id: REQ_EXP_REACTIVECACHE
   :status: implemented
   :priority: mandatory
   :implements: US_EXP_SIDEBAR
   :links: REQ_CFG_SCANINTERVAL; REQ_ACTOR_MAIL

   **Description:**
   A background scanner SHALL maintain an in-memory cache and update the tree view
   reactively via `onDidChangeTreeData`. The scanner runs in the background
   regardless of view visibility, because its cache is also the Actor list
   against which message, heartbeat and reminder destinations are validated.

   **Acceptance Criteria:**

   * AC-1: The UI thread never performs file I/O — all reads happen in the background scanner
   * AC-3: The scanner runs at the interval defined by `jarvis.scanInterval`
   * AC-4: After each scan, the result is compared to the current cache — `onDidChangeTreeData`
     is fired only if the cache actually changed, or, for an Actor indicator, only if one is set
     or removed (``REQ_ENG_ACTORINDICATOR``, ``REQ_ACTOR_MAIL`` AC-5). The mail state is not part
     of the cache.
   * AC-5: On first scan the cache is empty and the tree shows nothing; after the first scan
     completes the cache is populated and the event is fired
   * AC-6: The scanner SHALL expose a public method to trigger an immediate rescan
     outside the timer cycle
   * AC-7: The change comparison SHALL include Actor data (name, summary, agent),
     not only tree structure — editing a YAML field without adding or removing
     folders SHALL trigger a cache update


.. req:: Open Actor Chat on Heartbeat Click
   :id: REQ_EXP_HEARTBEAT_OPENFILE
   :status: implemented
   :priority: optional
   :implements: US_AUT_HEARTBEATTREE
   :links: REQ_COM_AUTOMATIONS

   **Description:**
   Clicking a Heartbeat node in the Heartbeat sidebar view (or under an Actor's
   ``Automations`` node) SHALL open or focus the target Actor's chat
   (``jarvis.openMessageActorChat``). Legacy ``heartbeat.yaml`` file navigation
   is retired.

   **Acceptance Criteria:**

   * AC-1: The action is triggered by clicking the Heartbeat node
     (``TreeItem.command``) and focuses the target Actor's chat without
     modifying the automation or the tree.


.. req:: Open Messages File at Message Position
   :id: REQ_EXP_MESSAGE_OPENFILE
   :status: implemented
   :priority: optional
   :implements: US_MSG_TREE
   :links: REQ_CFG_FIXEDPATHS

   **Description:**
   Clicking a Message leaf node in the Messages tree view SHALL open that
   message's JSON file under ``<workspaceRoot>/.jarvis/messages/inbox/`` in the
   VS Code editor.

   **Acceptance Criteria:**

   * AC-1: The command is triggered by clicking the message node (``TreeItem.command``)
   * AC-2: The file opened is ``<messagesDir>/inbox/<id>``, where
     ``<messagesDir>`` is obtained from the central path resolver
     (``REQ_CFG_FIXEDPATHS``, ``REQ_CFG_PATHSINGLESOURCE``) and ``<id>`` is the
     message file identifier (``REQ_MSG_QUEUE`` AC-2)
   * AC-3: The file is opened read-write (standard editor, no custom editor)
   * AC-4: If no workspace is open or the file cannot be opened (e.g. already
     received and moved to ``archive/``), the command shows a warning
     notification and returns without opening a file


.. req:: Open Actor Chat on Reminder Click
   :id: REQ_EXP_REMINDER_OPENFILE
   :status: implemented
   :priority: optional
   :implements: US_MSG_REMINDERS
   :links: REQ_COM_AUTOMATIONS

   **Description:**
   Clicking a reminder node in the "Reminders" sidebar view (or under an
   Actor's ``Automations`` node) SHALL open or focus the target Actor's chat
   (``jarvis.openMessageActorChat``). Legacy ``reminders.yaml`` file navigation
   is retired.

   **Acceptance Criteria:**

   * AC-1: The action is triggered by clicking the reminder node
     (``TreeItem.command``) and focuses the target Actor's chat without
     modifying the reminder or the tree.
