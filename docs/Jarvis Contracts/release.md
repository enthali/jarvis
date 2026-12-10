# Release Process

Use this process for every publication of the Jarvis extensions. A release takes a state of `development` that already exists, every change in it already tested, and makes it public. Publication is irreversible: pushing a `v*` tag runs `.github/workflows/release.yml`, which creates the GitHub Release and publishes every extension to the VS Code Marketplace, on the release channel or, for a tag ending in `-pre`, on the pre-release channel. Everything this contract checks must therefore be true before the tag is pushed.

The Admin owns this process and runs it inside an execution crew (`Admin@CrewN`), while the Project Manager initiates the Contract and closes it on `development`. This process applies the [Contract Documents](contract-documents.md) method. The canonical Release Contract template lives here. A concrete release starts as a tailored copy at `docs/releases/v{version}.md`.

## Process Definition

- **Applicability:** Every publication of a Jarvis version.
- **Process owner:** Admin.
- **Canonical template:** The `Canonical Release Contract Template` section in this document.
- **Concrete instances:** `docs/releases/v{version}.md`, excluded from the documentation build in `docs/conf.py`.
- **Initial responsibility:** Project Manager, who acquires `release-slot` and a crew, creates `release/v{version}` from `development`, completes objective and scope, and prepares the Contract for the User-owned `Release start` gate.
- **First handoff:** `Admin@CrewN`.
- **Closure responsibility:** `Project Manager@`.
- **Closure conditions:** The checklist in the template's `Closure` section.

A Release runs on its own `release/v{version}` branch inside an assigned execution crew (`Crew1`, `Crew2`, …; bound by `Assigned crew`) while Changes and Process Changes may run concurrently in other crews on their `feature/*` branches and `@` stays on `development`. At most one Release Contract may be active at a time (`Project Manager@` holds `release-slot` from initialization through closure), preventing overlapping Releases from racing or publishing out of order across channels while leaving the remaining crew(s) free for concurrent Changes and Process Changes. Exclusive access to `release-slot`, crews, `development`, `main`, and any applicable host test environments is coordinated through the Jarvis Resource Mutex (`jarvis-actor.resources.instructions.md`, Core's generated `jarvis-resources.catalog.instructions.md`, and runtime state in `.jarvis/resources.yaml`) according to the template's `Resources` table: `Project Manager@` acquires `release-slot` and `<CrewN>` first, holds `development` only briefly to snap `Change Inventory` and cut `release/v{version}` (releasing `development` before awaiting `Release start`), and acquires `development` again at closure to back-merge the exact published `<main commit>`, while `Admin@CrewN` acquires `main` for `release-v{version}` during `Publication`. Adding a new resource group or category to this template runs under [Process Change](process-change.md).

Release work starts once the User sets the `Release start` gate to `approved`. Inside the crew, `Admin`, `Technical Writer`, and `Quality` work on `release/v{version}` and address each other by bare `<Role>`. After all five preflight checks pass on commit `P`, `Admin` hands responsibility to `Quality` for independent `Release Verification` and `Public content approval`. When `Release Verification` is `proceed` (`Open Findings` is `None`) and `Public content approval` is `approved`, `Admin@CrewN` publishes from `CrewN`. When the preflight fails, `Admin@CrewN` records the failure as an open finding and transfers responsibility to `Project Manager@`, who starts a problem analysis; the release continues once it is resolved.

## Release Contract Initialization

`Project Manager@` initializes a release as one consistent version-controlled state inside the assigned crew worktree without switching `@` off `development` and without holding `development` while waiting for a crew or for User approval:

1. Inspect live resource state first. Because the Resource Mutex keys holds and queues by actor (`Project Manager`) rather than `(actor, reason)`, a resource already held by `Project Manager` for another Contract's slug means busy with another Contract (never a grant and never queued; never release a resource held for another Contract), whereas a hold already owned by `Project Manager` for `release-v{version}` is **this** Release's own existing reservation and is reused directly without waiting, reacquiring, or releasing. If `release-slot` is held for another Release, park `release-v{version}` in portfolio state until that active Release closes; if `release-slot` is free, acquire it for `release-v{version}` (or reuse it when `Project Manager` already holds it for `release-v{version}`) so at most one Release runs from initialization through closure. Next, if `Project Manager` does not already hold a `<CrewN>` for `release-v{version}`, acquire the first free execution crew for `release-v{version}` — or, when all crews are held for other Contracts, keep holding `release-slot` for `release-v{version}`, park `release-v{version}` at this crew-acquisition step in portfolio state until `Project Manager@` releases a crew at closure, and resume here reusing the held `release-slot` — **before** acquiring `development` (never hold `development` while waiting for a crew, so occupied crews can acquire `development` to close and free one). `Project Manager@` holds `<CrewN>` and `release-slot` across the entire Release, authorizing the dispatch writes inside `<CrewN>` and every subsequent write on `release/v{version}` inside `<CrewN>` by the actor holding `Current responsibility` until closure.
2. Only after `Project Manager` holds both `release-slot` and `<CrewN>` for `release-v{version}`, check `development` in live resource state: if `development` is held for another Contract (for example a Re-Integration delta-check), keep holding `release-slot` and `<CrewN>` for `release-v{version}`, park `release-v{version}` at Step 2 until `Project Manager@` releases `development`, and resume at Step 2 reusing both held reservations; if `Project Manager` already holds `development` for `release-v{version}`, reuse that existing hold directly without waiting or reacquiring; if `development` is free, acquire it for `release-v{version}`. Once `development` is held, create the local release branch directly inside `<CrewN>` (`git -C <CrewN> checkout -B release/v{version} development`, leaving `@` untouched on `development`, and running `npm ci` when needed and `npm run compile:packages` inside `C:\workspace\jarvis.worktrees\<CrewN>` with uppercase `C:\` when `development` advanced across `package-lock.json` or `packages/*`).
3. Copy the canonical template from `# Release Contract: {VERSION}` through the end of this file to `docs/releases/v{version}.md` inside `<CrewN>`, using the intended version, and set `**Assigned crew:** <CrewN>` (which binds `release/v{version}` to `<CrewN>`).
4. Select the agreed Operation Mode and keep its definition with the specifics agreed with the User, remove the template note and the non-applicable mode rule, and complete the header, `Objective And Scope`, and the list of included changes closed on `development` at the branching commit (`Release start` stays `pending`).
5. Commit the proposed Release Contract on `release/v{version}` in `<CrewN>`, and immediately release `development` so `development` is never held across User review.
6. Ask the User to set the User-owned `Release start` gate to `approved`, and in that same step open the Release Contract in the User's editor, because the User reviews it before deciding; only the User sets this gate, and release work remains blocked until it reads `approved`.
7. Once `Release start` reads `approved`, commit the approved `Release start` state on `release/v{version}` in `<CrewN>` and transfer current responsibility to `Admin@<CrewN>`.

## Canonical Release Contract Template

# Release Contract: {VERSION}

**Status:** proposed | approved | active | blocked | published | closed<br>
**Process owner:** Admin<br>
**Current responsibility:** Project Manager<br>
**Assigned crew:** Crew1 | Crew2 | {CrewN}<br>
**Current blocker:** none | {decision or action currently needed}<br>
**Created:** {DATE}<br>
**Channel:** release | pre-release — decided with the User before Release start; the tag spelling in Publication follows it<br>
**Related GitHub Issue(s):** {#n, …} — delete this line if not applicable<br>
- **Operation Mode**: {select one of the following modes and agree its specifics for this release with the User before Release start; autonomous is the default}

*(Template note - delete this line and the non-applicable mode bullet once the mode is picked. A release ends in an irreversible publication, so it always runs with the User reachable.)*

- **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.
- **user-guided** - every actor involves the user in its decision-making before proceeding.

## Handover log

Format owned by: Project Manager

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section and remaining work in the open rows. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|

## Objective And Scope

**Status:** draft | approved

### Objective

{Why this release exists and what it makes available to users.}

### Included Changes

{The closed Change and Process Change Contracts integrated into `development` since the previous release, in integration order.}

### Known Limitations

{Constraints that remain true in this release. State only what this release delivers.}

## Artifacts, Ownership And Process Gates

**Applicability:** Each artifact owner decides and updates its own row; a row that does not apply is set to `not applicable` with its reason.<br>
**Scope change:** When the approved objective or the included changes widen after a row reached a terminal status, `Objective and scope` returns to `draft` until it is approved again, and each owner whose terminal row the wider scope may affect reassesses it: the owner sets the row back to `pending` or records in the row why its evidence still holds.<br>
**Ownership:** The `Owner` column of this table is the only statement of artifact and gate ownership in the Contract; section headings name no artifact owner.

| Artifact or gate | Owner | Completion evidence | Status |
|---|---|---|---|
| Objective and scope | Project Manager | Objective, included changes, and known limitations are explicit | draft / approved |
| Release start | User | User authorization to start the release; set by the User only | pending / approved |
| Change inventory | Admin | Every included Change and Process Change Contract is closed | pending / complete |
| Version | Admin | Version decided; every version marker updated on `release/v{version}` | pending / complete |
| Preflight | Admin | Build, lint, requirement-level tests, and strict documentation build pass on commit `P` on `release/v{version}` | pending / passed / failed |
| Release notes | Admin | `docs/releasenotes.md` covers every user-facing included change (`Release notes: yes` in `Change Inventory`) | pending / complete |
| User-facing documentation | Technical Writer | User-facing documentation describes what this release ships; where a guide or package README states a version, it is the current one | pending / complete / not applicable |
| Infrastructure impact | Admin | `release.yml` builds and publishes every package this release ships, including new ones | pending / complete / not applicable |
| Release verification | Quality | Current judgment is `proceed` and Open Findings is `None` | pending / proceed / blocked |
| Public content approval | User | User approval of the exact public GitHub Release title (the tag) and entire extracted `docs/releasenotes.md` body from `P`, presented directly to the User by `Quality@CrewN` accompanied by a direct link to the concrete Contract's `Public Content Approval` section (opening or focusing the Contract in the User's editor only on User request) before the tag is pushed; set by the User only | pending / approved / changes requested |
| Publication | Admin | Tag pushed (`v{version}` for a release, `v{version}-pre` for a pre-release), `release.yml` and `docs.yml` succeeded, GitHub Release and Marketplace versions match and sit on the Contract's channel | pending / published |
| Closure | Project Manager | `main` back-merged into `development`, statistics recorded, closed Contract committed and pushed on `development`, and resources released | pending / closed |

## Resources

Shared resources follow Jarvis Core's `jarvis-actor.resources.instructions.md` and generated `jarvis-resources.catalog.instructions.md` (with runtime state in `.jarvis/resources.yaml`, maintained by `Admin@`). Every resource acquisition records `release-v{version}` as the hold reason, and only the calling holder releases a resource. Crew actors never acquire their own `CrewN` resource, `development`, or `release-slot`: `Project Manager@` owns those reservations (holding `release-slot` and `CrewN` across the entire Release, and `development` only during branch cut and closure), and because holds and queues are keyed by actor, a crew actor acquiring `CrewN` queues behind `Project Manager@`'s hold and self-deadlocks; crew actors acquire only declared host test environments below and, for `Admin@CrewN` during `Publication`, `main`. Tailor any host test-environment row below to `not applicable: {reason}` when this release does not run against that environment.

| Resource | Holder | Lifecycle |
|---|---|---|
| `release-slot` | `Project Manager@` | Inspect live resource state first: acquire for `release-v{version}` when free, reuse directly without reacquiring when `Project Manager` already holds it for `release-v{version}`, or defer in portfolio state when held for another Release (holds and queues are keyed by actor rather than `(actor, reason)`; never release another Contract's hold). Held continuously from initialization through `Closure` so at most one Release runs at a time, and released last as specified in `Closure` after the `closed` Contract is pushed on `development`, `<CrewN>` is verified clean and detached onto `development`, and `development` and `<CrewN>` are released. |
| `Crew1` \| `Crew2` \| `{CrewN}` | `Project Manager@` | Acquired after `release-slot` for `release-v{version}` when free, reused directly without reacquiring on resume when `Project Manager` already holds it for `release-v{version}`, or deferred in portfolio state while keeping `release-slot` if all crews are busy (never acquiring `development` first). Authorizes dispatch writes in `<CrewN>` and all `Current responsibility` writes on `release/v{version}` (`Assigned crew`). Held through `Closure` and released only after the `closed` Contract is pushed on `development`, `<CrewN>` is verified clean (`git -C <CrewN> status --short` empty) and detached onto `development`, and `development` is released as specified in `Closure`. |
| `development` | `Project Manager@` | Inspected in live resource state at two phases — acquiring for `release-v{version}` when free, reusing the existing hold directly without waiting or reacquiring when `Project Manager` already holds it for `release-v{version}`, and deferring in portfolio state when held for another Contract: (1) in `Release Contract Initialization` Step 2 (only after holding `release-slot` and `<CrewN>`), held briefly to snap `Change Inventory`, cut `release/v{version}`, and commit the proposed Contract, then released immediately before awaiting `Release start`; (2) in `Closure`, held across the `<main commit>` back-merge, `docs/releases/v{version}.md` import, `syspilot.contract-statistics`, the `closed` Contract commit and push on `development`, and the `<CrewN>` clean-tree + detach verification onto `development` before releasing `development`, `<CrewN>`, and `release-slot` as specified in `Closure`. |
| `main` | `Admin@CrewN` | Acquired at the start of `Publication` for `release-v{version}` (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to `Admin@CrewN` and `release-v{version}`). Held while checking out `main` in `<CrewN>`, fast-forwarding from `origin/main`, verifying version monotonicity, squash-merging `release/v{version}`, tagging, pushing `main` and the tag, and switching `<CrewN>` back to `release/v{version}` before releasing `main`. |
| `hw-outlook-com` (classic Outlook COM/MAPI profile) | Test-running crew actor (`Admin@CrewN` or `Quality@CrewN`) | Acquire for `release-v{version}` before the `Preflight` or `Release Verification` run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `release-v{version}`) and release immediately after the run — always before handoff or `Public content approval`; or `not applicable: {reason}`. |
| `hw-win-sandbox` (Windows Sandbox VM) | Test-running crew actor (`Admin@CrewN` or `Quality@CrewN`) | Acquire for `release-v{version}` before the `Preflight` or `Release Verification` run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `release-v{version}`) and release immediately after the run — always before handoff or `Public content approval`; or `not applicable: {reason}`. |
| `hw-edh` (shared-profile Extension Development Host) | Test-running crew actor (`Admin@CrewN` or `Quality@CrewN`) | Acquire for `release-v{version}` before the `Preflight` or `Release Verification` run (when queued behind another actor, end the turn without polling; on the `Resource` wake-up message, verify in live resource state that the active hold belongs to the calling actor and `release-v{version}`) and release immediately after the run — always before handoff or `Public content approval`; or `not applicable: {reason}`. |

## Change Inventory

**Status:** pending | complete

`Change Inventory` is scoped to the Change and Process Change Contracts closed on `development` at the branching commit when `release/v{version}` was cut; Changes integrated onto `development` after that cut ship in the next release. Including a change whose contract is still open requires a User decision recorded here. Process Change contracts and purely internal Changes (no user-facing product impact) are tracked here and archived into `docs/changes/v{version}/` inside `P`, but marked `no: internal or process change` and excluded from `docs/releasenotes.md`.

| Change | Integrated commit | Contract closed | Archived to | Release notes |
|---|---|---|---|---|
| {change} | {sha} | yes / no | `docs/changes/v{version}/{change}.md` | yes / no: internal or process change |

## Version

**Status:** pending | complete

Semantic versioning, pre-1.0 (`0.y.z`); MAJOR stays 0. MINOR when the release contains at least one feature or breaking change; PATCH when it contains only fixes or infrastructure.

Update every version marker to the same version on `release/v{version}`: root `package.json`, every `packages/*/package.json`, and the root and workspace entries in `package-lock.json`. Verify the lock file against the package files.

The version is plain `MAJOR.MINOR.PATCH` on both channels; the channel is not part of it. Versions increase strictly across releases and pre-releases, so a version ships on exactly one channel, and promoting a pre-release means a later version.

**Version:** {version} — {reason}

## Preflight

**Status:** pending | passed | failed

All release preparation and preflight checks run inside the assigned crew worktree (`CrewN`) on `release/v{version}` under the Contract's crew lock. Any host test environment declared in `Resources` needed during `Preflight` is acquired by the test-running actor for `release-v{version}` (verifying on any `Resource` wake-up that the active hold belongs to the calling actor and `release-v{version}`) and released immediately after the run, always before handoff or `Public content approval`.

Before the checks, and once the user-facing documentation row is `complete` or `not applicable`, commit the complete planned release on `release/v{version}`: the Change and Process Change Contracts archived with `git mv` to `docs/changes/v{version}/`, the version markers, the `docs/releasenotes.md` entries, and the final user-facing documentation. The checks run on that commit, `P`. The payload is everything except `docs/releases/v{version}.md`; when it changes after a passing preflight (notes, documentation, markers, a fix), the new commit on `release/v{version}` is a new `P` and the preflight runs again.

Run in order and stop at the first failure:

1. `npm run compile:packages`, plus every package build step that `release.yml` depends on
2. `npm run lint`
3. Requirement-level tests, all of them; unit tests already ran in every change. Until the test model separates the two, run the full `npm test` suite.
4. Strict documentation build: `python -m sphinx -b html docs docs/_build/html -W --keep-going -E`
5. Release notes extraction for the Contract's channel: `node scripts/release-notes-publication.mjs extract --tag v{version} --notes docs/releasenotes.md --out {file}` (add `-pre` to the tag for a pre-release).

`Admin` runs checks 1, 2, 4 and 5. For check 3, `Admin` may optionally hand responsibility to `Quality`, who runs the tests (acquiring any host test-environment lock declared in `Resources` for `release-v{version}` and releasing it immediately afterward), records the test result in the table below, and hands back to `Admin` — separate from the mandatory `Release Verification` handoff to `Quality` after all five preflight checks have passed on `P`.

| Check | Command and commit | Result |
|---|---|---|
| {check} | {command} @ {sha} | pass / fail: {failing item} |

**Preflighted commit P:** {sha}

A failure becomes a row in Open Findings and responsibility goes to `Project Manager@`. Once all five checks pass on `P`, `Admin` sets `Preflight` to `passed` and hands responsibility to `Quality` for `Release Verification`.

## Release Notes

**Status:** pending | complete

`Admin` is the only writer of `docs/releasenotes.md`. Add one entry per user-facing included change (every `Change Inventory` row marked `Release notes: yes`), in integration order, stating what changed and why it matters to a user; omit rows marked `no: internal or process change`. The heading of a pre-release carries `(Pre-Release)`, for example `## v0.35.1 (Pre-Release) - {title}`, so that readers of the page can tell which entries have not reached every user.

## User-Facing Documentation

**Status:** pending | complete | not applicable

| Document | Review trigger hit by this release | Required update | Evidence |
|---|---|---|---|
| {path} | {trigger} | {update or none} | {commit or review result} |

User-facing documentation describes what this release ships. The root `README.md` carries no version number and no release history; it links to `docs/releasenotes.md` (User decision, 2026-11-25). Guides and package READMEs name the current version wherever they state one. The release continues once the documentation does.

## Infrastructure Impact

**Status:** pending | complete | not applicable

| Infrastructure artifact | Impact | Required action and evidence |
|---|---|---|
| `.github/workflows/release.yml` | {new or removed package, secret, build step} | {action and evidence} |

## Release Verification

**Status:** pending | in progress | proceed | blocked

**Current judgment:** {holistic assessment}

After all five preflight checks pass on `P`, `Quality` (`Quality@CrewN`) verifies independently on `release/v{version}` that every included change is closed and every user-facing change (`Release notes: yes` in `Change Inventory`) is represented in `docs/releasenotes.md`, that release-facing documentation describes the release honestly, and that the preflight evidence is complete and current on `P`. `Quality` may re-run any check, releasing every host test-environment lock it acquired before `Public content approval`. Any fix required by a finding (for example in `User-facing documentation` or `docs/releasenotes.md`) transfers responsibility to the affected crew artifact owner on `release/v{version}`, creates a new `P`, and requires `Preflight` and `Release Verification` on the new `P`.

## Public Content Approval

**Recorded by:** Quality<br>
**Status:** pending | approved | changes requested

Once `Release Verification` is `proceed`, `Open Findings` is `None`, and all host test-environment locks are released, `Quality@CrewN` presents the entire exact public content from `P` directly to the User before the tag is pushed — never a summary or a later working-tree edit — accompanied by a direct link to this concrete Release Contract's `Public Content Approval` section (opening or focusing the Release Contract in the User's editor only on User request; the link supplements and never replaces direct presentation of the exact tag and extracted body): the title is the exact tag (`v{version}` or `v{version}-pre`), and the body is the exact output from `P` of `node scripts/release-notes-publication.mjs extract --tag v{version} --notes docs/releasenotes.md --out {file}` (add `-pre` to the tag for a pre-release). The command fails for a missing, empty, ambiguous or wrong-channel entry. The User communicates the decision directly to `Quality@CrewN`, who records the decision (`approved` or `changes requested`; pending or no response stays `pending`, and neither `pending` nor `changes requested` authorizes `Publication`) together with the reference to `P`, the exact tag, and the extracted body SHA-256 digest here and in the artifact table (the digest is supporting evidence of what was approved, not a substitute for User approval). Any payload change after `P` creates a new `P` and requires a new `Preflight`; any change to the tag title, extracted body, or channel requires fresh User `Public content approval`. When `approved`, `Quality@CrewN` commits on `release/v{version}` and hands responsibility to `Admin` (`Admin@CrewN`) for `Publication`; if the User requests changes, `Quality@CrewN` sets `changes requested` and transfers responsibility to the crew artifact owner who can produce the required outcome.

**Decision and evidence:** {User decision, timestamp, commit `P` sha, exact tag, and extracted body SHA-256 digest — or requested changes}

## Open Findings

Keep this table synchronized with currently open findings. For each finding, transfer current responsibility to the owner of the affected artifact; a preflight failure goes to `Project Manager@`. Remove a row when its required outcome is confirmed. At publication this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| {artifact} | {observable finding} | {positive condition needed} |

## Publication

**Status:** pending | published

Publish only when Release Verification is `proceed`, Open Findings is `None` and Public content approval is `approved` (`Publication` checks that these gates hold; it never issues a second approval request). `Admin@CrewN` acquires exclusive access to `main` for `release-v{version}` (ending the turn without polling when queued behind another actor and verifying in live resource state on the `Resource` wake-up message that the active hold belongs to `Admin@CrewN` and `release-v{version}`) and runs publication inside `CrewN` while `@` stays on `development`:

1. Confirm that `release/v{version}` carries `P` and that its tree differs from `P` only in `docs/releases/v{version}.md`.
2. Inside `CrewN` while holding `main`, check out `main`, bring local `main` up to `origin/main` (`git merge --ff-only origin/main`), verify that `{version}` is strictly greater than the current version on `main` and every existing `v*` tag across both channels (blocking with an open finding if `main` or tags advanced past `{version}`), squash-merge `release/v{version}` into `main`, and commit. The squash can retain content that exists only on `main` or resolve a conflict differently, so compare the resulting commit with `P`: `git diff P <main commit>` may show only `docs/releases/v{version}.md`.
3. Tag `v{version}` for the release channel or `v{version}-pre` for the pre-release channel, as the Contract's `Channel` says, and push `main` and the tag, only after the comparison in step 2 shows no other difference. The tag is irreversible, so check its spelling against the Contract before pushing.
4. Watch `release.yml` on the tag and `docs.yml` on `main` to completion. `release.yml` creates the GitHub Release as a draft, verifies its title, body and pre-release flag against the approved content, and only then publishes it and the Marketplace versions; a verification failure leaves an unpublished draft and no Marketplace publication, and is a finding. Verify the GitHub Release lists every extension and is marked Pre-release if and only if the tag ends in `-pre`, the Marketplace shows the new version (as a pre-release for a `-pre` tag), and the Pages deployment succeeded. A failed `deploy` job of `docs.yml` is re-run on its own; a failed `build` job is a finding.
5. Close every GitHub issue in `Related GitHub Issue(s)` with `Shipped in v{version}.`
6. Switch `CrewN` back to `release/v{version}` (`git -C <CrewN> checkout release/v{version}` so `CrewN` never remains on `main`), release `main`, record the publication evidence table below (release commit on `main`, tag, workflow run IDs, GitHub Release link/body SHA-256, Marketplace state) in `docs/releases/v{version}.md`, commit on `release/v{version}`, and hand responsibility to `Project Manager@` (`main` stays untouched at the tagged release commit; post-publication evidence travels to `development` via the committed `release/v{version}` Contract).

| Evidence | Value |
|---|---|
| Release commit on `main` | {sha} |
| Tag | v{version} or v{version}-pre |
| Workflow run | {link or id} |
| Docs workflow run (`docs.yml` on `main`) | {link or id} |
| GitHub Release | {link} |
| Marketplace version | {version}, release or pre-release |

## Closure

**Status:** pending | closed

`Project Manager@` inspects live resource state (deferring in portfolio state if `development` is already held by `Project Manager@` for another Contract's Re-Integration delta-check; reusing the existing hold directly without waiting or reacquiring if `Project Manager` already holds `development` for `release-v{version}`), acquires `development` once free for `release-v{version}`, verifies that `main` sits at this Contract's recorded `Release commit on main` (`<main commit>`), merges that exact `<main commit>` into `development` on `@` (`git merge <main commit>`, resolving Release-owned files — version markers, `docs/releasenotes.md`, and archived `docs/changes/v{version}/*` — to `<main commit>` while preserving any post-cut changes integrated onto `development` after `release/v{version}` branched), imports the post-publication `docs/releases/v{version}.md` from `release/v{version}` (`git checkout release/v{version} -- docs/releases/v{version}.md`) so `main` stays at the tagged commit while `development` receives this Contract's exact published payload and publication evidence, runs `syspilot.contract-statistics`, completes the checklist below, sets header Status `closed` and Closure Status `closed`, and commits and pushes `development` while still holding `development`. Only after the closed Contract commit is pushed on `development` does `Project Manager@` verify `git -C <CrewN> status --short` is empty and `git -C <CrewN> checkout --detach development` succeeds (keeping `<CrewN>` held and escalating if either check fails) before releasing `development`, `<CrewN>`, and `release-slot` (freeing the single active-Release slot and triggering the two-stage crew Retro when more than one crew is active).

- [ ] Every artifact or gate has terminal status and evidence.
- [ ] Preflight passed on the released commit.
- [ ] Quality has recorded `proceed`.
- [ ] Open Findings contains `None`.
- [ ] Publication evidence is recorded.
- [ ] `development` contains the back-merge of this Contract's recorded `<main commit>`, and the closed Contract is pushed on `development`.
- [ ] Current blocker is `none`.
- [ ] The Project Manager ran the `syspilot.contract-statistics` skill after publication and the record exists in `.syspilot/stats/`.
- [ ] Header Status is `closed`, committed and pushed on `development`, and `<CrewN>` is verified clean (`git status --short` empty) and detached onto `development` before `development`, `<CrewN>`, and `release-slot` are released.
