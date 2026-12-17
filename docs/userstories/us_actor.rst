Actor User Stories
==================

.. note::

   The Actor is defined by three unique capabilities that distinguish it
   from a plain Agent persona:

   1. **Persistent context** — the Actor owns a ``context.md`` that accumulates
      memory across sessions; it is not reset when the chat session closes.
   2. **Message addressability** — heartbeat jobs and reminders can send the
      Actor messages without an open chat session; message delivery, not the
      sender, determines whether notification is automatic or manual.
   3. **Loose chat binding** — the Actor is coupled to a chat, but
      the coupling is loose: the chat can be swapped without losing the
      Actor's identity or memory. The Actor outlives any single chat.

   The goal: **a persona that can adopt a role** — it manages its own
   context and can actively interact, without kind registration, multiple
   tree roots, or kind-specific filters.

   Where Actors are kept and how the chat of a new Actor opens on creation are
   specified in ``US_ACTOR_TREE`` and ``US_ACTOR_CREATE`` (AC-6).

.. story:: The Actor
  :id: US_ACTOR_ACTORS
  :status: implemented
  :tracked_by: MOD_ACTOR
  :priority: mandatory
  :links: US_EXP_SIDEBAR; US_COM_SEND; US_COM_DELIVERY; US_MSG_REMINDERS; US_AUT_HEARTBEAT

  **As a** Jarvis User,
  **I want** an Actor — a persona that can adopt a role — so that I can
  give a standing function or work context a durable identity and
  message addressability.

   **Definition:** An Actor is an extension of an Agent. Its unique
   differentiators over a plain agent are:

   1. **Persistent context** — it owns a ``context.md`` file that is its
      durable memory; the file persists across sessions and is owned by the
      Actor, not by any single chat session.
   2. **Message addressability** — it can receive queued messages from a
      heartbeat job or reminder without an open chat session; the existing
      delivery preference governs whether notification is automatic or manual.
   3. **Loose chat binding** — it is coupled to a chat for
      interaction, but the coupling is loose: the chat can be closed,
      restarted, or swapped without losing the Actor's identity or
      memory. The Actor outlives any single chat.

   **Acceptance Criteria:**

   * AC-1: An Actor created by Jarvis (US_ACTOR_CREATE, US_ACTOR_CREATETOOL)
     has a name that is unique: Jarvis never creates a second Actor with a name
     already in use. An Actor that I set up by hand is found as well. Two
     Actors with the same
     name are a misconfiguration: Jarvis does not act on that name, and a
     message to it fails with an error that I see. An Actor has a name and
     optionally a short description.
   * AC-2: The Actor's memory is read and written by the Actor itself. Nothing
     else changes it, and Jarvis never moves or renames it automatically.
   * AC-3: A heartbeat job or a reminder addressed to the Actor queues a message
     without requiring an open chat. Neither of them opens a chat or overrides
     the Actor's delivery preference; the message delivery alone decides
     between automatic and manual notification. When the user or the delivery
     later opens the chat, the Actor can resume from its memory.
   * AC-4: The Actor's chat is a regular chat.
     Closing, restarting, or swapping the chat does not destroy the
     Actor; its identity (name and memory) survives and can be recovered
     without the chat.
   * AC-5: My Actors are found as soon as I place them where Jarvis looks for
     Actors; an Actor placed anywhere else is not found. Listing, the Actor's
     identity (``US_ACTOR_WHOAMI``), and the destination of heartbeat jobs and
     reminders all agree on which Actors exist.
   * AC-6: Every Actor, including those that existed before, is recognisable in
     its chat as that Actor and behaves as it, without any action by me
     (``US_ACTOR_WHOAMI``). The persona it adopts is not chosen in Jarvis: the
     Actor's memory refers to it, and several Actors may share one persona.
   * AC-7: A new chat for an Actor starts informed: the Actor knows who it is and
     where its memory is, and is asked to keep that memory lean and
     action-oriented. I can change how a new chat is introduced.


.. story:: Dedicated ACTORS Tree
   :id: US_ACTOR_TREE
   :status: implemented
   :tracked_by: MOD_ACTOR
   :priority: mandatory
   :links: US_EXP_SIDEBAR; US_ACTOR_ACTORS

   **As a** Jarvis User,
   **I want** a dedicated "ACTORS" tree in the Jarvis Explorer,
   **so that** I have one clearly separated place where all my Actors
   live.

   **Acceptance Criteria:**

   * AC-1: The Jarvis Explorer shows a top-level ACTORS tree whose title
     reads "<workspace name> Actors".
   * AC-2: The tree lists Actors only from direct child folders of
     ``jarvis.actors.folder`` containing ``actor.yaml``. It does not
     scan deeper subfolders or show grouping nodes.
   * AC-3: The leaf label is the Actor name from ``actor.yaml``; if the
     file is missing, unparseable, or its ``name:`` field is absent, the
     folder name is shown as fallback.
   * AC-4: Changing ``jarvis.actors.folder`` re-scans the new root
     automatically.
   * AC-5: This tree exposes no kind categories, no kind filter, no
     per-kind settings UI, and no archive feature. Moving an Actor folder
     out of the root's direct children or deleting it is ordinary file
     management; such a folder is no longer discovered as an Actor.
   * AC-6: Clicking a leaf opens (or reuses) the Actor's chat session.
   * AC-7: The tree refreshes via the standard ``jarvis.rescan`` command
     and a periodic background rescan every ``jarvis.scanInterval``
     minutes (default: 2; 0 disables automatic scanning). The background
     rescan is internal to Jarvis and does not appear as a heartbeat job.
   * AC-8: The ACTORS tree is shown when ``jarvis.actors.folder`` is
     resolvable; if it cannot be resolved (no workspace, unset folder),
     the node is not shown.
   * AC-9: This tree introduces no new setting; the existing
     ``jarvis.actors.folder`` is reused, with its default ``.jarvis/actors/``.
   * AC-10: Actors are sorted alphabetically by their displayed name
     (case-insensitive) by default. I can cycle through three ordering modes —
     alphabetical, priority-first with alphabetical tie-breaking (urgent status
     and add-on signals before idle Actors), and priority-first with most
     recently active tie-breaking — within the root list and within each
     worktree group, and my chosen order is remembered for the workspace across
     restarts.
   * AC-11: A refresh button in the ACTORS title bar triggers
     ``jarvis.rescan``, so I can force an immediate rescan (e.g. while
     testing) instead of waiting for the periodic one.
   * AC-12: After I edit an Actor's ``actor.yaml`` (e.g. its ``name:``), the
     tree shows the new value after the next scan.
   * AC-13: A "Collapse All" button in the ACTORS title bar collapses every
     expanded Actor node and its file categories (US_ACTOR_FILES_TREE) in one
     click. It only changes what is expanded: no node is removed, reordered,
     or reloaded, and no click action fires.


.. story:: Create an Actor from the ACTORS Tree
   :id: US_ACTOR_CREATE
   :status: implemented
   :tracked_by: MOD_ACTOR
   :priority: mandatory
   :links: US_ACTOR_TREE; US_ACTOR_ACTORS

   **As a** Jarvis User,
   **I want** a single "+" button in the ACTORS tree title bar,
   **so that** I can create a new Actor — folder, ``actor.yaml``,
   ``context.md``, and its own agent — in one step.

   **Acceptance Criteria:**

   * AC-1: Clicking the "+" button opens a name input directly, that
     rejects empty names, path characters, and Windows reserved names.
   * AC-2: The name is validated against all locations scanned under
     ``jarvis.actors.folder``; if a folder with that name already exists,
     or an Actor with that name exists in the same location, an error is shown and
     nothing is created.
   * AC-3: A valid name is followed by a short description of the Actor, which
     I must enter (a blank one is rejected), and then by a choice of model:
     "No model" or one of the language models available now. Cancelling any of
     these steps creates nothing. The Actor is then created as
     ``<actorsFolder>/<name>/`` containing an ``actor.yaml`` (``name: <name>``
     plus ``summary:``, the description) and a ``context.md`` pre-filled with
     the Actor name as heading, followed by the description.
   * AC-4: No agent is picked. The new Actor has its own agent
     (``US_ACTOR_ACTORS`` AC-6).
   * AC-5: The ACTORS tree refreshes to show the new Actor immediately,
     without a manual rescan.
   * AC-6: After a new Actor is created, its chat session opens when the
     setting ``jarvis.actors.openSessionOnCreate`` is enabled (default:
     enabled). The setting's description explains the trade-off: opening
     directly lets me start working with the new Actor right away; turning
     it off keeps the current chat in focus, e.g. when creating several
     Actors in a row.
   * AC-7: The new Actor works with the model I chose. When I chose no model,
     the Actor sets none of its own.


.. story:: Actor Identity
   :id: US_ACTOR_WHOAMI
   :status: implemented
   :tracked_by: MOD_ACTOR
   :priority: required
   :links: US_ACTOR_ACTORS

   **As an** Actor,
   **I want** to know my own name and where my ``context.md`` lives in every
   session,
   **so that** I can resume my role from my persistent memory without asking
   the user and without calling a tool.

   **Acceptance Criteria:**

   * AC-1: A session of an Actor knows the Actor's name and the
     workspace-relative path of its ``context.md`` from the first request
     on, without a tool call.
   * AC-2: This also holds after the conversation was compacted. Whether the
     content of ``context.md`` is remembered afterwards is not part of this
     story; it remains subject to Copilot's compaction behaviour.
   * AC-3: Every Actor has this identity without any action by the user,
     including Actors that existed before this feature.
   * AC-4: The identity depends only on the Actor, never on which editor
     tab, file, or panel is focused, so I can trust it without checking
     where the user's cursor is.


.. story:: Programmatic Actor Creation
   :id: US_ACTOR_CREATETOOL
   :status: implemented
   :tracked_by: MOD_ACTOR
   :priority: required
   :links: US_ACTOR_ACTORS; US_ACTOR_CREATE

   **As an** Actor,
   **I want** to create another Actor by tool call,
   **so that** I can set up follow-up roles or work contexts myself without
   the user clicking through the ACTORS tree.

   **Acceptance Criteria:**

   * AC-1: ``jarvis_createActor`` is available as LM and MCP tool whenever
     ``jarvis.actors.folder`` is resolvable (same condition as
     US_ACTOR_TREE AC-8); no other setting gates it.
   * AC-2: A successful call creates ``<actorsFolder>/<name>/`` with the
     same files as US_ACTOR_CREATE AC-3: ``actor.yaml`` (``name``,
     ``summary``) and the pre-filled ``context.md``; the new Actor has its
     own agent as in US_ACTOR_CREATE AC-4.
   * AC-3: The tool has no ``agent`` input. A caller that still passes one
     is not rejected; the value has no effect.
   * AC-4: Invalid names are rejected with the same rules as
     US_ACTOR_CREATE AC-1.
   * AC-5: If the Actor already exists (a folder with that name, or an
     Actor with that name in the same location), nothing is created, overwritten,
     queued, or opened; the result says ``created: false``.
   * AC-6: An optional ``initialMessage`` is queued for the new Actor.
   * AC-7: The ACTORS tree shows the new Actor without a manual rescan.
   * AC-8: After creating a new Actor, the tool opens its chat session
     under the same ``jarvis.actors.openSessionOnCreate`` setting as
     US_ACTOR_CREATE AC-6.
   * AC-9: A call must give a short description of the Actor and may name a
     language model. A blank description, or a model that is not available now,
     creates nothing, queues nothing and opens nothing, and the answer says why;
     for a model it lists the available ones. When the list of models cannot be
     obtained, the answer says that instead. Without a model, the Actor sets
     none of its own (US_ACTOR_CREATE AC-7).
   * AC-10: The call can name a worktree, and can ask for that worktree to be
     created. The new Actor then belongs to that worktree
     (``US_ACTOR_WORKTREES`` AC-1 and AC-2).


.. story:: Actors in Git Worktrees
   :id: US_ACTOR_WORKTREES
   :status: implemented
   :tracked_by: MOD_ACTOR
   :priority: required
   :links: US_ACTOR_ACTORS

   **As a** Jarvis User,
   **I want** Actors that work inside one particular Git worktree of my
   repository, next to the Actors of the workspace itself,
   **so that** each line of work has its own Actors and its own files, without
   the Actors of one line disturbing another.

   **Acceptance Criteria:**

   * AC-1: An Actor can be created for a worktree of the repository of the
     workspace. Its chat works in the folder of that worktree, not in the
     folder of the workspace.
   * AC-2: A worktree that does not exist yet can be created together with the
     first Actor, but only when that is asked for explicitly. A wrong worktree
     name, or a Git step that fails, creates nothing.
   * AC-3: The workspace and each of its worktrees can have an Actor of the
     same name. The ACTORS tree shows which Actor belongs to which worktree.
   * AC-4: The chat, the agent, the memory and the activity of an Actor belong
     to that Actor alone, also when another worktree has an Actor of the same
     name.
   * AC-5: A workspace and its Actors that use no worktree work as before.


.. story:: Activity Indicator on Actor Nodes
   :id: US_ACTOR_ACTIVITY
   :status: implemented
   :tracked_by: MOD_ACTOR
   :priority: optional
   :links: US_ACTOR_TREE

   **As a** Jarvis User,
   **I want** every Actor node in the ACTORS tree to show whether the Actor is
   working, waiting for me or in error,
   **so that** I can tell at a glance which Actors have something happening
   right now, without opening every chat tab to check.

   **Acceptance Criteria:**

   * AC-1: The indicator has four states: **Error**, **Waiting**, **Working** and
     **Idle**. An Idle Actor shows no activity indicator.
   * AC-2: An Actor is **Working** while its chat is processing a request. It is
     **Waiting** while its chat needs a confirmation or an answer from me. It is
     in **Error** when the last request of its chat ended with an error, until the
     next request of that chat runs. Otherwise it is **Idle**.
   * AC-3: When several states apply, Error is shown before Waiting, and
     Waiting before Working. An Actor without a chat, or whose state is not
     known, is Idle.
   * AC-4: The other icons of an Actor node are not activity states: the
     recording mark (``US_REC_CAPTURE`` AC-2) and the mail and follow-up flag
     icons (``US_ACTOR_MAIL``) keep their own rules, and ``US_ACTOR_MAIL`` AC-4
     orders them against this indicator.
   * AC-5: The indicator is a visual cue only — it does not gate or block any
     Actor-node behavior (click-to-chat, context menu, file children).


.. story:: Context Actions on Actor Nodes
   :id: US_ACTOR_CONTEXTACTIONS
   :status: approved
   :tracked_by: MOD_ACTOR
   :priority: optional
   :links: US_ACTOR_TREE

   **As a** Jarvis User,
   **I want** context menu actions on Actor nodes in the ACTORS tree,
   **so that** I can quickly reach the Actor's folder in the editor, the OS
   file manager, or an integrated terminal, or copy its path.

   **Acceptance Criteria:**

   * AC-1: Right-clicking an Actor node shows "Open", which opens the Actor's
     chat session exactly like clicking the node (US_ACTOR_TREE AC-6).
   * AC-2: Right-clicking an Actor node shows "Reveal in Explorer", "Reveal in
     File Explorer", and "Open in Terminal".
   * AC-3: Right-clicking an Actor node also shows "Copy Path" and "Copy Full
     Path"; both copy the absolute path of the Actor's folder.
   * AC-4: Each action delegates to the corresponding built-in VS Code
     command; no custom file-system logic is needed.


.. story:: Reset an Actor's Chat from the ACTORS Tree
   :id: US_ACTOR_SESSIONRESET
   :status: implemented
   :tracked_by: MOD_ACTOR
   :priority: optional
   :links: US_ACTOR_TREE; US_ACTOR_CONTEXTACTIONS

   **As a** Jarvis User,
   **I want** to delete the chat of an Actor from the ACTORS tree,
   **so that** I can recover an Actor whose chat is stuck without leaving the
   tree.

   **Acceptance Criteria:**

   * AC-1: Right-clicking an Actor node offers an action that deletes the
     Actor's chat.
   * AC-2: Before anything is deleted, I am asked to confirm; when the Actor is
     working or waiting for input, the question says so. Declining or dismissing
     it changes nothing.
   * AC-3: After I confirm, the Actor's chat is gone, no editor still shows it,
     and the Actor's tree node is up to date.
   * AC-4: The Actor itself stays: its folder, files, memory and queued messages
     are untouched.
   * AC-5: Opening the Actor afterwards gives it a fresh chat.
   * AC-6: When the Actor has no chat, or Jarvis has no connection to its host,
     I am told so and nothing changes.


.. story:: Actor File Children in the ACTORS Tree
   :id: US_ACTOR_FILES_TREE
   :status: implemented
   :tracked_by: MOD_ACTOR
   :priority: mandatory
   :links: US_ACTOR_TREE; US_ACTOR_ACTORS

   **As a** Jarvis User,
   **I want** each Actor node in the ACTORS tree to expand into an "Agent"
   category (when the Actor's own agent is found by the Actor name) and a "Context" category showing every
   file actually present in the Actor's own folder, recursively,
   **so that** I can browse and open any file that belongs to that Actor
   directly from the tree, without leaving it, and without the list being
   artificially limited to a fixed set of "known" files.

   **Acceptance Criteria:**

   * AC-1: Every Actor node is expandable and shows its category child nodes,
     each independently collapsible:

     a. **"Agent"** — shown only when the Actor's own agent is found by
        the Actor name
        (``US_ACTOR_ACTORS`` AC-6). Contains exactly one synthetic
        child, labelled with the bare file name (``<filename>``), pointing at that
        ``.github/agents/<file>.agent.md``.
     b. **"Context"** — always shown (every Actor has at least its own
        ``actor.yaml``). Contains a live, recursive listing of every file and
        subfolder actually present in the Actor's own folder, sorted
        alphabetically (files and folders interleaved in one alphabetical
        order, not folders-first), including hidden (dot-prefixed) entries.
        Subfolders are themselves expandable and recurse the same way.

   * AC-2: ``.md`` files (in either category, including ``context.md`` and
     the Agent category's ``*.agent.md`` synthetic node) open as rendered
     **Markdown Preview**, not the raw text editor.
   * AC-3: Non-``.md`` files open in VS Code's standard **preview mode**
     (single click reuses the same preview tab; double-click, or editing,
     pins it) — ordinary VS Code Explorer browsing behavior, avoiding tab
     explosion when browsing many files.
   * AC-4: Both open destinations are the fixed Docs column (column 2),
     consistent with existing file placement (``US_MSG_EDITORPLACEMENT``).
   * AC-5: Each file/folder child shows a tooltip with its full filesystem
     path.
   * AC-6: Right-clicking a file child shows "Open" (same as clicking it),
     "Copy Path", "Copy Full Path", and "Copy File Name" (the bare file
     name, no path).
   * AC-7: The Context category's listing updates when files are added to or
     removed from the Actor's own folder or any of its subfolders —
     eventually consistent within the existing scan interval (or immediately
     after a manual rescan, US_ACTOR_TREE AC-11), not instantaneous.
   * AC-8: This is additive at the Actor-node level — the node click behavior
     (open the Actor's chat session) is unchanged. ``actor.yaml`` and
     ``context.md`` are opened from the Context category; the Actor node has no
     inline open buttons.


.. story:: Actor Recent Files in ACTORS Tree
   :id: US_ACTOR_RECENTFILES
   :status: implemented
   :tracked_by: MOD_ACTOR
   :priority: optional
   :links: US_ACTOR_TREE; US_ACTOR_FILES_TREE

   **As a** Jarvis User,
   **I want** each Actor in the ACTORS tree to list the files it recently
   touched, grouped by day directly beside its Context node,
   **so that** I can review what an Actor worked on — for example after an
   unattended run — and open those files directly without searching for them.

   **Acceptance Criteria:**

   * AC-1: Expanding an Actor shows its Context node followed directly by a
     Touched node (with its own icon and file count, containing all touched
     files in the window) and per-day date nodes for calendar days with touched
     files (newest day first, today expanded, earlier days collapsed, with a
     calendar icon and file count); when more than five days have touched
     files, only the five most recent days appear directly under the Actor and
     all earlier days are grouped under a single collapsed Older node showing
     the count of older days (when five or fewer days exist, no Older node
     appears). Each view can be toggled independently.
   * AC-2: Only files that still exist and were touched within the configured
     day window appear; missing files and files outside the window are
     omitted, and qualifying history remains available after a VS Code
     restart.
   * AC-3: Hovering over a recent file shows the time and kind (view, edit, or
     create) of each recorded touch.
   * AC-4: Clicking a recent file opens it with VS Code's standard file
     handling so file icons, Git decorations, and custom editors apply;
     right-clicking offers Open With, Reveal in Explorer, and Reveal in File
     Explorer.
   * AC-5: Under both the Touched node and each date node, files inside the
     Actor's working folder are organized into a relative folder tree with
     compact single-child folder paths, files outside the working folder are
     grouped under an External node, and files inside the Actor's own context
     folder can optionally be hidden (since they are available under Context).
   * AC-6: While an active Actor node is expanded, newly completed file
     actions update its recent files live.
   * AC-7: Only structured file actions are listed; files changed solely
     through shell commands are not shown.


.. story:: Actor-Skills Convention (Shared and Private)
   :id: US_ACTOR_SKILLS
   :status: implemented
   :tracked_by: MOD_ACTOR
   :priority: optional
   :links: US_ACTOR_ACTORS; US_MOD_ACTORRULES

   **As a** Jarvis User,
   **I want** a clear convention and authoring guide for Actors to maintain and
   use repeatable skills at two levels — shared across Actors and private to a
   single Actor — with each Actor's own memory index as its single source of
   known skills,
   **so that** projects can maintain shared procedures once and reuse them from
   many Actors while each Actor keeps its own private workflows, resolves any
   name collision explicitly through its own index, adopts or promotes skills
   without reformatting, and never stores secrets or modifies external files
   without authorization.

   **Acceptance Criteria:**

   * AC-1: An Actor can use repeatable procedures at both a private level (owned
     by that Actor) and a shared level (reusable across Actors) using the same
     skill format (enabling straightforward migration between levels); every
     skill the Actor knows is indexed in its own memory with the skill's name
     and description as its single discovery source, and any duplicate skill
     name is resolved by what the Actor links in its own index.
   * AC-2: Every newly authored procedure is captured from a real walkthrough
     with the user and documents only observed steps, inputs, outputs,
     pitfalls, and an observable success criterion — never guessed steps or
     stored secrets — with untested branches explicitly marked.
   * AC-3: The user can optionally agree to an independent cold test of a
     captured procedure against a real example task without prior coaching and
     receive an explicit outcome (skipped, blocked, failed, or passed).
   * AC-4: Workspaces using Jarvis Actors receive the shared authoring guide
     automatically (with opt-out alongside the Actor rule set); Actor memory
     may reference documents outside the Actor's own area while an Actor
     modifies only its own area unless acting under an authorized contract or
     explicit user instruction.

.. story:: Actor Memory Learns From Outcomes
   :id: US_ACTOR_MEMORYLEARNING
   :status: implemented
   :tracked_by: MOD_ACTOR
   :priority: optional
   :links: US_ACTOR_ACTORS; US_MOD_ACTORRULES

   **As a** Jarvis User,
   **I want** my Actors to keep, from what happened in their work, the decision
   that would have gone better and when it applies, and to fold older notes into
   the simplest guidance when a new insight covers them,
   **so that** each Actor's memory improves its future decisions instead of
   growing into a log of past incidents and overlapping rules.

   **Acceptance Criteria:**

   * AC-1: What an Actor keeps from an outcome states which decision would have
     produced a better result, why, and under which conditions it applies; it is
     not a description of what went wrong.
   * AC-2: When a new insight replaces or generalizes what an Actor already
     knows, the Actor's memory ends with one simple, actionable statement for
     it instead of several overlapping or outdated entries.
   * AC-3: Every workspace running Jarvis Actors receives both behaviors with
     the same automatic delivery and opt-out as the other Actor rules, and
     Actors need no extra workflow or ceremony to follow them.
