Modular Delivery Design Specifications
======================================

.. spec:: Monorepo Layout & Shared Build
  :id: SPEC_MOD_MONOREPO
  :status: implemented
  :details: REQ_MOD_CORE; REQ_MOD_ADDONS; REQ_MOD_READINESS

   **Description:**
   The repository is an npm-workspaces monorepo producing the seven extension
   packages listed below plus shared internals (``message-flow-diagram`` CR added
   ``packages/flow``; ``retire-jarvis-syspilot`` CR removed
   ``packages/syspilot``; the legacy ``enthali.jarvis`` shim package is removed).
   Internal module seams created before the physical split match the future
   package boundaries, so no throwaway structure is needed.

   **Target layout:**

   .. code-block:: text

      packages/
        core/             -> enthali.jarvis-core            (engine + session app + shared runtime; marketplace)
        pim/              -> enthali.jarvis-pim             (provider-agnostic PIM orchestration + JarvisPimApi)
        pim-outlook-com/  -> enthali.jarvis-pim-outlook-com (classic Outlook COM provider for JarvisPimApi)
        recorder/         -> enthali.jarvis-recorder
        mcp/              -> enthali.jarvis-mcp
        flow/             -> enthali.jarvis-flow
        kanban/           -> enthali.jarvis-kanban

   **Acceptance Criteria:**

   * AC-1: ``npm run build`` builds all packages in one invocation.
   * AC-2: Module boundaries (``engine`` / ``apps`` / ``shared``) align with the
     eventual package boundaries.
   * AC-3: Versioning is lockstep across the packages (the concrete version is
     assigned by the Release Manager, not this change).


.. spec:: Core Package
   :id: SPEC_MOD_CORE_PKG
   :status: implemented
   :details: REQ_MOD_CORE; REQ_MOD_NOMIGRATION; REQ_MOD_ZEROTRACE
   :links: SPEC_REL_PKGCONTRACT

   **Description:**
   ``packages/core`` builds the ``enthali.jarvis-core`` extension — the primary
   marketplace identity. Its ``package.json`` contributes only core surfaces
   (sessions view, messaging, reminders, heartbeat, core settings, core commands,
   core tools) and exports ``JarvisCoreApi``.

   Add-ons obtain the engine API via:
   ``vscode.extensions.getExtension('enthali.jarvis-core')!.exports``

   **Acceptance Criteria:**

   * AC-1: The marketplace published id is ``enthali.jarvis-core``.
   * AC-2: ``contributes`` in the core manifest contains no PIM or recorder
     views, settings, commands, or tools.
   * AC-3: Settings keep their existing ``jarvis.*`` keys.
   * AC-4: ``activate()`` returns ``JarvisCoreApi`` (per ``SPEC_ENG_API``).
   * AC-5: No legacy ``enthali.jarvis`` shim package exists in the repository;
     ``enthali.jarvis-core`` is the sole Core extension package (supported
     add-on packages remain governed by ``SPEC_MOD_MONOREPO``).
   * AC-6 (``module-skill-provisioning`` CR): ``JarvisCoreApi`` exposes
     ``provisionModuleAssets`` so any add-on can self-install its bundled Copilot
     assets — see ``SPEC_MOD_SKILL_PROVISION``.


.. spec:: PIM Package
   :id: SPEC_MOD_PIM_PKG
   :status: implemented
   :details: REQ_MOD_ADDONS; REQ_MOD_ZEROTRACE; REQ_ENG_TOOLNS; REQ_PIM_API
   :links: SPEC_REL_PKGCONTRACT; SPEC_ENG_API; SPEC_PIM_API; SPEC_ACTOR_MAIL; SPEC_ENG_ACTORINDICATOR; SPEC_PIM_MAILTOOL; SPEC_PIM_MAILSKILL

   **Description:**
   ``packages/pim`` builds ``enthali.jarvis-pim`` with
   ``extensionDependencies: ["enthali.jarvis-core"]``. On activation it checks
   ``api.version === 2``, registers the PIM tools (``jarvis_pim_*``), the
   Categories view (gated on ``jarvis.pim.hasCategoryProviders``), and the task
   editor and the read-only Calendar view (``jarvis.openCalendar``,
   ``SPEC_PIM_CALENDARVIEW``), starts ``ActorMailStatus`` (``SPEC_ACTOR_MAIL``), provisions its
   bundled skill ``jarvis-pim-mail`` (``SPEC_PIM_MAILSKILL``), and returns
   ``JarvisPimApi`` (v2, ``SPEC_PIM_API``) so separate provider extensions can
   register one provider offering mail, task, and category facets. It provisions the
   default Actor (``SPEC_PIM_DEFAULTACTOR``) and delivers provider sync findings to it
   (``SPEC_PIM_SYNCFINDINGS``). It contains zero Outlook COM
   code and zero ``jarvis.outlook.*`` settings, and contributes one configuration
   group, "Jarvis PIM", with ``jarvis.pim.defaultActor``,
   ``jarvis.pim.calendar.visible``,
   ``jarvis.pim.tasks.autoSaveDelaySeconds``,
   ``jarvis.pim.tasks.visible``,
   ``jarvis.pim.mail.quickSendUnreadText``,
   ``jarvis.pim.mail.quickSendFlaggedText``,
   ``jarvis.pim.tasks.quickSendUrgentText``, and
   ``jarvis.pim.tasks.quickSendSoonText``. It registers no entity
   kind and no tree decorator.

   **Acceptance Criteria:**

   * AC-1: Manifest declares ``extensionDependencies: ["enthali.jarvis-core"]``.
   * AC-2: PIM registers its tools via ``registerTool`` and uses no other
     engine registration (the Calendar view uses none), except that the Actor mail indicators use ``listActors``,
     ``onDidScanActors`` and ``indicateActor`` (``SPEC_ACTOR_MAIL``).
   * AC-3: ``activate()`` exports ``JarvisPimApi`` (``version: 2``); ``packages/pim``
     contains zero Outlook COM code, zero ``jarvis.outlook.*`` settings, and
     zero ``jarvis.projects.*`` / ``jarvis.events.*`` settings.
   * AC-4: When PIM is not installed, none of its contributions exist (per
     ``REQ_MOD_ZEROTRACE``).


.. spec:: PIM Outlook COM Provider Package
   :id: SPEC_MOD_PIM_OLK_PKG
   :status: implemented
   :details: REQ_MOD_ADDONS; REQ_MOD_ZEROTRACE; REQ_OLK_ENABLE; REQ_PIM_API
   :links: SPEC_REL_PKGCONTRACT; SPEC_PIM_API; SPEC_OLK_SETTINGS; SPEC_OLK_ACTORMAIL; SPEC_OLK_MAILREAD

   **Description:**
   ``packages/pim-outlook-com`` builds ``enthali.jarvis-pim-outlook-com`` with
   ``extensionDependencies: ["enthali.jarvis-pim"]`` and
   ``activationEvents: ["onStartupFinished"]``. It owns the classic Outlook COM
   provider (one ``outlook`` provider registration with the facets
   ``OutlookCategoryProvider``, ``OutlookTaskProvider`` and ``OutlookMailFacet``)
   and contributes two configuration groups under its
   ``"Jarvis PIM Outlook COM"`` extension entry: ``"Connection"``
   (``jarvis.outlook.enabled``) and ``"Features"``
   (``jarvis.outlook.categories.enabled``, ``jarvis.outlook.tasks.enabled``).
   It contributes no views, commands, tools, or custom editors; on activation
   it verifies ``JarvisPimApi.version === 2`` and dynamically registers/disposes
   its provider in response to ``jarvis.outlook.*`` configuration changes and
   deactivation.

   **Acceptance Criteria:**

   * AC-1: Manifest declares ``extensionDependencies: ["enthali.jarvis-pim"]``
     and ``activationEvents: ["onStartupFinished"]``.
   * AC-2: Manifest contributes only the ``"Connection"``
     (``jarvis.outlook.enabled``) and ``"Features"``
     (``jarvis.outlook.categories.enabled``, ``jarvis.outlook.tasks.enabled``)
     configuration groups under its ``"Jarvis PIM Outlook COM"`` extension
     entry, and zero views, commands, tools, or custom editors.
   * AC-3: Activation checks ``pimApi?.version === 2`` and logs an error
     without throwing if unavailable or incompatible.
   * AC-4: Follows ``SPEC_REL_PKGCONTRACT`` (``build.js``, ``icon``,
     ``README.md`` marked ``ALPHA``, ``LICENSE``, ``.vscodeignore``) and
     ``SPEC_MOD_ADDON_ONBOARDING``.
   * AC-5: When ``enthali.jarvis-pim-outlook-com`` is not installed, zero
     Outlook settings or COM calls exist (per ``REQ_MOD_ZEROTRACE``).


.. spec:: Recorder Package
   :id: SPEC_MOD_REC_PKG
   :status: implemented
   :details: REQ_MOD_ADDONS; REQ_MOD_ZEROTRACE; REQ_ENG_TOOLNS
   :links: SPEC_REL_PKGCONTRACT

   **Description:**
   ``packages/recorder`` builds ``enthali.jarvis-recorder`` with
   ``extensionDependencies: ["enthali.jarvis-core"]``. It contributes the recording
   commands and the setting and the on-device speech recognition pipeline
   (``SPEC_REC_*``). It depends on no other add-on; it uses the core only through
   ``JarvisCoreApi`` and the ``jarvisActor`` context value of the ACTORS tree.

   **Acceptance Criteria:**

   * AC-1: Manifest declares ``extensionDependencies: ["enthali.jarvis-core"]``.
   * AC-2: The recorder registers no language model tools. Should it contribute
     tools later, they use the ``jarvis_rec_`` infix (``REQ_ENG_TOOLNS``).
   * AC-3: Recording functions with core alone (no PIM dependency).
   * AC-4: When the recorder is not installed, none of its contributions exist.
   * AC-5: What the speech recognition needs is not part of the VSIX; it is fetched at the
     first start (``SPEC_REC_COMPONENTS``).
   * AC-6: The package holds only what the recorder needs now: the entry point, the engine
     worker, the capture helper, the components manifest, the manifest, readme and licence
     files and the icon. Output of removed sources does not ship: the output folder is cleaned before a
     build, and the file list given by the packaging tool is checked against this AC before a
     release. Inclusion in the package does not depend on whether Git tracks a file.


.. spec:: Flow Package
  :id: SPEC_MOD_FLOW_PKG
  :status: implemented
  :details: REQ_FLOW_PACKAGE; REQ_MOD_ADDONS; REQ_MOD_ZEROTRACE
  :links: SPEC_REL_PKGCONTRACT; SPEC_ENG_API

   **Description:**
   ``packages/flow`` builds ``enthali.jarvis-flow`` with
   ``extensionDependencies: ["enthali.jarvis-core"]``. Its title-bar button
   on the core's existing ``jarvisMessages`` tree view and its
   ``jarvis.openMessageFlow``/``jarvis.openMessageLog`` commands are static
   ``package.json`` manifest contributions (via a ``menus`` contribution
   keyed to that view id, not by modifying the core's manifest) — VS Code
   shows them whenever the extension is installed and its ``when`` clauses
   are met, independent of whether ``activate()`` ran successfully. On
   activation, the package checks ``api.version === 2`` and only then
   registers the two command handlers and the Webview Panel they open; a
   mismatch is logged and skips only that registration, not the manifest
   contribution (``SPEC_ENG_API`` AC-2). It reads the message audit log
   directly from the workspace — it registers no new engine tools and does
   not require PIM or the recorder.

   **Acceptance Criteria:**

   * AC-1: Manifest declares ``extensionDependencies: ["enthali.jarvis-core"]``.
   * AC-2: The ``jarvis.openMessageFlow`` command and its title-bar button
     are contributed entirely from this package's ``package.json``; their
     presence does not depend on activation succeeding or on the version
     guard (AC-5).
   * AC-3: Functions with core alone (no PIM/recorder dependency).
   * AC-4: When not installed, none of its contributions exist (per
     ``REQ_MOD_ZEROTRACE`` AC-6).
   * AC-5: Activation checks ``api.version === 2`` and logs an error instead
     of registering ``jarvis.openMessageFlow``/``jarvis.openMessageLog`` when
     it does not match (``SPEC_ENG_API`` AC-2); it does not call any of the
     removed API members (``listJarvisSessions``, entity-kind registration,
     tree/decorator access — ``SPEC_ENG_API`` AC-4).
   * AC-6: A version mismatch therefore still shows the title-bar button
     (AC-2); invoking it fails with VS Code's own "command not found" error
     because AC-5 skipped registration. No add-on in this workspace ties a
     manifest contribution's visibility to a runtime version check (PIM,
     Kanban, Recorder use only config/context ``when`` clauses); Flow does
     not introduce that mechanism either.
   * AC-7: Manifest declares ``"capabilities": { "agentsWindow": { "supported": true } }``
     and ``activationEvents`` includes ``onView:jarvisMessages``,
     ``onCommand:jarvis.openMessageFlow``,
     ``onCommand:jarvis.openMessageLog``,
     ``onWebviewPanel:jarvisMessageFlow``, and
     ``onWebviewPanel:jarvisMessageLog`` (``REQ_FLOW_PACKAGE`` AC-5), so both
     commands activate, run, and restore serialized panels in the VS Code
     Agents Window and in classic editor windows without requiring
     ``jarvisMessages`` to open first.


.. spec:: Extension Readiness Disclosures
  :id: SPEC_MOD_READINESS
  :status: implemented
  :details: REQ_MOD_READINESS
  :links: SPEC_MOD_SUITE; SPEC_REL_MKTPUBLISH

   **Description:**
    User-facing readiness claims are consistent across the root README, affected extension pages, and Marketplace descriptions. The exact warning and capability boundary are governed by ``REQ_MOD_READINESS``. Complete Suite retirement is specified by ``SPEC_MOD_SUITE``.

   **Acceptance Criteria:**

   * AC-1: PIM and PIM Outlook COM (``enthali.jarvis-pim-outlook-com``) are
     prominently marked ``ALPHA``; their materials do not imply that
     Jarvis PIM provides email triage or includes the external email-triage
     skill in a PIM release.
   * AC-2: The Syspilot package is removed from the repository, and future
     release workflows neither package it nor upload or publish a Syspilot
     VSIX. The User unpublishes the Marketplace listing in a later Release
     Contract; the existing extension ID and statistics remain. Existing
     installations and historical GitHub release assets are not removed by
     this change.
   * AC-3: The root README communicates the PIM warning and the PIM limitation;
     the PIM extension page and Marketplace description carry the warning.
   * AC-4: The Suite package is removed from the repository, and future release
     workflows neither package it nor upload or publish a Suite VSIX. The User
     unpublishes the Marketplace listing; the existing extension ID and
     statistics remain. Existing installations and historical GitHub release
     assets are not removed by this change. Permanent extension ID removal and
     deletion of historical GitHub assets remain open User decisions.


.. spec:: Suite Extension Pack Retirement
  :id: SPEC_MOD_SUITE
  :status: approved
  :details: REQ_MOD_ADDONS; REQ_MOD_READINESS

   **Description:**
   The deprecated ``enthali.jarvis-suite`` extension pack is removed from the
   supported product and repository. Users install supported components
   individually. Historical release notes remain historical records.

   **Acceptance Criteria:**

   * AC-1: ``packages/suite/`` is absent from the resulting repository and
     ``SPEC_MOD_MONOREPO`` target layout.
   * AC-2: No future release workflow packages a Suite VSIX, uploads it as a
     GitHub Release asset, or publishes it to the Marketplace.
   * AC-3: The User unpublishes the Marketplace listing; the extension ID and
     statistics remain, and existing installations are not removed.
   * AC-4: Previously published GitHub assets are not deleted and the
     Marketplace extension ID is not permanently removed without a separate
     explicit User decision.


.. spec:: MCP Package
   :id: SPEC_MOD_MCP_PKG
   :status: approved
   :details: REQ_MOD_ADDONS; REQ_MOD_ZEROTRACE; REQ_ENG_TOOLREGISTRY
   :links: SPEC_REL_PKGCONTRACT

   **Description:**
   ``packages/mcp`` builds ``enthali.jarvis-mcp`` with
   ``extensionDependencies: ["enthali.jarvis-core"]``. On activation it obtains the
   engine, enumerates registered tools via ``getRegisteredTools()``, and serves
   them over the MCP protocol on ``127.0.0.1`` using
   ``@modelcontextprotocol/sdk``. It registers NO ``jarvis_`` tools of its own
   — it is a transport layer re-exposing others' tools.

   **Behaviour:**

   * On activation, reads ``jarvis.mcp.enabled`` (default ``false``) and
     ``jarvis.mcpPort`` (default ``31415``) from workspace configuration.
   * If ``jarvis.mcp.enabled`` is ``false``, the extension activates silently
     and does nothing (no port binding, no status bar).
   * If enabled, calls ``api.getRegisteredTools()`` to discover all tools,
     translates each ``ToolDescriptor`` into an MCP tool definition, and
     starts the MCP HTTP server.
   * MCP tool invocations are delegated to ``api.invokeTool(name, options,
     token)``.
   * Listens for tool registry changes: periodically (or on an event if the
     engine provides one in a future version) re-enumerates tools so
     dynamically registered/disposed tools are reflected on the MCP surface.
   * On deactivation, gracefully shuts down the HTTP server.
   * Owns the ``jarvis.mcp.enabled`` and ``jarvis.mcpPort`` settings
     contributions in its own ``package.json`` (moved from core's manifest).
   * Shows a status bar item ``Jarvis MCP: <port>`` when running.
   * The ``@modelcontextprotocol/sdk`` and ``zod`` dependencies move from core's
     ``package.json`` to MCP's ``package.json``.

   **Acceptance Criteria:**

   * AC-1: Manifest declares ``extensionDependencies: ["enthali.jarvis-core"]``.
   * AC-2: When the MCP extension is not installed, no MCP surface exists
     anywhere (per ``REQ_MOD_ZEROTRACE``): no ``jarvis.mcp.*`` settings, no
     status bar item, no port binding.
   * AC-3: When installed and enabled, all tools from all installed extensions
     are exposed over MCP (verified by ``tools/list`` MCP call returning every
     tool from ``getRegisteredTools()``).
   * AC-4: MCP tool invocations produce the same results as language-model tool
     invocations (same handler, same output).
   * AC-5: The MCP extension registers zero ``jarvis_*`` tools via
     ``registerTool`` — it is purely a consumer of the registry.


.. spec:: Add-on Onboarding Checklist
   :id: SPEC_MOD_ADDON_ONBOARDING
   :status: implemented
   :details: REQ_MOD_ADDONS

   **Description:**
   When a new add-on package is introduced under ``packages/<name>``, all of
   the following registration points SHALL be verified before the design phase
   is closed. This checklist exists because previous releases shipped with
   incomplete add-on wiring (e.g. ``jarvis-flow`` was once missing from the
   self-update VSIX mapping).

   **Checklist items:**

   1. **Release CI** (``SPEC_REL_RELEASEACTION``, ``SPEC_REL_MKTPUBLISH``):
      ``.github/workflows/release.yml`` has a ``vsce package`` step for the
      add-on, lists its VSIX in the GitHub Release ``files`` and has a
      Marketplace ``vsce publish`` step.
   2. **Self-update VSIX mapping — requirement** (``REQ_REL_UPDATEINSTALL``):
      The add-on's extension ID → VSIX filename row is present in the
      mapping table.
   3. **Self-update VSIX mapping — design** (``SPEC_REL_UPDATENOTIFY``):
      The add-on's extension ID → VSIX filename row is present in the
      design-level mapping table.
   4. **Self-update code** (``packages/core/src/engine/core/updateCheck.ts``):
      The ``idToVsix`` map includes the add-on's extension ID.
   5. **Add-on registry requirement** (``REQ_MOD_ADDONS``): An AC is
      added for the add-on, following the established pattern (one AC per
      add-on declaring ``extensionDependencies``).
   6. **Monorepo layout** (``SPEC_MOD_MONOREPO``): The package appears in
      the "Target layout" code block.

   **Process integration:**

   * ``REQ_MOD_ADDONS`` links to this spec, so any Contract that touches
     ``REQ_MOD_ADDONS`` (which every add-on Contract must) surfaces the
     checklist.
   * Whoever specifies a new ``packages/<name>`` add-on extension reads this
     spec and verifies every checklist item before the specification is
     approved.

   **Acceptance Criteria:**

   * AC-1: Every item in the checklist above is satisfied for all
     currently shipped add-ons (pim, recorder, mcp, flow, kanban).
   * AC-2: The checklist is referenced from ``REQ_MOD_ADDONS`` via
     ``:links:`` so it is discoverable in the traceability graph.


.. spec:: Module Asset Provisioning Helper
   :id: SPEC_MOD_SKILL_PROVISION
   :status: implemented
   :details: REQ_MOD_SKILL_PROVISION; REQ_MOD_SKILL_OPTOUT
   :links: SPEC_ENG_API

   **Description:**
   ``packages/core/src/engine/core/assetProvisioning.ts`` implements
   ``provisionModuleAssets``, exposed on ``JarvisCoreApi`` (``SPEC_ENG_API``
   AC-9). A module calls it fire-and-forget from ``activate()`` with its own
   ``ExtensionContext`` and a namespace; the helper copies the module's
   VSIX-bundled Copilot assets into the workspace, removes the module's own
   stale assets, and records what it wrote.

   The helper is reached only through ``JarvisCoreApi`` — add-ons ship as
   separate VSIXs and cannot import core's compiled code directly.

   **Bundling contract:**

   Assets live under ``packages/<name>/assets/`` — **not** under the package's
   ``.github/``, which every add-on ``.vscodeignore`` excludes:

   .. code-block:: text

      packages/<name>/
        assets/
          skills/
            <namespace>-<slug>/          -> .github/skills/<namespace>-<slug>/
              SKILL.md                      (legacy <namespace>.<slug>/ also accepted)
              scripts/...                 (subfolders copied recursively, tracked per file)
          instructions/
            <namespace>.<slug>.instructions.md
                                          -> .github/instructions/<same name>

   The module's ``.vscodeignore`` SHALL NOT exclude ``assets/**``. The module
   resolves source paths via ``context.asAbsolutePath('assets/skills')``.

   **Config type:**

   .. code-block:: typescript

      export interface ModuleAssetConfig {
          /** Required name prefix for every asset this module provisions,
           *  e.g. 'jarvis-kanban'. Also scopes the workspaceState key. */
          namespace: string;
          /** Absolute path to the bundled skills folder. Omit if none. */
          skillsSourceDir?: string;
          /** Absolute path to the bundled instructions folder. Omit if none. */
          instructionsSourceDir?: string;
          /** Optional instruction filenames to omit from provisioning (excluded
           *  entries are removed by orphan cleanup if previously provisioned). */
          excludeInstructions?: string[];
          /** Optional skill folder names to omit from provisioning (excluded
           *  entries are removed by orphan cleanup if previously provisioned). */
          excludeSkills?: string[];
          /** Optional asset names (instruction filenames or skill folder names)
           *  directly toggled by the user in this invocation; when an existing
           *  unowned file blocks provisioning or removal of a listed asset,
           *  emit a single visible warning naming the untouched path(s).
           *  Stripped before storing in JarvisEngine._provisioned. */
          notifyUnownedAssets?: readonly string[];
          /** Default true. False de-provisions — see SPEC_MOD_SKILL_MANIFEST. */
          enabled?: boolean;
      }

   **Call site (module side):**

   .. code-block:: typescript

      // in the module's activate()
      void api.provisionModuleAssets(context, {
          namespace: 'jarvis-kanban',
          skillsSourceDir: context.asAbsolutePath('assets/skills'),
          instructionsSourceDir: context.asAbsolutePath('assets/instructions'),
          // enabled omitted -> assets are functionally required, no user opt-out
      });

   **Algorithm (per target folder ``targetDir``, defaulting to workspace root):**

   1. Resolve the target folder: ``targetDir ?? getWorkspaceRoot()``
      (``REQ_CFG_PATHSINGLESOURCE``). If undefined, log a warning and return.
      When ``targetDir`` is a worktree folder (not the workspace root) and is
      not an existing directory on disk, skip without creating the folder and
      return (consistent with ``SPEC_ACTOR_WORKTREE`` AC-5).
   2. Acquire a per-``(namespace, manifestKey)`` promise chain so concurrent
      calls for the same module and target folder run sequentially and never
      race on file copies or manifest updates.
   3. If ``enabled === false``, run the de-provision path
      (``SPEC_MOD_SKILL_MANIFEST``) for this target folder and return.
   4. **Enumerate and filter** the bundle: immediate subdirectories of
      ``skillsSourceDir`` (excluding any folder name listed in
      ``excludeSkills``) and immediate files of ``instructionsSourceDir``
      (excluding any filename listed in ``excludeInstructions``). Read the
      central override map ``jarvis.provisioning.assets`` via
      ``readAssetProvisioningOverrides()`` (extracting trimmed non-empty keys
      whose values have ``typeof v === 'boolean'``). For each candidate
      instruction filename or skill folder name, evaluate
      ``isAssetEnabled(name, config.namespace, overrides)``: if ``name`` is an
      own key in ``overrides``, use ``overrides[name]``; else if
      ``config.namespace`` is an own key in ``overrides``, use
      ``overrides[config.namespace]``; else ``true``. Omit every entry for
      which ``isAssetEnabled`` returns ``false`` so Step 7 orphan cleanup
      removes any previously manifest-owned files (and prunes empty skill
      directories) without touching unowned user files. A missing source
      directory yields an empty list — not an error.
   5. **Validate** each entry's name: skill folder names must start with
      ``<namespace>-`` (VS Code Agent Skills ``[a-z0-9-]+`` compliant) or
      legacy ``<namespace>.``; instruction filenames must start with
      ``<namespace>.``. On violation, log a warning naming the offending entry
      and exclude it — it is never written. This makes the manifest's namespace
      guarantee structural rather than conventional.
   6. **Write** each valid bundled file to ``targetDir/.github/skills/`` or
      ``targetDir/.github/instructions/``, creating parent directories as
      needed. Before writing a destination file, check ownership against the
      previous manifest (either an exact file-path match or a legacy parent
      directory entry). If the destination file already exists on disk and is
      **not** owned, log a warning, leave it untouched, and omit it from the
      new manifest (``REQ_MOD_SKILL_ORPHAN`` AC-3). Otherwise, write the file
      only if it is absent or its bytes differ from the bundled file, and
      record the file's target-relative POSIX path in the new manifest. Skill
      folders are traversed recursively and tracked file by file.
   7. **Clean up** orphans and **persist** the target-scoped manifest
      (``SPEC_MOD_SKILL_MANIFEST``).

   **Worktree provisioning triggers (``REQ_MOD_SKILL_PROVISION`` AC-7, AC-8):**

   ``JarvisEngine`` keeps a registry of every module that called
   ``provisionModuleAssets(ctx, config)`` (keyed by ``config.namespace``).
   Core's own ``jarvis-actor`` provisioning in ``extension.ts`` registers
   through ``engine.provisionModuleAssets`` the same way add-ons do, so Core
   and every add-on share one mechanism without changing ``JarvisCoreApi``
   (``version`` stays ``2``).

   * **Trigger 1 (activation + initial Actor discovery):** Calling
     ``engine.provisionModuleAssets(ctx, config)`` records ``(ctx, config)``
     and provisions the workspace root immediately. Once the initial
     ``actorScanner.rescan()`` completes (or immediately if it has already
     completed when an add-on activates), the engine collects the distinct
     existing worktree folders of ``actorScanner.actors`` via
     ``actorWorkingFolder(root, actor)`` (deduplicated by normalised path,
     case-insensitive on Windows) and provisions each target folder once per
     registered module.
   * **Trigger 2 (before Worktree Actor session creation):** Inside
     ``resolveActorForChat`` (``extension.ts``), after verifying that a
     worktree Actor's working folder exists on disk and before
     ``createSession`` runs, the extension awaits
     ``engine.provisionWorktree(workingFolder)``, which runs the per-target
     provisioning helper for every registered module against
     ``workingFolder``. Because every session-creation path (manual open via
     ``jarvis.openActorSession``, ``jarvis_createActorSession``, auto-delivery,
     and manual delivery) passes through ``resolveActorForChat``, assets are
     guaranteed ready before the session starts even when the worktree and its
     ``actor.yaml`` were created by hand after startup. Failures log a warning
     and never block session creation.

   * **Trigger 3 (live configuration change & collision feedback):**
     ``JarvisEngine`` exposes ``reprovisionAll(notifyUnownedAssets?: readonly string[]): Promise<void>``,
     which re-runs ``provisionModuleAssets`` for every registered
     ``(ctx, config)`` entry in ``this._provisioned`` against the workspace
     root and every discovered worktree folder
     (``this._discoveredWorktreeFolders()``). In
     ``packages/core/src/extension.ts``, a
     ``vscode.workspace.onDidChangeConfiguration`` listener tracks the previous
     ``jarvis.provisioning.assets`` snapshot, computes any changed exact asset
     keys on ``e.affectsConfiguration('jarvis.provisioning.assets')``, and
     calls ``void engine.reprovisionAll(changedKeys)``, so enabling or
     disabling any Core or add-on asset or namespace in the central map takes
     effect immediately without a window reload. In addition, each provisioning
     package listens for changes to its own
     ``jarvis.<namespace-tail>.autoProvision`` (runtime backwards
     compatibility) and ``jarvis.<namespace-tail>.provision.*`` settings,
     computes the toggled asset name(s) for ``notifyUnownedAssets``, and
     re-invokes ``provisionModuleAssets(context, config)`` with recomputed
     ``enabled``, ``excludeInstructions``, and ``excludeSkills``.
     ``JarvisEngine.provisionModuleAssets`` strips ``notifyUnownedAssets``
     before storing ``config`` in ``this._provisioned`` so background
     activation, worktree discovery, and ``provisionWorktree`` never re-fire
     notifications (preserving AC-6). When ``notifyUnownedAssets`` is non-empty,
     ``provisionTarget`` collects every target-relative POSIX path belonging to
     a listed asset that exists on disk without manifest ownership — whether
     skipped during write (enable) or left on disk because the asset was
     disabled/excluded (disable) — and emits one deduplicated
     ``vscode.window.showWarningMessage`` formatted as:
     ``Jarvis left these existing files untouched: <paths>. To use the versions bundled with Jarvis, move or rename these files, then enable the assets again.``
     (triggered strictly by manifest ownership, without implying a content
     comparison). ``JarvisCoreApi`` remains ``version: 2`` (additive optional
     ``excludeSkills`` and ``notifyUnownedAssets`` fields only; no breaking
     change for add-ons).

   **Failure handling:**
   Every filesystem operation is wrapped per-asset. A failure logs a warning
   naming the asset and processing continues with the next one; the function
   never throws to the caller and never raises a user-facing notification.
   A read-only or partially-locked workspace therefore degrades to "some assets
   missing" rather than a broken activation.

   **Encoding:**
   Files are copied as raw bytes — no text decoding, no EOL normalisation, no
   BOM insertion. Content comparison is a byte comparison. Any transformation
   here would make a file differ from its source on every activation and defeat
   idempotency.

   **Acceptance Criteria:**

   * AC-1: ``provisionModuleAssets`` is reachable on ``JarvisCoreApi`` and is
     the only published entry point for provisioning.
   * AC-2: With ``skillsSourceDir`` omitted, no skills are provisioned and no
     error occurs; likewise for ``instructionsSourceDir``.
   * AC-3: A skill folder whose name does not start with ``<namespace>-`` (or
     legacy ``<namespace>.``), or an instruction filename that does not start
     with ``<namespace>.``, is logged and skipped — never written, never
     recorded in the manifest.
   * AC-4: A second invocation with an unchanged bundle performs zero writes
     and zero removals.
   * AC-5: With no workspace folder open, the function logs a warning and
     returns without touching the filesystem.
   * AC-6: A filesystem failure on one asset does not prevent the remaining
     assets from being processed, and produces no user-facing notification.
   * AC-7: The module's ``.vscodeignore`` does not exclude ``assets/**``, so
     the assets are present in the packaged VSIX.
   * AC-8: At activation, after initial Actor discovery, each distinct existing
     worktree folder with at least one discovered Actor is provisioned once per
     registered module (Core and enabled add-ons); a missing worktree folder is
     skipped without creating it.
   * AC-9: Before creating a Worktree Actor session (manual open,
     ``jarvis_createActorSession``, auto-delivery, or manual delivery),
     ``engine.provisionWorktree(workingFolder)`` completes for every registered
     module, including for worktrees and ``actor.yaml`` files added after
     startup.
   * AC-10: Concurrent provisioning calls for the same ``(namespace, target)``
     are serialized so they cannot race on writes or manifest updates.
   * AC-11: ``jarvis.provisioning.assets`` overrides apply uniformly to Core
     and add-on modules in ``assetProvisioning.ts`` with exact precedence
     (``config.enabled === false`` > ``excludeInstructions`` /
     ``excludeSkills`` > exact asset name key > ``config.namespace`` key >
     default ``true``; non-boolean values ignored). Disabling an asset or
     namespace removes only manifest-owned copies (and prunes empty skill
     folders) while preserving unowned files; re-enabling restores them when
     no higher-precedence gate disables them.
   * AC-12: Changing ``jarvis.provisioning.assets`` invokes
     ``engine.reprovisionAll()`` via ``onDidChangeConfiguration``, and
     changing a module's ``jarvis.<namespace-tail>.autoProvision`` or
     ``jarvis.<namespace-tail>.provision.*`` setting re-invokes
     ``provisionModuleAssets`` with the updated config, updating the workspace
     root and all discovered worktrees without requiring a reload.
   * AC-13: ``ModuleAssetConfig.excludeSkills`` omits matching skill folder
     names with the same precedence as ``excludeInstructions``
     (``REQ_MOD_SKILL_OPTOUT`` AC-6 step 2), triggering manifest-owned orphan
     cleanup and empty skill-directory pruning while preserving unowned files.
   * AC-14: When a direct per-asset toggle (``jarvis.<ns>.provision.<slug>``
     or a per-asset key in ``jarvis.provisioning.assets``) leaves an existing
     unowned file (not in the manifest) untouched on either enable or disable,
     Jarvis displays one deduplicated ``vscode.window.showWarningMessage``:
     ``Jarvis left these existing files untouched: <paths>. To use the versions bundled with Jarvis, move or rename these files, then enable the assets again.``
     (naming the untouched relative path(s), triggered by manifest ownership
     without implying a content comparison); startup, worktree discovery, and
     unrelated asset toggles display no collision notification (AC-6
     preserved).


.. spec:: Actor Rule Set Provisioning
   :id: SPEC_MOD_ACTORRULES
   :status: implemented
   :details: REQ_MOD_ACTORRULES; REQ_MOD_ACTORRULES_MIGRATE
   :links: SPEC_MOD_SKILL_PROVISION; SPEC_MOD_CORE_PKG

   **Description:**
   ``packages/core`` becomes the first consumer of its own provisioning helper.
   No change to ``SPEC_MOD_SKILL_PROVISION`` or ``SPEC_MOD_SKILL_MANIFEST`` is
   required — this spec is a call site and a bundle layout.

   **Bundle layout:**

   .. code-block:: text

      packages/core/
        assets/
          instructions/
            jarvis-actor.kernel.instructions.md
            jarvis-actor.memory.instructions.md
            jarvis-actor.authoring.instructions.md
            jarvis-actor.resources.instructions.md
          skills/
            jarvis-actor-building-actor-skills/
              SKILL.md

   **Call site** (``packages/core/src/extension.ts``, in ``activate()``,
   mirroring ``packages/kanban/src/extension.ts``):

   .. code-block:: typescript

      const actorRules = vscode.workspace
          .getConfiguration('jarvis.actor')
          .get<boolean>('autoProvision', true);   // default true — REQ_MOD_ACTORRULES AC-3
      const resourcesEnabled = vscode.workspace
          .getConfiguration('jarvis')
          .get<boolean>('resources.enabled', true); // default true — REQ_CFG_TOGGLES AC-5
      void engine.provisionModuleAssets(context, {
          namespace: 'jarvis-actor',
          instructionsSourceDir: context.asAbsolutePath('assets/instructions'),
          skillsSourceDir: context.asAbsolutePath('assets/skills'),
          enabled: actorRules,
          excludeInstructions: resourcesEnabled ? [] : ['jarvis-actor.resources.instructions.md'],
      });

   Core calls the helper directly rather than through ``JarvisCoreApi`` — it
   *is* the module that exports it, so the cross-extension hop that add-ons need
   does not apply.

   **Why the namespace is ``jarvis-actor`` and not ``jarvis-core``:**
   The namespace names the *asset set*, not the shipping package. ``core`` is
   also heartbeat, messaging, and sessions; these rules govern actors only, and
   a workspace using Jarvis without actors has no use for them. Naming the set
   after the module would also mean a future non-actor core asset set could not
   be opted out independently, since ``REQ_MOD_SKILL_OPTOUT`` AC-4 derives one
   setting per namespace.

   **Why the two naming conventions are not in conflict:**
   Two rules apply at different levels and compose into one filename shape:

   .. list-table::
      :header-rows: 1

      * - Level
        - Rule
        - Purpose
      * - Product
        - ``.gitignore`` ``jarvis-*``
        - Marks a workspace file as Jarvis-generated, not user source
      * - Module
        - provisioning ``<namespace>.``
        - Records which asset set owns the file, for manifest and cleanup

   ``jarvis-<namespace-tail>.<topic>.instructions.md`` satisfies both:
   ``jarvis-kanban.yaml.instructions.md`` already does, and
   ``jarvis-actor.kernel.instructions.md`` now does. The pre-convention names
   (``jarvis-actor-kernel.instructions.md``) satisfy only the product rule —
   they predate the module rule, which is why they need renaming rather than the
   rule needing relaxing.

   **Settings contribution** (``packages/core/package.json``):
   ``jarvis.actor.autoProvision`` is omitted from ``contributes.configuration``
   so it does not compete with the five ``jarvis.actor.provision.*``
   checkboxes in the Settings UI (``SPEC_CFG_MANIFEST``), while still read at
   runtime (default ``true``) to honour any existing explicit ``false`` opt-out
   in ``settings.json`` (``REQ_MOD_ACTORRULES`` AC-3).

   **Acceptance Criteria:**

   * AC-1: With ``jarvis.actor.autoProvision`` unset (and no feature exclusion,
     unchecked ``jarvis.actor.provision.*`` checkbox, or
     ``jarvis.provisioning.assets`` override disabling an asset per
     ``REQ_MOD_SKILL_OPTOUT`` AC-6..AC-9), activation writes the four
     instruction files into ``.github/instructions/`` and
     ``jarvis-actor-building-actor-skills/SKILL.md`` into ``.github/skills/``;
     with ``jarvis.actor.autoProvision`` explicitly ``false``, activation writes
     nothing there regardless of ``jarvis.actor.provision.*`` or
     ``jarvis.provisioning.assets``.
   * AC-2: For every bundled instruction and skill permitted by
     ``jarvis.actor.autoProvision``, feature exclusions,
     ``jarvis.actor.provision.*``, and effective ``jarvis.provisioning.assets``
     settings, the provisioned file appears with content byte-identical to its
     bundled source.
   * AC-3: Setting it to ``false`` removes only the manifest-owned
     ``jarvis-actor`` instruction files and skill files (pruning empty skill
     directories) and leaves every other file or skill untouched — including
     ``mermaid.instructions.md``, any unowned pre-existing collision, and any
     user-created sibling inside a skill folder.
   * AC-4: A second activation with the setting unchanged writes nothing
     (idempotent, ``SPEC_MOD_SKILL_PROVISION`` AC-4).
   * AC-5: ``packages/core/.vscodeignore`` does not exclude ``assets/**``.
   * AC-6: The bundled instruction filenames each start with ``jarvis-actor.``
     and the bundled skill folder starts with ``jarvis-actor-`` (matching VS
     Code's ``[a-z0-9-]+`` skill-name rule), so none is skipped by the
     namespace check.
   * AC-7: ``jarvis-actor.kernel.instructions.md``,
     ``jarvis-actor.memory.instructions.md``, and
     ``jarvis-actor.authoring.instructions.md`` each begin with
     ``applyTo: "**"`` frontmatter, match the direct bullet style of
     ``jarvis-actor.resources.instructions.md`` with a combined size of
     ~3–5 KB (at most 5,000 bytes, including the concise two-level Actor-Skills
     and external-link / write-boundary rules in
     ``jarvis-actor.memory.instructions.md`` per ``SPEC_ACTOR_SKILLS`` and its
     outcome-learning and consolidation rules per ``SPEC_ACTOR_MEMORYLEARNING``),
     contain no Git commit or push rules in
     ``jarvis-actor.kernel.instructions.md`` or
     ``jarvis-actor.memory.instructions.md``, and satisfy
     ``REQ_MOD_ACTORRULES`` AC-9, ``REQ_ACTOR_SKILLS`` AC-6,
     ``REQ_COM_CAPABILITY`` AC-5, and ``SPEC_ACTOR_WHOAMI`` AC-10 (headings
     ``## 1. Local Memory``, ``## 2. Messaging``, ``## 3. Escalation``,
     ``## 4. Culture``; no identity section; no ``jarvis_whoAmI``).
   * AC-8: ``packages/core/package.json`` contributes the five boolean
     per-asset settings (default ``true``) under ``Actors``
     (``jarvis.actor.provision.kernel``, ``jarvis.actor.provision.memory``,
     ``jarvis.actor.provision.authoring``, ``jarvis.actor.provision.resources``,
     and ``jarvis.actor.provision.buildingActorSkills``) and omits
     ``jarvis.actor.autoProvision`` from ``contributes.configuration`` while
     continuing to honour an explicit ``"jarvis.actor.autoProvision": false``
     in ``settings.json`` at runtime; toggling any of them live re-invokes
     ``engine.provisionModuleAssets`` across the workspace root and all
     discovered worktrees without requiring a window reload.


.. spec:: Provisioning Manifest & Orphan Cleanup
   :id: SPEC_MOD_SKILL_MANIFEST
   :status: implemented
   :details: REQ_MOD_SKILL_ORPHAN; REQ_MOD_SKILL_OPTOUT

   **Description:**
   Cleanup is driven by a manifest of what the helper previously wrote — not by
   matching filenames against the namespace prefix. A prefix match would also
   match a file the user created by hand or copied from elsewhere, and deleting
   it would be indistinguishable, to the user, from Jarvis destroying their
   work. The manifest only ever names files the helper itself wrote, so the
   "never touch what we did not create" guarantee holds by construction rather
   than by exclusion rules.

   This is the point of departure from ``.github/agents/syspilot.installer.agent.md``,
   which uses prefix matching and consequently needs a hand-maintained exception
   list (``syspilot.*.tailoring.md``) to protect user files. That list has to grow
   every time a new user-owned file convention appears; a manifest needs no such
   list.

   **Storage:**

   .. code-block:: typescript

      // Workspace root target (unchanged, backwards-compatible):
      //   key:   `jarvis.provisioned.${namespace}`
      // Worktree target (targetDir !== root after path normalisation):
      //   key:   `jarvis.provisioned.${namespace}@${normalizedTargetKey}`
      //          (normalizedTargetKey: normalised absolute path, POSIX slashes,
      //           no trailing slash, lowercased on Windows)
      // scope: the CALLING module's ExtensionContext.workspaceState
      // value: target-relative POSIX file paths, e.g.
      [
        ".github/skills/jarvis-actor-building-actor-skills/SKILL.md",
        ".github/instructions/jarvis-actor.memory.instructions.md"
      ]

   ``workspaceState`` is per-extension and per-workspace, so one module can
   never read or clear another module's manifest, and provisioning state does
   not leak between workspaces. Scoping the key by target folder ensures that
   orphan cleanup or de-provisioning in one target folder never removes assets
   or alters the manifest of another target folder (``REQ_MOD_SKILL_ORPHAN``
   AC-5). Skill assets are recorded at **file granularity** (never as a whole
   folder path), so cleanup unlinks only manifest-owned files and prunes parent
   subdirectories strictly below ``.github/skills/`` only when empty — any
   user-created sibling file inside a skill folder survives intact.

   **Legacy directory manifest compatibility:**
   If a persisted manifest from an earlier release contains a directory path
   (e.g. ``.github/skills/jarvis-kanban.board``), the helper SHALL NEVER infer
   ownership of arbitrary files below that directory. Only files whose path
   matches a bundled file under that same directory are treated as demonstrably
   owned (migrated to file-level entries when ``enabled`` is true, or unlinked
   individually with empty-parent pruning when ``enabled`` is false, preserving
   any user-created siblings). If a legacy directory entry has no matching
   current bundle files (for example, a renamed or removed legacy skill), no
   unverified child file is deleted; the helper logs a warning and leaves the
   directory's unverified files untouched.

   **Unowned collision protection:**
   If a bundled file's destination already exists on disk and is not owned in
   the previous manifest (neither directly nor as a bundle-matched file under a
   legacy directory entry), the helper logs a warning, skips writing it, and
   does not add it to the new manifest.

   **Cleanup phase (``enabled`` true):**

   1. Read the previous manifest (empty array if absent) and resolve each entry
      inside its own per-entry try/catch (``statSync`` etc.). On a non-``ENOENT``
      metadata-read error, log a warning naming the path, retain the unresolved
      manifest entry for retry, and continue resolving all remaining entries.
   2. For each owned file entry not present in the new manifest, unlink it
      inside a per-file try/catch and prune any empty ancestor subdirectories
      strictly below ``.github/skills/``. A missing target (``ENOENT``) is not
      an error — the user may have deleted it, which is a legitimate outcome to
      converge on. On any other filesystem error (e.g. ``EACCES``), log a
      warning naming the path, retain that entry in the persisted manifest so
      ownership evidence is preserved for retry, and continue processing all
      remaining entries (``SPEC_MOD_SKILL_PROVISION`` AC-6).
   3. Write the persisted manifest (newly provisioned owned files plus any
      failed-to-inspect or failed-to-remove owned entries retained for retry).

   **De-provision path (``enabled`` false):**

   1. Resolve and unlink every owned file entry in the manifest inside a
      per-entry try/catch and prune any resulting empty ancestor subdirectories
      strictly below ``.github/skills/`` (leaving any unowned sibling files and
      their non-empty directories intact). On any non-``ENOENT`` filesystem
      error during inspection (``statSync``) or removal, log a warning naming
      the path, retain that entry in the persisted manifest, and continue
      processing all remaining entries.
   2. Persist the manifest as empty when all removals succeeded, or containing
      only the entries whose inspection or removal failed.
   3. Perform no writes to workspace assets.

   No "disabled" flag is persisted: the next invocation with ``enabled`` true
   sees an empty manifest and a full bundle, and provisions everything. Re-enable
   therefore needs no separate restore path.

   **Acceptance Criteria:**

   * AC-1: The manifest is stored in the calling module's ``workspaceState``
     under ``jarvis.provisioned.<namespace>`` at file granularity.
   * AC-2: A file present in the manifest but absent from the current bundle
     is removed from the workspace on the next invocation, and empty skill
     subdirectories are pruned.
   * AC-3: A file in ``.github/skills/`` or ``.github/instructions/`` that is
     absent from the manifest is never overwritten, claimed, or removed —
     including an unowned same-name collision or a user-created sibling inside
     a provisioned skill directory.
   * AC-4: After every invocation the manifest equals the set of files owned
     and provisioned from the current valid bundle (or the empty set when
     ``enabled`` is false), plus any previously owned entries whose inspection
     or removal failed with a non-``ENOENT`` filesystem error and are retained
     for retry.
   * AC-5: Removing an asset whose target file no longer exists succeeds
     silently and does not abort the remaining removals.
   * AC-6: With ``enabled: false``, every removable manifest entry is unlinked
     (with empty skill subdirectories pruned), no file is written, and the
     manifest is emptied (retaining only entries whose inspection or removal
     failed with a non-``ENOENT`` filesystem error for retry).
   * AC-7: Setting ``enabled`` back to ``true`` restores the full asset set on
     the next activation, with no manual step.
   * AC-8: Provisioning, orphan cleanup, or de-provisioning in one target
     folder uses only that target's manifest key and never removes or alters
     assets in the workspace root or in another worktree.


.. spec:: Deferred Jarvis Tool Lookup Wording
   :id: SPEC_MOD_TOOLSEARCH
   :status: implemented
   :details: REQ_MOD_TOOLSEARCH
   :links: SPEC_MOD_ACTORRULES; SPEC_PIM_MAILSKILL; SPEC_KAN_SKILLCONTENT

   **Description:**
   Three bundled assets carry the same rule in their own place; no code, setting
   or tool changes, and delivery stays ``SPEC_MOD_SKILL_PROVISION``.

   * ``packages/core/assets/instructions/jarvis-actor.kernel.instructions.md``:
     one bullet in ``## 2. Messaging``, since Actor messaging is the first
     ``jarvis_*`` tool use of every Actor: when a required ``jarvis_*`` tool is
     not currently loaded, run ``tool_search_tool`` for it before reporting it
     unavailable. The four headings stay; the bullet is about 150 bytes, which
     keeps the three instruction files within 5,000 bytes.
   * ``packages/pim/skills/jarvis-pim-mail/SKILL.md``: one sentence at the start
     of ``## Tool Reference``, naming the ``jarvis_pim_mail`` tool.
   * ``packages/kanban/assets/skills/jarvis-kanban.board/SKILL.md``: one sentence
     at the start of ``## Tools``, naming the Kanban tools listed there.

   The skills and the kernel repeat the rule on purpose: a skill can be read
   without the kernel's section, and each is provisioned independently
   (``REQ_MOD_SKILL_OPTOUT``). The two skill specifications keep their section
   lists; the sentence sits inside an existing section.

   **Acceptance Criteria:**

   * AC-1: The kernel file contains exactly one bullet naming ``tool_search_tool``
     and ``jarvis_*``, under ``## 2. Messaging``, and keeps its four numbered
     headings
   * AC-2: The ``jarvis-pim-mail`` skill and the ``jarvis-kanban.board`` skill each
     contain one sentence naming ``tool_search_tool``, ahead of their first tool
     usage detail
   * AC-3: In each of the three files the search instruction precedes any text
     telling the Actor to report a tool as unavailable
   * AC-4: The combined size of the kernel, memory and authoring instruction files
     is at most 5,000 bytes
