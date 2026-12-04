# Process Maintenance

Use this process as the governing workflow for process-document-only maintenance in Jarvis: changes touching only `docs/Jarvis Contracts/`, `docs/Jarvis Actors/`, `.github/instructions/`, `.github/skills/`, or `.syspilot/project.toml`, with no product source code, product specifications/Needs, tests, packaging/CI workflows, or user-facing documentation. Mixed changes that combine process documents with any of those other artifacts run under the [Change process](change.md) instead.

This process applies the [Contract Documents](contract-documents.md) method. The Admin owns this process and maintains the changed process documents; Quality supplies an independent comparison with their same-kind peers.

## Process Definition

- **Applicability:** Process-document-only maintenance touching only `docs/Jarvis Contracts/`, `docs/Jarvis Actors/`, `.github/instructions/`, `.github/skills/`, or `.syspilot/project.toml` (no product source code, product specifications/Needs, tests, packaging/CI workflows, or user-facing documentation; mixed changes use [Change](change.md)); enumerate the included paths in each instance.
- **Process owner:** Admin.
- **Canonical template:** The `Process Maintenance Contract: {NAME}` section below.
- **Concrete instances:** `docs/changes/process-maintenance-{name}.md`.
- **Initial responsibility:** Project Manager, who settles the intent, affected documents, and approval arrangements with the User.
- **First handoff:** Admin, after the User approves `Contract release`.
- **Closure responsibility:** Project Manager.
- **Closure conditions:** The template's Closure checklist.

## Initialization And Handoffs

1. Create the local feature branch `feature/process-maintenance-{name}` from `development`, tailor a copy of the canonical template at `docs/changes/process-maintenance-{name}.md`, and record intent, affected documents, applicable checks, and the agreed Operation Mode definition.
2. Ask the User to set the User-owned `Contract release` gate to `approved`, and in that same step open the Contract document in the User's editor, because the User reviews it before deciding; only the User sets this gate, and artifact work remains blocked until it reads `approved`.
3. Commit the initialized instance and hand it to Admin. Admin consults each affected process owner and, for changed role cards, the actor whose domain the card describes. Admin records their responses, changes the included documents, and records the rationale and checks; consultation does not transfer current responsibility.
4. Hand the committed instance and artifacts to Quality for the peer comparison and applicable checks. Quality returns findings to the affected artifact owner for resolution, then reassesses them.
5. Quality communicates its `proceed` judgment and supporting evidence directly to the Project Manager, and responsibility transfers to the User for validation. The Project Manager presents the verified outcome to the User for validation and, in that same step, opens the Contract document in the User's editor; the User communicates the validation decision directly to the Project Manager, who records it. Project Manager then squash-integrates the branch into `development`, runs `syspilot.contract-statistics`, and closes the instance after its checklist is satisfied.

Each handoff commits the current Contract state, its Handover log entry, and related artifacts before sending the Contract path and the commit. The receiving actor reads its context, role card, and Contract and verifies the committed `Current responsibility` before ACK.

## Manual Comparison Limits

Quality compares each affected document with peers of the same kind for overlapping or duplicated obligations, contradiction, missing coverage, and responsibility-boundary collisions. It records each peer set and reading in the review-methods table.

- The reviewer enumerates the peer set; a script does not discover it, because Needs-based analysis reads specification Needs rather than Markdown Contracts.
- A peer not listed by the reviewer is not examined.
- The judgment rests on a recorded reading; another reader may reach a different result.
- A clean result means nothing was found among the listed peers; it says nothing about documents outside that set.

Build, link, or schema checks (such as `python -m sphinx -b html docs docs/_build/html -W --keep-going -E` and `git check-ignore`) support the review; semantic consistency still rests on the recorded reading. Record their commands and results separately from the reading-based judgment.

For a mechanical headings-and-fields inventory, substitute the selected peer paths in `git grep -n -E '^#{1,3} |^\*\*|^\|' -- '{peer-path-1}' '{peer-path-2}'`. Comparing this output can expose missing sections or fields cheaply; semantic consistency still rests on the recorded reading. Record the actual paths, command, result, and limits as an automated supporting check.

## Canonical Template

# Process Maintenance Contract: {NAME}

**Status:** proposed | active | blocked | review | accepted | closed<br>
**Process owner:** Admin<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none | {needed decision or action}<br>
**Created:** {DATE}<br>
**Operation Mode:** {User-agreed mode as defined in the [Change template](change.md), and the specifics for this instance; User-owned gates remain User-owned}

## Handover log

Format owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The handover goes to the next actor that follows from the logical flow of the Contract. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|--|--|--|--|--|

## Intent And Outcome

**Status:** draft | approved<br>
**Approval evidence:** {User decision and reference}

**Goal and value:** {What becomes true, for whom, and why?}

**Scope:** {Affected Contract templates, registry entries, role cards, and governing instructions and skills; enumerate the paths.}

**Observable outcome:** {Inspectable documents and evidence that demonstrate the intent.}

## Artifacts, Ownership And Process Gates

**Ownership:** This table states each included artifact or gate owner once; section headings name no artifact owner.<br>
**Scope change:** If intent widens after a row is terminal, return intent to `draft` for renewed approval; each affected owner reopens its row or records why its evidence remains applicable.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, scope, and observable outcome approved | draft / approved |
| Contract release | yes | User | Explicit authorization to start artifact work | pending / approved |
| Version control | yes | Project Manager | Local branch `feature/process-maintenance-{name}` squash-integrated into `development` at closure and commit recorded | pending / integrated |
| Changed process documents | yes | Admin | Included documents, rationale, applicable checks, and affected process-owner and described-actor consultations are linked | pending / complete |
| Quality review | yes | Quality | Each affected document compared with listed same-kind peers; applicable checks verified; findings resolved; current judgment `proceed` | pending / proceed / blocked |
| User validation | yes / not applicable: {explicit User delegation recorded in this row} | User | Observable outcome accepted or changes requested | pending / accepted / changes requested / not applicable |
| Closure | yes | Project Manager | Closure checklist satisfied | pending / complete |

## Version Control

**Status:** pending | integrated<br>
**Integration target:** `development`<br>
**Working branch:** `feature/process-maintenance-{name}`<br>
**Integration evidence:** {integrated commit on `development`; record once integrated}

## Changed Process Documents

**Status:** pending | in progress | complete

| Document | Change and rationale | Consultations | Check and evidence |
|---|---|---|---|
| {path} | {what changed and why} | {affected process owner; described actor for a role card; their responses and disposition} | {applicable build/link/schema command and result, or review evidence} |

## Quality Review

**Status:** pending | in progress | proceed | blocked<br>
**Current judgment:** {reasoned assessment of the currently valid documents and evidence}

### Applied Review Methods

| Method | Affected document and kind | Selected peer set | Evidence | Findings | Limits |
|---|---|---|---|---|---|
| Manual same-kind comparison: overlap/duplication, contradiction, coverage, responsibility boundaries | {path; template / registry / role card} | {explicit paths of every peer read} | {reviewed commit; recorded reading and reasoning for each comparison} | {issue references or no finding} | Reviewer-enumerated peers, not script-discovered; unlisted peers unexamined; reading-based judgment may differ between readers; clean result covers listed peers only |
| Automated supporting checks | {paths} | {not applicable: command scope} | {command, commit, exit status, result} | {failures or no finding} | {what the command establishes and its limits} |

Enumerate peers for every affected document, explain same-kind selection, and explicitly record when none are found. Needs-based tools read specification Needs rather than Markdown peers. The semantic comparison retains all four limits stated above alongside supporting checks.

### Open Findings

Keep only current findings; resolve each through its artifact owner, and let Quality confirm the outcome. An unresolved finding keeps the judgment `blocked`.

| Artifact | Current issue | Required outcome |
|---|---|---|
| {path} | {observable issue} | {checkable resolution} |

## User Validation

**Recorded by:** Project Manager<br>
**Status:** pending | accepted | changes requested | not applicable

After Quality's `proceed`, the Project Manager presents the observable outcome, and in that same step opens the Contract in the User's editor. The User reviews the outcome and communicates the decision directly to the Project Manager, who records it here; a review judgment or forwarded claim from another actor does not replace this decision. If the User requests changes, the Project Manager transfers responsibility to the artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's handoff until the decision is recorded.

**Decision and evidence:** {User's decision on the observable outcome and its reference | explicit User delegation from the artifact row}

## Closure

**Status:** pending | complete

- [ ] Intent is approved and Contract release is approved.
- [ ] Every included changed document has completion evidence.
- [ ] Affected process-owner and described-actor consultations are recorded and addressed.
- [ ] Quality recorded the peer sets, reading evidence, findings, and all four limits.
- [ ] Quality's current judgment is `proceed` and Open Findings contains `None`.
- [ ] The User accepted the observable outcome, or explicit User delegation is recorded in the artifact row.
- [ ] Every included row is terminal and the current blocker is `none`.
- [ ] The integration commit on `development` is recorded.
- [ ] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [ ] The final Contract state and owned artifacts are committed together.

**Final outcome:** {accepted outcome and integrated commit, or reason closure remains blocked}
