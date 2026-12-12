Outlook Requirements
====================

.. req:: Outlook Category Provider (COM Bridge)
   :id: REQ_OLK_COMBRIDGE
   :status: implemented
   :priority: mandatory
   :links: US_PIM_CATEGORIES; REQ_PIM_PROVIDER

   **Description:**
   The extension SHALL provide an ``OutlookCategoryProvider`` that reads and
   writes Outlook categories via COM automation on Windows using PowerShell.

   **Acceptance Criteria:**

   * AC-1: The provider SHALL implement the ``ICategoryProvider`` interface
     with ``source: "outlook"``
   * AC-2: COM calls SHALL be made via ``child_process.execFile`` executing
     PowerShell scripts — no native Node.js COM binding
   * AC-3: The provider SHALL be stateless — it only performs COM calls and
     does not cache results
   * AC-4: The provider SHALL only function on Windows with Outlook Classic
     installed; on other platforms, calls SHALL return empty results or reject
     gracefully
   * AC-5: A colour heuristic SHALL assign category colours: names containing
     "project" (case-insensitive) → ``olCategoryColorBlue`` (8), names
     containing "event" (case-insensitive) → ``olCategoryColorPink`` (10),
     otherwise ``olCategoryColorNone`` (0)
   * AC-6: ``renameCategory`` SHALL delete the old category and create a new
     one with the new name, preserving the original colour value
   * AC-7: ``getCategories`` SHALL populate the ``id`` field of each
     ``Category`` with the Outlook ``CategoryID`` from the COM object


.. req:: Outlook Master Toggle
   :id: REQ_OLK_ENABLE
   :status: implemented
   :priority: mandatory
   :links: US_PIM_CATEGORIES; US_PIM_TASKS; US_PIM_PROVIDER_API; REQ_PIM_API; REQ_CFG_GROUPS; REQ_ACTOR_MAIL

   **Description:**
   The ``enthali.jarvis-pim-outlook-com`` extension SHALL provide a boolean
   setting ``jarvis.outlook.enabled`` in its ``"Connection"`` settings group
   (under the ``"Jarvis PIM — Outlook COM"`` extension entry) that controls
   whether the Outlook COM category, task, and actor-mail providers are
   registered with ``JarvisPimApi`` (``REQ_PIM_API``).

   **Acceptance Criteria:**

   * AC-1: ``jarvis.outlook.enabled`` SHALL be a boolean setting with default
     ``false``, declared in ``packages/pim-outlook-com/package.json`` under
     the ``"Connection"`` settings group, with a description stating that it
     enables Outlook Classic COM integration and also enables Actor mail
     indicators
   * AC-2: When ``false``, no COM calls SHALL be made, no Outlook providers
     SHALL be registered with ``JarvisPimApi``, and no Outlook Actor mail
     indicator SHALL be read or shown
   * AC-3: Changing ``jarvis.outlook.enabled`` SHALL take effect immediately
     without requiring a window reload by dynamically registering or disposing
     the Outlook providers through ``JarvisPimApi`` (``REQ_PIM_API`` AC-2)


.. req:: Outlook Task Provider (COM Bridge)
   :id: REQ_OLK_TASKPROVIDER
   :status: implemented
   :priority: mandatory
   :links: US_PIM_TASKS; REQ_PIM_TASKPROVIDER

   **Description:**
   The extension SHALL provide an ``OutlookTaskProvider`` that reads and writes
   Outlook Tasks via COM automation on Windows using PowerShell, implementing
   the ``ITaskProvider`` interface.

   **Acceptance Criteria:**

   * AC-1: The provider SHALL implement ``ITaskProvider`` with
     ``source: "outlook"``
   * AC-2: COM calls SHALL be made via ``child_process.execFile`` executing
     PowerShell scripts — no native Node.js COM binding
   * AC-3: The provider SHALL be stateless — it only performs COM calls and
     does not cache results
   * AC-4: The provider SHALL only function on Windows with Outlook Classic
     installed; on other platforms, calls SHALL return empty results or reject
     gracefully
   * AC-5: Setting ``isComplete: true`` on a task SHALL delegate to native
     Outlook completion, which sets ``DateCompleted`` automatically; the
     provider SHALL never accept direct writes to ``completedDate``
   * AC-6: The provider SHALL map Outlook task fields to the ``Task`` model:
     ``EntryID`` → ``id``, ``Subject`` → ``subject``, ``DueDate`` → ``dueDate``
     (ISO string or undefined), ``Status`` → ``status`` (mapped enum),
     ``Importance`` → ``priority`` (mapped enum), ``Complete`` → ``isComplete``,
     ``DateCompleted`` → ``completedDate``, ``Body`` → ``body`` (loaded only
     when requested), ``Categories`` → ``categories`` (split on comma)


.. req:: Tasks Feature Sub-Toggle
   :id: REQ_OLK_TASKENABLE
   :status: implemented
   :priority: mandatory
   :links: US_PIM_TASKS; US_PIM_PROVIDER_API; REQ_PIM_API; REQ_OLK_ENABLE; REQ_CFG_GROUPS

   **Description:**
   The ``enthali.jarvis-pim-outlook-com`` extension SHALL provide a boolean
   setting ``jarvis.outlook.tasks.enabled`` that controls whether the Outlook
   task provider is registered with ``JarvisPimApi``, independent of the
   category provider.

   **Acceptance Criteria:**

   * AC-1: ``jarvis.outlook.tasks.enabled`` SHALL be a boolean setting with
     default ``true``, declared in ``packages/pim-outlook-com/package.json``
     under the ``"Features"`` settings group
   * AC-2: The Outlook task provider SHALL be registered with ``JarvisPimApi``
     only when BOTH ``jarvis.outlook.enabled === true`` AND
     ``jarvis.outlook.tasks.enabled === true``
   * AC-3: When either toggle is ``false``, no task COM calls SHALL be made and
     no Outlook task provider SHALL be registered
   * AC-4: Changing ``jarvis.outlook.tasks.enabled`` SHALL take effect
     immediately without requiring a window reload by dynamically registering
     or disposing the Outlook task provider through ``JarvisPimApi``


.. req:: Categories Feature Sub-Toggle
   :id: REQ_OLK_CATENABLE
   :status: implemented
   :priority: mandatory
   :links: US_PIM_CATVIEW; US_PIM_PROVIDER_API; REQ_PIM_API; REQ_OLK_ENABLE; REQ_CFG_GROUPS

   **Description:**
   The ``enthali.jarvis-pim-outlook-com`` extension SHALL provide a boolean
   setting ``jarvis.outlook.categories.enabled`` that controls whether the
   Outlook category provider is registered with ``JarvisPimApi`` (which in turn
   drives ``jarvis.pim.hasCategoryProviders`` and Categories view visibility in
   ``REQ_PIM_CATVIEW``). It replaces the legacy setting
   ``jarvis.pim.showCategories``, which SHALL no longer exist.

   **Acceptance Criteria:**

   * AC-1: ``jarvis.outlook.categories.enabled`` SHALL be a boolean setting with
     default ``false``, declared in ``packages/pim-outlook-com/package.json``
     under the ``"Features"`` settings group
   * AC-2: The Outlook category provider SHALL be registered with
     ``JarvisPimApi`` only when BOTH ``jarvis.outlook.enabled === true`` AND
     ``jarvis.outlook.categories.enabled === true``
   * AC-3: When either toggle is ``false``, no category COM calls SHALL be made
     and no Outlook category provider SHALL be registered (so the Categories
     view is not shown unless another category provider is registered)
   * AC-4: Changing ``jarvis.outlook.categories.enabled`` SHALL take effect
     immediately without requiring a window reload by dynamically registering
     or disposing the Outlook category provider through ``JarvisPimApi``
   * AC-5: The setting ``jarvis.pim.showCategories`` SHALL NOT be declared in
     any manifest; no automatic migration of a previous value SHALL take place
