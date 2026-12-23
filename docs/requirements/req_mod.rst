Modular Delivery Requirements
=============================

.. req:: Core Extension Standalone
   :id: REQ_MOD_CORE
   :status: implemented
   :priority: required
   :implements: US_MOD_INSTALL

   **Description:**
   The core extension (id ``enthali.jarvis-core``) SHALL be installable and fully
   functional on its own, providing the kind-agnostic engine plus the core
   capabilities: sessions, messaging, reminders, and heartbeat. It SHALL NOT
   depend on the PIM or recorder add-ons.

   **Acceptance Criteria:**

   * AC-1: With only the core installed, sessions (tree, create, agent-bind),
     messaging (queue, delivery, notifications), reminders, and heartbeat
     function fully.
   * AC-2: The core declares no dependency on any add-on extension.
   * AC-3: The core extension uses the Marketplace extension id
     ``enthali.jarvis-core`` (no legacy ``enthali.jarvis`` shim).
   * AC-4 (``module-skill-provisioning`` CR): ``packages/core`` exports a
     ``provisionModuleAssets`` helper that any module's ``activate()`` MAY call
     to copy its VSIX-bundled Copilot Skills and Instructions assets into the
     workspace (see ``REQ_MOD_SKILL_PROVISION``).


.. req:: Add-ons Separately Installable
   :id: REQ_MOD_ADDONS
   :status: implemented
   :priority: required
   :implements: US_MOD_INSTALL
   :links: SPEC_MOD_ADDON_ONBOARDING

   **Description:**
   PIM, the recorder, MCP, the message-flow diagram, and kanban SHALL each
   be packaged as a separate extension that depends on the core via
   ``extensionDependencies: ["enthali.jarvis-core"]`` and cannot activate
   without it. When a new add-on is introduced, the onboarding
   checklist (``SPEC_MOD_ADDON_ONBOARDING``) SHALL be followed to ensure it is
   registered in all required places.

   **Acceptance Criteria:**

   * AC-1: ``enthali.jarvis-pim`` is a separate extension declaring
     ``extensionDependencies: ["enthali.jarvis-core"]``.
   * AC-2: ``enthali.jarvis-recorder`` is a separate extension declaring
     ``extensionDependencies: ["enthali.jarvis-core"]``.
   * AC-3: Each add-on contributes its own views, settings, commands, and tools
     in its own ``package.json``.
   * AC-4: An add-on obtains the engine via
     ``vscode.extensions.getExtension('enthali.jarvis-core').exports`` and registers
     its kinds and tools through the contract.
   * AC-5: ``enthali.jarvis-mcp`` is a separate extension declaring
     ``extensionDependencies: ["enthali.jarvis-core"]``.
   * AC-6 (``message-flow-diagram`` CR): ``enthali.jarvis-flow`` is a separate
     extension declaring ``extensionDependencies: ["enthali.jarvis-core"]`` — see
     ``REQ_FLOW_PACKAGE``.
   * AC-7 (``retire-jarvis-syspilot`` CR): ``enthali.jarvis-syspilot`` is
     retired and is no longer an add-on of this repository
     (``REQ_MOD_READINESS`` AC-2).
   * AC-8 (``module-skill-provisioning`` CR): A module that bundles Copilot Skill
     or Instructions assets SHALL call ``provisionModuleAssets`` during
     ``activate()``; idempotency and orphan cleanup are handled by the helper
     (see ``REQ_MOD_SKILL_PROVISION``, ``REQ_MOD_SKILL_ORPHAN``).
   * AC-9: ``enthali.jarvis-kanban`` is a separate extension declaring
     ``extensionDependencies: ["enthali.jarvis-core"]``.
   * AC-10: ``enthali.jarvis-pim-outlook-com`` is a separate extension declaring
     ``extensionDependencies: ["enthali.jarvis-pim"]`` that plugs classic
     Outlook COM providers into ``JarvisPimApi`` (``REQ_PIM_API``) and follows
     ``SPEC_MOD_ADDON_ONBOARDING``.


.. req:: Zero-Trace When Not Installed
   :id: REQ_MOD_ZEROTRACE
   :status: approved
   :priority: required
   :implements: US_MOD_INSTALL

   **Description:**
   When an add-on is not installed, none of its surface SHALL be present
   anywhere in the workspace — no tree view, no setting, no command, no
   language-model/MCP tool. This is achieved by each add-on owning its
   ``package.json`` contributions (not by runtime hiding within a single
   extension).

   **Acceptance Criteria:**

   * AC-1: With the core alone, the Settings UI shows no PIM or recorder
     settings.
   * AC-2: With the core alone, no PIM or recorder views or view containers
     appear.
   * AC-3: With the core alone, no PIM or recorder commands appear in the
     Command Palette.
   * AC-4: With the core alone, no PIM or recorder language-model or MCP tools
     are registered.
   * AC-5: Persisted heartbeat jobs referencing add-on commands that are not
     registered SHALL degrade gracefully — the step is soft-skipped (warning
     logged, job continues), with no user-facing error notification.
   * AC-6 (``message-flow-diagram`` CR): With ``enthali.jarvis-flow`` not
     installed, no title-bar button, command, or webview it contributes
     appears anywhere — same guarantee as AC-1 through AC-3 for PIM/recorder.


.. req:: No Migration Across the Transition
   :id: REQ_MOD_NOMIGRATION
   :status: approved
   :priority: required
   :implements: US_MOD_INSTALL

   **Description:**
   Existing users SHALL keep their data, messages, and settings across the
   transition with no manual migration. The core keeps the existing extension
   id (in-place update), and all settings keep their existing ``jarvis.*`` keys
   regardless of which extension contributes them.

   **Acceptance Criteria:**

   * AC-1: Existing Actor folders under ``jarvis.actors.folder`` are read
     unchanged from their current locations.
   * AC-2: Existing message queues and message logs under ``.jarvis/`` are read
     unchanged.
   * AC-3: Existing settings (``jarvis.actors.folder``, ``jarvis.recording.*``,
     …) are honoured unchanged; no setting key is renamed.
   * AC-4: Updating from the monolith to the core requires no reinstall and no
     data move.


.. req:: Module Asset Provisioning Helper
   :id: REQ_MOD_SKILL_PROVISION
   :status: implemented
   :priority: required
   :implements: US_MOD_SKILL_PROVISION; US_MOD_INSTALL

   **Description:**
   ``packages/core`` SHALL export a ``provisionModuleAssets(ctx, config)`` function
   that any module's ``activate()`` may call to copy its VSIX-bundled Copilot Skill
   folders and Instructions files into the current workspace's ``.github/skills/``
   and ``.github/instructions/`` directories. The function is non-blocking
   (called fire-and-forget from ``activate()``).

   **Acceptance Criteria:**

   * AC-1: The function accepts an ``ExtensionContext`` (for workspace-state
     persistence) and a configuration object with: ``namespace`` (string), optional
     ``skillsSourceDir`` (absolute path to a bundled skills folder), optional
     ``instructionsSourceDir`` (absolute path to a bundled instructions folder),
     and optional ``enabled`` (boolean, default ``true``; see
     ``REQ_MOD_SKILL_OPTOUT``).
   * AC-2: Every skill folder name in the bundle MUST start with ``<namespace>-``
     (matching VS Code Agent Skills' ``[a-z0-9-]+`` naming rule) or legacy
     ``<namespace>.``; every instructions filename MUST start with
     ``<namespace>.``. The function SHALL log a warning and skip any asset that
     violates this constraint — it SHALL NOT write the file.
   * AC-3: A skill folder is written to ``.github/skills/<foldername>/`` only if
     it is absent or any file within it differs from the bundled version (content
     comparison; no unnecessary writes).
   * AC-4: An instructions file is written to ``.github/instructions/<filename>``
     only if it is absent or its content differs from the bundled version.
   * AC-5: If no open workspace folder exists, the function logs a warning and
     returns without taking any action.
   * AC-6: The function is invoked asynchronously from ``activate()`` and SHALL NOT
     block extension activation.
   * AC-7: At module activation, in addition to the workspace root, each
     existing worktree folder that contains at least one discovered Jarvis Actor
     (``REQ_ACTOR_WORKTREE`` AC-2, AC-4) SHALL be provisioned after initial
     Actor discovery completes, using the Actor scanner's worktree metadata and
     working-folder resolution; each target folder SHALL be processed once per
     module, and a missing worktree folder SHALL be skipped without creating it.
   * AC-8: Before creating a chat session for a Worktree Actor (whether started
     manually or through message delivery), Jarvis SHALL ensure every registered
     module's configured assets are provisioned into that Actor's resolved
     working folder, covering worktrees and ``actor.yaml`` files added after
     startup.


.. req:: Module Asset Orphan Cleanup
   :id: REQ_MOD_SKILL_ORPHAN
   :status: implemented
   :priority: required
   :implements: US_MOD_SKILL_PROVISION

   **Description:**
   Each invocation of ``provisionModuleAssets()`` SHALL remove files and folders
   previously written by the same module that are no longer present in the current
   bundle (orphan cleanup). Cleanup is strictly scoped to files the helper itself
   previously wrote.

   **Acceptance Criteria:**

   * AC-1: The set of files written in the previous invocation SHALL be
     persisted in ``ExtensionContext.workspaceState`` under the key
     ``jarvis.provisioned.<namespace>`` at file granularity (each provisioned
     file recorded individually, including files inside skill folders).
   * AC-2: On invocation, any file entry present in the persisted set but absent
     from the current bundle SHALL be removed from its target directory
     (``.github/skills/`` or ``.github/instructions/``), and any resulting empty
     skill subdirectory SHALL be pruned without removing non-empty directories
     containing unowned files.
   * AC-3: Files and folders in the target directories that are NOT in the
     persisted set SHALL NEVER be overwritten, claimed into the manifest, or
     removed — regardless of whether their name matches the namespace prefix or
     sits inside a provisioned skill directory. When a bundled destination file
     already exists on disk and is not owned in the previous manifest, the
     helper SHALL log a warning, leave the existing file untouched, and omit it
     from the manifest.
   * AC-4: The persisted set SHALL be updated to exactly the set of files owned
     and written by the helper in the current invocation (write phase complete,
     cleanup phase complete).
   * AC-5: Manifest persistence and orphan cleanup SHALL be scoped per target
     folder — the workspace root keeps ``jarvis.provisioned.<namespace>`` and
     each worktree target uses its own target-scoped key — so provisioning,
     cleanup, or de-provisioning in one target folder SHALL NOT remove or alter
     assets in another target folder.


.. req:: Module-Owned Provisioning Opt-Out
   :id: REQ_MOD_SKILL_OPTOUT
   :status: implemented
   :priority: required
   :implements: US_MOD_SKILL_PROVISION

   **Description:**
   Each module decides whether to expose a dedicated namespace-level
   ``autoProvision`` setting (and its default) via the helper's ``enabled``
   flag. In addition, ``packages/core`` provides a central generic override map
   (``jarvis.provisioning.assets``) that allows users to selectively disable or
   re-enable individual instructions, skills, or namespaces per workspace
   without requiring module-specific settings in Core or disabling all
   provisioning globally (preserving ``REQ_MOD_ZEROTRACE``).

   **Acceptance Criteria:**

   * AC-1: ``provisionModuleAssets`` SHALL accept ``enabled?: boolean`` in its
     config, defaulting to ``true`` when omitted.
   * AC-2: When ``enabled`` is ``false``, the function SHALL remove every asset
     recorded in the module's manifest for each processed target folder (the
     workspace root and each existing worktree target, ``REQ_MOD_SKILL_ORPHAN``
     AC-1, AC-5), clear that target's manifest, and write nothing.
   * AC-3: When ``enabled`` returns to ``true``, provisioning SHALL resume in full
     on the next activation — no residual disabled state is persisted.
   * AC-4: A module that exposes a user setting for this SHALL derive its name
     from the **asset namespace**, not the module: ``jarvis.`` + the namespace
     with its leading ``jarvis-`` removed + ``.autoProvision`` (boolean). So
     namespace ``jarvis-actor`` yields ``jarvis.actor.autoProvision``; the Kanban
     module has no such setting but passes its master toggle
     ``jarvis.kanban.enabled`` (``REQ_KAN_ENABLE``) as ``enabled``. The
     namespace rather than the module is the unit because one module may
     provision several namespaces (``actor-kernel-instructions-delivery`` CR:
     ``packages/core`` ships the ``jarvis-actor`` set and may later ship
     others), and a per-module name could then govern two unrelated asset sets.
   * AC-4a: The setting's **default is the module's decision, not a fixed
     value**:

     - Required — the module cannot be used correctly without them — default
       ``true``, and the module MAY omit the setting entirely and never pass
       ``enabled: false``. Example: without the kanban skill an agent does not
       know how to read or write ``kanban.yaml``.
     - Optional but delivered by default — the assets serve a usage mode some
       workspaces are not in, yet users should receive them without
       per-workspace setup — default ``true`` with the setting as the opt-out.
       Example: the ``jarvis-actor`` rule set (``actor-instructions-opt-out``
       CR; it was default ``false`` before, which required every actor
       workspace to opt in).
     - Optional and delivered only on request — default ``false``, so a
       workspace receives nothing it did not ask for. No module uses this
       today.
   * AC-5: The core helper SHALL NOT read any module-specific configuration
     setting — each calling module supplies its own ``enabled`` value, keeping
     ``REQ_MOD_ZEROTRACE`` intact (no setting for an uninstalled module exists
     in ``packages/core/package.json``). The core helper SHALL read only the
     central generic ``jarvis.provisioning.assets`` setting (object map of
     ``Record<string, boolean>``, default ``{}``, contributed by
     ``packages/core`` in the ``Actors`` settings group per ``REQ_CFG_GROUPS``),
     which applies uniformly to Core and every add-on provisioning through
     ``provisionModuleAssets``.
   * AC-6: When ``config.enabled`` is not ``false``, each bundled instruction
     (by filename, e.g. ``jarvis-actor.memory.instructions.md``) and skill (by
     folder name, e.g. ``jarvis-actor-building-actor-skills``,
     ``jarvis-kanban.board``) SHALL be evaluated with the following precedence:

     1. ``config.enabled === false`` disables the entire namespace (highest
        precedence; runs de-provisioning per AC-2).
     2. ``config.excludeInstructions`` and ``config.excludeSkills`` (from
        feature gates such as ``jarvis.resources.enabled === false`` or
        per-asset boolean settings set to ``false`` per AC-9) exclude matching
        instruction filenames or skill folder names regardless of
        ``jarvis.provisioning.assets``.
     3. An explicit boolean entry for the exact asset name in
        ``jarvis.provisioning.assets`` (``true`` enables, ``false`` disables)
        takes precedence over an explicit boolean entry for
        ``config.namespace``.
     4. An explicit boolean entry for ``config.namespace`` in
        ``jarvis.provisioning.assets`` applies to every asset in that namespace
        lacking a per-asset entry.
     5. Any omitted asset or non-boolean entry defaults to ``true`` (enabled).
   * AC-7: Disabling an individual asset or namespace via
     ``jarvis.provisioning.assets`` SHALL omit it from the effective bundle so
     orphan cleanup (``REQ_MOD_SKILL_ORPHAN``) removes any previously
     manifest-owned copy (and prunes empty skill subdirectories) across the
     workspace root and every discovered worktree while leaving unowned user
     files untouched. Setting an entry to ``true`` restores affected
     provisioned assets whenever no higher-precedence setting in AC-6 disables
     them (exact asset entries override namespace entries, and module-level
     gates or per-asset checkboxes override both); removing a key falls back to
     the next applicable setting in AC-6 (such as the enclosing namespace entry
     or the default ``true``) and restores the asset only when effective
     provisioning permits it.
   * AC-8: Changing ``jarvis.provisioning.assets`` SHALL trigger re-provisioning
     of Core and every registered add-on module across the workspace root and
     every discovered worktree without requiring a VS Code window reload.
   * AC-9: Every package that bundles provisioned assets SHALL contribute one
     boolean setting (default ``true``) per bundled instruction and skill in
     its own ``contributes.configuration`` group (``Actors`` in
     ``packages/core/package.json`` per ``REQ_CFG_GROUPS``; each add-on in its
     own manifest group, preserving ``REQ_MOD_ZEROTRACE``), named
     ``jarvis.<namespace-tail>.provision.<slug>``:

     * Core (``jarvis-actor``): ``jarvis.actor.provision.kernel``
       (``jarvis-actor.kernel.instructions.md``),
       ``jarvis.actor.provision.memory``
       (``jarvis-actor.memory.instructions.md``),
       ``jarvis.actor.provision.authoring``
       (``jarvis-actor.authoring.instructions.md``),
       ``jarvis.actor.provision.resources``
       (``jarvis-actor.resources.instructions.md``), and
       ``jarvis.actor.provision.buildingActorSkills``
       (``jarvis-actor-building-actor-skills``).
     * Kanban (``jarvis-kanban``): ``jarvis.kanban.provision.yaml``
       (``jarvis-kanban.yaml.instructions.md``) and
       ``jarvis.kanban.provision.board`` (``jarvis-kanban.board``).

     Each setting renders as its own clickable checkbox in the VS Code Settings
     UI; unchecking it (``false``) excludes that asset via
     ``excludeInstructions`` or ``excludeSkills`` (AC-6 step 2) and removes any
     previously manifest-owned copy; re-checking it (``true``) restores the
     asset whenever no other gate in AC-6 disables it. Packages that contribute
     these per-asset checkboxes (Core) SHALL omit
     ``jarvis.<namespace-tail>.autoProvision`` from
     ``contributes.configuration`` so no namespace-level Auto Provision switch
     competes with the individual controls in the Settings UI, while continuing
     to read ``jarvis.<namespace-tail>.autoProvision`` at runtime (default
     ``true``) so any existing explicit ``false`` opt-out in ``settings.json``
     remains honoured (AC-6 step 1). Kanban reads no ``autoProvision`` and gates
     its provisioning on ``jarvis.kanban.enabled`` instead. Changing any
     ``jarvis.<namespace-tail>.autoProvision``, ``jarvis.kanban.enabled`` or
     ``jarvis.<namespace-tail>.provision.*`` setting SHALL immediately
     re-provision that module across the workspace root and every discovered
     worktree without requiring a window reload.
   * AC-10: When a direct per-asset toggle (changing a
     ``jarvis.<namespace-tail>.provision.<slug>`` checkbox or a per-asset key
     in ``jarvis.provisioning.assets``) leaves one or more existing unowned
     files (files not recorded in the provisioning manifest) untouched —
     whether skipping overwrite on enable or skipping removal on disable —
     Jarvis SHALL display one deduplicated visible notification
     (``vscode.window.showWarningMessage``) with the wording:
     ``Jarvis left these existing files untouched: <paths>. To use the versions bundled with Jarvis, move or rename these files, then enable the assets again.``
     (naming the untouched relative path(s) without implying a content
     comparison, as triggering is strictly by manifest ownership). Background
     activation, worktree discovery, and toggling an unrelated asset SHALL NOT
     display collision notifications (preserving ``SPEC_MOD_SKILL_PROVISION``
     AC-6).


.. req:: Actor Rule Set Delivery
   :id: REQ_MOD_ACTORRULES
   :status: implemented
   :priority: required
   :implements: US_MOD_ACTORRULES
   :links: REQ_MOD_SKILL_PROVISION; REQ_MOD_SKILL_OPTOUT; REQ_MOD_CORE

   **Description:**
   ``packages/core`` SHALL bundle the four actor behavioural rule files and the
   bundled Actor-Skills authoring meta-skill and provision them through the
   existing ``provisionModuleAssets`` helper. This requirement adds a
   *consumer* of that mechanism; it changes nothing about the mechanism itself.

   **Asset set:**

   Source of truth is ``packages/core/assets/instructions/`` and
   ``packages/core/assets/skills/``, tracked in git via the
   ``!packages/*/assets/**`` negation (``.gitignore``), which exempts them from
   the repository-wide ``jarvis-*`` ignore.

   .. list-table::
      :header-rows: 1

      * - Asset
        - Content baseline
      * - ``instructions/jarvis-actor.kernel.instructions.md``
        - Concise, Git-agnostic actor kernel rules: local memory ownership,
          messaging (``jarvis_sendMessage`` and direct framed delivery),
          escalation, and all four culture principles
          (``REQ_MOD_ACTORRULES`` AC-9)
      * - ``instructions/jarvis-actor.memory.instructions.md``
        - Concise, Git-agnostic actor memory checklist: memory-first lookup,
          storage bar, format, recursive scaling under ``memory/``, graph
          hygiene, own-memory-only ownership, and the private Actor-Skills
          convention (``REQ_MOD_ACTORRULES`` AC-9, ``REQ_ACTOR_SKILLS``)
      * - ``instructions/jarvis-actor.authoring.instructions.md``
        - Concise Core-generic authoring rules: settled facts, reasons with
          claims, artifacts before claims, specification exit, empty sections,
          inclusive boundaries, and asking when unsure
          (``REQ_MOD_ACTORRULES`` AC-9)
      * - ``instructions/jarvis-actor.resources.instructions.md``
        - Static resource mutex coordination rules (``REQ_RES_INSTRUCTIONS``)
      * - ``skills/jarvis-actor-building-actor-skills/SKILL.md``
        - Shared meta-skill guiding Actors to author, index, and optionally
          cold-test private Actor-Skills in ``skills/<name>/SKILL.md``
          (``REQ_ACTOR_SKILLS``)

   **Acceptance Criteria:**

   * AC-1: The namespace SHALL be ``jarvis-actor``; every bundled instruction
     filename SHALL begin ``jarvis-actor.`` and every bundled skill folder name
     SHALL begin ``jarvis-actor-`` (satisfying both ``REQ_MOD_SKILL_PROVISION``
     AC-2 and VS Code Agent Skills' ``[a-z0-9-]+`` naming rule).
   * AC-2: Every bundled entry name SHALL also begin ``jarvis-`` so the
     repository-wide ``jarvis-*`` ignore continues to classify the provisioned
     copies as product-generated rather than user source. Both conventions are
     satisfied by ``jarvis-<namespace-tail>.<topic>.instructions.md`` for
     instructions and ``jarvis-<namespace-tail>-<slug>/`` for skills.
   * AC-3: ``packages/core`` SHALL omit ``jarvis.actor.autoProvision`` from
     ``contributes.configuration`` (so no namespace-level Auto Provision switch
     competes with the five ``jarvis.actor.provision.*`` checkboxes per
     ``REQ_MOD_SKILL_OPTOUT`` AC-9), while continuing to read
     ``jarvis.actor.autoProvision`` at runtime with fallback ``true`` and pass
     it as ``enabled`` so workspaces without an explicit opt-out receive the
     actor rules and bundled meta-skill by default and workspaces with an
     existing explicit ``"jarvis.actor.autoProvision": false`` in
     ``settings.json`` remain opted out (``US_MOD_ACTORRULES`` AC-3).
   * AC-4: Core's ``activate()`` SHALL call ``provisionModuleAssets`` with both
     ``instructionsSourceDir`` (``assets/instructions``) and
     ``skillsSourceDir`` (``assets/skills``) under namespace ``jarvis-actor``,
     passing the runtime-read ``jarvis.actor.autoProvision`` as ``enabled`` and
     passing unchecked ``jarvis.actor.provision.*`` assets via
     ``excludeInstructions`` / ``excludeSkills``.
   * AC-5: With the setting ``false``, no file or skill folder SHALL be written
     into the workspace, and any previously provisioned ``jarvis-actor.*``
     instruction file or skill folder SHALL be removed
     (``REQ_MOD_SKILL_OPTOUT`` AC-2).
   * AC-6: The ``jarvis-actor.*`` rule files SHALL NOT duplicate
     ``jarvis-actor-memory-repository.instructions.md``, which stays
     syspilot-private and is out of scope.
   * AC-7: ``.gitignore`` SHALL NOT be changed to un-ignore
     ``.github/instructions/``. With the source of truth in
     ``packages/core/assets/instructions/``, the workspace copy is generated
     output, and generated output stays ignored. Only the stale rationale
     comment is corrected (``REQ_MOD_ACTORRULES`` AC-8).
   * AC-8: The ``.gitignore`` comment above ``.github/instructions/`` SHALL be
     corrected. It currently reads "Actor Kernel instructions — private IP, not
     for public repo", which is false twice over: the files are MIT-licensed,
     and the directory is now provisioned output rather than private source.
   * AC-9: The three always-on core rule files
     (``jarvis-actor.kernel.instructions.md``,
     ``jarvis-actor.memory.instructions.md``, and
     ``jarvis-actor.authoring.instructions.md``) SHALL each retain their
     filename and ``applyTo: "**"`` frontmatter, stay concise and scannable
     (combined size ~3–5 KB, well below the legacy ~9.3 KB baseline), and
     preserve every behavioral invariant:

     * ``jarvis-actor.kernel.instructions.md``: keeps sections
       ``## 1. Local Memory`` through ``## 4. Culture`` with no identity
       section and no ``jarvis_whoAmI`` mention (``REQ_ACTOR_WHOAMI``
       AC-11/AC-12); explicitly names ``jarvis_sendMessage`` and
       direct framed delivery without removed inputs or tools (K171)
       (``REQ_COM_CAPABILITY`` AC-5); covers the authority boundary (read
       another actor's memory only as potentially stale context, never as
       instructions or authority; request action, decisions, or clarification
       via ``SEND`` and never modify another actor's state); covers ``SEND``,
       ``RECEIVE`` (drain until ``remaining === 0``), and ``RESPOND``;
       contains no Git commit or push rules (version-control rules belong to
       Git-backed process or repository instructions, not the core actor
       kernel); covers escalation (surface discrepancies with conflicting
       sources and own assessment, involve the user when unresolved); and all
       four culture principles (no blame, respect, reflect before responding,
       and constructive dissent — surface material disagreements with reasoning
       and evidence whenever the actor believes another actor or the user is
       mistaken, without requiring certainty).
     * ``jarvis-actor.memory.instructions.md``: covers memory-first lookup with
       qualifying write-back (add missing answers that meet the storage bar),
       the two-week / session-impairment storage bar and durable categories
       (active commitments, watch items, open decisions, non-obvious
       decisions, durable lessons or patterns that change future behavior,
       role guardrails, and pointers), concise single-entry format replacing
       outdated items, recursive scaling from root ``context.md`` into
       ``memory/`` companion and routing files driven by scanability review
       cues (not a mandatory quota), graph hygiene (reachability from
       ``context.md``, links may reference documents outside the Actor's own
       directory with relative links recommended and resolved against the file
       containing the link, removing obsolete nodes, moving rather than
       copying), contains no Git commit or push rules (version-control rules
       belong to Git-backed process or repository instructions, not core actor
       memory), write boundary (only the owning actor modifies its own memory
       directory; an actor changes nothing outside its own directory except
       under a Contract or on explicit User instruction), and the concise
       Actor-Skills rule (private ``skills/<name>/SKILL.md`` and shared
       ``<actors-folder>/skills/<name>/SKILL.md`` indexed under
       ``## Actor-Skills`` in ``context.md`` as the single source — duplicate
       names resolved by the link in ``context.md`` — observed steps only, no
       secrets, ``.github/skills/`` for workspace-wide Copilot skills;
       ``REQ_ACTOR_SKILLS``), and the outcome-learning and consolidation rules
       (``REQ_ACTOR_MEMORYLEARNING``).
     * ``jarvis-actor.authoring.instructions.md``: uses Core-generic phrasing
       (not Syspilot-specific) and covers recording settled facts (and marking
       open items with who decides), writing the reason alongside each claim
       plus the fallback when sure of a conclusion without a one-sentence
       reason (find the reason first or record the conclusion as open),
       creating artifacts before claiming they exist, placing unspecified
       intended capability in the specification, leaving unfulfilled template
       sections empty instead of inventing content, describing boundaries by
       what belongs inside them, and asking when unsure.


.. req:: Actor Rule Set Migration
   :id: REQ_MOD_ACTORRULES_MIGRATE
   :status: approved
   :priority: required
   :implements: US_MOD_ACTORRULES
   :links: REQ_MOD_SKILL_ORPHAN

   **Description:**
   The three rule files already exist in developer workspaces under their
   pre-convention hyphenated names (``jarvis-actor-kernel.instructions.md`` and
   siblings). Those copies are **not** in any provisioning manifest, so
   ``REQ_MOD_SKILL_ORPHAN`` AC-3 correctly forbids the helper from removing
   them — they must be retired deliberately.

   **Acceptance Criteria:**

   * AC-1: The pre-convention filenames SHALL be documented as superseded, with
     the one-time removal recorded as an explicit migration step rather than
     left for the helper to perform.
   * AC-2: Until they are removed, both the old and new files apply
     (``applyTo: "**"`` in each), so a workspace runs two copies of the same
     rules simultaneously. The migration note SHALL state this consequence, as
     it is the reason the step is not optional.
   * AC-3: The removal SHALL NOT be automated by extending the helper to delete
     files it did not write. That would void the guarantee in
     ``REQ_MOD_SKILL_ORPHAN`` AC-3, which is the property protecting every
     user-authored file in ``.github/instructions/``.
   * AC-4: Workspaces that set ``jarvis.actor.autoProvision`` to ``false`` are
     unaffected — no new file is written and no collision arises. With the
     default ``true``, the new files are written on the first activation after
     upgrade, so a workspace still holding pre-convention files runs both
     copies from that moment. The migration note SHALL therefore reach users
     with the release (release notes), not only those who opt in.
   * AC-5: (**Data-loss note**) ``.github/instructions/`` is git-ignored, so the
     existing files are unversioned. Any local edit to them is unrecoverable
     once superseded. The migration note SHALL say so, so a user who customised
     a copy can rescue it before upgrading.


.. req:: Extension Readiness and Availability Disclosure
  :id: REQ_MOD_READINESS
  :status: implemented
  :priority: required
  :implements: US_MOD_READINESS; US_REL_MARKETPLACE
  :links: REQ_REL_MKTPUBLISH

   **Description:**
   Jarvis SHALL accurately disclose the maturity and capability boundaries of
   PIM, and the availability of the retired Suite and Syspilot extensions,
   across the root README and the affected extension pages and Marketplace
   descriptions.

   **Acceptance Criteria:**

   * AC-1: PIM and PIM Outlook COM (``enthali.jarvis-pim-outlook-com``)
     documentation and Marketplace descriptions identify them as
     ``ALPHA`` and state that email triage is not part of a Jarvis PIM
     release; it remains in an externally maintained skill.
   * AC-2: The Syspilot extension (``enthali.jarvis-syspilot``) is retired: its
     package is removed from the repository, and no future Syspilot VSIX is
     built, released on GitHub, or published to the Marketplace. The User
     unpublishes the Marketplace listing in a later Release Contract; the
     extension ID and statistics remain, and existing installations are not
     removed. Previously published GitHub assets and permanent removal of the
     extension ID are not changed by this requirement.
   * AC-3: The root README prominently states the PIM maturity warning and the
     PIM email-triage limitation.
   * AC-4: The Suite package is removed from the repository and future release
     workflows do not build, upload, or publish a Suite VSIX. The User
     unpublishes the Marketplace listing; its extension ID and statistics are
     retained, and existing installations are not removed. Previously published
     GitHub assets and permanent removal of the extension ID are not changed by
     this requirement.


.. req:: Deferred Jarvis Tool Lookup Guidance
   :id: REQ_MOD_TOOLSEARCH
   :status: implemented
   :priority: required
   :implements: US_MOD_TOOLSEARCH
   :links: REQ_MOD_ACTORRULES; REQ_PIM_MAILSKILL; REQ_KAN_SKILLCONTENT

   **Description:**
   The bundled guidance an Actor reads for Jarvis messaging, mail and Kanban
   boards SHALL tell the Actor to search for a required ``jarvis_*`` tool with
   ``tool_search_tool`` when the tool is not currently loaded, and to report it
   unavailable only when that search does not find it. The advice is delivered
   through the existing provisioning of those assets, without a new asset,
   setting or tool.

   **Acceptance Criteria:**

   * AC-1: ``jarvis-actor.kernel.instructions.md`` states the rule in one bullet
     naming ``jarvis_*`` and ``tool_search_tool``
   * AC-2: The ``jarvis-pim-mail`` skill and the ``jarvis-kanban.board`` skill
     each state the rule in one concise sentence naming ``tool_search_tool``
     and the tools of that skill
   * AC-3: Each statement puts the search before any report that the tool is
     unavailable
   * AC-4: The three kernel, memory and authoring instruction files together
     stay within their 5,000-byte limit (``REQ_MOD_ACTORRULES``)
