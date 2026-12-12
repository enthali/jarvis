Outlook Design Specifications
=============================

.. spec:: OutlookCategoryProvider (COM Bridge)
   :id: SPEC_OLK_COMBRIDGE
   :status: implemented
   :links: REQ_OLK_COMBRIDGE; SPEC_PIM_IFACE

   **Description:**
   File ``packages/pim-outlook-com/src/OutlookCategoryProvider.ts`` implements
   ``ICategoryProvider`` using PowerShell COM automation.

   **COM execution pattern:**

   All COM calls use
   ``child_process.execFile('powershell', ['-NoProfile', '-Command', script])``
   with a timeout of 10 000 ms. The provider holds a reference to the shared
   ``LogOutputChannel`` for error reporting.

   **getCategories() PowerShell script:**

   .. code-block:: powershell

      $ol = New-Object -ComObject Outlook.Application
      $ns = $ol.GetNamespace('MAPI')
      $cats = $ns.Categories
      $result = @()
      foreach ($c in $cats) {
          $result += [PSCustomObject]@{
              Id    = $c.CategoryID
              Name  = $c.Name
              Color = [int]$c.Color
          }
      }
      $result | ConvertTo-Json -Compress

   Output is parsed as ``JSON.parse()``; each entry gets ``source: "outlook"``
   and ``id`` (set to the COM ``CategoryID``) appended. An empty ``$result``
   (no categories) produces ``null`` from ``ConvertTo-Json`` — the parser
   treats ``null`` as ``[]``.

   **setCategory() PowerShell script:**

   .. code-block:: powershell

      $ol = New-Object -ComObject Outlook.Application
      $ns = $ol.GetNamespace('MAPI')
      $existing = $ns.Categories | Where-Object { $_.Name -eq '{{name}}' }
      if ($existing) {
          $existing.Color = {{color}}
      } else {
          $ns.Categories.Add('{{name}}', {{color}})
      }

   Template placeholders ``{{name}}`` and ``{{color}}`` are replaced before
   execution. The ``name`` parameter is sanitized by escaping single quotes
   (``'`` → ``''``) to prevent PowerShell injection.

   **deleteCategory() PowerShell script:**

   The ``nameOrId`` parameter is either a ``CategoryID`` (when ``id`` was
   provided by the caller) or a category name (fallback). The script tries
   ``CategoryID`` match first, then falls back to name.

   .. code-block:: powershell

      $ol = New-Object -ComObject Outlook.Application
      $ns = $ol.GetNamespace('MAPI')
      $cat = $ns.Categories | Where-Object {
          $_.CategoryID -eq '{{nameOrId}}' -or $_.Name -eq '{{nameOrId}}'
      } | Select-Object -First 1
      if ($cat) { $ns.Categories.Remove($cat.CategoryID) }

   **renameCategory() PowerShell script:**

   The ``oldNameOrId`` parameter is either a ``CategoryID`` (when ``id`` was
   provided by the caller) or a category name (fallback).

   .. code-block:: powershell

      $ol = New-Object -ComObject Outlook.Application
      $ns = $ol.GetNamespace('MAPI')
      $cat = $ns.Categories | Where-Object {
          $_.CategoryID -eq '{{oldNameOrId}}' -or $_.Name -eq '{{oldNameOrId}}'
      } | Select-Object -First 1
      if ($cat) {
          $color = [int]$cat.Color
          $ns.Categories.Remove($cat.CategoryID)
          $ns.Categories.Add('{{newName}}', $color)
      }

   The implementation deletes the old category and re-creates it with the new
   name, preserving the original colour value. Both ``{{oldNameOrId}}`` and
   ``{{newName}}`` are sanitized by escaping single quotes (``'`` → ``''``).

   **Colour heuristic** (applied during ``setCategory`` when ``color`` is 0):

   .. code-block:: typescript

      function resolveColor(name: string, requestedColor: number): number {
          if (requestedColor !== 0) return requestedColor;
          const lower = name.toLowerCase();
          if (lower.includes('project')) return 8;   // olCategoryColorBlue
          if (lower.includes('event'))   return 10;  // olCategoryColorPink
          return 0;                                   // olCategoryColorNone
      }

   **Error handling:**

   * Non-zero exit code → log error via ``log.error('[Outlook] ...')``, reject
     Promise
   * Timeout (10 s) → log timeout error, reject Promise
   * Non-Windows platform (``process.platform !== 'win32'``) →
     ``getCategories()`` returns ``[]``; ``setCategory()`` / ``deleteCategory()``
     reject with ``"Windows + Outlook Classic required"``


.. spec:: Outlook Settings and Dynamic Provider Registration
   :id: SPEC_OLK_SETTINGS
   :status: implemented
   :links: REQ_OLK_ENABLE; REQ_CFG_GROUPS; SPEC_PIM_API; SPEC_MOD_PIM_OLK_PKG; SPEC_ACTOR_MAIL

   **Description:**
   ``packages/pim-outlook-com/package.json`` declares two configuration groups
   under its ``"Jarvis PIM — Outlook COM"`` extension entry in order:
   ``"Connection"`` (``jarvis.outlook.enabled``) and ``"Features"``
   (``jarvis.outlook.categories.enabled``, ``jarvis.outlook.tasks.enabled``).
   ``packages/pim-outlook-com/src/extension.ts`` dynamically registers and
   disposes the three Outlook COM providers through ``JarvisPimApi`` (v1) on
   activation and on every ``jarvis.outlook`` configuration change.

   **package.json configuration groups (``packages/pim-outlook-com/package.json``):**

   .. code-block:: json

      [
        {
          "title": "Connection",
          "properties": {
            "jarvis.outlook.enabled": {
              "type": "boolean",
              "default": false,
              "description": "Enable Outlook Classic COM integration on Windows, including Actor mail indicators. When disabled, no Outlook COM calls are made."
            }
          }
        },
        {
          "title": "Features",
          "properties": {
            "jarvis.outlook.categories.enabled": {
              "type": "boolean",
              "default": false,
              "description": "Enable the Outlook Categories integration (category provider and Categories view). Only effective when jarvis.outlook.enabled is true."
            },
            "jarvis.outlook.tasks.enabled": {
              "type": "boolean",
              "default": true,
              "description": "Enable the Outlook Tasks integration. Only effective when jarvis.outlook.enabled is true."
            }
          }
        }
      ]

   **Dynamic registration helper (``packages/pim-outlook-com/src/extension.ts``):**

   .. code-block:: typescript

      const pimExt = vscode.extensions.getExtension('enthali.jarvis-pim');
      const pimApi = pimExt?.exports as JarvisPimApi | undefined;
      if (!pimApi || pimApi.version !== 1) {
          log.error('[Outlook COM] Jarvis PIM API v1 unavailable — skipping provider registration.');
          return;
      }

      let catReg: vscode.Disposable | undefined;
      let taskReg: vscode.Disposable | undefined;
      let mailReg: vscode.Disposable | undefined;

      function syncProviders(): void {
          const cfg = vscode.workspace.getConfiguration('jarvis');
          const enabled = cfg.get<boolean>('outlook.enabled', false);
          const wantCats = enabled && cfg.get<boolean>('outlook.categories.enabled', false);
          const wantTasks = enabled && cfg.get<boolean>('outlook.tasks.enabled', true);
          const wantMail = enabled;

          if (wantCats && !catReg) { catReg = pimApi.registerCategoryProvider(new OutlookCategoryProvider(log)); }
          else if (!wantCats && catReg) { catReg.dispose(); catReg = undefined; }

          if (wantTasks && !taskReg) { taskReg = pimApi.registerTaskProvider(new OutlookTaskProvider(log)); }
          else if (!wantTasks && taskReg) { taskReg.dispose(); taskReg = undefined; }

          if (wantMail && !mailReg) { mailReg = pimApi.registerMailProvider(new OutlookActorMail(log)); }
          else if (!wantMail && mailReg) { mailReg.dispose(); mailReg = undefined; }
      }

      syncProviders();
      context.subscriptions.push(
          vscode.workspace.onDidChangeConfiguration(e => {
              if (e.affectsConfiguration('jarvis.outlook')) { syncProviders(); }
          }),
          { dispose: () => { catReg?.dispose(); taskReg?.dispose(); mailReg?.dispose(); } },
      );

   **Design notes:**

   * Toggling ``jarvis.outlook.enabled``, ``jarvis.outlook.categories.enabled``,
     or ``jarvis.outlook.tasks.enabled`` takes effect immediately without
     requiring a window reload (``REQ_OLK_ENABLE`` AC-3,
     ``REQ_OLK_TASKENABLE`` AC-4, ``REQ_OLK_CATENABLE`` AC-4).
   * Disposing the extension disposes all held ``JarvisPimApi`` registrations so
     no stale providers remain in ``enthali.jarvis-pim``.


.. spec:: OutlookTaskProvider (COM Bridge)
   :id: SPEC_OLK_TASKPROVIDER
   :status: implemented
   :links: REQ_OLK_TASKPROVIDER; SPEC_PIM_ITASKPROVIDER; SPEC_OLK_COMBRIDGE

   **Description:**
   File ``packages/pim-outlook-com/src/OutlookTaskProvider.ts`` implements
   ``ITaskProvider`` using PowerShell COM automation (same technique as
   ``OutlookCategoryProvider``).

   **COM execution pattern:**

   All COM calls use
   ``child_process.execFile('powershell', ['-NoProfile', '-Command', script])``
   with a timeout of 15 000 ms.

   **getTasks() PowerShell script:**

   .. code-block:: powershell

      $ol = New-Object -ComObject Outlook.Application
      $ns = $ol.GetNamespace('MAPI')
      $tasks = $ns.GetDefaultFolder(13).Items  # 13 = olFolderTasks
      $result = @()
      foreach ($t in $tasks) {
          $due = if ($t.DueDate -and $t.DueDate -ne '4501-01-01') {
              $t.DueDate.ToString('yyyy-MM-dd')
          } else { $null }
          $completed = if ($t.DateCompleted -and $t.Complete) {
              $t.DateCompleted.ToString('yyyy-MM-dd')
          } else { $null }
          $result += [PSCustomObject]@{
              Id            = $t.EntryID
              Subject       = $t.Subject
              DueDate       = $due
              Status        = [int]$t.Status
              Priority      = [int]$t.Importance
              IsComplete    = [bool]$t.Complete
              CompletedDate = $completed
              Categories    = $t.Categories
          }
      }
      $result | ConvertTo-Json -Compress

   Output is parsed as ``JSON.parse()``. Field mapping:

   * ``Status`` (0–4) → ``TaskStatus`` enum:
     0 → ``"notStarted"``, 1 → ``"inProgress"``, 2 → ``"completed"``,
     3 → ``"waitingOnOther"``, 4 → ``"deferred"``
   * ``Priority`` (0–2, Outlook Importance) → ``TaskPriority``:
     0 → ``"low"``, 1 → ``"normal"``, 2 → ``"high"``
   * ``Categories`` is a comma-separated string; split on ``", "``

   **JSON output sanitization:**

   ``ConvertTo-Json`` does not escape all Unicode control characters.
   The TypeScript layer strips ``U+0000–U+001F`` (except tab, LF, CR) from
   the raw JSON string before parsing::

      const sanitized = output.trim().replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, ' ');
      const raw = JSON.parse(sanitized);

   **modifyTask() PowerShell script:**

   .. code-block:: powershell

      $ol = New-Object -ComObject Outlook.Application
      $ns = $ol.GetNamespace('MAPI')
      $task = $ns.GetItemFromID('{{id}}')
      {{patchStatements}}

   ``{{patchStatements}}`` is generated from the ``changes`` object,
   emitting one assignment line per changed field. ``completedDate`` is
   always excluded. Setting ``IsComplete = $true`` causes Outlook to set
   ``DateCompleted`` natively. Clearing ``dueDate`` (empty string) sets
   ``$task.DueDate = [DateTime]::MaxValue`` (Outlook's "no due date" sentinel).

   Input parameters are sanitized: string values have single quotes escaped
   (``'`` → ``''``).

   **deleteTask() PowerShell script:**

   .. code-block:: powershell

      $ol = New-Object -ComObject Outlook.Application
      $ns = $ol.GetNamespace('MAPI')
      $task = $ns.GetItemFromID('{{id}}')
      if ($task) { $task.Delete() }

   **setTask() PowerShell script:**

   Creates a new task item in the default Tasks folder and applies fields
   from the ``task`` partial using the same patch-statement generator as
   ``modifyTask()``.

   **Design notes:**

   * ``body`` is NOT loaded in ``getTasks()`` — only in on-demand calls
   * ``completedDate`` is never sent as an assignment in COM scripts
   * Invalid ``id`` (item not found by ``GetItemFromID``) raises a COM
     exception which propagates as a rejected ``Promise``


.. spec:: Tasks Sub-Toggle Setting
   :id: SPEC_OLK_TASKENABLE
   :status: implemented
   :links: REQ_OLK_TASKENABLE; SPEC_OLK_SETTINGS; SPEC_PIM_API

   **Description:**
   ``jarvis.outlook.tasks.enabled`` (boolean, default ``true``) lives in the
   ``"Features"`` configuration group of
   ``packages/pim-outlook-com/package.json`` (``SPEC_OLK_SETTINGS``). The task
   editor custom editor (``jarvis.taskEditor``) remains contributed by
   ``packages/pim/package.json`` (provider-agnostic). ``syncProviders()`` in
   ``packages/pim-outlook-com/src/extension.ts`` registers
   ``OutlookTaskProvider`` via ``JarvisPimApi.registerTaskProvider`` iff BOTH
   ``jarvis.outlook.enabled === true`` AND
   ``jarvis.outlook.tasks.enabled === true``, and disposes it immediately when
   either toggle becomes ``false``.


.. spec:: Categories Sub-Toggle Setting
   :id: SPEC_OLK_CATENABLE
   :status: implemented
   :links: REQ_OLK_CATENABLE; REQ_PIM_CATVIEW; SPEC_OLK_SETTINGS; SPEC_OLK_TASKENABLE; SPEC_PIM_API

   **Description:**
   ``jarvis.outlook.categories.enabled`` (boolean, default ``false``) lives in
   the ``"Features"`` configuration group of
   ``packages/pim-outlook-com/package.json`` (``SPEC_OLK_SETTINGS``). The legacy
   setting ``jarvis.pim.showCategories`` does not exist in any manifest.
   ``syncProviders()`` in ``packages/pim-outlook-com/src/extension.ts``
   registers ``OutlookCategoryProvider`` via
   ``JarvisPimApi.registerCategoryProvider`` iff BOTH
   ``jarvis.outlook.enabled === true`` AND
   ``jarvis.outlook.categories.enabled === true``, and disposes it immediately
   when either toggle becomes ``false``. Registering/disposing the provider
   updates ``jarvis.pim.hasCategoryProviders`` inside ``enthali.jarvis-pim``
   (``SPEC_PIM_API``, ``SPEC_PIM_CATVIEW``), showing or hiding the Categories
   view without requiring a window reload.

   **Behaviour while the setting is off:**

   * ``CategoryService`` and ``CategoryTreeProvider`` stay instantiated in
     ``enthali.jarvis-pim``; if no other category provider is registered, the
     provider list is empty and ``jarvis.pim.hasCategoryProviders`` is
     ``false`` (view hidden)
   * The tool ``jarvis_pim_category`` returns the provider-agnostic
     informational error of ``REQ_PIM_CATTOOL`` AC-9
   * The task editor shows no category choices when ``hasProviders()`` is
     ``false``; tasks keep their ``categories`` field and the task tool still
     reads and writes it


.. spec:: OutlookActorMail Provider (COM Bridge)
   :id: SPEC_OLK_ACTORMAIL
   :status: implemented
   :links: REQ_ACTOR_MAIL; REQ_PIM_MAILPROVIDER; SPEC_PIM_IMAILPROVIDER; SPEC_ACTOR_MAIL; SPEC_OLK_SETTINGS; SPEC_MOD_PIM_OLK_PKG

   **Description:**
   File ``packages/pim-outlook-com/src/OutlookActorMail.ts`` implements
   ``IMailProvider`` (``source = 'outlook'``) and preserves the read-only
   PowerShell COM ``READ_SCRIPT`` and ``parseFolderMail`` parser previously
   hosted in ``packages/pim/src/outlookIntegration/OutlookActorMail.ts``.

   **COM execution & safety rules:**

   * Non-Windows platform (``process.platform !== 'win32'``) → throws / rejects
     so ``ActorMailStatus`` logs one warning and contributes no indicator
     (``REQ_ACTOR_MAIL`` AC-10).
   * Starts one PowerShell process via ``child_process.execFile('powershell',
     ['-NoProfile', '-Command', READ_SCRIPT], { timeout: 10_000, windowsHide:
     true, env })`` with candidate names passed as a JSON array in
     ``env.JARVIS_ACTOR_NAMES`` (never concatenated into ``READ_SCRIPT``,
     ``REQ_ACTOR_MAIL`` AC-18).
   * Attaches to a running Outlook via
     ``[Runtime.InteropServices.Marshal]::GetActiveObject('Outlook.Application')``
     and never starts Outlook (``REQ_ACTOR_MAIL`` AC-9).
   * Reads direct children of the default store's Inbox
     (``GetDefaultFolder(6)``, ``Folders``) only; runs the follow-up flag lookup
     ``GetTable('[FlagStatus] >= 2')`` only for folders matching a candidate
     name within a 5 000 ms budget (``REQ_ACTOR_MAIL`` AC-17).
   * Read-only: changes no item, flag, folder, or store (``REQ_ACTOR_MAIL``
     AC-8).
   * Diagnostics (aggregate counts and elapsed time, no Actor names or mail
     content) are written at Debug level on the provider's ``LogOutputChannel``.
