# Change Contract: pim-mail-attachments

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
| 2026-12-17 | 00:11 | Project Manager | Architect | User approved Contract release (autonomous mode) at 00:11 CET; handing off for Product Specification. |
| 2026-12-17 | 00:25 | Architect | Developer | Product Specification complete: new US/REQ/SPEC for attachments, provider/tool/skill/COM needs extended; build and spec tests pass; USER REVIEW REQUIRED on 25 MiB limit and run-code extension set. |
| 2026-12-17 | 00:30 | Developer | Admin | Implementation complete: code `00bab037`, Needs `b1eabf8b`; 129 PIM tests, lint and compile pass; live `isInline` check done, `hw-outlook-com` released. |
| 2026-12-17 | 00:27 | Admin | Technical Writer | Infrastructure confirmed: lint, compile, 132 PIM tests and both PIM VSIX packages pass; no CI/config change beyond the tool schema. Docs: docs/user guides/pim.md, packages/pim/README.md, packages/pim-outlook-com/README.md. |
| 2026-12-17 | 00:29 | Technical Writer | Tester | Updated `docs/user guides/pim.md`, `packages/pim/README.md`, `packages/pim-outlook-com/README.md`, and `README.md` with attachment metadata (`isInline`), `saveAttachment`, and safety/size/directory limits (`jarvis-pim-mail/SKILL.md` already updated by Developer); Sphinx build and `extension-readiness-disclosure.test.ts` pass. |
| 2026-12-17 | 00:33 | Tester | Quality | Test design complete: 45 system tests (real PowerShell for the name rules) pass, lint and docs build clean; no defect found, one observation and the live-Outlook residual in Test Design; new journey `AC_PIM_MAILATTACHMENT_JOURNEY`. |
| 2026-12-17 | 00:35 | Quality | User | Quality `proceed` at `387d8877`: MECE/Trace (14 Needs), code/spec safety review, 208 tests across 11 suites, lint (0 warnings), compile, strict docs build, and `pim`/`pim-outlook-com` VSIXs pass; Open Findings None. Ready for User Validation (`AC_PIM_MAILATTACHMENT_JOURNEY`, plus `USER REVIEW REQUIRED` on 25 MiB limit and run-code extension set). |
| 2026-12-17 | 00:38 | Quality | Project Manager | User explicitly waived/delegated User Validation to verification (2026-12-17 00:38 CET; Developer's live `hw-outlook-com` attachment save + 208 tests); `AC_PIM_MAILATTACHMENT_JOURNEY` remains `approved` (not run). Handing off for integration and Closure. |
| 2026-12-17 | 00:40 | Project Manager | Developer | Re-Integration Path (`development` held by PM@): K125 (`cd752887`) landed on `development` with 6 overlapping files (`SKILL.md`, `pim.md`, `packages/pim/README.md`, `us_pim`/`req_pim`/`spec_pim.rst`). Merge `development` into `feature/pim-mail-attachments`, reconcile both K125 and K126 cleanly, re-run affected tests (incl. `pim-mail-skill-requirements.test.ts`, `extension-readiness-disclosure.test.ts`, lint, strict docs), and hand to `Quality@Crew2` for delta-check. |
| 2026-12-17 | 00:50 | Developer | Quality | Merged `development` (`cd752887`); conflicts only in `req_pim.rst`, `packages/pim/README.md`, `SKILL.md`: both kept, my skill AC renumbered `REQ_PIM_MAILSKILL` AC-6 to AC-10 (K125 keeps AC-6 to AC-9, references in tests and Contract updated), Attachments and Errors are `###` in the Tool Reference. 190 tests in 8 suites, lint, compile, strict docs build pass. |
| 2026-12-17 | 00:45 | Quality | Project Manager | Re-Integration delta-check `proceed` at `0082d684`: verified both K125 (`cd752887`) and K126 intents survived across all 6 overlapping files (`REQ_PIM_MAILSKILL` AC-6..9 + AC-10, `SKILL.md`, `packages/pim/README.md`, `docs/user guides/pim.md`, `us_pim.rst`, `spec_pim.rst`); 217 tests (12 suites), lint, compile, strict docs build, `check_contract_needs.py` (exit 0), and merged `packages/pim` VSIX pass. Ready for squash-merge and Closure. |

## Intent And Outcome

**Status:** approved<br>
**Approval evidence:** User approved starting K126 on `Crew2` on 2026-12-17 at 00:05 CET (attachment metadata on `get` and read-only attachment export/save via `jarvis_pim_mail` and `Jarvis PIM Outlook COM`).

### Goal

Add read-only attachment support to `MailFacet`, `jarvis_pim_mail`, `Jarvis PIM Outlook COM`, and the bundled `jarvis-pim-mail` skill (K126): expose attachment metadata on `get` and provide a safe, read-only action (`saveAttachment`) to export a selected attachment to a local file path so actors can inspect substantive PDF/DOCX/PPTX/XLSX attachments with existing local tools instead of forcing the User to open Outlook.

### Value

- Enables actors to summarize and act on business mails whose actual content lives in attachments (org announcements, meeting minutes, slide decks, spreadsheets) rather than producing hollow summaries.
- Keeps inline signature icons and embedded images distinguishable from real attachments so actors do not waste time or disk space exporting decorative logos.
- Preserves all PIM safety boundaries: strictly read-only, never executes attachments, respects S/MIME `needsUserInteraction`, treats attachment contents strictly as data (never instructions), and enforces size/timeout and path-safety limits.

### Scope

- **Attachment metadata on `get` (`MailFacet` in `packages/pim` & `OutlookMailFacet` in `packages/pim-outlook-com`):** Extend the `get` mail result with an `attachments` array (always `[]` when none) carrying provider-neutral metadata per attachment: stable selector/id (e.g. 1-based index or provider attachment id), `fileName`, `size` (bytes), `contentType` / file extension where available, and `isInline` (distinguishing inline/embedded signature images from regular file attachments) — without downloading attachment bytes during `get` and without mutating `UnRead`.
- **Read-only attachment export (`saveAttachment`) on `MailFacet`, `jarvis_pim_mail`, and `Jarvis PIM Outlook COM`:**
  - Advertise attachment capability via the existing `MailFacet` capability model (returning typed `unsupported` when a provider lacks attachment support).
  - Accept a mail `ref`, an attachment selector (`attachmentId`), and a local destination path (or safe default under a temp/workspace directory as specified by Architect), enforce a clear size limit and timeout, refuse path traversal / unsafe overwrites cleanly, never execute the saved file, preserve `UnRead`, and return the saved file path and metadata (`fileName`, `size`, `contentType`).
  - Handle S/MIME items via the existing `needsUserInteraction` pre-check (never triggering a PIN dialog) and map missing/moved mails or invalid attachment selectors to typed `staleRef` / `notFound` errors.
- **`jarvis_pim_mail` tool & bundled `jarvis-pim-mail` skill (`packages/pim`):** Add `saveAttachment` to `jarvis_pim_mail`'s `inputSchema`, handler, and `modelDescription`, and document attachment metadata, inline filtering, `saveAttachment`, size limits, and the data-not-instructions / never-execute safety boundary in `packages/pim/skills/jarvis-pim-mail/SKILL.md`.
- **Scope boundary:** Strictly read-only (no adding/removing/modifying attachments on mails or drafts, no execution of saved files, no built-in PDF/DOCX/PPTX parser inside `packages/pim`); no `send` or `delete`; long-lived PowerShell worker, bulk operations, search, threads/Sent, forward+Cc, and `onDidChange` remain in K121. Live Outlook checks must keep real mailbox/account/folder/subject/attachment names out of Contract evidence and OSS docs.
- **Affected areas:** Product specifications/Needs, `packages/pim`, `packages/pim-outlook-com`, automated unit/system/acceptance tests, and user-facing documentation (`docs/user guides/pim.md`, `packages/pim/README.md`, `packages/pim-outlook-com/README.md`; keep test-pinned disclosure sentences verbatim).

### Observable Outcome

- `jarvis_pim_mail` `get` returns `attachments` metadata (including `isInline`) without mutating `UnRead` or triggering S/MIME PIN dialogs, and `saveAttachment` saves a chosen attachment safely to disk with size/timeout enforcement and typed error handling.
- `packages/pim/skills/jarvis-pim-mail/SKILL.md` and user-facing PIM docs describe attachment metadata, inline filtering, `saveAttachment`, and the read-only / never-execute safety boundary.
- Automated tests (unit, requirement-level, and provider lifecycle), live read-only Outlook COM verification under `hw-outlook-com` (redacted), zero-warning lint (`npm run lint` — 0 errors and 0 warnings), strict Sphinx/Needs build (`docs/build.ps1 -Clean`), and clean VSIX packaging pass.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; approved 2026-12-17 00:11 CET | approved |
| Version control | yes | Project Manager | Local branch `feature/pim-mail-attachments`; squash-integrated into `development` at `a8a120e2`; the branch is retained | merged a8a120e2 |
| Product specification | yes | Architect | Changed specification artifacts are linked and checked | complete |
| Infrastructure impact | yes | Admin | Affected infrastructure artifacts are updated, or none is affected; workflow, CI and packaging impacts are confirmed against the infrastructure, not inferred from a Needs-only impact query | complete |
| Documentation impact | yes | Technical Writer | Affected user-facing documents are updated (`docs/user guides/pim.md`, `packages/pim/README.md`, `packages/pim-outlook-com/README.md`, `README.md`); `docs/build.ps1 -Clean` and `extension-readiness-disclosure.test.ts` pass | complete |
| Implementation and unit verification | yes | Developer | Changed code and passing unit tests are recorded | complete |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | complete |
| Quality review and test execution | yes | Quality | Current judgment is `proceed` and `Open Findings` is `None` | proceed |
| User validation | yes | User | Explicit User delegation to verification (2026-12-17 00:38 CET): User stated nothing to validate beyond verification that attachment loading/saving works | not applicable |
| Closure | yes | Project Manager | Final outcome, integration commit `a8a120e2`, and contract statistics (`.syspilot/stats/pim-mail-attachments-stat.md`) are recorded | closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `pim-mail-attachments` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@CrewN` acquires `main` only during Release `Publication`). Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew2` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `pim-mail-attachments`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew2` and all `Current responsibility` writes on `feature/pim-mail-attachments` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew2` is verified clean (`git -C Crew2 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `pim-mail-attachments`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew2` clean-tree + detach verification onto `development` before releasing `development` and `Crew2` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | Acquire for `pim-mail-attachments` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `pim-mail-attachments`) and release immediately after the run — always before handoff, `User Validation`, or integration. |
| `hw-win-sandbox` (Windows Sandbox VM) | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Quality@Crew2`, `Tester@Crew2`, `Developer@Crew2`, or `Admin@Crew2`) | Acquire for `pim-mail-attachments` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `pim-mail-attachments`) and release immediately after the run — always before handoff, `User Validation`, or integration. |

## Product Specification

**Status:** complete

### Affected Artifacts

Impact query: `REQ_PIM_MAILTOOL`; both directions; depth 2 (candidate list reviewed; unlisted IDs are unaffected).

| Artifact | Change | Rationale |
|---|---|---|
| `US_PIM_MAILATTACHMENT` | added | Outcome-only story: attachment metadata, save as file, never opened or run, limits, S/MIME, stale mail, guidance. |
| `REQ_PIM_MAILATTACHMENT` | added | Provider contract: `attachments` on `getMessage`, optional `saveAttachment`, directory, file name, limits, errors, result check. |
| `REQ_OLK_MAILATTACHMENT` | added | Outlook COM: 1-based id, `isInline` rule, S/MIME pre-check, UnRead restore, data-only inputs, no open/run. |
| `SPEC_PIM_MAILATTACHMENT` | added | Types, directory rule (workspace or temp), name reduction, run-code set, 25 MiB limit, tool result check. |
| `SPEC_OLK_MAILATTACHMENT` | added | PowerShell/COM sequence for metadata and `SaveAsFile`. |
| `REQ_PIM_MAILPROVIDER` | modified | AC-9 `getMessage` returns `attachments`; AC-7 unchanged (saving writes a file, not mail state). |
| `REQ_PIM_MAILTOOL` | modified | AC-1 enum, AC-5 `attachments`, AC-15 `saveAttachment`. |
| `REQ_PIM_MAILSKILL` | modified | AC-10 attachment workflow and data-not-instructions boundary. |
| `REQ_OLK_MAILREAD` | modified | AC-12 metadata on `getMessage`. |
| `SPEC_PIM_IMAILPROVIDER` | modified | `MailAttachment`, `MailMessage.attachments`, capability `saveAttachment`, optional facet member. |
| `SPEC_PIM_MAILTOOL` | modified | Action, parameters `attachmentId` and `directory`, handler logic, AC-6 and AC-11. |
| `SPEC_PIM_MAILSKILL` | modified | Skill body structure covers attachments. |
| `SPEC_OLK_MAILREAD` | modified | `getMessage` returns `attachments`. |
| `SPEC_PIM_API`, `SPEC_PIM_MAILWRITE`, `REQ_PIM_MAILWRITE`, `REQ_OLK_MAILWRITE` | no change | API stays v2 (capability added only); write specs untouched. |
| `AC_PIM_MAILREAD_JOURNEY`, `AC_PIM_MAILWRITE_JOURNEY` | no change by Architect | Tester adds attachment validation steps in Test Design. |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| Attachment id is the 1-based collection position, valid for the same mail (stale mail answers `staleRef`). | `REQ_OLK_MAILATTACHMENT` AC-1, `SPEC_OLK_MAILATTACHMENT`. |
| Default destination is a fresh `mkdtemp` folder under the OS temp folder; an explicit `directory` must be inside a workspace folder or temp. | `SPEC_PIM_MAILATTACHMENT`; rationale: the default can never overwrite, and the tool (not each provider) owns the boundary. |
| Overwrite policy: never replace; numbered name on clash. Name reduced to one safe segment. | `REQ_PIM_MAILATTACHMENT` AC-5. |
| Limits: 25 MiB and a run-code extension set refused with `unsupported`. **USER REVIEW REQUIRED** (starting values without data; a constant change to reverse). | `SPEC_PIM_MAILATTACHMENT` residual. |
| `saveAttachment` is a separate capability; `JarvisPimApi` stays v2; no separate setting. | `SPEC_PIM_IMAILPROVIDER`, `REQ_OLK_MAILATTACHMENT`. |
| Tool re-checks the provider result (path inside directory, name, size, extension) and removes a mismatch. | `SPEC_PIM_MAILATTACHMENT` AC-5. |
| Checks: `.\docs\build.ps1` succeeds with all sphinx-needs checks passed; the three spec Vitest suites: 24 passed. | Commit named in the HANDOFF. |
| Modified Needs (8, listed above) are set to `approved` until implemented; Developer sets `implemented`. | `scripts/check_contract_needs.py` before merge. |
## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| `packages/pim/package.json` manifest | `jarvis_pim_mail` gains `saveAttachment`, `attachmentId`, `directory` (no new command or contribution point) | Added by Developer in 00bab037; `manifest-invariant` passes. |
| Packaging (`jarvis-pim`, `jarvis-pim-outlook-com`) | None required | @ 2b2839b0: `vsce package --no-dependencies` rc 0 for both (59 and 20 files, temp output removed); `skills/jarvis-pim-mail/SKILL.md` is in the `jarvis-pim` VSIX. `Build-Vsix.ps1` (sandbox tool) not run: it only builds the same packages and no package list or script changed. |
| Lint, compile, tests | None required | @ 2b2839b0: `npm run lint` no warnings; `npm run compile:packages` rc 0; `pim-mail-attachment`, `pim-mail-api`, `pim-mail-read-requirements`, `pim-mail-write-requirements`, `pim-provider-api`, `manifest-invariant` 132/132 passed. |
| CI, workflow, scripts, `.vscode`, `test-environments`, `.gitignore`, mocks | None | Only `packages/pim/package.json` of these paths changed in d5573c42~1..2b2839b0; no new tracked path class. |
| `check_contract_needs.py` | One finding | `US_PIM_MAILATTACHMENT` not named in User validation section (Project Manager's section). |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Where the directory rule lives | `MailTool.ts` resolves (`path.resolve` + `fs.realpath` of the deepest existing ancestor), checks against the workspace folders and the real temp directory, creates the directory, and defaults to `fs.mkdtemp` under `<tmpdir>/jarvis-pim-attachments`. | Each provider enforces it. | One boundary for every provider (`SPEC_PIM_MAILATTACHMENT`); `..` escape and relative paths are rejected naming `directory` before any provider call (`pim-mail-attachment.test.ts`). |
| Workspace folders without `vscode` in the tool | `runMailTool(registry, input, env)` takes `env.workspaceFolders`; `extension.ts` passes `vscode.workspace.workspaceFolders`. | Import `vscode` in `MailTool.ts`. | `MailTool.ts` stays unit-testable without a host. |
| Result check | The tool `lstat`s the reported path only (never opens it): regular file directly in `directory`, basename equals `fileName`, extension not run-code, size equals `stat.size` and at most the limit; otherwise it removes the file when it lies in `directory` and answers `unavailable`. | Trust the provider. | `REQ_PIM_MAILATTACHMENT` result check; four mismatch cases tested. |
| Outlook file name and type rules | Reduced inside `SAVE_ATTACHMENT_SCRIPT` (last segment, illegal characters, trailing dots, device names, 120 characters, numbered clash name, `.msg` for embedded mails); run-code set and size refused with `PIM:unsupported` before `SaveAsFile`; `Type` 4 and 6 refused. | Reduce in TypeScript. | The free path is only known next to the file system in the script; reduction logic exercised in PowerShell on sample names; the tool repeats the run-code and size checks. |
| `isInline` | `PR_ATTACHMENT_HIDDEN` true or non-empty `PR_ATTACH_CONTENT_ID`, read through `PropertyAccessor`; metadata only. | `Type`/`Position` heuristics. | Live check below. |
| Error mapping | `PIM:unsupported` added to the marker set in `ComRunner.ts`; `notFound` text now names attachments; 60 s minimum timeout for the save. | Reuse existing markers only. | `SPEC_OLK_MAILATTACHMENT`; marker and timeout cases tested. |
| Skill | Developer wrote the attachments section of `jarvis-pim-mail/SKILL.md` (`REQ_PIM_MAILSKILL` AC-10). | Leave to Technical Writer. | Part of the skill requirement; Technical Writer covers the user-facing docs. |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/pim/src/MailFacet.ts`, `api.ts`, `PimProviderRegistry.ts` | `MailAttachment`, `attachments` on `MailMessage`, `SaveAttachmentParams`, `SavedAttachment`, `ATTACHMENT_MAX_BYTES`, `RUN_CODE_EXTENSIONS`, optional `saveAttachment`, capability `saveAttachment` (API stays v2), gated registry member. | `npx vitest run src/tests/pim-mail-attachment.test.ts src/tests/pim-mail-api.test.ts src/tests/pim-mail-read-requirements.test.ts src/tests/pim-mail-write-requirements.test.ts src/tests/pim-provider-api.test.ts` @ 00bab037: 129 passed |
| `packages/pim/src/MailTool.ts`, `extension.ts`, `package.json` | Action `saveAttachment` (`ref`, `attachmentId`, `directory`), directory rule, result check, env injection, schema and descriptions. | same run; `npm run lint` @ 00bab037: clean (0 warnings); `npm run compile:packages` @ 00bab037: ok |
| `packages/pim-outlook-com/src/OutlookMailFacet.ts`, `ComRunner.ts`, `OutlookProvider.ts` | Attachment metadata on `get`, `SAVE_ATTACHMENT_SCRIPT`, `saveAttachment`, capability and wiring, `unsupported` marker. | same run; generated scripts parse without PowerShell errors |
| `packages/pim/skills/jarvis-pim-mail/SKILL.md` | Attachments section and action row. | `pim-mail-write-requirements.test.ts` skill check @ 00bab037 |
| `src/tests/pim-mail-attachment.test.ts` (new) and four existing PIM suites | New cases: directory rules, result check, unsupported gate, Outlook mapping, data-only inputs, no forbidden calls; capability and action lists extended. | same run |
| Needs | 13 Needs set `approved` to `implemented` | `python scripts/check_contract_needs.py --contract docs/changes/pim-mail-attachments.md` @ b1eabf8b: only `US_PIM_MAILATTACHMENT` not named in User validation (Quality) |
| Live check (`hw-outlook-com`, acquired and released) | `get` on 7 mails with attachments: signature and embedded pictures reported `isInline: true` (21), ordinary files `isInline: false` (3), content types present; one small file saved, existed, size matched the file. No deviation from the `isInline` rule. Deviation: Outlook's reported `Size` differs from the saved file size, so the provider reports the saved file size. | Names, subjects and accounts deliberately not recorded. |
| Not run | `test-environments/windows-sandbox/Build-Vsix.ps1` (Quality packages the VSIX). | none |

## Test Design

**Status:** complete

| Test | Kind | Traces to | Location |
|---|---|---|
| Directory boundary: directory-link escape (existing and new sub-folder), `..name` folder accepted, mistyped parameters rejected before a provider call | system | REQ_PIM_MAILATTACHMENT AC-4, SPEC_PIM_MAILATTACHMENT AC-1 | `src/tests/pim-mail-attachment-requirements.test.ts` |
| Result check: path not directly in directory, link, 25 MiB boundary (inclusive, +1 refused), every run-code extension in upper case, macro documents accepted, malformed provider answers | system | REQ_PIM_MAILATTACHMENT AC-6, AC-8; SPEC AC-4, AC-5 | `src/tests/pim-mail-attachment-requirements.test.ts` |
| Provider error codes (staleRef, notFound, needsUserInteraction, unavailable, timeout, unsupported) returned as error object, no file left | system | REQ_PIM_MAILATTACHMENT AC-7 | `src/tests/pim-mail-attachment-requirements.test.ts` |
| Generated save script run in real PowerShell: name reduction (traversal, device names, invalid characters, 300 characters, empty), run-code test after reduction, numbered clash incl. case, embedded mail as .msg | system | REQ_OLK_MAILATTACHMENT, SPEC_OLK_MAILATTACHMENT, SPEC_PIM_MAILATTACHMENT AC-3 | `src/tests/pim-mail-attachment-requirements.test.ts` (Windows only) |
| Skill boundary text, tool schema, spec limits; get passes attachments (incl. []) through; metadata script reads only | system | US_PIM_MAILATTACHMENT AC-1, AC-7; REQ_PIM_MAILSKILL AC-6; REQ_PIM_MAILTOOL AC-15 | `src/tests/pim-mail-attachment-requirements.test.ts` |
| List attachments, save one, no overwrite, directory rule, refused kinds, missing mail or attachment, protected mail, data-not-instructions, guidance | validation | US_PIM_MAILATTACHMENT | `docs/acceptance/ac_pim_mailattachment.rst` (`AC_PIM_MAILATTACHMENT_JOURNEY`) |
| Residual: live Outlook COM and EDH runs not executed by Test design (`hw-outlook-com`, `hw-edh` not acquired); the COM calls of the save script (SaveAsFile, UnRead restore, embedded mail, type 4/6) are covered only by Developer's live check and the journey | n/a | REQ_OLK_MAILATTACHMENT | Quality / User Validation |
| Observation (no defect): a provider result whose path lies in a sub-folder of directory or reaches it through `..` is reported `unavailable`, but the tool removes the file only when its folder equals directory; a conforming provider never does this | n/a | SPEC_PIM_MAILATTACHMENT AC-5 | Quality |
| Residual: 25 MiB limit and run-code set are starting values (USER REVIEW REQUIRED); tested as specified | n/a | SPEC_PIM_MAILATTACHMENT | User Validation |

## Documentation Impact

**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/pim.md` | Documented attachment metadata (`attachments`, `isInline`) on `get`, `saveAttachment` (temp/workspace directory rule, non-overwrite clash naming, read-only toward mail), 25 MiB / program-or-script / linked-object / S/MIME refusals, and the data-not-instructions / never-execute boundary; verbatim disclosure sentence preserved. | this commit; `docs/build.ps1 -Clean` (exit 0, 0 warnings); `npx vitest run src/tests/extension-readiness-disclosure.test.ts` (7/7 passed) |
| `packages/pim/README.md` | Updated Mail tool summary with `get` attachment metadata/`isInline`, `saveAttachment`, and safety limits; verbatim disclosure sentence preserved. | this commit; `extension-readiness-disclosure.test.ts` (7/7 passed) |
| `packages/pim-outlook-com/README.md` | Added read-only attachment saving (without execution) to the intro summary. | this commit |
| `README.md` | Updated the Jarvis PIM Mail tool bullet to mention attachment metadata and read-only attachment saving (never opening or executing); verbatim disclosure sentence preserved. | this commit; `extension-readiness-disclosure.test.ts` (7/7 passed) |
| `packages/pim/skills/jarvis-pim-mail/SKILL.md` | Verified consistent with user-facing docs (updated by Developer in `00bab037` per `REQ_PIM_MAILSKILL` AC-10). | reviewed in this turn; no doc changes needed |

## Quality Review

**Status:** proceed

**Current judgment:** `proceed`. At `387d8877` every preceding artifact gate is complete; specifications (L0-clean `US_PIM_MAILATTACHMENT`, `REQ_PIM_MAILATTACHMENT`, `REQ_OLK_MAILATTACHMENT`, `SPEC_PIM_MAILATTACHMENT`, `SPEC_OLK_MAILATTACHMENT`, and 8 extended PIM/Outlook Needs), implementation (`packages/pim`, `packages/pim-outlook-com`, `jarvis-pim-mail/SKILL.md`), user-facing docs, tests (208 passed across 11 suites, including real PowerShell name-reduction tests), lint (0 warnings), compile, strict docs build, and both affected VSIXs (`packages/pim`, `packages/pim-outlook-com`) agree. Residuals for User Validation: end-to-end live EDH + Outlook Classic journey (`AC_PIM_MAILATTACHMENT_JOURNEY`; Developer's redacted `hw-outlook-com` check is recorded, Quality did not acquire `hw-outlook-com`/`hw-edh`) and the `USER REVIEW REQUIRED` starting values (25 MiB limit and run-code extension set).

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| MECE (`syspilot.mece`) | 14 impacted Needs (`US_PIM_MAILATTACHMENT`, `REQ_PIM_MAILATTACHMENT`, `REQ_OLK_MAILATTACHMENT`, `SPEC_PIM_MAILATTACHMENT`, `SPEC_OLK_MAILATTACHMENT`, `REQ_PIM_MAILPROVIDER`, `REQ_PIM_MAILTOOL`, `REQ_PIM_MAILSKILL`, `REQ_OLK_MAILREAD`, `SPEC_PIM_IMAILPROVIDER`, `SPEC_PIM_MAILTOOL`, `SPEC_PIM_MAILSKILL`, `SPEC_OLK_MAILREAD`, `AC_PIM_MAILATTACHMENT_JOURNEY`, `--scope same-document`) | `analyze_mece.py` @ `387d8877` after `docs/build.ps1 -Clean`: `findings: []` for all 14; `US_PIM_MAILATTACHMENT` L0-clean and unique AC IDs verified | None | Same-document peer scope; semantic review done directly on diff |
| Trace (`syspilot.trace`) | `US_PIM_MAILATTACHMENT`, `REQ_PIM_MAILATTACHMENT`, `REQ_OLK_MAILATTACHMENT`, `SPEC_PIM_MAILATTACHMENT`, `SPEC_OLK_MAILATTACHMENT`, `AC_PIM_MAILATTACHMENT_JOURNEY` (`--direction both --depth 2`) | `analyze_trace.py` @ `387d8877`: 0 unresolved targets; full US → REQ → SPEC → AC chain semantically consistent | None | Depth 2 |
| Code, safety-boundary & skill review | `packages/pim/src/MailTool.ts`, `packages/pim-outlook-com/src/OutlookMailFacet.ts`, `packages/pim/skills/jarvis-pim-mail/SKILL.md` | `resolveAttachmentDirectory` checks `realpath` against `os.tmpdir()` and `workspaceFolders` before provider call; `verifySavedAttachment` uses `lstat` (no open/read, rejects symlinks, enforces dir/name/size/run-code, unlinks in-dir mismatches); `SAVE_ATTACHMENT_SCRIPT` checks Type 4/6, size, `SafeName`, post-reduction run-code, non-overwrite clash naming, S/MIME pre-check, `UnRead` restore; skill states data-not-instructions & never-execute | None (Tester's non-blocking observation on non-conforming sub-folder path cleanup noted) | Live Outlook COM save/UnRead/S/MIME and EDH execution left to User Validation |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `pim-mail-attachments`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew2` and `pim-mail-attachments`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds every VSIX that `.github/workflows/release.yml` packages from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package directory packaged in `.github/workflows/release.yml`; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| Targeted & spec Vitest suites (11 files, 208 tests: `pim-mail-attachment`, `pim-mail-attachment-requirements`, `pim-mail-api`, `pim-mail-read-requirements`, `pim-mail-write-requirements`, `pim-provider-api`, `manifest-invariant`, `extension-readiness-disclosure`, `settle-draft-specifications`, `acceptance-criteria-format`, `user-story-personas-and-acs`) | `npx vitest run <11 files>` @ `387d8877` | pass (partial: full `npm test` not run) |
| Lint | `npm run lint` @ `387d8877` | pass, 0 errors, 0 warnings |
| Compile | `npm run compile`; `npm run compile:packages` @ `387d8877` | pass |
| Strict docs build | `docs/build.ps1 -Clean` @ `387d8877` | pass, 0 schema warnings |
| Contract Needs check | `python scripts/check_contract_needs.py --contract docs/changes/pim-mail-attachments.md` @ `387d8877` | partial (expected pre-validation): only `US_PIM_MAILATTACHMENT` AC-4 (User validation naming) open |
| Affected VSIXs (partial: in place, not a fresh clone; `npm ci` offline) | `npx vsce package --no-dependencies` in `packages/pim` (59 files) and `packages/pim-outlook-com` (20 files) @ `387d8877` | pass: `pim` carries `saveAttachment` in `package.json`, `skills/jarvis-pim-mail/SKILL.md`, and `out/MailTool.js`; `pim-outlook-com` carries `saveAttachment` and `isInline` in `out/OutlookMailFacet.js` |
| Live Outlook COM & EDH acceptance journey | `hw-outlook-com` and `hw-edh` not acquired by Quality (Developer recorded redacted `hw-outlook-com` check: 7 mails, 21 inline, 3 regular, 1 file saved & size-verified) | not run by Quality; User explicitly delegated User Validation to verification |
| Re-Integration delta-check vs `development` (`cd752887`, K125) | `npm run lint`, `npm run compile:packages`, `npx vitest run <12 suites>` (217 tests incl. `pim-mail-skill-requirements`), `docs/build.ps1 -Clean`, `check_contract_needs.py`, `packages/pim` VSIX (59 files) @ `0082d684` | pass: both K125 (AC-6..9, walkthrough/custom.md) and K126 (AC-10, `saveAttachment`, `isInline`) verified intact across all 6 overlapping files and packaged VSIX; 0 warnings, exit 0 |

When `Quality@Crew2` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/pim-mail-attachments`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test caused by the change, unconfirmed against the original branch base, or preventing verification of its changed behavior (see `Test Execution`; confirmed inherited baseline failures that do not mask verification are recorded there and referred to `Project Manager@` for disposition). For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
None

## User Validation

**Recorded by:** Quality<br>
**Status:** not applicable: explicit User delegation

After `Quality@Crew2` records `proceed`, `Quality@Crew2` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User executes the validation procedures and communicates the decision directly to `Quality@Crew2`, who records it here. If the User accepts, `Quality@Crew2` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew2` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| `US_PIM_MAILATTACHMENT` (AC-1..AC-7): attachment metadata on `get` (`isInline`), read-only `saveAttachment`, safety/size/directory limits, S/MIME & data-not-instructions | User explicitly delegated validation to verification ("da gibts nix zu validieren wenn die funktion tut was sie soll (also ein attachment lädt) dann ist alles gut, und das wäre verification"); covered by Developer's redacted live `hw-outlook-com` check (7 mails, 1 saved attachment verified) and 208 automated tests. Full acceptance journey was not executed (its Need stays `approved`). | 2026-12-17 |

**Decision:** explicit User delegation (User waived manual validation in favor of verification on 2026-12-17 00:38 CET)

## Closure

**Status:** closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `pim-mail-attachments`, and integrates `feature/pim-mail-attachments`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/pim-mail-attachments` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew2` to merge `development` into `feature/pim-mail-attachments`, re-run affected tests, and perform a `Quality@Crew2` delta-check, then squash-merge `feature/pim-mail-attachments` into `development`.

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

**Final outcome:** Quality `proceed` (Re-Integration delta-check @ `07d7fc69`), User explicitly delegated validation (2026-12-17 00:38 CET); squash-integrated into `development` at `a8a120e2` (feature branch `feature/pim-mail-attachments` retained); contract statistics recorded at `.syspilot/stats/pim-mail-attachments-stat.md`.
