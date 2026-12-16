# Change Contract: pim-api-v2-mail-read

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
| 2026-12-16 | 00:14 | Project Manager | Architect | User approved Contract release (unattended mode) at 00:14 CET; handing off for Product Specification. |
| 2026-12-16 | 07:35 | Architect | Admin | Specified PIM API v2, mail facet, `jarvis_pim_mail` tool, mail skill and Outlook mail read; strict build and spec tests pass. Skill is named `jarvis-pim-mail` (flagged USER REVIEW REQUIRED); `packages/pim` needs a new skill provisioning call. |
| 2026-12-16 | 09:50 | Admin | Architect | Infrastructure complete: `packages/*/skills/**` is now tracked, `Crew1` toolchain restored, full suite green (use `--testTimeout=60000 --maxWorkers=2`). PM added a User-approved scope item (2026-12-16 09:18 CET): Outlook COM background polling timeout 10 s to 60 s with a 50 s flag-lookup budget, and `ActorMailStatus` keeps a provider's last indicators on a failed read and keeps a `flag` when `checked: false`; `SPEC_OLK_MAILREAD`, `SPEC_ACTOR_MAIL`, Scope and your row need that before Developer starts. |
| 2026-12-16 | 09:52 | Architect | Developer | Added the User-approved scope item to Scope, `REQ_ACTOR_MAIL` AC-10/AC-17, `SPEC_ACTOR_MAIL` and `SPEC_OLK_ACTORMAIL`/`SPEC_OLK_MAILREAD`: 60 s background timeout, 50 s flag budget, last-result retention per provider; strict Sphinx build clean. |
| 2026-12-16 | 10:16 | Developer | Tester | Implemented v2 API, mail tool, skill and Outlook COM mail facet; unit suite, lint and compile green. The COM list/get/scopes/accounts scripts parse but were never run against Outlook, so live checks under `hw-outlook-com` are open. Documentation Impact (Technical Writer) is still pending. |
| 2026-12-16 | 10:45 | Tester | Developer | Added 32 requirement tests (31 pass, 1 `it.fails`) and ran the facet live read-only: one defect in `LIST_SCRIPT` (S/MIME mail makes unfiltered `list` fail) and one tool gap (`@Inbox` in scopes); Architect questions are open under Test Design finding 3. |
| 2026-12-16 | 11:05 | Developer | Tester | Fixed findings 1 and 2 in `34941c8e`: `LIST_SCRIPT` no longer keys `$seen` on an empty EntryID (S/MIME), and `scopes` always adds `@Inbox`; the `it.fails` test is now `it`. Full suite, lint and compile pass; the S/MIME list fix is not run live. Finding 3 awaits Architect. |
| 2026-12-16 | 10:40 | Tester | Developer | Live recheck confirms findings 1 and 2 fixed; new defect (finding 5): unscoped unfiltered `list` over 40+ folders times out at 30 s. |
| 2026-12-16 | 10:45 | Developer | Tester | Fixed finding 5 in `c7237e6c`: `LIST_SCRIPT` collects candidates across folders with a cross-folder cutoff and builds summaries only for the newest `limit`; live unscoped `list` (limit 20) now 3 s (`openFlag` 26 s, `unread` 10 s); suite, lint, compile green. Finding 3 awaits Architect. |
| 2026-12-16 | 10:55 | Tester | Developer | Live recheck: finding 5 improved but finding 6 open: open-flag mails drop out of a combined `openFlag`+`unread` list, and `openFlag` lists time out. |
| 2026-12-16 | 10:55 | Developer | Tester | Finding 6 fixed in `4baecd15`: open flags are read by server-side restriction, never cut by `limit`, and come first; live `openFlag` 2 s (limit 5 and 200), `openFlag`+`unread` 2 s, `unread` 20 9-11 s, `since` 50 12 s; suite, lint, compile green. Unresolved: `limit` 200 still exceeds 30 s, because mass-recipient mails cost ~2.5 ms per resolved recipient (one mail has 488); the cut is a spec choice (cap recipients in list, or lower MAX_LIMIT), open with Architect. |
| 2026-12-16 | 11:20 | Tester | Architect | Live recheck confirms finding 6 fixed (`openFlag` 2 s, open flags first, due dates ascending). Needs a spec decision: finding 3 and the `limit` 200 timeout (finding 7). |
| 2026-12-16 | 10:47 | Architect | Developer | Decided findings 3 and 7 in the specs: scope without folder gives [], since/limit are validated and rejected not clamped, recipients capped at 10 in list with ecipientsTruncated; code and tests need to follow; strict Sphinx build clean. |
| 2026-12-16 | 11:40 | Developer | Tester | Implemented findings 3 and 7 in `2e444a36`: list caps `to`/`cc` at 10 with `recipientsTruncated` (get complete), unknown scope returns `[]`, `since`/`limit` rejected not clamped; tests added; suite, lint, compile green. Live: unscoped `limit` 200 24 s (was timeout, tight against 30 s), `limit` 20 3 s, unknown scope `[]` 1 s. |
| 2026-12-16 | 11:55 | Tester | Developer | Findings 3 and 7 verified live except reliability: unscoped `limit` 200 took 25 s, then timed out (finding 8); Architect restores the lost `AC-8:` label in `REQ_OLK_MAILREAD`. |
| 2026-12-16 | 12:10 | Developer | Tester | Finding 8 in `8e0a3dd1`: unscoped list bounds its scan with a per-folder cutoff over mail-only restrictions, and resolves recipients through the property accessor with a per-call cache; live `limit` 200 takes 22 s in three runs (was 24-30 s; `limit` 20 4 s, `unread` 20 6 s, `openFlag`+`unread` 3 s); suite, lint, compile green. The 30 s margin is about 8 s; raising or lowering the maximum is Architect's call. The `AC-8:` label in `REQ_OLK_MAILREAD` is Architect's artifact. |
| 2026-12-16 | 12:30 | Tester | Quality | Finding 8 verified live (`limit` 200 23.5-25.7 s in 4 runs, ~5 s margin); Test Design complete; journey `AC_PIM_MAILREAD_JOURNEY` and two edge cases not run live (see finding 9). |
| 2026-12-16 | 11:15 | Quality | Technical Writer | Gate check: `Documentation impact` is still pending and precedes Quality review; PM directed docs first (user guides, package READMEs, display-name rename, `jarvis-pim-mail` skill). Hand back to Quality when complete. |
| 2026-12-16 | 13:00 | Technical Writer | Quality | Documentation impact complete (pim guide, three package/root READMEs, rename). Strict docs build fails on Architect's `req_olk.rst:204` (`AC-8` indentation), not on docs. |
| 2026-12-16 | 11:25 | Quality | Architect | Review @ `db872c0c` blocked by two findings: `AC-8` indentation in `req_olk.rst` (yours) and two `extension-readiness-disclosure` tests broken by the doc rewording (Technical Writer, next). Code review, MECE and Trace clean; lint, compile pass. |
| 2026-12-16 | 11:40 | Architect | Technical Writer | Finding 1 fixed in `f3f2afeb` (`AC-8` list indentation, stray spaces); finding 2 is yours: restore the exact sentence, then hand back to Quality. |
| 2026-12-16 | 11:45 | Technical Writer | Quality | Finding 2 fixed: the exact sentence is restored in README.md, docs/user guides/pim.md and packages/pim/README.md, with Jarvis PIM only reads mail. added; xtension-readiness-disclosure.test.ts passes (7 of 7). |
| 2026-12-16 | 11:55 | Quality | Developer | Findings 1 and 2 verified (docs build, full suite, lint, 7 VSIXs from a fresh clone all pass). New live defect, finding 3: `get` of a listed S/MIME mail returns `staleRef` (ref id `e:`) instead of `needsUserInteraction`; `hw-outlook-com` released. |
| 2026-12-16 | 12:30 | Developer | Quality | Finding 3 fixed in `2d2fa4b9`: a protected mail without EntryID and Message-ID gets its own `s:` ref and `get` reports `needsUserInteraction`; test added; live: 2 protected mails listed with distinct refs, both `get` to `needsUserInteraction`, a normal `get` still ok with `UnRead` kept; suite, lint, compile green. |
| 2026-12-16 | 13:12 | Quality | Project Manager | Quality `proceed` at `736dc8c8`, `Open Findings` None, `hw-outlook-com` and `hw-edh` released. The User explicitly delegated User Validation (13:10, evidence suffices), so it is `not applicable`; the EDH journeys were not run. Ready for integration and closure. |

## Intent And Outcome
**Status:** approved<br>
**Approval evidence:** User approved scope and 3-slice plan on 2026-12-16 at 00:05 CET (direct v1-to-v2 replacement, attach-only tree polling, all-accounts default, opaque ItemRef, displayName rename, and bundled mail skill).

### Goal

Deliver Change 1 of the 3-slice PIM mail port (K119, based on Research `FI-2026-12-14-pim-mail-port-analysis.md`): replace `JarvisPimApi` v1 with the provider-and-facets `JarvisPimApi` v2 across `packages/pim` and `packages/pim-outlook-com`, rename the Outlook COM extension display name to `Jarvis PIM - Outlook COM`, and ship the read-only `jarvis_pim_mail` slice together with a bundled `jarvis-pim.mail` skill ready for live VSIX validation.

### Value

- Establishes a multi-provider, multi-domain PIM extension contract (`mail`, `tasks`, `categories`, and cleanly extensible to `calendar` and `messaging` facets) over shared accounts, capabilities, identity, and typed errors without duplicating provider sessions.
- Proves the v2 API and read-only mail workflow across the real VS Code extension boundary in a safe, non-mutating first vertical slice before adding triage write operations (K120) or worker/power features (K121).
- Gives actors concise, schema-strict mail tools backed by a provisioned skill covering conventions, error handling, and safety boundaries.

### Scope

- **`JarvisPimApi` v2 (direct replacement of v1):** Replace v1 per-domain registries with a single `registerProvider` contract exposing optional domain facets (`mail`, `tasks`, `categories`, extensible for `calendar`/`messaging`) over shared `accounts`, queryable `capabilities`, typed errors (including `unsupported`, `notFound`/`staleRef`, `unavailable`, `needsUserInteraction`, `timeout`), and provider-owned opaque `ItemRef { provider, account, id }`. Migrate existing categories, tasks, and actor-mail indicators in `packages/pim` and `packages/pim-outlook-com` to v2 (no v1 compatibility shim).
- **Actor-Scope split & Outlook COM identity/startup:** Provider owns the target-system mapping mechanism (Outlook COM mail → routing folder) via uniform scope primitives; `jarvis-pim` owns Jarvis actor names, `@Inbox` special role, and Actor-Tree badges. Outlook COM uses `PR_INTERNET_MESSAGE_ID` as primary durable key with `EntryID`/`StoreID` fallback for MAPI-native items without Message-ID. Active mail tool calls start Outlook when not running; silent background tree-indicator polling stays attach-only.
- **Read-only `jarvis_pim_mail` tool & Outlook COM implementation:** Support `list` (combined unread / open-flag / actor-scope query; all accounts by default with account visible on every item; explicit `[]` on empty results; ISO-8601 timestamps with offset; resolved sender/recipient display name + SMTP where available; S/MIME items reported via `needsUserInteraction`/status without triggering a PIN dialog), `get` (full body by `ItemRef`, guaranteed not to mutate `UnRead`), and `accounts`/`scopes` listing.
- **Display name rename:** Rename `packages/pim-outlook-com` `displayName` and output channel from `Jarvis PIM — Outlook COM` to `Jarvis PIM - Outlook COM` (and align specs/docs/tests).
- **Bundled `jarvis-pim.mail` skill:** Keep `jarvis_pim_mail` `modelDescription` concise with a strict `inputSchema` and reference to the skill; ship `jarvis-pim.mail/SKILL.md` from `packages/pim` via `provisionModuleAssets` covering usage, parameters, `@Inbox`, `ItemRef`/`staleRef`, S/MIME handling, and the read-only boundary.
- **Scope boundary:** Write/triage mutations (`setRead`, `setFlag`, `move`/`assignScope`, `ensureScope`, `createReplyDraft`, `reveal` — tracked in K120) and long-lived worker / bulk / search / threads / Sent / attachments / `onDidChange` (tracked in K121) stay out of this Change; the interface contains no `send` operation.
- **Background polling resilience (User-approved 2026-12-16 09:18 CET):** The Outlook COM background (`getScopeStatus`) timeout rises from 10 s to 60 s with a 50 s follow-up-flag budget; `ActorMailStatus` keeps a provider's last indicators when a read fails and keeps a `flag` when the lookup reports `checked: false`.
- **Affected areas:** Product specifications/Needs, `packages/pim`, `packages/pim-outlook-com`, build/packaging/test infrastructure, automated unit/system/acceptance tests, and user-facing documentation.

### Observable Outcome

- `packages/pim` exports `JarvisPimApi` v2 (`registerProvider` + domain facets), registers `jarvis_pim_mail` (read-only), and provisions `jarvis-pim.mail/SKILL.md` via `provisionModuleAssets`; existing category, task, and actor-mail-indicator behavior is preserved on v2.
- `packages/pim-outlook-com` carries display name `Jarvis PIM - Outlook COM`, registers its provider against `JarvisPimApi` v2, keeps background tree-indicator polling attach-only, starts Outlook if needed on active mail calls, and serves read-only `list`, `get`, and `accounts`/`scopes` safely (no `UnRead` side effect, S/MIME PIN-free).
- Automated tests (including unit, provider lifecycle, and requirement-level tests), zero-warning lint (`npm run lint`), strict Sphinx/Needs build (`docs/build.ps1 -Clean`), and clean VSIX packaging for all packages pass, producing installable VSIX files for live validation.

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row.<br>
**Scope change:** When the approved intent widens after a row reached a terminal status, `Intent and outcome` returns to `draft` until it is approved again, and each owner whose terminal row the wider intent may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Included | Owner | Completion evidence | Status |
|---|---|---|---|---|
| Intent and outcome | yes | Project Manager | Goal, value, scope, and observable outcome are explicit and approved | approved |
| Contract release | yes | User | User authorization to start the change; approved 2026-12-16 00:14 CET | approved |
| Version control | yes | Project Manager | Local branch `feature/pim-api-v2-mail-read`; squash-integrated into `development` at `d1a19633`; the branch is retained | merged d1a19633 |
| Product specification | yes | Architect | Changed specification artifacts are linked and checked | approved |
| Infrastructure impact | yes | Admin | Affected infrastructure artifacts are updated, or none is affected; workflow, CI and packaging impacts are confirmed against the infrastructure, not inferred from a Needs-only impact query | complete |
| Documentation impact | yes | Technical Writer | Affected user-facing documents are updated | complete |
| Implementation and unit verification | yes | Developer | Changed code and passing unit tests are recorded | complete |
| Test design | yes | Tester | Requirement-level tests and validation procedures trace to the changed specification | complete |
| Quality review and test execution | yes | Quality | Current judgment is `proceed` and `Open Findings` is `None` | complete |
| User validation | yes | User | Observable outcome is accepted or changes are requested | not applicable (explicit User delegation, see `User Validation`) |
| Closure | yes | Project Manager | Final outcome, integration commit `d1a19633`, and contract statistics (`.syspilot/stats/pim-api-v2-mail-read-stat.md`) are recorded | closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `pim-api-v2-mail-read` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `CrewN` across the entire Contract, `release-slot` across a Release, and `development` during its declared integration/closure phases), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below (and `Admin@CrewN` acquires `main` only during Release `Publication`). Tailor any host test-environment row below to `not applicable: {reason}` when the change does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `Crew1` | `Project Manager@` | Inspect live resource state and acquire the first free crew for `pim-api-v2-mail-read`; holds and queues are keyed by actor rather than `(actor, reason)`, so a crew already held by `Project Manager` for another Contract's slug means busy (defer in portfolio state until closure; never release another Contract's hold). Authorizes dispatch writes in `Crew1` and all `Current responsibility` writes on `feature/pim-api-v2-mail-read` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is committed on `development`, `Crew1` is verified clean (`git -C Crew1 status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspect live resource state at `Closure` (deferring in portfolio state if held by `Project Manager` for another Contract's Re-Integration delta-check), acquire once free for `pim-api-v2-mail-read`, and hold across Fast-Path or Re-Integration squash-merge, `syspilot.contract-statistics`, the `closed` Contract commit on `development`, and the `Crew1` clean-tree + detach verification onto `development` before releasing `development` and `Crew1` as specified in `Closure`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | Acquire for `pim-api-v2-mail-read` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `pim-api-v2-mail-read`) and release immediately after the run — always before handoff, `User Validation`, or integration. |
| `hw-win-sandbox` (Windows Sandbox VM) | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change | not applicable: no Windows Sandbox VM installation or isolation scenario is required for this Change |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Quality@Crew1`, `Tester@Crew1`, `Developer@Crew1`, or `Admin@Crew1`) | Acquire for `pim-api-v2-mail-read` before the run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `pim-api-v2-mail-read`) and release immediately after the run — always before handoff, `User Validation`, or integration. |

## Product Specification

**Status:** complete

### Affected Artifacts

Built with the project's impact skill. Record the query and give every reported ID one row with its disposition; add by hand the artifacts the query cannot report, such as new ones. The query output is a candidate list, not a complete scope.

Impact query: `get_need_links.py <ID> --direction both --depth 2 --flat` from `SPEC_PIM_API`, `REQ_PIM_API`, `REQ_PIM_MAILPROVIDER`, `US_PIM_PROVIDER_API` before editing, and from the new Needs `US_PIM_MAILREAD`, `REQ_PIM_MAILTOOL`, `REQ_PIM_MAILSKILL`, `REQ_OLK_MAILREAD`, `SPEC_PIM_MAILTOOL`, `SPEC_PIM_MAILSKILL`, `SPEC_OLK_MAILREAD`, `SPEC_PIM_API` after editing.

| Artifact | Change | Rationale |
|---|---|---|
| `US_PIM_PROVIDER_API` | modified | AC-6/AC-7: partial capabilities, clear "not supported" |
| `US_PIM_MAILREAD` | added | Actor reads mail read-only |
| `REQ_PIM_API` | modified | v2: `registerProvider`, `PimError`, `ItemRef`, `CallOptions.background`, capabilities, no v1 shim |
| `REQ_PIM_MAILPROVIDER` | modified | Mail facet with list/get/scopes/scope status; no send |
| `REQ_PIM_PROVIDER`, `REQ_PIM_TASKPROVIDER` | modified | `source` is the registering provider id |
| `REQ_PIM_MAILTOOL` | added | Read-only tool `jarvis_pim_mail` |
| `REQ_PIM_MAILSKILL` | added | Bundled mail skill |
| `REQ_ACTOR_MAIL` | modified | Indicators use `getScopeStatus` with `background: true` |
| `REQ_OLK_COMBRIDGE`, `REQ_OLK_TASKPROVIDER`, `REQ_OLK_TASKENABLE`, `REQ_OLK_CATENABLE` | modified | Facets of the `outlook` provider |
| `REQ_OLK_ENABLE` | modified | New AC-4: display name `Jarvis PIM - Outlook COM` |
| `REQ_OLK_MAILREAD` | added | Outlook COM mail facet |
| `REQ_CFG_GROUPS`, `SPEC_OLK_SETTINGS`/`spec_cfg.rst` | modified | Hyphen in the display name |
| `SPEC_PIM_API` | modified | v2 TypeScript contract |
| `SPEC_PIM_IMAILPROVIDER` | modified | `MailFacet` and mail model |
| `SPEC_PIM_IFACE`, `SPEC_PIM_ITASKPROVIDER` | modified | Facet notes |
| `SPEC_PIM_MAILTOOL`, `SPEC_PIM_MAILSKILL` | added | Tool and skill design |
| `SPEC_ACTOR_MAIL` | modified | `getScopeStatus(..., { background: true })` |
| `SPEC_OLK_SETTINGS`, `SPEC_OLK_TASKENABLE`, `SPEC_OLK_CATENABLE` | modified | Single provider registration re-registered on toggle change |
| `SPEC_OLK_ACTORMAIL` | modified | Implements `getScopeStatus`; `background` is attach-only |
| `SPEC_OLK_MAILREAD` | added | COM implementation, timeouts, item reference |
| `SPEC_MOD_PIM_PKG`, `SPEC_MOD_PIM_OLK_PKG` | modified | v2, skill provisioning, display name |
| `AC_PIM_MAILREAD_JOURNEY` | added | `docs/acceptance/ac_pim_mailread.rst`, validates `US_PIM_MAILREAD` |
| `MOD_PIM` (`docs/product/index.rst`) | modified | Description mentions read-only mail |
| `AC_ACTOR_MAIL_*_JOURNEY`, `AC_OLK_SWITCH_JOURNEY`, `AC_PIM_PROVIDER_SPLIT_JOURNEY`, `REQ_ENG_*`, `REQ_MOD_*`, `SPEC_ENG_*`, `SPEC_ACTOR_SCANNER/TREE`, `SPEC_PIM_CATVIEW`, `SPEC_REL_PKGCONTRACT`, `US_*` neighbours, other candidates | no change | Reviewed; wording stays true (the old journeys name no API version or em dash) |

### Decisions And Evidence

| Decision or check | Evidence |
|---|---|
| One provider registration per extension with facets mail/tasks/categories; duplicate `id` throws; no v1 shim | `SPEC_PIM_API` |
| `capabilities` gates calls; typed `PimError` codes; opaque `ItemRef` | `SPEC_PIM_API`, `SPEC_PIM_IMAILPROVIDER` |
| `CallOptions.background`: indicators never start Outlook, tool calls do | `SPEC_ACTOR_MAIL`, `SPEC_OLK_MAILREAD` |
| Scope model: `@Inbox` = default Inbox, other scope = Actor name = direct Inbox child folder | `SPEC_PIM_IMAILPROVIDER`, `REQ_OLK_MAILREAD` AC-2 |
| Mail facet has no send; tool is read-only `list\|get\|accounts\|scopes`, default limit 20 (1..200), open flags first | `SPEC_PIM_MAILTOOL` |
| **USER REVIEW REQUIRED:** the Contract names the skill `jarvis-pim.mail`; VS Code skill names allow `[a-z0-9-]` and must equal the folder, and provisioning requires the namespace prefix, so the spec uses `jarvis-pim-mail` (namespace `jarvis-pim`). Cheapest to reverse: rename in `SPEC_PIM_MAILSKILL`. | `SPEC_PIM_MAILSKILL`, `REQ_MOD_SKILL_PROVISION` |
| Outlook timeouts: 60 s background (flag budget 50 s, User-approved 2026-12-16 09:18 CET), 30 s attach, 60 s when starting Outlook; one PowerShell process per call (worker deferred to K121) | `SPEC_OLK_MAILREAD`, `SPEC_OLK_ACTORMAIL` |
| Findings 3 and 7 (Tester): nonexistent scope returns [], not an error; alse filters count as unset; invalid since and non-integer or out-of-range limit are rejected, not clamped; list returns at most 10 recipients each in 	o/cc with ecipientsTruncated, get stays complete; MAX_LIMIT stays 200; without openFlag the flag-first order applies within the newest mails, openFlag: true returns flagged mails regardless of age | REQ_PIM_MAILPROVIDER AC-6/AC-8, REQ_PIM_MAILTOOL AC-2/AC-4, REQ_OLK_MAILREAD AC-7, SPEC_PIM_IMAILPROVIDER, SPEC_PIM_MAILTOOL, SPEC_OLK_MAILREAD |
| `ActorMailStatus` retains each provider's last successful result: a failed read keeps its indicators, `checked: false` keeps its last `flag` (User-approved scope item) | `REQ_ACTOR_MAIL` AC-10/AC-17, `SPEC_ACTOR_MAIL` read steps 3-4, AC-4, AC-6 |
| Durable mail key `PR_INTERNET_MESSAGE_ID` with EntryID fallback; S/MIME pre-check; UnRead restore | `SPEC_OLK_MAILREAD` |
| `packages/pim` has no `provisionModuleAssets` call yet; the spec adds one (Developer/Admin to confirm packaging) | `SPEC_PIM_MAILSKILL`, `SPEC_MOD_PIM_PKG` |
| `docs/releasenotes.md` keeps the old em-dash name in history; Technical Writer scope | not edited |
| Strict Sphinx build: all Needs checks pass; only warning is the offline intersphinx fetch (no proxy) | `sphinx-build -W --keep-going -E` |
| Spec tests | `vitest run acceptance-criteria-format user-story-personas-and-acs settle-draft-specifications`: 3 files, 24 tests passed |

## Infrastructure Impact

**Status:** complete

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| `.gitignore` | The managed `jarvis-*` rule ignores `packages/pim/skills/jarvis-pim-mail/` (`SPEC_PIM_MAILSKILL`), so the skill source could not be committed | Added `!packages/*/skills/**` after `# END JARVIS MANAGED`; `git check-ignore -v` now reports the source path as re-included, and the provisioned `.github/skills/jarvis-pim-mail/` stays ignored |
| `packages/pim/.vscodeignore`, `build.js`, `package.json` | Skill folder must ship in the VSIX | No change: `.vscodeignore` does not exclude `skills/`, so `vsce package --no-dependencies` includes it; Quality verifies VSIX contents |
| `.github/workflows/release.yml`, `.vscode/{launch,tasks}.json`, `scripts/generate-icons.mjs`, `test-environments/windows-sandbox/*`, `package-lock.json` | Package set is unchanged (7 VSIXs, same names) | None affected; confirmed by reading each file for `pim` entries |
| Core provisioning | Hyphen skill folders under namespace `jarvis-pim` are accepted | None: `assetProvisioning.ts` accepts prefixes `${namespace}-` and `${namespace}.` |
| `src/tests/__mocks__/vscode.ts` | `lm.registerTool`, `extensions.getExtension`, `createOutputChannel` exist | None known; Developer re-checks when v2 code needs other `vscode` members |
| Existing tests on v1 (`pim-provider-api`, `pim-provider-lifecycle-system`, `pim-actor-mail-indicators`, `pim-categories-default`, `actor-mail`) | Assert `registerMailProvider`/`registerTaskProvider`/`registerCategoryProvider` | Not infrastructure: Developer and Tester migrate them to v2 |
| `python scripts/check_contract_needs.py --contract docs/changes/pim-api-v2-mail-read.md --base 0d950dd6` | Exits 1 as expected before implementation: six new Needs plus `US_PIM_MAILREAD` are `approved`, and `US_PIM_MAILREAD`, `US_PIM_PROVIDER_API` are not named in `User Validation` | Developer sets `implemented`; Quality names the User stories in `User Validation`; rerun at `proceed` |
| `Crew1` toolchain (`npm ci`, `compile`, `compile:packages`, `lint`, `npm test`) | `npm ci` failed with E401: the Artifactory token in the user and global `.npmrc` is rejected, while the registry serves tarballs anonymously; env `HTTP(S)_PROXY=http://127.0.0.1:3128` refuses connections | Fixed per process without touching the User's config: proxy variables unset and temporary token-free user and global npmrc (registry line only). Baseline @ `f38db804`: `npm ci`, `npm run compile`, `npm run compile:packages`, `npm run lint` pass; `npx vitest run --testTimeout=60000 --maxWorkers=2`: 94 files passed, 1393 tests passed, 3 skipped. With the default 5 s timeout and full parallelism, 18 git-worktree, messaging and provisioning tests time out on this machine (green when rerun with the longer timeout), so Quality and Developer use the same flags for the full suite |

## Implementation And Unit Verification

**Status:** complete

| Decision | Chosen approach | Relevant alternatives | Rationale and evidence |
|---|---|---|---|
| Provider error across extension bundles | `PimError` is duck-typed: the guard accepts any error named `PimError` with a valid `code`; the Outlook package defines its own same-shaped class | Share the class at runtime | `jarvis-pim` is a type-only external in `pim-outlook-com`, so the class cannot be imported there |
| Raw provider failures | Guard maps them to `unavailable` with `<displayName> is unavailable`; raw reason goes to `log.debug` only | Pass the message through | Paths and script text never reach the model |
| Outlook process timeout | `tasklist` preflight picks 30 s (running) or 60 s (must start); `background` is 60 s and never starts Outlook | Fixed timeout | `SPEC_OLK_MAILREAD`; a failed preflight counts as not running |
| Script inputs | JSON in `JARVIS_PIM_INPUT` / `JARVIS_ACTOR_NAMES`; never in script text | String interpolation | Injection safety; asserted in `pim-mail-api.test.ts` and `actor-mail.test.ts` |
| Retention | `ActorMailStatus` keeps each provider's last successful `{unread, flagged}`; failed read and `checked: false` reuse it | Clear on failure | User-approved scope item; old T-18 "removes the indicator" now asserts "keeps the last indicator" |
| Warn text on failed reads | `Outlook COM call failed (exit N)` without stderr | `exit N: <stderr line>` | Raw stderr stays at debug level |
| Display-name rename | `Jarvis PIM - Outlook COM` in `package.json`, README, output channel and provider `displayName` | none | `REQ_OLK_ENABLE` AC-4 |
| Need statuses | `REQ_/SPEC_` `PIM_MAILTOOL`, `PIM_MAILSKILL`, `OLK_MAILREAD` and `US_PIM_MAILREAD` set to `implemented` | none | Developer step in Infrastructure Impact |
| Not verified live | The COM scripts parse (PowerShell parser, 0 errors) and run against a fake in `actor-mail` tests only for the status read; list/get/scopes/accounts scripts were not run against Outlook | Acquire `hw-outlook-com` | No Outlook session was used; Tester runs live checks under `hw-outlook-com` |
| Build-Vsix for the sandbox | Not run | Run `test-environments/windows-sandbox/Build-Vsix.ps1` | Package set unchanged; `vsce ls` of `packages/pim` lists `skills/jarvis-pim-mail/SKILL.md` |

| Artifact | Change | Unit test evidence |
|---|---|---|
| `packages/pim/src/{api,MailFacet,PimProviderRegistry,MailTool,ActorMailStatus,extension}.ts`, `package.json`, `skills/jarvis-pim-mail/SKILL.md` | v2 API, guard registry, read-only `jarvis_pim_mail`, retention, skill; `IMailProvider.ts` removed | `npx vitest run --testTimeout=60000 --maxWorkers=2` @ `8839ad45`: 95 files passed, 1406 tests passed, 3 skipped |
| `packages/pim-outlook-com/src/{ComRunner,OutlookMailFacet,OutlookProvider,OutlookActorMail,extension}.ts`, task and category providers, `package.json`, `README.md` | One `outlook` provider with facet key re-registration, COM mail facet, `getScopeStatus`, rename | same run; `npm run lint` (0 warnings), `npm run compile`, `npm run compile:packages` clean @ `8839ad45` |
| `src/tests/{pim-mail-api,pim-provider-api,pim-provider-lifecycle-system,pim-actor-mail-indicators,pim-categories-default,actor-mail,tool-reference-namespace}.test.ts` | v1 tests migrated; new tests for guard, tool, Outlook facet calls, skill | same run |
| `docs/{design,requirements}/*.rst`, `docs/userstories/us_pim.rst` | Six Needs and `US_PIM_MAILREAD` set to `implemented` | `python scripts/check_contract_needs.py ...` leaves only the two User-validation findings (Quality) |

## Test Design

**Status:** complete

Requirement-level tests are in `src/tests/pim-mail-read-requirements.test.ts` (32 tests: 31 pass, 1 `it.fails`); `npx vitest run src/tests/pim-mail-read-requirements.test.ts --testTimeout=60000` on `0ef4cc92` plus this file. The validation procedure is `AC_PIM_MAILREAD_JOURNEY` (Architect, approved).

| Test | Kind | Traces to | Location |
|---|---|---|---|
| Action/parameter rejection, limit default and bounds, since/limit/boolean type checks, filter pass-through | system | `REQ_PIM_MAILTOOL` AC-1, AC-2 | `pim-mail-read-requirements.test.ts` |
| All accounts by default, named provider/account, ordering (open flags by due date, instants across offsets, complete is not open), per-target failures, `[]`/`[]` | system | `REQ_PIM_MAILTOOL` AC-2, AC-3, `REQ_PIM_MAILPROVIDER` AC-6 | same |
| `get` ref validation, `unsupported`, `staleRef`, no raw text; accounts/scopes shapes; no-provider message | system | `REQ_PIM_MAILTOOL` AC-5..AC-7, AC-9 | same |
| Scopes always include `@Inbox` | system | `REQ_PIM_MAILTOOL` AC-6 | same, `it.fails` (finding 2) |
| Manifest tool description/schema, no v1 `register*Provider`, no Outlook string in PIM | system | `REQ_PIM_MAILTOOL` AC-10, `REQ_PIM_API` AC-1, AC-9 | same |
| Skill content: actions, scopes, filters, order, ref handling, all error codes, read-only, data-not-instructions, provisioning | system | `REQ_PIM_MAILSKILL` AC-1..AC-4 | same |
| Outlook facet: timeouts (30/60 s, failed `tasklist`), attach-only flag, hostile inputs as data, no write/UI member except the UnRead restore, S/MIME check before body/recipients, default-folder constant, body only in `get`, early stop, S/MIME and `complete` mapping | system | `REQ_OLK_MAILREAD` AC-2..AC-11 | same |
| Live read-only run of accounts, scopes, list (unread, flagged, scoped, `since`, unknown scope), `get` of a read and an unread mail (unread kept), stale ref, bad account, under `hw-outlook-com` | live | `REQ_OLK_MAILREAD` AC-1..AC-5, AC-10 | run 2026-12-16; findings below |

**Findings (Tester):**

1. **Defect, `REQ_OLK_MAILREAD` AC-6/AC-7:** `list` without `unread`/`openFlag` fails with `unavailable` for a scope whose folder holds an S/MIME mail, and so does an unscoped list of the whole account when any folder does (live: one of 40+ Inbox child folders; every other scope and the `unread`/`openFlag` queries pass). The S/MIME items return an empty `EntryID`, and `$seen[$it.EntryID] = $true` in `LIST_SCRIPT` throws "array index evaluated to null". Required: such a folder lists its S/MIME mails with status `needsUserInteraction`. It needs Outlook, so no unit test.
2. **Defect, `REQ_PIM_MAILTOOL` AC-6:** the tool relays provider scopes and does not add `@Inbox` (AC: "always including `@Inbox`"); Outlook adds it, another provider need not. Either the tool adds it or the AC states the provider duty (Architect decides).
3. **Open, Architect:** (a) a `scope` that names no folder fails `notFound` for the whole account, while `REQ_PIM_MAILPROVIDER` AC-6 says an empty array when nothing matches; an Actor without a routing folder gets an error. (b) `unread: false` / `openFlag: false` count as unset in Outlook; AC-6 does not say. (c) `since: "1"` passes the tool's `Date.parse` check; AC-2 asks for ISO-8601. (d) `limit` 0, 2.7 or 500 is clamped, not rejected; AC-2 says "integer 1–200".
4. **Not run:** `get` of an S/MIME mail, Message-ID lookup in a non-Inbox child folder, `AC_PIM_MAILREAD_JOURNEY` (needs the EDH and `Test1` data). The real mailbox was only read; no unread mail was marked read.
5. **Recheck @ `8404e4fc` (live):** findings 1 and 2 are fixed (the S/MIME folder lists 20 mails, 7 as `needsUserInteraction` with empty preview; every scope lists). **New defect, `REQ_OLK_MAILREAD` AC-9/AC-11:** an unscoped, unfiltered `list` (`limit` 20) across the 40+ Inbox child folders exceeds the 30 s attach timeout and fails with `timeout` (a scoped list takes ~3 s; the default `limit` is applied per folder and each item reads recipients and body for the preview). Unscoped `unread`/`openFlag` queries pass. Required: the default unscoped list answers within the time limit, e.g. a limit-aware early stop across folders or a cheaper per-item cost; Architect decides if the timeout or the unscoped default is the spec change.
6. **Recheck @ `a13cd416` (live):** unscoped unfiltered `list` now answers (20: 5 s) but `limit` 200 times out (30 s). **New defect, `REQ_PIM_MAILTOOL` AC-2 / `REQ_OLK_MAILREAD` AC-9:** `openFlag` + `unread`, `limit` 5, unscoped returns 0 open-flag mails although the mailbox has open flags (an unfiltered list of 20 holds 1, `unread` 20 holds 2): the cutoff keeps the newest `limit` candidates by received time, so older open-flag mails drop out where "open flags first by ascending due date" requires them first. Required: open-flag mails are kept ahead of newer mails within `limit`. **Timing:** `openFlag` only (limit 5 and 200) times out at 30 s; `unread` 20 took 23 s and `since` 50 took 12 s; the Developer's 26 s for `openFlag` is a single lucky sample. Required: a query with a documented use (follow-up mail) answers reliably under the timeout.
7. **Recheck @ `3a7b923e` (live):** finding 6 fixed: `openFlag` 5 and 200: 2 s, all open and due dates ascending; `openFlag`+`unread` 5: 3 s with 5 open first; `unread` 20: 9 s. **Open, Architect (spec decision):** unscoped `limit` 200 still exceeds 30 s because every resolved EX recipient costs ~2.5 ms and some mails have hundreds (one has 488). Options: cap recipients per mail in `list` (`get` stays complete), lower the `limit` maximum, or lengthen the attach timeout; `REQ_PIM_MAILTOOL` AC-2/AC-4 and `REQ_OLK_MAILREAD` AC-7/AC-11 change with any of them. Tester view: cap recipients in `list` and say so in the skill. Also unclear: with no filter, open-flag mails older than the newest `limit` are not pulled to the front (AC-2 "open follow-up flags first"); state whether ordering applies within the limited set.
8. **Recheck @ `3254a933` (live):** findings 3 and 7 behave as specified: unknown scope `[]` (1 s), `unread: false` accepted, `to`/`cc` capped at 10 with `recipientsTruncated` (16 of 200 mails), `get` returns all (list 10 / get 15 recipients, `recipientsTruncated` false, unread kept). 46 tests pass in `pim-mail-read-requirements` and `pim-mail-api`. **Open defect, `REQ_PIM_MAILTOOL` AC-2 default query:** unscoped `limit` 200 took 25 s on the first run and timed out at 30 s on the second; this is not reliable. Required: a `limit` 200 list answers under the timeout on this mailbox, or the maximum is lowered by Architect decision. **Spec defect, `REQ_OLK_MAILREAD`:** the edit in `c33c582f` swallowed the `AC-8:` label; the text "message class is not a mail message (`IPM.Note` family)…" now continues AC-7. Architect restores `* AC-8:`.
9. **Recheck @ `ebf106d4` (live, 4 runs):** finding 8 fixed: unscoped `limit` 200 took 25.7, 24.5, 23.5 and 23.7 s (200 unique refs, max `to` 10), `openFlag`+`unread` 5 s, `unread` 20 5 s; 46 unit tests pass; `AC-8:` label restored in `e62188b9`. Margin to the 30 s timeout is about 5 s on this mailbox; Architect holds the maximum (`MAX_LIMIT` 200). Not run live: Message-ID lookup in a non-Inbox child folder, `get` of an S/MIME mail, `AC_PIM_MAILREAD_JOURNEY` (needs the Extension Development Host and `Test1` data).

## Documentation Impact

**Status:** complete

| Document | Required update | Evidence |
|---|---|---|
| `docs/user guides/pim.md` | New section "Reading mail with Actors" (tool, actions, scopes, limits, S/MIME, Outlook start, skill); intro and EXPERIMENTAL note say mail is read-only; display name `Jarvis PIM - Outlook COM` | Strict Sphinx build reports no finding in the guide |
| `packages/pim/README.md` | Read-only `#jarvis_pim_mail` tool and `jarvis-pim-mail` skill in intro and Features; EXPERIMENTAL note | in sync with the guide |
| `packages/pim-outlook-com/README.md` | Provider description names read-only mail access (display name was already renamed by Developer) | in sync with the guide |
| `README.md`, `packages/core/README.md` | Display name rename; PIM module row, feature list and EXPERIMENTAL note mention read-only mail | grep: no `PIM — Outlook COM` left outside history |
| `docs/releasenotes.md`, `docs/changes/v0.42.0/*` | Keep the em-dash name as history | not edited (Admin owns release notes) |

Note: `docs/build.ps1 -Clean` currently fails on `docs/requirements/req_olk.rst:204` (Architect's artifact): `* AC-8:` is indented 8 spaces instead of 3, giving "Unexpected indentation". Not caused by documentation edits.

## Quality Review

**Status:** proceed

**Current judgment:** `proceed` @ `736dc8c8`. Findings 1 to 3 are fixed and verified; `Open Findings` is `None`. Strict docs build (offline intersphinx warning only), lint, compile, the full suite (96 files, 1441 tests, 3 skipped), fresh-clone packaging of seven VSIXs, MECE, Trace and code review are clean. Live under `hw-outlook-com` (released): Message-ID lookup in a non-Inbox folder and the S/MIME `get` (`needsUserInteraction`, ref `s:`) pass; the mail-read and provider-split journeys are the User's to run. Residual risk: the S/MIME unit test checks script text through a mocked process, so the live run is the real evidence.

### Applied Review Methods

| Method | Selected scope | Evidence | Findings | Limits |
|---|---|---|---|---|
| Code review | `OutlookMailFacet.ts`, `MailTool.ts`, `PimProviderRegistry.ts`, `ActorMailStatus.ts` against `REQ_PIM_MAILTOOL`, `REQ_OLK_MAILREAD`, `REQ_ACTOR_MAIL` | Read in full @ `db872c0c`: inputs reach PowerShell only via `JARVIS_PIM_INPUT`, `get` restores `UnRead`, raw errors map to `unavailable`, retention keeps last result per provider | No finding | Scripts judged by reading; live behaviour rests on Tester's runs |
| MECE | `REQ_OLK_MAILREAD`, `REQ_PIM_MAILTOOL`, `REQ_PIM_MAILPROVIDER`, `REQ_PIM_API`, scope `same-document` (peers `REQ_OLK_*`, `REQ_PIM_*`, `REQ_ACTOR_MAIL`) | `analyze_mece.py <ID> --scope same-document`: findings `[]` | No structural finding | `structured-coverage-data-unavailable`; clauses of the mail needs read, no overlap with the task/category needs seen |
| Trace | `US_PIM_MAILREAD`, `REQ_OLK_MAILREAD`, `REQ_PIM_MAILTOOL`, both directions, depth 2 | `analyze_trace.py`: US to REQ to SPEC to `AC_PIM_MAILREAD_JOURNEY` resolve, no unresolved target | No structural finding | Semantic edge review not complete: `AC-8` of `REQ_OLK_MAILREAD` renders as a block quote, not a list item (finding 1) |

### Test Execution

Quality executes the tests the change affects (acquiring any required host test environment declared in `Resources` for `pim-api-v2-mail-read`, verifying in live resource state on any `Resource` wake-up that the active hold belongs to `Quality@Crew1` and `pim-api-v2-mail-read`, and releasing it immediately after the run, always before handoff, `User Validation`, or integration), and reviews the Developer's unit tests for whether they exercise the specified behaviour of their unit. When the change touches packages, manifests, READMEs or build files, Quality builds every VSIX that `.github/workflows/release.yml` packages from a clean tree (`npm ci`, `npm run compile`, `node packages/core/build.js --minify`, then `vsce package --no-dependencies` per package directory packaged in `.github/workflows/release.yml`; `--allow-missing-repository` only if a manifest lacks `repository`), checks the contents, and records it as its own row.

When a test failure appears unrelated to the change, Quality re-runs that same test with equivalent inputs and environment on the actual original branch base (`<first-branch-commit>^`, not the moving `development` tip) to verify whether the identical failure already existed at branch cut:
- **Unconfirmed or verification-masking failure:** Remains blocking in `Open Findings` and routes to the affected crew artifact owner (or escalates to `Project Manager@` when blocked outside crew scope).
- **Confirmed inherited baseline failure (does not mask verification of changed behavior):** Recorded separately from Change regressions in the table below with the base commit SHA, command, and matching failure, and surfaced to `Project Manager@` for recorded scope and remediation disposition rather than routed to a crew artifact owner.

| Test or run | Command and commit | Result |
|---|---|---|
| `npm run lint` | @ `160bd53b` (code unchanged since `db872c0c`: empty `git diff -- packages src`) | pass (0 warnings) |
| `npm run compile`, `npm run compile:packages` | @ `db872c0c`; code unchanged to `160bd53b` | pass |
| Full suite | `npx vitest run --testTimeout=60000 --maxWorkers=2` @ `db872c0c` | fail: 2 of 1443 (`extension-readiness-disclosure.test.ts` AC-1, AC-3; green in baseline `f38db804`, caused by the change) |
| Full suite (recheck) | same command @ `160bd53b` | pass: 96 files, 1440 tests, 3 skipped |
| Strict docs build | `docs/build.ps1 -Clean` @ `db872c0c` | fail: `req_olk.rst:205` "Unexpected indentation" |
| Strict docs build (recheck) | same @ `160bd53b` | pass except the offline intersphinx warning (environmental) |
| `check_contract_needs.py` | `--base 8ac89227^` @ `db872c0c` | only `US_PIM_MAILREAD`, `US_PIM_PROVIDER_API` not named in `User Validation` (Quality fills at `proceed`) |
| VSIX packaging | fresh clone of `160bd53b`: `npm ci`, `npm run compile`, `node packages/core/build.js --minify`, `vsce package --no-dependencies` for core, pim, pim-outlook-com, recorder, mcp, flow, kanban | pass: 7 VSIXs; `jarvis-pim` carries `extension/skills/jarvis-pim-mail/SKILL.md` (byte-identical to source), `jarvis-pim-outlook-com` DisplayName `Jarvis PIM - Outlook COM`; `npm ci` used a token-free npm config because the Artifactory token is rejected |
| Live read-only, `hw-outlook-com` (released) | Node harness over compiled `OutlookMailFacet` @ `160bd53b`, 1 account, 43 scopes | pass: `get` by Message-ID ref in a non-Inbox child folder returns the mail, unread state kept (unread before and after); fail: S/MIME `get` answers `staleRef` (finding 3) |
| Live recheck, `hw-outlook-com` (released) | same harness @ `736dc8c8` after `compile:packages` | pass: S/MIME `get` answers `needsUserInteraction` (ref `s:<subject>\|<received>`); non-Inbox `get` unchanged and unread kept |
| Full suite and lint (final) | `npx vitest run --testTimeout=60000 --maxWorkers=2`, `npm run lint` @ `736dc8c8` | pass: 96 files, 1441 tests, 3 skipped; 0 warnings |
| Not run | The mail-read journey of `US_PIM_MAILREAD` (EDH, `Test1` data, Actor chat) | `User Validation` |

When `Quality@Crew1` reaches `proceed` (`Open Findings` is `None`), it ensures every host test-environment resource it acquired is released and proceeds directly to `User Validation` on `feature/pim-api-v2-mail-read`.

## Open Findings

Keep this table synchronized with currently open findings, including every failing test caused by the change, unconfirmed against the original branch base, or preventing verification of its changed behavior (see `Test Execution`; confirmed inherited baseline failures that do not mask verification are recorded there and referred to `Project Manager@` for disposition). For each finding, Quality transfers current responsibility to the owner of the affected artifact. When Quality confirms the required outcome, remove the row. At closure this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| None | None | None |

## User Validation

**Recorded by:** Quality<br>
**Status:** not applicable

After `Quality@Crew1` records `proceed`, `Quality@Crew1` presents the observable outcome directly to the User with a direct link to this concrete Contract's `User Validation` section (opening or focusing the Contract in the User's editor only on User request, so gate presentation neither redirects active User typing nor leaves a stale editor buffer open). The User executes the validation procedures and communicates the decision directly to `Quality@Crew1`, who records it here. If the User accepts, `Quality@Crew1` transfers responsibility to `Project Manager@` for integration and closure. If the User requests changes, `Quality@Crew1` transfers responsibility to the crew artifact owner who can produce the required outcome.

Set this artifact to `not applicable` only when the User explicitly delegates validation of the finished outcome and that delegation is recorded in its artifact row. Operation mode does not delegate validation. In unattended mode, keep it `pending` until the User returns; Current responsibility stays with the User from Quality's `proceed` until the decision is recorded.

| Validation | Observation | Date |
|---|---|---|
| Observable outcome of `US_PIM_MAILREAD` (read-only mail by an Actor) and `US_PIM_PROVIDER_API` (provider split journeys) | not applicable: the User explicitly delegated validation (13:10 CET, direct answer to Quality: "die evidenz genügt für diesen schritt") and accepts the test evidence in `Test Execution` (suite, lint, docs build, 7 VSIXs, live read-only runs of the Outlook COM scripts against the real mailbox) as sufficient; the EDH journeys for these stories were not run | 2026-12-16 |

**Decision:** explicit User delegation from the artifact row

## Closure

**Status:** closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check), acquires `development` once free for `pim-api-v2-mail-read`, and integrates `feature/pim-api-v2-mail-read`:
- **Fast Path:** When `development` has not moved since the branch base (or has no overlapping changes), squash-merge `feature/pim-api-v2-mail-read` into `development`.
- **Re-Integration Path:** When `development` advanced with overlapping changes, keep holding `development` while directing `Crew1` to merge `development` into `feature/pim-api-v2-mail-read`, re-run affected tests, and perform a `Quality@Crew1` delta-check, then squash-merge `feature/pim-api-v2-mail-read` into `development`.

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

**Final outcome:** Quality `proceed` at `736dc8c8`, User explicitly delegated User Validation (2026-12-16 13:10 CET); squash-integrated into `development` at `d1a19633` (feature branch `feature/pim-api-v2-mail-read` retained); contract statistics recorded at `.syspilot/stats/pim-api-v2-mail-read-stat.md`.
