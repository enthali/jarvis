# Jarvis Contracts

This registry lists every process of the Jarvis project. A Syspilot process is a checklist that enables Jarvis actors to collaboratively create verifiable artifacts with declared ownership. Actors read this registry at session start and select the single governing process whose applicability matches the work:

- **Process-document-only work** — touching only `docs/Jarvis Contracts/`, `docs/Jarvis Actors/`, `.github/instructions/`, `.github/skills/`, the shared Actor-Skills folder, or `.syspilot/project.toml` and `.syspilot/LICENSE`, with no product source code, product specifications/Needs, tests, packaging/CI workflows, or user-facing documentation — runs under [Process Change](process-change.md).
- **All other modifications to versioned files, including mixed changes** that combine process documents with product source code, product specifications/Needs, tests, packaging/CI workflows, or user-facing documentation — run under [Change](change.md).
- **Publishing a Jarvis version** to GitHub and the VS Code Marketplace runs under [Release](release.md).
- **Refreshing the actor-model mapping** runs under [Model Considerations](model-considerations.md), adopted as defined by Syspilot v0.13.0. In Jarvis, Project Manager initializes the instance in a free crew like a Change (`docs/changes/model-considerations-{date}.md`, `Admin@<CrewN>` first); holds, integration and closure follow [Change](change.md). Admin runs the cost evaluation with the `jarvis.model-costs` skill.

**Core principles:**
- Artifact ownership is process-specific. Each process declares which artifacts it produces and who owns them.
- This process registry is the single source of artifact ownership: each process declares its artifacts and owners, and each instance's `## Goals` table states them once.
- Every artifact in a process has a guardian. An artifact without a guardian does not belong in the process.

The processes are Jarvis's own, aligned with the Syspilot `v0.13.0` `tool-dev` baseline recorded in `.syspilot/project.toml` and tailored to this project (multi-crew execution, Resource Mutex, Marketplace publication).

## Processes

- [Contract Documents](contract-documents.md) — shared goal-oriented method: `Goal | Owner | Oracle | Checked by | Status` table as the single ownership statement, replace-in-place Records, append-only Handover log, and presenting the Contract for User checks.
- [Change](change.md) — every modification to versioned source code, product specifications/Needs, tests, packaging/CI workflows, or user-facing documentation, including mixed changes that also touch process documents. Owned and run by the Project Manager; Architect, Admin, Developer, Technical Writer and Tester deliver their Goals, Quality checks them, the User validates.
- [Release](release.md) — publishing a Jarvis version to GitHub and the VS Code Marketplace. Owned by Admin, initiated and closed by the Project Manager, run in an execution crew by Admin with Technical Writer and Quality; ends in an irreversible publication, so the preflight is the final check. Still on the previous artifact-table format; its migration to the goal-oriented format is a separate Change.
- [Process Change](process-change.md) — process-document-only changes. Owned by Admin, initiated, validated with the User, and closed by the Project Manager, peer-reviewed by Quality.
- [Model Considerations](model-considerations.md) — refresh of the actor-model mapping against Min Index and the current Copilot offering. Owned by the Project Manager; Admin decides and applies, the User checks.

```{toctree}
:hidden:

contract-documents
change
release
process-change
model-considerations
```

---
*Owner: Admin. Questions or changes → contact Admin.*
