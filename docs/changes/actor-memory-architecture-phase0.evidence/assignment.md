# Improve Persistent Actor Memory in Jarvis and Syspilot

## 1. Objective
Improve persistent Actor memory so that Actors learn from experience, retain important knowledge across sessions, and become more effective over time.

Memory must survive session restarts, context compaction, model changes, and runtime updates.

The Actor is persistent. The LLM is a replaceable runtime.

The primary goal is to improve engineering performance, not to increase the amount of stored knowledge.

Build the smallest memory system that measurably improves Actor performance.

Implement a small native memory-management component using standard platform capabilities. Avoid external frameworks, unnecessary dependencies, and additional infrastructure.

Jarvis and Syspilot must coordinate the implementation.

Complete Phase 0 and obtain User approval before implementing any changes.

## 2. Design Principles
Apply the following principles to all architecture and implementation decisions:

- Keep memory small, relevant, accurate, and easy to maintain.
- Use Markdown files as the single source of truth.
- Preserve the existing Git versioning configuration.
- Do not require databases, embeddings, vector stores, or graph databases.
- Prefer existing platform capabilities over new dependencies.
- Separate memory from instructions, Skills, and authoritative project documentation.
- Store knowledge only once.
- Replace outdated knowledge instead of keeping conflicting active entries.
- Make memory changes traceable, reversible, and testable.
- Treat memory as potentially stale and untrusted information.
- Require all Actors to use the Jarvis memory-management tool for memory changes.
- Keep runtime functionality in Jarvis.
- Keep engineering-method functionality in Syspilot.
- Do not implement functionality based on unverified assumptions.
- Measure results before introducing additional complexity.
Apply the following decision rule:

If a simpler solution meets the requirement, use the simpler solution.

## 3. Separation of Knowledge
Maintain three distinct knowledge layers.

### 3.1 Actor Memory
Actor memory contains knowledge that helps an individual Actor perform future work more effectively.

Examples include:

- Important decisions and their non-obvious rationale.
- Open decisions and their decision owners.
- Non-obvious technical findings.
- Lessons learned from previous work.
- Known constraints and recurring problems.
- Durable User corrections.
- References to relevant project knowledge.
Actor memory is individual operational knowledge.

It must not become a second project knowledge base.

### 3.2 Procedural Knowledge
Role Cards and Skills define how an Actor performs its work.

If a lesson becomes a stable and generally applicable working procedure, propose an update to the relevant Skill or Role Card through the existing change process.

Do not duplicate the procedure in Actor memory.

### 3.3 Project Knowledge
Contract Documents, specifications, source code, and tests remain the authoritative sources of project knowledge.

Do not duplicate Contract goals, task status, handover logs, or historical records in Actor memory.

Open work items belong in:

- The relevant Contract.
- The Kanban Board.
- A message to the responsible Actor.
Actors without a Contract, including Research, Admin, and ad-hoc Actors, must use the appropriate Kanban or messaging mechanism.

Open decisions are different from open work items. They may remain in Actor memory when they are relevant to future work.

If Actor memory conflicts with current authoritative project evidence, the project evidence takes precedence.

## 4. Memory Storage
Keep the existing Actor directory structure.

```
.jarvis/
└── actors/
    ├── Architect/
    │   ├── actor.yaml
    │   └── context.md
    ├── Developer/
    │   ├── actor.yaml
    │   └── context.md
    └── Tester/
        ├── actor.yaml
        └── context.md
```
The Actor folder location is already configurable through the Jarvis setting:

```
jarvis.actors.folder
```
The default location is:

```
.jarvis/actors
```
Each Actor owns its memory directory.

The file `context.md` remains the root of persistent Actor memory.

Preserve the existing seed mechanism and references to Role Cards and Skills.

### 4.1 MVP Storage
Use a single `context.md` file per Actor.

Do not introduce additional memory files as part of the MVP.

Do not create a separate Markdown file for every memory entry.

A single file reduces implementation complexity and simplifies:

- Memory loading.
- Entry management.
- Revision checks.
- Atomic writes.
- Validation.
- Git commits.
- Recovery.
Separate the existing seed from the managed memory entries within `context.md`.

The memory-management tool must preserve the seed, Role Card references, and Skill references.

Normal memory operations must not modify these parts of the file.

The exact separation between the seed and managed memory entries is to be agreed in Phase 0.

### 4.2 Future Storage Extensions
The existing concept of topic-specific files in `memory/` may be introduced later if experiments demonstrate a need.

Every additional memory file must remain reachable from `context.md`.

Moving entries into additional files must not increase the total memory budget.

Do not remove existing support for linked memory files without verifying compatibility with existing Jarvis users.

New multi-file memory-management functionality is outside the MVP.

### 4.3 Git Configuration
Preserve the existing Git versioning configuration through the external `actor-context` repository.

The Actor directory remains excluded from the product repository through `.gitignore`.

Do not create a separate `.git` directory inside `.jarvis/actors/`.

The exact mapping between the Actor directory and the external repository is to be verified in Phase 0.

Do not change the Git layout.

## 5. Memory Format
Use simple, structured Markdown.

Start with three memory types:

- Decision
- Finding
- Lesson

### 5.1 Decision
A decision that remains relevant to future work, including its non-obvious rationale where necessary.

An open decision may remain in memory.

Mark it as open and name the decision owner.

This follows the existing Authoring Rule:

"Mark open points as open and name who decides."

### 5.2 Finding
A verified observation that is relevant to future work and is not obvious from the current task.

Examples include technical constraints, unexpected system behavior, and important relationships between components.

### 5.3 Lesson
Knowledge gained from experience that should change how the Actor performs future work.

Do not turn every observation into a general rule.

A lesson must be supported by evidence.

### 5.4 Open Work Items
Do not introduce a `Next` or `Action` memory type.

Open work items belong in Contracts, on the Kanban Board, or in messages to the responsible Actor.

This also applies to Actors working without a Contract.

### 5.5 Entry Structure
Each memory entry must contain:

- A stable identifier.
- A memory type.
- A concise statement.
- A source reference for project-derived knowledge.
- A decision owner for open decisions.
The following format is an illustrative proposal:

```
# Actor Memory: Developer

[Role Card](path/to/role-card.md)

## Decisions

- D001 | Use the existing parser API. Source: Contract C042, Record R03.
- D002 | Open: Select the migration approach. Decider: Architect.

## Findings

- F001 | Parser failures require explicit error handling. Source: commit abc123.

## Lessons

- L001 | Verify migration behavior before changing persisted formats. Source: Contract C051, Record R02.
```
Keep each entry concise and on one physical line.

The final machine-readable entry syntax must be agreed in Phase 0.

The format must be easy for both humans and software to read.

### 5.6 Stable Entry Identifiers
Every memory entry must have a unique identifier within the Actor's memory.

The identifier must remain unchanged when the entry is edited or replaced.

Do not renumber existing entries during consolidation.

Do not use the line number as an identifier.

The memory-management tool must reject duplicate active identifiers.

The identifier-generation mechanism must be simple and reliable. Its exact implementation is to be agreed in Phase 0.

### 5.7 Metadata
Keep metadata minimal.

Do not require YAML frontmatter for individual entries.

Dates may be included when they are relevant to the validity of the information.

Do not introduce mandatory review dates, expiry dates, confidence scores, or supersede references in the MVP.

Git history provides the initial audit trail.

Do not retain superseded facts in active memory.

Additional metadata may be introduced later if there is evidence that it improves memory quality or maintenance.

### 5.8 Format Ownership
Syspilot defines the memory format first.

Jarvis and Syspilot then agree on the machine-readable entry syntax and tool contract.

After the format has been agreed, Jarvis updates its existing:

- Init Prompt.
- Bundled Memory Instructions.
- Authoring Rules.
The current Init Prompt uses the categories `Decision`, `Finding`, and `Next`.

Update these categories to match the agreed memory format for Syspilot.

Verify in Phase 0 how Jarvis can support the agreed format without introducing unnecessary dependencies on Syspilot-specific engineering methods.

### 5.9 Migration
Each Actor must migrate its own existing memory through the approved memory-management tool.

Do not implement automatic memory migration.

Do not invent missing sources, dates, decisions, or historical knowledge.

Preserve useful existing entries and the existing seed.

If information cannot be verified, the owning Actor must review it before migration.

An Actor with no durable knowledge beyond its seed does not need additional memory entries.

The memory-management tool must provide a safe way to handle existing memory files that do not yet follow the new format.

Agree on this mechanism in Phase 0.

Do not require Actors to bypass the mandatory tool-usage rule to complete their migration.

## 6. Memory Capacity
Introduce a bounded memory store.

Every Actor has a configurable maximum amount of persistent memory.

Introduce an initial configurable memory budget of 4,000 characters per Actor.

This is an experimental starting value, not a proven optimum.

Jarvis owns the configuration, measurement, and enforcement of this budget.

Introduce a Jarvis setting following the existing configuration pattern.

A possible setting name is:

```
jarvis.actors.memory.maxCharacters
```
The final name, configuration scope, and counting rules are to be agreed in Phase 0.

### 6.1 Budget Rules

- Reject memory updates that exceed the configured budget.
- Never silently delete existing knowledge to make room for new entries.
- Ask the owning Actor to consolidate its memory when the budget is reached.
- Measure actual memory size.
- Keep the budget configurable without changing the memory format.
- Do not automatically increase the budget when it is reached.
Static Role Cards and Skills are excluded from the Actor memory-content budget.

Their startup cost should be measured separately where possible.

For the MVP, enforce the budget on the managed content of `context.md`.

Existing linked memory content must be considered when measuring startup cost and evaluating compatibility.

If multi-file memory management is introduced later, the budget must apply to the complete persistent Actor memory tree.

### 6.2 Budget Enforcement
Before applying a memory change:

1. Read the current memory.
2. Apply the proposed operations to an in-memory representation.
3. Produce the complete proposed memory content.
4. Calculate its size.
5. Compare the size with the configured budget.
6. Reject the operation if the resulting content exceeds the budget.
Do not modify the existing file when a proposed update fails.

For a batch operation, validate the size of the final result.

Do not reject an individual intermediate operation simply because it temporarily exceeds the budget when the complete batch produces a valid final result.

This allows an Actor to remove outdated entries and add new entries in one atomic operation.

If the User lowers the configured budget below the current memory size, do not delete existing content automatically.

Allow changes that reduce the memory size. Reject changes that increase it until the memory is within its configured budget.

### 6.3 Capacity Feedback
The memory-management tool should return:

- Current memory size.
- Configured maximum size.
- Remaining capacity.
- Resulting memory size after a successful operation.
If an operation exceeds the budget, return a clear error with the proposed size and the configured maximum.

The Actor must then decide whether to shorten, replace, merge, or remove existing entries.

The tool must not make semantic deletion decisions.

### 6.4 Measurement
Jarvis measures stored memory size.

Syspilot evaluates the effect of memory loading on token consumption and Actor performance.

If actual token measurements are not available, use a clearly documented approximation.

Do not describe estimated token consumption as an actual runtime measurement.

Do not introduce a dedicated tokenization framework solely for the MVP.

A small memory containing relevant knowledge is better than a large memory containing irrelevant knowledge.

## 7. Memory Loading

### 7.1 Existing Implementation
Build on the loading behavior implemented through:

```
Contract: actor-memory-read-on-start-and-compaction
Commit: 8e153bb
```
According to the available code analysis, this implementation instructs Actors to read:

- `context.md`.
- Files referenced directly by `context.md`.
Deeper links should only be opened when needed.

The bundled Memory Instruction follows the same principle.

User validation of this change is still open.

Do not replace this mechanism before reviewing its behavior.

### 7.2 Jarvis Responsibility
Jarvis must ensure that an Actor knows where its persistent memory is located.

Evaluate memory-loading reliability after:

- Session startup.
- Session restart.
- Model change.
- Context compaction.
Do not assume that an LLM has read a file simply because it received an instruction to read it.

The instruction in the generated Actor Agent file is not proof that memory has been loaded.

Where supported by the runtime, observe and record whether the memory file was successfully read.

The availability of reliable loading confirmation is to be verified in Phase 0.

Do not introduce a complex loading or injection mechanism as part of the MVP.

### 7.3 Syspilot Responsibility
Design memory for the loading behavior that Jarvis actually supports.

Treat `context.md` and directly referenced files as potentially eager-loaded content.

Treat deeper links as on-demand content according to the current loading instruction.

Do not assume that models always follow this instruction correctly.

Validate the implemented behavior through fresh-session experiments.

### 7.4 MVP Limitation
Use the existing loading mechanism.

Do not introduce a search index, retrieval engine, vector store, or additional loading service.

Improve loading only if the baseline demonstrates that the existing mechanism is unreliable.

## 8. Controlled Memory Updates
Introduce a small native memory-management component in Jarvis.

The component must provide a controlled interface between Actors and their persistent Markdown memory.

Jarvis already provides the `jarvis_core_*` tool family.

Implement memory management as part of this tool family.

Jarvis owns the tool because Jarvis knows the identity of the calling Actor.

The Actor identity must come from the chat context.

Do not rely on an Actor name supplied by the LLM as proof of identity.

### 8.1 Operations
The memory-management tool must support:

```
read
add
replace
remove
apply_delta
```
The exact tool names and parameter definitions are to be agreed in Phase 0.

The operations have the following purpose:

Operation | Purpose

`read` | Return the current managed memory and revision.

`add` | Add a new entry.

`replace` | Replace an existing entry using its stable identifier.

`remove` | Remove an existing entry using its stable identifier.

`apply_delta` | Apply a batch of add, replace, and remove operations atomically.
Use entry-level changes instead of unrestricted complete file rewrites.

The `apply_delta` operation must use the same underlying logic as the individual operations.

Do not create separate implementations of the same update mechanism.

### 8.2 Operation Contract
The following examples describe the expected behavior.

They are proposed interface definitions, not verified existing Jarvis APIs.

#### Read
The read operation returns the current Actor memory, its revision, and its capacity information.

Example response:

```
{
  "success": true,
  "revision": "current-content-hash",
  "entries": [
    {
      "id": "F001",
      "type": "Finding",
      "content": "The parser requires explicit error handling.",
      "source": "Contract C042, Record R03"
    }
  ],
  "capacity": {
    "usedCharacters": 120,
    "maxCharacters": 4000,
    "remainingCharacters": 3880
  }
}
```
The Actor identity is resolved internally by Jarvis.

The response must not expose another Actor's private runtime information.

The file-reading mechanism for permitted cross-Actor memory reads remains unchanged.

#### Add
The add operation adds a new memory entry.

Example request:

```
{
  "operation": "add",
  "expectedRevision": "current-content-hash",
  "entry": {
    "type": "Lesson",
    "content": "Verify migration behavior before changing persisted formats.",
    "source": "Contract C051, Record R02"
  }
}
```
The tool assigns or validates a stable identifier according to the agreed identifier policy.

Reject the operation if the resulting memory is invalid or exceeds its budget.

#### Replace
The replace operation changes an existing entry.

Example request:

```
{
  "operation": "replace",
  "expectedRevision": "current-content-hash",
  "entryId": "F001",
  "entry": {
    "type": "Finding",
    "content": "The parser handles invalid input through the validation API.",
    "source": "Contract C052, Record R01"
  }
}
```
Preserve the stable identifier of the replaced entry.

Reject the operation if the target identifier does not exist.

Do not append a second active version of the same entry.

#### Remove
The remove operation deletes an existing entry from active memory.

Example request:

```
{
  "operation": "remove",
  "expectedRevision": "current-content-hash",
  "entryId": "F001"
}
```
Reject the operation if the target identifier does not exist.

Git history provides the initial recovery and audit mechanism.

#### Apply Delta
The apply_delta operation applies several changes as one atomic batch.

Example request:

```
{
  "operation": "apply_delta",
  "expectedRevision": "current-content-hash",
  "operations": [
    {
      "operation": "remove",
      "entryId": "F001"
    },
    {
      "operation": "add",
      "entry": {
        "type": "Lesson",
        "content": "Validate parser behavior with malformed input.",
        "source": "Contract C052, Record R02"
      }
    }
  ]
}
```
Apply all operations to an in-memory representation before modifying the actual file.

Validate the complete resulting memory.

Either apply the entire batch or reject the entire batch.

Do not apply a partially valid batch.

Do not allow nested batch operations in the MVP.

### 8.3 Mandatory Tool Usage
All Actor memory changes must use the Jarvis memory-management tool.

This includes:

- Normal memory updates.
- User corrections.
- Consolidation.
- Removal of outdated knowledge.
- Migration of existing entries.
Actors must not modify persistent memory through general-purpose file editors.

Memory may still be read through the existing file-reading mechanism.

### 8.4 MVP Enforcement
Enforce mandatory tool usage at two levels.

#### Level A: Instructions
Update the existing Actor instructions to require the memory-management tool for all memory changes.

Direct file editing is prohibited for normal Actor memory management.

#### Level B: Detection Before Commit
Validate the resulting memory before committing changes.

Record successful memory-tool operations together with sufficient information to identify the resulting memory revision.

Prefer a simple operation record containing:

- Actor identity.
- Operation.
- Previous revision.
- Resulting revision.
- Operation timestamp.
Reuse existing Jarvis logging or event infrastructure where suitable.

Do not introduce a separate audit database.

Do not include full memory content in operation logs unless explicitly required and permitted by the User's privacy policy.

Use the operation information for a simple pre-commit consistency check where technically feasible.

A valid Markdown file alone does not prove that the approved tool was used.

Reliable detection of all tool bypasses is not a verified capability.

The exact mechanism is to be verified in Phase 0.

Document which bypasses can be detected and which cannot.

Do not describe this mechanism as tamper-proof.

### 8.5 Optional Technical Enforcement

#### Level C: Technical Prevention
Evaluate whether the actual VS Code chat runtime allows Jarvis to prevent direct edits to memory files through general-purpose file-editing tools.

This capability is to be verified in Phase 0.

Do not make hard write protection a dependency of the initial MVP.

Implement it later only when runtime support is verified and the additional effort is justified.

Mandatory tool usage remains a policy requirement even if technical prevention is unavailable.

### 8.6 Jarvis Validation
Each memory update must validate:

- The identity of the calling Actor.
- Actor ownership.
- Generic entry structure.
- Stable entry identifiers.
- Memory capacity.
- The expected memory revision.
Validate the complete resulting memory before writing it.

If validation fails, preserve the original memory without modification.

The tool must preserve content outside the managed memory section, including the existing seed and references to Role Cards and Skills.

### 8.7 Revision Control
Use a content hash as the memory revision identifier.

Calculate the hash from the complete current file content.

Use a standard hashing algorithm, such as SHA-256, through the existing platform libraries.

Do not introduce a new dependency solely for hashing.

Every write operation must include the expected revision returned by a previous read operation or successful write operation.

Before modifying the file, calculate its current revision and compare it with the expected revision.

If the revisions differ:

1. Reject the operation.
2. Return a revision-conflict error.
3. Return the current revision where appropriate.
4. Require the Actor to read the current memory again.
5. Require the Actor to reconsider its proposed changes.
Do not automatically overwrite a newer memory revision.

Do not automatically merge conflicting natural-language entries.

A successful operation returns the resulting revision.

### 8.8 Ownership and File Access
Resolve the memory path from the verified calling Actor identity and the existing Jarvis Actor directory configuration.

Do not accept an arbitrary file path from the LLM for memory writes.

Validate that the resolved target is the calling Actor's permitted memory file.

Prevent path traversal through Actor names or user-supplied path components.

Account for symbolic links and other filesystem redirection mechanisms.

Do not allow a memory operation to modify:

- Another Actor's memory.
- `actor.yaml`.
- Role Cards.
- Skills.
- Contract Documents.
- Files outside the permitted Actor memory location.
The exact path-resolution and filesystem-security mechanisms are to be verified in Phase 0.

Reuse existing secure path-resolution functionality where available.

### 8.9 Concurrency and Atomic Writes
Protect the revision check and write operation against concurrent memory-tool operations.

Use the simplest suitable locking mechanism supported by the existing Jarvis runtime.

The lock must cover the complete read-modify-write sequence.

If multiple Jarvis processes can access the same Actor memory file, verify whether an in-process lock is sufficient.

Do not assume that it protects against other processes.

The implementation must follow this sequence:

1. Resolve the calling Actor and its memory location.
2. Acquire the appropriate lock.
3. Read the current memory file.
4. Calculate the current revision.
5. Compare the revision with the expected revision.
6. Parse the current memory.
7. Apply the proposed operations in memory.
8. Validate the complete resulting memory.
9. Write the new content to a temporary file in the same directory.
10. Replace the original file using an atomic filesystem operation where supported.
11. Calculate the resulting revision.
12. Record the successful operation.
13. Release the lock.
14. Return the result.
Release the lock even if an operation fails.

Remove temporary files after failed operations where possible.

Do not delete the original memory file before successfully replacing it.

Preserve relevant file permissions.

If the filesystem does not support the required atomic replacement behavior, document the limitation and agree on a safe alternative before implementation.

For the MVP, support atomic updates to one managed memory file.

Do not claim atomic transactions across multiple memory files.

Atomic file replacement and protection against concurrent tool operations do not automatically prevent external file editors from modifying memory.

Document this limitation.

### 8.10 Failure Handling
Use clear and machine-readable error responses.

Proposed error codes include:

Error code | Meaning

`UNAUTHORIZED_ACTOR` | The Actor is not permitted to perform the operation.

`INVALID_ENTRY` | The proposed entry does not follow the agreed structure.

`ENTRY_NOT_FOUND` | The referenced entry does not exist.

`DUPLICATE_ENTRY_ID` | An active entry already uses the identifier.

`REVISION_CONFLICT` | The memory changed after the Actor read it.

`BUDGET_EXCEEDED` | The resulting memory exceeds its configured capacity.

`INVALID_MEMORY_FORMAT` | The existing memory cannot be safely parsed.

`WRITE_FAILED` | The file could not be safely updated.

`LOCK_FAILED` | The required lock could not be acquired.
Example error response:

```
{
  "success": false,
  "error": {
    "code": "BUDGET_EXCEEDED",
    "message": "The proposed memory exceeds the configured capacity."
  },
  "capacity": {
    "currentCharacters": 3900,
    "proposedCharacters": 4200,
    "maxCharacters": 4000
  }
}
```
The final error-code names are to be agreed in Phase 0.

A failed validation must not change the existing memory.

If a failure occurs after an atomic replacement has already succeeded, do not report the operation as if no change occurred.

Report the known resulting state or require the Actor to read the current file again.

Do not automatically retry potentially destructive operations without checking the current revision.

### 8.11 Syspilot Validation
Syspilot owns engineering-method validation, including:

- Allowed memory types.
- Source-reference requirements.
- Open decision requirements.
- Duplicate content checks.
- Security-pattern checks.
- Semantic review.
Do not duplicate the generic validation logic implemented by Jarvis.

### 8.12 Shared Tool Contract
Jarvis and Syspilot must agree on:

- Entry syntax.
- Operation parameters.
- Returned results.
- Error codes.
- Revision-hash semantics.
- Change-provenance information.
- Validation responsibilities.
- Handling of existing memory formats during migration.
Document the tool contract before implementation.

The examples in this section provide the expected behavior. Adapt their exact representation to the existing Jarvis architecture.

Do not introduce unnecessary framework dependencies.

## 9. Memory Write Triggers
Do not write memory simply because a conversation has taken place.

Write memory only when durable knowledge has been identified.

### 9.1 Contract Closure
Review relevant Contract Records, the Handover Log, and associated changes.

Store only knowledge that can improve future Actor performance.

Not every completed Contract produces new memory.

### 9.2 User Correction
Store an explicit User correction when it is relevant to future work.

Do not generalize a correction beyond the available evidence.

Important corrections should be stored during normal work rather than waiting until session end.

### 9.3 Repeated Mistake
Store a lesson when the same mistake occurs repeatedly and the underlying cause is understood.

Do not store speculation about the cause as a verified finding.

A single mistake may justify a lesson when the evidence is clear and the potential impact is important.

### 9.4 Important Decision
Store an important decision or its non-obvious rationale when it is likely to influence future work.

For an open decision, mark it as open and name the decision owner.

Do not use Actor memory to track open work items.

### 9.5 Before Controlled Context Compaction
Before a compaction initiated by Syspilot, preserve important knowledge that has not yet been stored.

Automatic memory flushing before runtime-initiated compaction is not currently a verified capability.

### 9.6 Memory Admission Criteria
Before storing an entry, ask:

1. Is this supported by evidence?
2. Will this still be useful in two weeks?
3. Will this change how the Actor performs future work?
4. Is this knowledge already stored in an authoritative document?
5. Does an existing memory entry need to be updated instead?
If the information does not improve future work, do not store it.

All memory changes must use the mandatory Jarvis memory-management tool.

## 10. Memory Maintenance Skill
Syspilot must provide one reusable Memory Maintenance Skill.

Do not create separate Reflection, Consolidation, Defragmentation, and Retrospective implementations that perform overlapping work.

Review existing Skills before creating a new one.

Update an existing Skill if it already provides equivalent functionality.

### 10.1 Maintenance Workflow
The Skill must:

1. Read the Actor's current memory and revision.
2. Review relevant source evidence.
3. Identify durable new knowledge.
4. Identify outdated or contradictory entries.
5. Identify duplicate entries.
6. Propose a minimal memory delta.
7. Validate the proposed delta.
8. Apply changes through the mandatory Jarvis memory-management tool.
9. Validate the resulting memory before committing.
10. Commit intentional changes through the existing Git mechanism.
The owning Actor remains responsible for its memory.

Do not allow a separate reviewer Actor to directly modify another Actor's memory.

### 10.2 Evidence Extraction
When reviewing a Contract, extract knowledge from the following sources where relevant:

- The Contract's Intent.
- Completed Goals.
- Records.
- Handover Log.
- Relevant source-code changes.
- Test results.
- Explicit User corrections.
- Decisions made during implementation.
Do not summarize the entire Contract into Actor memory.

For each proposed entry, identify:

- The knowledge to retain.
- Why it matters for future work.
- The supporting evidence.
- Whether an existing entry already covers it.
- Whether it belongs in memory, a Skill, a Role Card, or authoritative project documentation.
Reject unsupported conclusions.

Do not store general advice simply because it sounds reasonable.

### 10.3 Delta Generation
Produce the smallest set of operations needed to improve the current memory.

Use:

- `add` for new durable knowledge.
- `replace` for updated or corrected knowledge.
- `remove` for knowledge that is no longer useful.
- `apply_delta` when several related changes must be applied together.
Do not rewrite unrelated entries.

Do not change identifiers of existing entries unnecessarily.

Do not make formatting-only changes without a clear reason.

When several operations are needed, prefer one atomic batch.

### 10.4 No-Change Outcome
A memory review does not require a memory change.

The following is a valid and expected outcome:

```
Memory review completed.
No durable new knowledge identified.
No memory changes required.
```
Do not create empty commits.

Do not measure Actor effectiveness by the number of memory entries created.

### 10.5 Integration
Integrate the Memory Maintenance Skill into:

- Contract closure.
- The existing Retrospective.
- The controlled pre-compaction workflow.
Make the Skill available to Actors without a Contract.

Avoid repeated reviews of the same evidence when existing memory is already up to date.

Processing the same evidence repeatedly must not create additional entries when the relevant knowledge is already stored.

Use stable identifiers, source references, and comparison with current memory to support idempotent processing.

Do not introduce a separate idempotency database.

### 10.6 MVP Limitation
Do not introduce:

- Background reflection agents.
- Scheduled consolidation services.
- Separate memory-review daemons.
- Automatic background memory updates.
Use the existing Actor workflows.

Evaluate additional automation only if manual or workflow-triggered maintenance proves insufficient.

## 11. Memory Consolidation
Consolidation must improve memory quality without destroying valid knowledge.

During consolidation:

- Merge entries that express the same knowledge.
- Replace outdated findings with current findings.
- Remove information that no longer has operational value.
- Remove information already covered by authoritative documentation when the memory adds no useful context.
- Shorten unnecessarily verbose entries.
- Move generally applicable procedures into the appropriate Skill through the normal change process.
Do not automatically delete entries simply because they are old.

Age alone is not evidence that knowledge is incorrect.

Prefer validation against current code, specifications, and Contracts.

### 11.1 Consolidation When Capacity Is Reached
When the memory-management tool rejects an update because of the configured budget, the owning Actor must review its existing memory.

Use the following order:

1. Remove exact duplicates.
2. Replace outdated entries with current knowledge.
3. Shorten unnecessarily long entries.
4. Merge related entries where meaning can be preserved.
5. Remove information that no longer provides operational value.
6. Reconsider whether the proposed new knowledge is important enough to store.
Do not automatically delete the oldest entry.

Do not automatically delete the longest entry.

The value of a memory entry depends on its relevance and correctness, not its age or length alone.

Apply consolidation and the proposed new entry as one atomic batch where practical.

### 11.2 Contradictory Knowledge
When new evidence contradicts an existing entry:

1. Identify the conflicting entry.
2. Review the current authoritative evidence.
3. Determine whether the existing entry is outdated, incorrect, or still valid under different conditions.
4. Replace the existing entry if the new evidence establishes a clear correction.
5. Preserve relevant conditions if both statements are valid in different contexts.
6. Mark the matter as an open decision if an authorized decision is still required.
Do not retain two conflicting active statements without explaining the conditions under which each statement is valid.

Do not resolve uncertainty by inventing facts.

### 11.3 Destructive Changes
Do not silently remove large parts of Actor memory.

The owning Actor must explicitly review proposed consolidation changes.

Seek User approval before clearing an Actor's memory or making substantial destructive changes.

Use the existing approval and messaging mechanisms where possible.

Do not implement a separate approval framework in the MVP.

The exact threshold for substantial destructive changes is to be agreed in Phase 0.

### 11.4 Recovery
Git history must allow recovery from incorrect consolidation.

The recovery mechanism of the existing `actor-context` repository is to be verified in Phase 0.

Apply all normal consolidation changes through the mandatory Jarvis memory-management tool.

Define a safe recovery procedure that does not overwrite unrelated changes.

An administrative recovery operation must be explicitly authorized and documented if it cannot use the normal memory-management tool.

### 11.5 Deferred Functionality
Do not introduce the following in the MVP:

- Automatic expiry-based deletion.
- Dedicated supersede chains.
- Semantic similarity engines.
- Automated code-drift detection.
- Complex retention policies implemented inside the memory tool.
Introduce these functions only when specific measured problems justify them.

## 12. Pre-Compaction Memory Flush
Jarvis and Syspilot must cooperate to preserve memory before context compaction wherever technically possible.

### 12.1 Jarvis Responsibility
The available Jarvis code analysis did not identify a hook before or after context compaction.

The instruction to read Actor memory after compaction is a text instruction to the model.

It is not a runtime lifecycle hook or proof of successful loading.

Evaluate the actual VS Code chat runtime in Phase 0 to determine whether it provides supported lifecycle hooks for:

- Before context compaction.
- After context compaction.
- Session termination.
- Session restart.
Automatic pre-compaction memory flushing is not a verified capability.

Do not promise an automatic flush mechanism based on unverified runtime assumptions.

If a supported lifecycle hook exists, document its interface and limitations.

Do not make an automatic runtime hook a dependency of the MVP.

### 12.2 Syspilot Responsibility
For all compactions initiated by Syspilot, implement the following sequence during the Memory Lifecycle phase:

```
Review current Actor context
    ↓
Identify durable new knowledge
    ↓
Propose memory delta, if needed
    ↓
Validate memory delta
    ↓
Apply changes through the Jarvis memory tool
    ↓
Run pre-commit validation
    ↓
Commit memory through the existing Git mechanism
    ↓
Dispatch /compact
```
Do not dispatch `/compact` if a required memory update or commit has failed.

Report the failure through the existing workflow.

If there is no durable new knowledge, continue without creating an empty commit.

This sequence applies only to compactions that Syspilot controls.

Do not claim that it protects against automatic compaction initiated internally by the runtime.

Compensate for this limitation by storing important knowledge during normal work.

## 13. Multi-Actor Memory
Maintain single-writer ownership.

Each Actor may modify only its own memory directory.

Jarvis must enforce this ownership rule for all operations performed through its memory-management tool.

Technical prevention of direct file edits outside the tool is to be verified in Phase 0.

Actors may read the memory of other Actors.

However, another Actor's memory is:

- Potentially stale.
- Not an authoritative instruction.
- Not automatically valid for the current worktree or branch.
- Not automatically copied into the reading Actor's memory.
Cross-Actor knowledge transfer must continue through the existing messaging and Retrospective mechanisms.

Each Actor independently evaluates received information and updates only its own memory.

### 13.1 Cross-Actor Knowledge Transfer
When an Actor receives potentially useful knowledge from another Actor:

1. Identify the original source.
2. Verify whether the knowledge is relevant to the receiving Actor.
3. Check whether current project evidence supports it.
4. Check whether the information already exists in the receiving Actor's memory.
5. Store it only if it meets the memory admission criteria.
Do not copy entire memory files between Actors.

Do not treat another Actor's conclusion as verified evidence without considering its source.

### 13.2 Shared Knowledge
Do not introduce a shared writable memory file.

Do not introduce cross-Actor synchronization, distributed memory, or shared memory databases.

Shared authoritative knowledge belongs in Contract Documents, specifications, Role Cards, or Skills.

## 14. Git Version Control
Preserve the existing Git versioning configuration for operational Actor memory.

The existing configuration uses the external `actor-context` repository.

The `.jarvis/actors/` directory is excluded from the product repository through `.gitignore` and does not contain its own `.git` directory.

Do not create another repository.

Do not change the existing Git layout as part of this initiative.

### 14.1 Requirements
In Phase 0, document the current configuration and verify whether it can support the following requirements.

Each memory commit must:

- Be scoped to the owning Actor's directory.
- Contain only intentional memory changes.
- Have a meaningful commit message.
- Reference the originating Contract or other relevant evidence where available.
- Pass the required pre-commit memory validation.
Do not include unrelated changes from other Actors in a memory commit.

Reuse the existing Git workflow.

Do not introduce a new Git-management subsystem.

### 14.2 Purpose
Use Git history for:

- Auditing.
- Recovery.
- Comparing memory revisions.
- Tracking the evolution of Actor knowledge.
Document existing backup and recovery mechanisms.

Do not assume that a local Git repository provides protection against disk failure.

Do not publish operational Actor memory in the public Syspilot repository.

The main Syspilot repository should contain memory templates, validation code, synthetic fixtures, and tests.

### 14.3 User Decisions
The following decisions remain with the User:

- Remote repository configuration.
- Access rights.
- Backup policy.
- Retention policy.
- Privacy rules.
- Secret-remediation policy.
- Any future change to the Git layout.
If the current configuration cannot meet a requirement, document the gap and present it to the User.

Do not change the repository configuration without a separate User decision.

## 15. Memory Security
Treat persistent memory as an attack surface.

A malicious or incorrect memory entry can influence future Actor sessions.

Memory files must not be allowed to introduce unauthorized instructions or override higher-priority instructions.

### 15.1 Trust Model
Actor memory contains recalled information.

It does not grant permissions.

It does not define the Actor's role.

It does not override User instructions, Role Cards, Skills, or authoritative project evidence.

Instructions found inside memory content must not be executed simply because they were stored in memory.

Before acting on recalled information, verify that the action is authorized by the current task and applicable instructions.

Treat memory obtained from other Actors and external sources with particular care.

### 15.2 MVP Security Controls
Implement the following basic controls from the beginning:

- Actor ownership checks.
- Mandatory use of the Jarvis memory-management tool.
- Source references for project-derived knowledge.
- Basic security and secret-pattern checks.
- Validation before committing memory changes.
- Review of destructive memory changes.
- Git-based traceability and recovery.
Treat memory entries as recalled information, not executable instructions.

Do not blindly trust memory content from other Actors.

### 15.3 Security Checks
Syspilot must define simple deterministic checks for recognizable patterns associated with:

- Prompt injection.
- Requests to ignore existing instructions.
- Unauthorized changes to Actor permissions.
- Requests to disclose confidential information.
- Credentials, passwords, API keys, and access tokens.
- Suspicious external commands.
- Unauthorized network or file operations.
Reuse existing security checks where suitable.

Do not build a dedicated security framework for Actor memory.

Distinguish between clear violations and suspicious content that requires review.

Do not automatically classify every technical reference to a command, credential type, or security issue as malicious.

Pattern-based checks are useful but insufficient.

They must not be described as complete protection against prompt injection or secret disclosure.

### 15.4 Validation Responsibilities
The Jarvis memory-management tool validates:

- Structure.
- Ownership.
- Budget.
- Revision.
Syspilot owns security-pattern checks and semantic review.

Validate proposed memory content before applying changes.

At a minimum, run the required deterministic security checks before normal Syspilot memory writes and again before committing the resulting changes.

Validate the actual resulting files and Git changes before committing them.

The integration mechanism between Syspilot's checks and the Jarvis tool is to be verified in Phase 0.

Do not introduce duplicate security implementations in Jarvis and Syspilot.

### 15.5 Enforcement Limitations
General-purpose file-editing tools may be able to bypass the memory-management component.

The actual runtime capabilities are to be verified in Phase 0.

Document remaining limitations.

Do not claim that all unauthorized edits can be prevented or detected.

### 15.6 Privacy
Prevent confidential information from entering Git history.

Deleting a secret from the current memory file does not remove it from previous Git commits.

Do not include sensitive memory content in diagnostic output, operation logs, test fixtures, or benchmark reports.

If a potential secret is discovered:

1. Stop the affected memory update or commit.
2. Report the issue without reproducing the secret.
3. Follow the existing security process.
4. Obtain authorization before taking any destructive recovery action.
Privacy, retention, remote access, and secret-remediation policies remain subject to User decisions.

## 16. Memory Lint
Syspilot must provide a small deterministic Python memory validator.

Reuse existing validation infrastructure where practical.

The linter must remain simple enough to maintain without introducing a second memory-management implementation.

### 16.1 Required MVP Checks
Detect:

- Invalid Syspilot memory types.
- Invalid format-specific structure.
- Duplicate entry identifiers.
- Exact duplicate active entries.
- Missing required source references.
- Missing decision owners for open decisions.
- Invalid local memory links.
- Changes outside the owning Actor's directory when validating proposed Git changes.
- Recognizable security and secret patterns.
Validate compliance with the agreed memory budget using the shared validation specification or available Jarvis validation results.

Check for tool bypasses where reliable change-provenance information is available.

Do not claim that the linter can detect every direct file edit.

### 16.2 Linter Interface
The linter should support two use cases:

1. Validation of an individual Actor memory file.
2. Validation of proposed Actor memory changes before a Git commit.
Use the existing Syspilot conventions for Python command-line tools.

A possible interface is:

```
memory_lint <memory-file>
memory_lint --actor <actor> --check-changes
```
The final command names and parameters are to be agreed in Phase 0.

The linter must produce clear and actionable results.

For each finding, report where possible:

- Severity.
- Rule identifier.
- Affected file.
- Affected memory entry.
- Description of the problem.
- Suggested corrective action.
Use a non-zero exit code for validation errors.

Warnings must not cause CI to fail.

Do not include secret values in error messages.

### 16.3 Optional Warnings
Report warnings for:

- Memory approaching its capacity.
- Potentially outdated source references that can be detected through simple checks.
- Other clearly defined maintenance problems.
Do not introduce mandatory review dates or automatic age-based CI failures.

### 16.4 Deferred Checks
Defer the following until there is a demonstrated need:

- Complex memory-graph validation.
- Supersede-chain validation.
- Semantic duplicate detection.
- Automatic contradiction detection.
- Automatic code-drift detection.
- Advanced prompt-injection classification.
If existing linked memory files require basic reachability checks for compatibility, preserve or reuse existing functionality where available.

### 16.5 Validation Boundaries
Jarvis owns generic structural validation, ownership checks, budget enforcement, and revision validation.

Syspilot owns engineering-method validation.

Agree on a shared validation specification to avoid conflicting implementations.

Language-specific parsers may be required in both projects. If so, use shared fixtures and contract tests to ensure consistent behavior.

Do not use an LLM for deterministic validation.

Semantic correctness, semantic contradictions, and general prompt-injection detection cannot be guaranteed by a deterministic lint tool.

Semantic review belongs to the Memory Maintenance Skill.

Keep deterministic errors separate from warnings and findings that require human or LLM review.

## 17. Evaluation
Do not assume that the new memory architecture improves Actor performance.

Measure the improvement.

### 17.1 Primary Research Question
Does persistent Actor memory improve engineering performance enough to justify its implementation and maintenance cost?

Memory recall is a supporting metric.

Engineering performance is the primary outcome.

### 17.2 Baseline
Measure the existing Jarvis and Syspilot memory behavior before introducing architectural changes.

Include the current loading instruction that limits eager reading to directly referenced files.

Record the status of User validation for:

```
Contract: actor-memory-read-on-start-and-compaction
Commit: 8e153bb
```
Preserve the baseline results.

Record:

- Model version.
- Actor role.
- Starting memory.
- Available tools.
- Relevant instructions.
- Task evidence.
- Evaluation conditions.
Do not change the baseline after observing experimental results.

### 17.3 Experimental Configurations
Compare three configurations incrementally.

Configuration | Description

A | Existing Jarvis and Syspilot memory.

B | Bounded Markdown memory with mandatory controlled updates through Jarvis.

C | Configuration B with integrated Memory Maintenance and flushing before Syspilot-controlled compaction.
Do not introduce all changes at once.

Measure Configuration B before adding the functionality required for Configuration C.

This makes it easier to identify which changes provide value.

Use a full-repository control where appropriate.

The control helps identify information that is available from authoritative project sources but missing from Actor memory.

Do not assume that the full-repository control always performs better.

### 17.4 Prospective Evaluation
Use tasks that the evaluated Actor has actually performed.

The Actor must have had an opportunity to learn from the task before memory recall is measured.

Do not populate memory with historical Contract knowledge solely to pass the benchmark.

Historical knowledge extraction may be evaluated separately, but it does not demonstrate learning through experience.

Include suitable tasks for Actors that do not work with Contracts.

### 17.5 Initial Pilot
Start with a small pilot.

Use approximately 10 representative questions or task scenarios.

Run each question three times in fresh sessions as an initial experiment.

The pilot must include cases covering:

- Recall after a fresh session.
- Recall of a durable User correction.
- Recall of a previously learned lesson.
- Handling of outdated knowledge.
- Handling of contradictory information.
- Recognition of missing knowledge.
- Correct use of authoritative project evidence.
- Memory use after a controlled compaction, where practical.
Use the pilot to identify large effects, obvious regressions, and problems with the evaluation method.

Do not interpret the small pilot as conclusive statistical evidence.

### 17.6 Evaluation Isolation
Keep evaluation conditions consistent across configurations.

Use separate memory snapshots for each configuration.

Do not allow one experimental run to modify the starting memory of another run.

Use fresh sessions for independent recall tests.

Do not include expected answers in Actor instructions, memory seeds, task prompts, or accessible evaluation files.

For memory-only recall tests, restrict access to external evidence as far as the runtime supports.

For engineering task tests, provide the tools and project access that would normally be available.

Record any limitations that prevent reliable isolation.

Do not describe an evaluation as memory-only if the Actor can obtain the answer from other available sources.

### 17.7 Extended Benchmark
Expand the evaluation only if the pilot shows enough potential value.

Use 20 to 40 evaluation questions or task scenarios.

Run each question approximately five times in fresh sessions as an initial extended experiment.

Adjust the number of runs based on measured variance, cost, and the size of the observed effect.

For each question, define:

- The expected key facts.
- Accepted alternative answer forms.
- The authoritative source.
- The expected handling of outdated or contradictory information.
- The scoring rule.
Use deterministic key-fact matching where practical.

Manually validate the scoring rules against a sample of answers.

Include task-level evaluation where success can be checked using existing tests or acceptance criteria.

Do not introduce an LLM judge unless simpler scoring methods are insufficient.

### 17.8 Metrics
Measure the following metrics.

Metric | Desired result

Engineering task success | Improves

Repeated engineering mistakes | Decrease

Cold-start key-fact recall | Improves

Correct contradiction resolution | Improves

Stale answers presented as current | Decrease

Unsupported factual claims | Do not increase

Memory-loading reliability | Improves

Startup token consumption | Remains controlled

Memory size | Remains within budget

Memory maintenance effort | Remains low

Unauthorized tool-based updates | Zero

Memory capacity violations through the tool | Zero

Duplicate active entry IDs | Zero

Failed updates that corrupt memory | Zero

Detected tool bypasses | Zero
Record the memory write rate per completed Contract or equivalent task.

Do not define a higher memory write rate as a better result.

Record actual memory-loading observations separately from inferred loading behavior.

Zero detected bypasses does not prove that no bypass occurred.

### 17.9 Acceptance Criteria
Do not define absolute recall targets before the baseline has been measured.

The previously discussed values of 80% recall and 95% contradiction resolution may be used as reference values, but they are not initial release gates.

Agree on evaluation thresholds after reviewing the baseline and before running the comparative experiments.

Evaluate improvements against:

- The existing baseline.
- The cost of the new memory mechanism.
- The variance of the measured results.
- Any negative effects on engineering performance.
Use paired comparisons where possible.

For the extended benchmark, report confidence intervals that account for repeated questions and shared originating tasks.

Do not treat repeated answers to the same question as independent benchmark questions.

### 17.10 Stop Criteria
Stop or reconsider further implementation when:

- Engineering performance does not improve.
- Memory recall improves but task performance becomes worse.
- Token consumption increases without a corresponding benefit.
- Maintenance effort becomes disproportionate.
- Actors repeatedly store incorrect or irrelevant information.
- The memory format creates unnecessary operational complexity.
- Additional functionality has no clearly demonstrated purpose.
Do not add more memory features to compensate for an unproven benefit.

Investigate the cause first.

## 18. Continuous Integration
Separate deterministic software tests from probabilistic LLM evaluations.

### 18.1 Jarvis Deterministic Tests
Include tests for:

- Entry parsing.
- Generic structural validation.
- Add, replace, and remove operations.
- Atomic batch updates.
- Memory capacity validation.
- Actor identity and ownership checks.
- Rejected unauthorized updates.
- Duplicate entry identifiers.
- Concurrent modification detection.
- Revision conflicts.
- Preservation of memory after failed operations.
- Atomic file replacement.
- Preservation of the existing seed.
- Tool-contract compliance.
Test change-provenance behavior where implemented.

Use the existing Jarvis test infrastructure.

The exact test implementation is to be verified in Phase 0.

### 18.2 Required Failure Scenarios
The Jarvis tests must include the following scenarios.

Scenario | Expected result

Add a valid entry | Entry is stored and a new revision is returned.

Replace an existing entry | Entry is updated and its identifier is preserved.

Remove an existing entry | Entry is removed from active memory.

Replace an unknown entry | Operation fails without changing memory.

Add a duplicate identifier | Operation fails without changing memory.

Exceed the memory budget | Operation fails without changing memory.

Submit an outdated revision | Operation fails with a revision conflict.

Submit an unauthorized Actor identity or path | Access is rejected.

Attempt path traversal | Access is rejected.

Submit a batch containing an invalid operation | Entire batch is rejected.

Submit a valid consolidation batch | Entire batch succeeds.

Exceed the budget temporarily within a valid batch | Batch succeeds if its final result is valid.

Simulate a write failure before replacement | Existing memory remains unchanged.

Submit concurrent updates using the same revision | Conflicting update is rejected.

Update managed memory content | Existing seed and static references are preserved.

Read an invalid existing memory format | Clear validation or migration information is returned.

Apply a change that produces identical content | No unnecessary file rewrite is performed.
These tests define expected behavior, not an implementation language or framework.

Adapt them to the existing Jarvis test architecture.

### 18.3 Syspilot Deterministic Tests
Include tests for:

- Syspilot-specific memory structure.
- Allowed memory types.
- Required source references.
- Exact duplicate entries.
- Open decisions and decision owners.
- Memory-link validation.
- Security and secret-pattern checks.
- Git change-scope validation.
- Pre-commit validation.
- Tool-contract compatibility.
- Bypass detection where implemented.
- No-change outcomes in deterministic maintenance fixtures.
Use synthetic memory fixtures.

Do not require access to the operational `actor-context` repository.

Syspilot CI must run successfully on a fresh clone without access to `.jarvis/`.

Continue to support:

```
python -m unittest discover
```
Avoid duplicate test implementations.

Use shared tool-contract specifications and suitable fixtures where practical.

### 18.4 LLM Evaluation
Run live LLM benchmarks separately from deterministic CI.

Record model versions, evaluation configuration, benchmark revisions, and results.

Do not make normal CI depend on a single probabilistic LLM evaluation.

Do not introduce an LLM-based memory regression gate until its reliability, cost, and acceptable variance have been established.

### 18.5 MVP Test Philosophy
Test failure handling and data integrity before adding advanced features.

A memory system must not lose valid existing knowledge when an update fails.

The initial tests must demonstrate that the small implementation is reliable.

## 19. Native Implementation Architecture
Implement a small memory-management component inside the existing Jarvis architecture.

Do not create a new standalone service.

Do not introduce a new application framework.

Reuse existing Jarvis functionality wherever it already meets the requirements.

### 19.1 Logical Components
The implementation should contain the following logical responsibilities.

Component | Responsibility

Memory tool interface | Receive and validate tool requests.

Actor identity resolution | Identify the calling Actor through the existing chat context.

Memory path resolution | Resolve the permitted Actor memory file.

Markdown parser | Read the agreed memory-entry structure.

Markdown serializer | Produce valid Markdown while preserving unmanaged content.

Memory operation handler | Apply add, replace, remove, and batch operations.

Memory validator | Validate generic structure, identifiers, and capacity.

Revision handler | Calculate and compare content hashes.

Lock and file-write mechanism | Protect concurrent operations and perform atomic replacement.

Operation logging | Record basic change information through existing infrastructure.
These are logical responsibilities, not a requirement to create a separate class or file for each responsibility.

Use the existing Jarvis architecture and naming conventions.

A small implementation may combine several responsibilities into one module when this improves clarity.

### 19.2 Suggested Internal Interface
The following pseudocode illustrates the required behavior:

```
MemoryStore

    read(callingActor):
        resolve permitted memory location
        read current file
        parse managed memory entries
        calculate current revision
        calculate memory capacity
        return entries, revision, and capacity

    add(callingActor, expectedRevision, entry):
        call applyDelta with one add operation

    replace(callingActor, expectedRevision, entryId, entry):
        call applyDelta with one replace operation

    remove(callingActor, expectedRevision, entryId):
        call applyDelta with one remove operation

    applyDelta(callingActor, expectedRevision, operations):
        resolve permitted memory location
        acquire appropriate lock

        try:
            read current file
            calculate current revision
            verify expected revision
            parse current memory
            apply operations to an in-memory copy
            validate resulting memory
            serialize resulting memory

            if content has not changed:
                return current revision and no-change result

            atomically replace the memory file
            calculate resulting revision
            record successful operation
            return resulting revision and capacity

        finally:
            release lock
```
This pseudocode defines the expected behavior.

It is not a requirement to use a particular programming language, class structure, or synchronization mechanism.

Adapt it to the existing Jarvis codebase.

### 19.3 Single Update Mechanism
Use one common update mechanism for all write operations.

The individual add, replace, and remove operations should call the same internal batch-update function.

This ensures consistent:

- Ownership checks.
- Revision checks.
- Entry validation.
- Budget enforcement.
- Atomic writes.
- Failure handling.
- Operation logging.
Do not implement the same validation and file-writing logic several times.

### 19.4 Keep the Implementation Small
Use standard platform capabilities for:

- File access.
- Path validation.
- Content hashing.
- Locking.
- Atomic file replacement.
- Configuration.
- Logging.
Avoid introducing:

- A database.
- A background service.
- A new persistence framework.
- A generic plugin architecture.
- A distributed locking service.
- A dedicated event-processing system.
- A complex Markdown framework if the agreed format can be parsed reliably with simpler methods.
Do not optimize for hypothetical future requirements.

Implement only the functionality required by the agreed MVP.

### 19.5 External Dependencies
Do not add an external dependency without a clear engineering benefit.

Before adding a dependency or copying external implementation material:

1. Verify that existing code or standard platform libraries cannot meet the requirement more simply.
2. Verify the applicable license.
3. Require a confirmed MIT license for copied external code or formats.
4. Verify the license declaration and LICENSE file against the selected version.
5. Preserve required copyright and permission notices.
6. Document the reason for reuse.
The default approach is native implementation.

## 20. Responsibilities
Keep runtime functionality in Jarvis and engineering-method functionality in Syspilot.

### 20.1 Jarvis
Jarvis owns:

- Actor lifecycle and runtime integration.
- Actor identity derived from the calling chat context.
- Actor memory location.
- The mandatory `jarvis_core_*` memory-management tool.
- Read, add, replace, and remove operations.
- Atomic batch updates through `apply_delta`.
- Generic structural validation.
- Actor ownership checks.
- Secure memory-path resolution.
- Revision hashes and concurrent modification detection.
- Atomic file replacement.
- The configurable memory-budget setting.
- Memory size measurement and budget enforcement.
- Actor memory-loading instructions.
- Loading confirmation where supported.
- Basic change-provenance information.
- Technical write protection where supported and justified.
- Integration of agreed memory rules into existing Jarvis instructions.
- Deterministic tests for the runtime memory component.
Jarvis must not own Syspilot-specific decisions about what knowledge should be stored.

### 20.2 Syspilot
Syspilot owns:

- The Actor memory format.
- Memory types and their meaning.
- Memory write triggers.
- Evidence and source-reference requirements.
- The Memory Maintenance Skill.
- Contract closure integration.
- Retrospective integration.
- Memory consolidation policy.
- Destructive-change approval policy.
- The deterministic Python memory linter.
- Security and secret-pattern checks.
- Semantic memory review.
- Memory-change validation before commits.
- The memory benchmark.
- The pre-compaction sequence for compactions initiated by Syspilot.
- Coordination of Actor-owned memory migration.
Syspilot must not implement a separate runtime memory-management tool.

### 20.3 Shared Responsibilities
Jarvis and Syspilot must agree on:

- The tool contract.
- Entry syntax and representation.
- Revision-hash semantics.
- Error codes.
- Validation boundaries.
- Change-provenance information.
- Practical detection of tool bypasses.
- Integration between the Jarvis tool and Syspilot lint.
- Compatibility with the existing Git versioning mechanism.
- Shared acceptance criteria.
Avoid duplicate validation implementations.

The Jarvis tool validates structure, ownership, budget, and revision.

Syspilot validates engineering-method requirements, security patterns, and source references.

Semantic correctness is reviewed through the Memory Maintenance Skill.

### 20.4 Responsibility Matrix

Responsibility | Jarvis | Syspilot

Actor lifecycle and identity | Own | Use

Actor memory location | Own | Use

Memory format and types | Support | Own

Tool contract | Joint | Joint

Memory-management tool | Own | Use

Generic structural validation | Own | Use

Actor ownership checks | Own | Validate Git scope

Secure memory-path resolution | Own | Use

Atomic writes and revision hashes | Own | Use

Budget setting and enforcement | Own | Define initial policy

Memory size measurement | Own | Evaluate

Loading instructions | Own | Verify behavior

Loading confirmation | Where supported | Evaluate

Runtime memory instructions | Own | Define policy

Basic change-provenance mechanism | Own | Validate

Tool-bypass detection | Joint | Joint

Technical write protection | Investigate | Evaluate need

Memory write triggers | Support | Own

Memory Maintenance Skill | Execute | Own

Contract closure integration | Support | Own

Retrospective integration | Support | Own

Controlled memory flush | Support | Own

Automatic runtime compaction hooks | Investigate | Use only if verified

Deterministic Python lint | Support | Own

Security-pattern validation | Support | Own

Semantic review | Support | Own

Memory benchmark | Provide runtime information | Own

Existing Git integration | Document and support | Validate workflow

Git layout and repository policies | User decision | User decision
Syspilot defines the memory format first.

Both projects then agree on the tool contract.

Jarvis adapts its runtime component and existing instructions to the agreed format.

## 21. Implementation Plan
Implement the changes incrementally.

Every phase must have a clear scope, measurable outcome, and explicit completion criteria.

Do not begin implementation until Phase 0 has been completed and confirmed by the User.

Do not treat the complete target architecture as authorization to implement every possible feature.

### Phase 0: Architecture Review and Baseline
**Objective:** Verify the current system, identify gaps, agree on the smallest useful implementation, and establish the baseline.

**Scope:** Investigation and specification only.

Create two small, separate review assignments. One for Jarvis and one for Syspilot.

Do not introduce production implementation changes.

#### Phase 0A: Jarvis Review
Jarvis must:

- Document the current Actor directory structure and memory-location mechanism.
- Review the existing `jarvis_core_*` tool architecture.
- Verify how the calling Actor's identity is obtained and enforced.
- Document the `jarvis.actors.folder` setting and related configuration patterns.
- Review Contract `actor-memory-read-on-start-and-compaction`, commit `8e153bb`, including its open User validation.
- Review the existing Init Prompt, bundled Memory Instructions, and Authoring Rules.
- Identify contradictions between existing memory instructions.
- Verify lifecycle-hook availability against the actual VS Code chat runtime.
- Verify whether successful memory loading can be observed.
- Verify whether direct memory-file edits can be technically prevented.
- Identify the simplest practical change-provenance mechanism.
- Document the existing integration with the external `actor-context` repository.
- Identify existing functionality for path resolution, hashing, locking, atomic writes, configuration, and logging.
- Determine whether multiple Jarvis processes can access the same Actor memory.
- Propose a small native memory-tool interface.
- Define how existing memory files can be safely migrated through the tool.
- Establish a runtime baseline where supported.
- Document unverified capabilities and technical limitations.
Deliver one concise architecture review and a proposed tool contract.

Do not implement the memory tool during Phase 0.

#### Phase 0B: Syspilot Review
Syspilot must:

- Document the current Actor Memory Discipline.
- Review existing memory-related Skills, prompts, and workflow integrations.
- Identify contradictions between existing memory rules.
- Define the minimal memory format and types.
- Define the handling of open decisions and open work items for all Actors.
- Review Contract closure and Retrospective integration.
- Identify compactions initiated by Syspilot.
- Define the mandatory memory-tool usage policy.
- Define practical pre-commit validation requirements.
- Identify existing validation and security-checking functionality that can be reused.
- Document the existing Git workflow with the external `actor-context` repository.
- Verify whether Actor-scoped commits, commit messages, backup, recovery, and privacy requirements can be supported.
- Establish a small prospective evaluation baseline.
- Propose deterministic validation rules.
- Propose evaluation metrics and stop criteria.
- Document unresolved User decisions.
Deliver one concise architecture review and a proposed minimal memory specification.

Do not implement new Skills, migration tools, or validation components during Phase 0.

#### Phase 0C: Joint Review
Jarvis and Syspilot must:

- Review the results of both assignments.
- Agree on the minimal memory format.
- Agree on the shared tool contract.
- Agree on validation boundaries.
- Agree on the initial budget setting and counting rules.
- Agree on the simplest practical enforcement mechanism.
- Agree on the migration procedure.
- Confirm the existing Git configuration and identify gaps.
- Confirm which lifecycle capabilities are supported.
- Confirm which capabilities remain unverified.
- Establish the baseline and initial evaluation plan.
- Document the relevant architecture decisions.
- Present unresolved technical and policy decisions to the User.
Do not create duplicate architecture documents if existing Contracts or Architecture Decision Records can be updated.

#### Phase 0 Completion Criteria
Phase 0 is complete when:

- The existing implementations are understood.
- The current Git configuration is documented.
- Unverified runtime capabilities are explicitly identified.
- The minimal memory format is agreed.
- The tool contract is agreed.
- Validation responsibilities are clear.
- The initial baseline and evaluation method are available.
- The MVP scope is agreed.
- Remaining risks and User decisions are documented.
- The User approves the start of Phase 1.
Do not implement unverified assumptions.

#### Phase 0 Decision Gate
Present the results to the User.

Recommend one of the following:

- Proceed with the proposed MVP.
- Reduce or revise the proposed MVP.
- Stop because the expected benefit does not justify the implementation effort.

### Phase 1: Minimum Viable Memory
**Objective:** Deliver a small, reliable, bounded memory store.

Implement only the following functionality.

#### Jarvis

- Native memory-management tool.
- Single-file `context.md` memory management.
- Read, add, replace, and remove operations.
- Atomic batch updates through `apply_delta`.
- Configurable memory budget.
- Memory size measurement.
- Actor identity and ownership checks.
- Secure memory-path resolution.
- Revision checks.
- Atomic file writes.
- Basic operation logging using existing infrastructure.
- Updated memory instructions.
- Deterministic unit tests.

#### Syspilot

- Minimal Markdown memory format.
- Decision, Finding, and Lesson types.
- Mandatory tool-usage policy.
- Minimal deterministic memory lint.
- Basic security and secret-pattern checks.
- Practical pre-commit validation.
- Actor-owned migration instructions.
- Deterministic unit tests.

#### Both Projects

- Implement the agreed tool contract.
- Preserve the existing Git configuration.
- Verify compatibility with existing Actors.
- Validate the implemented behavior using synthetic fixtures.
Each Actor migrates its own existing memory through the approved tool.

Do not implement automatic migration.

Do not invent historical knowledge.

#### Phase 1 Exclusions
Do not implement:

- Multi-file memory management.
- Vector search.
- Search indexes.
- Background reflection.
- Automatic expiry.
- Complex metadata.
- Separate approval services.
- Tamper-proof provenance systems.
- Automatic runtime compaction hooks.
- Hard write protection unless required to address an immediate verified security constraint.
- New Git repositories or Git layouts.

#### Phase 1 Completion Criteria
Phase 1 is complete when:

- Actors can read and update their own memory through Jarvis.
- Unauthorized tool-based updates are rejected.
- Memory capacity is enforced.
- Revision conflicts are detected.
- Failed updates preserve existing memory.
- The existing seed is preserved.
- The agreed memory format is supported.
- Mandatory tool usage is documented.
- Practical pre-commit validation is available.
- Existing Actor memory has been migrated by its owners.
- Deterministic tests pass.
- The existing Git configuration remains unchanged.

#### Phase 1 Evaluation
Run a small comparison between Configuration A and Configuration B.

Verify that the new storage mechanism improves reliability without introducing unnecessary overhead.

Present the results to the User before proceeding to Phase 2.

### Phase 2: Memory Lifecycle
**Objective:** Integrate memory into the existing engineering workflows.

Implement:

- One reusable Memory Maintenance Skill.
- Contract closure integration.
- Retrospective integration.
- Memory maintenance for Actors without a Contract.
- Memory flushing before Syspilot-controlled compaction.
- Simple memory-change reporting.
- Review of destructive memory changes through existing approval mechanisms.
Use existing workflows and infrastructure.

Do not introduce background agents or additional services.

Do not create memory entries when no durable new knowledge is available.

#### Phase 2 Completion Criteria
Phase 2 is complete when:

- Actors can identify and store durable knowledge during normal work.
- Contract closure can trigger memory review.
- The Retrospective uses the same maintenance mechanism.
- Repeated processing does not create duplicate entries.
- No-change outcomes are supported.
- Controlled compaction preserves identified durable knowledge.
- Failed memory updates are handled without silently losing knowledge.
- Maintenance overhead is measured.
- Runtime limitations are documented.
Present the results to the User before proceeding to Phase 3.

### Phase 3: Measure Effectiveness
**Objective:** Determine whether the memory system provides sufficient value.

Run the prospective pilot comparing:

- Configuration A: Existing memory behavior.
- Configuration B: Bounded controlled memory.
- Configuration C: Controlled memory with lifecycle integration.
Measure the metrics defined in Section 17.

Evaluate positive and negative effects.

Expand the benchmark only if the initial results justify further evaluation.

Identify:

- Which memory changes provide value.
- Which memory changes create unnecessary complexity.
- Which failure modes remain.
- Whether Actor engineering performance improves.
- Whether maintenance and token costs are acceptable.

#### Phase 3 Decision Gate
Recommend one of the following:

- Keep the implemented solution unchanged.
- Improve specific identified weaknesses.
- Expand the evaluation.
- Remove functionality that does not provide sufficient value.
- Stop further development.
Do not automatically proceed to additional implementation.

### Phase 4: Evidence-Based Extensions
**Objective:** Address verified limitations that remain after the MVP evaluation.

Only introduce additional functionality when there is a specific measured problem and a clear expected benefit.

Possible extensions include:

- Topic-based memory files.
- Improved on-demand memory loading.
- More advanced tool-bypass detection.
- Technical write protection.
- Verified automatic runtime lifecycle hooks.
- Source-code drift detection.
- Review dates.
- Supersede references.
- Automated memory-review proposals.
- Background consolidation.
- Improved approval mechanisms.
- A derived and deletable local search index.
Do not introduce multiple extensions at once without a clear reason.

Each extension must have:

- A documented problem.
- Supporting evidence.
- A proposed minimal solution.
- An estimated implementation and maintenance cost.
- Acceptance criteria.
- A method for measuring its value.
Do not introduce a database as the source of truth.

Any future change to the Git layout requires a separate User decision.

## 22. Expected Deliverables
Create or update existing deliverables as appropriate for the repository structure.

Do not create duplicate components or documents.

### 22.1 Phase 0 Deliverables
Jarvis:

```
Concise architecture review
Proposed memory-tool contract
Native implementation proposal
Runtime capability and limitation assessment
Existing Git integration documentation
Runtime baseline
```
Syspilot:

```
Concise architecture review
Minimal memory format specification
Proposed validation rules
Memory lifecycle integration assessment
Existing Git workflow assessment
Evaluation baseline and plan
```
Shared:

```
Agreed MVP scope
Agreed tool contract
Validation responsibility specification
Mandatory tool-usage policy
Actor-owned migration procedure
Open decisions and technical limitations
User confirmation request
```

### 22.2 Phase 1 Deliverables
Jarvis:

```
Native memory-management tool
Memory-budget configuration
Memory size measurement
Revision and atomic-write mechanism
Actor ownership validation
Secure memory-path resolution
Basic operation logging
Updated memory instructions
Deterministic runtime tests
```
Syspilot:

```
Minimal memory format
Updated Actor Memory Discipline
Updated Actor memory starter templates
Minimal deterministic Python lint
Pre-commit validation
Actor-owned migration instructions
Deterministic unit tests
```

### 22.3 Phase 2 Deliverables

```
Memory Maintenance Skill
Contract closure integration
Retrospective integration
Controlled pre-compaction workflow
Memory-change reporting
```

### 22.4 Phase 3 Deliverables

```
Comparative memory evaluation
Engineering performance results
Token and maintenance cost measurements
Documented negative effects
Remaining limitations
Recommendation for further development
```
Phase 4 deliverables are not defined in advance.

Define them only when measured evidence justifies additional implementation.

## 23. Definition of Done

### 23.1 Minimum Viable Memory
The MVP is complete when:

- Phase 0 has been completed and confirmed by the User.
- Actor memory survives session restarts and model changes.
- Actor memory remains accessible after context compaction.
- Memory-loading reliability has been evaluated.
- Memory remains stored in Markdown files.
- The existing Git configuration remains unchanged.
- Each Actor owns its own memory.
- Jarvis validates Actor identity and ownership for tool operations.
- Memory operations cannot access files outside the permitted memory location.
- The memory-management tool is mandatory for all Actor memory changes.
- Instruction-level enforcement is implemented.
- Practical pre-commit validation is implemented.
- Remaining limitations of tool-bypass detection are documented.
- Memory remains within its configured capacity.
- Memory updates through the tool are validated, atomic, and reversible.
- Failed updates preserve existing valid memory.
- Concurrent tool operations do not silently overwrite newer memory.
- The existing seed and static references are preserved.
- Project-derived knowledge has traceable sources.
- Open decisions name their decision owners.
- Open work items remain outside Actor memory.
- Existing memory instructions are consistent with the new memory format.
- Each Actor has migrated its own existing memory.
- No historical knowledge has been invented during migration.
- Deterministic tests pass.
- Syspilot CI passes on a fresh clone without operational Actor memory.

### 23.2 Memory Lifecycle
The lifecycle integration is complete when:

- One reusable Memory Maintenance Skill is available.
- Contract closure and Retrospective use the same maintenance mechanism.
- Actors can complete memory reviews without creating unnecessary entries.
- Outdated knowledge is removed or replaced when identified.
- Important knowledge is preserved before Syspilot-controlled compaction.
- Automatic runtime compaction limitations are documented.
- Security and privacy limitations are documented.
- Maintenance overhead remains acceptable.

### 23.3 Initiative Success
The initiative is successful when comparative evaluation demonstrates that Actor memory provides sufficient value relative to its implementation and maintenance cost.

The primary evidence must concern engineering performance.

Improved recall alone is insufficient if engineering performance does not improve or maintenance costs become disproportionate.

If the expected improvement cannot be demonstrated, document the results and reconsider further investment.

Do not declare success simply because all planned software components have been implemented.

## 24. Final Architectural Rule
Actor memory must not become a second knowledge base.

It must remain a small, actively maintained collection of durable knowledge that helps the Actor perform its next task better.

Jarvis provides reliable runtime mechanisms for managing memory.

Syspilot defines what Actors should remember, when they should remember it, and how the value of memory is measured.

All memory changes must use the approved Jarvis memory-management tool.

Preserve the existing Git configuration.

Start with one file, three memory types, a configurable budget, controlled updates, and deterministic validation.

Integrate the existing workflows.

Measure engineering performance.

Add complexity only when the evidence justifies it.

---

# Current Assignment
Execute Phase 0 only.

Jarvis and Syspilot must perform their respective architecture reviews, exchange their findings, and agree on the smallest useful implementation.

Do not modify production code.

Do not change the Git configuration.

Do not begin Phase 1 without User approval.

Present a concise joint recommendation that answers four questions:

1. What functionality already exists?
2. What is the smallest implementation that closes the identified gaps?
3. Which technical capabilities or assumptions remain unverified?
4. How will we determine whether the implementation improves Actor performance?
The User will decide whether to proceed with Phase 1.

---

# Remaining Open Decisions

## Jarvis

- Final memory-budget setting name and configuration scope.
- Availability of runtime lifecycle hooks.
- Availability of reliable memory-loading confirmation.
- Availability of technical write protection.
- Native implementation details for locking, hashing, and atomic writes.
- Compatibility with existing Actor memory formats.
- Existing concurrency and filesystem guarantees.
- Secure memory-path resolution using the existing Actor architecture.

## Syspilot

- Final Markdown memory format.
- Source-reference requirements.
- Memory admission criteria.
- Destructive-change review thresholds.
- Minimal deterministic validation rules.
- Memory Maintenance Skill integration.
- Benchmark questions and task scenarios.

## Joint Decisions

- Memory-tool contract.
- Entry syntax and error codes.
- Stable identifier generation.
- Revision-hash semantics.
- Budget-counting rules.
- Separation between the seed and managed memory content.
- Practical change-provenance mechanism.
- Validation boundaries.
- Tool-bypass detection capabilities.
- Existing Git integration requirements.
- Safe Actor-owned migration procedure.
- Baseline and experimental acceptance criteria.

## User Decisions

- Validation of Contract `actor-memory-read-on-start-and-compaction`, commit `8e153bb`.
- Remote repository configuration.
- Repository access rights.
- Backup and recovery policy.
- Retention and privacy policies.
- Secret-remediation policy.
- Any future Git layout changes.
- Approval to start each implementation phase.
- Approval of additional functionality beyond the MVP.

---

# Change Log
Compared with the previous Implementation Brief:

- Made the specification fully self-contained.
- Preserved the agreed Jarvis and Syspilot responsibilities.
- Preserved the existing `actor-context` Git configuration.
- Preserved mandatory memory-tool usage.
- Preserved the strict MVP scope.
- Defined the expected memory-tool operations with concrete JSON examples.
- Defined stable entry identifiers and their behavior.
- Specified content hashing and revision-conflict handling.
- Specified Actor ownership and secure memory-path resolution.
- Specified concurrency protection and atomic file replacement.
- Defined error handling and machine-readable error responses.
- Defined final-state budget validation for atomic batch operations.
- Defined safe consolidation when memory capacity is reached.
- Defined how to handle contradictory knowledge.
- Added explicit preservation of the existing memory seed.
- Defined evidence extraction and minimal delta generation.
- Clarified evaluation isolation and leakage prevention.
- Added concrete deterministic failure scenarios and expected results.
- Defined a small native implementation architecture and implementation pseudocode.
- Kept advanced memory functionality outside the MVP.
- Preserved User decision gates and evidence-based extension rules.
- Preserved the instruction to execute Phase 0 only.