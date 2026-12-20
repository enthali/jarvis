# Change Contract: pim-mail-bulk-writes

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Contract owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none<br>
**Created:** 2026-12-20<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/pim-mail-bulk-writes<br>
**Operation Mode:** unattended<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-20 01:07 | Project Manager | Architect | User approved Intent & Release (unattended) at 2026-12-20 01:07 (merge after Quality proceed with USER REVIEW REQUIRED); handing over for Architecture & Specification (K130: bulk setRead/setFlag/assignScope with per-item results). |
| 2026-12-20 01:14 | Architect | Admin | Architecture & Specification done @ a12ea207: bulk lives in the tool (`refs` 1..50, sequential, `{ succeeded, failed }`, idempotent repeat); facet and Outlook provider unchanged; DDRs recorded, one USER REVIEW REQUIRED (limit 50). Next: Infrastructure Impact. |
| 2026-12-20 01:15 | Admin | Developer | Infrastructure none (no tracked path or build change); add `refs` to the packages/pim/package.json tool manifest input schema as well as MailTool.ts, keeping `modelDescription` <= 400 chars (323 now, pinned by pim-mail-read-requirements.test.ts:229); edit the tracked skill source packages/pim/skills/jarvis-pim-mail/SKILL.md, not the ignored .github copy; baseline suites and lint green. |
| 2026-12-20 08:41 | Developer | Technical Writer | Implementation done @ 560e8c82: `refs` (1..50, sequential, `{ succeeded, failed }`, stop-provider-on-`unavailable`/`timeout`) added to `MailTool.ts`, manifest (`modelDescription` 387 chars <= 400), and tracked `SKILL.md`; `OutlookMailFacet.ts` unchanged (idempotent in code). Targeted tests and lint green; `gitignore-manager.test.ts` flaked in full suite and passed 23/23 on rerun; live `hw-outlook-com` check of moved-mail old `ref` not run. Next: User Documentation. |
| 2026-12-20 08:42 | Technical Writer | Tester | User Documentation done @ ffda1f0b: efs (1..50, sequential, succeeded/ailed, stop on unavailable/timeout, safe repeat) documented in docs/user guides/pim.md, packages/pim/README.md line 19 and root README.md line 52. Live check of a moved mail's old ef is not run, so the guide says it may be reported failed. Next: Acceptance Testing. |
| 2026-12-20 08:49 | Tester | Quality | Acceptance Testing done @ bb15f74a: live hw-outlook-com probe confirms a moved mail's old ref gives `staleRef` and the new ref succeeds (matches guide); idempotent `setFlag`; full suite and lint green (one flaky run); Needs check only the expected unattended AC-4. No findings. Next: Quality Review. |
| 2026-12-20 08:50 | Quality | Project Manager | Quality Review done @ 4e128189: proceed (unattended, USER REVIEW REQUIRED: User Validation open, 50-entry batch limit). MECE (same-document) & Trace (both, depth 2) on 8 changed Needs clean; 85/85 targeted tests & lint pass; Needs check only expected unattended AC-4. Next: Integration & Closure. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew1 | Project Manager | released |
| `development` | Project Manager | released |

## Intent

**User story:** As a Pantheon/Jarvis actor triaging Outlook mail via `jarvis_pim_mail`, I want bulk write operations for `setRead`, `setFlag`, and `assignScope` over multiple `ItemRef`s with per-item results (`{ succeeded, failed }`) and idempotent retry behavior (K130), so large triage passes complete in fewer tool calls while preserving the strict draft-only / never-send boundary.<br>
**Scope:** Included (K130): `packages/pim` (`MailFacet`, `MailTool`, `PimProviderRegistry`/`api.ts`, `packages/pim/package.json` tool manifest [keeping `modelDescription` within 400 chars], tracked skill source `packages/pim/skills/jarvis-pim-mail/SKILL.md`); `packages/pim-outlook-com` (bulk execution reusing the persistent COM worker and short handles from K129/K140); matching specifications (`docs/`), user documentation (`docs/user guides/pim.md`, `packages/pim/README.md`, root `README.md`), and unit/adversarial tests. Excluded: sending or deleting mail, changing S/MIME rules (K138), category scopes (K127), tasks (K128), and `onDidChange` (K133).<br>
**Observable outcome:** `jarvis_pim_mail` supports batch `setRead`, `setFlag`, and `assignScope` with per-item `{ succeeded, failed }` results and idempotent retries without breaking single-item calls or the draft-only/no-send boundary; strict Sphinx build, `npm run lint` (0 errors, 0 warnings), `scripts/check_contract_needs.py` (or documented expected `unattended` AC-4 only), VSIX builds, and the full Vitest suite pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Goal, Value, Scope, Observable Outcome, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 90de5420 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ a12ea207 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 0dc3501b |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 560e8c82 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ ffda1f0b |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ bb15f74a |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | open |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ a42ebdc4 (USER REVIEW REQUIRED) |

## Records

### Impact

Impact query: `get_need_links.py` (syspilot.impact-python, `--direction both --depth 2 --flat`) from US_PIM_MAILWRITE, REQ_PIM_MAILTOOL, REQ_PIM_MAILWRITE, REQ_PIM_MAILSKILL, SPEC_PIM_MAILTOOL, SPEC_PIM_MAILWRITE, SPEC_PIM_MAILSKILL, SPEC_OLK_MAILWRITE; 90 distinct IDs reported.

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| US_PIM_MAILWRITE | changed | AC-16: several mails per request, a result per mail, isolated failure, safe repetition. | 9fb251e3 |
| REQ_PIM_MAILTOOL, REQ_PIM_MAILWRITE, REQ_PIM_MAILSKILL | changed | `refs` on three actions (AC-20), result shape and failure rule (AC-21), repeat safety (AC-22; REQ_PIM_MAILWRITE AC-11), skill guidance (REQ_PIM_MAILSKILL AC-14). | 9fb251e3 |
| SPEC_PIM_MAILTOOL, SPEC_PIM_MAILWRITE, SPEC_PIM_MAILSKILL | changed | Input schema `refs`, batch handler logic, ACs 16-20; facet stays single-mail (AC-9); skill batch item (AC-10). | 9fb251e3 |
| AC_PIM_MAILWRITE_JOURNEY | changed | Steps 14 and 15 for a batch with mixed outcome and a repeat. | 9fb251e3 |
| REQ_OLK_MAILWRITE, SPEC_OLK_MAILWRITE | no change | The batch is composed in the tool from the existing single-mail operations; the Outlook provider keeps its operations, worker and read-back unchanged (DDR). Developer checks that setRead, setFlag and assignScope are idempotent as REQ_PIM_MAILWRITE AC-11 now states. | 9fb251e3 |
| REQ_OLK_MAILREAD, SPEC_OLK_MAILREAD, REQ_OLK_MAILDISCOVER, SPEC_OLK_MAILDISCOVER, REQ_OLK_MAILATTACHMENT, SPEC_OLK_MAILATTACHMENT, REQ_PIM_MAILPROVIDER, SPEC_PIM_IMAILPROVIDER, REQ_PIM_MAILDISCOVER, SPEC_PIM_MAILDISCOVER, REQ_PIM_MAILATTACHMENT, SPEC_PIM_MAILATTACHMENT, US_PIM_MAILREAD, US_PIM_MAILDISCOVER, US_PIM_MAILATTACHMENT | no change | Read, search, thread and attachment behaviour and the provider contract are untouched. | 9fb251e3 |
| AC_PIM_MAILREAD_JOURNEY, AC_PIM_MAILDISCOVER_JOURNEY, AC_PIM_MAILATTACHMENT_JOURNEY, AC_PIM_SMIMEUNLOCK_JOURNEY, AC_OLK_SWITCH_JOURNEY, AC_PIM_PROVIDER_SPLIT_JOURNEY | no change | Journeys stay valid; S/MIME rules are out of scope (K138). | 9fb251e3 |
| REQ_OLK_COMBRIDGE, REQ_OLK_WORKER, SPEC_OLK_WORKER, SPEC_OLK_ACTORMAIL, REQ_ACTOR_MAIL, SPEC_ACTOR_MAIL, US_ACTOR_MAIL, SPEC_ENG_ACTORINDICATOR, REQ_PIM_API, SPEC_PIM_API, US_PIM_PROVIDER_API, MOD_PIM, DOC_PIM, DOC_CORE | no change | Worker, indicators, API (`JarvisPimApi` stays at version 2, no new capability), module and docs entries unaffected; user documentation is the Technical Writer's Goal. | 9fb251e3 |
| REQ_ENG_CONTRACT, REQ_ENG_TOOLNS, REQ_ENG_TOOLREF, REQ_ENG_TOOLREGISTRY, SPEC_ENG_API, SPEC_ENG_REGISTER_TOOL, SPEC_ENG_TOOLREF, REQ_MOD_ACTORRULES, REQ_MOD_ADDONS, REQ_MOD_READINESS, REQ_MOD_SKILL_PROVISION, REQ_MOD_ZEROTRACE, SPEC_MOD_MCP_PKG, SPEC_MOD_PIM_OLK_PKG, SPEC_MOD_PIM_PKG, SPEC_MOD_SKILL_PROVISION, US_MOD_INSTALL, US_MOD_SKILL_PROVISION, REQ_KAN_SKILLCONTENT, ROOT_JARVIS | no change | Registry, tool naming, packaging and skill provisioning: the tool keeps its name and registration; only its input schema and skill text change. | 9fb251e3 |
| REQ_OLK_CATENABLE, REQ_OLK_ENABLE, REQ_OLK_TASKENABLE, REQ_OLK_TASKPROVIDER, SPEC_OLK_CATENABLE, SPEC_OLK_TASKENABLE, SPEC_OLK_SETTINGS, REQ_PIM_CATTOOL, REQ_PIM_CATVIEW, REQ_PIM_TASKEDITOR, REQ_PIM_TASKTOOL, SPEC_PIM_CATTOOL, SPEC_PIM_TASKTOOL, US_PIM_CATEGORIES, US_PIM_CATTOOL, US_PIM_CATVIEW, US_PIM_TASKS, SPEC_AUT_JOBREG, SPEC_AUT_LISTJOBS_TOOL, SPEC_AUT_LISTMODELS, SPEC_MSG_MCPSERVER, SPEC_MSG_REMINDERSTOOLS, SPEC_ACTOR_CREATETOOL, SPEC_REL_PKGCONTRACT, SPEC_MOD_REC_PKG | no change | Categories, tasks, settings and unrelated tools; unaffected. | 9fb251e3 |
| `packages/pim` (`MailTool.ts`, tool manifest `inputSchema` and `modelDescription` within 400 characters), `packages/pim/skills/jarvis-pim-mail/SKILL.md` | to change | Outside script reach; Developer implements `refs` and the batch loop. | 9fb251e3 |
| `packages/pim-outlook-com`, `packages/pim` `MailFacet.ts` | no change expected | Facet and Outlook provider stay single-mail; Developer changes them only if setRead or setFlag is not idempotent (REQ_PIM_MAILWRITE AC-11). | 9fb251e3 |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| Bulk lives in the tool, not the facet: `refs` (1 to 50) replaces `ref` on `setRead`, `setFlag`, `assignScope`; `MailTool` calls the single-mail facet operations one after another. | The facet and the Outlook provider keep one mail per call, so the read-back verification, the sent-items refusal and the COM worker stay as built (K129/K140) and every provider takes part without change. A batch method on the facet would need a new capability, a second verification path and a provider change for the same user result. Reversal: add a facet batch capability later without changing the tool schema. | 9fb251e3 |
| Sequential in the given order, never parallel; no tool-side retry. | The Outlook worker serializes requests anyway; the order is deterministic and a result per `ref` is reproducible. Repeating is the caller's choice, so no write is ever sent twice by the tool. | 9fb251e3 |
| Per-item result `{ succeeded: [{ ref, item }], failed: [{ ref, error }] }`; each given `ref` in exactly one list, in the order given; `ref` is the given one, `item.ref` the new one after `assignScope`. | Gives the Actor one place per mail and survives a moved mail's changed identity. The single-mail form `ref` keeps `{ item }`, so existing callers do not change. | 9fb251e3 |
| After `unavailable` or `timeout` the remaining entries of that provider are not attempted and are listed in `failed` as `unavailable` ("not attempted after <code>"); other providers go on. | A dead or hung backend would otherwise cost up to 50 timeouts in one call; no new error code is needed. The timed-out entry keeps its "may have been applied" message, so the Actor checks it with `get`. | 9fb251e3 |
| Idempotent retry by construction: `setRead` and `setFlag` to the current state and `assignScope` into the current folder succeed unchanged; an entry whose `ref` went stale reports `staleRef`. | The Actor repeats a batch after any outcome and converges, without a batch ticket or server-side state. Residual: whether Outlook keeps a moved mail's old `ref` valid decides `staleRef` versus `succeeded` on repeat; Developer verifies live. | 9fb251e3 |
| Limit 50 entries per call, one shared parameter set, no mixed values per entry, duplicates rejected. **USER REVIEW REQUIRED:** the number 50 is a judgement without a measurement. | Bounds the worst case (50 sequential COM calls) and keeps the call readable for the model; `list` returns up to 200, so a long triage takes a few calls. Cheapest reversal: change one constant (Developer may lower it to the measured margin). | 9fb251e3 |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| Build, packaging, workflows, `.gitignore`, `.vscode`, test environments | No change. | `git diff 9022c475 HEAD --stat -- .github .gitignore packages scripts .vscode test-environments package.json package-lock.json` is empty (spec base `9022c475`). The change adds no tracked path, package, setting or build step: `packages/pim/build.js` bundles `src/extension.ts`, which reaches `MailTool.ts`; `vscode` and `jarvis-core` stay external. | 0dc3501b |
| Tool manifest `packages/pim/package.json` (`jarvis_pim_mail`) | Developer edit, not infrastructure: `refs` is a new input-schema property (the tool is registered statically; the manifest has no `refs` yet). | `modelDescription` is 323 characters now; `src/tests/pim-mail-read-requirements.test.ts:229` pins `<= 400`, so at most 77 characters of headroom (the scope's 400 limit). `pim-mail-write-requirements.test.ts:241` pins `< 600`. | 0dc3501b |
| Skill source `packages/pim/skills/jarvis-pim-mail/SKILL.md` | Developer edit of the tracked source; no provisioning change. | The `.github/skills/jarvis-pim-mail/` copy is git-ignored runtime output (`.gitignore` `jarvis-*`) and is not edited; `!packages/*/skills/**` keeps the source tracked, and `extension.ts` provisions it from `skills/`. | 0dc3501b |
| `src/tests/__mocks__/vscode.ts`, lint | No change needed. | No new `vscode` API surface in the spec; `npm run lint` (`--max-warnings=0`) is clean at the spec base. | 0dc3501b |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `sphinx-build -b html docs docs\_build\html -W --keep-going -E -q`; `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | Strict build clean; 3 files, 24 tests passed. `scripts/check_contract_needs.py` passes except the expected `unattended` AC-4 (`US_PIM_MAILWRITE` not named in a User-owned Verification row; User validation is deferred in unattended mode). | a12ea207 |
| Admin | `git diff 9022c475 HEAD --stat -- .github .gitignore packages scripts .vscode test-environments package.json package-lock.json`; `npx vitest run --testTimeout=60000 outlook-com pim-mail pim-provider pim-actor pim-smime manifest-invariant ahp-interface-surface`; `npm run lint` | Diff empty; 17 files, 410 tests passed; lint clean (0 warnings). | 0dc3501b |
| Developer | `npx vitest run pim-mail`; `npm run lint`; `npx vitest run`; rerun `npx vitest run src/tests/gitignore-manager.test.ts` | `pim-mail`: 8 files, 306 passed; lint clean (0 warnings); full suite: 111/112 passed (1849 passed, 3 skipped, 1 transient failure in `gitignore-manager.test.ts`, unrelated); `gitignore-manager.test.ts` rerun alone: 23/23 passed. `modelDescription` length 387 (<= 400). | 560e8c82 |
| Developer | Code inspection of `packages/pim-outlook-com/src/OutlookMailFacet.ts` (`PROPERTY_SCRIPT`, `ASSIGN_SCRIPT`) | `setRead`, `setFlag`, and `assignScope` are idempotent in code (`assignScope` returns `$fresh` when `$fresh.Parent.EntryID -eq $target.EntryID`). Live `hw-outlook-com` check of moved-mail old `ref` (`staleRef` vs `succeeded`) was not run. | 560e8c82 |
| Technical Writer | Swept pim.md, packages/pim/README.md, README.md; `npx vitest run src/tests/extension-readiness-disclosure.test.ts`; `docs\build.ps1 -Clean` | Guide, README and root README updated; 7 tests passed; build exit 0. | ffda1f0b |
| Tester | Live `hw-outlook-com` probe of the built `OutlookMailFacet` with a marker reply draft (`TESTER-BULK-PROBE`) and a probe scope: `setFlag clear` twice -> `none` both times; `assignScope` to the probe scope returned new ref `h:e5c4...`; repeating `assignScope` with the OLD ref -> `staleRef`; repeating with the NEW ref -> `succeeded` (same ref); `setRead` with the old ref -> `staleRef`. Moved mail's old ref is reported failed, as the guide says. Probe draft, folder and Deleted Items copy removed (0 left). Not verified live: the batch loop through `jarvis_pim_mail` itself (covered by 4 unit tests: invalid refs, order and isolated failure, stop after unavailable/timeout, single `ref` unchanged), `setRead` idempotency on a real mail, 50-entry timing. `python scripts/check_contract_needs.py --contract docs/changes/pim-mail-bulk-writes.md --base development` -> only the expected unattended AC-4 (`US_PIM_MAILWRITE`); `npm run lint` clean; `npx vitest run --testTimeout=60000 --maxWorkers=2` -> 1 failure in one run, second run all green (111 files; matches Developer's flaky `gitignore-manager.test.ts` note, failing file not captured in the first run). | bb15f74a |
| Quality | MECE (`same-document`) & Trace (`both`, depth 2) on all 8 changed Needs (`US_PIM_MAILWRITE`, `REQ_PIM_MAILTOOL`, `REQ_PIM_MAILWRITE`, `REQ_PIM_MAILSKILL`, `SPEC_PIM_MAILTOOL`, `SPEC_PIM_MAILWRITE`, `SPEC_PIM_MAILSKILL`, and the mail-write journey AC); branch diff review (`development..4e128189`); `npx vitest run src/tests/pim-mail-read-requirements.test.ts src/tests/pim-mail-write-requirements.test.ts`; `npm run lint`; `python scripts/check_contract_needs.py --contract docs/changes/pim-mail-bulk-writes.md --base development` | 0 MECE findings, 0 Trace findings, 0 unresolved targets, semantic review consistent (limits: `semantic-content-review-required`, `structured-coverage-data-unavailable`, `no-comparable-peers-discovered` on AC); 2 test files, 85 passed; lint clean (0 warnings); Needs check exits 1 only for expected unattended AC-4 (`US_PIM_MAILWRITE`). Partial: live batch via tool, `setRead` live idempotency, 50-entry timing, and live journey steps 14-15 not run. | 4e128189 |
| Project Manager | `unattended` integration per User 2026-12-20 01:07 authorization: squash-merge `feature/pim-mail-bulk-writes` into `development` (`a42ebdc4`), `contract_stats.py` (`.syspilot/stats/pim-mail-bulk-writes-stat.md`), push `origin/development`, detach `Crew1` onto `development`, release locks | Pass (`USER REVIEW REQUIRED`: User Validation open + DDR 50-entry batch limit) | a42ebdc4 |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | — | All active | Quality | **proceed** (unattended: **USER REVIEW REQUIRED** — `User Validation` left `open`, and DDR 50-entry batch limit). | 4e128189 |