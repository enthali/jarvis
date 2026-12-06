Explorer Requirements
=====================

.. req:: Activity Bar Registration
   :id: REQ_EXP_ACTIVITYBAR
   :status: implemented
   :priority: mandatory
   :links: US_EXP_SIDEBAR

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
   :links: US_EXP_SIDEBAR; US_MSG_TREE; US_AUT_HEARTBEATTREE; REQ_ACTOR_TREE; REQ_CFG_TOGGLES

   **Description:**
   The extension SHALL provide tree views inside the Jarvis sidebar: the
   ACTORS view (``REQ_ACTOR_TREE``), "Messages", "Reminders", "Heartbeat",
   "Resources" (``REQ_RES_VIEW``), and "Categories". The Messages view displays
   message destinations and queued messages per ``REQ_MSG_EXPLORER``. The
   Categories view displays Outlook categories (see ``REQ_PIM_CATVIEW``).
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


.. req:: Background Cache with Reactive Tree Update
   :id: REQ_EXP_REACTIVECACHE
   :status: implemented
   :priority: mandatory
   :links: US_EXP_SIDEBAR; REQ_CFG_SCANINTERVAL; REQ_ACTOR_MAIL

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


.. req:: Open heartbeat.yaml at Job Line
   :id: REQ_EXP_HEARTBEAT_OPENFILE
   :status: implemented
   :priority: optional
   :links: US_AUT_HEARTBEATTREE; REQ_CFG_FIXEDPATHS

   **Description:**
   Clicking a Heartbeat Job node in the Heartbeat tree view SHALL open
   ``heartbeat.yaml`` in the VS Code editor and reveal the line where that
   job's definition begins.

   **Acceptance Criteria:**

   * AC-1: The command is triggered by clicking the job node (``TreeItem.command``)
   * AC-2: The file opened is the fixed heartbeat file ``.jarvis/heartbeat.yaml``,
     obtained from the central path resolver (``REQ_CFG_FIXEDPATHS``,
     ``REQ_CFG_PATHSINGLESOURCE``)
   * AC-3: The revealed line is the first line in the file that contains the job
     name (case-sensitive match against ``name:`` YAML key)
   * AC-4: If the job name is not found in the file, the file opens at line 0
     (start of file, fail-open)
   * AC-5: The file is opened read-write (standard editor, no custom editor)
   * AC-6: If no workspace is open or the file cannot be opened, the command
     shows a warning notification and returns without opening a file


.. req:: Open Messages File at Message Position
   :id: REQ_EXP_MESSAGE_OPENFILE
   :status: implemented
   :priority: optional
   :links: US_MSG_TREE; REQ_CFG_FIXEDPATHS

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


.. req:: Open Reminders File at Reminder Position
   :id: REQ_EXP_REMINDER_OPENFILE
   :status: implemented
   :priority: optional
   :links: US_MSG_REMINDERS; REQ_CFG_PATHSINGLESOURCE

   **Description:**
   Clicking a reminder node in the "Reminders" sidebar view SHALL open
   ``reminders.yaml`` in the VS Code editor and reveal the line of that
   reminder entry.

   **Acceptance Criteria:**

   * AC-1: The command is triggered by clicking the reminder node
     (``TreeItem.command``)
   * AC-2: The file opened SHALL be the one reminders are persisted to
     (``REQ_MSG_REMINDERS_PERSIST``), obtained from the central path resolver
     (``REQ_CFG_PATHSINGLESOURCE``), not derived from the message queue path:
     a derived path opens a different file from the one the store writes as
     soon as the two locations differ, and ``REQ_CFG_MSGDIR`` moves the queue
     into ``.jarvis/messages/`` while ``reminders.yaml`` stays in ``.jarvis/``.
   * AC-3: The revealed line contains the matching ``id: <uuid>`` entry of
     the clicked reminder
   * AC-4: If the matching id cannot be found, the file opens at line 0
     (fail-open)
   * AC-5: The file is opened read-write (standard editor, no custom editor)
   * AC-6: If ``reminders.yaml`` is missing (or no workspace is open), or the
     file cannot be opened, the command shows a warning notification and
     returns without opening a file
