Actor Design Specifications
===========================

.. note::
  The Actor is the only kind of persistent participant in Jarvis. Its code
  lives in ``packages/core/src/engine/actors/``. There is no kind
  registry, no generic tree factory and no decorator API: the ACTORS view is
  one provider that renders Actor nodes and all of their children.

.. design:: Actor Scanner
   :id: DES_ACTOR_SCANNER
   :status: implemented
   :details: REQ_ACTOR_SCHEMA; REQ_ACTOR_ACTIVATION; REQ_ACTOR_TREE; REQ_ACTOR_WORKTREE; REQ_ACTOR_ADDRESS; REQ_EXP_REACTIVECACHE; REQ_CFG_SCANINTERVAL
   :links: DES_ACTOR_WORKTREE; DES_ACTOR_ADDRESS; DES_CFG_PATHRESOLVER; DES_AUT_HEARTBEAT_RESOLVER_REUSE; DES_AUT_JOBREG; DES_ENG_ACTORINDICATOR

   **Description:**
   ``ActorScanner`` (``engine/actors/actorScanner.ts``) is the single source
   of Actors. Every consumer — the ACTORS view, the Actor tools, the
   injection primitive, destination validation for heartbeat and messages,
   and ``JarvisCoreApi.listActors()`` — reads its cache. No other
   component enumerates Actor folders. (A reminder's target ``session`` is
   stored as given and is not checked against the scanner.)

   **Data model:**

   .. code-block:: typescript

      export interface ActorEntry {
          id: string;        // absolute path of actor.yaml (REQ_ACTOR_SCHEMA AC-7)
          name: string;      // canonical display/identity name: bare name for root, "<local>@<worktree>" for addressable worktree Actors (raw YAML name when unaddressable)
          localName: string; // bare name within the location (without "@<worktree>"); matches folder name on fallback
          summary: string;   // "" when absent
          folder: string;    // absolute path of the Actor folder
          worktree?: string; // name of the worktree group folder; absent for a root Actor (DES_ACTOR_WORKTREE)
          address?: string;  // canonical address (DES_ACTOR_ADDRESS); absent when the entry violates REQ_ACTOR_WORKTREE AC-9
      }

      export type ActorLookup =
          | { status: 'found'; actor: ActorEntry }
          | { status: 'unknown' }
          | { status: 'ambiguous'; matches: ActorEntry[] };

      export class ActorScanner {
          constructor(resolveRoot: () => string, onDidChange: () => void);
          get actors(): ActorEntry[];          // sorted like the tree
          getActor(id: string): ActorEntry | undefined;
          resolveName(name: string, worktree?: string): ActorLookup;  // the unique-name rule, per location
          resolveAddress(input: string, from?: string): ActorLookup;  // DES_ACTOR_ADDRESS; `from` = worktree of the sender
          rescan(): Promise<void>;
          readonly onDidScan: vscode.Event<void>;   // after every completed rescan (DES_ENG_ACTORINDICATOR)
      }

      export function ambiguousActorMessage(name: string, matches: ActorEntry[]): string;
      // → `Actor name "<name>" is ambiguous: <folder>, <folder>`

   **Discovery algorithm (``rescan``):**

   1. Resolve the root via ``resolveRoot()`` — ``jarvis.actors.folder``
      relative to the first workspace folder (``DES_CFG_PATHRESOLVER``).
      An empty or unreadable root yields an empty result, not an error
      (``REQ_ACTOR_TREE`` AC-12).
   2. ``readdir`` the root once; for every **directory** entry, skip the
      reserved shared-skills directory ``skills`` (case-insensitive,
      ``REQ_ACTOR_SKILLS`` AC-1 / ``REQ_ACTOR_CREATETOOL`` AC-5) and test every
      other directory entry for ``<entry>/actor.yaml``. An entry that has it is
      a root Actor and is not entered. An entry without it is the group of the
      worktree of that name:
      ``readdir`` it once and test ``<entry>/<child>/actor.yaml`` for every
      directory child; each hit is an Actor with ``worktree`` = the entry name.
      No deeper level is visited (``REQ_ACTOR_WORKTREE`` AC-2,
      ``REQ_ACTOR_TREE`` AC-2, AC-11). An unreadable group yields no Actors.
   3. Parse each ``actor.yaml`` with ``js-yaml``. ``summary`` falls back to
      ``""``, and a legacy ``agent`` key is not read
      (``REQ_ACTOR_TREE`` AC-3, ``REQ_ACTOR_SCHEMA`` AC-2). For a root Actor,
      ``rawName`` is the YAML ``name`` (fallback: folder name); when
      ``rawName`` contains no ``@``, ``localName = name = address = rawName``;
      otherwise ``localName = name = rawName`` and ``address = undefined``.
      For a worktree Actor in group ``<wt>``, ``rawName`` is the YAML ``name``
      (fallback: ``<folderName>@<wt>``). When ``<wt>`` contains no ``@``:

      * ``rawName`` has no ``@`` (hand-written bare name) →
        ``localName = rawName``, ``name = address = "${rawName}@${wt}"``.
      * ``rawName`` ends with ``@${wt}`` and the prefix before ``@`` is
        non-empty and contains no ``@`` → ``localName = prefix``,
        ``name = address = rawName``.
      * Any other ``rawName`` (mismatched ``@<other>``, empty prefix, multiple
        ``@``), or a ``<wt>`` containing ``@`` → ``localName = rawName``,
        ``name = rawName``, ``address = undefined`` (``REQ_ACTOR_WORKTREE``
        AC-9).
   4. Key each entry by the absolute ``actor.yaml`` path. Two folders of one
      location whose ``localName`` collides stay two entries
      (``REQ_ACTOR_SCHEMA`` AC-7).
   5. Sort root Actors first, then by ``worktree``, then by ``name``, each with
      ``localeCompare(…, { sensitivity: 'base' })`` (``REQ_ACTOR_WORKTREE``
      AC-3).
   6. Compare with the previous cache; call ``onDidChange()`` only when the
      result differs, so a periodic rescan of an unchanged folder does not
      refresh the view. Core listeners that depend only on Actor-list changes
      (``messageProvider.reload()`` and ``ahpClient?.publishToolsInUse()``) run
      in the ``onDidChange`` callback in ``extension.ts``, not on ``onDidScan``,
      so unchanged rescans avoid redundant downstream refreshes.
      ``activity.refresh()`` and ``syncResourceCatalog()`` stay on
      ``onDidScan``: both are already diff-gated (no notification or write when
      unchanged), and keeping ``syncResourceCatalog()`` on ``onDidScan``
      preserves ``REQ_RES_INSTRUCTIONS`` AC-3 when the Actor list is empty on
      activation or a worktree catalog file is recreated.

   **Scan completion** (``REQ_ACTOR_MAIL`` AC-5, ``REQ_ENG_ACTORLIST`` AC-6): ``rescan()`` fires
   ``onDidScan`` once after every completed rescan, whether or not the result changed. A call that
   returns the in-flight promise fires nothing extra. The core publishes the event as
   ``JarvisCoreApi.onDidScanActors`` (``DES_ENG_ACTORINDICATOR``); the mail indicators of PIM
   (``DES_ACTOR_MAIL``) read Outlook on it. The core has no other subscriber of its own for mail.

   **Rescan triggers** (``REQ_ACTOR_TREE`` AC-5 to AC-7, ``REQ_COM_CAPABILITY`` AC-14/AC-15):

   * once at activation;
   * ``jarvis.rescan`` (the view's ``$(refresh)`` button);
   * the background fallback timer (below);
   * ``onDidChangeConfiguration`` for ``jarvis.actors.folder``;
   * explicitly after a create (``DES_ACTOR_CREATE``);
   * local ``jarvis_listActors`` (before reading the list) and one retry on
     ``unknown`` local lookup in ``jarvis_sendMessage`` /
     ``jarvis_createActorSession`` (``DES_COM_TOOLS``).

   ``jarvis.rescan`` calls ``actorScanner.rescan()`` only; there is no other
   scanner.

   **Background timer** (``REQ_CFG_SCANINTERVAL``, ``REQ_EXP_REACTIVECACHE``):
   ``ActorScanner`` owns the periodic fallback rescan. It is a plain
   ``setInterval``, not a heartbeat job, so it is invisible in the Heartbeat
   view and runs whether or not ``jarvis.heartbeat.enabled`` is on. A single
   boolean flag ``_fallbackScanDue`` (initially ``true``) turns the interval
   into a fallback: every event/on-demand ``rescan()`` clears it to ``false``,
   while each timer tick scans only when it is ``true``, skips when ``false``,
   and **always** sets it back to ``true`` (leaving the flag unaffected if an
   on-demand ``rescan()`` clears it while a timer scan is in flight).

   .. code-block:: typescript

      private _fallbackScanDue = true;

      rescan(): Promise<void> {
          this._fallbackScanDue = false;
          return this._startRescan();
      }
      private _startRescan(): Promise<void> {
          if (this._rescanPromise) { return this._rescanPromise; }
          const promise = this._doRescan().finally(() => {
              if (this._rescanPromise === promise) { this._rescanPromise = undefined; }
          });
          this._rescanPromise = promise;
          return promise;
      }
      private _timerTick(): void {
          const shouldScan = this._fallbackScanDue;
          this._fallbackScanDue = true;
          if (shouldScan) { void this._startRescan(); }
      }
      startTimer(minutes: number): void {
          this.stopTimer();
          if (minutes > 0) {
              this._timer = setInterval(() => { this._timerTick(); }, minutes * 60_000);
          }
      }
      stopTimer(): void { if (this._timer) { clearInterval(this._timer); this._timer = undefined; } }
      dispose(): void { this.stopTimer(); }

   ``extension.ts`` calls ``startTimer(jarvis.scanInterval)`` at activation
   and again on ``onDidChangeConfiguration`` for ``jarvis.scanInterval``; the
   scanner is disposed by ``JarvisEngine.dispose()``, which is pushed to
   ``context.subscriptions``. A rescan that is still
   running when the next tick fires is not started twice: ``rescan()``
   returns the in-flight promise.

   **Unique-name resolution** (``REQ_ACTOR_SCHEMA`` AC-7): ``resolveName``
   is the one place that turns a local name into an Actor of one location (the
   root when ``worktree`` is omitted). It returns ``found``
   for exactly one entry of that location with that ``localName`` (exact,
   case-sensitive match, ``address`` set),
   ``unknown`` for none and ``ambiguous`` with every match for more than one;
   it never picks one of several. The duplicate entries stay in ``actors``
   so the view shows both folders, but no name-based function acts on them.
   An address is resolved by ``resolveAddress`` (``DES_ACTOR_ADDRESS``), which
   chooses the location and then calls ``resolveName``. Every core consumer
   resolves names through them: the client path of the
   chat (``resolveActorForChat``, ``DES_COM_BINDING``), the
   Actor state (``DES_COM_STATE``), ``jarvis_sendMessage``
   (``DES_COM_TOOLS``), ``JarvisCoreApi.sendMessage``
   (``DES_ENG_API``), the creation check (``DES_ACTOR_CREATE``: any
   result other than ``unknown`` blocks creation) and
   ``getValidDestinations()``. Among the ambiguous-name refusals, only a
   refused message send shows the user an error notification naming the
   name and its folders; activity, prompt
   injection, agent file maintenance and Kanban owner resolution refuse
   silently (``REQ_ACTOR_SCHEMA`` AC-7). Agent file maintenance
   (``DES_ACTOR_WHOAMI``) refuses by precondition: its callers
   (``injectPrompt`` and the creation paths) have established exactly one
   Actor before they call it. Creation's own "already exists" notification
   (``DES_ACTOR_CREATE`` step 3) is a separate case, not part of this list:
   it fires on any blocking result, ``found`` or ``ambiguous`` alike,
   because attempting to create a name that already exists is itself the
   error being reported, independent of how many Actors currently carry it.
   Add-ons see
   only ``listActors()`` and apply the same exactly-one rule to it
   (``DES_KAN_CREATE``).

   **Destination source:** ``getValidDestinations()``
   (``engine/sessions/sessionLookup.ts``,
   ``DES_AUT_HEARTBEAT_RESOLVER_REUSE``) returns the names of
   ``actorScanner.actors`` for which ``resolveAddress(address)`` is ``found``
   — an ambiguous address is not in the set — and nothing else. It holds the
   canonical address of each such Actor and, for a root Actor, also the
   spelling ``name@``, so that a membership test accepts every input that
   resolves from the root (``DES_ACTOR_ADDRESS`` Non-Actor senders); chat session titles
   are not valid destinations or senders (``REQ_AUT_HEARTBEAT_RESOLVER_REUSE``
   AC-3). Validators that only test membership (heartbeat load-time,
   fire-time and ``jarvis_registerJob``) therefore refuse an ambiguous name
   without a check of their own. The former merged entity source
   (``createActorEntitySource``) is removed together with the legacy scanner
   it merged.

   **Acceptance Criteria:**

   * AC-1: Only direct child folders of the resolved root that contain
     ``actor.yaml``, and direct child folders of a folder of the root that has
     none, become entries; nothing deeper is visited, and an Actor folder is
     never entered.
   * AC-2: ``id`` is the absolute ``actor.yaml`` path; the name fallback is
     the folder name.
   * AC-3: ``resolveName`` returns ``found`` only for exactly one matching
     entry of the asked location, ``unknown`` for none and ``ambiguous`` (with
     all matches) for several; no core component matches Actor names by any
     other means.
   * AC-4: ``onDidChange`` fires only when the scanned result differs from
     the cache.
   * AC-5: The rescan triggers above are the only ones; no file-system
     watcher is used.
   * AC-6: Heartbeat and message destination validation read Actor names from
     this scanner and from no other enumeration.
   * AC-7: The periodic rescan is a ``setInterval`` owned by the scanner; no
     heartbeat job is created for it.
   * AC-8: ``getValidDestinations()`` excludes every address that resolves to
     ``ambiguous`` and every Actor without ``address``.
   * AC-10: Actors of the same name in different locations are separate entries
     with different ``address`` values, and neither is ``ambiguous``.
   * AC-9: An ``ActorEntry`` carries no ``agent``; a legacy ``agent`` key in
     ``actor.yaml`` has no effect on any entry.


.. design:: Actor Schema
   :id: DES_ACTOR_SCHEMA
   :status: implemented
   :details: REQ_ACTOR_SCHEMA

   **Description:**
   ``schemas/actor.schema.json`` (JSON Schema draft-07) describes
   ``actor.yaml``. It is shipped in ``packages/core/schemas/`` and bound in
   two ways: ``contributes.yamlValidation`` in ``packages/core/package.json``,
   and the YAML-extension contributor ``resolveJarvisYamlSchema()``
   (``engine/core/yamlSchemaContributor.ts``), which maps the basename
   ``actor.yaml`` to the schema.

   .. code-block:: json

      {
        "$schema": "http://json-schema.org/draft-07/schema#",
        "title": "Jarvis Actor",
        "type": "object",
        "required": ["name"],
        "additionalProperties": false,
        "properties": {
          "name":    { "type": "string", "minLength": 1 },
          "summary": { "type": "string" },
          "agent":   { "type": "string", "description": "Deprecated and ignored. An Actor's agent is identified by the Actor name (DES_ACTOR_WHOAMI)." }
        }
      }

   .. code-block:: json

      { "fileMatch": "actor.yaml", "url": "./schemas/actor.schema.json" }

   **Acceptance Criteria:**

   * AC-1: The schema requires ``name``, allows ``summary`` and the
     deprecated ``agent`` (described as ignored; Jarvis never writes it), and
     sets ``additionalProperties: false``.
   * AC-2: ``actor.yaml`` is the only YAML file core binds to a schema;
     ``resolveJarvisYamlSchema()`` returns ``undefined`` for every other
     basename.


.. design:: ACTORS Tree Provider
   :id: DES_ACTOR_TREE
   :status: implemented
   :details: REQ_ACTOR_TREE; REQ_ACTOR_WORKTREE; REQ_EXP_TREEVIEW
   :links: DES_ACTOR_SCANNER; DES_ACTOR_FILES; DES_COM_STATE; DES_COM_OPEN; DES_ENG_ACTORMARK; DES_ENG_ACTORINDICATOR

   **Description:**
   ``ActorTreeProvider`` (``engine/actors/actorTreeProvider.ts``) is the
   ``TreeDataProvider`` of the ``jarvisActors`` view. It renders Actor nodes
   from ``ActorScanner`` and delegates their children to the file-children
   logic (``DES_ACTOR_FILES``). It sets the activity icon itself
   (``DES_COM_STATE``) and holds the icon marks of add-ons
   (``DES_ENG_ACTORMARK``) and the indicators of add-ons (``DES_ENG_ACTORINDICATOR``), which
   show only while the Actor is Idle. It draws an indicator, such as the mail icon of PIM
   (``DES_ACTOR_MAIL``), below the marks; it reads no Outlook state itself.

   **Node union** (provider-local; the variants below are defined in
   ``DES_ACTOR_FILES``):

   .. code-block:: typescript

      interface ActorNode { kind: 'actor'; id: string } // id = ActorEntry.id
      interface ActorGroupNode { kind: 'actorGroup'; worktree: string }

      type ActorTreeNode =
          | ActorNode | ActorGroupNode
          | ActorFileCategoryNode | ActorFileNode | ActorFileFolderNode;

   **Root level, groups and sorting:** ``ActorTreeProvider`` defines
   ``export type ActorSortMode = 'alphabetical' | 'priority-alpha' | 'priority-recent'``
   and holds ``_sortMode: ActorSortMode = 'alphabetical'`` (exposed via
   ``get sortMode(): ActorSortMode``). ``setSortMode(mode: ActorSortMode)`` is
   an idempotent no-op when ``mode === this._sortMode`` and otherwise updates
   ``_sortMode`` and calls ``refresh()``.

   * **Mode 1 (default, ``'alphabetical'``):** ``getChildren(undefined)``
     returns an ``ActorNode`` for each entry of ``scanner.actors`` without
     ``worktree``, then one ``ActorGroupNode`` for each distinct ``worktree``
     value, in the alphabetical order of the scanner. ``getChildren(group)``
     returns the ``ActorNode`` of each entry whose ``worktree`` equals the
     group's in scanner order.
   * **Mode 2 (``'priority-alpha'``):** root Actors (before the
     ``ActorGroupNode`` list, which keeps scanner order) and the Actors inside
     each worktree group are sorted by a two-level comparator:

     1. **Primary key — icon/status tier (descending):** ``error`` (5) >
        ``waiting`` (4) > ``working`` (3) > ``mark`` (2, with sub-priority =
        active mark's ``priority`` descending) > ``indicator`` (1, with
        sub-priority = active indicator's ``priority`` descending) > ``idle`` (0).
        The active mark/indicator is the most recently added entry still set
        (the same entry rendered as ``iconPath``).
     2. **Secondary key — alphabetical (ascending):**
        ``a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })``.

   * **Mode 3 (``'priority-recent'``):** root Actors and each worktree group's
     Actors are sorted by a three-level comparator:

     1. **Primary key — icon/status tier & sub-priority (descending):**
        identical to Mode 2.
     2. **Secondary key — most recent session activity (descending):**
        ``this._activity.lastActiveAt(actorId)`` (epoch ms derived from
        ``SessionSummary.modifiedAt`` in ``ActorActivity``, ``DES_COM_STATE``;
        ``0`` when no matching session or timestamp exists).
     3. **Tertiary key — alphabetical (ascending):**
        ``a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })`` for
        equal or missing timestamps.

   **Persistence and legacy migration** (``extension.ts``): the active sort
   mode is stored per workspace in ``context.workspaceState`` under key
   ``'jarvis.actors.sortMode'``. At extension activation, a pure helper reads
   ``'jarvis.actors.sortMode'``; if it is one of the three valid
   ``ActorSortMode`` values, that mode is restored. Otherwise it inspects the
   legacy boolean key ``'jarvis.actors.sortByPriority'`` (migrating ``true`` to
   ``'priority-alpha'`` and ``false`` / unset / invalid to ``'alphabetical'``);
   when the legacy key was defined, activation writes the migrated mode to
   ``'jarvis.actors.sortMode'`` and clears ``'jarvis.actors.sortByPriority'``
   (``undefined``). Every mode switch persists to ``'jarvis.actors.sortMode'``
   and updates the ``jarvis.actors.sortMode`` context key via ``setContext``.

   A group node is a ``TreeItem`` with label
   ``@${group.worktree}`` (for example ``@Lab``, ``REQ_ACTOR_WORKTREE`` AC-3),
   ``collapsibleState = Collapsed``, ``contextValue``
   ``jarvisActorGroup`` and no ``command``; ``package.json`` contributes no menu
   for that value. A group exists only while it has an Actor, because it is
   derived from the entries.

   **Actor node rendering:**

   .. code-block:: typescript

      const actor = scanner.getActor(node.id);
      const item = new vscode.TreeItem(actor?.name ?? '', vscode.TreeItemCollapsibleState.Collapsed);
      item.tooltip = actor?.summary ?? '';
      item.contextValue = 'jarvisActor';
      item.command = { command: 'jarvis.openActorSession', title: 'Open', arguments: [node] };
      const state = states.get(node.id) ?? 'idle';    // passed by the extension, DES_COM_STATE
      const mark = marks.get(node.id)?.at(-1);         // DES_ENG_ACTORMARK: most recent mark still set
      const indicator = indicators.get(node.id)?.at(-1);   // DES_ENG_ACTORINDICATOR: most recent still set
      if (state !== 'idle') {
          item.iconPath = stateIcon(state);            // DES_COM_STATE Tree
      } else if (mark) {
          item.iconPath = mark.icon;
      } else if (indicator) {
          item.iconPath = indicator.icon;
      }

   **View registration** (``extension.ts``):

   .. code-block:: typescript

      const actorsView = vscode.window.createTreeView('jarvisActors', {
          treeDataProvider: actorTreeProvider,
          showCollapseAll: true,                 // REQ_ACTOR_TREE AC-9
      });
      const first = vscode.workspace.workspaceFolders?.[0];
      if (first) { actorsView.title = `${first.name} Actors`; }  // AC-1

   **Refresh API:** ``refresh()`` fires ``onDidChangeTreeData(undefined)``.
   It is called by the scanner's ``onDidChange``, by the state listener when the
   state of an Actor changes (``DES_COM_STATE``), and when a mark or an indicator is set or
   disposed (``DES_ENG_ACTORMARK``, ``DES_ENG_ACTORINDICATOR``). With one view there is nothing to
   refresh selectively.

   **package.json (core):**

   * ``contributes.views.jarvis-explorer``: ``{ "id": "jarvisActors", "name": "Actors" }``
     (the runtime title replaces the name once a workspace is open).
   * ``contributes.menus.view/title`` for ``view == jarvisActors``:

     * ``jarvis.newActor`` (``$(add)``, ``navigation@1``),
     * ``jarvis.rescan`` (``$(refresh)``, ``navigation@2``),
     * ``jarvis.sortActorsPriorityAlpha`` (title
       ``"Sort: Alphabetical — Click for Priority + Alphabetical"``,
       icon ``$(case-sensitive)``, ``navigation@3``,
       ``when: "view == jarvisActors && jarvis.actors.sortMode != 'priority-alpha' && jarvis.actors.sortMode != 'priority-recent'"``),
     * ``jarvis.sortActorsPriorityRecent`` (title
       ``"Sort: Priority + Alphabetical — Click for Priority + Last Active"``,
       icon ``$(sort-precedence)``, ``navigation@3``,
       ``when: "view == jarvisActors && jarvis.actors.sortMode == 'priority-alpha'"``),
     * ``jarvis.sortActorsAlphabetical`` (title
       ``"Sort: Priority + Last Active — Click for Alphabetical"``,
       icon ``$(clock)``, ``navigation@3``,
       ``when: "view == jarvisActors && jarvis.actors.sortMode == 'priority-recent'"``).

   * ``contributes.commands``: ``jarvis.rescan`` (title "Jarvis: Rescan",
     icon ``$(refresh)``), ``jarvis.sortActorsPriorityAlpha``,
     ``jarvis.sortActorsPriorityRecent``, and ``jarvis.sortActorsAlphabetical``,
     all hidden from the Command Palette (``"when": "false"``). The former
     ``jarvis.sortActorsByPriorityOn`` and ``jarvis.sortActorsByPriorityOff``
     commands and ``jarvis.actors.sortByPriority`` context key are retired.
   * Context key ``jarvis.actors.sortMode`` (string: ``'alphabetical'`` |
     ``'priority-alpha'`` | ``'priority-recent'``) is initialized at extension
     activation from ``workspaceState`` (with legacy migration) and updated on
     every cycle step via ``setContext``.

   **Acceptance Criteria:**

   * AC-1: Actor nodes carry label ``name``, tooltip ``summary``,
     ``contextValue`` ``jarvisActor``, ``collapsibleState = Collapsed`` and
     the click command ``jarvis.openActorSession``.
   * AC-2: The view title is ``<first workspace folder name> Actors``.
   * AC-3: The title bar shows ``$(add)``, ``$(refresh)``, the single
     mutually exclusive 3-mode sort cycle button in ``navigation@3``
     (``jarvis.sortActorsPriorityAlpha`` / ``jarvis.sortActorsPriorityRecent``
     / ``jarvis.sortActorsAlphabetical``), and VS Code's Collapse All; Collapse
     All is provided by ``showCollapseAll`` and needs no command of its own.
   * AC-4: The provider renders, at the root level, Actor nodes and one group
     node per worktree that has an Actor, and no category or filter nodes. A
     group node has no click command and no menu.
   * AC-5: The provider is the only ``TreeDataProvider`` for Actors; no
     generic tree factory or decorator registry exists.
   * AC-6: An Actor node shows the first icon that applies, in this order: the activity state
     other than Idle (``REQ_COM_STATE``), the most recent mark (``DES_ENG_ACTORMARK``), the
     most recent indicator (``DES_ENG_ACTORINDICATOR``). Without any of them the node has no
     icon (``REQ_ACTOR_MAIL`` AC-6).
   * AC-7: ``setSortMode`` supports ``'alphabetical'`` (scanner A–Z order),
     ``'priority-alpha'`` (``error`` > ``waiting`` > ``working`` > ``mark``
     (higher ``priority`` first) > ``indicator`` (higher ``priority`` first) >
     ``idle``, then case-insensitive A–Z), and ``'priority-recent'`` (same
     tier/priority, then ``ActorActivity.lastActiveAt`` descending, then
     case-insensitive A–Z), keeping root Actors above worktree groups. The
     active mode persists per workspace in ``workspaceState`` under
     ``jarvis.actors.sortMode``, migrating legacy boolean
     ``jarvis.actors.sortByPriority`` (``true`` → ``'priority-alpha'``,
     ``false``/unset → ``'alphabetical'``).


.. design:: Actor File Children
   :id: DES_ACTOR_FILES
   :status: implemented
   :details: REQ_ACTOR_FILES_TREE
   :links: DES_ACTOR_TREE; DES_ACTOR_AGENT_DISCOVERY; DES_MSG_EDITORPLACEMENT

   **Description:**
   An Actor node expands into a "Context" category (always) and the other
   children in the order given by AC-1, ending with the recent-file nodes
   (``DES_ACTOR_RECENTFILES``). There is no "Agent" category. All are
   computed on each expansion; nothing is cached in the scanner
   (``REQ_ACTOR_FILES_TREE`` AC-10).

   **Node types:**

   .. code-block:: typescript

      interface ActorFileCategoryNode {
          kind: 'actorFileCategory';
          category: 'context';
          actorId: string;      // owning ActorEntry.id — re-resolved on expansion
      }
      interface ActorFileNode {
          kind: 'actorFile';
          filePath: string;     // absolute
          label: string;        // basename
      }
      interface ActorFileFolderNode {
          kind: 'actorFileFolder';
          folderPath: string;   // absolute
          label: string;
      }

   **Children of an Actor node:**

   .. code-block:: typescript

      async function actorChildren(actor: ActorEntry): Promise<ActorTreeNode[]> {
          const nodes: ActorTreeNode[] = [];
          nodes.push({ kind: 'actorFileCategory', category: 'context', actorId: actor.id });
          // Automations and add-on folders are appended here (DES_ACTOR_AUTOMATIONS, DES_ENG_ACTORCHILDREN)
          nodes.push(...await buildRecentNodes(actor));
          return nodes;
      }

   The tree does not resolve the Actor's agent file: ``resolveAgentFile`` is
   removed from ``actorFiles.ts`` because the tree was its only production
   caller. Agent discovery itself (``discoverAgentModes``,
   ``DES_ACTOR_AGENT_DISCOVERY``) is unchanged, runs on every call, and keeps
   no cache (``REQ_ACTOR_AGENT_DISCOVERY`` AC-6).

   **Category and folder expansion:**

   * ``context`` → ``listFolder(actor.folder)``.
   * ``actorFileFolder`` → ``listFolder(folderPath)``.

   .. code-block:: typescript

      async function listFolder(folder: string): Promise<(ActorFileNode | ActorFileFolderNode)[]> {
          let entries: fs.Dirent[];
          try { entries = await fs.promises.readdir(folder, { withFileTypes: true }); }
          catch { return []; }                      // unreadable → empty, no error
          return entries
              .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
              .map(e => e.isDirectory()
                  ? { kind: 'actorFileFolder', folderPath: path.join(folder, e.name), label: e.name }
                  : { kind: 'actorFile', filePath: path.join(folder, e.name), label: e.name });
      }

   ``readdir`` includes dot-prefixed entries; files and folders are sorted
   together (``REQ_ACTOR_FILES_TREE`` AC-3).

   **Tree items:**

   .. list-table::
      :header-rows: 1
      :widths: 25 20 55

      * - Node
        - State
        - ``contextValue`` / other
      * - category ``context``
        - Collapsed
        - ``jarvisActorFileCategory:context``; label "Context"
      * - ``actorFileFolder``
        - Collapsed
        - ``jarvisActorFileFolder``; tooltip = absolute path, forward slashes
      * - ``actorFile``
        - None
        - ``jarvisActorFile:transcript`` when ``filePath`` ends with ``.txt`` under a ``transcripts/`` path segment (case-insensitive), otherwise ``jarvisActorFile``; tooltip = absolute path, forward slashes; command ``jarvis.openActorFile``

   **``jarvis.openActorFile``** (``extension.ts``, hidden from the Command
   Palette):

   .. code-block:: typescript

      vscode.commands.registerCommand('jarvis.openActorFile',
        async (node: { filePath: string; resourceUri?: vscode.Uri }) => {
          const uri = node.resourceUri ?? vscode.Uri.file(node.filePath);
          try {
            await vscode.workspace.openTextDocument(uri);   // existence check, no creation
            if (uri.path.toLowerCase().endsWith('.md')) {
              await vscode.commands.executeCommand('markdown.showPreview', uri, DOCS_COLUMN);
            } else {
              await openAtDocs(uri, { preview: true });      // focus in place if open elsewhere
            }
          } catch {
            vscode.window.showWarningMessage(`Jarvis: Cannot open file: ${node.filePath}`);
          }
        });

   ``DOCS_COLUMN`` and ``openAtDocs`` are the Docs-column helpers of
   ``DES_MSG_EDITORPLACEMENT`` (``REQ_ACTOR_FILES_TREE`` AC-6).

   **Acceptance Criteria:**

   * AC-1: An Actor node's children are "Context", the optional
     ``Automations`` node, the add-on contributed folders, then the Actor's
     recent-file nodes (``Today``, then ``Older``,
     ``DES_ACTOR_RECENTFILES``), in this order; no "Agent" node is ever
     produced.
   * AC-2: "Context" and every subfolder are listed by ``readdir`` on each
     expansion, alphabetically, hidden entries included.
   * AC-3: ``actorChildren`` never resolves or lists the Actor's agent file,
     and ``actorFiles.ts`` no longer exports ``resolveAgentFile``.
   * AC-4: ``contextValue`` values are exactly those in the table.
   * AC-5: Clicking a file child opens it via ``jarvis.openActorFile``:
     ``.md`` as Markdown Preview in the Docs column, other files in preview
     mode in the Docs column; a missing file shows a warning and creates
     nothing.


.. design:: Actor Recent Files Tree
   :id: DES_ACTOR_RECENTFILES
   :status: implemented
   :details: REQ_ACTOR_RECENTFILES
   :links: DES_ACTOR_TREE; DES_ACTOR_FILES; DES_COM_CLIENTMODULE; DES_ACTOR_CONTEXTMENU

   **Description:**
   Appends at most two recent-file nodes as the last children of an expanded Actor
   node (after ``Context``, ``Automations`` and add-on folders,
   ``DES_ACTOR_FILES``) — a ``Today`` node and
   one ``Older`` node holding every earlier active day, both ``Collapsed``
   with the ``folder-library`` icon — by reading the Actor's AHP session history
   lazily on Actor expansion and updating live on ``chat/toolCallComplete``.
   The nodes have no settings: the whole history is used, and files of the
   Actor's own context folder are included.

   **Pure extraction and tree-building module** (``packages/core/src/engine/ahp/recentFiles.ts``,
   no ``vscode`` import per ``DES_COM_CLIENTMODULE``):

   .. code-block:: typescript

      export type RecentFileKind = 'view' | 'edit' | 'create';

      export interface RecentFileTouch {
          filePath: string;
          kind: RecentFileKind;
          timestampMs: number;
      }

      export interface RecentFileEntry {
          filePath: string;
          touches: { timestampMs: number; kind: RecentFileKind }[]; // ascending by timestampMs
      }

      export interface RecentDayGroup {
          dayKey: string;         // YYYY-MM-DD in local time
          isToday: boolean;
          files: RecentFileEntry[];
      }

      export interface RecentMonthGroup {
          kind: 'month';
          monthKey: string;       // YYYY-MM in local time
          days: RecentDayGroup[]; // newest first
      }

      export interface RecentYearGroup {
          kind: 'year';
          yearKey: string;        // YYYY in local time
          months: RecentMonthGroup[]; // newest first
      }

      export interface OlderHierarchy {
          currentMonthDays: RecentDayGroup[]; // newest first
          earlierMonths: RecentMonthGroup[];  // current year, newest first
          earlierYears: RecentYearGroup[];    // prior years, newest first
      }

      export interface RecentFolderNode {
          kind: 'folder';
          label: string;          // compacted relative segments (e.g. 'src/engine/actors') or 'External'
          isExternal: boolean;
          children: (RecentFolderNode | RecentFileLeaf)[];
      }

      export interface RecentFileLeaf {
          kind: 'file';
          label: string;          // basename
          filePath: string;
          touches: { timestampMs: number; kind: RecentFileKind }[];
      }

      export function extractRecentFileTouches(turns: readonly unknown[], workingFolder?: string): RecentFileTouch[];
      export function groupRecentFilesByDay(
          touches: readonly RecentFileTouch[],
          options: { nowMs: number; existingPaths: ReadonlySet<string>; platform?: NodeJS.Platform },
      ): RecentDayGroup[];
      export function groupOlderDays(
          olderDays: readonly RecentDayGroup[],
          nowMs: number,
      ): OlderHierarchy;
      export function buildFileTree(
          files: readonly RecentFileEntry[],
          workingFolder: string,
          platform?: NodeJS.Platform,
      ): (RecentFolderNode | RecentFileLeaf)[];

   * **Extraction (``extractRecentFileTouches``):** Walks ``turns[]``
     (completed turns plus ``activeTurn`` when present). Each turn supplies a
     timestamp from ``startedAt`` (epoch ms or ISO string; per-tool-call
     ``completedAt`` / ``startedAt`` or per-part ``timestamp`` takes
     precedence when present). Reads the installed Agent Host's wire shape
     ``responseParts[]`` where each tool-call part has ``kind === 'toolCall'``
     with a nested ``toolCall`` object (also tolerating flattened ``parts[]``
     / ``toolCalls[]`` shapes). When ``toolCall.status`` is present, only
     ``status === 'completed'`` is included (so in-flight tool calls in
     ``activeTurn`` are excluded until completion). For each matching tool
     call whose ``toolName`` is ``'view'``, ``'edit'``, or ``'create'``,
     parses ``toolInput`` (JSON string or object) and reads a non-empty string
     ``path``. Malformed JSON, missing/non-string ``path``, unknown tool
     names, and shell tools are skipped silently without throwing. Absolute
     paths resolve directly; relative paths resolve against ``workingFolder``
     (skipped when ``workingFolder`` is absent).
   * **Day grouping & filtering (``groupRecentFilesByDay``):** Computes the
     local calendar day ``YYYY-MM-DD`` for each touch, keeps every touch
     of today and earlier days regardless of age (no day window; days after
     the local day of ``nowMs`` are dropped from the view, never from the
     history), filters to ``existingPaths`` (no
     context-folder filter), deduplicates multiple touches of the same file
     within a day (case-insensitive on ``win32``), sorts each file's touches
     ascending by ``timestampMs``, sorts days newest first, and drops days
     with no remaining files. ``isToday`` compares the day with the local day
     of ``nowMs``. ``groupRecentFilesFlat`` is removed (no ``Touched`` node).
   * **Older month/year grouping (``groupOlderDays``):** Computes the local
     calendar ``currentYear = YYYY`` and ``currentMonth = YYYY-MM`` from
     ``nowMs`` (even when today itself has no touched files). Partitions the
     non-today ``olderDays`` (already sorted newest first) into:
     ``currentMonthDays`` (``dayKey.slice(0, 7) === currentMonth``),
     ``earlierMonths`` (same year, earlier month, grouped by ``YYYY-MM`` newest
     first), and ``earlierYears`` (earlier year, grouped by ``YYYY`` newest
     first, then ``YYYY-MM`` newest first). Days within each month stay sorted
     newest first. Single-day months and single-month years are still wrapped
     once a month/year boundary is crossed.
   * **Compact folder tree (``buildFileTree``):** Used under every date node. Partitions files into paths inside ``workingFolder``
     (relative tree) and paths outside ``workingFolder`` (``External``). In
     the relative tree, consecutive single-child folder nodes with no direct
     file children collapse into one node labelled with ``/``-joined segments
     (e.g. ``src/engine/actors``). Within each folder, folders sort before
     files, alphabetically (case-insensitive). External files sit under one
     ``External`` folder node (omitted when empty), sorted alphabetically by
     basename then full path.

   **AHP client read-only history & live notification**
   (``packages/core/src/engine/ahp/client.ts`` & ``messagePath.ts``, no
   ``vscode`` import):

   * ``readActorChatHistory(actorName: string, workingFolder: string): Promise<{ chat: string; turns: unknown[] } | undefined>``:
     calls ``listActorChatSessions(workingFolder)`` to find the session whose
     ``title === actorName`` (preferring non-archived, most recently modified)
     without creating a session or restoring an archived chat. Subscribes to
     the session to read ``defaultChat``, then subscribes to that chat to read
     its snapshot ``turns[]`` plus ``activeTurn`` (when present, because the
     Agent Host applies ``chat/toolCallComplete`` to ``activeTurn`` before
     moving the turn to ``turns[]`` at turn end). Returns ``undefined`` when
     disconnected, when no matching session exists, or on any error.
   * ``onToolCallComplete(listener: (chat: string) => void): () => void``:
     fired from ``MessagePath.handleNotification`` when a notification action
     has ``type === 'chat/toolCallComplete'``.

   **Tree provider nodes & rendering**
   (``packages/core/src/engine/actors/actorTreeProvider.ts``):

   .. list-table::
      :header-rows: 1
      :widths: 24 18 58

      * - Node
        - State
        - ``contextValue`` / rendering
      * - ``actorRecentDay``
        - ``Collapsed``
        - ``jarvisActorRecentDay``; today: ``label`` = ``"Today"``, ``description`` = ``"N file(s)"``, ``tooltip`` = ``YYYY-MM-DD``, ``iconPath`` = ``new vscode.ThemeIcon('folder-library')``; inside ``Older``: ``label`` = ``YYYY-MM-DD``, ``description`` = ``"N file(s)"``, ``iconPath`` = ``new vscode.ThemeIcon('calendar')``
      * - ``actorRecentOlder``
        - ``Collapsed``
        - ``jarvisActorRecentOlder``; ``label`` = ``"Older"``; ``description`` = ``"N day"`` / ``"N days"`` (total older days across nested months/years); ``iconPath`` = ``new vscode.ThemeIcon('folder-library')``; children = ``currentMonthDays``, then ``earlierMonths`` (``ActorRecentMonthNode``), then ``earlierYears`` (``ActorRecentYearNode``), all newest first
      * - ``actorRecentMonth``
        - ``Collapsed``
        - ``jarvisActorRecentMonth``; ``label`` = ``YYYY-MM``; ``description`` = ``"N day"`` / ``"N days"``; ``iconPath`` = ``new vscode.ThemeIcon('calendar')``; children = ``ActorRecentDayNode[]`` (newest first, each ``Collapsed``)
      * - ``actorRecentYear``
        - ``Collapsed``
        - ``jarvisActorRecentYear``; ``label`` = ``YYYY``; ``description`` = ``"N month"`` / ``"N months"``; ``iconPath`` = ``new vscode.ThemeIcon('calendar')``; children = ``ActorRecentMonthNode[]`` (newest first, each ``Collapsed``)
      * - ``actorRecentFolder``
        - ``Collapsed``
        - ``jarvisActorRecentExternal`` (``isExternal``) or ``jarvisActorRecentFolder``; ``label`` = compacted relative path or ``"External"``; folder icon
      * - ``actorRecentFile``
        - ``None``
        - ``jarvisActorRecentFile``; ``resourceUri`` = ``vscode.Uri.file(filePath)``; ``command`` = ``vscode.open`` with ``[resourceUri]``; plain-string ``tooltip`` = ``<filePath>\n<HH:MM> <kind>...``

   * On Actor expansion, ``buildRecentNodes(actor)`` takes no settings. It
     calls ``ahpClient.readActorChatHistory(actor.name, workingFolder)``,
     checks existence of candidate paths with ``fs.promises.access``, and
     groups with ``groupRecentFilesByDay``. The day whose ``isToday`` is true
     becomes one ``actorRecentDay`` node (children built via
     ``buildFileTree``), appended only when it exists; the remaining days
     (day keys before today's) are partitioned via ``groupOlderDays(older, options.nowMs)``
     into one ``actorRecentOlder`` node (``{ kind: 'actorRecentOlder', count, children }``,
     ``count`` = total number of older days across nested months and years)
     whose children are ``currentMonthDays`` (``actorRecentDay``),
     ``earlierMonths`` (``actorRecentMonth`` containing ``actorRecentDay``
     children), and ``earlierYears`` (``actorRecentYear`` containing
     ``actorRecentMonth`` children), all newest first, appended after today's
     node only when at least one older day exists. Neither the constant ``RECENT_DAYS_DIRECT_LIMIT`` nor
     the settings ``jarvis.actors.recentFilesDays``,
     ``recentFilesShowTouched``, ``recentFilesShowByDate`` and
     ``recentFilesHideContext`` exist any more
     (``DES_CFG_MANIFEST``). The provider's ``RecentFilesDeps`` keeps only
     ``workingFolder``, ``readActorChatHistory`` and ``now``. It also remembers
     the subscribed ``chat`` id and the exact ``ActorNode`` object reference
     returned by ``getChildren()`` so ``ahpClient.onToolCallComplete`` fires
     ``_onDidChangeTreeData.fire(registeredActorNode)`` by reference identity
     (matching VS Code's ``ExtHostTreeView`` node lookup) for expanded Actors
     only, without refreshing unrelated or collapsed Actors and without
     storing file history.

   **Acceptance Criteria:**

   * AC-1: ``extractRecentFileTouches`` extracts completed ``view``, ``edit``,
     and ``create`` tool calls from Agent Host ``responseParts[]``
     (``kind === 'toolCall'`` with nested ``toolCall``, including completed
     calls in ``activeTurn``) carrying valid ``path`` strings, and skips
     in-flight calls, malformed ``toolInput``, missing/non-string ``path``,
     and non-file/shell tools without throwing.
   * AC-2: ``groupRecentFilesByDay`` keeps every day up to today (no day
     window; future-dated days are dropped from the view), drops missing files, keeps files under ``actor.folder``, and
     deduplicates touches per file per day (newest day first).
   * AC-3: ``buildFileTree`` compacts single-child relative folder chains
     inside the Actor's working folder and groups files outside it under
     ``External`` for each date node.
   * AC-4: ``readActorChatHistory`` includes ``chatState.turns[]`` and
     ``chatState.activeTurn`` (when present), never creates a session or
     restores an archived chat, and returns ``undefined`` cleanly when
     disconnected or when no chat exists.
   * AC-5: Under an Actor, after the children ordered by
     ``DES_ACTOR_FILES`` AC-1 (``Context``, ``Automations`` when present,
     add-on folders), at most two recent-file nodes appear, both ``Collapsed`` with
     codicon ``folder-library``: today's ``actorRecentDay`` (label ``Today``,
     description ``N file(s)``, tooltip ``YYYY-MM-DD``, omitted when today has
     no existing file) followed by ``actorRecentOlder`` (label ``Older``, description
     ``N day`` / ``N days``, ``contextValue = jarvisActorRecentOlder``,
     omitted when no earlier day exists) whose children follow
     ``groupOlderDays`` newest first: current-month ``actorRecentDay`` nodes,
     then earlier current-year ``actorRecentMonth`` nodes (``YYYY-MM``,
     ``contextValue = jarvisActorRecentMonth``, description
     ``N day`` / ``N days``), then earlier-year ``actorRecentYear`` nodes
     (``YYYY``, ``contextValue = jarvisActorRecentYear``, description
     ``N month`` / ``N months``) containing their ``actorRecentMonth`` nodes,
     all ``Collapsed`` and uncapped. No
     ``actorRecentTouched`` node exists and no other day node appears
     directly under the Actor. ``actorRecentFile`` nodes set ``resourceUri``,
     open via ``vscode.open``, carry ``contextValue = jarvisActorRecentFile``,
     and render the plain-string tooltip.
   * AC-6: ``chat/toolCallComplete`` notifications for an expanded Actor's
     subscribed chat trigger a live tree refresh targeting the exact
     registered ``ActorNode`` object reference returned by ``getChildren()``.


.. design:: Actor Automations Node
   :id: DES_ACTOR_AUTOMATIONS
   :status: implemented
   :details: REQ_ACTOR_AUTOMATIONS
   :links: DES_ACTOR_TREE; DES_COM_AUTOMATIONS

   **Description:**
   ``ActorTreeProvider`` (``packages/core/src/engine/actors/actorTreeProvider.ts``)
   accepts an optional ``automations?: AhpAutomationsPort`` dependency and
   renders each Actor's Reminders and Heartbeats under one foldable
   ``Automations`` node directly after ``Context``.

   **Node types:**

   .. code-block:: typescript

      export interface ActorAutomationsNode {
          kind: 'actorAutomations';
          actorId: string;
          actorAddress: string;
          entries: JarvisAutomationEntry[];
      }

      export interface ActorAutomationItemNode {
          kind: 'actorAutomationItem';
          entry: JarvisAutomationEntry;
      }

   **Behaviour:**

   * When ``getChildren(actorNode)`` runs, if ``automations`` is configured and
     ``automations.list({ actor: actor.address })`` (falling back to
     ``actor.name`` for root Actors, and excluding transient
     ``meta['jarvis.runNow'] === true`` entries) returns a non-empty array,
     append one ``ActorAutomationsNode`` (``collapsibleState = Collapsed``,
     ``label = 'Automations'``, ``description = `${entries.length}``,
     ``iconPath = new vscode.ThemeIcon('clock')``,
     ``contextValue = 'jarvisActorAutomations'``) directly after ``Context``.
   * ``getChildren(actorAutomationsNode)`` maps each ``entry`` to an
     ``ActorAutomationItemNode`` (``collapsibleState = None``):

     - ``kind === 'reminder'``: ``label = truncate(entry.text, 60)``,
       ``description = formatCountdown(entry.nextRunAt ?? entry.runAt)``,
       ``iconPath = new vscode.ThemeIcon('bell')``,
       ``contextValue = 'jarvisReminder'``.
     - ``kind === 'heartbeat'``: ``label = entry.title``,
       ``description = entry.enabled ? formatNextRun(entry.nextRunAt ?? entry.runAt) : '⏸ paused'``,
       ``iconPath = new vscode.ThemeIcon(entry.enabled ? 'pulse' : 'debug-pause')``,
       ``contextValue = entry.enabled ? 'heartbeatJob' : 'heartbeatJobPaused'``.
   * Clicking an ``ActorAutomationItemNode`` invokes
     ``jarvis.openMessageActorChat`` with ``{ destination: entry.actor }`` so
     the user jumps straight to that Actor's chat.
   * Subscribing to ``automations.onChanged`` refreshes the Actors tree live
     (``this.refresh()``).
   * **Display-visibility filtering:** ``ActorTreeProvider`` accepts optional
     visibility callbacks ``automationVisibility?: { showReminders: () => boolean; showHeartbeats: () => boolean }``
     (both defaulting to ``() => true``). In ``extension.ts``, these read
     ``vscode.workspace.getConfiguration('jarvis.reminders').get<boolean>('showInActorTree', true)``
     and
     ``vscode.workspace.getConfiguration('jarvis.heartbeat').get<boolean>('showInActorTree', true)``
     live on each tree evaluation. Before computing the ``Automations`` node
     and its count, ``ActorTreeProvider`` filters the Actor's automation entries
     by kind (keeping ``kind === 'reminder'`` iff ``showReminders()`` and
     ``kind === 'heartbeat'`` iff ``showHeartbeats()``); when zero visible
     entries remain, the ``Automations`` node is omitted. ``extension.ts``
     subscribes to ``vscode.workspace.onDidChangeConfiguration`` for
     ``jarvis.reminders.showInActorTree`` and
     ``jarvis.heartbeat.showInActorTree`` and calls ``actorProvider.refresh()``
     so changes take effect immediately without reload and never affect
     scheduling, delivery, or feature activation.

   **Acceptance Criteria:**

   * AC-1: An Actor with visible Reminders and/or Heartbeats shows one collapsed
     ``Automations`` node containing only the enabled kinds; an Actor with zero
     visible entries omits the node.
   * AC-2: Inline cancel/pause/resume actions on ``ActorAutomationItemNode``
     reuse the same commands and ``AhpAutomationsPort`` as the overview views.
   * AC-3: ``automations.onChanged`` and configuration changes to
     ``jarvis.reminders.showInActorTree`` / ``jarvis.heartbeat.showInActorTree``
     refresh the tree live without affecting scheduling or delivery.


.. design:: Actor Context Menus
   :id: DES_ACTOR_CONTEXTMENU
   :status: implemented
   :details: REQ_ACTOR_CONTEXTACTIONS; REQ_ACTOR_FILES_TREE; REQ_ACTOR_RECENTFILES
   :links: DES_ACTOR_SESSIONRESET; DES_ACTOR_TREE; DES_ACTOR_FILES; DES_ACTOR_RECENTFILES; DES_COM_OPEN

   **Description:**
   Right-click menus on Actor nodes, Context file children, and Recent Files
   leaf nodes. All commands are registered in ``extension.ts`` and hidden from
   the Command Palette (``"when": "false"``).

   **Commands:**

   .. code-block:: typescript

      // Actor node → Actor folder (REQ_ACTOR_CONTEXTACTIONS AC-2);
      // Recent file node → file URI (REQ_ACTOR_RECENTFILES AC-7)
      const folderUri = (n: ActorNode) => vscode.Uri.file(scanner.getActor(n.id)!.folder);
      const itemUri = (n: ActorNode | ActorRecentFileNode) =>
          n.kind === 'actorRecentFile' ? (n.resourceUri ?? vscode.Uri.file(n.filePath)) : folderUri(n);
      'jarvis.revealInExplorer':       (n) => executeCommand('revealInExplorer', itemUri(n))
      'jarvis.revealInOS':             (n) => executeCommand('revealFileInOS', itemUri(n))
      'jarvis.openInTerminal':         (n: ActorNode) => executeCommand('openInTerminal', folderUri(n))
      'jarvis.openActorRecentFileWith': (n: ActorRecentFileNode) => executeCommand('vscode.openWith', itemUri(n))

      // Paths (REQ_ACTOR_CONTEXTACTIONS AC-3, REQ_ACTOR_FILES_TREE AC-8)
      function copyPaths(n): { folder: string; full: string } {
          switch (n.kind) {
            case 'actor':           { const f = scanner.getActor(n.id)!.folder; return { folder: f, full: f }; }
            case 'actorFile':       return { folder: path.dirname(n.filePath), full: n.filePath };
          }
      }
      'jarvis.copyPath':     (n) => clipboard.writeText(copyPaths(n).folder)
      'jarvis.copyFullPath': (n) => clipboard.writeText(copyPaths(n).full)
      'jarvis.copyFileName': (n: ActorFileNode) => clipboard.writeText(path.basename(n.filePath))

   ``itemUri(n)`` resolves to the Actor folder for an Actor node and to the
   file URI for an ``ActorRecentFileNode``. Copy Path and Copy Full Path
   deliberately both give the folder for an Actor node, which has no file name
   (``REQ_ACTOR_CONTEXTACTIONS`` AC-3).

   **package.json ``view/item/context`` (core):**

   .. list-table::
      :header-rows: 1
      :widths: 24 38 38

      * - ``viewItem``
        - Group ``open`` / ``context-actions``
        - Group ``clipboard@1..3``
      * - ``jarvisActor``
        - ``jarvis.openActorSession``; ``jarvis.revealInExplorer``, ``jarvis.revealInOS``, ``jarvis.openInTerminal``
        - ``jarvis.copyPath``, ``jarvis.copyFullPath``; group ``session@9`` (after the clipboard group): ``jarvis.resetActorSession`` (``DES_ACTOR_SESSIONRESET``)
      * - ``jarvisActorFile`` / ``jarvisActorFile:transcript`` (``viewItem =~ /^jarvisActorFile(:|$)/``)
        - ``jarvis.openActorFile``
        - ``jarvis.copyPath``, ``jarvis.copyFullPath``, ``jarvis.copyFileName``
      * - ``jarvisActorRecentFile``
        - ``jarvis.openActorRecentFileWith``; ``jarvis.revealInExplorer``, ``jarvis.revealInOS``
        - —

   Titles: "Open", "Open With...", "Reveal in Explorer", "Reveal in File
   Explorer", "Open in Terminal", "Copy Path", "Copy Full Path", "Copy File
   Name", "Delete Chat Session...". Categories, day nodes, and folders have no context menu.

   **Acceptance Criteria:**

   * AC-1: The menus contain exactly the entries in the table.
   * AC-2: Reveal, Terminal and both Copy Path commands on an Actor node act
     on the Actor folder.
   * AC-3: None of these commands appears in the Command Palette.


.. design:: Reset an Actor's Chat
   :id: DES_ACTOR_SESSIONRESET
   :status: implemented
   :details: REQ_ACTOR_SESSIONRESET
   :links: DES_ACTOR_CONTEXTMENU; DES_ACTOR_TREE; DES_COM_BINDING; DES_COM_OPEN; DES_COM_STATE; DES_COM_CLIENTMODULE

   **Description:**
   The command ``jarvis.resetActorSession`` is registered in ``extension.ts``
   with the other Actor-node commands (``DES_ACTOR_CONTEXTMENU``), takes an
   ``ActorNode`` and runs the steps below. The AHP calls sit in the client
   (``DES_COM_BINDING`` "Disposing the chat of an Actor"); the command holds no
   session state of its own and keeps the extension free of RPC details.

   **Steps:**

   .. code-block:: typescript

      async (n: ActorNode) => {
          const actor = scanner.getActor(n.id);
          if (!actor) { return; }
          if (!client.isConnected()) { info('Jarvis: not connected to the Agent Host'); return; }     // AC-8
          const sessions = await client.findActorChatSessions(actor.name, workingFolderOf(actor));  // addresses; archived ones too
          if (sessions.length === 0) { info(`Jarvis: ${actor.name} has no chat`); return; }  // AC-8
          const busy = ['working', 'waiting'].includes(activity.stateOf(actor.id));
          const ok = await window.showWarningMessage(
              `Delete the chat of "${actor.name}"?` + (sessions.length > 1 ? ` (${sessions.length} sessions)` : '') +
              (busy ? ' The Actor is busy; its running turn is lost.' : ''),
              { modal: true, detail: 'The Actor, its files and queued messages stay.' }, 'Delete Chat');
          if (ok !== 'Delete Chat') { return; }                                // AC-2: nothing changed
          await closeTabsOf(sessions);                                         // AC-3
          await client.disposeChatSessions(actor.address ?? actor.name, sessions);  // AC-4, AC-5; throws with the reason on failure
          actorTree.refresh();                                                 // AC-5
      }

   **Closing tabs:** ``closeTabsOf`` reads ``vscode.window.tabGroups.all`` and
   closes with ``tabGroups.close`` every tab whose ``tab.input.uri.toString()``
   equals the editor address ``agent-host-<provider>:/<id>`` of one of the
   sessions (the same derivation as ``DES_COM_OPEN`` step 2); a tab label is never
   used. A tab that is not there is no error. The tabs close before the
   sessions are disposed, so no read-only tab of a gone session remains.

   **Errors:** ``disposeChatSessions`` disposes every session it is given, also
   after one fails, and throws once at the end with the first reason. The command
   shows that reason as an error notification. The client's own failure is logged
   by ``DES_COM_LOGGING``.

   **Scope:** the command reads the Actor only for its name, working folder and
   state; it writes no file of the Actor and does not touch the Inbox
   (``REQ_ACTOR_SESSIONRESET`` AC-6). After the reset the next ``Open`` runs
   ``DES_COM_OPEN`` step 1 and creates a new chat because the lookup finds none.

   **Residual (USER REVIEW REQUIRED):** every session that matches the name and
   working folder of the Actor is deleted, not only the one the lookup would pick,
   because a surviving older session would be found again and the Actor would not
   start afresh. The confirmation names the count when it is more than one. The
   deletion cannot be undone.

   **Acceptance Criteria:**

   * AC-1: The confirmation precedes every other effect, and its text differs
     when the state of the Actor is Working or Waiting.
   * AC-2: Tabs are closed by comparing the editor address of the tab, not
     the label; a tab of another Actor stays open.
   * AC-3: With two sessions of the same name and folder, both are disposed and
     the next ``Open`` creates one new chat.
   * AC-4: When one disposal fails, the others still run and the command shows
     the first reason.
   * AC-5: No file of the Actor and no queued message changes.


.. design:: Actor Creation
   :id: DES_ACTOR_CREATE
   :status: implemented
   :details: REQ_ACTOR_CREATE; REQ_ACTOR_CREATETOOL; REQ_ACTOR_WORKTREECREATE; REQ_ACTOR_SCHEMA
   :links: DES_ACTOR_SCANNER; DES_ACTOR_WHOAMI; DES_COM_OPEN; DES_AUT_LISTMODELS

   **Description:**
   ``engine/actors/actorCreation.ts`` owns everything that touches the file
   system when an Actor is created. Both entry points — the ``+`` command
   ``jarvis.newActor`` and the tool ``jarvis_createActor``
   (``DES_ACTOR_CREATETOOL``) — call it; ``extension.ts`` only wires
   dialogs, the tool registration and session opening.

   **Shared module:**

   .. code-block:: typescript

      /** Throws Error("invalid actor name: <reason>") — REQ_ACTOR_CREATETOOL AC-5 (rejects "@" and reserved "skills", case-insensitive). */
      export function validateActorName(name: string): void;

      /**
       * Throws Error("invalid worktree name: <reason>") — REQ_ACTOR_WORKTREECREATE AC-2:
       * the rules of validateActorName, plus the group-folder rule of
       * REQ_ACTOR_WORKTREE AC-8 (`<actorsFolder>/<worktree>/actor.yaml` exists).
       */
      export async function validateWorktreeName(worktree: string, actorsFolder: string): Promise<void>;

      /** Same rules as validateActorName; returns the message for InputBox validateInput. */
      export function actorNameProblem(name: string): string | undefined;

      /** Throws Error("invalid actor summary: <reason>") for a missing, empty or white-space-only value — REQ_ACTOR_CREATETOOL AC-10. */
      export function validateActorSummary(summary: unknown): void;

      /** Same rule as validateActorSummary; returns the message for InputBox validateInput. */
      export function actorSummaryProblem(summary: string): string | undefined;

      /**
       * REQ_ACTOR_CREATETOOL AC-11. `listModels` is injected (extension.ts passes
       * listAvailableModels of DES_AUT_LISTMODELS), so the engine does not
       * import the apps layer. No entry with that `model` value, also in an empty
       * list → Error('model not available: "<model>"' + the available entries);
       * listModels rejects → Error('jarvis_createActor: model catalog not available').
       */
      export async function validateModel(model: string,
          listModels: () => Promise<{ vendor: string; model: string }[]>): Promise<void>;

      /** mkdir -p <actorsFolder>[/<worktree>]/<name>, write actor.yaml and context.md. Caller has checked non-existence and validated the summary. */
      export async function writeActorFiles(actorsFolder: string, a: {
          name: string; summary: string; worktree?: string;
      }): Promise<string /* absolute Actor folder */>;

      /**
       * Rescans, then returns the folder that blocks creating `name` in the
       * location `worktree` (the root when omitted), or undefined:
       * <actorsFolder>[/<worktree>]/<name> when it exists on disk (with or
       * without actor.yaml), otherwise the folder of an Actor of that location
       * whose name is `name` (any resolveName(name, worktree) result other than
       * 'unknown'; for 'ambiguous' the first match). An Actor of the same name in
       * another location does not block.
       */
      export async function existingActorFolder(actorsFolder: string, name: string,
          scanner: ActorScanner, worktree?: string): Promise<string | undefined>;

   **File contents** (``REQ_ACTOR_CREATETOOL`` AC-2,
   ``REQ_ACTOR_WORKTREECREATE`` AC-8; ``<actorName>`` is ``name`` for a root
   Actor and ``<name>@<worktree>`` for a worktree Actor):

   .. code-block:: yaml

      name: "<actorName>"
      summary: "<summary>"

   Both fields are always written; values are double-quoted with ``\``
   and ``"`` escaped (``yamlString``). ``context.md`` is seeded with:

   .. code-block:: markdown

      # <actorName>

      <summary>

      ## Actor-Skills

      Before acting, read a matching linked `SKILL.md` in full — never rely on the index summary alone.

   The trailing newline ends the file (``REQ_ACTOR_CREATE`` AC-12). The
   summary is never blank here, because both entry points validate it first;
   the model is not part of these files, it lives only in the agent file
   (``DES_ACTOR_WHOAMI``). The folder name is the verbatim ``name``
   (``REQ_ACTOR_SCHEMA`` AC-6); the group folder of a worktree Actor is the
   verbatim ``worktree``. The command passes no ``worktree``
   (``REQ_ACTOR_WORKTREECREATE`` AC-9).

   **``jarvis.newActor`` flow** (``REQ_ACTOR_CREATE``):

   1. InputBox for the name with ``validateInput: actorNameProblem``;
      cancel → return (AC-1, AC-2, AC-8).
   2. Resolve the actors folder; none → show "no workspace" and return.
      ``existingActorFolder(actorsFolder, name, actorScanner)`` returns a
      folder → error notification
      ``Jarvis: An Actor named "<name>" already exists: <folder>``, return,
      nothing written (AC-3). The rescan inside the check catches an
      ``actor.yaml`` edited by hand since the last scan.
   3. InputBox for the summary with ``validateInput: actorSummaryProblem``;
      Escape → return, nothing written (AC-4, AC-8).
   4. QuickPick for the model (AC-11). The first item is "No model"; the others
      come from ``listAvailableModels()`` (``DES_AUT_LISTMODELS``), one per
      entry, with the ``model`` value as label and the vendor as description,
      because that list carries no display name. When ``listAvailableModels()``
      rejects, a warning is logged and only "No model" is offered. Escape →
      return, nothing written (AC-8). The picker is the check of the model, so
      the command does not call ``validateModel``.
   5. ``writeActorFiles(folder, { name, summary })`` (AC-5).
   6. ``ensureActorAgent({ name, folder, summary, model })``
      (``DES_ACTOR_WHOAMI``), with ``model`` omitted for "No model"; no
      persona picker is shown, and a ``skipped`` result does not abort the
      creation (AC-6).
   7. ``await actorScanner.rescan()`` (AC-7).
   8. When ``jarvis.actors.openSessionOnCreate`` is ``true``, execute
      ``jarvis.openActorSession`` with the new Actor's node (AC-9).

   **package.json (core):**

   * ``contributes.commands``: ``jarvis.newActor`` (title "Jarvis: New
     Actor", icon ``$(add)``), hidden from the Command Palette; title-bar
     placement in ``DES_ACTOR_TREE``.
   * ``contributes.configuration`` (Actors group):
     ``jarvis.actors.openSessionOnCreate`` — ``boolean``, default ``true``,
     description: "Open the new Actor's chat right after creating it. Turn
     off to keep your current chat in focus, e.g. when creating several
     Actors in a row." (AC-10).

   **Acceptance Criteria:**

   * AC-1: Folder creation and all writes of ``actor.yaml`` and
     ``context.md`` happen only in ``actorCreation.ts``.
   * AC-2: The command and the tool produce byte-identical files for the
     same name, summary and model.
   * AC-3: An existing target folder, or an existing Actor with the same
     name in the same location, aborts the command before any write; both entry
     points decide this through ``existingActorFolder`` only.
   * AC-4: ``ensureActorAgent`` runs after the files exist, in both entry
     points; its result never aborts the creation.
   * AC-5: The session is opened only when
     ``jarvis.actors.openSessionOnCreate`` is ``true``.
   * AC-6: A blank summary is rejected in the InputBox, and Escape in the name
     InputBox, the summary InputBox or the model picker ends the command with
     no file written.
   * AC-7: The model picker lists "No model" first and then exactly the entries
     of ``listAvailableModels()``; "No model" writes no ``model`` line.


.. design:: jarvis_createActor Tool
   :id: DES_ACTOR_CREATETOOL
   :status: implemented
   :details: REQ_ACTOR_CREATETOOL; REQ_ACTOR_WORKTREECREATE; REQ_ENG_TOOLREF
   :links: DES_ACTOR_WORKTREE; DES_ACTOR_CREATE; DES_ACTOR_WHOAMI; DES_COM_OPEN; DES_ENG_REGISTER_TOOL; DES_MSG_QUEUESTORE; DES_AUT_LISTMODELS

   **Description:**
   ``jarvis_createActor`` is registered with ``engine.registerTool()``
   (LM and MCP, ``DES_ENG_REGISTER_TOOL``) whenever the actors folder is
   resolvable at activation; no feature setting gates it. Handler logic lives in ``actorCreation.ts``
   (``createActorHandler``) so LM and MCP share it. The handler gets the model
   list as the dependency ``listModels``, which ``extension.ts`` wires to
   ``listAvailableModels()`` (``DES_AUT_LISTMODELS``); a call without ``model``
   never calls it.

   **Algorithm:**

   1. ``validateActorName(name)`` (AC-5).
   2. ``validateActorSummary(summary)`` (``REQ_ACTOR_CREATETOOL`` AC-10).
   3. An ``agent`` input is ignored: it is neither validated nor written
      (``REQ_ACTOR_CREATETOOL`` AC-1). ``createWorktree`` ``true`` without
      ``worktree`` → throw ``"invalid worktree: createWorktree needs a worktree"``
      (``REQ_ACTOR_WORKTREECREATE`` AC-1).
   4. Resolve the actors folder; none → throw
      ``"jarvis_createActor: no workspace open"`` (AC-8). ``worktree`` given →
      ``validateWorktreeName(worktree, actorsFolder)``.
   5. ``worktree`` given → ``worktreeFolder(root, worktree)`` and
      ``listGitWorktrees(root)`` (``DES_ACTOR_WORKTREE``). The worktree exists
      when the folder is in the list. It does not exist and ``createWorktree`` is
      not ``true`` → throw ``"worktree not found: <folder>"``, unless step 6 ends
      the call.
   6. ``existingActorFolder(actorsFolder, name, actorScanner, worktree)``
      returns a folder → return
      ``{ created: false, reason: 'actor "<address>" already exists; no action taken', path }``
      with ``path`` the workspace-relative returned folder, and do nothing
      else: no write, no enqueue, no session, no worktree (AC-2, AC-7). The
      "worktree not found" of step 5 is thrown after this check, not before.
   7. ``model`` given → ``validateModel(model, listModels)``
      (``REQ_ACTOR_CREATETOOL`` AC-11). It throws before any file or message
      exists. ``model`` not given → nothing is queried.
   8. The worktree does not exist and ``createWorktree`` is ``true`` →
      ``createGitWorktree(root, folder)`` (``DES_ACTOR_WORKTREE``); a failure
      throws ``"worktree creation failed: <reason>"``.
   9. ``writeActorFiles(actorsFolder, { name, summary, worktree })`` (writing
      ``<name>@<worktree>`` as YAML ``name`` and ``context.md`` heading when
      ``worktree`` is set), then
      ``ensureActorAgent({ name: <canonical address>, folder, summary, model, worktree })``
      (``DES_ACTOR_WHOAMI``, ``REQ_ACTOR_CREATETOOL`` AC-6).
   10. ``initialMessage`` →
       ``appendMessage(messagesPath, <canonical address>, 'jarvis_createActor', initialMessage)``
       and reload the Messages view (AC-4). The canonical address is ``name``, or
       ``name@worktree`` with ``worktree`` (``DES_ACTOR_ADDRESS``).
   11. ``await actorScanner.rescan()`` (AC-3).
   12. When ``jarvis.actors.openSessionOnCreate`` is ``true``: execute
       ``jarvis.openActorSession`` with the node of the new Actor; a failure is
       logged at ``warn`` and does not fail the tool (AC-9).
   13. Return ``{ created: true, path }``; ``path`` is workspace-relative with
       forward slashes.

   A write failure after step 8 leaves the worktree in place; Jarvis removes no
   worktree (``REQ_ACTOR_WORKTREECREATE`` AC-6).

   **package.json ``languageModelTools``:**

   .. code-block:: json

      {
        "name": "jarvis_createActor",
        "displayName": "Create Actor",
        "toolReferenceName": "jarvis_core_createActor",
        "canBeReferencedInPrompt": true,
        "icon": "$(add)",
        "modelDescription": "jarvis_core: Creates a Jarvis Actor (actor.yaml and context.md) in a new folder under the configured actors folder (setting jarvis.actors.folder, default .jarvis/actors). Returns created: false without changes when an Actor with that name or folder already exists in the same location. Needs a name and a non-blank summary; an optional model must be one that jarvis_listModels returns. With the optional worktree (a folder name, no @) the Actor belongs to that Git worktree of the workspace repository and works in its folder; a missing worktree is created, with git worktree add --detach, only when createWorktree is true.",
        "inputSchema": {
          "type": "object",
          "required": ["name", "summary"],
          "properties": {
            "name":           { "type": "string", "description": "Actor name; used verbatim as the folder name." },
            "summary":        { "type": "string", "description": "Short description of the Actor; required, not blank. It is also the description of the Actor's agent." },
            "model":          { "type": "string", "description": "Optional language model of the Actor's agent: a model value from jarvis_listModels. Omit it for no model." },
            "initialMessage": { "type": "string", "description": "Optional first message queued for the new Actor." },
            "worktree":       { "type": "string", "description": "Optional name of a Git worktree of the workspace repository (the folder name; no @). The Actor belongs to it and works in its folder. Omit it for an Actor of the workspace itself." },
            "createWorktree": { "type": "boolean", "description": "Create the worktree when it does not exist (git worktree add --detach). Default false; needs worktree." }
          }
        }
      }

   **Acceptance Criteria:**

   * AC-1: Error messages use the prefixes ``invalid actor name:``,
     ``invalid actor summary:``, ``model not available:``,
     ``jarvis_createActor: model catalog not available``,
     ``jarvis_createActor: no workspace open``, ``invalid worktree name:``,
     ``invalid worktree:``, ``worktree not found:`` and
     ``worktree creation failed:``.
   * AC-2: An existing folder, or an existing Actor with that name in the same
     location, yields ``created: false`` and no side effect, including no
     session opening and no new worktree.
   * AC-3: Files are written through ``writeActorFiles`` only.
   * AC-4: The tool is not gated by any feature setting.
   * AC-5: The input schema has no ``agent`` property; a caller that passes
     one anyway (e.g. through ``invokeTool``) is not rejected and the value
     has no effect.
   * AC-6: The ``modelDescription`` places the new Actor under the configured
     actors folder, names the setting ``jarvis.actors.folder`` and its default
     ``.jarvis/actors``, and states no fixed
     ``<workspace>/.jarvis/actors/<name>/`` path (``REQ_ACTOR_CREATETOOL``
     AC-2: the folder follows the setting).
   * AC-7: The input schema requires ``name`` and ``summary`` and has the
     optional ``model``, ``worktree`` and ``createWorktree``. A blank summary, an
     invalid worktree name and a model that is not in the list
     raise their error before any file is written or message is queued; a call
     without ``model`` never calls ``listModels``.
   * AC-9: ``git worktree add`` runs only in step 8, after every check that can
     refuse the call; ``createWorktree`` ``false`` never runs it.
   * AC-10: ``initialMessage`` is queued for the canonical address of the new
     Actor, so it reaches the Actor of the worktree and not a same-named Actor of
     the root.


.. design:: Actor Identity via Own Agent
   :id: DES_ACTOR_WHOAMI
   :status: implemented
   :details: REQ_ACTOR_WHOAMI; REQ_ACTOR_WORKTREE; REQ_ACTOR_BINDING
   :links: DES_ACTOR_WORKTREE; DES_ACTOR_AGENT_DISCOVERY; DES_ACTOR_SCANNER; DES_ACTOR_CREATE

   **Description:**
   ``engine/actors/actorAgent.ts`` owns the Actor's agent file. Its one
   function ``ensureActorAgent`` makes the file exist and carry the two
   Jarvis lines, and nothing else in Jarvis writes an agent file. The spec ID
   is kept for traceability from the former ``jarvis_whoAmI`` tool, which is
   removed together with its handler and its ``package.json`` contribution. The agent body reaches
   every request of the session, so the Actor knows its name and the
   location of its ``context.md`` without a tool call
   (``REQ_ACTOR_WHOAMI``).

   **Signature:**

   .. code-block:: typescript

      export type EnsureAgentResult =
          | { status: 'ready'; mode: string }   // mode = the Actor name
          | { status: 'skipped';
              reason: 'nameMismatch' | 'duplicateAgent' | 'noWorkspace' | 'noWorkingFolder' | 'writeFailed' };

      /**
       * Precondition: the address of the Actor resolved to exactly one Actor, or
       * the Actor was just created. `worktree` is the ActorEntry.worktree; it
       * selects the working folder (DES_ACTOR_WORKTREE). Never throws; a
       * failure is logged and returned.
       */
      export async function ensureActorAgent(
          actor: { name: string; folder: string; worktree?: string; summary?: string; model?: string }
      ): Promise<EnsureAgentResult>;

   ``model`` is the value ``validateModel`` accepted, or the one the command's
   picker offered. Only the two creation callers pass it. The function has no
   access to the model list and never queries it.

   **Callers** (``REQ_ACTOR_WHOAMI`` AC-4), and only these:

   * ``resolveActorForChat`` in ``extension.ts`` (``DES_COM_BINDING``). It runs
     before the client creates the chat of an Actor, opens it or delivers into
     it, so one call there covers ``jarvis.openActorSession``,
     ``jarvis.sendMessages`` and the automatic announcement.
   * ``jarvis.newActor`` (``DES_ACTOR_CREATE`` step 6).
   * ``createActorHandler`` for ``jarvis_createActor``
     (``DES_ACTOR_CREATETOOL`` step 7).

   **Algorithm:**

   1. Calls for the same Actor are serialized by its canonical address
      (``DES_ACTOR_ADDRESS``; ``name`` for a root Actor), so a second call waits
      for the first and two deliveries to one Actor never write the file twice
      at the same time, while Actors of the same name in different locations do
      not wait for each other.
   2. The working folder is the first workspace folder for a root Actor, the
      folder the actors folder is resolved against
      (``DES_CFG_PATHRESOLVER``), and ``worktreeFolder(root, worktree)`` for a
      worktree Actor (``DES_ACTOR_WORKTREE``). The target folder is
      ``.github/agents/`` of it. No workspace folder → ``skipped``
      (``noWorkspace``). A working folder that is no directory → ``skipped``
      (``noWorkingFolder``), and nothing is created, not even the folder.
   3. ``discoverAgentModes(<working folder>)`` for every Actor (root and
      worktree alike; ``DES_ACTOR_AGENT_DISCOVERY``); the candidates are the
      entries whose identity equals the Actor name. Passing ``workingFolder``
      scopes discovery to the Actor's own folder in multi-root workspaces, so
      agents in later workspace folders neither fail with ``ENOENT``
      (``writeFailed``) nor collide as ``duplicateAgent``.

      * More than one → no file is touched; one warning notification
        naming the files; ``skipped`` (``duplicateAgent``).
      * Exactly one → step 4 on that file, whatever its file name is.
      * None → the target file is ``<Actor name>.agent.md``. When it
        already exists, it is not the Actor's agent (its ``name`` differs, or
        discovery skips it): no file is touched; one warning notification
        naming the file; ``skipped`` (``nameMismatch``). Otherwise step 5.
   4. **Restore the two lines.** Find the end of the front matter (the
      closing ``---`` line of a file that starts with ``---``; no front
      matter means the start of the file). Directly after it, line 1 is
      replaced when it starts with ``You act as Actor ``, otherwise
      inserted; the following line is replaced when it starts with
      ``Your context memory is ``, otherwise inserted. The line ending of
      the file (``\n`` or ``\r\n``) is kept. The file is written only when
      the result differs from the content read.
   5. **Create.** Create the folder when needed and write the file below. The
      front matter carries a ``description``: the summary of the Actor on one
      line, or the Actor name when the summary is empty, because the Agent Host
      lists an agent file only when it has one (``REQ_COM_CHATNAME`` AC-5); an
      existing file gets a ``description`` by the same rule when it has none.
      The front matter carries a ``model`` line when, and only when, the call
      passed ``model``. A write error is logged and returns ``skipped``
      (``writeFailed``).
   6. Return ``{ status: 'ready', mode: <Actor name> }``.

   **File content** (steps 4 and 5; ``<rel>`` is the workspace-relative path
   of ``<Actor folder>/context.md`` with forward slashes for a root Actor, and
   the absolute path of that file with forward slashes for a worktree Actor, whose
   ``context.md`` is outside its working folder):

   .. code-block:: text

      ---
      name: "<Actor name>"
      description: "<summary on one line, or the Actor name>"
      model: "<model>"
      ---
      You act as Actor <Actor name>
      Your context memory is <rel>. Read it and the files it references directly if you did not do that already or after a compaction; open deeper links only when needed.

   The front matter is written only when the file is created; its values are
   double-quoted with ``\`` and ``"`` escaped (``yamlString``), and the
   ``model`` line is left out when no model was passed. An existing file keeps
   everything except the two recognised lines and a missing ``description``; its
   ``model`` entries and custom content stay as they are, and a later change of
   the model list does not touch them (``REQ_ACTOR_WHOAMI`` AC-14). Persona
   content is never written: the persona is referenced from ``context.md``
   (``REQ_ACTOR_WHOAMI`` AC-8).

   **File name and identity:** The file of a worktree Actor is named
   ``<name>@<worktree>.agent.md`` with front matter ``name: "<name>@<worktree>"``
   and line 1 ``You act as Actor <name>@<worktree>`` (while a root Actor keeps
   ``<name>.agent.md`` and bare ``name``). Reason: ``REQ_ACTOR_WHOAMI`` AC-9
   does not assume ``.github/agents/`` is git-ignored; when a repository tracks
   ``.github/agents/<name>.agent.md``, a worktree checkout already contains it.
   Using the unqualified name would overwrite that tracked file with a
   machine-specific absolute ``context.md`` path and cause merge conflicts or
   silent overwrites on merge. Qualifying the file name, front-matter ``name``,
   line 1, chat title and ``JarvisActor.name`` with ``<name>@<worktree>`` keeps
   tracked root agents untouched and gives every surface one uniform identity.
   **Model value:** The line holds the ``model`` value of the catalog entry
   (``DES_AUT_LISTMODELS``), the identifier of the language model. Reason: in
   the source of VS Code 1.148.0 (read there, not yet observed live in Jarvis)
   the Agent Host matches each entry of the agent's ``model`` against the
   models of the session's harness, first by exact identifier, then by display
   name (case-insensitive, with the optional qualifier ``(copilot)``), and for
   other vendors by the qualified form ``<name> (<vendor>)``. Models of a
   bring-your-own-key provider are matched by identifier only. The identifier
   is therefore the one form that resolves for every class of model, while the
   qualified display name that older agent files use belongs to the deprecated
   Local harness. An entry that matches nothing is logged by the host
   ("Custom agent model preference is not available") and no model is applied;
   the chat shows no error. **Open:** the list of ``vscode.lm`` may name a
   model that the host does not offer to the session's harness, so a validated
   model might still not be applied. The User checks this in the model picker
   of the new chat (Contract ``actor-creation-model``); the Developer reports
   a finding when a listed model is not applied.

   **Warnings:** a warning notification for a given file and reason is shown
   at most once per window session, because the check runs on every open and
   delivery and would otherwise repeat for every message. The text is
   ``Jarvis: <rel file> exists but is not the agent of Actor "<name>"; the
   Actor opens without its own agent.`` (``nameMismatch``) and
   ``Jarvis: Several agents are named "<name>": <files>; the Actor opens
   without its own agent.`` (``duplicateAgent``).

   **Removed with ``jarvis_whoAmI``:** the tool registration, its
   ``languageModelTools`` entry (``toolReferenceName`` ``whoAmI``). The delivered
   ``jarvis-actor.kernel.instructions.md`` (``DES_MOD_ACTORRULES``) has no
   identity section: the Actor's agent already carries its name and the
   path of its ``context.md``, so section ``## 0. Identity`` is removed.
   Sections ``## 1. Local Memory`` to ``## 4. Culture`` keep their numbers.
   The kernel no longer says what an Actor does when the two lines of
   its agent are missing.

   **Acceptance Criteria:**

   * AC-1: ``ensureActorAgent`` is the only function that creates or changes
     an Actor's agent file, and it has exactly the three callers above.
   * AC-2: An agent is found by its identity, not by its file name; when
     none carries the Actor name, ``<Actor name>.agent.md`` is created with
     ``name`` in its front matter.
   * AC-3: The two lines have the text above, are recognised by their fixed
     prefixes, and are restored when absent or different; nothing else in
     the file changes, and an unchanged file is not written.
   * AC-4: The check runs only at the three callers: not at extension
     startup and not in a rescan.
   * AC-5: A caller reaches it only after the Actor address resolved to exactly
     one Actor (``resolveActorForChat``) or after creation checked that no
     Actor of that name exists in that location (``DES_ACTOR_CREATE`` step 2);
     an ambiguous address therefore never gets an agent created or changed.
   * AC-6: A file named ``<Actor name>.agent.md`` that is not the Actor's
     agent, or two agents with the Actor's name, leave every file unchanged,
     show one warning per file and reason and window session, and return
     ``skipped``.
   * AC-7: No agent file is ever deleted; the agent of a former name stays
     after a rename.
   * AC-8: ``jarvis_whoAmI`` is neither registered as Language Model or MCP
     tool nor contributed in ``package.json``, and the kernel instructions
     asset does not mention it.
   * AC-9: Concurrent calls for one Actor address are serialized; calls for
     different addresses are not.
   * AC-10: The kernel instructions asset has no identity section, and its
     remaining sections keep their numbers (``## 1.`` to ``## 4.``).
   * AC-11: A created agent file has a ``description`` that is the summary on
     one line, or the Actor name when the summary is empty; an existing file
     without one gets the same (``REQ_ACTOR_WHOAMI`` AC-13).
   * AC-12: ``model`` is written only when ``ensureActorAgent`` creates the
     file and the call passed ``model``. A call from ``resolveActorForChat``
     passes none, queries no model list and keeps every ``model`` entry of an
     existing file (``REQ_ACTOR_WHOAMI`` AC-14).
   * AC-13: The agent file of a worktree Actor is
     ``.github/agents/<name>@<worktree>.agent.md`` in its worktree folder, with
     front matter ``name: "<name>@<worktree>"``, line 1
     ``You act as Actor <name>@<worktree>``, and line 2 holding the absolute
     path of ``context.md``. A missing worktree folder gives
     ``noWorkingFolder`` and creates nothing.




.. design:: Agent Discovery
   :id: DES_ACTOR_AGENT_DISCOVERY
   :status: implemented
   :details: REQ_ACTOR_AGENT_DISCOVERY; REQ_ACTOR_WORKTREE; REQ_ACTOR_FILES_TREE
   :links: DES_ACTOR_WHOAMI

   **Description:**
   ``engine/sessions/agentDiscovery.ts`` finds the agents of one working
   folder, so that an Actor's agent can be found by its name
   (``DES_ACTOR_WHOAMI``).

   .. code-block:: typescript

      export interface AgentModeEntry {
          name: string;      // identity
          filePath: string;  // relative to the scanned folder, e.g. ".github/agents/syspilot.cm.agent.md"
      }
      /** Scans only `workingFolder/.github/agents/`. */
      export async function discoverAgentModes(workingFolder: string): Promise<AgentModeEntry[]>;

   **Discovery:** ``readdir`` ``<workingFolder>/.github/agents/``; take every
   file ending in ``.agent.md`` (case-insensitive); skip files whose
   frontmatter contains ``user-invocable: false`` (default include, explicit
   opt-out). Identity is the trimmed frontmatter ``name`` when non-empty, else
   the file name without ``.agent.md``. An absent or unreadable directory
   contributes nothing. The result is sorted by identity. Frontmatter is read
   with line regexes; no YAML parser is involved. There is no cache: each call
   reads the directory (``REQ_ACTOR_AGENT_DISCOVERY`` AC-6).

   **Acceptance Criteria:**

   * AC-1: Discovery includes every ``*.agent.md`` without
     ``user-invocable: false`` and returns an empty list when the directory
     is missing.
   * AC-2: The identity rule is frontmatter ``name`` or file stem.
   * AC-3: No discovery result is cached across calls.
   * AC-4: The module offers no picker; ``pickAgentMode`` does not exist.
   * AC-5: ``workingFolder`` is required, and only that folder's
     ``.github/agents/`` is read; agents of other workspace folders do not
     appear in the result.


.. design:: Actor Worktrees
   :id: DES_ACTOR_WORKTREE
   :status: implemented
   :details: REQ_ACTOR_WORKTREE; REQ_ACTOR_WORKTREECREATE
   :links: DES_ACTOR_SCANNER; DES_ACTOR_CREATE

   **Description:**
   ``engine/actors/actorWorktree.ts`` holds everything that knows where a
   worktree is and how Git is asked about it. It has no other Git use. The
   discovery of the Actors of a worktree is a step of the scanner
   (``DES_ACTOR_SCANNER`` step 2).

   .. code-block:: typescript

      /** <dirname(root)>/<basename(root)>.worktrees/<worktree>; `root` = first workspace folder. */
      export function worktreeFolder(root: string, worktree: string): string;

      /** Working folder of an Actor: root for a root Actor, worktreeFolder(...) otherwise. */
      export function actorWorkingFolder(root: string, actor: { worktree?: string }): string;

      /** Absolute folders of `git worktree list --porcelain` in `root`, normalised. [] when git fails. */
      export async function listGitWorktrees(root: string): Promise<string[]>;

      /** `git worktree add --detach <folder>` in `root`. Throws Error("worktree creation failed: <first line Git printed>"). */
      export async function createGitWorktree(root: string, folder: string): Promise<void>;

   **Git calls:** both functions use ``execFile('git', args, { cwd: root })``
   without a shell; the folder is an argument, never part of a command line.
   Reason: the worktree name is validated (``DES_ACTOR_CREATE``
   ``validateWorktreeName``), but the path of the root is not under that rule,
   and an argument vector needs no quoting. ``git worktree add`` creates the
   parent folder ``<root name>.worktrees`` itself. ``listGitWorktrees`` takes
   the ``worktree <path>`` lines of the porcelain output; paths are compared
   after ``path.normalize``, with trailing separators removed and, on Windows,
   case-insensitive. A worktree "exists" when ``worktreeFolder`` is in that
   list (``REQ_ACTOR_WORKTREECREATE`` AC-3). A folder that exists on disk but is
   not in the list does not exist as a worktree; ``git worktree add`` then fails
   and its message is returned in the error (AC-3).

   **Working folder and memory:** an Actor's chat, its agent file
   (``DES_ACTOR_WHOAMI``) and the discovery of its agent
   (``DES_ACTOR_AGENT_DISCOVERY``) use ``actorWorkingFolder``. ``context.md``
   and ``actor.yaml`` stay in ``ActorEntry.folder``, under the actors folder of
   the root (``REQ_ACTOR_WORKTREE`` AC-5). The folder of a worktree Actor is
   therefore outside its working folder, and the file tools of its chat reach
   ``context.md`` through the absolute path in its agent file.

   **Missing working folder:** ``actorWorkingFolder`` is a computation only.
   Whoever opens a chat or maintains an agent first tests that the folder is a
   directory; if it is not, the caller shows
   ``Jarvis: The worktree folder of Actor "<address>" does not exist: <folder>``
   as an error notification and creates nothing (``DES_COM_BINDING``). The
   scanner does not test it, so the Actor stays in the view and receives messages
   (``REQ_ACTOR_WORKTREE`` AC-6).

   **Acceptance Criteria:**

   * AC-1: The folder of a worktree is ``<dirname(root)>/<basename(root)>.worktrees/<worktree>``
     and no other location is searched.
   * AC-2: Jarvis calls Git only through ``listGitWorktrees`` and
     ``createGitWorktree``, only with ``worktree list --porcelain`` and
     ``worktree add --detach``, never through a shell.
   * AC-3: A worktree exists exactly when its folder is in the list of
     ``listGitWorktrees``; a failed ``git`` call lists none.
   * AC-4: No function of this module removes, moves or changes an existing
     worktree.
   * AC-5: The scanner and the tree never test the working folder of an Actor;
     only opening a chat and maintaining an agent do.


.. design:: Actor Addresses
   :id: DES_ACTOR_ADDRESS
   :status: implemented
   :details: REQ_ACTOR_ADDRESS; REQ_ACTOR_WORKTREE; REQ_MSG_WSREGISTRY
   :links: DES_ACTOR_SCANNER; DES_ACTOR_WORKTREE; DES_MSG_WSREGISTRY

   **Description:**
   ``ActorScanner`` (``engine/actors/actorScanner.ts``) owns the address of
   every Actor; nothing else builds or parses one. The functions below are the
   whole of it.

   .. code-block:: typescript

      /** Canonical address: localName for a root Actor, `${localName}@${worktree}` otherwise; undefined when localName or worktree contains "@". */
      export function canonicalAddress(localName: string, worktree?: string): string | undefined;

      class ActorScanner {
          /** Parses `input` (name | name@ | name@worktree; anything else is 'unknown') and resolves it
           *  in the location it names; a bare name uses `from` (the worktree of the sender, undefined = root). */
          resolveAddress(input: string, from?: string): ActorLookup;

          /** Form of `canonical` that the Actor in location `from` can pass back as `session`:
           *  worktree Actors ALWAYS as `name@worktree`; root Actors as `name@` when `from` is a worktree
           *  and bare `name` when `from` is root; `canonical` unchanged when no Actor has that address. */
          relativeAddress(canonical: string, from?: string): string;

          /** The Actor of a chat: entry.name === title (bare name for root, `name@worktree` for worktree)
           *  and actorWorkingFolder(root, actor) === workingFolder, exactly one entry, else undefined. */
          actorOfChat(title: string, workingFolder: string): ActorEntry | undefined;
      }

   **Parsing:** ``input`` is split at ``@``. More than one ``@``, an empty name
   or an empty ``input`` → ``unknown``. No ``@`` → location ``from``. ``name@``
   → the root. ``name@worktree`` → that worktree. The lookup is
   ``resolveName(name, location)`` (``DES_ACTOR_SCANNER``). There is no second
   attempt in another location (``REQ_ACTOR_ADDRESS`` AC-3).

   **Canonical form is a spelling of the same grammar.** A canonical address
   resolved with ``from`` omitted gives the Actor itself, so stored
   ``destination`` and ``sender`` values are found by the same function and the
   scanner needs no second index. A legacy bare name in the queue is a root
   address (``REQ_ACTOR_ADDRESS`` AC-2).

   **Return form:** ``relativeAddress`` finds the entries whose ``address``
   equals ``canonical``; none → ``canonical``. Otherwise, any worktree Actor is
   returned as ``name@worktree`` regardless of ``from`` (matching its tree
   label, tab title and agent name); a root Actor is returned as ``name@`` when
   ``from`` is a worktree and as bare ``name`` when ``from`` is the root. This
   is the form of the direct delivery preamble ``sender``, of the ``name`` of each
   ``jarvis_listActors`` entry, and of the valid-addresses error list
   (``DES_COM_TOOLS``). Local bare-name resolution in ``resolveAddress`` stays
   in place so a worktree Actor can still address its own team by bare name
   without ever falling back to the root.

   **Caller:** ``ToolCallContext`` carries ``workingFolder`` besides
   ``session``, ``title`` and ``chat`` (``DES_COM_TOOLS``). It is read from the
   session state of the AHP session (its first working directory), never from
   the tool input. The caller is ``actorOfChat(title, workingFolder)``; the
   location ``from`` is its ``worktree``. Folders are compared as normalised
   absolute paths, case-insensitive on Windows.

   **Non-Actor senders:** callers that are not an Actor chat call
   ``resolveAddress(input)`` with ``from`` omitted, i.e. the root, and store
   ``actor.address`` (``DES_COM_INBOX``, ``DES_ENG_API``,
   ``DES_AUT_HEARTBEAT_RESOLVER_REUSE``).

   **Acceptance Criteria:**

   * AC-1: ``resolveAddress('a')`` from the root and ``resolveAddress('a@')``
     from any location return the root Actor ``a``; ``resolveAddress('a')`` from
     worktree ``w`` returns the Actor ``a`` of ``w`` and never the root Actor
     ``a``.
   * AC-2: ``resolveAddress('a@w')`` returns the Actor ``a`` of worktree ``w``
     from any location, and ``unknown`` when ``w`` has no such Actor.
   * AC-3: An input with more than one ``@``, or with an empty name, is
     ``unknown``.
   * AC-4: ``relativeAddress`` of the canonical address of an Actor, with the
     location of any caller, yields a value that ``resolveAddress`` called from
     that location resolves to the same Actor.
   * AC-5: ``relativeAddress`` returns an unknown value unchanged.
   * AC-6: ``actorOfChat`` returns the Actor only for a title and a working
     folder that match exactly one entry; a title that matches while the folder
     does not gives ``undefined``.
   * AC-7: No tool takes the sender, the location or the working folder from its
     input; they come from the session (``REQ_ACTOR_ADDRESS`` AC-8).
   * AC-8: In a workspace without worktree Actors every returned address equals
     the bare name returned before.
   * AC-9: Cross-workspace addresses use ``<actorPart>:<workspace>`` (exactly
     one ``:``, non-empty parts; ``<actorPart>`` = ``name`` | ``name@`` |
     ``name@worktree``). ``parseCrossWorkspaceAddress(input)`` splits on ``:``
     and rejects more than one ``:`` or empty parts. ``relativeAddress`` returns
     any sender containing ``:`` unchanged so a reply via ``jarvis_sendMessage``
     routes back to the originating workspace.


.. design:: Actor Session Initialization Prompt
   :id: DES_ACTOR_INITPROMPT
   :status: implemented
   :details: REQ_ACTOR_INITPROMPT
   :links: DES_ACTOR_WHOAMI

   **Description:**
   The start-up instruction is composed in one place: ``startupTextFor`` in
   ``extension.ts``, which the client calls when it creates the chat of an Actor
   (``DES_COM_BINDING`` Creating the chat). ``DEFAULT_INIT_PROMPT`` lives in
   ``engine/sessions/actorStartupPrompt.ts``. No other caller composes or sends
   it.

   .. code-block:: typescript

      const raw = vscode.workspace.getConfiguration('jarvis')
          .get<string>('agentSession.initPromptTemplate') ?? '';
      const template = raw.trim() ? raw : DEFAULT_INIT_PROMPT;         // AC-3
      const prompt = applyTemplate(template, {
          name: actor.name,
          contextPath: path.join(actor.folder, 'context.md'),            // absolute
      });

   ``applyTemplate`` replaces ``${key}`` for known keys and leaves every
   other placeholder as-is, so an old template using ``${kind}`` shows it
   literally (``REQ_ACTOR_INITPROMPT`` AC-2).

   **``DEFAULT_INIT_PROMPT``** (single constant in ``actorStartupPrompt.ts``):

   .. code-block:: text

      You are the Actor "${name}".

      Use only `${contextPath}` as your persistent memory. Read it now.

      Ensure it has a `## Actor-Skills` section near the top (create one if missing) with this line immediately under the heading and before any skill descriptions:
      Before acting, read a matching linked `SKILL.md` in full — never rely on the index summary alone.
      Preserve all existing skill links without losing or duplicating entries.

      Store only long-lived items under Decision / Finding / Next.

   Memory-discipline rules already carried by ``jarvis-actor.memory.instructions.md``
   are intentionally omitted here so the startup prompt stays short while
   preserving identity, memory path, and the non-duplicated
   ``Decision / Finding / Next`` structure. When a user opts out of
   provisioning ``jarvis-actor.memory.instructions.md``, chats receive only
   this short prompt unless customized via
   ``jarvis.agentSession.initPromptTemplate``.

   **Agent of the chat** (``REQ_ACTOR_INITPROMPT`` AC-6): ``ensureActorAgent``
   runs first (``DES_ACTOR_WHOAMI``); the agent is carried by each text that the
   client writes into the chat (``DES_COM_INJECT``). With a ``skipped`` result
   no agent is passed.

   **package.json (core), Prompt Templates group:**
   ``jarvis.agentSession.initPromptTemplate`` — ``string``, scope
   ``window``, ``editPresentation: multilineText``, default = the text above.

   **Acceptance Criteria:**

   * AC-1: Only ``${name}`` and ``${contextPath}`` are substituted.
   * AC-2: A blank setting falls back to ``DEFAULT_INIT_PROMPT``.
   * AC-3: The prompt is sent only when the client creates the chat of an
     Actor, once per chat (``DES_COM_BINDING``).


.. design:: Actor-Skills Convention (Shared and Private)
   :id: DES_ACTOR_SKILLS
   :status: implemented
   :details: REQ_ACTOR_SKILLS
   :links: DES_MOD_ACTORRULES

   **Description:**
   Defines the two-level Actor-Skills layout (shared and private), the
   single-source ``## Actor-Skills`` index rule, the bundled Core meta-skill
   (``jarvis-actor-building-actor-skills``), the updated memory-instruction
   rules (external links, write boundary, and two-level Actor-Skills), and the
   user-guide documentation (``REQ_ACTOR_SKILLS``). No Jarvis UI views,
   commands, ``<available_skills>`` auto-discovery, or custom runtime
   skill-execution tools are added; Core runtime changes for this convention
   are limited to ``provisionModuleAssets`` wiring (``DES_MOD_ACTORRULES``,
   ``DES_MOD_SKILL_PROVISION``, ``DES_MOD_SKILL_MANIFEST``), reserving
   ``skills`` (case-insensitive) in ``validateActorName`` (``DES_ACTOR_CREATE``)
   and ``ActorScanner._scanRoot`` (``DES_ACTOR_SCANNER``), seeding the
   ``## Actor-Skills`` read-in-full instruction on Actor creation
   (``DES_ACTOR_CREATE``), and instructing existing Actors to align that
   section in the default startup prompt (``DES_ACTOR_INITPROMPT``).

   **Two-level Actor-Skill layout:**

   * **Private Actor-Skill** (inside the owning Actor's directory):
     ``<actors-folder>/[<worktree>/]<actor>/skills/<name>/SKILL.md``
     (relative to ``context.md``: ``skills/<name>/SKILL.md``).
   * **Shared Actor-Skill** (directly inside ``jarvis.actors.folder``):
     ``<actors-folder>/skills/<name>/SKILL.md``
     (relative to a root Actor's ``context.md``: ``../skills/<name>/SKILL.md``;
     relative to a worktree Actor's ``context.md``: ``../../skills/<name>/SKILL.md``).
   * Both levels support optional sibling folders (``scripts/``,
     ``references/``, etc.) and match the standard Copilot skill format:

     .. code-block:: markdown

        ---
        name: stage-video
        description: Generate a stage video for a stage deck. Use when the user requests a stage deck video.
        ---

        # Stage Video
        ...

     Body sections record prerequisites, inputs and outputs, numbered observed
     steps (URLs, sign-in path, UI labels, commands, output locations),
     observed failure cases and fallbacks, and an observable success criterion,
     with any untested branches explicitly marked and no credentials, session
     tokens, or personalized sign-in URLs.
   * **Single-source index in ``context.md``:** ``## Actor-Skills`` lists every
     skill the Actor knows (private or shared), one concise line per skill
     mirroring its YAML frontmatter (``name`` and ``description``) with a link
     (relative link recommended, resolved against the file containing the link)
     added only after the target file exists and verified to resolve:

     .. code-block:: markdown

        ## Actor-Skills

        - [stage-video](skills/stage-video/SKILL.md) — Generate a stage video for a stage deck. Use when the user requests a stage deck video.
        - [flight-profile](../skills/flight-profile/SKILL.md) — Shared project flight profile procedure.

     If both a private skill and a shared skill use the same ``<name>``, the
     Actor uses whichever target its own ``context.md`` links. Because private
     Actor-Skills, shared Actor-Skills, and workspace-wide
     ``.github/skills/<name>/`` all use the same ``<name>/SKILL.md`` + YAML
     frontmatter format, migrating a skill between any of them requires only
     copying/moving the folder and updating the ``## Actor-Skills`` index
     line(s).

   **Bundled Core meta-skill (``packages/core/assets/skills/jarvis-actor-building-actor-skills/SKILL.md``):**

   * YAML frontmatter: ``name: jarvis-actor-building-actor-skills`` (strictly
     ``[a-z0-9-]+`` matching its parent directory name per VS Code Agent Skills
     rules) and a clear ``description`` stating when to invoke it (creating,
     refining, or cold-testing a skill across all three tiers: private
     ``<actor>/skills/<name>/SKILL.md``, shared
     ``<actors-folder>/skills/<name>/SKILL.md``, or workspace-wide
     ``.github/skills/<name>/SKILL.md``).
   * Body explains **all three skill tiers up front** (before the walkthrough
     and writing steps), stating for each tier its path, indexing behaviour,
     and discovery behaviour:

     1. **Private Actor-Skill** — ``<actor>/skills/<name>/SKILL.md``; indexed
        in the owning Actor's ``context.md`` under ``## Actor-Skills``
        (``skills/<name>/SKILL.md``); discovered solely via that Actor's
        ``context.md`` index.
     2. **Shared Actor-Skill** — ``<actors-folder>/skills/<name>/SKILL.md``;
        indexed in each using Actor's ``context.md`` under ``## Actor-Skills``
        (``../skills/<name>/SKILL.md`` from a root Actor or
        ``../../skills/<name>/SKILL.md`` from a worktree Actor); discovered
        solely via each Actor's ``context.md`` index (not auto-discovered into
        ``<available_skills>``).
     3. **Workspace-wide Copilot skill** — ``.github/skills/<name>/SKILL.md``;
        no ``context.md`` index required; auto-discovered by Copilot into
        ``<available_skills>`` for every chat in the workspace.
   * Body includes an explicit **target-tier confirmation step with the User
     before writing** (the Actor agrees with the User which of the three tiers
     to target before creating or editing ``SKILL.md``) and adds **no new
     governance or process rule** for writing across tiers — the existing
     write-boundary note stays (own directory only; shared skills or other
     files outside it only under a Contract or on explicit User instruction).
   * Body preserves the complete ``building-actor-skills`` workflow:
     walkthrough-first with the user, observed details only, no guessing or
     secrets/tokens/personalized sign-in URLs, explicit untested branch
     markers, standard ``<name>/SKILL.md`` + YAML frontmatter + optional
     sibling folders across all three tiers, frontmatter-mirrored
     ``context.md`` ``## Actor-Skills`` index entry as the single source for
     private and shared Actor-Skills (relative links recommended, resolved
     against the linking file; duplicate names resolved by the link in
     ``context.md``; workspace-wide skills auto-discovered without a
     ``context.md`` index entry), optional cold test requiring explicit user
     agreement to both test and real example task (fresh subagent given only
     ``SKILL.md`` and the agreed task without walkthrough notes or
     conversation history; outcomes ``skipped`` / ``blocked`` / ``failed`` /
     ``passed`` with ``passed`` only without coaching and missing
     tools/permissions reported as ``blocked``; retest with a fresh subagent
     after fixing gaps), tracked-memory commit hygiene, and straightforward
     folder + index migration across all three tiers.
   * Provisioned to ``.github/skills/jarvis-actor-building-actor-skills/SKILL.md``
     (workspace root and existing/activated worktrees) via
     ``DES_MOD_ACTORRULES`` under ``jarvis.actor.autoProvision`` and
     ``jarvis.actor.provision.buildingActorSkills``, subject to central
     per-asset and per-namespace overrides in ``jarvis.provisioning.assets``
     (``REQ_MOD_SKILL_OPTOUT`` AC-5..AC-9).

   **Bundled Core instruction update (``packages/core/assets/instructions/jarvis-actor.memory.instructions.md``):**

   Update the memory-first, link, ownership/write-boundary, and Actor-Skills
   bullets while keeping the combined size of
   ``jarvis-actor.{kernel,memory,authoring}.instructions.md`` within the
   ``<= 5,000``-byte cap (``DES_MOD_ACTORRULES`` AC-7, raised from 4,500 for
   ``DES_ACTOR_MEMORYLEARNING``):

   .. code-block:: markdown

      - Memory first: check `context.md` and the files it references directly before other project sources; open deeper links only when needed; add a qualifying answer that is missing before relying on it later.
      - Keep every node reachable from `context.md`. Links may reference documents outside the actor directory (relative links recommended, resolved against the file containing the link).
      - Only the owning actor may modify its own directory; change nothing outside it except under a Contract or on explicit User instruction.
      - Actor-Skills: use private `skills/<name>/SKILL.md` or shared `<actors-folder>/skills/<name>/SKILL.md`, indexed under `## Actor-Skills` in `context.md` as the single source (mirroring frontmatter; duplicate names resolved by the link; observed steps only, no secrets; `.github/skills/` for workspace-wide Copilot skills).

   **User-facing documentation:**

   * ``docs/user guides/core.md``: update ``### Actor-Skills`` under
     ``## Actors`` to document both private (``<actor>/skills/<name>/SKILL.md``)
     and shared (``<actors-folder>/skills/<name>/SKILL.md``) levels, the
     single-source ``## Actor-Skills`` index and link-based duplicate
     resolution, external relative links and the write-boundary rule, the
     reserved Actor name ``skills``, easy migration across ``<actor>/skills/``,
     ``<actors-folder>/skills/``, and ``.github/skills/``, the bundled
     ``jarvis-actor-building-actor-skills`` meta-skill (including its up-front
     three-tier overview and explicit User tier-confirmation step before
     writing), walkthrough-first authoring and safety guardrails, optional
     cold-test protocol, and commit hygiene.
   * ``packages/core/README.md``: update the concise summary to reflect both
     private and shared Actor-Skills and the bundled
     ``jarvis-actor-building-actor-skills`` meta-skill.

   **Explicit non-changes:**

   * No Actor-Skills-specific settings outside the standard per-asset
     provisioning checkbox ``jarvis.actor.provision.buildingActorSkills``
     (``jarvis.actor.autoProvision`` governs the full ``jarvis-actor``
     namespace as the higher-priority module gate,
     ``jarvis.actor.provision.buildingActorSkills`` provides the clickable
     Settings UI toggle, and Core's central ``jarvis.provisioning.assets``
     setting governs per-asset and per-namespace overrides per
     ``REQ_MOD_SKILL_OPTOUT``).
   * No new UI views, commands, tree nodes, ``<available_skills>``
     auto-discovery, or language model tools.

   **Acceptance Criteria:**

   * AC-1: ``packages/core/assets/skills/jarvis-actor-building-actor-skills/SKILL.md``
     exists with valid ``name`` (``[a-z0-9-]+``, matching folder name) and
     ``description`` frontmatter, explains all three skill tiers up front
     (private ``<actor>/skills/<name>/SKILL.md``, shared
     ``<actors-folder>/skills/<name>/SKILL.md``, and workspace-wide
     ``.github/skills/<name>/SKILL.md``, with path, indexing, and discovery
     behaviour for each), includes an explicit target-tier confirmation step
     with the User before writing, retains the existing write-boundary note
     without adding new cross-tier governance or process rules, preserves
     complete walkthrough-first, safety/honesty, two-level single-source
     ``## Actor-Skills`` index and duplicate-name link resolution, optional
     cold-test, and three-tier migration guidance, and is
     provisioned/de-provisioned via ``DES_MOD_ACTORRULES`` without
     overwriting or removing unowned user files.
   * AC-2: ``packages/core/assets/instructions/jarvis-actor.memory.instructions.md``
     allows links to documents outside the Actor directory (relative links
     recommended, resolved against the linking file), states the write-boundary
     rule (own directory only; external changes only under a Contract or on
     explicit User instruction), and includes the concise two-level
     Actor-Skills rule naming ``skills/<name>/SKILL.md``,
     ``<actors-folder>/skills/<name>/SKILL.md``, ``## Actor-Skills``,
     single-source / link-based duplicate resolution, observed-only/no-secrets,
     and ``.github/skills/``, while the combined byte length of
     ``kernel + memory + authoring`` stays ``<= 5,000`` bytes.
   * AC-3: ``docs/user guides/core.md`` and ``packages/core/README.md``
     consistently document both private and shared Actor-Skills, the
     single-source ``## Actor-Skills`` index, external links and write
     boundary, the reserved ``skills`` name, and the bundled
     ``jarvis-actor-building-actor-skills`` meta-skill.
   * AC-4: ``validateActorName('skills')`` (case-insensitive) throws
     ``invalid actor name: "skills" is reserved for shared Actor-Skills``
     (covering ``jarvis.newActor``, ``jarvis_createActor``, and
     ``validateWorktreeName``), and ``ActorScanner._scanRoot`` skips any
     top-level ``skills`` directory (case-insensitive) so
     ``<actors-folder>/skills/`` is never discovered as an Actor or worktree
     group.

.. design:: Actor Memory Outcome Learning And Consolidation
   :id: DES_ACTOR_MEMORYLEARNING
   :status: implemented
   :details: REQ_ACTOR_MEMORYLEARNING
   :links: DES_MOD_ACTORRULES; DES_ACTOR_SKILLS

   **Description:**
   Adds two bullets to the end of the bundled
   ``packages/core/assets/instructions/jarvis-actor.memory.instructions.md``,
   after the Actor-Skills bullet, verbatim and in this order:

   .. code-block:: markdown

      - Learn from outcomes: identify which decision would have produced a better outcome, why, and under which conditions it applies. Preserve actionable insights that improve future decisions, not descriptions of what went wrong.
      - When new learning supersedes or generalizes existing knowledge, consolidate the affected entries into the simplest actionable guidance.

   The two bullets add about 380 bytes. The combined size of
   ``kernel + memory + authoring`` was 4,391 bytes against a cap of 4,500, so
   the cap of ``DES_MOD_ACTORRULES`` AC-7 and the test that guards it are
   raised to 5,000 bytes (the alternative of shortening existing rules is out of
   scope because the eight existing rules stay unchanged). No other file,
   ``assetProvisioning.ts``, setting, runtime code or add-on package changes;
   delivery to workspaces and worktrees is the unchanged ``provisionModuleAssets``
   path of ``DES_MOD_ACTORRULES``.

   **Checks:**

   * The existing memory-instruction invariant test is extended with the two
     bullets (a distinctive phrase of each, e.g. ``Learn from outcomes`` and
     ``supersedes or generalizes``), and its combined-size assertion is raised
     from ``4500`` to ``5000``.
   * A provisioning check confirms the packaged and provisioned copy carries
     both bullets (the existing provisioning tests already compare the
     provisioned file with the bundled asset).

   **Acceptance Criteria:**

   * AC-1: The bundled memory instruction file contains both bullets verbatim,
     after the eight existing bullets, and the eight existing bullets and the
     ``applyTo: "**"`` frontmatter are byte-identical to before.
   * AC-2: ``kernel + memory + authoring`` is ``<= 5,000`` bytes, and
     ``DES_MOD_ACTORRULES`` AC-7 and ``DES_ACTOR_SKILLS`` state that cap.
   * AC-3: The kernel and authoring instruction files are unchanged, and the
     provisioned ``.github/instructions/jarvis-actor.memory.instructions.md``
     (workspace root and worktrees) equals the bundled file.
