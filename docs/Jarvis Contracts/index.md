# Jarvis Contracts

This registry lists every process of the Jarvis project. Each process defines a contract that binds the involved actors to one goal, declares the artifacts it produces, and names the owner of each artifact. Actors read this registry at session start and select the single governing process whose applicability matches the work:

- **Process-document-only work** — touching only `docs/Jarvis Contracts/`, `docs/Jarvis Actors/`, `docs/model-considerations.md`, `.github/instructions/`, `.github/skills/`, or `.syspilot/project.toml`, with no product source code, product specifications/Needs, tests, packaging/CI workflows, or user-facing documentation — runs under [Process Change](process-change.md).
- **All other modifications to versioned files, including mixed changes** that combine process documents with product source code, product specifications/Needs, tests, packaging/CI workflows, or user-facing documentation — run under [Change](change.md).
- **Publishing a Jarvis version** to GitHub and the VS Code Marketplace runs under [Release](release.md).

**Core principles:**
- Artifact ownership is process-specific. Each process declares which artifacts it produces and who owns them.
- This process registry is the single source of artifact ownership: each process declares its artifacts and owners, and each instance's artifact table states them once.
- Every artifact in a process has a guardian. An artifact without a guardian does not belong in the process.

The processes are Jarvis's own, aligned with the Syspilot baseline recorded in `.syspilot/project.toml` and tailored to this project.

## Processes

- [Contract Documents](contract-documents.md) — shared method for every Contract kind: single ownership statement, replace-in-place state with append-only Handover log, scope-change rule, presenting the Contract for User-owned gates, and refresh on acknowledgement.
- [Change](change.md) — every modification to versioned source code, product specifications/Needs, tests, packaging/CI workflows, or user-facing documentation, including mixed changes that also touch process documents. Owned and run by the Project Manager; Architect, Developer, Tester, Technical Writer and Admin deliver their artifacts, Quality reviews and executes the tests, the User validates.
- [Release](release.md) — publishing a Jarvis version to GitHub and the VS Code Marketplace. Owned by Admin, initiated and closed by the Project Manager, run in an execution crew by Admin with Technical Writer and Quality; ends in an irreversible publication, so the preflight is the final check.
- [Process Change](process-change.md) — process-document-only changes (`docs/Jarvis Contracts/`, `docs/Jarvis Actors/`, `docs/model-considerations.md`, `.github/instructions/`, `.github/skills/`, `.syspilot/project.toml`). Owned by Admin, initiated and closed by the Project Manager, peer-reviewed by Quality.

```{toctree}
:hidden:

contract-documents
change
release
process-change
```

---
*Owner: Admin. Questions or changes → contact Admin.*
