# Change Contract: pim-mail-write-operations

**Status:** closed<br>
**Process owner:** Project Manager<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew1<br>
**Current blocker:** none<br>
**Created:** 2026-12-16<br>
- **Operation Mode**: **autonomous** — every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.

## Handover log

Owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|
| 2026-12-16 | 13:32 | Project Manager | Architect | User approved Contract release (autonomous mode) at 13:32 CET; handing off for Product Specification. |
| 2026-12-16 | 13:55 | Architect | Admin | Product specification complete: 5 Needs added (`US_PIM_MAILWRITE`, `REQ_PIM_MAILWRITE`, `REQ_OLK_MAILWRITE`, `SPEC_PIM_MAILWRITE`, `SPEC_OLK_MAILWRITE`) plus `AC_PIM_MAILWRITE_JOURNEY`, 11 revised; no new setting, no new package or workflow file. |
| 2026-12-16 | 13:42 | Admin | Developer | Infrastructure impact confirmed: no infrastructure file changes; `Crew1` toolchain is ready (type-check passes; full suite needs `--testTimeout=60000 --maxWorkers=2`). |
| 2026-12-16 | 13:58 | Developer | Tester | Implemented the six write operations (`166ca4d3`); suite and lint pass, live probe on Outlook passed except assignScope move, ensureScope creation and reveal (not exercised). I adjusted two Tester test files to the per-action parameter spec. One probe reply draft remains in Drafts. |
| 2026-12-16 | 14:12 | Tester | Developer | 43 requirement tests added and live Outlook run done; all passes except finding 1: calendar-impossible `dueDate` is not rejected by the tool (`it.fails` documents it). |
| 2026-12-16 | 14:20 | Tester | Technical Writer | Finding 1 re-verified fixed (100 tests pass); Test Design complete. Documentation Impact is next in gate order, then Quality. |
| 2026-12-16 | 14:30 | Technical Writer | Quality | Documentation Impact complete: PIM guide, three READMEs reworded from read-only to mail handling without send or delete; docs build and disclosure test pass. |
| 2026-12-16 | 14:16 | Developer | Tester | Finding 1 fixed in `3a32d1a3`: `dueDate` must be a real calendar date (round-trip check in `MailTool`), `it.fails` is now `it`; `pim-` suites pass (141). |
| 2026-12-16 | 14:21 | Quality | Developer | Review blocked: finding 1 (`reveal` marks an unread mail read, live) is yours; finding 2 (spec step 3 vs. read-back) goes to the Architect. Lint, suite, docs build and 7 VSIXs pass; `US_PIM_MAILWRITE` journey is not run yet. |
| 2026-12-16 | 14:35 | Developer | Quality | Finding 1 fixed in `1543d736`: `reveal` records UnRead before `Display()` and sets it back with `Save()` (live: unread before and 3 s after, inspector still open; not checked after closing it). `list` scope now matches case-insensitively (Architect item 3). Unknown ref keys stay ignored per Architect. I relaxed Tester's reveal-script test to allow the UnRead restore. Suite and lint pass. |
| 2026-12-16 | 14:36 | Quality | Developer | Rechecked live: UnRead now stays true, but `Close(1)` in `REVEAL_SCRIPT` closes the inspector, so `reveal` shows nothing. Remove it (one fix, see Open Findings); finding 2 and the `list` fix are closed. Lint, suite (1527) and docs build pass. |
| 2026-12-16 | 15:34 | Quality | Developer | All technical findings closed and the User delegated validation (15:30 CET, evidence suffices). New finding 3: the five new Needs are still `approved`, so `check_contract_needs.py` fails (AC-3); set them `implemented`, as in K119. |
| 2026-12-16 | 14:41 | Developer | Quality | `reveal` no longer closes the item after restoring UnRead (`da5f15ee`), so the inspector stays open; `pim-` suites and lint pass (live check was Quality's). |
| 2026-12-16 | 15:40 | Developer | Quality | Finding 3: the five new Needs (`US_PIM_MAILWRITE`, `REQ_PIM_MAILWRITE`, `REQ_OLK_MAILWRITE`, `SPEC_PIM_MAILWRITE`, `SPEC_OLK_MAILWRITE`) set to `implemented`; `AC_PIM_MAILWRITE_JOURNEY` stays `approved`. |
| 2026-12-16 | 15:42 | Quality | Project Manager | Judgment `proceed`: no open finding, Needs gate exits 0, `reveal` verified live. The User delegated validation at 15:30 CET (evidence suffices; EDH journey not run), recorded as `not applicable`. Ready for integration and closure. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved scope and 3-slice plan on 2026-12-16 at 00:05 CET and confirmed neutral PIM mail write-operation framing and K120 preparation on 2026-12-16 at 13:28 CET.

### Goal

Deliver Change 2 of the 3-slice PIM mail port (K120, building on K119 `JarvisPimApi` v2): add generic mail write operations (`setRead`, `setFlag`, `assignScope`/`move`, `ensureScope`, `createReplyDraft`, and `reveal` — strictly draft-only, never `send`) to `MailFacet`, `jarvis_pim_mail`, the `Jarvis PIM - Outlook COM` provider, and the bundled `jarvis-pim-mail` skill so actors can perform complete day-to-day mail handling through Jarvis PIM without external PowerShell scripts.

### Value

- Completes the everyday mail-handling primitives needed before migrating Pantheon's mail skills cleanly in one cutover (avoiding an awkward hybrid of Jarvis reads and PowerShell writes).
- Preserves safety by construction: `MailFacet` and `jarvis_pim_mail` expose no `send` operation and no destructive `delete` operation; replies are created as drafts and revealed in Outlook for explicit human review and sending.
- Handles real-world Outlook COM write quirks (unstable `EntryID` on move, cached Exchange `Save()`/`Close(olDiscard)` flushing, verifying write state without unintended `UnRead` mutations, and S/MIME protection) inside `packages/pim-outlook-com` rather than in actor scripts.

### Scope

- **`MailFacet` write primitives & capabilities (`packages/pim`):** Extend `MailFacet` (within `JarvisPimApi` v2, advertising write capabilities via the existing capability model and returning typed `unsupported` / `staleRef` / `notFound` / `needsUserInteraction` / `unavailable` / `timeout` errors) with:
  - `setRead(ref, unread: boolean)` — verified after write.
  - `setFlag(ref, state)` — exactly one of `{ state: 'open', dueDate? }`, `{ state: 'complete' }`, or `{ state: 'clear' }`, verified after write and preserving `UnRead`.
  - `assignScope(ref, scope)` (move to a routing scope/folder) — refuses `@Inbox` as target, requires target scope/folder to exist, retries transient "message has been changed" conflicts, and returns the **updated `ItemRef`** (handling `EntryID` changes on move).
  - `ensureScope(scope, { account?, dryRun? })` — creates the provider's Actor-Scope mapping (Outlook COM routing folder under the default Inbox) idempotently when missing.
  - `createReplyDraft(ref, { body, replyAll? })` + `reveal(ref)` — creates a reply/reply-all draft (never `.Send()`), saves it, and optionally reveals/opens the draft or an existing message in the mail client.
- **Outlook COM implementation (`packages/pim-outlook-com`):** Implement all write operations via `ComRunner` (passing all inputs as data via env var, never interpolated into PowerShell; starting Outlook if needed; re-opening via `GetItemFromID` before `Save()` + `Close(olDiscard)` and re-reading to verify; honoring S/MIME pre-check without triggering PIN dialogs; keeping `PR_INTERNET_MESSAGE_ID` primary + `EntryID`/`StoreID` fallback).
- **`jarvis_pim_mail` tool & bundled `jarvis-pim-mail` skill (`packages/pim`):** Extend `jarvis_pim_mail` with the new write actions, strict upfront parameter validation in `inputSchema` and handler, concise `modelDescription` stating the draft-only / never-send boundary, and update `packages/pim/skills/jarvis-pim-mail/SKILL.md` with workflows, updated-`ItemRef` handling after move, flag/draft rules, and safety boundaries.
- **Scope boundary:** No `send` operation and no `delete` operation; no actor/skill-level triage policy (classification, project catalogues, routing rules remain outside Jarvis PIM); long-lived PowerShell JSON-Lines worker, bulk operations, search, threads/Sent, forward+Cc, attachments, and `onDidChange` remain deferred to K121. Live checks against any real mailbox must keep real mailbox/account/folder/subject names out of Contract evidence and OSS docs.
- **Affected areas:** Product specifications/Needs, `packages/pim`, `packages/pim-outlook-com`, automated unit/system/acceptance tests, and user-facing documentation.

### Observable Outcome

- `packages/pim` exposes the mail write primitives on `MailFacet` and `jarvis_pim_mail` (draft-only, no `send`, no `delete`), updates `packages/pim/skills/jarvis-pim-mail/SKILL.md`, and preserves all K119 read-only mail, category, task, and actor-mail-indicator behavior.
- `packages/pim-outlook-com` executes `setRead`, `setFlag`, `assignScope`, `ensureScope`, `createReplyDraft`, and `reveal` safely with post-write verification, updated `ItemRef` on move, preserved `UnRead` on flag writes, and S/MIME PIN-free protection.
- Automated tests (unit, requirement-level, and provider lifecycle), zero-warning lint (`npm run lint` — 0 errors and 0 warnings), strict Sphinx/Needs build (`docs/build.ps1 -Clean`), and clean VSIX packaging for all packages pass.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; approved 2026-12-16 13:32 CET | approved |
| Version control | yes | Project Manager | Local branch `feature/pim-mail-write-operations`; squash-integrated into `development` at `a1a15b3e`; the branch is retained | merged a1a15b3e |
| Product specification | yes | Architect | Changed specification artifacts are linked and checked | complete |
| Infrastructure impact | yes | Admin | Affected infrastructure artifacts are updated, or none is affected; workflow, CI and packaging impacts are confirmed against the infrastructure, not inferred from a Needs-only impact query | complete |
| Documentation impact | yes | Technical Writer | Affected user-facing documents are updated | complete |
| Implementation and unit verification | yes | Developer | Changed code and passing unit tests are recorded | complete |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | complete |
| Quality review and test execution | yes | Quality | Current judgment is `proceed` and `Open Findings` is `None` | complete |
| User validation | yes | User | Observable outcome is accepted or changes are requested | not applicable (explicit User delegation, see `User Validation`) |
| Closure | yes | Project Manager | Final outcome, integration commit `a1a15b3e`, and contract statistics (`.syspilot/stats/pim-mail-write-operations-stat.md`) are recorded | closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `pim-mail-write-operations` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@CrewN` acquires `main` only during Release `Publication`). Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew1` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `pim-mail-write-operations`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew1` and all `Current responsibility` writes on `feature/pim-mail-write-operations` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew1` is verified clean (`git -C Crew1 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `pim-mail-write-operations`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew1` clean-tree + detach verification onto `development` before releasing `development` and `Crew1` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | Acquire for `pim-mail-write-operations` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `pim-mail-write-operations`) and release immediately after the run — always before handoff, `User Validation`, or integration. |
| `hw-win-sandbox` (Windows Sandbox VM) | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | Acquire for `pim-mail-write-operations` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `pim-mail-write-operations`) and release immediately after the run — always before handoff, `User Validation`, or integration. |

## Product Specification

**Status:** complete

### Affected Artifacts

Built with the project's impact skill. Record the query and give every reported ID one row with its disposition; add by hand the artifacts the query cannot report, such as new ones. The query output is a candidate list, not a complete scope.

Impact query: `get_need_links.py` from `REQ_PIM_MAILPROVIDER`, `REQ_PIM_MAILTOOL`, `REQ_PIM_MAILSKILL`, `REQ_OLK_MAILREAD`; both directions; depth 1 (built Needs data of K119). Candidates not listed below are unchanged by this Contract.

| Artifact | Change | Rationale |
|---|---|---|
| `US_PIM_MAILWRITE` | added (`approved`) | New story: day-to-day mail handling without send or delete; outcomes only. |
| `US_PIM_MAILREAD` | no change | Its AC-5 is about listing and reading only; the read journey stays valid. |
| `US_PIM_PROVIDER_API`, `REQ_PIM_API` | no change | Capability model already gates operations; `JarvisPimApi` stays version 2. |
| `REQ_PIM_MAILWRITE` | added (`approved`) | Facet write operations, verification, errors. |
| `REQ_PIM_MAILPROVIDER` | modified (`implemented`) | Description and AC-5: read operations never change mail; no send and no delete in any version; writes per `REQ_PIM_MAILWRITE`. |
| `REQ_PIM_MAILTOOL` | modified (`implemented`) | Write actions: AC-1 enumeration and per-action parameters, AC-10 description text, new AC-11 to AC-14. |
| `REQ_PIM_MAILSKILL` | modified (`implemented`) | AC-2 and AC-4 widened, new AC-5 (write workflows). |
| `REQ_OLK_MAILWRITE` | added (`approved`) | Outlook COM write behaviour, quirks, no send and no delete call. |
| `REQ_OLK_MAILREAD` | modified (`implemented`) | Facet is no longer read-only; AC-5 limited to read operations. |
| `SPEC_PIM_API` | modified (`implemented`) | `capabilities.mail` union and type exports. |
| `SPEC_PIM_IMAILPROVIDER` | modified (`implemented`) | Optional write members; AC-1 and notes; links `SPEC_PIM_MAILWRITE`. |
| `SPEC_PIM_MAILWRITE` | added (`approved`) | Write types and operation semantics. |
| `SPEC_PIM_MAILTOOL` | modified (`implemented`) | Schema, parameter matrix, handler, AC-1, AC-6, new AC-8 to AC-10. |
| `SPEC_PIM_MAILSKILL` | modified (`implemented`) | Boundary and write workflows in the body structure. |
| `SPEC_OLK_MAILREAD` | modified (`implemented`) | Description points to `SPEC_OLK_MAILWRITE`; link added. |
| `SPEC_OLK_MAILWRITE` | added (`approved`) | Write sequence, per-operation COM mapping, retry, verification. |
| `AC_PIM_MAILWRITE_JOURNEY` | added (`approved`) | Manual journey in `docs/acceptance/ac_pim_mailwrite.rst`, listed in the acceptance index. |
| `AC_PIM_MAILREAD_JOURNEY` | modified | Step 1 says the Actor cannot send or delete mail (it may now also change mail). |
| `MOD_PIM` | modified | Module text no longer says read-only mail. |
| `REQ_ACTOR_MAIL`, `SPEC_ACTOR_MAIL`, `SPEC_OLK_ACTORMAIL`, `US_ACTOR_MAIL` | no change | Indicators only read mail state and use no write operation; their read-only rules stay true. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| Tool actions carry the facet names (`setRead`, `setFlag`, `assignScope`, `ensureScope`, `createReplyDraft`, `reveal`), no `move`/`reply` aliases; `createReplyDraft` names the draft-only boundary. | `REQ_PIM_MAILTOOL` AC-1, `SPEC_PIM_MAILTOOL` |
| `setRead` takes `read` (not `unread`), because `unread` already is the list filter; the result still reports `unread`. | `REQ_PIM_MAILTOOL` AC-11 |
| Every write returns the mail read back from Outlook; a differing read-back is `unavailable`, never success. `assignScope` and `createReplyDraft` return the new `ref`. | `REQ_PIM_MAILWRITE` AC-3, `SPEC_OLK_MAILWRITE` |
| `assignScope` never creates a folder, refuses `@Inbox`; `ensureScope` is the only creator, idempotent, with `dryRun`. Refusals use `unsupported`, a missing target `notFound`. | `REQ_PIM_MAILWRITE` AC-4, AC-5 |
| An S/MIME mail is rejected with `needsUserInteraction` for every write and for `reveal`, before it is opened (simplest, no PIN dialog). | `REQ_OLK_MAILWRITE` AC-1 |
| No new setting: write capabilities come with `jarvis.outlook.enabled`. Residual: a separate write switch can be added later if the User wants one (cheap to add, not now). | `REQ_OLK_MAILWRITE` description |
| `JarvisPimApi` stays version 2: only `capabilities.mail` entries and optional members are added. | `SPEC_PIM_API` |
| Reply text limited to 20000 characters (one environment variable carries all inputs; the Windows limit is 32767). | `REQ_PIM_MAILTOOL` AC-11 |
| Flag write mapping (`FlagStatus` 2 with start and due date, 1, `ClearTaskFlag()`) is a design hypothesis; the Developer verifies it live and records deviations. | `SPEC_OLK_MAILWRITE` |
| Strict Sphinx build (`-W --keep-going -E`) clean; `acceptance-criteria-format`, `user-story-personas-and-acs`, `settle-draft-specifications` 24 tests pass. | run on this branch |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| `.gitignore` | New paths `docs/acceptance/ac_pim_mailwrite.rst` and the existing `packages/pim/skills/jarvis-pim-mail/SKILL.md` must stay trackable | None: `git check-ignore -v` reports neither path ignored (the `!packages/*/skills/**` rule from K119 is on `development`) |
| `docs/acceptance/index.rst` and Sphinx build | New acceptance file | None: the existing `:glob:` toctree picks it up and the index already references `ac_pim_mailwrite` |
| `packages/pim`, `packages/pim-outlook-com` manifests, `.vscodeignore`, `build.js`, `.github/workflows/release.yml`, `.vscode/*`, `test-environments/windows-sandbox/*`, `package-lock.json` | No new package, setting, dependency or packaging file (spec: write capabilities ride on `jarvis.outlook.enabled`) | None; skill folder already ships in the VSIX |
| `src/tests/__mocks__/vscode.ts` | Write actions use no new `vscode.*` member known from the spec | None known; Developer re-checks when the code needs another member |
| Host test environment | Live write verification needs classic Outlook | `hw-outlook-com` and `hw-edh` are declared in the Contract `Resources` table; `hw-win-sandbox` is `not applicable` |
| `python scripts/check_contract_needs.py --contract docs/changes/pim-mail-write-operations.md --base <merge-base with development>` | Exits 1 as expected before implementation: `US_PIM_MAILWRITE`, `REQ_PIM_MAILWRITE`, `REQ_OLK_MAILWRITE`, `SPEC_PIM_MAILWRITE`, `SPEC_OLK_MAILWRITE` are `approved`, and `US_PIM_MAILWRITE` is not named in `User Validation` | Developer sets `implemented`; Quality names `US_PIM_MAILWRITE` in `User Validation`; rerun at `proceed` |
| `Crew1` toolchain | `node_modules` from K119 present | `npx tsc --noEmit` passes for `packages/core`, `packages/pim`, `packages/pim-outlook-com` @ `0d30123d`; for the full suite use `npx vitest run --testTimeout=60000 --maxWorkers=2` (default 5 s times out 18 git/messaging tests on this machine); `npm ci` needs the proxy variables unset and token-free npmrc files if it is ever repeated |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Write path in Outlook | Locate the item, reopen it fresh by `EntryID`, change it, `Save()`, `Close(1)`, reopen and read back through `Summary`; a differing read-back throws `unavailable` | Trust the write without read-back | Spec requires verified outcomes. Deviation: the read-back uses `Summary`, which reads `Body` for the preview; reading the body does not change `UnRead` (live-checked). |
| Flag mapping | `open` = `FlagStatus` 2 (plus `TaskStartDate`/`TaskDueDate` with a due date), `complete` = 1, `clear` = `ClearTaskFlag()`; `UnRead` restored when the flag change altered it | none | Live: open with due date, complete and clear succeeded with `UnRead` unchanged; no deviation from the spec hypothesis. |
| Parameter validation | Per-action allow-list `ACTION_PARAMETERS` in `MailTool`; a parameter of another action is rejected | Shared global parameter list | Write actions need `read`, `flag`, `dueDate`, `body` that must not leak into read actions. |
| Registry gating | Write members are exposed only when listed in capabilities; listed but missing gives `unsupported` | Always expose | Keeps the capability list authoritative. |
| No send or delete | No send, delete or remove call in `packages/pim*/src` | none | AC-5 check by test. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/pim/src/{MailFacet,api,PimProviderRegistry,MailTool,extension}.ts`, `packages/pim/package.json`, `packages/pim/skills/jarvis-pim-mail/SKILL.md` | Six write operations, tool schema, skill | `npx vitest run --testTimeout=60000 --maxWorkers=2` @ 166ca4d3: 97 files, 1482 passed, 3 skipped; `npm run lint`: zero warnings |
| `packages/pim-outlook-com/src/{OutlookMailFacet,OutlookProvider}.ts` | Write scripts, facet methods, capabilities | same run; live probe on classic Outlook: setRead, setFlag (open+due, complete, clear), ensureScope dryRun, assignScope to an unknown scope (`notFound`) and createReplyDraft succeeded, `UnRead` unchanged, nothing sent. One probe reply draft remains in Drafts (no delete exists). Not live-checked: assignScope move to an existing scope, ensureScope creation, reveal. |
| `src/tests/pim-mail-api.test.ts` | New write-action and Outlook write-call tests | same run |
| `src/tests/pim-mail-read-requirements.test.ts`, `src/tests/pim-provider-api.test.ts` | Tester's file adjusted to the new spec (per-action parameters, enum, skill boundary wording); capability list has 10 entries | same run |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Per-action parameter rejection, 22 invalid-parameter cases, boundaries, routing, result shapes, unsupported gating, no send/delete in schema, sources and skill | system | `REQ_PIM_MAILTOOL` AC-1, AC-2, AC-10 to AC-14; `REQ_PIM_MAILWRITE` AC-1 to AC-8 | `src/tests/pim-mail-write-requirements.test.ts` (43 tests: 42 pass, 1 `it.fails` for finding 1) |
| Facet with mocked `execFile`: timeout "may have been applied" for all six operations, error-code mapping, foreign platform, hostile input as data, per-script mutation scope | system | `REQ_OLK_MAILWRITE` AC-1 to AC-10 | same file |
| Live Outlook COM run on the Test1 mailbox (hw-outlook-com): ensureScope dryRun/create/idempotent/case-insensitive/invalid names/unknown account; setRead and setFlag open/complete/clear with due date, flag and unread preserved; impossible dueDate leaves the mail unchanged; stale ref and unknown account; assignScope move (new `e:` ref, old ref stale, same folder = same ref, `@Inbox` unsupported, missing scope notFound); createReplyDraft (original unchanged, replyAll, unicode/multiline body); reveal; S/MIME mail gives `needsUserInteraction` for all five per-mail operations | validation | `REQ_OLK_MAILWRITE` AC-1 to AC-10 | procedure, not committed; all created folders and mails were deleted by EntryID (`leftover=0`, objects remain in Deleted Items) |

Not run: `AC_PIM_MAILWRITE_JOURNEY` (needs the Extension Development Host); visual confirmation that `reveal` shows the right window.

Findings:

1. **Fixed (3a32d1a3, re-verified):** `dueDate` values that are not real calendar dates (`2026-02-30`, `2026-02-29`, `2026-04-31`) pass tool validation (`ISO_DATE` plus `Date.parse` rolls over) and reach the provider. Live, the facet fails with `unavailable` (exit 1) and the mail is unchanged. `REQ_PIM_MAILTOOL` AC-11 requires rejection naming the parameter before any provider call. Fix: validate a real calendar date in `MailTool.ts`, then turn the `it.fails` test into `it`. `since` probably has the same weakness (outside this Contract).
2. Observation, Architect: `parseRef` ignores extra keys in `ref` although the schema says `additionalProperties: false`.
3. Observation, Architect: `list` matches scope case-sensitively, `ensureScope` and `assignScope` case-insensitively.
4. Test-data note: `Items.Add('IPM.Note')` lands in Drafts and post items cannot be flagged, so flag tests ran on a copy of a received mail moved into a test folder.

## Documentation Impact

**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/pim.md` | Section "Handling mail with Actors" replaces the read-only one: six write actions, draft-only replies, no send or delete, read-back, S/MIME refusal, no extra setting; intro and EXPERIMENTAL note no longer say read-only | `docs/build.ps1 -Clean` exit 0; `extension-readiness-disclosure.test.ts` 7 of 7 |
| `packages/pim/README.md`, `packages/pim-outlook-com/README.md`, `README.md` | "Read-only mail" wording replaced by mail handling that never sends or deletes; the verbatim disclosure sentence is kept | in sync with the guide |
| `packages/pim/skills/jarvis-pim-mail/SKILL.md` | Developer's artifact; read and found consistent with the guide | no change |
## Quality Review

**Status:** proceed

**Current judgment:** All findings are closed at `7724d881`: spec read-back wording (`d824b8e3`), `list` scope case-insensitive, unknown `ref` keys ignored by Architect decision, `reveal` keeps the mail unread and the inspector open (verified live), and the five new Needs are `implemented` (`check_contract_needs.py --base 91d7dd72` exits 0). Lint, the full suite, the strict docs build and the seven VSIXs pass; the code since the VSIX build changed only Need status lines in `.rst` files and the Contract. The User delegated validation (15:30 CET).

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE (`syspilot.mece`) | `US_PIM_MAILWRITE`, `REQ_PIM_MAILWRITE`, `REQ_OLK_MAILWRITE`, `SPEC_PIM_MAILWRITE`, `SPEC_OLK_MAILWRITE`, `AC_PIM_MAILWRITE_JOURNEY`; `same-document` peers (7 stories, 14 PIM reqs, 6 OLK reqs, 14 PIM specs, 7 OLK specs; the journey has no peers) | Script reports no structural finding for any of the six; peers read for overlap with the read, tool, skill and provider Needs | No overlap or contradiction between write and read Needs; the write Needs only add actions and keep the read boundary | `structured-coverage-data-unavailable`; `all-type` scope not run |
| Trace (`syspilot.trace`) | The same six objects, both directions, depth 2 | Chain `AC_PIM_MAILWRITE_JOURNEY` → `US_PIM_MAILWRITE` ← `REQ_PIM_MAILWRITE` ← `REQ_OLK_MAILWRITE`; specs link to their requirements; no unresolved target | No finding | Edge correctness is semantic; read for the six objects and their direct neighbours only |
| Spec ↔ code comparison | `REQ_PIM_MAILWRITE` AC-1..AC-8, `SPEC_PIM_MAILWRITE`, `SPEC_OLK_MAILWRITE` against `MailTool.ts`, `MailFacet.ts`, `PimProviderRegistry.ts`, `OutlookMailFacet.ts` write scripts, the skill, `package.json` and the Developer's tests | Read in full; the capability guard, the no-send/no-delete test, the S/MIME refusal and the fresh-item `Save`/`Close`/read-back sequence match the specification | Findings 1 and 2 | Unit tests mock the COM layer; COM behaviour is only covered by live runs |
| Live review | `ensureScope` (dryRun, create, idempotent) and `reveal` on a temporary Inbox child folder under `hw-outlook-com` | At `5bd9ffcc`: `reveal` of an unread `IPM.Note` and `IPM.Post` marked the mail read, also after closing the inspector. At `2caaa00a`: UnRead stayed true but `Close(1)` closed the inspector. At `d86ab160`: after `reveal` the inspector is open and UnRead is true, also after the inspector is closed. Temporary folders and items were removed | Findings 1 and 2, both closed | The Tester's live run of `assignScope`, `createReplyDraft` and the S/MIME refusal was not repeated |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `pim-mail-write-operations`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew1` and `pim-mail-write-operations`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds every VSIX that `.github/workflows/release.yml` packages from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package directory packaged in `.github/workflows/release.yml`; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Lint | `npm run lint` @ d86ab160 | pass (0 warnings) |
| Compile | `npm run compile`, `npm run compile:packages` @ d86ab160 | pass |
| Full suite | `npx vitest run --testTimeout=60000 --maxWorkers=2` @ d86ab160 | pass: 98 files, 1527 tests, 3 skipped |
| Strict docs build | `pwsh -NoProfile -File docs\build.ps1 -Clean` @ 7724d881 | pass (exit 0); one earlier run in parallel with other jobs failed on a warning and did not reproduce |
| Needs gate | `python scripts/check_contract_needs.py --contract docs/changes/pim-mail-write-operations.md --base 91d7dd72` @ 7724d881 | pass (exit 0) |
| VSIX packaging | fresh clone at d86ab160: `npm ci`, `npm run compile`, `node packages/core/build.js --minify`, `vsce package --no-dependencies` in core, pim, pim-outlook-com, recorder, mcp, flow, kanban | pass: 7 VSIXs at 0.42.0; `jarvis-pim` carries `skills/jarvis-pim-mail/SKILL.md` identical to the source; `jarvis-pim-outlook-com` DisplayName `Jarvis PIM - Outlook COM` |
| Live `ensureScope` (dryRun, create, idempotent) | scratch harness, temporary Inbox child folder, `hw-outlook-com` @ 5bd9ffcc | pass; folder removed afterwards |
| Live `reveal` unread check | same harness, `IPM.Note` @ d86ab160 | pass: inspector open, UnRead true, also after closing the inspector |
| Acceptance journey | not run by Quality (needs the Extension Development Host, the Actor chat and test mails) | not run; presented to the User under User Validation |

When `Quality@Crew1` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/pim-mail-write-operations`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test caused by the change, unconfirmed against the original branch base, or preventing verification of its changed behavior (see `Test Execution`; confirmed inherited baseline failures that do not mask verification are recorded there and referred to `Project Manager@` for disposition). For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

None

## User Validation

**Recorded by:** Quality<br>
**Status:** not applicable

After `Quality@Crew1` records `proceed`, `Quality@Crew1` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User executes the validation procedures and communicates the decision directly to `Quality@Crew1`, who records it here. If the User accepts, `Quality@Crew1` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew1` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| Observable outcome of `US_PIM_MAILWRITE` (an Actor handles mail without sending or deleting it) | not applicable: the User explicitly delegated validation (15:30 CET, direct answer to Quality: "Ich delegiere: die Evidenz genügt (Tester-Live-Lauf plus Quality-Prüfung)") and accepts the test evidence in `Test Design` and `Test Execution` (suite, lint, docs build, 7 VSIXs, the Tester's live runs and Quality's live `reveal` check against Outlook) as sufficient; the Extension Development Host journey for this story was not run | 2026-12-16 |

**Decision:** explicit User delegation from the artifact row

## Closure

**Status:** closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `pim-mail-write-operations`, and integrates `feature/pim-mail-write-operations`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/pim-mail-write-operations` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew1` to merge `development` into `feature/pim-mail-write-operations`, re-run affected tests, and perform a `Quality@Crew1` delta-check, then squash-merge `feature/pim-mail-write-operations` into `development`.

After integration, `Project Manager@` runs `syspilot.contract-statistics`, completes the Closure checklist, sets the header Status `closed` and commits that closure on `development` while still holding `development`. Only after the closure commit exists does `Project Manager@` verify `git -C Crew1 status --short` is empty and `git -C Crew1 checkout --detach development` succeeds (keeping `Crew1` held and escalating if either check fails) before releasing `development` and `Crew1`, so another Contract never touches `development` or `Crew1` before closure is committed and the crew worktree is clean. When more than one crew is active, `Project Manager@` then triggers the two-stage crew Retro for participating roles (update own `context.md`, read same-role peer `context.md`, discuss/escalate contradictions; durable role rules are promoted later via `Admin@` under [Process Change](process-change.md)).

- [x] Every included artifact or gate has terminal status and completion evidence.
- [x] Intent and outcome are `approved`.
- [x] Quality has recorded `proceed`.
- [x] Open Findings contains `None`.
- [x] User validation is `accepted`, or its explicit User delegation is recorded in the artifact row.
- [x] The feature branch is squash-integrated into `development`.
- [x] Current blocker is `none`.
- [x] The Project Manager ran the `syspilot.contract-statistics` skill after validation and the record exists in `.syspilot/stats/`.
- [x] Header Status is `closed`, committed on `development`, and `Crew1` is verified clean (`git status --short` empty) and detached onto `development` before `development` and `Crew1` are released.

**Final outcome:** Quality `proceed`, User explicitly delegated User Validation (2026-12-16 15:30 CET); squash-integrated into `development` at `a1a15b3e` (feature branch `feature/pim-mail-write-operations` retained); contract statistics recorded at `.syspilot/stats/pim-mail-write-operations-stat.md`.
