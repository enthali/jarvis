# Change Contract: pim-mail-scope-bugs

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2026-12-31<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/pim-mail-scope-bugs<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2026-12-31T03:24Z | Project Manager | Architect@Crew1 | User approved `Intent & Release` (`checked @ 24aa80fc`) via `ask_user` (`Operation Mode: autonomous`, `Root Cause` owner: `Architect@Crew1`, `Checked by: User`). Present verified K205 causal chain and proposed fix in plain chat before `Implementation` starts. |
| 2026-12-31T03:46Z | Architect@Crew1 | Developer@Crew1 | `Architecture & Specification` and `Root Cause` `done @ f82d1836` after User agreed K204 Option A (unified `{ results, errors? }` in `MailTool`) and K205 observability-first (`ComRunner` `warn` log for unmatched worker errors + real `ComWorker` test; no speculative `ASSIGN_SCRIPT` change). Handing off for `Design Review`. |
| 2026-12-31T03:47Z | Developer@Crew1 | Architect@Crew1 | `Design Review` `done @ de0eb172` (no simpler alternative proposed; both ADRs match User-approved design and planned edits are minimal). Handing off for `Design Review` check. |
| 2026-12-31T03:48Z | Architect@Crew1 | Admin@Crew1 | `Design Review` `checked @ de0eb172` (`none` accepted). Handing off for `Infrastructure Impact`. |
| 2026-12-31T03:49Z | Admin@Crew1 | Developer@Crew1 | `Infrastructure Impact` `none` (no workflow, `.gitignore`, package, manifest-schema, or build-script changes). Baseline `compile:packages`, `lint`, and 6 Vitest suites (`112/112`) passed; flagged `ensureScope` return-shape pins in `pim-mail-api.test.ts` and `pim-mail-write-requirements.test.ts`, `modelDescription` `<= 400` char pin in `pim-mail-read-requirements.test.ts`, and tracked skill source `packages/pim/skills/jarvis-pim-mail/SKILL.md`. Handing off for `Implementation`. |
| 2026-12-31T03:52Z | Developer@Crew1 | Technical Writer@Crew1 | `Implementation` `done @ 0054b589` (K204 Option A sequential `ensureScope` fan-out returning `{ results, errors? }`; K205 `ComRunner` `warn` log for unmatched worker errors + real PowerShell JSON-Lines protocol test; 4 modified Needs flipped to `implemented`). Build, lint, 7 Vitest suites (`148/148`), and strict Sphinx (`0` warnings) passed. Handing off for `User Documentation` (`packages/pim/skills/jarvis-pim-mail/SKILL.md`, `docs/user guides/pim.md`). |
| 2026-12-31T03:54Z | Technical Writer@Crew1 | Tester@Crew1 | `User Documentation` `done @ c1961a2a` (updated `docs/user guides/pim.md` and `packages/pim/skills/jarvis-pim-mail/SKILL.md` for multi-account `ensureScope` and `{ results, errors? }`; written from spec/implementation, not live-verified; `DOC_PIM` already includes `REQ_PIM_MAILTOOL`/`REQ_PIM_MAILSKILL`; `packages/pim/README.md` and `packages/pim/package.json` needed no edit). Clean Sphinx (`0` warnings) and 2 Vitest suites (`58/58`) passed. Handing off for `Acceptance Testing`. |
| 2026-12-31T03:57Z | Tester@Crew1 | Quality@Crew1 | `Acceptance Testing` `done @ de23ba2b` (`npm run build` passed across all 7 packages; full `npm test` passed: 137/137 files, 2324 passed, 3 skipped; adversarial walkthrough of K204/K205 edge cases recorded; no live `hw-outlook-com` run performed in `Acceptance Testing`). Handing off for checks. |
| 2026-12-31T04:00Z | Quality@Crew1 | Architect@Crew1 | Round 1: checked Infrastructure Impact and User Documentation against `d394bea9`. Reopened Architecture & Specification, Implementation, and Acceptance Testing for K205; resolve the safe warning design first and get the User-owned Root Cause check. K204 routing tests passed. No approval to integrate. |
| 2026-12-31T04:02Z | Architect@Crew1 | Developer@Crew1 | Round 1 `Architecture & Specification` resolved (`done @ 819cc5eb`): `REQ_OLK_WORKER` AC-2 and `DES_OLK_WORKER` now forbid raw exception messages in diagnostics and require structured non-message metadata (`type` + hex `hr`) at Warning level and marker code only at Debug level. Scrubbed private mailbox handles, session ID, and user-profile log path from `### Root Cause Analysis` and `### Verification`. Handing off for `Implementation` (privacy-safe `ComRunner.ts` + privacy boundary test + real `OutlookMailFacet.assignScope`/`ASSIGN_SCRIPT` synthetic-store test through `ComWorker`). |
| 2026-12-31T04:04Z | Developer@Crew1 | Tester@Crew1 | Round 1 `Implementation` resolved (`done @ 76f43f06`): `ComRunner.ts` emits/logs only marker code at Debug and structured `type`+`hr` (or `type=unknown`) at Warning, never raw exception messages or raw stderr. Added privacy-boundary tests and real `OutlookMailFacet.assignScope`/`ASSIGN_SCRIPT` synthetic secondary-store test through `ComWorker`. Flipped `REQ_OLK_WORKER`/`DES_OLK_WORKER` to `implemented`. Build, lint, `outlook-com-worker.test.ts` (`15/15`), and strict Sphinx (`0` warnings) passed. Handing off for `Acceptance Testing`. |
| 2026-12-31T04:08Z | Tester@Crew1 | Quality@Crew1 | Round 2 `Acceptance Testing` `done @ 39e16b48` (`npm run build` passed across all 7 packages; full `npm test` passed: 137/137 files, 2325 passed, 3 skipped; adversarial walkthrough confirmed structured `type`+`hr` / marker-code-only logging with `type=unknown` fallback and real `OutlookMailFacet.assignScope`/`ASSIGN_SCRIPT` synthetic secondary-store test through `ComWorker`). Does not claim the original intermittent K205 symptom was fixed; `Root Cause` still awaits User check. Handing off for checks. |
| 2026-12-31T04:10Z | Quality@Crew1 | Tester@Crew1 | Round 2: checked Architecture & Specification and Implementation against `5e53326b`. Reopened Acceptance Testing: the current synthetic test passes via the missing-store branch, not the missing-folder branch. Fix the fixture and prove the test distinguishes the two paths. The original symptom remains unexplained; the User-owned Root Cause check is separate. |
| 2026-12-31T04:13Z | Tester@Crew1 | Quality@Crew1 | Round 3 `Acceptance Testing` `done @ f6ba57ca` (fixture fix in `9337941a`: exposed `Session` and read fixture state via `$this`; `outlook-com-worker.test.ts` `15/15` and `eslint --max-warnings=0` passed; mutation checks proved `StoreOf` -> `staleRef` still passes while missing-folder `if (-not $target)` -> `unsupported` fails with `unsupported`). Prior full-suite `npm test` (`137/137`, `2325` passed, `3` skipped) ran at `2c4c5ae4` with no production delta. Does not reproduce the original intermittent K205 error; `Root Cause` awaits User check. Handing off for checks. |
| 2026-12-31T04:15Z | Quality@Crew1 | Project Manager | Round 3: checked Acceptance Testing against `8f33cc29` for the delivered behavior. All Quality-owned checks passed; the Look-back confirmed K205 remains unexplained. Handing over to obtain the User decision on the observability-only boundary and record the `Root Cause` check; do not integrate on this review alone. |
| 2026-12-31T04:21Z | Project Manager | — | User approved K205 observability-only boundary (`Root Cause` `checked @ f82d1836`) via `ask_user` (2026-12-31T04:21Z), keeping K205 as a Backlog watch item for future recurrence. Squash-integrated `feature/pim-mail-scope-bugs` (`88487d4b`) into `development` as `4832a276` (branch retained), recorded stats, pushed `development`, detached `Crew1` onto `development`, and released `development` and `Crew1`. Closed. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew1 | Project Manager | released |
| `development` | Project Manager | released |

## Intent

**Intent:** Fix two multi-account Classic Outlook bugs reported by `Jarvis:Assistant` (2026-12-31) in `jarvis_pim_mail` (K204, K205): (1) **K204:** Calling `ensureScope` without `account` checked/created only the first/default account (`$ns.DefaultStore` in `packages/pim-outlook-com/src/OutlookMailFacet.ts`), leaving the second account untouched (`exists: false`). User decision (2026-12-31): behave analogously to `list`/`scopes` and ensure the scope across all accounts when `account` is omitted. (2) **K205:** Calling `assignScope` with a `ref` on a secondary account while the target scope folder did not exist returned `{"error":{"code":"unavailable","message":"Outlook is not running or not reachable"}}` even though Outlook was running (`list`/`accounts`/`scopes` succeeded); after `ensureScope` created that folder on the secondary account, the identical `assignScope` call succeeded immediately. Note: `ASSIGN_SCRIPT` intends to throw `PIM:notFound` for a missing folder or category, while `ComRunner.ts` maps unknown/default markers to `unavailable`.<br>
**Oracle:** For K204, omitting `account` on `ensureScope` ensures the scope across all accounts (consistent with `list`/`scopes`), with single-account calls preserved and specs/skill/tests updated accordingly. For K205, the root cause is traced with verified evidence before implementing (including why it was not noticed earlier); a failing reproduction precedes each fix; the verified root causes are eliminated (or explicitly bounded by an approved upstream decision); and the reported symptom no longer reproduces.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Intent, Oracle, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 24aa80fc |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ 5e53326b |
| **Design Review** | Developer | One round before `Implementation` (independent of `Infrastructure Impact`, sequential under single-writer `Current responsibility`): `### Design Review` records up to 3 simpler alternatives (or one row reading `"none"` when none are proposed) with what each drops, and Architect records accept/reject decisions with reasons. `n/a (reason)` is reserved for skipping the Goal itself. Exception: checked by Architect rather than Quality. | Architect | checked @ de0eb172 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ d394bea9 |
| **Root Cause** | Architect | Causal chain traced with verified evidence to the root cause (or a verified upstream boundary) plus why it was not noticed earlier; fix removes the verified cause or explicitly justifies containment; failing repro precedes the fix. | User | checked @ f82d1836 |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ 5e53326b |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ d394bea9 |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ 8f33cc29 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree and accepted directly by User. | User | n/a (not requested; validated before Release) |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 4832a276 |

## Records

### Impact

Impact query: `python C:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py <ID> --direction both --depth 1 --no-build --flat` for `<ID>` in `DES_PIM_MAILWRITE`, `DES_OLK_MAILWRITE`, `DES_OLK_WORKER`, `DES_PIM_MAILTOOL`, `REQ_PIM_MAILWRITE`

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_PIM_MAILTOOL` | modified (`approved`) | AC-12 updated to enumerate all provider accounts sequentially when `account` is omitted; AC-13 updated to unified `{ results: [{ provider, account, scope, exists, created }], errors? }`. | `f82d1836` |
| `DES_PIM_MAILTOOL` | modified (`approved`) | Handler logic updated for Option A multi-account fan-out in `MailTool.ts` without changing `MailFacet.ensureScope` signature. | `f82d1836` |
| `REQ_OLK_WORKER` | modified (`approved`) | AC-2 updated to log unmatched worker failures (no `PIM:<code>` marker) at warning level without PII while still returning `unavailable`. | `f82d1836` |
| `DES_OLK_WORKER` | modified (`approved`) | Logs first message line of unmatched worker errors at Warning level (prefixed as unmatched worker error); known `PIM:<code>` stderr stays Debug. | `f82d1836` |
| `DES_PIM_MAILWRITE` | unchanged | Single-account `MailFacet.ensureScope(scope, params)` contract stays intact; multi-target composition lives in `DES_PIM_MAILTOOL`. | `—` |
| `REQ_PIM_MAILWRITE` | unchanged | Facet requirement already states single-account scope operations; multi-target fan-out belongs to `REQ_PIM_MAILTOOL`. | `—` |
| `DES_OLK_MAILWRITE` | unchanged | Single-account `OutlookMailFacet.ensureScope` and `ASSIGN_SCRIPT` (`throw 'PIM:notFound'`) match spec; no speculative `ASSIGN_SCRIPT` change. | `—` |
| `REQ_OLK_MAILWRITE` | unchanged | Existing `assignScope`/`ensureScope` requirements remain accurate; single-account facet behavior preserved. | `—` |
| `DES_PIM_API` | unchanged | No breaking change to `JarvisPimApi` v2 or `MailFacet` method signatures. | `—` |
| `REQ_PIM_API` | unchanged | No public API signature change. | `—` |
| `DES_PIM_IMAILPROVIDER` | unchanged | Existing `accounts()` and `mail.ensureScope` interfaces suffice. | `—` |
| `REQ_PIM_MAILPROVIDER` | unchanged | Provider contract unchanged. | `—` |
| `DES_PIM_MAILSKILL` | review (`Technical Writer`) | Bundled `jarvis-pim-mail` skill description of `ensureScope` return shape should match `{ results, errors? }`. | `—` |
| `DOC_PIM` | review (`Technical Writer`) | `docs/user guides/pim.md` should reflect multi-account `ensureScope` behavior and `{ results, errors? }` response. | `—` |
| `DES_MOD_PIM_PKG` | unchanged (impl) | `packages/pim/src/MailTool.ts` updated in `Implementation` (no module boundary change). | `—` |
| `DES_MOD_PIM_OLK_PKG` | unchanged (impl) | `packages/pim-outlook-com/src/ComRunner.ts` warning log updated in `Implementation` (no module boundary change). | `—` |
| `DES_MOD_MCP_PKG` | unchanged | Tool description/manifest checked in `Implementation` if `ensureScope` description mentions single-account return shape. | `—` |
| `DES_ENG_REGISTER_TOOL` | unchanged | Tool registration unchanged. | `—` |
| `DES_PIM_CALENDARTOOL` | unchanged | Unrelated calendar tool. | `—` |
| `DES_PIM_MAILATTACHMENT` | unchanged | Unrelated attachment operation. | `—` |
| `DES_PIM_MAILDISCOVER` | unchanged | Unrelated search/thread operation. | `—` |
| `REQ_PIM_MAILDISCOVER` | unchanged | Unrelated search/thread requirement. | `—` |
| `DES_PIM_MAILREPLY` | unchanged | Unrelated reply proposal operation. | `—` |
| `REQ_PIM_MAILREPLY` | unchanged | Unrelated reply proposal requirement. | `—` |
| `DES_OLK_ACTORMAIL` | unchanged | Unrelated actor status read. | `—` |
| `DES_OLK_CALENDAR` | unchanged | Uses `ComWorker`; benefits from unmatched error warning logging without spec change. | `—` |
| `DES_OLK_COMBRIDGE` | unchanged | Per-call legacy bridge; unaffected. | `—` |
| `DES_OLK_MAILATTACHMENT` | unchanged | Unrelated attachment script. | `—` |
| `DES_OLK_MAILDISCOVER` | unchanged | Unrelated discovery script. | `—` |
| `DES_OLK_MAILREAD` | unchanged | Unrelated read script. | `—` |
| `REQ_OLK_MAILREAD` | unchanged | Unrelated read requirement. | `—` |
| `DES_OLK_SCOPEMODE` | unchanged | Scope mode logic verified across all 3 modes in live probe; no change. | `—` |
| `DES_OLK_SCOPESYNC` | unchanged | Scope sync unaffected. | `—` |
| `DES_OLK_SETTINGS` | unchanged | Settings unaffected. | `—` |
| `DES_OLK_TASKPROVIDER` | unchanged | Per-call task provider; unaffected. | `—` |
| `US_PIM_MAILWRITE` | unchanged | User story outcome unchanged (ensuring scopes across accounts realizes existing intent). | `—` |
| `packages/pim/src/MailTool.ts` | outside script reach (`Developer`) | Implement Option A `ensureScope` multi-account fan-out and `{ results, errors? }` return shape. | `—` |
| `packages/pim-outlook-com/src/ComRunner.ts` | outside script reach (`Developer`) | Log unmatched worker error first line at `warn` level (no PII/mail text) instead of `debug` only. | `—` |
| `src/tests/pim-mail-write-requirements.test.ts`, `src/tests/pim-mail-api.test.ts`, `src/tests/outlook-com-worker.test.ts` | outside script reach (`Developer`) | Update `ensureScope` expectations to `{ results, errors? }` and add a real `ComWorker` test for `assignScope` on missing scope. | `—` |
| `packages/pim/package.json`, `packages/pim/resources/default-actor/context.md`, `docs/user guides/pim.md` | outside script reach (`Developer` / `Technical Writer`) | Align `ensureScope` tool/doc description with multi-account behavior and `{ results, errors? }` response. | `—` |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| Keep `MailFacet.ensureScope` single-account and perform multi-account fan-out in `MailTool.ts` (`Option A`: always return `{ results: [{ provider, account, scope, exists, created }], errors? }`). | Matches `DES_PIM_MAILWRITE` (single-target facet, multi-target composition in tool), works for all providers without breaking `JarvisPimApi` v2, and keeps the tool return shape uniform like `list`/`scopes` (User-approved 2026-12-31). | `f82d1836` |
| Make no speculative change to `ASSIGN_SCRIPT` for K205; instead upgrade unmatched worker errors in `ComRunner.ts` from `debug` to `warn` (non-PII) and add a real `ComWorker` missing-scope test. | Static trace, PowerShell 5.1 mock, and live `hw-outlook-com` probe in all 3 scope modes returned `PIM:notFound`; the original `03:02–03:03Z` worker stderr line was not retained due to `debug`-level logging (User-approved 2026-12-31). | `f82d1836` |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| Enumerate accounts sequentially inside `MailTool.ts` for `ensureScope` when `account` is omitted, collecting per-account `{ provider, account, code, message }` entries in `errors` (omitting `errors` when empty). | Avoids concurrent writes on a single Outlook COM worker while preserving partial success when one account fails. | `f82d1836` |

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| none | — | accepted | Reviewed `REQ_PIM_MAILTOOL`, `DES_PIM_MAILTOOL`, `REQ_OLK_WORKER`, `DES_OLK_WORKER`, `MailTool.ts`, and `ComRunner.ts`; K204 Option A and K205 observability-first match User-approved ADRs and keep edits minimal and local without breaking `JarvisPimApi` v2. | `de0eb172` |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| Repository infra (`.github`, `.gitignore`, `packages/*/build.js`, `scripts`) | none | Empty `git diff 24aa80fc HEAD --stat -- .github .gitignore packages scripts`; all planned edits target existing tracked files already reached by `build.js` bundles and `release.yml` packaging. | `—` |
| Manifest & skill packaging (`packages/pim/package.json`, `packages/pim/skills/jarvis-pim-mail/SKILL.md`) | none (pins flagged) | No new tool/action/setting/command; if descriptions change, keep `modelDescription` `<= 400` chars (`pim-mail-read-requirements.test.ts`), keep `jarvis_pim:`, `draft`, `never sends or deletes`, `jarvis-pim-mail` (`pim-mail-write-requirements.test.ts`), and edit the tracked `packages/pim/skills/jarvis-pim-mail/SKILL.md` (not ignored `.github/skills/`). | `—` |
| Logging & test pins (`ComRunner.ts`, `src/tests/`) | none (pins flagged) | `ComRunner.ts` `Log` already has required `warn(message: string)`. Updating `ensureScope` return shape to `{ results, errors? }` affects existing single-object expectations in `src/tests/pim-mail-api.test.ts` (19 `ensureScope` matches) and `src/tests/pim-mail-write-requirements.test.ts` (20 matches). | `—` |
| Host test environment (`hw-outlook-com`) | not acquired | No infrastructure change or live probe needed for `Infrastructure Impact`. | `—` |

### Root Cause Analysis

| # | Why? | Verified answer | Evidence |
|---|---|---|---|
| 1 | Why did K204 happen? | `ensureScope` called without `account` checked/created only `$ns.DefaultStore` (default store), leaving the secondary store untouched. | `packages/pim-outlook-com/src/OutlookMailFacet.ts:709`; prior Assistant session event log (5 `ensureScope` calls); live `hw-outlook-com` dryRun probe. |
| 2 | Why did K205 show `unavailable` on the secondary store? | Confirmed 4× on the secondary store before `ensureScope` with explicit secondary `account` succeeded and the identical `assignScope` succeeded 3 s later. However, the exact PowerShell exception is **unconfirmed** because live repro on the byte-identical `0.45.2` code returned `PIM:notFound` in all 3 scope modes (`folders`, `both`, `cat-only`). | Prior Assistant session event log (4× `unavailable`, then `ensureScope` + `assignScope` success); byte-identical check against installed `0.45.2` `OutlookMailFacet.js` and `ComRunner.js`; live `hw-outlook-com` probe (`notFound`, 80–112 ms). |
| 3 | Why wasn't the exact K205 PowerShell exception retained? | `ComRunner.ts:86` maps every exception whose first line does not match `PIM:(unavailable\|notFound\|staleRef\|needsUserInteraction\|unsupported)` to `unavailable` and kills the worker (`ComRunner.ts:232`); the actual stderr line was logged only at `debug` level (`ComRunner.ts:183`), and the local VS Code exthost log recorded only `info`/`warning`. | `packages/pim-outlook-com/src/ComRunner.ts:86,183,232`; local VS Code exthost `Jarvis PIM Outlook COM.log`. |
| D | Why wasn't it noticed earlier? | `src/tests/pim-mail-write-requirements.test.ts:276` mocks `execFile` instead of exercising `ComWorker`'s `WORKER_SCRIPT` + JSON-Lines protocol, and multi-account Gmail-in-Outlook was tested for the first time on 2026-12-31. | `src/tests/pim-mail-write-requirements.test.ts:276`; prior Assistant session report. |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `.\docs\build.ps1 -Clean` | Passed (`0` warnings, `4019` needs validated, all sphinx-needs checks passed) | `f82d1836` |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | Passed (`3` files, `24/24` tests) | `f82d1836` |
| Architect | Live read-only `hw-outlook-com` probe (`OutlookMailFacet` + `ComWorker`, `background: true`, resource released) | K204 confirmed (`ensureScope` dryRun without `account` checked only the default store); K205 returned `notFound` in all 3 scope modes (`folders`, `both`, `cat-only`) | `—` |
| Architect | `.\docs\build.ps1 -Clean` (Round 1 fix) | Passed (`0` warnings, all sphinx-needs checks passed) | `819cc5eb` |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` (Round 1 fix) | Passed (`3` files, `24/24` tests) | `819cc5eb` |
| Admin | `npm run compile:packages; npm run lint; npx vitest run src/tests/pim-mail-api.test.ts src/tests/pim-mail-write-requirements.test.ts src/tests/outlook-com-worker.test.ts src/tests/outlook-com-worker-requirements.test.ts src/tests/pim-provider-api.test.ts src/tests/manifest-invariant.test.ts` | Passed (all 7 packages compiled, `eslint --max-warnings=0`, `6` files / `112/112` tests) | `fc3b06a9` |
| Developer | `npm run compile:packages; node packages/pim/webview-build.js; npm run lint` | Passed (all 7 packages compiled, `pim` webviews rebuilt, `eslint --max-warnings=0`) | `0054b589` |
| Developer | `npx vitest run src/tests/pim-mail-api.test.ts src/tests/pim-mail-write-requirements.test.ts src/tests/outlook-com-worker.test.ts src/tests/outlook-com-worker-requirements.test.ts src/tests/pim-provider-api.test.ts src/tests/manifest-invariant.test.ts src/tests/pim-mail-read-requirements.test.ts` | Passed (`7` files, `148/148` tests, including sequential multi-account `ensureScope`, unmatched worker error `warn` log, and real PowerShell `WORKER_SCRIPT` JSON-Lines test) | `0054b589` |
| Developer | `.\docs\build.ps1 -Clean` | Passed (`0` warnings, all sphinx-needs checks passed) | `0054b589` |
| Developer | `npm run compile:packages; node packages/pim/webview-build.js; npm run lint; npx vitest run src/tests/outlook-com-worker.test.ts src/tests/outlook-com-worker-requirements.test.ts src/tests/pim-mail-write-requirements.test.ts src/tests/pim-mail-api.test.ts; .\docs\build.ps1 -Clean` | Passed (Round 1 fix: all 7 packages compiled, `pim` webviews rebuilt, `eslint --max-warnings=0`, `outlook-com-worker.test.ts` `15/15` incl. privacy-boundary & real `assignScope`/`ASSIGN_SCRIPT` synthetic secondary-store tests, strict Sphinx `0` warnings) | `76f43f06` |
| Technical Writer | `.\docs\build.ps1 -Clean *> $env:TEMP\docbuild-pim-scope.log` | Passed (exit `0`, `0` warnings, all sphinx-needs checks passed including `doc_lacks_includes`) | `c1961a2a` |
| Technical Writer | `npx vitest run src/tests/extension-readiness-disclosure.test.ts src/tests/pim-mail-write-requirements.test.ts` | Passed (`2` files, `58/58` tests) | `c1961a2a` |
| Tester | `npm run build` | Passed (all `7` packages compiled, exit `0`) | `cd5d4f6b` |
| Tester | `npm test` | Passed (`137/137` files, `2324` passed, `3` skipped, `107.41s`; `pretest` compiled all packages and bundled `jarvis-core`) | `cd5d4f6b` |
| Tester | Adversarial walkthrough (`MailTool.ts`, `ComRunner.ts`, `docs/user guides/pim.md`, `SKILL.md`, `README.md`, `default-actor/context.md`, `package.json`) | Verified K204 sequential fan-out when `account` omitted, `provider.accounts()` skipped when `account` given, partial success when one account fails, `errors` omitted when empty, unknown-provider and missing-`mail` `{ results: [], errors }` shape, `provider.accounts()` failure returning `{ results: [], errors }`, `failure()` sanitizing non-`PimError` text, and `ComRunner.ts` logging known `PIM:<code>` at `debug`, blank stderr ignored, and unmatched stderr first line at `warn` (real PS `WORKER_SCRIPT` JSON-Lines test covered in `outlook-com-worker.test.ts`); no live `hw-outlook-com` run performed in `Acceptance Testing` | `cd5d4f6b` |
| Tester | `npm run build` (Round 2) | Passed (all `7` packages compiled, exit `0`) | `2c4c5ae4` |
| Tester | `npm test` (Round 2) | Passed (`137/137` files, `2325` passed, `3` skipped, `111.20s`; `pretest` compiled all packages and bundled `jarvis-core`) | `2c4c5ae4` |
| Tester | Adversarial walkthrough (Round 2, `ComRunner.ts`, `outlook-com-worker.test.ts`, `req_olk.rst`, `spec_olk.rst`) | Verified `WORKER_SCRIPT` emits only `PIM:<code>` or `type=<FullName> hr=<hex>` (never `$_.Exception.Message`), host stderr handler enforces anchored `MARKER_EXACT`/`META_PATTERN` with `type=unknown` fallback so raw stderr/PII never reaches logs, and `outlook-com-worker.test.ts` runs real `OutlookMailFacet.assignScope`/`ASSIGN_SCRIPT` against synthetic stores through `ComWorker` (`notFound`, `debug` marker code only, no `warn`). Does not claim the original intermittent K205 symptom was fixed; `Root Cause` awaits explicit User check. | `2c4c5ae4` |
| Quality@Crew1 | `npm run lint`; `npx --no-install vitest run src/tests/pim-mail-write-requirements.test.ts src/tests/outlook-com-worker.test.ts` | Passed (lint with zero errors/warnings; 2 files, 65 tests). Tester’s full-suite revision has no product or test delta to this handoff. No live Outlook check by Quality. | `d394bea9` |
| Quality@Crew1 | Synthetic exception through `ComWorker` with real PowerShell, replacing only the Outlook session attachment | A synthetic address on the first exception line reached the Warning sink; the caller received `unavailable`. No mailbox was accessed. | `d394bea9` |
| Quality@Crew1 | Exact recorded Impact queries and Needs check `--mode after-validation --base 8fbd32e0b6a20d71c14b2acb05d1d7349fe515ee`; MECE `same-document` and Trace `both`, depth 1, for four changed Needs | Impact union including roots matched all 36 Need rows in the local docs export. Needs check exited 0. Partial semantic review: no structural MECE/Trace findings for the four changed Needs (peer counts 22/23/12/13; Trace neighborhoods 19/15/10/12 in `REQ_PIM_MAILTOOL`, `DES_PIM_MAILTOOL`, `REQ_OLK_WORKER`, `DES_OLK_WORKER` order). MECE lacked structured coverage data; semantic review found the contradiction below. | `d394bea9` |
| Quality@Crew1 | `npm run lint`; `npx --no-install vitest run src/tests/outlook-com-worker.test.ts src/tests/outlook-com-worker-requirements.test.ts src/tests/pim-mail-write-requirements.test.ts` | Passed (lint with zero errors/warnings; 3 files, 71 tests). The real PowerShell worker omitted a synthetic address from stderr; the host logger test verified marker-only Debug and structured Warning. Tester’s full-suite revision `2c4c5ae4` has no product or test delta to this handoff. No live Outlook check by Quality. | `5e53326b` |
| Quality@Crew1 | Exact Impact query and Needs check with the same base as Round 1; MECE `same-document` and Trace `both`, depth 1, on `REQ_OLK_WORKER` and `DES_OLK_WORKER` | All 36 recorded IDs matched export; Needs check exited 0. No structural findings for worker Needs (12/13 peers, 10/12 Trace neighborhood nodes; structured coverage unavailable). Revised Requirement, Design and runtime agree on non-message diagnostics. | `5e53326b` |
| Quality@Crew1 | Branch-specific, in-memory mutation of the actual `assignScope` request through `ComWorker` with the committed then corrected synthetic session | With the committed fixture, changing only the missing-folder marker left `notFound` unchanged; changing only the missing-store marker changed the result to `staleRef`. With fixture objects exposing `Session` and using instance properties in script methods, changing the missing-folder marker changed `notFound` to `unsupported`. No production files or mailbox were changed. | `5e53326b` |
| Tester | `npx vitest run src/tests/outlook-com-worker.test.ts`; `npm run lint` (Round 3 fixture fix) | Passed (`1` file, `15/15` tests; `eslint --max-warnings=0`). Fixed synthetic `assignScope` fixture to expose `Session` and read instance properties via `$this` inside `ScriptMethod` blocks. Prior full-suite `npm test` (`137/137` files, `2325` passed, `3` skipped) ran at `2c4c5ae4` with no production delta. | `9337941a` |
| Tester | Throwaway mutation script restoring `ComScriptCommon.ts` and `OutlookMailFacet.ts` in `finally` | Mutating `StoreOf` to `PIM:staleRef` still passed (`exit 0`, `notFound`); mutating missing-folder `if (-not $target)` to `PIM:unsupported` failed (`exit 1`, received `unsupported` vs expected `notFound`). Proves the synthetic test reaches the missing-folder branch on the secondary store; does not reproduce the original intermittent K205 error. `git status` clean afterward. | `9337941a` |
| Quality@Crew1 | `npm run lint`; `npx --no-install vitest run src/tests/outlook-com-worker.test.ts`; independent in-memory branch mutations through `ComWorker` with the committed fixture | Passed (lint with zero errors/warnings; 15/15 tests). Baseline and store-lookup mutation returned `notFound`; changing only the missing-folder marker returned `unsupported`. The previous full-suite evidence covers unchanged production and other tests; the only changed test file was replayed. No live Outlook or original intermittent failure verified. | `8f33cc29` |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | blocker | Architecture & Specification / Implementation | Architect@Crew1 / Developer@Crew1 | resolved @ `76f43f06`. K205: `REQ_OLK_WORKER` AC-2 forbids subjects, addresses and mail text in diagnostics, but `DES_OLK_WORKER` calls for the first raw exception line and `ComRunner` writes it to Warning. Trimming to one line does not remove sensitive values; the synthetic probe confirmed leakage. Replaced raw text with structured type and HRESULT at Warning, marker code only at Debug, and added privacy tests. Caller codes are unchanged. | `d394bea9` |
| 1 | major | Acceptance Testing / Root Cause | Tester@Crew1 / Architect@Crew1 | Acceptance Testing portion resolved @ `9337941a`: the corrected test drives the real `assignScope` missing-folder branch. Root Cause remains open for User check: the pre-change live probe returned `notFound`, so there is no reproduced intermittent failure and no verified fix for it. | `d394bea9` |
| 1 | minor | Architecture & Specification | Architect@Crew1 | resolved @ `e31aafd2`. Replaced private operational identifiers in Root Cause and Verification with generic store labels and descriptions of local evidence. | `d394bea9` |
| 2 | major | Acceptance Testing | Tester@Crew1 | resolved @ `9337941a`. The original synthetic test stopped at store lookup because the stub lacked `Session`. The corrected fixture exposes `Session` and uses instance properties; mutation confirms only the missing-folder marker changes the observed result. | `5e53326b` |
| 3 | — | Root Cause | Project Manager / User | Look-back: independent review confirmed that the original secondary-store `unavailable` is observed but unexplained. The synthetic regression proves the intended `notFound` path, not that the intermittent symptom is gone. Simplest defensible option: with explicit User approval, bound K205 to safe diagnostics and the missing-folder regression, leaving `ASSIGN_SCRIPT` unchanged; no known mail-data change, but a recurrence may still lack enough detail to diagnose. Deferring K205 entirely is smaller but loses the new diagnostic. Keep the existing Oracle unless the User approves a change. | `8f33cc29` |
