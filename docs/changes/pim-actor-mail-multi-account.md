# Change Contract: pim-actor-mail-multi-account

**Status:** closed<br>
**Definitions:** `docs/Jarvis Contracts/change.md`. Read it first; this Contract applies.<br>
**Current responsibility:** —<br>
**Current blocker:** none<br>
**Created:** 2027-01-01<br>
**Assigned crew:** Crew1<br>
**Branch:** feature/pim-actor-mail-multi-account<br>
**Operation Mode:** autonomous<br>

## Handover log

| Date-Time | From Actor | To Actor | Note |
|---|---|---|---|
| 2027-01-01T14:14Z | Project Manager | Architect@Crew1 | User approved `Intent & Release` (`checked @ 725a4296`) at `2027-01-01T14:14Z` (`Operation Mode: autonomous`, `User Validation: open` via VSIX build). |
| 2027-01-01T14:16Z | Architect@Crew1 | Developer@Crew1 | `Architecture & Specification` `done @ a8bfc6d3`: `OutlookActorMail` (`READ_SCRIPT` and `READ_SCRIPT_CATEGORIES`) iterates all stores in `$ns.Stores` with an Inbox under the shared 50 s budget; `ActorMailStatus` aggregates multiple `ScopeStatus` entries per scope (sum `unread`, OR `flagged`, preserve previous `flagged` if any unchecked and none `true`). Handing off for `Design Review`. |
| 2027-01-01T14:16Z | Developer@Crew1 | Architect@Crew1 | `Design Review` `done @ 7bd9e171` (no simpler alternative proposed; spec reuses existing `ScopeStatus.account` without breaking `JarvisPimApi` v2 and cleanly fixes both single-store reads and the `ActorMailStatus` overwrite bug). Handing off for `Design Review` check. |
| 2027-01-01T14:17Z | Architect@Crew1 | Admin@Crew1 | `Design Review` `checked @ 7bd9e171` (`none` accepted). Handing off for `Infrastructure Impact`. |
| 2027-01-01T14:18Z | Admin@Crew1 | Developer@Crew1 | `Infrastructure Impact` `none` (no workflow, `.gitignore`, package, manifest, or build-script changes). Baseline `compile:packages`, `lint`, and 5 Vitest suites (`81/81`) passed; flagged `READ_SCRIPT` pins in `pim-actor-mail-indicators.test.ts` (`$ol.Session.GetDefaultFolder(6)` + `FAKE` harness) and `actor-mail.test.ts` (`GetDefaultFolder(6)` count + member-name allowlist). Handing off for `Implementation`. |
| 2027-01-01T14:21Z | Developer@Crew1 | Technical Writer@Crew1 | `Implementation` `done @ 43c4385b` (`READ_SCRIPT` and `READ_SCRIPT_CATEGORIES` iterate all stores in `$ol.Session.Stores`/`$ns.Stores` with an Inbox under the shared 50 s budget; `ActorMailStatus` aggregates multiple `ScopeStatus` entries per scope summing `unread`, OR-ing `flagged`, and preserving prior `flagged` when any entry is unchecked and none reports `true`; `MailFacet.ts` comment updated; all 6 modified Needs flipped to `implemented`). Build, `pim` webviews, lint (`0` warnings), 5 Vitest suites (`84/84`), and strict Sphinx (`0` warnings) passed. Handing off for `User Documentation` (`DOC_PIM` / `docs/user guides/pim.md`). |
| 2027-01-01T14:23Z | Technical Writer@Crew1 | Tester@Crew1 | `User Documentation` `done @ 6d31173f` (updated both `"default Inbox"` statements in `docs/user guides/pim.md` to reflect all configured Outlook mailboxes; written from spec/implementation, not live-verified; `DOC_PIM` already includes `REQ_ACTOR_MAIL`/`REQ_PIM_MAILPROVIDER`; `packages/pim-outlook-com/README.md` already states `"directly under the Inbox"` and no other doc hit). Clean Sphinx (`0` warnings) and `extension-readiness-disclosure.test.ts` (`7/7`) passed. Handing off for `Acceptance Testing`. |
| 2027-01-01T14:26Z | Tester@Crew1 | Quality@Crew1 | `Acceptance Testing` `done @ f3e8b3f7` (`npm run lint` passed with 0 warnings; full `npm test` passed: `pretest` compiled all 7 packages and bundled `jarvis-core`, `137/137` files, `2328` passed, `3` skipped; adversarial walkthrough confirmed multi-store `READ_SCRIPT`/`READ_SCRIPT_CATEGORIES`, skipped Inbox-less stores, per-store `EntryID` dedup, shared 50 s budget, and `ActorMailStatus` multi-account aggregation with partial `checked: false`). No live `hw-outlook-com` run performed in `Acceptance Testing` (`User Validation` is open via VSIX build). Handing off for checks. |
| 2027-01-01T14:28Z | Quality@Crew1 | Architect@Crew1 | Round 1: checked Infrastructure Impact and User Documentation against `37d72abf`. Reopened Architecture & Specification, Implementation, and Acceptance Testing for category-mode error isolation and confirmed flags in partial results. No approval for VSIX User Validation or integration yet. |
| 2027-01-01T14:30Z | Architect@Crew1 | Developer@Crew1 | Round 1 `Architecture & Specification` resolved (`done @ 2943e1cf`): `DES_OLK_SCOPEMODE` isolates folder `Restrict` errors per store (only clock budget stops remaining stores); `DES_ACTOR_MAIL` step 4 ORs every confirmed `flagged: true` even when `checked: false` and uses `checked: false` only to keep prior `flagged` on unconfirmed negatives; `DES_PIM_IMAILPROVIDER` `ScopeStatus.account` comment updated to `// account handle`. Handing off for `Implementation` fixes and tests. |
| 2027-01-01T14:32Z | Developer@Crew1 | Tester@Crew1 | Round 1 `Implementation` resolved (`done @ 66576100`): `READ_SCRIPT_CATEGORIES` sets `$storeOver = $true` (not `$overBudget`) on folder `Restrict` errors so healthy later stores still scan; `ActorMailStatus` ORs every `flagged: true` even when `checked: false` and uses `checked: false` only to keep prior `flagged` on unconfirmed negatives; added error-isolation, clock-budget, and cold/warm partial-flag tests; flipped `DES_OLK_SCOPEMODE`, `DES_PIM_IMAILPROVIDER`, and `DES_ACTOR_MAIL` to `implemented`. Build, `pim` webviews, lint (`0` warnings), 3 Vitest suites (`72/72`), and strict Sphinx (`0` warnings) passed. Handing off for `Acceptance Testing`. |
| 2027-01-01T14:37Z | Tester@Crew1 | Quality@Crew1 | Round 2 `Acceptance Testing` `done @ 53383abe` (`npm run lint` passed with 0 warnings; full `npm test` passed: `pretest` compiled all 7 packages and bundled `jarvis-core`, `137/137` files, `2330` passed, `3` skipped; adversarial walkthrough confirmed per-store `Restrict` error isolation, clock-budget cutoff, cold/warm confirmed `flagged: true` on `checked: false` entries, and `DES_PIM_IMAILPROVIDER` comment). No live `hw-outlook-com` run performed in `Acceptance Testing` (`User Validation` is open via VSIX build). Handing off for checks. |
| 2027-01-01T14:39Z | Quality@Crew1 | Developer@Crew1 | Round 2: checked Architecture & Specification at `cd2d534d` and confirmed the original per-store error and partial-flag fixes. Reopened Implementation and Acceptance Testing for folder traversal after the shared cutoff. VSIX User Validation remains pending. |
| 2027-01-01T14:40Z | Developer@Crew1 | Tester@Crew1 | Round 2 `Implementation` resolved (`done @ 500ef168`): moved the `$clock.ElapsedMilliseconds` / `$overBudget` check ahead of `InboxHierarchy $store` in `READ_SCRIPT_CATEGORIES` and added a deterministic assertion that late-store `Folders`/`Items` are never enumerated after cutoff. Build, `pim` webviews, lint (`0` warnings), and 2 Vitest suites (`38/38`) passed. Handing off for `Acceptance Testing`. |
| 2027-01-01T14:42Z | Tester@Crew1 | Quality@Crew1 | Round 3 `Acceptance Testing` `done @ c92b04cb` (`npm run lint` passed with 0 warnings; 3 Vitest suites `72/72` passed; mutation check moving `InboxHierarchy $store` above cutoff failed as expected with `late store folders were enumerated after cutoff`). Prior full-suite `npm test` (`137/137`, `2330` passed, `3` skipped) ran at `607367ef`. No live `hw-outlook-com` run performed in `Acceptance Testing` (`User Validation` is open via VSIX build). Handing off for checks. |
| 2027-01-01T14:45Z | Quality@Crew1 | Quality@Crew1 | Round 3: checked Implementation and Acceptance Testing at `d5383bf1`. All Quality findings are resolved; proceed to User Validation with the two VSIXs from that commit. No integration approval before User acceptance. |
| 2027-01-01T15:25Z | Quality@Crew1 | Project Manager | User accepted the indicators across both Outlook mailboxes using the VSIXs from `d5383bf1`; no mode-specific observations were supplied. Quality approves integration of the verified payload. |
| 2027-01-01T15:26Z | Project Manager | — | Squash-integrated `feature/pim-actor-mail-multi-account` (`25d32e98`) into `development` as `6b138a68` (branch retained), recorded stats (`.syspilot/stats/pim-actor-mail-multi-account-stat.md`), pushed `development`, detached `Crew1` onto `development`, and released `development` and `Crew1`. Closed. |

## Resources

| Resource | Held by | Status |
|---|---|---|
| Crew1 | Project Manager | released |
| `development` | Project Manager | released |

## Intent

**Intent:** Actor tree mail indicators currently appear to reflect only the primary/default Outlook mailbox instead of all configured Outlook mailboxes (K207, User observation 2027-01-01 in the Assistant project). Make the mail indicators cover every configured Outlook mailbox consistently.<br>
**Oracle:** Mail indicators in the Actor tree accurately reflect unread and flagged mail across all configured Outlook mailboxes (not only the primary mailbox); existing single-mailbox behavior and other mail operations remain intact; affected specifications, docs (as needed), automated tests, and strict Sphinx/lint/full-suite checks pass.

## Goals

| Goal | Owner | Oracle | Checked by | Status |
|---|---|---|---|---|
| **Intent & Release** | Project Manager | Intent, Oracle, mode, and feature branch are recorded; User releases the Contract. | User | checked @ 725a4296 |
| **Architecture & Specification** | Architect | The project's impact skill script is authoritative for discovered Need IDs: `### Impact` records the query and a disposition for every reported ID, with directly identified artifacts outside the script's reach recorded separately. Affected Needs/artifacts and architecture match the settled intent; strict docs and graph checks pass. | Quality | checked @ cd2d534d |
| **Design Review** | Developer | One round before `Implementation` (independent of `Infrastructure Impact`, sequential under single-writer `Current responsibility`): `### Design Review` records up to 3 simpler alternatives (or one row reading `"none"` when none are proposed) with what each drops, and Architect records accept/reject decisions with reasons. `n/a (reason)` is reserved for skipping the Goal itself. Exception: checked by Architect rather than Quality. | Architect | checked @ 7bd9e171 |
| **Infrastructure Impact** | Admin | `### Infrastructure & Tooling` records directly confirmed changes or no-change assessments for affected infrastructure and tooling. | Quality | checked @ 37d72abf |
| **Implementation** | Developer | Code/templates realize the specification. | Quality | checked @ d5383bf1 |
| **User Documentation** | Technical Writer | Affected guides and available documentation links are coherent, reviewed, and build cleanly. | Quality | checked @ 37d72abf |
| **Acceptance Testing** | Tester | Domain checks, adversarial unautomated-behavior walkthroughs, and one full-suite gate prove the outcome. | Quality | checked @ d5383bf1 |
| **User Validation** | Quality | Observable outcome is presented from the crew worktree (via VSIX build) and accepted directly by User. | User | checked @ d5383bf1 |
| **Integration & Closure** | Project Manager | All other active Goals are checked; feature is squash-integrated, pushed, statistics recorded, and locks released. | — | done @ 6b138a68 |

## Records

### Impact

Impact query: `python C:\workspace\actor-context\jarvis\skills\syspilot.impact-python\scripts\get_need_links.py <ID> --direction both --depth 1 --no-build --flat` for `<ID>` in `DES_OLK_ACTORMAIL`, `DES_ACTOR_MAIL`, `REQ_ACTOR_MAIL`

| Artifact or Need | Disposition | Rationale | Commit |
|---|---|---|---|
| `REQ_PIM_MAILPROVIDER` | modified (`approved`) | AC-2 updated: `getScopeStatus` covers every configured account of the provider (not only the default account), returning one record per `(account, scope)` pair. | `a8bfc6d3` |
| `DES_PIM_IMAILPROVIDER` | modified (`approved`) | AC-4 updated: `getScopeStatus` covers every configured account with an Inbox (not only the default account). | `a8bfc6d3` |
| `REQ_ACTOR_MAIL` | modified (`approved`) | AC-1 updated: direct child folder of the Inbox of *any configured* mail store (not only the default mail store). | `a8bfc6d3` |
| `DES_ACTOR_MAIL` | modified (`approved`) | Step 4 updated: aggregate multiple `ScopeStatus` entries for the same `scope` within one provider (sum `unread`, OR `flagged`, preserve previous `flagged` when any entry is unchecked and none reports `true`). | `a8bfc6d3` |
| `DES_OLK_ACTORMAIL` | modified (`approved`) | `READ_SCRIPT` iterates every store in `$ol.Session.Stores` with an Inbox under the shared 50 000 ms budget. | `a8bfc6d3` |
| `DES_OLK_SCOPEMODE` | modified (`approved`) | `getScopeStatus(names)` (`READ_SCRIPT_CATEGORIES`) iterates every store in `$ns.Stores` with an Inbox, deduplicating by `EntryID` per store under the shared 50 000 ms budget. | `a8bfc6d3` |
| `DES_MOD_PIM_OLK_PKG` | unchanged (impl) | `packages/pim-outlook-com/src/OutlookActorMail.ts` updated in `Implementation` (no module boundary change). | `—` |
| `DES_MOD_PIM_PKG` | unchanged (impl) | `packages/pim/src/ActorMailStatus.ts` and `packages/pim/src/MailFacet.ts` comment updated in `Implementation` (no module boundary change). | `—` |
| `DOC_PIM` | review (`Technical Writer`) | `docs/user guides/pim.md` checked if it states Actor mail indicators only check the default account. | `—` |
| `DES_ACTOR_SCANNER` | unchanged | Trigger cadence unchanged. | `—` |
| `DES_ACTOR_TREE` | unchanged | Indicator rendering and priority sorting unchanged. | `—` |
| `DES_ENG_ACTORINDICATOR` | unchanged | Core indicator API unchanged. | `—` |
| `DES_ENG_ACTORLIST` | unchanged | Actor list API unchanged. | `—` |
| `DES_OLK_MAILREAD` | unchanged | Mail read operations unaffected. | `—` |
| `DES_OLK_SETTINGS` | unchanged | Settings unaffected. | `—` |
| `DES_OLK_WORKER` | unchanged | Persistent worker execution model unchanged. | `—` |
| `DES_PIM_API` | unchanged | `JarvisPimApi` v2 signatures unchanged (`ScopeStatus` already carries `account`). | `—` |
| `REQ_ACTOR_TREE` | unchanged | Tree behavior unchanged. | `—` |
| `REQ_CFG_SCANINTERVAL` | unchanged | Scan interval unchanged. | `—` |
| `REQ_COM_STATE` | unchanged | Chat state priority unchanged. | `—` |
| `REQ_ENG_ACTORINDICATOR` | unchanged | Core indicator requirement unchanged. | `—` |
| `REQ_ENG_ACTORLIST` | unchanged | Core list requirement unchanged. | `—` |
| `REQ_ENG_ACTORMARK` | unchanged | Recording mark unchanged. | `—` |
| `REQ_EXP_REACTIVECACHE` | unchanged | Refresh-on-change invariant unchanged. | `—` |
| `REQ_OLK_ENABLE` | unchanged | Enable/disable setting unchanged. | `—` |
| `REQ_OLK_SCOPEMODE` | unchanged | Scope mapping semantics unchanged; AC-10 already refers to each requested name without restricting to the default store. | `—` |
| `REQ_OLK_SCOPESYNC` | unchanged | `onNames?.(scopes)` behavior unchanged. | `—` |
| `REQ_OLK_WORKER` | unchanged | Worker contract unchanged. | `—` |
| `REQ_PIM_API` | unchanged | Public API contract unchanged. | `—` |
| `US_ACTOR_MAIL` | unchanged | User story outcome unchanged (multi-mailbox coverage fulfills existing intent). | `—` |
| `packages/pim-outlook-com/src/OutlookActorMail.ts` | outside script reach (`Developer`) | Iterate `$ns.Stores` (skipping stores without an Inbox) in both `READ_SCRIPT` and `READ_SCRIPT_CATEGORIES` under the shared `FLAG_BUDGET_MS`. | `—` |
| `packages/pim/src/ActorMailStatus.ts` | outside script reach (`Developer`) | Aggregate multiple `ScopeStatus` entries per `scope` within one provider instead of overwriting in `current.set(status.scope, ...)`. | `—` |
| `packages/pim/src/MailFacet.ts` | outside script reach (`Developer`) | Update `ScopeStatus.account` comment from `// the default account` to `// account handle`. | `—` |
| `src/tests/pim-actor-mail-indicators.test.ts`, `src/tests/actor-mail.test.ts` | outside script reach (`Developer`) | Add tests for multi-store `READ_SCRIPT`/`READ_SCRIPT_CATEGORIES` and multi-account `ScopeStatus` aggregation in `ActorMailStatus` (including partial `checked: false`). | `—` |

### Architecture Decision Records (ADR)

| Decision | Rationale | Commit |
|---|---|---|
| Return one `ScopeStatus` per `(account, scope)` from `getScopeStatus` across all stores with an Inbox, and aggregate per `scope` inside `ActorMailStatus`. | `ScopeStatus` already carries `account` (zero breaking change to `JarvisPimApi` v2), works automatically for any multi-account mail provider, and fixes the latent `current.set(status.scope, ...)` overwrite bug in `ActorMailStatus.ts`. | `a8bfc6d3` |

### Design Decision Records (DDR)

| Decision | Rationale | Commit |
|---|---|---|
| Aggregate per-provider entries for the same `scope` by summing `unread` and OR-ing every confirmed `flagged: true` (including on `checked: false` entries); if any entry has `checked: false` and none reports `flagged: true`, OR with the provider's previous `flagged` value for that `scope`. Isolate per-store folder query errors in `READ_SCRIPT_CATEGORIES` so only the shared clock stops remaining stores. | Ensures a failing flag lookup on one store never clears a known flag, never skips later healthy stores, and never discards a flag already confirmed in a partial scan. | `2943e1cf` |

### Design Review

| Suggestion | Drops | Architect decision | Reason | Commit |
|---|---|---|---|---|
| none | — | accepted | Reviewed `REQ_PIM_MAILPROVIDER`, `DES_PIM_IMAILPROVIDER`, `REQ_ACTOR_MAIL`, `DES_ACTOR_MAIL`, `DES_OLK_ACTORMAIL`, `DES_OLK_SCOPEMODE`, `OutlookActorMail.ts`, `ActorMailStatus.ts`, and `MailFacet.ts`. Reusing `ScopeStatus.account` avoids any `JarvisPimApi` v2 break, and aggregating per scope with `checked: false` fallback keeps edits minimal and handles partial failures cleanly. | `7bd9e171` |

### Infrastructure & Tooling

| Surface | Change or assessment | Rationale | Commit |
|---|---|---|---|
| Repository infra (`.github`, `.gitignore`, `packages/*/build.js`, `scripts`) | none | Empty `git diff 725a4296 HEAD --stat -- .github .gitignore packages scripts`; all planned edits target existing tracked files already reached by `build.js` bundles and `release.yml` packaging. | `—` |
| Source & test pins (`src/tests/pim-actor-mail-indicators.test.ts`, `src/tests/actor-mail.test.ts`) | none (pins flagged) | `pim-actor-mail-indicators.test.ts` asserts `expect(READ_SCRIPT).toContain('$ol.Session.GetDefaultFolder(6)')`, replaces `ElapsedMilliseconds -lt 50000`, and mocks only `$session.GetDefaultFolder` in `FAKE` (needs `Stores`). `actor-mail.test.ts` asserts `GetDefaultFolder(6)` once and checks a member-name allowlist in `READ_SCRIPT` (`Stores`, `StoreID`, etc.). | `—` |
| Manifest & API (`packages/pim/package.json`, `JarvisPimApi`) | none | No new tool, action, setting, command, or API signature change (`ScopeStatus` already carries `account`). | `—` |
| Host test environment (`hw-outlook-com`) | not acquired | No infrastructure change or live probe needed for `Infrastructure Impact` (`User Validation` is open via VSIX build). | `—` |

### Verification

| Owner | Command, walkthrough, or review | Outcome | Commit |
|---|---|---|---|
| Architect | `.\docs\build.ps1 -Clean` | Passed (`0` warnings, `3311` needs/s validated, all sphinx-needs checks passed) | `a8bfc6d3` |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` | Passed (`3` files, `24/24` tests) | `a8bfc6d3` |
| Admin | `npm run compile:packages; npm run lint; npx vitest run src/tests/pim-actor-mail-indicators.test.ts src/tests/actor-mail.test.ts src/tests/pim-provider-api.test.ts src/tests/manifest-invariant.test.ts` + `npx vitest run src/tests/outlook-scope-sync.test.ts` | Passed (all 7 packages compiled, `eslint --max-warnings=0`, `4` files / `70/70` + `1` file / `11/11` tests) | `45458932` |
| Developer | `npm run compile:packages; node packages/pim/webview-build.js; npm run lint` | Passed (all 7 packages compiled, `pim` webviews rebuilt, `eslint --max-warnings=0`) | `43c4385b` |
| Developer | `npx vitest run src/tests/pim-actor-mail-indicators.test.ts src/tests/actor-mail.test.ts src/tests/outlook-scope-sync.test.ts src/tests/pim-provider-api.test.ts src/tests/manifest-invariant.test.ts` | Passed (`5` files, `84/84` tests after fixing `CATEGORY_PREFIX` in the new `READ_SCRIPT_CATEGORIES` fake test and re-running `pim-actor-mail-indicators.test.ts` `26/26`; covers multi-store `READ_SCRIPT`/`READ_SCRIPT_CATEGORIES`, skipped Inbox-less stores, per-store `EntryID` dedup, and `ActorMailStatus` multi-account aggregation incl. partial `checked: false`) | `43c4385b` |
| Developer | `.\docs\build.ps1 -Clean` | Passed (`0` warnings, `3137` needs/s validated, all sphinx-needs checks passed) | `43c4385b` |
| Technical Writer | `.\docs\build.ps1 -Clean *> $env:TEMP\docbuild-k207-actor-mail.log` | Passed (exit `0`, `0` warnings, all sphinx-needs checks passed including `doc_lacks_includes`) | `6d31173f` |
| Technical Writer | `npx vitest run src/tests/extension-readiness-disclosure.test.ts` | Passed (`1` file, `7/7` tests) | `6d31173f` |
| Tester | `npm run lint`; `npm test` (note: a parallel `npm run build` hit transient `EPERM` on `packages/pim/out` while `pretest` ran `clean.js` concurrently) | Passed (`eslint --max-warnings=0`; `pretest` compiled all `7` packages and bundled `jarvis-core`; `137/137` files, `2328` passed, `3` skipped, `118.36s`) | `adf9abc0` |
| Tester | Adversarial walkthrough (`OutlookActorMail.ts`, `ActorMailStatus.ts`, `MailFacet.ts`, `docs/user guides/pim.md`, `actor-mail.test.ts`, `pim-actor-mail-indicators.test.ts`) | Verified `READ_SCRIPT` iterates `$ol.Session.Stores`, skips stores where `GetDefaultFolder(6)` throws or returns `$null`, shares the 50 s `$clock` budget, and emits `account = [string]$store.StoreID`; `READ_SCRIPT_CATEGORIES` iterates `$ns.Stores`, skips stores without an Inbox, resets `$seen = @{}` per store, and propagates `$overBudget` to remaining stores as `checked = false`; `ActorMailStatus` sums `unread`, ORs `flagged`, and preserves per-provider `previous?.get(scope)?.flagged` only when at least one entry is unchecked and none reports `flagged: true`; `docs/user guides/pim.md` matches the multi-mailbox behavior. No live `hw-outlook-com` run performed in `Acceptance Testing` (`User Validation` is open via VSIX build). | `adf9abc0` |
| Quality@Crew1 | `npm run lint`; compare Tester revision to handoff; parse Contract tables | Lint passed with zero warnings. Tester’s `adf9abc0` matches the current product/spec/test content. Repaired the four-column Infrastructure table delimiters. | `37d72abf` |
| Quality@Crew1 | Read-only synthetic two-store PowerShell probe of actual `READ_SCRIPT_CATEGORIES`; change only the folder-query catch in memory for comparison | A `Restrict` error in the first store caused the healthy second store to report zero unread, no flag and `checked: false`. Limiting the error to its store returned one unread, a flag and `checked: true` for the healthy store. No mailbox or production file changed. | `37d72abf` |
| Quality@Crew1 | Exact recorded Impact queries; Needs check `--mode verification-only --base bb66b1ef`; MECE `same-document` and Trace `both`, depth 1, on six changed Needs in Impact order | All 30 recorded IDs matched the export, including roots; Needs check exited 0. No structural findings (MECE peers 22/23/22/23/13/13; Trace neighborhood nodes 19/12/18/13/10/11). Structured coverage unavailable; focused semantic review found the conflicts below. No live Outlook run or VSIX validation. | `37d72abf` |
| Architect | `.\docs\build.ps1 -Clean` (Round 1 fix) | Passed (`0` warnings, `1416` needs/s validated, all sphinx-needs checks passed) | `2943e1cf` |
| Architect | `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts` (Round 1 fix) | Passed (`3` files, `24/24` tests) | `2943e1cf` |
| Developer | `npm run compile:packages; node packages/pim/webview-build.js; npm run lint; npx vitest run src/tests/pim-actor-mail-indicators.test.ts src/tests/actor-mail.test.ts src/tests/outlook-scope-sync.test.ts; .\docs\build.ps1 -Clean` | Passed (Round 1 fix: all 7 packages compiled, `pim` webviews rebuilt, `eslint --max-warnings=0`, `3` files / `72/72` tests incl. per-store `Restrict` error isolation, clock-budget cutoff, and cold/warm partial `flagged: true`; strict Sphinx `0` warnings) | `66576100` |
| Tester | `npm run lint`; `npm test` (Round 2) | Passed (`eslint --max-warnings=0`; `pretest` compiled all `7` packages and bundled `jarvis-core`; `137/137` files, `2330` passed, `3` skipped, `152.03s`) | `607367ef` |
| Tester | Adversarial walkthrough (Round 2, `OutlookActorMail.ts`, `ActorMailStatus.ts`, `spec_olk.rst`, `spec_pim.rst`, `actor-mail.test.ts`, `pim-actor-mail-indicators.test.ts`) | Verified `READ_SCRIPT_CATEGORIES` sets only `$storeOver = $true` on folder `Restrict` error (healthy subsequent stores still scan) and sets both `$overBudget` and `$storeOver` on clock-budget exhaustion (remaining stores report `checked: false`); `ActorMailStatus` ORs every confirmed `flagged: true` including on `checked: false` entries (cold and warm) and uses `checked: false` only to keep per-provider prior `flagged` on unconfirmed negatives; `DES_PIM_IMAILPROVIDER` comment updated to `// account handle`. No live `hw-outlook-com` run performed in `Acceptance Testing` (`User Validation` is open via VSIX build). | `607367ef` |
| Quality@Crew1 | `npm run lint`; `npx --no-install vitest run src/tests/actor-mail.test.ts src/tests/pim-actor-mail-indicators.test.ts`; compare Tester source revision | Passed (0 warnings; 61/61 tests). The full-suite revision `607367ef` has no product, test or spec delta to this handoff. | `cd2d534d` |
| Quality@Crew1 | Recorded Impact queries; Needs check `--mode verification-only --base bb66b1ef`; MECE `same-document` and Trace `both`, depth 1, on `DES_OLK_SCOPEMODE`, `DES_ACTOR_MAIL`, `DES_PIM_IMAILPROVIDER` | All 30 Impact IDs matched; Needs check exited 0. No structural findings (peer counts 13/23/23; Trace nodes 11/13/12). Structured coverage unavailable. Revised designs agree on the partial-result contract; runtime cutoff discrepancy below. | `cd2d534d` |
| Quality@Crew1 | Synthetic PowerShell probe of actual category script; deterministic clock predicate and observable late-mailbox `Folders` access | The slow first-store query triggered the cutoff; the later store returned `checked: false` but its hierarchy was still read. An in-memory guard before hierarchy traversal eliminated that read with the same result rows. No mailbox or production file changed. | `cd2d534d` |
| Developer | `npm run compile:packages; node packages/pim/webview-build.js; npm run lint; npx vitest run src/tests/pim-actor-mail-indicators.test.ts src/tests/outlook-scope-sync.test.ts` | Passed (Round 2 fix: all 7 packages compiled, `pim` webviews rebuilt, `eslint --max-warnings=0`, `2` files / `38/38` tests incl. deterministic assertion that late-store `Folders`/`Items` are not read after cutoff) | `500ef168` |
| Tester | `npm run lint`; `npx vitest run src/tests/pim-actor-mail-indicators.test.ts src/tests/actor-mail.test.ts src/tests/outlook-scope-sync.test.ts` (Round 3) | Passed (`eslint --max-warnings=0`; `3` files, `72/72` tests, `9.84s`). Prior full-suite `npm test` (`137/137` files, `2330` passed, `3` skipped) ran at `607367ef` (only `OutlookActorMail.ts` guard move and `pim-actor-mail-indicators.test.ts` assertion changed since). | `89874da3` |
| Tester | Throwaway mutation script moving `InboxHierarchy $store` back above the cutoff check in `OutlookActorMail.ts` (restored in `finally`) | Failed as expected (`exit 1`, `late store folders were enumerated after cutoff`), proving the deterministic test catches post-cutoff folder traversal. `git status` clean afterward. No live `hw-outlook-com` run performed in `Acceptance Testing` (`User Validation` is open via VSIX build). | `89874da3` |
| Quality@Crew1 | `npm test`; `npm run lint`; Needs check `--mode verification-only --base bb66b1ef` | Passed on the final payload (137 files, 2330 passed, 3 skipped; lint zero warnings; Needs check exit 0). Verified the cutoff precedes hierarchy traversal and reviewed the late-store access assertion and mutation evidence. Spec and Impact inputs unchanged from Round 2; no live Outlook run. | `d5383bf1` |
| Quality@Crew1 | Fresh clone: `npm ci --no-audit --no-fund`; `npm run compile:packages`; `npm run package --workspace <name> -- --out <file>` for `jarvis-pim` and `jarvis-pim-outlook-com` | Passed. Verified archive integrity, extension identities/dependencies, manifest icons, packaged entry-point and relevant compiled module bytes, partial-flag aggregation, and cutoff order in the actual category scanner. SHA-256: PIM `4720b1ae62f5e76b00b2d84756f8c8f112dc043fc78d89fb8e89ca851bb32923`; Outlook COM `5cc0a3787e836b67ac9faf8c6d25a7552493dcda819c1698edb939db39a8e886`. | `d5383bf1` |
| User | VSIX User Validation for Actor mail indicators across two classic Outlook mailboxes | Accepted: indicators for both mailboxes are correct. No mode-specific observations were supplied; no separate claim for categories mode. | `d5383bf1` |

### Findings & Final Approval

| Round | Severity | Goal | Owner | Finding or approval | Commit |
|---|---|---|---|---|---|
| 1 | major | Implementation / Acceptance Testing | Developer@Crew1 / Tester@Crew1 | Resolved @ `66576100`: a folder `Restrict` error no longer sets the global stop before the deadline; the two-store regression confirms a healthy later store contributes. Post-cutoff folder traversal is tracked separately below. | `37d72abf` |
| 1 | major | Architecture & Specification / Implementation / Acceptance Testing | Architect@Crew1 / Developer@Crew1 / Tester@Crew1 | Resolved @ `66576100`: `DES_ACTOR_MAIL` and aggregation preserve every confirmed positive even when incomplete; cold/warm tests confirm it. An unchecked negative retains the previous flag. | `37d72abf` |
| 1 | minor | Architecture & Specification | Architect@Crew1 | Resolved @ `2943e1cf`: the `ScopeStatus.account` example now describes the account handle, not the default account. | `37d72abf` |
| 2 | major | Implementation / Acceptance Testing | Developer@Crew1 / Tester@Crew1 | resolved @ `500ef168`: the clock and shared-stop guard precede hierarchy traversal; later stores still emit unchecked rows without folder or item enumeration. The fixture detects traversal and the mutation restored the expected failure. No mailbox writes. | `cd2d534d` |
| 3 | — | Final Approval | Quality@Crew1 | Proceed to integration. No open Quality findings; User accepted both-mailbox indicators with the verified VSIXs. | `d5383bf1` |
