# Process Change Contract: crew-based-release

**Status:** closed<br>
**Process owner:** Admin<br>
**Current responsibility:** Project Manager@<br>
**Assigned crew:** Crew1<br>
**Current blocker:** none<br>
**Created:** 2026-12-05<br>
**Operation Mode:** autonomous - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered. User-owned gates remain User-owned.

## Handover log

Format owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The handover goes to the next actor that follows from the logical flow of the Contract. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|--|--|--|--|--|
| 2026-12-05 | 07:35 | Project Manager@ | Admin@Crew1 | User approved Intent and Outcome and Contract release (07:35 CET, mode autonomous). `Crew1` is granted and `feature/process-change-crew-based-release` is registered. Proceed with retiring the `Release` actor, updating `release.md`, role cards, `semaphore.instructions.md`, `contract-handling.instructions.md` (contract-scoped memory lazy-loading), and migrating `Release/context.md` to `Admin@Crew1`/`Crew2` `memory/contract-release.md`. |
| 2026-12-05 | 07:52 | Admin@Crew1 | Project Manager@ | Drafted process document updates (`663357bb`), migrated `Admin@Crew1/memory/contract-release.md` (`actor-context` `97f18e1`), and received all five `CONSULTRESPOND` replies (`Project Manager@`, `Admin@`, `Release@`, `Quality@Crew1`, `Technical Writer@Crew1`); tests in `src/tests/` are untouched. Handing back per User decision so `Project Manager@` can widen `Intent And Outcome` and `Artifacts, Ownership And Process Gates` to cover the three `release.md` system tests (`Developer` + `Tester` rows with User applicability exception) before returning responsibility to `Admin@Crew1` to fold in consultation refinements. |
| 2026-12-05 | 07:54 | Project Manager@ | Admin@Crew1 | Widened Scope and the artifact table: the three tests that read `release.md` are updated inside this Process Change (User exception, approved 07:46 CET), new rows `Tests reading release.md` (Developer) and `Requirement-level check of those tests` (Tester). Intent stays `approved`. Next: finish the documents with the consultation refinements, then hand to `Developer@Crew1` for the tests, then `Tester@Crew1`, then `Quality@Crew1`. |
| 2026-12-05 | 08:07 | Admin@Crew1 | Developer@Crew1 | Completed all `Changed process documents` (`b0c7e646`) with consultation refinements folded in from `Project Manager@`, `Admin@`, `Release@`, `Quality@Crew1`, and `Technical Writer@Crew1`; migrated `memory/contract-release.md` in `Admin@Crew1` (`6a88f5b`) and `Admin@Crew2` + retired `actor-context/jarvis/Release` (`8ff0a8a`); strict Sphinx build passes (`exit 0`, 0 warnings). Handing over for `Tests reading release.md` (`src/tests/release-channel.test.ts:103` currently fails on `\| Publication \| Release \|`; `release-notes-publication-system.test.ts` and `docs-workflow.test.ts` pass). |
| 2026-12-05 | 08:10 | Developer@Crew1 | Tester@Crew1 | Updated the three `release.md`-reading tests for `Admin` ownership and crew-based approval/publication semantics; `npm test -- src/tests/release-channel.test.ts src/tests/release-notes-publication-system.test.ts src/tests/docs-workflow.test.ts` passes all 3 files and 74 tests. The exact before/after assertions and command are recorded below; `Requirement-level check of those tests` remains open. |
| 2026-12-05 | 08:11 | Tester@Crew1 | Quality@Crew1 | Reviewed the updated assertions against `REQ_REL_CHANNEL` AC-7, `REQ_REL_RELEASEACTION` AC-8 and `REQ_REL_DOCSWORKFLOW` AC-9; no assertion was weakened, and the focused command passes all 3 files and 74 tests on `564c45cd`. Requirement-level check is complete; no finding remains. |
| 2026-12-05 | 08:13 | Quality@Crew1 | Admin@Crew1 | All 74 focused tests and strict Sphinx passed at `bf105989`; judgment blocked on initialization lock ordering and overlapping Release ordering. User validation remains pending. |
| 2026-12-05 | 08:16 | Admin@Crew1 | Quality@Crew1 | Resolved both Open Findings across `release.md`, `semaphore.instructions.md`, and `Project Manager.md`: (1) Release initialization acquires `GRANTED <CrewN>` strictly before `GRANTED development`, snaps `Change Inventory` + commits the proposed Contract on `release/v{version}`, and immediately releases `development` before awaiting `Release start`; (2) at most one `release/*` branch may be registered from initialization through closure (serializing Releases while leaving other crews free for Changes), `Publication` step 2 verifies strict version monotonicity on `main` + `v*` tags, and `Closure` merges the Contract's exact recorded `<main commit>` into `development`. Strict Sphinx (`exit 0`) and all 3 test files (74 tests) pass. |
| 2026-12-05 | 08:33 | Quality@Crew1 | Project Manager@ | Verified both fixes; Quality judgment is `proceed` and the User accepted the crew-based Release process. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved intent and Contract release (2026-12-05 07:35 CET). Scope widened with the three test updates and the applicability exception; User approved the widened scope (2026-12-05 07:46 CET).

**Goal and value:** A Release is a Contract run by a crew, not by a separate actor. The separate `Release` actor lives at root while `Technical Writer`, `Quality` and the developers live in crew worktrees; it would write artifacts across worktrees, which does not hold. Running a Release in one crew worktree on a `release/v{version}` branch keeps every release participant in one worktree and uses the same dispatch, grant, validation and closure mechanics as every other Contract. Contract-specific knowledge, which differs for Change, Process Change and Release, is read exactly when a Contract of that kind is acknowledged.

**Scope:** Decided with the User on 2026-12-05 06:10-07:21 CET (the order of the items follows the dependency of the documents):
- **Release actor retired:** The `Release` actor is dissolved. Its role card `docs/Jarvis Actors/Release.md` is removed and `docs/Jarvis Actors/index.md` and the other role cards no longer name it. `Admin@CrewN` takes the release duties and runs the Release Contract; the actor folder `actor-context/jarvis/Release` is retired by Admin.
- **Release runs in a crew:** `docs/Jarvis Contracts/release.md` is changed so that the Release Contract is dispatched like a Change: the Project Manager requests a crew, the release branch `release/v{version}` is created inside `CrewN` from `development`, and `Admin@CrewN`, `Technical Writer@CrewN` and `Quality@CrewN` work on it in `CrewN`. `Quality@CrewN` records the User's decisions for the User-owned gates (`Release start` stays with the User; `Public content approval` is requested through `Quality@CrewN`'s `ask_user` with the exact public content). Publication (squash to `main`, comparison with `P`, tag, push) runs from `CrewN`, which can check out `main` because `@` stays on `development`. The Project Manager holds `development` for the back-merge and for the closure commit, as for any Contract.
- **Release knowledge preserved:** `Release/context.md` (OIDC, version markers, archival, Marketplace propagation, public content approval, `origin/main` fast-forward, `-X theirs` for the back-merge) moves to `Admin@Crew1/memory/contract-release.md` and is seeded into `Admin@Crew2`, linked once from each `context.md`.
- **Contract-scoped memory rule:** `.github/instructions/contract-handling.instructions.md` states that knowledge valid for one Contract kind lives in its own memory node (`memory/contract-<kind>.md`, kinds `change`, `process-change`, `release`), linked once from `context.md`, and that an actor reads the node of the kind of the Contract it acknowledges together with `context.md` and its role card. This stays in the Syspilot layer; `jarvis-actor.memory.instructions.md` is unchanged.
- **Semaphore:** `semaphore.instructions.md` and `release.md` name the crew and `development` grants of a Release (the Project Manager holds `development` for initialization, back-merge and closure; the crew grant covers the release branch).

Out of scope: product source code, product specifications/Needs, packaging and CI workflows (`release.yml` is unchanged), and user-facing documentation. One exception to the applicability rule for this instance (User decision, 2026-12-05 07:46 CET): the three tests that read the literal text of `release.md` are updated within this Process Change, because moving the Publication owner from `Release` to `Admin` breaks them: `src/tests/release-channel.test.ts` (row `| Publication | Release |`, header `Channel`), `src/tests/release-notes-publication-system.test.ts` (Public content approval row, extract command, draft-failure sentence) and `src/tests/docs-workflow.test.ts` (step 4 and the `docs.yml` rows). The updates keep what each test verifies and change only what the retired owner changed; the Contract text, not the test intent, drives them.

**Observable outcome:** `docs/Jarvis Contracts/release.md` describes a Release run by `Admin@CrewN` on `release/v{version}`; no role card, registry entry or instruction names the `Release` actor as an executor; `docs/Jarvis Actors/Release.md` is gone; the Release knowledge exists as `memory/contract-release.md` under `Admin@Crew1` and `Admin@Crew2`; `contract-handling.instructions.md` carries the contract-scoped memory rule; the three tests that read `release.md` pass against the new text; the strict documentation build passes.

## Artifacts, Ownership And Process Gates

**Ownership:** This table states each included artifact or gate owner once; section headings name no artifact owner.<br>
**Scope change:** If intent widens after a row is terminal, return intent to `draft` for renewed approval; each affected owner reopens its row or records why its evidence remains applicable.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, scope, and observable outcome approved | approved |
| Contract release | yes | User | Explicit authorization to start artifact work | approved (2026-12-05 07:35 CET) |
| Version control | yes | Project Manager | Local branch `feature/process-change-crew-based-release` squash-integrated into `development` at closure and commit recorded | integrated |
| Changed process documents | yes | Admin | Included documents, rationale, applicable checks, and affected process-owner and described-actor consultations are linked | complete |
| Tests reading `release.md` | yes (User exception, 2026-12-05 07:46 CET) | Developer | `release-channel.test.ts`, `release-notes-publication-system.test.ts` and `docs-workflow.test.ts` pass against the new `release.md` in `Crew1` (3 files, 74 tests); changed assertions are listed below | complete |
| Requirement-level check of those tests | yes (User exception) | Tester | `564c45cd` assertions reviewed against `REQ_REL_CHANNEL` AC-7, `REQ_REL_RELEASEACTION` AC-8 and `REQ_REL_DOCSWORKFLOW` AC-9; no weakening; focused command passes 3 files / 74 tests | complete |
| Quality review | yes | Quality | Both process findings resolved at `b00936c5`; 74 focused tests and strict Sphinx passed | proceed |
| User validation | yes | User | User selected `Accept crew-based Release process` in Quality's validation prompt | accepted |
| Closure | yes | Project Manager | Closure checklist satisfied | complete |

## Version Control

**Status:** integrated<br>
**Integration target:** `development`<br>
**Working branch:** `feature/process-change-crew-based-release`<br>
**Integration evidence:** squash `4f7b2947` on `development`

## Changed Process Documents

**Status:** complete

Changed tests (User exception): see the rows `Tests reading release.md` and `Requirement-level check of those tests` in the artifact table; Developer records each changed assertion here with its before and after.

| Test file | Changed assertion | Command and result |
|---|---|---|
| `src/tests/release-channel.test.ts` | Before: the `Publication` row required owner `Release`; after: it requires owner `Admin` while retaining the release/pre-release tag and Marketplace channel checks. | `npm test -- src/tests/release-channel.test.ts src/tests/release-notes-publication-system.test.ts src/tests/docs-workflow.test.ts` → 3 files and 74 tests passed |
| `src/tests/release-notes-publication-system.test.ts` | Before: the `Public content approval` row checked User ownership and timing, the extraction command was only executed, and the draft-failure case referred to the `Release` actor; after: the checks also require body-from-`P` and `Quality@CrewN`/`ask_user` wording, require the documented command to identify output from `P`, and bind draft failure to the `Admin` Publication row while retaining the no-publication check. | same command → 3 files and 74 tests passed |
| `src/tests/docs-workflow.test.ts` | Before: the test checked that the `Publication` gate, step 4 and evidence table named `docs.yml`; after: it additionally requires the gate's owner to be `Admin`, retaining every `docs.yml` workflow check. | same command → 3 files and 74 tests passed |

| Document | Change and rationale | Consultations | Check and evidence |
|---|---|---|---|
| `docs/Jarvis Actors/Release.md` (removed), `docs/Jarvis Actors/index.md`, `docs/Jarvis Actors/Admin.md`, `docs/Jarvis Actors/Project Manager.md`, `docs/Jarvis Actors/Quality.md` | Retire the root `Release` actor, assign release delivery and `docs/releasenotes.md` to `Admin@CrewN` on `release/v{version}`, make `Admin@` and `Quality` mandatory consultees on release workflow changes, extend `Quality@CrewN` to record `Public content approval` from `P` (`ask_user` + editor presentation), extend `Project Manager@` to dispatch `release/v{version}` (acquiring `<CrewN>` before `development` and releasing `development` before `Release start`) and back-merge the exact recorded `<main commit>` / close on `development`, and extend two-stage crew Retro to `Process Change` and `Release` (`memory/contract-<kind>.md` sync). | `Project Manager@` (agreed; items B, E, F folded in), `Admin@` (agreed; peer role cards + `Admin@Crew2` seeding & `Release` retirement completed in `actor-context` `8ff0a8a`), `Quality@Crew1` (agreed; conditions 1–3 and 08:13 review findings folded in), `Technical Writer@Crew1` (confirmed `Technical Writer.md` needs no edit; `model-considerations.md` out of scope until monthly refresh), `Release@` (agreed; owner replacements and memory migration items folded in). | `python -m sphinx -b html docs docs/_build/html -W --keep-going -E` → exit 0 (0 warnings) |
| `docs/Jarvis Contracts/release.md`, `docs/Jarvis Contracts/index.md`, `docs/Jarvis Contracts/change.md`, `docs/Jarvis Contracts/process-change.md`, `docs/Jarvis Contracts/contract-documents.md` | Move Release execution onto `release/v{version}` in `CrewN` under `Admin` process ownership (`Closure` owned by `Project Manager`), acquire `GRANTED <CrewN>` before `GRANTED development` and release `development` before awaiting `Release start`, permit at most one active `release/*` branch from initialization through closure while leaving other crews free for Changes, scope `Change Inventory` to the branching `development` commit, separate optional `Preflight` check 3 from mandatory `Release Verification` on `P`, require exact tag + extracted body from `P` for `Public content approval` (`pending` / `approved` / `changes requested`), serialize `Publication` via `GRANTED main` with strict version monotonicity check across `main` and `v*` tags and return `CrewN` to `release/v{version}` to commit post-publication evidence, merge the Contract's exact recorded `<main commit>` into `development` at `Closure` while importing `docs/releases/v{version}.md` from `release/v{version}`, and align `memory/contract-<kind>.md` refresh-on-ACK across Contracts. | `Project Manager@` (agreed; items A–F folded in; scope widened with User exception at `ffb8ae6c`), `Admin@` (agreed; `P` / `release/v{version}` / initialization `development` grant / back-merge & `contract_stats.py` invariants folded in), `Quality@Crew1` (agreed; check 3 vs `Release Verification`, exact `P` content approval, `main` serialization, initialization lock ordering, and single-active-Release / `<main commit>` back-merge rules folded in), `Technical Writer@Crew1` (agreed; `Preflight` & finding-invalidation wording on `release/v{version}` folded in), `Release@` (agreed; items 1–6 folded in). | `python -m sphinx -b html docs docs/_build/html -W --keep-going -E` → exit 0 (0 warnings); `npx vitest run src/tests/release-channel.test.ts src/tests/release-notes-publication-system.test.ts src/tests/docs-workflow.test.ts` → 3 files, 74 tests passed |
| `.github/instructions/contract-handling.instructions.md`, `.github/instructions/semaphore.instructions.md` | Add contract-scoped memory rule (`memory/contract-<kind>.md` for `change`, `process-change`, `release`, linked once from `context.md` when applicable and read on ACK when present in the actor's memory graph) and update semaphore rules (`REGISTER`/`UNREGISTER` for `feature/*` and at most one concurrent `release/v{version}`, `Project Manager@`-only `development` grants acquired strictly after `GRANTED <CrewN>` and released before `Release start` and held again for `<main commit>` back-merge/closure, `Admin@CrewN` `main` grant for Release `Publication`, `Release@` retired). | `Project Manager@` (agreed), `Admin@` (agreed; live `.syspilot/resources.md` + `multi-crew-runbook.md` updated and `Admin@Crew2/memory/contract-release.md` seeded + `actor-context/jarvis/Release/` retired at `8ff0a8a`), `Quality@Crew1` (agreed; `main` serialization and lock-ordering / single-active-`release/*` rules folded in), `Technical Writer@Crew1` (agreed), `Release@` (agreed). | `git check-ignore -v` confirms `.gitignore` exceptions (`!.github/instructions/{contract-handling,semaphore}.instructions.md`); `Admin@Crew1` (`00c1079`) and `Admin@Crew2` + `Release` retirement (`8ff0a8a`) verified in `C:\workspace\actor-context` |

## Requirement-Level Test Review

**Status:** complete<br>
**Reviewed commit:** `564c45cd`<br>
**Result:** no weakening; `npm test -- src/tests/release-channel.test.ts src/tests/release-notes-publication-system.test.ts src/tests/docs-workflow.test.ts` passes 3 files and 74 tests.

| Requirement | Preserved coverage | Assessment |
|---|---|---|
| `REQ_REL_CHANNEL` AC-7 | `release-channel.test.ts` still checks the Contract channel header, release/pre-release tag spellings, pre-release heading marker, and GitHub/Marketplace channel checks; only the Publication owner changed from `Release` to `Admin`. | No weakening |
| `REQ_REL_RELEASEACTION` AC-8 | `release-notes-publication-system.test.ts` still requires User approval of the exact title and body before the tag, executes the documented extraction for both channels, and requires draft mismatch to leave no publication; it now also requires the exact body from `P`, `Quality@CrewN`/`ask_user`, and `Admin` publication ownership. | Strengthened |
| `REQ_REL_DOCSWORKFLOW` AC-9 | `docs-workflow.test.ts` still requires the Publication gate, step 4 and evidence table to watch `docs.yml`, plus the build/deploy failure handling; it now additionally requires `Admin` gate ownership. | Strengthened |

## Quality Review

**Status:** proceed<br>
**Current judgment:** proceed

### Applied Review Methods

| Method | Affected document and kind | Selected peer set | Evidence | Findings | Limits |
|---|---|---|---|---|---|
| Manual same-kind comparison and trace | `docs/Jarvis Contracts/release.md`; Release process | `.github/instructions/semaphore.instructions.md`, `docs/Jarvis Actors/Quality.md`, `docs/Jarvis Actors/Project Manager.md`, and `docs/requirements/req_rel.rst` (`REQ_REL_CHANNEL`) | At `b00936c5`, walked through occupied crews, delayed Release start, and a second Release request: crew grant comes first, `development` is released before the User gate, only one `release/*` registration survives through closure, version is rechecked under `main`, and back-merge uses the recorded published SHA. Exact-content approval still follows independent verification. | Both process findings resolved. | Reviewer-enumerated peers, not script-discovered; unlisted peers unexamined; reading-based judgment may differ between readers; clean results cover listed peers only. No real Release or lock mutation performed. |
| Automated Needs evidence | `REQ_REL_CHANNEL`, `REQ_REL_RELEASEACTION`, `REQ_REL_DOCSWORKFLOW` (unchanged; cited by updated tests) | MECE same-document, 28 peers per requirement; Trace both directions, depth 1, neighborhoods of 7, 7 and 3 including roots | `analyze_mece.py <ID> --scope same-document` and `analyze_trace.py <ID> --direction both --depth 1` using `bf105989` Sphinx export | No structural findings from either CLI; the ordering finding comes from a process walkthrough against the version requirement. | Structural checks only; not a semantic review of every unchanged Need in the generated sets. |
| Automated supporting checks | Three scoped test files; Sphinx docs; feature diff | Not applicable: command scope | `npm test -- src\tests\release-channel.test.ts src\tests\release-notes-publication-system.test.ts src\tests\docs-workflow.test.ts`; `.\docs\build.ps1`; `git diff --check development...b00936c5`; all exit 0 at `b00936c5` | 3 files, 74 tests passed; strict Sphinx passed; diff clean. | Does not exercise release orchestration or a shared resource. No package or product source changes. |

### Open Findings

| Artifact | Current issue | Required outcome |
|---|---|---|
| None | - | - |

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After Quality's `proceed` (`Open Findings` is `None`), `Quality@CrewN` presents the observable outcome directly to the User (`ask_user`), and in that same step opens the Contract in the User's editor. The User reviews the outcome and communicates the decision directly to `Quality@CrewN`, who records it here; a review judgment or forwarded claim from another actor does not replace this decision. Once `accepted`, `Quality@CrewN` hands responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@CrewN` transfers responsibility to the artifact owner who can produce the required outcome.

**Decision and evidence:** On 2026-12-05, the User selected `Accept crew-based Release process` directly in Quality's VS Code prompt after being presented the Admin, Quality, and Project Manager handoffs and the one-Release-at-a-time rule. No additional observation was supplied. This accepts the process only; it does not approve public content or a particular Release.

## Closure

**Status:** complete

`Project Manager@` acquires `development` (`REQUEST development FOR process-change-crew-based-release` from `Admin@`), integrates `feature/process-change-crew-based-release`, runs `syspilot.contract-statistics`, completes the checklist below, sets header Status `closed` and Closure Status `complete`, and commits that closed Contract state on `development` while still holding `GRANTED development`. Only after the closure commit exists on `development` does `Project Manager@` send `RELEASE development`, `RELEASE Crew1`, and `UNREGISTER feature/process-change-crew-based-release` to `Admin@`.

- [x] Intent is approved and Contract release is approved.
- [x] Every included changed document has completion evidence.
- [x] Affected process-owner and described-actor consultations are recorded and addressed.
- [x] Quality recorded the peer sets, reading evidence, findings, and all four limits.
- [x] Quality's current judgment is `proceed` and Open Findings contains `None`.
- [x] The User accepted the observable outcome, or explicit User delegation is recorded in the artifact row.
- [x] Every included row is terminal and the current blocker is `none`.
- [x] The integration commit on `development` is recorded.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed` and the final Contract state and owned artifacts are committed together on `development` before `RELEASE development`, `RELEASE Crew1`, and `UNREGISTER feature/process-change-crew-based-release` are sent.

**Final outcome:** The separate `Release` actor is retired. A Release is a Contract run by `Admin@CrewN` on `release/v{version}` in one crew worktree, dispatched, validated and closed like every other Contract, with `Quality@CrewN` recording the User's decisions and `Project Manager@` holding `development` for back-merge and closure; `Release/context.md` lives on as `memory/contract-release.md` under `Admin@Crew1`/`Admin@Crew2`; `contract-handling.instructions.md` carries the contract-scoped memory rule; the three tests that read `release.md` follow the new text. User accepted the process on 2026-12-05; this is not a publication and not a Public content approval. Squash `4f7b2947` on `development`; branch retained; unreleased.
