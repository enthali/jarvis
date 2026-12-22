# Process Change Contract: change-md-prototype-3-rules

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/process-change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Admin<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-23<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-22T23:23Z | Project Manager | Admin | User approved `Intent & Release` (`checked @ 0d88a496`) in `autonomous` mode to mirror Syspilot K48 prototype in Jarvis's `docs/Jarvis Contracts/change.md` (only file changed). Next: apply the three rules, run checks (strict Sphinx, `scripts/check_contract_needs.py` / tests reading `change.md`), perform required consultation with affected process owners (`Architect`, `Developer`, `Quality`, `Technical Writer`, `Tester`), and hand to `Quality@Crew1`. |
| 2026-12-22T23:29Z | Admin | Quality | Changed process documents `done @ f2454d5d`: three prototype rules applied to `change.md` (Look-back with the corrected `If findings remain open` opening); strict Sphinx, 33 script tests, 4 vitest files green; five consultations answered, no blocking concern, wording notes recorded. Next: Quality same-kind review (fill `### Quality Review`) and check. Outcome: handed to Quality. |
| 2026-12-22T23:31Z | Quality | Project Manager | Quality Review `proceed` @ `f2454d5d`: `Changed process documents` checked @ `f2454d5d`. Same-kind review against the 6 listed peers confirms only the two intended prototype deviations against `contract-documents.md` and no contradiction across `release.md`, `process-change.md`, `model-considerations.md`, `update.md`, or `contract-handling.instructions.md`; strict Sphinx (exit 0) and 33 `check_contract_needs` tests green on `e71d87ff`. Ready for `User Validation`. |
| 2026-12-22T23:33Z | Project Manager | — | User accepted `User Validation` (`checked @ f2454d5d`). Squash-integrated onto `development` at `60e2756a`, pushed to `origin/development`, detached `Crew1` to `development` (branch retained), and released `development` + `Crew1`. Trial active for tomorrow's Changes; decision on promoting into Syspilot `v0.14.0` tomorrow evening. |

## Intent

**User story:** As a Jarvis User and crew member running daily Change Contracts, I want Jarvis's local `docs/Jarvis Contracts/change.md` to trial the exact same three lightweight prototype rules that Syspilot is trialing in K48 — (1) a one-round `Design Review` Goal (Developer suggests up to 3 simpler alternatives or `"none"`, Architect decides), (2) a Round-3 `Look-back` bullet in Definitions (Quality commissions a fresh subagent before handing back in review round 3), and (3) keeping resolved findings marked `resolved @ <sha>` in `### Findings & Final Approval` — so tomorrow's Changes test them live and inform the User's decision tomorrow evening on promoting them into Syspilot `v0.14.0`.<br>
**Scope:** Included: `docs/Jarvis Contracts/change.md` only (mirroring Syspilot K48 prototype scope). Keep all other contracts, role cards, instructions, specs, and scripts unchanged for this trial. Exact rule wording to apply:<br>
1. **`Design Review` Goal** (after `Architecture & Specification`, one round, no obligation to invent suggestions):<br>
   `| **Design Review** | Developer | Before implementing, at most three simpler alternatives (criterion: simplicity) are recorded in \`### Design Review\`, each with what it drops, or "none"; Architect decides each. | Architect | open / n/a (reason) |`<br>
   Table under `## Records`:<br>
   `### Design Review`<br>
   `| Suggestion | Drops | Architect decision | Reason | Commit |`<br>
   (Accepted suggestions are worked into the spec by the Architect before Implementation starts. Prototype deviation noted: checked by `Architect`, not `Quality`.)<br>
2. **Round-3 `Look-back` bullet in `## Definitions`** (no new table):<br>
   `Look-back: In review round 3, before handing back, Quality shall commission a fresh subagent with the Intent, the handover log, the findings history, and the current diff, asking: What is the actual problem? Do we know the root cause? Is there a simpler way, including dropping a part or a requirement? Quality revises its findings accordingly and records the outcome as a \`Look-back:\` row in Findings.`<br>
   (Intent stays fixed unless changed by User; max-5 rounds rule in `contract-documents.md` unchanged.)<br>
   **Correction 2026-12-22T23:25Z (Project Manager, from Syspilot Project Manager and Research@Lab):** the bullet opens "If findings remain open in review round 3, before handing back, ..." instead of "In review round 3, before handing back, ..." (a clean round 3 needs no subagent); the rest is unchanged. Applied as corrected.<br>
3. **Retain resolved findings bullet in `## Definitions`** (prototype trial, no new column):<br>
   Resolved findings stay in `### Findings & Final Approval`, marked `resolved @ <sha>` in their row rather than removed (squash integration does not reliably preserve cited commits; temporary prototype deviation from `contract-documents.md`'s replace-in-place Records note).<br>
**Same-kind peer set to check (read-only):** `docs/Jarvis Contracts/contract-documents.md`, `docs/Jarvis Contracts/release.md`, `docs/Jarvis Contracts/process-change.md`, `docs/Jarvis Contracts/model-considerations.md`, `docs/Jarvis Contracts/update.md`, `.github/instructions/contract-handling.instructions.md`. Note: check whether `scripts/check_contract_needs.py` or `src/tests/` parse `change.md` templates or Goals rows.<br>
**Excluded:** editing `contract-documents.md`, role cards, instructions, `scripts/`, `src/tests/`, or Syspilot `profiles/`.<br>
**Observable outcome:** `docs/Jarvis Contracts/change.md` contains all three prototype rules cleanly integrated in Parts 1 & 2, same-kind review and owner consultation dispositions are recorded (flagging the two prototype deviations without blocking the trial), strict Sphinx build and any tests reading `change.md` pass, and the branch is ready for User Validation and integration onto `development`.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Intent, integration target, mode, and affected paths are recorded and released by User. | User | checked @ 0d88a496 |
| **Changed process documents** | Admin | Every included path, rationale, check, and required consultation disposition is recorded. | Quality | checked @ f2454d5d |
| **User Validation** | Project Manager | Quality's direct proceed and evidence are presented; User accepts the observable outcome. | User | checked @ f2454d5d |
| **Integration & Closure** | Project Manager | Integration target and actual commit are recorded; all other active Goals are checked. | — | done @ 60e2756a |

## Records

### Integration

**Target:** `enthali/jarvis` / `development` (squash-integrated, pushed; `Crew1` released at closure)<br>
**Working branch:** `feature/change-md-prototype-3-rules` (in `C:\workspace\jarvis.worktrees\Crew1`)<br>
**Integration commit:** `60e2756a` (closed; pushed to `origin/development`)

### Changed Process Documents

| Document | Change and rationale | Consultation | Check / evidence |
|---|---|---|---|
| `docs/Jarvis Contracts/change.md` | Applied the three Syspilot K48 prototype rules verbatim: (1) `Design Review` Goal row (Developer, checked by Architect) directly after `Architecture & Specification`, plus `### Design Review` Records table placed before `### Infrastructure & Tooling`; (2) `Look-back` Definitions bullet, using the corrected opening "If findings remain open in review round 3"; (3) `Retained findings` Definitions bullet. Trial of Syspilot K48 rules ahead of the User's `v0.14.0` promotion decision; two prototype deviations are flagged in the text or Intent: Architect (not Quality) checks `Design Review`, retained findings depart from `contract-documents.md` replace-in-place Records. | Architect, Developer, Quality, Technical Writer, Tester: all `no blocking concern`, no responsibility transferred. Wording notes, not applied because the rule text is mandated verbatim and `contract-documents.md` is excluded: (a) `Design Review` handover order vs `Infrastructure Impact` and extra Architect-Developer hops, `n/a` criteria, whether "none" is one table row or `n/a` (Architect, Developer, Tester, Technical Writer); (b) Architect updates the spec before Implementation and escalates to the User if `Intent` changes (Architect, Developer); (c) `Look-back` "findings" = open `blocker`/`major` or any, and "review round 3" = Quality's rounds or Contract-wide (Quality, Technical Writer); "fresh subagent" tool-specific (Quality); (d) `resolved @ <sha>` goes in the `Finding or approval` cell, and is it the fix or the Contract commit (Quality, Tester, Technical Writer); (e) record the deviation in `contract-documents.md` or expire it with a named owner (Technical Writer). Handover `Next:` lines should name `Design Review` (Technical Writer). | `git diff --stat`: `docs/Jarvis Contracts/change.md` only, 16 insertions. Overlap with `contract-documents.md` (replace-in-place Records note, Findings table shape) recorded as the intended trial deviation; no other peer (`release.md`, `process-change.md`, `model-considerations.md`, `update.md`, `contract-handling.instructions.md`) states the Goal list or findings handling of `change.md`. Records commit: `f2454d5d` |

### Quality Review

| Affected document / kind | Same-kind peer set | Evidence | Finding | Limits |
|---|---|---|---|---|
| `docs/Jarvis Contracts/change.md` (Contract template) | `docs/Jarvis Contracts/contract-documents.md`, `docs/Jarvis Contracts/release.md`, `docs/Jarvis Contracts/process-change.md`, `docs/Jarvis Contracts/model-considerations.md`, `docs/Jarvis Contracts/update.md`, `.github/instructions/contract-handling.instructions.md` | `git diff 0d88a496..e71d87ff -- "docs/Jarvis Contracts/change.md"` (16 insertions matching Intent verbatim, including `Look-back` correction); `python -m sphinx -b html docs docs/_build/html -W --keep-going -q` (exit 0); `python -m unittest discover -s scripts -p "test_check_contract_needs*.py"` (33 tests OK); all 5 owner consultations (`no blocking concern`). | No blocking findings; the two intentional prototype deviations vs `contract-documents.md` (`Architect` checks `Design Review`; `Retained findings` vs replace-in-place Records) are flagged in text and Intent. Non-blocking wording/clarity notes recorded for `v0.14.0` promotion. | Clean result covers the 6 listed peers only; unlisted documents outside this set are unexamined. |

### Supporting Checks

| Scope | Command / result |
|---|---|
| Strict Sphinx (after the `Look-back` correction) | `python -m sphinx -b html docs <tmp> -W --keep-going -q`: exit 0. |
| Needs gate scripts | `python -m unittest discover -s scripts -p "test_check_contract_needs*.py"`: 33 tests OK; `check_contract_needs.py` reads only the `User Validation` Goal row, `### Impact` and `### Verification`, so the new row and table do not affect it. |
| Tests touching Contract templates | `grep` of `src/tests/` and `scripts/`: only `legacy-change-generator-retired.test.ts` (file existence) reads `change.md`; vitest `docs-workflow`, `legacy-change-generator-retired`, `release-channel`, `release-notes-publication-system`: 4 files, 76 tests passed. |

### Findings & Final Approval

| Round | Severity | Goal / artifact | Owner | Finding or final approval | Commit |
|---|---|---|---|---|---|
| 1 | — | Changed process documents | Admin | `proceed` — Same-kind review against the 6 listed peers, strict Sphinx (exit 0), 33 `check_contract_needs` tests, and all 5 owner consultations verified; `Changed process documents` checked @ `f2454d5d`. Two intentional prototype deviations vs `contract-documents.md` flagged without blocking the trial. Ready for `User Validation`. | f2454d5d |
