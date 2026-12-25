Engine Design Specifications
============================

.. spec:: JarvisCoreApi Contract & Types
   :id: SPEC_ENG_API
   :status: implemented
   :details: REQ_ENG_CONTRACT; REQ_ENG_ACTORLIST; REQ_ACTOR_ADDRESS; REQ_ENG_ACTORMARK; REQ_ENG_ACTORINDICATOR; REQ_MOD_SKILL_PROVISION; REQ_ACTOR_SCHEMA; REQ_ENG_WORKTREEROOT
   :links: SPEC_ENG_ACTORINDICATOR

   **Description:**
   The core extension exposes a versioned ``JarvisCoreApi`` as the return value
   of its ``activate()`` function. Add-ons obtain it cross-extension via
   ``vscode.extensions.getExtension('enthali.jarvis-core').exports`` (their
   ``extensionDependencies`` on the core guarantees the core is active first).

   **Types:**

   .. code-block:: typescript

      /** One Actor as published to add-ons (SPEC_ENG_ACTORLIST). */
      export interface JarvisActor {
          name: string;
          summary: string;   // "" when absent
          agent: string;     // "" when absent
          folder: string;    // absolute Actor folder
          id: string;        // absolute path of actor.yaml
          address: string;   // canonical address (SPEC_ACTOR_ADDRESS); "" when the Actor has none
          worktree?: string; // worktree name; absent for a root Actor
      }

      export type ToolHandler = (
          options: vscode.LanguageModelToolInvocationOptions<unknown>,
          token: vscode.CancellationToken
      ) => Promise<vscode.LanguageModelToolResult>;

      /** Descriptor for a registered tool (returned by getRegisteredTools). */
      export interface ToolDescriptor {
          name: string;
          description: string;
      }

      // --- Heartbeat types (promoted to public API surface) ---

      /**
       * A single step within a heartbeat job.
       * Promoted from the internal heartbeat module to the public API so
       * add-ons can construct jobs without importing engine internals.
       */
      export interface HeartbeatStep {
          type: 'python' | 'powershell' | 'command' | 'agent' | 'queue';
          run?: string;
          prompt?: string;
          outputFile?: string;
          append?: boolean;
          vendor?: string;       // agent: language model vendor (SPEC_AUT_JOBSCHEMA)
          model?: string;        // agent: language model id (SPEC_AUT_JOBSCHEMA)
          destination?: string;
          sender?: string;
          text?: string;
          outputVar?: string;    // capture stdout (scripts) or response text (agent) into this named variable (SPEC_AUT_STEP_OUTPUT_VARS)
      }

      /**
       * A heartbeat job definition. Persisted in heartbeat.yaml.
       * Promoted from the internal heartbeat module to the public API so
       * add-ons can register jobs via ``JarvisCoreApi.registerJob()``.
       */
      export interface HeartbeatJob {
          name: string;
          schedule: string;       // 5-field cron or "manual"
          steps: HeartbeatStep[];
          enabled?: boolean;      // default true; false = paused
      }

      export interface JarvisCoreApi {
          /** Contract version — add-ons MUST check it before using the API. */
          readonly version: 2;
          registerTool(name: string, description: string, handler: ToolHandler): vscode.Disposable;

          /** Snapshot of all Actors from the Actor scanner (SPEC_ENG_ACTORLIST). */
          listActors(): JarvisActor[];

          /**
           * Show an icon on one Actor node until the returned Disposable is
           * disposed (SPEC_ENG_ACTORMARK). Additive: add-ons check that the
           * member exists before calling it. Optional priority (default 0)
           * ranks marks in priority sort (higher first).
           */
          markActor(actorId: string, icon: vscode.ThemeIcon, priority?: number): vscode.Disposable;

          /**
           * Show a status indicator icon on one Actor node until the returned
           * Disposable is disposed; weaker than a mark (SPEC_ENG_ACTORINDICATOR).
           * Additive: add-ons check that the member exists before calling it.
           * Optional priority (default 0) ranks indicators in priority sort
           * (higher first).
           */
          indicateActor(actorId: string, icon: vscode.ThemeIcon, priority?: number): vscode.Disposable;

          /**
           * Fires once after every completed Actor rescan, changed or not
           * (SPEC_ENG_ACTORINDICATOR). Additive: add-ons check that the member exists.
           */
          readonly onDidScanActors: vscode.Event<void>;

          // --- Tool registry exposure (SPEC_ENG_TOOLREGISTRY) ---

          /** Return descriptors for all currently registered tools. */
          getRegisteredTools(): ToolDescriptor[];
          /** Invoke a registered tool by name; throws if not registered. */
          invokeTool(
              name: string,
              options: vscode.LanguageModelToolInvocationOptions,
              token: vscode.CancellationToken
          ): Promise<vscode.LanguageModelToolResult>;

          // --- Heartbeat job registration (SPEC_ENG_HEARTBEAT_JOBAPI) ---
          // PERSISTENT — jobs survive reload/uninstall. NOT session-scoped.
          // Callers sync on config change, not on extension lifecycle.

          /**
           * Register or update a heartbeat job (idempotent upsert by name).
           * The job is persisted to heartbeat.yaml immediately.
           * This is a PERSISTENT operation — the job survives extension
           * deactivation and VS Code restarts.
           */
          registerJob(job: HeartbeatJob): Promise<void>;
          /**
           * Remove a heartbeat job by name. No-op if not found.
           * Persistent — the removal is written to heartbeat.yaml.
           */
          unregisterJob(name: string): Promise<void>;
          /**
           * Return all currently persisted heartbeat jobs (snapshot).
           * Includes paused jobs (enabled === false).
           */
          listJobs(): HeartbeatJob[];

          // --- Messaging ---

          /**
           * Append a message to the Jarvis message queue. Only the sender is
           * not validated: internal/module senders (e.g. heartbeat internals)
           * need not be registered Actors. The
           * destination is resolved with ActorScanner.resolveAddress from the
           * root (SPEC_ACTOR_ADDRESS): a found Actor is queued under its
           * canonical address; an ambiguous one shows an error notification and
           * throws, nothing is queued (REQ_ACTOR_SCHEMA AC-7); an unknown
           * value is queued unchanged. Delivered by the auto-delivery poll loop like any
           * other queued message.
           */
          sendMessage(destination: string, sender: string, text: string): void;

          // --- Module asset provisioning (SPEC_MOD_SKILL_PROVISION) ---

          /**
           * Copy the calling module's VSIX-bundled Copilot Skill folders and
           * Instructions files into the workspace's ``.github/skills/`` and
           * ``.github/instructions/``. Idempotent; removes the module's own
           * prior assets that are no longer bundled. The module passes its own
           * ``ExtensionContext`` — the manifest of written files is persisted
           * in that context's ``workspaceState``, which scopes cleanup to the
           * calling module. Fire-and-forget from ``activate()``.
           */
          provisionModuleAssets(
              context: vscode.ExtensionContext,
              config: ModuleAssetConfig
          ): Promise<void>;

          // --- Workspace root resolution (REQ_ENG_WORKTREEROOT) ---

          /**
           * Resolve a workspace folder (defaulting to the first open VS Code
           * workspace folder) to its main Git repository root when the folder
           * is a linked Git worktree of a non-bare repository. Returns the
           * normalized folder path unchanged for non-worktree folders,
           * submodules, bare-repo worktrees, or unreadable metadata, and
           * ``undefined`` when no folder is supplied or open. Synchronous,
           * read-only, never throws. Additive: ``version`` stays ``2``.
           */
          resolveWorkspaceRoot(folderPath?: string): string | undefined;
      }

   **Acceptance Criteria:**

   * AC-1: ``activate()`` returns a value structurally implementing
     ``JarvisCoreApi``.
   * AC-2: ``version`` is the literal ``2``. Every add-on activates only when
     it reads ``version === 2`` and logs an error otherwise (PIM, kanban,
     MCP, recorder, flow). This AC is the sole normative statement
     of the guard; an add-on's own package spec (``SPEC_MOD_*_PKG``) MAY
     restate it as its own AC when the guard is otherwise easy to lose track
     of (e.g. ``SPEC_MOD_FLOW_PKG`` AC-5, added after Flow's guard was found
     stale) but need not, and its absence from a given package spec is not a
     gap against this AC.
   * AC-3: The interface is the single published surface; the engine exposes no
     other globals to add-ons.
   * AC-4: ``registerEntityKind``, ``registerDecorator``, ``getTreeForKind``,
     ``getEntity``, ``listJarvisSessions``, ``rescan``, ``refreshKind``,
     ``openActorSession``, ``getTreeDataProvider`` and the folder/future
     filter methods do not exist on the interface or its implementation
     (``REQ_ENG_CONTRACT`` AC-2). The types ``EntityEntry``, ``JarvisSession``,
     ``TreeNode``, ``SubtreeNode``, ``EntityKindConfig`` and
     ``TreeItemDecorator`` are removed with them.
   * AC-5: ``listActors()`` returns the Actor scanner's current entries as
     ``JarvisActor[]`` (``SPEC_ENG_ACTORLIST``).
   * AC-6: ``getRegisteredTools()`` and ``invokeTool()`` provide read-only
     access to the tool registry (see ``SPEC_ENG_TOOLREGISTRY``).
   * AC-7: ``registerJob(job)`` persists a heartbeat job (idempotent upsert by
     name); ``unregisterJob(name)`` removes it; ``listJobs()`` returns the
     current persisted set. These are PERSISTENT operations — they write to
     ``heartbeat.yaml`` and survive deactivation/restarts. They do NOT return
     ``Disposable`` (see ``SPEC_ENG_HEARTBEAT_JOBAPI``).
   * AC-8: ``sendMessage(destination, sender, text)`` appends a message to the
     queue file (same as ``appendMessage`` internally). It skips sender-name
     validation only, for module-internal senders
     that are not registered Actors. The destination is resolved with
     ``ActorScanner.resolveAddress`` from the root (``SPEC_ACTOR_ADDRESS``): a
     found Actor is queued under its canonical address, so ``name@`` is stored as
     ``name``; an ambiguous destination shows an error
     notification and throws without queuing (``REQ_ACTOR_SCHEMA`` AC-7); an
     unknown destination is queued unchanged. The message is picked up by
     the auto-delivery poll loop like any other queued message.
   * AC-9 (``module-skill-provisioning`` CR): ``provisionModuleAssets(context,
     config)`` provisions the calling module's bundled Copilot assets into the
     workspace root and registers the module so existing discovered worktrees
     and Worktree Actor sessions created later are provisioned into their
     working folders as well (``SPEC_MOD_SKILL_PROVISION``), returning when the
     root write and cleanup phases are complete. It
     never throws to the caller — all failures are logged. See
     ``SPEC_MOD_SKILL_PROVISION`` for the algorithm and ``ModuleAssetConfig``
     shape.
   * AC-10: ``markActor(actorId, icon)`` sets an icon mark on one Actor node and
     returns a ``Disposable`` that removes it (``SPEC_ENG_ACTORMARK``). It is not a
     decorator API: AC-4 stays true.
   * AC-11: ``HeartbeatStep`` lists every step field that ``heartbeat.yaml`` accepts,
     ``outputVar`` included (``REQ_AUT_JOBCONFIG`` AC-6), so an add-on can construct
     every kind of step through ``registerJob``. The ``steps`` schema of the
     ``jarvis_registerJob`` tool lists the same fields (``SPEC_AUT_JOBREG`` AC-2).
   * AC-12: ``indicateActor(actorId, icon)`` sets a status indicator on one Actor node and
     returns a ``Disposable`` that removes it; ``onDidScanActors`` fires after every completed
     Actor rescan (``SPEC_ENG_ACTORINDICATOR``). Both are additive: ``version`` stays ``2``.
     Neither is a decorator API: AC-4 stays true.
   * AC-13: ``resolveWorkspaceRoot(folderPath?)`` resolves ``folderPath`` (or
     ``vscode.workspace.workspaceFolders?.[0]?.uri.fsPath`` when omitted;
     returns ``undefined`` if none). It inspects ``<folder>/.git`` via
     synchronous filesystem reads first: when ``.git`` is a regular file
     containing a ``gitdir:`` entry whose resolved path lies under an existing
     linked worktree admin directory (``<commonDir>/worktrees/<name>`` where
     ``<commonDir>`` — read from ``<gitdir>/commondir`` when that file exists,
     treating a present-but-blank or unreadable ``commondir`` as corrupt
     metadata, or two levels above ``<gitdir>`` when ``commondir`` is absent —
     exists as a directory, has basename ``.git``, and its parent directory
     exists as a directory), it checks ``<commonDir>/config``: when that file
     is absent (``ENOENT``), ``core.bare`` defaults to ``false`` (no subprocess
     spawned) and it returns ``path.normalize(path.dirname(commonDir))``; when
     ``<commonDir>/config`` exists as a regular file, it invokes synchronous,
     read-only ``git config --file <commonDir>/config --type=bool --get
     core.bare`` (hidden window on Windows, bounded timeout, reading only that
     file) — exit ``0`` with trimmed stdout ``false`` or exit ``1`` (key
     absent) resolves to ``path.normalize(path.dirname(commonDir))``; exit
     ``0`` with trimmed stdout ``true`` falls back to
     ``path.normalize(path.resolve(folder))``; any other exit status (such as
     ``128`` for corrupt/invalid config), unexpected stdout, unreadable
     non-file ``config``, spawn failure (including missing ``git``), or timeout
     falls back to ``path.normalize(path.resolve(folder))`` without throwing.
     In all other cases (normal repository directory ``.git``, no ``.git``,
     Git submodule ``.git/modules/`` path, ``*.git`` bare-repository worktree,
     corrupt/unreadable metadata, or missing target directory), no subprocess
     is spawned and it returns ``path.normalize(path.resolve(folder))`` without
     throwing. Additive: ``version`` stays ``2`` (``REQ_ENG_WORKTREEROOT``).


.. spec:: registerTool Validation
   :id: SPEC_ENG_REGISTER_TOOL
   :status: approved
   :details: REQ_ENG_CONTRACT; REQ_ENG_TOOLNS

   **Description:**
   ``registerTool(name, description, handler)`` injects a language-model/MCP tool
   into the engine's shared tool surface. The engine validates the name and
   tracks a ``Disposable`` per tool.

   **Behaviour:**

   * Rejects (throws) a ``name`` that does not start with ``jarvis_``.
   * Rejects (throws) a ``name`` already registered — no silent shadowing.
   * Returns a ``Disposable`` that unregisters the tool.

   **Acceptance Criteria:**

   * AC-1: A non-``jarvis_`` name throws a descriptive error and registers
     nothing.
   * AC-2: A duplicate name throws and leaves the original registration intact.
   * AC-3: Disposing the returned handle removes the tool from the LM/MCP
     surface.


.. spec:: Language Model Tool Manifest Namespace
   :id: SPEC_ENG_TOOLREF
   :status: implemented
   :details: REQ_ENG_TOOLREF
   :links: SPEC_ENG_REGISTER_TOOL

   **Description:**
   ``toolReferenceName`` and ``modelDescription`` belong to the manifest entry
   of a tool in ``contributes.languageModelTools``; ``registerTool`` does not
   read them, so ``SPEC_ENG_REGISTER_TOOL`` stays as it is. The registered
   ``name`` remains the key of the LM surface and of the MCP surface, which
   lists tools by ``name`` (``SPEC_ENG_TOOLREGISTRY``) and already begins with
   ``jarvis_``. The two manifest fields are what the chat tool picker, a ``#``
   reference and a CLI listing show, and that is where a generic reference such
   as ``task`` can coincide with a tool of another extension.

   **Package segment:** the suffix of the extension id
   ``enthali.jarvis-<package>``. A package that contributes tools later takes
   its own suffix.

   **Rule per manifest entry:** ``toolReferenceName`` is
   ``jarvis_<package>_<former reference>``; ``modelDescription`` is
   ``jarvis_<package>:``, a space, and the former description. Should a tool
   carry a deprecation notice, the package comes first because every description
   gets the same label, and the notice follows it directly, still ahead of the
   text that says what the tool did. No tool carries one since the Agent Host
   path replaced the old message tools (``SPEC_COM_TOOLS``).

   **References after the change** (the ``name`` of each tool is unchanged):

   .. code-block:: text

      core     jarvis_core_createActor        jarvis_core_registerJob
               jarvis_core_unregisterJob      jarvis_core_listJobs
               jarvis_core_listModels         jarvis_core_setReminder
               jarvis_core_listReminders      jarvis_core_cancelReminder
      kanban   jarvis_kanban_createKanbanBoard   jarvis_kanban_verifyKanbanSchema
               jarvis_kanban_openKanbanBoard     jarvis_kanban_updateKanbanItem
               jarvis_kanban_addKanbanItem       jarvis_kanban_deleteKanbanItem
               jarvis_kanban_listKanbanItems     jarvis_kanban_listKanbanFilterValues
               jarvis_kanban_updateKanbanFields
      pim      jarvis_pim_category            jarvis_pim_task

   **Message tools:** ``jarvis_sendMessage``, ``jarvis_listActors`` and
   ``jarvis_createActorSession`` have no manifest entry (K171 removed the
   pull/receive tool).
   The Jarvis AHP client publishes them to Actor chats (``SPEC_COM_TOOLS``), so
   they have no ``toolReferenceName`` and are not part of this table.

   **Why ``name`` stays:** the 19 registered names (core 8, kanban 9, pim 2) are pairwise different, and ``registerTool`` rejects a duplicate
   (``SPEC_ENG_REGISTER_TOOL`` AC-2). The collision lies in the references
   ``task`` and ``category``, not in the names. The MCP surface and the delivered
   kernel instructions address tools by ``name``, so keeping it breaks neither.

   **Compatibility:** a prompt or saved prompt file that uses a former ``#``
   reference no longer resolves it. Tool identifiers and the MCP exposure are
   unaffected.

   **Acceptance Criteria:**

   * AC-1: Every ``languageModelTools`` entry of ``packages/core``,
     ``packages/kanban`` and ``packages/pim`` has the
     ``toolReferenceName`` listed above.
   * AC-2: Every such entry has a ``modelDescription`` that begins with
     ``jarvis_<package>:`` and a space and has text after it.
   * AC-3: No two ``toolReferenceName`` values across these packages are equal.
   * AC-4: For every entry, ``name``, ``displayName``, ``icon``,
     ``canBeReferencedInPrompt``, ``tags``, ``when`` and ``inputSchema`` equal
     their values before the change, and the number of entries per package is
     unchanged.
   * AC-5: No maintained document or shipped asset uses a former ``#``
     reference.


.. spec:: Tool Registry Exposure Surface
   :id: SPEC_ENG_TOOLREGISTRY
   :status: approved
   :details: REQ_ENG_TOOLREGISTRY

   **Description:**
   The engine exposes a read-only enumeration and invocation surface over the
   aggregate tool registry so that a consumer extension (e.g. the MCP transport)
   can discover and invoke ALL tools registered by any extension — without
   reaching into engine internals.

   **API additions to JarvisCoreApi:**

   .. code-block:: typescript

      /** Descriptor returned by getRegisteredTools(). */
      export interface ToolDescriptor {
          /** Tool name (e.g. 'jarvis_listActors', 'jarvis_pim_task'). */
          name: string;
          /** Human-readable description (as passed to registerTool). */
          description: string;
      }

      // Added to JarvisCoreApi:
      interface JarvisCoreApi {
          // ... existing members unchanged ...

          /**
           * Return descriptors for all currently registered tools.
           * The list is a snapshot — it reflects tools registered at call time.
           * Consumer extensions call this to discover available tools.
           */
          getRegisteredTools(): ToolDescriptor[];

          /**
           * Invoke a registered tool by name. Throws if the tool is not
           * registered. The invocation is delegated to the tool's handler
           * with the same semantics as a VS Code language-model invocation.
           *
           * @param name - Exact tool name (e.g. 'jarvis_listActors').
           * @param options - Standard LanguageModelToolInvocationOptions.
           * @param token - Cancellation token.
           * @returns The LanguageModelToolResult from the handler.
           * @throws Error if no tool with that name is registered.
           */
          invokeTool(
              name: string,
              options: vscode.LanguageModelToolInvocationOptions,
              token: vscode.CancellationToken
          ): Promise<vscode.LanguageModelToolResult>;
      }

   **Design rationale:**

   * ``getRegisteredTools()`` returns ``ToolDescriptor[]`` (name + description)
     rather than the full handler — consumers cannot bypass the engine's
     invocation path. Input schemas are not exposed here because the VS Code
     language-model metadata surface already provides them; the MCP extension
     obtains schemas from ``vscode.lm.tools`` (the standard API) or from the
     tool's ``package.json`` metadata.
   * ``invokeTool()`` delegates directly to the handler stored in the internal
     registry (the same ``ToolHandler`` that ``registerTool`` accepted). It does
     NOT re-enter ``vscode.lm`` — it calls the handler function, giving the MCP
     server the same execution semantics as a language-model call but without
     requiring a round-trip through the VS Code LM plumbing.
   * Both methods are read-only / side-effect-free on the registry itself (they
     never mutate registrations). They require no changes to ``registerTool``,
     handler signatures, or disposal semantics.

   **Acceptance Criteria:**

   * AC-1: ``getRegisteredTools()`` returns a ``ToolDescriptor[]`` containing
     every tool currently registered via ``registerTool``.
   * AC-2: The returned list reflects dynamic changes — a tool disposed after
     the call is no longer present in a subsequent call.
   * AC-3: ``invokeTool(name, options, token)`` invokes the named tool's handler
     and returns its ``LanguageModelToolResult``.
   * AC-4: ``invokeTool`` throws a descriptive error if the name is not
     registered.
   * AC-5: Neither method modifies the tool registry — they are pure consumers.
   * AC-6: The existing ``registerTool`` / disposal semantics are unchanged.


.. spec:: Platform Actor List API
   :id: SPEC_ENG_ACTORLIST
   :status: implemented
   :details: REQ_ENG_ACTORLIST
   :links: SPEC_ACTOR_SCANNER; SPEC_ACTOR_ADDRESS; SPEC_ENG_ACTORINDICATOR

   **Description:**
   ``JarvisCoreApi.listActors()`` publishes the Actor scanner's cache as
   ``JarvisActor[]`` (``REQ_ENG_ACTORLIST`` AC-1). It is a read-only
   projection; it never scans. ``onDidScanActors`` publishes the scanner's ``onDidScan``
   event (``SPEC_ENG_ACTORINDICATOR``), so an add-on can read the list again after each scan.

   .. code-block:: typescript

      listActors(): JarvisActor[] {
          return actorScanner.actors.map(a => ({
              name: a.name, summary: a.summary, agent: a.name, folder: a.folder, id: a.id,
              address: a.address ?? '', ...(a.worktree ? { worktree: a.worktree } : {}),
          }));
      }

   The entry shape is that of the former ``jarvis_listActors`` tool, plus
   ``address`` and ``worktree``; the tool of
   the same name in ``SPEC_COM_TOOLS`` returns name and summary by default. Because
   ``ActorEntry.name`` is the canonical name (``name@worktree`` for worktree
   Actors, bare ``name`` for root Actors), ``JarvisActor.name`` is unique across
   locations for every addressable Actor, so add-ons that match by ``name`` tell
   root and worktree Actors apart without ambiguity.

   **Consumers:**

   * ``kanban``: board discovery scans ``listActors().map(a => a.folder)``;
     owner resolution requires exactly one entry with the given ``name``
     (``SPEC_KAN_CREATE`` step 1). Duplicates within one location are returned
     as they are, so the add-on applies the unique-name rule itself; same-base-name
     Actors across locations have distinct ``name`` values (``name`` vs
     ``name@worktree``) and no longer collide (``REQ_ENG_ACTORLIST`` AC-7).
   * ``pim``: the Actor mail indicators read ``listActors()`` at activation and after every
     ``onDidScanActors`` and apply the unique-name rule themselves (``SPEC_ACTOR_MAIL``).

   **Acceptance Criteria:**

   * AC-1: ``listActors()`` returns one entry per Actor in the scanner cache
     with ``name``, ``summary``, ``agent``, ``folder``, ``id``, ``address`` and,
     for a worktree Actor, ``worktree``.
   * AC-2: The method performs no file-system access.
   * AC-3: It returns ``[]`` when no Actor exists or the actors folder is not
     resolvable.
   * AC-4: ``listJarvisSessions()`` no longer exists; its two callers use
     ``listActors()``.
   * AC-5: ``onDidScanActors`` is the scanner's ``onDidScan`` event: it fires once after every
     completed rescan, changed or not, and fires nothing extra for a call that returns the
     in-flight promise (``SPEC_ACTOR_SCANNER``).
   * AC-6: Actors of the same name in different locations are separate entries
     with different ``address`` values.


.. spec:: Actor Node Mark API
   :id: SPEC_ENG_ACTORMARK
   :status: implemented
   :details: REQ_ENG_ACTORMARK
   :links: SPEC_ACTOR_TREE; SPEC_COM_STATE; SPEC_ENG_ACTORINDICATOR

   **Description:**
   ``JarvisCoreApi.markActor(actorId, icon, priority?)`` lets an add-on show an icon on one
   Actor node. Marks on the same Actor stack (AC-2). ``ActorTreeProvider`` holds the marks and draws the node; no callback
   into the add-on is made.

   .. code-block:: typescript

      // ActorTreeProvider
      private marks = new Map<string, { icon: vscode.ThemeIcon; priority: number }[]>();   // key = ActorEntry.id; oldest first

      mark(actorId: string, icon: vscode.ThemeIcon, priority?: number): vscode.Disposable {
          const entry = { icon, priority: typeof priority === 'number' && Number.isFinite(priority) ? priority : 0 };
          this.marks.set(actorId, [...(this.marks.get(actorId) ?? []), entry]);
          this.refresh();
          let disposed = false;
          return new vscode.Disposable(() => {
              if (disposed) { return; }
              disposed = true;
              const rest = (this.marks.get(actorId) ?? []).filter(e => e !== entry);
              if (rest.length > 0) { this.marks.set(actorId, rest); } else { this.marks.delete(actorId); }
              this.refresh();
          });
      }

   ``extension.ts`` wires ``markActor`` to ``actorTreeProvider.mark`` when it builds the API
   object, like ``listActors``. The node rendering reads the most recent mark that is still set first
   (``SPEC_ACTOR_TREE``). A mark for an id with no node stays in the map and applies when the
   node appears.

   **Acceptance Criteria:**

   * AC-1: ``markActor`` returns a ``Disposable``; disposing it removes that mark and
     refreshes the tree. A second dispose changes nothing and refreshes nothing.
   * AC-2: Marks on the same id are separate entries. The node shows the most recent mark
     still set; when it is disposed, the next one still set shows, and when none is left the
     node shows the indicator that applies (``SPEC_ACTOR_TREE`` AC-6).
   * AC-3: While a mark exists and the Actor is Idle the node's ``iconPath`` is the mark's
     icon, ahead of any indicator (``SPEC_ENG_ACTORINDICATOR``); an activity state other than
     Idle is shown instead of the mark. Nothing else on the node changes.
   * AC-4: The mark does not touch the activity state (``SPEC_COM_STATE``,
     ``REQ_COM_STATE``): while the Actor is not Idle the activity icon shows, and once it
     is Idle again the mark shows again.
   * AC-5: ``markActor`` is additive: ``version`` stays ``2``, and an add-on checks that the
     member exists before calling it (``REQ_ENG_ACTORMARK`` AC-5).
   * AC-6: Optional ``priority`` defaults to ``0`` when omitted or non-finite; when priority
     sorting is active (``SPEC_ACTOR_TREE`` AC-7), Actors in the ``mark`` tier sort by their
     active mark's ``priority`` descending.


.. spec:: Actor Node Indicator API
   :id: SPEC_ENG_ACTORINDICATOR
   :status: implemented
   :details: REQ_ENG_ACTORINDICATOR; REQ_ENG_ACTORLIST
   :links: SPEC_ACTOR_TREE; SPEC_ACTOR_SCANNER; SPEC_ENG_ACTORMARK; SPEC_COM_STATE

   **Description:**
   ``JarvisCoreApi.indicateActor(actorId, icon, priority?)`` lets an add-on show a status icon on one Actor
   node; ``JarvisCoreApi.onDidScanActors`` tells it when to look again. ``ActorTreeProvider`` holds
   the indicators next to the marks and draws the node (``SPEC_ACTOR_TREE``); no callback into the
   add-on is made. An indicator is the weakest tier: the activity state and the marks
   (``SPEC_ENG_ACTORMARK``) show before it. The core sets no indicator itself and contains no
   Outlook or mail code; the former ``ActorMailState`` and its ``jarvis.outlook.enabled``
   listener in ``extension.ts`` are removed, and PIM supplies the mail indicators
   (``SPEC_ACTOR_MAIL``).

   .. code-block:: typescript

      // ActorTreeProvider
      private indicators = new Map<string, { icon: vscode.ThemeIcon; priority: number }[]>();   // key = ActorEntry.id; oldest first

      indicate(actorId: string, icon: vscode.ThemeIcon, priority?: number): vscode.Disposable {
          // same stacking, priority normalization (default 0), and idempotent disposal as mark() (SPEC_ENG_ACTORMARK), on `indicators`
      }

   ``extension.ts`` wires ``indicateActor`` to ``actorTreeProvider.indicate`` and
   ``onDidScanActors`` to ``actorScanner.onDidScan`` when it builds the API object, like
   ``listActors``. An indicator for an id with no node stays in the map and applies when the node
   appears.

   **Acceptance Criteria:**

   * AC-1: ``indicateActor`` returns a ``Disposable``; disposing it removes that indicator and
     refreshes the tree. A second dispose changes nothing and refreshes nothing.
   * AC-2: Indicators on the same id are separate entries. The node shows the
     highest-``priority`` entry still set (breaking ties by most recently added;
     this supports the 4-tier priority ``flag (4) > task overdue/today (3) >
     mail unread (2) > task due <= 3d (1)`` of ``SPEC_ACTOR_MAIL``). When it is
     disposed, the next highest entry still set shows, and when none is left the
     node shows its normal icon.
   * AC-3: The node's ``iconPath`` is the indicator's icon only while the Actor is Idle and has no
     mark; an activity state other than Idle and any mark are shown instead. Nothing else on the
     node changes (``SPEC_ACTOR_TREE`` AC-6).
   * AC-4: An indicator does not touch the activity state or the marks (``SPEC_COM_STATE``,
     ``SPEC_ENG_ACTORMARK``).
   * AC-5: Both members are additive: ``version`` stays ``2``, and an add-on checks that the member
     exists before using it (``REQ_ENG_ACTORINDICATOR`` AC-6).


.. spec:: Actor Tree Child-Folder Extension API
   :id: SPEC_ENG_ACTORCHILDREN
   :status: implemented
   :details: REQ_ENG_ACTORCHILDREN
   :links: SPEC_ACTOR_TREE; SPEC_ENG_API; SPEC_ENG_ACTORLIST

   **Description:**
   Adds ``registerActorChildren(provider: ActorChildProvider): vscode.Disposable``
   to ``JarvisCoreApi`` (additive, ``version`` stays ``2``) and renders
   contributed subfolders under each Actor node in ``ActorTreeProvider``.

   .. code-block:: typescript

      export interface ActorChildItem {
          id: string;
          label: string;
          description?: string;
          tooltip?: string;
          icon?: vscode.ThemeIcon;
          contextValue?: string;
          command?: vscode.Command;
      }

      export interface ActorChildProvider {
          readonly id: string;
          readonly label: string;
          readonly icon?: vscode.ThemeIcon;
          readonly onDidChange?: vscode.Event<void>;
          getChildren(actor: JarvisActor): ActorChildItem[] | Promise<ActorChildItem[]>;
      }

   ``ActorTreeProvider`` keeps a list of registered providers, subscribes to
   each ``onDidChange`` (refreshing the tree), and appends a collapsible folder
   node ``{ kind: 'actorExtFolder', providerId, actorId, label, items }`` for
   each provider whose ``getChildren(actor)`` returns a non-empty list. Core
   never interprets item semantics or holds task/mail logic.

   **Acceptance Criteria:**

   * AC-1: Registering a provider adds its subfolder under each matching Actor
     node when ``getChildren`` returns items; an empty list hides the subfolder.
   * AC-2: Firing ``onDidChange`` refreshes the tree; disposing the
     registration unsubscribes, removes the provider, and refreshes.
   * AC-3: ``ActorChildItem.command`` runs unchanged when the user clicks the
     child node.
   * AC-4: Errors thrown/rejected by ``getChildren`` are caught and logged
     without breaking other Actor tree children.


.. spec:: Actor Row Context-Tag Extension API
   :id: SPEC_ENG_ACTORCONTEXTTAG
   :status: implemented
   :details: REQ_ENG_ACTORCONTEXTTAG
   :links: SPEC_ACTOR_TREE; SPEC_ENG_API; SPEC_ENG_ACTORLIST

   **Description:**
   Adds ``tagActorContext(actorId: string, tag: string): vscode.Disposable`` to
   ``JarvisCoreApi`` (additive, ``version`` stays ``2``) and stores per-Actor
   sub-tags in ``ActorTreeProvider._contextTags`` (separate from
   ``_indicators`` and ``_marks``).

   * Validation: rejects any ``tag`` not matching ``/^[a-zA-Z0-9_-]+$/`` by
     throwing an ``Error`` naming ``tag``.
   * Rendering: when no tags are held for ``element.id``,
     ``item.contextValue = 'jarvisActor'``; otherwise
     ``item.contextValue = 'jarvisActor:' + [...new Set(tags)].sort().join(':')``.
   * Disposal: disposing the returned ``Disposable`` removes only that entry,
     refreshes the tree, and is idempotent on repeat calls.
   * Base-rule migration: update every ``viewItem == jarvisActor`` clause in
     ``packages/core/package.json``, ``packages/recorder/package.json``, and
     ``packages/kanban/package.json`` to ``viewItem =~ /^jarvisActor(:|$)/``
     (mirroring the existing ``jarvisActorFile`` regex convention).

   **Acceptance Criteria:**

   * AC-1: Untagged Actors keep ``contextValue === 'jarvisActor'``.
   * AC-2: Tagged Actors emit sorted unique colon-delimited sub-tags and match
     all migrated base menu rules (core, recorder, kanban).
   * AC-3: Duplicate or invalid tags are handled cleanly (invalid throws naming
     ``tag``; disposing one handle of a duplicated tag keeps the tag until the
     last handle is disposed).
   * AC-6: The core sets no indicator, reads no Outlook mail and no longer contains
     ``ActorMailState``; with no add-on no Actor node shows an indicator
     (``REQ_ENG_ACTORINDICATOR`` AC-5, ``REQ_ACTOR_MAIL`` AC-15).
   * AC-7: ``onDidScanActors`` is the scanner's ``onDidScan`` event (``SPEC_ENG_ACTORLIST`` AC-5).
   * AC-8: Optional ``priority`` defaults to ``0`` when omitted or non-finite; when priority
     sorting is active (``SPEC_ACTOR_TREE`` AC-7), Actors in the ``indicator`` tier sort by their
     active indicator's ``priority`` descending.


.. spec:: Heartbeat Job Registration API Surface (Retired — Legacy Shim)
   :id: SPEC_ENG_HEARTBEAT_JOBAPI
   :status: implemented
   :details: REQ_AUT_JOBREG; REQ_MOD_ADDONS
   :links: SPEC_AUT_JOBREG; SPEC_AUT_HEARTBEAT_COMMAND_SOFTSKIP

   **Description:**
   The legacy YAML-backed ``HeartbeatScheduler`` in ``heartbeat.ts`` is retired
   in favour of AHP-backed Actor Heartbeats (``SPEC_COM_AUTOMATIONS``,
   ``SPEC_AUT_SCHEDULERLOOP``). To preserve binary compatibility for
   ``JarvisCoreApi`` v2 add-ons without importing ``heartbeat.ts``:

   * ``registerJob(job)`` rejects with an explicit error explaining that
     legacy YAML/script heartbeat jobs are retired and callers should use AHP
     Actor Heartbeats (``jarvis_registerJob``).
   * ``unregisterJob(name)`` resolves as a no-op (safe for add-on cleanup
     paths).
   * ``listJobs()`` returns ``[]``.
   * The ``HeartbeatJob`` / ``HeartbeatStep`` type definitions live in
     ``packages/core/src/engine/core/coreApi.ts`` (no ``heartbeat.ts`` import).
   * ``packages/recorder/src/extension.ts`` drops its dead legacy
     ``api.unregisterJob(LEGACY_JOB)`` call.

   **Acceptance Criteria:**

   * AC-1: ``JarvisCoreApi`` v2 retains ``registerJob``, ``unregisterJob``, and
     ``listJobs`` without importing ``heartbeat.ts``.
   * AC-2: ``registerJob`` rejects explicitly; ``unregisterJob`` is a no-op;
     ``listJobs`` returns ``[]``.


.. spec:: Read-Before-Write Optimistic Concurrency Contract
   :id: SPEC_ENG_OPTIMISTIC
   :status: implemented
   :details: REQ_ENG_OPTIMISTIC
   :links: SPEC_ENG_API

   **Description:**
   Shared contract for mutable domain items across Jarvis modules (PIM, Kanban,
   and other versioned records) replacing time-window read rules. No runtime
   helper or breaking ``JarvisCoreApi`` change is required: each adopting
   module exposes a concurrency token on read and enforces token validation
   before writing.

   **Contract shape:**

   * **Read:** every mutable item returned by a list or get call carries a
     concurrency token — ISO-8601 modification timestamp (``lastModified``),
     version string (``version``), or content hash.
   * **Write:** every mutating call on an existing item accepts/requires the
     previously read token (``expectedModified`` / ``expectedVersion``):

     * missing token → reject with an explicit validation error naming the
       parameter (no silent overwrite);
     * mismatched token vs live item → reject with ``staleRef`` without
       modifying the item;
     * matching token → commit the write, re-read the item, and return the
       fresh item and new token (read-after-write confirmation).

   * **Adoption scope:** in ``pim-calendar-write-complete``, Calendar
     (``SPEC_PIM_CALENDAR``, ``SPEC_PIM_CALENDARTOOL``, ``SPEC_OLK_CALENDAR``)
     implements this contract; ``SPEC_PIM_API`` references it via
     ``VersionedCallOptions``. Other modules and facets (mail, tasks,
     categories, Kanban) remain untouched and adopt it in separate Changes.

   **Acceptance Criteria:**

   * AC-1: Adopting modules return a concurrency token on reads and enforce
     missing-token rejection and ``staleRef`` mismatch rejection on mutations.
   * AC-2: Successful mutations return the freshly re-read item with its new
     token so chained writes advance without time-window read rules.
