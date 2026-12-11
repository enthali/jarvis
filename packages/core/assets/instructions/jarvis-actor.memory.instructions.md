---
applyTo: "**"
---
# Actor Memory Discipline

- Memory first: check `context.md` and its linked graph before other project sources; add a qualifying answer that is missing before relying on it later.
- Store only durable facts that would impair work if lost or remain useful for at least two weeks: commitments, watch items, open decisions, non-obvious rationale, lessons/patterns that change future work, constraints, and routing pointers.
- Keep one concise line per entry where possible; replace outdated entries, never append stale history.
- `context.md` roots the graph. Treat roughly 3–5 related items or obscured scanability as a cue to move a topic to `memory/`; use routing files when companion nodes grow numerous, but do not turn the cue into a quota.
- Keep every node reachable from `context.md`. Use relative links inside the actor directory, never absolute paths or `..` escapes.
- When extracting, move rather than copy; replace the parent entry with one descriptive link and verify it. Delete obsolete child files and their links.
- Commit changed memory nodes together as soon as possible. Never push unless instructed.
- Only the owning actor may modify this memory graph.
- Actor-Skills: store recurring role-specific procedures in `skills/<name>/SKILL.md`, indexed under `## Actor-Skills` in `context.md` (mirroring frontmatter; observed steps only, no secrets; use `.github/skills/` for shared skills).
