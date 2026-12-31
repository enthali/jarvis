Resource Mutex Requirements
===========================

.. req:: Resource Mutex Actor Tools
   :id: REQ_RES_TOOLS
   :status: implemented
   :priority: mandatory
   :implements: US_RES_MUTEX; US_RES_CATALOG
   :links: REQ_COM_CAPABILITY; REQ_ACTOR_ADDRESS

   **Description:**
   When ``jarvis.resources.enabled`` is ``true`` (default; ``REQ_CFG_TOGGLES``
   AC-5), Jarvis Core SHALL expose five deterministic resource-mutex tools to
   Actor chat sessions through the AHP tool surface: ``jarvis_acquireResource``,
   ``jarvis_releaseResource``, ``jarvis_listResources``,
   ``jarvis_createResource``, and ``jarvis_deleteResource``. When
   ``jarvis.resources.enabled`` is ``false``, none of these five tools SHALL be
   published. Ownership is derived exclusively from the calling Actor's session
   envelope, never from a tool parameter.

   **Acceptance Criteria:**

   * AC-1: Every resource tool SHALL identify the calling Actor from the
     session envelope (canonical address via ``actorOfChat``); calls from
     non-Actor chats SHALL fail without side effects.
   * AC-2: All five tools SHALL declare ``additionalProperties: false`` and
     SHALL reject any unexpected own enumerable argument key before performing
     any state change or side effect, naming the unexpected key(s) and allowed
     parameters (same contract as ``REQ_COM_CAPABILITY`` AC-11).
   * AC-3: ``jarvis_acquireResource(resource, reason?)`` SHALL reject an
     undeclared resource with an error listing the declared resource names.
     For a declared resource:

     * when free → grant ownership to the caller (storing optional trimmed
       ``reason`` and UTC acquisition timestamp) and answer ``granted``;
     * when held by another Actor → append the caller to the FIFO queue and
       answer ``queued`` with its 1-based queue position and current holder;
     * when already held by the caller → leave state unchanged and answer
       ``already_owned`` with a plain, humorous message (e.g. stating that the
       caller already owns it);
     * when the caller is already queued → leave state unchanged and answer
       ``already_queued`` with its current 1-based queue position.
   * AC-4: ``jarvis_releaseResource(resource)`` SHALL reject an undeclared
     resource with an error listing the declared resource names. For a declared
     resource:

     * when held by the caller → free the resource, or if waiters exist,
       promote the first FIFO waiter to holder (transferring its reason and
       recording the new acquisition time) and trigger ``REQ_RES_WAKEUP``,
       answering ``released`` (and naming ``nextHolder`` when promoted);
     * when the caller is in the queue → remove the caller from the queue and
       answer ``dequeued``;
     * when the caller is neither holder nor waiter → leave state unchanged
       and answer harmlessly with ``not_held``.
   * AC-5: ``jarvis_listResources()`` (taking no arguments) SHALL return all
     declared resources sorted alphabetically by name, each with its
     ``description``, current ``holder`` (``actor``, optional ``reason``,
     ``acquiredAt``, or ``null``), and ordered ``queue`` entries (1-based
     ``position``, ``actor``, optional ``reason``, ``queuedAt``).
   * AC-6: ``jarvis_createResource(name, description)`` SHALL require non-empty
     trimmed ``name`` and ``description``, reject duplicate names with an
     error, declare the resource free with an empty queue, and trigger the
     catalog instruction rewrite (``REQ_RES_INSTRUCTIONS``).
   * AC-7: ``jarvis_deleteResource(name)`` SHALL reject undeclared names with
     the declared list, SHALL refuse deletion with an error naming the current
     holder and/or waiter count while the resource is held or has waiters, and
     when free with an empty queue SHALL remove the resource and trigger the
     catalog instruction rewrite (``REQ_RES_INSTRUCTIONS``).


.. req:: Resource Promotion Wake-Up Message
   :id: REQ_RES_WAKEUP
   :status: implemented
   :priority: mandatory
   :implements: US_RES_MUTEX; US_RES_VIEW
   :links: REQ_MSG_QUEUE; REQ_COM_NOTIFY

   **Description:**
   Whenever a waiting Actor becomes holder of a resource — whether via
   ``jarvis_releaseResource`` or via the User's Force Release action — Jarvis
   SHALL wake that Actor through the standard Jarvis message queue.

   **Acceptance Criteria:**

   * AC-1: Promotion SHALL enqueue a Jarvis message addressed to the promoted
     Actor's canonical address with sender ``Resource`` naming the granted
     resource (and its stored reason, if any) and reminding the Actor to
     release it when done. Promotion SHALL commit the new holder and a pending
     wake-up marker in one atomic state replacement before writing to the inbox
     so a state-write failure produces no false grant, and SHALL retry pending
     wake-ups after subsequent mutations or at startup without blocking
     unrelated resource operations or catalog publication, surfacing any
     delivery failure without misreporting a committed transition. Across the
     two independent files (``resources.yaml`` and ``inbox/``), delivery is
     at-least-once (no two-phase commit or separate delivery ledger is
     required).
   * AC-2: Because the wake-up uses the standard inbox queue, autodelivery,
     per-Actor pause state, persistence across reload, and message archiving
     SHALL apply identically to other Jarvis messages, and the promoted Actor
     SHALL process the direct framed Resource wake-up message.
   * AC-3: After a release or Force Release commits, Jarvis SHALL withdraw
     the previous grant's unannounced inbox entries by recipient and wake-up
     ID. It SHALL preserve unrelated messages, host batches and the archive.
     A failed state write SHALL leave the previous wake-up intact. An inbox
     failure during withdrawal SHALL be logged without blocking promotion.


.. req:: Resource State Persistence And Operation Logging
   :id: REQ_RES_STATE_LOG
   :status: implemented
   :priority: mandatory
   :implements: US_RES_MUTEX
   :links: REQ_CFG_FIXEDPATHS; REQ_CFG_IGNOREPATTERNS

   **Description:**
   Live mutex state SHALL be stored under the workspace root ``.jarvis/`` so
   every worktree shares one authoritative state, written atomically and
   serialized against concurrent calls, with every operation logged to both the
   Jarvis Output Channel and a persistent append-only JSONL log.

   **Acceptance Criteria:**

   * AC-1: Live state SHALL be persisted as YAML in
     ``<workspaceRoot>/.jarvis/resources.yaml`` using atomic temp-file +
     rename writes from a single-writer ``ResourceStore`` inside the workspace's
     VS Code extension host process so concurrent Actor tool calls and sidebar
     actions serialize synchronously without interleaving, double-granting, or
     corrupting state. Multi-window concurrent writes to the same workspace are
     out of scope (worktrees run through the single main window), and no
     on-disk lock files are used.
   * AC-2: State and log files SHALL be created lazily on first write, never at
     extension activation (``REQ_CFG_FIXEDPATHS`` AC-1), and persisted state
     SHALL survive a VS Code window reload.
   * AC-3: Every resource operation (tool calls and User sidebar actions) SHALL
     log a concise ``[RES]`` line to the Jarvis Output Channel and append one
     JSON object line to ``<workspaceRoot>/.jarvis/resourcelogs/YYYY-MM-DD.jsonl``
     containing ``timestamp``, ``actor``, ``resource``, ``operation``, and
     ``result`` (plus ``reason``, ``position``, and ``promoted`` when
     applicable). A committed ``release`` or ``forceRelease`` SHALL record both
     audit outputs immediately after state commit, independent of wake-up
     delivery outcome.
   * AC-4: ``.jarvis/resources.yaml`` and ``.jarvis/resourcelogs/`` SHALL be
     declared ``transient`` in ``WORKSPACE_PATHS`` so managed ``.gitignore``
     automatically excludes them from Git tracking.


.. req:: Resource Coordination Instructions And Generated Catalog
   :id: REQ_RES_INSTRUCTIONS
   :status: implemented
   :priority: mandatory
   :implements: US_RES_CATALOG
   :links: REQ_MOD_ACTORRULES; REQ_CFG_IGNOREPATTERNS

   **Description:**
   Jarvis Core SHALL provide two separate always-loaded instruction files for
   Actors so the prompt prefix stays cache-stable across acquire/release
   traffic: a static rules instruction and a generated catalog instruction.

   **Acceptance Criteria:**

   * AC-1: A static rules instruction
     ``packages/core/assets/instructions/jarvis-actor.resources.instructions.md``
     (``applyTo: "**"``) SHALL be bundled in ``packages/core`` and provisioned
     into root and worktree ``.github/instructions/`` through the existing
     ``jarvis-actor`` ``provisionModuleAssets`` call when
     ``jarvis.actor.autoProvision``, ``jarvis.resources.enabled``, and
     ``jarvis.actor.provision.resources`` are ``true`` and effective
     ``jarvis.provisioning.assets`` settings permit it
     (``REQ_MOD_SKILL_OPTOUT`` AC-6..AC-9); it SHALL NOT be rewritten at
     runtime, and when ``jarvis.resources.enabled`` or
     ``jarvis.actor.provision.resources`` is ``false`` it SHALL be excluded
     with higher priority than ``jarvis.provisioning.assets`` so any previously
     provisioned copy is removed (``REQ_CFG_TOGGLES`` AC-5).
   * AC-2: The static rules instruction SHALL clearly explain the mutex
     principle and workflow: acquiring a declared resource before touching it,
     exclusive ownership, ending the turn cleanly and staying idle on
     ``queued`` (never polling), processing the direct ``Resource`` wake-up
     message by checking ``jarvis_listResources`` once, ignoring a wake-up
     for a resource the Actor no longer holds, and promptly releasing a hold
     no longer needed for any work. The Actor SHALL ask the User when ownership
     or the active request is unclear. The rules SHALL include guidance for cross-actor pools of
     interchangeable resources: request pool members one by one and stop as
     soon as one is acquired; go idle only after every pool member has returned
     ``queued``; and once a member is granted (immediately or via ``Resource``
     wake-up, including when multiple members promoted before resumption),
     retain one held member and call ``jarvis_releaseResource`` on every other
     requested pool member to clear both leftover queue entries and any
     additional holds.
   * AC-3: A generated catalog instruction
     ``.github/instructions/jarvis-resources.catalog.instructions.md``
     (``applyTo: "**"``) SHALL list only declared resource names and
     descriptions (sorted alphabetically, with no holder, queue, or timestamp
     state) and, when ``jarvis.resources.enabled`` is ``true``, SHALL be
     rewritten in the workspace root and every existing discovered worktree
     folder only on ``create`` and ``delete`` (and synced on activation/worktree
     startup when resources exist; removed when the last resource is deleted;
     never created when no resources are declared). When
     ``jarvis.resources.enabled`` is ``false``, the catalog instruction SHALL
     NOT be written and any previously generated copy in root or discovered
     worktrees SHALL be removed. Catalog publication SHALL execute synchronously
     within the single-writer store using atomic temp-file replacement so
     overlapping declarations in the workspace cannot leave a stale catalog on
     disk.
   * AC-4: Both provisioned and generated instruction filenames SHALL start
     with ``jarvis-`` so the managed ``jarvis-*`` ignore entry keeps them
     outside Git tracking.


.. req:: Resources Sidebar Tree View
   :id: REQ_RES_VIEW
   :status: implemented
   :priority: mandatory
   :implements: US_RES_VIEW
   :links: REQ_EXP_TREEVIEW; REQ_RES_WAKEUP

   **Description:**
   Jarvis Core SHALL contribute a dedicated "Resources" tree view
   (``jarvisResources``) in the Jarvis sidebar container displaying declared
   resources, holders, and FIFO queues with direct User intervention actions.

   **Acceptance Criteria:**

   * AC-1: The ``jarvisResources`` tree view SHALL appear in
     ``jarvis-explorer`` with ``when: "config.jarvis.resources.enabled == true"``
     (``REQ_CFG_TOGGLES`` AC-5) and ``showCollapseAll: true``
     (``REQ_EXP_TREEVIEW`` AC-6), and SHALL display ``No resources declared``
     when the catalog is empty, or one root node per declared resource sorted
     alphabetically with its free or held status.
   * AC-2: Each held resource node SHALL expand to show the holder (Actor,
     optional reason, acquisition time) and each FIFO waiter in order
     (1-based position, Actor, optional reason, queued time).
   * AC-3: Held resource nodes SHALL provide an inline User action
     ``jarvis.forceReleaseResource`` ("Force Release") that frees the resource,
     promotes the first FIFO waiter (if any) with a ``Resource`` wake-up
     message (``REQ_RES_WAKEUP``), logs ``actor: "User"`` and
     ``operation: "forceRelease"``, and refreshes the tree.
   * AC-4: Waiter nodes SHALL provide an inline User action
     ``jarvis.removeResourceWaiter`` ("Remove from Queue") that removes that
     waiter from the queue, logs ``actor: "User"`` and
     ``operation: "removeFromQueue"``, and refreshes the tree.
   * AC-5: Both commands SHALL be hidden from ``commandPalette``
     (``when: "false"``), and the tree SHALL refresh automatically on tool
     mutations, User actions, and ``.jarvis/resources.yaml`` file changes.
