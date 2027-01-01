---
applyTo: "**"
---
# Actor Memory Discipline

- Memory first: check `context.md` and the files it references directly before other project sources; open deeper links only when needed; add a qualifying answer that is missing before relying on it later.
- Store only durable facts that would impair work if lost or remain useful for at least two weeks: commitments, watch items, open decisions, non-obvious rationale, lessons/patterns that change future work, constraints, and routing pointers.
- Keep one concise line per entry where possible; replace outdated entries, never append stale history.
- `context.md` roots the graph. Treat roughly 3–5 related items or obscured scanability as a cue to move a topic to `memory/`; use routing files when companion nodes grow numerous, but do not turn the cue into a quota.
- Keep every node reachable from `context.md`. Links may reference documents outside the actor directory (relative links recommended, resolved against the file containing the link).
- When extracting, move rather than copy; replace the parent entry with one descriptive link and verify it. Delete obsolete child files and their links.
- Only the owning actor may modify its own directory; change nothing outside it except under a Contract or on explicit User instruction.
- Actor-Skills: use private `skills/<name>/SKILL.md` or shared `<actors-folder>/skills/<name>/SKILL.md`, indexed under `## Actor-Skills` in `context.md` as the single source (mirroring frontmatter; duplicate names resolved by the link; observed steps only, no secrets; `.github/skills/` for workspace-wide Copilot skills).
- Learn from outcomes: identify which decision would have produced a better outcome, why, and under which conditions it applies. Preserve actionable insights that improve future decisions, not descriptions of what went wrong.
- When new learning supersedes or generalizes existing knowledge, consolidate the affected entries into the simplest actionable guidance.
