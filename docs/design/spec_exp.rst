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


.. spec:: Tree View Manual Refresh Buttons and Invariant Guard
   :id: SPEC_EXP_TREEREFRESH
   :status: implemented
   :details: REQ_EXP_TREEREFRESH
   :links: SPEC_EXP_COLLAPSEALL; SPEC_ACTOR_TREE; SPEC_AUT_HEARTBEATPROVIDER; SPEC_PIM_CATVIEW; SPEC_MSG_REMINDERSVIEW

   **Description:**
   Mirrors ``SPEC_EXP_COLLAPSEALL`` as the single cross-package convention for
   manual refresh buttons in Jarvis tree views.

   .. list-table::
      :header-rows: 1
      :widths: 20 26 24 30

      * - View ID
        - Refresh command
        - Package
        - Status / note
      * - ``jarvisActors``
        - ``jarvis.rescan``
        - ``packages/core``
        - ``view/title`` ``navigation@2`` (present)
      * - ``jarvisHeartbeat``
        - ``jarvis.refreshHeartbeat``
        - ``packages/core``
        - ``view/title`` ``navigation@1`` (present)
      * - ``jarvisCategories``
        - ``jarvis.refreshCategories``
        - ``packages/pim``
        - Add ``view/title`` entry (``when: "view == jarvisCategories"``, ``group: "navigation"``)
      * - ``jarvisTasks``
        - ``jarvis.refreshTasks``
        - ``packages/pim``
        - Add ``view/title`` entry (``when: "view == jarvisTasks"``, ``group: "navigation"``); view itself is not declared yet (K128)
      * - ``jarvisReminders``
        - *(none)*
        - ``packages/core``
        - Live-updated via ``AhpAutomationsPort.onChanged``; no manual refresh command required

   **Invariant test** (``src/tests/refresh-command-menu-invariant.test.ts``):
   Reads every package manifest (``package.json`` and ``packages/*/package.json``)
   and asserts that every contributed command whose name matches ``/\.refresh/i``
   (or ``refresh*``) and has a ``commandPalette`` entry with ``when === "false"``
   also appears in ``contributes.menus["view/title"]`` or
   ``contributes.menus["editor/title"]`` of the same manifest.

   **Acceptance Criteria:**

   * AC-1: ``packages/pim/package.json`` declares ``view/title`` entries for
     ``jarvis.refreshCategories`` (``view == jarvisCategories``) and
     ``jarvis.refreshTasks`` (``view == jarvisTasks``), both in group
     ``navigation``.
   * AC-2: The invariant test scans all workspace manifests and fails if any
     hidden ``refresh*`` command lacks a ``view/title`` or ``editor/title``
     menu entry.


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


.. spec:: Next Trigger Time Label Helper
   :id: SPEC_UI_NEXTTRIGGER
   :status: implemented
   :details: REQ_AUT_HEARTBEATVIEW; REQ_MSG_REMINDERS_VIEW
   :links: SPEC_AUT_HEARTBEATPROVIDER; SPEC_MSG_REMINDERSVIEW

   **Description:**
   ``packages/core/src/apps/session/nextTriggerLabel.ts`` exports two pure
   functions that both tree providers share, so that they format a time in one way.
   Only the label and tooltip change; scheduling, ``contextValue``, icons, commands
   and descriptions other than the heartbeat next-run part stay as they are. The
   Actor ``Automations`` node of ``ActorTreeProvider`` is not changed.

   .. code-block:: typescript

      // '' when iso is missing or not a valid date
      export function nextTriggerPrefix(iso: string | undefined, now?: Date): string;
      // full local timestamp with seconds and UTC offset, for tooltips; iso itself when invalid
      export function formatFullTimestamp(iso: string): string;

   **Rules:**

   * ``nextTriggerPrefix`` compares the local calendar day of ``iso`` with that of
     ``now`` (default ``new Date()``). Same day: ``HH:MM`` (``toLocaleTimeString``
     with 2-digit hour and minute); otherwise ``<weekday short> <day numeric>
     <month short> HH:MM`` (``toLocaleDateString`` with those options plus the time).
     It returns the prefix followed by the separator "space, U+00B7, space", or ``''`` when
     ``iso`` is empty, undefined or not a finite date.
   * A past time of the same day is shown as such (``HH:MM``); a past time of an
     earlier day carries the date. No "overdue" word is added to the label.
   * ``formatFullTimestamp`` prints ``YYYY-MM-DD HH:MM:SS`` in local time and the
     offset as ``UTC+HH:MM`` (``UTC+00:00`` for UTC).

   **Heartbeat** (``heartbeatTreeProvider.ts``): label = ``prefix + heartbeatName(entry)``
   where ``prefix = nextTriggerPrefix(entry.nextRunAt ?? entry.runAt)`` while the entry
   is enabled, and ``''`` while paused. The description keeps ``<actor> · <schedule>``
   and ``⏸ paused``, and drops the trailing next-run time (it moved to the label).
   Tooltip: ``<name>``, ``Actor: <actor>``, ``Schedule: <cron or interval>``,
   ``Next run: <formatFullTimestamp>`` or ``Paused``.

   **Reminder** (``remindersTreeProvider.ts``): label =
   ``nextTriggerPrefix(deliverAt) + truncate(text, 60) + ' — ' + session``; the
   description stays the countdown. Tooltip: full text, ``Actor: <session>``,
   ``Delivery: <formatFullTimestamp>``.

   **Acceptance Criteria:**

   * AC-1: For a time at 09:05 of the same local day ``nextTriggerPrefix`` returns
     ``09:05`` and the separator (locale time format); for a time on another day it returns the short
     weekday, day, short month and time before the separator.
   * AC-2: ``nextTriggerPrefix(undefined)``, ``('')`` and ``('not a date')`` return
     ``''`` and the labels then equal the former labels.
   * AC-3: Around local midnight (23:59 today and 00:01 tomorrow) the prefix changes
     from time-only to dated.
   * AC-4: A paused Heartbeat has no prefix and its description ends in
     ``⏸ paused``; an active one has the prefix and a description without a time.
   * AC-5: A reminder text of 100 characters is truncated to 60 (57 plus ``...``)
     before the prefix is added; the tooltip holds the full text.
   * AC-6: ``formatFullTimestamp`` shows seconds and the UTC offset; an invalid
     input is returned unchanged.

