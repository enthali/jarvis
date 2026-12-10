# Process Change Contract: process-change-retro-guardrails

**Status:** closed<br>
**Process owner:** Admin<br>
**Current responsibility:** Project Manager@<br>
**Assigned crew:** Crew2<br>
**Current blocker:** none<br>
**Created:** 2026-12-08<br>
**Operation Mode:** **unattended** - the user is away. When unsure, the actor flags `USER REVIEW REQUIRED` in this document, takes the simplest KISS path that is cheapest to reverse or amend, and keeps the change moving. The PM reviews flagged points once reachable again; decision ownership remains with the actor that made the decision. User-owned gates remain User-owned; in unattended mode, `User Validation` stays `pending` until the User returns.

## Handover log

Format owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The handover goes to the next actor that follows from the logical flow of the Contract. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|--|--|--|--|--|
| 2026-12-08 | 23:38 | Project Manager | Admin@Crew2 | User approved starting the bundled Retro Process Change in unattended mode including Contract release (2026-12-08 23:37 CET); `Crew2` held via Resource Mutex. Consult affected process owners/described actors, update the included process documents, and hand to `Quality@Crew2`. |
| 2026-12-08 | 23:50 | Admin@Crew2 | Quality@Crew2 | Consulted `Project Manager@`, `Admin@`, and `Quality@Crew2` (all confirmed, including peer alignment of `contract-documents.md` and `docs/Jarvis Actors/index.md`); codified all four Retro guardrails across the seven process documents in tool-neutral form and verified strict Sphinx (`0` warnings) plus all four `src/tests/` suites referencing `docs/Jarvis Contracts/*` (`77/77` passed). |
| 2026-12-08 | 23:53 | Quality@Crew2 | Admin@Crew2 | Verification blocked at `65dfd4ce`: Step 3 places the matching test runs before document edits, so passing evidence could cover only the baseline. Independent strict Sphinx and all 77 affected tests passed on the submitted revision. |
| 2026-12-08 | 23:56 | Admin@Crew2 | Quality@Crew2 | Resolved `F1` in `process-change.md` (Step 3 and `Manual Comparison Limits`) and `Admin.md` so matching `src/tests/` suites run against the edited documents before handoff, added the `Open Findings` -> `Test Execution` cross-reference in `change.md`, and re-verified strict Sphinx (`0` warnings) plus `77/77` post-edit tests. |
| 2026-12-08 | 23:59 | Quality@Crew2 | User | Recorded `proceed` on `44e1cd2b`; post-edit sequencing verified, strict build and 77 affected tests passed, and no findings remain. User Validation stays pending in unattended mode. |
| 2026-12-09 | 22:49 | User | Project Manager@ | Quality recorded the User's acceptance of the Retro Guardrails outcome. No open findings; integration and closure remain pending. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User authorized bundling the Retro Process Change candidates and starting tonight in unattended mode alongside K94 (2026-12-08 23:37 CET).

**Goal and value:** Promote four durable Retro findings from the K90–K93 crew cycles into Jarvis's governing process documents so every crew applies them consistently without relying on actor memory alone:
1. **Validation gate link by default (no forced editor focus):** At the `User Validation` gate, Quality provides a direct link to the Contract's validation section by default and opens/focuses the Contract in the User's editor only on User request — preventing unintended keystroke redirection and stale-editor overwrites of the Contract file (observed in K90).
2. **Inherited test-failure verification against branch base:** When Quality encounters a test failure that appears unrelated to the Change, Quality verifies it against the branch base and records inherited failures separately from Change regressions, leaving scope/remediation decisions to `Project Manager@` (K91/K92 Retro, `Quality@Crew1` & `Quality@Crew2`).
3. **Process-Change test-assertion sweep:** During a Process Change, Admin checks `src/tests/` for assertions referencing touched process documents (while keeping Process Change strictly process-document-only — if a test file requires modification, escalate/route as a mixed Change under `change.md`) (K91/K92 Retro, `Admin@Crew2` & `Admin@Crew1`).
4. **Crew-resource non-acquisition guardrail:** Explicitly state that crew actors never acquire their own `CrewN` resource (or `development` / `release-slot`), because `Project Manager@` holds `CrewN` across the entire Contract and a crew actor acquiring it self-deadlocks in the Resource Mutex queue (K90/K93 Retro across both crews).

**Scope:** Process-document-only changes (no product source code, product specifications/Needs, tests, packaging/CI workflows, or user-facing documentation):
- `docs/Jarvis Contracts/change.md`
- `docs/Jarvis Contracts/process-change.md`
- `docs/Jarvis Contracts/release.md` (peer alignment for Validation gate link-by-default and crew-resource non-acquisition where applicable)
- `docs/Jarvis Actors/Quality.md`
- `docs/Jarvis Actors/Admin.md`
- Any additional `docs/Jarvis Actors/*.md` role card or `docs/Jarvis Contracts/contract-documents.md` only if consultation confirms a direct peer alignment is required within the process-document-only boundary.

**Observable outcome:** The listed process documents consistently codify all four guardrails without contradicting same-kind peers or existing `src/tests/` assertions, affected process owners and described actors are consulted, strict Sphinx build passes with 0 warnings, and Quality records `proceed`.

## Artifacts, Ownership And Process Gates

**Ownership:** This table states each included artifact or gate owner once; section headings name no artifact owner.<br>
**Scope change:** If intent widens after a row is terminal, return intent to `draft` for renewed approval; each affected owner reopens its row or records why its evidence remains applicable.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, scope, and observable outcome approved (User 2026-12-08 23:37 CET) | approved |
| Contract release | yes | User | Explicit authorization to start artifact work in unattended mode (User 2026-12-08 23:37 CET) | approved |
| Version control | yes | Project Manager | Local branch `feature/process-change-retro-guardrails` squash-integrated into `development` at closure and commit recorded | complete |
| Changed process documents | yes | Admin | Included documents, rationale, applicable checks, and affected process-owner and described-actor consultations are linked | complete |
| Quality review | yes | Quality | `proceed` at `44e1cd2b`: post-edit test sequencing confirmed; strict Sphinx and 77/77 affected tests pass; no open findings | proceed |
| User validation | yes | User | User approved the reviewed Retro Guardrails outcome directly in chat on 2026-12-09 at 22:49 CET | accepted |
| Closure | yes | Project Manager | Closure checklist satisfied | complete |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `process-change-retro-guardrails` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire `development` or `Crew2`, and Process Change uses no host test environments.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew2` | `Project Manager@` | Acquired for `process-change-retro-guardrails`. Authorizes dispatch writes in `Crew2` and all `Current responsibility` writes on `feature/process-change-retro-guardrails` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew2` is verified clean (`git -C Crew2 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `process-change-retro-guardrails`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew2` clean-tree + detach verification onto `development` before releasing `development` and `Crew2` as specified in `Closure`. |

## Version Control

**Status:** complete<br>
**Integration target:** `development`<br>
**Working branch:** `feature/process-change-retro-guardrails`<br>
**Integration evidence:** squash commit `1dbaa4fc` on `development`; `development` merged into the branch first (K94 only, no file overlap), strict Sphinx exit 0 and 77/77 affected tests re-run on the merged tree.

## Changed Process Documents

**Status:** complete

| Document | Change and rationale | Consultations | Check and evidence |
|---|---|---|---|
| `docs/Jarvis Contracts/contract-documents.md` | Updated Shared Rule 4 (`Presenting the Contract for a User-owned gate`) so a process may specify a direct link to the concrete Contract or its gate section (opening/focusing in the User's editor only on User request), stating the reason (avoiding unintended keystroke redirection and stale-buffer overwrites across later commits) while preserving editor-open as the default for start gates (`Contract release` / `Release start`). | `Admin@` (Process Owner of Contract foundation): consulted via `CONSULT`, confirmed (`CONSULTRESPOND` 2026-12-08) bringing `contract-documents.md` into scope for peer alignment; `Project Manager@` & `Quality@Crew2`: confirmed preserving start-gate editor-open and applying link-by-default to Quality-presented gates. | `python -m sphinx -b html docs docs/_build/html -W --keep-going -E` -> exit `0` (`0` warnings); `git check-ignore -v` -> exit `1` (tracked); tool-neutrality grep -> `0` matches. |
| `docs/Jarvis Contracts/change.md` | Codified Guardrail 1 (`User Validation` direct link to the concrete Contract's `User Validation` section; editor-open only on User request), Guardrail 2 (verify apparently unrelated test failures against the actual original branch base `<first-branch-commit>^` with identical test/inputs/environment; record confirmed non-masking inherited baseline failures separately in `Test Execution` and refer to `Project Manager@` for disposition while keeping unconfirmed or verification-masking failures blocking in `Open Findings`, with `Open Findings` explicitly cross-referencing `Test Execution`), and Guardrail 4 (crew actors never acquire `CrewN`, `development`, or `release-slot`, distinguishing `Project Manager@` ownership from per-resource hold duration and stating the actor-keyed queue self-deadlock reason while preserving `hw-*` and Release `main` crew acquisitions). | `Project Manager@` (Process Owner of `change.md`): consulted via `CONSULT`, confirmed (`CONSULTRESPOND` 2026-12-08) with refinements on original branch base `<first-branch-commit>^`, verification-masking boundary, and stating reasons alongside claims; `Quality@Crew2` & `Admin@`: confirmed (`CONSULTRESPOND` 2026-12-08). | Post-edit checks: `python -m sphinx -b html docs docs/_build/html -W --keep-going -E -q` -> exit `0`; `npx vitest run src/tests/legacy-change-generator-retired.test.ts` -> pass; `git check-ignore -v` -> exit `1`. |
| `docs/Jarvis Contracts/process-change.md` | Codified Guardrail 1 (`User Validation` direct link to the concrete Contract's `User Validation` section in Step 5 and `## User Validation`), Guardrail 3 (`Admin@CrewN` changes the included documents, then sweeps `src/tests/` for assertions referencing touched process documents and runs matching suites against the edited documents before handoff in Step 3, `Manual Comparison Limits`, `Artifacts`, and `Changed Process Documents` — resolving `F1` — and escalates to `Project Manager@` to route under `change.md` if any test file must change), and Guardrail 4 (`## Resources` crew non-acquisition of `CrewN`, `development`, and `release-slot` with actor-keyed self-deadlock rationale). | `Admin@` (Process Owner of `process-change.md`): consulted via `CONSULT`, confirmed (`CONSULTRESPOND` 2026-12-08); `Project Manager@` & `Quality@Crew2`: confirmed (`CONSULTRESPOND` 2026-12-08; `F1` post-edit sequencing resolved). | Post-edit checks: `python -m sphinx -b html docs docs/_build/html -W --keep-going -E -q` -> exit `0`; `npx vitest run src/tests/docs-workflow.test.ts src/tests/legacy-change-generator-retired.test.ts src/tests/release-channel.test.ts src/tests/release-notes-publication-system.test.ts` -> `77/77` passed; `git check-ignore -v` -> exit `1`; tool-neutrality grep -> `0` matches. |
| `docs/Jarvis Contracts/release.md` | Peer-aligned Guardrail 1 on `Public content approval` (`Artifacts` row and `## Public Content Approval`: direct link to the concrete Release Contract's `Public Content Approval` section supplementing — never replacing — direct presentation of the exact tag and entire extracted `docs/releasenotes.md` body from `P`, opening in the editor only on User request) and Guardrail 4 (`## Resources` crew non-acquisition of `CrewN`, `development`, and `release-slot`, preserving `hw-*` and `Admin@CrewN`'s `main` acquisition during `Publication`), while leaving `Preflight` strict zero-failure on `P` (Guardrail 2 intentionally excluded from Release). | `Admin@` (Process Owner of `release.md`): consulted via `CONSULT`, confirmed (`CONSULTRESPOND` 2026-12-08); `Project Manager@` & `Quality@Crew2`: confirmed (`CONSULTRESPOND` 2026-12-08), including explicit exclusion of Guardrail 2 from Release preflight and preservation of `release-notes-publication-system.test.ts` substrings. | `python -m sphinx -b html docs docs/_build/html -W --keep-going -E` -> exit `0`; `npx vitest run src/tests/docs-workflow.test.ts src/tests/release-channel.test.ts src/tests/release-notes-publication-system.test.ts` -> all pass (`77/77` total across the 4 process-doc suites); `git check-ignore -v` -> exit `1`. |
| `docs/Jarvis Actors/Quality.md` | Aligned Quality's role card with `change.md`, `process-change.md`, and `release.md`: Guardrail 1 (direct link to concrete Contract's `User Validation` / `Public Content Approval` section; editor-open only on User request; link supplements direct public-content presentation), Guardrail 2 (Change-only verification of apparently unrelated failures against `<first-branch-commit>^`, separate `Test Execution` recording + `Project Manager@` disposition vs. blocking `Open Findings` when unconfirmed/masking, with Release preflight remaining strict zero-failure on `P`), and Guardrail 4 (acquiring only declared `hw-*` test environments, never `CrewN`, `development`, or `release-slot`). | `Quality@Crew2` (described actor): consulted via `CONSULT`, confirmed (`CONSULTRESPOND` 2026-12-08) with exact boundary refinements; `Admin@` (Actors overview owner) & `Project Manager@`: confirmed (`CONSULTRESPOND` 2026-12-08). | `python -m sphinx -b html docs docs/_build/html -W --keep-going -E` -> exit `0`; `src/tests/` sweep for `docs/Jarvis Actors` -> `0` assertions; `git check-ignore -v` -> exit `1`. |
| `docs/Jarvis Actors/Admin.md` | Aligned `Admin@CrewN`'s bullet with `process-change.md`, `change.md`, and `release.md`: Guardrail 3 (sweep `src/tests/` for assertions referencing touched process documents and run matching suites against the edited documents before handoff during Process Change, escalating to `Project Manager@` to route under `change.md` if any test file must change) and Guardrail 4 (acquire only declared `hw-*` resources plus `main` during Release `Publication`, never `CrewN`, `development`, or `release-slot`). | `Admin@` (described actor & root Admin peer) and `Admin@Crew2` (crew Admin author): consulted via `CONSULT`, confirmed (`CONSULTRESPOND` 2026-12-08); `Project Manager@` & `Quality@Crew2`: confirmed (`CONSULTRESPOND` 2026-12-08; aligned with `F1` fix). | Post-edit checks: `python -m sphinx -b html docs docs/_build/html -W --keep-going -E -q` -> exit `0`; `src/tests/` sweep for `docs/Jarvis Actors` -> `0` assertions; `git check-ignore -v` -> exit `1`. |
| `docs/Jarvis Actors/index.md` | Peer-aligned `Locations` bullet so all six crew roles (`Architect`, `Developer`, `Tester`, `Quality`, `Technical Writer`, `Admin`) share the explicit Guardrail 4 boundary without duplicating prose across unaffected role cards: `Project Manager@` owns `CrewN`, `development`, and `release-slot` across their respective lifecycles, and crew actors never acquire them (acquiring only declared `hw-*` host test environments and, for `Admin@CrewN` during Release `Publication`, `main`). | `Admin@` (owner of `docs/Jarvis Actors/index.md`), `Project Manager@`, and `Quality@Crew2`: all consulted via `CONSULT` and confirmed (`CONSULTRESPOND` 2026-12-08) bringing `docs/Jarvis Actors/index.md` into scope. | `python -m sphinx -b html docs docs/_build/html -W --keep-going -E` -> exit `0`; `git check-ignore -v` -> exit `1`; tool-neutrality grep -> `0` matches. |

## Quality Review

**Status:** proceed<br>
**Current judgment:** `proceed` at `44e1cd2b`. The Process Change procedure now requires Admin to edit, run matching suites against the edited documents, record the results, and only then hand off. The role card and review guidance agree, and the Change template explicitly keeps unconfirmed failures in `Open Findings`. No product, test, CI, or packaging files changed.

### Applied Review Methods

| Method | Affected document and kind | Selected peer set | Evidence | Findings | Limits |
|---|---|---|---|---|---|
| Manual comparison | `docs/Jarvis Contracts/change.md` (template) | `docs/Jarvis Contracts/process-change.md`, `docs/Jarvis Contracts/release.md` | At `44e1cd2b`, confirmed `Open Findings` and `Test Execution` agree: unconfirmed and verification-masking failures stay blocking; confirmed non-masking baseline failures are recorded separately and referred to PM. Prior gate and reservation review at `65dfd4ce` stands. | None. The Release peer still requires all preflight checks on `P`. | Manual limits below. |
| Manual comparison | `docs/Jarvis Contracts/process-change.md` (template) | `docs/Jarvis Contracts/change.md`, `docs/Jarvis Contracts/release.md` | Walked Steps 3 and 4 at `44e1cd2b`: consult, edit, find referencing tests, run them on the edited documents, record post-edit results, then hand off to Quality. A required test-file change still routes to PM as a mixed Change. Earlier gate and reservation review stands. | F1 resolved: a baseline-only run cannot satisfy Step 3. | Manual limits below. |
| Manual comparison | `docs/Jarvis Contracts/release.md` (template) | `docs/Jarvis Contracts/change.md`, `docs/Jarvis Contracts/process-change.md` | At `65dfd4ce`, compared approval and resource clauses: same-step link accompanies exact tag and entire extracted body from `P`; `Release start`, pre-tag approval, reapproval, Admin's `main` hold and strict preflight remain intact. | None. | Manual limits below. |
| Manual comparison | `docs/Jarvis Contracts/contract-documents.md` (shared method) | No same-kind peer in the registry. Applicability checked against `docs/Jarvis Contracts/change.md`, `docs/Jarvis Contracts/process-change.md` and `docs/Jarvis Contracts/release.md`. | Shared Rule 4 at `65dfd4ce` retains default editor-open; concrete templates opt into gate links only for validation/public-content approval. | None. | Manual limits below. |
| Manual comparison | `docs/Jarvis Actors/Quality.md` (role card) | `docs/Jarvis Actors/Admin.md`, `docs/Jarvis Actors/Project Manager.md`, `docs/Jarvis Actors/Tester.md` | Compared adjacent roles at `65dfd4ce`: Admin checks process assertions; Tester designs tests; Quality independently verifies and records the User's decision; PM owns baseline disposition and integration resources. | None. | Manual limits below. |
| Manual comparison | `docs/Jarvis Actors/Admin.md` (role card) | `docs/Jarvis Actors/Quality.md`, `docs/Jarvis Actors/Project Manager.md` | At `44e1cd2b`, confirmed the role card requires post-edit execution before handoff and preserves mixed-Change escalation. The Release `main` exception and PM integration ownership are unchanged from `65dfd4ce`. | None. | Manual limits below. |
| Manual comparison | `docs/Jarvis Actors/index.md` (actor registry) | No other actor registry. Coverage checked against `docs/Jarvis Actors/Admin.md`, `docs/Jarvis Actors/Quality.md`, `docs/Jarvis Actors/Project Manager.md`, `docs/Jarvis Actors/Architect.md`, `docs/Jarvis Actors/Developer.md`, `docs/Jarvis Actors/Tester.md`, `docs/Jarvis Actors/Technical Writer.md` and `docs/Jarvis Actors/Research.md`. | At `65dfd4ce`, scoped the rule to crew roles and checked that root/Lab roles, the PM's exclusive reservations and Admin's Publication exception are not displaced. | None. | Manual limits below. |
| Automated supporting checks | Submitted process-document delta | Not applicable: command scope | `git diff --check 764ff4c7 44e1cd2b` and `python -m sphinx -b html docs docs/_build/html -W --keep-going -E -q` at `44e1cd2b`: exit 0. The correction changes only three process documents and this instance. | None. | Build and diff checks do not verify workflow ordering. |
| Automated supporting checks | Existing process assertions | Not applicable: command scope | The reference sweep at `65dfd4ce` found four suites. Re-ran all four on `44e1cd2b`: `npx --no-install vitest run src/tests/legacy-change-generator-retired.test.ts src/tests/docs-workflow.test.ts src/tests/release-channel.test.ts src/tests/release-notes-publication-system.test.ts --testTimeout 15000`; 77/77 passed. | None in the tested assertions. | The check covers found repository references and the current revision, not the instructions future actors will follow. |

Manual limits: peers are enumerated by the reviewer, not discovered by a script; unlisted peers were not examined; the judgment rests on the recorded reading and another reader may disagree; clean results apply only to listed peers. No product Needs changed, so Needs-based MECE and Trace do not analyze this Markdown peer set.

### Open Findings

Keep only current findings; resolve each through its artifact owner, and let Quality confirm the outcome. An unresolved finding keeps the judgment `blocked`.

| Artifact | Current issue | Required outcome |
|---|---|---|
| None | — | — |

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After Quality's `proceed` (`Open Findings` is `None`), `Quality@Crew2` presents the observable outcome directly to the User, and in that same step opens the Contract in the User's editor (or provides a direct link per the updated rule once accepted). The User reviews the outcome and communicates the decision directly to `Quality@Crew2`, who records it here; a review judgment or forwarded claim from another actor does not replace this decision. Once `accepted`, `Quality@Crew2` hands responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew2` transfers responsibility to the artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's handoff until the decision is recorded.

**Decision and evidence:** The User replied “Approved” directly to Quality on 2026-12-09 at 22:49 CET, accepting the Retro Guardrails outcome reported at `08286dd5`. No additional observations or requested changes were supplied.

## Closure

**Status:** complete

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `process-change-retro-guardrails`, integrates `feature/process-change-retro-guardrails` via the Fast Path or Re-Integration Path (keeping `development` held while `Crew2` merges `development`, re-runs applicable checks, and `Quality@Crew2` performs a delta-check when `development` advanced with overlapping changes), runs `syspilot.contract-statistics`, completes the checklist below, sets header Status `closed` and Closure Status `complete`, and commits that closed Contract state on `development` while still holding `development`. Only after the closure commit exists on `development` does `Project Manager@` verify `git -C Crew2 status --short` is empty and `git -C Crew2 checkout --detach development` succeeds (keeping `Crew2` held and escalating if either check fails) before releasing `development` and `Crew2` (and triggering the two-stage crew Retro when more than one crew is active), so another Contract never touches `development` or `Crew2` before closure is committed and the crew worktree is clean.

- [x] Intent is approved and Contract release is approved.
- [x] Every included changed document has completion evidence.
- [x] Affected process-owner and described-actor consultations are recorded and addressed.
- [x] Quality recorded the peer sets, reading evidence, findings, and all four limits.
- [x] Quality's current judgment is `proceed` and Open Findings contains `None`.
- [x] The User accepted the observable outcome, or explicit User delegation is recorded in the artifact row.
- [x] Every included row is terminal and the current blocker is `none`.
- [x] The integration commit on `development` is recorded.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`, the final Contract state and owned artifacts are committed together on `development`, and `Crew2` is verified clean (`git status --short` empty) and detached onto `development` before `development` and `Crew2` are released.

**Final outcome:** The four Retro guardrails are in the process documents: validation-gate direct link by default, inherited-failure verification against the branch base, post-edit test sweep for Process Changes, and crew actors never acquiring `CrewN`, `development` or `release-slot`. User accepted directly. Integrated as `1dbaa4fc`; unreleased.
