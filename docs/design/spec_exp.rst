Explorer Design Specifications
===============================

.. spec:: Extension Manifest & Activation
   :id: SPEC_EXP_EXTENSION
   :status: implemented
   :details: REQ_EXP_ACTIVITYBAR; REQ_EXP_TREEVIEW; REQ_CFG_FOLDERPATHS; REQ_CFG_TOGGLES
   :links: SPEC_ACTOR_TREE; SPEC_ACTOR_SCANNER

   **Description:**
   The core extension contributes the Jarvis activity-bar container and its
   views, and wires them at activation.

   **Manifest (``packages/core/package.json``):**

   * ``activationEvents``: ``onStartupFinished``, ``onView:jarvisActors``,
     ``onView:jarvisMessages``, ``onView:jarvisReminders``,
     ``onView:jarvisHeartbeat``, ``onView:jarvisResources``.
   * ``contributes.viewsContainers.activitybar``: ``jarvis-explorer``, title
     ``Jarvis``, icon ``resources/jarvis.svg``.
   * ``contributes.views.jarvis-explorer`` (in this order):

     .. code-block:: json

        [
          { "id": "jarvisActors",    "name": "Actors" },
          { "id": "jarvisMessages",  "name": "Messages",
            "when": "config.jarvis.messages.enabled == true" },
          { "id": "jarvisReminders", "name": "Reminders",
            "when": "config.jarvis.messages.enabled == true && config.jarvis.reminders.enabled == true" },
          { "id": "jarvisHeartbeat", "name": "Heartbeat",
            "when": "config.jarvis.heartbeat.enabled == true" },
          { "id": "jarvisResources", "name": "Resources",
            "when": "config.jarvis.resources.enabled == true" }
        ]

     The PIM add-on contributes ``jarvisCategories`` to the same container
     (``SPEC_PIM_CATVIEW``). The ACTORS view has no ``when`` clause and no
     feature toggle (``REQ_CFG_TOGGLES``).

   **Activation:** the boot order is specified once, in
   ``SPEC_DEV_ACTIVATION``.

   **Acceptance Criteria:**

   * AC-1: The five core views and their ``when`` clauses are exactly those
     above; no ``jarvisEntities``, ``jarvisProjects``, ``jarvisEvents`` or
     ``jarvisSessions`` view is contributed.
   * AC-2: No setting is written at activation.


.. spec:: Collapse All Title-Bar Button (All Tree Views)
   :id: SPEC_EXP_COLLAPSEALL
   :status: approved
   :details: REQ_EXP_TREEVIEW
   :links: SPEC_ACTOR_TREE

   **Description:**
   Every ``vscode.window.createTreeView()`` call passes
   ``showCollapseAll: true``, which adds VS Code's native Collapse All button
   to the view title bar. It needs no command or ``package.json`` entry.

   .. list-table::
      :header-rows: 1
      :widths: 30 40 30

      * - View ID
        - File
        - Package
      * - ``jarvisActors``
        - ``extension.ts``
        - ``packages/core``
      * - ``jarvisMessages``
        - ``extension.ts``
        - ``packages/core``
      * - ``jarvisReminders``
        - ``extension.ts``
        - ``packages/core``
      * - ``jarvisHeartbeat``
        - ``apps/session/heartbeat.ts``
        - ``packages/core``

   **Acceptance Criteria:**

   * AC-1: All four call sites pass ``showCollapseAll: true``.
   * AC-2: A tree view added later also sets ``showCollapseAll: true``.


.. spec:: Open Actor Chat on Heartbeat Click
   :id: SPEC_EXP_HEARTBEAT_OPENFILE
   :status: implemented
   :details: REQ_EXP_HEARTBEAT_OPENFILE
   :links: SPEC_EXP_EXTENSION; SPEC_COM_AUTOMATIONS

   **Description:**
   ``HeartbeatJobNode`` in ``HeartbeatTreeProvider`` (and heartbeat items in
   ``ActorTreeProvider``) set ``item.command`` to ``jarvis.openMessageActorChat``
   with ``[{ destination: entry.actor }]`` so clicking a Heartbeat focuses the
   target Actor's chat. The legacy ``jarvis.openHeartbeatJob`` command is
   retired.


.. spec:: Open Message File Command
   :id: SPEC_EXP_MESSAGE_OPENFILE
   :status: implemented
   :details: REQ_EXP_MESSAGE_OPENFILE
   :links: SPEC_EXP_EXTENSION; SPEC_CFG_PATHRESOLVER; SPEC_MSG_QUEUESTORE

   **Description:**
   Register ``jarvis.openMessageFile`` in ``extension.ts``. Set as
   ``TreeItem.command`` on every ``MessageLeafNode`` in ``MessageTreeProvider``.
   Opens the individual message file ``<messagesDir>/inbox/<node.id>`` directly
   in the standard editor. The messages directory comes from
   ``resolveMessagesPath()`` (``SPEC_CFG_PATHRESOLVER``).

   **Handler:**

   .. code-block:: typescript

      vscode.commands.registerCommand(
        'jarvis.openMessageFile',
        async (node: MessageLeafNode) => {
          const messagesDir = resolveMessagesPath();
          if (!messagesDir) {
            vscode.window.showWarningMessage('Jarvis: No workspace open (cannot resolve messages path).');
            return;
          }
          const filePath = path.join(messagesDir, 'inbox', node.id);
          try {
            const doc = await vscode.workspace.openTextDocument(vscode.Uri.file(filePath));
            await vscode.window.showTextDocument(doc);
          } catch {
            vscode.window.showWarningMessage(`Jarvis: Cannot open message file: ${filePath}`);
          }
        }
      );

   **MessageTreeProvider change:**

   In ``getTreeItem``, for ``MessageLeafNode``, set ``item.command``:

   .. code-block:: typescript

      item.command = {
        command: 'jarvis.openMessageFile',
        title: 'Open in messages file',
        arguments: [element]
      };

   **Registration in package.json:**

   * ``contributes.commands``:

     .. code-block:: json

        {
          "command": "jarvis.openMessageFile",
          "title": "Jarvis: Open Message File"
        }

   * ``contributes.menus.commandPalette``: hide from Command Palette:

     .. code-block:: json

        { "command": "jarvis.openMessageFile", "when": "false" }

   **Design notes:**

   * ``TreeItem.command`` fires on single-click — no inline button needed
   * The ``"text":`` line heuristic works because the messages JSON format
     places exactly one ``"text":`` field per message object (see ``messageQueue.ts``)
   * ``node.index`` is the 0-based queue position, set by ``MessageTreeProvider``
     during ``getChildren``
   * Falls back to ``lineIndex = 0`` if the index exceeds the number of ``"text":``
     lines found (fail-open)
   * Disposable pushed to ``context.subscriptions``


.. spec:: Open Actor Chat on Reminder Click
   :id: SPEC_EXP_REMINDER_OPENFILE
   :status: implemented
   :details: REQ_EXP_REMINDER_OPENFILE
   :links: SPEC_MSG_REMINDERSVIEW; SPEC_COM_AUTOMATIONS

   **Description:**
   ``ReminderNode`` in ``RemindersTreeProvider`` (and reminder items in
   ``ActorTreeProvider``) set ``item.command`` to ``jarvis.openMessageActorChat``
   with ``[{ destination: entry.actor }]`` so clicking a reminder focuses the
   target Actor's chat. The legacy ``jarvis.openReminderFile`` command is
   retired.
