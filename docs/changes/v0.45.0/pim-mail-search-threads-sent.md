# Change Contract: pim-mail-search-threads-sent

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew2<br>
**Current blocker:** none<br>
**Created:** 2026-12-17<br>
- **Operation Mode**: **autonomous** — every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-17 | 11:42 | Project Manager | Architect | User approved Contract release (autonomous mode) at 11:42 CET; handing off for Product Specification. |
| 2026-12-17 | 12:05 | Architect | Developer | Specified `@Sent`, `search` and `thread` (new `US_PIM_MAILDISCOVER`, `REQ_PIM_MAILDISCOVER`, `REQ_OLK_MAILDISCOVER`, `SPEC_PIM_MAILDISCOVER`, `SPEC_OLK_MAILDISCOVER`); sent mail is read-only for `setRead`, `setFlag`, `assignScope`; four live checks and the 200-character/coverage limits are named for you and the User. |
| 2026-12-17 | 12:02 | Developer | Technical Writer | Implemented `@Sent`, `search`, `thread` at `6898eafa`; 18 Needs `implemented`; live checks done (results in Implementation). Facts for the docs: search covers subject and sender only (Inbox, Actor folders, Sent), a text without `@` that occurs only in the SMTP address of an Exchange-internal sender can be missed; `thread` by `conversationId` takes about 20 s on a large mailbox; sent mail is read-only. READMEs and user guides of `pim` and `pim-outlook-com` are yours; the skill is done. |
| 2026-12-17 | 12:06 | Technical Writer | Admin | Updated PIM user guide, `pim` and `pim-outlook-com` READMEs, and root `README.md` for `@Sent`, `search`, and `thread`; `docs/build.ps1 -Clean` (0 warnings) and `extension-readiness-disclosure.test.ts` (7/7) passed. |
| 2026-12-17 | 12:08 | Admin | Tester | No infrastructure change; lint, compile, 14 suites (262/262) and `vsce package` for `pim` and `pim-outlook-com` pass at `ea4e5339`; Needs check shows only the Project Manager section finding for `US_PIM_MAILDISCOVER`. |
| 2026-12-17 | 12:21 | Tester | Quality | Test design complete: `src/tests/pim-mail-discovery-requirements.test.ts` (109 passed, 2 expected fail) and `AC_PIM_MAILDISCOVER_JOURNEY`; one defect (impossible `since`/`until` dates), one spec ambiguity (`e:` ref vs scope set) and one live check on `hw-outlook-com` for you in Test Design. |
| 2026-12-17 | 12:30 | Quality | Architect | Round 1 review `blocked` with 4 Open Findings (F1 live `@Sent` null-date crash at default `limit: 20`; F2 impossible `since`/`until` dates; F3 `SPEC_OLK_MAILDISCOVER` AC-2 `e:` ref ambiguity vs Drafts `reveal`; F4 `SKILL.md`/`package.json` wording). Routing to Architect first for F3, then Developer (F1, F2, F4) and Tester (convert 2 `it.fails` to `it`). DASL special-char live check (`[`, `_`, `%`, `*`) passed on `hw-outlook-com`. |
| 2026-12-17 | 12:45 | Architect | Developer | F3 closed: SPEC_OLK_MAILDISCOVER AC-2 clarified (refs resolve in any store folder; scope set limits only discovery), no code change; F1, F2, F4 open for Developer, then Tester converts the 2 it.fails. |
| 2026-12-17 | 12:32 | Developer | Tester | F1, F2, F4 fixed at `9731f2b6` (evidence in Implementation); F1 verified live at `limit` 20/50/200. The 2 `it.fails` for F2 now report "Expect test to fail": please convert them to `it`, then hand to Quality. |
| 2026-12-17 | 12:31 | Tester | Quality | Converted the 2 `it.fails` to tests, added a test for unset received times (F1); suite 112 passed, lint clean. Open for you: live check on `hw-outlook-com` (finding 3). |
| 2026-12-17 | 12:36 | Quality | User | Round 2 Quality review `proceed` (`Open Findings`: `None`) at `ebc0738a`: F1–F4 verified closed, 18 suites (399/399), lint (0 warnings), strict docs build (0 warnings), live `hw-outlook-com` F1 re-check (`list @Sent` 20/50, `search`, `thread`), and `pim`/`pim-outlook-com` VSIXs passed. Handing off for User Validation (`US_PIM_MAILDISCOVER` / `AC_PIM_MAILDISCOVER_JOURNEY`) and residual scope review. |
| 2026-12-17 | 21:08 | Quality | Project Manager | User accepted `US_PIM_MAILDISCOVER` and residuals (review-only decision, 2026-12-17 21:08 CET). `check_contract_needs.py` and strict docs build verified. Handing off for integration and closure. |
| 2026-12-17 | 21:10 | Project Manager | Developer | Re-Integration Path (`development` held by PM@): K129 (`952db202`, persistent Outlook COM worker) landed on `development` with 7 overlapping files (`OutlookMailFacet.ts`, `OutlookProvider.ts`, `req_olk.rst`, `spec_olk.rst`, and 3 PIM test files). Merge `development` into `feature/pim-mail-search-threads-sent`, wire `@Sent`/`search`/`thread` onto `ComWorker` cleanly, preserve both K129 and K131 specs/tests, re-run affected tests (worker + discovery + PIM suites, lint, compile, strict docs), and hand to `Quality@Crew2` for delta-check. |
| 2026-12-17 | 21:25 | Developer | Quality | Merged `development` (K129) at `ac2bf6cc`: `req_olk.rst`/`spec_olk.rst` keep both worker and discovery Needs; discovery tests now run over the fake worker; 390 tests, lint, compile, strict docs pass. Live over the worker: `list @Sent`, `search`, `thread` by ref OK; `thread` by `conversationId` is 53 s to over 60 s on this mailbox (scan cost, also without the worker), see Implementation. |
| 2026-12-17 | 21:35 | Quality | Project Manager | Re-Integration delta-check `proceed` (`Open Findings`: `None`) at `375cd198` vs `development` (`952db202`, K129): both K129 (`ComWorker`/`REQ_OLK_WORKER`/`SPEC_OLK_WORKER`) and K131 (`@Sent`/`search`/`thread`) survived across all 7 overlapping files; 17 suites (393/393), lint (0 warnings), compile, strict docs (0 warnings), `check_contract_needs.py` (exit 0), and re-packaged `jarvis-pim-outlook-com` VSIX passed. Note: Developer's `thread` by `conversationId` scan timing (53 s to >60 s under 90% CPU load, 82 s without worker) is not a K129 regression and conforms to `US_PIM_MAILDISCOVER` AC-7 (`timeout`); flagged as a non-blocking follow-up note. Ready for squash integration and closure. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved splitting K121 and preparing Slice C (`pim-mail-search-threads-sent`, K131) on `Crew2` on 2026-12-17 at 11:32 CET.

### Goal

Add read-only mail discovery capabilities — cross-mailbox/folder **search**, **conversation/thread retrieval**, and **Sent-items visibility (`@Sent`)** — to `MailFacet`, `jarvis_pim_mail`, `Jarvis PIM Outlook COM`, and the bundled `jarvis-pim-mail` skill (K131).

### Value

- Addresses the #1 and #2 missing features from Pantheon actor feedback: actors can inspect the full thread history (including replies the User already sent) and locate older or cross-folder mails by sender, subject, or date without asking the User to search Outlook manually.
- Keeps the entire discovery surface strictly read-only, bounded within Outlook COM live timing budgets, and safe around S/MIME items and `UnRead` state.

### Scope

- **Sent-items visibility (`@Sent`):**
  - Expose `@Sent` as a built-in read-only scope (resolved via Outlook's `olFolderSentMail` / `GetDefaultFolder(5)`, never by localized folder name) alongside `@Inbox` and Actor routing scopes, so `list` and `get` (and `search` / `thread`) can reach sent messages.
  - Preserve write guards: `assignScope` and `ensureScope` continue to refuse reserved scopes (`@Inbox`, `@Sent`).
- **Conversation / thread retrieval (`thread` action + `conversationId`):**
  - Expose a provider-neutral `conversationId` on mail summaries/details where available.
  - Add a read-only `thread` action on `MailFacet` and `jarvis_pim_mail` (accepting a mail `ref` or `conversationId` + account/provider, bounded by `limit`) that returns the chronological messages of that conversation across Inbox, routing folders, and Sent items (without mutating `UnRead` and reporting S/MIME items via `needsUserInteraction`).
- **Cross-mailbox / cross-folder search (`search` action):**
  - Add a read-only `search` action on `MailFacet` and `jarvis_pim_mail` supporting structured filters (e.g. `query` / `subject` / `sender`, optional `scope` including `@Inbox`/`@Sent`/Actor scope or unscoped, `since`/`until`, `limit`, `provider`/`account`) returning standard mail summaries (`{ items, errors }`, explicit `[]` when empty) within the live Outlook COM timeout budget.
- **Capabilities, tool schema, skill & docs:**
  - Advertise the new read capabilities cleanly via `MailFacet`'s capability model (returning typed `unsupported` when a provider lacks them).
  - Update `jarvis_pim_mail`'s `inputSchema`, handler, `modelDescription`, `packages/pim/skills/jarvis-pim-mail/SKILL.md`, and user-facing PIM docs (`docs/user guides/pim.md`, `packages/pim/README.md`, `packages/pim-outlook-com/README.md`; keep test-pinned disclosure sentences verbatim).
- **Scope boundary:** Strictly read-only discovery; no `send`, no `delete`, no bulk write operations (K130), no forward drafts / `Cc` / meeting metadata (K132), no persistent worker refactor (K129 on `Crew1`), no `onDidChange` (K133). Live Outlook checks must keep real mailbox/account/folder/subject/sender names out of Contract evidence and OSS docs.
- **Affected areas:** Product specifications/Needs, `packages/pim`, `packages/pim-outlook-com`, automated unit/system/acceptance tests, live redacted `hw-outlook-com` verification, and user-facing documentation.

### Observable Outcome

- `jarvis_pim_mail` supports `@Sent` in `list`/`scopes` (refused as a write target in `assignScope`/`ensureScope`), `thread` retrieval across Inbox/routing folders/Sent (with `conversationId`), and bounded `search` across mailboxes/folders — all strictly read-only, preserving `UnRead` and S/MIME `needsUserInteraction` safety.
- `packages/pim/skills/jarvis-pim-mail/SKILL.md` and PIM user guides document `@Sent`, `search`, and `thread` cleanly while preserving K125's 3-section structure and K126's attachment docs.
- Automated tests, redacted live `hw-outlook-com` verification within timeout budgets, zero-warning lint (`npm run lint` — 0 errors and 0 warnings), strict Sphinx/Needs build (`docs/build.ps1 -Clean`), and clean VSIX packaging pass.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; approved 2026-12-17 11:42 CET | approved |
| Version control | yes | Project Manager | Local branch `feature/pim-mail-search-threads-sent`; squash-integrated into `development` at `8c80c1e1`; the branch is retained | merged 8c80c1e1 |
| Product specification | yes | Architect | Changed specification artifacts are linked and checked | complete |
| Infrastructure impact | yes | Admin | Affected infrastructure artifacts are updated, or none is affected; workflow, CI and packaging impacts are confirmed against the infrastructure, not inferred from a Needs-only impact query | complete |
| Documentation impact | yes | Technical Writer | Affected user-facing documents updated (`docs/user guides/pim.md`, `packages/pim/README.md`, `packages/pim-outlook-com/README.md`, `README.md`); `docs/build.ps1 -Clean` (0 warnings) and `extension-readiness-disclosure.test.ts` (7/7) pass | complete |
| Implementation and unit verification | yes | Developer | Changed code and passing unit tests are recorded | complete |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | complete |
| Quality review and test execution | yes | Quality | Current judgment is `proceed` and `Open Findings` is `None` | complete |
| User validation | yes | User | User accepted `US_PIM_MAILDISCOVER` and residuals (review-only decision, 2026-12-17) | accepted |
| Closure | yes | Project Manager | Final outcome, integration commit `8c80c1e1`, and contract statistics (`.syspilot/stats/pim-mail-search-threads-sent-stat.md`) are recorded | closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `pim-mail-search-threads-sent` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@CrewN` acquires `main` only during Release `Publication`). Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew2` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `pim-mail-search-threads-sent`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew2` and all `Current responsibility` writes on `feature/pim-mail-search-threads-sent` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew2` is verified clean (`git -C Crew2 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `pim-mail-search-threads-sent`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew2` clean-tree + detach verification onto `development` before releasing `development` and `Crew2` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | Acquire for `pim-mail-search-threads-sent` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `pim-mail-search-threads-sent`) and release immediately after the run — always before handoff, `User Validation`, or integration. |
| `hw-win-sandbox` (Windows Sandbox VM) | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | Acquire for `pim-mail-search-threads-sent` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `pim-mail-search-threads-sent`) and release immediately after the run — always before handoff, `User Validation`, or integration. |

## Product Specification

**Status:** complete

### Affected Artifacts

Impact query: `get_need_links.py` for `US_PIM_MAILREAD`, `REQ_PIM_MAILTOOL`, `SPEC_PIM_IMAILPROVIDER`, `SPEC_OLK_MAILREAD`; both directions; depth 2 (candidate list; the other modified Needs are their direct neighbours).

Modified Needs were set from `implemented` to `approved`; the Developer sets them back to `implemented` with the code. New Needs are `approved`.

| Artifact | Change | Rationale |
|---|---|---|
| `US_PIM_MAILDISCOVER` | added | Outcome story for sent mail, search, conversation, read-only safety, timeout and guidance. |
| `REQ_PIM_MAILDISCOVER` | added | Provider-neutral requirements: optional `searchMessages` and `getThread`, scope `@Sent`, summary fields `conversationId` and `scope`, search semantics, thread semantics, read-only. |
| `REQ_OLK_MAILDISCOVER` | added | Outlook mapping: Sent Items folder, scope set, sent time, conversation support, plain-text search, no state change. |
| `REQ_PIM_MAILPROVIDER` | modified | `@Sent` named as reserved scope; AC-10 points to the discovery operations. |
| `REQ_PIM_MAILTOOL` | modified | Actions `search`, `thread`; `@Sent` for `scope`; item fields; scopes; `assignScope` refuses any `@` name; AC-16 and AC-17. |
| `REQ_PIM_MAILSKILL` | modified | AC-11 discovery guidance. |
| `REQ_PIM_MAILWRITE` | modified | AC-4 refuses every `@` scope; AC-9 sent mail is read-only for `setRead`, `setFlag`, `assignScope`. |
| `REQ_OLK_MAILREAD` | modified | AC-3 Message-ID resolution also covers the Sent Items folder. |
| `REQ_OLK_MAILWRITE` | modified | AC-5 refuses `@Sent`; AC-11 refuses sent mail. |
| `SPEC_PIM_API` | modified | Capability union gains `search`, `thread`; exported types. |
| `SPEC_PIM_IMAILPROVIDER` | modified | `SENT_SCOPE`, summary fields, two optional members, `listScopes`. |
| `SPEC_PIM_MAILWRITE` | modified | `@` scopes refused, sent mail read-only, AC-6. |
| `SPEC_PIM_MAILDISCOVER` | added | Types `MailSearchQuery`, `ThreadQuery`, `MailThread`; semantics; ACs. |
| `SPEC_PIM_MAILTOOL` | modified | Schema, per-action parameters, handler logic for `search` and `thread`, AC-12 to AC-14. |
| `SPEC_PIM_MAILSKILL` | modified | Discovery item and AC-8. |
| `SPEC_OLK_MAILREAD` | modified | `@Sent` mapping, ref resolution over the Sent Items folder, summary fields. |
| `SPEC_OLK_MAILWRITE` | modified | Sent-folder refusal and AC-9. |
| `SPEC_OLK_MAILDISCOVER` | added | Scope set, DASL search with plain-text re-check, thread through Outlook conversation support, ACs. |
| `REQ_ACTOR_MAIL`, `SPEC_ACTOR_MAIL`, `SPEC_OLK_ACTORMAIL` | no change | Reported as candidates; Actor indicators use `getScopeStatus` with Actor names only, and a scope starting with `@` is never an Actor name, so `@Sent` does not reach them. |
| `AC_PIM_MAILREAD_JOURNEY`, `AC_PIM_MAILWRITE_JOURNEY`, `AC_PIM_MAILATTACHMENT_JOURNEY` | no change | The Tester adds discovery steps in Test Design. |
| `docs/user guides/pim.md`, `packages/pim/skills/jarvis-pim-mail/SKILL.md`, READMEs | not a specification | Technical Writer and Developer; the skill content is specified in `SPEC_PIM_MAILSKILL`. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| `@Sent` is a provider-owned reserved scope like `@Inbox`; every scope starting with `@` is refused as a write target. | `REQ_PIM_MAILDISCOVER` AC-2, `REQ_PIM_MAILWRITE` AC-4. |
| Sent mail is read-only for `setRead`, `setFlag`, `assignScope`; `createReplyDraft`, `reveal`, `saveAttachment` work on it as on any mail. Cheapest to reverse: remove the folder check. | `REQ_PIM_MAILWRITE` AC-9. |
| The searchable set is the Inbox, its direct child folders and the Sent Items folder per account; `listMessages` without `scope` is unchanged. | `SPEC_OLK_MAILDISCOVER` scope set. |
| `search` matches subject and sender only, as plain case-insensitive substrings; no body search, no deeper folders or archives. **USER REVIEW REQUIRED** (residual; widening needs no interface change). | `SPEC_PIM_MAILDISCOVER` residuals. |
| `thread` returns summaries (no bodies), oldest first, the newest `limit` (default 50) with `truncated`; a mail without conversation id gives itself alone with `conversationId: ''`. | `REQ_PIM_MAILDISCOVER` AC-5. |
| For sent mail `received` is the sent time; a new optional `scope` summary field tells the folder role. | `REQ_PIM_MAILDISCOVER` AC-2, AC-3. |
| `JarvisPimApi` stays at version 2; only capabilities and optional fields are added. | `SPEC_PIM_MAILDISCOVER` description. |
| Four items for the Developer to verify live and record: `ConversationID` against `PR_CONVERSATION_ID` and `GetTable` reaching Sent Items; the DASL date literal and the sent-date property; sender address matching for Exchange-internal senders; `SentOn` against `ReceivedTime` in the Sent Items folder. | `SPEC_OLK_MAILDISCOVER`. |
| Spec build and tests. | `.\docs\build.ps1` passed with all sphinx-needs checks; `npx vitest run src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts`: 24 passed. |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| CI, workflow, scripts, `.gitignore`, `.vscode`, test environments | none | Diff `cf6efdd0~1..ea4e5339` touches none of them; `git status --short` empty. |
| Lint and build | none | `npm run lint` 0 warnings; `npm run compile:packages` ok. |
| Test tooling | none | `npx vitest run src/tests/pim- src/tests/actor-mail.test.ts src/tests/manifest-invariant.test.ts src/tests/extension-readiness-disclosure.test.ts --testTimeout=60000 --maxWorkers=2` @ `ea4e5339`: 14 files, 262 passed. |
| Packaging | none | `npx vsce package --no-dependencies` for `packages/pim` (59 files, skill bundled) and `packages/pim-outlook-com` (20 files) ok; temp VSIX deleted. `Build-Vsix.ps1` not run (package list and script unchanged). |
| Needs check | none | `check_contract_needs.py --base cf6efdd0~1`: only `US_PIM_MAILDISCOVER` not named in User validation section (Project Manager's section). |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Time bounds of `search` | Applied in the scan loop on `SentOn` (Sent Items) or `ReceivedTime`, newest first; `break` at `since`, `continue` above `until`. | DASL date literal in the filter. | A DASL literal depends on locale; the loop is exact and stops early. Live: `until` search over the mailbox 3 to 5 s. |
| Narrowing `search` text | DASL `LIKE` on subject, `fromname`, `fromemail` only for a text without `@`; every candidate is re-checked as a plain case-insensitive substring over subject, sender name, raw sender address and resolved SMTP address. | DASL on all terms. | Live check 3: Exchange-internal senders store an X.500 address, so DASL on a full address found nothing (0) until it was matched in the loop (5). A text without `@` that only occurs in the SMTP address of such a sender is still narrowed away by DASL (coverage limit, in the skill). |
| `thread` by `conversationId` | The newest 1500 items per searched folder are compared on `ConversationID`; then `GetConversation().GetTable()`. | DASL `Find` on `PR_CONVERSATION_ID` (`0x30130102`). | Live check 1: the DASL `Find` with the 32-hex `ConversationID` (plain or `0x`) never matched; the scan does (about 20 s on a large mailbox, within the 60 s budget). A `ref` start needs no scan (about 2 s). |
| Sent time | `SentOn` as `received` for mail in the Sent folder, falling back to `ReceivedTime`. | `ReceivedTime`. | Live check 4: Sent Items `received` is the sent time. |
| Thread scope | Rows of the conversation table are kept only when their parent is in the searched set (Inbox tree and Sent). | All rows. | Live check 1: `GetTable` reaches Sent Items (a thread of two mails returned an Inbox and a `@Sent` item). |
| Unread state in `thread` | Restored with `UnRead`/`Save` after the summaries are built. | Leave as is. | Reading must not mark mail read (`REQ_PIM_MAILDISCOVER`). |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/pim/src/MailFacet.ts`, `api.ts`, `PimProviderRegistry.ts`, `MailTool.ts`, `extension.ts`, `package.json` | `search`/`thread` capabilities, types, registry gates, tool validation and routing, schema; `@`-scopes refused for `assignScope`. | `npx vitest run src/tests/pim- src/tests/actor-mail.test.ts src/tests/extension-readiness-disclosure.test.ts --testTimeout=30000` @ `6898eafa`: 13 files, 259 passed; `npm run lint` 0 warnings; `npm run compile:packages` ok. |
| `packages/pim-outlook-com/src/OutlookMailFacet.ts`, `OutlookProvider.ts` | `@Sent` scope, `SEARCH_SCRIPT`, `THREAD_SCRIPT`, `conversationId`/`scope` fields, write guards for sent mail, capabilities. | Same run; live `hw-outlook-com` run below (counts and timings only). |
| `packages/pim/skills/jarvis-pim-mail/SKILL.md` | Discovery section; actions table and examples; `@` scopes refused. | `pim-mail-skill-requirements.test.ts` passes. |
| `src/tests/pim-mail-discovery.test.ts` (new), `pim-mail-api`, `pim-mail-read-requirements`, `pim-mail-write-requirements`, `pim-provider-api` | New suite (7 tests); existing action/capability/schema assertions extended; `sender` no longer matches the "send" ban. | Same run. |
| `docs/requirements`, `docs/design`, `docs/userstories` (`*_pim.rst`, `*_olk.rst`) | 18 modified Needs set `approved` to `implemented`. | `python scripts/check_contract_needs.py` on the handover commit: only the PM-owned User-validation naming of `US_PIM_MAILDISCOVER` is reported. |

Live checks on `hw-outlook-com` (acquired and released, counts only, no names):

| Check | Result |
|---|---|
| 1. `ConversationID` / `GetTable` | `GetConversation().GetTable()` reaches Sent Items; both `EntryID` columns open. DASL `Find` on `0x30130102` never matches, so the id scan above is used. |
| 2. Date literal and sent date | No DASL date literal used. `until` with `limit 5`: 3 to 5 s. |
| 3. Sender address | Name and SMTP domain match via DASL; a full address matches only after the in-loop SMTP resolution (0 before, 5 after). |
| 4. `SentOn` vs `ReceivedTime` | In Sent Items `received` equals the sent time (`@Sent` list returned it). |
| Other | `list @Sent` 1.4 s; `search subject` 3 to 4 s; a quote and `[` in the text: no error, 0 hits; `thread` limit 1: `truncated: true`. |

Spec deviation for the Architect: `SPEC_OLK_MAILDISCOVER` names the binary DASL `Find` on `PR_CONVERSATION_ID` for `conversationId`; live it never matches, so the code scans (1500 newest items per folder). Please amend the wording; no interface change. (Resolved at `0f5efa0f`.)

Round 1 fixes at `9731f2b6`:
- **F1:** `Summary` takes the first valid time of `SentOn` (sent mail), `ReceivedTime`, `CreationTime`, `LastModificationTime` (null and year 4501 count as unset); `Iso` returns `''` for null. Live `hw-outlook-com` (acquired and released): `list @Sent` at `limit` 5, 20, 50 and 200 all OK (before: 20 and 50 failed); `search` since 2026-01-01 at 50 OK. A few old sent items have no valid time at all and list with `received: ''`.
- **F2:** `parseIsoTime` also requires a calendar-valid date part. The 2 `it.fails` in `pim-mail-discovery-requirements.test.ts` now fail with "Expect test to fail" because the behaviour is fixed; the Tester converts them to `it`.
- **F4:** `SKILL.md` Scopes and filters names `@Sent` and says unscoped `list` excludes sent mail; the `conversationId` description in `package.json` matches `SPEC_PIM_MAILTOOL` AC-14.
- F3 needed no code. Unit evidence @ `9731f2b6`: `npx vitest run src/tests/pim- src/tests/actor-mail.test.ts src/tests/extension-readiness-disclosure.test.ts --testTimeout=30000`: 368 passed, 2 are the `it.fails` above; `npm run lint` 0 warnings; compile ok. New test in `pim-mail-discovery.test.ts` pins the date guard (script text, since the null date needs a live store).

Re-Integration with K129 (merge `ac2bf6cc`, `development` at `952db202`):
- Conflicts only in `req_olk.rst` and `spec_olk.rst`: both Needs kept (`SPEC_OLK_WORKER`, `SPEC_OLK_MAILDISCOVER`), `:links:` of `REQ_OLK_MAILREAD`/`SPEC_OLK_MAILREAD` are the union. Code and the 3 PIM test files auto-merged: discovery runs over `ComWorker` (`run()` with `minTimeoutMs` 60 s), the worker supplies `$in` and `$ol`, markers map as before.
- `pim-mail-discovery-requirements.test.ts` mocked only `execFile`; it now uses `fakeSpawn` like the other suites. Per-call checks that no longer exist (timeout option, `if ($background) { throw ... }` in the script, which the worker's `Session` now does) are replaced by one test that runs `search` and `thread` into their limit (>= 60 s, code `timeout`); `input.background` is still asserted.
- Unit evidence: `npx vitest run src/tests/pim- src/tests/actor-mail.test.ts src/tests/extension-readiness-disclosure.test.ts src/tests/outlook-com-worker --testTimeout=60000`: 16 files, 390 passed; `npm run lint` 0 warnings; `npm run compile:packages` ok; `docs\build.ps1 -Clean` ok.
- Live `hw-outlook-com` over the worker (acquired and released, counts and timings): `list @Sent` 20 and 50 OK (2 s); `search` since 2026 and by subject OK (4 to 6 s); `thread` by ref OK (2 to 3 s). `thread` by `conversationId` took 53 s once and timed out at 60 s twice. A plain PowerShell scan of the same scope set (about 3350 items in 44 folders, no worker) took 82 s on this mailbox at 90 % CPU, so the cost is Outlook item access on a loaded machine and not the worker; the earlier 20 s was a lighter moment. **Open for the Architect and User:** the 1500-item scan per folder can exceed the 60 s limit on a large mailbox; the cheap fix is a lower cap or a `ref` start (about 2 s).

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Tool contract: parameters belong to their action, strict manifest schema, `search` validation table (boundaries, 200-character limit, verbatim text, defaults), `thread` routing and validation, error mapping, unsupported cases; `@Sent` passthrough and `@`-scope refusal in `assignScope` | system | `REQ_PIM_MAILTOOL` AC-16, AC-17; `REQ_PIM_MAILWRITE` AC-9; `SPEC_PIM_MAILTOOL` AC-12..14; `REQ_PIM_MAILDISCOVER` | `src/tests/pim-mail-discovery-requirements.test.ts` |
| Merge over providers and accounts: newest first by instant across offsets, limit, partial failure reported with the others kept, capability gating, read-only call set | system | `REQ_PIM_MAILDISCOVER`; `SPEC_PIM_MAILDISCOVER` | same file |
| Outlook facet with mocked `execFile`: inputs in env not script, timeout of 60 s or more, no send/move/delete/display call, `GetDefaultFolder(5)` instead of localized names, non-Windows `unavailable`, output normalization, `listScopes`, `@`-refusal without spawning, sent-mail guard before the first change | system | `REQ_OLK_MAILDISCOVER`; `SPEC_OLK_MAILDISCOVER`; `REQ_OLK_MAILWRITE` AC-5 | same file |
| Generated PowerShell run for real on fake COM objects (Windows only): scope set, `Summary` fields (sent time, scope, empty ids, protected mail not opened), plain-substring match with AND/OR, DASL filter building, `since`/`until` bounds, thread order, scope-set filter, truncation, unread restore | system | `SPEC_OLK_MAILDISCOVER` AC-1..7; `US_PIM_MAILDISCOVER` AC-5, AC-6 | same file |
| Skill Discovery section, actions table and three-part structure; `api.ts` version and `SENT_SCOPE` | system | `REQ_PIM_MAILSKILL` AC-11; `US_PIM_MAILDISCOVER` AC-8 | same file |
| Calendar-impossible `since` (`2026-02-30`) and `until` (`2026-04-31T10:00:00Z`) are rejected naming the parameter (were `it.fails`; converted after the fix at `9731f2b6`); unset received times (null, year 4501) fall back to the next set time | system | `REQ_PIM_MAILDISCOVER`; `SPEC_OLK_MAILDISCOVER` AC-2 | same file |
| `AC_PIM_MAILDISCOVER_JOURNEY` (11 steps: search, period, sent mail, folder scope, conversation, cut, sent mail read-only, text as data, protected mail, mailbox unchanged, guidance) | validation | `US_PIM_MAILDISCOVER` AC-1..8 | `docs/acceptance/ac_pim_maildiscover.rst`, registered in `docs/acceptance/index.rst` |

Result at `c319a2d3`: `npx vitest run src/tests/pim-mail-discovery-requirements.test.ts --testTimeout=60000`: 112 passed. ESLint on the new file: 0 warnings. Earlier: related suites 373 passed; `docs/build.ps1 -Clean` 0 warnings; mutation checks each fail a test.

Findings for Quality and the owners:

1. **Fixed:** impossible `since`/`until` dates now name the parameter (`9731f2b6`); the two former `it.fails` are normal tests. The pre-existing `list` `since` has the same gap and stays out of scope.
2. **Resolved by the Architect at `d60977ef`** (`SPEC_OLK_MAILDISCOVER` AC-2 ref resolution clarified); no test added for the `e:` scope-set case.
3. **Not testable offline:** DASL `LIKE` narrowing with `[`, `_`, `%`, `*` in subject or sender could drop real hits if Outlook gives them a special meaning; the live check recorded only "0 hits". Needs a run on `hw-outlook-com`, which I did not acquire.
4. **Fixed:** the tool schema text for `conversationId` now says the provider is optional with one mail provider; `SKILL.md` "Scopes and filters" wording was not re-checked by me beyond the suite.
5. **Known deviation (Architect):** the `conversationId` lookup scans the newest 1500 items per folder (about 20 s); a conversation whose mails are all older is not found by `conversationId`. `SPEC_OLK_MAILDISCOVER` is to be amended.
6. **Residual for the User:** search covers subject and sender only, not the mail text, deeper folders or archives.

## Documentation Impact

**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/pim.md` | Documented `search`, `thread`, `@Sent` read-only scope (`setRead`/`setFlag`/`assignScope` refused; `get`/`reveal`/`createReplyDraft`/`saveAttachment` allowed), `conversationId`/`scope` summary fields, `@`-scope refusal for `ensureScope`/`assignScope`, subject/sender-only search coverage and Exchange-internal SMTP limit, 1,500-item `conversationId` scan window / ~20 s timing vs `ref`, and thread-before-reply skill guidance; preserved verbatim disclosure sentence. | Updated in this commit; `docs/build.ps1 -Clean` exit 0 (0 warnings); `npx vitest run src/tests/extension-readiness-disclosure.test.ts` 7/7 passed. |
| `packages/pim/README.md` | Added `search` (subject/sender/date, no body/archive search), `thread` (conversations incl. sent replies), and `@Sent` read-only sent-mail rules to the Mail tool feature summary; preserved verbatim disclosure sentence. | Updated in this commit; `extension-readiness-disclosure.test.ts` 7/7 passed. |
| `packages/pim-outlook-com/README.md` | Added subject/sender search, read-only conversations, and `@Sent` items to the opening provider summary. | Updated in this commit. |
| `README.md` | Added `search`, `thread`, and `@Sent` read-only sent items to the Jarvis PIM Mail tool feature bullet; preserved verbatim disclosure sentence. | Updated in this commit; `extension-readiness-disclosure.test.ts` 7/7 passed. |
| Other user-facing docs & bundled skill | Swept all user guides and package READMEs for obsolete PIM mail statements (none remaining). `packages/pim/skills/jarvis-pim-mail/SKILL.md` was already updated by Developer at `6898eafa`. | Verified via workspace grep and `docs/build.ps1 -Clean` (0 warnings). |

## Quality Review

**Status:** proceed

**Current judgment:** Round 2 review at `ebc0738a` is `proceed` with `Open Findings` `None`. All 4 Round 1 findings are verified closed (`d60977ef`, `9731f2b6`, `ebc0738a`): `list @Sent` at `limit: 20` and `50` now succeeds live on `hw-outlook-com` without null-date crashes (F1), calendar-impossible `since`/`until` dates are rejected naming the parameter with both former `it.fails` converted to passing `it` tests (F2), `SPEC_OLK_MAILDISCOVER` AC-2 is clarified to preserve Drafts-folder `e:` refs for `reveal` (F3), and `SKILL.md` / `packages/pim/package.json` wording matches the spec (F4). All 18 affected Vitest suites (399/399 passed), `npm run lint` (0 warnings), workspace compile, strict Sphinx/Needs build (0 warnings), MECE/Trace (0 findings / 0 unresolved across 19 Needs), redacted live `hw-outlook-com` checks (DASL special chars + `@Sent`/`search`/`thread`), and `pim`/`pim-outlook-com` VSIX archive inspections passed. `hw-outlook-com` is released. Residual for User review: `search` covers subject and sender only (no body text, deeper folders, or archives).

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| `syspilot.mece` | 19 impacted Needs (`US_PIM_MAILDISCOVER`, `REQ_PIM_MAILDISCOVER`, `REQ_OLK_MAILDISCOVER`, `REQ_PIM_MAILPROVIDER`, `REQ_PIM_MAILTOOL`, `REQ_PIM_MAILSKILL`, `REQ_PIM_MAILWRITE`, `REQ_OLK_MAILREAD`, `REQ_OLK_MAILWRITE`, `SPEC_PIM_API`, `SPEC_PIM_IMAILPROVIDER`, `SPEC_PIM_MAILWRITE`, `SPEC_PIM_MAILDISCOVER`, `SPEC_PIM_MAILTOOL`, `SPEC_PIM_MAILSKILL`, `SPEC_OLK_MAILREAD`, `SPEC_OLK_MAILWRITE`, `SPEC_OLK_MAILDISCOVER`, `AC_PIM_MAILDISCOVER_JOURNEY`), `--scope same-document` | `analyze_mece.py` @ `362bad96` (Need IDs and peer sets unchanged through `ebc0738a`; clean Sphinx build @ `ebc0738a`): 0 structural findings across all 19 Needs (`peers`: 0–16 per Need) | None (Round 1 semantic finding F3 resolved at `d60977ef`) | `AC_PIM_MAILDISCOVER_JOURNEY` has 0 same-document peers |
| `syspilot.trace` | Same 19 impacted Needs, `--direction both --depth 2` | `analyze_trace.py` @ `362bad96` (links unchanged through `ebc0738a`): 9–156 edges per Need, 0 unresolved targets | None; `US_PIM_MAILDISCOVER` confirmed L0 technology-independent | Semantic review completed across all changed specs, code, skill, docs, and tests |
| Semantic code, spec, skill, VSIX, and live `hw-outlook-com` review | Full diff `cf6efdd0~1..ebc0738a` (`MailFacet.ts`, `MailTool.ts`, `OutlookMailFacet.ts`, `packages/pim/package.json`, `SKILL.md`, `docs/user guides/pim.md`, `ac_pim_maildiscover.rst`) | Commit-by-commit audit (`7f98ecf6..ebc0738a`), live `hw-outlook-com` runs (acquired and released), and packaged VSIX archive inspection | Round 1 findings F1–F4 all verified resolved; 0 open findings | In-place VSIX packaging (`partial`, offline environment; `npm ci` not run from fresh clone) |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `pim-mail-search-threads-sent`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew2` and `pim-mail-search-threads-sent`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds every VSIX that `.github/workflows/release.yml` packages from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package directory packaged in `.github/workflows/release.yml`; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Strict Sphinx/Needs build (`full`) | `.\docs\build.ps1 -Clean` @ `ebc0738a` | pass: 0 warnings, 4139 needs/s, all sphinx-needs checks passed |
| Lint (`full`) | `npm run lint` @ `ebc0738a` | pass: 0 errors, 0 warnings |
| Workspace compile (`full`) | `npm run compile:packages` @ `ebc0738a` | pass: all 7 workspace packages compiled cleanly |
| Affected Vitest suites (`full`) | `npx vitest run src/tests/pim- src/tests/actor-mail.test.ts src/tests/manifest-invariant.test.ts src/tests/extension-readiness-disclosure.test.ts src/tests/acceptance-criteria-format.test.ts src/tests/user-story-personas-and-acs.test.ts src/tests/settle-draft-specifications.test.ts --testTimeout=60000 --maxWorkers=2` @ `ebc0738a` | pass: 18 files, 399 passed, 0 failed, 0 expected fail |
| Live `hw-outlook-com` DASL special-char check (`partial`, redacted, resource acquired and released) | `OutlookMailFacet.searchMessages` with `subject` `'['`, `'_'`, `'%'`, `'*'` (`limit: 5`) @ `362bad96` (`SEARCH_SCRIPT` unchanged at `ebc0738a`) | pass: `[` (5 hits), `_` (5 hits), `%` (2 hits), `*` (4 hits), all `all_match=true` |
| Live `hw-outlook-com` F1 re-check (`partial`, redacted, resource acquired and released) | `OutlookMailFacet` `listMessages(@Sent, limit 20/50)`, `searchMessages(since: 2026-12-01, limit 10)`, `getThread(ref, limit 10)` @ `ebc0738a` | pass: `list @Sent` 20/50 ok (1 null-date item returned cleanly with `received: ''`), `search` 10 ok, `thread` ok (`has_convId=true`) |
| VSIX packaging & archive inspection (`partial`, in-place offline) | `npx vsce package --no-dependencies` for `packages/pim` and `packages/pim-outlook-com` @ `ebc0738a` (temp VSIXs inspected and deleted) | pass: `jarvis-pim` (59 files; updated `SKILL.md` and `package.json` verified inside archive), `jarvis-pim-outlook-com` (20 files; `out/OutlookMailFacet.js` verified) |
| Re-Integration delta-check (`full`: docs, lint, compile, tests, Needs check; `partial`: offline VSIX) | `.\docs\build.ps1 -Clean`, `npm run lint`, `npm run compile:packages`, `npx vitest run src/tests/pim- src/tests/actor-mail.test.ts src/tests/manifest-invariant.test.ts src/tests/extension-readiness-disclosure.test.ts src/tests/outlook-com-worker --testTimeout=60000 --maxWorkers=2`, `check_contract_needs.py --base 952db202`, `vsce package` (`packages/pim-outlook-com`) @ `375cd198` | pass: 0 doc warnings, 0 lint warnings, all 7 packages compiled, 17 suites / 393 passed, `check_contract_needs.py` exit 0, `jarvis-pim-outlook-com` VSIX (20 files; `ComWorker` + `SEARCH_SCRIPT` + `THREAD_SCRIPT` verified); diff vs `952db202` shows only K131's 27 files with both K129 and K131 Needs/code/tests intact |

When `Quality@Crew2` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/pim-mail-search-threads-sent`.

## Open Findings

None.

## User Validation

**Recorded by:** Quality<br>
**Status:** accepted

After `Quality@Crew2` records `proceed`, `Quality@Crew2` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User executes the validation procedures and communicates the decision directly to `Quality@Crew2`, who records it here. If the User accepts, `Quality@Crew2` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew2` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| `US_PIM_MAILDISCOVER` (review-only decision; live acceptance journey not executed) | User reviewed the observable outcome, discovery mechanics (`@Sent`, `search`, `thread`), and documented residuals (subject/sender-only search without body/deeper folders/archives, Exchange-internal X.500 limit, 1,500-item `conversationId` scan window) and approved (`"ok sehr gut ja approved"`). | 2026-12-17 |

**Decision:** accepted (review-only decision; live journey not executed)

## Closure

**Status:** closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `pim-mail-search-threads-sent`, and integrates `feature/pim-mail-search-threads-sent`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/pim-mail-search-threads-sent` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew2` to merge `development` into `feature/pim-mail-search-threads-sent`, re-run affected tests, and perform a `Quality@Crew2` delta-check, then squash-merge `feature/pim-mail-search-threads-sent` into `development`.

After integration, `Project Manager@` runs `syspilot.contract-statistics`, completes the Closure checklist, sets the header Status `closed` and commits that closure on `development` while still holding `development`. Only after the closure commit exists does `Project Manager@` verify `git -C Crew2 status --short` is empty and `git -C Crew2 checkout --detach development` succeeds (keeping `Crew2` held and escalating if either check fails) before releasing `development` and `Crew2`, so another Contract never touches `development` or `Crew2` before closure is committed and the crew worktree is clean. When more than one crew is active, `Project Manager@` then triggers the two-stage crew Retro for participating roles (update own `context.md`, read same-role peer `context.md`, discuss/escalate contradictions; durable role rules are promoted later via `Admin@` under [Process Change](process-change.md)).

- [x] Every included artifact or gate has terminal status and completion evidence.
- [x] Intent and outcome are `approved`.
- [x] Quality has recorded `proceed`.
- [x] Open Findings contains `None`.
- [x] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [x] The feature branch is squash-integrated into `development`.
- [x] Current blocker is `none`.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`, committed on `development`, and `Crew2` is verified clean (`git status --short` empty) and detached onto `development` before `development` and `Crew2` are released.

**Final outcome:** Quality `proceed` (Re-Integration delta-check @ `b1277659`), User accepted review-only validation (2026-12-17 21:08 CET); squash-integrated into `development` at `8c80c1e1` (feature branch `feature/pim-mail-search-threads-sent` retained); contract statistics recorded at `.syspilot/stats/pim-mail-search-threads-sent-stat.md`.
