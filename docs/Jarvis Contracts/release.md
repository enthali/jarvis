# Release Process

Use this process for every publication of the Jarvis extensions. A release takes a state of `development` that already exists, every change in it already tested, and makes it public. Publication is irreversible: pushing a `v*` tag runs `.github/workflows/release.yml`, which creates the GitHub Release and publishes every extension to the VS Code Marketplace, on the release channel or, for a tag ending in `-pre`, on the pre-release channel. Everything this contract checks must therefore be true before the tag is pushed.

The Release actor owns this process and runs it. This process applies the [Contract Documents](contract-documents.md) method. The canonical Release Contract template lives here. A concrete release starts as a tailored copy at `docs/releases/v{version}.md`.

## Process Definition

- **Applicability:** Every publication of a Jarvis version.
- **Canonical template:** The `Canonical Release Contract Template` section in this document.
- **Concrete instances:** `docs/releases/v{version}.md`, excluded from the documentation build in `docs/conf.py`.
- **Initial responsibility:** Project Manager, who creates the Release Contract, completes objective and scope, and prepares it for the User-owned `Release start` gate.
- **First handoff:** `Release@`.
- **Closure responsibility:** `Release@`.
- **Closure conditions:** The checklist in the template's `Closure` section.

A Release runs on `development` at root (`@`) while Changes and Process Changes may run concurrently in separate execution crews (`Crew1`, `Crew2`, …). Exclusive access to `development` and any `hw-*` test environment is coordinated through `Admin@` under `.github/instructions/semaphore.instructions.md`. `main` needs no separate semaphore because only `Release@` mutates it.

Release work starts once the User sets the `Release start` gate to `approved`. The preflight is the final check before publication: when it passes and Quality has recorded `proceed`, Release publishes. When the preflight fails, Release records the failure as an open finding and transfers responsibility to the Project Manager, who starts a problem analysis; the release continues once it is resolved.

## Release Contract Initialization

`Project Manager@` initializes a release as one consistent version-controlled state on `development`:

1. Request `development` from `Admin@` (`REQUEST development FOR release-v{version}`).
2. Copy the canonical template from `# Release Contract: {VERSION}` through the end of this file to `docs/releases/v{version}.md`, using the intended version.
3. Select the agreed Operation Mode and keep its definition with the specifics agreed with the User, remove the template note and the non-applicable mode rule, and complete the header, `Objective And Scope`, and the list of included changes.
4. Ask the User to set the User-owned `Release start` gate to `approved`, and in that same step open the Release Contract in the User's editor, because the User reviews it before deciding; only the User sets this gate.
5. Commit the initialized Release Contract on `development`.
6. Transfer current responsibility to `Release@` and send `RELEASE development` to `Admin@`.

## Canonical Release Contract Template

# Release Contract: {VERSION}

**Status:** proposed | approved | active | blocked | published | closed<br>
**Process owner:** Release<br>
**Current responsibility:** Project Manager<br>
**Current blocker:** none | {decision or action currently needed}<br>
**Created:** {DATE}<br>
**Channel:** release | pre-release — decided with the User before Release start; the tag spelling in Publication follows it<br>
**Related GitHub Issue(s):** {#n, …} — delete this line if not applicable<br>
- **Operation Mode**: {select one of the following modes and agree its specifics for this release with the User before Release start; autonomous is the default}

*(Template note - delete this line and the non-applicable mode bullet once the mode is picked. A release ends in an irreversible publication, so it always runs with the User reachable.)*

- **autonomous** - every actor decides on its own; when genuinely unsure, it asks the user directly and pauses only its own step until answered.
- **user-guided** - every actor involves the user in its decision-making before proceeding.

## Handover log

Owned by: Release

The handing-over actor appends one line as the last act before handing over, in the same commit that changes `Current responsibility`, taking `Date` as `YYYY-MM-DD` and `Time` as `HH:MM` in 24-hour local time from the system clock at that moment. The note states what the owner did and the facts that change the next owner's situation; evidence stays in the owner's section. The log explains transitions; the header stays authoritative.

| Date | Time | From | To | Note |
|---|---|---|---|---|

## Objective And Scope

**Status:** draft | approved

### Objective

{Why this release exists and what it makes available to users.}

### Included Changes

{The closed Change Contracts this release ships, in integration order.}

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
| Change inventory | Release | Every included Change Contract is closed | pending / complete |
| Version | Release | Version decided; every version marker updated | pending / complete |
| Preflight | Release | Build, lint, requirement-level tests, and strict documentation build pass | pending / passed / failed |
| Release notes | Release | `docs/releasenotes.md` covers every user-facing included change (`Release notes: yes` in `Change Inventory`) | pending / complete |
| Public content approval | User | User approval of the exact public GitHub Release title (the tag) and body (the matching `docs/releasenotes.md` entry), before the tag is pushed; the Contract is opened in the User's editor when approval is requested; set by the User only | pending / approved |
| User-facing documentation | Technical Writer | User-facing documentation describes what this release ships; where a guide or package README states a version, it is the current one | pending / complete / not applicable |
| Infrastructure impact | Admin | `release.yml` builds and publishes every package this release ships, including new ones | pending / complete / not applicable |
| Release verification | Quality | Current judgment is `proceed` and Open Findings is `None` | pending |
| Publication | Release | Tag pushed (`v{version}` for a release, `v{version}-pre` for a pre-release), `release.yml` and `docs.yml` succeeded, GitHub Release and Marketplace versions match and sit on the Contract's channel | pending / published |
| Closure | Release | Closure checklist complete | pending |

## Change Inventory

**Status:** pending | complete

A change is release-ready when its Change Contract is closed. Including a change whose contract is still open requires a User decision recorded here. Process Change contracts and purely internal Changes (no user-facing product impact) are tracked here and archived into `docs/changes/v{version}/` inside `P`, but marked `no: internal or process change` and excluded from `docs/releasenotes.md`.

| Change | Integrated commit | Contract closed | Archived to | Release notes |
|---|---|---|---|---|
| {change} | {sha} | yes / no | `docs/changes/v{version}/{change}.md` | yes / no: internal or process change |

## Version

**Status:** pending | complete

Semantic versioning, pre-1.0 (`0.y.z`); MAJOR stays 0. MINOR when the release contains at least one feature or breaking change; PATCH when it contains only fixes or infrastructure.

Update every version marker to the same version: root `package.json`, every `packages/*/package.json`, and the root and workspace entries in `package-lock.json`. Verify the lock file against the package files.

The version is plain `MAJOR.MINOR.PATCH` on both channels; the channel is not part of it. Versions increase strictly across releases and pre-releases, so a version ships on exactly one channel, and promoting a pre-release means a later version.

**Version:** {version} — {reason}

## Preflight

**Status:** pending | passed | failed

`Release@` acquires `development` from `Admin@` (`REQUEST development FOR release-v{version}`) before mutating `development` and holds it continuously from preparation and commit `P` through `Preflight`, `Public content approval`, `Publication`, `Back-merge`, and `Closure`. Any `hw-*` resource needed during `Preflight` is acquired and released strictly around `Preflight`, always before `Public content approval`.

Before the checks, and once the user-facing documentation row is `complete` or `not applicable`, commit the complete planned release on `development`: the Change Contracts archived with `git mv` to `docs/changes/v{version}/`, the version markers, the `docs/releasenotes.md` entries and the final user-facing documentation. The checks run on that commit, `P`. The payload is everything except `docs/releases/v{version}.md`; when it changes after a passing preflight (notes, documentation, markers, a fix), the new commit is a new `P` and the preflight runs again.

Run in order and stop at the first failure:

1. `npm run compile:packages`, plus every package build step that `release.yml` depends on
2. `npm run lint`
3. Requirement-level tests, all of them; unit tests already ran in every change. Until the test model separates the two, run the full `npm test` suite.
4. Strict documentation build: `python -m sphinx -b html docs docs/_build/html -W --keep-going -E`
5. Release notes extraction for the Contract's channel: `node scripts/release-notes-publication.mjs extract --tag v{version} --notes docs/releasenotes.md --out {file}` (add `-pre` to the tag for a pre-release).

Release runs checks 1, 2, 4 and 5. For check 3, Release may hand responsibility to Quality, who runs the tests, records the result in the table below and hands back.

| Check | Command and commit | Result |
|---|---|---|
| {check} | {command} @ {sha} | pass / fail: {failing item} |

**Preflighted commit P:** {sha}

A failure becomes a row in Open Findings and responsibility goes to the Project Manager.

## Release Notes

**Status:** pending | complete

Release is the only writer of `docs/releasenotes.md`. Add one entry per user-facing included change (every `Change Inventory` row marked `Release notes: yes`), in integration order, stating what changed and why it matters to a user; omit rows marked `no: internal or process change`. The heading of a pre-release carries `(Pre-Release)`, for example `## v0.35.1 (Pre-Release) - {title}`, so that readers of the page can tell which entries have not reached every user.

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

Quality verifies independently that every included change is closed and every user-facing change (`Release notes: yes` in `Change Inventory`) is represented in `docs/releasenotes.md`, that release-facing documentation describes the release honestly, and that the preflight evidence is complete and current. Quality may re-run any check. Quality communicates its judgment directly to Release.

## Open Findings

Keep this table synchronized with currently open findings. For each finding, transfer current responsibility to the owner of the affected artifact; a preflight failure goes to the Project Manager. Remove a row when its required outcome is confirmed. At publication this table contains `None`.

| Artifact | Current finding | Required outcome |
|---|---|---|
| {artifact} | {observable finding} | {positive condition needed} |

## Publication

**Status:** pending | published

Publish only when Release Verification is `proceed`, Open Findings is `None` and Public content approval is `approved`. Show the User the exact public content before the tag is pushed, with the Release Contract open in the User's editor: the title is the tag, the body is the output of `node scripts/release-notes-publication.mjs extract --tag v{version} --notes docs/releasenotes.md --out {file}` (add `-pre` to the tag for a pre-release). The command fails for a missing, empty, ambiguous or wrong-channel entry. Any change to the entry after the approval needs a new approval.

1. Confirm that `development` carries `P` and that its tree differs from `P` only in `docs/releases/v{version}.md`.
2. Bring local `main` up to `origin/main`, squash-merge `development` into `main`, and commit. The squash can retain content that exists only on `main` or resolve a conflict differently, so compare the resulting commit with `P`: `git diff P <main commit>` may show only `docs/releases/v{version}.md`.
3. Tag `v{version}` for the release channel or `v{version}-pre` for the pre-release channel, as the Contract's `Channel` says, and push `main` and the tag, only after the comparison in step 2 shows no other difference. The tag is irreversible, so check its spelling against the Contract before pushing.
4. Watch `release.yml` on the tag and `docs.yml` on `main` to completion. `release.yml` creates the GitHub Release as a draft, verifies its title, body and pre-release flag against the approved content, and only then publishes it and the Marketplace versions; a verification failure leaves an unpublished draft and no Marketplace publication, and is a finding. Verify the GitHub Release lists every extension and is marked Pre-release if and only if the tag ends in `-pre`, the Marketplace shows the new version (as a pre-release for a `-pre` tag), and the Pages deployment succeeded. A failed `deploy` job of `docs.yml` is re-run on its own; a failed `build` job is a finding.
5. Close every GitHub issue in `Related GitHub Issue(s)` with `Shipped in v{version}.`
6. Record the publication evidence in the Contract on `development`, merge `main` back into `development` and push `development`. `main` stays at the tagged release commit; post-release evidence and the closed Contract live on `development` only.
7. Keep `Current responsibility` with `Release@` and send `CONSULT` with the closure outcome to `Project Manager@`, who runs the `syspilot.contract-statistics` skill (writing git-ignored `.syspilot/stats/v{version}-stat.md` with no `development` mutation) and replies via `CONSULTRESPOND`.
8. Set the Closure checklist and the header Status `closed`, commit on `development`, push `development`, and send `RELEASE development` to `Admin@`.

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

- [ ] Every artifact or gate has terminal status and evidence.
- [ ] Preflight passed on the released commit.
- [ ] Quality has recorded `proceed`.
- [ ] Open Findings contains `None`.
- [ ] Publication evidence is recorded.
- [ ] `development` contains the back-merge of `main`, and the closed Contract is pushed on `development`.
- [ ] The Project Manager has the closure outcome.
- [ ] Current blocker is `none`.
- [ ] The Project Manager ran the `syspilot.contract-statistics` skill after the closure outcome and the record exists in `.syspilot/stats/`.
- [ ] `development` is released with `Admin@` (`RELEASE development`).
- [ ] Header Status is `closed`.
