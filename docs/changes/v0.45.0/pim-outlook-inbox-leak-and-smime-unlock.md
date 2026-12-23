# Change Contract: pim-outlook-inbox-leak-and-smime-unlock

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-21<br>
**Assigned crew:** Crew2<br>
**Branch:** feature/pim-outlook-inbox-leak-and-smime-unlock<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-21T14:50Z | Architect | Developer | Quality findings 1 and 2 resolved in the spec at 68eaf196: probe narrowed to EntryID and Message-ID (no-identifier mail stays locked), task provider Needs and both acceptance journeys dispositioned. Please remove the subject/received key from the probe, narrow the K160 tests (the no-identifier case must stay `needsUserInteraction`) and re-hand to Tester/Quality. |
| 2026-12-21T14:07Z | Project Manager | Architect | K159+K160 initialized & released by User (unattended, User Validation n/a) — high-priority live Pantheon bug fixes |
| 2026-12-21T14:25Z | Architect | Developer | Spec `df2714d2`: K159 folder-level `@Inbox` rule, K160 three-signal unlock probe (live repro on `hw-outlook-com` is yours; record the matching signal or the gap; acquire the resource only for that run). 4 Needs set to `approved`; set `implemented` after code. |
| 2026-12-21T15:30Z | Developer | Tester | K159 (`HierarchyFor`: `@Inbox` skips direct child folders with folders on, list and search) and K160 (probe matches by EntryID, Message-ID, or subject+received when neither id) at 77ae689d; four Needs `implemented`. K160 live unlock not reproduced (see Verification); acceptance and a User-assisted PIN check remain. |
| 2026-12-21T15:24Z | Tester | Technical Writer | Acceptance Testing done @ 76123d81: 2 new adversarial real-PS tests in `src/tests/pim-smime-unlock-requirements.test.ts` (44 passed), updated `docs/acceptance/ac_pim_smimeunlock.rst` and `docs/acceptance/ac_pim_mailscope.rst`; lint 0, build 0, strict Sphinx 0, full Vitest 126 files / 2140 passed, 3 skipped (99.70s). K160 live PIN unlock check remains unrun (no interactive User PIN in unattended run). Handing to Technical Writer to review `docs/user guides/pim.md` (User Documentation is open), then Quality. |
| 2026-12-21T14:26Z | Technical Writer | Admin | User Documentation recorded `n/a` (K159 `@Inbox` leak fix and K160 S/MIME unlock-probe signals are Outlook COM bug fixes matching existing documented behavior; swept `pim.md`, `packages/pim/README.md`, `packages/pim-outlook-com/README.md`, `README.md`, and `doc_pim.rst` remain accurate). Routing to Admin because `Infrastructure Impact` is still open before Quality review. |
| 2026-12-21T14:40Z | Admin | Quality | Infrastructure Impact done @ 4fe317a4: `none` (only `packages/pim-outlook-com/src/OutlookMailFacet.ts` changed; lint, compile, 5 suites, strict Sphinx, vsce, needs check pass). K160 live PIN unlock remains unverified (User at PIN dialog). All owner rows done or n/a; review. |
| 2026-12-21T14:32Z | Quality | Project Manager | Returned at intake: the release log says the User approved K159/K160, but the committed Goal is `done @ e7e4b16c`, which points to K128 closure. Reconcile the existing User release evidence and record the check for this Contract before returning to Quality. |
| 2026-12-21T14:33Z | Project Manager | Quality | Reconciled `Intent & Release` to `checked @ 92365939` (this Contract's initialization commit; User explicitly approved start via `ask_user`: `start_k164_and_k159_k160` on 2026-12-21T14:07Z). Returning for Quality Review. |
| 2026-12-21T14:35Z | Quality | Architect | Release check verified. Reopened Architecture & Specification to reconcile the K160 read contract and complete the Impact inventory. K159's production paths and focused evidence were reviewed; live PIN validation was not run. |
| 2026-12-21T15:45Z | Developer | Tester | Round 2 at 28146d5d: probe narrowed to EntryID or Message-ID (subject/received key removed); a mail with neither id stays `needsUserInteraction`; K160 tests narrowed (incl. Tester's second test); `REQ/SPEC_OLK_MAILREAD` back to `implemented`. K160 live PIN check still open. |
| 2026-12-21T15:49Z | Tester | Quality | Round 2 Acceptance Testing done @ 28146d5d: verified narrowed K160 probe tests (no-id stays `needsUserInteraction`, `EntryID`/`Message-ID` only) and `docs/acceptance/ac_pim_smimeunlock.rst` (aligned at 68eaf196); `pim-smime-unlock-requirements.test.ts` (44 passed), lint 0, build 0, strict Sphinx 0, full Vitest 126 files / 2140 passed, 3 skipped (150.04s). Live User PIN check remains unrun (unattended). All owner rows done or n/a; returning to Quality. |
| 2026-12-21T14:53Z | Quality | Project Manager | Round-two findings resolved. USER REVIEW REQUIRED: the combined change is not cleared for integration; the authorized live Outlook check is unrun despite a protected test mail being available. Schedule that check or defer K160 and proceed with K159 separately. |
| 2026-12-21T15:04Z | Project Manager | — | Closed per User decision (`merge_now_verify_in_pantheon`): squash `dd925378` on `development` (K159 fixed; K160 safely fail-closed on `EntryID`/`Message-ID`, live PIN-to-read check to follow after VSIX install in Pantheon), statistics recorded, pushed to `origin/development`. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| `Crew2` | Project Manager | held |
| `development` | Project Manager | not held |

## Intent

**User story:** As a Jarvis user and triage Actor using `jarvis_pim_mail` with classic Outlook in dual mode (`useCategories=true`, `useFolders=true`) and certificate-protected S/MIME mail, I want `list(scope='@Inbox')` / `search(scope='@Inbox')` to return only mails whose effective scope is `@Inbox` (never leaking direct Actor subfolder mails), and I want an S/MIME mail unlocked via `reveal(unlock: true)` + PIN in Outlook to become readable via `get`/`search` instead of staying stuck on `needsUserInteraction` (K159, K160).<br>
**Scope:** Included: `packages/pim-outlook-com` (`src/OutlookMailFacet.ts` and tests) — (1) **K159 (verified in code):** in all three `@Inbox` filter paths (`openFlag` and `unread`/unfiltered in `LIST_SCRIPT`, plus `SEARCH_SCRIPT`), `HasAnyJarvisCat` alone is checked without excluding items physically located in direct Actor subfolders when `$useFolders = true`. Fix consistently so `scope='@Inbox'` returns only items whose effective scope is `@Inbox`; (2) **K160 (live repro needed on `hw-outlook-com`):** after `reveal(unlock: true)` on an `m:<...>` ref and PIN entry in Outlook, `get` on the same ref and `search` still return `needsUserInteraction` with empty preview. Inspect `IsUnlocked` (`$ol.Inspectors` -> `CurrentItem.EntryID` / reading-pane / `MessageClass` / `Summary()` read-failure fallback) on a live S/MIME mail when available (or document honestly if no S/MIME cert mail is present in the test profile and cover with targeted unit/PS logic fixes + explicit caveat); matching specs (`docs/`), user docs if behavior wording changes, and unit/acceptance tests. Excluded: Calendar/Tasks, `packages/core`, real Pantheon/Bosch folder or project names.<br>
**Observable outcome:** In dual mode (`useCategories=true`, `useFolders=true`), mails physically located in direct Actor subfolders without a scope category never appear in `list(scope='@Inbox')` (both `openFlag` and `unread`/unfiltered) or `search(scope='@Inbox')`. Unlocked S/MIME mails report readable status/content instead of remaining stuck on `needsUserInteraction` (or, if no live S/MIME mail exists on `hw-outlook-com`, the exact gap is recorded in Verification/Findings without fabricating live evidence). Strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `npm run build`, `scripts/check_contract_needs.py` (exit 0 with `User Validation: n/a`), and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 92365939 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ dbbf1099 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 4fe317a4 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 28146d5d |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | n/a (Outlook COM bug fixes matching existing documented behavior; swept PIM guides/READMEs remain accurate) |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | done @ 28146d5d |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ dd925378 |

## Records

### Impact

Impact query: `get_need_links.py <id> --flat --depth 1 --direction both` for `SPEC_OLK_SCOPEMODE` (first, with a fresh docs build), then `REQ_OLK_SCOPEMODE`, `REQ_OLK_MAILREAD` and `SPEC_OLK_MAILREAD` (`--no-build` on that fresh build). The union of the four results is dispositioned below.

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_OLK_SCOPEMODE`, `SPEC_OLK_SCOPEMODE` | changed | New AC-12 / AC-10 and a Reads rule: with folders on, `@Inbox` never returns direct child folder mails (K159); status `approved`. | df2714d2 |
| `REQ_OLK_MAILREAD`, `SPEC_OLK_MAILREAD` | changed | AC-6 cross-reference, new AC-16, probe signals (EntryID, Message-ID, subject plus received time) and AC-3 wording (K160); status `approved`. | df2714d2 |
| `REQ_OLK_MAILDISCOVER`, `SPEC_OLK_MAILDISCOVER`, `REQ_OLK_MAILWRITE`, `SPEC_OLK_MAILWRITE`, `REQ_OLK_MAILATTACHMENT`, `SPEC_OLK_MAILATTACHMENT` | unchanged | Scope derivation per mail, writes and attachments are untouched; the fix only makes list and search agree with the derived scope. | df2714d2 |
| `REQ_OLK_SCOPESYNC`, `SPEC_OLK_SCOPESYNC`, `REQ_ACTOR_MAIL`, `SPEC_OLK_ACTORMAIL` | unchanged | They count and sync by derived scope (`getScopeStatus`), which was already correct. | df2714d2 |
| `REQ_OLK_TASKPROVIDER`, `SPEC_OLK_TASKPROVIDER` | unchanged | Linked to the scope Needs only by the shared Outlook package; tasks have no `@Inbox` scope or protected-mail read, so no product scope widens. | 68eaf196 |
| `REQ_OLK_ENABLE`, `SPEC_OLK_SETTINGS`, `REQ_OLK_WORKER`, `SPEC_OLK_WORKER`, `REQ_OLK_CALENDAR`, `SPEC_OLK_CALENDAR`, `SPEC_MOD_PIM_OLK_PKG` | unchanged | Settings, worker, calendar and packaging are not touched; no new setting. | df2714d2 |
| `REQ_PIM_MAILPROVIDER`, `SPEC_PIM_IMAILPROVIDER`, `REQ_PIM_MAILTOOL`, `SPEC_PIM_API`, `US_PIM_MAILSCOPE`, `US_PIM_MAILREAD` | unchanged | Provider-agnostic API and intent already require correct scope and readable unlocked mail; the defects are in the Outlook provider only. | df2714d2 |
| `DOC_PIM` | unchanged | `doc_pim.rst` has no scope or unlock wording; Technical Writer reviews the guide `docs/user guides/pim.md`. | df2714d2 |
| `docs/acceptance/ac_pim_smimeunlock.rst`, `docs/acceptance/ac_pim_mailscope.rst` | changed (Tester, Architect) | S/MIME unlock journey (Architect: signals narrowed to EntryID and Message-ID at 68eaf196) and the mail-scope journey for K159; outside the script's reach. | df2714d2 |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| K159: with folders on, `@Inbox` skips the direct child folders of the Inbox (`InboxHierarchy().direct`) in list (all three paths) and search, instead of patching each category check. | An uncategorized mail there has its folder name as derived scope, so no per-item check can be right; one folder-level rule covers every path, keeps nested uncategorized mail in `@Inbox` and saves scanning. | df2714d2 |
| K160 (revised, Quality finding 1): the unlock probe matches a window item by EntryID or Message-ID only; an item with neither identifier stays `needsUserInteraction`, and the subject plus received time key is dropped. | The only reference of such an item (`s:`) is rejected by `getMessage` before the probe, so list/search would mark readable what `get` rejects, and subject plus time is not unique. The read guard is not weakened; the normal User PIN flow stays. Defer-K160 option left to PM if live evidence stays unavailable. | df2714d2 |
| K160: the root cause is open until the live check on `hw-outlook-com` (which signal of the window item equals the listed item, `MessageClass` after unlock); the Developer records it and amends the signal set. | Live behavior of an unlocked S/MIME item was never observed (K132 had no certificate mail); inventing it would be unsupported. | df2714d2 |
| USER REVIEW REQUIRED: `unattended`; the unlocked read is unverified live unless the Developer finds a certificate mail. | Cheapest reversible path: additive probe signals, no new setting, no board or data change. | df2714d2 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| CI, build, packaging, `.gitignore`, `.vscode`, `scripts`, `test-environments`, manifests | none | `git diff e7e4b16c HEAD --stat -- .github .gitignore scripts test-environments .vscode docs/conf.py docs/requirements.txt packages` lists only `packages/pim-outlook-com/src/OutlookMailFacet.ts` (embedded PowerShell and TS in an existing bundled source; no tracked path, manifest entry, setting, tool, command or build step is added). `git grep` finds no setting or script outside the Change that pins the changed behavior; `hw-outlook-com` is free (Developer released it after the read-only live probe). | 77ae689d |
| Gate evidence | none | `npm run lint`, `npm run compile:packages` exit 0; 5 suites (119 tests: pim-smime-unlock-requirements, pim-mail-read-requirements, pim-mail-api, manifest-invariant, ahp-interface-surface) pass; strict Sphinx exit 0; `vsce package --no-dependencies` for `pim-outlook-com` passes (28 files); `check_contract_needs.py --base e7e4b16c` exits 0. K160 live PIN unlock stays unverified (needs the User at the PIN dialog, recorded by Developer and Tester); a live check needs `hw-outlook-com` again. | 77ae689d |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Developer | `npm run lint`, `npm run build`, strict Sphinx, `check_contract_needs.py` exit 0, full Vitest (126 files, 2138 passed, 3 skipped); real-PowerShell tests of the probe signals and `HierarchyFor` | pass | 77ae689d |
| Developer | Live `hw-outlook-com` (read-only, resource held then released): the profile has one `IPM.Note.SMIME` Inbox mail; its EntryID (length 140) and Message-ID are readable while locked; no Outlook window was open. Unlock needs a PIN entry by the User, not done unattended, so the matching signal and the `MessageClass` after unlock are NOT observed. Reported `MessageClass` varied between two reads (`IPM.Note.SMIME`, then `IPM.Note`), unexplained. | gap recorded | 77ae689d |
| Developer | Round 2: `npm run lint`, `npm run build`, strict Sphinx exit 0, `check_contract_needs.py` exit 0, full Vitest (126 files, 2140 passed, 3 skipped); probe now EntryID or Message-ID only. | pass | 28146d5d |
| Architect | Round 2: strict docs build exit 0; 4 spec vitest files (38 pass); fresh-build union of the four queries, now including both task provider Needs. | Pass; every ID dispositioned. | 68eaf196 |
| Architect | Strict docs build (`docs\build.ps1`); 4 spec vitest files (acceptance-criteria-format, user-story-personas-and-acs, settle-draft-specifications, purge-deprecated-and-stale-specs); fresh-build impact queries above. | Build exit 0; 38 tests pass; every returned ID dispositioned. | df2714d2 |
| Tester | `src/tests/pim-smime-unlock-requirements.test.ts` (44 passed, including 2 new adversarial real-PS tests: K160 EntryID precedence, throwing `PropertyAccessor`, different `ReceivedTime` rejection, throwing `Body`; K159 `list` all-three-paths wiring and 3-level hierarchy skip); updated `docs/acceptance/ac_pim_smimeunlock.rst` and `docs/acceptance/ac_pim_mailscope.rst`. `npm run lint` (0 warnings), `npm run build` (exit 0), `docs\build.ps1` (exit 0), `npx vitest run --testTimeout=60000` (126 files, 2140 passed, 3 skipped, 99.70s). Live User PIN unlock check not run (unattended). | pass | 76123d81 |
| Tester | Round 2: verified narrowed K160 probe (`EntryID` or `Message-ID` only; no-identifier mail stays `needsUserInteraction`) in `src/tests/pim-smime-unlock-requirements.test.ts` (44 passed) and `docs/acceptance/ac_pim_smimeunlock.rst` (aligned at `68eaf196`); `npm run lint` (0 warnings), `npm run build` (exit 0), `docs\build.ps1` (exit 0), `npx vitest run --testTimeout=60000` (126 files, 2140 passed, 3 skipped, 150.04s). Live User PIN unlock check not run (unattended). | pass | 28146d5d |
| Technical Writer | Swept `docs/user guides/pim.md`, `packages/pim/README.md`, `packages/pim-outlook-com/README.md`, `README.md` (grep `@Inbox\|S/MIME\|unlock\|needsUserInteraction\|EntryID\|subfolder\|useFolders\|useCategories\|reveal`) and checked `docs/userdocs/doc_pim.rst` (`REQ_OLK_MAILREAD` already included; `DOC_PIM` unchanged). No command, setting, tool, action, or documented user behavior changed. | n/a — no guide/README edits needed | 77ae689d |
| Quality | Strict Sphinx HTML/per-ID build and `python scripts/check_contract_needs.py --contract docs/changes/pim-outlook-inbox-leak-and-smime-unlock.md --base e7e4b16c` passed. All 30 queried Needs are dispositioned and both edited journeys are identified separately. Same-document MECE and both-directions, depth-1 Trace covered the 30 recorded Needs (117 distinct objects across peer sets and neighborhoods); no structural findings reported. Semantic review focused on the changed scope and mail-read boundaries: Task and Calendar behavior is outside the change, and the revised two-identifier DDR supersedes the initial three-signal Impact description. | pass — architecture scope | dbbf1099 |
| Quality | `npx vitest run src/tests/pim-smime-unlock-requirements.test.ts src/tests/pim-mail-read-requirements.test.ts --testTimeout=15000` passed (78 tests in 2 files). The shared folder guard feeds all list paths and search. Protected mail with neither identifier remains unavailable in both summaries and direct get. Code and tests are unchanged since the recorded full-suite run. | partial — automated evidence; no live Outlook PIN-to-read run | dbbf1099 |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 3 | blocker | Acceptance Testing | Project Manager | USER REVIEW REQUIRED: the protected Outlook fixture exists, so the no-fixture exception in the observable outcome does not apply. The unattended run cannot establish that the authorized PIN flow makes the same message readable through the public tool. Leave combined Acceptance Testing unchecked. Simplest safe path if the user-assisted check cannot be scheduled: defer K160 and ship K159 separately, preserving the existing protected-mail behavior and leaving message data unchanged. | dbbf1099 |
