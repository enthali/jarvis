PIM Design Specifications
=========================

.. spec:: JarvisPimApi Contract
   :id: SPEC_PIM_API
   :status: implemented
   :links: REQ_PIM_API; SPEC_MOD_PIM_PKG

   **Description:**
   File ``packages/pim/src/api.ts`` defines the versioned, capability-based
   ``JarvisPimApi`` contract exported from ``packages/pim/src/extension.ts``'s
   ``activate()`` return value. Provider extensions (such as
   ``enthali.jarvis-pim-outlook-com``) obtain it via
   ``vscode.extensions.getExtension('enthali.jarvis-pim')?.exports``, check
   ``api?.version === 1``, and register/dispose providers dynamically.

   **TypeScript contract (``packages/pim/src/api.ts``):**

   .. code-block:: typescript

      import type * as vscode from 'vscode';
      import type { Category, ICategoryProvider } from './ICategoryProvider';
      import type { ITaskProvider, Task, TaskPriority, TaskStatus } from './ITaskProvider';
      import type { FolderMail, IMailProvider } from './IMailProvider';

      export type { Category, ICategoryProvider, ITaskProvider, Task, TaskPriority, TaskStatus, FolderMail, IMailProvider };

      export interface JarvisPimApi {
          readonly version: 1;
          registerCategoryProvider(provider: ICategoryProvider): vscode.Disposable;
          registerTaskProvider(provider: ITaskProvider): vscode.Disposable;
          registerMailProvider(provider: IMailProvider): vscode.Disposable;
      }

   **Registration & disposal behaviour:**

   * ``activate()`` initializes the VS Code context key
     ``jarvis.pim.hasCategoryProviders`` to ``false`` before returning the API.
   * ``registerCategoryProvider(provider)`` calls
     ``categoryService.addProvider(provider)``, updates
     ``setContext('jarvis.pim.hasCategoryProviders', categoryService.hasProviders())``,
     and calls ``categoryTreeProvider.refresh()``. Disposing the returned
     ``Disposable`` calls ``categoryService.removeProvider(provider)`` (no-op if
     already removed), updates ``jarvis.pim.hasCategoryProviders``, and calls
     ``categoryTreeProvider.refresh()``.
   * ``registerTaskProvider(provider)`` calls ``taskService.addProvider(provider)``.
     Disposing removes that exact provider instance via
     ``taskService.removeProvider(provider)`` (no-op if already removed).
   * ``registerMailProvider(provider)`` calls ``actorMail.addProvider(provider)``
     (which triggers ``requestRead()``). Disposing removes that exact provider
     instance via ``actorMail.removeProvider(provider)`` (which triggers
     ``requestRead()`` and clears held indicators when zero providers remain).
   * If ``enthali.jarvis-core`` is missing or ``coreApi.version !== 2``,
     ``activate()`` logs an error and returns ``undefined``.

   **Acceptance Criteria:**

   * AC-1: ``activate()`` returns ``JarvisPimApi`` with ``version: 1`` when Core
     v2 is available, or ``undefined`` otherwise.
   * AC-2: Every ``register*Provider`` returns a ``vscode.Disposable`` whose
     ``dispose()`` removes only that exact registered instance and is idempotent
     when called multiple times.
   * AC-3: ``jarvis.pim.hasCategoryProviders`` is ``false`` at startup, becomes
     ``true`` when the first category provider registers, stays ``true`` while
     at least one category provider remains, and returns to ``false`` when the
     last category provider disposes.
   * AC-4: ``packages/pim/src/`` and ``packages/pim/package.json`` contain zero
     Outlook COM code, zero ``jarvis.outlook.*`` settings, and zero
     Outlook-specific strings.


.. spec:: IMailProvider Interface + FolderMail Model
   :id: SPEC_PIM_IMAILPROVIDER
   :status: implemented
   :links: REQ_PIM_MAILPROVIDER; SPEC_PIM_API

   **Description:**
   File ``packages/pim/src/IMailProvider.ts`` defines the Strategy Pattern
   contract for Actor mail-indicator sources.

   **TypeScript interfaces:**

   .. code-block:: typescript

      export interface FolderMail {
          name: string;      // folder name (exact match against Actor name)
          unread: number;    // count of unread items in the folder
          flagged: boolean;  // at least one pending follow-up flag; false when not looked up
          checked: boolean;  // false when the flag lookup was skipped or failed
      }

      export interface IMailProvider {
          readonly source: string;
          readActorMail(actorNames: string[]): Promise<FolderMail[]>;
      }


.. spec:: ICategoryProvider Interface
   :id: SPEC_PIM_IFACE
   :status: implemented
   :links: REQ_PIM_PROVIDER

   **Description:**
   File ``src/pim/ICategoryProvider.ts`` defines the Strategy
   Pattern contract for category sources.

   **TypeScript interfaces:**

   .. code-block:: typescript

      export interface Category {
          id?: string;         // provider-specific unique ID (e.g. Outlook CategoryID)
          name: string;
          color: number;       // provider-specific colour value (0 = none)
          source: string;      // provider identifier (e.g. "outlook")
      }

      export interface ICategoryProvider {
          readonly source: string;
          getCategories(): Promise<Category[]>;
          setCategory(name: string, color: number): Promise<void>;
          deleteCategory(name: string): Promise<void>;
          renameCategory(oldName: string, newName: string): Promise<void>;
      }

   **Design notes:**

   * ``color`` uses integer values. The Outlook provider maps to
     ``OlCategoryColor`` enum (0 = none, 8 = blue, 10 = pink, etc.).
     Other provider implementations may map their own colour systems
     to these values or use 0.
   * ``id`` is optional — not all providers have internal unique IDs.
     When present, operations (delete, rename) SHOULD prefer ``id`` over
     ``name`` for provider dispatch. Name-based lookup remains the fallback.
   * ``source`` is set by each provider implementation (e.g. ``"outlook"``);
     callers use it for filtering and targeted operations.


.. spec:: DomainCache<T> Implementation
   :id: SPEC_PIM_CACHE
   :status: implemented
   :links: REQ_PIM_CACHE

   **Description:**
   File ``src/pim/DomainCache.ts`` implements a generic in-memory
   cache with a refresh callback.

   **TypeScript implementation:**

   .. code-block:: typescript

      export class DomainCache<T> {
          private _data: T | undefined;
          private _refreshFn: () => Promise<T>;

          constructor(refreshFn: () => Promise<T>) {
              this._refreshFn = refreshFn;
          }

          get(): T | undefined {
              return this._data;
          }

          invalidate(): void {
              this._data = undefined;
          }

          async refresh(): Promise<T> {
              this._data = await this._refreshFn();
              return this._data;
          }
      }

   **Design notes:**

   * The ``refreshFn`` is injected by ``CategoryService`` and calls all
     providers' ``getCategories()`` sequentially, merging results
   * ``invalidate()`` clears data; next ``get()`` returns ``undefined`` —
     the caller (``CategoryService.getCategories()``) auto-refreshes on
     cache miss
   * Thread safety is not required — VS Code extension host is single-threaded


.. spec:: CategoryService Orchestrator
   :id: SPEC_PIM_SERVICE
   :status: implemented
   :links: REQ_PIM_SERVICE; SPEC_PIM_IFACE; SPEC_PIM_CACHE

   **Description:**
   File ``src/pim/CategoryService.ts`` manages providers and cache.

   **TypeScript implementation:**

   .. code-block:: typescript

      import { Category, ICategoryProvider } from './ICategoryProvider';
      import { DomainCache } from './DomainCache';

      export class CategoryService {
          private _providers: ICategoryProvider[] = [];
          private _cache: DomainCache<Category[]>;
          private _log: vscode.LogOutputChannel;

          constructor(log: vscode.LogOutputChannel) {
              this._log = log;
              this._cache = new DomainCache<Category[]>(
                  () => this._fetchAll()
              );
          }

          addProvider(provider: ICategoryProvider): void {
              this._providers.push(provider);
              this._cache.invalidate();
          }

          removeProvider(provider: ICategoryProvider): boolean {
              const idx = this._providers.indexOf(provider);
              if (idx < 0) { return false; }
              this._providers.splice(idx, 1);
              this._cache.invalidate();
              return true;
          }

          hasProviders(): boolean {
              return this._providers.length > 0;
          }

          async getCategories(filter?: string): Promise<Category[]> {
              let cats = this._cache.get();
              if (!cats) {
                  cats = await this._cache.refresh();
              }
              if (filter) {
                  const f = filter.toLowerCase();
                  return cats.filter(c =>
                      c.name.toLowerCase().startsWith(f) ||
                      c.source.toLowerCase() === f
                  );
              }
              return cats;
          }

          async setCategory(
              name: string,
              color: number,
              provider?: string
          ): Promise<void> {
              const targets = provider
                  ? this._providers.filter(p => p.source === provider)
                  : this._providers;
              for (const p of targets) {
                  await p.setCategory(name, color);
              }
              this._cache.invalidate();
          }

          async deleteCategory(
              name: string,
              provider?: string,
              id?: string
          ): Promise<void> {
              const targets = provider
                  ? this._providers.filter(p => p.source === provider)
                  : this._providers;
              for (const p of targets) {
                  await p.deleteCategory(id ?? name);
              }
              this._cache.invalidate();
          }

          async renameCategory(
              oldName: string,
              newName: string,
              provider?: string,
              id?: string
          ): Promise<void> {
              const targets = provider
                  ? this._providers.filter(p => p.source === provider)
                  : this._providers;
              for (const p of targets) {
                  await p.renameCategory(id ?? oldName, newName);
              }
              this._cache.invalidate();
          }

          async refresh(): Promise<Category[]> {
              return this._cache.refresh();
          }

          invalidate(): void {
              this._cache.invalidate();
          }

          private async _fetchAll(): Promise<Category[]> {
              const results: Category[] = [];
              for (const p of this._providers) {
                  try {
                      const cats = await p.getCategories();
                      results.push(...cats);
                  } catch (e) {
                      this._log.error(
                          `[PIM] Provider ${p.source} failed: ${e}`
                      );
                  }
              }
              return results;
          }
      }

   **Heartbeat-triggered cache refresh:**

   A ``syncCategoryRefreshJob()`` helper
   registers a ``"Jarvis: Category Refresh"`` heartbeat job when
   ``categoryService`` has providers and ``scanInterval > 0``:

   .. code-block:: typescript

      function syncCategoryRefreshJob(): void {
          if (!categoryService || !categoryService.hasProviders()) {
              scheduler.unregisterJob('Jarvis: Category Refresh');
              return;
          }
          const interval = vscode.workspace
              .getConfiguration('jarvis')
              .get<number>('scanInterval', 2);
          if (interval > 0) {
              const job: HeartbeatJob = {
                  name: 'Jarvis: Category Refresh',
                  schedule: `*/${interval} * * * *`,
                  steps: [{ type: 'command', run: 'jarvis.refreshCategories' }]
              };
              scheduler.registerJob(job);
              log.info(
                `[PIM] registered refresh job: */${interval} * * * *`
              );
          } else {
              scheduler.unregisterJob('Jarvis: Category Refresh');
              log.info('[PIM] unregistered refresh job (interval=0)');
          }
      }

   Called once during activation after providers are added, and from the
   ``onDidChangeConfiguration`` handler when ``jarvis.scanInterval`` changes.

   **Design notes:**

   * ``_fetchAll()`` iterates providers sequentially — parallel execution is
     unnecessary given the expected small number of providers; errors are caught
     per-provider so one failing provider does not block others
   * ``setCategory`` / ``deleteCategory`` iterate targets sequentially for
     deterministic ordering
   * After write operations, only ``invalidate()`` is called — the next
     ``getCategories()`` call triggers a fresh ``refresh()``
   * ``renameCategory`` delegates to each provider's ``renameCategory()`` —
     provider implementations decide how to perform the rename (e.g. Outlook
     COM deletes + re-creates)
   * ``deleteCategory`` and ``renameCategory`` accept an optional ``id``
     parameter; when present, ``id`` is passed to the provider instead of
     ``name``, enabling lookup by provider-specific ID
   * ``hasProviders()`` is used by the tool guard and heartbeat refresh to
     determine whether the PIM layer is operational


.. spec:: jarvis_pim_category Tool
   :id: SPEC_PIM_CATTOOL
   :status: implemented
   :links: REQ_PIM_CATTOOL; SPEC_PIM_SERVICE; SPEC_ENG_REGISTER_TOOL; SPEC_MOD_MCP_PKG; REQ_ENG_TOOLREF

   **Description:**
   Register ``jarvis_pim_category`` once through ``api.registerTool()`` in
   ``packages/pim/src/extension.ts``. The MCP extension enumerates the engine's
   tool registry and reads the manifest ``inputSchema`` (``SPEC_MOD_MCP_PKG``), so the
   tool is available to MCP clients without a second handler or a Zod schema.

   **Registration (in ``activate()``):**

   .. code-block:: typescript

      context.subscriptions.push(api.registerTool(
        'jarvis_pim_category',
        'Manage categories: get, set, delete, or rename.',
        async (options, _token) => {
          if (!categoryService || !categoryService.hasProviders()) {
            return new vscode.LanguageModelToolResult([
              new vscode.LanguageModelTextPart(
                'No category providers registered. '
                + 'Install and enable a Jarvis PIM provider extension.'
              )
            ]);
          }
          const { action, name, filter, provider, oldName, newName } = options.input;
          let result: object;
          switch (action) {
            case 'get':
              result = {
                categories: await categoryService!.getCategories(filter)
              };
              break;
            case 'set':
              if (!name) throw new Error('name required for set');
              await categoryService!.setCategory(name, 0, provider);
              result = { status: 'ok', name };
              break;
            case 'delete':
              if (!name) throw new Error('name required for delete');
              await categoryService!.deleteCategory(name, provider);
              result = { status: 'ok', name };
              break;
            case 'rename':
              if (!oldName || !newName) throw new Error('oldName and newName required for rename');
              await categoryService!.renameCategory(oldName, newName, provider);
              result = { status: 'ok', oldName, newName };
              break;
            default:
              throw new Error(`Unknown action: ${action}`);
          }
          categoryTreeProvider?.refresh();
          return new vscode.LanguageModelToolResult([
            new vscode.LanguageModelTextPart(JSON.stringify(result))
          ]);
        }
      ));

   **package.json tool registration:**

   .. code-block:: json

      {
        "name": "jarvis_pim_category",
        "displayName": "Manage Categories",
        "modelDescription": "jarvis_pim: Manage categories from all configured PIM providers. Actions: get (list/filter categories from cache), set (create/update a category), delete (remove a category), rename (rename a category). When no providers are configured, returns an error.",
        "canBeReferencedInPrompt": true,
        "toolReferenceName": "jarvis_pim_category",
        "icon": "$(tag)",
        "inputSchema": {
          "type": "object",
          "properties": {
            "action": {
              "type": "string",
              "enum": ["get", "set", "delete", "rename"],
              "description": "The action to perform"
            },
            "name": {
              "type": "string",
              "description": "Category name (required for set/delete)"
            },
            "filter": {
              "type": "string",
              "description": "Filter by name prefix or source (for get)"
            },
            "provider": {
              "type": "string",
              "description": "Target provider (omit to broadcast to all)"
            },
            "oldName": {
              "type": "string",
              "description": "Current category name (required for rename)"
            },
            "newName": {
              "type": "string",
              "description": "New category name (required for rename)"
            }
          },
          "required": ["action"]
        }
      }


.. spec:: CategoryTreeProvider
   :id: SPEC_PIM_CATVIEW
   :status: implemented
   :links: REQ_PIM_CATVIEW; SPEC_PIM_SERVICE; SPEC_OLK_CATENABLE

   **Description:**
   File ``src/pim/CategoryTreeProvider.ts`` implements
   ``vscode.TreeDataProvider<CategoryNode>`` for the "Categories" sidebar view.

   **Node type:**

   .. code-block:: typescript

      type CategoryNode = CategoryLeafNode | EmptyNode;

      interface CategoryLeafNode {
          kind: 'category';
          id?: string;
          name: string;
          source: string;
          color: number;
      }

      interface EmptyNode {
          kind: 'empty';
      }

   **Constructor:**

   .. code-block:: typescript

      constructor(private _service: CategoryService) {}

   **getChildren(element?):**

   * No element (root):

     1. Call ``this._service.getCategories()``
     2. Map each ``Category`` to a ``CategoryLeafNode``
     3. Sort alphabetically by name (case-insensitive)
     4. If empty → return single ``{ kind: 'empty' }``

   * ``CategoryNode`` → return ``[]``

   **getTreeItem(element):**

   * ``kind === 'category'`` → ``TreeItem`` with label = ``name``,
     description = ``[${source}]``, ``collapsibleState = None``,
     ``contextValue = 'jarvisCategory'``
   * ``kind === 'empty'`` → ``TreeItem`` with label = ``no categories``,
     ``collapsibleState = None`` (displayed when at least one category provider
     is registered so the view is visible, and the registered providers return
     zero categories; when zero providers are registered the view itself is
     hidden by ``when: "jarvis.pim.hasCategoryProviders"``)

   **refresh():**

   Calls ``this._service.refresh()``, then fires
   ``this._onDidChangeTreeData.fire(undefined)`` to refresh the tree.

   **Context menu command handlers (registered in ``extension.ts``):**

   .. code-block:: typescript

      // jarvis.renameCategory
      vscode.commands.registerCommand(
          'jarvis.renameCategory',
          async (node: CategoryLeafNode) => {
              const newName = await vscode.window.showInputBox({
                  prompt: 'New category name',
                  value: node.name,
                  validateInput: v => v?.trim() ? null : 'Name cannot be empty'
              });
              if (newName && newName !== node.name) {
                  await categoryService.renameCategory(
                      node.name, newName, node.source, node.id
                  );
                  categoryTreeProvider.refresh();
              }
          }
      );

      // jarvis.deleteCategory
      vscode.commands.registerCommand(
          'jarvis.deleteCategory',
          async (node: CategoryLeafNode) => {
              const confirm = await vscode.window.showWarningMessage(
                  `Delete category "${node.name}"?`,
                  { modal: true },
                  'Delete'
              );
              if (confirm === 'Delete') {
                  await categoryService.deleteCategory(
                      node.name, node.source, node.id
                  );
                  categoryTreeProvider.refresh();
              }
          }
      );

   **Manifest additions (package.json):**

   * ``contributes.views.jarvis-explorer``: add 5th view:

     .. code-block:: json

        {
          "id": "jarvisCategories",
          "name": "Categories",
          "when": "jarvis.pim.hasCategoryProviders"
        }

   * ``contributes.commands``: ``jarvis.refreshCategories``
     (title "Jarvis: Refresh Categories", icon ``$(refresh)``)
   * ``contributes.commands``: ``jarvis.renameCategory``
     (title "Jarvis: Rename Category")
   * ``contributes.commands``: ``jarvis.deleteCategory``
     (title "Jarvis: Delete Category")
   * ``contributes.menus.view/title``: ``jarvis.refreshCategories``
     with ``when: "view == jarvisCategories"`` (group ``navigation``)
   * ``contributes.menus.view/item/context``:

     - ``jarvis.renameCategory`` with
       ``when: "viewItem == jarvisCategory"`` (group ``inline``)
     - ``jarvis.deleteCategory`` with
       ``when: "viewItem == jarvisCategory"``

   * ``contributes.menus.commandPalette``:

     - ``jarvis.refreshCategories`` hidden (``when: "false"``)
     - ``jarvis.renameCategory`` hidden (``when: "false"``)
     - ``jarvis.deleteCategory`` hidden (``when: "false"``)
   * ``activationEvents``: ``onStartupFinished`` and ``onView:jarvisCategories``. The startup event
     is needed so PIM exports ``JarvisPimApi`` and starts ``ActorMailStatus`` without waiting for
     any view to be opened (``REQ_ACTOR_MAIL`` AC-19).

   **Settings:** ``packages/pim`` contributes no configuration settings. View
   visibility is controlled solely by the PIM-owned context key
   ``jarvis.pim.hasCategoryProviders``, updated whenever category providers are
   registered or disposed via ``JarvisPimApi`` (``SPEC_PIM_API``).


.. spec:: ITaskProvider Interface + Task Model
   :id: SPEC_PIM_ITASKPROVIDER
   :status: implemented
   :links: REQ_PIM_TASKPROVIDER

   **Description:**
   File ``src/pim/ITaskProvider.ts`` defines the Strategy Pattern contract
   for task sources and the ``Task`` domain model.

   **TypeScript interfaces:**

   .. code-block:: typescript

      export type TaskStatus =
        | "notStarted" | "inProgress" | "completed"
        | "deferred" | "waitingOnOther";

      export type TaskPriority = "low" | "normal" | "high";

      export interface Task {
          id: string;               // provider-specific unique ID (e.g. Outlook EntryID)
          subject: string;
          dueDate?: string;         // ISO date string (YYYY-MM-DD)
          status: TaskStatus;
          priority: TaskPriority;
          isComplete: boolean;      // explicit completion flag — independent of status
          completedDate?: string;   // read-only; side-effect of isComplete → true
          body?: string;            // optional, loaded on-demand only
          categories: string[];     // link to Jarvis projects/events via category name
          source: string;           // provider identifier (e.g. "outlook")
      }

      export interface ITaskProvider {
          readonly source: string;
          getTasks(): Promise<Task[]>;
          setTask(task: Partial<Task>): Promise<Task>;
          modifyTask(id: string, changes: Partial<Task>): Promise<void>;
          deleteTask(id: string): Promise<void>;
      }

   **Design notes:**

   * ``completedDate`` is never directly writable. Providers MUST NOT accept
     writes to it. Setting ``isComplete: true`` causes the provider to trigger
     native completion (e.g. Outlook sets ``DateCompleted`` automatically).
   * ``body`` is optional and should be loaded on-demand only, not during
     bulk ``getTasks()`` — avoids unnecessary COM roundtrips on large task lists.
   * ``categories`` contains raw category names matching the ``"Project: ..."``
     / ``"Event: ..."`` convention — the tree provider resolves them to tree
     nodes via prefix matching.
   * ``source`` is set by each provider implementation; callers use it for
     filtering and "Open in <source>" actions.


.. spec:: TaskService Orchestrator
   :id: SPEC_PIM_TASKSERVICE
   :status: implemented
   :links: REQ_PIM_TASKSERVICE; SPEC_PIM_ITASKPROVIDER; SPEC_PIM_CACHE

   **Description:**
   File ``src/pim/TaskService.ts`` manages providers and a
   ``DomainCache<Task[]>``, orchestrating fan-out writes and filtered reads.

   **TypeScript implementation:**

   .. code-block:: typescript

      export interface TaskFilter {
          category?: string;
          status?: string;
          dueBefore?: string;   // ISO date string
      }

      export class TaskService {
          private _providers: ITaskProvider[] = [];
          private _cache: DomainCache<Task[]>;

          constructor() {
              this._cache = new DomainCache<Task[]>(
                  () => this._fetchAll()
              );
          }

          addProvider(p: ITaskProvider): void {
              this._providers.push(p);
              this._cache.invalidate();
          }

          removeProvider(p: ITaskProvider): boolean {
              const idx = this._providers.indexOf(p);
              if (idx < 0) { return false; }
              this._providers.splice(idx, 1);
              this._cache.invalidate();
              return true;
          }

          hasProviders(): boolean {
              return this._providers.length > 0;
          }

          async getTasks(filter?: TaskFilter): Promise<Task[]> {
              let tasks = this._cache.get();
              if (!tasks) { tasks = await this._cache.refresh(); }
              if (!filter) { return tasks; }
              const catLower = filter.category?.toLowerCase();
              return tasks.filter(t => {
                  if (catLower && !t.categories.some(c => c.toLowerCase().startsWith(catLower))) {
                      return false;
                  }
                  if (filter.status && t.status !== filter.status) { return false; }
                  if (filter.dueBefore && t.dueDate && t.dueDate > filter.dueBefore) {
                      return false;
                  }
                  return true;
              });
          }

          async setTask(task: Partial<Task>, provider?: string): Promise<Task> {
              const targets = this._targets(provider);
              const result = await targets[0].setTask(task);
              this._cache.invalidate();
              await this._cache.refresh();
              return result;
          }

          async modifyTask(
              id: string, changes: Partial<Task>, provider?: string
          ): Promise<void> {
              for (const p of this._targets(provider)) {
                  await p.modifyTask(id, changes);
              }
              // Invalidate synchronously; refresh in background so caller is
              // not blocked by the full provider read-back
              this._cache.invalidate();
              this._cache.refresh().catch(e => console.error(`[TaskService] refresh failed: ${e}`));
          }

          async deleteTask(id: string, provider?: string): Promise<void> {
              for (const p of this._targets(provider)) {
                  await p.deleteTask(id);
              }
              this._cache.invalidate();
              this._cache.refresh().catch(e => console.error(`[TaskService] refresh failed: ${e}`));
          }

          async refresh(): Promise<void> {
              await this._cache.refresh();
          }

          private _targets(provider?: string): ITaskProvider[] {
              if (!provider) { return this._providers; }
              const t = this._providers.find(p => p.source === provider);
              if (!t) { throw new Error(`Unknown provider: ${provider}`); }
              return [t];
          }

          private async _fetchAll(): Promise<Task[]> {
              const results: Task[] = [];
              for (const p of this._providers) {
                  try {
                      results.push(...await p.getTasks());
                  } catch (e) {
                      // log but do not propagate — one failing provider must not
                      // block others
                  }
              }
              return results;
          }
      }

   **Heartbeat-triggered cache refresh (in ``extension.ts``):**

   A ``syncTaskRefreshJob()`` helper (analogous to ``syncCategoryRefreshJob()``)
   registers a ``"Jarvis: Task Refresh"`` heartbeat job when ``taskService``
   has providers and ``scanInterval > 0``:

   .. code-block:: typescript

      function syncTaskRefreshJob(): void {
          if (!taskService || !taskService.hasProviders()) {
              scheduler.unregisterJob('Jarvis: Task Refresh');
              return;
          }
          const interval = vscode.workspace
              .getConfiguration('jarvis')
              .get<number>('scanInterval', 2);
          if (interval > 0) {
              const job: HeartbeatJob = {
                  name: 'Jarvis: Task Refresh',
                  schedule: `*/${interval} * * * *`,
                  steps: [{ type: 'command', run: 'jarvis.refreshTasks' }]
              };
              scheduler.registerJob(job);
          } else {
              scheduler.unregisterJob('Jarvis: Task Refresh');
          }
      }

   Called once during activation after providers are added (fire-and-forget
   initial ``taskService.refresh()`` populates the cache immediately without
   blocking the activation path), and from ``onDidChangeConfiguration`` when
   ``jarvis.scanInterval`` changes.


.. spec:: TaskEditorProvider (Custom Editor)
   :id: SPEC_PIM_TASKEDITOR
   :status: implemented
   :links: REQ_PIM_TASKEDITOR; SPEC_PIM_TASKSERVICE; SPEC_PIM_IFACE

   **Description:**
   File ``src/pim/TaskEditorProvider.ts`` implements a VS Code
   ``CustomEditorProvider`` that opens when the user activates a task tree node.

   **Registration (``extension.ts``):**

   .. code-block:: typescript

      context.subscriptions.push(
          vscode.window.registerCustomEditorProvider(
              TaskEditorProvider.viewType,   // 'jarvis.taskEditor'
              new TaskEditorProvider(taskService, categoryService, log),
              { supportsMultipleEditorsPerDocument: false }
          )
      );

   Task tree nodes set ``command.command = 'vscode.openWith'`` with
   ``command.arguments = [taskUri, 'jarvis.taskEditor']`` where
   ``taskUri`` is a virtual URI of scheme ``task:`` with path
   ``/task.jarvis-task`` and query ``id=<encodedOutlookEntryID>``.
   The ``id`` is placed in the query string (not the authority) to avoid
   URI authority restrictions on long Outlook EntryIDs.

   **HTML layout:**

   * Small ``<div>`` label ``"jarvis task"`` rendered above the ``<h2>`` heading
     (using ``descriptionForeground`` color, font-size 0.8em)
   * ``<h2>`` heading populated from ``task.subject``
   * ``<span class="badge">`` shows ``task.source`` below the heading
   * Editor tab title set to ``task.subject`` via ``webviewPanel.title =
     document.task.subject`` in ``resolveCustomEditor()``

   **Editor fields:**

   * Editable: ``subject`` (text), ``body`` (textarea), ``dueDate`` (date input),
     ``status`` (select: notStarted/inProgress/completed/deferred/waitingOnOther),
     ``priority`` (select: low/normal/high),
     ``categories`` (collapsed multi-select: current selections rendered as tag
     badges; a ``▶ Change…`` / ``▼ Change…`` toggle button reveals the hidden
     ``<select multiple>``; Ctrl+Click selects multiple items; saves immediately
     on ``change``)
   * Read-only: ``source`` (badge label), ``completedDate`` (rendered as a
     read-only table row whenever ``task.isComplete`` is ``true``, showing
     ``—`` when the completed date value is an empty string)
   * No "Open in Outlook" button — task editing stays inside the custom editor
     (not in v1)

   **Save flow:**

   #. User changes an editor field (no explicit save gesture required)
   #. Immediate save: ``status``, ``priority``, ``dueDate``, and
      ``categories`` trigger ``save()`` on the DOM ``change`` event
   #. Debounced save (300 ms): ``subject`` and ``body`` call
      ``scheduleSave()`` on the DOM ``input`` event
   #. Webview posts ``{ command: 'save', changes }`` message
   #. ``TaskEditorProvider.resolveCustomEditor()`` message handler calls
      ``taskService.modifyTask(id, changes)``
   #. Provider executes COM call → ``cache.invalidate()`` + background
      ``cache.refresh()`` (fire-and-forget)
   #. ``"Saved."`` feedback shown in the status div for 2 seconds; tree
      refreshes when background refresh completes

   **Design notes:**

   * ``completedDate`` is never passed as a writable field in ``changes``
   * If ``body`` was not already loaded, the editor loads it on open via a
     separate ``getTasks()`` call with ``includeBody: true`` scoped to the
     task id (provider-level optimization)


.. spec:: jarvis_pim_task Tool
   :id: SPEC_PIM_TASKTOOL
   :status: implemented
   :links: REQ_PIM_TASKTOOL; SPEC_PIM_TASKSERVICE; SPEC_ENG_REGISTER_TOOL; SPEC_MOD_MCP_PKG

   **Description:**
   Register ``jarvis_pim_task`` once through ``api.registerTool()`` in
   ``packages/pim/src/extension.ts``. The MCP extension reaches it through the engine's
   tool registry and the manifest ``inputSchema`` (``SPEC_MOD_MCP_PKG``); there is no
   second handler.

   **Input schema:**

   .. code-block:: typescript

      {
        action:       "get" | "set" | "modify" | "delete",
        // get filters
        category?:    string,
        status?:      string,
        dueBefore?:   string,   // ISO date
        includeBody?: boolean,  // default false
        // set / modify / delete fields
        id?:          string,   // required for modify/delete
        subject?:     string,
        body?:        string,
        dueDate?:     string,
        priority?:    string,
        isComplete?:  boolean,
        categories?:  string[],
        provider?:    string,   // optional; broadcast if omitted
      }

   **Handler logic:**

   * Guard: if ``!taskService || !taskService.hasProviders()`` → return
     provider-agnostic informational error
     ``"No task providers registered. Install and enable a Jarvis PIM provider extension."``
   * Manifest ``modelDescription`` and ``inputSchema`` descriptions are
     provider-agnostic (keep the ``jarvis_pim:`` prefix per ``REQ_ENG_TOOLREF``,
     with no Outlook-specific wording)
   * ``get``: ``taskService.getTasks(filter)``; when ``includeBody`` is false,
     strip ``body`` field from results
   * ``set``: ``taskService.setTask(input, provider)``
   * ``modify``: reject if ``completedDate`` present in input; call
     ``taskService.modifyTask(id, changes, provider)``
   * ``delete``: ``taskService.deleteTask(id, provider)``


.. spec:: Actor Mail Indicators
   :id: SPEC_ACTOR_MAIL
   :status: implemented
   :links: REQ_ACTOR_MAIL; REQ_PIM_MAILPROVIDER; REQ_ENG_ACTORINDICATOR; SPEC_ENG_ACTORINDICATOR; SPEC_ENG_ACTORLIST; SPEC_ACTOR_SCANNER; SPEC_ACTOR_TREE; SPEC_PIM_API; SPEC_PIM_IMAILPROVIDER; SPEC_MOD_PIM_PKG

   **Description:**
   PIM shows the mail state of an Actor as one indicator on its node.
   ``ActorMailStatus`` (``packages/pim/src/ActorMailStatus.ts``) is completely
   provider-agnostic: it holds zero or more registered ``IMailProvider``
   instances (registered/disposed via ``JarvisPimApi.registerMailProvider``) and
   the indicators PIM has set, and nothing else. It contains no Outlook code
   and reads no ``jarvis.outlook.*`` settings. Concrete mail providers (such as
   ``OutlookActorMail`` in ``SPEC_OLK_ACTORMAIL``) live in separate provider
   extensions. The core reads no mail (``SPEC_ENG_ACTORINDICATOR``); PIM uses
   only ``listActors``, ``onDidScanActors`` and ``indicateActor`` of the core
   API.

   .. code-block:: typescript

      // packages/pim/src/ActorMailStatus.ts
      export class ActorMailStatus implements vscode.Disposable {
          constructor(api: JarvisCoreApi, log: Log);
          addProvider(provider: IMailProvider): void;     // adds provider and calls requestRead()
          removeProvider(provider: IMailProvider): boolean; // removes exact instance and calls requestRead()
          hasProviders(): boolean;
          requestRead(): void;
          dispose(): void;       // disposes every indicator and the onDidScanActors subscription
      }

   **State:** a map from ``JarvisActor.id`` to ``{ kind: 'flag' | 'mail', indicator: Disposable }``
   plus the registered ``IMailProvider[]`` list. Nothing else is kept: no unread
   counts, folder names, folder ids or mail items (``REQ_ACTOR_MAIL`` AC-5).

   **Trigger:** one read whenever a mail provider is added or removed via
   ``JarvisPimApi.registerMailProvider`` (and its returned ``Disposable``), and
   one read after every ``api.onDidScanActors`` (``SPEC_ACTOR_SCANNER``,
   whatever started the rescan). There is no timer and no mail-client event
   subscription. If the core API lacks ``indicateActor`` or ``onDidScanActors``,
   the constructor writes one ``log.warn`` line and the instance does nothing
   (``REQ_ACTOR_MAIL`` AC-15).

   **Read** (one at a time; a trigger during a run marks one re-read as pending, which runs once
   after the running read ends; triggers during the same run share it):

   1. If ``_providers.length === 0``, no provider is called and the desired state
      is empty (step 5; ``REQ_ACTOR_MAIL`` AC-11).
   2. Take ``listActors()`` and keep the names that occur exactly once; these are the candidate
      names (``REQ_ACTOR_MAIL`` AC-3). When there are none, no provider is called and the desired
      state is empty.
   3. Query each registered ``IMailProvider`` sequentially via
      ``await provider.readActorMail(candidateNames)``. Catch errors per
      provider with one ``log.warn`` line and show nothing to the user so one
      failing provider does not block others (``REQ_PIM_MAILPROVIDER`` AC-4,
      ``REQ_ACTOR_MAIL`` AC-10).
   4. Merge results per Actor name across all providers: if any provider reports
      ``flagged: true`` for a candidate name, desired kind is ``flag``; else if
      any provider reports ``unread > 0``, desired kind is ``mail``; else none.
      Track whether any provider returned an entry with ``checked: false``.
   5. Reconcile. Per Actor: keep the held indicator when its kind equals the
      desired kind; otherwise dispose it and, when a kind is desired, create one
      with ``api.indicateActor(id, icon, priority)`` (``new ThemeIcon('flag')``
      with priority ``2``, or ``new ThemeIcon('mail')`` with priority ``1``).
      Dispose the indicators of Actors with no desired kind. An unchanged read
      therefore sets and disposes nothing, and the tree is not refreshed
      (``REQ_ACTOR_MAIL`` AC-5). When the read had entries with
      ``checked: false``, write one ``log.warn`` line for the read.

   **Acceptance Criteria:**

   * AC-1: For an Actor whose name is unique in ``listActors()`` and matches an
     entry returned by a registered ``IMailProvider``, ``ActorMailStatus`` holds
     one indicator: ``flag`` when any provider reports ``flagged: true``,
     otherwise ``mail`` when any provider reports ``unread > 0``, otherwise none.
   * AC-2: A read starts when a mail provider is registered or disposed, and
     after every ``onDidScanActors``, changed or not; after no other trigger.
   * AC-3: While zero ``IMailProvider`` instances are registered, no provider is
     called and no indicator is held.
   * AC-4: A provider failure leaves that provider contributing no indicator,
     writes one ``log.warn`` line, shows no message to the user, and does not
     block other registered providers (``REQ_ACTOR_MAIL`` AC-10,
     ``REQ_PIM_MAILPROVIDER`` AC-4).
   * AC-5: ``indicateActor`` is called only when an Actor's kind changes from
     none or the other kind, and the indicator is disposed when the kind ends;
     at most one indicator exists per Actor (``REQ_ACTOR_MAIL`` AC-16).
   * AC-6: A flag lookup that is skipped or fails (``checked: false``) does not
     remove the unread result: the Actor shows ``mail`` when it has unread mail,
     and the read writes one ``log.warn`` line (``REQ_ACTOR_MAIL`` AC-17).
   * AC-7: ``dispose()`` disposes every held indicator and the
     ``onDidScanActors`` subscription; it starts no read.
   * AC-8: PIM calls ``listActors``, ``onDidScanActors`` and ``indicateActor``
     of the core for this feature and no other engine registration
     (``SPEC_MOD_PIM_PKG`` AC-2).
   * AC-9: ``packages/pim/package.json`` declares ``onStartupFinished`` in
     ``activationEvents`` (``REQ_ACTOR_MAIL`` AC-19).
   * AC-10: ``ActorMailStatus`` passes priority ``2`` for ``flag`` and priority
     ``1`` for ``mail`` when calling ``api.indicateActor`` (``REQ_ACTOR_MAIL``
     AC-20).
   * AC-11: ``ActorMailStatus`` contains no Outlook imports and reads no
     ``jarvis.outlook.*`` configuration.
