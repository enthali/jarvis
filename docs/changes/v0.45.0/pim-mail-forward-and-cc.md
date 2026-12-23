# Change Contract: pim-mail-forward-and-cc

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-12-18<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/pim-mail-forward-and-cc<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-19 21:16 | Project Manager | Architect | User pre-approved Intent & Release at 2026-12-18 19:36 and authorized unattended sequential execution/merge at 2026-12-19 20:44 (combined User review after K132 before any Release); handing over for Architecture & Specification (K132: createForwardDraft, cc on createReplyDraft, meeting metadata). |
| 2026-12-19 21:20 | Architect | Admin | Specs changed in 7928ec2f (forward draft, cc, meeting metadata); impact and DDRs in 79dade57; strict Sphinx build and 3 spec vitest files pass. USER REVIEW REQUIRED: meeting items now appear in lists (see DDR). |
| 2026-12-19 21:22 | Admin | Developer | Infrastructure none (no tracked path or build change); add action and parameters to the packages/pim/package.json tool manifest as well as MailTool.ts; edit the tracked skill source packages/pim/skills/jarvis-pim-mail/SKILL.md, not the ignored .github copy; baseline suites and lint green. |
| 2026-12-19 21:31 | Developer | Technical Writer | Implemented in 85c7d98c: `createForwardDraft`, `cc` on `createReplyDraft`, `meeting` field (`kind` in lists; `get` adds start, end, organizer, responseStatus), meeting invitations and cancellations now in list, search and thread. USER REVIEW REQUIRED: meeting items in lists (reverse by dropping the two classes from the restriction). Live run on hw-outlook-com done, deviation below. |
| 2026-12-19 21:32 | Technical Writer | Tester | Updated docs/user guides/pim.md, packages/pim/README.md, README.md: createForwardDraft, cc on reply, meeting field and meeting items in list/search/thread. Docs build and disclosure test pass. |
| 2026-12-19 21:53 | Tester | Quality | Live hw-outlook-com checks pass (forward with attachment/to/cc/body, unresolved recipient refused without draft, reply cc, invitation metadata with UnRead kept); full suite 1846 passed, lint clean. No findings. Not verified live: cancellation, search hit on an invitation. |
| 2026-12-19 21:53 | Quality | Project Manager | Quality Review passed (`proceed`, unattended mode: `User Validation` left `open` with `USER REVIEW REQUIRED`); handing over for Integration & Closure. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew1 | Project Manager | released |
| `development` | Project Manager | released |

## Intent

**User story:** As a Pantheon/Jarvis actor triaging mail, I want `jarvis_pim_mail` to prepare forward drafts (`createForwardDraft` with `to`, optional `cc` and prepended `body`, preserving original content and original attachments via Outlook `.Forward()` and returning `{ item }` for `reveal`), support `cc` on `createReplyDraft`, and expose structured meeting-request/cancellation metadata (K132), while keeping the strict draft-only / never-send boundary.<br>
**Scope:** Included (K132): `packages/pim-api` (`MailFacet`), `packages/pim` (`jarvis_pim_mail` tool), `packages/pim-outlook-com` (`createForwardDraft` using Outlook COM `.Forward()` preserving original body and attachments, returning `{ item }` with short handle for immediate `reveal`; `cc` parameter on `createReplyDraft`; structured meeting request/cancellation metadata: start, end, organizer, response status); `.github/skills/jarvis-pim-mail/SKILL.md`; matching specifications (`docs/`), user documentation, and unit/adversarial tests. Excluded: sending or deleting mail (strictly draft-only), bulk writes (K130), category scopes (K127), and tasks (K128).<br>
**Observable outcome:** `jarvis_pim_mail` supports `createForwardDraft` (required `to[]`, optional `cc[]` and `body` prepended above the original, preserving original content and attachments, returning `{ item }` usable by `reveal`), `cc` on `createReplyDraft`, and structured meeting metadata on meeting items, without any send capability; strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `scripts/check_contract_needs.py`, VSIX builds, and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 7ceb372c |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 79dade57 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ ca5ef069 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 85c7d98c |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ dbac5957 |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 1d16a1ab |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | open |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 0c21049f (USER REVIEW REQUIRED) |

## Records

### Impact

Impact query: `get_need_links.py` (syspilot.impact-python, `--direction both --depth 2 --flat`) from REQ_OLK_MAILWRITE, SPEC_OLK_MAILWRITE, REQ_PIM_MAILWRITE, SPEC_PIM_MAILWRITE, REQ_PIM_MAILTOOL, SPEC_PIM_MAILTOOL, REQ_PIM_MAILSKILL, SPEC_PIM_MAILSKILL, US_PIM_MAILWRITE, REQ_OLK_MAILREAD, SPEC_OLK_MAILREAD; 90 distinct IDs reported.

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| US_PIM_MAILWRITE, US_PIM_MAILREAD | changed | Forward draft (AC-15), cc and forward stay drafts (AC-5, AC-7); meeting recognizable with times, organizer, response (US_PIM_MAILREAD AC-12). | 7928ec2f |
| REQ_PIM_MAILWRITE, REQ_PIM_MAILPROVIDER, REQ_PIM_MAILTOOL, REQ_PIM_MAILSKILL | changed | New capability `createForwardDraft`, `cc` on reply, `meeting` on the mail model, tool parameters and draft-only rule, skill guidance. | 7928ec2f |
| REQ_OLK_MAILWRITE, REQ_OLK_MAILREAD | changed | Outlook `Forward()` with recipients; meeting classes admitted to lists; meeting metadata read-only. | 7928ec2f |
| SPEC_PIM_IMAILPROVIDER, SPEC_PIM_MAILWRITE, SPEC_PIM_MAILTOOL, SPEC_PIM_MAILSKILL | changed | `MailMeeting`, `ForwardDraftParams`, `cc`, seven write operations, input schema, validation and skill content. | 7928ec2f |
| SPEC_OLK_MAILREAD, SPEC_OLK_MAILWRITE | changed | Meeting items via `GetAssociatedAppointment(false)`; `createForwardDraft` sequence and read-back. | 7928ec2f |
| SPEC_PIM_MAILATTACHMENT, SPEC_OLK_MAILATTACHMENT, REQ_PIM_MAILATTACHMENT, REQ_OLK_MAILATTACHMENT, US_PIM_MAILATTACHMENT | no change | Forward keeps attachments through Outlook itself; attachment save and metadata rules untouched. | 7928ec2f |
| SPEC_OLK_MAILDISCOVER, REQ_OLK_MAILDISCOVER, REQ_PIM_MAILDISCOVER, SPEC_PIM_MAILDISCOVER, US_PIM_MAILDISCOVER | no change | Search and thread use the same scope set; meeting items now appear through the shared restriction without a spec change there. Developer checks search and thread paths. | 7928ec2f |
| AC_PIM_MAILWRITE_JOURNEY, AC_PIM_MAILREAD_JOURNEY, AC_PIM_MAILATTACHMENT_JOURNEY, AC_PIM_MAILDISCOVER_JOURNEY, AC_OLK_SWITCH_JOURNEY, AC_PIM_PROVIDER_SPLIT_JOURNEY | no change | Journeys stay valid; Tester adds forward, cc and meeting steps. | 7928ec2f |
| REQ_OLK_WORKER, SPEC_OLK_WORKER, SPEC_OLK_ACTORMAIL, REQ_ACTOR_MAIL, SPEC_ACTOR_MAIL, US_ACTOR_MAIL, SPEC_ENG_ACTORINDICATOR, REQ_PIM_API, SPEC_PIM_API, US_PIM_PROVIDER_API, MOD_PIM, DOC_PIM, DOC_CORE | no change | Worker, indicators, API, module and docs entries unaffected (user documentation is the Technical Writer's Goal). | 7928ec2f |
| remaining reported IDs (REQ_ENG_*, SPEC_ENG_*, REQ_MOD_*, SPEC_MOD_*, REQ_OLK_*ENABLE, REQ_OLK_TASKPROVIDER, REQ_OLK_COMBRIDGE, SPEC_OLK_SETTINGS, SPEC_OLK_*ENABLE, REQ_PIM_CAT*, REQ_PIM_TASK*, SPEC_PIM_CATTOOL, SPEC_PIM_TASKTOOL, SPEC_AUT_*, SPEC_MSG_*, SPEC_ACTOR_CREATETOOL, SPEC_REL_PKGCONTRACT, SPEC_MOD_REC_PKG, US_MOD_*, US_PIM_CAT*, US_PIM_TASKS, REQ_KAN_SKILLCONTENT, REQ_CFG_GROUPS, ROOT_JARVIS) | no change | Registry, packaging, settings, tasks, categories and unrelated tools; unaffected. | 7928ec2f |
| `packages/pim-api`/`packages/pim` (`MailFacet.ts`, `MailTool.ts`, tool manifest `inputSchema`), `packages/pim-outlook-com` (`OutlookMailFacet.ts`), `packages/pim/skills/jarvis-pim-mail/SKILL.md` | to change | Outside script reach; Developer implements the specs. | 7928ec2f |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| USER REVIEW REQUIRED: meeting invitations and cancellations (`IPM.Schedule.Meeting.Request`/`.Canceled`) are admitted to lists, search and thread, with `meeting.kind` in lists and details only in `getMessage`. | The intent exposes meeting metadata on meeting items, but they were filtered out of lists, so the actor could not reach them; details only in `getMessage` keep lists cheap. Cheapest to reverse: drop the two classes from the restriction. | 7928ec2f |
| `meeting` fields come from `GetAssociatedAppointment(false)` and are `null` when unavailable, never an error. | `false` never adds the meeting to the calendar; Developer verifies live (Outlook may return nothing for an unprocessed invitation). | 7928ec2f |
| Recipients are plain addresses (max 20 per list, validated in the tool); an unresolvable one fails with `unsupported` and leaves no draft. | A draft to a wrong or unresolved recipient is worse than a clear failure; `Close(olDiscard)` before `Save()` guarantees no leftover. | 7928ec2f |
| Forward verified by read-back of recipients and attachment count. | Matches the existing rule that an unconfirmed change is a failed change. | 7928ec2f |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| Tracked paths, settings, workflows, `package-lock.json`, `.gitignore`, `.vscode`, `scripts`, sandbox scripts | none | `git diff <merge-base> HEAD --stat -- .github .gitignore packages scripts .vscode test-environments package.json package-lock.json` is empty; the Change adds no path, package, setting or build step. | 5352f59f |
| `packages/pim/package.json` tool manifest (`jarvis_pim_mail`: action `enum`, `modelDescription`, input schema for `to`, `cc`, forward) | Developer edits the existing entry | The tool is registered statically here, so a new action and parameters must be added to the manifest as well as `MailTool.ts`; no new contribution point, so `manifest-invariant` and `ahp-interface-surface` stay applicable. | 5352f59f |
| `packages/pim-outlook-com` bundle | none | `build.js` bundles `src/extension.ts` (reaches `OutlookMailFacet.ts`); `vscode` and `jarvis-pim` stay external; no new dependency. | 5352f59f |
| Skill source `packages/pim/skills/jarvis-pim-mail/SKILL.md` | Developer edits this tracked file only | `.github/skills/jarvis-pim-mail/` is git-ignored runtime output (`.gitignore:41`), not a deliverable; `extension.ts` provisions from `skills/`. | 5352f59f |
| `src/tests/__mocks__/vscode.ts` | none | No new `vscode` API; the change is provider-side and in the tool schema. | 5352f59f |
| Baseline | green | 17 pinned files (`outlook-com-*`, `pim-mail-*`, `pim-provider-*`, `pim-actor-mail-indicators`, `pim-smime-unlock-requirements`, `manifest-invariant`, `ahp-interface-surface`) pass, 407 tests; `npm run lint` 0 warnings. | 5352f59f |
| `scripts/check_contract_needs.py` | expected open | Reports `US_PIM_MAILREAD` and `US_PIM_MAILWRITE` AC-4 without a User-owned Verification row; Quality's User Validation row closes it. | 5352f59f |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | Strict `sphinx-build -W --keep-going -E`; `npx vitest run` acceptance-criteria-format, user-story-personas-and-acs, settle-draft-specifications | passed (24 tests) | 7928ec2f |

| Developer | Full suite `npx vitest run --testTimeout=60000 --maxWorkers=2`; `npm run lint`; PowerShell parse of the generated forward, reply, get and list scripts | passed (1846 passed, 3 skipped; lint 0 warnings; 0 parse errors) | 85c7d98c |
| Developer | Live run on hw-outlook-com (`hw-outlook-com` released): list admits an invitation; `get` returns kind, start, end, organizer and responseStatus without changing UnRead; reply with `cc` and forward draft saved with recipients and attachment count read back, original UnRead kept; unresolvable recipient refused with `unsupported` naming `to` and saving no draft | passed for one invitation; a cancellation was not available live and is not verified | 85c7d98c |

Deviation from SPEC_OLK_MAILWRITE: `ResolveAll()` alone left valid plain SMTP recipients with `Resolved = False` on the test profile, so the script then calls `Resolve()` on each unresolved recipient and treats the draft as unresolved only if that fails too. Spec wording "ResolveAll" stays valid as the first step; Architect may wish to mention the per-recipient call. Test drafts from the live run remain in the test mailbox (the provider cannot delete).
| Technical Writer | `docs\build.ps1 -Clean` (exit 0); `npx vitest run src/tests/extension-readiness-disclosure.test.ts` | passed (7 tests) | dbac5957 |
| Tester | Live `hw-outlook-com` on the built facet (1 account): forward of a mail with 1 attachment with `to`, `cc`, 2-line `body` gave a draft (`h:` handle) with the recipients, 1 attachment kept, body text above the original, original UnRead kept; forward without `cc`/`body` gave 1 to, 0 cc; unresolvable `to` and `cc` (`nobody-zz@@x`, `@`) gave `unsupported` naming the part; reply with `cc` carried it, reply without `cc` none; 4 saved drafts and none from the refused calls (all deleted afterwards); list over 400 mails returned 2 invitations with `meeting.kind` request and null start/end/organizer/responseStatus; `getMessage` returned start/end with offset, organizer, `accepted`, UnRead unchanged, stable on a second call; thread carries `meeting`. Also `npx vitest run --testTimeout=60000 --maxWorkers=2`; `npm run lint`. | Passed; 1846 passed, 3 skipped, 112 files; lint 0 warnings. Not verified: cancellation (none in mailbox), search returning an invitation live (my text query did not surface it), forward of an invitation, Extension Development Host journey. | 1d16a1ab |
| Quality | MECE (`--scope same-document`) and Trace (`--direction both --depth 2`) across all 14 changed Needs (`US_PIM_MAILWRITE`, `US_PIM_MAILREAD`, `REQ_PIM_MAILWRITE`, `REQ_PIM_MAILPROVIDER`, `REQ_PIM_MAILTOOL`, `REQ_PIM_MAILSKILL`, `REQ_OLK_MAILWRITE`, `REQ_OLK_MAILREAD`, `SPEC_PIM_IMAILPROVIDER`, `SPEC_PIM_MAILWRITE`, `SPEC_PIM_MAILTOOL`, `SPEC_PIM_MAILSKILL`, `SPEC_OLK_MAILREAD`, `SPEC_OLK_MAILWRITE`); semantic review of full branch diff (`c52e37d5..b6b3b8c0`, 23 files); `npx vitest run src/tests/pim-mail-api.test.ts src/tests/pim-mail-read-requirements.test.ts src/tests/pim-mail-write-requirements.test.ts src/tests/pim-mail-discovery-requirements.test.ts src/tests/pim-provider-api.test.ts --testTimeout=60000`; `python scripts/check_contract_needs.py --contract docs/changes/pim-mail-forward-and-cc.md --base c52e37d519363d271692b56f49e782c8b00c5583`. | MECE and Trace: 0 structural findings, 0 unresolved targets (`semantic-content-review-required` and `structured-coverage-data-unavailable` cleared by direct reading); 235/235 targeted tests pass on `b6b3b8c0` (only Contract changed since Tester's `1d16a1ab` full-suite/lint run); Needs gate exits 1 solely for `US_PIM_MAILREAD` and `US_PIM_MAILWRITE` AC-4 (`User Validation` left `open` in `unattended` mode). | b6b3b8c0 |
| Project Manager | `unattended` integration per User 2026-12-19 20:44 authorization: squash-merge `feature/pim-mail-forward-and-cc` into `development` (`0c21049f`), `contract_stats.py` (`.syspilot/stats/pim-mail-forward-and-cc-stat.md`), push `origin/development`, detach `Crew1` onto `development`, release locks | Pass (`USER REVIEW REQUIRED`: combined User review of K138 + K132 and meeting items in lists before any Release) | 0c21049f |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | — | — | Quality | `proceed` (unattended mode) — all Quality-checked Goals verified; `USER REVIEW REQUIRED` for `User Validation` (`US_PIM_MAILREAD`, `US_PIM_MAILWRITE`) and meeting items in lists (`IPM.Schedule.Meeting.Request`/`.Canceled`). | b6b3b8c0 |