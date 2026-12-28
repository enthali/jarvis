Modular Delivery User Stories
=============================

.. story:: Install Only the Capabilities I Need
   :id: US_MOD_INSTALL
   :status: implemented
   :tracked_by: AREA_DISTRIBUTION
   :priority: required

   **As a** Jarvis User,
   **I want** to install only the capabilities I need — a lean core
   (sessions, messaging, reminders, heartbeat) with optional capability add-ons,
   **so that** my workspace isn't cluttered with views, settings, and tools I
   don't use.

   **Context:**
   Today everything ships in one extension. A user who only wants agent
   coordination still carries PIM (email/tasks/calendar/categories), the
   recorder, and MCP — with their views, settings, and tools present in the
   workspace. Splitting Jarvis into a kind-agnostic core plus opt-in add-ons
   lets a user install just the core and add the rest on demand, exactly as they
   would install any extension. Concrete add-ons (PIM, recorder, MCP) are
   identified at the requirement/specification level.

   **Acceptance Criteria:**

   * AC-1: Installing the core alone provides sessions, messaging, reminders,
     and heartbeat, fully functional.
   * AC-2: With the core alone, there is **zero** surface for any uninstalled
     add-on — no views, settings, commands, or tools for features that are
     not installed.
   * AC-3: Optional capability add-ons can be installed on top of the core to
     light up their respective features.
   * AC-4: Each add-on works independently — installing one does not require
     another (except the core dependency).
   * AC-5: Existing users keep their data and current workflows across the
     transition — no manual migration of entities, messages, or settings.
   * AC-6: Each capability bundle is a separately installable extension; the
     add-ons depend on the core and cannot be installed without it.
   * AC-7 (``module-skill-provisioning`` CR): When a module ships bundled Copilot
     Skill or Instructions assets, installing the module places those assets in
     the workspace's ``.github/`` tree automatically — no manual setup required.


.. story:: Module Copilot Asset Self-Provisioning
   :id: US_MOD_SKILL_PROVISION
   :status: implemented
   :tracked_by: AREA_DISTRIBUTION
   :priority: required
   :links: US_MOD_INSTALL

   **As a** Jarvis User,
   **I want** the bundled Copilot Skill and Instructions files of a module I
   install to be placed automatically in my workspace's ``.github/skills/`` and
   ``.github/instructions/`` on activation, and kept current as I update the
   module,
   **so that** I get the right AI guidance without any manual setup.

   **Context:**
   Today, Copilot Skills and Instructions for Jarvis modules must either be
   hand-authored per-repo or installed via the syspilot manual installer agent
   (which is syspilot-specific). This story covers the runtime primitive:
   a module bundles its own AI guidance assets inside its VSIX and
   self-installs them from there — no network fetch, no user action.

   **Acceptance Criteria:**

   * AC-1: On activation, a module that ships bundled Skill and/or Instructions
     assets writes them into the workspace's ``.github/skills/`` and
     ``.github/instructions/`` without requiring any user action.
   * AC-2: Only the installing module's own namespaced assets are ever written
     or removed — user-authored files and other modules' files are never touched.
   * AC-3: If the module has been updated and a previously-bundled asset no
     longer exists in the new bundle, that asset is removed from the workspace
     on next activation (no orphans).
   * AC-4: Running activation again with identical bundle content produces no
     writes and no removals (idempotent).
   * AC-5: If no workspace folder is open, no action is taken and no error is
     surfaced to the user.
   * AC-6: Where a module chooses to make provisioning optional, turning it off
     removes the files that module previously installed, and turning it back on
     restores them on the next activation.
   * AC-7: When Actors work in Git worktrees of the workspace, the module's
     bundled assets are also available in those worktrees without manual setup,
     respecting opt-out and leaving user files in every location untouched.
   * AC-8: Users can selectively enable or disable individual provisioned
     instructions, skills, or entire asset namespaces per workspace through a
     central setting without turning off all provisioning globally; disabling
     an asset removes any Jarvis-managed copy and leaves user files untouched,
     and re-enabling it restores the provisioned asset.
   * AC-9: Every available provisioned instruction and skill from Core and
     installed add-on modules is directly discoverable and individually
     toggleable in the workspace settings without needing to know or type
     asset identifiers.
   * AC-10: When a user toggles an individual provisioned asset whose
     destination already holds a user-owned file, Jarvis leaves that file
     untouched and surfaces a visible explanation; Core and add-on settings do
     not present redundant namespace-wide Auto Provision toggles competing with
     the individual asset controls, while existing explicit opt-outs remain
     honoured.


.. story:: Actor Behavioural Rules Delivered With the Product
   :id: US_MOD_ACTORRULES
   :status: implemented
   :tracked_by: AREA_DISTRIBUTION
   :priority: required
   :links: US_MOD_SKILL_PROVISION; US_ACTOR_ACTORS

   **As a** Jarvis User,
   **I want** the actor behavioural rules (kernel, memory discipline, authoring
   discipline) to arrive and stay current with the Jarvis extension itself, for
   every workspace in which I run actors,
   **so that** every actor in every one of my workspaces behaves consistently
   without me copying instruction files between repositories by hand.

   **Context:**
   These three files are currently hand-maintained per repository. Four
   repositories carry near-identical copies that have already drifted, and
   nothing detects the drift — an actor in one workspace can be operating under
   a materially different kernel than an actor in another. The files are now
   MIT-licensed, so shipping them inside ``jarvis-core`` is possible; the
   provisioning primitive (``US_MOD_SKILL_PROVISION``) already exists and needs
   no extension.

   The rules govern *actors* specifically, not the whole core module — core is
   also heartbeat, messaging, and sessions. A workspace that uses Jarvis without
   actors has no use for them.

   **Acceptance Criteria:**

   * AC-1: The three actor rule files are delivered by the Jarvis extension
     itself; no manual copying between repositories is required.
   * AC-2: Updating the extension updates the rules, so all workspaces that
     receive them converge on one version.
   * AC-3: The rules arrive in a workspace by default, without any per-workspace
     setup. A user whose workspace does not run actors can opt out, and that
     workspace then holds none of these files.
   * AC-4: Opting out removes the files the extension installed, and leaves
     anything it did not install untouched.
   * AC-5: The rules are recognisable as product-managed rather than
     hand-authored, so nobody edits the workspace copy expecting it to survive.
   * AC-6: The core actor behavioural rules are version-control agnostic and
     impose no Git commit or push requirements, so they apply equally in Git
     and non-Git workspaces.


.. story:: Know the Readiness of Jarvis Extensions
  :id: US_MOD_READINESS
  :status: implemented
  :tracked_by: AREA_DISTRIBUTION
  :priority: required
  :links: US_MOD_INSTALL; US_REL_MARKETPLACE

   **As a** Jarvis User,
   **I want** the maturity, limitations, and availability of a Jarvis extension
   to be stated clearly,
   **so that** I can decide whether to install or rely on it.

   **Acceptance Criteria:**

   * AC-1: Jarvis PIM is identified as ``ALPHA``, and users are told that
     email triage is not provided by Jarvis PIM; it remains in an externally
     maintained skill that is not part of a Jarvis PIM release.
   * AC-2: The Jarvis Syspilot extension is retired: its package is removed
     from the repository, and no future Syspilot VSIX is built, released on
     GitHub, or published to the Marketplace. The User unpublishes the
     Marketplace listing in a later Release Contract; existing installations
     are not removed.
   * AC-3: The Jarvis Suite is no longer supported: its package is removed from
     the repository, and no future Suite VSIX is built, released on GitHub, or
     published to the Marketplace. The User unpublishes the Marketplace listing;
     the extension ID and statistics remain, and existing installations are
     not removed. Previously published GitHub assets and permanent removal of
     the extension ID are outside this decision.


.. story:: Tell Jarvis Tools Apart From Other Tools
   :id: US_MOD_TOOLREF
   :status: implemented
   :tracked_by: AREA_DISTRIBUTION
   :priority: required
   :links: US_MOD_INSTALL

   **As a** Jarvis User,
   **I want** every Jarvis tool reference and description to name the Jarvis
   package that owns the tool, wherever Jarvis tools appear next to the tools of
   other extensions,
   **so that** neither I nor the model I work with can take a generic reference
   such as ``#task`` or ``#category`` for a tool of another extension, nor the
   other way round.

   **Context:**
   The chat tool picker, ``#`` references and CLI listings show a tool by its
   reference name and description. Two Jarvis references, ``task`` and
   ``category``, are generic words that other extensions can use as well, and
   the other Jarvis references name no package.

   **Acceptance Criteria:**

   * AC-1: Every Language Model Tool of a Jarvis package is referenced by a name
     that begins with ``jarvis_`` and the owning package, so no reference
     coincides with that of another extension or of another Jarvis package.
   * AC-2: The description of every such tool begins with the owning package,
     so a listing shows where the tool comes from.
   * AC-3: What a tool does, what it accepts, and the identifier under which
     it is registered stay as they were; only how users and models refer to a
     tool and recognise it changes.
   * AC-4: A prompt that still uses a former reference no longer finds its
     tool. Maintained documentation and shipped assets name the new references.


.. story:: Actors Find Deferred Jarvis Tools
   :id: US_MOD_TOOLSEARCH
   :status: implemented
   :tracked_by: AREA_DISTRIBUTION
   :priority: required
   :links: US_MOD_ACTORRULES; US_MOD_TOOLREF

   **As an** Actor,
   **I want** to search for a Jarvis tool that is not loaded before I treat it
   as missing,
   **so that** mail, Kanban and messaging work does not stall because a tool
   was only deferred.

   **Context:**
   The host can defer tools until they are searched for. A tool that is not in
   the loaded list is then not necessarily absent, and an Actor that reports it
   as unavailable stops work that would have succeeded.

   **Acceptance Criteria:**

   * AC-1: The guidance an Actor receives tells it to search for a Jarvis tool
     that is not currently loaded before relying on it being missing.
   * AC-2: That guidance tells the Actor to report a Jarvis tool as unavailable
     only after the search did not find it.
   * AC-3: The advice reaches every workspace with the Jarvis assets that
     already guide the Actor for messaging, mail and Kanban boards, and costs
     no extra setup.
