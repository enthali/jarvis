# Change Contract: pim-smime-unlocked-mail

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-12-18<br>
**Assigned crew:** Crew2<br>
**Branch:** feature/pim-smime-unlocked-mail<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-19 20:41 | Project Manager | Architect | User pre-approved Intent & Release (autonomous) at 2026-12-18 19:36; handing over for Architecture & Specification (K138: read manually unlocked S/MIME mail + evaluate explicit opt-in unlock/PIN trigger on reveal while keeping list/get dialog-free). |
| 2026-12-19 20:55 | Architect | Project Manager | Specified unlocked-mail reads (window-shown probe) and `reveal` `unlock` opt-in at 466c8e4d; per your note, back to you to set unattended before Admin. |
| 2026-12-19 20:46 | Project Manager | Admin | Switched Operation Mode to `unattended` per User decision at 2026-12-19 20:44 (User authorized sequential merge onto `development` after Quality `proceed` with `USER REVIEW REQUIRED` and combined User Validation after K132 before any Release); handing over for Infrastructure Impact. |
| 2026-12-19 21:10 | Admin | Developer | No infrastructure change needed (CI, config, scripts, packaging unchanged; lint, 14 suites, strict docs build and `vsce package` pass). Implement in `packages/pim-outlook-com` and `packages/pim` (add `unlock` to the `jarvis_pim` schema); edit the skill at `packages/pim/skills/jarvis-pim-mail/SKILL.md`, not `.github/skills/`; `hw-outlook-com` only for the live probe check. |
| 2026-12-19 21:05 | Developer | Technical Writer | Implemented probe, `Summary` wrapper, `Locate` modes and `reveal` `unlock` (358d619e); 14 Needs set to `implemented`; live check done (see Verification, limits recorded). Please update `docs/user guides/pim.md` and the guide lines on protected mail. |
| 2026-12-19 21:03 | Technical Writer | Tester | Updated `docs/user guides/pim.md` and `packages/pim/README.md` for unlocked S/MIME reads (window-shown rule) and `reveal` `unlock: true` opt-in (`DOC_PIM` already includes all modified `REQ_*` IDs); strict Sphinx build and `extension-readiness-disclosure.test.ts` pass. Handing over for Acceptance Testing. |
| 2026-12-19 21:30 | Tester | Quality | 39 requirement tests on real PowerShell/fake COM (0 defects; 9 facet mutations caught, 1 uncaught: probe reading Body of a window item), journey `AC_PIM_SMIMEUNLOCK_JOURNEY`, full gate green (1843 passed). Not run live: needs a mail certificate on `hw-outlook-com`; residual: S/MIME mail without EntryID (only an `s:` ref) cannot be revealed even with `unlock`. |
| 2026-12-19 21:15 | Quality | Architect | Round 1 blocked on F1 (Major, Tester: `check_contract_needs.py` exits 1 on unrun `AC_PIM_SMIMEUNLOCK_JOURNEY` named in `### Verification`, AC-5) and F2 (Minor, Architect: duplicate `AC-15` in `REQ_PIM_MAILTOOL`). `Infrastructure Impact`, `Implementation`, `User Documentation` checked @ 20d847d6; `Architecture & Specification` and `Acceptance Testing` reopened. Routing Architect (F2) -> Tester (F1 + test label) -> Quality. |
| 2026-12-19 21:30 | Architect | Tester | F2 fixed: the `unlock` criterion of `REQ_PIM_MAILTOOL` is now AC-18 (unique); the Tester still owns F1 and the `AC-15` label in the test. Handing to you for F1 and the test label, then to Quality. |
| 2026-12-19 21:45 | Tester | Quality | F1 fixed: `AC_PIM_SMIMEUNLOCK_JOURNEY` no longer named in `### Verification` (the AC stays `approved`, unrun); test label and Verifies line now REQ_PIM_MAILTOOL AC-18. |
| 2026-12-19 21:16 | Quality | Project Manager | Round 2 `proceed` (`c200a05c`): F1 and F2 verified resolved, all 5 technical Goals checked, `check_contract_needs.py` exits 0. `unattended` mode: `USER REVIEW REQUIRED` — `User Validation` left `open` per User's 2026-12-19 20:44 authorization for sequential merge and combined validation after K132. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew2 | Project Manager | released |
| `development` | Project Manager | released |
| `hw-outlook-com` | Quality / Tester (only during live Outlook COM verification) | released |

## Intent

**User story:** As a user reading certificate-protected (S/MIME) mail via `jarvis_pim_mail`, I want `get` and `reveal` to read the plain-text body once I have manually unlocked the mail in Outlook (instead of staying stuck on `needsUserInteraction`), and I want an evaluated, explicit opt-in way for `reveal` to trigger Outlook's unlock/PIN prompt when requested while keeping background `list` and `get` calls strictly dialog-free (K138).<br>
**Scope:** Included (K138): `packages/pim-outlook-com` (fix S/MIME detection so an already-unlocked S/MIME item in Outlook returns its readable body instead of `needsUserInteraction`; evaluate and specify/implement an explicit opt-in unlock/PIN trigger on `reveal` while guaranteeing `list` and `get` never block on a modal dialog); `packages/pim` & `.github/skills/jarvis-pim-mail/SKILL.md` if any explicit opt-in parameter or guidance changes; matching specifications (`docs/`) and unit/adversarial tests. Excluded: silent PIN caching/bypass, handle refactoring (K140), attachment inline classification (K139), and forward drafts (K132).<br>
**Observable outcome:** After manually unlocking an S/MIME mail in Outlook, `jarvis_pim_mail` `get`/`reveal` returns its plain-text body rather than `needsUserInteraction`; background `list`/`get` remain strictly dialog-free; explicit unlock behavior (if feasible in Outlook COM) is specified, implemented, and documented; strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `scripts/check_contract_needs.py`, VSIX builds, and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 699112e8 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ aadf9e7e |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 20d847d6 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 20d847d6 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ 20d847d6 |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ c200a05c |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | open |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 08cf2b87 (USER REVIEW REQUIRED) |

## Records

### Impact

Impact query: `get_need_links.py REQ_OLK_MAILREAD`, `SPEC_OLK_MAILREAD` and `REQ_PIM_MAILWRITE`; both directions; depth 2 (`--flat`).

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_OLK_MAILREAD`, `SPEC_OLK_MAILREAD` | modified (`approved`) | S/MIME rule: a mail shown in an Outlook window counts as unlocked and is read like any other; unlock probe specified. | 466c8e4d |
| `REQ_OLK_MAILDISCOVER`, `SPEC_OLK_MAILDISCOVER` | modified (`approved`) | `search`/`thread` follow the same locked/unlocked rule. | 466c8e4d |
| `REQ_OLK_MAILWRITE`, `SPEC_OLK_MAILWRITE` | modified (`approved`) | `reveal` is the one exception to the S/MIME refusal: `unlock: true` lets Outlook ask for the PIN. | 466c8e4d |
| `REQ_PIM_MAILWRITE`, `SPEC_PIM_MAILWRITE`, `SPEC_PIM_IMAILPROVIDER` | modified (`approved`) | `reveal(ref, params)` with `unlock`; PIN never passes Jarvis. | 466c8e4d |
| `REQ_PIM_MAILTOOL`, `SPEC_PIM_MAILTOOL` | modified (`approved`) | `unlock` boolean on `reveal` only (REQ AC-18); `get` AC-5 follows the unlocked rule. | 466c8e4d |
| `REQ_PIM_MAILDISCOVER`, `SPEC_PIM_MAILDISCOVER` | modified (`approved`) | Unlocked mail listed normally. | 466c8e4d |
| `REQ_PIM_MAILSKILL`, `SPEC_PIM_MAILSKILL` | modified (`approved`) | Skill explains how the User unlocks and when `unlock` is used. | 466c8e4d |
| `REQ_OLK_MAILATTACHMENT`, `REQ_PIM_MAILATTACHMENT`, `AC_PIM_MAILREAD_JOURNEY`, `AC_PIM_MAILWRITE_JOURNEY`, `DOC_PIM`, other reported IDs | unchanged | Attachments of protected mail stay refused (out of scope); ACs and the other IDs are neighbours without S/MIME text. `DOC_PIM` is for the Technical Writer. | 466c8e4d |
| `packages/pim-outlook-com`, `packages/pim` (`MailFacet`, `MailTool`, tool schema), `.github/skills/jarvis-pim-mail/SKILL.md`, `docs/user guides/pim.md` | outside the script's reach; needs Developer / Technical Writer | Implement probe and `unlock`; skill and guide lines that say Jarvis never opens a protected mail. | 466c8e4d |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| Explicit unlock is a `reveal` parameter `unlock` (default `false`); no other action can trigger the PIN dialog. | The dialog is a User-facing prompt, and `reveal` already shows mail to the User; list, get, search and thread stay dialog-free. Silent PIN caching is excluded. | 466c8e4d |
| Reading an unlocked S/MIME mail needs no setting or parameter: unlocked means an Outlook window shows it. | Outlook decrypts only for a User who opened it; reads then need no dialog. Residual: closing the window locks it again for Jarvis. | 466c8e4d |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| Unlock probe: collect `CurrentItem.EntryID` of `Application.Inspectors` once per call; match against the S/MIME item before reading it. | Dialog-free signal that never opens, displays or decrypts the candidate. Open for live check on `hw-outlook-com`: `Body` of a window-shown item raises no dialog, signed-only mail, reading-pane selection as a further signal. The Developer reports any difference and I amend. | 466c8e4d |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| CI (`.github/workflows`), `.gitignore`, `scripts`, `.vscode`, `test-environments`, `docs/conf.py`, `docs/requirements.txt`, ontology | none | `git diff 5d76af5e HEAD --stat -- .github .gitignore scripts test-environments .vscode packages docs/conf.py docs/requirements.txt` and `-- "docs/Jarvis Ontology"` are empty; the Change so far edits only 4 `docs/` rst files and this Contract. Strict Sphinx build `-W --keep-going -E` exits 0. | 71628e02 |
| Packaging `packages/pim`, `packages/pim-outlook-com` | none | Implementation adds a probe and an `unlock` parameter to existing files; no new package, bundle entry, setting or command. `vsce package --no-dependencies` passes for `pim` (59 files) and `pim-outlook-com` (22 files) at the current state; the Developer's change is source in existing bundled packages (`build.js` entries unchanged). Repeat only if a file is added. | 71628e02 |
| Skill file location | assessment for Developer / Technical Writer | The tracked source of the pim skill is `packages/pim/skills/jarvis-pim-mail/SKILL.md` (kept by `!packages/*/skills/**`, shipped by `vsce`), not `.github/skills/`; the Impact record names `.github/skills/jarvis-pim-mail/SKILL.md`, which is the git-ignored provisioned copy. Edit the `packages/pim/skills` file. | 71628e02 |
| Tool schema (`unlock` on `reveal`) in `packages/pim/package.json` | none (tool-schema-only) | A schema edit needs no CI or config change (the `jarvis_pim` input schema in `packages/pim/package.json` has no `unlock` property yet; the Developer adds it); `manifest-invariant` passes at the current state. | 71628e02 |
| Baseline tests and lint | pass | `npm run lint` exit 0 (0 warnings); `compile:packages` exit 0; 14 suites pass (326 tests): `manifest-invariant`, `ahp-interface-surface`, `pim-mail-{api,read-requirements,write-requirements,skill-requirements,discovery,discovery-requirements,attachment-requirements}`, `pim-provider-api`, `pim-outlook-handles`, `outlook-com-worker`, `outlook-com-worker-requirements`, `outlook-com-display-name-requirements`. | 71628e02 |
| `scripts/check_contract_needs.py` | expected findings, not infrastructure | `--base 5d76af5e~1` lists 10 Needs `approved` and "not implemented or verified" (REQ AC-3); that is the state before Implementation, to be cleared by the Developer and Quality at their goals. | 71628e02 |
| Live Outlook verification (`hw-outlook-com`) | resource note | The DDR leaves the window-shown probe open for a live check; the Developer or Tester acquires `hw-outlook-com` with `jarvis_acquireResource` only for that run and releases it before handoff. | 71628e02 |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Developer | `npm run compile:packages`; `npm run lint`; `npx vitest run src/tests/pim- outlook-com manifest-invariant purge-deprecated --testTimeout=30000`; `docs\build.ps1 -Clean` | compile clean; lint 0 warnings; 18 files / 384 tests pass; strict docs build succeeds | 358d619e |
| Developer | Live `hw-outlook-com` (released): list of 200 inbox mails (2 certificate-protected), `get`/`thread` on a normal mail, `get`/`thread`/`search`/`reveal` without `unlock` on a locked mail; manual `Display()` of a normal mail | Normal mail reads (body 1704 chars); locked mail lists with `needsUserInteraction`, `get`/`thread`/`reveal` fail with `needsUserInteraction`, `search` flags it; no dialog; `Application.Inspectors` `CurrentItem.EntryID` matches the displayed item and is empty after close | 358d619e |
| Technical Writer | `.\docs\build.ps1 -Clean`; `npx vitest run src/tests/extension-readiness-disclosure.test.ts`; grep sweep across `README.md`, `docs/user guides/`, `packages/pim/README.md`, `packages/pim-outlook-com/README.md` | Strict docs build exit 0 (0 warnings); 7/7 readiness-disclosure tests pass; `docs/user guides/pim.md` and `packages/pim/README.md` updated; `DOC_PIM` already includes all modified `REQ_*` IDs; no stale S/MIME statements in other user docs | 5382910e |
| Tester | `src/tests/pim-smime-unlock-requirements.test.ts` (39 tests, real Windows PowerShell on fake COM): `get` on locked, unlocked (SMIME, Secure), throwing, empty and blank-text mails; probe with a failing window, a failing window list and a non-mail window; list summaries incl. empty EntryID; window list read once and only on the first protected mail; `reveal` matrix (locked/unlocked/plain x unlock false/true/absent) with Display log; writes refuse an unlocked mail even with `unlock` in the input; tool rejects `unlock` on every other action and any non-boolean; provider sends strict `true`; timeout wording; no read or write script can display. Mutation check on the facet script (9 mutations: always/never unlocked, reveal ignoring unlock, window-only reveal, write mode passing unlocked, no empty-text or throw fallback, loosened boolean) each fail at least one test; one is not caught: the probe reading `Body` of a window item (not the candidate). | 39 pass; 0 defects found. | 91fcafa8 |
| Tester | `docs/acceptance/ac_pim_smimeunlock.rst` (7-step journey for `US_PIM_MAILREAD`, status `approved`, not run), registered in `docs/acceptance/index.rst`; strict docs build exit 0. | Not run live: needs a mail certificate on `hw-outlook-com` (resource not acquired). | 91fcafa8 |
| Tester | Full-suite gate: `npm run lint` (0 warnings); `python -m unittest discover -s scripts -p "test_check_contract_needs*.py"` OK; `npx vitest run --testTimeout=60000` (112 files, 1843 passed, 3 skipped, 0 failed). | Pass. | 91fcafa8 |
| Quality | MECE (`same-document` on all 15 modified `REQ_*`/`SPEC_*`, `all-type` on the new S/MIME unlock AC in `docs/acceptance/ac_pim_smimeunlock.rst` [59 peers]); Trace (`--direction both --depth 1` across all 16 impacted Needs); code/spec/doc diff audit; AC-ID uniqueness sweep; strict Sphinx build (`-W --keep-going -E`); `npm run lint`; `compile:packages`; VSIX packaging (`vsce package --no-dependencies`, partial/in-place) + archive inspection (`jarvis-pim` 59 files, `jarvis-pim-outlook-com` 22 files); `check_contract_needs.py --base development`. | Partial fail (F1, F2). MECE: 0 structural findings (limits: `semantic-content-review-required`, `structured-coverage-data-unavailable`); semantic review found F2 (duplicate `AC-15` in `REQ_PIM_MAILTOOL`). Trace: 0 unresolved targets, 0 findings (limit: `semantic-content-review-required`); semantic review clean. Strict Sphinx, lint (0 warnings), compile, and both VSIX archives verified (`package.json`, `SKILL.md`, `extension.js` contain `unlock` / `IsUnlocked` / timeout wording). `check_contract_needs.py` exits 1 on F1 (AC-5). | 20d847d6 |
| Quality | Round 2 re-check of F1 and F2: diff audit `24331d24..c200a05c` (`packages/` untouched; `REQ_PIM_MAILTOOL` AC-18 unique; test label updated); strict Sphinx build; `npm run lint`; `pim-smime-unlock-requirements.test.ts` (39/39); `check_contract_needs.py --base development`. | Pass (exit 0, 0 violations); all Round 1 checks at `20d847d6` remain valid. `USER REVIEW REQUIRED` (`unattended` mode: live S/MIME unlock journey not run due to missing mail certificate on `hw-outlook-com`; User Validation deferred for combined review after K132). | c200a05c |
| Project Manager | `unattended` integration per User 2026-12-19 20:44 authorization: squash-merge `feature/pim-smime-unlocked-mail` into `development` (`08cf2b87`), `contract_stats.py` (`.syspilot/stats/pim-smime-unlocked-mail-stat.md`), push `origin/development`, detach `Crew2` onto `development`, release locks | Pass (`USER REVIEW REQUIRED`: combined User review & live S/MIME test after K132 before any Release) | 08cf2b87 |

**Live-check limits (open for the Architect):** no unlocked S/MIME mail was available, so the "unlocked read" path, whether `Body` of a window-shown item raises a dialog, signed-only mail and the reading-pane signal are verified only by unit tests with a fake worker; `reveal` with `unlock: true` was deliberately not run live (it opens the PIN dialog). Residual risks: closing the window locks the mail again; an S/MIME item with an empty `EntryID` stays locked; `thread` by `conversationId` can reach the 60 s limit on a large mailbox (K131).

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | major | Acceptance Testing | Tester | F1: `python scripts/check_contract_needs.py --contract docs/changes/pim-smime-unlocked-mail.md --base development` exits 1 (`AC_PIM_SMIMEUNLOCK_JOURNEY: REQ_REL_NEEDSCHECK AC-5: status is 'approved' but the Contract names it in a Verification row, so 'verified' is required`). Simplest fix (KISS): remove the unrun `AC_PIM_SMIMEUNLOCK_JOURNEY` ID from the `### Verification` row (refer to `docs/acceptance/ac_pim_smimeunlock.rst` instead) so the unrun AC stays `approved` and `check_contract_needs.py` exits 0. | 20d847d6 |
| 1 | minor | Architecture & Specification | Architect | F2: `REQ_PIM_MAILTOOL` in `docs/requirements/req_pim.rst` has a duplicate `AC-15` (`unlock` on `reveal` collides with the existing `AC-15` for `saveAttachment`, followed by `AC-16` and `AC-17`). Simplest fix (KISS): renumber the new `unlock` criterion to `AC-18` (and update `REQ AC-15` in `### Impact`; Tester updates the `AC-15` label in `src/tests/pim-smime-unlock-requirements.test.ts`). | 20d847d6 |
| 1 | minor | Architecture & Specification | Architect | F2 resolved: `unlock` criterion renumbered to `REQ_PIM_MAILTOOL` AC-18. | aadf9e7e |
| 1 | major | Acceptance Testing | Tester | F1 resolved: unrun AC ID removed from `### Verification` rows (Tester + Quality); `check_contract_needs.py --base development` exits 0; test label updated to `AC-18`. | c200a05c |
| 2 | — | Architecture & Specification, Infrastructure Impact, Implementation, User Documentation, Acceptance Testing | Quality | No open findings — proceed (`unattended` mode, `USER REVIEW REQUIRED`: `User Validation` left `open` for combined User review after K132; live unlocked-S/MIME probe remains unit-tested only without a mail certificate on `hw-outlook-com`). | c200a05c |