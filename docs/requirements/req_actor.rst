Actor Requirements
==================

.. note::
  Requirements for the Actor, the only kind of persistent participant in
  Jarvis. The Actor is
  defined by three unique capabilities (ADR-12): **persistent context**
  (``context.md``), **message addressability** (heartbeat/reminder through
  the existing queue), and **loose session binding** (swappable chat
  session). All requirements use the ``ACTOR`` theme.

.. req:: Actor Storage Convention
   :id: REQ_ACTOR_SCHEMA
   :status: implemented
   :priority: mandatory
   :implements: US_ACTOR_ACTORS

   **Description:**
   An Actor SHALL be identified on disk by an ``actor.yaml`` file inside a
   direct child folder of ``jarvis.actors.folder`` (default
   ``.jarvis/actors/``), or inside a direct child folder of the group folder of
   a worktree (``REQ_ACTOR_WORKTREE``). It is the leaf marker of the ACTORS tree
   (``REQ_ACTOR_TREE``) and is not bound to a kind registry.

   **Acceptance Criteria:**

   * AC-1: The ``actor.yaml`` schema SHALL require exactly one field:
     ``name`` (string, minLength 1).
   * AC-2: The schema SHALL allow one optional field: ``summary`` (string).
     A legacy ``agent`` property SHALL remain accepted by the schema,
     described as deprecated and ignored; Jarvis ignores its value and
     never writes it. An Actor's agent is identified by the Actor name
     (``REQ_ACTOR_WHOAMI`` AC-1).
   * AC-3: ``additionalProperties`` SHALL be set to ``false``. No
     legacy-kind fields (``dates``, ``kind``, etc.) SHALL be permitted.
   * AC-4: A JSON Schema file ``schemas/actor.schema.json`` (draft-07)
     SHALL describe the schema.
   * AC-5: ``package.json`` ``contributes.yamlValidation`` SHALL include an
     entry binding ``actor.yaml`` to ``./schemas/actor.schema.json``.
   * AC-6: When an Actor is created through Jarvis (``REQ_ACTOR_CREATE``,
     ``REQ_ACTOR_CREATETOOL``), the new folder name SHALL be the verbatim
     input ``name`` value (no slug transformation, no lower-casing). For a root
     Actor this matches the ``name`` written to ``actor.yaml``; for a worktree
     Actor ``actor.yaml`` SHALL hold ``<name>@<worktree>``
     (``REQ_ACTOR_WORKTREE`` AC-1). This creation
     convention does not invalidate manually placed ``actor.yaml`` files
     whose folder and YAML names differ.
   * AC-7: The internal scanner key of an Actor and the ``id`` field in its
     ``jarvis_listActors`` entry SHALL be the absolute path to that Actor's
     ``actor.yaml`` file, not its
     folder or ``context.md``. This path is derived from the file location;
     ``actor.yaml`` SHALL NOT contain an ``id`` field. Actors SHALL come
     from the discovery of ``REQ_ACTOR_WORKTREE`` AC-2.
     Actor names SHALL be unique within their location (the root or one
     worktree): two Actors of one location with the same YAML ``name`` are
     a misconfiguration, not a supported case. The same name in different
     locations is supported and is told apart by the address
     (``REQ_ACTOR_ADDRESS``). Jarvis's own creation paths
     SHALL NOT produce one (``REQ_ACTOR_CREATE`` AC-3,
     ``REQ_ACTOR_CREATETOOL`` AC-7); a duplicate can only come from a
     manual ``actor.yaml`` edit. The ACTORS view still shows
     both folders, but every address-based function (message destination and
     sender validation, heartbeat destinations, agent file maintenance,
     prompt injection, activity indicator, Kanban owner
     resolution) SHALL refuse to act on the ambiguous name rather than pick
     one (``REQ_ACTOR_WHOAMI`` AC-5). When a message
     send is refused because its destination or sender name is ambiguous,
     the user SHALL see an error notification naming the name and the
     folders that carry it; the other functions refuse without a
     notification.

.. req:: Actor Message Addressability
  :id: REQ_ACTOR_ACTIVATION
  :status: approved
  :priority: mandatory
  :implements: US_ACTOR_ACTORS
  :links: REQ_ACTOR_SCHEMA; REQ_AUT_HEARTBEAT_RESOLVER_REUSE; REQ_MSG_REMINDERS_DELIVER; REQ_MSG_QUEUE; REQ_MSG_AUTODELIVER_CONFIG

  **Description:**
  An Actor SHALL be a valid destination for messages from heartbeat jobs
  and reminders even when its chat session is not already open. Message
  delivery, not the sender, controls notification.

  **Acceptance Criteria:**

   * AC-1: A heartbeat job or reminder addressed to a discoverable Actor
     under ``jarvis.actors.folder`` SHALL resolve to that Actor and queue a
     message without requiring an already-open chat session.
   * AC-2: Neither heartbeat nor reminder SHALL directly open a chat session
     or change the Actor destination's auto-delivery preference. The existing
     message-delivery workflow SHALL notify automatically only when that
     preference is enabled; otherwise the queued message SHALL remain
     available for manual notification. When the user or the delivery
     workflow opens the Actor's session, its own ``context.md`` SHALL be
     available for resumption.
   * AC-3: Heartbeat and reminder destinations SHALL resolve Actors
     through direct-child Actor discovery. The existing unified destination resolver
     (``REQ_AUT_HEARTBEAT_RESOLVER_REUSE`` AC-1..AC-3) SHALL include this
     Actor source, with no parallel enumeration. Delivery SHALL reuse the
     existing heartbeat scheduler, reminder store, and message delivery
     mechanisms; no second Actor-only scheduler or reminder store SHALL be
     introduced.

.. req:: Actor Session Binding
   :id: REQ_ACTOR_BINDING
   :status: approved
   :priority: mandatory
   :implements: US_ACTOR_ACTORS
   :links: REQ_ACTOR_SCHEMA; REQ_ACTOR_WHOAMI

   **Description:**
   An Actor's identity and memory SHALL remain independent of the lifetime
   of any one VS Code chat session.

   **Acceptance Criteria:**

   * AC-1: Neither closing or restarting a bound chat session nor any Jarvis
     function SHALL delete, change, migrate or rename the ``actor.yaml`` or the
     ``context.md`` of an existing Actor. ``context.md`` is written only by the
     Actor itself; Jarvis writes the initial files only when it creates a new
     Actor (``DES_ACTOR_CREATE`` AC-1).
   * AC-2: A replacement session SHALL be able to bind to the same Actor
     without changing its on-disk identity or memory.
   * AC-3: Once bound, the replacement session SHALL know that Actor
     through the Actor's own agent (``REQ_ACTOR_WHOAMI`` AC-3); the former
     session SHALL NOT be treated as the Actor's permanent identity.

.. req:: ACTORS Tree View
   :id: REQ_ACTOR_TREE
   :status: implemented
   :priority: mandatory
   :implements: US_ACTOR_TREE; US_EXP_SIDEBAR
   :links: REQ_ACTOR_SCHEMA; REQ_EXP_REACTIVECACHE; REQ_CFG_SCANINTERVAL; REQ_CFG_FOLDERPATHS; REQ_EXP_TREEREFRESH

   **Description:**
   A TreeView SHALL display the Actors found in direct child folders of
   ``jarvis.actors.folder``, and the Actors of worktrees grouped by worktree
   (``REQ_ACTOR_WORKTREE``), as the ACTORS view of the Jarvis Explorer.

   **Acceptance Criteria:**

   * AC-1: The view SHALL appear in the ``jarvis-explorer`` sidebar
     container. Its title SHALL read ``<workspace name> Actors``, where
     ``<workspace name>`` is the name of the first workspace folder.
   * AC-2: The view SHALL list the direct child folders of
     ``jarvis.actors.folder`` that contain an ``actor.yaml`` file, and the Actors
     of the worktree groups as ``REQ_ACTOR_WORKTREE`` AC-2 and AC-3 say. It
     SHALL NOT descend into the folder of an Actor and shows no grouping node
     other than the worktree groups.
   * AC-3: Each Actor node SHALL have label equal to the Actor's display name:
     for a root Actor, the ``actor.yaml`` ``name`` field (fallback: folder name
     when the file is missing, unparseable, or has no ``name``); for a worktree
     Actor, ``<local name>@<worktree>`` (``REQ_ACTOR_WORKTREE`` AC-3, AC-9).
     Tooltip SHALL equal ``summary`` (or empty), and ``contextValue`` SHALL be
     ``jarvisActor``.
   * AC-4: By default, Actor nodes SHALL be sorted alphabetically by their
     label, case-insensitive, in the order of ``REQ_ACTOR_WORKTREE`` AC-3.
     When another sort mode is selected (AC-14), Actor nodes SHALL follow
     the active sort mode of AC-14.
   * AC-5: Changing ``jarvis.actors.folder`` SHALL trigger an immediate
     rescan of the view (reactive-cache pattern of ``REQ_EXP_REACTIVECACHE``).
   * AC-6: A change to an Actor's ``actor.yaml`` content SHALL be reflected
     in the view after the next scan.
   * AC-7: The view SHALL refresh via the ``jarvis.rescan`` command and the
     periodic background rescan, whose interval is ``jarvis.scanInterval``
     (``REQ_CFG_SCANINTERVAL``).
   * AC-8: The view's title bar SHALL show a ``$(refresh)`` button bound to
     ``jarvis.rescan``.
   * AC-9: The view's title bar SHALL offer VS Code's Collapse All action.
     It SHALL only collapse expanded nodes — no node is removed, reordered,
     or reloaded, and no click command fires.
   * AC-10: Clicking an Actor node SHALL invoke ``jarvis.openActorSession``
     (``REQ_COM_OPEN``). Actor nodes are expandable
     (``REQ_ACTOR_FILES_TREE``); clicking the label still opens the session,
     clicking the expand arrow only expands or collapses.
   * AC-11: No kind categories, filter buttons, or archive feature SHALL be
     introduced for this view. Moving a folder out of the direct children of the
     root or of a worktree group (including into a nested folder) or deleting it
     is ordinary filesystem management; it is then no longer discovered as an
     Actor.
   * AC-12: If ``jarvis.actors.folder`` cannot be resolved (e.g. no
     workspace open), the view SHALL show an empty state, not an error.
   * AC-13: The view SHALL use the ``jarvis.actors.folder`` setting
     (default ``.jarvis/actors/``, ``REQ_CFG_FOLDERPATHS``) and introduce no
     further setting.
   * AC-14: The view's title bar SHALL offer a single cycling button in one
     slot that rotates through three sort modes — ``alphabetical`` (default),
     ``priority-alpha``, and ``priority-recent`` — showing a distinct icon and
     a tooltip that states both the active mode and the mode that clicking
     switches to:

     a. ``alphabetical``: alphabetical by label (case-insensitive).
     b. ``priority-alpha``: primary order by icon/status priority
        (``error`` > ``waiting`` > ``working`` > ``mark`` > ``indicator`` >
        ``idle``, ranking higher optional ``priority`` first within marks and
        within indicators per ``REQ_ENG_ACTORMARK`` /
        ``REQ_ENG_ACTORINDICATOR``), secondary order alphabetical
        (case-insensitive).
     c. ``priority-recent``: primary order by the same icon/status priority,
        secondary order by most recent session activity descending
        (``SessionSummary.modifiedAt`` tracked per Actor), tertiary order
        alphabetical (case-insensitive) for missing or equal timestamps.

     Sorting SHALL apply within root Actors and within each worktree group,
     keeping root Actors above worktree groups (worktree group order
     unchanged). The active sort mode SHALL persist per workspace in
     ``workspaceState`` across reloads, migrating any legacy boolean
     ``sortByPriority`` state (``true`` → ``priority-alpha``; ``false`` or
     unset → ``alphabetical``).

.. req:: Create Actor Command
   :id: REQ_ACTOR_CREATE
   :status: implemented
   :priority: mandatory
   :implements: US_ACTOR_CREATE
   :links: REQ_ACTOR_SCHEMA; REQ_ACTOR_TREE; REQ_ACTOR_CREATETOOL; REQ_ACTOR_WHOAMI; REQ_COM_OPEN; REQ_AUT_LISTMODELS

   **Description:**
   A ``+`` (``$(add)``) icon in the ACTORS view title bar SHALL create a new
   Actor. The command SHALL use the same creation routine as
   ``jarvis_createActor`` (``REQ_ACTOR_CREATETOOL`` AC-2), so both entry
   points produce identical files.

   **Acceptance Criteria:**

   * AC-1: A ``$(add)`` icon in the ACTORS view title bar SHALL trigger
     the command ``jarvis.newActor``. The command SHALL NOT appear in
     the Command Palette. It SHALL open the name InputBox directly
     (AC-2).
   * AC-2: The command SHALL show an InputBox for the Actor name. Invalid
     names SHALL be rejected with inline ``validateInput`` feedback using
     the name rules of ``REQ_ACTOR_CREATETOOL`` AC-5.
   * AC-3: Before creating, the command SHALL rescan the actors folder and
     then check whether the direct child path ``<actorsFolder>/<name>/``
     exists on disk, including a folder without ``actor.yaml``, or whether
     an Actor with that ``name`` already exists in the root
     (``REQ_ACTOR_SCHEMA`` AC-7). If either holds, the command SHALL show
     an error notification naming the existing folder and abort without
     modifying the filesystem. The command creates root Actors only
     (``REQ_ACTOR_WORKTREECREATE`` AC-9).
   * AC-4: The command SHALL then show an InputBox for the summary, which
     becomes the description of the Actor. A blank value (empty or only white
     space) SHALL be rejected with inline ``validateInput`` feedback; the
     summary cannot be skipped.
   * AC-5: The command SHALL then show the model picker of AC-11 and create
     the Actor via the shared creation routine (``REQ_ACTOR_CREATETOOL``
     AC-2) with the entered name and summary. The chosen model, if any, goes
     to the agent (AC-6).
   * AC-6: The command SHALL NOT show an agent picker. After file creation
     (before the rescan) it SHALL ensure the Actor's agent
     (``REQ_ACTOR_WHOAMI`` AC-4).
   * AC-7: After the agent is ensured, an immediate rescan SHALL be
     triggered so the new Actor appears in the ACTORS view without a manual
     refresh.
   * AC-8: If the user cancels the name InputBox, the summary InputBox or the
     model picker, the command SHALL exit without side effects (no folder, no
     file written).
   * AC-9: After creation, when ``jarvis.actors.openSessionOnCreate`` is
     ``true``, the command SHALL show the new Actor's chat as a click on it
     does (``REQ_COM_OPEN`` AC-6).
   * AC-10: The setting ``jarvis.actors.openSessionOnCreate`` SHALL be a
     boolean in the Actors settings group, default ``true``. Its description
     SHALL state the trade-off: opening directly lets the user start working
     with the new Actor; turning it off keeps the current chat in focus,
     e.g. when creating several Actors in a row. The setting governs both
     this command and ``REQ_ACTOR_CREATETOOL`` AC-9.
   * AC-11: After the summary, the command SHALL show a picker whose first
     entry is "No model" and whose other entries are the language models
     available at that moment, taken from the list of ``jarvis_listModels``
     (``REQ_AUT_LISTMODELS``): the ``model`` value with its vendor. Choosing
     "No model" SHALL leave the agent without a ``model`` line; choosing a model
     SHALL write it (``REQ_ACTOR_WHOAMI`` AC-14). When the list cannot be
     obtained, the picker SHALL offer only "No model" and the failure SHALL be
     logged at ``warn`` level.
   * AC-12: The shared creation routine (``REQ_ACTOR_CREATETOOL`` AC-2) SHALL
     seed every new Actor's ``context.md`` with a ``## Actor-Skills`` section
     immediately after the heading and summary, placing the read-in-full
     instruction (``DES_ACTOR_CREATE``) directly under that heading before any
     skill descriptions.

.. req:: Actor Identity via Own Agent
   :id: REQ_ACTOR_WHOAMI
   :status: implemented
   :priority: required
   :implements: US_ACTOR_WHOAMI
   :links: REQ_ACTOR_SCHEMA; REQ_ACTOR_AGENT_DISCOVERY

   **Description:**
   Every Actor SHALL have exactly one chat agent of its own, identified by
   the Actor name. Jarvis SHALL keep the Actor's name and the location of its
   ``context.md`` in that agent, so that the Actor knows both in every
   session without a tool call. The requirement ID
   is kept for traceability from the former ``jarvis_whoAmI`` tool.

   **Acceptance Criteria:**

   * AC-1: The Actor's agent SHALL be the agent whose front matter ``name``
     equals the Actor's canonical name — the bare name for a root Actor and
     ``<name>@<worktree>`` for a worktree Actor (agent identity per
     ``REQ_ACTOR_AGENT_DISCOVERY`` AC-3), whatever its file name is.
   * AC-2: When no agent carries that name, Jarvis SHALL create
     ``.github/agents/<Actor canonical name>.agent.md`` in the working folder
     of the Actor (``REQ_ACTOR_WORKTREE`` AC-4) whose front matter holds
     ``name: "<Actor canonical name>"`` (so ``<name>@<worktree>.agent.md`` for
     a worktree Actor, avoiding collision with a tracked ``<name>.agent.md``).
   * AC-3: Jarvis SHALL maintain exactly two lines directly after the front
     matter of the Actor's agent file. Line 1 SHALL read
     ``You act as Actor <Actor canonical name>``. Line 2 SHALL read ``Your context memory is
     <path of context.md>. Read it and the files it references directly
     if you did not do that already or after a compaction; open deeper links only
     when needed.`` The path SHALL be
     relative to the workspace for a root Actor and the absolute path for a
     worktree Actor, whose ``context.md`` lies outside its working folder
     (``REQ_ACTOR_WORKTREE`` AC-5). Jarvis SHALL NOT
     change anything else in the file.
   * AC-4: Before Jarvis creates an Actor (``REQ_ACTOR_CREATE`` AC-6,
     ``REQ_ACTOR_CREATETOOL`` AC-6), opens an Actor's session, or delivers a
     message into it (``REQ_ACTOR_INITPROMPT`` AC-6), it SHALL ensure that
     AC-2 and AC-3 hold: create the agent when it is missing, restore the
     two lines when they are absent or different. Only then SHALL it set the
     Actor's agent mode. The check runs at these points and not at
     extension startup, so activation is not slowed. All three points SHALL
     call one and the same routine; none implements its own variant.
   * AC-5: When the address of the Actor is carried by more than one Actor
     (``REQ_ACTOR_SCHEMA`` AC-7), Jarvis SHALL NOT create or change an agent
     for it. When the working folder of the Actor does not exist
     (``REQ_ACTOR_WORKTREE`` AC-6), Jarvis SHALL NOT create or change one
     either.
   * AC-6: When ``<Actor name>.agent.md`` exists but its front matter
     ``name`` differs from the Actor name, Jarvis SHALL NOT change that file
     and SHALL NOT treat it as the Actor's agent. It SHALL show a warning
     notification naming the file.
   * AC-7: Jarvis SHALL NOT delete agent files. When an Actor is renamed, the
     agent of the new name is created at the next check (AC-4) and the agent
     file of the former name stays.
   * AC-8: Jarvis SHALL NOT copy persona content into the agent file. The
     Actor's persona is referenced from its ``context.md`` and read as text,
     so several Actors may share one persona.
   * AC-9: Whether a project tracks or ignores the agent files in version
     control is the project's concern: Jarvis restores the two lines of AC-3
     whenever the check of AC-4 runs.
   * AC-10: The tool ``jarvis_whoAmI`` SHALL NOT be registered as Language
     Model or MCP tool, and ``whoAmI`` SHALL NOT appear in the Chat tool
     picker.
   * AC-11: The Actor kernel instructions delivered by Jarvis
     (``REQ_MOD_ACTORRULES``) SHALL NOT tell an Actor to call
     ``jarvis_whoAmI``.
   * AC-12: The Actor kernel instructions delivered by Jarvis SHALL NOT contain
     an Identity section, because the Actor's agent already carries its name
     and the location of its ``context.md`` (AC-3). The section's removal is
     what ``DES_ACTOR_WHOAMI`` AC-10 pins; a mention of the word "identity"
     elsewhere in the text is not such a section.
   * AC-13: The front matter of an agent file that Jarvis creates SHALL hold a
     ``description`` and, only when the creation names a model (AC-14), a
     ``model`` line. The ``description`` SHALL be the summary of the Actor on
     one line, and the Actor name when the summary is empty, because the Agent
     Host lists only agent files that have a description
     (``REQ_COM_CHATNAME`` AC-5). The same rule gives the ``description`` that
     Jarvis adds to an existing agent file that has none.
   * AC-14: The ``model`` line SHALL be written only when Jarvis creates the
     agent file during an explicit creation of the Actor
     (``REQ_ACTOR_CREATE`` AC-11, ``REQ_ACTOR_CREATETOOL`` AC-11). It holds the
     ``model`` value of an entry of the model list of ``jarvis_listModels``.
     Every other creation of an agent file, such as for an existing Actor
     whose chat is opened or to which a message is delivered, SHALL omit
     ``model``, SHALL NOT query the model list and SHALL NOT depend on it.
     An existing agent file keeps every ``model`` entry and all other content,
     and a later change of the model list SHALL NOT cause a check or a rewrite
     of the ``model`` line.

.. req:: Programmatic Actor Creation Tool
   :id: REQ_ACTOR_CREATETOOL
   :status: implemented
   :priority: required
   :implements: US_ACTOR_CREATETOOL
   :links: REQ_ACTOR_SCHEMA; REQ_ACTOR_WHOAMI; REQ_COM_OPEN; REQ_ACTOR_TREE; REQ_AUT_LISTMODELS

   **Description:**
   A Language Model and MCP tool ``jarvis_createActor`` SHALL create an
   Actor under ``jarvis.actors.folder``. Its creation routine is shared with
   the ACTORS "+" command (``REQ_ACTOR_CREATE``).

   **Acceptance Criteria:**

   * AC-1: The tool SHALL be registered whenever ``jarvis.actors.folder`` is
     resolvable at activation time and SHALL appear in the Chat tool picker
     with ``toolReferenceName`` ``jarvis_core_createActor``. Inputs: ``name``
     and ``summary`` (required), ``model`` and ``initialMessage`` (optional),
     ``worktree`` and ``createWorktree`` (optional, ``REQ_ACTOR_WORKTREECREATE``).
     A caller that still passes ``agent`` SHALL NOT be rejected; the value has
     no effect.
   * AC-2: On a successful create, the shared creation routine SHALL:

     a. create ``<actorsFolder>/<name>/`` with the verbatim ``name`` as
        folder name;
     b. write ``actor.yaml`` with ``name`` and ``summary``;
     c. write ``context.md`` containing ``# <name>`` followed by a blank
        line and the summary.

     The tool SHALL return ``{ created: true, path: "<workspace-relative
     Actor folder>" }``.
   * AC-3: After creation, the tool SHALL trigger a rescan so the ACTORS
     view shows the new Actor within 2 seconds without a manual action.
   * AC-4: When ``initialMessage`` is provided and the Actor was created,
     the tool SHALL enqueue it with the Actor's ``name`` as destination and
     ``"jarvis_createActor"`` as sender, before returning.
   * AC-5: The tool SHALL validate ``name`` before any filesystem operation.
     An empty value, any of ``/ \ : * ? " < > | @``, a null or control
     character, ``.`` or ``..``, a Windows reserved device name (``CON``,
     ``PRN``, ``AUX``, ``NUL``, ``COM1``–``COM9``, ``LPT1``–``LPT9``,
     case-insensitive), or the reserved shared-skills directory name
     ``skills`` (case-insensitive) SHALL raise an error ``"invalid actor name:
     <reason>"``.
   * AC-6: After the files are written, the shared creation routine SHALL
     ensure the Actor's agent (``REQ_ACTOR_WHOAMI`` AC-4). The tool takes no
     ``agent`` input to validate.
   * AC-7: The tool SHALL rescan the actors folder before this check. When
     the Actor folder (``<actorsFolder>/<name>/``, or
     ``<actorsFolder>/<worktree>/<name>/`` with ``worktree``) already exists, or an
     Actor with that ``name`` already exists in that location
     (``REQ_ACTOR_SCHEMA`` AC-7), the
     tool SHALL return ``{ created: false, reason: "actor "<name>" already
     exists; no action taken", path: "<workspace-relative folder of the
     existing Actor or path>" }`` without modifying any file, enqueuing any
     message, or opening any session.
   * AC-8: If no workspace folder is open, the tool SHALL raise an error
     whose message begins with ``"jarvis_createActor: no workspace open"``,
     distinct from the ``"invalid actor name:"`` prefix.
   * AC-9: After a successful create (``created: true``), when
     ``jarvis.actors.openSessionOnCreate`` is ``true`` (``REQ_ACTOR_CREATE``
     AC-10), the tool SHALL show the new Actor's chat as a click on it does
     (``REQ_COM_OPEN`` AC-6). Errors from opening SHALL be logged at
     ``warn`` level and SHALL NOT make the tool fail.
   * AC-10: The tool SHALL validate ``summary`` before any filesystem
     operation. A missing value, an empty one or one of only white space SHALL
     raise an error ``"invalid actor summary: <reason>"``.
   * AC-11: When ``model`` is given, the tool SHALL check it against the
     language models available at that moment (the ``model`` values of
     ``jarvis_listModels``, ``REQ_AUT_LISTMODELS``) after the check of AC-7 and
     before any file is written or message is queued. A value that is not in
     the list, also when the list is empty, SHALL raise an error that starts
     with ``"model not available:"``, names the value and lists the available
     models. When the list cannot be obtained, the tool SHALL raise a different
     error that starts with ``"jarvis_createActor: model catalog not
     available"``. In both cases nothing is created or queued. When ``model``
     is not given, the tool SHALL NOT query the list, and the agent file gets
     no ``model`` line. A valid model goes to the agent as
     ``REQ_ACTOR_WHOAMI`` AC-14 says.

.. req:: Agent Discovery
   :id: REQ_ACTOR_AGENT_DISCOVERY
   :status: implemented
   :priority: required
   :implements: US_ACTOR_ACTORS; US_ACTOR_FILES_TREE

   **Description:**
   The agents of a working folder SHALL be determined at runtime by scanning
   ``.github/agents/`` in that folder (the workspace, or the folder of a
   worktree), so that an Actor's agent can be found by name
   (``REQ_ACTOR_WHOAMI`` AC-1).

   **Acceptance Criteria:**

   * AC-1: Discovery SHALL scan all ``*.agent.md`` files in
     ``.github/agents/`` of the working folder it is asked for, which is the
     workspace root unless an Actor of a worktree asks
     (``REQ_ACTOR_WORKTREE`` AC-4).
   * AC-2: A file is included UNLESS its YAML frontmatter explicitly
     contains ``user-invocable: false``. Files without that key, without
     frontmatter, or with ``user-invocable: true`` SHALL be included.
   * AC-3: The agent identity SHALL be the frontmatter ``name`` value
     trimmed of surrounding whitespace when it is a non-empty string;
     otherwise the file basename without the ``.agent.md`` suffix (e.g.
     ``syspilot.cm.agent.md`` → ``syspilot.cm``). This identity is matched
     against the Actor name (``REQ_ACTOR_WHOAMI`` AC-1) and used as the chat
     ``mode`` parameter.
   * AC-4: If ``.github/agents/`` does not exist or is unreadable, discovery
     SHALL return an empty list without error.
   * AC-5: The returned list SHALL be sorted alphabetically by identity.
   * AC-6: Discovery SHALL run on demand (session open, message delivery); no
     persistent cache is kept.

.. req:: Actor Session Initialization Prompt
   :id: REQ_ACTOR_INITPROMPT
   :status: implemented
   :priority: required
   :implements: US_ACTOR_ACTORS; US_COM_NAME
   :links: REQ_ACTOR_AGENT_DISCOVERY; REQ_ACTOR_WHOAMI

   **Description:**
   Every new chat created for an Actor SHALL receive an
   initialization prompt that names the Actor and its ``context.md`` and
   establishes the memory discipline, and SHALL be written to in the Actor's own
   agent.

   **Acceptance Criteria:**

   * AC-1: A setting ``jarvis.agentSession.initPromptTemplate`` (string,
     scope ``window``, Prompt Templates settings group) SHALL hold the prompt
     template. Its default is the built-in prompt of
     ``DES_ACTOR_INITPROMPT``.
   * AC-2: The placeholders ``${name}`` (Actor name) and ``${contextPath}``
     (absolute path of the Actor's ``context.md``) SHALL be substituted at
     send time. Any other placeholder, including a former ``${kind}``, SHALL
     be left as-is.
   * AC-3: An empty or absent setting SHALL fall back to the built-in
     default, not to an empty prompt.
   * AC-4: The built-in default SHALL remain short by omitting memory rules
     already carried by the Actor memory instruction file (when a user opts
     out of provisioning that instruction file, chats receive only this short
     prompt unless customized via ``jarvis.agentSession.initPromptTemplate``).
     It SHALL address the session as the Actor by name, give the absolute
     ``context.md`` path as an inline code span, instruct the agent to read it
     at session start, instruct it to ensure ``context.md`` has a
     ``## Actor-Skills`` section near the top (creating one if missing) with
     the read-in-full instruction of ``DES_ACTOR_INITPROMPT`` immediately
     under the heading and before any skill descriptions while preserving all
     existing skill links without losing or duplicating entries, and preserve
     the non-duplicated ``Decision / Finding / Next`` structure in one concise
     line.
   * AC-5: The prompt SHALL be sent only when Jarvis creates the chat of an
     Actor (``REQ_COM_CHATNAME`` AC-1), once per created chat. It SHALL NOT be
     re-sent to an existing chat.
   * AC-6: Before Jarvis creates the chat of an Actor, or opens it or delivers
     into it, it SHALL ensure the Actor's agent (``REQ_ACTOR_WHOAMI`` AC-4). The
     agent is carried by every text that Jarvis writes into the chat
     (``REQ_COM_INJECT`` AC-3). When the agent could not be ensured
     (``REQ_ACTOR_WHOAMI`` AC-5, AC-6), no agent is passed.
.. req:: Actors in Git Worktrees
   :id: REQ_ACTOR_WORKTREE
   :status: implemented
   :priority: required
   :implements: US_ACTOR_WORKTREES
   :links: REQ_ACTOR_SCHEMA; REQ_ACTOR_TREE

   **Description:**
   An Actor SHALL be able to belong to one worktree of the Git repository of the
   workspace. In this text the **root** is the workspace folder of the window and
   a **worktree** is named by the name of its folder. Jarvis finds the folder of
   a worktree next to the root, at ``<root parent>/<root name>.worktrees/<worktree>``.
   An Actor that belongs to no worktree is a root Actor.

   **Acceptance Criteria:**

   * AC-1: A root Actor SHALL be stored as before, at
     ``<actorsFolder>/<name>/actor.yaml``. An Actor of a worktree SHALL be stored
     at ``<actorsFolder>/<worktree>/<name>/actor.yaml``. The actors folder is the
     one of the root (``jarvis.actors.folder``); a worktree has none of its own.
   * AC-2: A direct child folder of the actors folder that contains
     ``actor.yaml`` SHALL be a root Actor, and discovery SHALL NOT descend into
     it. A direct child folder that contains no ``actor.yaml`` SHALL be the group
     of the worktree with that folder name; its direct child folders that
     contain ``actor.yaml`` SHALL be the Actors of that worktree. No deeper level
     is visited.
   * AC-3: The ACTORS view SHALL show the root Actors first and then one group
     node for each worktree that has at least one Actor. The group node SHALL be
     labelled ``@<worktree>`` (so worktree groups are distinct from root Actors)
     and SHALL contain the Actor nodes of that worktree, each labelled
     ``<name>@<worktree>``. Root Actors, groups and the Actors of a group are
     each sorted alphabetically by label, case-insensitive. A group node SHALL
     open no chat and offer no Actor action.
   * AC-4: The chat of a root Actor SHALL work in the root, and the chat of a
     worktree Actor SHALL work in the folder of its worktree, in the same way
     (``REQ_COM_CHATNAME`` AC-2). The agent file of an Actor SHALL be in
     ``.github/agents/`` of that working folder (``REQ_ACTOR_AGENT_DISCOVERY``
     AC-1).
   * AC-5: The ``context.md`` of a worktree Actor SHALL be in its Actor folder
     under the actors folder of the root, so that the memory of all Actors is in
     one place.
   * AC-6: When the folder of the worktree of an Actor does not exist, the Actor
     SHALL stay in the ACTORS view and SHALL still receive messages. Opening its
     chat SHALL show an error that names the missing folder and SHALL create
     neither a chat nor an agent file.
   * AC-7: An Actor of a worktree SHALL be unique by its name within that
     worktree, and a root Actor within the root (``REQ_ACTOR_SCHEMA`` AC-7). The
     same name in two locations is supported (``REQ_ACTOR_ADDRESS``).
   * AC-8: A worktree name SHALL NOT equal the folder name of a root Actor, and
     a root Actor SHALL NOT be created with the folder name of a worktree group,
     because both would be the same folder.
   * AC-9: In a root Actor's ``actor.yaml``, a ``name`` containing ``@`` SHALL
     stay visible in the ACTORS view and have no address. In a worktree group
     ``<worktree>`` (whose folder name contains no ``@``), an ``actor.yaml``
     ``name`` of ``<local>@<worktree>`` (where ``<local>`` is non-empty and
     contains no ``@``) and a hand-written bare ``<local>`` (no ``@``) SHALL
     both be accepted as the canonical identity ``<local>@<worktree>``; any
     other ``name`` containing ``@`` (such as a mismatched ``@<other>`` suffix)
     and any Actor under a group folder whose name contains ``@`` SHALL stay
     visible in the ACTORS view and have no address
     (``REQ_ACTOR_ADDRESS`` AC-1); no message reaches it.

.. req:: Create an Actor in a Worktree
   :id: REQ_ACTOR_WORKTREECREATE
   :status: implemented
   :priority: required
   :implements: US_ACTOR_WORKTREES; US_ACTOR_CREATETOOL
   :links: REQ_ACTOR_WORKTREE; REQ_ACTOR_CREATETOOL

   **Description:**
   The tool ``jarvis_createActor`` SHALL create an Actor in a worktree of the
   repository of the workspace, and SHALL create a missing worktree only when it
   is asked to. The creation of a worktree is a Git operation of Jarvis on the
   repository of the User; Jarvis never changes or removes a worktree that
   exists.

   **Acceptance Criteria:**

   * AC-1: The tool SHALL accept two more optional inputs: ``worktree`` (string)
     and ``createWorktree`` (boolean, default ``false``). Without ``worktree`` the
     Actor is created in the root, as before. ``createWorktree`` ``true`` without
     ``worktree`` SHALL raise an error that starts with ``"invalid worktree:"``.
   * AC-2: The tool SHALL validate ``worktree`` before any file is written. It
     SHALL apply the name rules of ``REQ_ACTOR_CREATETOOL`` AC-5 and SHALL also
     reject ``@``, and a violation SHALL raise an error ``"invalid worktree name:
     <reason>"``. The rule of ``REQ_ACTOR_WORKTREE`` AC-8 SHALL raise the same
     error.
   * AC-3: A worktree exists when Git lists the folder of
     ``REQ_ACTOR_WORKTREE`` as a worktree of the repository of the root. An
     existing worktree SHALL be used whether ``createWorktree`` is ``true`` or
     not.
   * AC-4: When the worktree does not exist and ``createWorktree`` is not
     ``true``, the tool SHALL raise an error that starts with ``"worktree not
     found:"`` and names the folder. Nothing is created.
   * AC-5: When the worktree does not exist and ``createWorktree`` is ``true``,
     the tool SHALL create it with ``git worktree add --detach`` for that folder,
     run in the root. A failure of Git, such as no repository, no Git, or a folder
     that exists but is no worktree, SHALL raise an error that starts with
     ``"worktree creation failed:"`` and carries the reason Git gave. Nothing else
     is created.
   * AC-6: The tool SHALL create a worktree only after every other check has
     passed: the validation of the inputs, the check that no Actor of that name
     exists in that worktree (``REQ_ACTOR_WORKTREE`` AC-7) and the check of the
     model. A call that is refused for one of these reasons SHALL leave no new
     worktree behind.
   * AC-7: When an Actor of that name exists in that worktree, or its folder
     exists, the result SHALL be ``created: false`` with no side effect, as in
     ``REQ_ACTOR_CREATETOOL`` AC-7. An Actor of the same name in the root or in
     another worktree SHALL NOT prevent the creation.
   * AC-8: After the worktree exists, creation SHALL write the files (with
     ``name: "<name>@<worktree>"`` in ``actor.yaml`` and heading
     ``# <name>@<worktree>`` in ``context.md``), ensure the
     agent ``<name>@<worktree>.agent.md`` in the working folder of the worktree
     (``REQ_ACTOR_WHOAMI`` AC-4),
     queue ``initialMessage`` for the address of the new Actor
     (``REQ_ACTOR_ADDRESS`` AC-2), rescan and open the chat as for a root Actor
     (``REQ_ACTOR_CREATETOOL`` AC-3, AC-4 and AC-9).
   * AC-9: The ``jarvis.newActor`` command SHALL create root Actors only. The
     Jarvis extension API creates an Actor in a worktree through the same tool
     (``invokeTool('jarvis_createActor', ...)``) with the same inputs.

.. req:: Actor Addresses
   :id: REQ_ACTOR_ADDRESS
   :status: implemented
   :priority: mandatory
   :implements: US_ACTOR_WORKTREES; US_COM_SEND; US_COM_SENDER; US_COM_FIND
   :links: REQ_ACTOR_WORKTREE; REQ_ACTOR_SCHEMA; REQ_MSG_WSREGISTRY

   **Description:**
   Every Actor SHALL have one address that tells the root Actors and the Actors
   of each worktree apart, and Jarvis SHALL use that address in every place where
   an Actor is named: the tools, the queue, the lists of destinations, the
   views. The **location** of an Actor is the root or one worktree.

   **Acceptance Criteria:**

   * AC-1: An address SHALL have one of three forms: ``name`` (bare),
     ``name@worktree`` and ``name@`` (the root, named explicitly). Local Actor
     names and worktree names passed to Jarvis creation contain no ``@``
     (``REQ_ACTOR_CREATETOOL`` AC-5, ``REQ_ACTOR_WORKTREECREATE`` AC-2). An
     Actor that fails the naming rule of ``REQ_ACTOR_WORKTREE`` AC-9 has no
     address.
   * AC-2: The **canonical address** SHALL be the bare name for a root Actor
     and ``name@worktree`` for a worktree Actor. The fields ``destination`` and
     ``sender`` of a queue entry, the entries of the auto-delivery list and the
     entries of the message log SHALL hold canonical addresses only, and they
     SHALL be used as the identity of an Actor without being resolved again. The
     bare name of a root Actor is the form that these files already hold, so
     existing entries stay valid and no migration is needed.
   * AC-3: When an Actor sends, a bare address SHALL name the Actor of that name
     in the location of the sending Actor; ``name@`` SHALL name the root Actor;
     ``name@worktree`` SHALL name the Actor of that worktree. There SHALL be no
     fallback: a bare name never reaches an Actor of another location, also when
     it is the only Actor of that name.
   * AC-4: An address that names no Actor SHALL fail with an error that names the
     value and lists the valid addresses, and nothing is queued. The listed
     addresses SHALL be in the form of AC-6 for the sending Actor, so that each
     can be used as it stands. An address that names several Actors, because a
     location holds two Actors of the same name, SHALL be refused as
     ``REQ_ACTOR_SCHEMA`` AC-7 says.
   * AC-5: A sender that is no Actor chat, such as a heartbeat job, a reminder, an
     add-on or the creation of an Actor with ``initialMessage``, has the root as
     its location. Its destination SHALL be resolved by AC-3 and stored in the
     canonical form. A destination that names no Actor SHALL be handled as that
     sender handles it today (``REQ_AUT_HEARTBEAT_INVALID_STEP_BEHAVIOR``,
     ``DES_ENG_API`` AC-8).
   * AC-6: Jarvis SHALL return an address to an Actor in a form usable
     unchanged by that caller: any worktree Actor ALWAYS as ``name@worktree``
     (regardless of caller), a root Actor seen by a worktree Actor as
     ``name@``, and a root Actor seen by a root Actor as the bare ``name``.
     This SHALL hold for the sender in direct delivery preambles and
     for the Actors returned by ``jarvis_listActors``. Each returned address
     can be passed unchanged to ``jarvis_sendMessage``. A sender that is no
     Actor is returned as stored. In a workspace without worktree Actors every
     returned value equals the one returned before.
   * AC-7: A reply to the sender in a direct delivery preamble SHALL reach
     the Actor that sent the message, also when the location of the replying Actor
     has an Actor of the same name.
   * AC-8: The Actor of a chat SHALL be the Actor whose canonical name
     (``name`` for a root Actor, ``name@worktree`` for a worktree Actor) equals
     the title of the chat and whose working folder is the working folder of
     the chat (``REQ_COM_CHATNAME`` AC-2). A tool call SHALL NOT take the
     sender, the location or the inbox from its input (``REQ_COM_CAPABILITY``
     AC-5).
   * AC-9: The Messages view, the message-flow diagram, the requeue of a message
     and the delivery of waiting messages SHALL name an Actor by its canonical
     address and SHALL find its chat from it.
   * AC-10: Cross-workspace addresses SHALL use the form
     ``<actor>[@<worktree>]:<workspace>`` (or ``<actor>@:<workspace>`` for the
     root of ``<workspace>``), where ``<workspace>`` is a registered workspace
     ``name`` or ``id`` (``REQ_MSG_WSREGISTRY``). Local addresses (no ``:``)
     keep the rules of AC-1..AC-7 unchanged. Before queuing a cross-workspace
     message, Jarvis SHALL validate the destination Actor against the target
     workspace's ``actorsFolder`` (including when that workspace is offline) and
     SHALL record the sender as ``<callerCanonicalAddress>:<sourceWorkspace>``
     (using the source workspace's ``id`` when its basename collides with
     another registered workspace) so the receiver can reply unchanged via
     ``jarvis_sendMessage``. Cross-workspace ``sender`` values containing ``:``
     SHALL be preserved unchanged in direct delivery preambles.

.. req:: Actor Node Context Menu
   :id: REQ_ACTOR_CONTEXTACTIONS
   :status: approved
   :priority: optional
   :implements: US_ACTOR_CONTEXTACTIONS
   :links: REQ_ACTOR_TREE; REQ_COM_OPEN

   **Description:**
   Right-clicking an Actor node (``contextValue`` ``jarvisActor``) SHALL show
   actions for its chat, its folder, and its path.

   **Acceptance Criteria:**

   * AC-1: **Open** SHALL invoke ``jarvis.openActorSession``
     (``REQ_COM_OPEN``), identical to clicking the node.
   * AC-2: **Reveal in Explorer**, **Reveal in File Explorer**, and **Open
     in Terminal** SHALL reveal the Actor folder via the built-in commands
     ``revealInExplorer``, ``revealFileInOS``, and ``openInTerminal``
     (working directory = Actor folder).
   * AC-3: **Copy Path** and **Copy Full Path** SHALL both copy the absolute
     OS path of the Actor folder to the clipboard.
   * AC-4: These commands SHALL NOT appear in the Command Palette.

.. req:: Reset an Actor's Chat
   :id: REQ_ACTOR_SESSIONRESET
   :status: implemented
   :priority: optional
   :implements: US_ACTOR_SESSIONRESET
   :links: REQ_ACTOR_CONTEXTACTIONS; REQ_ACTOR_BINDING; REQ_COM_OPEN; REQ_COM_CHATNAME

   **Description:**
   Right-clicking an Actor node (``contextValue`` ``jarvisActor``) SHALL offer
   **Delete Chat Session...**, which deletes the Agent Host sessions that make up
   the chat of that Actor (``REQ_COM_CHATNAME`` AC-2, AC-3) and every trace of
   them in Jarvis and in the editor, and nothing else.

   **Acceptance Criteria:**

   * AC-1: The command ``jarvis.resetActorSession`` SHALL appear on Actor nodes
     only and SHALL NOT appear in the Command Palette.
   * AC-2: Before it changes anything, the command SHALL ask for confirmation in
     a modal dialog that names the Actor. When the state of the Actor is Working
     or Waiting (``REQ_COM_STATE``), the text SHALL say that a turn is running or
     waiting for input and is lost. Cancelling or dismissing the dialog SHALL
     leave sessions, editor tabs and Jarvis state unchanged.
   * AC-3: After confirmation, every editor tab that shows one of those sessions
     SHALL be closed; a tab is matched by the editor address of the session, never
     by its label.
   * AC-4: After the tabs are closed, each of those sessions SHALL be disposed on
     the Agent Host. A session that the host no longer knows counts as disposed.
   * AC-5: Disposing SHALL remove the sessions from Jarvis state and refresh the
     ACTORS tree at once, so the node shows no state of the deleted chat; it
     SHALL NOT depend on the host announcing the removal.
   * AC-6: The command SHALL NOT create, change or delete the ``actor.yaml``, the
     ``context.md``, any memory or other file of the Actor, or any queued message.
   * AC-7: Clicking or opening the Actor after the reset SHALL create a fresh chat
     (``REQ_COM_OPEN`` AC-2).
   * AC-8: When the Actor has no chat, the command SHALL show an information
     message and call nothing on the host. While the client has no connection to
     the Agent Host, it SHALL show a message that says so and change nothing. When
     disposing fails for a reason other than an unknown session, the command SHALL
     show an error with the reason; the tabs stay closed and the sessions that
     were not disposed stay known.

.. req:: Actor File Children
   :id: REQ_ACTOR_FILES_TREE
   :status: implemented
   :priority: mandatory
   :implements: US_ACTOR_FILES_TREE
   :links: REQ_ACTOR_TREE; REQ_ACTOR_AGENT_DISCOVERY; REQ_ACTOR_WHOAMI; REQ_MSG_EDITORPLACEMENT

   **Description:**
   Actor nodes SHALL be expandable into a "Context" category (always) that
   recursively mirrors the Actor's own folder, followed by the Actor's other
   children and finally its recent-file nodes (governed by
   ``REQ_ACTOR_RECENTFILES``). The tree
   SHALL NOT show an "Agent" category.

   **Acceptance Criteria:**

   * AC-1: Every Actor node SHALL have ``collapsibleState = Collapsed``.
   * AC-2: An Actor node's children SHALL be, in order: a "Context" category
     node (always), an optional "Automations" category node
     (``REQ_ACTOR_AUTOMATIONS``), the folders contributed by installed
     add-ons (for example Tasks, unchanged), an optional ``Today`` node,
     and an optional collapsed "Older" node for all earlier active days
     (``REQ_ACTOR_RECENTFILES``). "Context" and "Automations" SHALL be
     ``Collapsed`` and independently expandable.
   * AC-3: The "Context" category SHALL list the Actor folder recursively:
     every file and subfolder, sorted alphabetically (files and folders
     interleaved), including hidden (dot-prefixed) entries. Subfolders SHALL
     be expandable and recurse by the same rule.
   * AC-4: An Actor node SHALL NOT have an "Agent" category or any child for
     the Actor's agent file, whether or not an agent file whose identity
     equals the Actor name exists (``REQ_ACTOR_WHOAMI`` AC-1); agent
     discovery itself is unchanged (``REQ_ACTOR_AGENT_DISCOVERY``).
   * AC-5: File and folder children SHALL show their full absolute path
     (forward slashes) as tooltip.
   * AC-6: Clicking a file child SHALL open it: ``.md`` files
     (case-insensitive, including ``context.md``) as
     rendered Markdown Preview; other files in VS Code's standard preview
     mode. Both SHALL target the Docs column (column 2,
     ``REQ_MSG_EDITORPLACEMENT`` AC-2) on first open; a file already open in
     another column SHALL be focused in place (``REQ_MSG_EDITORPLACEMENT``
     AC-4).
   * AC-7: ``contextValue`` SHALL be ``jarvisActorFileCategory:context``
     for the Context category,
     ``jarvisActorFileFolder`` for folders (``Collapsed``),
     ``jarvisActorFile:transcript`` for transcript files (``*.txt`` under a
     ``transcripts/`` path segment, case-insensitive, ``collapsibleState = None``),
     and ``jarvisActorFile`` for all other files (``collapsibleState = None``).
   * AC-8: Right-clicking a file child SHALL show **Open** (same as clicking
     it), **Copy Path** (absolute path of the containing folder), **Copy
     Full Path** (absolute path of the file), and **Copy File Name** (bare
     file name). These commands SHALL NOT appear in the Command Palette.
   * AC-9: File children SHALL be shown whether or not the file still exists
     at click time.
   * AC-10: The "Context" listing SHALL be recomputed on every expansion (no
     scanner cache) and refresh with the wider tree (periodic rescan or
     ``jarvis.rescan``); a dedicated file-system watcher is not required.


.. req:: Actor Recent Files Nodes
   :id: REQ_ACTOR_RECENTFILES
   :status: implemented
   :priority: optional
   :implements: US_ACTOR_RECENTFILES
   :links: REQ_ACTOR_TREE; REQ_ACTOR_FILES_TREE; REQ_COM_CLIENT

   **Description:**
   Expanding an Actor node in the ACTORS tree SHALL lazily read the Actor's
   AHP session history and append at most two recent-file nodes after all
   other children of the Actor node ("Context", "Automations" when present,
   and add-on contributed folders) — a "Today" node and one "Older" node holding every
   earlier active day, both collapsed — displaying existing files touched by
   structured file tools. The nodes are always on: no setting SHALL switch
   them off, narrow the range of days, or hide files of the Actor's own
   context folder. No hooks and no Jarvis-owned cache or store SHALL be
   introduced.

   **Acceptance Criteria:**

   * AC-1: Expanding an Actor node SHALL read the Actor's session history
     lazily from the Agent Host in read-only mode (never creating a chat or
     restoring an archived chat). When the Agent Host is disconnected, the
     Actor has no chat, or no qualifying existing files exist, no
     recent-file nodes SHALL be appended and no error SHALL be raised.
   * AC-2: Only structured file-tool calls (``view``, ``edit``, ``create``)
     carrying a valid ``path`` string in ``toolInput`` SHALL be extracted;
     malformed ``toolInput``, missing or non-string ``path``, and non-file or
     shell-command tool calls SHALL be skipped silently without failing the
     tree. Best-effort shell-command parsing SHALL NOT be performed.
   * AC-3: The nodes SHALL use the same data source for the whole chat
     history, with no day limit, and SHALL be:

     a. A node for today's local calendar day, labelled ``Today``, with the
        description ``N file(s)``, a tooltip showing the full ``YYYY-MM-DD``
        date, the ``folder-library`` codicon, and
        ``collapsibleState = Collapsed``. It SHALL be omitted when no
        existing file was touched today.
     b. A single ``Older`` node after today's node (or in its place
        when today's node is omitted), with the
        ``folder-library`` codicon, ``collapsibleState = Collapsed``, and a
        description showing the total count of earlier active days (``N day`` /
        ``N days``). It SHALL contain every earlier local calendar day that
        has at least one existing touched file, newest first, with each day
        labelled ``YYYY-MM-DD`` (description ``N file(s)``, ``calendar``
        codicon, ``collapsibleState = Collapsed``), grouped as follows relative
        to the local calendar date of today:

        - Earlier days in the current month appear directly under ``Older``.
        - Earlier days in earlier months of the current year are grouped under
          collapsible ``YYYY-MM`` month nodes (``calendar`` codicon, description
          ``N day`` / ``N days``), ordered newest month first.
        - Earlier days in earlier years are grouped under collapsible ``YYYY``
          year nodes (``calendar`` codicon, description ``N month`` /
          ``N months``) containing their ``YYYY-MM`` month nodes, ordered newest
          year and newest month first.

        All month and year nodes start collapsed. ``Older`` SHALL be omitted
        when no earlier active day exists. The number of days is not capped.
        Days dated after today SHALL NOT be shown anywhere (the stored history
        is not changed).
     c. No flat ``Touched`` node and no other date node SHALL appear directly
        under the Actor node, and no setting SHALL control these nodes.

   * AC-4: Each candidate file path SHALL be checked for existence on disk on
     expansion; missing files SHALL be omitted. Files located inside the
     Actor's own context folder SHALL be shown like any other file.
   * AC-5: Multiple touches of the same file (case-insensitive on Windows)
     within a day SHALL collapse to one file node whose plain-string tooltip
     lists the full file path followed by each recorded touch in
     chronological order with 24-hour local time (``HH:MM``) and action kind
     (``view``, ``edit``, ``create``).
   * AC-6: Under today's node and each earlier day node, files inside the
     Actor's working folder SHALL be arranged in a relative folder tree with
     compact single-child folder chains (for example ``src/engine/actors``),
     and existing files outside the Actor's working folder SHALL be grouped
     under an "External" node.
   * AC-7: Each recent-file leaf node SHALL set ``resourceUri`` to
     ``vscode.Uri.file(filePath)`` (enabling VS Code file icons, Git
     decorations, and custom editors) and open via ``vscode.open`` on that
     ``resourceUri``. Its ``contextValue`` SHALL be ``jarvisActorRecentFile``,
     and right-clicking it SHALL offer **Open With...**, **Reveal in
     Explorer**, and **Reveal in File Explorer** (none of which appear in the
     Command Palette).
   * AC-8: While a subscription to the Actor's chat is open and the Actor
     node has been expanded, incoming ``chat/toolCallComplete`` notifications
     for that chat SHALL refresh the Actor's recent-file nodes live without
     introducing a persistent cache.


.. req:: Actor Automations Node
   :id: REQ_ACTOR_AUTOMATIONS
   :status: implemented
   :priority: optional
   :implements: US_MSG_REMINDERS; US_AUT_HEARTBEAT
   :links: REQ_ACTOR_TREE; REQ_ACTOR_FILES_TREE; REQ_COM_AUTOMATIONS

   **Description:**
   Each Actor node in the ACTORS tree SHALL show that Actor's Reminders and
   Heartbeats together under one foldable ``Automations`` node backed by the
   shared AHP automations adapter (``REQ_COM_AUTOMATIONS``).

   **Acceptance Criteria:**

   * AC-1: When an Actor has at least one Reminder or Heartbeat in
     ``AhpAutomationsPort`` (matched by canonical Actor address/name), the
     Actor node SHALL include a foldable ``Automations`` category node
     (``collapsibleState = Collapsed``, ``contextValue = jarvisActorAutomations``)
     showing the count of automations in its description. When the Actor has no
     automations or AHP automations are unavailable, the ``Automations`` node
     SHALL be omitted with no error.
   * AC-2: Expanding ``Automations`` SHALL list both Reminders and Heartbeats
     belonging to that Actor: Reminders with icon ``$(bell)`` and inline cancel
     action (``contextValue = jarvisReminder``); Heartbeats with icon
     ``$(pulse)`` (active) or ``$(debug-pause)`` (paused) and inline
     pause/resume and cancel actions (``contextValue = heartbeatJob`` /
     ``heartbeatJobPaused``).
   * AC-3: Changes reported by ``AhpAutomationsPort.onChanged`` SHALL refresh
     the ACTORS tree live so added, re-armed, paused, resumed, completed, or
     cancelled automations appear or disappear without manual reload.
   * AC-4: Inclusion of Reminders and Heartbeats under an Actor's
     ``Automations`` node SHALL be independently controlled by two boolean
     settings — ``jarvis.reminders.showInActorTree`` (default ``true``) and
     ``jarvis.heartbeat.showInActorTree`` (default ``true``). When a setting is
     ``false``, entries of that kind SHALL be omitted from the ``Automations``
     node (and the ``Automations`` node itself SHALL be omitted when zero
     visible entries remain for that Actor). Changing either setting SHALL
     refresh the ACTORS tree live without reload and SHALL NOT disable either
     feature or stop, cancel, or suppress scheduling or delivery.


.. req:: Actor-Skills Convention (Shared and Private)
   :id: REQ_ACTOR_SKILLS
   :status: implemented
   :priority: optional
   :implements: US_ACTOR_SKILLS
   :links: REQ_MOD_ACTORRULES

   **Description:**
   Jarvis SHALL define a two-level Actor-Skills layout compatible with standard
   Copilot skills — shared skills under ``<actors-folder>/skills/<name>/SKILL.md``
   and private skills under ``<actors-folder>/[<worktree>/]<actor>/skills/<name>/SKILL.md`` —
   and SHALL ship a bundled Core meta-skill
   (``jarvis-actor-building-actor-skills``) provisioned into
   ``.github/skills/`` so any Actor can capture, refine, or reference recurring
   workflows at either level without adding Jarvis UI views, commands, skill
   auto-discovery into ``<available_skills>``, or custom runtime
   skill-execution tools.

   **Acceptance Criteria:**

   * AC-1 (Two-level storage, single-source index, and write boundary):

     * Private Actor-Skills SHALL live at ``skills/<name>/SKILL.md`` inside the
       owning Actor's directory; shared Actor-Skills SHALL live at
       ``<actors-folder>/skills/<name>/SKILL.md`` directly inside
       ``jarvis.actors.folder``. Both levels SHALL use standard Copilot skill
       YAML frontmatter (``name`` and ``description``) and optional sibling
       folders (such as ``scripts/`` or ``references/``).
     * Every skill an Actor knows — whether private or shared — SHALL be
       indexed under a ``## Actor-Skills`` heading in the owning Actor's
       ``context.md``. Each index entry SHALL be one concise line mirroring the
       skill's YAML frontmatter (``name`` and ``description``) with a link
       (relative link recommended, resolved against the file containing the
       link — e.g. ``skills/<name>/SKILL.md`` for a private skill,
       ``../skills/<name>/SKILL.md`` for a root Actor referencing a shared
       skill, or ``../../skills/<name>/SKILL.md`` for a worktree Actor
       referencing a shared skill), added only after the target file exists and
       verified to resolve.
     * The ``## Actor-Skills`` index in ``context.md`` SHALL be the single
       source of discovery for an Actor's skills (no auto-discovery into
       ``<available_skills>``). When a private skill and a shared skill carry
       the same ``<name>``, the collision SHALL be resolved solely by which
       target the Actor links in its own ``context.md``.
     * Only the owning Actor SHALL modify its own directory; an Actor SHALL NOT
       modify files outside its own directory (including shared skills under
       ``<actors-folder>/skills/``) except under an active Contract or on
       explicit User instruction.
   * AC-2 (Walkthrough-first authoring and meta-skill target-tier agreement):
     Before writing a new ``SKILL.md`` procedure (private or shared), the Actor
     SHALL walk through the real task step by step with the user. When
     authoring via the bundled ``jarvis-actor-building-actor-skills``
     meta-skill, the Actor SHALL explicitly agree the target tier (private
     Actor-Skill, shared Actor-Skill, or workspace-wide Copilot skill) with the
     user before writing. The procedure SHALL record only actually observed
     prerequisites, inputs and outputs, URLs, sign-in path, UI labels,
     commands, output locations, observed failure cases and fallbacks, and an
     observable success criterion.
   * AC-3 (Safety and honesty guardrails): The Actor SHALL NOT guess missing
     steps and SHALL NOT store credentials, session tokens, or personalized
     sign-in URLs in ``SKILL.md`` or ``context.md``. Any untested branch SHALL
     be explicitly marked as untested.
   * AC-4 (Optional cold test): Cold testing SHALL be optional — a skill is
     usable once authored and linked even when the cold test is skipped — and
     SHALL begin only after the user explicitly agrees to both running the test
     and the real example task. The Actor SHALL give a fresh subagent only the
     ``SKILL.md`` file and the agreed task (no walkthrough notes or
     conversation history) and SHALL report the result as ``skipped``,
     ``blocked``, ``failed``, or ``passed``: ``passed`` ONLY when the subagent
     meets the stated success criterion without coaching, and ``blocked`` when
     a required tool or permission is unavailable (never ``passed``). When the
     subagent gets stuck, the Actor verifies the missing detail, updates the
     skill, and retests with a fresh subagent within the agreed scope.
   * AC-5 (Three-tier boundary, migration, and commit hygiene): Role-specific
     procedures belong in ``<actor>/skills/<name>/SKILL.md`` (indexed in the
     owning Actor's ``context.md``); procedures shared across Actors in the
     Actors collection belong in ``<actors-folder>/skills/<name>/SKILL.md``
     (discovered via each Actor's ``context.md``, not auto-discovered);
     workspace-wide Copilot skills auto-discovered into ``<available_skills>``
     for every chat belong in ``.github/skills/<name>/SKILL.md`` (no
     ``context.md`` index required). The bundled meta-skill SHALL present all
     three tiers up front with their path, indexing, and discovery behaviour
     and SHALL NOT introduce new cross-tier governance or process rules beyond
     the write-boundary rule in AC-1. Because all three locations use the same
     ``<name>/SKILL.md`` + YAML frontmatter shape, migrating a skill between
     any of them SHALL require only moving or copying the skill folder and
     updating the matching ``## Actor-Skills`` index line(s) in ``context.md``
     when entering or leaving a ``context.md``-indexed tier. When an Actor's
     directory is tracked in Git, changes for a new or updated Actor-Skill
     SHALL be committed together.
   * AC-6 (Delivery, provisioning, and user documentation):

     * ``packages/core`` SHALL bundle ``assets/skills/jarvis-actor-building-actor-skills/SKILL.md``
       encoding AC-1 through AC-5 (using a VS Code-compliant ``[a-z0-9-]+``
       skill identifier matching its folder name) and SHALL provision it into
       ``.github/skills/jarvis-actor-building-actor-skills/`` (and worktree
       targets) via ``provisionModuleAssets`` under namespace ``jarvis-actor``,
       gated by ``jarvis.actor.autoProvision`` and
       ``jarvis.actor.provision.buildingActorSkills`` (removing only
       manifest-owned files cleanly when ``false``) and subject to central
       per-asset and per-namespace overrides in ``jarvis.provisioning.assets``
       (``REQ_MOD_SKILL_OPTOUT`` AC-5..AC-9).
     * The convention SHALL also be surfaced to every Actor via a concise rule
       in the bundled ``jarvis-actor.memory.instructions.md`` (within the
       combined conciseness budget of ``REQ_MOD_ACTORRULES`` AC-9) and
       documented in full in ``docs/user guides/core.md`` (with a concise
       summary in ``packages/core/README.md``).
     * No Jarvis UI views, commands, ``<available_skills>`` auto-discovery, or
       custom runtime skill-execution tools SHALL be added beyond
       ``provisionModuleAssets`` wiring and reserving the name ``skills`` in
       Actor creation and scanning (``REQ_ACTOR_CREATETOOL`` AC-5).

.. req:: Actor Memory Outcome Learning And Consolidation
   :id: REQ_ACTOR_MEMORYLEARNING
   :status: implemented
   :priority: optional
   :implements: US_ACTOR_MEMORYLEARNING
   :links: REQ_MOD_ACTORRULES

   **Description:**
   The bundled Core memory rule file ``jarvis-actor.memory.instructions.md``
   SHALL carry two additional rules that steer what an Actor keeps in its
   memory: one that keeps the decision-level insight of an outcome, and one that
   consolidates superseded or generalized entries. The change is limited to
   the content of that file and the checks that guard it. It adds no workflow,
   tool, setting, command, UI or runtime behavior, and the existing rules of
   the file stay unchanged.

   **Acceptance Criteria:**

   * AC-1: ``packages/core/assets/instructions/jarvis-actor.memory.instructions.md``
     SHALL contain, as bullets after the existing eight, the outcome-learning
     rule (identify which decision would have produced a better outcome, why,
     and under which conditions it applies; preserve actionable insights that
     improve future decisions, not descriptions of what went wrong) and the
     consolidation rule (when new learning supersedes or generalizes existing
     knowledge, consolidate the affected entries into the simplest actionable
     guidance), worded as in ``DES_ACTOR_MEMORYLEARNING``.
   * AC-2: The eight existing bullets and the ``applyTo: "**"`` frontmatter SHALL
     remain unchanged, and ``jarvis-actor.kernel.instructions.md`` and
     ``jarvis-actor.authoring.instructions.md`` SHALL NOT change.
   * AC-3: The file SHALL reach workspaces and worktrees through the existing
     ``provisionModuleAssets`` delivery and opt-out of ``REQ_MOD_ACTORRULES``
     without change to that mechanism, and the packaged ``jarvis-core`` VSIX
     SHALL contain the updated file.
