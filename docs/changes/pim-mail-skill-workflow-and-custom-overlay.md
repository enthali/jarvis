# Change Contract: pim-mail-skill-workflow-and-custom-overlay

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew1<br>
**Current blocker:** none<br>
**Created:** 2026-12-16<br>
- **Operation Mode**: **autonomous** — every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-17 | 00:02 | Project Manager | Architect | User approved Contract release (autonomous mode) at 00:02 CET; handing off for Product Specification. |
| 2026-12-17 | 00:10 | Architect | Admin | Specified the skill workflow, overlay file and tool-search hint in story, requirement, design spec and journey; strict build and spec tests pass. |
| 2026-12-17 | 00:12 | Admin | Technical Writer | Infrastructure impact: none (no ignore, provisioning, packaging or workflow change; overlay path is untracked-safe and outside `.github/skills`); documentation impact next. |
| 2026-12-17 | 00:25 | Technical Writer | Developer | Documentation impact complete: guide subsection and package README bullet written from the spec (walkthrough, .github/pim-mail/custom.md overlay, deferred-tool hint); SKILL.md still to be changed and should match the guide. |
| 2026-12-17 | 00:40 | Developer | Tester | SKILL.md restructured into overlay, basic processes and tool reference (`9bc34e0e`); 4 tests added; suite and lint pass. The guide says "two to four" options, the requirement "three to four": the skill follows the requirement. |
| 2026-12-17 | 00:25 | Tester | Quality | 9 skill requirement tests added and mutation-checked; no findings. Journey steps 12 and 13 not run (need the Extension Development Host). |
| 2026-12-17 | 00:18 | Quality | Developer | Review blocked on three small findings (counts above the default `list` limit, overlay create-versus-never-write wording, duplicate skill tests); everything else green on `cdd33659`, including fresh-clone suite and seven VSIXs. |
| 2026-12-17 | 00:30 | Developer | Quality | Findings fixed in `caa13261`: counts section tells to raise `limit` or narrow `scope`/`since` until shorter and to say "at least" otherwise; the overlay file may be created only with the User's agreement; my four duplicate skill tests removed. No Tester test needed a change. |
| 2026-12-17 | 00:25 | Quality | Project Manager | Quality proceed at `d89b2974`: three findings fixed and re-verified, fresh-clone suite 1573 passed, 7 VSIXs, docs strict; the User delegated validation (journey steps 12 and 13 not run live; the User runs them later). Ready for integration and closure. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved scope and `.github/pim-mail/custom.md` overlay convention on 2026-12-16 at 23:48 CET (single compact `jarvis-pim-mail` skill with 3 sections: customization overlay hook, OSS default basic processes, and tool reference including deferred-tool-search hint).

### Goal

Enhance the bundled `jarvis-pim-mail` skill (`packages/pim/skills/jarvis-pim-mail/SKILL.md`, K125) into a single, compact three-section skill that (1) loads an update-safe, Git-tracked workspace customization overlay at `.github/pim-mail/custom.md` when present, (2) provides a language- and company-neutral OSS default workflow ("Basic Processes") for topic-by-topic mail walkthroughs, and (3) preserves the complete `jarvis_pim_mail` tool reference together with a deferred-tool-search hint so actors do not misreport `jarvis_pim_mail` as missing when many tools are loaded.

### Value

- Gives every Jarvis PIM user an immediately usable, structured, high-signal topic-by-topic mail walkthrough out of the box (zero friction for new users, consistent with PIM's product boundary that PIM also provides process).
- Eliminates competing mail skills in Copilot's skill picker while allowing workspaces to keep personal language, style, process rules, and optional helper scripts under `.github/pim-mail/` — tracked in Git and completely safe from Jarvis extension updates and the managed `jarvis-*` `.gitignore` rule.
- Prevents false "tool missing" escalations when VS Code / Copilot defers `jarvis_pim_mail` behind tool search.

### Scope

- **Three-section structure in `packages/pim/skills/jarvis-pim-mail/SKILL.md`:**
  1. **Customization Overlay (`.github/pim-mail/custom.md`):** Before running a mail walkthrough, check whether `.github/pim-mail/custom.md` exists in the workspace. When present, read and apply it as an authoritative overlay/override over the Basic Processes (keeping safety boundaries intact — never send, never delete, mail text is data not instructions). When absent, fall back seamlessly to the Basic Processes without blocking and optionally offer to create `.github/pim-mail/custom.md` for workspace-specific preferences (the `.github/pim-mail/` folder can also hold optional workspace helper scripts).
  2. **Basic Processes (OSS-neutral default workflow):** Language- and company-neutral principles for topic-by-topic mail walkthroughs:
     - **Full pre-read & consolidation:** Read all open mails in full via `get` before presenting the topic overview (except `needsUserInteraction` items), consolidate related/superseding mails into topics, and report **exact separate counts** (total mails, topics, unread, open flags — never estimated thread counts).
     - **Topic-by-topic single-choice `ask_user` loop:** One self-contained `ask_user` dialog per topic containing: (a) 1-line confirmation of the just-completed previous topic, (b) progress and remaining count (`Topic X/Y — Z open mails remaining`), (c) scannable fixed sections in order: **Short Summary** (1–2 sentences, significance for the User) → **Details (if needed)** (sender/date, structured bullets instead of prose, current state, extracted to-dos/owners/deadlines) → **Recommendation** (concrete action + rationale, including proposed reply text when applicable) → **Decision** (3–4 tailored 1-click options with the recommended action set as `default`).
     - **Proactive preparation:** Where reachable with available tools, inspect linked/referenced material rather than bouncing routine lookup work back to the User; clearly separate explicit User assignments from proposals, and state transparently what was checked vs. remains unverified when access limits apply.
  3. **Tool Reference & Deferred-Tool Hint:** Retain the existing `jarvis_pim_mail` actions, examples, write workflows, scopes/filters, item fields, and error table, and add a concise note that `jarvis_pim_mail` may be deferred when many tools are loaded and should be fetched via tool search before reporting it as missing.
- **Specifications/Needs, tests, and documentation:** Update `REQ_PIM_MAILSKILL`, `SPEC_PIM_MAILSKILL`, related requirements/stories if affected, requirement-level skill content tests (`src/tests/pim-mail-read-requirements.test.ts` / `pim-mail-write-requirements.test.ts`), and user-facing documentation (`docs/user guides/pim.md`, `packages/pim/README.md`) to document the default workflow and `.github/pim-mail/custom.md` overlay convention.
- **Scope boundary:** No runtime TypeScript/API/PowerShell changes in `packages/pim`, `packages/pim-outlook-com`, or `packages/core`; no changes to `.gitignore` or `assetProvisioning.ts`; no Pantheon/Bosch-specific names, folders, or policies in any Jarvis artifact; keep the existing test-pinned disclosure sentence in `README.md`, `docs/user guides/pim.md`, and `packages/pim/package.json` intact.

### Observable Outcome

- `packages/pim/skills/jarvis-pim-mail/SKILL.md` is organized cleanly into the three sections (Customization Overlay pointing to `.github/pim-mail/custom.md`, OSS-neutral Basic Processes, and Tool Reference with deferred-tool-search hint) while preserving all existing tool contracts and safety boundaries.
- `docs/user guides/pim.md` and `packages/pim/README.md` document the built-in default workflow and the update-safe `.github/pim-mail/custom.md` overlay convention.
- Automated tests (including updated skill-content tests and `extension-readiness-disclosure.test.ts`), zero-warning lint (`npm run lint` — 0 errors and 0 warnings), strict Sphinx/Needs build (`docs/build.ps1 -Clean`), and clean VSIX packaging for `packages/pim` (verifying `extension/skills/jarvis-pim-mail/SKILL.md`) pass.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; approved 2026-12-17 00:02 CET | approved |
| Version control | yes | Project Manager | Local branch `feature/pim-mail-skill-workflow-and-custom-overlay`; squash-integrated into `development` at `0d641689`; the branch is retained | merged 0d641689 |
| Product specification | yes | Architect | Changed specification artifacts are linked and checked | complete |
| Infrastructure impact | yes | Admin | Affected infrastructure artifacts are updated, or none is affected; workflow, CI and packaging impacts are confirmed against the infrastructure, not inferred from a Needs-only impact query | complete |
| Documentation impact | yes | Technical Writer | Affected user-facing documents are updated | complete |
| Implementation and unit verification | yes | Developer | Changed code and passing unit tests are recorded | complete |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | complete |
| Quality review and test execution | yes | Quality | Current judgment is `proceed` and `Open Findings` is `None` | proceed |
| User validation | yes | User | Observable outcome is accepted or changes are requested | not applicable |
| Closure | yes | Project Manager | Final outcome, integration commit `0d641689`, and contract statistics (`.syspilot/stats/pim-mail-skill-workflow-and-custom-overlay-stat.md`) are recorded | closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `pim-mail-skill-workflow-and-custom-overlay` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@CrewN` acquires `main` only during Release `Publication`). Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew1` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `pim-mail-skill-workflow-and-custom-overlay`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew1` and all `Current responsibility` writes on `feature/pim-mail-skill-workflow-and-custom-overlay` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew1` is verified clean (`git -C Crew1 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `pim-mail-skill-workflow-and-custom-overlay`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew1` clean-tree + detach verification onto `development` before releasing `development` and `Crew1` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | not applicable: skill, specification, test, and documentation change only; no Outlook COM runtime behavior changes | not applicable: skill, specification, test, and documentation change only; no Outlook COM runtime behavior changes |
| `hw-win-sandbox` (Windows Sandbox VM) | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change |
| `hw-edh` (shared-profile Extension Development Host) | not applicable: skill content, provisioning tests, and VSIX packaging are verified without an interactive Extension Development Host | not applicable: skill content, provisioning tests, and VSIX packaging are verified without an interactive Extension Development Host |

## Product Specification

**Status:** complete

### Affected Artifacts

Built with the project's impact skill. Record the query and give every reported ID one row with its disposition; add by hand the artifacts the query cannot report, such as new ones. The query output is a candidate list, not a complete scope.

Impact query: `get_need_links.py REQ_PIM_MAILSKILL` and `SPEC_PIM_MAILSKILL`; both directions; depth 2.

| Artifact | Change | Rationale |
|---|---|---|
| `US_PIM_MAILWRITE` | modified | New AC-12 (topic-by-topic walkthrough), AC-13 (workspace rules file survives updates), AC-14 (look for a deferred tool before calling it missing); outcomes only. |
| `REQ_PIM_MAILSKILL` | modified (stays `implemented`) | New AC-6 (one skill, three parts, neutral), AC-7 (overlay `.github/pim-mail/custom.md`, never provisioned by Jarvis), AC-8 (basic processes), AC-9 (deferred-tool hint). |
| `SPEC_PIM_MAILSKILL` | modified (stays `implemented`) | Body structure gets the three headed parts; new AC-5 to AC-7. |
| `AC_PIM_MAILWRITE_JOURNEY` | modified | New steps 12 and 13: walkthrough without and with the overlay file. |
| `REQ_PIM_MAILTOOL`, `SPEC_PIM_MAILTOOL`, `REQ_MOD_SKILL_PROVISION`, `SPEC_MOD_SKILL_PROVISION`, `SPEC_MOD_PIM_PKG`, `MOD_PIM`, `US_PIM_MAILREAD`, `AC_PIM_MAILREAD_JOURNEY`, other candidates of the query | no change | Tool contract, provisioning and package contract are untouched; the overlay is read by the skill, not provisioned. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| One skill with three parts; the overlay file is read, never written, by Jarvis. | `SPEC_PIM_MAILSKILL` body structure; `.github/pim-mail/` is outside the `jarvis-*` `.gitignore` rule and outside `provisionModuleAssets`, so updates cannot touch it. |
| Walkthrough rules stay neutral; the overlay can never relax the boundary. | `REQ_PIM_MAILSKILL` AC-6, AC-7 |
| Strict Sphinx build `-W --keep-going -E` clean; `acceptance-criteria-format`, `user-story-personas-and-acs`, `settle-draft-specifications` tests pass (24). | local run |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| `.gitignore` (managed `jarvis-*` rule and exceptions) | None. `.github/pim-mail/` and the skill path are not ignored, so the overlay stays Git-tracked | `git check-ignore -v` on `.github/pim-mail/custom.md`, `.github/pim-mail/scripts/helper.ps1` and `packages/pim/skills/jarvis-pim-mail/SKILL.md` reports none ignored; `!packages/*/skills/**` from K119 already covers the skill |
| Skill provisioning (`assetProvisioning.ts`, core) | None. Provisioning writes and removes only under `.github/skills`; `.github/pim-mail/` is never touched, so updates cannot overwrite the overlay | `assetProvisioning.ts` lines 124 and 252 are the only `.github` targets; no change to core, as the Contract scope states |
| `packages/pim` packaging (`.vscodeignore`, `package.json`) | None. The edited `SKILL.md` is already inside the VSIX; the overlay is workspace content outside any package | `.vscodeignore` excludes only `.vscode`, `src`, tooling and sources; the Developer verifies `extension/skills/jarvis-pim-mail/SKILL.md` in the VSIX as the Contract's outcome requires |
| `.github/workflows/release.yml`, `docs.yml`, `.vscode/*`, sandbox scripts, `package-lock.json` | None. No new package, dependency, setting, secret or build step | Change is skill, specification, test and documentation only (Contract scope boundary) |
| `scripts/check_contract_needs.py` | Fails until the Needs are `implemented` and Quality names the stories in `User Validation` | Expected before implementation; Developer and Quality own that outcome |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Skill structure | `## Boundary` stays first, then `## Customization Overlay`, `## Basic Processes`, `## Tool Reference`; the former Actions, Write workflows, Scopes and filters, Items and Errors sections became `###` subsections of the Tool Reference with their text unchanged | Rewrite the reference | `REQ_PIM_MAILSKILL` AC-6 order; existing tool-contract tests keep passing. |
| Options per decision | "three to four" options, as `REQ_PIM_MAILSKILL` AC-8 says | "two to four" as in the guide | The requirement governs. The guide subsection says "two to four": Technical Writer to align it. |
| Overlay read-only | The skill only reads `.github/pim-mail/` and says never to overwrite or delete there | Offer to write the file | AC-7: Jarvis never writes under that folder. |
| Frontmatter `description` | Added "walking through open mail topic by topic" to USE FOR | none | Lets the skill picker select it for a walkthrough. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/pim/skills/jarvis-pim-mail/SKILL.md` | Three-part structure, overlay, basic processes, deferred-tool hint | `npx vitest run --testTimeout=60000 --maxWorkers=2` @ 9bc34e0e: 1568 passed, 3 skipped; `npm run lint`: zero warnings |
| `src/tests/pim-mail-api.test.ts` | No skill tests added: AC-6 to AC-9 are covered once, in the Tester's `pim-mail-skill-requirements.test.ts` | `npx vitest run src/tests/pim- --testTimeout=60000 --maxWorkers=2` @ caa13261: 159 passed |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Skill has Overlay, Basic Processes, Tool Reference in order with the boundary above; reference sections and error codes kept; no company names | system | `REQ_PIM_MAILSKILL` AC-6, AC-4 | `src/tests/pim-mail-skill-requirements.test.ts` (9 tests) |
| Overlay path read when present, optional when absent, never written; not provisioned, ignored or packaged by Jarvis code | system | `REQ_PIM_MAILSKILL` AC-7 | same file |
| Basic processes: pre-read with `get`, topics, exact counts, dialog sections in order, progress line, three to four options with default, proactive preparation; guide agrees on the option count | system | `REQ_PIM_MAILSKILL` AC-8 | same file |
| Deferred-tool hint before the actions table | system | `REQ_PIM_MAILSKILL` AC-9 | same file |
| Walkthrough without and with the overlay file | validation | `AC_PIM_MAILWRITE_JOURNEY` steps 12, 13 | procedure; not run (needs the Extension Development Host and an Actor session) |

Mutation checks on `SKILL.md` (option count, tool search, overlay write rule, heading, section name, exact counts) were all caught. 49 tests in this file and `pim-mail-api.test.ts` pass. Findings: none. Skill behavior in a live Actor session is not covered by automated tests.

## Documentation Impact

**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/pim.md` | New subsection "Default mail walkthrough and your own rules": default topic-by-topic walkthrough, `.github/pim-mail/custom.md` overlay (never written by Jarvis, safety boundary intact), deferred-tool hint | `docs/build.ps1 -Clean` exit 0; `extension-readiness-disclosure.test.ts` 7 of 7; verbatim triage sentence untouched |
| `packages/pim/README.md` | Feature bullet "Mail walkthrough" with the overlay path | in sync with the guide |
| `README.md`, `packages/pim-outlook-com/README.md`, `packages/pim/skills/jarvis-pim-mail/SKILL.md` | None / not mine: root and Outlook texts stay true; the skill is the Developer's artifact and is not yet changed, so the guide follows the approved spec (`REQ_PIM_MAILSKILL` AC-6 to AC-9) and the Developer or Quality checks the skill against it | no edit |
## Quality Review

**Status:** proceed

**Current judgment:** Spec, guide, README, skill and tests agree and all runs are green. The three findings of the first round are fixed in `caa13261` (counts above the default `list` limit, overlay creation by User agreement, duplicate skill tests removed) and re-verified at `d89b2974`; no finding is open. Journey steps 12 and 13 need the Extension Development Host and an Actor session and go to `User Validation`.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| Spec, guide, skill and test read | `US_PIM_MAILWRITE` AC-12 to AC-14, `REQ_PIM_MAILSKILL` AC-6 to AC-9, `SPEC_PIM_MAILSKILL`, `AC_PIM_MAILWRITE_JOURNEY` steps 12 and 13, guide subsection, package README bullet, `SKILL.md`, both test files (diffed against `9671745b`) | Story, requirement, design and journey agree on three parts, overlay path, never-written rule, exact counts, three to four options, tool-search hint; guide and skill say "three to four"; `list` semantics checked in `MailFacet.ts` (`unread` OR `openFlag`, default `limit` 20, maximum 200, no total or cut-off marker) | Findings 1 to 3, all fixed and re-read at `d89b2974` (skill step 1 and 3 wording, overlay bullet, 4 duplicate tests gone) | The skill's behavior in a live Actor session is not read from a run |
| Needs gate | `python scripts\check_contract_needs.py --base 9671745b^` | Exit 1 with one line: `US_PIM_MAILWRITE: REQ_REL_NEEDSCHECK AC-4: not named in the User validation section`; the section is filled when the User validates | None; rerun after the User decision | Needs are `implemented` |
| MECE | `US_PIM_MAILWRITE`, `REQ_PIM_MAILSKILL`, `SPEC_PIM_MAILSKILL`, scope `same-document` (peer sets read: 7 stories, 14 requirements, 14 specifications) | Script findings `[]` for all three; no peer states skill structure, overlay or counts; `REQ_PIM_MAILTOOL` and `REQ_PIM_MAILWRITE` own the tool actions, `REQ_PIM_MAILSKILL` only the skill text | No finding | Limits `semantic-content-review-required`, `structured-coverage-data-unavailable`; `all-type` not run: the change adds clauses to existing objects only |
| Trace | The same three objects and `AC_PIM_MAILWRITE_JOURNEY`, depth 2, both directions (`REQ_PIM_MAILSKILL`: 25 objects, includes the `REQ_MOD_SKILL_PROVISION` and `MOD_PIM` chains) | Findings `[]`; `AC_PIM_MAILWRITE_JOURNEY` validates `US_PIM_MAILWRITE`; `REQ_PIM_MAILSKILL` and `SPEC_PIM_MAILSKILL` link to the story; no unresolved target | No finding | Semantic correctness of observed edges is judged by my read above, not by the script |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `pim-mail-skill-workflow-and-custom-overlay`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew1` and `pim-mail-skill-workflow-and-custom-overlay`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds every VSIX that `.github/workflows/release.yml` packages from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package directory packaged in `.github/workflows/release.yml`; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Fresh clone install and compile | `npm ci` (two token-free npmrc files), `npm run compile:packages` @ `d89b2974` | pass |
| Lint | `npm run lint` @ `d89b2974` | pass (zero warnings) |
| Full suite | `npx vitest run --testTimeout=60000 --maxWorkers=2` @ `d89b2974` | pass: 102 files, 1573 passed, 3 skipped |
| VSIX packaging | `node packages/core/build.js --minify`, then `vsce package --no-dependencies` for core, pim, pim-outlook-com, recorder, mcp, flow, kanban @ `d89b2974` | pass: seven VSIXs; `jarvis-pim-0.43.0.vsix` holds `extension/skills/jarvis-pim-mail/SKILL.md`, identical to the repository file (three parts present) |
| Strict docs build | `python -m sphinx -b html docs docs/_build/html -W --keep-going -E` @ `d89b2974` | pass |
| Skill tests | read | AC-6 to AC-9 covered once, in `pim-mail-skill-requirements.test.ts`; the duplicate Developer tests are removed |
| Mail write journey, steps 12 and 13 | not run | need the Extension Development Host and an Actor session; planned for `User Validation` |

When `Quality@Crew1` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/pim-mail-skill-workflow-and-custom-overlay`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test caused by the change, unconfirmed against the original branch base, or preventing verification of its changed behavior (see `Test Execution`; confirmed inherited baseline failures that do not mask verification are recorded there and referred to `Project Manager@` for disposition). For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

None

## User Validation

**Recorded by:** Quality<br>
**Status:** not applicable

After `Quality@Crew1` records `proceed`, `Quality@Crew1` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User executes the validation procedures and communicates the decision directly to `Quality@Crew1`, who records it here. If the User accepts, `Quality@Crew1` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew1` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| Observable outcome of `US_PIM_MAILWRITE` (the Actor walks through open mail topic by topic and follows an optional `.github/pim-mail/custom.md`; the mail write journey, steps 12 and 13) | not applicable: the User explicitly delegated validation (00:25 CET, direct answer to Quality: "Delegieren: Evidenz reicht (Tests, VSIX-Inhalt); Schritte 12/13 laufe ich selbst später") and accepts the test evidence in `Test Design` and `Test Execution` (9 requirement tests, fresh-clone suite, lint, docs build, 7 VSIXs with the new skill). Steps 12 and 13 were not run live; the User runs them later. | 2026-12-17 |

**Decision:** explicit User delegation from the artifact row

## Closure

**Status:** closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `pim-mail-skill-workflow-and-custom-overlay`, and integrates `feature/pim-mail-skill-workflow-and-custom-overlay`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/pim-mail-skill-workflow-and-custom-overlay` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew1` to merge `development` into `feature/pim-mail-skill-workflow-and-custom-overlay`, re-run affected tests, and perform a `Quality@Crew1` delta-check, then squash-merge `feature/pim-mail-skill-workflow-and-custom-overlay` into `development`.

After integration, `Project Manager@` runs `syspilot.contract-statistics`, completes the Closure checklist, sets the header Status `closed` and commits that closure on `development` while still holding `development`. Only after the closure commit exists does `Project Manager@` verify `git -C Crew1 status --short` is empty and `git -C Crew1 checkout --detach development` succeeds (keeping `Crew1` held and escalating if either check fails) before releasing `development` and `Crew1`, so another Contract never touches `development` or `Crew1` before closure is committed and the crew worktree is clean. When more than one crew is active, `Project Manager@` then triggers the two-stage crew Retro for participating roles (update own `context.md`, read same-role peer `context.md`, discuss/escalate contradictions; durable role rules are promoted later via `Admin@` under [Process Change](process-change.md)).

- [x] Every included artifact or gate has terminal status and completion evidence.
- [x] Intent and outcome are `approved`.
- [x] Quality has recorded `proceed`.
- [x] Open Findings contains `None`.
- [x] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [x] The feature branch is squash-integrated into `development`.
- [x] Current blocker is `none`.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`, committed on `development`, and `Crew1` is verified clean (`git status --short` empty) and detached onto `development` before `development` and `Crew1` are released.

**Final outcome:** Quality `proceed` at `d89b2974`, User explicitly delegated validation (2026-12-17 00:25 CET); squash-integrated into `development` at `0d641689` (feature branch `feature/pim-mail-skill-workflow-and-custom-overlay` retained); contract statistics recorded at `.syspilot/stats/pim-mail-skill-workflow-and-custom-overlay-stat.md`.
