# Jarvis Actors

Role cards of the Jarvis actors. Each card describes one actor's domain, responsibilities, character, and perspective. Which actor participates when is decided per goal in the applicable contract (see `docs/Jarvis Contracts/index.md`).

Every actor inherits memory, messaging, escalation, and culture from the Jarvis Actor Kernel. Each actor's `context.md` links to its role card and to the contract registry.

The cards are derived from the Syspilot `v0.13.0` `tool-dev` role cards and adapted to this project; Admin is a Jarvis specialist role. The Release-specific ownership shifts of that baseline (release notes with the Technical Writer, the Release process with the Project Manager) are not yet adopted; they follow with the Release Contract's migration to the goal-oriented format.

## Roster

| Actor | Location | Domain |
|---|---|---|
| [Project Manager](Project%20Manager.md) | `@` | Strategy, intake, portfolio management, integration |
| [Architect](Architect.md) | `@CrewN` | Technical architecture, product specification |
| [Developer](Developer.md) | `@CrewN` | Implementation, unit testing |
| [Tester](Tester.md) | `@CrewN` | Adversarial testing |
| [Quality](Quality.md) | `@CrewN` | Quality review, test execution, User-owned gate recording |
| [Research](Research.md) | `@Lab` | Investigation, technical due diligence |
| [Technical Writer](Technical%20Writer.md) | `@CrewN` | User-facing product documentation |
| [Admin](Admin.md) | `@` and `@CrewN` | Project infrastructure; process, method, tool layer, resource-pool declarations, and release delivery |

## Topology, Addressing, and Crew Retro

- **Locations:** Portfolio orchestration and repository-wide infrastructure run in the root checkout (`@`: `Project Manager@`, `Admin@`), with exclusive shared resources coordinated directly through the Jarvis Resource Mutex (`jarvis-actor.resources.instructions.md`, Jarvis Core's generated `jarvis-resources.catalog.instructions.md`, and runtime state in `.jarvis/resources.yaml`, with per-Contract ownership and lifecycle in each Contract's `Resources` table). Investigation runs in `@Lab` (`Research@Lab`). Parallel Change, Process Change, and Release execution runs in isolated crew worktrees (`@Crew1`, `@Crew2`, and any overflow `@CrewN`), each hosting a full six-role crew (`Architect`, `Developer`, `Tester`, `Quality`, `Technical Writer`, `Admin`) on its own `feature/*` or `release/v{version}` branch; because `Project Manager@` owns `CrewN`, `development`, and `release-slot` (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared cut/closure/re-integration phases) and Resource Mutex holds and queues are keyed by actor, crew actors never acquire their own `CrewN` resource, `development`, or `release-slot` (acquiring only declared exclusive host test environments and, for `Admin@CrewN` during Release `Publication`, `main`).
- **Addressing:** A bare `<Role>` address resolves inside the caller's own location, so crew teammates message each other as `Architect`, `Developer`, `Tester`, `Quality`, `Technical Writer`, and `Admin`. From a worktree, address root actors with trailing `@` (`Project Manager@`, `Admin@`). From `@`, address a specific crew or lab actor as `<Role>@Crew1`, `<Role>@Crew2`, or `Research@Lab`.
- **Crew Retro:** When more than one crew is active and a Change, Process Change, or Release closes, `Project Manager@` runs the one-round `syspilot.retro`: one parallel message reaches root `Admin@` and the participating crew actors. Each recipient records durable learnings expected to matter in at least two weeks in its own `context.md` (and any `memory/contract-<kind>.md` node), exchanges them with its same-role counterparts, reconciles contradictions in its own memory only, and replies briefly to `Project Manager@`. Durable cross-role rules become binding only through a Process Change via `Admin@`.

```{toctree}
:hidden:

Project Manager
Architect
Developer
Tester
Quality
Research
Technical Writer
Admin
```

---
*Owner: Admin. Questions or changes → contact Admin.*
