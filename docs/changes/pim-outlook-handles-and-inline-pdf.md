# Change Contract: pim-outlook-handles-and-inline-pdf

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-12-18<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/pim-outlook-handles-and-inline-pdf<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-18 22:59 | Project Manager | Architect | User pre-approved Intent & Release (autonomous) at 2026-12-18 19:36; handing over for Architecture & Specification (K140 short LLM-safe handles + notFound; K139 non-image PDF inline fix). |
| 2026-12-18 23:03 | Architect | Admin | Specs changed in 707e4817 (handles, notFound, image-only isInline); impact and DDRs recorded in 0c6e4bbe; strict Sphinx build and 3 spec vitest files pass. Developer: also align `OutlookActorMail` to the account handle and update the skill. |
| 2026-12-18 23:07 | Admin | Developer | Infrastructure none (no tracked path, manifest or build change); edit the tracked skill source packages/pim/skills/jarvis-pim-mail/SKILL.md (the .github copy is ignored runtime output); baseline suites and lint green. |
| 2026-12-18 23:16 | Developer | Technical Writer | Implemented in f8f70d50: account handle `a`+8 hex and fallback `h:`+10 hex (bounded map), `notFound` for unknown account, image-only `isInline`, skill source updated; full suite, lint and 7 VSIXs pass. Skill wording changed (handles, `notFound` vs `staleRef`, documents never skipped). |
| 2026-12-18 23:17 | Technical Writer | Tester | docs/user guides/pim.md updated: short Outlook handles (account 9 chars, fallback h:+10 hex, valid until extension reload, then staleRef), unknown account notFound, isInline true only for images, saveAttachment ignores it. Packages and root README unchanged (no handle or document wording). Docs build and disclosure test pass. |
| 2026-12-18 23:23 | Tester | Quality | Live hw-outlook-com checks pass (handles, notFound vs staleRef, image-only isInline for real pdf/pptx/msg, draft handle); full suite 1798 passed, lint clean. No findings. |
| 2026-12-19 20:38 | Quality | Project Manager | Quality Review passed (68176357) and User approved User Validation (US_PIM_MAILREAD, US_PIM_MAILATTACHMENT); handing over for Integration & Closure. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew1 | Project Manager | released |
| `development` | Project Manager | released |

## Intent

**User story:** As a Pantheon/Jarvis actor working with Outlook mail via `jarvis_pim_mail`, I want short, LLM-safe `ref.account` and fallback `ref.id` handles, accurate `notFound` errors for unknown accounts (K140), and substantive document attachments (such as `.pdf`) not misclassified as decorative inline images and skipped by `saveAttachment` or the skill (K139), so routine mail triage and reply-draft reveal work reliably without hex-corruption `staleRef` failures or missed meeting minutes.<br>
**Scope:** Included (K140 + K139): `packages/pim-outlook-com` (map `ref.account` to a short stable LLM-friendly identifier mapped internally to MAPI `StoreID`; map `e:<EntryID>` fallbacks — including drafts returned by `createReplyDraft` for `reveal` and items without `InternetMessageId` — to short provider-side handles/hashes resolved internally to `EntryID`; return `notFound` instead of `staleRef` when `ref.account` is unknown; fix attachment `isInline` classification so non-image substantive document types like `.pdf`, `.docx`, `.pptx`, `.xlsx` are not flagged `isInline: true`); `packages/pim` & `.github/skills/jarvis-pim-mail/SKILL.md` (allow `saveAttachment` to export substantive document attachments even if the sender/client flagged them inline while preserving security/size/extension guardrails, and clarify decorative inline images vs. substantive documents); matching specifications (`docs/`) and unit/adversarial tests. Excluded: S/MIME unlock handling (K138), forward drafts (K132), and changing the draft-only/no-send boundary.<br>
**Observable outcome:** `jarvis_pim_mail` returns short LLM-safe `ref.account` and fallback `ref.id` handles that resolve reliably across `list`/`get`/`setRead`/`setFlag`/`createReplyDraft`/`reveal`, returns `notFound` for unknown `ref.account`, does not flag substantive non-image documents (`.pdf` etc.) as skipped inline images, and allows `saveAttachment` to export them safely; strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `scripts/check_contract_needs.py`, VSIX builds, and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 4327eca6 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 0c6e4bbe |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 880758dc |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ f8f70d50 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ 4eedd4f8 |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ b012b691 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | checked @ 68176357 |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ f5efa0c9 |

## Records

### Impact

Impact query: `get_need_links.py` (syspilot.impact-python, `--direction both --depth 2 --flat`) from REQ_OLK_MAILATTACHMENT, REQ_PIM_MAILATTACHMENT, SPEC_OLK_MAILATTACHMENT, SPEC_PIM_MAILATTACHMENT, REQ_OLK_MAILREAD, SPEC_OLK_MAILREAD, SPEC_PIM_MAILSKILL; 64 distinct IDs reported.

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| US_PIM_MAILREAD, US_PIM_MAILATTACHMENT | changed | New outcome ACs: short passable references, unknown account vs moved mail (AC-11); sender documents never decoration (AC-8). | 707e4817 |
| REQ_PIM_API, REQ_PIM_MAILATTACHMENT, REQ_PIM_MAILSKILL | changed | Short handles in `ItemRef`; `isInline` only for decorative images and never a gate for `saveAttachment`; skill guidance for handles, `notFound` vs `staleRef`, documents. | 707e4817 |
| REQ_OLK_MAILREAD, REQ_OLK_MAILATTACHMENT | changed | Account and fallback handles, `notFound` for unknown account; image-only `isInline`. | 707e4817 |
| SPEC_PIM_API, SPEC_PIM_MAILATTACHMENT, SPEC_PIM_MAILSKILL | changed | Handle length rule (16 chars); MailTool never refuses on `isInline`; skill content. | 707e4817 |
| SPEC_OLK_MAILREAD, SPEC_OLK_MAILWRITE, SPEC_OLK_MAILATTACHMENT | changed | Handle derivation and registry, `notFound` rule for every store lookup, write results mint handles; image-only `isInline` rule and ACs. | 707e4817 |
| SPEC_OLK_MAILDISCOVER | no change | `ref` resolves by EntryID in any store folder; holds through the handle (`SPEC_OLK_MAILREAD`). | 707e4817 |
| REQ_OLK_MAILDISCOVER, REQ_OLK_MAILWRITE, REQ_OLK_WORKER, SPEC_OLK_WORKER, SPEC_OLK_ACTORMAIL, REQ_PIM_MAILTOOL, REQ_PIM_MAILPROVIDER, REQ_PIM_MAILDISCOVER, REQ_PIM_MAILWRITE, SPEC_PIM_MAILTOOL, SPEC_PIM_MAILDISCOVER, SPEC_PIM_MAILWRITE, SPEC_PIM_IMAILPROVIDER, US_PIM_MAILDISCOVER, US_PIM_MAILWRITE, AC_PIM_MAILREAD_JOURNEY, AC_PIM_MAILATTACHMENT_JOURNEY | no change | Pass `ref` through unchanged or already specify `notFound` for an unknown account (`SPEC_PIM_MAILTOOL` AC-5); handles are opaque to them. Journeys stay valid; Tester extends them. | 707e4817 |
| REQ_ACTOR_MAIL, SPEC_ACTOR_MAIL, US_ACTOR_MAIL, SPEC_ENG_ACTORINDICATOR | no change | Folder status uses accounts and scopes, not mail refs; account handle from `accounts()` is used as is. Developer checks `OutlookActorMail` (reads `StoreID` directly) maps to the handle. | 707e4817 |
| REQ_OLK_ENABLE, REQ_OLK_CATENABLE, REQ_OLK_TASKENABLE, SPEC_OLK_SETTINGS, SPEC_OLK_CATENABLE, SPEC_OLK_TASKENABLE, REQ_CFG_GROUPS, REQ_ENG_TOOLNS, REQ_KAN_SKILLCONTENT, REQ_MOD_*, SPEC_MOD_*, SPEC_ENG_API, SPEC_ENG_REGISTER_TOOL, SPEC_REL_PKGCONTRACT, REQ_PIM_CATVIEW, US_MOD_*, US_PIM_CATEGORIES, US_PIM_TASKS, US_PIM_PROVIDER_API, MOD_PIM | no change | Settings, categories, tasks, packaging and module wiring; unaffected. | 707e4817 |
| `.github/skills/jarvis-pim-mail/SKILL.md` and bundled copy | to change | Outside script reach; Developer applies REQ_PIM_MAILSKILL AC-10/AC-12. | 707e4817 |
| `packages/pim-outlook-com` (`OutlookMailFacet.ts`, `OutlookActorMail.ts`) | to change | Outside script reach; Developer implements SPEC_OLK_MAILREAD/MAILATTACHMENT. | 707e4817 |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| Account handle = `a` + 8 hex of SHA-256(StoreID), stateless; resolved against `accounts()`, unknown: `notFound`. | Stable across sessions without a table; `notFound` already specified at tool level, Outlook store lookup raised `staleRef` (conformance gap). | 707e4817 |
| Fallback id = `h:` + 10 hex of SHA-256(EntryID) with a bounded in-memory map; unknown: `staleRef`. | A hash cannot be reversed; a persistent map is more machinery than the documented "list again" reaction costs. Residual: handles die at extension reload. | 707e4817 |
| `isInline` true only for an image with hidden flag or Content-ID; `saveAttachment` never looks at it. | Mail programs flag embedded documents (PDF) hidden/Content-ID; the type is the reliable discriminator. | 707e4817 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| Tracked paths, manifests, settings, workflows, `package-lock.json`, `.gitignore`, `.vscode`, `scripts`, sandbox scripts | none | `git diff <merge-base> HEAD --stat -- .github .gitignore packages scripts .vscode test-environments package.json package-lock.json` is empty; the Change adds no path, package, setting, tool or build step. | a2f6d01c |
| `packages/pim-outlook-com` bundle | none | `build.js` bundles `src/extension.ts` (reaching `OutlookMailFacet.ts`, `OutlookActorMail.ts`, `ComRunner.ts`); `vscode` and `jarvis-pim` stay external; handles use Node `crypto`, which `platform: 'node'` resolves, no new dependency. | a2f6d01c |
| Skill source `packages/pim/skills/jarvis-pim-mail/SKILL.md` | Developer edits this tracked file only | `.github/skills/jarvis-pim-mail/` is a git-ignored runtime copy (`.gitignore:41`, `jarvis-*`), already stale against the source (17-line diff); it is not a deliverable. The Impact row "`.github/skills/jarvis-pim-mail/SKILL.md` and bundled copy" therefore means the source. `extension.ts` provisions it from `skills/`; no manifest change. | a2f6d01c |
| `src/tests/__mocks__/vscode.ts` | none | The Change uses no new `vscode` API; Outlook code and skill are provider-side. | a2f6d01c |
| Baseline | green | 16 pinned files (`outlook-com-*`, `pim-mail-*`, `pim-provider-*`, `pim-actor-mail-indicators`, `manifest-invariant`, `ahp-interface-surface`) pass, 362 tests; `npm run lint` 0 warnings. | a2f6d01c |
| `scripts/check_contract_needs.py` | expected open | Reports `US_PIM_MAILREAD` and `US_PIM_MAILATTACHMENT` AC-4 without a User-owned Verification row; Quality's User Validation row closes it. | a2f6d01c |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | Strict `sphinx-build -W --keep-going -E`; `npx vitest run` acceptance-criteria-format, user-story-personas-and-acs, settle-draft-specifications | passed (24 tests) | 707e4817 |
| Developer | `npx vitest run --testTimeout=60000 --maxWorkers=2`; `npm run lint`; `Build-Vsix.ps1`; PowerShell parse of every facet script | passed (1798 tests, 0 warnings, 7 VSIXs, 0 parse errors); account handle equal in PowerShell and Node | f8f70d50 |
| Technical Writer | `docs\build.ps1 -Clean` (exit 0); `npx vitest run src/tests/extension-readiness-disclosure.test.ts`; sweep of README, packages/pim and pim-outlook-com READMEs for ref/isInline/attachment wording | passed (7 tests); no further wording obsolete | 4eedd4f8 |
| Tester | Live `hw-outlook-com` against the built facet (`tsc -p`, Outlook running, 1 account, 60 inbox mails): `accounts()` and every `ref.account` are the 9-char handle `a89275007`; 26 real attachments: images `isInline: true`, `.pdf` (2), `.pptx` (2) and `.msg` `isInline: false`; unknown account `a00000000` gives `notFound` in get, setRead, setFlag, reveal, thread, list, search, listScopes and ensureScope; `h:0123456789` and a nonexistent `m:` give `staleRef`; `createReplyDraft` returned fallback `h:894c705042` (12 chars) that get, setFlag and reveal resolved; a fresh facet gives `staleRef` for it (handle dies at reload, as documented). Probe draft deleted. `npx vitest run --testTimeout=60000 --maxWorkers=2`; `npm run lint`. | Live checks all as specified; 1798 passed, 3 skipped, 111 files; lint 0 warnings. Not run: a mail without Message-ID in the inbox list (none present), saveAttachment of a real PDF, handle collision (unit level only), `AC_PIM_MAILATTACHMENT_JOURNEY` in the Extension Development Host. | b012b691 |
| Quality | MECE (`--scope same-document`) and Trace (`--direction both --depth 2`) across all 13 changed Needs (`US_PIM_MAILREAD`, `US_PIM_MAILATTACHMENT`, `REQ_PIM_API`, `REQ_PIM_MAILATTACHMENT`, `REQ_PIM_MAILSKILL`, `REQ_OLK_MAILREAD`, `REQ_OLK_MAILATTACHMENT`, `SPEC_PIM_API`, `SPEC_PIM_MAILATTACHMENT`, `SPEC_PIM_MAILSKILL`, `SPEC_OLK_MAILREAD`, `SPEC_OLK_MAILWRITE`, `SPEC_OLK_MAILATTACHMENT`); semantic review of full branch diff (`1ef24dde..379b2f1b`, 14 files); `npx vitest run src/tests/pim-outlook-handles.test.ts src/tests/pim-mail-api.test.ts src/tests/pim-mail-read-requirements.test.ts --testTimeout=60000`; `python scripts/check_contract_needs.py --contract docs/changes/pim-outlook-handles-and-inline-pdf.md --base 1ef24ddedc8168f94ef6ad1b8a1b0dd23d4f2bbf`. | MECE and Trace: 0 structural findings, 0 unresolved targets (`semantic-content-review-required` and `structured-coverage-data-unavailable` cleared by direct reading); 64/64 targeted tests pass on `379b2f1b` (only Contract changed since Tester's `b012b691` full-suite/lint run); Needs gate exits 1 solely for `US_PIM_MAILREAD` and `US_PIM_MAILATTACHMENT` AC-4 pending User Validation. | 379b2f1b |
| User | User Validation of US_PIM_MAILREAD and US_PIM_MAILATTACHMENT observable outcome from Crew1 | accepted | 68176357 |
| Project Manager | `check_contract_needs.py` (exit 0), squash-merge `feature/pim-outlook-handles-and-inline-pdf` into `development` (`f5efa0c9`), `contract_stats.py` (`.syspilot/stats/pim-outlook-handles-and-inline-pdf-stat.md`), push `origin/development`, detach `Crew1` onto `development`, release locks | Pass | f5efa0c9 |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | — | — | Quality | `proceed` — all Quality-checked Goals verified; proceeding to User Validation. | 379b2f1b |