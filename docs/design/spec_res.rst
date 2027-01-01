Resource Mutex Design Specifications
====================================

.. design:: Resource Store, Atomic Persistence, And Logging
   :id: DES_RES_STORE
   :status: implemented
   :details: REQ_RES_STATE_LOG; REQ_RES_TOOLS; REQ_RES_INSTRUCTIONS; REQ_RES_WAKEUP
   :links: DES_CFG_PATHRESOLVER

   **Description:**
   Module ``packages/core/src/engine/resources/resourceStore.ts`` owns the
   deterministic resource mutex state, YAML persistence, append-only JSONL
   operation log, and generated catalog instruction rendering. It has no
   ``vscode`` import so all state transitions, persistence, and logging are
   directly unit-testable.

   **YAML state schema (``<workspaceRoot>/.jarvis/resources.yaml``):**

   .. code-block:: yaml

      resources:
        hw-edh:
          description: Shared Extension Development Host window
          holder:
            actor: Tester@Crew1
            reason: Running validation journey
            acquiredAt: "2026-12-05T21:30:00.000Z"
          queue:
            - actor: Quality@Crew1
              reason: Final verification
              queuedAt: "2026-12-05T21:31:00.000Z"

   **Single-writer serialization, atomic persistence, and fault model:**

   * **Single-writer model (User decision 2026-12-05):** One authoritative
     ``ResourceStore`` instance runs inside the workspace's single VS Code
     extension host process (worktrees run through the main window; multi-window
     concurrent writes to the same workspace are out of scope). All mutating
     methods (``acquire``, ``release``, ``create``, ``delete``,
     ``forceRelease``, ``removeFromQueue``) and ``syncResourceCatalog`` execute
     synchronously inside that single-threaded Node event loop without
     interleaving ``await`` points, so concurrent Actor tool calls and sidebar
     actions serialize deterministically without on-disk lock files (no
     ``.resources.lock``, ``.resources.lock.recover``, PID checks, or stale-lock
     recovery).
   * **Atomic persistence:** Writes create ``.jarvis/`` lazily via
     ``ensureJarvisDir()``, serialize with ``js-yaml``, write to a sibling
     temporary file ``.resources.yaml.<pid>.<random>.tmp``, and atomically
     replace ``resources.yaml`` via ``fs.renameSync`` (cleaning up the temp file
     on error). Missing ``resources.yaml`` reads as an empty catalog without
     creating any file on disk.
   * **Promotion wake-up outbox and explicit fault model:** When ``release`` or
     ``forceRelease`` promotes ``queue[0]`` to ``holder``, it sets a fresh
     ``pendingWakeUpId`` (UUID) on ``holder``, persists ``resources.yaml``
     atomically **first** (before touching the inbox), and **immediately**
     records the committed audit entry (JSONL + ``[RES]`` Output Channel) so
     audit never depends on wake-up delivery. If ``writeState(state)`` fails,
     no inbox message is written, no committed audit is emitted, and the prior
     holder and queue remain intact. Once committed and audited, the store
     drains holders carrying ``pendingWakeUpId`` synchronously:

     1. **Isolation from unrelated operations and catalog sync:** Every state
        mutation (``acquire``, ``release``, ``create``, ``delete``,
        ``forceRelease``, ``removeFromQueue``) reads state, commits its own
        transition to ``resources.yaml``, and writes its audit entry **first**
        before attempting any wake-up drain; ``syncResourceCatalog`` reads
        committed state directly and never drains wake-ups. Thus a pending
        wake-up or inbox outage can never block releasing another resource,
        mutating other resources, or publishing the catalog to a newly
        discovered worktree.
     2. **Per-resource post-commit and startup drain with failure surfacing:**
        After a mutation commits and audits — and during startup recovery in
        ``flushPendingWakeups()`` — the store attempts every holder carrying
        ``pendingWakeUpId`` independently: invoke
        ``onPromote({ resource, actor, reason?, wakeUpId })`` (skipping
        publication if ``wakeUpId`` is already present in ``inbox/`` or
        ``archive/``), then rename ``pendingWakeUpId`` to the internal
        ``publishedWakeUpId`` on that holder and persist
        ``resources.yaml`` for each delivered wake-up. If ``onPromote`` throws
        for one resource, its ``pendingWakeUpId`` remains durably persisted on
        ``holder`` for later retry, the failure is logged to ``[RES]`` (and
        surfaced on the returned mutation result's ``wakeUpError`` without
        throwing away or misreporting the committed transition), and every
        other pending wake-up is still attempted rather than aborting the
        drain.
     3. **Force Release during inbox outage:** Because ``forceRelease``
        commits holder eviction (discarding any undelivered ``pendingWakeUpId``
        on the evicted holder so publication is no longer retried) and writes
        its audit entry before draining pending wake-ups, Force Release always
        succeeds during an inbox outage.
     4. **Fault-model boundary (at-least-once across two files):** Across the
        two independent files (``resources.yaml`` and ``inbox/``), wake-up
        delivery is **at-least-once** (no two-phase commit or separate
        ``.delivered-wakeups.log`` ledger). If an error occurs after
        ``appendMessage`` succeeds and before ``pendingWakeUpId`` is cleared
        and message archiving (``jarvis.messages.logging``) is disabled, a
        later retry may deliver a duplicate wake-up message; the Resources
        sidebar view remains authoritative for User inspection and
        ``Force Release``.

   **Release before announcement:** After committing and auditing either
   release, call ``onRevoke`` with the previous Actor and published UUID
   before draining promotions. Fall back to the pending UUID if the inbox
   append succeeded but persisting the marker change failed. The adapter
   in ``resourceWakeUps.ts`` claims and removes matching inbox entries
   without archiving them. Skip entries marked notified or carrying a batch
   ID, and never infer identity from text. Earlier holders without a UUID
   require no migration. The public resource list omits both internal IDs.

   Withdrawal is best effort across the two stores. A crash, unavailable
   inbox or concurrent handoff can leave a wake-up in flight. A withdrawal
   error is logged and the next promotion proceeds. The wake-up asks the
   recipient to check current ownership with ``jarvis_listResources``.

   **Operation logging:**

   * Every operation appends a single JSON line to
     ``<workspaceRoot>/.jarvis/resourcelogs/<YYYY-MM-DD>.jsonl`` (creating
     ``resourcelogs/`` lazily via ``ensureResourceLogsDir()``):

     .. code-block:: typescript

        interface ResourceLogEntry {
          timestamp: string;   // ISO-8601 UTC
          actor: string;       // canonical Actor address or 'User'
          resource: string;    // resource name, or '*' for list
          operation: 'acquire' | 'release' | 'list' | 'create' | 'delete' | 'forceRelease' | 'removeFromQueue';
          result: string;      // e.g. 'granted', 'queued', 'already_owned', 'already_queued', 'released', 'dequeued', 'not_held', 'created', 'deleted', 'rejected', 'ok'
          reason?: string;
          position?: number;
          promoted?: string;
        }

   * The store also invokes an injected ``log(line: string)`` callback so
     ``extension.ts`` writes ``[RES] <operation> <resource> by <actor> -> <result>``
     to the Jarvis ``LogOutputChannel``.

   **Generated catalog sync (``DES_RES_INSTRUCTIONS``):**

   * ``syncResourceCatalog(targetFolders: string[])`` runs synchronously within
     the single-writer store, reads the latest committed ``resources.yaml``,
     and renders the sorted resource names and descriptions into
     ``<folder>/.github/instructions/jarvis-resources.catalog.instructions.md``
     via atomic sibling temp-file + ``fs.renameSync`` (skipping no-op writes
     after byte-for-byte comparison). When zero resources are declared, any
     existing generated catalog file is removed instead of creating an empty
     file.
   * Called ONLY after ``create`` and ``delete`` (never after ``acquire``,
     ``release``, ``forceRelease``, or ``removeFromQueue``), and on activation
     / worktree provisioning when ``jarvis.resources.enabled`` is ``true`` and
     at least one resource is declared.
   * ``removeResourceCatalog(targetFolders: string[])`` removes any existing
     ``.github/instructions/jarvis-resources.catalog.instructions.md`` in each
     target folder (ignoring ``ENOENT``) without creating files, used when
     ``jarvis.resources.enabled`` is ``false``.

   **Acceptance Criteria:**

   * AC-1: ``acquire`` on a free resource sets ``holder`` and persists
     atomically; a second Actor is appended to ``queue`` at 1-based position;
     re-acquiring by the holder returns ``already_owned`` without mutating
     state; re-acquiring by a waiter returns ``already_queued`` with its
     position without duplicating the entry.
   * AC-2: ``release`` by the holder promotes ``queue[0]`` (preserving its
     ``reason`` and setting fresh ``acquiredAt``) or sets ``holder = null``;
     ``release`` by a waiter removes only that waiter; ``release`` by a
     non-holder/non-waiter returns ``not_held`` without mutating state.
   * AC-3: ``create`` rejects duplicate or blank names/descriptions; ``delete``
     refuses when ``holder !== null || queue.length > 0``.
   * AC-4: Every operation appends a valid JSONL entry to
     ``.jarvis/resourcelogs/YYYY-MM-DD.jsonl`` and emits a ``[RES]`` log line.
   * AC-5: Reloading a fresh ``ResourceStore`` instance against the same
     ``.jarvis/resources.yaml`` restores declared resources, holders, and FIFO
     queues intact.
   * AC-6: Concurrent in-process tool calls (e.g., eight parallel Actors
     calling ``jarvis_acquireResource`` in the same event loop) serialize
     deterministically in the single-writer ``ResourceStore`` with one holder,
     ordered FIFO waiters, zero lost updates, and zero on-disk lock files.
   * AC-7: Promotion persists ``holder`` with ``pendingWakeUpId`` atomically
     and writes both audit outputs (JSONL + ``[RES]``) before invoking
     ``onPromote``: a state-replacement failure writes zero inbox messages and
     retries cleanly; an ``onPromote`` failure keeps ``pendingWakeUpId``
     durable on ``holder``, logs ``[RES]`` and surfaces ``wakeUpError`` without
     misreporting the committed transition, never blocks unrelated resource
     operations or ``syncResourceCatalog``, and recovers on retry or
     ``flushPendingWakeups()``; and ``forceRelease`` clears a committed holder
     during an inbox outage without retrying its pending publication.
   * AC-8: ``syncResourceCatalog`` runs synchronously within the single-writer
     store, reads committed state directly without draining wake-ups, and
     writes atomically so the generated catalog always reflects the latest
     committed declarations even during an inbox outage.


.. design:: Resource Mutex AHP Tool Handlers
   :id: DES_RES_TOOLS
   :status: implemented
   :details: REQ_RES_TOOLS; REQ_RES_WAKEUP
   :links: DES_RES_STORE; DES_COM_TOOLS; DES_COM_BINDING

   **Description:**
   Module ``packages/core/src/engine/resources/resourceTools.ts`` exports
   ``createResourceTools(deps): AhpToolSpec[]`` (no ``vscode`` import), wired
   into ``AhpClient`` ``messagePath.tools`` alongside ``createActorMessageTools``
   in ``packages/core/src/extension.ts`` only when ``jarvis.resources.enabled`` is
   ``true`` (``REQ_CFG_TOGGLES`` AC-5). When ``jarvis.resources.enabled`` is
   ``false``, ``createResourceTools`` is omitted so none of the five tools are
   published to the Agent Host.

   **Tool schemas (all declare ``additionalProperties: false``):**

   * ``jarvis_acquireResource``: ``{ resource: string (required), reason?: string }``
   * ``jarvis_releaseResource``: ``{ resource: string (required) }``
   * ``jarvis_listResources``: ``{}``
   * ``jarvis_createResource``: ``{ name: string (required), description: string (required) }``
   * ``jarvis_deleteResource``: ``{ name: string (required) }``

   **Handler contract:**

   1. Reject any unexpected own enumerable argument key before any store call
      or side effect (same helper semantics as ``DES_COM_TOOLS`` AC-9/AC-10).
   2. Resolve calling Actor canonical address via
      ``deps.scanner.actorOfChat(ctx.title, ctx.workingFolder)``; return
      ``isError: true`` when the chat is not an Actor chat.
   3. Dispatch to ``ResourceStore``; on ``already_owned``, return a non-error
      JSON payload with ``status: 'already_owned'`` and a plain, humorous
      ``message`` (e.g. ``"You already own \"<resource>\" — you moron, you own it already."``).
   4. When ``release`` promotes ``nextHolder``, ``ResourceStore`` persists
      ``holder`` with ``pendingWakeUpId`` atomically first, records the audit
      entry, and then invokes ``onPromote`` synchronously within the
      single-writer store (via ``appendMessage``), clearing ``pendingWakeUpId``
      once delivered; whenever any wake-up is delivered (including drained
      retries), invoke ``deps.messagesChanged()`` so the Messages tree and
      autodelivery wake ``nextHolder``.
   5. After any mutating operation, invoke ``deps.resourcesChanged()`` to
      refresh ``ResourceTreeProvider``; after ``create`` / ``delete``, also
      invoke ``deps.syncCatalog()`` across root and discovered worktrees.

   **Acceptance Criteria:**

   * AC-1: All five tools reject unexpected arguments with ``isError: true``
     before any state write, log entry, or message enqueue.
   * AC-2: Non-Actor chats receive ``isError: true`` on all five tools.
   * AC-3: Unknown resources in ``acquire`` / ``release`` / ``delete`` return
     ``isError: true`` listing the sorted declared resource names.
   * AC-4: Promoting a waiter on ``jarvis_releaseResource`` queues a message
     addressed to ``nextHolder`` with sender ``Resource`` and refreshes the
     Messages view.


.. design:: Resources Sidebar Tree Provider And Commands
   :id: DES_RES_VIEW
   :status: implemented
   :details: REQ_RES_VIEW
   :links: DES_RES_STORE; DES_EXP_EXTENSION; DES_EXP_COLLAPSEALL

   **Description:**
   Class ``ResourceTreeProvider`` in
   ``packages/core/src/apps/session/resourceTreeProvider.ts`` implements
   ``vscode.TreeDataProvider<ResourceTreeNode>`` for view ``jarvisResources``.

   **Node types:**

   .. code-block:: typescript

      type ResourceTreeNode =
        | { kind: 'empty'; label: string }
        | { kind: 'resource'; name: string; description: string; holder: ResourceHold | null; queue: ResourceWaiter[] }
        | { kind: 'holder'; resource: string; actor: string; reason?: string; acquiredAt: string }
        | { kind: 'waiter'; resource: string; actor: string; reason?: string; queuedAt: string; position: number };

   **Tree presentation:**

   * Empty catalog → single non-collapsible ``empty`` node labeled
     ``"No resources declared"``.
   * Free resource → non-collapsible, ``label = name``, ``description = "free"``,
     ``iconPath = ThemeIcon('unlock')``, ``contextValue = 'jarvisResourceFree'``.
   * Held resource → ``Expanded``, ``label = name``,
     ``description = queue.length > 0 ? `${holder.actor} (${queue.length} waiting)` : holder.actor``,
     ``iconPath = ThemeIcon('lock', ThemeColor('charts.orange'))``,
     ``contextValue = 'jarvisResourceHeld'``. Children: one ``holder`` node
     (``label = `Holder: ${actor}```, ``description`` with optional reason +
     ``acquiredAt``, ``contextValue = 'jarvisResourceHolder'``) followed by
     ``waiter`` nodes (``label = `#${position} ${actor}```, ``description``
     with optional reason + ``queuedAt``, ``contextValue = 'jarvisResourceWaiter'``).

   **Manifest contributions (``packages/core/package.json``) & wiring (``extension.ts``):**

   * View ``jarvisResources`` ("Resources") in ``jarvis-explorer`` with
     ``"when": "config.jarvis.resources.enabled == true"``,
     ``activationEvents`` adds ``"onView:jarvisResources"``, registered via
     ``vscode.window.createTreeView('jarvisResources', { treeDataProvider, showCollapseAll: true })``
     only when ``jarvis.resources.enabled`` is ``true`` (``REQ_CFG_TOGGLES``
     AC-5). Both commands and the ``.jarvis/resources.yaml`` watcher are
     likewise registered only when ``jarvis.resources.enabled`` is ``true``.
   * Commands (both hidden from ``commandPalette`` with ``when: "false"``):

     * ``jarvis.forceReleaseResource`` (title ``"Force Release"``, icon
       ``"$(unlock)"``, ``view/item/context`` ``when: "viewItem == jarvisResourceHeld"``,
       ``group: "inline@1"``): calls ``store.forceRelease('User', node.name, onPromote)``
       using the same single-writer ``pendingWakeUpId`` outbox as
       ``jarvis_releaseResource``, then refreshes both Resources and Messages
       trees.
     * ``jarvis.removeResourceWaiter`` (title ``"Remove from Queue"``, icon
       ``"$(trash)"``, ``view/item/context`` ``when: "viewItem == jarvisResourceWaiter"``,
       ``group: "inline@1"``): calls
       ``store.removeFromQueue(node.resource, node.actor, 'User')`` and
       refreshes the Resources tree.
   * A ``FileSystemWatcher`` on ``.jarvis/resources.yaml`` triggers
     ``resourceTreeProvider.reload()`` on create, change, and delete.

   **Acceptance Criteria:**

   * AC-1: ``ResourceTreeProvider`` displays ``No resources declared`` when
     empty, free resources with ``jarvisResourceFree``, and held resources with
     ``jarvisResourceHeld`` expanding to holder and ordered FIFO waiter nodes.
   * AC-2: ``jarvis.forceReleaseResource`` frees the held resource, promotes
     the first FIFO waiter (queuing a ``Resource`` wake-up message), logs
     ``actor: 'User'``, and refreshes the tree.
   * AC-3: ``jarvis.removeResourceWaiter`` removes only the selected waiter,
     logs ``actor: 'User'``, and refreshes the tree.
   * AC-4: ``package.json`` contributes ``jarvisResources`` and both commands
     with the specified ``view/item/context`` and ``commandPalette`` rules.


.. design:: Resource Rules And Generated Catalog Instructions
   :id: DES_RES_INSTRUCTIONS
   :status: implemented
   :details: REQ_RES_INSTRUCTIONS
   :links: DES_MOD_ACTORRULES; DES_RES_STORE

   **Description:**
   Jarvis Core ships two distinct instruction files in ``.github/instructions/``:

   1. **Static rules instruction:**
      ``packages/core/assets/instructions/jarvis-actor.resources.instructions.md``
      (frontmatter ``applyTo: "**"``), provisioned into root and worktree
      ``.github/instructions/`` by the existing ``jarvis-actor``
      ``provisionModuleAssets`` call when ``jarvis.actor.autoProvision``,
      ``jarvis.resources.enabled``, and ``jarvis.actor.provision.resources``
      are ``true`` and effective ``jarvis.provisioning.assets`` settings
      permit it (``REQ_MOD_SKILL_OPTOUT`` AC-6..AC-9); excluded with higher
      priority via ``excludeInstructions: ['jarvis-actor.resources.instructions.md']``
      when ``jarvis.resources.enabled`` or ``jarvis.actor.provision.resources``
      is ``false`` so orphan cleanup removes any previously provisioned copy.
      Explains exclusive resource locking,
      calling ``jarvis_acquireResource(resource, reason?)`` before touching a
      declared resource, ending the turn cleanly and staying idle on
      ``queued`` (never polling), processing the direct ``Resource`` wake-up
      message by checking ``jarvis_listResources`` once. Ignore a stale
      wake-up if another Actor holds the resource or it is free. Release
      an unused hold promptly. Use the reason as context and ask the User
      if the current request is unclear. Include concise guidance for cross-actor
      pools of interchangeable resources: request pool members one by one and
      stop as soon as one is acquired; go idle only after every pool member has
      returned ``queued``; and once a member is granted (immediately or via
      ``Resource`` wake-up, including when multiple members promoted before
      resumption), retain one held member and call ``jarvis_releaseResource``
      on every other requested pool member to clear both leftover queue entries
      and any additional holds. Never rewritten at runtime.
   2. **Generated catalog instruction:**
      ``.github/instructions/jarvis-resources.catalog.instructions.md``
      (frontmatter ``applyTo: "**"``), written by ``ResourceStore`` to the
      workspace root and every existing discovered worktree folder only when
      ``jarvis.resources.enabled`` is ``true`` on ``create`` and ``delete``
      (and synced on activation/worktree startup when declared resources exist;
      removed when the last resource is deleted). When
      ``jarvis.resources.enabled`` is ``false``, ``removeResourceCatalog``
      removes any previously generated copy from root and discovered worktrees
      and no catalog file is written. Contains only declared resource names and
      descriptions sorted alphabetically — no holder, queue, or timestamp
      fields — so lock traffic never invalidates the prompt prefix. Covered by
      ``jarvis-*`` in ``.gitignore``.

   **Acceptance Criteria:**

   * AC-1: ``jarvis-actor.resources.instructions.md`` is bundled under
     ``packages/core/assets/instructions/`` with ``applyTo: "**"``, includes
     the concise interchangeable-pool guidance (stop requesting on first
     grant, go idle only after all pool members return ``queued``, retain one
     held member and release every other requested pool member to clear both
     leftover queue entries and any additional holds), and is provisioned via
     ``jarvis-actor`` when ``jarvis.actor.autoProvision``,
     ``jarvis.resources.enabled``, and ``jarvis.actor.provision.resources``
     are ``true`` and effective ``jarvis.provisioning.assets`` settings permit
     it (or removed via higher-priority ``excludeInstructions`` when
     ``jarvis.resources.enabled`` or ``jarvis.actor.provision.resources`` is
     ``false``, or via orphan cleanup when disabled in
     ``jarvis.provisioning.assets``) without runtime modification.
   * AC-2: ``jarvis-resources.catalog.instructions.md`` is written atomically
     from the single-writer store to root and existing worktree folders on
     ``create`` and ``delete`` when ``jarvis.resources.enabled`` is ``true``
     (always reflecting the latest committed declarations), omitted when no
     resources are declared, removed across root and discovered worktrees when
     ``jarvis.resources.enabled`` is ``false``, unchanged on
     ``acquire``/``release``/``forceRelease``, and ignored by Git via
     ``jarvis-*``.
