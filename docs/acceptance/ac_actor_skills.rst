Private Actor-Skills Convention Acceptance Criteria
===================================================

Manual asset, provisioning, and documentation review for the private
Actor-Skills convention and bundled Core meta-skill (``US_ACTOR_SKILLS``),
executed by the User in the repository and/or a workspace where Jarvis Core has
provisioned its ``jarvis-actor.*`` assets. Automated tests cover the
``provisionModuleAssets`` copy/de-provision mechanics and combined byte cap;
this procedure validates the provisioned content and user-facing documentation.
A result that could not be observed is recorded NOT RUN, not PASS.

.. ac:: Private Actor-Skills layout, bundled meta-skill, memory rule, and Core user docs are complete and consistent
   :id: AC_ACTOR_SKILLS_CONVENTION
   :status: approved
   :validates: US_ACTOR_SKILLS

   **Given** the Jarvis repository (or a workspace with
   ``jarvis.actor.autoProvision`` enabled)

   1. **When** the reviewer opens
      ``packages/core/assets/skills/jarvis-actor-building-actor-skills/SKILL.md``
      (or the provisioned copy at
      ``.github/skills/jarvis-actor-building-actor-skills/SKILL.md``)
      **Then** it has valid ``name`` (``jarvis-actor-building-actor-skills``,
      matching its folder name and VS Code's ``[a-z0-9-]+`` rule) and
      ``description`` YAML frontmatter and clearly specifies: (a) private
      storage at ``skills/<name>/SKILL.md`` with standard Copilot skill
      frontmatter and optional sibling folders, indexed under
      ``## Actor-Skills`` in ``context.md`` by mirroring ``name`` and
      ``description`` with a relative link added only after the file exists;
      (b) walkthrough-first authoring from a real task with only observed
      details, no guessed steps, no credentials/tokens/personalized sign-in
      URLs, and explicit marking of untested branches; (c) the optional cold
      test requiring explicit user agreement, a fresh subagent given only
      ``SKILL.md`` and the agreed task without walkthrough notes or
      conversation history, and outcomes ``skipped``, ``blocked``, ``failed``,
      or ``passed`` (``passed`` only without coaching; missing
      tools/permissions reported as ``blocked``); and (d) clean separation and
      straightforward folder+index migration with shared ``.github/skills/``.

   2. **When** the reviewer opens
      ``packages/core/assets/instructions/jarvis-actor.memory.instructions.md``
      (or the provisioned copy in ``.github/instructions/``)
      **Then** it includes a concise Actor-Skills rule covering
      ``skills/<name>/SKILL.md``, the frontmatter-mirrored ``## Actor-Skills``
      index in ``context.md``, observed-steps-only / no-secrets discipline, and
      ``.github/skills/`` for shared multi-actor skills, while preserving all
      prior memory rules.

   3. **When** the reviewer opens ``docs/user guides/core.md`` (under
      ``## Actors`` → ``### Actor-Skills``) and ``packages/core/README.md``
      **Then** both consistently document the ``skills/<name>/SKILL.md``
      layout, frontmatter-mirrored index, migration with ``.github/skills/``,
      and the bundled ``jarvis-actor-building-actor-skills`` meta-skill
      provisioned under ``jarvis.actor.autoProvision``.

   4. **When** the reviewer opens a workspace in VS Code with Jarvis Core
      active and ``jarvis.actor.autoProvision`` enabled (so
      ``.github/skills/jarvis-actor-building-actor-skills/SKILL.md`` is
      provisioned) and checks Copilot's discovered skills (e.g., via ``/``
      skill completion or available skills in Chat)
      **Then** Copilot discovers ``jarvis-actor-building-actor-skills`` without
      invalid-name or metadata warnings.
