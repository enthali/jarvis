# Change Contract: contributing-guide

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew2<br>
**Current blocker:** none<br>
**Created:** 2026-12-12<br>
- **Operation Mode**: **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-12 | 16:20 | Project Manager | Technical Writer | Contract release approved by User. Documentation-only: write CONTRIBUTING.md (and optionally the PR template) in English per Intent; all other artifacts are not applicable. No push beyond development. |
| 2026-12-12 | 16:16 | Technical Writer@Crew2 | Quality@Crew2 | Created lean English `CONTRIBUTING.md` (three accepted contribution forms, no code-only feature PRs without spec, local checks, links to `docs/` and `https://enthali.github.io/jarvis`) and `.github/PULL_REQUEST_TEMPLATE.md` (`262aff5d`); `docs/build.ps1 -Clean` passed. Handing over for Quality review. |
| 2026-12-12 | 16:18 | Quality@Crew2 | User | Guide and PR template match the approved scope; the links and all advertised checks pass. Quality proceeds with no open findings. User acceptance of the policy wording remains pending. |
| 2026-12-12 | 16:20 | Quality@Crew2 | Project Manager | User approved K112 by review. Handing over for integration into `development`; publication was not authorized. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** Text approved with `Contract release` 2026-12-12 16:20 CET; origin: User via Research@Lab 2026-12-12 (external code-only PR #66 without specification), backlog K112.

### Goal

The repository has a `CONTRIBUTING.md` that states which contributions are accepted: a GitHub Issue, a Change Contract proposal per the Syspilot schema (`docs/changes/`), or a complete vertical slice as a pull request against `development` (specification, code and tests, with build, lint, tests and strict Sphinx build green). Code-only feature pull requests without specification are not accepted. Optionally a short `.github/PULL_REQUEST_TEMPLATE.md` points to the same rules.

### Value

External contributors know before they start what a mergeable contribution is, and maintainers can point to a written policy instead of explaining it per pull request.

### Scope

Only the new documents `CONTRIBUTING.md` and optionally `.github/PULL_REQUEST_TEMPLATE.md`; no product behavior, specification, code or test changes. The text is lean, in English, and links to existing `docs/` and https://enthali.github.io/jarvis instead of duplicating architecture or concepts. Pushing beyond `development` and any GitHub publication need the User's separate start.

### Observable Outcome

The User reads `CONTRIBUTING.md` and accepts that it states the three accepted forms and the no-code-only rule; links resolve and the strict Sphinx build still passes.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; approved 2026-12-12 16:20 CET | approved |
| Version control | yes | Project Manager | Local branch `feature/contributing-guide`; squash-integrated into `development` at closure; the branch is retained; merged 578e303e | merged |
| Product specification | not applicable: documentation only, no product behavior, code or test change | Architect | Changed specification artifacts are linked and checked | not applicable |
| Infrastructure impact | not applicable: documentation only, no product behavior, code or test change | Admin | Affected infrastructure artifacts are updated, or none is affected; workflow, CI and packaging impacts are confirmed against the infrastructure, not inferred from a Needs-only impact query | not applicable |
| Documentation impact | yes | Technical Writer | Created `CONTRIBUTING.md` and `.github/PULL_REQUEST_TEMPLATE.md` at `262aff5d`; `docs/build.ps1 -Clean` passed | complete |
| Implementation and unit verification | not applicable: documentation only, no product behavior, code or test change | Developer | Changed code and passing unit tests are recorded | not applicable |
| Test design | not applicable: documentation only, no product behavior, code or test change | Tester | Requirement-level tests and validation procedures trace to the changed specification | not applicable |
| Quality review and test execution | yes | Quality | At `c185a159`, guide and PR template agree with the approved scope; all links and advertised checks pass. No open findings. | proceed |
| User validation | yes | User | User approved the contribution guide by review on 2026-12-12; no live GitHub PR form check was reported. | accepted |
| Closure | yes | Project Manager | Final outcome and integration state are recorded | closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `contributing-guide` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `Crew2` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `Crew2` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `Crew2` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@Crew2` acquires `main` only during Release `Publication`). Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew2` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `contributing-guide`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew2` and all `Current responsibility` writes on `feature/contributing-guide` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew2` is verified clean (`git -C Crew2 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `contributing-guide`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew2` clean-tree + detach verification onto `development` before releasing `development` and `Crew2` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | not applicable: no host test environment is needed. |
| `hw-win-sandbox` (Windows Sandbox VM) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | not applicable: no host test environment is needed. |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | not applicable: no host test environment is needed. |

## Documentation Impact

**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `CONTRIBUTING.md` | Created lean English contribution guide stating the three accepted contribution forms (GitHub Issue, Change Contract proposal per `docs/Jarvis Contracts/change.md` under `docs/changes/`, or complete vertical-slice PR against `development` with spec/code/tests and green compile/lint/test/strict Sphinx checks), explicit rejection of code-only feature PRs without specification, local check commands, and links to `docs/` and `https://enthali.github.io/jarvis` | Created at `262aff5d`; `docs/build.ps1 -Clean` passed |
| `.github/PULL_REQUEST_TEMPLATE.md` | Created short PR template pointing to `CONTRIBUTING.md`, targeting `development`, and listing the vertical-slice checklist (spec/Needs, implementation, tests, compile, lint, tests, strict Sphinx) | Created at `262aff5d` |

## Quality Review

**Status:** proceed

**Current judgment:** Proceed at `c185a159`. The guide distinguishes the three accepted contribution forms and excludes code-only feature PRs without specification. The PR template mirrors the `development` target, vertical-slice requirements and local checks. The branch adds only the guide, template and this Contract.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE (document comparison) | Guide, PR template and Contract intent | Compared the three submission routes, the code-only exclusion, and the required evidence for a PR. | The template applies the guide's rules for PRs without adding requirements to Issues or Change Contract proposals. | No impacted product Needs or same-type Need peers in scope. |
| Trace (document and command checks) | One hop from the guide and template: relative links, public destinations, npm scripts and Sphinx build | Checked local destinations, fetched the Issues page and published docs, and ran the advertised commands. | References and checks resolve; no contradiction with the canonical Contract template or repository scripts. | No changed Need edges. GitHub PR form rendering and publication were not exercised. |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `contributing-guide`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew2` and `contributing-guide`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds all six VSIX from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package: core, pim, recorder, mcp, flow, kanban; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Contributor checks | At `c185a159`, `npm run compile:packages`, `npm run lint`, `npm test`, `python -m sphinx -b html docs docs/_build/html -W --keep-going -E`, and `git diff --check a2f9381a c185a159` | `full`: compilation and zero-warning lint pass; 1,389 tests passed, three skipped, in 94 suites. Strict Sphinx and whitespace check pass. |
| Link and template review | At `c185a159`, check relative Markdown paths and public HTTP destinations; compare the template checklist to the guide | `full` for static review: all three relative links resolve, Issues and published docs load, and the checklist matches the guide. No product files require VSIX or host checks. |

When `Quality@Crew2` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/contributing-guide`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test caused by the change, unconfirmed against the original branch base, or preventing verification of its changed behavior (see `Test Execution`; confirmed inherited baseline failures that do not mask verification are recorded there and referred to `Project Manager@` for disposition). For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | | |

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After `Quality@Crew2` records `proceed`, `Quality@Crew2` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User executes the validation procedures and communicates the decision directly to `Quality@Crew2`, who records it here. If the User accepts, `Quality@Crew2` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew2` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| Review the contribution guide: three contribution forms, the `development` target for complete PRs, and the exclusion of code-only feature PRs without specification. | User replied “approved” with `CONTRIBUTING.md` attached. No live GitHub PR form check was reported. | 2026-12-12 |

**Decision:** Accepted by review. Integration is limited to `development`; GitHub publication requires a separate User start.

## Closure

**Status:** closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `contributing-guide`, and integrates `feature/contributing-guide`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/contributing-guide` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew2` to merge `development` into `feature/contributing-guide`, re-run affected tests, and perform a `Quality@Crew2` delta-check, then squash-merge `feature/contributing-guide` into `development`.

After integration, `Project Manager@` runs `syspilot.contract-statistics`, completes the Closure checklist, sets the header Status `closed` and commits that closure on `development` while still holding `development`. Only after the closure commit exists does `Project Manager@` verify `git -C Crew2 status --short` is empty and `git -C Crew2 checkout --detach development` succeeds (keeping `Crew2` held and escalating if either check fails) before releasing `development` and `Crew2`, so another Contract never touches `development` or `Crew2` before closure is committed and the crew worktree is clean. When more than one crew is active, `Project Manager@` then triggers the two-stage crew Retro for participating roles (update own `context.md`, read same-role peer `context.md`, discuss/escalate contradictions; durable role rules are promoted later via `Admin@` under [Process Change](process-change.md)).

- [x] Every included artifact or gate has terminal status and completion evidence.
- [x] Intent and outcome are `approved`.
- [x] Quality has recorded `proceed`.
- [x] Open Findings contains `None`.
- [x] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [x] The feature branch is squash-integrated into `development`.
- [x] Current blocker is `none`.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`, committed on `development`, and `Crew2` is verified clean (`git status --short` empty) and detached onto `development` before `development` and `Crew2` are released.

**Final outcome:** CONTRIBUTING.md and .github/PULL_REQUEST_TEMPLATE.md accepted by the User by review; squash-integrated into `development` at 578e303e (Fast Path, no overlap). No GitHub publication. Quality noted a clerical time difference in the kickoff row (16:20 vs git author 16:15); left unchanged.
