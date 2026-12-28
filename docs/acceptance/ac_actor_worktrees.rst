Actor Worktree Acceptance Criteria
==================================

These criteria validate that Actors can work in Git worktrees of the workspace
repository, next to the Actors of the workspace itself, in the ``core`` module
(``AREA_ACTOR``).

**Setup:** Use a disposable Extension Development Host (EDH) on a writable Git
repository named ``repo`` with at least one commit, with ``packages/core``
enabled and ``jarvis.actors.folder`` set to ``.jarvis/actors``. Next to the
folder ``repo``, create one worktree with
``git worktree add --detach ../repo.worktrees/existing-wt`` run in ``repo``.
Create the Actors ``Lead`` and ``Scout`` in the workspace itself ("+" on the
ACTORS tree). Turn automatic delivery on for every Actor you create. Keep the
worktree name ``new-wt`` unused and do not create the folder
``repo.worktrees/new-wt`` by hand. Run the journeys in the order given; the
second relies on the Actors created in the first.

.. ac:: Actors are created in an existing and in a new worktree
   :id: AC_ACTOR_WORKTREE_CREATE_JOURNEY
   :status: approved
   :validates: US_ACTOR_WORKTREES; US_ACTOR_CREATETOOL; US_ACTOR_ACTORS

   **Given** the Actors ``Lead`` and ``Scout`` exist in the workspace and the
   chat of ``Lead`` is open

   1. **When** I ask ``Lead`` to create an Actor ``Scout`` with the summary
      ``Scout of the worktree`` in the worktree ``existing-wt``
      **Then** the call succeeds, the ACTORS tree shows ``Scout@existing-wt``
      under a group ``@existing-wt`` and still shows ``Scout`` in the workspace
      itself, the chat of ``Scout@existing-wt`` opens with tab title
      ``Scout@existing-wt``, and its answer to "In which folder do you work?"
      names ``repo.worktrees/existing-wt``. The file
      ``repo.worktrees/existing-wt/.github/agents/Scout@existing-wt.agent.md``
      exists (with front matter ``name: "Scout@existing-wt"`` and line 1
      ``You act as Actor Scout@existing-wt``),
      ``repo/.jarvis/actors/existing-wt/Scout/actor.yaml`` holds
      ``name: "Scout@existing-wt"``, and
      ``repo/.jarvis/actors/existing-wt/Scout/context.md`` holds the memory.
      The agent of the workspace ``Scout`` is unchanged.
   2. **When** I ask ``Lead`` to create an Actor ``Lead`` with a summary in the
      worktree ``new-wt``, without asking for the worktree to be created
      **Then** the call fails with ``worktree not found``, no folder
      ``repo.worktrees/new-wt`` exists, ``git worktree list`` is
      unchanged and the ACTORS tree is unchanged.
   3. **When** I ask ``Lead`` to create that Actor ``Lead`` in ``new-wt`` and to
      create the worktree
      **Then** ``git worktree list`` shows ``repo.worktrees/new-wt`` with a
      detached HEAD, the ACTORS tree shows a group ``@new-wt`` with
      ``Lead@new-wt``, and its chat opens in that folder with tab title
      ``Lead@new-wt``.
   4. **When** I ask ``Lead`` to create an Actor in a worktree named ``bad@wt``,
      and again in a worktree named ``Lead``, the name of an Actor of the
      workspace
      **Then** both calls fail with ``invalid worktree name``, nothing is
      created, and ``git worktree list`` is unchanged.
   5. **When** I ask ``Lead`` to create ``Scout`` in ``existing-wt`` a second
      time
      **Then** the call returns ``created: false`` and changes nothing.

.. ac:: Messages reach the right Actor when names exist in several places
   :id: AC_ACTOR_WORKTREE_ADDRESS_JOURNEY
   :status: approved
   :validates: US_COM_SEND; US_COM_SENDER; US_COM_FIND; US_ACTOR_WORKTREES

   **Given** the Actors ``Lead`` and ``Scout`` exist in the workspace, and the
   Actors ``Lead`` and ``Scout`` exist in the group ``existing-wt`` (``Scout``
   from the first journey, ``Lead`` created the same way); the chats of all
   four are open

   1. **When** I ask the workspace ``Lead`` to list the Actors it can address
      **Then** it names ``Lead``, ``Scout``, ``Lead@existing-wt`` and
      ``Scout@existing-wt``, and nothing else.
   2. **When** I ask the workspace ``Lead`` to send "ping 1" to ``Scout``
      **Then** the workspace ``Scout`` receives it and the ``Scout`` of
      ``existing-wt`` does not.
   3. **When** I ask the workspace ``Lead`` to send "ping 2" to
      ``Scout@existing-wt``
      **Then** the ``Scout`` of ``existing-wt`` receives it and the workspace
      ``Scout`` does not. That ``Scout`` receives it with the sender ``Lead@``,
      and when I ask it to reply "pong" to that sender, the workspace ``Lead``
      receives it and the ``Lead`` of ``existing-wt`` does not.
   4. **When** I ask ``Scout@existing-wt`` to list the Actors it can
      address and to send "ping 3" to ``Lead``
      **Then** the list names ``Scout@existing-wt``, ``Lead@existing-wt``,
      ``Scout@``, ``Lead@``, and "ping 3" reaches ``Lead@existing-wt`` and not
      the workspace ``Lead``. The Messages view shows the destinations as
      ``Lead@existing-wt`` and as ``Scout``, and a click on each opens the chat
      of that Actor.
   5. **When** I ask the workspace ``Lead`` to send a message to ``Ghost``
      **Then** the call fails with an error that names ``Ghost`` and lists the
      valid addresses of step 1, and nothing is queued.
   6. **When** I add by hand to ``.jarvis/messages/queue.json`` a message with
      the destination ``Scout`` and the sender ``Lead``, as an earlier version
      wrote it
      **Then** it reaches the workspace ``Scout`` with the sender ``Lead``.
