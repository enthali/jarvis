Configuration Design Specifications
=====================================

.. spec:: settings-cleanup: Full Configuration Manifest (package.json)
   :id: SPEC_CFG_MANIFEST
   :status: implemented
   :details: REQ_CFG_TOGGLES; REQ_CFG_GROUPS; REQ_CFG_MCPDEFAULTOFF; REQ_CFG_RENAMES; REQ_CFG_FOLDERPATHS; REQ_CFG_SCANINTERVAL; REQ_ACTOR_INITPROMPT; REQ_ACTOR_CREATE; REQ_ACTOR_RECENTFILES

   **Description:**
   The complete core ``contributes.configuration`` array in
   ``packages/core/package.json``. Eight named groups in the order mandated by
   ``REQ_CFG_GROUPS``: Actors, Messages, Prompt Templates, Heartbeat,
   Reminders, Resources, Gitignore, Updates. Add-ons contribute their own groups
   in their own manifests: PIM Outlook COM ("Connection" and "Features" under
   "Jarvis PIM Outlook COM", ``SPEC_OLK_SETTINGS``; ``enthali.jarvis-pim``
   contributes the one group "Jarvis PIM" with ``jarvis.pim.defaultActor``,
   ``jarvis.pim.calendar.visible``,
   ``jarvis.pim.tasks.autoSaveDelaySeconds``,
   ``jarvis.pim.tasks.visible``,
   ``jarvis.pim.mail.quickSendUnreadText``,
   ``jarvis.pim.mail.quickSendFlaggedText``,
   ``jarvis.pim.tasks.quickSendUrgentText``, and
   ``jarvis.pim.tasks.quickSendSoonText``), recorder ("Jarvis Recorder"), MCP
   ("Jarvis MCP"), kanban ("Jarvis Kanban").

   .. code-block:: json

      [
        {
          "title": "Actors",
          "properties": {
            "jarvis.actors.folder": {
              "type": "string",
              "default": ".jarvis/actors",
              "description": "Workspace-relative or absolute folder containing the Actor folders."
            },
            "jarvis.actors.openSessionOnCreate": {
              "type": "boolean",
              "default": true,
              "description": "Open the new Actor's chat right after creating it. Turn off to keep your current chat in focus, e.g. when creating several Actors in a row."
            },
            "jarvis.actors.recentFilesDays": {
              "type": "integer",
              "default": 7,
              "minimum": 1,
              "description": "Number of local calendar days (including today) shown for an Actor's recent files."
            },
            "jarvis.actors.recentFilesShowTouched": {
              "type": "boolean",
              "default": true,
              "description": "Show a Touched node under each Actor containing all files touched within the configured day window."
            },
            "jarvis.actors.recentFilesShowByDate": {
              "type": "boolean",
              "default": true,
              "description": "Show per-day date nodes (calendar icon, today expanded) under each Actor."
            },
            "jarvis.actors.recentFilesHideContext": {
              "type": "boolean",
              "default": true,
              "description": "Hide files inside the Actor's own context folder from Touched and date nodes (they remain available under Context)."
            },
            "jarvis.scanInterval": {
              "type": "number",
              "default": 2,
              "minimum": 0,
              "description": "Background rescan interval for the Actors in minutes (0 = disabled)."
            },
            "jarvis.actor.provision.kernel": {
              "type": "boolean",
              "default": true,
              "description": "Provision jarvis-actor.kernel.instructions.md (Actor Kernel behavioral rules). Unchecking removes any Jarvis-managed copy."
            },
            "jarvis.actor.provision.memory": {
              "type": "boolean",
              "default": true,
              "description": "Provision jarvis-actor.memory.instructions.md (Actor Memory Discipline rules). Unchecking removes any Jarvis-managed copy."
            },
            "jarvis.actor.provision.authoring": {
              "type": "boolean",
              "default": true,
              "description": "Provision jarvis-actor.authoring.instructions.md (Actor Authoring Discipline rules). Unchecking removes any Jarvis-managed copy."
            },
            "jarvis.actor.provision.resources": {
              "type": "boolean",
              "default": true,
              "description": "Provision jarvis-actor.resources.instructions.md (Resource Mutex rules; also requires jarvis.resources.enabled). Unchecking removes any Jarvis-managed copy."
            },
            "jarvis.actor.provision.buildingActorSkills": {
              "type": "boolean",
              "default": true,
              "description": "Provision the jarvis-actor-building-actor-skills meta-skill into .github/skills/. Unchecking removes any Jarvis-managed copy."
            },
            "jarvis.provisioning.assets": {
              "type": "object",
              "default": {},
              "additionalProperties": { "type": "boolean" },
              "description": "Enable or disable individual provisioned instructions, skills, or entire asset namespaces (true = enabled, false = disabled). Keys are asset names (e.g. \"jarvis-actor.memory.instructions.md\", \"jarvis-actor-building-actor-skills\", \"jarvis-kanban.yaml.instructions.md\") or namespaces (e.g. \"jarvis-kanban\"). Setting an entry to false de-provisions manifest-owned copies unless overridden by a higher-precedence setting (an exact asset true overrides a namespace false); setting an entry to true restores copies whenever no higher-precedence setting disables them (module-level gates and per-asset provision.* checkboxes override both exact and namespace entries); removing a key falls back to the next applicable setting (enclosing namespace entry or default) and restores only when effective provisioning permits it."
            }
          }
        },
        {
          "title": "Messages",
          "properties": {
            "jarvis.messages.enabled": {
              "type": "boolean",
              "default": true,
              "description": "Enable the Messages feature. When false, no Messages tree view, commands, or tools are registered."
            },
            "jarvis.messages.logging": {
              "type": "boolean",
              "default": true,
              "description": "When enabled, received messages, outgoing cross-workspace messages, and enabled activity sources are archived in .jarvis/messages/archive/ (used by Message Flow and Log Viewer)."
            },
            "jarvis.messages.logReminders": {
              "type": "boolean",
              "default": true,
              "description": "When message logging is enabled, archive delivered Reminders in .jarvis/messages/archive/."
            },
            "jarvis.messages.logHeartbeats": {
              "type": "boolean",
              "default": true,
              "description": "When message logging is enabled, archive delivered Heartbeats in .jarvis/messages/archive/."
            },
            "jarvis.messages.logUserPrompts": {
              "type": "boolean",
              "default": true,
              "description": "When message logging is enabled, archive User prompts sent to an Actor's chat in .jarvis/messages/archive/ (metadata only unless jarvis.messages.logUserPromptContent is enabled)."
            },
            "jarvis.messages.logUserPromptContent": {
              "type": "boolean",
              "default": false,
              "description": "Include prompt text when archiving User prompts (jarvis.messages.logUserPrompts). When false, User prompt entries are archived with empty text."
            }
          }
        },
        {
          "title": "Prompt Templates",
          "properties": {
            "jarvis.agentSession.initPromptTemplate": {
              "type": "string",
              "default": "",
              "editPresentation": "multilineText",
              "scope": "window",
              "description": "Template for the start-up instruction sent to a new Actor chat. Placeholders: ${name}, ${contextPath}. If empty, the built-in default is used."
            }
          }
        },
        {
          "title": "Heartbeat",
          "properties": {
            "jarvis.heartbeat.enabled": {
              "type": "boolean",
              "default": true,
              "description": "Enable the Heartbeat scheduler. When false, no Heartbeat tree view, scheduler, or tools are registered."
            },
            "jarvis.heartbeat.showInView": {
              "type": "boolean",
              "default": true,
              "description": "Show the Heartbeat sidebar view. Display only — hiding the view does not disable Heartbeats or affect scheduling or delivery."
            },
            "jarvis.heartbeat.showInActorTree": {
              "type": "boolean",
              "default": true,
              "description": "Show Heartbeats under each Actor's Automations node in the Actors tree. Display only — does not disable Heartbeats or affect scheduling or delivery."
            },
            "jarvis.heartbeatInterval": {
              "type": "number",
              "default": 60,
              "minimum": 10,
              "description": "Heartbeat scheduler tick interval in seconds (minimum 10)."
            }
          }
        },
        {
          "title": "Reminders",
          "properties": {
            "jarvis.reminders.enabled": {
              "type": "boolean",
              "default": true,
              "description": "Enable the Reminders sub-feature. Only effective when jarvis.messages.enabled is true. When false, no Reminders tree view or tools are registered."
            },
            "jarvis.reminders.showInView": {
              "type": "boolean",
              "default": true,
              "description": "Show the Reminders sidebar view. Display only — hiding the view does not disable Reminders or affect scheduling or delivery."
            },
            "jarvis.reminders.showInActorTree": {
              "type": "boolean",
              "default": true,
              "description": "Show Reminders under each Actor's Automations node in the Actors tree. Display only — does not disable Reminders or affect scheduling or delivery."
            }
          }
        },
        {
          "title": "Resources",
          "properties": {
            "jarvis.resources.enabled": {
              "type": "boolean",
              "default": true,
              "description": "Enable the Resource Mutex feature. When false, no Resources tree view, commands, tools, or always-on resource instructions are registered or kept."
            }
          }
        },
        {
          "title": "Resources",
          "properties": {
            "jarvis.resources.enabled": {
              "type": "boolean",
              "default": true,
              "description": "Enable the Resource Mutex feature. When false, no Resources tree view, commands, tools, or always-on resource instructions are registered or kept."
            }
          }
        },
        {
          "title": "Gitignore",
          "properties": {
            "jarvis.gitignore.autoManage": {
              "type": "boolean",
              "default": true,
              "scope": "resource",
              "description": "When true (default), Jarvis maintains a marked region in the workspace .gitignore listing its transient runtime paths. Set to false to remove the region."
            }
          }
        },
        {
          "title": "Updates",
          "properties": {
            "jarvis.checkForUpdates": {
              "type": "boolean",
              "default": true,
              "description": "Check for new Jarvis releases on GitHub when the extension activates."
            },
            "jarvis.releaseNotes.showOnUpdate": {
              "type": "boolean",
              "default": true,
              "scope": "application",
              "description": "Open the release notes in the editor the first time a newly installed Jarvis version runs. The command \"Jarvis: Show Release Notes\" works regardless of this setting."
            }
          }
        }
      ]

   .. note::
      Both ``jarvis.agentSession.initPromptTemplate`` ships with the full verbatim
      template text as its ``"default"`` in ``package.json`` (not empty
      string), so users see and edit the default directly in the Settings UI.
      The ``"default": ""`` shown above is a documentation shorthand. An empty
      or whitespace-only value falls back to the built-in constant,
      ``DEFAULT_INIT_PROMPT`` in
      ``packages/core/src/engine/sessions/actorStartupPrompt.ts`` (see
      ``SPEC_ACTOR_INITPROMPT``).

      **The declared default governs display, never behaviour**
      (GH #56). Clearing the text
      field in the Settings UI persists an explicit ``""`` at User scope; a
      persisted ``""`` shadows the ``package.json`` default, so
      ``getConfiguration().get()`` returns ``''`` and the ``get(key, '')``
      fallback argument does not fire either (the key exists). Only "Reset
      Setting" removes the key. Every consumer of the setting
      therefore MUST apply its own trim-based fallback to the built-in
      constant — shipping the text in ``package.json`` is not a substitute
      (``REQ_ACTOR_INITPROMPT`` AC-3).

   **Updates group:** ``jarvis.checkForUpdates`` has no natural home in the
   other groups, and the group title is already user-meaningful.

   **Removed settings (must be absent from the final manifest):**

   * ``jarvis.mcpEnabled`` (replaced by ``jarvis.mcp.enabled``)
   * ``jarvis.outlookEnabled`` (replaced by ``jarvis.outlook.enabled``)
   * ``jarvis.heartbeatConfigFile`` (replaced by fixed path; see SPEC_CFG_PATHRESOLVER)
   * ``jarvis.messagesFile`` (replaced by fixed path; see SPEC_CFG_PATHRESOLVER)


.. spec:: settings-cleanup: Central Path Resolver Module (configPaths.ts)
   :id: SPEC_CFG_PATHRESOLVER
   :status: implemented
   :details: REQ_CFG_FIXEDPATHS; REQ_CFG_FOLDERPATHS; REQ_CFG_MSGDIR; REQ_CFG_PATHSINGLESOURCE; REQ_CFG_IGNOREPATTERNS

   **(retire-legacy-actor-kinds amendment):** ``getActorsDir()`` resolves the
   ``jarvis.actors.folder`` setting (``REQ_CFG_FOLDERPATHS``) and replaces the
   separate ``resolveActorsFolder()`` helper in ``extension.ts``, so the Actor
   root has one resolver (``REQ_CFG_PATHSINGLESOURCE``).
   ``getSessionsDir()``/``ensureSessionsDir()`` are removed.

   **(jarvis-messages-dir-grouping CR, GH #59 amendment):** the three message
   getters now resolve into ``.jarvis/messages/``, a ``getMessagesDir()``/
   ``ensureMessagesDir()`` pair is added, and the usage contract below is
   restated as a property binding every consumer rather than an enumeration of
   persistence modules.

   **(jarvis-gitignore-automanage CR, GH #60 amendment):** the workspace-relative
   form of every path Jarvis writes is declared here together with its
   durability, and ``getIgnoreEntries()`` derives the maintained ``.gitignore``
   region from that declaration (``REQ_CFG_IGNOREPATTERNS`` AC-5/AC-6).

   **(jarvis-release-notes-on-update CR, GH #63 amendment):** adds a
   ``getStateDir()``/``ensureStateDir()`` pair for ``.jarvis/state/`` and
   ``getReleaseNotesStatePath()`` below. ``.jarvis/state/`` is already declared
   ``transient`` in ``WORKSPACE_PATHS``, so the marker is covered by the
   maintained ``.gitignore`` region without a new entry
   (``REQ_REL_NOTESMARKER`` AC-2).

   **Description:**
   New module ``src/configPaths.ts`` provides all runtime file-path resolution
   for Jarvis. It is the single source of truth for the ``.jarvis/`` directory
   and all files within it.

   **Public API:**

   .. code-block:: typescript

      import * as vscode from 'vscode';
      import * as path from 'path';
      import * as fs from 'fs';

      /** Returns <workspaceRoot>/.jarvis, or undefined when no workspace is open. */
      export function getJarvisDir(): string | undefined {
        const folders = vscode.workspace.workspaceFolders;
        if (!folders || folders.length === 0) { return undefined; }
        return path.join(folders[0].uri.fsPath, '.jarvis');
      }

      /**
       * Ensures the .jarvis/ directory exists (mkdir -p) and returns its path,
       * or undefined when no workspace is open.
       * Called on first write inside each persistence module — never at activation.
       */
      export function ensureJarvisDir(): string | undefined {
        const dir = getJarvisDir();
        if (!dir) { return undefined; }
        fs.mkdirSync(dir, { recursive: true });
        return dir;
      }

      /** Returns <workspaceRoot>/.jarvis/heartbeat.yaml, or undefined. */
      export function getHeartbeatPath(): string | undefined {
        const dir = getJarvisDir();
        return dir ? path.join(dir, 'heartbeat.yaml') : undefined;
      }

      /** Returns <workspaceRoot>/.jarvis/messages, or undefined.
       *  (GH #59) The group directory for message state — REQ_CFG_MSGDIR. */
      export function getMessagesDir(): string | undefined {
        const dir = getJarvisDir();
        return dir ? path.join(dir, 'messages') : undefined;
      }

      /** Ensures <workspaceRoot>/.jarvis/messages exists (mkdir -p), or undefined.
       *  Called on first write, never at activation — REQ_CFG_FIXEDPATHS AC-1. */
      export function ensureMessagesDir(): string | undefined {
        const dir = getMessagesDir();
        if (!dir) { return undefined; }
        fs.mkdirSync(dir, { recursive: true });
        return dir;
      }

      /** Returns <workspaceRoot>/.jarvis/messages/inbox, or undefined. */
      export function getInboxDir(): string | undefined {
        const dir = getMessagesDir();
        return dir ? path.join(dir, 'inbox') : undefined;
      }

      /** Returns <workspaceRoot>/.jarvis/messages/archive, or undefined. */
      export function getArchiveDir(): string | undefined {
        const dir = getMessagesDir();
        return dir ? path.join(dir, 'archive') : undefined;
      }

      /** Returns <workspaceRoot>/.jarvis/messages/queue.json (legacy, migration only), or undefined. */
      export function getMessagesPath(): string | undefined {
        const dir = getMessagesDir();
        return dir ? path.join(dir, 'queue.json') : undefined;
      }

      /** Returns <workspaceRoot>/.jarvis/reminders.yaml, or undefined.
       *  Not message state — stays directly under .jarvis/ (REQ_CFG_MSGDIR AC-4). */
      export function getRemindersPath(): string | undefined {
        const dir = getJarvisDir();
        return dir ? path.join(dir, 'reminders.yaml') : undefined;
      }

      /** Returns <workspaceRoot>/.jarvis/messages/log.json, or undefined. */
      export function getMessageLogPath(): string | undefined {
        const dir = getMessagesDir();
        return dir ? path.join(dir, 'log.json') : undefined;
      }

      /** Returns <workspaceRoot>/.jarvis/messages/delivery-paused.json, or undefined. */
      export function getDeliveryPausedPath(): string | undefined {
        const dir = getMessagesDir();
        return dir ? path.join(dir, 'delivery-paused.json') : undefined;
      }

      /** Returns <workspaceRoot>/.jarvis/messages/autodelivery.json (legacy opt-in, migration only), or undefined. */
      export function getAutoDeliveryPath(): string | undefined {
        const dir = getMessagesDir();
        return dir ? path.join(dir, 'autodelivery.json') : undefined;
      }

      /** (GH #59) Superseded flat paths, read-only, for migration — see
       *  SPEC_CFG_STATEMIGRATION. Exposed so that no consumer reconstructs
       *  them by hand (REQ_CFG_PATHSINGLESOURCE AC-2). */
      export function getLegacyMessagesPath(): string | undefined {
        const dir = getJarvisDir();
        return dir ? path.join(dir, 'messages.json') : undefined;
      }
      export function getLegacyMessageLogPath(): string | undefined {
        const dir = getJarvisDir();
        return dir ? path.join(dir, 'message-log.json') : undefined;
      }
      export function getLegacyAutoDeliveryPath(): string | undefined {
        const dir = getJarvisDir();
        return dir ? path.join(dir, 'autodelivery.json') : undefined;
      }

      /** Returns the resolved Actor root: jarvis.actors.folder (default
       *  ".jarvis/actors"), absolute or relative to the workspace root.
       *  undefined when no workspace is open or the setting is blank. */
      export function getActorsDir(): string | undefined {
        const root = getWorkspaceRoot();
        if (!root) { return undefined; }
        const configured = vscode.workspace.getConfiguration('jarvis')
          .get<string>('actors.folder', '.jarvis/actors').trim();
        if (!configured) { return undefined; }
        return path.isAbsolute(configured) ? configured : path.resolve(root, configured);
      }

      /** Ensures the Actor root exists (mkdir -p) and returns its path, or undefined. */
      export function ensureActorsDir(): string | undefined {
        const dir = getActorsDir();
        if (!dir) { return undefined; }
        fs.mkdirSync(dir, { recursive: true });
        return dir;
      }

      /** (GH #63) Returns <workspaceRoot>/.jarvis/state, or undefined.
       *  The group directory for transient state that is neither message
       *  state nor a top-level runtime file. */
      export function getStateDir(): string | undefined {
        const dir = getJarvisDir();
        return dir ? path.join(dir, 'state') : undefined;
      }

      /** (GH #63) Ensures <workspaceRoot>/.jarvis/state exists (mkdir -p),
       *  or undefined. Called on first write, never at activation —
       *  REQ_CFG_FIXEDPATHS AC-1. */
      export function ensureStateDir(): string | undefined {
        const dir = getStateDir();
        if (!dir) { return undefined; }
        fs.mkdirSync(dir, { recursive: true });
        return dir;
      }

      /** (GH #63) Returns <workspaceRoot>/.jarvis/state/release-notes.json,
       *  or undefined. Records the last version announced in this workspace —
       *  REQ_REL_NOTESMARKER. */
      export function getReleaseNotesStatePath(): string | undefined {
        const dir = getStateDir();
        return dir ? path.join(dir, 'release-notes.json') : undefined;
      }

      /**
       * (GH #60) Every path Jarvis writes below the workspace root, in the
       * workspace-relative form git matches against, with the classification
       * that decides whether it belongs in version control.
       *
       * 'transient' — Jarvis regenerates it; deleting it loses nothing.
       * 'durable'   — authored content; ignoring it would withhold the user's
       *               own work from version control.
       *
       * The list spans all Jarvis packages, not just core: core is the single
       * writer of the managed region (REQ_CFG_IGNOREBLOCK AC-10), so a path
       * generated by flow, recorder or kanban is declared here too.
       */
      type Durability = 'transient' | 'durable';

      const WORKSPACE_PATHS: ReadonlyArray<{ rel: string; durability: Durability }> = [
        { rel: '.jarvis/logs/',              durability: 'transient' },
        { rel: '.jarvis/messages/',          durability: 'transient' },
        { rel: '.jarvis/state/',             durability: 'transient' },
        { rel: '.jarvis/heartbeat.yaml',     durability: 'transient' },
        { rel: '.jarvis/reminders.yaml',     durability: 'transient' },
        { rel: '.jarvis/resources.yaml',     durability: 'transient' },
        { rel: '.jarvis/resourcelogs/',      durability: 'transient' },
        { rel: 'jarvis-*',                   durability: 'transient' },   // files Jarvis generates into shared directories (REQ_MOD_ACTORRULES AC-2, REQ_RES_INSTRUCTIONS AC-4)
        { rel: '!packages/*/assets/**',      durability: 'transient' },   // the asset sources of this repository stay tracked
        { rel: '.jarvis/actors/',            durability: 'durable' },
      ];

      /** Resource mutex state and operation log paths (REQ_RES_STATE_LOG). */
      export function getResourcesPath(): string | undefined {
        const dir = getJarvisDir();
        return dir ? path.join(dir, 'resources.yaml') : undefined;
      }

      export function getResourceLogsDir(): string | undefined {
        const dir = getJarvisDir();
        return dir ? path.join(dir, 'resourcelogs') : undefined;
      }

      export function ensureResourceLogsDir(): string | undefined {
        const dir = getResourceLogsDir();
        if (!dir) { return undefined; }
        fs.mkdirSync(dir, { recursive: true });
        return dir;
      }

      /** (GH #60) The entries of the managed .gitignore region, in declaration
       *  order. Independent of whether a workspace is open — the region
       *  describes paths relative to the workspace root, not resolved ones. */
      export function getIgnoreEntries(): string[] {
        return WORKSPACE_PATHS
          .filter(p => p.durability === 'transient')
          .map(p => p.rel);
      }

   **Usage contract (GH #59: every consumer, not a list of modules):**

   Every consumer of a runtime path — persistence module, view provider,
   command handler, or any other caller, in any Jarvis package — SHALL:

   1. Call the appropriate getter on every read/write operation (not cached at
      activation time).
   2. On reads: if the getter returns ``undefined`` (no workspace), return empty
      / no-op silently.
   3. On writes: call ``ensureJarvisDir()`` — or ``ensureMessagesDir()`` for
      files inside ``.jarvis/messages/`` — once before the first
      ``fs.writeFileSync`` to guarantee the directory exists.
   4. Never construct a runtime path from another runtime path
      (``REQ_CFG_PATHSINGLESOURCE`` AC-2). If a needed path has no getter, the
      getter is added here; it is not derived at the call site.

   The previous wording bound "each persistence module (``messageQueue.ts``,
   ``reminders.ts``, ``heartbeat.ts``)". ``remindersTreeProvider.ts`` is a view
   provider, so it was outside that scope and resolved the reminders path by
   derivation instead — which is why the contract is now stated as a property.
   An enumeration excludes whichever consumer is added next, and it does so
   silently.

   **Packages that cannot import this module** (``flow`` ships as
   a separate extension) SHALL mirror the getter they need in one place, marked
   as mirroring ``configPaths``, so that a path change is traceable to every
   site that must follow it (``REQ_CFG_PATHSINGLESOURCE`` AC-4). Mirroring the
   getter is permitted; deriving one path from another is not.

   **Design notes:**

   * ``ensureJarvisDir()`` is intentionally NOT called at extension activation —
     the ``.jarvis/`` directory is created only on first write. The same holds
     for ``ensureMessagesDir()``.
   * When no workspace is open, all getters return ``undefined`` and persistence
     modules short-circuit. A one-time ``log.warn`` is emitted (not an error).
   * The module has no runtime state; it is safe to call functions multiple times.
   * The ``getLegacy*`` getters exist so that migration code has one place to
     change when the superseded paths are finally dropped
     (``REQ_CFG_STATEMIGRATION`` AC-8). They are read-only by convention: no
     write path resolves through them.
   * **(GH #60)** ``WORKSPACE_PATHS`` lists the ``durable`` entries as well,
     although ``getIgnoreEntries()`` filters them out. Listing only the
     transient ones would make a durable path indistinguishable from a path
     nobody classified, and the two need opposite treatment: an unclassified
     path is an omission to fix, a durable path is a decision to keep.
     ``.jarvis/actors/`` is the case that makes this concrete — it is the
     default Actor root and holds ``context.md`` memory, so it must stay
     tracked.
   * **(GH #60)** The correspondence between the getters and ``WORKSPACE_PATHS``
     is an invariant, not a convention: every path a getter resolves is covered
     by exactly one entry. It is verifiable — a test can walk the getters and
     assert coverage — and it needs to be, because the failure mode is silent
     in both directions (a missing transient entry tracks runtime churn; a
     missing durable entry is caught only by the same test).
   * **(GH #60)** ``getIgnoreEntries()`` does not depend on an open workspace.
     The region's entries are relative by nature; resolving them against a
     workspace root would produce absolute paths that git cannot match.


.. spec:: settings-cleanup: Feature Toggle Guards in activate()
   :id: SPEC_CFG_TOGGLEGUARDS
   :status: implemented
   :details: REQ_CFG_TOGGLES

   **Description:**
   In ``src/extension.ts`` ``activate()``, each feature's setup block is
   wrapped in a boolean check against the corresponding ``jarvis.<feature>.enabled``
   setting. Disabled features leave zero activation side-effects.

   **Activation skeleton (relevant excerpt):**

   .. code-block:: typescript

      export function activate(context: vscode.ExtensionContext): void {
        const cfg = vscode.workspace.getConfiguration('jarvis');

        // Actors have no toggle (REQ_CFG_TOGGLES): scanner, ACTORS view and
        // Actor tools are always set up (SPEC_EXP_EXTENSION).

        if (cfg.get<boolean>('heartbeat.enabled', true)) {
          // create HeartbeatScheduler, register Heartbeat tree view
          // register jarvis.runHeartbeatJob, jarvis.pauseHeartbeatJob,
          //   jarvis.resumeHeartbeatJob, jarvis.runJob commands
          // register registerJob / unregisterJob LM/MCP tools
        }

        if (cfg.get<boolean>('messages.enabled', true)) {
          // register Messages tree view
          // register jarvis.sendMessages, jarvis.deleteMessage,
          //   jarvis.enableAutoDelivery, jarvis.disableAutoDelivery commands
          // register sendToSession / readMessage / listSessions LM/MCP tools
          // start auto-delivery poll loop

          if (cfg.get<boolean>('reminders.enabled', true)) {
            // register Reminders tree view
            // register jarvis.cancelReminder command
            // register jarvis_setReminder / jarvis_listReminders /
            //   jarvis_cancelReminder LM/MCP tools
          }
        }

        if (cfg.get<boolean>('resources.enabled', true)) {
          // create ResourceStore & ResourceTreeProvider, flush pending wake-ups
          // register jarvisResources tree view & .jarvis/resources.yaml watcher
          // register jarvis.forceReleaseResource & jarvis.removeResourceWaiter commands
          // include createResourceTools(...) in AHP messagePath.tools
          // provision jarvis-actor.resources.instructions.md (with jarvis.actor.autoProvision)
          // sync jarvis-resources.catalog.instructions.md on scan / create / delete
        } else {
          // exclude jarvis-actor.resources.instructions.md from jarvis-actor provisioning
          // remove any existing jarvis-resources.catalog.instructions.md in root & worktrees
        }

        if (cfg.get<boolean>('mcp.enabled', false)) {
          // start embedded MCP server on jarvis.mcpPort
        }

        // PIM, Outlook, Recording are always activated (they carry their own
        // internal enabled-checks); no top-level toggle guard required by this CR
      }

   **Constraints:**

   * Changing any toggle requires "Developer: Reload Window" to take effect.
     Hot toggling (runtime de-registration) is deferred to CR 3
     (``tool-deregistration``).
   * The ``when``-clauses in ``contributes.views`` and ``contributes.menus``
     SHALL also reflect the toggle state (see SPEC_CFG_VIEWGATING) so the UI
     hides views and menu items even before the next reload.
   * The PIM feature (Categories, Tasks) and Outlook / Recording features are
     not governed by this spec's toggle guards; they retain their existing
     ``jarvis.outlook.categories.enabled`` and ``jarvis.recording.enabled`` guards.


.. spec:: settings-cleanup: View Gating via when-clauses
   :id: SPEC_CFG_VIEWGATING
   :status: implemented
   :details: REQ_CFG_TOGGLES

   **Description:**
   The ``contributes.views`` and ``contributes.menus`` blocks in ``package.json``
   SHALL use ``when``-clauses based on the new ``jarvis.<feature>.enabled``
   settings to hide views and menu items when the corresponding feature is off.

   **Updated ``contributes.views.jarvis-explorer`` entries:**

   .. list-table::
      :header-rows: 1
      :widths: 30 70

      * - View id
        - ``when`` clause
      * - ``jarvisActors``
        - *(none — always shown)*
      * - ``jarvisMessages``
        - ``config.jarvis.messages.enabled == true``
      * - ``jarvisReminders``
        - ``config.jarvis.messages.enabled == true && config.jarvis.reminders.enabled == true && config.jarvis.reminders.showInView == true``
      * - ``jarvisHeartbeat``
        - ``config.jarvis.heartbeat.enabled == true && config.jarvis.heartbeat.showInView == true``
      * - ``jarvisResources``
        - ``config.jarvis.resources.enabled == true``
      * - ``jarvisCategories``
        - ``jarvis.pim.hasCategoryProviders`` *(provider-neutral PIM context key; see ``SPEC_PIM_CATVIEW`` and ``SPEC_PIM_API``)*

   **``contributes.menus`` items to update:**

   * A menu item of the Messages feature SHALL be gated on
     ``config.jarvis.messages.enabled == true``.
   * A menu item of the Heartbeat feature SHALL be gated on
     ``config.jarvis.heartbeat.enabled == true``.
   * No ``when`` clause tests a path setting: the runtime file paths are fixed
     (``SPEC_CFG_PATHRESOLVER``), so a path setting holds no state that could
     show or hide a view.


Workspace File Layout & VCS Visibility
--------------------------------------

.. spec:: Jarvis-Owned Workspace Files and Ignore Patterns
   :id: SPEC_CFG_WORKSPACEFILES
   :status: approved
   :details: REQ_CFG_FILEPREFIX; REQ_CFG_FIXEDPATHS; REQ_CFG_MSGDIR; REQ_CFG_IGNOREPATTERNS; REQ_CFG_HOOKCLEANUP

   **Description:**
   Jarvis writes generated files into the user's workspace. This section is the
   single reference for *where* those files go, *how they are named*, and *what
   a consuming project should exclude from version control*.

   **Two categories, two mechanisms.**

   .. list-table::
      :header-rows: 1
      :widths: 22 30 24 24

      * - Directory
        - Ownership
        - Attribution mechanism
        - Ignore pattern
      * - ``.jarvis/``
        - Exclusively Jarvis-owned
        - The directory itself
        - The transient paths within it *(GH #60 — see below)*
      * - Any directory Jarvis shares with another tool or the project
        - Shared — open to other tools and to the project's own files
        - ``jarvis-`` filename prefix
        - ``jarvis-*`` in that directory

   The mechanism follows from the ownership, not from preference. A directory
   Jarvis owns outright needs no per-file prefix inside it, because the
   boundary is already there (``REQ_CFG_FILEPREFIX`` applicability clause). A
   directory Jarvis shares offers no such boundary, so the boundary has to be
   carried in the filenames.

   **Ownership settles who writes; it does not settle what is disposable
   (GH #60).** This table previously gave ``.jarvis/`` the ignore pattern
   ``.jarvis/`` *as a unit*, reasoning from ownership alone. That is wrong, and
   this repository has contradicted it since actor memory was introduced:
   ``.jarvis/actors/`` holds ``context.md`` files — durable, authored team
   knowledge, the artefact the actor model exists to accumulate.
   Ignoring ``.jarvis/`` wholesale would withhold it from version control.
   The classification that decides this is declared once, in
   ``SPEC_CFG_PATHRESOLVER``'s ``WORKSPACE_PATHS``, and drives both this table
   and the maintained region (``SPEC_CFG_IGNOREMANAGER``).

   **Naming rule (the standing constraint).**
   Any file Jarvis generates into a directory it does not exclusively own is
   named with the ``jarvis-`` prefix (``REQ_CFG_FILEPREFIX`` AC-1). This binds
   files added in future, which is the point: a rule that lives only in the
   filenames that happen to exist is re-broken by the next file added;
   recording it here as a constraint on the *act of generating* is what makes
   it hold. Jarvis generates no file into ``.github/hooks/`` any more; the files
   that earlier versions generated there are removed
   (``SPEC_CFG_HOOKCLEANUP``).

   **Scope note.** This section is written to serve the ``.jarvis/`` layout
   reorganisation (GH #59) as well. When that CR lands it extends the table
   above rather than introducing a second, competing layout reference.

   **Inside** ``.jarvis/`` **(GH #59).**
   Ownership makes the directory ignorable as a unit; it does not make its
   contents comprehensible. Runtime files that belong to one feature are grouped
   into a subdirectory and named for what they hold within it
   (``REQ_CFG_MSGDIR``).

   .. list-table::
      :header-rows: 1
      :widths: 28 34 20 18

      * - Path
        - Holds
        - Superseded path
        - Version control *(GH #60)*
      * - ``.jarvis/actors/``
        - Actor folders and ``context.md`` memory
        - —
        - durable — tracked
      * - ``.jarvis/state/``
        - Engine-internal state (e.g. the release-notes marker)
        - —
        - transient — ignored
      * - ``.jarvis/logs/``
        - Engine log files
        - —
        - transient — ignored
      * - ``.jarvis/messages/queue.json``
        - Pending messages
        - ``.jarvis/messages.json``
        - transient — ignored
      * - ``.jarvis/messages/log.json``
        - Delivered-message audit log
        - ``.jarvis/message-log.json``
        - transient — ignored
      * - ``.jarvis/messages/autodelivery.json``
        - Auto-delivery session list
        - ``.jarvis/autodelivery.json``
        - transient — ignored
      * - ``.jarvis/heartbeat.yaml``
        - Heartbeat job definitions
        - —
        - transient — ignored
      * - ``.jarvis/reminders.yaml``
        - Pending reminders
        - —
        - transient — ignored

   ``heartbeat.yaml`` and ``reminders.yaml`` stay at the top level: each is the
   only file of its category, and a directory holding one file adds nesting
   without making anything easier to find (``REQ_CFG_MSGDIR`` AC-4). The
   criterion for grouping is that files belong together, not that every category
   gets a folder.

   **Effect on this repository's** ``.gitignore``.
   Before GH #59 the three message files had to be listed individually
   (``.jarvis/message-log.json``, ``.jarvis/autodelivery.json``,
   ``.jarvis/messages.json``), and each of the two locations that ignore them —
   the repository root and ``testdata/`` — repeated the list. Nothing in those
   entries said the files belonged together, and a fourth message file would
   have stayed tracked until someone noticed. The grouped layout replaces each
   list with one entry:

   .. code-block:: text

      .jarvis/messages/
      testdata/.jarvis/messages/

   This is the same argument as the ``jarvis-`` prefix above, applied to the
   directory Jarvis does own: a single pattern that keeps covering files the
   feature adds later, instead of an enumeration that silently stops being
   complete.

   *Note: applying the* ``.gitignore`` *change is Developer scope; it is
   specified here, not performed.*

   **This repository's** ``.gitignore`` **after GH #60.**
   The entries above stop being hand-maintained. The root-level Jarvis entries
   move into the marked region ``SPEC_CFG_IGNOREMANAGER`` writes:

   .. code-block:: text

      # BEGIN JARVIS MANAGED (see jarvis.gitignore.autoManage)
      .jarvis/logs/
      .jarvis/messages/
      .jarvis/state/
      .jarvis/heartbeat.yaml
      .jarvis/reminders.yaml
      jarvis-*
      !packages/*/assets/**
      # END JARVIS MANAGED

   The ``testdata/`` entries stay **outside** the region and remain
   hand-maintained. ``testdata/`` is a second workspace root inside this
   repository, used for Dev Host testing; the Jarvis instance that maintains
   this file is running at the repository root and only manages its own root
   (``REQ_CFG_IGNOREBLOCK`` AC-2). A Jarvis started *in* ``testdata/`` would
   maintain ``testdata/.gitignore`` instead. This is also the working
   demonstration of ``REQ_CFG_IGNOREBLOCK`` AC-5: user content adjacent to the
   region survives every rewrite.

   *Note: as above, editing* ``.gitignore`` *to reach this state once is
   Developer scope. Keeping it in that state afterwards is Jarvis's job, which
   is the point of the change.*


.. spec:: Removal of Hook Files Left by Earlier Versions
   :id: SPEC_CFG_HOOKCLEANUP
   :status: implemented
   :details: REQ_CFG_HOOKCLEANUP; REQ_CFG_FILEPREFIX
   :links: SPEC_CFG_WORKSPACEFILES

   **Description:**
   One function, ``removeLegacyHookFiles(workspaceRoot, log)`` in
   ``packages/core/src/engine/core/legacyHookFiles.ts``, removes the hook files
   that earlier versions generated. ``activate()`` calls it once for the first
   workspace folder when there is one; the call is not awaited on the path of the
   rest of the activation, and a rejection is caught and logged. It replaces the
   self-install, the teardown and the cleanup of superseded names of the removed
   hook specifications.

   **The closed list** (relative to the workspace root):

   .. code-block:: text

      .github/hooks/jarvis-hooks.json
      .github/hooks/jarvis-bridge.mjs
      .github/hooks/jarvis-port
      .github/hooks/bridge.mjs
      .github/hooks/port

   **Algorithm:**

   1. For each name of the list, remove the file with ``fs.promises.unlink``. An
      absent file (``ENOENT``) is the normal case and is ignored without a log
      entry.
   2. Any other error is logged once at warn level with the relative path and the
      message; the loop continues with the next name. The function never throws.
   3. When at least one file was removed, one info line names the removed files.
      A workspace that is already clean logs nothing.
   4. The directory ``.github/hooks/`` and every other file in it stay.

   **The list is explicit, never a pattern.** No wildcard, no extension test and
   no "looks like Jarvis" test: the prefix rule attributes only files that Jarvis
   generates, and a heuristic deletion in a directory that other tools share costs
   more than a stale file.

   **Ignore region and settings:** ``WORKSPACE_PATHS`` (``SPEC_CFG_PATHRESOLVER``)
   keeps the generic entry ``jarvis-*`` with its asset exception
   ``!packages/*/assets/**``: it marks the files that Jarvis generates into shared
   directories, for example the provisioned instruction files
   (``REQ_MOD_ACTORRULES`` AC-2), and is not specific to hooks. The setting ``jarvis.hooks.autoInstall``
   and the setting ``jarvis.touchedFiles.windowDays`` are removed from the
   manifest; a value that a user still has stored is ignored and is not migrated.

   **Left on disk:** the folder ``.jarvis/state/touched-files/`` of the removed
   touched-files function. It is transient, small and covered by the managed
   region through ``.jarvis/state/``; no function reads it any more.

   **Retirement:** the list is migration debt for workspaces that ran an earlier
   version. It can be retired when no such installation is supported; that is a
   decision of the Project Manager.

   **Acceptance Criteria:**

   * AC-1: With all five files present, the function removes all five and logs one
     info line.
   * AC-2: With none present, it removes nothing and logs nothing.
   * AC-3: Another file in ``.github/hooks/`` and the directory itself remain.
   * AC-4: A removal that fails with an error other than ``ENOENT`` is logged, the
     remaining names are still tried, and the function resolves.
   * AC-5: The manifest has no ``jarvis.hooks.*`` setting, and ``extension.ts``
     starts no listener and writes no hook file (``REQ_CFG_HOOKCLEANUP`` AC-6).


.. spec:: Loss-Free Relocation of Message Runtime State
   :id: SPEC_CFG_STATEMIGRATION
   :status: implemented
   :details: REQ_CFG_STATEMIGRATION; REQ_CFG_MSGDIR
   :links: SPEC_CFG_PATHRESOLVER; SPEC_MSG_QUEUESTORE

   **Description:**
   The three message files move to ``.jarvis/messages/`` while workspaces
   already hold pending data at the flat paths. This element specifies how that
   data reaches the new location without any of it being lost, duplicated, or
   requiring the user to act.

   **What rules out the two obvious mechanisms.**

   A *one-time move at activation* is unavailable: ``core`` and ``flow`` are separate extensions with no guaranteed activation order, so
   there is no single point at which the move can be performed before anyone
   reads.

   A *fallback read* — "read the new path; if absent, read the old" — is
   likewise unsafe, and for a reason the activation-order argument does not
   cover. Extensions are also upgraded independently, so an older ``flow``
   may run beside a newer ``core`` for an unbounded period and keep writing
   ``messages.json``. Under fallback semantics, ``core`` creates
   ``messages/queue.json`` once, and from that moment the older writer's
   messages are never read again. Nothing errors; the messages are simply never
   delivered. Fallback also never removes the old file, leaving it in place
   permanently under a name a previous version used — which
   ``US_CFG_WORKSPACEFILES`` AC-4 forbids.

   **Mechanism: union on read, write new, then remove.**

   Every read of a relocated file resolves both paths and returns their union.
   Every write goes to the new path only. Once a write has persisted a union
   that includes the old file's content, the old file is removed. The three
   steps happen inside one read-modify-write cycle, which is what makes the
   ordering safe without coordination between extensions:

   .. code-block:: typescript

      // Illustrative shape, not prescriptive code.
      function readWithMigration<T>(
        currentPath: string | undefined,
        legacyPath: string | undefined,
        parse: (raw: string) => T[],
        identity: (entry: T) => string,
      ): { entries: T[]; legacyPresent: boolean } {
        const current = readOrEmpty(currentPath, parse);
        const legacy = readOrEmpty(legacyPath, parse);
        if (legacy.length === 0 && !exists(legacyPath)) {
          return { entries: current, legacyPresent: false };   // steady state
        }
        const seen = new Set(current.map(identity));
        const merged = [...current];
        for (const e of legacy) {
          if (!seen.has(identity(e))) { seen.add(identity(e)); merged.push(e); }
        }
        return { entries: merged, legacyPresent: true };
      }

      // Writers only:
      function writeWithMigration<T>(currentPath, legacyPath, entries, legacyPresent) {
        ensureMessagesDir();
        writeAtomic(currentPath, entries);      // union is now durable
        if (legacyPresent) { tryUnlink(legacyPath); }   // best-effort
      }

   **Why removal comes after the write, and only after a union write.**
   Removing first would drop data if the write then failed. Removing after a
   write that did *not* include the old content would drop it just as
   effectively. The precondition is therefore not "a write happened" but "a
   write happened that carried the union" — a property of the cycle above, which
   is why the two functions are specified as a pair.

   **Identity and ordering per file:**

   .. list-table::
      :header-rows: 1
      :widths: 26 22 30 22

      * - File
        - Shape
        - Entry identity
        - Order after union
      * - ``messages/queue.json``
        - Array of ``QueuedMessage``
        - ``destination`` + ``sender`` + ``text`` + ``timestamp``
        - Ascending ``timestamp``
      * - ``messages/log.json``
        - Array of ``QueuedMessage``
        - Same tuple
        - Ascending ``timestamp``
      * - ``messages/autodelivery.json``
        - Array of session names
        - The name itself
        - Insertion order, duplicates dropped

   Identity is needed because removal is best-effort: if the ``unlink`` fails
   (file locked, permissions), the next read sees both files again and must not
   deliver the same message twice. Ordering by ``timestamp`` matters because the
   queue is consumed head-first and the log is displayed newest-first; a union
   that preserved file order would interleave the two sources arbitrarily.

   **Read-only consumers.** ``flow`` reads the audit log and writes nothing. It
   performs the union read and **never** removes the old file
   (``REQ_CFG_STATEMIGRATION`` AC-7): only a writer can establish the
   "union has been persisted" precondition, and a reader that deletes on the
   strength of having *read* the data would discard it if it never gets written.

   **Steady-state cost.** After the old file is gone, the union read is one
   ``existsSync`` on a path that is absent. No log line, no notification, no
   user-visible trace (``REQ_CFG_STATEMIGRATION`` AC-6). Migration that
   announces itself is migration the user has to think about.

   **Retirement.** The ``getLegacy*`` getters and the union path are removed
   only by an explicit decision in a future Change Document naming the release
   from which the flat paths are no longer read
   (``REQ_CFG_STATEMIGRATION`` AC-8). Until then this code looks dead and is
   not.


.. spec:: Managed .gitignore Region
   :id: SPEC_CFG_IGNOREMANAGER
   :status: implemented
   :details: REQ_CFG_IGNOREBLOCK; REQ_CFG_IGNOREAUTOMANAGE; REQ_CFG_IGNOREPATTERNS; REQ_CFG_GROUPS
   :links: SPEC_CFG_PATHRESOLVER; SPEC_CFG_WORKSPACEFILES; SPEC_CFG_MANIFEST

   **Description:**
   New module ``packages/core/src/engine/core/gitignoreManager.ts`` maintains a
   marked region in the workspace-root ``.gitignore``. It runs once per
   activation and on changes to ``jarvis.gitignore.autoManage``.

   This is the only place in Jarvis that writes a file the user authored and
   version-controls. Every design choice below follows from that: the region is
   labelled, confined, reversible, and silent when there is nothing to do.

   **Setting definition** (``contributes.configuration`` in
   ``packages/core/package.json``):

   .. code-block:: json

      {
        "jarvis.gitignore.autoManage": {
          "type": "boolean",
          "default": true,
          "scope": "resource",
          "description": "When true (default), Jarvis keeps a marked block in the workspace-root .gitignore listing the files it generates. Set to false to remove the block and stop managing it."
        }
      }

   The setting is defined here rather than in ``SPEC_CFG_MANIFEST``.
   ``SPEC_CFG_MANIFEST`` is a snapshot of the manifest
   as of the ``settings-cleanup`` CR and has not tracked the monorepo split; see
   the note under *Group placement* below.

   **Markers.**

   .. code-block:: text

      # BEGIN JARVIS MANAGED (see jarvis.gitignore.autoManage)
      # END JARVIS MANAGED

   The begin marker names the setting rather than the feature, because the
   question a reader has when they first meet these lines in a diff is not what
   they do but how to stop them (``REQ_CFG_IGNOREBLOCK`` AC-1). Both markers are
   ``.gitignore`` comments, so a Jarvis version the user has uninstalled leaves
   nothing that changes git's behaviour beyond the entries themselves.

   **Region parsing.**

   .. code-block:: typescript

      const BEGIN = '# BEGIN JARVIS MANAGED (see jarvis.gitignore.autoManage)';
      const END = '# END JARVIS MANAGED';

      type Region =
        | { kind: 'absent' }
        | { kind: 'found'; begin: number; end: number }
        | { kind: 'malformed'; reason: string };

      function locateRegion(lines: string[]): Region {
        const begins = lines.flatMap((l, i) => l.trim() === BEGIN ? [i] : []);
        const ends = lines.flatMap((l, i) => l.trim() === END ? [i] : []);
        if (begins.length === 0 && ends.length === 0) { return { kind: 'absent' }; }
        if (begins.length !== 1 || ends.length !== 1) {
          return { kind: 'malformed', reason: `${begins.length} begin / ${ends.length} end markers` };
        }
        if (ends[0] < begins[0]) {
          return { kind: 'malformed', reason: 'end marker precedes begin marker' };
        }
        return { kind: 'found', begin: begins[0], end: ends[0] };
      }

   **Malformed means refuse, not repair** (``REQ_CFG_IGNOREBLOCK`` AC-7).
   Duplicated or unbalanced markers usually mean a merge conflict was resolved
   by hand, or the file was concatenated from two projects. The region's
   boundary is then genuinely unknown, and every repair strategy — first begin,
   outermost pair, last marker wins — deletes user content in some arrangement.
   Jarvis logs once and leaves the file alone; the cost is an unmanaged file,
   and the user can fix it with the markers in front of them.

   **Maintenance.**

   .. code-block:: typescript

      export function applyGitignore(): void {
        const root = workspaceRootIfGitRepo();
        if (!root) { return; }                        // AC-8: not a git working tree

        const managed = vscode.workspace
          .getConfiguration('jarvis.gitignore')
          .get<boolean>('autoManage', true);

        const file = path.join(root, '.gitignore');
        const existing = fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : undefined;

        if (existing === undefined && !managed) { return; }

        const eol = detectEol(existing);              // AC-6
        const lines = existing === undefined ? [] : existing.split(/\r?\n/);
        const region = locateRegion(lines);

        if (region.kind === 'malformed') {
          log.warn(`[Jarvis] .gitignore: ${region.reason} — managed block left untouched`);
          return;
        }

        const next = managed
          ? withRegion(lines, region, configPaths.getIgnoreEntries())
          : withoutRegion(lines, region);

        const rendered = next.join(eol);
        if (rendered === existing) { return; }        // AC-4: no write when current
        fs.writeFileSync(file, rendered, 'utf8');
      }

   ``withRegion`` replaces the lines strictly between the markers when the
   region exists, and otherwise appends marker/entries/marker at the end of the
   file. ``withoutRegion`` removes the markers and everything between them, and
   is a no-op when the region is absent. Neither touches any other line, which
   is what makes ``REQ_CFG_IGNOREBLOCK`` AC-5 hold by construction rather than
   by care.

   **The comparison is the whole idempotency mechanism.** ``rendered ===
   existing`` is checked against the file's bytes, not against a model of what
   Jarvis last wrote. A user who reorders their own entries, or whose editor
   trims trailing whitespace, therefore still sees no write on the next
   activation. Comparing against remembered state would have required storing
   it somewhere, and that store would itself be runtime state that can go stale
   (``REQ_CFG_IGNOREBLOCK`` AC-4, AC-11).

   **Line endings** (``REQ_CFG_IGNOREBLOCK`` AC-6). ``detectEol`` returns the
   dominant ending of the existing content and ``\n`` for a file being created.
   A content-changing write (region create, update, or removal) normalises the
   entire file to the majority ending. When no content change occurs, the
   ``rendered === existing`` equality check suppresses the write, so a
   mixed-ending file whose region is already current is left untouched —
   normalisation happens only as a side effect of a write the user's
   configuration requested, never as a standalone whole-file diff.

   **Which extension writes** (``REQ_CFG_IGNOREBLOCK`` AC-10). ``core`` only.
   ``flow``, ``recorder`` and ``kanban`` activate in the same
   workspace in no guaranteed order; two of them rewriting one file can
   interleave and leave it duplicated or truncated. They generate paths the
   region covers, so those paths are declared in ``core``'s ``WORKSPACE_PATHS``
   (``SPEC_CFG_PATHRESOLVER``) — the coupling is deliberate and is the price of
   having a single writer. A package adding a generated path adds it there;
   there is no second list to keep in step.

   **Git detection** (``REQ_CFG_IGNOREBLOCK`` AC-8). ``workspaceRootIfGitRepo``
   returns the first workspace folder when it contains a ``.git`` entry, and
   ``undefined`` otherwise — ``.git`` is a directory in a normal clone and a
   file in a worktree or submodule, so existence is tested, not directory-ness.
   Writing a ``.gitignore`` into a folder that is not version-controlled would
   create a file with no effect and no explanation.

   **Configuration change listener.** ``onDidChangeConfiguration`` on
   ``jarvis.gitignore.autoManage`` re-runs ``applyGitignore()``. Both directions
   are the same call: ``true`` → ``false`` removes the region, ``false`` →
   ``true`` writes it back. Without the listener the user would toggle the
   setting and see nothing happen until the next window reload, and would
   reasonably conclude the setting does not work.

   **Group placement.** The setting lives in the ``Gitignore`` group of
   ``contributes.configuration``. The core manifest contributes exactly the
   seven groups of ``REQ_CFG_GROUPS`` (Actors, Messages, Prompt Templates,
   Heartbeat, Reminders, Gitignore, Updates), and ``SPEC_CFG_MANIFEST`` holds
   the full array; add-on settings live in their own packages' manifests.

   **Design notes:**

   * The module holds no state between calls; ``applyGitignore()`` is safe to
     call repeatedly and from either trigger.
   * Failure is contained: the whole body is wrapped so that an I/O error is
     logged and activation continues (``REQ_CFG_IGNOREBLOCK`` AC-9). A
     ``.gitignore`` that could not be updated is an inconvenience; an
     activation that aborts over it is a broken extension.
   * The file is never deleted, even when removal empties it
     (``REQ_CFG_IGNOREAUTOMANAGE`` AC-7). Jarvis cannot distinguish a file it
     created from one the user created and then emptied, and only one of those
     two mistakes is recoverable.
   * Multi-root workspaces use ``workspaceFolders[0]``, consistent with
     ``getJarvisDir()``. Jarvis already treats the first folder as *the*
     workspace root everywhere else; introducing a second convention here would
     put the region and the files it covers in different folders.

   **Acceptance Criteria:**

   * AC-1: ``packages/core/package.json`` contributes
     ``jarvis.gitignore.autoManage`` as a boolean with default ``true`` and
     scope ``resource``.
   * AC-2: With no ``.gitignore`` present and the setting ``true``, activation
     creates one containing exactly the markers and
     ``configPaths.getIgnoreEntries()``, LF-terminated.
   * AC-3: With a ``.gitignore`` present and no region, activation appends the
     region and leaves every pre-existing line unchanged.
   * AC-4: With a region whose entries differ from ``getIgnoreEntries()``,
     activation replaces only the lines between the markers.
   * AC-5: With a region already matching, activation performs no write —
     verifiable by file modification time.
   * AC-6: With duplicated or unbalanced markers, activation writes nothing and
     logs once.
   * AC-7: With the setting ``false``, the region and its markers are removed
     and the rest of the file is byte-identical; the file itself remains.
   * AC-8: Toggling the setting at runtime applies the corresponding change
     without a window reload.
   * AC-9: In a workspace folder with no ``.git`` entry, and with no workspace
     open, nothing is read or written and activation completes normally.
   * AC-10: Only ``packages/core`` contains this module; no other package reads
     or writes the region.
   * AC-11: ``getIgnoreEntries()`` covers every ``transient`` entry of
     ``WORKSPACE_PATHS`` and no ``durable`` one — in particular
     ``.jarvis/actors/`` is absent from the region.

