Module Skill Provisioning Acceptance Criteria
==============================================

The provisioning of a module's bundled skill and instructions, executed by the
User in an Extension Development Host with ``packages/core`` and
``packages/kanban`` active and the Jarvis Output Channel (View → Output → Jarvis)
visible. ``packages/kanban`` is the first adopter: its bundle holds
``packages/kanban/assets/skills/jarvis-kanban.board/SKILL.md`` and
``packages/kanban/assets/instructions/jarvis-kanban.yaml.instructions.md``, and
the hidden legacy opt-out ``jarvis.kanban.autoProvision`` (omitted from Settings
UI; runtime fallback ``true``) switches provisioning off when set in
``settings.json``. The workspace is a single folder with a writable ``.github/``.

.. ac:: A module's skill and instructions arrive, follow a module update, leave on opting out and return, and other files stay untouched
   :id: AC_SKILL_PROVISION_JOURNEY
   :status: approved
   :validates: US_MOD_SKILL_PROVISION

   **Given** a workspace without ``.github/skills/jarvis-kanban.*`` or
   ``.github/instructions/jarvis-kanban.*``, and with
   ``.github/skills/user.custom-skill/SKILL.md`` (user-authored) and
   ``.github/skills/other-module.some-skill/SKILL.md`` (standing in for another
   module) created before the launch

   1. **When** the tester launches the host so that core and kanban activate
      **Then** ``.github/skills/jarvis-kanban.board/SKILL.md`` and
      ``.github/instructions/jarvis-kanban.yaml.instructions.md`` exist, the Output
      Channel shows no activation error, and both pre-created skills are present
      with unchanged content.

   2. **When** the tester appends a comment to
      ``.github/skills/jarvis-kanban.board/SKILL.md``, removes the folder
      ``packages/kanban/assets/skills/jarvis-kanban.board/`` from the repository,
      recompiles kanban (simulating a module update that drops the skill) and
      reloads the VS Code window
      **Then** ``.github/skills/jarvis-kanban.board/`` is gone from the workspace,
      and ``.github/instructions/jarvis-kanban.yaml.instructions.md`` is still
      present.

   3. **When** the tester restores the skill folder in the repository, recompiles
      kanban and reloads the window
      **Then** the skill is back with the bundle content and without the appended
      comment.

   4. **When** the tester sets ``"jarvis.kanban.autoProvision": false`` in
      ``settings.json`` and reloads the window, and later sets it to ``true``
      (or removes the key) in ``settings.json`` and reloads again
      **Then** after the first reload ``.github/skills/jarvis-kanban.board/`` and
      ``.github/instructions/jarvis-kanban.yaml.instructions.md`` are gone and both
      pre-created skills are present with unchanged content, and after the second
      reload both module files are back; the Output Channel shows no activation
      error.

.. ac:: Bundled Core and add-on assets reach discovered and newly added worktrees without disturbing other folders
   :id: AC_WORKTREE_ASSET_PROVISION_JOURNEY
   :status: approved
   :validates: US_MOD_SKILL_PROVISION; US_ACTOR_WORKTREES

   **Given** a Git repository ``repo`` with ``packages/core`` and
   ``packages/kanban`` active, one existing worktree ``../repo.worktrees/wt-a``
   whose checkout contains no Jarvis-provisioned files under ``.github/``, one
   discovered Actor ``.jarvis/actors/wt-a/Lead/actor.yaml``, and a user-authored
   file ``.github/instructions/user.local.instructions.md`` in both ``repo`` and
   ``../repo.worktrees/wt-a``

   1. **When** I start the host so Core and Kanban activate and initial Actor
      discovery completes
      **Then** both ``repo`` and ``../repo.worktrees/wt-a`` hold the three Core
      actor rule files under ``.github/instructions/`` and the Kanban skill and
      instructions under ``.github/skills/`` and ``.github/instructions/``, and
      the user-authored file in both folders is unchanged.
   2. **When** after startup I create ``../repo.worktrees/wt-b`` with
      ``git worktree add --detach ../repo.worktrees/wt-b``, write
      ``.jarvis/actors/wt-b/Scout/actor.yaml`` by hand, rescan, and open
      ``Scout@wt-b`` (and likewise trigger a first session via message delivery
      for a second hand-added worktree Actor)
      **Then** before each session starts, Core instructions and Kanban skill
      and instructions exist under that worktree's ``.github/``, with no
      separate VS Code window or ``.code-workspace`` entry.
   3. **When** I set ``"jarvis.kanban.autoProvision": false`` in
      ``settings.json`` and reload the window
      **Then** Kanban's provisioned files are removed from ``repo`` and the
      provisioned worktrees, while the user-authored files and Core's actor
      instructions remain untouched.
