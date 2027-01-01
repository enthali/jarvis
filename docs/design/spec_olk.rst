Outlook Design Specifications
=============================

.. design:: OutlookCategoryProvider (COM Bridge)
   :id: DES_OLK_COMBRIDGE
   :status: implemented
   :details: REQ_OLK_COMBRIDGE
   :links: DES_PIM_IFACE; DES_OLK_WORKER

   **Description:**
   File ``packages/pim-outlook-com/src/OutlookCategoryProvider.ts`` implements
   ``CategoryFacet`` (``ICategoryProvider``) using the shared persistent
   PowerShell ``ComWorker`` (``DES_OLK_WORKER``).

   **COM execution pattern:**

   ``OutlookCategoryProvider`` receives the provider's shared ``ComWorker`` and
   ``Log`` from ``OutlookProvider.ts`` (``new OutlookCategoryProvider(log,
   worker)``). All COM calls invoke ``worker.request(script, input)``, which
   reuses the worker's kept ``$ol`` session, applies ``ComWorker``'s dynamic
   timeouts (30 s attach / 60 s start / 60 s background) instead of a fixed
   10 s one-shot process timeout, and serializes all arguments as JSON in
   ``$in`` (no string interpolation into script text).

   **getCategories() PowerShell script:**

   Uses ``$ol`` provided by ``WORKER_SCRIPT`` and returns compressed JSON:

   .. code-block:: powershell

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
      if ($result.Count -eq 0) { '[]' } else { $result | ConvertTo-Json -Compress }

   Output is parsed as ``JSON.parse()``; each entry gets ``source: "outlook"``
   and ``id`` (set to the COM ``CategoryID``) appended. Empty or ``null``
   output is treated as ``[]``.

   **setCategory() PowerShell script:**

   Inputs arrive in ``$in`` (``{ name, color }``):

   .. code-block:: powershell

      $ns = $ol.GetNamespace('MAPI')
      $name = [string]$in.name
      $color = [int]$in.color
      $existing = $ns.Categories | Where-Object { $_.Name -eq $name }
      if ($existing) {
          $existing.Color = $color
      } else {
          $null = $ns.Categories.Add($name, $color)
      }

   **deleteCategory() PowerShell script:**

   Inputs arrive in ``$in`` (``{ nameOrId }``). Matches ``CategoryID`` first,
   then ``Name``:

   .. code-block:: powershell

      $ns = $ol.GetNamespace('MAPI')
      $key = [string]$in.nameOrId
      $cat = $ns.Categories | Where-Object {
          $_.CategoryID -eq $key -or $_.Name -eq $key
      } | Select-Object -First 1
      if ($cat) { $ns.Categories.Remove($cat.CategoryID) }

   **renameCategory() PowerShell script:**

   Inputs arrive in ``$in`` (``{ oldNameOrId, newName }``):

   .. code-block:: powershell

      $ns = $ol.GetNamespace('MAPI')
      $oldKey = [string]$in.oldNameOrId
      $newName = [string]$in.newName
      $cat = $ns.Categories | Where-Object {
          $_.CategoryID -eq $oldKey -or $_.Name -eq $oldKey
      } | Select-Object -First 1
      if ($cat) {
          $color = [int]$cat.Color
          $ns.Categories.Remove($cat.CategoryID)
          $null = $ns.Categories.Add($newName, $color)
      }

   The implementation deletes the old category and re-creates it with the new
   name, preserving the original colour value.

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

   * Worker errors / timeout → propagated as ``PimError`` per
     ``DES_OLK_WORKER`` (logged via ``log.warn`` / ``log.error``; worker kills
     and respawns on next request)
   * Non-Windows platform (``process.platform !== 'win32'``) →
     ``getCategories()`` returns ``[]``; ``setCategory()`` / ``deleteCategory()``
     / ``renameCategory()`` reject with ``"Windows + Outlook Classic required"``


.. design:: Outlook Settings and Dynamic Provider Registration
   :id: DES_OLK_SETTINGS
   :status: implemented
   :details: REQ_OLK_ENABLE; REQ_CFG_GROUPS
   :links: DES_PIM_API; DES_MOD_PIM_OLK_PKG; DES_ACTOR_MAIL

   **Description:**
   ``packages/pim-outlook-com/package.json`` declares two configuration groups
   under its ``"Jarvis PIM Outlook COM"`` extension entry in order:
   ``"Connection"`` (``jarvis.outlook.enabled``) and ``"Features"``
   (``jarvis.outlook.categories.enabled``, ``jarvis.outlook.tasks.enabled``,
   ``jarvis.outlook.scope.useFolders``, ``jarvis.outlook.scope.useCategories``;
   the last two are defined in ``DES_OLK_SCOPEMODE`` and read per operation, so
   they never re-register the provider).
   ``packages/pim-outlook-com/src/extension.ts`` dynamically registers and
   disposes one Outlook COM provider (``id: 'outlook'``, display name
   ``Jarvis PIM Outlook COM``) through ``JarvisPimApi`` (v2) on activation and
   on every ``jarvis.outlook`` configuration change; the facets it offers
   follow the settings.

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
      if (!pimApi || pimApi.version !== 2) {
          log.error('[Outlook COM] Jarvis PIM API v2 unavailable - skipping provider registration.');
          return;
      }

      let registration: vscode.Disposable | undefined;
      let registeredKey = '';

      function syncProvider(): void {
          const cfg = vscode.workspace.getConfiguration('jarvis');
          const enabled = cfg.get<boolean>('outlook.enabled', false);
          const wantCats = enabled && cfg.get<boolean>('outlook.categories.enabled', false);
          const wantTasks = enabled && cfg.get<boolean>('outlook.tasks.enabled', true);
          const key = enabled ? `mail${wantTasks ? '+tasks' : ''}${wantCats ? '+categories' : ''}` : '';
          if (key === registeredKey) { return; }

          registration?.dispose();
          registration = undefined;
          registeredKey = key;
          if (!enabled) { return; }
          registration = pimApi.registerProvider(
              createOutlookProvider(log, { mail: true, tasks: wantTasks, categories: wantCats }));
      }

      syncProvider();
      context.subscriptions.push(
          vscode.workspace.onDidChangeConfiguration(e => {
              if (e.affectsConfiguration('jarvis.outlook')) { syncProvider(); }
          }),
          { dispose: () => { registration?.dispose(); } },
      );

   **Design notes:**

   * ``createOutlookProvider`` returns a ``PimProvider`` whose facets and
     ``capabilities`` contain exactly the requested facets: ``mail``
     (``OutlookMailFacet``, ``DES_OLK_ACTORMAIL`` and ``DES_OLK_MAILREAD``),
     ``tasks`` (``OutlookTaskProvider``) and ``categories``
     (``OutlookCategoryProvider``).
   * A change of the facet set disposes the registration and registers a new one;
     an unchanged facet set registers nothing again.
   * Toggling ``jarvis.outlook.enabled``, ``jarvis.outlook.categories.enabled``,
     or ``jarvis.outlook.tasks.enabled`` takes effect immediately without
     requiring a window reload (``REQ_OLK_ENABLE`` AC-3,
     ``REQ_OLK_TASKENABLE`` AC-4, ``REQ_OLK_CATENABLE`` AC-4).
   * Disposing the extension disposes the held ``JarvisPimApi`` registration so
     no stale provider remains in ``enthali.jarvis-pim``.


.. design:: OutlookTaskProvider (COM Bridge)
   :id: DES_OLK_TASKPROVIDER
   :status: implemented
   :details: REQ_OLK_TASKPROVIDER
   :links: DES_PIM_ITASKPROVIDER; DES_OLK_COMBRIDGE; DES_OLK_WORKER; DES_OLK_SCOPEMODE

   **Description:**
   File ``packages/pim-outlook-com/src/OutlookTaskProvider.ts`` implements
   ``TaskFacet`` (``ITaskProvider``) using the shared persistent PowerShell
   ``ComWorker`` (``DES_OLK_WORKER``), matching ``OutlookCategoryProvider``
   (``DES_OLK_COMBRIDGE``).

   **COM execution pattern:**

   ``OutlookTaskProvider`` receives the provider's shared ``ComWorker`` and
   ``Log`` from ``OutlookProvider.ts`` (``new OutlookTaskProvider(log,
   worker)``). All COM calls invoke ``worker.request(script, input)``, reusing
   the kept ``$ol`` session with ``ComWorker``'s dynamic timeouts (30 s attach /
   60 s start / 60 s background) and passing all inputs as JSON in ``$in`` (no
   string interpolation into script text).

   **Actor ``scope`` mapping:**

   Imports ``CATEGORY_PREFIX`` (``'* '``) from ``OutlookScopeSync.ts`` (single
   source of truth from K153). On read, ``scope`` is the trimmed rest of the
   first category starting with ``CATEGORY_PREFIX`` (case-sensitive; legacy
   ``'Jarvis: '`` categories are left untouched and ignored). On ``setTask`` /
   ``modifyTask`` when ``changes.scope`` is provided, existing
   ``CATEGORY_PREFIX`` entries are replaced by ``CATEGORY_PREFIX + scope`` (or
   removed when ``scope === ''``) while preserving all personal categories in
   order.

   **Task list discovery and targeting (K157):**

   * Enumerates ``$ns.Stores``: for each store, emits ``@Default``
     (``GetDefaultFolder(13)``) and direct child folders of it whose
     ``DefaultItemType -eq 3`` (``olTaskItem``), using ``accountHandle(StoreID)``
     (reusing ``Handles.ts`` from K140). Inaccessible stores or shared folders
     are skipped with a per-folder ``try/catch`` (never failing discovery).
   * ``getTasks(query?)`` ensures ``_storeIdByAccount`` / ``storeHandles`` are
     populated (calling ``listTaskLists()`` if empty when ``query.account`` or
     ``query.listKeys`` is given) before sending a filtered request on a cold
     start, skips folders excluded by ``query.listKeys`` / ``query.account`` /
     ``query.list`` at the COM call, counts/logs item-read exceptions (returned
     as a skipped count or logged at ``warn`` instead of an empty
     ``catch { }``), and populates ``account`` and ``list`` on every returned
     ``Task``.
   * **Verified classic Outlook COM boundary (K165):** only MAPI task folders
     under ``GetDefaultFolder(13)`` of each store in ``$ns.Stores`` are
     accessible. Cloud-only shared Microsoft To Do lists are not exposed by
     classic Outlook COM (``$ns.Stores``, root scan, ``olModuleTasks``,
     ``olModuleToDo``) and require a separate Microsoft Graph provider.
   * ``setTask(task)`` targets the specified ``account``/``list`` folder when
     provided (falling back to the default tasks folder when omitted).
   * ``modifyTask`` and ``deleteTask`` continue resolving by ``EntryID``
     (``GetItemFromID``).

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


.. design:: Tasks Sub-Toggle Setting
   :id: DES_OLK_TASKENABLE
   :status: implemented
   :details: REQ_OLK_TASKENABLE
   :links: DES_OLK_SETTINGS; DES_PIM_API

   **Description:**
   ``jarvis.outlook.tasks.enabled`` (boolean, default ``true``) lives in the
   ``"Features"`` configuration group of
   ``packages/pim-outlook-com/package.json`` (``DES_OLK_SETTINGS``). The task
   editor custom editor (``jarvis.taskEditor``) remains contributed by
   ``packages/pim/package.json`` (provider-agnostic). ``syncProvider()`` in
   ``packages/pim-outlook-com/src/extension.ts`` offers the
   ``tasks`` facet of the Outlook provider registration (``OutlookTaskProvider``, via ``JarvisPimApi.registerProvider``) iff BOTH
   ``jarvis.outlook.enabled === true`` AND
   ``jarvis.outlook.tasks.enabled === true``, and re-registers the provider
   without it immediately when either toggle becomes ``false``.


.. design:: Categories Sub-Toggle Setting
   :id: DES_OLK_CATENABLE
   :status: implemented
   :details: REQ_OLK_CATENABLE; REQ_PIM_CATVIEW
   :links: DES_OLK_SETTINGS; DES_OLK_TASKENABLE; DES_PIM_API

   **Description:**
   ``jarvis.outlook.categories.enabled`` (boolean, default ``false``) lives in
   the ``"Features"`` configuration group of
   ``packages/pim-outlook-com/package.json`` (``DES_OLK_SETTINGS``). The legacy
   setting ``jarvis.pim.showCategories`` does not exist in any manifest.
   ``syncProvider()`` in ``packages/pim-outlook-com/src/extension.ts``
   offers the ``categories`` facet (``OutlookCategoryProvider``) of the Outlook provider
   registration via ``JarvisPimApi.registerProvider`` iff BOTH
   ``jarvis.outlook.enabled === true`` AND
   ``jarvis.outlook.categories.enabled === true``, and re-registers the provider
   without it immediately when either toggle becomes ``false``. Registering/disposing a provider with a categories facet
   updates ``jarvis.pim.hasCategoryProviders`` inside ``enthali.jarvis-pim``
   (``DES_PIM_API``, ``DES_PIM_CATVIEW``), showing or hiding the Categories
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


.. design:: OutlookActorMail Provider (COM Bridge)
   :id: DES_OLK_ACTORMAIL
   :status: implemented
   :details: REQ_ACTOR_MAIL; REQ_PIM_MAILPROVIDER
   :links: DES_PIM_IMAILPROVIDER; DES_ACTOR_MAIL; DES_OLK_SETTINGS; DES_MOD_PIM_OLK_PKG; DES_OLK_MAILREAD

   **Description:**
   File ``packages/pim-outlook-com/src/OutlookActorMail.ts`` implements
   ``MailFacet.getScopeStatus`` (provider ``id`` ``'outlook'``) and preserves the read-only
   PowerShell COM ``READ_SCRIPT`` and ``parseFolderMail`` parser previously
   hosted in ``packages/pim/src/outlookIntegration/OutlookActorMail.ts``. The
   other facet operations are specified in ``DES_OLK_MAILREAD``. The read below
   is the read by folder; with ``useCategories`` on the algorithm of
   ``DES_OLK_SCOPEMODE`` replaces it, keeping the read-only rule and the budgets.

   **COM execution & safety rules:**

   * Non-Windows platform (``process.platform !== 'win32'``) → rejects with
     ``PimError('unavailable')``
     so ``ActorMailStatus`` logs one warning and contributes no indicator
     (``REQ_ACTOR_MAIL`` AC-10).
   * Runs ``READ_SCRIPT`` in the persistent worker (``DES_OLK_WORKER``) with a
     60 000 ms limit, candidate names passed as a JSON array in the request
     input (never concatenated into ``READ_SCRIPT``, ``REQ_ACTOR_MAIL`` AC-18).
   * Uses the worker's attach-only session for ``background: true`` and never
     starts Outlook, which is how ``ActorMailStatus`` calls it
     (``REQ_ACTOR_MAIL`` AC-9).
   * Reads direct children of the Inbox (``GetDefaultFolder(6)``, ``Folders``)
     of every store in ``$ol.Session.Stores`` that has an Inbox (skipping stores
     without an Inbox without failing the read); runs the follow-up flag lookup
     ``GetTable('[FlagStatus] >= 2')`` only for folders matching a candidate
     name within a shared 50 000 ms budget, shorter than the 60 000 ms limit of
     the whole read (``REQ_ACTOR_MAIL`` AC-17); a lookup that exceeds it reports
     ``checked: false`` for the affected scopes.
   * Read-only: changes no item, flag, folder, or store (``REQ_ACTOR_MAIL``
     AC-8).
   * Diagnostics (aggregate counts and elapsed time, no Actor names or mail
     content) are written at Debug level on the provider's ``LogOutputChannel``.


.. design:: Outlook Mail Read Facet (COM Bridge)
   :id: DES_OLK_MAILREAD
   :status: implemented
   :details: REQ_OLK_MAILREAD; REQ_PIM_MAILPROVIDER; REQ_PIM_MAILTOOL
   :links: DES_OLK_MAILATTACHMENT; DES_OLK_MAILDISCOVER; DES_PIM_IMAILPROVIDER; DES_PIM_API; DES_OLK_ACTORMAIL; DES_OLK_SETTINGS; DES_OLK_MAILWRITE; DES_OLK_WORKER

   **Description:**
   File ``packages/pim-outlook-com/src/OutlookMailFacet.ts`` implements
   ``MailFacet`` (``listMessages``, ``getMessage``, ``listScopes``) and the
   provider's ``accounts()`` using PowerShell COM automation through the
   persistent worker of ``DES_OLK_WORKER``; ``getScopeStatus``
   stays in ``OutlookActorMail.ts`` (``DES_OLK_ACTORMAIL``) and the write
   operations are specified in ``DES_OLK_MAILWRITE``. The scopes of this spec
   are those of the mapping by folder; ``DES_OLK_SCOPEMODE`` adds the mapping
   by category.

   **Execution:**

   * Every call runs one fixed operation script in the persistent worker
     (``DES_OLK_WORKER``); inputs travel as one JSON document in the request
     and are never concatenated into the script text.
   * Timeouts: 30 000 ms for a call that attaches to a running Outlook, 60 000 ms
     when the call has to start Outlook, 60 000 ms for ``background: true``
     (the background read of ``getScopeStatus`` is the slow one on a large
     mailbox; its follow-up flag lookup has a 50 000 ms budget inside it,
     ``DES_OLK_ACTORMAIL``). An
     expired timeout rejects with ``PimError('timeout')``.
   * The worker's session helper attaches with
     ``GetActiveObject('Outlook.Application')`` and keeps the object between
     requests; without ``background: true`` and with no running Outlook,
     ``New-Object -ComObject Outlook.Application`` starts it. With
     ``background: true`` and no running Outlook the call rejects with
     ``PimError('unavailable')``.
   * A COM failure maps to ``unavailable``; a missing item to ``notFound`` or
     ``staleRef``; every other error to ``unavailable`` with the message logged.

   **Accounts and scopes:**

   * ``accounts()``: one entry per store in ``Namespace.Stores`` whose
     ``GetDefaultFolder(6)`` succeeds; ``id`` is the account handle of the store
     (below), ``displayName`` the store display name. Stores without an Inbox are
     skipped.
   * ``@Inbox`` is ``store.GetDefaultFolder(6)``; any other scope is
     ``Inbox.Folders[name]`` (exact name, case-insensitive as Outlook matches it).
     ``listScopes`` returns ``@Inbox``, ``@Sent`` when the store has a Sent
     Items folder (``store.GetDefaultFolder(5)``, never a localized name;
     ``DES_OLK_MAILDISCOVER``) and every direct child folder name.

   **Item reference:**

   * ``ItemRef.id`` is ``m:<Message-ID>`` when ``PR_INTERNET_MESSAGE_ID``
     (``http://schemas.microsoft.com/mapi/proptag/0x1035001F``) exists, else
     ``h:<handle>``. ``ItemRef.account`` is the account handle.
   * **Account handle:** ``a`` followed by the first 8 lowercase hex digits of
     the SHA-256 of the ``StoreID`` (UTF-8): derived, stateless, stable across
     calls and sessions. The facet resolves it against the current
     ``accounts()`` result, refreshed once on a miss; no store matches: reject
     with ``notFound`` before any item is opened. A full ``StoreID`` issued
     earlier is accepted and matched directly.
   * **Fallback handle:** ``h:`` followed by the first 10 lowercase hex digits
     of the SHA-256 of the ``EntryID``, minted in ``OutlookMailFacet.ts``
     wherever a ``ref`` without Message-ID is returned (list, get, search,
     thread, write results and the draft of ``createReplyDraft``) and kept in a
     bounded in-memory map (2 000 entries, oldest dropped) from handle to
     ``EntryID``. A handle that would collide with a different ``EntryID`` gets
     two more digits. An unknown handle (after an extension reload or eviction)
     rejects with ``staleRef``; an issued ``e:<EntryID>`` is still accepted.
   * ``m:`` is resolved with a DASL filter on the Inbox, its direct child
     folders and the Sent Items folder of that store, single quotes doubled; a
     fallback handle and ``e:`` with ``GetItemFromID(EntryID, StoreID)``. A miss
     rejects with ``staleRef``; the lookup of the store by its account is the
     only ``notFound`` of the reference (the store lookup of every facet
     operation, read and write, uses this rule).

   **Query:**

   * Items are taken from ``folder.Items`` restricted to message classes of the
     ``IPM.Note`` family, sorted by ``[ReceivedTime]`` descending, and the loop
     stops once ``limit`` matching items are collected; the follow-up-flag part
     uses ``Restrict('[FlagStatus] = 2')``, is not cut by ``limit`` and needs no
     folder scan; the caller cuts the merged result to ``limit``. Open-flag items come first by ascending
     ``TaskDueDate``; unread items and all-mail queries follow in received order.
   * Recipient resolution in lists stops at 10 entries per ``to`` and ``cc``
     (one constant) and sets ``recipientsTruncated``; only ``getMessage``
     resolves every recipient. A ``scope`` folder that does not exist yields ``[]``.
   * ``preview`` is read from ``Body`` and cut to 300 characters; ``body`` is read
     only in ``getMessage``.
   * Before opening an item, ``MessageClass`` is checked; an ``IPM.Note.SMIME*``
     item that the unlock probe does not find yields ``status: 'needsUserInteraction'``
     with an empty preview in lists and ``PimError('needsUserInteraction')`` in
     ``getMessage``.
   * Unlock probe (``UnlockedIds``): once per call and before any item is read, the
     script collects, for every open Outlook window (``Application.Inspectors``, a
     failing window or property skipped), two signals of ``CurrentItem``: the
     ``EntryID`` and the ``PR_INTERNET_MESSAGE_ID`` (``PropertyAccessor``). An
     ``IPM.Note.SMIME*`` item counts as unlocked when its non-empty ``EntryID`` or
     non-empty Message-ID is in the set, because Outlook decrypts a mail only for a
     User who has opened it, and a window item can differ from the listed item in
     one of the two (empty or changed after decryption). An item with neither
     identifier stays ``needsUserInteraction``: its only reference (``s:``) is
     rejected by ``getMessage`` before the probe, so no read could use a match, and
     there is no key (subject and time are not unique) that is safe to compare. An
     unlocked item is read like any other item; a read that then throws or finds no text
     ends as ``needsUserInteraction``, so a wrong match never exposes ciphertext.
     **Live check (open, K160):** the Developer reproduces on ``hw-outlook-com``
     (``jarvis_acquireResource`` only for that run) a mail after ``reveal`` with
     ``unlock`` and the PIN, records which of the two signals of the window item
     equals the listed item and the ``MessageClass`` after unlocking, and amends the
     signal set when none matches; without a mail certificate the gap is recorded
     in the Contract and the matching is proven by tests on a fake worker. Closing
     the window locks the mail again. The probe never calls ``Display``, ``GetInspector``
     or any member that decrypts on the candidate item. Live check (open): that
     reading ``Body`` of a window-shown item raises no dialog, and whether a
     signed-only mail needs the probe at all; the Developer reports a difference.
   * **Meeting items:** the ``IPM.Note`` restriction of the queries also admits
     the message classes ``IPM.Schedule.Meeting.Request`` and
     ``IPM.Schedule.Meeting.Canceled``; every other ``IPM.Schedule.*`` class stays
     out. A summary of such an item carries ``meeting: { kind }`` from the class.
     ``getMessage`` fills ``start``, ``end``, ``organizer`` and
     ``responseStatus`` from ``MeetingItem.GetAssociatedAppointment(false)``
     (``false``: never adds to the calendar) with ``Start``, ``End``,
     ``Organizer`` (resolved like a sender) and ``ResponseStatus``; a failing or
     empty call gives ``null`` for these fields, never an error. The Developer
     verifies on live invitations and cancellations and records deviations in the
     Contract.
   * ``getMessage`` records ``UnRead`` before opening the item and writes it back
     when it changed; no other property is written. It also returns
     ``attachments`` from the ``Attachments`` collection (``DES_OLK_MAILATTACHMENT``).
   * Every summary also carries ``conversationId`` and ``scope``
     (``DES_OLK_MAILDISCOVER``).
   * The sender SMTP address comes from ``Sender.GetExchangeUser().PrimarySmtpAddress``
     for Exchange senders and from ``SenderEmailAddress`` otherwise; recipients
     likewise through ``Recipients``. Timestamps use ``ToString('o')`` of the local time.

   **Acceptance Criteria:**

   * AC-1: ``accounts()`` skips a store without Inbox and the facet never uses a
     localized folder name to find the Inbox.
   * AC-2: ``listMessages`` returns no item outside the ``IPM.Note`` family, at
     most ``limit`` items, in the order of ``DES_PIM_IMAILPROVIDER``, with at
     most 10 recipients each in ``to`` and ``cc``.
   * AC-3: ``getMessage`` leaves ``UnRead`` as before and writes no other
     property; an S/MIME mail that no window shows rejects with
     ``needsUserInteraction`` without being opened, one that a window shows returns
     its plain-text ``body``, also when the window item differs from the listed one in
     ``EntryID`` (empty or other) and matches by Message-ID; an S/MIME mail with
     neither identifier rejects with ``needsUserInteraction`` even when a window
     shows a mail of the same subject and time.
   * AC-4: A Message-ID containing a single quote is found, and no input value
     appears in the script text.
   * AC-5: With ``background: true`` and no running Outlook every operation
     rejects with ``unavailable`` and Outlook stays closed.
   * AC-6: On a non-Windows platform every operation rejects with
     ``unavailable``.
   * AC-7: ``accounts()`` returns 9-character handles, and the same store gives
     the same handle in two calls; a ``ref`` made of such a handle and a
     Message-ID resolves.
   * AC-8: A mail without Message-ID is returned with ``h:`` and at most 10 hex
     digits; ``getMessage``, ``setRead``, ``setFlag``, ``assignScope``,
     ``createReplyDraft`` and ``reveal`` resolve it, and ``reveal`` resolves the
     ``ref`` returned by ``createReplyDraft``.
   * AC-9: A ``ref`` with an unknown account rejects with ``notFound`` in every
     read and write operation; a moved mail and an unknown ``h:`` handle reject
     with ``staleRef``.
   * AC-10: ``listMessages`` returns an ``IPM.Schedule.Meeting.Request`` and an
     ``IPM.Schedule.Meeting.Canceled`` item with ``meeting.kind`` ``request`` and
     ``cancellation`` and ``null`` for the other fields, and still no meeting
     response and no report.
   * AC-11: ``getMessage`` of a meeting invitation returns ``start`` and ``end``
     of its associated appointment (ISO-8601 with the local offset), the
     organizer as ``MailAddress`` and ``responseStatus`` mapped from
     ``olResponse*`` (0 ``none``, 1 ``organized``, 2 ``tentative``, 3 ``accepted``,
     4 ``declined``, 5 ``notResponded``); the calendar gains no item, ``UnRead``
     is unchanged, and a missing appointment gives ``null`` fields.


.. design:: Outlook Mail Discovery (COM Bridge)
   :id: DES_OLK_MAILDISCOVER
   :status: implemented
   :details: REQ_OLK_MAILDISCOVER; REQ_PIM_MAILDISCOVER
   :links: DES_PIM_MAILDISCOVER; DES_OLK_MAILREAD; DES_OLK_MAILWRITE; DES_PIM_API

   **Description:**
   ``packages/pim-outlook-com/src/OutlookMailFacet.ts`` implements
   ``searchMessages`` and ``getThread`` of ``DES_PIM_MAILDISCOVER``, the scope
   ``@Sent`` and the summary fields ``conversationId`` and ``scope``, and lists
   ``search`` and ``thread`` in ``capabilities.mail`` of provider ``outlook``.
   Execution, Outlook attach and start, item references, the S/MIME pre-check and
   error mapping are those of ``DES_OLK_MAILREAD``; the time limit is 60 000 ms
   for ``searchMessages`` and ``getThread``.

   **Scope set:** per store, the default Inbox (``GetDefaultFolder(6)``), its direct
   child folders and the Sent Items folder (``GetDefaultFolder(5)``, when it
   exists); with ``useCategories`` on, ``DES_OLK_SCOPEMODE`` widens it to the
   whole Inbox hierarchy. A mail moves into the set only by living in one of these folders:
   ``ItemRef`` resolution (``DES_OLK_MAILREAD``), ``searchMessages`` and
   ``getThread`` use this set and no other folder. ``listMessages`` without
   ``scope`` keeps covering the Inbox and its direct child folders only.

   **Summary fields:** ``received`` is ``SentOn`` for an item of the Sent Items
   folder and ``ReceivedTime`` otherwise; ordering and the time filters use the
   same value. ``conversationId`` is ``ConversationID`` of the item, omitted when
   empty. ``scope`` is ``@Inbox`` for the Inbox, ``@Sent`` for the Sent Items
   folder and the folder name for a direct child of the Inbox.

   **``searchMessages``:**

   * For each folder of the target (the one folder of ``scope``, or the scope
     set), restrict ``folder.Items`` with a DASL filter (``@SQL=``) on the message
     class (``IPM.Note`` family), on the text filters and on the time bounds, then
     sort by the summary time descending and stop once ``limit`` mails that pass
     the check below are collected. Texts reach the script in
     ``env.JARVIS_PIM_INPUT``; single quotes in a DASL literal are doubled.
   * Text filters: ``subject`` uses ``urn:schemas:httpmail:subject``, ``sender``
     uses ``urn:schemas:httpmail:fromname`` or ``urn:schemas:httpmail:fromemail``,
     ``query`` is the OR of the two; given filters are joined with AND. Because
     DASL ``LIKE`` gives ``%`` and ``_`` a meaning, every candidate is re-checked
     in the script with a case-insensitive ordinal ``Contains`` on ``Subject``,
     ``SenderName`` and ``SenderEmailAddress`` and dropped when it fails, so the
     input is plain text. The mail text is read only for ``preview``.
   * The merged result of the folders is cut to ``limit``. S/MIME mails are
     reported as in ``DES_OLK_MAILREAD`` (locked: status ``needsUserInteraction``,
     empty preview, item not opened; unlocked: as any other mail).
   * Live findings: an Exchange-internal sender stores an X.500 address, so a
     DASL filter on a full SMTP address found nothing. The provider therefore uses
     DASL only to narrow a text without ``@``, re-checks every candidate as plain
     text over subject, sender name, raw sender address and resolved SMTP address,
     and applies the time bounds in the sort loop on the summary time instead of a
     DASL date literal. Residual (coverage limit, named in the skill): a text
     without ``@`` that occurs only in the SMTP address of such a sender is
     narrowed away.

   **``getThread``:**

   1. Resolve the start item: ``ref`` as in ``DES_OLK_MAILREAD`` (including the
      Sent Items folder), ``MessageClass`` checked first (a locked ``IPM.Note.SMIME*``
      item, see the unlock probe of ``DES_OLK_MAILREAD``, rejects with
      ``needsUserInteraction`` before opening); ``conversationId`` by
      comparing ``ConversationID`` of the newest 1500 items of each folder of the
      scope set of the account (a DASL ``Find`` on ``PR_CONVERSATION_ID`` never
      matched on live Outlook), first hit; no hit rejects with ``notFound``, so a
      conversation whose mails are all older than that window is not found by
      ``conversationId`` (a ``ref`` start has no such limit).
   2. Record ``UnRead``, call ``GetConversation()`` on the item; ``Nothing`` or an
      empty ``ConversationID`` returns the start mail alone with
      ``conversationId: ''``.
   3. ``Conversation.GetTable()`` lists the mails of the conversation; keep rows
      whose parent folder is a folder of the scope set, sort by the summary time,
      keep the newest ``limit`` and report ``truncated`` when rows were cut.
   4. Build the summaries as ``listMessages`` does (S/MIME mails listed without
      being opened), order oldest first, restore ``UnRead`` of any item that was
      opened and changed, and return ``{ conversationId, items, truncated }``.

   Live Outlook confirmed that ``GetTable`` reaches the Sent Items folder; the
   Developer records the other live findings in the Contract. The observable
   behavior of ``DES_PIM_MAILDISCOVER`` stays as specified.

   Diagnostics log operation, outcome, folder and item counts and elapsed time at
   Debug level, never subjects, addresses, texts or ``conversationId`` values.

   **Acceptance Criteria:**

   * AC-1: ``listScopes`` of a store with a Sent Items folder includes ``@Sent``;
     ``listMessages`` with ``scope: '@Sent'`` returns its mails with ``received``
     equal to the sent time and ``scope: '@Sent'``; a store without one lists no
     ``@Sent`` and returns ``[]`` for it.
   * AC-2: `getMessage` resolves the `ref` of a sent mail. A `ref` resolves
     by its `EntryID` in any folder of the store, as before this Change, so a
     Drafts-folder `ref` from `createReplyDraft` still works for `reveal`;
     the scope set limits only `searchMessages` and `getThread` discovery. A
     `ref` that does not resolve rejects with `staleRef`.
   * AC-3: ``searchMessages`` with ``subject`` ``a'b`` and with ``sender`` ``100%``
     finds only mails that contain exactly that text, no input value appears in
     the script text, and the result is newest first and at most ``limit``.
   * AC-4: ``searchMessages`` without ``scope`` returns mails of the Inbox, of an
     Actor folder and of the Sent Items folder; a mail of another folder is not
     returned.
   * AC-5: ``getThread`` of a mail with replies in the Inbox, an Actor folder and
     the Sent Items folder returns all of them oldest first and none from other
     folders; with ``limit`` below the count it returns the newest ones and
     ``truncated: true``.
   * AC-6: ``getThread`` of a locked S/MIME mail rejects with ``needsUserInteraction``
     without opening it; a locked S/MIME member of a thread is listed with
     ``needsUserInteraction`` and an empty preview; an unlocked one is handled like
     any other mail.
   * AC-7: After ``searchMessages`` and ``getThread`` every mail touched has its
     ``UnRead``, flag and folder as before; the script contains no ``Send``,
     ``Delete``, ``Move`` or ``Display`` call.
   * AC-8: On a non-Windows platform, and with ``background: true`` and no running
     Outlook, both operations reject with ``unavailable``.


.. design:: Outlook COM Persistent Worker
   :id: DES_OLK_WORKER
   :status: implemented
   :details: REQ_OLK_WORKER; REQ_OLK_MAILREAD
   :links: DES_OLK_MAILREAD; DES_OLK_ACTORMAIL; DES_OLK_SETTINGS; DES_MOD_PIM_OLK_PKG

   **Description:**
   File ``packages/pim-outlook-com/src/ComRunner.ts`` provides one ``ComWorker``
   that replaces the per-call ``execPowershell`` for ``OutlookMailFacet``,
   ``OutlookCalendarFacet`` (``DES_OLK_CALENDAR``), ``OutlookActorMail`` and the
   mail write and attachment operations. The
   provider created in ``OutlookProvider.ts`` owns the one instance and
   disposes it with the provider. ``OutlookCategoryProvider`` and
   ``OutlookTaskProvider`` keep their own per-call PowerShell (their scripts
   and the ``REQ_OLK_COMBRIDGE`` / ``REQ_OLK_TASKPROVIDER`` ACs stay as they
   are; moving them is open and not needed for the mail path).

   **Process:**

   * Started on the first request with ``powershell -NoProfile -NonInteractive
     -EncodedCommand <worker script>`` (``windowsHide: true``); the worker script
     is one fixed constant that reads stdin line by line, so the command line
     carries no input and no operation script. Not started at activation.
   * stdin and stdout use UTF-8, one JSON object per line. Request:
     ``{ id, script, input, background }`` with ``id`` a number rising per
     worker, ``script`` the fixed operation script of the extension and
     ``input`` the data object. Response: ``{ id, ok: true, out }`` where
     ``out`` is the string the operation script returned, or ``{ id, ok: false,
     code }`` with ``code`` one of ``unavailable``, ``notFound``, ``staleRef``,
     ``needsUserInteraction``, ``unsupported`` (the ``PIM:<code>`` markers of
     the scripts; every other failure is ``unavailable`` and the worker emits
     only structured non-message metadata (``type`` = exception type name and
     hex ``hr`` = numeric ``HResult`` when available, never
     ``$_.Exception.Message``), which the host logs at Warning level as an
     unmatched worker error so it is visible without enabling Debug logging;
     for known ``PIM:<code>`` markers the host logs only the marker code at
     Debug level). The worker writes nothing else to stdout; raw stderr and
     raw exception messages are never logged or passed back to the caller.
   * Every request runs in its own script scope, so no variable of one request
     reaches the next; only the Outlook session object is kept.

   **Session and limits:**

   * The session helper replaces ``ATTACH_SNIPPET``: it checks the kept object
     with a cheap property read, re-attaches with ``GetActiveObject`` when the
     check fails, and starts Outlook with ``New-Object -ComObject`` only when
     ``background`` is not ``true``; otherwise it fails with ``PIM:unavailable``.
   * The limit is chosen when the request is sent: ``BACKGROUND_TIMEOUT_MS`` for
     ``background: true``, else ``ATTACH_TIMEOUT_MS`` when Outlook runs
     (``timeoutFor``, unchanged) and ``START_TIMEOUT_MS`` when it does not; the
     operation may raise it as today (``getScopeStatus`` budget, attachment
     size). The timer starts at the write to stdin.
   * Requests wait in a first-in first-out queue and exactly one is on the wire.

   **Faults and lifetime:**

   * One rule for every fault: timeout, process exit or ``error`` event, stdin
     write failure, a stdout line that is not a JSON object or carries another
     ``id``, and a COM disconnect during the request (reported by the worker as
     ``unavailable``) all kill the process, reject the request on the wire with
     ``PimError('timeout')`` or ``PimError('unavailable')``, and leave the queue
     to a new process. A request that was sent is never sent again.
   * ``IDLE_MS = 60_000``: after each response an unref'd timer is armed; when
     it fires with an empty queue the worker exits, releasing the Outlook
     session (a held reference keeps a closed Outlook process alive).
   * ``dispose()`` kills the process, clears the timer and rejects every waiting
     request with ``PimError('unavailable')``; the provider calls it when
     ``jarvis.outlook.enabled`` becomes ``false`` and in ``deactivate()``
     (synchronous kill, so no ``powershell.exe`` remains).
   * On a non-Windows platform ``request`` rejects with
     ``PimError('unavailable')`` before any spawn.

   **Acceptance Criteria:**

   * AC-1: Two sequential requests start one process; a request after an idle
     exit or a fault starts a new one.
   * AC-2: A second request is written only after the response to the first
     arrived, and responses are matched by ``id``.
   * AC-3: An input value with quotes, a backslash and a line break arrives
     unchanged in the operation, and it appears in neither the command line nor
     the script text.
   * AC-4: A request that exceeds its limit rejects with ``timeout`` and kills
     the process; a request waiting behind it completes on a new process; the
     waiting time does not count against its limit.
   * AC-5: A process exit, a non-JSON line, a foreign ``id`` and a worker-reported
     COM disconnect each reject the request with ``unavailable`` (``timeout`` for
     a limit), are not resent, and the next request succeeds on a new process.
   * AC-6: After ``IDLE_MS`` without a request the process exits; ``dispose()``
     kills it and rejects waiting requests with ``unavailable``; neither leaves
     a process behind.
   * AC-7: With ``background: true`` and no running Outlook the request rejects
     with ``unavailable`` and Outlook stays closed; on a non-Windows platform no
     process is started.
   * AC-8: On a live Outlook, a second ``listMessages`` in a row completes
     faster than a call with a cold PowerShell and COM session, and a call after
     Outlook was closed and started again succeeds or rejects with
     ``unavailable``, never hangs.



.. design:: Outlook Mail Write Operations (COM Bridge)
   :id: DES_OLK_MAILWRITE
   :status: implemented
   :details: REQ_OLK_MAILWRITE; REQ_PIM_MAILWRITE
   :links: DES_PIM_MAILWRITE; DES_OLK_MAILREAD; DES_OLK_MAILDISCOVER; DES_PIM_API

   **Description:**
   ``packages/pim-outlook-com/src/OutlookMailFacet.ts`` implements the write
   operations of ``DES_PIM_MAILWRITE`` and lists their capabilities in
   ``capabilities.mail`` of provider ``outlook``. Execution, timeouts, Outlook
   attach and start, item references, scope mapping, the S/MIME pre-check and
   error mapping are those of ``DES_OLK_MAILREAD``; this spec adds what is
   specific to writing. ``assignScope`` and ``ensureScope`` below are the
   operations by folder; ``DES_OLK_SCOPEMODE`` defines them for categories.

   **Write sequence (``setRead``, ``setFlag``):**

   1. Resolve the item as in ``DES_OLK_MAILREAD``; read ``MessageClass``; an
      ``IPM.Note.SMIME*`` item rejects with ``needsUserInteraction`` before it is
      opened.
   2. Open a fresh item with ``GetItemFromID(EntryID, StoreID)``, record
      ``UnRead``, change only the named property, ``Save()``, then
      ``Close(olDiscard)`` so that a cached Exchange mailbox flushes the change.
   3. Open the item once more and read back ``UnRead``, ``FlagStatus`` and
      ``TaskDueDate`` through property reads only (no ``Display``; the body is
      read only for the ``preview`` of the returned summary, never written),
      restoring ``UnRead`` to the recorded value when a flag change
      altered it and the request was not ``setRead``; compare with the request;
      a difference rejects with ``unavailable``.
   4. Return the ``MailSummary`` built from the read-back.

   **Operations:**

   * ``setRead``: writes ``UnRead = !read``.
   * ``setFlag``: ``open`` marks the item as a follow-up (``FlagStatus = 2``) and
     with ``dueDate`` sets ``TaskStartDate`` and ``TaskDueDate`` to that date;
     ``complete`` sets ``FlagStatus = 1``; ``clear`` calls ``ClearTaskFlag()``.
     The Developer verifies each against live Outlook and records deviations
     in the Contract.
   * ``assignScope``: resolves the target as ``Inbox.Folders[scope]`` of the
     store of the item (never creating it; missing: ``notFound``; ``@Inbox`` and
     ``@Sent``: ``unsupported``), calls ``Move(target)`` on the item and, because the move
     changes the ``EntryID``, builds the returned ``ref`` from the moved item
     (``m:<Message-ID>`` where present, else the fallback handle of the new
     ``EntryID``, ``DES_OLK_MAILREAD``) and reads the
     state back from it. A "message has been changed" COM error is retried up
     to three times with a pause of about 500 ms, then rejects with
     ``unavailable``. An item already in the target folder is returned as is.
   * ``setRead``, ``setFlag`` and ``assignScope`` first compare the folder of the
     item with the Sent Items folder of its store (by ``EntryID`` of the folder)
     and reject a mail of the Sent Items folder with ``unsupported`` before
     opening it for change.
   * ``ensureScope``: finds ``Inbox.Folders[scope]``; when missing and not
     ``dryRun``, ``Folders.Add(scope, olFolderInbox-type mail folder)``; the
     result reports ``exists`` (before) and ``created``. ``account`` defaults to
     the default store.
   * ``createReplyDraft``: opens a fresh item, calls ``Reply()`` or
     ``ReplyAll()``, adds ``cc`` recipients via ``AddRecipients`` (no
     ``GetInspector`` call — classic Outlook already populates the default
     signature on ``Reply()``/``ReplyAll()``), and when ``BodyFormat == 2``
     (``olFormatHTML``) and ``HTMLBody`` contains a ``<body...>`` tag, inserts
     the HTML-encoded reply text (``\r?\n`` converted to ``<br>``, leading and
     double spaces as ``&#160;``) into the empty first compose paragraph after
     ``<body>`` so the text inherits the User's reply font without extra blank
     lines (falling back to a ``<div>...</div><br>`` right after ``<body>``
     when no empty first paragraph exists); otherwise prepends plain text to
     ``Body``. Calls ``Save()`` and ``Close(olDiscard)`` of the draft, never
     ``Send()``, reads the draft back (subject, recipients, ``ref``) and
     returns it. The original keeps its ``UnRead`` value.
     **Verification note:** verified live on classic Outlook (English UI, read
     Inbox mail with signature); reply-all, a profile without signature, and
     non-English UI remain to be covered during ``User Validation``.
   * ``createForwardDraft``: opens a fresh item, calls ``Forward()``, adds each
     ``to`` address with ``Recipients.Add`` (type ``olTo``) and each ``cc``
     address (type ``olCC``), calls ``Recipients.ResolveAll()`` and, when any
     recipient is not resolved, closes the draft with ``olDiscard`` without
     ``Save()`` and rejects with ``unsupported`` naming ``to`` or ``cc``. Without
     failure it writes ``body`` as plain text above the forwarded text
     (``Forward()`` keeps the original body and attachments), ``Save()`` and
     ``Close(olDiscard)`` of the draft, never ``Send()``, reads the draft back
     (recipients, attachment count equal to the original's, ``ref``) and returns
     it; a differing read-back rejects with ``unavailable``. The original keeps
     its ``UnRead`` value. The ``cc`` of ``createReplyDraft`` is added the same
     way after ``Reply()``/``ReplyAll()``, before ``Save()``. An S/MIME original
     rejects with ``needsUserInteraction`` before opening.
   * ``reveal``: opens the item and calls ``Display()``; Outlook is started
     when not running. A locked ``IPM.Note.SMIME*`` item (unlock probe of
     ``DES_OLK_MAILREAD``) rejects with ``needsUserInteraction`` before opening
     unless the input ``unlock`` is ``true``; then ``Display()`` runs and Outlook
     asks the User for the unlock or PIN itself, within the call's time limit (a
     ``timeout`` message tells that the dialog may still be open). An unlocked item
     is displayed without ``unlock``.
   * A ``timeout`` rejects with a message that the change may have been applied.
   * The reply ``body`` and every other input travel in the request input of
     the worker (``DES_OLK_WORKER``) as JSON; the body is limited to 20000 characters by the tool.
   * Provider diagnostics log operation, outcome and elapsed time at Debug
     level, never subjects, addresses or text.

   **Acceptance Criteria:**

   * AC-1: ``setRead`` and ``setFlag`` on an unread mail leave its ``UnRead``
     and the other property as before, and the returned summary equals a fresh
     ``getMessage`` of the mail without its ``body``.
   * AC-2: A write whose read-back differs from the request rejects with
     ``unavailable``; no write returns success without the read-back.
   * AC-3: ``assignScope`` returns a ``ref`` that resolves to the moved mail in
     the target folder, refuses ``@Inbox`` and ``@Sent``, does not create a missing folder and
     retries a "message has been changed" conflict at most three times.
   * AC-4: ``ensureScope`` creates a missing folder directly under the default
     Inbox once and reports ``created: true``; a second call reports
     ``exists: true`` and ``created: false``; ``dryRun`` creates nothing.
   * AC-5: ``createReplyDraft`` and ``createForwardDraft`` leave a saved draft with the text above the
     quoted original and nothing in the sent items; ``packages/pim-outlook-com``
     contains no call that sends a mail and none that deletes a mail or folder.
   * AC-6: Every write operation on an S/MIME mail rejects with
     ``needsUserInteraction`` without opening the item; ``reveal`` does so too unless
     ``unlock`` is ``true`` or a window already shows the mail.
   * AC-7: No input value, including the reply text, appears in the script text.
   * AC-8: On a non-Windows platform, and with ``background: true`` and no
     running Outlook, every write operation rejects with ``unavailable``.
   * AC-9: ``setRead``, ``setFlag`` and ``assignScope`` on a mail of the Sent
     Items folder reject with ``unsupported`` and the mail keeps ``UnRead``, flag
     and folder.
   * AC-10: ``createForwardDraft`` of a mail with two attachments leaves a saved
     draft with the requested ``to`` and ``cc``, the text above the original
     and both attachments, and nothing in the sent items; the original keeps its
     ``UnRead``; the returned ``ref`` works for ``reveal``.
   * AC-11: ``createForwardDraft`` with an unresolvable address rejects with
     ``unsupported`` and leaves no draft; with an S/MIME original it rejects with
     ``needsUserInteraction`` without opening it; a meeting invitation can be
     forwarded.
   * AC-12: ``createReplyDraft`` with ``cc`` leaves a draft whose copy
     recipients include the addresses; without ``cc`` it behaves as before.


.. design:: Outlook Mail Attachments (COM Bridge)
   :id: DES_OLK_MAILATTACHMENT
   :status: implemented
   :details: REQ_OLK_MAILATTACHMENT; REQ_PIM_MAILATTACHMENT
   :links: DES_PIM_MAILATTACHMENT; DES_OLK_MAILREAD; DES_OLK_MAILWRITE; DES_PIM_API

   **Description:**
   ``packages/pim-outlook-com/src/OutlookMailFacet.ts`` returns attachment
   metadata from ``getMessage`` and implements ``saveAttachment`` of
   ``DES_PIM_MAILATTACHMENT``; ``saveAttachment`` is listed in
   ``capabilities.mail`` of provider ``outlook``. Execution, timeouts (60 000 ms
   for ``saveAttachment``), Outlook attach and start, item references, the
   S/MIME pre-check and error mapping are those of ``DES_OLK_MAILREAD``.

   **Metadata (``getMessage``):** for each ``item.Attachments`` entry ``i``
   (1-based): ``id`` is ``i`` as a string; ``fileName`` is ``FileName`` (else
   ``DisplayName``); ``size`` is ``Size``; ``contentType`` is
   ``PR_ATTACH_MIME_TAG`` (``http://schemas.microsoft.com/mapi/proptag/0x370E001F``)
   when present, else derived from the extension, else omitted; ``isInline`` is
   ``true`` when ``PR_ATTACHMENT_HIDDEN`` (``0x7FFE000B``) is ``true`` or
   ``PR_ATTACH_CONTENT_ID`` (``0x3712001F``) is not empty, and the attachment is
   an image: ``contentType`` starting with ``image/``, else (no type) an
   extension of ``png``, ``jpg``, ``jpeg``, ``gif``, ``bmp``, ``tif``, ``tiff``,
   ``webp``, ``svg``, ``emf`` or ``wmf``. Every other attachment (PDF, Office
   and any unknown type) has ``isInline`` ``false`` even with a Content-ID or
   the hidden flag, because mail programs flag embedded documents that way.
   ``saveAttachment`` does not look at ``isInline``. Only property reads
   through ``PropertyAccessor`` are made; no attachment is saved, opened or
   displayed. The Developer verifies the ``isInline`` rule on live mails with a
   signature image, an embedded picture and a plain file, and records deviations
   in the Contract.

   **``saveAttachment`` sequence:**

   1. Resolve the item and check ``MessageClass`` as in ``DES_OLK_MAILWRITE``;
      ``IPM.Note.SMIME*`` rejects with ``needsUserInteraction`` before opening.
   2. Open a fresh item, record ``UnRead``, find ``Attachments.Item(id)``; an id
      that is not an integer in range rejects with ``notFound``.
   3. Refuse before saving: ``Type`` ``olByReference`` (4) or ``olOLE`` (6) with
      ``unsupported``; ``Size`` above ``maxBytes`` or an extension of the run-code
      set with ``unsupported``.
   4. Reduce the name and pick the free path as in ``DES_PIM_MAILATTACHMENT``
      (an embedded mail item (``olEmbeddeditem`` 5) gets the extension ``.msg``);
      call ``Attachment.SaveAsFile(path)``; check that the file exists and take
      its size.
   5. Close the item discarding changes, restore ``UnRead`` when it changed, and
      return ``{ path, fileName, size, contentType }``.

   The target ``directory``, ``attachmentId`` and ``maxBytes`` travel in the
   request input of the worker (``DES_OLK_WORKER``). Diagnostics log operation, outcome and elapsed time
   at Debug level, never subjects, attachment names or paths.

   **Acceptance Criteria:**

   * AC-1: ``getMessage`` of a mail with a signature image and a PDF returns two
     attachments, the image with ``isInline: true`` and the PDF with
     ``isInline: false``, and a mail without attachments returns ``[]``; no
     attachment is saved or opened and ``UnRead`` is unchanged.
   * AC-2: ``saveAttachment`` writes one file in ``directory`` whose size equals
     the reported ``size``; the mail's ``UnRead``, flag and folder are unchanged.
   * AC-3: An id outside the collection rejects with ``notFound``; a moved mail
     with ``staleRef``; an S/MIME mail with ``needsUserInteraction`` without
     opening the item.
   * AC-4: A reference or OLE attachment, an attachment above ``maxBytes`` and
     an extension of the run-code set reject with ``unsupported`` and leave no
     file.
   * AC-5: A second save of the same attachment into the same directory yields
     ``name (2).ext`` and leaves the first file intact.
   * AC-6: No input value appears in the script text; the script contains no
     ``Display``, ``Open``, ``Send``, ``Delete`` or ``Start-Process`` call on an
     attachment.
   * AC-7: On a non-Windows platform, and with ``background: true`` and no running
     Outlook, ``saveAttachment`` rejects with ``unavailable``.
   * AC-8: A PDF, a DOCX and an XLSX with a Content-ID or the hidden flag
     return ``isInline: false`` and can be saved; a PNG with a Content-ID
     returns ``true``; a PNG without Content-ID and hidden flag returns ``false``.


.. design:: Outlook Calendar Facet (COM Bridge)
   :id: DES_OLK_CALENDAR
   :status: implemented
   :details: REQ_OLK_CALENDAR; REQ_PIM_CALENDAR
   :links: DES_PIM_CALENDAR; DES_OLK_MAILREAD; DES_OLK_WORKER; DES_OLK_SETTINGS; DES_PIM_API

   **Description:**
   ``packages/pim-outlook-com/src/OutlookCalendarFacet.ts`` implements
   ``CalendarFacet`` of ``DES_PIM_CALENDAR`` and ``OutlookProvider.ts`` lists
   ``calendars``, ``list``, ``get``, ``reveal``, ``timeZones``,
   ``resolveParticipants``, ``create``, ``update``, ``delete``, ``setScope``,
   and ``setCategories`` in ``capabilities.calendar`` of provider ``outlook``.
   Execution, Outlook attach and start, the account handle, the error mapping
   and the diagnostics rules are those of ``DES_OLK_MAILREAD`` and
   ``DES_OLK_WORKER``; every call runs one fixed operation script in the
   persistent worker with its input as one JSON document. Write scripts call
   ``Save()`` (never ``Send()`` or ``Display()``), verify
   ``LastModificationTime`` against ``expectedModified`` (``staleRef``), reject
   ``update``/``delete`` on items with participants (``needsUserInteraction``),
   and re-read the item after save. Read model adds ``reminderMinutes``,
   ``meetingStatus``, ``hasParticipants``, ``lastModified``,
   ``startTimeZone``, ``endTimeZone``, and ``seriesRef``. There is no setting
   of its own: the facet exists while ``jarvis.outlook.enabled`` is ``true``.

   **Internal view-only send/respond bridge:** sending (``Send to
   participants``: Teams link via ``Display()`` without minimizing when
   requested, then ``Save()`` → ``Close(0)`` → reread → headless ``Send()``
   confirmed by ``PidLidOwnerCriticalChange``; single occurrences send directly
   without Teams link), cancellation send, and invitation responses (``Accept`` /
   ``Tentative`` / ``Decline``) live on a non-exported host-only bridge invoked
   solely by ``CalendarViewProvider`` (or host-owned auto-send when enabled in
   ``globalState``).

   * **Recipient diff on send (S4):** diff live ``Recipients`` against desired
     ``participants`` by normalized SMTP/resolved address — keep the organizer
     self-entry untouched, remove attendees dropped from the list, add newly
     added attendees, and call ``Resolve()`` before ``Send()``. Never blindly
     append duplicates.
   * **Durable ``targetKey`` resolution (S3):** resolve stored waiting items
     across extension reloads using ``targetKey`` (``account`` / ``StoreID`` +
     ``EntryID`` + optional ``occurrenceStart``) via ``GetItemFromID`` rather
     than relying on ephemeral in-memory ``ItemRef`` handles.
   * **Wall-clock-in-zone fields (K185, S4):** read ``StartInStartTimeZone``
     and ``EndInEndTimeZone`` (``yyyy-MM-ddTHH:mm:ss``) alongside
     ``StartTimeZone.ID`` / ``EndTimeZone.ID`` so the panel displays true
     foreign wall-clock time without local-offset confusion.

   **Online meeting / Teams send path (verified 2026-12-24 / 2026-12-25):**
   Live probes showed that (1) ``Display()`` alone does **not** add a Teams
   link to an already-saved or sent item, and (2) calling ``Send()`` while the
   item window is open prompts (e.g. no-location or past-date warnings) and
   returns normally even after ``Don't Send``, risking placeholder deletion when
   nothing went out. The send script therefore:

   * Copies a non-recurring ``newMeeting`` placeholder
     (``RecurrenceState == 0``) to a fresh item, leaving the placeholder
     untouched until the send is confirmed. A recurring series is **never**
     copied (a copy loses the recurrence) and goes out as itself.
   * Diffs live ``Recipients`` against desired ``participants`` (keeping the
     organizer self-entry) and defaults an empty ``Location`` to
     ``Online meeting`` when ``teamsMeeting`` is requested (avoiding Outlook's
     no-location prompt).
   * For a single occurrence (``RecurrenceState >= 2``), rejects adding a new
     Teams link (an occurrence cannot be reread by its series ``EntryID``) and
     sends directly with ``Send()`` when no new link is needed.
   * For non-occurrence items needing a Teams link, calls ``Display()`` without
     minimizing, presses the localized ``Teams Meeting`` ribbon button via UI
     Automation (reading the button name from the installed Teams add-in
     language files, waiting 4 s before pressing, **20 s** total deadline),
     checks for content changes while allowing the Exchange organizer
     self-entry, and restores title/times before ``Close(1)`` on abort.
   * Sends non-occurrence items **headless** after the Teams/content check:
     ``Save()`` → if shown, ``Close(0)`` and wait 3 s → reread via
     ``GetItemFromID`` → snapshot ``PidLidOwnerCriticalChange``
     (``{6ED8DA90-450B-101B-98DA-00AA003F1305}/001A0040``) → ``Send()`` → poll
     ``PidLidOwnerCriticalChange`` up to 6 times (500 ms apart).
   * Confirms the send **only** when ``PidLidOwnerCriticalChange`` changed:
     if confirmed and a placeholder exists, delete the placeholder; if
     unconfirmed and a placeholder exists, delete the temporary copy and keep
     the placeholder; if unconfirmed without a placeholder, keep the saved
     change in Outlook and tell the User to check it there before sending
     again.

   ``getEvent`` also marks ``onlineMeeting = true`` when ``body`` contains a
   Teams join link so those notes stay read-only.

   .. mermaid::

      flowchart TD
          Start["sendWaiting(waitingId)"] --> Copy{"newMeeting &<br/>non-recurring?"}
          Copy -- "Yes" --> MakeCopy["Copy placeholder to fresh item"]
          Copy -- "No" --> Diff["Diff Recipients<br/>(keep organizer self-entry)"]
          MakeCopy --> Diff
          Diff --> Loc{"Online meeting &<br/>empty Location?"}
          Loc -- "Yes" --> SetLoc["Set Location = 'Online meeting'"]
          Loc -- "No" --> WantTeams{"Needs Teams link?"}
          SetLoc --> WantTeams
          WantTeams -- "Yes (occurrence)" --> Abort["Return JSON error<br/>(placeholder untouched)"]
          WantTeams -- "Yes (non-occurrence)" --> Disp["Display(), press Teams button<br/>(20 s wait), check content"]
          Disp --> Ok{"Link ok &<br/>unchanged?"}
          Ok -- "No" --> Restore["Restore title/times, Close(1)"] --> Abort
          Ok -- "Yes" --> Headless["Save(), Close(0), reread,<br/>record PidLidOwnerCriticalChange"]
          WantTeams -- "No (occurrence)" --> Direct["item.Send()"] --> Done["Return JSON result (no exit 0)"]
          WantTeams -- "No (non-occurrence)" --> Headless
          Headless --> Send["item.Send(), poll<br/>PidLidOwnerCriticalChange (6x 500 ms)"]
          Send --> Confirmed{"Stamp changed?"}
          Confirmed -- "Yes" --> DelPh["Delete placeholder if any"] --> Done
          Confirmed -- "No (copy)" --> DelCopy["Delete copy, keep placeholder"] --> Abort
          Confirmed -- "No (existing)" --> KeepSaved["Keep saved change, warn User"] --> Abort

   * **Worker safety (C3 invariant):** PowerShell scripts running inside the
     persistent Outlook worker **MUST NEVER** call ``exit 0`` or ``exit``;
     return a structured JSON error object so the worker stays alive.

   **Verified Outlook COM behaviors (``hw-outlook-com``, 2026-12-24):**

   * **Time zones (K185):** ``$ol.TimeZones`` provides 144 Windows Time Zone
     IDs (``ID``, ``Name``, ``Bias``). Assigning ``StartTimeZone`` reinterprets
     the wall-clock time (e.g. local ``14:00`` becomes ``14:00`` EST =
     ``20:00`` local) and shifts ``End`` to preserve duration. Always set
     ``StartTimeZone`` / ``EndTimeZone`` **before** assigning
     ``StartInStartTimeZone`` / ``EndInEndTimeZone`` (or convert explicitly
     before assigning ``Start`` / ``End``) and verify via read-after-write.
   * **All-day across DST:** ``AllDayEvent = $true`` across Europe/Berlin
     spring-forward (``2027-03-27`` to ``2027-03-29``) preserved exact
     midnight-to-midnight dates and ``Duration = 2880``.
   * **Body / RTFBody:** ``AppointmentItem`` has ``BodyFormat`` but **no**
     ``HTMLBody``; formatting and online-meeting blocks live in ``RTFBody``.
     Keep online-meeting and truncated descriptions read-only and send ``body``
     only when changed.
   * **Recipient resolution:** ``ns.CreateRecipient(q).Resolve()`` returns
     ``false`` for unknown bare names, but ``true`` for any syntactically valid
     SMTP address (even nonexistent domains). Mark syntax-invalid addresses and
     unresolved bare names red and block sending.
   * **Recurring exceptions:** after moving an occurrence,
     ``GetOccurrence(originalDate)`` throws; resolve occurrences via
     ``EntryID`` + ``Start`` or ``IncludeRecurrences = $true``. Late-bound
     PowerShell ``Exceptions.Count`` returned ``0`` even when an exception
     existed, so do not rely on ``Exceptions.Count`` to guarantee lossless
     whole-series edits; warn the User on whole-series time changes.
   * **Deferred to Acceptance Testing (untested live scenarios):**
     (1) series/occurrence send paths, (2) shared store calendars,
     (3) German Outlook UI, (4) offline Outbox behavior, (5) cancellation send
     from code, and (6) Object Model Guard prompts under non-default AV/policy
     settings.

   The added display fields (``categories``, ``hasAttachments``, ``attendees``,
   ``onlineMeeting``) serve the Calendar view (``DES_PIM_CALENDARVIEW``).

   **Calendars:** per store of ``accounts()`` whose ``GetDefaultFolder(9)``
   succeeds, ``@Default`` is that folder and every direct child folder whose
   ``DefaultItemType`` is ``1`` (appointment) is a calendar named by its folder
   name. Other stores, shared calendars and deeper folders are out of scope
   (residual). A ``calendar`` that names no folder yields an empty list.

   **``listEvents``:**

   * For each folder of the target: ``$items = $folder.Items``;
     ``$items.Sort('[Start]')``; ``$items.IncludeRecurrences = $true``; then
     ``$items.Restrict("[Start] < 'T' AND [End] > 'F'")`` with ``T`` and ``F`` the
     window bounds formatted with the current culture's ``'g'`` pattern (the
     short date and short time of the User's Windows setting, which Outlook
     parses), ``F`` rounded down and ``T`` rounded up to the minute. The order
     (sort, include, restrict) is required, or Outlook returns the series
     master only or never ends.
   * The collection is enumerated with ``GetFirst()`` and ``GetNext()``; the
     script never reads ``.Count``, which is unbounded for a series without end.
     Each item is re-checked on the exact bounds (overlap, or start inside the
     window for a zero-length item) and dropped when it fails; enumeration stops
     after ``CALENDAR_FETCH_CAP + 1`` accepted items, and the extra one sets
     ``truncated``. Folders are merged, ordered by ``start`` then ``end`` and cut
     to the cap.
   * Fields: ``subject`` ``Subject``; ``location`` ``Location``; ``organizer``
     ``{ name: Organizer, address: '' }`` or ``null`` for an item without
     organizer; ``allDay`` ``AllDayEvent``; ``busyStatus`` ``BusyStatus``
     (0 free, 1 tentative, 2 busy, 3 outOfOffice, 4 workingElsewhere);
     ``responseStatus`` ``ResponseStatus`` (0 none, 1 organized, 2 tentative,
     3 accepted, 4 declined, 5 notResponded); ``sensitivity`` ``Sensitivity``
     (0 normal, 1 personal, 2 private, 3 confidential); ``recurring`` is
     ``RecurrenceState -ne 0``.
   * Time: ``Start`` and ``End`` are formatted ``yyyy-MM-ddTHH:mm:ss`` plus the
     offset of ``[TimeZoneInfo]::Local`` at that instant, so a daylight-saving
     change inside the window yields two offsets. An all-day item yields
     ``yyyy-MM-dd`` of ``Start`` and of ``End`` (Outlook stores the next midnight
     as ``End``). Residual: an Outlook time zone setting that differs from the
     Windows one shifts events by the difference.
   * ``scope``: ``Categories`` is split at the list separator of the current
     culture and at ``,``, each entry trimmed; the first entry that starts with
     ``CATEGORY_PREFIX`` (imported from ``OutlookScopeSync.ts``; case-sensitive,
     no hardcoded literal or length) and has a non-empty rest gives ``scope`` =
     the rest, trimmed. The convention is that of the Outlook category scope
     mapping of ``jarvis-pim-outlook-com`` (``REQ_OLK_SCOPEMODE``); the
     calendar reads it independently of the folder and category switches of that
     mapping and never writes a category.
   * ``categories``: all entries of the split ``Categories`` string (the ``scope``
     entry included). ``hasAttachments`` is ``Attachments.Count -gt 0``.
     ``attendees``: ``RequiredAttendees`` and ``OptionalAttendees`` (strings of
     display names) split at ``;``, trimmed, empty entries dropped, at most 10.
     ``onlineMeeting``: ``true`` when ``Location`` contains a join URL or one of the
     words ``Teams``, ``Zoom``, ``Webex``, ``Meet`` or ``Skype`` (case-insensitive);
     residual: an online meeting whose link is only in the body is not
     recognised. Developer: if Outlook offers a cheap, reliable online-meeting flag
     on the item, use it in addition and record it in the code header. Each of
     the four is read in its own ``try`` so that an unreadable property gives
     ``[]`` or ``false`` for that item only.
   * ``ref``: ``account`` is ``accountHandle(StoreID)`` of ``DES_OLK_MAILREAD``;
     ``id`` is ``c:`` plus the first 10 lowercase hex digits of the SHA-256 of
     ``EntryID + '|' + start`` (``start`` the occurrence start in UTC, ``Z``
     form), minted in ``OutlookCalendarFacet.ts`` and kept in a bounded
     in-memory map (2 000 entries, oldest dropped) from handle to
     ``{ EntryID, start }`` that is separate from the mail handles; a handle that
     would collide with a different pair gets two more digits. An unknown
     handle rejects with ``staleRef``.

   **Resolving a ``ref`` (``getEvent``, ``revealEvent``):** look up the pair,
   ``GetItemFromID(EntryID, StoreID)``; a missing item rejects with
   ``staleRef``; an item whose ``MessageClass`` is not ``IPM.Appointment`` rejects
   with ``notFound``. When the item is a series master (``RecurrenceState`` 1),
   take ``GetRecurrencePattern().GetOccurrence(start)`` (local ``start``); when
   that fails reject with ``staleRef``. Otherwise the item must have the stored
   ``start``, else ``staleRef``. Live Outlook decides whether an occurrence of
   the expanded collection carries the ``EntryID`` of the master or its own; the
   Developer records the finding in the Contract and the rule above covers both.

   **``getEvent``:** the summary plus ``Body`` cut to 20 000 characters
   (``bodyTruncated``), ``organizer`` with its SMTP address resolved the way
   ``DES_OLK_MAILREAD`` resolves a sender, and the first 100 entries of
   ``Recipients``: ``Name``, SMTP address (resolved, else ``Address``), ``Type``
   (1 required, 2 optional, 3 resource) and ``MeetingResponseStatus`` with the
   mapping of ``responseStatus``; ``attendeesTruncated`` when more existed.

   **``revealEvent``:** resolves the ``ref`` and calls ``Display()``; it starts
   Outlook when it is not running (no ``background``), saves nothing and changes
   nothing.

   **Limits:** ``listEvents`` 60 000 ms; ``getEvent`` and ``revealEvent`` 30 000 ms
   when Outlook runs and 60 000 ms when it has to start; ``background: true`` and
   no running Outlook rejects with ``unavailable``. Diagnostics log operation,
   outcome, folder and item counts and elapsed time at Debug level, never
   subjects, locations, names or addresses.

   **Acceptance Criteria:**

   * AC-1: ``listCalendars`` returns ``@Default`` for a store with a calendar,
     the direct child appointment folders by name, and nothing for a store
     without a calendar.
   * AC-2: A weekly series that began six weeks before the window and has no end
     yields exactly its occurrences inside a one-week window, the script reads
     no ``.Count``, and an occurrence moved to another day appears there while a
     removed one is absent.
   * AC-3: An all-day appointment yields dates with ``end`` the first day after
     it; a timed appointment yields the offset valid on its date, also across a
     daylight-saving change.
   * AC-4: An appointment with category ``<prefix>Test1`` (e.g. ``* Test1``)
     yields ``scope`` ``Test1``; one with only ``<prefix>`` (trimmed) or
     without such a category (including legacy ``'Jarvis: Test1'``) yields no
     ``scope``; no category is written.
   * AC-5: Occurrences of one series have different ``ref`` values; ``getEvent``
     of each returns that occurrence; a ``ref`` after an extension reload rejects
     with ``staleRef``; the ``ref`` of a mail rejects with ``notFound``.
   * AC-6: ``getEvent`` returns the body cut at 20 000 characters with
     ``bodyTruncated`` and at most 100 attendees with the roles and responses
     mapped.
   * AC-7: The operation scripts contain no ``Save``, ``Send``, ``Delete``,
     ``Move``, ``Respond``, ``Copy`` or ``SaveAs`` call and no assignment to a
     property of an item, and only the ``revealEvent`` script contains
     ``Display``; after the operations every appointment, category and folder is
     as before.
   * AC-8: On a non-Windows platform, and with ``background: true`` and no running
     Outlook, every operation rejects with ``unavailable``; a ``listEvents`` over
     the limit rejects with ``timeout`` and the worker restarts
     (``DES_OLK_WORKER``).
   * AC-9: On a live Outlook, a running recurring event that started before the
     window is returned for a window that lies entirely after its first
     occurrence (``hw-outlook-com``).

   **Residuals (USER REVIEW REQUIRED):** shared and other-store calendars and
   calendars nested deeper than the direct children of the default calendar are
   not covered; the Outlook time zone setting must equal the Windows one; a
   category name that itself contains a comma is split.


.. design:: Outlook Mail Scope Mapping by Folder and Category
   :id: DES_OLK_SCOPEMODE
   :status: implemented
   :details: REQ_OLK_SCOPEMODE
   :links: DES_OLK_MAILREAD; DES_OLK_MAILDISCOVER; DES_OLK_MAILWRITE; DES_OLK_ACTORMAIL; DES_OLK_SETTINGS; DES_OLK_WORKER; DES_PIM_IMAILPROVIDER; DES_OLK_SCOPESYNC

   **Description:**
   ``packages/pim-outlook-com/src/OutlookMailFacet.ts`` and
   ``OutlookActorMail.ts`` derive and assign the ``scope`` of a mail by folder, by
   category or by both. The code that knows categories stays inside
   ``packages/pim-outlook-com``; ``packages/pim`` and the Actors see only
   ``scope`` (``DES_PIM_IMAILPROVIDER`` is unchanged).

   **Setting definitions** (``"Features"`` group of
   ``packages/pim-outlook-com/package.json``):

   .. code-block:: json

      {
        "jarvis.outlook.scope.useFolders": {
          "type": "boolean",
          "default": true,
          "description": "Recognise the mail of an Actor by the mail folder with the Actor's name directly under the Inbox. At least one of useFolders and useCategories must be on; if both are off, folders are used. Only effective when jarvis.outlook.enabled is true."
        },
        "jarvis.outlook.scope.useCategories": {
          "type": "boolean",
          "default": false,
          "description": "Recognise the mail of an Actor by the Outlook category '<prefix><Actor name>' (default '* <Actor name>') on mail anywhere below the Inbox, and sort existing mail in the background. Jarvis creates and changes only these categories. When both are on, the category wins over the folder. Turning it off removes nothing. Only effective when jarvis.outlook.enabled is true."
        }
      }

   **Mode resolution:** ``resolveScopeMode(cfg)`` returns ``{ folders, categories }``
   from the two settings on each operation. Both ``false`` returns
   ``{ folders: true, categories: false }`` and, once per activation, logs a
   warning and calls ``vscode.window.showWarningMessage``. The provider receives
   the resolver as a function (``() => ScopeMode``) so it has no ``vscode`` import
   beyond the extension entry.

   **Category naming and the master list:** ``CATEGORY_PREFIX = '* '`` (single
   source of truth in ``OutlookScopeSync.ts``; interpolated into
   ``SCOPE_HELPERS`` and imported by ``OutlookCalendarFacet.ts``). The category
   of scope ``X`` is ``CATEGORY_PREFIX + X``. Legacy ``'Jarvis: '`` categories
   are left untouched (neither renamed, deleted, nor migrated, and treated as
   non-Jarvis categories). **Live verification gate (``hw-outlook-com``):**
   Developer/Tester must verify ``CATEGORY_PREFIX`` live for (1)
   ``store.Categories.Add`` validity and exact ``.Name`` round-trip, (2) mail
   ``Categories`` assignment/read-back, (3) DASL ``Keywords LIKE`` matching
   accuracy and wildcard safety (no false positives on personal categories or
   unprefixed names; update ``DaslEscape`` if the prefix contains a wildcard
   in the tested engine), and (4) sorting before plain alphabetic personal
   categories in Outlook views. If ``'* '`` fails any check, choose the
   shortest safe ASCII fallback passing all four checks (avoid ``@``, which is
   reserved for ``@Inbox``/``@Sent``/``@Default``, and avoid ``_``, a SQL LIKE
   single-character wildcard; candidate order: ``'# '``, ``'~ '``, ``'. '``),
   and update ``CATEGORY_PREFIX`` and ``SCOPE_CATEGORY_PREFIX`` together. The
   master category list of
   a store is ``store.Categories`` (Outlook 2007 and later); a missing category is
   added with ``Categories.Add(name, olCategoryColorNone, 0)`` (no colour, no
   shortcut), an existing one is read and never edited. No ``Remove`` is called on
   ``Categories``. The ``Categories`` string of a mail (a list separated by comma
   or semicolon depending on the Windows list separator) is split on both,
   trimmed and, to add or remove ``CATEGORY_PREFIX + X``, written back with every
   other entry in its original order. **To confirm live:** the separator Outlook
   writes and the behaviour of the cached-mode save, recorded by the Developer in
   the Contract.

   **Derived scope** (``REQ_OLK_SCOPEMODE`` AC-5), per mail: category first
   (first ``CATEGORY_PREFIX`` entry of the ``Categories`` string), then the
   folder name for a direct child of the Inbox when folders are on, else
   ``@Inbox`` for any other mail of the Inbox hierarchy and ``@Sent`` for Sent
   Items.

   **Folder enumeration:** with categories on, ``inboxHierarchy(store)`` walks
   ``Inbox.Folders`` depth-first, at most 10 levels and 500 folders, keeping
   only folders whose ``DefaultItemType`` is ``olMailItem`` (0); it skips and logs
   once at Debug when a limit is reached. The folders are enumerated per request
   inside the script, never cached across requests.

   **Reads:**

   * ``listMessages(scope)`` and ``searchMessages``: per folder of the hierarchy a
     DASL ``Restrict`` as in ``DES_OLK_MAILDISCOVER``; for an Actor scope with
     categories on, the filter adds ``"urn:schemas-microsoft-com:office:office#Keywords"
     LIKE '%<escaped prefix + X>%'`` and every candidate is re-checked in the
     script by an exact match of the split ``Categories`` entries (``LIKE``
     wildcards in ``X`` or ``CATEGORY_PREFIX`` match only themselves). For
     ``@Inbox`` the script excludes mails that carry a ``CATEGORY_PREFIX``
     category and, with folders on, does not read the direct child folders of the
     Inbox at all (``InboxHierarchy().direct``): an uncategorized mail there has
     the derived scope of its folder, never ``@Inbox``. This holds for ``listMessages``
     (open-flag, unread and unfiltered paths alike) and for ``searchMessages``; mails in
     deeper folders without a category keep the scope ``@Inbox``. Mails deeper than
     the direct children are reached only in categories mode.
   * ``getThread`` and the resolution of a Message-ID use the same hierarchy plus
     Sent Items. The ``EntryID`` resolution of ``DES_OLK_MAILDISCOVER`` AC-2 is
     unchanged.
   * ``listScopes``: ``@Inbox``, ``@Sent`` and the union of the direct child folder
     names (folders on) and the ``CATEGORY_PREFIX`` category names of ``store.Categories``
     (categories on), each once.
   * ``getScopeStatus(names)``: iterates every store in ``$ns.Stores`` that has
     an Inbox (skipping stores without one safely), with one pass per folder of
     that store's hierarchy (folders on and categories off: only the direct
     children, as in ``DES_OLK_ACTORMAIL``). Per folder one
     ``Restrict`` (``[UnRead] = true OR [FlagStatus] >= 2``, narrowed with the
     Keywords ``LIKE`` over the requested names when categories are on); each
     returned mail is assigned its derived scope within its store, keyed by
     ``EntryID`` per store so it counts once, and only mails whose derived scope
     is a requested name are counted. Emits one entry per ``(account, scope)``
     per store with an Inbox. A folder query error marks only that store
     partial (``checked: false``) without skipping subsequent healthy stores;
     only exceeding the shared 50 000 ms clock budget of ``DES_OLK_ACTORMAIL``
     stops scanning remaining stores and marks them ``checked: false``. At the
     budget the unread state and any flags already found in the finished folders
     are returned (even when ``checked: false``). The result records the
     requested names for ``DES_OLK_SCOPESYNC``; nothing else is stored and
     nothing is written.

   **Writes** (all with the S/MIME pre-check and the Sent Items refusal of
   ``DES_OLK_MAILWRITE``):

   .. list-table::
      :header-rows: 1

      * - Mode
        - ``assignScope(ref, X)``
        - ``ensureScope(X)``
      * - folders only
        - as ``DES_OLK_MAILWRITE``
        - as ``DES_OLK_MAILWRITE``
      * - categories only
        - ``notFound`` when ``<prefix>X`` is not in ``store.Categories``; else open
          a fresh item, set ``Categories`` to the other entries plus ``<prefix>X``
          (other ``<prefix>`` entries removed), ``Save()``, ``Close(olDiscard)``,
          read back; no move, ``ref`` unchanged
        - ``Categories.Add`` when missing; ``exists`` and ``created`` of the category
      * - both
        - ``notFound`` when the category or the folder is missing; set the category
          as above, then ``Move`` as ``DES_OLK_MAILWRITE`` with its retry; a failed
          move rejects with ``unavailable`` and leaves the category
        - folder and category; ``exists`` when both existed, ``created`` when either was created

   A name with a comma or a semicolon is refused with ``unsupported`` by
   ``ensureScope`` and ``assignScope`` when categories are on.

   **Errors and logging:** as ``DES_OLK_MAILREAD``. Debug lines carry operation,
   mode, counts and elapsed time, never a subject, address, scope name or category
   name.

   **Acceptance Criteria:**

   * AC-1: With ``useFolders`` ``true`` and ``useCategories`` ``false``, no script
     reads ``Categories`` or ``store.Categories`` and every operation gives the result
     it gave before this Change.
   * AC-2: Both settings ``false`` resolves to folders only, logs one warning and
     shows one warning message per activation; no setting is changed.
   * AC-3: A change of a setting applies to the next operation without
     ``registerProvider`` being called again.
   * AC-4: With categories on, a mail below a folder two levels under the Inbox that
     carries ``<prefix>X`` is returned by ``listMessages`` and ``searchMessages`` for
     ``X``, has the scope ``X`` and is counted by ``getScopeStatus``; a mail with no
     ``<prefix>`` category in the same folder has the scope ``@Inbox``; nothing in
     Drafts, Deleted Items or Junk is read.
   * AC-5: A scope name with ``%`` or ``_`` matches only mails whose category equals
     it; no name reaches the script text.
   * AC-6: ``assignScope`` in categories-only mode leaves the folder, the unread
     state, the flag and every non-``<prefix>`` category of the mail unchanged, and
     replaces another ``<prefix>`` category; in both mode it ends with the category
     set and the mail in the folder, and a repeated call changes nothing.
   * AC-7: ``ensureScope`` creates a missing ``<prefix>X`` with no colour, never
     edits an existing category of any name, and reports ``exists`` and ``created``
     as in ``REQ_OLK_SCOPEMODE`` AC-9.
   * AC-8: The provider contains no call that deletes a category, a folder or a
     mail, and no call that renames or recolours an existing category.
   * AC-9: With 600 folders below the Inbox, the hierarchy walk stops at 500 and
     logs once; the call does not fail.
   * AC-10: With both settings on, an uncategorized mail in a direct child folder
     of the Inbox is not returned by ``listMessages`` or ``searchMessages`` with the
     scope ``@Inbox`` (open-flag, unread and unfiltered), but is by the scope of its
     folder; an uncategorized mail in a deeper folder and a mail in the Inbox itself
     are returned for ``@Inbox``; with folders off, direct child folders are read
     for ``@Inbox`` as before.


.. design:: Outlook Mail Scope Background Sync
   :id: DES_OLK_SCOPESYNC
   :status: implemented
   :details: REQ_OLK_SCOPESYNC
   :links: DES_OLK_SCOPEMODE; DES_OLK_WORKER; DES_OLK_MAILWRITE; DES_OLK_SETTINGS

   **Description:**
   ``packages/pim-outlook-com/src/OutlookScopeSync.ts`` keeps the mail of the
   known Actors in line with the scope mapping. It lives in the provider package;
   PIM and the Actors neither start it nor know it (``REQ_OLK_SCOPESYNC`` AC-10).

   **State:** ``names: Set<string>`` (set by each ``getScopeStatus`` call, replaced
   not merged), ``dirty: boolean``, ``running: boolean``, ``lastPassAt``,
   ``skip: Set<string>`` (EntryIDs that failed in the current pass). Constants:
   ``CHUNK_MAX_CHANGES = 10``, ``CHUNK_MAX_MS = 5000``, ``PASS_INTERVAL_MS = 600000``,
   ``PAUSE_BETWEEN_CHUNKS_MS = 1000``.

   **Triggers:** ``dirty`` is set when ``names`` changes, when the extension sees a
   change of ``jarvis.outlook.enabled`` or ``jarvis.outlook.scope`` and on
   ``registerProvider``. A scheduler checks every 30 seconds: when ``names`` is not
   empty, ``useCategories`` and ``jarvis.outlook.enabled`` are on, no pass is running
   and (``dirty`` or ``now - lastPassAt >= PASS_INTERVAL_MS``), it starts a pass and
   clears ``dirty``. A stopped provider stops the scheduler.

   **Pass:** repeat until a step reports no work, ``dirty`` is set again, the mode
   turned off or a step fails:

   1. Read ``ScopeMode``; if ``useCategories`` is off, end.
   2. Send one worker request ``scopeSyncStep`` with ``{ names, folders, skip }``
      (attach only, ``background: true``; the 30 000 ms limit applies; the worker
      is shared, so a queued tool call runs between two steps). The script
      searches for work and makes up to ``CHUNK_MAX_CHANGES`` changes in at most
      ``CHUNK_MAX_MS``, then returns ``{ changed, failed: [EntryID], more: boolean }``.
   3. Add ``failed`` to ``skip``; wait ``PAUSE_BETWEEN_CHUNKS_MS``; when ``dirty``
      became true, end the pass without a further step; the next pass starts under the
      new settings.

   **Work queries in the script** (per name ``X``, no state kept between steps; the
   work that is left is found again by restriction, so there is no cursor):

   * Label: ``Restrict`` the direct child folder ``X`` of the Inbox for mails
     without the Keywords entry ``<prefix>X`` (``NOT (... LIKE ...)`` then an exact
     re-check); skip a mail that already carries another ``<prefix>`` category and
     is therefore moved by the file rule below, and skip any mail with two or more
     ``<prefix>`` categories. Change: add ``<prefix>X`` as in ``DES_OLK_SCOPEMODE``
     (``Save()``, ``Close(olDiscard)``).
   * File (only when ``folders`` is on): ``Restrict`` the Inbox itself and the other
     direct child folders for mails whose only ``<prefix>`` category is ``<prefix>X``;
     create the folder ``X`` when it does not exist (once per pass), then
     ``Move``. The mail's category is already set, so category-first holds.
   * Before each change the script re-reads the item, checks the message class
     (``IPM.Note*``; ``IPM.Note.SMIME*`` is skipped without opening it) and keeps
     ``UnRead``, flag and all other properties.
   * The script never calls ``Delete``, ``Send`` or ``Categories.Remove`` and never
     touches an item outside the Inbox hierarchy.

   **Audit (after the last work step of a pass):** the provider sends the worker
   request ``scopeAuditStep`` with ``{ names, seen: [EntryID], max }`` in the same
   chunk limits (at most ``CHUNK_MAX_MS``, ``background: true``, no changes at all). The
   script walks the Inbox and its direct and deeper child folders, skips Drafts, Sent
   Items, Deleted Items and Junk, and returns, for each mail whose ``Categories`` hold a
   ``<prefix>`` entry and that either has two or more such entries (conflict, the names in
   ``candidateScopes``) or one whose name is not in ``names`` (orphan, ``orphanedScope``),
   the finding ``{ entryId, kind, scopes }``, plus ``{ seen, more }``; it never reads or
   returns subject, sender or body and never calls ``Delete``, ``Send``, ``Move`` or
   ``Categories.Remove``. The provider converts the EntryIDs to ``ItemRef`` handles,
   accumulates the findings in memory over the steps (a cap of 200 findings, the rest
   counted), and after ``more: false`` compares a fingerprint (sorted ``kind``, handle
   and scopes) with the last reported one; when it differs, and only then, it calls
   ``api.reportSyncFindings({ provider, findings })`` after checking that the member
   exists. A pass that goes dirty, stops, times out or reaches ``unavailable`` reports
   nothing and keeps the old fingerprint. The fingerprint is not persisted, so a
   restart of the extension host can report an unchanged set once more.

**Finish:** a step with ``more: false`` ends the pass; the provider sets
   ``lastPassAt`` and writes one Info line with the counts of labelled, moved,
   skipped and failed mails. A ``timeout`` or ``unavailable`` ends the pass with one
   Warning line and no message to the User; ``lastPassAt`` is not set, so the next
   scheduler tick tries again after the dirty rule or the interval.

   **Acceptance Criteria:**

   * AC-1: With ``useCategories`` off, no ``scopeSyncStep`` is sent and no timer
     keeps the provider busy; with no known names the sync is idle.
   * AC-2: A pass on 25 unlabelled mails in folder ``X`` sends three steps (10, 10,
     5 changes), each ending within 5 seconds, and a fourth pass finds no work and
     changes nothing.
   * AC-3: A change of a scope setting during a pass stops it after the running step
     and starts a pass with the new settings; no step after the change uses the old
     settings.
   * AC-4: A mail with ``<prefix>A`` lying in folder ``B`` ends in folder ``A`` with
     ``<prefix>A`` when both modes are on, and stays in ``B`` when only categories are
     on; its unread state and flag are unchanged.
   * AC-5: A mail with two ``<prefix>`` categories, a mail in Sent Items and a mail
     deeper than the direct children are never moved or relabelled.
   * AC-6: A failing mail is skipped for the rest of the pass and does not stop the
     pass; the Info line counts it.
   * AC-7: A ``timeout`` of a step ends the pass with one warning; the next tick
     starts again.
   * AC-8: A mail with ``<prefix>A`` and ``<prefix>B`` and a mail with ``<prefix>Zed``
     (no Actor ``Zed``) produce one report of two findings after the pass; a
     second pass with no change reports nothing; deleting the Zed mail's category
     and passing again reports the remaining set.
   * AC-9: The audit changes no mail, folder or category, returns no subject, sender
     or body, and does not run in a pass that timed out or went dirty.
