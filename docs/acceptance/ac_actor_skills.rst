Actor-Skills Convention (Shared and Private) Acceptance Criteria
================================================================

Manual asset, provisioning, and documentation review for the two-level
Actor-Skills convention (shared and private) and bundled Core meta-skill
(``US_ACTOR_SKILLS``), executed by the User in the repository and/or a
workspace where Jarvis Core has provisioned its ``jarvis-actor.*`` assets.
Automated tests cover the ``provisionModuleAssets`` copy/de-provision
mechanics, combined byte cap, and reserved ``skills`` name rejection/skipping;
this procedure validates the provisioned content and user-facing documentation.
A result that could not be observed is recorded NOT RUN, not PASS.

.. ac:: Shared and private Actor-Skills layout, bundled meta-skill, memory rules, and Core user docs are complete and consistent
   :id: AC_ACTOR_SKILLS_CONVENTION
   :status: approved
   :validates: US_ACTOR_SKILLS

   **Given** the Jarvis repository (or a workspace with Core actor assets
   provisioned)

   1. **When** the reviewer opens
      ``packages/core/assets/skills/jarvis-actor-building-actor-skills/SKILL.md``
      (or the provisioned copy at
      ``.github/skills/jarvis-actor-building-actor-skills/SKILL.md``)
      **Then** it has valid ``name`` (``jarvis-actor-building-actor-skills``,
      matching its folder name and VS Code's ``[a-z0-9-]+`` rule) and
      ``description`` YAML frontmatter and clearly specifies: (a) all three
      skill tiers up front with path, indexing, and discovery behaviour —
      private ``<actor>/skills/<name>/SKILL.md`` and shared
      ``<actors-folder>/skills/<name>/SKILL.md`` indexed under
      ``## Actor-Skills`` in ``context.md`` as the single source (mirroring
      ``name`` and ``description``, relative links recommended and resolved
      against the linking file, added only after the file exists, duplicate
      names resolved by the link in ``context.md``), and workspace-wide
      ``.github/skills/<name>/SKILL.md`` auto-discovered into
      ``<available_skills>`` without a ``context.md`` index — all using
      standard Copilot skill frontmatter and optional sibling folders; (b) an
      explicit target-tier confirmation step with the User before writing,
      retaining the existing write-boundary rule (own directory only; external
      files including shared skills only under a Contract or on explicit User
      instruction) without adding new cross-tier governance or process rules;
      (c) walkthrough-first authoring from a real task with only observed
      details, no guessed steps, no credentials/tokens/personalized sign-in
      URLs, and explicit marking of untested branches; (d) the optional cold
      test requiring explicit user agreement, a fresh subagent given only
      ``SKILL.md`` and the agreed task without walkthrough notes or
      conversation history, and outcomes ``skipped``, ``blocked``, ``failed``,
      or ``passed`` (``passed`` only without coaching; missing
      tools/permissions reported as ``blocked``); and (e) clean separation and
      straightforward folder+index migration across ``<actor>/skills/``,
      ``<actors-folder>/skills/``, and ``.github/skills/``.

   2. **When** the reviewer opens
      ``packages/core/assets/instructions/jarvis-actor.memory.instructions.md``
      (or the provisioned copy in ``.github/instructions/``)
      **Then** it allows links to documents outside the Actor directory
      (relative links recommended, resolved against the linking file; no
      ``..`` prohibition), states the write-boundary rule (own directory only;
      external changes only under a Contract or on explicit User instruction),
      and includes a concise two-level Actor-Skills rule covering private
      ``skills/<name>/SKILL.md``, shared
      ``<actors-folder>/skills/<name>/SKILL.md``, the single-source
      frontmatter-mirrored ``## Actor-Skills`` index (duplicate names resolved
      by link), observed-steps-only / no-secrets discipline, and
      ``.github/skills/`` for workspace-wide Copilot skills, while preserving
      all prior memory rules.

   3. **When** the reviewer opens ``docs/user guides/core.md`` (under
      ``## Actors`` → ``### Actor-Skills``) and ``packages/core/README.md``
      **Then** both consistently document both private and shared Actor-Skills,
      the single-source ``## Actor-Skills`` index, external links and write
      boundary, the reserved ``skills`` name, migration across the three skill
      tiers, and the bundled ``jarvis-actor-building-actor-skills`` meta-skill.

   4. **When** the reviewer opens a workspace in VS Code with Jarvis Core
      active (so ``.github/skills/jarvis-actor-building-actor-skills/SKILL.md``
      is provisioned) and checks Copilot's discovered skills (e.g., via ``/``
      skill completion or available skills in Chat)
      **Then** Copilot discovers ``jarvis-actor-building-actor-skills`` without
      invalid-name or metadata warnings.
