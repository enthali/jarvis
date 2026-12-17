# Process Change Contract

This Contract follows the [Contract Documents](contract-documents.md) method
and uses the [Change process](change.md) for crew topology, Resource Mutex,
integration, and closure. It governs process-document-only changes in Jarvis.

## Definitions

- **Included process documents:** Contract templates and registries in
  `docs/Jarvis Contracts/`, role cards in `docs/Jarvis Actors/`,
  `docs/model-considerations.md`, governing instructions in
  `.github/instructions/`, skills in `.github/skills/` and the shared
  Actor-Skills folder (`<jarvis-actors-folder>/skills/`), and the baseline
  record `.syspilot/project.toml` with `.syspilot/LICENSE`, as named in the
  instance. The Contract applies only when none of the changed paths is
  product source code, a product specification/Need, a test, a packaging/CI
  workflow, or user-facing documentation; a mixed change runs under
  [Change](change.md). The regular actor-model refresh runs under
  [Model Considerations](model-considerations.md); a change to the selection
  rules of `docs/model-considerations.md` runs here.
- **Operation Mode:** use the Change definition; the User keeps ownership of
  start and validation checks.
- **Execution:** Project Manager initializes the Contract in a free crew as for
  a Change (feature branch `feature/process-change-{name}`, hold reason
  `process-change-{name}`, instance `docs/changes/process-change-{name}.md`)
  and hands it to `Admin@<CrewN>` after the User's `Intent & Release`. Admin
  uses no host test environments. Closure follows the Change definition,
  including the `development` lock, `syspilot.contract-statistics`, clean-tree
  and detach check, and Retro.
- **Consultation:** `Project Manager@` and `Admin@` as process owners of each
  changed document and, for a role card, the described actor receive a
  read-only review request; consultation does not transfer responsibility.
  Responses and dispositions are recorded.
- **Process-assertion sweep:** after editing the touched documents, Admin
  sweeps `src/tests/` for assertions referencing them and runs the matching
  suites so evidence covers the submitted revision. A test that must change
  turns the work into a mixed Change: Admin escalates to `Project Manager@`.
- **Same-kind review:** Quality manually enumerates peer documents of the same
  kind (template, registry, role card, instruction, skill) and compares them
  for overlap, contradiction, missing coverage, and responsibility collision.
  A script does not discover peers (Needs-based analysis reads specification
  Needs, not Markdown); an unlisted peer is unexamined; the judgment rests on
  a recorded reading another reader may weigh differently; a clean result
  covers listed peers only. Build, link, schema, and process-assertion checks
  (`python -m sphinx -b html docs docs/_build/html -W --keep-going -E`,
  `git check-ignore`, the sweep above) support the review; Admin records them
  in the `Check / evidence` column of `### Changed Process Documents`, and
  Quality re-runs one only when the record cannot support its judgment. A mechanical headings-and-fields inventory comes from
  `git grep -n -E '^#{1,3} |^\*\*|^\|' -- '{peer-path-1}' '{peer-path-2}'`;
  record paths, command, result, and limits.
- **Integration target:** `development` by squash from
  `feature/process-change-{name}`, unless the User agrees another durable
  arrangement.

## Template (Part 2)

# Process Change Contract: {NAME}

**Status:** active | blocked | closed<br>
**Definitions:** `docs/Jarvis Contracts/process-change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Admin<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none | {action needed}<br>
**Created:** {DATE}<br>
**Assigned crew:** Crew1 | Crew2 | {CrewN}<br>
**Operation Mode:** {agreed mode}<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|

## Resources

| Resource | Held by | Status |
|---|---|---|
| {CrewN} | Project Manager@ | held / released |
| `development` | Project Manager@ | not held / held at closure / released |

## Intent

**User story:** {which process state needs to change, for whom, and why}.<br>
**Scope:** {enumerated templates, registry, role cards, instructions, and skills}.<br>
**Observable outcome:** {inspectable documents and evidence demonstrating the change}.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Intent, integration target, mode, and affected paths are recorded and released by User. | User | open |
| **Changed process documents** | Admin | Every included path, rationale, check, and required consultation disposition is recorded. | Quality | open |
| **User Validation** | Project Manager | Quality's direct proceed and evidence are presented; User accepts the observable outcome. | User | open |
| **Integration & Closure** | Project Manager | Integration target and actual commit are recorded; all other active Goals are checked; statistics recorded; locks released. | — | open |

## Records

### Integration

**Target:** {repository / branch / arrangement}<br>
**Working branch:** {branch or n/a with reason}<br>
**Integration commit:** {sha after it exists}

### Changed Process Documents

| Document | Change and rationale | Consultation | Check / evidence |
|---|---|---|---|

### Quality Review

| Affected document / kind | Same-kind peer set | Evidence | Finding | Limits |
|---|---|---|---|---|

### Findings & Final Approval

| Round | Severity | Goal / artifact | Owner | Finding or final approval | Commit |
|---|---|---|---|---|---|
